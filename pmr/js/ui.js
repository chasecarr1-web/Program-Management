/*
 * PMR Central — application shell: navigation, period and user switching, shared UI helpers,
 * dialogs, tooltips and event delegation.
 */
(function () {
  const P = (window.PMR = window.PMR || {});
  const u = P.u, esc = u.esc;
  P.views = {};
  P.ui = { period: null, bell: false, raid: { prog: '', mine: false, closed: false } };

  // ---------------------------------------------------------------- shared fragments
  const H = (P.h = {
    rag(r, o = {}) {
      const R = P.RAG[r] || P.RAG.N;
      return `<span class="rag rag-${r}${o.big ? ' big' : ''}${o.stale ? ' stale' : ''}"${o.tip ? ` data-tip="${esc(o.tip + (o.stale ? ' — last month’s value; this month not submitted yet' : ''))}"` : ''}><i>${R.icon}</i>${o.short ? r === 'N' ? '' : r : esc(o.text || R.label)}</span>`;
    },
    trend(now, before) {
      const O = { N: 0, G: 1, Y: 2, R: 3 };
      if (!before || before === 'N' || now === 'N' || now === before) return '';
      return O[now] < O[before] ? '<span class="trend up" data-tip="Improved from last month">▲</span>' : '<span class="trend down" data-tip="Declined from last month">▼</span>';
    },
    st(status, href) {
      const L = { not_started: 'Not started', draft: 'Draft', submitted: 'Submitted', returned: 'Returned', approved: '✓ Approved' };
      return href ? `<a class="st st-${status}" href="${href}">${L[status]}</a>` : `<span class="st st-${status}">${L[status]}</span>`;
    },
    initials: (n) => n.split(' ').map((x) => x[0]).join('').slice(0, 2),
    who: (id) => esc(P.person(id).name),
    progs: (ids) => ids.map((x) => esc(P.program(x).short)).join(', '),
    due(iso, closed) {
      if (!iso) return '–';
      const d = u.days(u.today(), iso);
      return `<span class="nowrap${!closed && d < 0 ? ' late' : ''}">${u.dshort(iso)}${!closed && d < 0 ? ' · ' + -d + ' d late' : ''}</span>`;
    },
    icon: (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`,
    chart: (title, sub, svg) => `<div><div class="chart-t">${esc(title)}</div><div class="chart-s">${esc(sub)}</div>${svg}</div>`,
  });

  P.toast = function (msg, err) {
    const t = document.getElementById('toast');
    t.textContent = msg; t.className = 'on' + (err ? ' err' : '');
    clearTimeout(P._tt); P._tt = setTimeout(() => (t.className = ''), err ? 4200 : 2400);
  };
  // run a store operation, show the result, re-render
  P.run = function (res, okMsg) {
    if (res && res.ok === false) { P.toast(res.msg, true); return false; }
    if (okMsg) P.toast(okMsg);
    P.render(); return true;
  };

  // ---------------------------------------------------------------- shell
  const ICON = {
    dash: '<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>',
    my: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
    review: '<path d="M9 11l3 3 8-8"/><path d="M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9"/>',
    raid: '<path d="M12 3l9 16H3Z"/><path d="M12 10v4"/><path d="M12 17h.01"/>',
    hist: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    deck: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8"/><path d="M12 16v4"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><path d="M12 8h.01"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M19 12a7 7 0 0 0-.1-1.3l2-1.5-2-3.4-2.3.9a7 7 0 0 0-2.2-1.3L14 3h-4l-.4 2.4a7 7 0 0 0-2.2 1.3l-2.3-.9-2 3.4 2 1.5a7 7 0 0 0 0 2.6l-2 1.5 2 3.4 2.3-.9a7 7 0 0 0 2.2 1.3L10 21h4l.4-2.4a7 7 0 0 0 2.2-1.3l2.3.9 2-3.4-2-1.5c.1-.4.1-.9.1-1.3Z"/>',
  };
  function sideFoot(usr) {
    const opts = () => ['Admin', 'PM', 'Contributor', 'Executive'].map((role) => `<optgroup label="${role === 'PM' ? 'Program managers' : role === 'Admin' ? 'PMO' : role + 's'}">${P.db.people.filter((p) => p.role === role).map((p) => `<option value="${p.id}"${p.id === usr.id ? ' selected' : ''}>${esc(p.name)} · ${esc(p.fn)}</option>`).join('')}</optgroup>`).join('');
    if (!P.backend.shared) return `<label for="userSel">${P.db.org.real ? 'View as' : 'Demo: view as'}</label><select id="userSel">${opts()}</select><button class="linkbtn" data-act="reset">↺ ${P.db.org.real ? 'Reload data from file' : 'Reset demo data'}</button>`;
    // shared: you are who SharePoint says you are. The PMO lead may preview other roles.
    const real = P.viewer || P.person(P.realUserId), folder = P.backend.name === 'folder';
    return `<label>${folder ? 'You are' : 'Signed in'}</label><div style="color:#fff;font-weight:600">${esc(real.name)}</div><div style="color:#8fa3bf">${esc(real.fn)}</div>${folder ? '<button class="linkbtn" data-act="whoami-change">Not you? Change</button>' : ''}` +
      (P.realRole() === 'Admin' ? `<label for="userSel" style="margin-top:10px">Preview as</label><select id="userSel">${opts()}</select>` : '');
  }
  const syncPill = () => { const s = P.sync; return !P.backend.shared || !s ? '' : s.state === 'saving' ? '<span class="pill" id="syncPill">Saving…</span>' : s.state === 'error' ? `<span class="pill late" id="syncPill" data-tip="${esc(s.error)}">Not saved</span>` : `<span class="pill pub" id="syncPill" data-tip="${P.backend.name === 'folder' ? 'Stored as files in the shared folder; OneDrive carries changes to everyone else' : 'Stored in SharePoint lists on this site'}">✓ ${P.backend.savedLabel || 'Saved to SharePoint'}</span>`; };
  P.onSync = () => { const el = document.getElementById('syncPill'); if (el) el.outerHTML = syncPill(); };
  function shell(route) {
    const usr = P.user(), cur = P.currentPeriod(), per = P.period(P.ui.period);
    const mine = P.progress(cur.id, (r) => r.owner === usr.id && !P.isLive(r.entry)).total;
    const toReview = P.progress(cur.id, (r) => r.status === 'submitted' && P.can.manage(r.prog)).total;
    const link = (r, ic, label, cnt) => `<a href="#/${r}" class="${route === r.split('/')[0] ? 'on' : ''}">${H.icon(ICON[ic])}${label}${cnt ? `<span class="cnt">${cnt}</span>` : ''}</a>`;
    const left = u.days(u.today(), per.due);
    const pill = per.status === 'published' ? `<span class="pill pub">✓ Published ${u.dshort(per.publishedAt)}</span>`
      : `<span class="pill ${left < 0 ? 'late' : 'open'}">Open · updates due ${u.dshort(per.due)} (${left < 0 ? -left + ' d overdue' : left === 0 ? 'today' : left + ' d'})</span>`;
    const notices = P.myNotices();
    return `<div class="app" id="app">
      <aside class="side">
        <div class="brand"><svg width="34" height="34" viewBox="0 0 34 34"><rect width="34" height="34" rx="8" fill="#1d3a66"/><path d="M7 22 17 8l10 14-10-4Z" fill="#6aabf1"/><path d="M17 18v8" stroke="#fff" stroke-width="2" stroke-linecap="round"/></svg><div><b>PMR Central</b><span>Monthly Program Review</span></div></div>
        <nav>
          ${link('dashboard', 'dash', 'Portfolio Dashboard')}
          <div class="sep">Contribute</div>
          ${link('my', 'my', 'My Updates', mine)}
          ${link('raid/risks', 'raid', 'Risks, Issues & Actions')}
          <div class="sep">Program management</div>
          ${link('review', 'review', 'Review & Approve', toReview)}
          ${link('generate', 'deck', 'Generate Review')}
          ${link('history', 'hist', 'Reporting History')}
          <div class="sep">Reference</div>
          ${link('about', 'info', 'How it works')}
          ${usr.role === 'Admin' || P.backend.shared ? link('setup', 'gear', 'Setup') : ''}
        </nav>
        <div class="side-foot">${sideFoot(usr)}</div>
      </aside>
      <main>
        <header class="top noprint">
          <button class="menu" data-act="menu" aria-label="Menu">☰</button>
          <div><label for="periodSel">Period</label><select id="periodSel">${P.db.periods.slice().reverse().map((p) => `<option value="${p.id}"${p.id === per.id ? ' selected' : ''}>${u.plabel(p.id)}${p.status !== 'published' ? ' (open)' : ''}</option>`).join('')}</select></div>
          ${pill}${syncPill()}<div class="grow"></div>
          <button class="bell" data-act="bell" aria-label="Notifications">${H.icon('<path d="M6 8a6 6 0 0 1 12 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10 20a2 2 0 0 0 4 0"/>').replace('<svg', '<svg width="17" height="17"')}${notices.length ? `<i>${notices.length}</i>` : ''}</button>
          <div class="who"><span class="avatar">${H.initials(usr.name)}</span><div><b>${esc(usr.name)}</b><span class="muted">${esc(usr.title)}</span></div></div>
          ${P.ui.bell ? `<div class="pop">${notices.map((n) => `<div>${esc(n.text)}<time>${u.dlong(n.at.slice(0, 10))}</time></div>`).join('') || '<div class="muted">No notifications</div>'}</div>` : ''}
        </header>
        <div id="view"></div>
      </main>
    </div>`;
  }

  P.render = function () {
    const hash = (location.hash || '#/dashboard').slice(2).split('/'), route = hash[0] || 'dashboard';
    if (P.gate) { document.getElementById('root').innerHTML = P.gateHTML(); return; }
    if (!P.ui.period || !P.period(P.ui.period)) P.ui.period = P.currentPeriod().id;
    const y = window.scrollY, same = P._route === location.hash;
    document.getElementById('root').innerHTML = shell(route);
    const per = P.period(P.ui.period), v = document.getElementById('view');
    const banner = per.status === 'published' && per.id !== P.currentPeriod().id ? `<div class="banner noprint">You are viewing the published <b>${u.plabel(per.id)}</b> review. It is locked and read-only. <a href="#" data-act="period" data-id="${P.currentPeriod().id}">Return to ${u.plabel(P.currentPeriod().id)}</a></div>` : '';
    const who = !P.backend.shared ? '' : P.viewer ? `<div class="banner noprint" style="background:var(--warn-bg);border-color:#f1d68a;color:var(--warn-ink)">You are signed in as <b>${esc(P.viewer.name)}</b>, who has no role in PMR Central yet, so this is a read-only view. Ask the PMO lead to add your email address under Setup.</div>` : P.userId !== P.realUserId ? `<div class="banner noprint">Previewing as <b>${esc(P.user().name)}</b>. Anything you change is recorded under their name. <a href="#" data-act="preview-off">Stop previewing</a></div>` : '';
    const stray = P.backend.name === 'folder' && P.strays && P.strays.length ? `<div class="banner noprint" style="background:var(--warn-bg);border-color:#f1d68a;color:var(--warn-ink)"><b>${P.strays.length} unexpected file${P.strays.length === 1 ? '' : 's'} in the shared folder.</b> This usually means OneDrive kept two versions of the same update. Open the folder, compare, and delete the copy you do not need: ${P.strays.slice(0, 4).map(esc).join(', ')}</div>` : '';
    v.innerHTML = who + stray + banner + (P.views[route] || P.views.dashboard)(...hash.slice(1));
    P._route = location.hash;
    window.scrollTo(0, same ? y : 0);
    P.fitSlides();
    if (P.afterRender) P.afterRender(route);
  };
  P.fitSlides = () => document.querySelectorAll('.slide-wrap').forEach((w) => w.firstElementChild.style.setProperty('--s', w.clientWidth / 1280));
  P.go = (hash) => { if (location.hash === hash) P.render(); else location.hash = hash; };

  // ---------------------------------------------------------------- generic field inputs (sections + registers)
  P.input = function (f, v, o = {}) {
    const a = `data-k="${f.k}" data-t="${f.type}" id="f-${f.k}"${o.ro ? ' disabled' : ''}`;
    const cls = 'in' + (o.changed ? ' changed' : '');
    const val = u.nil(v) ? '' : v;
    switch (f.type) {
      case 'money': return `<div class="affix"><span>$</span><input class="${cls}" type="number" step="any" inputmode="decimal" ${a} value="${esc(val)}"></div>`;
      case 'pct': return `<div class="affix"><input class="${cls}" type="number" step="any" inputmode="decimal" ${a} value="${esc(val)}"><span>%</span></div>`;
      case 'num': return `<input class="${cls}" style="max-width:220px" type="number" step="any" inputmode="decimal" ${a} value="${esc(val)}">`;
      case 'date': return `<input class="${cls}" style="max-width:220px" type="date" ${a} value="${esc(val)}">`;
      case 'area': return `<textarea class="${cls}" ${a}>${esc(val)}</textarea>`;
      case 'list': return `<textarea class="${cls}" ${a} placeholder="One item per line">${esc((v || []).join('\n'))}</textarea>`;
      case 'select': return `<select class="${cls}" style="max-width:260px" ${a}>${f.options.map((x) => `<option${x === v ? ' selected' : ''}>${esc(x)}</option>`).join('')}</select>`;
      case 'level': return `<select class="${cls}" style="max-width:260px" ${a}>${[1, 2, 3, 4].map((x) => `<option value="${x}"${x === v ? ' selected' : ''}>${['Low', 'Medium', 'High', 'Very high'][x - 1]}</option>`).join('')}</select>`;
      case 'person': return `<select class="${cls}" style="max-width:320px" ${a}>${P.db.people.map((p) => `<option value="${p.id}"${p.id === v ? ' selected' : ''}>${esc(p.name)} · ${esc(p.fn)}</option>`).join('')}</select>`;
      case 'bool': return `<label class="chk"><input type="checkbox" ${a}${v ? ' checked' : ''}> Yes</label>`;
      case 'programs': return `<div class="chk" ${a}>${P.db.programs.map((p) => `<label><input type="checkbox" value="${p.id}"${(v || []).includes(p.id) ? ' checked' : ''}> ${esc(p.short)}</label>`).join('')}</div>`;
      default: return `<input class="${cls}" type="text" ${a} value="${esc(val)}">`;
    }
  };
  P.readForm = function (root, fields) {
    const out = {};
    fields.forEach((f) => {
      const el = root.querySelector(`[data-k="${f.k}"]`);
      if (!el) return;
      if (f.type === 'programs') out[f.k] = [...el.querySelectorAll('input:checked')].map((x) => x.value);
      else if (f.type === 'bool') out[f.k] = el.checked;
      else if (['money', 'pct', 'num', 'level'].includes(f.type)) out[f.k] = el.value === '' ? null : +el.value;
      else if (f.type === 'list') out[f.k] = el.value.split('\n').map((x) => x.trim()).filter(Boolean);
      else out[f.k] = f.type === 'date' ? el.value || null : el.value.trim();
    });
    return out;
  };

  // ---------------------------------------------------------------- dialogs
  P.modal = function (html) { const m = document.getElementById('modal'); m.innerHTML = html; m.className = html ? 'on' : ''; const f = m.querySelector('input,textarea,select'); if (f) f.focus(); };
  P.itemDialog = function (reg, id, preset) {
    const R = P.REG[reg], it = id ? P.db[reg].find((x) => x.id === id) : Object.assign({ owner: P.userId, programs: P.ui.raid.prog ? [P.ui.raid.prog] : [] }, R.blank, preset || {});
    const ro = !P.can.register(id ? it : null) || P.period(P.ui.period).status === 'published';
    P.modal(`<div class="dlg" data-reg="${reg}" data-id="${id || ''}"><header><h2>${id ? esc(it.id) + ' · ' : 'New '}${esc(R.one)}</h2><button class="btn ghost" data-act="close">✕</button></header>
      <div class="body">${R.fields.map((f) => `<div class="fld"><label for="f-${f.k}">${esc(f.label)}</label><div>${P.input(f, it[f.k], { ro })}</div></div>`).join('')}</div>
      <footer>${ro ? '' : id && !it.closed && reg !== 'milestones' ? `<button class="btn" data-act="item-close">Mark ${reg === 'actions' ? 'done' : 'closed'}</button>` : ''}<span style="flex:1"></span><button class="btn" data-act="close">Cancel</button>${ro ? '' : '<button class="btn pri" data-act="item-save">Save</button>'}</footer></div>`);
  };

  // ---------------------------------------------------------------- events
  P.act = {
    menu: () => document.getElementById('app').classList.toggle('nav-open'),
    bell: () => { P.ui.bell = !P.ui.bell; P.render(); },
    reset: () => { if (confirm('Reset the prototype to its original data? Your changes in this browser will be discarded.')) { P.reset(); P.ui.period = null; P.go('#/dashboard'); P.toast('Demo data reset'); } },
    close: () => P.modal(''),
    'preview-off': () => { P.userId = P.realUserId; P.render(); },
    period: (el) => { P.ui.period = el.dataset.id; P.render(); },
    'item-new': (el) => P.itemDialog(el.dataset.reg),
    'item-open': (el) => P.itemDialog(el.dataset.reg, el.dataset.id),
    'item-save': (el) => { const d = el.closest('.dlg'), reg = d.dataset.reg; const item = P.readForm(d, P.REG[reg].fields); if (d.dataset.id) item.id = d.dataset.id; if (P.run(P.saveItem(reg, item), 'Saved')) P.modal(''); },
    'item-close': (el) => { const d = el.closest('.dlg'); P.closeItem(d.dataset.reg, d.dataset.id); P.modal(''); P.run(null, 'Closed ' + d.dataset.id); },
  };
  // Load (local: instant; SharePoint: a few requests), then draw. Problems show a retry screen.
  P.start = function () {
    P.gate = { type: 'loading' }; P.render();
    return Promise.resolve().then(() => P.load()).then(() => { if (P.gate && P.gate.type === 'loading') P.gate = null; P.render(); })
      .catch((e) => { P.gate = { type: 'error', message: e.status === 403 ? 'You do not have access to the PMR lists on this site.' : e.message || String(e) }; P.render(); });
  };
  P.boot = function () {
    document.addEventListener('click', (e) => {
      const el = e.target.closest('[data-act]');
      if (el) { e.preventDefault(); const fn = P.act[el.dataset.act]; if (fn) fn(el, e); return; }
      const row = e.target.closest('tr[data-href]');
      if (row && !e.target.closest('a,button,input,select')) { P.go(row.dataset.href); return; }
      if (e.target.id === 'modal') P.modal('');
      if (P.ui.bell && !e.target.closest('.pop')) { P.ui.bell = false; P.render(); }
    });
    document.addEventListener('change', (e) => {
      if (e.target.id === 'userSel') { P.userId = e.target.value; if (!P.backend.shared) P.save(); P.render(); P.toast('Now viewing as ' + P.user().name + ' (' + P.user().fn + ')'); }
      else if (e.target.id === 'periodSel') { P.ui.period = e.target.value; P.render(); }
      else if (e.target.dataset.filter) { const k = e.target.dataset.filter; P.ui.raid[k] = e.target.type === 'checkbox' ? e.target.checked : e.target.value; P.render(); }
      else if (P.onChange) P.onChange(e);
    });
    document.addEventListener('input', (e) => { if (P.onInput) P.onInput(e); });
    const tip = document.getElementById('tip');
    document.addEventListener('mousemove', (e) => {
      const el = e.target.closest && e.target.closest('[data-tip]');
      if (!el) { tip.style.display = 'none'; return; }
      tip.textContent = el.dataset.tip; tip.style.display = 'block';
      const w = tip.offsetWidth, x = Math.min(window.innerWidth - w - 8, e.clientX + 12);
      tip.style.left = Math.max(8, x) + 'px'; tip.style.top = (e.clientY + 16 + tip.offsetHeight > window.innerHeight ? e.clientY - tip.offsetHeight - 10 : e.clientY + 16) + 'px';
    });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') P.modal(''); });
    window.addEventListener('hashchange', () => { P.ui.bell = false; P.render(); if (P.backend.refresh) P.backend.refresh(); });
    window.addEventListener('resize', P.fitSlides);
    return P.start();
  };
})();
