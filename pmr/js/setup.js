/*
 * PMR Central — setup: people and roles, section ownership, programs, data export / import,
 * and the first-run screens shown when the SharePoint lists do not exist yet.
 */
(function () {
  const P = (window.PMR = window.PMR || {});
  const u = P.u, esc = u.esc;
  const shared = () => P.backend.shared;
  const download = (name, text, type) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: type || 'application/json' })); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); };
  const sel = (attr, opts, v) => `<select class="in" ${attr}>${opts.map((o) => `<option value="${esc(o[0])}"${o[0] === v ? ' selected' : ''}>${esc(o[1])}</option>`).join('')}</select>`;

  // ================================================================ setup screen
  P.views.setup = function () {
    const admin = P.user().role === 'Admin', dis = admin ? '' : ' disabled', people = P.db.people, popts = people.map((p) => [p.id, p.name]);
    const unmapped = P.backend.name === 'sharepoint' ? people.filter((p) => !p.email).length : 0;
    return `<div class="head"><div><h1>Setup</h1><div class="sub">People, roles, section ownership and data. ${admin ? '' : 'Only the PMO lead can make changes here.'}</div></div></div>
      <div class="card" style="margin-bottom:16px"><h2>Where the data lives</h2>
        ${P.backend.name === 'sharepoint' ? `<p>Shared: SharePoint lists on <b>${esc(P.backend.site)}</b>. Everyone who opens this page sees the same information, and each person signs in as themselves. Signed in as <b>${esc(P.spUser.Title)}</b> (${esc(P.spUser.Email || P.spUser.LoginName)}).</p>${unmapped ? `<div class="banner" style="background:var(--warn-bg);border-color:#f1d68a;color:var(--warn-ink)">${unmapped} ${unmapped === 1 ? 'person has' : 'people have'} no email address yet. Until you add it below they cannot be recognised when they sign in and will see a read-only view.</div>` : ''}`
        : P.backend.name === 'folder' ? `<p>Shared folder: <b>${esc(P.backend.folderName())}</b>. Each update is a small file in that folder. Keep the folder in a SharePoint library that everyone syncs with OneDrive, and everyone who connects to it sees the same information.</p><div class="btns" style="margin-bottom:10px"><button class="btn" data-act="folder-pick">Choose a different folder</button>${P.folder.required ? '' : '<button class="btn" data-act="folder-off">Stop sharing (use this browser only)</button>'}</div>`
        : `<p>Standalone: this browser only.</p>${P.folder && P.folder.available && admin ? '<div class="note" style="border-color:var(--accent)"><h3 style="color:var(--ink)">Share with the team without installing anything</h3><p class="small">Keep the data in a folder inside a SharePoint library that everyone syncs with OneDrive. Each person opens this same file in Edge or Chrome and connects to that folder once.</p><button class="btn pri" data-act="folder-on">Use a shared folder…</button></div>' : ''}`}
        <div class="btns"><button class="btn" data-act="export-data">⬇ Export all data (JSON)</button>${!shared() && admin ? '<label class="btn">⬆ Import data file<input type="file" id="importFile" accept=".json,application/json" hidden></label>' : ''}</div>
        <p class="small muted" style="margin-bottom:0">The export is a complete copy: use it as a backup, or to load this data into the SharePoint version on first run.</p></div>
      <div class="card" style="margin-bottom:16px" id="peopleForm"><h2>People and roles <small>${P.backend.name === 'sharepoint' ? 'the email must match the person’s Microsoft 365 sign-in' : 'email is only needed by the SharePoint web part version'}</small></h2>
        <div class="scroll"><table><thead><tr><th>Name</th><th>Email</th><th>Function</th><th>Role</th><th>Job title</th></tr></thead><tbody id="peopleRows">${people.map((p) => personRow(p, dis)).join('')}</tbody></table></div>
        ${admin ? '<div class="btns" style="margin-top:12px"><button class="btn" data-act="person-add">+ Add person</button><span style="flex:1"></span><button class="btn pri" data-act="people-save">Save people</button></div>' : ''}
        <p class="small muted" style="margin-bottom:0">Roles: <b>Contributor</b> updates assigned sections · <b>PM</b> also approves for their programs · <b>Admin</b> (PMO lead) opens and publishes periods and manages setup · <b>Executive</b> is read-only.</p></div>
      <div class="card" style="margin-bottom:16px" id="ownerForm"><h2>Programs and section ownership <small>who updates each section, and who approves</small></h2>
        <div class="scroll"><table><thead><tr><th>Program</th><th>Program manager</th>${P.SECTIONS.map((s) => `<th>${esc(s.title)}</th>`).join('')}</tr></thead><tbody>
        ${P.db.programs.map((g) => `<tr data-prog="${g.id}"><td class="prog-name"><b>${esc(g.short)}</b><span>${esc(g.customer)}</span></td><td>${sel(`data-own="pm"${dis}`, popts, g.pm)}</td>${P.SECTIONS.map((s) => `<td>${sel(`data-own="${s.key}"${dis}`, popts, g.owners[s.key])}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
        ${admin ? '<div class="btns" style="margin-top:12px"><button class="btn" data-act="program-add">+ Add program</button><span style="flex:1"></span><button class="btn pri" data-act="owners-save">Save ownership</button></div>' : ''}</div>`;
  };
  function personRow(p, dis) {
    return `<tr data-id="${esc(p.id || '')}"><td><input class="in" data-p="name" value="${esc(p.name || '')}"${dis}></td><td><input class="in" type="email" data-p="email" value="${esc(p.email || '')}" placeholder="name@company.com"${dis}></td>
      <td>${sel(`data-p="fn"${dis}`, P.FUNCTIONS.map((f) => [f, f]), p.fn)}</td><td>${sel(`data-p="role"${dis}`, [['Contributor', 'Contributor'], ['PM', 'PM'], ['Admin', 'Admin'], ['Executive', 'Executive']], p.role || 'Contributor')}</td><td><input class="in" data-p="title" value="${esc(p.title || '')}"${dis}></td></tr>`;
  }
  Object.assign(P.act, {
    'export-data': () => download('PMR_Central_data_' + u.today() + '.json', P.exportData()),
    'person-add': () => document.getElementById('peopleRows').insertAdjacentHTML('beforeend', personRow({ fn: 'Finance', role: 'Contributor' }, '')),
    'people-save': () => {
      const rows = [...document.querySelectorAll('#peopleRows tr')].map((tr) => { const o = { id: tr.dataset.id || '' }; tr.querySelectorAll('[data-p]').forEach((el) => (o[el.dataset.p] = el.value.trim())); return o; }).filter((r) => r.name || r.id);
      P.run(P.savePeople(rows), 'People saved');
    },
    'owners-save': () => {
      const map = {};
      document.querySelectorAll('#ownerForm tr[data-prog]').forEach((tr) => { const m = (map[tr.dataset.prog] = { owners: {} }); tr.querySelectorAll('[data-own]').forEach((el) => { if (el.dataset.own === 'pm') m.pm = el.value; else m.owners[el.dataset.own] = el.value; }); });
      P.run(P.saveOwners(map), 'Ownership saved');
    },
    'program-add': () => P.modal(`<div class="dlg" id="progDlg"><header><h2>Add program</h2><button class="btn ghost" data-act="close">✕</button></header><div class="body">
      <div class="fld"><label>Program name</label><div><input class="in" data-g="name"></div></div><div class="fld"><label>Short name</label><div><input class="in" data-g="short" maxlength="18"></div></div>
      <div class="fld"><label>Customer</label><div><input class="in" data-g="customer"></div></div><div class="fld"><label>Type</label><div>${sel('data-g="type"', [['Production', 'Production'], ['Development', 'Development']], 'Production')}</div></div>
      <div class="fld"><label>Program manager</label><div>${sel('data-g="pm"', P.db.people.filter((p) => p.role === 'PM' || p.role === 'Admin').map((p) => [p.id, p.name]), '')}</div></div>
      <p class="small muted">Every section is assigned to the program manager to start with. Reassign sections in the ownership table.</p></div>
      <footer><button class="btn" data-act="close">Cancel</button><button class="btn pri" data-act="program-save">Add program</button></footer></div>`),
    'program-save': () => { const o = {}; document.querySelectorAll('#progDlg [data-g]').forEach((el) => (o[el.dataset.g] = el.value.trim())); if (P.run(P.addProgram(o), 'Program added')) P.modal(''); },
  });

  // ================================================================ first-run screens (SharePoint)
  const glog = (t) => { const el = document.getElementById('gatelog'); if (el) { el.textContent += t + '\n'; el.scrollTop = el.scrollHeight; } };
  const pickErr = (e) => { if (e && e.name !== 'AbortError') P.toast('Could not open the folder: ' + e.message, true); };
  const fail = (e) => { glog('✖ ' + (e.status === 403 ? 'You need to be a site owner to do this. Ask a site owner to open this page and run setup once.' : e.message)); P.toast('Setup did not finish. See the log.', true); };
  P.gateHTML = function () {
    const g = P.gate, wrap = (inner) => `<div style="max-width:760px;margin:6vh auto;padding:0 16px"><div class="card"><div class="brand" style="padding:0 0 12px;color:var(--ink)"><svg width="34" height="34" viewBox="0 0 34 34"><rect width="34" height="34" rx="8" fill="#1d3a66"/><path d="M7 22 17 8l10 14-10-4Z" fill="#6aabf1"/><path d="M17 18v8" stroke="#fff" stroke-width="2" stroke-linecap="round"/></svg><div><b style="color:var(--navy)">PMR Central</b><span style="color:var(--muted)">Monthly Program Review</span></div></div>${inner}<pre id="gatelog" class="small" style="background:var(--bg);border-radius:8px;padding:10px;max-height:180px;overflow:auto;white-space:pre-wrap;margin:14px 0 0"></pre></div></div>`;
    if (g.type === 'loading') return wrap('<p>Loading from SharePoint…</p>');
    if (g.type === 'error') return wrap(`<h2>Could not load from SharePoint</h2><p>${esc(g.message)}</p><div class="btns"><button class="btn pri" data-act="sp-retry">Try again</button></div>`);
    if (g.type === 'folder-unsupported') return wrap('<h2>Open this file in Microsoft Edge or Google Chrome</h2><p>The shared-folder version needs a browser that can read and write a folder you choose. Edge and Chrome on Windows or Mac can; Firefox, Safari and phones cannot.</p>');
    if (g.type === 'folder-connect') return wrap(g.first
      ? `<h2>Connect to the team’s PMR folder</h2><p>PMR Central keeps its information as small files in one shared folder. Choose that folder once and this browser will remember it.</p><ol class="bul"><li>In SharePoint, open the library that holds the PMR folder and choose <b>Sync</b> (or <b>Add shortcut to My files</b>) so it appears in File Explorer.</li><li>Click the button and pick that folder (for example <i>PMR Data</i>).</li><li>When the browser asks, allow it to view and edit files in the folder.</li></ol><div class="btns"><button class="btn pri" data-act="folder-pick">Choose the shared folder…</button>${P.folder.required ? '' : '<button class="btn" data-act="folder-off">Cancel</button>'}</div>`
      : `<h2>Reconnect to “${esc(g.name)}”</h2><p>The browser needs your permission again to open the shared folder. Choose <b>Allow on every visit</b> if it is offered and you will not be asked again.</p><div class="btns"><button class="btn pri" data-act="folder-allow">Reconnect</button><button class="btn" data-act="folder-pick">Choose a different folder…</button></div>`);
    if (g.type === 'folder-seed') return wrap(`<h2>Set up “${esc(g.name)}”</h2><p>${g.empty ? 'This folder is empty.' : 'This folder does not contain PMR Central data yet.'} Choose what to start with. You will become the PMO lead; everyone else just connects to the folder.</p>
      ${!g.empty ? '<div class="banner" style="background:var(--warn-bg);border-color:#f1d68a;color:var(--warn-ink)">The folder already has other files in it. Use a new, empty folder so nothing gets mixed up.</div>' : ''}
      <div class="grid g2">${!P.folder.required || P.COMPANY ? '<div class="note" style="border-color:var(--accent)"><h3 style="color:var(--ink)">Use the data in this copy</h3><p class="small">Copies what this file shows today (your programs, history and registers) into the folder.</p><button class="btn pri" data-act="folder-seed-local">Copy it to the folder</button></div>' : ''}
      <div class="note"${P.folder.required && !P.COMPANY ? ' style="border-color:var(--accent)"' : ''}><h3 style="color:var(--ink)">Import a data file</h3><p class="small">Load a PMR Central export (.json).</p><label class="btn">⬆ Choose file<input type="file" id="seedFile" accept=".json,application/json" hidden></label></div>
      <div class="note"><h3 style="color:var(--ink)">Demonstration data</h3><p class="small">Six fictional programs, for training or evaluation.</p><button class="btn" data-act="sp-seed-demo">Load demonstration data</button></div></div>
      <div class="btns" style="margin-top:12px"><button class="btn ghost" data-act="folder-pick">Choose a different folder…</button></div>`);
    if (g.type === 'whoami') return wrap(`<h2>Who are you?</h2><p>Pick your name so PMR Central shows your sections and records your updates under your name. This browser will remember it.</p><div class="fld"><label for="meSel">Your name</label><div><select class="in" id="meSel"><option value="">Select…</option>${P.db.people.map((p) => `<option value="${esc(p.id)}">${esc(p.name)} · ${esc(p.fn)}</option>`).join('')}</select></div></div><div class="btns"><button class="btn pri" data-act="whoami-save">Continue</button></div><p class="small muted" style="margin-bottom:0">Not listed? Ask the PMO lead to add you under Setup. There is no password: this copy relies on who can open the SharePoint folder, exactly like a shared file.</p>`);
    if (g.type === 'setup') return wrap(`<h2>Step 1 of 2 · Create the SharePoint lists</h2><p>PMR Central has not been set up on this site yet. It keeps its information in ${g.missing.length} SharePoint list${g.missing.length === 1 ? '' : 's'} on this site, which need to be created once by a <b>site owner</b>:</p><ul class="bul">${g.missing.map((m) => `<li>${esc(m)}</li>`).join('')}</ul><p class="small muted">Nothing outside this site is touched. Version history is switched on for every list.</p><div class="btns"><button class="btn pri" data-act="sp-provision">Create the lists</button></div>`);
    return wrap(`<h2>Step 2 of 2 · Choose the starting data</h2><p>The lists exist but are empty. Signed in as <b>${esc(P.spUser.Title)}</b>; you will become the PMO lead (administrator).</p>
      <div class="grid g2"><div class="note" style="border-color:var(--accent)"><h3 style="color:var(--ink)">Import a data file</h3><p class="small">Load a PMR Central export (.json), for example the copy that already holds your programs and last review.</p><label class="btn pri">⬆ Choose file<input type="file" id="seedFile" accept=".json,application/json" hidden></label></div>
      <div class="note"><h3 style="color:var(--ink)">Demonstration data</h3><p class="small">Six fictional programs with history, for training or evaluation. Not for a site that will hold real data.</p><button class="btn" data-act="sp-seed-demo">Load demonstration data</button></div></div>`);
  };
  async function seed(db) {
    document.querySelectorAll('#root button, #root input').forEach((b) => (b.disabled = true));
    glog('Writing ' + (db.programs.length * P.SECTIONS.length * db.periods.length) + ' section records and the registers. This takes a minute or two…');
    try { await P.backend.seedWith(db, glog); P.toast('Setup complete'); location.hash = '#/setup'; P.render(); } catch (e) { fail(e); document.querySelectorAll('#root button, #root input').forEach((b) => (b.disabled = false)); }
  }
  Object.assign(P.act, {
    'folder-on': () => P.folder.enable().catch(pickErr),
    'folder-pick': () => P.folder.reconnect(true).catch(pickErr),
    'folder-allow': () => P.folder.reconnect(false).catch(pickErr),
    'folder-off': () => { if (P.folder.active() && !P.gate && !confirm('Stop using the shared folder in this browser? The folder and its data are not changed.')) return; P.folder.disconnect(); },
    'folder-seed-local': async () => { const keepUser = P.userId; await P.localBackend.load(); const db = P.db; P.userId = keepUser; seed(db); },
    'whoami-change': () => { P.gate = { type: 'whoami' }; P.render(); },
    'whoami-save': () => { const v = document.getElementById('meSel').value; if (!v) return P.toast('Pick your name first', true); P.folder.setMe(v); },
    'sp-retry': () => P.start(),
    'sp-provision': async (el) => { el.disabled = true; try { await P.backend.provision(glog); await P.backend.load(); P.render(); } catch (e) { fail(e); el.disabled = false; } },
    'sp-seed-demo': () => { if (confirm('Load fictional demonstration data into this site?')) seed(P.seed()); },
  });
  const prev = P.onChange;
  P.onChange = function (e) {
    const f = e.target.files && e.target.files[0];
    if ((e.target.id === 'seedFile' || e.target.id === 'importFile') && f) {
      f.text().then((t) => {
        const r = P.importData(t);
        if (!r.ok) return P.toast(r.msg, true);
        if (e.target.id === 'seedFile') return seed(r.db);
        if (!confirm('Replace everything in this browser with the imported file?')) return;
        P.db = r.db; P.userId = (r.db.people.find((p) => p.role === 'Admin') || r.db.people[0]).id; P.ui.period = null; P.save(); P.run(null, 'Data imported');
      });
    } else if (prev) prev(e);
  };
})();
