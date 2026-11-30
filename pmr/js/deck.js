/*
 * PMR Central — review generation.
 * One slide list (deckModel) rendered two ways: HTML (on-screen preview and print-to-PDF) and
 * a native PowerPoint file with editable tables and charts (PptxGenJS). Nobody edits slides.
 */
(function () {
  const P = (window.PMR = window.PMR || {});
  const u = P.u, esc = u.esc, H = P.h || {};
  P.ui = P.ui || {};
  P.ui.deck = { safety: true, detail: true, registers: true, record: true };

  P.deckModel = function (pid, o) {
    o = o || P.ui.deck;
    const per = P.period(pid), s = [{ type: 'title' }];
    if (o.safety && per.safety) s.push({ type: 'safety', title: 'Safety Moment' });
    s.push({ type: 'exec', title: 'Executive Summary' }, { type: 'portfolio', title: 'Program Stoplight' });
    P.db.programs.forEach((p) => { s.push({ type: 'program', prog: p.id, title: p.name + ' | Summary' }); if (o.detail) s.push({ type: 'status', prog: p.id, title: p.name + ' | Status & Outlook' }); });
    if (o.registers) s.push({ type: 'risks', title: 'Top Risks & Opportunities' }, { type: 'actions', title: 'Actions' }, { type: 'decisions', title: 'Decisions & Escalations' });
    if (o.record) s.push({ type: 'record', title: 'Submission & Approval Record' });
    return s;
  };
  const deckState = (pid) => { const pr = P.progress(pid), per = P.period(pid); return { final: per.status === 'published' || pr.approved === pr.total, pr, per }; };
  const footText = (pid) => { const st = deckState(pid); return (P.db.org.marking ? P.db.org.marking + ' · ' : '') + P.db.org.name + ' · Monthly Program Review · ' + u.plabel(pid) + ' · ' + (st.per.status === 'published' ? 'Published ' + u.dlong(st.per.publishedAt) : st.final ? 'All sections approved' : 'DRAFT — ' + (st.pr.total - st.pr.approved) + ' of ' + st.pr.total + ' sections not yet approved'); };
  const topRisks = (pid, prog, n) => P.risks(pid, prog).filter((r) => r.type === 'Risk').sort((a, b) => P.score(b) - P.score(a)).slice(0, n);
  const clip = (s, n) => { s = String(s || ''); return s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s; };
  const actionList = (pid) => { const d = P.asOf(pid); return P.actions(pid).filter((a) => a.due && (P.overdue(a, d) || u.days(d, a.due) <= 30)).sort((a, b) => (a.due < b.due ? -1 : 1)).slice(0, 13); };
  const approvals = (pid) => P.db.programs.map((p) => { const pr = P.progress(pid, (r) => r.prog === p.id); const last = pr.rows.map((r) => r.entry.approvedAt || r.entry.at || '').sort().pop(); return { p, pr, last: last ? last.slice(0, 10) : null }; });

  // ================================================================ HTML slides
  function slideHTML(s, pid, i, n) {
    const per = P.period(pid), foot = `<div class="foot"><span>${esc(footText(pid))}</span><span>${i + 1} / ${n}</span></div>`;
    const wrap = (inner, cls) => `<div class="slide-wrap"><div class="slide ${cls || ''}">${inner}${foot}</div></div>`;
    const h1 = (extra) => `<h1>${esc(s.title)}<span class="grow"></span>${extra || ''}</h1>`;
    const ul = (a, max) => (a && a.length ? `<ul>${a.slice(0, max || 6).map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : '<p class="muted">None recorded</p>');
    if (s.type === 'title') return wrap(`<h1>${esc(P.db.org.review)}</h1><div class="rule"></div><p>${esc(P.db.org.name)}</p><p>${u.plabel(pid)} reporting period${per.reviewDate ? ' · presented ' + u.dlong(per.reviewDate) : ''}</p>`, 'title');
    if (s.type === 'safety') return wrap(h1() + `<p class="lead" style="font-size:26px;margin-top:60px;max-width:900px">${esc(per.safety)}</p>`);
    if (s.type === 'exec') {
      const ex = P.execSummary(pid);
      return wrap(h1() + `<div class="cols c32"><div>${per.note ? `<p class="lead">${esc(per.note)}</p>` : ''}<h2>Portfolio</h2>${ul(ex.bullets)}</div><div><h2>Needs leadership attention</h2>${ex.attention.slice(0, 7).map((a) => `<div class="att" style="padding:6px 0"><span class="sev sev${a.sev}">${a.sev === 3 ? '■' : '▲'}</span><div style="font-size:13px"><b>${esc(P.program(a.prog).short)}</b> · ${esc(clip(a.text, 150))}</div></div>`).join('') || '<p class="muted">Nothing flagged</p>'}</div></div>`);
    }
    if (s.type === 'portfolio') {
      const prev = P.prevPeriod(pid);
      return wrap(h1(`<small>▲ improved · ▼ declined vs ${prev ? u.pshort(prev) : 'prior'}</small>`) + `<table><thead><tr><th>Program</th><th>Customer</th><th>PM</th><th>Overall</th>${P.DIMS.map((d) => `<th class="c">${d.label}</th>`).join('')}</tr></thead><tbody>${P.db.programs.map((p) => { const h = P.health(p.id, pid), hp = prev ? P.health(p.id, prev) : null; return `<tr><td><b>${esc(p.name)}</b></td><td>${esc(p.customer)}</td><td class="nowrap">${H.who(p.pm)}</td><td class="nowrap">${H.rag(h.rag)}${H.trend(h.rag, hp && hp.rag)}</td>${P.DIMS.map((d) => `<td class="c">${H.rag(h.dims[d.key].rag, { short: true })}</td>`).join('')}</tr>`; }).join('')}</tbody></table>
        <p class="small muted" style="margin-top:14px">Status is calculated from submitted data using one rule set for every program. ● Green on track · ▲ Yellow watch · ■ Red off track · – not rated.</p>`);
    }
    if (s.type === 'program') {
      const h = P.health(s.prog, pid), sm = P.eff(s.prog, pid, 'summary'), charts = P.programCharts(s.prog, pid, { w: 400, h: 150 });
      const perf = `<div><h2>Performance to budget</h2><table class="num tight"><thead><tr><th></th><th class="r">Mo. actual</th><th class="r">Mo. budget</th><th class="r">YTD actual</th><th class="r">YTD budget</th></tr></thead><tbody>${P.perfRows(s.prog, pid).map(([l, a, b, ya, yb, f, low]) => `<tr><td>${l}</td><td class="r ${P.varClass(a, b, low)}"><b>${f(a)}</b></td><td class="r">${f(b)}</td><td class="r ${P.varClass(ya, yb, low)}"><b>${f(ya)}</b></td><td class="r">${f(yb)}</td></tr>`).join('')}</tbody></table></div>`;
      const risks = `<div><h2>Program risks and mitigation</h2><table class="tight" style="font-size:11.5px"><tbody>${topRisks(pid, s.prog, 4).map((r) => `<tr><td>${H.rag(P.riskRag(r), { short: true })}</td><td><b>${esc(clip(r.title, 60))}</b><br>${esc(clip(r.mitigation, 90))}</td><td class="nowrap">${u.dshort(r.ecd)}</td></tr>`).join('') || '<tr><td class="muted">No open risks</td></tr>'}</tbody></table></div>`;
      return wrap(h1(H.rag(h.rag, { big: true })) + `<p style="margin:-4px 0 10px;font-size:14px"><b>${esc((!sm.stale && sm.data.headline) || h.reason)}</b></p><div class="cols c3" style="grid-template-rows:1fr 1fr;gap:12px 18px">${perf}${charts.slice(0, 4).map((c) => `<div>${c}</div>`).join('')}${risks}</div>`);
    }
    if (s.type === 'status') {
      const E = (k) => P.eff(s.prog, pid, k).data, sm = P.eff(s.prog, pid, 'summary'), iss = P.issues(pid, s.prog), dec = P.decisions(pid, s.prog), ms = P.milestones(pid, s.prog).filter((m) => !m.done).slice(0, 4);
      const fn = [['Operations', E('delivery').commentary], ['Quality', E('quality').commentary], ['Supply chain', E('supply').commentary], ['Engineering', E('engineering').techStatus], ['Contract', E('customer').contract]].filter((x) => x[1]);
      return wrap(h1(H.rag(P.health(s.prog, pid).rag, { big: true })) + `<div class="cols c3" style="font-size:13px"><div><h2>Key accomplishments</h2>${ul(sm.stale ? [] : sm.data.accomplishments, 5)}<h2>Priorities, next 30 days</h2>${ul(sm.data.priorities, 5)}</div>
        <div><h2>Issues and recovery plans</h2>${iss.length ? `<ul>${iss.slice(0, 3).map((x) => `<li><b>${esc(x.title)}.</b> ${esc(clip(x.recovery, 110))} (${H.who(x.owner)}, ${u.dshort(x.ecd)})</li>`).join('')}</ul>` : '<p class="muted">No open issues</p>'}
          <h2>Decisions and escalations</h2>${dec.length ? `<ul>${dec.slice(0, 3).map((x) => `<li><b>${esc(x.type)}: ${esc(x.title)}.</b> ${esc(clip(x.ask, 100))} Needed by ${u.dshort(x.needBy)}.</li>`).join('')}</ul>` : '<p class="muted">None</p>'}
          ${ms.length ? `<h2>Upcoming milestones</h2><table class="tight" style="font-size:12px"><tbody>${ms.map((m) => { const st = P.msState(m); return `<tr><td>${esc(m.name)}</td><td class="nowrap">${u.dshort(m.forecast)}</td><td>${H.rag(st.rag, { short: true })}</td></tr>`; }).join('')}</tbody></table>` : ''}</div>
        <div><h2>Functional status</h2>${fn.map(([l, t]) => `<p style="margin:0 0 9px"><b>${l}.</b> ${esc(clip(t, 230))}</p>`).join('')}</div></div>`);
    }
    if (s.type === 'risks') { const rs = P.risks(pid).sort((a, b) => (a.type === b.type ? P.score(b) - P.score(a) : a.type === 'Risk' ? -1 : 1)); return wrap(h1(`<small>${rs.length} open</small>`) + `<div class="cols" style="grid-template-columns:1fr auto"><table class="tight" style="font-size:12px"><thead><tr><th>ID</th><th>Risk</th><th>Programs</th><th class="c">Rating</th><th>Mitigation</th><th>Owner</th><th>ECD</th></tr></thead><tbody>${rs.slice(0, 11).map((r) => `<tr><td>${r.id.replace('R-', '')}</td><td><b>${esc(clip(r.title, 62))}</b>${r.type === 'Opportunity' ? ' <span class="tag cf">Opp.</span>' : ''}</td><td>${esc(H.progs(r.programs))}</td><td class="c">${r.type === 'Risk' ? H.rag(P.riskRag(r), { text: P.LEVEL[r.prob] + '×' + P.LEVEL[r.impact] }) : '–'}</td><td>${esc(clip(r.mitigation, 80))}</td><td class="nowrap">${H.who(r.owner)}</td><td class="nowrap">${u.dshort(r.ecd)}</td></tr>`).join('')}</tbody></table><div>${P.matrix(rs)}</div></div>`); }
    if (s.type === 'actions') { const d = P.asOf(pid), as = actionList(pid), all = P.actions(pid); return wrap(h1(`<small>${all.length} open · ${all.filter((a) => P.overdue(a, d)).length} overdue</small>`) + `<table class="tight"><thead><tr><th>ID</th><th>Action</th><th>Program</th><th>Owner</th><th>Due</th><th>Status</th></tr></thead><tbody>${as.map((a) => `<tr><td>${a.id}</td><td><b>${esc(a.title)}</b></td><td>${esc(H.progs(a.programs))}</td><td class="nowrap">${H.who(a.owner)}</td><td class="nowrap">${u.dshort(a.due)}</td><td>${P.overdue(a, d) ? `<span class="late">${u.days(a.due, d)} d overdue</span>` : 'Open'}</td></tr>`).join('')}</tbody></table><p class="small muted" style="margin-top:10px">Overdue and due within 30 days. Full list in the action register.</p>`); }
    if (s.type === 'decisions') { const ds = P.decisions(pid).sort((a, b) => (a.needBy < b.needBy ? -1 : 1)); return wrap(h1() + (ds.length ? `<table><thead><tr><th>Type</th><th>Subject</th><th>Program</th><th>Ask of leadership</th><th>Requested by</th><th>Needed by</th></tr></thead><tbody>${ds.map((x) => `<tr><td><span class="tag ${x.type === 'Escalation' ? 'ch' : 'cf'}">${esc(x.type)}</span></td><td><b>${esc(x.title)}</b></td><td>${esc(H.progs(x.programs))}</td><td>${esc(x.ask)}</td><td class="nowrap">${H.who(x.owner)}</td><td class="nowrap">${u.dshort(x.needBy)}</td></tr>`).join('')}</tbody></table>` : '<p class="lead">No decisions or escalations are open.</p>')); }
    return wrap(h1() + `<table><thead><tr><th>Program</th><th>Program manager</th><th class="c">Sections approved</th><th>Last update</th><th>Contributors</th></tr></thead><tbody>${approvals(pid).map(({ p, pr, last }) => `<tr><td><b>${esc(p.name)}</b></td><td>${H.who(p.pm)}</td><td class="c">${pr.approved} of ${pr.total}</td><td>${last ? u.dlong(last) : '–'}</td><td class="small">${[...new Set(Object.values(p.owners))].map(H.who).join(', ')}</td></tr>`).join('')}</tbody></table><p class="small muted" style="margin-top:14px">Every figure in this review was entered once by its owner and approved by the program manager. ${esc(footText(pid))}.</p>`);
  }
  P.deckHTML = (pid) => { const m = P.deckModel(pid); return m.map((s, i) => slideHTML(s, pid, i, m.length)).join(''); };

  // ================================================================ PowerPoint
  const K = { navy: '0B1A30', navy2: '12284A', ink: '16202E', muted: '5D6B7E', line: 'E1E6ED', blue: '257DE0', G: ['E3F6E6', '0A6B19'], Y: ['FFF2CF', '7A5200'], R: ['FDE5E5', 'A81F20'], N: ['EDF0F4', '8A96A6'] };
  const ragCell = (r, text) => ({ text: text || P.RAG[r].icon + ' ' + P.RAG[r].label, options: { fill: { color: K[r][0] }, color: K[r][1], bold: true, align: 'center' } });
  const th = (t, o) => ({ text: t, options: Object.assign({ bold: true, color: 'FFFFFF', fill: { color: K.navy2 }, fontSize: 9 }, o || {}) });
  const TB = { border: { type: 'solid', pt: 0.5, color: K.line }, fontFace: 'Segoe UI', fontSize: 10, color: K.ink, valign: 'middle', margin: [3, 5, 3, 5] };

  P.buildPptx = function (pid, Lib, opts) {
    const Pptx = Lib || window.PptxGenJS, pptx = new Pptx(), per = P.period(pid);
    pptx.layout = 'LAYOUT_WIDE'; pptx.title = P.db.org.review + ' ' + u.plabel(pid); pptx.company = P.db.org.name;
    pptx.defineSlideMaster({ title: 'BODY', background: { color: 'FFFFFF' }, objects: [{ rect: { x: 0.4, y: 0.98, w: 12.53, h: 0.035, fill: { color: K.navy } } }, { text: { text: footText(pid), options: { x: 0.4, y: 7.08, w: 11, h: 0.28, fontFace: 'Segoe UI', fontSize: 8, color: '8A96A6' } } }], slideNumber: { x: 12.3, y: 7.08, w: 0.6, h: 0.28, fontFace: 'Segoe UI', fontSize: 8, color: '8A96A6' } });
    const body = (title, rag) => { const sl = pptx.addSlide({ masterName: 'BODY' }); sl.addText(title, { x: 0.4, y: 0.32, w: 10.4, h: 0.6, fontFace: 'Segoe UI', fontSize: 24, bold: true, color: K.navy }); if (rag) sl.addText(P.RAG[rag].icon + ' ' + P.RAG[rag].label, { x: 11.2, y: 0.38, w: 1.73, h: 0.45, fontFace: 'Segoe UI', fontSize: 14, bold: true, align: 'center', color: K[rag][1], fill: { color: K[rag][0] } }); return sl; };
    const band = (sl, t, x, y, w) => sl.addText(t, { x, y, w, h: 0.28, fontFace: 'Segoe UI', fontSize: 11, bold: true, color: 'FFFFFF', fill: { color: K.navy2 }, margin: [0, 6, 0, 6] });
    const bullets = (sl, items, x, y, w, h, fs) => sl.addText(items.length ? items.map((t) => ({ text: t, options: { bullet: true, breakLine: true, paraSpaceAfter: 5 } })) : 'None recorded', { x, y, w, h, fontFace: 'Segoe UI', fontSize: fs || 12, color: items.length ? K.ink : K.muted, valign: 'top' });
    const chart = (sl, type, title, labels, series, x, y, w, h, fmt) => { if (!series[0].values.some((v) => v != null)) return; sl.addChart(type, series.map((s) => ({ name: s.name, labels, values: s.values.map((v) => (v == null ? '' : +(+v).toFixed(2))) })), { x, y, w, h, barDir: 'col', chartColors: series.length > 1 ? [K.blue, K.muted] : [K.blue], showTitle: true, title, titleFontSize: 10, titleFontFace: 'Segoe UI', titleColor: K.ink, showLegend: series.length > 1, legendPos: 'b', legendFontSize: 8, catAxisLabelFontSize: 8, valAxisLabelFontSize: 8, valAxisLabelFormatCode: fmt || '#,##0', valGridLine: { color: K.line, size: 0.5 }, catAxisLabelColor: K.muted, valAxisLabelColor: K.muted, lineSize: 2, lineDataSymbolSize: 6, barGapWidthPct: 60 }); };

    P.deckModel(pid, opts).forEach((s) => {
      if (s.type === 'title') {
        const sl = pptx.addSlide(); sl.background = { color: K.navy };
        sl.addText(P.db.org.review, { x: 0.9, y: 2.4, w: 11, h: 1, fontFace: 'Segoe UI', fontSize: 44, bold: true, color: 'FFFFFF' });
        sl.addShape(pptx.ShapeType.rect, { x: 0.9, y: 3.55, w: 1.3, h: 0.06, fill: { color: '6AABF1' } });
        sl.addText([{ text: P.db.org.name, options: { breakLine: true } }, { text: u.plabel(pid) + ' reporting period' + (per.reviewDate ? ' · presented ' + u.dlong(per.reviewDate) : '') }], { x: 0.9, y: 3.8, w: 11, h: 1, fontFace: 'Segoe UI', fontSize: 20, color: 'B6C8E2' });
        sl.addText(footText(pid), { x: 0.9, y: 6.9, w: 11.5, h: 0.3, fontFace: 'Segoe UI', fontSize: 9, color: '8FA3BF' });
      } else if (s.type === 'safety') {
        body(s.title).addText(per.safety, { x: 0.8, y: 2.2, w: 10.5, h: 2.5, fontFace: 'Segoe UI', fontSize: 26, bold: true, color: K.navy2, valign: 'top' });
      } else if (s.type === 'exec') {
        const sl = body(s.title), ex = P.execSummary(pid);
        band(sl, 'Portfolio', 0.4, 1.2, 7.3); bullets(sl, (per.note ? [per.note] : []).concat(ex.bullets), 0.4, 1.55, 7.3, 5.3, 13);
        band(sl, 'Needs leadership attention', 8.0, 1.2, 4.93); bullets(sl, ex.attention.slice(0, 7).map((a) => P.program(a.prog).short + ' · ' + clip(a.text, 150)), 8.0, 1.55, 4.93, 5.3, 10.5);
      } else if (s.type === 'portfolio') {
        const sl = body(s.title);
        const rows = [[th('Program'), th('Customer'), th('PM'), th('Overall', { align: 'center' })].concat(P.DIMS.map((d) => th(d.label, { align: 'center' })))];
        P.db.programs.forEach((p) => { const h = P.health(p.id, pid); rows.push([{ text: p.name, options: { bold: true } }, p.customer, P.person(p.pm).name, ragCell(h.rag)].concat(P.DIMS.map((d) => ragCell(h.dims[d.key].rag, P.RAG[h.dims[d.key].rag].icon + (h.dims[d.key].rag === 'N' ? '' : ' ' + h.dims[d.key].rag))))); });
        sl.addTable(rows, Object.assign({ x: 0.4, y: 1.25, w: 12.53, colW: [2.9, 1.9, 1.3, 1.13].concat(P.DIMS.map(() => 0.757)), rowH: 0.48 }, TB));
        sl.addText('Status is calculated from submitted data using one rule set for every program. ● Green on track · ▲ Yellow watch · ■ Red off track · – not rated.', { x: 0.4, y: 6.5, w: 12.5, h: 0.4, fontFace: 'Segoe UI', fontSize: 10, color: K.muted });
      } else if (s.type === 'program') {
        const h = P.health(s.prog, pid), sl = body(s.title, h.rag), sm = P.eff(s.prog, pid, 'summary');
        sl.addText((!sm.stale && sm.data.headline) || h.reason, { x: 0.4, y: 1.08, w: 12.5, h: 0.45, fontFace: 'Segoe UI', fontSize: 12, bold: true, color: K.ink, valign: 'top' });
        band(sl, 'Performance to budget', 0.4, 1.62, 4.05);
        sl.addTable([[th(''), th('Mo. actual', { align: 'right' }), th('Mo. budget', { align: 'right' }), th('YTD actual', { align: 'right' }), th('YTD budget', { align: 'right' })]].concat(P.perfRows(s.prog, pid).map(([l, a, b, ya, yb, f, low]) => { const c = (x, y) => ({ text: f(x), options: { align: 'right', bold: true, color: { 'var-good': K.G[1], 'var-bad': K.R[1], '': K.ink }[P.varClass(x, y, low)] } }); return [l, c(a, b), { text: f(b), options: { align: 'right' } }, c(ya, yb), { text: f(yb), options: { align: 'right' } }]; })), Object.assign({ x: 0.4, y: 1.93, w: 4.05, colW: [1.25, 0.7, 0.7, 0.7, 0.7], rowH: 0.34 }, TB, { fontSize: 9 }));
        const lab = P.db.periods.filter((p) => p.id <= pid).slice(-12).map((p) => u.pshort(p.id)), ser = (key, fn) => P.series(s.prog, pid, key, fn).map((x) => x.v);
        const d = P.eff(s.prog, pid, 'delivery').data, sp = P.eff(s.prog, pid, 'supply').data, flat = (v) => lab.map(() => v), slots = [[4.65, 1.62], [8.8, 1.62], [0.4, 4.3], [4.65, 4.3]], cs = [];
        const otd = ser('delivery', P.otdOf);
        if (otd.some((v) => v != null)) cs.push([pptx.ChartType.line, 'On-time delivery (%)', [{ name: 'Actual', values: otd }, { name: 'Target', values: flat(P.RULES.otd[0]) }]]);
        if (d.hrsTarget) cs.push([pptx.ChartType.line, 'Labor hours per shipset', [{ name: 'Actual', values: ser('delivery', (x) => x.hrsAct) }, { name: 'Target', values: flat(d.hrsTarget) }]]);
        if (sp.matBud) cs.push([pptx.ChartType.line, 'Material cost per shipset ($)', [{ name: 'Actual', values: ser('supply', (x) => x.matAct) }, { name: 'Budget', values: flat(sp.matBud) }]]);
        cs.push([pptx.ChartType.bar, 'Cost of poor quality ($)', [{ name: 'COPQ', values: ser('quality', (x) => x.copq) }]]);
        if (cs.length < 4) cs.push([pptx.ChartType.line, 'Gross margin (%)', [{ name: 'Actual', values: ser('financials', (x) => x.gmAct) }, { name: 'Budget', values: flat(P.eff(s.prog, pid, 'financials').data.gmBud) }]]);
        cs.slice(0, 4).forEach(([t, title, series], i) => chart(sl, t, title, lab, series, slots[i][0], slots[i][1], 4.0, 2.55));
        band(sl, 'Program risks and mitigation', 8.8, 4.3, 4.13);
        const rs = topRisks(pid, s.prog, 4);
        if (rs.length) sl.addTable(rs.map((r) => [ragCell(P.riskRag(r), P.LEVEL[r.prob] + '×' + P.LEVEL[r.impact]), { text: [{ text: clip(r.title, 60), options: { bold: true, breakLine: true } }, { text: clip(r.mitigation, 95) }] }, u.dshort(r.ecd)]), Object.assign({ x: 8.8, y: 4.62, w: 4.13, colW: [0.6, 2.88, 0.65] }, TB, { fontSize: 8 }));
        else sl.addText('No open risks', { x: 8.8, y: 4.65, w: 4, h: 0.3, fontSize: 10, color: K.muted, fontFace: 'Segoe UI' });
      } else if (s.type === 'status') {
        const E = (k) => P.eff(s.prog, pid, k).data, sm = P.eff(s.prog, pid, 'summary'), sl = body(s.title, P.health(s.prog, pid).rag), iss = P.issues(pid, s.prog), dec = P.decisions(pid, s.prog);
        band(sl, 'Key accomplishments', 0.4, 1.25, 4.0); bullets(sl, sm.stale ? [] : (sm.data.accomplishments || []).slice(0, 5), 0.4, 1.58, 4.0, 2.4, 11);
        band(sl, 'Priorities, next 30 days', 0.4, 4.1, 4.0); bullets(sl, (sm.data.priorities || []).slice(0, 5), 0.4, 4.43, 4.0, 2.4, 11);
        band(sl, 'Issues and recovery plans', 4.65, 1.25, 4.0); bullets(sl, iss.slice(0, 3).map((x) => x.title + '. ' + clip(x.recovery, 110) + ' (' + P.person(x.owner).name + ', ' + u.dshort(x.ecd) + ')'), 4.65, 1.58, 4.0, 2.4, 11);
        band(sl, 'Decisions and escalations', 4.65, 4.1, 4.0); bullets(sl, dec.slice(0, 3).map((x) => x.type + ': ' + x.title + '. ' + clip(x.ask, 100) + ' Needed by ' + u.dshort(x.needBy) + '.'), 4.65, 4.43, 4.0, 2.4, 11);
        band(sl, 'Functional status', 8.9, 1.25, 4.03);
        const fn = [['Operations', E('delivery').commentary], ['Quality', E('quality').commentary], ['Supply chain', E('supply').commentary], ['Engineering', E('engineering').techStatus], ['Contract', E('customer').contract]].filter((x) => x[1]);
        sl.addText(fn.length ? fn.flatMap(([l, t]) => [{ text: l + '. ', options: { bold: true } }, { text: clip(t, 230), options: { breakLine: true, paraSpaceAfter: 6 } }]) : 'None recorded', { x: 8.9, y: 1.58, w: 4.03, h: 5.3, fontFace: 'Segoe UI', fontSize: 10, color: K.ink, valign: 'top' });
      } else if (s.type === 'risks') {
        const sl = body(s.title), rs = P.risks(pid).sort((a, b) => (a.type === b.type ? P.score(b) - P.score(a) : a.type === 'Risk' ? -1 : 1)).slice(0, 12);
        sl.addTable([[th('ID'), th('Risk'), th('Programs'), th('Rating', { align: 'center' }), th('Mitigation'), th('Owner'), th('ECD')]].concat(rs.map((r) => [r.id.replace('R-', ''), { text: clip(r.title, 62) + (r.type === 'Opportunity' ? ' (opportunity)' : ''), options: { bold: true } }, r.programs.map((x) => P.program(x).short).join(', '), r.type === 'Risk' ? ragCell(P.riskRag(r), P.LEVEL[r.prob] + '×' + P.LEVEL[r.impact]) : '–', clip(r.mitigation, 90), P.person(r.owner).name, u.dshort(r.ecd)])), Object.assign({ x: 0.4, y: 1.25, w: 12.53, colW: [0.5, 3.3, 1.9, 0.8, 3.93, 1.3, 0.8] }, TB, { fontSize: 9 }));
      } else if (s.type === 'actions') {
        const sl = body(s.title), d = P.asOf(pid);
        sl.addTable([[th('ID'), th('Action'), th('Program'), th('Owner'), th('Due'), th('Status')]].concat(actionList(pid).map((a) => [a.id, { text: a.title, options: { bold: true } }, a.programs.map((x) => P.program(x).short).join(', '), P.person(a.owner).name, u.dshort(a.due), P.overdue(a, d) ? { text: u.days(a.due, d) + ' d overdue', options: { color: K.R[1], bold: true } } : 'Open'])), Object.assign({ x: 0.4, y: 1.25, w: 12.53, colW: [0.7, 5.6, 1.8, 1.6, 1.0, 1.83] }, TB));
      } else if (s.type === 'decisions') {
        const sl = body(s.title), ds = P.decisions(pid).sort((a, b) => (a.needBy < b.needBy ? -1 : 1));
        sl.addTable([[th('Type'), th('Subject'), th('Program'), th('Ask of leadership'), th('Requested by'), th('Needed by')]].concat(ds.map((x) => [x.type, { text: x.title, options: { bold: true } }, x.programs.map((y) => P.program(y).short).join(', '), x.ask, P.person(x.owner).name, u.dshort(x.needBy)])), Object.assign({ x: 0.4, y: 1.25, w: 12.53, colW: [1.1, 3.2, 1.5, 4.33, 1.4, 1.0] }, TB));
      } else {
        const sl = body(s.title);
        sl.addTable([[th('Program'), th('Program manager'), th('Sections approved', { align: 'center' }), th('Last update'), th('Contributors')]].concat(approvals(pid).map(({ p, pr, last }) => [{ text: p.name, options: { bold: true } }, P.person(p.pm).name, { text: pr.approved + ' of ' + pr.total, options: { align: 'center' } }, last ? u.dlong(last) : '–', [...new Set(Object.values(p.owners))].map((x) => P.person(x).name).join(', ')])), Object.assign({ x: 0.4, y: 1.25, w: 12.53, colW: [3.0, 1.6, 1.4, 1.5, 5.03] }, TB));
      }
    });
    return pptx;
  };
  P.DASH_FILE = 'PMR_Dashboard_Latest.pptx';
  P.deckFile = (pid) => 'Monthly_Program_Review_' + pid + (deckState(pid).final ? '' : '_DRAFT') + '.pptx';

  // ================================================================ generate screen
  if (!P.views) return; // Node (tools/sample-deck.js) stops here
  P.views.generate = function () {
    const pid = P.ui.period, st = deckState(pid), per = st.per, pr = st.pr, o = P.ui.deck, model = P.deckModel(pid), isCur = pid === P.currentPeriod().id;
    const notApproved = pr.rows.filter((r) => r.status !== 'approved');
    const opt = (k, l) => `<label><input type="checkbox" data-deck="${k}"${o[k] ? ' checked' : ''}> ${l}</label>`;
    return `<div class="noprint"><div class="head"><div><h1>Generate Review</h1><div class="sub">${u.plabel(pid)} · ${model.length} slides built from approved data · no slide is edited by hand</div></div><div class="grow"></div><div class="btns">
        <button class="btn" data-act="print">Print / save as PDF</button>${P.backend.upload && P.can.manage() ? `<button class="btn" data-act="deck-save">Save to ${P.backend.name === 'folder' ? 'shared folder' : 'SharePoint'}</button><button class="btn" data-act="deck-dash" data-tip="Writes ${P.DASH_FILE} (summary, stoplight, one slide per program, risks, actions, decisions), replacing the previous one. Show it on a SharePoint page with the File viewer web part.">Update SharePoint dashboard file</button>` : ''}<button class="btn pri" data-act="pptx">⬇ Download PowerPoint</button>
        ${per.status !== 'published' && P.can.publish() ? `<button class="btn good" data-act="publish"${st.final ? '' : ' disabled data-tip="All sections must be approved first"'}>Publish & lock period</button>` : ''}
        ${per.status === 'published' && isCur && P.can.publish() ? '<button class="btn" data-act="open-next">Open next reporting period</button>' : ''}</div></div>
      <div class="grid g3" style="margin-bottom:16px">
        <div class="card"><h2>Readiness</h2><div class="v" style="font-size:24px;font-weight:700">${pr.approved} <span class="muted small">of ${pr.total} sections approved</span></div><div class="bar" style="margin:8px 0"><i class="a" style="width:${(pr.approved / pr.total) * 100}%"></i><i class="s" style="width:${(pr.submitted / pr.total) * 100}%"></i></div>
          ${P.db.org.dashAt ? `<div class="small muted" style="margin-bottom:8px">Dashboard file last updated ${u.dlong(P.db.org.dashAt.slice(0, 10))} from ${u.plabel(P.db.org.dashPeriod)}</div>` : ''}${per.deckUrl ? `<div class="small" style="margin-bottom:8px">📎 <a href="${esc(per.deckUrl)}" target="_blank" rel="noopener">${esc(per.deckName)}</a></div>` : per.deckName ? `<div class="small" style="margin-bottom:8px">📎 Saved in the shared folder: files/${esc(per.deckName)}</div>` : ''}${per.status === 'published' ? `<span class="pill pub">✓ Published ${u.dlong(per.publishedAt)} by ${H.who(per.publishedBy)}</span>` : st.final ? '<span class="pill pub">✓ Ready to publish</span>' : `<span class="pill late">Draft — slides are watermarked in the footer</span><div class="small muted" style="margin-top:8px">Sections not yet approved show last month’s figures. <a href="#/review">${notApproved.length} to chase</a></div>`}</div>
        <div class="card"><h2>Contents</h2><div class="chk" style="flex-direction:column;gap:8px">${opt('safety', 'Safety moment')}${opt('detail', 'Status & outlook slide per program')}${opt('registers', 'Risks, actions and decisions')}${opt('record', 'Submission & approval record')}</div></div>
        <div class="card"><h2>PMO note <small>optional lead-in on the executive summary</small></h2><textarea class="in" data-per="note" placeholder="Add one sentence of context for leadership"${per.status !== 'published' && P.can.manage() ? '' : ' disabled'}>${esc(per.note || '')}</textarea></div>
      </div></div><div class="slides" id="slides">${P.deckHTML(pid)}</div>`;
  };
  Object.assign(P.act, {
    print: () => window.print(),
    pptx: () => { if (!window.PptxGenJS) return P.toast('PowerPoint library did not load', true); P.toast('Building PowerPoint…'); P.buildPptx(P.ui.period).writeFile({ fileName: P.deckFile(P.ui.period) }).then(() => P.toast('Downloaded ' + P.deckFile(P.ui.period))).catch((e) => P.toast('Could not build the file: ' + e.message, true)); },
    // A short deck under a fixed file name. A SharePoint page with the File viewer web part pointed at it always shows the latest.
    'deck-dash': () => { const pid = P.ui.period; P.toast('Building dashboard file…'); P.buildPptx(pid, null, { safety: false, detail: false, registers: true, record: false }).write({ outputType: 'blob' }).then((b) => P.backend.upload(P.DASH_FILE, b)).then((r) => { P.db.org.dashAt = new Date().toISOString(); P.db.org.dashPeriod = pid; P.db.org = Object.assign({}, P.db.org); P.save(); P.run(null, 'Dashboard file updated: ' + r.name); }).catch((e) => P.toast('Could not save: ' + e.message, true)); },
    'deck-save': () => { const pid = P.ui.period; P.toast('Building and saving…'); P.buildPptx(pid).write({ outputType: 'blob' }).then((b) => P.backend.upload(P.deckFile(pid), b)).then((r) => { P.setPeriod(pid, { deckUrl: r.url, deckName: r.name }); P.run(null, 'Saved to ' + (P.backend.filesLabel || 'the PMR Files library')); }).catch((e) => P.toast('Could not save: ' + e.message, true)); },
    publish: () => { if (confirm('Publish the ' + u.plabel(P.ui.period) + ' review? The period will be locked and kept in history.')) P.run(P.publish(P.ui.period), 'Published and locked'); },
  });
  const prevChange = P.onChange;
  P.onChange = function (e) { if (e.target.dataset.deck) { P.ui.deck[e.target.dataset.deck] = e.target.checked; P.render(); } else prevChange(e); };
})();
