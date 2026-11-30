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
    const unmapped = shared() ? people.filter((p) => !p.email).length : 0;
    return `<div class="head"><div><h1>Setup</h1><div class="sub">People, roles, section ownership and data. ${admin ? '' : 'Only the PMO lead can make changes here.'}</div></div></div>
      <div class="card" style="margin-bottom:16px"><h2>Where the data lives</h2>
        ${shared() ? `<p>Shared: SharePoint lists on <b>${esc(P.backend.site)}</b>. Everyone who opens this page sees the same information, and each person signs in as themselves. Signed in as <b>${esc(P.spUser.Title)}</b> (${esc(P.spUser.Email || P.spUser.LoginName)}).</p>${unmapped ? `<div class="banner" style="background:var(--warn-bg);border-color:#f1d68a;color:var(--warn-ink)">${unmapped} ${unmapped === 1 ? 'person has' : 'people have'} no email address yet. Until you add it below they cannot be recognised when they sign in and will see a read-only view.</div>` : ''}`
        : '<p>Standalone: this browser only. Use the SharePoint web part for shared, multi-user storage.</p>'}
        <div class="btns"><button class="btn" data-act="export-data">⬇ Export all data (JSON)</button>${!shared() && admin ? '<label class="btn">⬆ Import data file<input type="file" id="importFile" accept=".json,application/json" hidden></label>' : ''}</div>
        <p class="small muted" style="margin-bottom:0">The export is a complete copy: use it as a backup, or to load this data into the SharePoint version on first run.</p></div>
      <div class="card" style="margin-bottom:16px" id="peopleForm"><h2>People and roles <small>${shared() ? 'the email must match the person’s Microsoft 365 sign-in' : 'email is used by the SharePoint version to recognise who is signed in'}</small></h2>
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
  const fail = (e) => { glog('✖ ' + (e.status === 403 ? 'You need to be a site owner to do this. Ask a site owner to open this page and run setup once.' : e.message)); P.toast('Setup did not finish. See the log.', true); };
  P.gateHTML = function () {
    const g = P.gate, wrap = (inner) => `<div style="max-width:760px;margin:6vh auto;padding:0 16px"><div class="card"><div class="brand" style="padding:0 0 12px;color:var(--ink)"><svg width="34" height="34" viewBox="0 0 34 34"><rect width="34" height="34" rx="8" fill="#1d3a66"/><path d="M7 22 17 8l10 14-10-4Z" fill="#6aabf1"/><path d="M17 18v8" stroke="#fff" stroke-width="2" stroke-linecap="round"/></svg><div><b style="color:var(--navy)">PMR Central</b><span style="color:var(--muted)">Monthly Program Review</span></div></div>${inner}<pre id="gatelog" class="small" style="background:var(--bg);border-radius:8px;padding:10px;max-height:180px;overflow:auto;white-space:pre-wrap;margin:14px 0 0"></pre></div></div>`;
    if (g.type === 'loading') return wrap('<p>Loading from SharePoint…</p>');
    if (g.type === 'error') return wrap(`<h2>Could not load from SharePoint</h2><p>${esc(g.message)}</p><div class="btns"><button class="btn pri" data-act="sp-retry">Try again</button></div>`);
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
