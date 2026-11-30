/*
 * PMR Central — persistence and workflow operations.
 * The prototype stores one JSON document in browser localStorage. Every mutation goes through a
 * function here; in production each function becomes one API call / list write (see docs/).
 */
(function () {
  const P = (window.PMR = window.PMR || {});
  const u = P.u, KEY = 'pmr-central.v1';
  const ls = () => { try { return window.localStorage; } catch (e) { return null; } };

  // P.COMPANY (optional, from a git-ignored data/*.local.js) replaces the demo data with a real dataset
  const key = () => KEY + (P.COMPANY ? '.' + P.COMPANY.id : ''), fresh = () => (P.COMPANY ? P.COMPANY.build() : P.seed());
  // Storage is pluggable. The default keeps one JSON document in this browser. backend-sp.js
  // replaces it with SharePoint Lists when the page runs inside SharePoint (shared, multi-user).
  P.backend = {
    name: 'local', shared: false,
    save() { try { const s = ls(); if (s) s.setItem(key(), JSON.stringify({ db: P.db, user: P.userId })); } catch (e) { /* storage unavailable: session only */ } },
    load() {
      let raw = null;
      try { const s = ls(); raw = s && s.getItem(key()); } catch (e) { raw = null; }
      if (raw) { try { const o = JSON.parse(raw); if (o.db && o.db.v === 1) { P.db = o.db; P.userId = o.user || 'me'; return Promise.resolve(); } } catch (e) { /* fall through to seed */ } }
      fresh(); P.userId = 'me'; this.save();
      return Promise.resolve();
    },
  };
  P.save = () => P.backend.save();
  P.load = () => P.backend.load();
  P.reset = function () { fresh(); P.userId = 'me'; P.save(); };
  P.exportData = () => JSON.stringify(P.db, null, 1);
  P.importData = function (text) {
    let db; try { db = JSON.parse(text); } catch (e) { return { ok: false, msg: 'That file is not valid JSON.' }; }
    if (!db || db.v !== 1 || !Array.isArray(db.programs) || !Array.isArray(db.periods) || !db.entries) return { ok: false, msg: 'That file is not a PMR Central data export.' };
    return { ok: true, db };
  };
  P.user = () => P.person(P.userId);
  const log = (text) => P.db.audit.unshift({ at: new Date().toISOString(), by: P.userId, text });
  const notify = (to, text) => P.db.notices.unshift({ at: new Date().toISOString(), to, text });
  const done = (text) => { if (text) log(text); P.save(); };
  const pname = (prog, key) => P.program(prog).short + ' · ' + P.SEC[key].title;

  // ---------------------------------------------------------------- permissions
  P.can = {
    manage: (prog) => { const usr = P.user(); return usr.role === 'Admin' || (usr.role === 'PM' && (!prog || P.program(prog).pm === usr.id)); },
    publish: () => P.user().role === 'Admin',
    edit(prog, key, pid) {
      const per = P.period(pid), usr = P.user(), e = P.entry(pid, prog, key);
      if (!per || per.status === 'published' || usr.role === 'Executive') return false;
      if (e && e.status === 'approved') return false; // approved sections are locked until reopened
      return P.can.manage(prog) || P.program(prog).owners[key] === usr.id;
    },
    register: (item) => { const usr = P.user(); return usr.role !== 'Executive' && (usr.role === 'Admin' || !item || item.owner === usr.id || item.programs.some((x) => P.program(x).pm === usr.id) || usr.role === 'Contributor'); },
  };

  // ---------------------------------------------------------------- periods
  // Carry-forward: standing fields copy from the prior month; monthly actuals start blank.
  P.carryForward = function (pid) {
    const prev = P.prevPeriod(pid);
    P.db.entries[pid] = {};
    P.db.programs.forEach((pg) => {
      P.db.entries[pid][pg.id] = {};
      P.SECTIONS.forEach((sec) => {
        const old = (prev && P.entry(prev, pg.id, sec.key)) || { data: {} }, data = {};
        sec.fields.forEach((f) => { data[f.k] = f.m ? (f.type === 'list' ? [] : f.type === 'num' || f.type === 'money' || f.type === 'pct' ? null : '') : u.clone(old.data[f.k] == null ? null : old.data[f.k]); });
        P.db.entries[pid][pg.id][sec.key] = { data, status: 'not_started', by: null, at: null, attachments: [] };
      });
    });
  };
  P.openNextPeriod = function () {
    const cur = P.currentPeriod();
    if (cur.status !== 'published') return { ok: false, msg: 'Publish ' + u.plabel(cur.id) + ' before opening the next period.' };
    const id = u.pshift(cur.id, 1), T = u.today();
    P.db.periods.push({ id, status: 'open', openedAt: T, due: u.addDays(T, 7), reviewDate: u.addDays(T, 14), safety: '' });
    P.carryForward(id);
    notify('all', u.plabel(id) + ' review opened. Last month’s information is already filled in; update only what changed. Due ' + u.dshort(u.addDays(T, 7)) + '.');
    done('Opened ' + u.plabel(id) + ' reporting period; carried forward ' + P.db.programs.length * P.SECTIONS.length + ' sections.');
    return { ok: true, id };
  };
  P.publish = function (pid) {
    const pr = P.progress(pid), per = P.period(pid);
    if (pr.approved < pr.total) return { ok: false, msg: pr.total - pr.approved + ' sections are not approved yet.' };
    Object.assign(per, { status: 'published', publishedAt: u.today(), publishedBy: P.userId, summary: P.execSummary(pid).bullets });
    notify('all', u.plabel(pid) + ' Monthly Program Review published.');
    done('Published ' + u.plabel(pid) + ' review. Period locked.');
    return { ok: true };
  };
  P.setPeriod = function (pid, patch) { Object.assign(P.period(pid), patch); done(); };

  // ---------------------------------------------------------------- section workflow
  P.missing = (key, data) => P.SEC[key].fields.filter((f) => f.req && u.nil(data[f.k])).map((f) => f.label);
  P.saveSection = function (pid, prog, key, data, submit) {
    if (!P.can.edit(prog, key, pid)) return { ok: false, msg: 'You do not have edit access to this section.' };
    const e = P.entry(pid, prog, key);
    if (submit) {
      const miss = P.missing(key, data);
      if (miss.length) return { ok: false, msg: 'Still needed: ' + miss.join(', ') };
      if (key === 'summary' && data.healthOverride !== 'Auto' && !String(data.healthRationale || '').trim()) return { ok: false, msg: 'Add a rationale for the health override.' };
    }
    Object.assign(e, { data, status: submit ? 'submitted' : 'draft', by: P.userId, at: new Date().toISOString(), noChange: false });
    if (submit) { delete e.note; if (P.program(prog).pm !== P.userId) notify(P.program(prog).pm, P.user().name + ' submitted ' + pname(prog, key) + '.'); }
    done(submit ? 'Submitted ' + pname(prog, key) : null);
    return { ok: true };
  };
  // One click: nothing changed since last month. Copies the prior month in full and submits.
  P.noChange = function (pid, prog, key) {
    if (!P.can.edit(prog, key, pid)) return { ok: false, msg: 'You do not have edit access to this section.' };
    const prev = P.prevPeriod(pid), pe = prev && P.entry(prev, prog, key);
    if (!pe) return { ok: false, msg: 'No prior month to carry forward.' };
    Object.assign(P.entry(pid, prog, key), { data: u.clone(pe.data), status: 'submitted', by: P.userId, at: new Date().toISOString(), noChange: true });
    done('Confirmed no change: ' + pname(prog, key));
    return { ok: true };
  };
  P.approve = function (pid, prog, key) {
    const e = P.entry(pid, prog, key);
    if (!P.can.manage(prog) || e.status !== 'submitted') return { ok: false, msg: 'Only submitted sections can be approved by the program manager.' };
    Object.assign(e, { status: 'approved', approvedBy: P.userId, approvedAt: new Date().toISOString() });
    done('Approved ' + pname(prog, key));
    return { ok: true };
  };
  P.approveAll = function (pid) {
    let n = 0;
    P.progress(pid).rows.forEach((r) => { if (r.status === 'submitted' && P.can.manage(r.prog)) { Object.assign(r.entry, { status: 'approved', approvedBy: P.userId, approvedAt: new Date().toISOString() }); n++; } });
    done(n ? 'Approved ' + n + ' submitted sections' : null);
    return n;
  };
  P.sendBack = function (pid, prog, key, note) {
    const e = P.entry(pid, prog, key);
    if (!P.can.manage(prog)) return { ok: false, msg: 'Only the program manager can return a section.' };
    Object.assign(e, { status: 'returned', note: note || 'Please review and resubmit.' });
    notify(P.program(prog).owners[key], pname(prog, key) + ' was returned: ' + e.note);
    done('Returned ' + pname(prog, key) + ' to ' + P.owner(prog, key).name);
    return { ok: true };
  };
  P.reopen = function (pid, prog, key) {
    const e = P.entry(pid, prog, key);
    if (!P.can.manage(prog) || P.period(pid).status === 'published') return { ok: false, msg: 'Cannot reopen.' };
    e.status = 'submitted';
    done('Reopened ' + pname(prog, key));
    return { ok: true };
  };
  P.attach = function (pid, prog, key, file, url) { const e = P.entry(pid, prog, key); (e.attachments = e.attachments || []).push({ name: file.name, size: file.size, by: P.userId, at: u.today(), url: url || null }); done('Attached ' + file.name + ' to ' + pname(prog, key)); };
  P.detach = function (pid, prog, key, i) { P.entry(pid, prog, key).attachments.splice(i, 1); done(); };

  // Reminders: one message per owner listing everything still outstanding.
  P.remind = function (pid, ownerId) {
    const by = {};
    P.progress(pid).pending.forEach((r) => { if (!ownerId || r.owner === ownerId) (by[r.owner] = by[r.owner] || []).push(pname(r.prog, r.key)); });
    Object.keys(by).forEach((o) => notify(o, 'Reminder: ' + by[o].length + ' update' + (by[o].length > 1 ? 's' : '') + ' due ' + u.dshort(P.period(pid).due) + ' — ' + by[o].join('; ') + '.'));
    const n = Object.keys(by).length;
    done(n ? 'Sent reminders to ' + n + ' contributor' + (n > 1 ? 's' : '') : null);
    return n;
  };
  // ---------------------------------------------------------------- setup: people, ownership, programs
  P.FUNCTIONS = ['Program Management Office', 'Program Management', 'Finance', 'Operations', 'Quality', 'Supply Chain', 'Engineering', 'Leadership'];
  P.savePeople = function (rows) {
    if (P.user().role !== 'Admin') return { ok: false, msg: 'Only the PMO lead can change people.' };
    if (rows.some((r) => !r.name)) return { ok: false, msg: 'Every person needs a name.' };
    const emails = rows.map((r) => (r.email || '').toLowerCase()).filter(Boolean);
    if (new Set(emails).size !== emails.length) return { ok: false, msg: 'Two people have the same email address.' };
    if (!rows.some((r) => r.role === 'Admin')) return { ok: false, msg: 'Keep at least one PMO lead.' };
    P.db.people = rows.map((r) => Object.assign({}, P.db.people.find((p) => p.id === r.id) || {}, r, { id: r.id || u.uid('p') }));
    done('Updated people and roles');
    return { ok: true };
  };
  P.saveOwners = function (map) {
    if (P.user().role !== 'Admin') return { ok: false, msg: 'Only the PMO lead can change ownership.' };
    P.db.programs.forEach((p) => { const m = map[p.id]; if (m) { p.pm = m.pm; Object.assign(p.owners, m.owners); } });
    P.db.programs = P.db.programs.slice(); done('Updated section ownership');
    return { ok: true };
  };
  P.addProgram = function (o) {
    if (P.user().role !== 'Admin') return { ok: false, msg: 'Only the PMO lead can add programs.' };
    if (!o.name || !o.short) return { ok: false, msg: 'Name and short name are required.' };
    const id = u.uid('g').replace('-', ''), owners = {};
    P.SECTIONS.forEach((s) => (owners[s.key] = o.pm));
    P.db.programs.push({ id, name: o.name, short: o.short, customer: o.customer || '', type: o.type || 'Production', pm: o.pm, owners });
    P.db.periods.forEach((per) => { // blank sections so the program appears in every period; open periods await first input
      P.db.entries[per.id][id] = {};
      P.SECTIONS.forEach((sec) => { const data = {}; sec.fields.forEach((f) => (data[f.k] = f.type === 'list' ? [] : f.type === 'select' && f.k === 'healthOverride' ? 'Auto' : null)); P.db.entries[per.id][id][sec.key] = { data, status: per.status === 'published' ? 'approved' : 'not_started', by: null, at: null, attachments: [] }; });
    });
    done('Added program ' + o.name);
    return { ok: true, id };
  };
  P.myNotices = () => P.db.notices.filter((n) => n.to === 'all' || n.to === P.userId).slice(0, 12);

  // ---------------------------------------------------------------- registers
  P.REG = {
    risks: { one: 'Risk / opportunity', prefix: 'R', fields: [
      { k: 'type', label: 'Type', type: 'select', options: ['Risk', 'Opportunity'] }, { k: 'title', label: 'Title', type: 'text', req: true },
      { k: 'programs', label: 'Programs affected', type: 'programs' }, { k: 'category', label: 'Category', type: 'select', options: ['Supplier', 'Cost', 'Schedule', 'Technical', 'Quality', 'Capacity', 'Resource', 'Contract'] },
      { k: 'prob', label: 'Probability', type: 'level' }, { k: 'impact', label: 'Impact', type: 'level' }, { k: 'trend', label: 'Trend', type: 'select', options: ['flat', 'up', 'down'] },
      { k: 'mitigation', label: 'Mitigation / capture plan', type: 'area' }, { k: 'owner', label: 'Owner', type: 'person' }, { k: 'ecd', label: 'Estimated completion', type: 'date' }, { k: 'status', label: 'Status', type: 'select', options: ['Open', 'Watching', 'Closed'] }],
      blank: { type: 'Risk', category: 'Supplier', prob: 2, impact: 2, trend: 'flat', status: 'Open' } },
    issues: { one: 'Issue', prefix: 'I', fields: [
      { k: 'title', label: 'Issue', type: 'text', req: true }, { k: 'programs', label: 'Programs affected', type: 'programs' }, { k: 'impact', label: 'Impact', type: 'area' },
      { k: 'recovery', label: 'Recovery plan', type: 'area' }, { k: 'owner', label: 'Owner', type: 'person' }, { k: 'ecd', label: 'Recovery date', type: 'date' },
      { k: 'escalated', label: 'Escalate to leadership', type: 'bool' }, { k: 'status', label: 'Status', type: 'select', options: ['Open', 'Closed'] }], blank: { status: 'Open', escalated: false } },
    actions: { one: 'Action', prefix: 'A', fields: [
      { k: 'title', label: 'Action', type: 'text', req: true }, { k: 'programs', label: 'Program', type: 'programs' }, { k: 'owner', label: 'Owner', type: 'person' },
      { k: 'due', label: 'Due date', type: 'date' }, { k: 'source', label: 'Source', type: 'select', options: ['Program review', 'Customer', 'Leadership', 'Risk mitigation', 'Corrective action'] }, { k: 'status', label: 'Status', type: 'select', options: ['Open', 'Done'] }],
      blank: { status: 'Open', source: 'Program review' } },
    decisions: { one: 'Decision / escalation', prefix: 'D', fields: [
      { k: 'type', label: 'Type', type: 'select', options: ['Decision', 'Escalation', 'Help needed'] }, { k: 'title', label: 'Subject', type: 'text', req: true }, { k: 'programs', label: 'Program', type: 'programs' },
      { k: 'ask', label: 'What leadership is asked to do', type: 'area' }, { k: 'owner', label: 'Requested by', type: 'person' }, { k: 'needBy', label: 'Needed by', type: 'date' }, { k: 'status', label: 'Status', type: 'select', options: ['Open', 'Closed'] }],
      blank: { type: 'Decision', status: 'Open' } },
    milestones: { one: 'Milestone', prefix: 'M', fields: [
      { k: 'name', label: 'Milestone', type: 'text', req: true }, { k: 'programs', label: 'Program', type: 'programs' }, { k: 'baseline', label: 'Baseline date', type: 'date' },
      { k: 'forecast', label: 'Forecast date', type: 'date' }, { k: 'done', label: 'Actual completion', type: 'date' }, { k: 'owner', label: 'Owner', type: 'person' }], blank: {} },
  };
  P.saveItem = function (reg, item) {
    const R = P.REG[reg], list = P.db[reg], T = u.today();
    const closedNow = ['Closed', 'Done'].includes(item.status);
    if (!item.programs || !item.programs.length) return { ok: false, msg: 'Choose at least one program.' };
    const miss = R.fields.filter((f) => f.req && u.nil(item[f.k]));
    if (miss.length) return { ok: false, msg: miss[0].label + ' is required.' };
    if (item.id) {
      const old = list.find((x) => x.id === item.id);
      Object.assign(old, item, { closed: closedNow ? old.closed || T : null, updated: T });
      done('Updated ' + R.one.toLowerCase() + ' ' + item.id);
    } else {
      const n = list.reduce((a, x) => Math.max(a, +x.id.split('-')[1] || 0), 0) + 1;
      list.push(Object.assign({}, item, { id: R.prefix + '-' + n, uid: R.prefix + '-' + Math.random().toString(36).slice(2, 10), created: T, closed: closedNow ? T : null }));
      done('Added ' + R.one.toLowerCase() + ': ' + (item.title || item.name));
    }
    return { ok: true };
  };
  P.closeItem = function (reg, id) { const it = P.db[reg].find((x) => x.id === id); it.status = reg === 'actions' ? 'Done' : 'Closed'; it.closed = u.today(); done('Closed ' + id); };
})();
