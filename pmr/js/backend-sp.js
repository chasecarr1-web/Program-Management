/*
 * PMR Central — SharePoint Lists backend (shared, multi-user).
 *
 * Active only when window.PMR_SP = { siteUrl } is defined (the SharePoint web part sets it).
 * Uses the SharePoint REST API with the signed-in user's own session; there is no service account
 * and no data leaves the site.
 *
 * Storage: one list item per record, so two people never overwrite each other's work.
 *   PMR Config    org, people, programs                         (Title = key)
 *   PMR Periods   one item per reporting month                  (Title = YYYY-MM)
 *   PMR Entries   one item per period + program + section       (Title = period|program|section)
 *   PMR Register  risks, issues, actions, decisions, milestones (Title = item id)
 *   PMR Log       activity log and notifications (append-only)
 *   PMR Files     document library for attachments and published decks
 * Each item carries readable columns (status, owner, due date...) for list views, Power Automate
 * and Power BI, plus PMRData: the full record as JSON, which is what the application reads.
 *
 * Saving: the app mutates PMR.db exactly as in the standalone build; save() compares every record
 * with what was last read from SharePoint and writes only the changed ones, each with its ETag.
 * If someone else changed the same record first, SharePoint refuses the write (HTTP 412), their
 * version is loaded, and the user is told.
 */
(function () {
  const P = (window.PMR = window.PMR || {});
  const cfg = window.PMR_SP;
  if (!cfg || !cfg.siteUrl) return;
  const u = P.u, site = cfg.siteUrl.replace(/\/$/, '');
  const L = { config: 'PMR Config', periods: 'PMR Periods', entries: 'PMR Entries', register: 'PMR Register', log: 'PMR Log', files: 'PMR Files' };
  const REGS = ['risks', 'issues', 'actions', 'decisions', 'milestones'];
  const text = (n) => `<Field Type="Text" DisplayName="${n}" Name="${n}" StaticName="${n}" MaxLength="255" />`;
  const SCHEMA = {
    config: [],
    periods: [text('PMRStatus')],
    entries: [text('PMRPeriod'), text('PMRProgram'), text('PMRSection'), text('PMRStatus'), text('PMROwner')],
    register: [text('PMRType'), text('PMRSubject'), text('PMRPrograms'), text('PMROwner'), text('PMRStatus'), '<Field Type="DateTime" Format="DateOnly" DisplayName="PMRDue" Name="PMRDue" StaticName="PMRDue" />'],
    log: [text('PMRType'), text('PMRTo'), text('PMRBy')],
  };
  const DATA = '<Field Type="Note" DisplayName="PMRData" Name="PMRData" StaticName="PMRData" NumLines="6" RichText="FALSE" />';

  // ---------------------------------------------------------------- REST plumbing
  let digest = null, digestAt = 0;
  async function getDigest() {
    if (digest && Date.now() - digestAt < 20 * 60e3) return digest;
    const r = await fetch(site + '/_api/contextinfo', { method: 'POST', headers: { Accept: 'application/json;odata=nometadata' }, credentials: 'same-origin' });
    if (!r.ok) throw Object.assign(new Error('Could not start a SharePoint session (' + r.status + ')'), { status: r.status });
    digest = (await r.json()).FormDigestValue; digestAt = Date.now();
    return digest;
  }
  async function api(path, o = {}) {
    const headers = Object.assign({ Accept: 'application/json;odata=minimalmetadata' }, o.headers || {});
    const write = o.method && o.method !== 'GET';
    if (write) { headers['X-RequestDigest'] = await getDigest(); if (!o.raw) headers['Content-Type'] = 'application/json;odata=nometadata'; }
    const res = await fetch(/^https?:/.test(path) ? path : site + path, { method: o.method || 'GET', headers, body: o.body == null ? undefined : o.raw ? o.body : JSON.stringify(o.body), credentials: 'same-origin' });
    if (!res.ok) {
      let msg = ''; try { const j = await res.json(); msg = (j['odata.error'] && j['odata.error'].message && j['odata.error'].message.value) || (j.error && j.error.message) || ''; } catch (e) { /* no body */ }
      throw Object.assign(new Error(msg || 'SharePoint returned ' + res.status), { status: res.status });
    }
    if (res.status === 204) return { etag: res.headers.get('ETag') };
    const j = await res.json(); if (res.headers.get('ETag') && !j['odata.etag']) j['odata.etag'] = res.headers.get('ETag');
    return j;
  }
  const items = (list) => "/_api/web/lists/getbytitle('" + encodeURIComponent(L[list]) + "')/items";
  async function getAll(list, query) {
    let url = items(list) + '?$select=Id,Title,PMRData,Modified&$top=2000' + (query || ''), out = [];
    while (url) { const j = await api(url); out = out.concat(j.value || []); url = j['odata.nextLink'] || null; }
    return out;
  }
  async function pool(tasks, n, tick) { let i = 0, done = 0; await Promise.all(Array.from({ length: Math.min(n, tasks.length) }, async () => { while (i < tasks.length) { const t = tasks[i++]; await t(); if (tick) tick(++done, tasks.length); } })); }

  // ---------------------------------------------------------------- PMR.db <-> list records
  const J = JSON.stringify, email = (id) => { const p = P.db.people.find((x) => x.id === id); return p ? p.email || p.name : ''; };
  const hash = (s) => { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); };
  function collect() {
    const m = new Map(), db = P.db, add = (key, list, title, cols, data) => m.set(key, { list, title, cols, json: J(data) });
    add('c|org', 'config', 'org', {}, db.org); add('c|people', 'config', 'people', {}, db.people); add('c|programs', 'config', 'programs', {}, db.programs);
    db.periods.forEach((p) => add('p|' + p.id, 'periods', p.id, { PMRStatus: p.status }, p));
    Object.keys(db.entries).forEach((pid) => Object.keys(db.entries[pid]).forEach((g) => Object.keys(db.entries[pid][g]).forEach((k) => {
      const e = db.entries[pid][g][k], pg = P.program(g);
      add('e|' + pid + '|' + g + '|' + k, 'entries', pid + '|' + g + '|' + k, { PMRPeriod: pid, PMRProgram: pg ? pg.short : g, PMRSection: P.SEC[k] ? P.SEC[k].title : k, PMRStatus: e.status, PMROwner: pg ? email(pg.owners[k]) : '' }, e);
    })));
    REGS.forEach((r) => db[r].forEach((it) => {
      const due = it.due || it.ecd || it.needBy || it.forecast || null;
      add('r|' + r + '|' + it.id, 'register', it.id, { PMRType: r, PMRSubject: String(it.title || it.name || '').slice(0, 250), PMRPrograms: (it.programs || []).map((x) => (P.program(x) || {}).short || x).join(', ').slice(0, 250), PMROwner: email(it.owner), PMRStatus: it.closed || it.done ? 'Closed' : it.status || 'Open', PMRDue: due ? due + 'T12:00:00Z' : null }, it);
    }));
    [['audit', db.audit], ['notice', db.notices]].forEach(([t, arr]) => arr.forEach((x) => add('l|' + t + '|' + x.at + '|' + hash(x.text), 'log', String(x.text).slice(0, 250), { PMRType: t, PMRTo: t === 'notice' ? (x.to === 'all' ? 'all' : email(x.to)) : '', PMRBy: x.by ? email(x.by) : '' }, x)));
    return m;
  }
  const keyOf = (list, it, data) => list === 'config' ? 'c|' + it.Title : list === 'periods' ? 'p|' + it.Title : list === 'entries' ? 'e|' + it.Title : list === 'register' ? 'r|' + (data._reg || regOf(it.Title)) + '|' + it.Title : null;
  const regOf = (id) => ({ R: 'risks', I: 'issues', A: 'actions', D: 'decisions', M: 'milestones' }[String(id)[0]]);
  function apply(key, data) {
    const db = P.db, k = key.split('|');
    if (k[0] === 'c') db[k[1]] = data;
    else if (k[0] === 'p') { const i = db.periods.findIndex((p) => p.id === k[1]); if (i >= 0) db.periods[i] = data; else { db.periods.push(data); db.periods.sort((a, b) => (a.id < b.id ? -1 : 1)); } }
    else if (k[0] === 'e') { db.entries[k[1]] = db.entries[k[1]] || {}; db.entries[k[1]][k[2]] = db.entries[k[1]][k[2]] || {}; db.entries[k[1]][k[2]][k[3]] = data; }
    else if (k[0] === 'r') { const i = db[k[1]].findIndex((x) => x.id === k[2]); if (i >= 0) db[k[1]][i] = data; else db[k[1]].push(data); }
  }
  const parse = (it) => { try { return JSON.parse(it.PMRData); } catch (e) { return null; } };
  const synced = new Map(); // key -> { id, etag, json }
  let lastSeen = '', lastLogId = 0, spUser = null;
  const see = (it) => { if (it.Modified > lastSeen) lastSeen = it.Modified; };

  // ---------------------------------------------------------------- sync status (shown in the top bar)
  P.sync = { state: 'idle', pending: 0, error: '' };
  const status = (state, error) => { P.sync.state = state; P.sync.error = error || ''; if (P.onSync) P.onSync(); };

  // ---------------------------------------------------------------- load
  async function existing() { const j = await api("/_api/web/lists?$select=Title&$filter=startswith(Title,'PMR ')&$top=50"); return (j.value || []).map((x) => x.Title); }
  async function load() {
    spUser = await api('/_api/web/currentuser?$select=Id,Title,Email,LoginName,IsSiteAdmin');
    P.spUser = spUser;
    const have = await existing(), missing = Object.values(L).filter((t) => !have.includes(t));
    if (missing.length) { P.gate = { type: 'setup', missing }; return; }
    const [c, p, e, r] = await Promise.all([getAll('config'), getAll('periods'), getAll('entries'), getAll('register')]);
    const lg = (await api(items('log') + '?$select=Id,Title,PMRData,PMRType&$orderby=Id desc&$top=300')).value || [];
    const conf = {}; c.forEach((it) => (conf[it.Title] = parse(it)));
    if (!conf.programs || !conf.people || !p.length) { P.gate = { type: 'seed' }; return; }
    const db = (P.db = { v: 1, org: conf.org || { name: '', review: 'Monthly Program Review' }, people: conf.people, programs: conf.programs, periods: [], entries: {}, risks: [], issues: [], actions: [], decisions: [], milestones: [], audit: [], notices: [] });
    synced.clear();
    const take = (list, arr) => arr.forEach((it) => { const d = parse(it); if (!d) return; const key = keyOf(list, it, d); apply(key, d); synced.set(key, { id: it.Id, etag: it['odata.etag'], json: J(d) }); see(it); });
    take('config', c); take('periods', p); take('entries', e); take('register', r);
    REGS.forEach((x) => db[x].sort((a, b) => (+a.id.split('-')[1] || 0) - (+b.id.split('-')[1] || 0)));
    lg.forEach((it) => { const d = parse(it); if (!d) return; (it.PMRType === 'audit' ? db.audit : db.notices).push(d); synced.set('l|' + it.PMRType + '|' + d.at + '|' + hash(d.text), { id: it.Id, json: J(d) }); if (it.Id > lastLogId) lastLogId = it.Id; });
    P.gate = null; identify();
    status('saved');
  }
  function identify() {
    const mail = (spUser.Email || '').toLowerCase(), me = P.db.people.find((x) => x.email && x.email.toLowerCase() === mail);
    P.viewer = me ? null : { id: 'viewer', name: spUser.Title, fn: 'No role assigned yet', role: 'Executive', title: 'Read-only' };
    P.realUserId = me ? me.id : 'viewer';
    if (!P.userId || P.realRole() !== 'Admin' || !P.db.people.some((x) => x.id === P.userId)) P.userId = P.realUserId;
  }
  P.realRole = () => (P.viewer ? 'Executive' : (P.db.people.find((x) => x.id === P.realUserId) || {}).role);

  // ---------------------------------------------------------------- save (changed records only)
  let timer = null, flushing = false, again = false;
  function save() { clearTimeout(timer); P.sync.pending++; status('saving'); timer = setTimeout(flush, 60); }
  async function writeOne(key, rec, conflicts) {
    const s = synced.get(key), body = Object.assign({ Title: rec.title, PMRData: rec.json }, rec.cols);
    if (!s) {
      try { const j = await api(items(rec.list), { method: 'POST', body }); synced.set(key, { id: j.Id, etag: j['odata.etag'], json: rec.json }); if (j.Modified) see(j); }
      catch (err) {
        if (!/duplicate|unique/i.test(err.message)) throw err;
        if (key[0] === 'r') { // id taken by a colleague a moment ago: take the next number and retry
          const k = key.split('|'), it = P.db[k[1]].find((x) => x.id === k[2]), max = P.db[k[1]].reduce((a, x) => Math.max(a, +x.id.split('-')[1] || 0), 0);
          it.id = k[2].split('-')[0] + '-' + (max + 1 + Math.floor(Math.random() * 3)); again = true;
        } else conflicts.push(key);
      }
    } else if (rec.list !== 'log') {
      try { const j = await api(items(rec.list) + '(' + s.id + ')', { method: 'POST', headers: { 'IF-MATCH': s.etag || '*', 'X-HTTP-Method': 'MERGE' }, body }); synced.set(key, { id: s.id, etag: j.etag || (await api(items(rec.list) + '(' + s.id + ')?$select=Id'))['odata.etag'], json: rec.json }); }
      catch (err) { if (err.status === 412) conflicts.push(key); else throw err; }
    }
  }
  async function resolve(keys) { // someone else saved first: take their version
    for (const key of keys) {
      const s = synced.get(key), list = { c: 'config', p: 'periods', e: 'entries', r: 'register' }[key[0]];
      const title = key.slice(2).replace(/^(risks|issues|actions|decisions|milestones)\|/, '');
      const j = s ? await api(items(list) + '(' + s.id + ')?$select=Id,Title,PMRData,Modified') : ((await api(items(list) + "?$select=Id,Title,PMRData,Modified&$filter=Title eq '" + encodeURIComponent(title.replace(/'/g, "''")) + "'")).value || [])[0];
      const d = j && parse(j); if (!d) continue;
      apply(key, d); synced.set(key, { id: j.Id, etag: j['odata.etag'], json: J(d) });
    }
  }
  async function flush(tick) {
    if (flushing) { again = true; return; }
    flushing = true; again = false;
    try {
      const cur = collect(), changed = [], conflicts = [];
      cur.forEach((rec, key) => { const s = synced.get(key); if (!s || s.json !== rec.json) changed.push([key, rec]); });
      await pool(changed.map(([key, rec]) => () => writeOne(key, rec, conflicts)), 6, tick);
      if (conflicts.length) {
        await resolve(conflicts);
        if (P.toast) P.toast('Someone else saved ' + (conflicts.length === 1 ? 'that item' : conflicts.length + ' items') + ' just before you. Their version is now shown — re-apply your change if it is still needed.', true);
        if (P.render && !P.gate) P.render();
      }
      P.sync.pending = 0; status('saved');
    } catch (err) {
      status('error', err.status === 403 ? 'You do not have permission to edit the PMR lists on this site.' : err.message);
      if (P.toast) P.toast('Not saved to SharePoint: ' + P.sync.error, true);
    } finally { flushing = false; if (again) flush(); }
  }

  // ---------------------------------------------------------------- pick up other people's changes
  async function refresh() {
    if (P.gate || flushing || !lastSeen || document.hidden) return;
    try {
      const q = "&$filter=Modified ge datetime'" + lastSeen + "'", cur = collect(); let changed = false;
      for (const list of ['config', 'periods', 'entries', 'register']) {
        (await getAll(list, q)).forEach((it) => {
          const d = parse(it); if (!d) return; see(it);
          const key = keyOf(list, it, d), s = synced.get(key), mine = cur.get(key);
          if (s && s.etag === it['odata.etag']) return;
          if (s && mine && mine.json !== s.json) return; // I have unsaved edits to this record; the save will report the conflict
          apply(key, d); synced.set(key, { id: it.Id, etag: it['odata.etag'], json: J(d) }); changed = true;
        });
      }
      const lg = (await api(items('log') + '?$select=Id,Title,PMRData,PMRType&$filter=Id gt ' + lastLogId + '&$orderby=Id&$top=200')).value || [];
      lg.forEach((it) => { const d = parse(it), key = d && 'l|' + it.PMRType + '|' + d.at + '|' + hash(d.text); if (it.Id > lastLogId) lastLogId = it.Id; if (!d || synced.has(key)) return; (it.PMRType === 'audit' ? P.db.audit : P.db.notices).unshift(d); synced.set(key, { id: it.Id, json: J(d) }); changed = true; });
      if (changed) { identify(); const a = document.activeElement, typing = a && /INPUT|TEXTAREA|SELECT/.test(a.tagName) && a.id !== 'userSel' && a.id !== 'periodSel'; if (!typing && P.render) P.render(); }
    } catch (e) { /* transient: try again on the next tick */ }
  }

  // ---------------------------------------------------------------- first-run setup
  async function provision(log) {
    const have = await existing();
    for (const k of Object.keys(L)) {
      if (!have.includes(L[k])) {
        log('Creating “' + L[k] + '”…');
        await api('/_api/web/lists', { method: 'POST', body: { Title: L[k], BaseTemplate: k === 'files' ? 101 : 100, Description: 'PMR Central — managed by the application. Do not edit items by hand.', EnableVersioning: true } });
      }
      if (k === 'files') continue;
      const flds = ((await api("/_api/web/lists/getbytitle('" + encodeURIComponent(L[k]) + "')/fields?$select=InternalName&$filter=startswith(InternalName,'PMR')")).value || []).map((f) => f.InternalName);
      for (const xml of SCHEMA[k].concat([DATA])) {
        const name = /Name="([^"]+)"/.exec(xml)[1];
        if (!flds.includes(name)) await api("/_api/web/lists/getbytitle('" + encodeURIComponent(L[k]) + "')/fields/createfieldasxml", { method: 'POST', body: { parameters: { SchemaXml: xml, Options: 8 } } });
      }
      if (k !== 'log') { // unique keys stop two people creating the same record
        try { await api("/_api/web/lists/getbytitle('" + encodeURIComponent(L[k]) + "')/fields/getbyinternalnameortitle('Title')", { method: 'POST', headers: { 'IF-MATCH': '*', 'X-HTTP-Method': 'MERGE' }, body: { Indexed: true, EnforceUniqueValues: true } }); }
        catch (e) { log('Note: could not enforce unique keys on “' + L[k] + '” (' + e.message + '). The app still works.'); }
      }
    }
    log('Lists are ready.');
  }
  async function seedWith(db, log) {
    P.db = db; synced.clear();
    const admin = db.people.find((x) => x.role === 'Admin');
    if (admin && spUser.Email && !db.people.some((x) => (x.email || '').toLowerCase() === spUser.Email.toLowerCase())) { admin.email = spUser.Email; if (/^PMO Lead$|Morgan Ellis/.test(admin.name)) admin.name = spUser.Title; }
    db.audit.unshift({ at: new Date().toISOString(), by: admin ? admin.id : null, text: 'Loaded starting data into SharePoint (' + db.programs.length + ' programs, ' + db.periods.length + ' periods).' });
    await flush((n, t) => { if (n % 20 === 0 || n === t) log('Writing records… ' + n + ' of ' + t); });
    if (P.sync.state === 'error') throw new Error(P.sync.error);
    await load();
  }
  async function upload(name, blob) {
    const safe = name.replace(/["*:<>?/\\|#%]/g, '-').replace(/^\s+|[\s.]+$/g, '');
    const j = await api("/_api/web/lists/getbytitle('" + encodeURIComponent(L.files) + "')/RootFolder/Files/add(url='" + encodeURIComponent(safe.replace(/'/g, "''")) + "',overwrite=true)", { method: 'POST', raw: true, body: blob });
    return { name: safe, url: new URL(site).origin + j.ServerRelativeUrl };
  }

  P.backend = { name: 'sharepoint', shared: true, site, lists: L, load, save, refresh, provision, seedWith, upload, flush };
  setInterval(refresh, cfg.pollSeconds ? cfg.pollSeconds * 1000 : 45000);
  window.addEventListener('focus', refresh);
})();
