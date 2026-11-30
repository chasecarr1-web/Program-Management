/*
 * PMR Central — shared-folder backend (multi-user with no installation and no admin approval).
 *
 * The data lives as small JSON files in a folder the user picks once. Put that folder in a
 * SharePoint document library that everyone syncs with OneDrive: each person opens the same HTML
 * file in Edge or Chrome, the browser reads and writes the synced folder, and OneDrive carries the
 * changes between people. SharePoint keeps version history on every file.
 *
 *   config/org.json  people.json  programs.json
 *   periods/2026-10.json
 *   entries/2026-10/<program>.<section>.json        one file per section: owners never collide
 *   register/R-101.json  A-k3x9q2ab.json ...        risks, issues, actions, decisions, milestones.
 *                                                   New items get a random file name so two people
 *                                                   adding at the same moment can never overwrite
 *                                                   each other; duplicate numbers are renumbered.
 *   log/2026-11/<type>-<time>-<hash>.json           activity log and notifications (append-only)
 *   files/                                          attachments and saved decks
 *
 * Uses the browser File System Access API (Edge, Chrome). There is no sign-in: each person says
 * who they are once per browser. Role rules are applied by the application only; access control is
 * whatever the SharePoint library allows. That is the same trust level as a shared PowerPoint.
 */
(function () {
  const P = (window.PMR = window.PMR || {});
  if (window.PMR_SP) return; // inside SharePoint the Lists backend is used instead
  const u = P.u, cfg = window.PMR_FOLDER || {};
  const FLAG = 'pmr-central.folder', ME = 'pmr-central.me';
  const ls = { get: (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) { /* ignore */ } } };
  const REGS = ['risks', 'issues', 'actions', 'decisions', 'milestones'], DIRS = ['config', 'periods', 'entries', 'register', 'log'];
  const regOf = (id) => ({ R: 'risks', I: 'issues', A: 'actions', D: 'decisions', M: 'milestones' }[String(id)[0]]);
  const J = JSON.stringify, hash = (s) => { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); };

  // ---------------------------------------------------------------- remembering the folder
  function idb(mode, fn) {
    return new Promise((res, rej) => {
      const open = indexedDB.open('pmr-central', 1);
      open.onupgradeneeded = () => open.result.createObjectStore('kv');
      open.onerror = () => rej(open.error);
      open.onsuccess = () => { const tx = open.result.transaction('kv', mode), rq = fn(tx.objectStore('kv')); tx.oncomplete = () => res(rq && rq.result); tx.onerror = () => rej(tx.error); };
    });
  }
  let dir = null;
  async function handle() {
    if (dir) return dir;
    if (cfg.test) return (dir = await (await navigator.storage.getDirectory()).getDirectoryHandle(cfg.test === true ? 'pmr-data' : cfg.test, { create: true }));
    try { dir = (await idb('readonly', (s) => s.get('dir'))) || null; } catch (e) { dir = null; }
    return dir;
  }
  async function pick() { // must be called from a click
    dir = await window.showDirectoryPicker({ id: 'pmr-central', mode: 'readwrite' });
    try { await idb('readwrite', (s) => s.put(dir, 'dir')); } catch (e) { /* cannot persist: user picks again next time */ }
    return dir;
  }
  async function allowed(ask) {
    const d = await handle();
    if (!d) return false;
    if (!d.queryPermission) return true;
    if ((await d.queryPermission({ mode: 'readwrite' })) === 'granted') return true;
    return ask ? (await d.requestPermission({ mode: 'readwrite' })) === 'granted' : false;
  }

  // ---------------------------------------------------------------- files
  async function sub(parts, create) { let d = dir; for (const p of parts) d = await d.getDirectoryHandle(p, { create }); return d; }
  async function readFile(path) {
    const parts = path.split('/');
    try { const f = await (await (await sub(parts.slice(0, -1), false)).getFileHandle(parts[parts.length - 1])).getFile(); return { text: await f.text(), mtime: f.lastModified }; }
    catch (e) { if (e.name === 'NotFoundError' || e.name === 'TypeMismatchError') return null; throw e; }
  }
  async function writeFile(path, data) {
    const parts = path.split('/'), fh = await (await sub(parts.slice(0, -1), true)).getFileHandle(parts[parts.length - 1], { create: true });
    const w = await fh.createWritable(); await w.write(data); await w.close();
    return (await fh.getFile()).lastModified;
  }
  async function walk() { // every data file with its modified time
    const out = [];
    async function rec(d, prefix) { for await (const [name, h] of d.entries()) { if (h.kind === 'directory') await rec(h, prefix + name + '/'); else if (/\.json$/i.test(name)) out.push({ path: prefix + name, h }); } }
    for (const top of DIRS) { try { await rec(await dir.getDirectoryHandle(top), top + '/'); } catch (e) { if (e.name !== 'NotFoundError') throw e; } }
    await Promise.all(out.map(async (o) => { o.mtime = (await o.h.getFile()).lastModified; }));
    return out;
  }
  async function pool(tasks, n) { let i = 0; await Promise.all(Array.from({ length: Math.min(n, tasks.length) }, async () => { while (i < tasks.length) await tasks[i++](); })); }

  // ---------------------------------------------------------------- PMR.db <-> files
  const safe = (s) => String(s).replace(/[^A-Za-z0-9_-]/g, '');
  function pathOf(key) {
    const k = key.split('|');
    return k[0] === 'c' ? 'config/' + k[1] + '.json' : k[0] === 'p' ? 'periods/' + k[1] + '.json' : k[0] === 'e' ? 'entries/' + k[1] + '/' + k[2] + '.' + k[3] + '.json' : k[0] === 'r' ? 'register/' + k[2] + '.json' : 'log/' + k[2].slice(0, 7) + '/' + k[1] + '-' + safe(k[2]) + '-' + k[3] + '.json';
  }
  function keyOf(path, d) { // null = not one of ours (for example a OneDrive conflict copy)
    const p = path.split('/'), name = p[p.length - 1].replace(/\.json$/i, '');
    if (p[0] === 'config') return ['org', 'people', 'programs'].includes(name) ? 'c|' + name : null;
    if (p[0] === 'periods') return d && d.id === name ? 'p|' + name : null;
    if (p[0] === 'entries') { const i = name.lastIndexOf('.'), g = name.slice(0, i), k = name.slice(i + 1); return p.length === 3 && P.SEC[k] && /^\d{4}-\d{2}$/.test(p[1]) ? 'e|' + p[1] + '|' + g + '|' + k : null; }
    if (p[0] === 'register') return d && (d.uid || d.id) === name && regOf(d.id) ? 'r|' + regOf(d.id) + '|' + name : null;
    if (p[0] === 'log') return d && d.at && d.text ? 'l|' + (name.startsWith('audit') ? 'audit' : 'notice') + '|' + d.at + '|' + hash(d.text) : null;
    return null;
  }
  function collect() {
    const m = new Map(), db = P.db;
    m.set('c|org', J(db.org)); m.set('c|people', J(db.people)); m.set('c|programs', J(db.programs));
    db.periods.forEach((p) => m.set('p|' + p.id, J(p)));
    Object.keys(db.entries).forEach((pid) => Object.keys(db.entries[pid]).forEach((g) => Object.keys(db.entries[pid][g]).forEach((k) => m.set('e|' + pid + '|' + g + '|' + k, J(db.entries[pid][g][k])))));
    REGS.forEach((r) => db[r].forEach((it) => m.set('r|' + r + '|' + (it.uid || it.id), J(it))));
    db.audit.forEach((x) => m.set('l|audit|' + x.at + '|' + hash(x.text), J(x))); db.notices.forEach((x) => m.set('l|notice|' + x.at + '|' + hash(x.text), J(x)));
    return m;
  }
  function apply(key, data) {
    const db = P.db, k = key.split('|');
    if (k[0] === 'c') db[k[1]] = data;
    else if (k[0] === 'p') { const i = db.periods.findIndex((p) => p.id === k[1]); if (i >= 0) db.periods[i] = data; else { db.periods.push(data); db.periods.sort((a, b) => (a.id < b.id ? -1 : 1)); } }
    else if (k[0] === 'e') { db.entries[k[1]] = db.entries[k[1]] || {}; db.entries[k[1]][k[2]] = db.entries[k[1]][k[2]] || {}; db.entries[k[1]][k[2]][k[3]] = data; }
    else if (k[0] === 'r') { const i = db[k[1]].findIndex((x) => (x.uid || x.id) === k[2]); if (i >= 0) db[k[1]][i] = data; else db[k[1]].push(data); }
    else if (k[0] === 'l') { const arr = k[1] === 'audit' ? db.audit : db.notices; if (!arr.some((x) => x.at === data.at && x.text === data.text)) { arr.push(data); arr.sort((a, b) => (a.at < b.at ? 1 : -1)); } }
  }
  // Two people can take the same next number while their changes are still syncing. Everyone applies the
  // same rule (oldest keeps the number), so all copies settle on the same answer without talking to each other.
  function renumber() {
    let changed = false;
    REGS.forEach((r) => {
      const seen = new Map(), list = P.db[r].slice().sort((a, b) => (a.created || '') < (b.created || '') ? -1 : (a.created || '') > (b.created || '') ? 1 : (a.uid || '') < (b.uid || '') ? -1 : 1);
      let max = list.reduce((a, x) => Math.max(a, +x.id.split('-')[1] || 0), 0);
      list.forEach((it) => { if (seen.has(it.id) && it.uid) { it.id = it.id.split('-')[0] + '-' + ++max; changed = true; } seen.set(it.id, 1); });
      if (changed) P.db[r].sort((a, b) => (+a.id.split('-')[1] || 0) - (+b.id.split('-')[1] || 0));
    });
    return changed;
  }
  const synced = new Map(); // key -> { json, mtime }
  const status = (state, error) => { P.sync = P.sync || {}; P.sync.state = state; P.sync.error = error || ''; if (P.onSync) P.onSync(); };

  // ---------------------------------------------------------------- load
  async function load() {
    P.viewer = null; P.strays = [];
    if (!cfg.test && !window.showDirectoryPicker) { P.gate = { type: 'folder-unsupported' }; return; }
    if (!(await handle())) { P.gate = { type: 'folder-connect', first: true }; return; }
    if (!(await allowed(false))) { P.gate = { type: 'folder-connect', name: dir.name }; return; }
    const files = await walk();
    if (!files.some((f) => f.path === 'config/programs.json')) { P.gate = { type: 'folder-seed', name: dir.name, empty: !files.length }; return; }
    const db = (P.db = { v: 1, org: {}, people: [], programs: [], periods: [], entries: {}, risks: [], issues: [], actions: [], decisions: [], milestones: [], audit: [], notices: [] });
    synced.clear();
    const read = []; // config first so section and program lookups work while reading the rest
    await pool(files.map((f) => async () => { const text = await (await f.h.getFile()).text(); read.push({ f, text }); }), 40);
    read.sort((a, b) => (a.f.path < b.f.path ? -1 : 1)).forEach(({ f, text }) => take(f, text));
    REGS.forEach((x) => db[x].sort((a, b) => (+a.id.split('-')[1] || 0) - (+b.id.split('-')[1] || 0)));
    db.audit.sort((a, b) => (a.at < b.at ? 1 : -1)); db.notices.sort((a, b) => (a.at < b.at ? 1 : -1));
    const dup = renumber();
    P.gate = null;
    const me = cfg.me || ls.get(ME);
    if (!db.people.some((p) => p.id === me)) { P.gate = { type: 'whoami' }; return; }
    P.realUserId = me; if (!P.userId || P.realRole() !== 'Admin' || !db.people.some((p) => p.id === P.userId)) P.userId = me;
    status('saved');
    if (dup) save();
  }
  function take(f, text) {
    let d; try { d = JSON.parse(text); } catch (e) { P.strays.push(f.path); return null; }
    const key = keyOf(f.path, d);
    if (!key) { P.strays.push(f.path); return null; }
    apply(key, d); synced.set(key, { json: J(d), mtime: f.mtime });
    return key;
  }
  P.realRole = () => (P.db.people.find((x) => x.id === P.realUserId) || {}).role;

  // ---------------------------------------------------------------- save changed records only
  let timer = null, flushing = false, again = false;
  function save() { clearTimeout(timer); status('saving'); timer = setTimeout(flush, 60); }
  async function flush() {
    if (flushing) { again = true; return; }
    flushing = true; again = false;
    try {
      const cur = collect(), changed = [], conflicts = [];
      cur.forEach((json, key) => { const s = synced.get(key); if (!s ? true : s.json !== json && key[0] !== 'l') changed.push([key, json]); });
      await pool(changed.map(([key, json]) => async () => {
        const path = pathOf(key), s = synced.get(key), disk = await readFile(path);
        if (disk && disk.text !== json && (!s || disk.text !== s.json)) { // a colleague's newer version is already in the folder
          try { const d = JSON.parse(disk.text); apply(key, d); synced.set(key, { json: J(d), mtime: disk.mtime }); conflicts.push(key); } catch (e) { /* unreadable: keep mine and overwrite below next time */ }
          return;
        }
        synced.set(key, { json, mtime: disk && disk.text === json ? disk.mtime : await writeFile(path, json) });
      }), 8);
      if (conflicts.length) {
        if (P.toast) P.toast('Someone else saved ' + (conflicts.length === 1 ? 'that item' : conflicts.length + ' items') + ' just before you. Their version is now shown — re-apply your change if it is still needed.', true);
        if (P.render && !P.gate) P.render();
      }
      status('saved');
    } catch (err) {
      status('error', err.name === 'NotAllowedError' ? 'The browser no longer has permission to write to the folder. Reload the page and reconnect.' : err.message);
      if (P.toast) P.toast('Not saved to the shared folder: ' + P.sync.error, true);
    } finally { flushing = false; if (again) flush(); }
  }

  // ---------------------------------------------------------------- pick up other people's changes (arriving through OneDrive sync)
  async function refresh() {
    if (P.backend !== backend || P.gate || flushing || !dir || document.hidden) return;
    try {
      const files = await walk(), cur = collect(), known = new Map(); let changed = false; const strays = [];
      synced.forEach((s, key) => known.set(pathOf(key), key));
      for (const f of files) {
        const key0 = known.get(f.path), s = key0 && synced.get(key0);
        if (s && s.mtime === f.mtime) continue;
        const text = await (await f.h.getFile()).text();
        if (s && text === s.json) { s.mtime = f.mtime; continue; }
        if (s && cur.get(key0) !== s.json) continue; // I have unsaved edits to this record; saving will report the conflict
        const before = P.strays.length, key = take(f, text);
        if (key) changed = true; else strays.push(...P.strays.splice(before));
      }
      if (J(strays) !== J(P.strays || [])) { P.strays = strays; changed = true; }
      if (changed && renumber()) save();
      if (changed) { const a = document.activeElement, typing = a && /INPUT|TEXTAREA|SELECT/.test(a.tagName) && a.id !== 'userSel' && a.id !== 'periodSel'; if (!typing && P.render) P.render(); }
    } catch (e) { /* transient (file mid-sync): try again on the next tick */ }
  }

  async function seedWith(db) {
    P.db = db; synced.clear();
    const admin = db.people.find((x) => x.role === 'Admin') || db.people[0];
    db.audit.unshift({ at: new Date().toISOString(), by: admin.id, text: 'Set up the shared folder (' + db.programs.length + ' programs, ' + db.periods.length + ' periods).' });
    await flush();
    if (P.sync.state === 'error') throw new Error(P.sync.error);
    if (!cfg.me) ls.set(ME, admin.id); // whoever sets it up is the PMO lead
    await load();
  }
  async function upload(name, blob) {
    const clean = name.replace(/["*:<>?/\\|#%]/g, '-').replace(/^\s+|[\s.]+$/g, '');
    await writeFile('files/' + clean, blob);
    return { name: clean, url: null, where: 'files/' + clean };
  }

  const backend = { name: 'folder', shared: true, savedLabel: 'Saved to shared folder', filesLabel: 'the “files” folder inside the shared folder', load, save, refresh, flush, seedWith, upload, folderName: () => (dir ? dir.name : '') };
  P.folder = {
    available: !!(cfg.test || window.showDirectoryPicker), required: !!cfg.required, backend,
    active: () => P.backend === backend,
    // all three are called from a click
    async enable() { await pick(); ls.set(FLAG, '1'); P.localBackend = P.localBackend || P.backend; P.backend = backend; return P.start(); },
    async reconnect(choose) { if (choose || !(await handle())) await pick(); else if (!(await allowed(true))) return; return P.start(); },
    async disconnect() { ls.set(FLAG, null); ls.set(ME, null); dir = null; try { await idb('readwrite', (s) => s.delete('dir')); } catch (e) { /* ignore */ } if (P.localBackend && !cfg.required) P.backend = P.localBackend; P.userId = null; return P.start(); },
    setMe(id) { ls.set(ME, id); if (cfg.me) cfg.me = id; P.userId = null; return P.start(); },
  };
  if (cfg.required || cfg.test || ls.get(FLAG) === '1') { P.localBackend = P.backend; P.backend = backend; }
  setInterval(refresh, (cfg.pollSeconds || 20) * 1000);
  window.addEventListener('focus', refresh);
})();
