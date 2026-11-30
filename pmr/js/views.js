/*
 * PMR Central — screens: portfolio dashboard, program page, contributor workspace, section
 * editor / reviewer, PM review & approval, registers, history and the "how it works" page.
 */
(function () {
  const P = (window.PMR = window.PMR || {});
  const u = P.u, esc = u.esc, H = P.h, V = P.views;
  const secHref = (prog, key) => `#/section/${prog}/${key}`;
  const head = (title, sub, right) => `<div class="head"><div><h1>${title}</h1><div class="sub">${sub || ''}</div></div><div class="grow"></div><div class="btns noprint">${right || ''}</div></div>`;
  const progBar = (pr) => `<div class="bar" data-tip="${pr.approved} approved, ${pr.submitted} awaiting review, ${pr.draft + pr.returned} in progress, ${pr.not_started} not started"><i class="a" style="width:${(pr.approved / pr.total) * 100}%"></i><i class="s" style="width:${(pr.submitted / pr.total) * 100}%"></i><i class="d" style="width:${((pr.draft + pr.returned) / pr.total) * 100}%"></i></div>`;

  // ================================================================ portfolio dashboard
  V.dashboard = function () {
    const pid = P.ui.period, per = P.period(pid), prev = P.prevPeriod(pid), pf = P.portfolio(pid), pr = P.progress(pid), ex = P.execSummary(pid);
    const left = u.days(u.today(), per.due);
    const tiles = `<div class="tiles">
      <div class="tile"><div class="k">Program health</div><div class="v"><span data-tip="Green">${pf.cnt.G}<i style="color:var(--good)">●</i></span><span data-tip="Yellow">${pf.cnt.Y}<i style="color:#d99700">▲</i></span><span data-tip="Red">${pf.cnt.R}<i style="color:var(--crit)">■</i></span></div><div class="s">${P.db.programs.length} programs · calculated from submitted data</div></div>
      <div class="tile"><div class="k">Sales, month</div><div class="v">${u.money(pf.sa)}</div><div class="s">${u.pct((pf.sa / pf.sb) * 100, 0)} of budget · YTD ${u.pct((pf.ya / pf.yb) * 100, 0)}</div></div>
      <div class="tile"><div class="k">On-time delivery</div><div class="v">${u.pct(pf.otd, 0)}</div><div class="s">Target ${P.RULES.otd[0]}% · all customer lines</div></div>
      <div class="tile"><div class="k">Updates received</div><div class="v">${pr.done}<span class="muted small">of ${pr.total}</span></div><div class="s">${per.status === 'published' ? 'Published ' + u.dshort(per.publishedAt) : pr.approved + ' approved · ' + (left < 0 ? -left + ' d overdue' : 'due in ' + left + ' d')}</div>${progBar(pr)}</div>
      <div class="tile"><div class="k">Open actions</div><div class="v">${pf.openActions}</div><div class="s"><span class="${pf.overdue ? 'late' : ''}">${pf.overdue} overdue</span> · <a href="#/raid/actions">view</a></div></div>
      <div class="tile"><div class="k">Leadership asks</div><div class="v">${pf.decisions}</div><div class="s">${pf.highRisks} high risk${pf.highRisks === 1 ? '' : 's'} · <a href="#/raid/decisions">view</a></div></div>
    </div>`;
    const rows = pf.hs.map(({ p, h }) => {
      const hp = prev ? P.health(p.id, prev) : null, ppr = P.progress(pid, (r) => r.prog === p.id);
      return `<tr class="click" data-href="#/program/${p.id}"><td class="prog-name"><b><a href="#/program/${p.id}">${esc(p.name)}</a></b><span>${esc(p.customer)} · ${esc(p.type)} · ${H.who(p.pm)}</span></td>
        <td>${H.rag(h.rag, { tip: h.reason })}${H.trend(h.rag, hp && hp.rag)}${h.override ? ' <span class="tag ch" data-tip="' + esc(h.reason) + '">override</span>' : ''}</td>
        ${P.DIMS.map((d) => `<td class="c">${H.rag(h.dims[d.key].rag, { short: true, tip: d.label + ': ' + h.dims[d.key].reason, stale: h.dims[d.key].stale })}${H.trend(h.dims[d.key].rag, hp && hp.dims[d.key].rag)}</td>`).join('')}
        <td style="min-width:90px"><span class="small muted">${ppr.done}/${ppr.total}</span>${progBar(ppr)}</td></tr>`;
    }).join('');
    const att = ex.attention.slice(0, 9).map((a) => `<div class="att"><span class="sev sev${a.sev}">${a.sev === 3 ? '■' : '▲'}</span><div><b><a href="#/program/${a.prog}">${esc(P.program(a.prog).short)}</a></b> · ${esc(a.text)}</div></div>`).join('') || '<div class="empty">Nothing needs leadership attention this period.</div>';
    return head('Portfolio Dashboard', esc(P.db.org.name) + ' · ' + u.plabel(pid) + ' reporting period' + (per.reviewDate ? ' · review meeting ' + u.dlong(per.reviewDate) : ''),
      `<a class="btn" href="#/review">Submission status</a><a class="btn pri" href="#/generate">Generate review</a>`) + tiles +
      `<div class="card" style="margin-bottom:16px"><h2>Program stoplight <small>status is calculated from each owner’s submission; hover any mark for the reason · dashed = last month’s value, update pending</small></h2>
        <div class="scroll"><table><thead><tr><th>Program</th><th>Overall</th>${P.DIMS.map((d) => `<th class="c">${d.label}</th>`).join('')}<th>Updates</th></tr></thead><tbody>${rows}</tbody></table></div></div>
      <div class="grid g2"><div class="card"><h2>Needs leadership attention <small>${ex.attention.length} flagged automatically</small></h2>${att}</div>
      <div class="card"><h2>Executive summary <small>generated from the data</small></h2><ul class="bul">${ex.bullets.map((b) => `<li>${esc(b)}</li>`).join('')}</ul></div></div>`;
  };

  // ================================================================ program page
  P.programCharts = function (prog, pid, o = {}) {
    const d = P.eff(prog, pid, 'delivery').data, s = P.eff(prog, pid, 'supply').data, out = [];
    const size = { w: o.w || 440, h: o.h || 180 };
    const otd = P.series(prog, pid, 'delivery', P.otdOf);
    if (otd.some((x) => x.v != null)) out.push(H.chart('On-time delivery', 'Percent of customer lines on time, by month', P.chart({ ...size, pts: otd, type: 'bar', ref: P.RULES.otd[0], refLabel: 'Target', fmt: (v) => Math.round(v) + '%', name: 'OTD' })));
    if (d.hrsTarget) out.push(H.chart('Labor hours per shipset', 'Actual hours against the program target', P.chart({ ...size, pts: P.series(prog, pid, 'delivery', (x) => x.hrsAct), type: 'line', ref: d.hrsTarget, refLabel: 'Target', name: 'Hours' })));
    if (s.matBud) out.push(H.chart('Material cost per shipset', 'Actual against budget', P.chart({ ...size, pts: P.series(prog, pid, 'supply', (x) => x.matAct), type: 'line', ref: s.matBud, refLabel: 'Budget', fmt: u.money, name: 'Material' })));
    out.push(H.chart('Cost of poor quality', 'Scrap, rework and warranty cost by month', P.chart({ ...size, pts: P.series(prog, pid, 'quality', (x) => x.copq), type: 'bar', fmt: u.money, name: 'COPQ' })));
    if (out.length < 4) out.push(H.chart('Gross margin', 'Monthly gross margin against budget', P.chart({ ...size, pts: P.series(prog, pid, 'financials', (x) => x.gmAct), type: 'line', ref: P.eff(prog, pid, 'financials').data.gmBud, refLabel: 'Budget', fmt: (v) => v.toFixed(0) + '%', name: 'GM' })));
    return out;
  };
  const perfTable = (prog, pid) => `<table class="num"><thead><tr><th>${u.pshort(pid)}</th><th class="r">Month actual</th><th class="r">Month budget</th><th class="r">YTD actual</th><th class="r">YTD budget</th></tr></thead><tbody>${P.perfRows(prog, pid).map(([l, a, b, ya, yb, f, low]) => `<tr><td>${l}</td><td class="r ${P.varClass(a, b, low)}"><b>${f(a)}</b></td><td class="r">${f(b)}</td><td class="r ${P.varClass(ya, yb, low)}"><b>${f(ya)}</b></td><td class="r">${f(yb)}</td></tr>`).join('')}</tbody></table>`;
  const riskTable = (rs, slim) => rs.length ? `<table><thead><tr><th>ID</th><th>Risk</th>${slim ? '' : '<th>Programs</th>'}<th class="c">Rating</th><th>Mitigation</th><th>Owner</th><th>ECD</th></tr></thead><tbody>${rs.map((r) => `<tr class="click" data-act="item-open" data-reg="risks" data-id="${r.id}"><td class="nowrap">${r.id}</td><td><b>${esc(r.title)}</b>${r.type === 'Opportunity' ? ' <span class="tag cf">Opportunity</span>' : ''}${r.trend === 'up' ? ' <span class="trend down" data-tip="Increasing">▼ rising</span>' : ''}</td>${slim ? '' : `<td class="small">${H.progs(r.programs)}</td>`}<td class="c">${r.type === 'Risk' ? H.rag(P.riskRag(r), { text: P.LEVEL[r.prob] + ' × ' + P.LEVEL[r.impact], tip: 'Probability ' + P.LEVEL[r.prob] + ', impact ' + P.LEVEL[r.impact] + ' (score ' + P.score(r) + ')' }) : '–'}</td><td class="small">${esc(r.mitigation)}</td><td class="nowrap small">${H.who(r.owner)}</td><td>${H.due(r.ecd, r.closed)}</td></tr>`).join('')}</tbody></table>` : '<div class="empty">No open risks</div>';
  P.riskTable = riskTable;

  V.program = function (id) {
    const pg = P.program(id); if (!pg) return V.dashboard();
    const pid = P.ui.period, prev = P.prevPeriod(pid), h = P.health(id, pid), hp = prev ? P.health(id, prev) : null;
    const E = (k) => P.eff(id, pid, k), sm = E('summary'), cu = E('customer').data;
    const risks = P.risks(pid, id).sort((a, b) => P.score(b) - P.score(a)), issues = P.issues(pid, id), acts = P.actions(pid, id), decs = P.decisions(pid, id), ms = P.milestones(pid, id);
    const pending = (k) => (E(k).stale && P.period(pid).status !== 'published' ? ' <span class="tag">last month — update pending</span>' : '');
    const note = (title, k, text) => (text ? `<div class="note"><h3>${title} · ${H.who(pg.owners[k])}${pending(k)}</h3>${esc(text)}</div>` : '');
    const list = (a) => (a && a.length ? `<ul class="bul">${a.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : '<div class="muted small">None recorded</div>');
    const changes = prev && P.period(prev).partial ? [] : P.SECTIONS.flatMap((s) => (P.isLive(P.entry(pid, id, s.key)) ? P.diff(id, pid, s.key).filter((c) => c.changed && ['money', 'pct', 'num', 'select'].includes(c.f.type)).map((c) => ({ s, c })) : []));
    return head(`<a class="muted" href="#/dashboard">Portfolio</a> / ${esc(pg.name)}`, `${esc(pg.customer)} · ${esc(pg.type)} program · Program manager ${H.who(pg.pm)}`, `${H.rag(h.rag, { big: true, tip: h.reason })}${H.trend(h.rag, hp && hp.rag)}`) +
      `<div class="card" style="margin-bottom:16px"><b>${esc((!sm.stale && sm.data.headline) || 'Headline for ' + u.plabel(pid) + ' not submitted yet.')}</b><div class="muted small" style="margin-top:4px">Overall ${P.RAG[h.rag].label}: ${esc(h.reason)}</div></div>
      <div class="dimstrip">${P.DIMS.map((d) => `<div class="dim d-${h.dims[d.key].rag}"><h3>${d.label}${H.rag(h.dims[d.key].rag, { short: true, stale: h.dims[d.key].stale, tip: h.dims[d.key].reason })}</h3><p>${esc(h.dims[d.key].reason)}</p></div>`).join('')}</div>
      <div class="grid g21" style="margin-bottom:16px"><div class="card"><h2>Performance to budget <small>year to date is calculated from the monthly submissions</small></h2><div class="scroll">${perfTable(id, pid)}</div>${note('Finance', 'financials', E('financials').data.commentary)}</div>
        <div class="card"><h2>This month</h2><h3 class="muted">Accomplishments</h3>${list(sm.stale ? [] : sm.data.accomplishments)}<h3 class="muted" style="margin-top:10px">Priorities, next 30 days</h3>${list(sm.data.priorities)}</div></div>
      <div class="card" style="margin-bottom:16px"><h2>Trends <small>12 months · only submitted months plot</small></h2><div class="grid g2">${P.programCharts(id, pid).join('')}</div></div>
      <div class="grid g21" style="margin-bottom:16px"><div class="card"><h2>Risks & opportunities <span class="grow"></span><a class="btn sm noprint" href="#" data-act="item-new" data-reg="risks">+ Add</a></h2><div class="scroll">${riskTable(risks, true)}</div></div>
        <div class="card"><h2>Risk matrix</h2>${P.matrix(risks)}</div></div>
      <div class="grid g2" style="margin-bottom:16px">
        <div class="card"><h2>Issues & recovery plans</h2>${issues.length ? issues.map((i) => `<div class="note" style="border-color:${i.escalated ? 'var(--crit)' : 'var(--line)'}"><b>${esc(i.title)}</b>${i.escalated ? ' <span class="tag ch">escalated</span>' : ''}<div class="small">${esc(i.impact)}</div><div class="small muted">Recovery: ${esc(i.recovery)} · ${H.who(i.owner)} · ${u.dshort(i.ecd)}</div></div>`).join('') : '<div class="empty">No open issues</div>'}
          <h2 style="margin-top:14px">Decisions & escalations</h2>${decs.length ? decs.map((x) => `<div class="note"><b>${esc(x.type)}: ${esc(x.title)}</b><div class="small">${esc(x.ask)}</div><div class="small muted">Needed by ${H.due(x.needBy)}</div></div>`).join('') : '<div class="empty">None open</div>'}</div>
        <div class="card"><h2>Actions <small>${acts.filter((a) => P.overdue(a)).length} overdue</small></h2>${acts.length ? `<table><tbody>${acts.map((a) => `<tr class="click" data-act="item-open" data-reg="actions" data-id="${a.id}"><td>${esc(a.title)}</td><td class="small nowrap">${H.who(a.owner)}</td><td>${H.due(a.due)}</td></tr>`).join('')}</tbody></table>` : '<div class="empty">No open actions</div>'}
          ${ms.length ? `<h2 style="margin-top:14px">Milestones</h2><table><tbody>${ms.map((m) => { const st = P.msState(m); return `<tr class="click" data-act="item-open" data-reg="milestones" data-id="${m.id}"><td>${esc(m.name)}</td><td class="small nowrap">Baseline ${u.dshort(m.baseline)}</td><td>${H.rag(st.rag, { text: st.text })}</td></tr>`; }).join('')}</tbody></table>` : ''}</div></div>
      <div class="grid g2"><div class="card"><h2>Functional status</h2>${note('Operations', 'delivery', E('delivery').data.commentary)}${note('Quality', 'quality', E('quality').data.commentary)}${note('Supply chain', 'supply', E('supply').data.commentary)}${note('Engineering', 'engineering', E('engineering').data.techStatus)}${note('Contract', 'customer', cu.contract)}
          <h3 class="muted" style="margin-top:10px">Customer commitments</h3>${list(cu.commitments)}</div>
        <div class="stack"><div class="card"><h2>Section status <small>${u.plabel(pid)}</small></h2><table><tbody>${P.SECTIONS.map((s) => { const e = P.entry(pid, id, s.key); return `<tr class="click" data-href="${secHref(id, s.key)}"><td><b>${s.title}</b><div class="small muted">${H.who(pg.owners[s.key])} · ${s.fn}</div></td><td class="r">${H.st(e.status, secHref(id, s.key))}</td></tr>`; }).join('')}</tbody></table></div>
          <div class="card"><h2>Changed since ${prev ? u.plabel(prev) : 'last period'}</h2>${changes.length ? `<table class="num"><tbody>${changes.slice(0, 14).map(({ s, c }) => `<tr><td>${esc(c.f.label)}<div class="small muted">${s.title}</div></td><td class="r nowrap">${esc(P.fmtField(c.f, c.from))} → <b>${esc(P.fmtField(c.f, c.to))}</b></td><td class="r small muted nowrap">${esc(c.delta)}</td></tr>`).join('')}</tbody></table>` : '<div class="empty">No submitted changes yet this period</div>'}</div></div></div>`;
  };

  // ================================================================ contributor workspace
  V.my = function () {
    const cur = P.currentPeriod(), usr = P.user(), pid = cur.id;
    const mine = P.progress(pid, (r) => r.owner === usr.id), todo = mine.rows.filter((r) => !P.isLive(r.entry)), done = mine.rows.filter((r) => P.isLive(r.entry));
    const myActs = P.db.actions.filter((a) => a.owner === usr.id && !a.closed), myRisks = P.db.risks.filter((r) => r.owner === usr.id && !r.closed);
    const left = u.days(u.today(), cur.due);
    const row = (r) => {
      const sec = P.SEC[r.key], canNC = P.can.edit(r.prog, r.key, pid) && r.status === 'not_started' && !sec.actuals;
      return `<div class="task"><div><b><a href="${secHref(r.prog, r.key)}">${esc(P.program(r.prog).short)} · ${sec.title}</a></b><span class="muted">${r.status === 'returned' ? '<span class="late">Returned: ' + esc(r.entry.note || '') + '</span>' : r.status === 'draft' ? 'Draft saved ' + u.dshort(r.entry.at.slice(0, 10)) : P.isLive(r.entry) ? (r.entry.noChange ? 'Confirmed no change' : 'Submitted') + ' ' + u.dshort(r.entry.at.slice(0, 10)) : esc(sec.blurb)}</span></div>
        ${H.st(r.status)}<div class="btns">${canNC ? `<button class="btn sm" data-act="nochange" data-prog="${r.prog}" data-key="${r.key}" data-tip="Carry last month forward unchanged and submit">No change</button>` : ''}<a class="btn sm ${P.isLive(r.entry) ? '' : 'pri'}" href="${secHref(r.prog, r.key)}">${P.isLive(r.entry) ? 'View' : r.status === 'not_started' ? 'Update' : 'Continue'}</a></div></div>`;
    };
    if (cur.status === 'published') return head('My Updates', 'The ' + u.plabel(pid) + ' review is published. Nothing is due until the next period opens.') + '<div class="card empty">You are all caught up.</div>';
    return head('My Updates', `${esc(usr.name)} · ${esc(usr.fn)} · ${u.plabel(pid)} review · due ${u.dlong(cur.due)} ${left < 0 ? '<span class="late">(' + -left + ' days overdue)</span>' : '(' + left + ' days)'}`) +
      (mine.total ? `<div class="tiles" style="grid-template-columns:repeat(3,minmax(0,1fr))"><div class="tile"><div class="k">To do</div><div class="v">${todo.length}</div><div class="s">sections waiting on you</div></div><div class="tile"><div class="k">Submitted</div><div class="v">${done.length}<span class="muted small">of ${mine.total}</span></div>${progBar(mine)}</div><div class="tile"><div class="k">My open actions</div><div class="v">${myActs.length}</div><div class="s"><span class="${myActs.some((a) => P.overdue(a)) ? 'late' : ''}">${myActs.filter((a) => P.overdue(a)).length} overdue</span></div></div></div>` : '') +
      `<div class="grid g21"><div class="stack">
        <div class="card"><h2>To do <small>last month’s information is already filled in — change only what moved</small></h2>${todo.map(row).join('') || `<div class="empty">${mine.total ? '✓ Everything assigned to you is submitted.' : 'No sections are assigned to you. Program managers and functional owners see their sections here.'}</div>`}</div>
        ${done.length ? `<div class="card"><h2>Submitted</h2>${done.map(row).join('')}</div>` : ''}</div>
      <div class="stack"><div class="card"><h2>My actions <span class="grow"></span><a class="btn sm" href="#" data-act="item-new" data-reg="actions">+ Add</a></h2>${myActs.length ? `<table><tbody>${myActs.sort((a, b) => (a.due < b.due ? -1 : 1)).map((a) => `<tr class="click" data-act="item-open" data-reg="actions" data-id="${a.id}"><td>${esc(a.title)}<div class="small muted">${H.progs(a.programs)}</div></td><td>${H.due(a.due)}</td></tr>`).join('')}</tbody></table>` : '<div class="empty">No open actions</div>'}</div>
        <div class="card"><h2>My risks</h2>${myRisks.length ? `<table><tbody>${myRisks.map((r) => `<tr class="click" data-act="item-open" data-reg="risks" data-id="${r.id}"><td>${esc(r.title)}<div class="small muted">${H.progs(r.programs)}</div></td><td>${r.type === 'Risk' ? H.rag(P.riskRag(r), { short: true }) : ''}</td></tr>`).join('')}</tbody></table>` : '<div class="empty">No open risks</div>'}</div></div></div>`;
  };

  // ================================================================ section editor / reviewer
  const DIM_OF = { financials: ['fin'], delivery: ['del', 'lab'], quality: ['qual'], supply: ['sup'], engineering: ['eng'], summary: [], customer: [] };
  function preview(prog, pid, key, data) {
    const h = P.health(prog, pid, { [key]: data });
    const dims = DIM_OF[key].map((k) => `<div class="note" style="border-color:var(--line)"><h3>${P.DIMS.find((d) => d.key === k).label} ${H.rag(h.dims[k].rag)}</h3><span class="small">${esc(h.dims[k].reason)}</span></div>`).join('');
    return (dims || '') + `<div class="note" style="border-color:var(--line)"><h3>Overall program health ${H.rag(h.rag)}</h3><span class="small">${esc(h.reason)}</span></div>`;
  }
  V.section = function (prog, key) {
    const pg = P.program(prog), sec = P.SEC[key]; if (!pg || !sec) return V.dashboard();
    const pid = P.ui.period, per = P.period(pid), e = P.entry(pid, prog, key), prev = P.prevPeriod(pid), owner = P.owner(prog, key);
    const canEdit = P.can.edit(prog, key, pid), canManage = P.can.manage(prog) && per.status !== 'published';
    const diff = P.diff(prog, pid, key), nChanged = diff.filter((d) => d.changed).length;
    const fields = diff.map(({ f, from, to, changed, delta }) => {
      const untouched = e.status === 'not_started';
      const tag = f.m ? '<span class="tag mo" data-tip="Entered fresh every month">monthly</span>' : untouched || !changed ? '<span class="tag cf" data-tip="Carried forward from last month. Leave it if nothing changed.">carried forward</span>' : '<span class="tag ch">changed</span>';
      return `<div class="fld"><label for="f-${f.k}">${esc(f.label)}${f.req ? ' <span class="late">*</span>' : ''}${f.help ? `<span class="help">${esc(f.help)}</span>` : ''}</label>
        <div>${P.input(f, to, { ro: !canEdit, changed: changed && !untouched && !f.m })}<div class="ref">${tag}${prev ? `<span>${u.pshort(prev)}: <b>${esc(P.fmtField(f, from))}</b></span>` : ''}${delta && !untouched ? `<span>Δ ${esc(delta)}</span>` : ''}</div></div></div>`;
    }).join('');
    const att = (e.attachments || []).map((a, i) => `<div class="task" style="padding:6px 0"><span>📎 ${a.url ? `<a href="${esc(a.url)}" target="_blank" rel="noopener">${esc(a.name)}</a>` : esc(a.name)} <span class="muted small">${Math.max(1, Math.round(a.size / 1024))} KB</span></span>${canEdit ? `<button class="btn sm ghost" data-act="detach" data-i="${i}">Remove</button>` : ''}</div>`).join('');
    const reviewBar = canManage && e.status === 'submitted' ? `<div class="banner" style="background:var(--good-bg);border-color:#bfe6c5;color:var(--good-ink)"><b>Ready for your review.</b> ${e.noChange ? 'Owner confirmed no change from last month.' : nChanged + ' field' + (nChanged === 1 ? '' : 's') + ' changed from last month.'}<span style="flex:1"></span><button class="btn" data-act="return">Return to owner</button><button class="btn good" data-act="approve">✓ Approve</button></div>` : '';
    const lockBar = e.status === 'approved' ? `<div class="banner">✓ Approved${e.approvedBy ? ' by ' + H.who(e.approvedBy) : ''} and locked.${canManage ? '<span style="flex:1"></span><button class="btn sm" data-act="reopen">Reopen for changes</button>' : ''}</div>` : '';
    const retBar = e.status === 'returned' ? `<div class="banner" style="background:var(--warn-bg);border-color:#f1d68a;color:var(--warn-ink)"><b>Returned by the program manager:</b> ${esc(e.note || '')}</div>` : '';
    return `<div data-prog="${prog}" data-key="${key}" id="secform">` + head(`<a class="muted" href="#/program/${prog}">${esc(pg.short)}</a> / ${sec.title}`, `${u.plabel(pid)} · Owner ${esc(owner.name)} (${esc(owner.fn)}) · ${esc(sec.blurb)}`, H.st(e.status)) + reviewBar + lockBar + retBar +
      `<div class="form"><div class="card">${fields}
        ${canEdit ? `<div class="sticky noprint">${!sec.actuals ? '<button class="btn" data-act="nochange-here" data-tip="Carry last month forward unchanged and submit">No change since last month</button>' : ''}<span class="grow"></span><span class="muted small" id="savehint">${e.at ? 'Last saved ' + u.dshort(e.at.slice(0, 10)) : 'Nothing saved yet'}</span><button class="btn" data-act="save">Save draft</button><button class="btn pri" data-act="submit">Submit${P.program(prog).pm === P.userId || P.user().role === 'Admin' ? '' : ' to ' + esc(P.person(pg.pm).name.split(' ')[0])}</button></div>` : ''}</div>
      <div class="stack"><div class="card"><h2>Status preview <small>updates as you type</small></h2><div id="preview">${preview(prog, pid, key, e.data)}</div><div class="small muted">Status is calculated by the same rules for every program. See “How it works”.</div></div>
        <div class="card"><h2>Supporting files</h2>${att || '<div class="muted small">No files attached.</div>'}${canEdit ? '<label class="btn sm" style="margin-top:8px">📎 Attach file<input type="file" id="attach" hidden></label><div class="small muted" style="margin-top:6px">' + (P.backend.upload ? 'Files are saved to ' + (P.backend.filesLabel || 'the PMR Files library on this site') + '.' : 'Standalone copy stores the file name only. The SharePoint version saves the file to the site library and links it here.') + '</div>' : ''}</div>
        <div class="card"><h2>Who and when</h2><dl class="kv"><dt>Owner</dt><dd>${esc(owner.name)}</dd><dt>Reviewer</dt><dd>${H.who(pg.pm)}</dd><dt>Last update</dt><dd>${e.by ? H.who(e.by) + ' · ' + u.dlong(e.at.slice(0, 10)) : 'Carried forward, not yet touched'}</dd><dt>Due</dt><dd>${u.dlong(per.due)}</dd></dl></div></div></div></div>`;
  };
  const ctx = () => { const f = document.getElementById('secform'); return { prog: f.dataset.prog, key: f.dataset.key, pid: P.ui.period, data: P.readForm(f, P.SEC[f.dataset.key].fields) }; };
  Object.assign(P.act, {
    save: () => { const c = ctx(); P.run(P.saveSection(c.pid, c.prog, c.key, c.data, false), 'Draft saved'); },
    submit: () => { const c = ctx(); if (P.run(P.saveSection(c.pid, c.prog, c.key, c.data, true), 'Submitted. Thank you — nothing else to do.') && P.user().role === 'Contributor') P.go('#/my'); },
    'nochange-here': () => { const c = ctx(); P.run(P.noChange(c.pid, c.prog, c.key), 'Confirmed no change and submitted'); },
    nochange: (el) => P.run(P.noChange(P.currentPeriod().id, el.dataset.prog, el.dataset.key), 'Confirmed no change and submitted'),
    approve: () => { const c = ctx(); P.run(P.approve(c.pid, c.prog, c.key), 'Approved'); },
    reopen: () => { const c = ctx(); P.run(P.reopen(c.pid, c.prog, c.key), 'Reopened'); },
    return: () => { const note = prompt('What needs to change? The owner is notified with this note.'); if (note === null) return; const c = ctx(); P.run(P.sendBack(c.pid, c.prog, c.key, note), 'Returned to owner'); },
    detach: (el) => { const c = ctx(); P.detach(c.pid, c.prog, c.key, +el.dataset.i); P.render(); },
    'approve-all': () => { const n = P.approveAll(P.ui.period); P.run(null, n ? 'Approved ' + n + ' sections' : 'Nothing waiting for your approval'); },
    remind: (el) => { const n = P.remind(P.ui.period, el.dataset.id || null); P.run(null, n ? 'Reminder sent to ' + n + ' contributor' + (n > 1 ? 's' : '') : 'No one has outstanding updates'); },
    'open-next': () => { const r = P.openNextPeriod(); if (r.ok) P.ui.period = r.id; P.run(r, r.ok ? u.plabel(r.id) + ' opened — everything carried forward' : ''); },
  });
  P.onInput = function (e) {
    const f = document.getElementById('secform');
    if (!f || !f.contains(e.target) || !e.target.dataset.k) return;
    const c = ctx();
    document.getElementById('preview').innerHTML = preview(c.prog, c.pid, c.key, c.data);
    document.getElementById('savehint').textContent = 'Unsaved changes';
  };
  P.onChange = function (e) {
    if (e.target.id === 'attach' && e.target.files[0]) {
      const c = ctx(), f = e.target.files[0];
      P.saveSection(c.pid, c.prog, c.key, c.data, false);
      if (!P.backend.upload) { P.attach(c.pid, c.prog, c.key, f); P.run(null, 'File attached'); return; }
      P.toast('Uploading ' + f.name + '…');
      P.backend.upload(c.pid + '_' + P.program(c.prog).short + '_' + P.SEC[c.key].title + '_' + f.name, f).then((r) => { P.attach(c.pid, c.prog, c.key, f, r.url); P.run(null, 'Saved to ' + (P.backend.filesLabel || 'the PMR Files library')); }).catch((err) => P.toast('Upload failed: ' + err.message, true));
    }
    else if (e.target.dataset.per) { P.setPeriod(P.ui.period, { [e.target.dataset.per]: e.target.value }); P.render(); }
    else P.onInput(e);
  };

  // ================================================================ PM review & approval
  V.review = function () {
    const pid = P.ui.period, per = P.period(pid), pr = P.progress(pid), open = per.status !== 'published', isCur = pid === P.currentPeriod().id;
    const byOwner = {};
    pr.pending.forEach((r) => (byOwner[r.owner] = byOwner[r.owner] || []).push(r));
    const waiting = pr.rows.filter((r) => r.status === 'submitted' && P.can.manage(r.prog)).length;
    const matrix = P.db.programs.map((p) => `<tr><td class="prog-name"><b><a href="#/program/${p.id}">${esc(p.short)}</a></b><span>${H.who(p.pm)}</span></td>${P.SECTIONS.map((s) => { const e = P.entry(pid, p.id, s.key); return `<td class="c"><span data-tip="${esc(s.title + ' · owner ' + P.person(p.owners[s.key]).name)}">${H.st(e.status, secHref(p.id, s.key))}</span></td>`; }).join('')}</tr>`).join('');
    return head('Review & Approve', `${u.plabel(pid)} · ${pr.done} of ${pr.total} sections received · ${pr.approved} approved`,
      open ? `${P.can.manage() ? `<button class="btn" data-act="remind">Remind everyone outstanding</button><button class="btn good" data-act="approve-all"${waiting ? '' : ' disabled'}>✓ Approve all submitted (${waiting})</button>` : ''}<a class="btn pri" href="#/generate">Generate review</a>`
        : isCur && P.can.publish() ? '<button class="btn pri" data-act="open-next">Open next reporting period</button>' : '') +
      `<div class="tiles" style="grid-template-columns:repeat(5,minmax(0,1fr))">${[['Approved', pr.approved, 'approved'], ['Awaiting review', pr.submitted, 'submitted'], ['Returned', pr.returned, 'returned'], ['Draft', pr.draft, 'draft'], ['Not started', pr.not_started, 'not_started']].map(([l, n, st]) => `<div class="tile"><div class="k">${l}</div><div class="v">${n}</div><div class="s">${H.st(st).replace('✓ ', '')}</div></div>`).join('')}</div>
      <div class="card" style="margin-bottom:16px"><h2>Submission matrix <small>click any cell to open, review, approve or return that section</small></h2><div class="scroll"><table><thead><tr><th>Program</th>${P.SECTIONS.map((s) => `<th class="c" data-tip="${s.title} · ${s.fn}">${{ summary: 'Summary', financials: 'Financials', delivery: 'Delivery & labor', quality: 'Quality', supply: 'Suppliers', engineering: 'Engineering', customer: 'Customer' }[s.key]}</th>`).join('')}</tr></thead><tbody>${matrix}</tbody></table></div></div>
      <div class="grid g2"><div class="card"><h2>Outstanding by contributor</h2>${Object.keys(byOwner).length ? `<table><tbody>${Object.entries(byOwner).sort((a, b) => b[1].length - a[1].length).map(([o, rs]) => `<tr><td><b>${H.who(o)}</b><div class="small muted">${esc(P.person(o).fn)}</div></td><td class="small">${rs.map((r) => `<a href="${secHref(r.prog, r.key)}">${esc(P.program(r.prog).short)} · ${P.SEC[r.key].title}</a>`).join('<br>')}</td><td class="r">${open && P.can.manage() ? `<button class="btn sm" data-act="remind" data-id="${o}">Remind</button>` : ''}</td></tr>`).join('')}</tbody></table>` : '<div class="empty">✓ Every section has been submitted.</div>'}</div>
      <div class="stack"><div class="card"><h2>Period settings</h2><div class="fld"><label>Updates due</label><div><input type="date" class="in" style="max-width:200px" data-per="due" value="${per.due}"${open && P.can.publish() ? '' : ' disabled'}></div></div><div class="fld"><label>Review meeting</label><div><input type="date" class="in" style="max-width:200px" data-per="reviewDate" value="${per.reviewDate || ''}"${open && P.can.publish() ? '' : ' disabled'}></div></div><div class="fld"><label>Safety moment<span class="help">Shown on the opening slide</span></label><div><textarea class="in" data-per="safety"${open && P.can.manage() ? '' : ' disabled'}>${esc(per.safety || '')}</textarea></div></div></div>
        <div class="card"><h2>Activity log</h2>${P.db.audit.slice(0, 10).map((a) => `<div class="att"><div><b>${H.who(a.by)}</b> · ${esc(a.text)}<div class="small muted">${u.dlong(a.at.slice(0, 10))}</div></div></div>`).join('')}</div></div></div>`;
  };

  // ================================================================ registers (risks, issues, actions, decisions, milestones)
  V.raid = function (tab) {
    tab = P.REG[tab] ? tab : 'risks';
    const pid = P.ui.period, F = P.ui.raid, d = P.asOf(pid);
    const pool = (reg) => P.db[reg].filter((x) => (F.closed ? x.created <= d : reg === 'milestones' ? x.created <= d && !x.done : P.openAt(x, d)) && (!F.prog || x.programs.includes(F.prog)) && (!F.mine || x.owner === P.userId));
    const items = pool(tab), names = { risks: 'Risks & opportunities', issues: 'Issues', actions: 'Actions', decisions: 'Decisions & escalations', milestones: 'Milestones' };
    const row = (id, cells) => `<tr class="click" data-act="item-open" data-reg="${tab}" data-id="${id}">${cells}</tr>`;
    let body = '';
    if (tab === 'risks') { const rs = items.sort((a, b) => P.score(b) - P.score(a)); body = `<div class="grid g21"><div class="scroll">${P.riskTable(rs)}</div><div><h3 class="muted" style="margin-bottom:8px">Probability × impact</h3>${P.matrix(rs)}<p class="small muted">One risk can cover several programs, so a shared supplier problem is recorded once and appears on every affected program.</p></div></div>`; }
    else if (tab === 'issues') body = `<table><thead><tr><th>ID</th><th>Issue</th><th>Programs</th><th>Impact</th><th>Recovery plan</th><th>Owner</th><th>Recovery date</th></tr></thead><tbody>${items.map((i) => row(i.id, `<td>${i.id}</td><td><b>${esc(i.title)}</b>${i.escalated ? ' <span class="tag ch">escalated</span>' : ''}</td><td class="small">${H.progs(i.programs)}</td><td class="small">${esc(i.impact)}</td><td class="small">${esc(i.recovery)}</td><td class="small nowrap">${H.who(i.owner)}</td><td>${H.due(i.ecd, i.closed)}</td>`)).join('')}</tbody></table>`;
    else if (tab === 'actions') body = `<table><thead><tr><th>ID</th><th>Action</th><th>Program</th><th>Owner</th><th>Due</th><th>Source</th><th>Status</th></tr></thead><tbody>${items.sort((a, b) => (a.due < b.due ? -1 : 1)).map((a) => row(a.id, `<td>${a.id}</td><td><b>${esc(a.title)}</b></td><td class="small">${H.progs(a.programs)}</td><td class="small nowrap">${H.who(a.owner)}</td><td>${H.due(a.due, a.closed)}</td><td class="small">${esc(a.source)}</td><td>${a.closed ? '<span class="st st-approved">Done</span>' : P.overdue(a) ? '<span class="st st-returned">Overdue</span>' : '<span class="st st-submitted">Open</span>'}</td>`)).join('')}</tbody></table>`;
    else if (tab === 'decisions') body = `<table><thead><tr><th>ID</th><th>Type</th><th>Subject</th><th>Program</th><th>Ask of leadership</th><th>Requested by</th><th>Needed by</th></tr></thead><tbody>${items.sort((a, b) => (a.needBy < b.needBy ? -1 : 1)).map((x) => row(x.id, `<td>${x.id}</td><td><span class="tag ${x.type === 'Escalation' ? 'ch' : 'cf'}">${esc(x.type)}</span></td><td><b>${esc(x.title)}</b></td><td class="small">${H.progs(x.programs)}</td><td class="small">${esc(x.ask)}</td><td class="small nowrap">${H.who(x.owner)}</td><td>${H.due(x.needBy, x.closed)}</td>`)).join('')}</tbody></table>`;
    else body = `<table><thead><tr><th>ID</th><th>Milestone</th><th>Program</th><th>Baseline</th><th>Forecast</th><th>Status</th><th>Owner</th></tr></thead><tbody>${items.sort((a, b) => (a.baseline < b.baseline ? -1 : 1)).map((m) => { const st = P.msState(m); return row(m.id, `<td>${m.id}</td><td><b>${esc(m.name)}</b></td><td class="small">${H.progs(m.programs)}</td><td class="nowrap">${u.dlong(m.baseline)}</td><td class="nowrap">${u.dlong(m.forecast)}</td><td>${H.rag(st.rag, { text: st.text })}</td><td class="small nowrap">${H.who(m.owner)}</td>`); }).join('')}</tbody></table>`;
    return head('Risks, Issues & Actions', 'One living register for every program. Items stay open until someone closes them — nothing is re-typed each month.', P.user().role === 'Executive' ? '' : `<button class="btn pri" data-act="item-new" data-reg="${tab}">+ New ${P.REG[tab].one.toLowerCase()}</button>`) +
      `<div class="card"><div class="tabs">${Object.keys(P.REG).map((r) => `<a href="#/raid/${r}" class="${r === tab ? 'on' : ''}">${names[r]}<span>${pool(r).length}</span></a>`).join('')}</div>
      <div class="filters"><select class="in" data-filter="prog"><option value="">All programs</option>${P.db.programs.map((p) => `<option value="${p.id}"${F.prog === p.id ? ' selected' : ''}>${esc(p.short)}</option>`).join('')}</select><label><input type="checkbox" data-filter="mine"${F.mine ? ' checked' : ''}> Mine only</label><label><input type="checkbox" data-filter="closed"${F.closed ? ' checked' : ''}> Include closed</label></div>
      ${items.length ? `<div class="scroll">${body}</div>` : '<div class="empty">Nothing here with the current filters.</div>'}</div>`;
  };

  // ================================================================ history
  V.history = function () {
    const ps = P.db.periods.slice().reverse(), all = P.db.periods;
    const otd = all.map((p) => ({ label: u.pshort(p.id), v: P.portfolio(p.id).otd })), sales = all.map((p) => { const f = P.portfolio(p.id); return { label: u.pshort(p.id), v: f.sb ? (f.sa / f.sb) * 100 : null }; });
    return head('Reporting History', 'Every published review is kept exactly as approved. Pick a period to open the whole application as it stood that month.') +
      `<div class="card" style="margin-bottom:16px"><h2>Program health by period</h2><div class="scroll"><table><thead><tr><th>Period</th><th>Status</th>${P.db.programs.map((p) => `<th class="c">${esc(p.short)}</th>`).join('')}<th></th></tr></thead><tbody>
        ${ps.map((p) => `<tr><td><b>${u.plabel(p.id)}</b></td><td>${p.status === 'published' ? `<span class="pill pub">Published ${u.dshort(p.publishedAt)}</span>` : '<span class="pill open">Open</span>'}</td>${P.db.programs.map((g) => { const h = P.health(g.id, p.id); return `<td class="c">${H.rag(h.rag, { short: true, tip: g.short + ' · ' + u.plabel(p.id) + ': ' + h.reason, stale: p.status !== 'published' && h.stale })}</td>`; }).join('')}<td class="r"><div class="btns" style="justify-content:flex-end"><button class="btn sm" data-act="period" data-id="${p.id}">Open</button><a class="btn sm" href="#/generate" data-act="deck-for" data-id="${p.id}">Review deck</a></div></td></tr>`).join('')}</tbody></table></div></div>
      <div class="grid g2"><div class="card">${H.chart('Portfolio on-time delivery', 'All customer lines, all programs', P.chart({ pts: otd, type: 'bar', ref: P.RULES.otd[0], refLabel: 'Target', fmt: (v) => Math.round(v) + '%', name: 'OTD', w: 560, h: 200 }))}</div>
      <div class="card">${H.chart('Portfolio sales attainment', 'Monthly sales as a percent of budget', P.chart({ pts: sales, type: 'line', ref: 100, refLabel: 'Budget', fmt: (v) => Math.round(v) + '%', name: 'Sales', w: 560, h: 200 }))}</div></div>`;
  };
  P.act['deck-for'] = (el) => { P.ui.period = el.dataset.id; P.go('#/generate'); };

  // ================================================================ how it works
  V.about = function () {
    const R = P.RULES, row = (a, b, c, d) => `<tr><td><b>${a}</b></td><td>${b}</td><td>${c}</td><td>${d}</td></tr>`;
    return head('How it works', 'The monthly cycle, who owns what, and the rules behind every status mark.') +
      `<div class="grid g2" style="margin-bottom:16px"><div class="card"><h2>The monthly cycle</h2><ol class="bul">
        <li><b>Open.</b> The PMO lead opens the new period. Every section is created with last month’s information already in it.</li>
        <li><b>Update.</b> Each owner opens <i>My Updates</i>, changes only what moved, and submits. If nothing moved, one click confirms “no change”.</li>
        <li><b>Review.</b> Program managers see what changed, then approve or return each section with a note.</li>
        <li><b>Generate.</b> When everything is approved the review deck is built from the data. Nobody edits slides.</li>
        <li><b>Publish.</b> The period is locked and kept in history. The next period opens from it.</li></ol></div>
      <div class="card"><h2>Who owns what</h2><table><thead><tr><th>Section</th><th>Function</th><th>Monthly fields</th><th>Carried forward</th></tr></thead><tbody>${P.SECTIONS.map((s) => `<tr><td><b>${s.title}</b></td><td>${s.fn}</td><td class="c">${s.fields.filter((f) => f.m).length}</td><td class="c">${s.fields.filter((f) => !f.m).length}</td></tr>`).join('')}</tbody></table><p class="small muted">Risks, issues, actions, decisions and milestones live in one register and are never re-entered.</p></div></div>
      <div class="card" style="margin-bottom:16px"><h2>Status rules <small>the same thresholds for every program; change them in one place</small></h2><div class="scroll"><table><thead><tr><th>Dimension</th><th>Measure</th><th>${H.rag('Y')}</th><th>${H.rag('R')}</th></tr></thead><tbody>
        ${row('Financial', 'Gross margin points under budget; year-to-date sales as % of budget', `≥ ${R.gmGap[0]} pts under, or sales < ${R.salesYtd[0]}%`, `≥ ${R.gmGap[1]} pts under, or sales < ${R.salesYtd[1]}%`)}
        ${row('Delivery', 'Customer lines on time; milestone slip to baseline', `OTD < ${R.otd[0]}%, or any milestone late`, `OTD < ${R.otd[1]}%, or a milestone ≥ ${R.msSlip[1]} days late`)}
        ${row('Quality', 'Customer scorecard; cost of poor quality as % of sales; escapes', `Scorecard yellow, COPQ ≥ ${R.copq[0]}%, or 1–2 escapes`, `Scorecard red, COPQ ≥ ${R.copq[1]}%, or 3+ escapes`)}
        ${row('Labor', 'Hours per shipset over target; capacity constraint', `≥ ${R.labor[0]}% over, or constrained`, `≥ ${R.labor[1]}% over`)}
        ${row('Supply Chain', 'Material per shipset over budget; supplier OTD; shortages', `≥ ${R.material[0]}% over, supplier OTD < 88%, or any shortage`, `≥ ${R.material[1]}% over, supplier OTD < 75%, or 4+ shortages`)}
        ${row('Engineering', 'Engineering changes past due', `≥ ${R.ecPastDue[0]}`, `≥ ${R.ecPastDue[1]}`)}
        ${row('Risk', 'Highest open risk score (probability × impact, 1–4 each)', `≥ ${R.risk[0]}`, `≥ ${R.risk[1]}`)}
        ${row('Overall', 'Roll-up of the seven dimensions', 'Any red, or three or more yellow', 'Three or more red')}</tbody></table></div>
        <p class="small muted">A program manager may override the overall status, but must give a rationale, and the override is flagged on the dashboard and in the deck.</p></div>
      ${P.db.org.notes ? `<div class="card" style="margin-bottom:16px"><h2>About the loaded data <small>${esc(P.db.org.marking || '')}</small></h2><ul class="bul">${P.db.org.notes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul></div>` : ''}
      <div class="card"><h2>About this prototype</h2><p>${P.db.org.real ? 'This copy holds company data loaded from the review deck. It is stored only in this browser and in this file; keep the file on company storage. ' : ''}This is a standalone demonstration. ${P.db.org.real ? 'Data' : 'All programs, people and numbers are fictional, and data'} is stored only in this browser. The <i>view as</i> switch in the sidebar stands in for sign-in so you can walk the process as each role. The documentation alongside the prototype describes what is needed to connect it to a shared database, company sign-in and document storage.</p></div>`;
  };
})();
