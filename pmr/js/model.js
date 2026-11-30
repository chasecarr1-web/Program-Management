/*
 * PMR Central — domain model.
 * Section schemas, status rules, period math, health roll-up, change detection, executive summary.
 * Pure functions over PMR.db (see store.js). No DOM access here, so the same code runs in Node
 * (tools/sample-deck.js) and would run unchanged on a server.
 */
(function () {
  const P = (window.PMR = window.PMR || {});

  // ------------------------------------------------------------------ utilities
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const u = (P.u = {
    esc: (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])),
    nil: (v) => v == null || v === '' || (typeof v === 'number' && isNaN(v)),
    money(v) {
      if (u.nil(v)) return '–';
      const a = Math.abs(v), s = v < 0 ? '-' : '';
      if (a >= 1e6) return s + '$' + (a / 1e6).toFixed(2) + 'M';
      if (a >= 1e4) return s + '$' + Math.round(a / 1e3) + 'K';
      if (a >= 1e3) return s + '$' + (a / 1e3).toFixed(1) + 'K';
      return s + '$' + Math.round(a);
    },
    pct: (v, d = 1) => (u.nil(v) ? '–' : (+v).toFixed(d) + '%'),
    num: (v, d = 0) => (u.nil(v) ? '–' : (+v).toLocaleString('en-US', { maximumFractionDigits: d, minimumFractionDigits: d })),
    iso(d) {
      const p = (n) => String(n).padStart(2, '0');
      return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
    },
    date: (iso) => new Date(iso.slice(0, 10) + 'T12:00:00'),
    today: () => u.iso(new Date()),
    addDays(iso, n) { const d = u.date(iso); d.setDate(d.getDate() + n); return u.iso(d); },
    days: (a, b) => Math.round((u.date(b) - u.date(a)) / 864e5),
    dshort(iso) { if (!iso) return '–'; const d = u.date(iso); return MON[d.getMonth()] + ' ' + d.getDate(); },
    dlong(iso) { if (!iso) return '–'; const d = u.date(iso); return MON[d.getMonth()] + ' ' + d.getDate() + ', ' + d.getFullYear(); },
    // periods are 'YYYY-MM' (the data month being reported)
    plabel(id) { const [y, m] = id.split('-').map(Number); return MON[m - 1] + ' ' + y; },
    pshort(id) { const [y, m] = id.split('-').map(Number); return MON[m - 1] + '-' + String(y).slice(2); },
    pshift(id, n) { const [y, m] = id.split('-').map(Number); const d = new Date(y, m - 1 + n, 1); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); },
    pend(id) { const [y, m] = id.split('-').map(Number); return u.iso(new Date(y, m, 0)); },
    uid: (p) => p + '-' + Math.random().toString(36).slice(2, 8),
    clone: (o) => JSON.parse(JSON.stringify(o)),
  });

  // ------------------------------------------------------------------ section schemas
  // m:true  = monthly actual: blank each new period (last month's value is shown for reference)
  // m:false = standing information: carried forward automatically until someone changes it
  P.SECTIONS = [
    { key: 'summary', title: 'Program Summary', fn: 'Program Management', blurb: 'Health call, headline, accomplishments and priorities.',
      fields: [
        { k: 'healthOverride', label: 'Overall health', type: 'select', options: ['Auto', 'Green', 'Yellow', 'Red'], help: 'Auto = calculated from the submitted metrics. Override only with a rationale.' },
        { k: 'healthRationale', label: 'Rationale (required when overriding)', type: 'text' },
        { k: 'headline', label: 'Executive headline', type: 'text', m: true, req: true, help: 'The one sentence leadership should remember.' },
        { k: 'accomplishments', label: 'Key accomplishments this month', type: 'list', m: true },
        { k: 'priorities', label: 'Priorities, next 30 days', type: 'list' },
      ] },
    { key: 'financials', title: 'Cost & Financials', fn: 'Finance', actuals: true, blurb: 'Monthly sales, margin and outlook. YTD is calculated for you.',
      fields: [
        { k: 'salesAct', label: 'Sales, month actual', type: 'money', m: true, req: true },
        { k: 'salesBud', label: 'Sales, month budget', type: 'money' },
        { k: 'qtyAct', label: 'Shipsets delivered, actual', type: 'num', m: true, req: true },
        { k: 'qtyBud', label: 'Shipsets, budget', type: 'num' },
        { k: 'gmAct', label: 'Gross margin %, month actual', type: 'pct', m: true, req: true },
        { k: 'gmBud', label: 'Gross margin %, budget', type: 'pct' },
        { k: 'eacGm', label: 'Full-year GM % outlook', type: 'pct' },
        { k: 'commentary', label: 'Finance commentary', type: 'area', m: true },
      ] },
    { key: 'delivery', title: 'Delivery, Labor & Capacity', fn: 'Operations', actuals: true, blurb: 'On-time delivery, delinquency, labor hours and resource constraints.',
      fields: [
        { k: 'linesDue', label: 'Customer lines due this month', type: 'num', m: true, req: true },
        { k: 'linesOnTime', label: 'Lines delivered on time', type: 'num', m: true, req: true },
        { k: 'otdPct', label: 'On-time delivery % from customer scorecard', type: 'pct', m: true, help: 'Only when line counts are not available.' },
        { k: 'delinqUnits', label: 'Delinquent units (end of month)', type: 'num' },
        { k: 'delinqValue', label: 'Delinquent value', type: 'money' },
        { k: 'recovery', label: 'Recovery date / plan', type: 'text' },
        { k: 'hrsAct', label: 'Labor hours per shipset, actual', type: 'num', m: true },
        { k: 'hrsTarget', label: 'Labor hours per shipset, target', type: 'num' },
        { k: 'constraint', label: 'Resource / capacity status', type: 'select', options: ['None', 'Watch', 'Constrained'] },
        { k: 'constraintNote', label: 'Constraint detail (headcount, equipment, tooling)', type: 'text' },
        { k: 'commentary', label: 'Operations commentary', type: 'area', m: true },
      ] },
    { key: 'quality', title: 'Quality', fn: 'Quality', blurb: 'Customer scorecard, cost of poor quality and escapes.',
      fields: [
        { k: 'scorecard', label: 'Customer scorecard rating', type: 'select', options: ['Green', 'Yellow', 'Red', 'Not rated'] },
        { k: 'scorecardNote', label: 'Scorecard detail', type: 'text' },
        { k: 'copq', label: 'Cost of poor quality, month', type: 'money', m: true, req: true },
        { k: 'escapes', label: 'Customer escapes this month', type: 'num', m: true, req: true },
        { k: 'openCars', label: 'Open customer corrective actions', type: 'num' },
        { k: 'commentary', label: 'Quality commentary', type: 'area', m: true },
      ] },
    { key: 'supply', title: 'Procurement & Suppliers', fn: 'Supply Chain', blurb: 'Material cost, contract coverage and supplier performance.',
      fields: [
        { k: 'matAct', label: 'Material cost per shipset, actual', type: 'money', m: true, req: true },
        { k: 'matBud', label: 'Material cost per shipset, budget', type: 'money' },
        { k: 'onContract', label: 'BOM value on contract', type: 'pct' },
        { k: 'supOtd', label: 'Supplier on-time delivery', type: 'pct', m: true },
        { k: 'supQual', label: 'Supplier quality acceptance', type: 'pct', m: true },
        { k: 'shortages', label: 'Open line-stopping shortages', type: 'num' },
        { k: 'commentary', label: 'Supply chain commentary', type: 'area', m: true },
      ] },
    { key: 'engineering', title: 'Engineering', fn: 'Engineering', blurb: 'Engineering changes and technical status.',
      fields: [
        { k: 'ecOpen', label: 'Open engineering changes', type: 'num' },
        { k: 'ecReleased', label: 'Changes released this month', type: 'num', m: true },
        { k: 'ecPastDue', label: 'Changes past due', type: 'num' },
        { k: 'techStatus', label: 'Technical status', type: 'area' },
      ] },
    { key: 'customer', title: 'Customer & Contract', fn: 'Program Management', blurb: 'Contract status, commitments and customer sentiment.',
      fields: [
        { k: 'contract', label: 'Contract status', type: 'area' },
        { k: 'commitments', label: 'Open customer commitments / deliverables', type: 'list' },
        { k: 'sentiment', label: 'Customer sentiment', type: 'select', options: ['Positive', 'Neutral', 'Concerned', 'Escalated'] },
      ] },
  ];
  P.SEC = Object.fromEntries(P.SECTIONS.map((s) => [s.key, s]));

  P.DIMS = [
    { key: 'fin', label: 'Financial', sec: 'financials' },
    { key: 'del', label: 'Delivery', sec: 'delivery' },
    { key: 'qual', label: 'Quality', sec: 'quality' },
    { key: 'lab', label: 'Labor', sec: 'delivery' },
    { key: 'sup', label: 'Supply Chain', sec: 'supply' },
    { key: 'eng', label: 'Engineering', sec: 'engineering' },
    { key: 'risk', label: 'Risk', sec: null },
  ];

  // Status thresholds: one visible, editable rule set instead of each slide author's judgement.
  P.RULES = {
    gmGap: [1.5, 4], // GM points under budget: yellow, red
    salesYtd: [95, 88], // YTD sales % of budget: below = yellow, red
    otd: [95, 85], // on-time %: below = yellow, red
    labor: [5, 15], // % over target hours
    material: [2, 6], // % over budget
    copq: [1.5, 3], // % of month sales
    ecPastDue: [2, 5],
    risk: [6, 12], // probability x impact (1-4 each)
    msSlip: [1, 30], // milestone forecast slip, days
    actionAging: 14, // days overdue before leadership flag
  };

  P.LEVEL = ['', 'L', 'M', 'H', 'VH']; // probability / impact levels 1-4
  P.RAG = {
    G: { label: 'Green', word: 'On track', icon: '●' },
    Y: { label: 'Yellow', word: 'Watch', icon: '▲' },
    R: { label: 'Red', word: 'Off track', icon: '■' },
    N: { label: 'Not rated', word: 'Not rated', icon: '–' },
  };
  const ORDER = { N: 0, G: 1, Y: 2, R: 3 };
  const worst = (...r) => r.reduce((a, b) => (ORDER[b] > ORDER[a] ? b : a), 'N');
  const band = (v, [y, r], higherIsWorse = true) => (u.nil(v) ? 'N' : higherIsWorse ? (v >= r ? 'R' : v >= y ? 'Y' : 'G') : v < r ? 'R' : v < y ? 'Y' : 'G');
  P.worst = worst;

  // ------------------------------------------------------------------ lookups
  // P.viewer: a signed-in person who has no role assigned yet (shared mode); read-only
  P.person = (id) => (P.viewer && id === P.viewer.id ? P.viewer : P.db.people.find((p) => p.id === id) || { id, name: 'Unassigned', fn: '', role: 'Contributor' });
  P.program = (id) => P.db.programs.find((p) => p.id === id);
  P.period = (id) => P.db.periods.find((p) => p.id === id);
  P.currentPeriod = () => P.db.periods[P.db.periods.length - 1];
  P.prevPeriod = (id) => { const i = P.db.periods.findIndex((p) => p.id === id); return i > 0 ? P.db.periods[i - 1].id : null; };
  P.entry = (pid, prog, key) => ((P.db.entries[pid] || {})[prog] || {})[key];
  P.owner = (prog, key) => P.person(P.program(prog).owners[key]);
  P.isLive = (e) => !!e && (e.status === 'submitted' || e.status === 'approved');

  // Effective data: the last *submitted* information. Sections still pending show the prior month.
  P.eff = function (prog, pid, key, overlay) {
    if (overlay && overlay[key]) return { data: overlay[key], stale: false };
    const e = P.entry(pid, prog, key);
    if (P.isLive(e)) return { data: e.data, stale: false, entry: e };
    const prev = P.prevPeriod(pid), pe = prev && P.entry(prev, prog, key);
    return { data: pe ? pe.data : e ? e.data : {}, stale: true, entry: e };
  };

  // As-of date for the living registers (risks, issues, actions...) when looking at a past period.
  P.asOf = (pid) => { const p = P.period(pid); return p && p.status === 'published' ? p.publishedAt : u.today(); };
  const inProg = (item, prog) => !prog || item.programs.includes(prog);
  P.openAt = (item, d) => item.created <= d && (!item.closed || item.closed > d);
  P.risks = (pid, prog) => P.db.risks.filter((r) => inProg(r, prog) && P.openAt(r, P.asOf(pid)));
  P.issues = (pid, prog) => P.db.issues.filter((r) => inProg(r, prog) && P.openAt(r, P.asOf(pid)));
  P.actions = (pid, prog) => P.db.actions.filter((r) => inProg(r, prog) && P.openAt(r, P.asOf(pid)));
  P.decisions = (pid, prog) => P.db.decisions.filter((r) => inProg(r, prog) && P.openAt(r, P.asOf(pid)));
  P.milestones = (pid, prog) => P.db.milestones.filter((r) => inProg(r, prog) && r.created <= P.asOf(pid));
  P.score = (r) => r.prob * r.impact;
  P.riskRag = (r) => band(P.score(r), P.RULES.risk);
  P.overdue = (a, d) => !a.closed && a.due && a.due < (d || u.today());
  P.msState = function (m) {
    if (m.done) return { rag: 'G', text: 'Complete ' + u.dshort(m.done), slip: 0 };
    const slip = u.days(m.baseline, m.forecast || m.baseline);
    const rag = band(slip, P.RULES.msSlip);
    return { rag, slip, text: slip > 0 ? slip + ' d late to baseline' : 'On plan' };
  };

  // ------------------------------------------------------------------ calculated metrics
  P.ytd = function (prog, pid) {
    const yr = pid.slice(0, 4);
    const out = { salesAct: 0, salesBud: 0, qtyAct: 0, qtyBud: 0, gmW: 0, gmBudW: 0, hrs: [], mat: [], n: 0 };
    P.db.periods.filter((p) => p.id.slice(0, 4) === yr && p.id <= pid).forEach((p) => {
      const f = P.eff(prog, p.id, 'financials'), d = P.eff(prog, p.id, 'delivery'), s = P.eff(prog, p.id, 'supply');
      const b = f.data.ytd; // opening balance loaded with history: cumulative through this month
      if (b) {
        Object.assign(out, { n: b.months || 1, salesAct: b.salesAct || 0, salesBud: b.salesBud || 0, qtyAct: b.qtyAct || 0, qtyBud: b.qtyBud || 0, gmW: (b.gmAct || 0) * (b.salesAct || 0), gmBudW: (b.gmBud || 0) * (b.salesBud || 0) });
        out.hrs = u.nil(b.hrsAvg) ? [] : Array(out.n).fill(b.hrsAvg); out.mat = u.nil(b.matAvg) ? [] : Array(out.n).fill(b.matAvg);
        return;
      }
      if (!f.stale && !u.nil(f.data.salesAct)) {
        out.n++;
        out.salesAct += f.data.salesAct; out.salesBud += f.data.salesBud || 0;
        out.qtyAct += f.data.qtyAct || 0; out.qtyBud += f.data.qtyBud || 0;
        out.gmW += (f.data.gmAct || 0) * f.data.salesAct; out.gmBudW += (f.data.gmBud || 0) * (f.data.salesBud || 0);
      }
      if (!d.stale && !u.nil(d.data.hrsAct)) out.hrs.push(d.data.hrsAct);
      if (!s.stale && !u.nil(s.data.matAct)) out.mat.push(s.data.matAct);
    });
    const avg = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
    out.gmAct = out.salesAct ? out.gmW / out.salesAct : null;
    out.gmBud = out.salesBud ? out.gmBudW / out.salesBud : null;
    out.salesPct = out.salesBud ? (out.salesAct / out.salesBud) * 100 : null;
    out.hrsAvg = avg(out.hrs); out.matAvg = avg(out.mat);
    return out;
  };

  // Trend series over the last n periods up to pid. Only submitted months plot.
  P.series = function (prog, pid, key, fn, n = 12) {
    const ps = P.db.periods.filter((p) => p.id <= pid).slice(-n);
    return ps.map((p) => {
      const e = P.eff(prog, p.id, key);
      const v = e.stale ? null : fn(e.data);
      return { id: p.id, label: u.pshort(p.id), v: u.nil(v) || !isFinite(v) ? null : v };
    });
  };
  P.otdOf = (d) => (d.linesDue > 0 ? (d.linesOnTime / d.linesDue) * 100 : u.nil(d.otdPct) ? null : d.otdPct);

  // ------------------------------------------------------------------ health roll-up
  P.health = function (prog, pid, overlay) {
    const R = P.RULES, E = (k) => P.eff(prog, pid, k, overlay);
    if ((P.period(pid) || {}).partial) { // months loaded as trend history only: not enough to rate
      const dims = {}; P.DIMS.forEach((d) => (dims[d.key] = { rag: 'N', reason: 'Trend history only', stale: false }));
      return { dims, auto: 'N', rag: 'N', override: false, reason: 'Trend history only; not rated', stale: false };
    }
    const f = E('financials'), d = E('delivery'), q = E('quality'), s = E('supply'), g = E('engineering'), sm = E('summary');
    const dims = {};
    const set = (k, rag, reason, stale) => (dims[k] = { rag, reason: reason || 'No data submitted yet', stale: !!stale && rag !== 'N' });

    // Financial: margin gap to budget and YTD sales attainment
    {
      const gap = u.nil(f.data.gmAct) || u.nil(f.data.gmBud) ? null : f.data.gmBud - f.data.gmAct;
      const y = P.ytd(prog, pid);
      const r = worst(band(gap, R.gmGap), band(y.salesPct, R.salesYtd, false));
      const bits = [];
      if (gap != null) bits.push('GM ' + u.pct(f.data.gmAct) + ' vs ' + u.pct(f.data.gmBud) + ' budget');
      if (y.salesPct != null) bits.push('YTD sales ' + u.pct(y.salesPct, 0) + ' of budget');
      set('fin', r, bits.join('; '), f.stale);
    }
    // Delivery: OTD, delinquency and milestone slip
    {
      const otd = P.otdOf(d.data);
      const ms = P.milestones(pid, prog).filter((m) => !m.done).map(P.msState);
      const msRag = ms.reduce((a, m) => worst(a, m.rag), 'N');
      const late = ms.filter((m) => m.slip > 0).length;
      const r = worst(band(otd, R.otd, false), msRag === 'G' ? 'N' : msRag, otd == null && msRag === 'G' ? 'G' : 'N');
      const bits = [];
      if (otd != null) bits.push('OTD ' + u.pct(otd, 0) + (d.data.linesDue > 0 ? ' (' + d.data.linesOnTime + ' of ' + d.data.linesDue + ' lines)' : ' (customer scorecard)'));
      if (d.data.delinqUnits > 0) bits.push(d.data.delinqUnits + ' units delinquent');
      if (ms.length) bits.push(late ? late + ' milestone' + (late > 1 ? 's' : '') + ' behind baseline' : 'milestones on plan');
      set('del', r, bits.join('; '), d.stale);
    }
    // Quality: scorecard, COPQ as % of sales, escapes
    {
      const sc = { Green: 'G', Yellow: 'Y', Red: 'R' }[q.data.scorecard] || 'N';
      const cp = !u.nil(q.data.copq) && f.data.salesAct > 0 ? (q.data.copq / f.data.salesAct) * 100 : null;
      const esc = u.nil(q.data.escapes) ? 'N' : q.data.escapes >= 3 ? 'R' : q.data.escapes >= 1 ? 'Y' : 'G';
      const bits = [];
      if (sc !== 'N') bits.push('customer scorecard ' + q.data.scorecard);
      if (cp != null) bits.push('COPQ ' + u.pct(cp) + ' of sales');
      if (!u.nil(q.data.escapes)) bits.push(q.data.escapes + ' escape' + (q.data.escapes === 1 ? '' : 's'));
      set('qual', worst(sc, band(cp, R.copq), esc), bits.join('; '), q.stale);
    }
    // Labor: hours per shipset against target
    {
      const over = d.data.hrsAct && d.data.hrsTarget ? (d.data.hrsAct / d.data.hrsTarget - 1) * 100 : null;
      const cons = { Constrained: 'Y' }[d.data.constraint] || 'N';
      const bits = [];
      if (over != null) bits.push(u.num(d.data.hrsAct) + ' hrs vs ' + u.num(d.data.hrsTarget) + ' target (' + (over >= 0 ? '+' : '') + over.toFixed(0) + '%)');
      if (d.data.constraint && d.data.constraint !== 'None') bits.push('capacity: ' + d.data.constraint.toLowerCase());
      set('lab', worst(band(over, R.labor), cons), bits.join('; '), d.stale);
    }
    // Supply chain: material vs budget, supplier OTD, shortages
    {
      const over = s.data.matAct && s.data.matBud ? (s.data.matAct / s.data.matBud - 1) * 100 : null;
      const so = u.nil(s.data.supOtd) ? 'N' : s.data.supOtd < 75 ? 'R' : s.data.supOtd < 88 ? 'Y' : 'G';
      const sh = u.nil(s.data.shortages) ? 'N' : s.data.shortages >= 4 ? 'R' : s.data.shortages >= 1 ? 'Y' : 'G';
      const bits = [];
      if (over != null) bits.push('material ' + (over >= 0 ? '+' : '') + over.toFixed(1) + '% vs budget');
      if (!u.nil(s.data.supOtd)) bits.push('supplier OTD ' + u.pct(s.data.supOtd, 0));
      if (s.data.shortages > 0) bits.push(s.data.shortages + ' line-stopping shortage' + (s.data.shortages > 1 ? 's' : ''));
      set('sup', worst(band(over, R.material), so, sh), bits.join('; '), s.stale);
    }
    // Engineering: past-due changes
    {
      const r = band(g.data.ecPastDue, R.ecPastDue);
      set('eng', r, u.nil(g.data.ecPastDue) ? '' : g.data.ecPastDue + ' past due of ' + (g.data.ecOpen || 0) + ' open changes', g.stale);
    }
    // Risk: highest open risk score
    {
      const rs = P.risks(pid, prog).filter((r) => r.type === 'Risk');
      const top = rs.reduce((a, r) => Math.max(a, P.score(r)), 0);
      const hi = rs.filter((r) => P.riskRag(r) === 'R').length;
      set('risk', rs.length ? band(top, R.risk) : 'G', rs.length ? rs.length + ' open risk' + (rs.length > 1 ? 's' : '') + (hi ? ', ' + hi + ' high' : '') : 'No open risks');
    }

    const rated = Object.values(dims).filter((x) => x.rag !== 'N');
    const reds = rated.filter((x) => x.rag === 'R').length, yel = rated.filter((x) => x.rag === 'Y').length;
    const auto = !rated.length ? 'N' : reds >= 3 ? 'R' : reds >= 1 || yel >= 3 ? 'Y' : 'G';
    const ov = { Green: 'G', Yellow: 'Y', Red: 'R' }[sm.data.healthOverride];
    const drivers = P.DIMS.filter((x) => dims[x.key].rag === 'R').concat(P.DIMS.filter((x) => dims[x.key].rag === 'Y')).map((x) => x.label);
    return {
      dims, auto, rag: ov || auto, override: !!ov && ov !== auto,
      reason: ov && ov !== auto ? 'PM override (calculated ' + P.RAG[auto].label + '): ' + (sm.data.healthRationale || 'no rationale given')
        : drivers.length ? 'Driven by ' + drivers.slice(0, 3).join(', ') : 'All rated dimensions on track',
      stale: Object.values(dims).some((x) => x.stale),
    };
  };

  // ------------------------------------------------------------------ change detection
  P.fmtField = function (f, v) {
    if (u.nil(v) || (Array.isArray(v) && !v.length)) return '–';
    if (f.type === 'money') return u.money(v);
    if (f.type === 'pct') return u.pct(v);
    if (f.type === 'num') return u.num(v, v % 1 ? 1 : 0);
    if (f.type === 'list') return v.join(' · ');
    return String(v);
  };
  // Field-level differences between this period's entry and the prior period.
  P.diff = function (prog, pid, key, data) {
    const prev = P.prevPeriod(pid), pe = prev && P.entry(prev, prog, key), cur = data || (P.entry(pid, prog, key) || {}).data || {};
    const old = pe ? pe.data : {};
    return P.SEC[key].fields.map((f) => {
      const a = old[f.k], b = cur[f.k];
      const same = JSON.stringify(u.nil(a) ? null : a) === JSON.stringify(u.nil(b) ? null : b);
      let delta = '';
      if (!same && typeof a === 'number' && typeof b === 'number') {
        const dv = b - a;
        delta = (dv > 0 ? '+' : '') + (f.type === 'money' ? u.money(dv) : f.type === 'pct' ? dv.toFixed(1) + ' pts' : u.num(dv, dv % 1 ? 1 : 0));
      }
      return { f, from: a, to: b, changed: !same, delta };
    });
  };

  // What leadership needs to look at, derived from rules rather than someone remembering to say it.
  P.attention = function (pid) {
    const prev = P.prevPeriod(pid), out = [], d = P.asOf(pid), R = P.RULES;
    const add = (sev, prog, text, kind) => out.push({ sev, prog, text, kind });
    P.db.programs.forEach((pg) => {
      const h = P.health(pg.id, pid), hp = prev ? P.health(pg.id, prev) : null;
      if (hp && ORDER[h.rag] > ORDER[hp.rag] && hp.rag !== 'N') add(h.rag === 'R' ? 3 : 2, pg.id, 'Overall health moved ' + P.RAG[hp.rag].label + ' → ' + P.RAG[h.rag].label + '. ' + h.reason + '.', 'Health');
      P.DIMS.forEach((dm) => {
        const a = h.dims[dm.key], b = hp && hp.dims[dm.key];
        if (a.rag === 'R' && b && (b.rag === 'G' || b.rag === 'Y') && !a.stale) add(3, pg.id, dm.label + ' turned Red: ' + a.reason + '.', dm.label);
      });
      const first = !hp || hp.rag === 'N'; // no rated prior month to compare with: flag the standing position instead of the movement
      if (first && h.rag === 'R') add(3, pg.id, 'Overall Red. ' + h.reason + ': ' + P.DIMS.filter((x) => h.dims[x.key].rag === 'R').slice(0, 2).map((x) => h.dims[x.key].reason).join('; ') + '.', 'Health');
      if (first) P.risks(pid, pg.id).filter((r) => r.type === 'Risk' && r.programs[0] === pg.id && P.riskRag(r) === 'R').forEach((r) => add(2, pg.id, 'High risk: ' + r.title + ' (score ' + P.score(r) + ').', 'Risk'));
      if (h.override) add(2, pg.id, 'Health is a PM override of the calculated status. ' + h.reason + '.', 'Health');
      P.risks(pid, pg.id).filter((r) => r.type === 'Risk' && r.programs[0] === pg.id).forEach((r) => {
        const isNew = prev && r.created > P.asOf(prev) && P.period(prev).status === 'published';
        if (P.riskRag(r) === 'R' && (isNew || r.trend === 'up')) add(3, pg.id, (isNew ? 'New high risk: ' : 'High risk increasing: ') + r.title + ' (score ' + P.score(r) + ').', 'Risk');
      });
      P.issues(pid, pg.id).filter((i) => i.escalated && i.programs[0] === pg.id).forEach((i) => add(3, pg.id, 'Escalated issue: ' + i.title + '. Recovery: ' + (i.recovery || 'not defined') + '.', 'Issue'));
      P.decisions(pid, pg.id).filter((x) => x.programs[0] === pg.id).forEach((x) => {
        const left = u.days(d, x.needBy);
        if (left <= 21) add(left < 0 ? 3 : 2, pg.id, x.type + ' needed' + (left < 0 ? ' (' + -left + ' d past need date)' : ' by ' + u.dshort(x.needBy)) + ': ' + x.title + '.', 'Decision');
      });
      const od = P.actions(pid, pg.id).filter((a) => a.programs[0] === pg.id && P.overdue(a, d) && u.days(a.due, d) > R.actionAging);
      if (od.length) add(2, pg.id, od.length + ' action' + (od.length > 1 ? 's' : '') + ' more than ' + R.actionAging + ' days overdue (oldest: ' + od.sort((a, b) => (a.due < b.due ? -1 : 1))[0].title + ').', 'Actions');
    });
    return out.sort((a, b) => b.sev - a.sev);
  };

  P.portfolio = function (pid) {
    const hs = P.db.programs.map((p) => ({ p, h: P.health(p.id, pid) }));
    const cnt = { G: 0, Y: 0, R: 0, N: 0 };
    hs.forEach((x) => cnt[x.h.rag]++);
    let sa = 0, sb = 0, ya = 0, yb = 0, due = 0, ot = 0;
    P.db.programs.forEach((p) => {
      const f = P.eff(p.id, pid, 'financials').data, d = P.eff(p.id, pid, 'delivery').data, y = P.ytd(p.id, pid);
      sa += f.salesAct || 0; sb += f.salesBud || 0; ya += y.salesAct; yb += y.salesBud;
      due += d.linesDue || 0; ot += d.linesOnTime || 0;
    });
    const d = P.asOf(pid);
    return { hs, cnt, sa, sb, ya, yb, otd: due ? (ot / due) * 100 : null,
      overdue: P.actions(pid).filter((a) => P.overdue(a, d)).length,
      openActions: P.actions(pid).length,
      highRisks: P.risks(pid).filter((r) => r.type === 'Risk' && P.riskRag(r) === 'R').length,
      decisions: P.decisions(pid).length };
  };

  // Submission status for a period
  P.progress = function (pid, filter) {
    const rows = [];
    P.db.programs.forEach((p) => P.SECTIONS.forEach((s) => {
      const e = P.entry(pid, p.id, s.key) || { status: 'not_started' };
      const row = { prog: p.id, key: s.key, status: e.status, owner: p.owners[s.key], entry: e };
      if (!filter || filter(row)) rows.push(row);
    }));
    const c = (st) => rows.filter((r) => r.status === st).length;
    return { rows, total: rows.length, approved: c('approved'), submitted: c('submitted'), draft: c('draft'), returned: c('returned'), not_started: c('not_started'),
      done: c('approved') + c('submitted'), pending: rows.filter((r) => !P.isLive(r.entry)) };
  };

  // Rule-based executive summary. (A language model can redraft this text; the facts come from here.)
  P.execSummary = function (pid) {
    const pf = P.portfolio(pid), prev = P.prevPeriod(pid), n = P.db.programs.length;
    const moved = { up: [], down: [] };
    if (prev) pf.hs.forEach(({ p, h }) => {
      const b = P.health(p.id, prev).rag;
      if (b !== 'N' && h.rag !== 'N' && b !== h.rag) (ORDER[h.rag] > ORDER[b] ? moved.down : moved.up).push(p.short);
    });
    const bullets = [];
    bullets.push('Portfolio health: ' + pf.cnt.G + ' Green, ' + pf.cnt.Y + ' Yellow, ' + pf.cnt.R + ' Red across ' + n + ' programs' +
      (moved.down.length ? '. Declined: ' + moved.down.join(', ') : '') + (moved.up.length ? '. Improved: ' + moved.up.join(', ') : '') + (!moved.up.length && !moved.down.length && prev && !P.period(prev).partial ? '. No change in overall status from ' + u.plabel(prev) : '') + '.');
    if (pf.sb) bullets.push('Sales ' + u.money(pf.sa) + ' for the month against ' + u.money(pf.sb) + ' budget (' + u.pct((pf.sa / pf.sb) * 100, 0) + '); year to date ' + u.money(pf.ya) + ' vs ' + u.money(pf.yb) + ' (' + u.pct((pf.ya / pf.yb) * 100, 0) + ').');
    if (pf.otd != null) {
      const low = pf.hs.map(({ p }) => ({ p, o: P.otdOf(P.eff(p.id, pid, 'delivery').data) })).filter((x) => x.o != null && x.o < P.RULES.otd[1]).sort((a, b) => a.o - b.o);
      bullets.push('On-time delivery ' + u.pct(pf.otd, 0) + ' across the portfolio' + (low.length ? '; below ' + P.RULES.otd[1] + '% on ' + low.map((x) => x.p.short + ' (' + u.pct(x.o, 0) + ')').join(', ') : '') + '.');
    }
    const top = P.risks(pid).filter((r) => r.type === 'Risk').sort((a, b) => P.score(b) - P.score(a))[0];
    if (top) bullets.push(pf.highRisks + ' high risk' + (pf.highRisks === 1 ? '' : 's') + ' open. Top risk: ' + top.title + ' (' + top.programs.map((x) => P.program(x).short).join(', ') + ').');
    bullets.push(pf.openActions + ' open actions, ' + pf.overdue + ' overdue. ' + pf.decisions + ' decision' + (pf.decisions === 1 ? '' : 's') + ' or escalation' + (pf.decisions === 1 ? '' : 's') + ' awaiting leadership.');
    const programs = {};
    pf.hs.forEach(({ p, h }) => {
      const sm = P.eff(p.id, pid, 'summary');
      const drivers = P.DIMS.filter((d) => ['R', 'Y'].includes(h.dims[d.key].rag)).sort((a, b) => ORDER[h.dims[b.key].rag] - ORDER[h.dims[a.key].rag]).slice(0, 2).map((d) => d.label + ': ' + h.dims[d.key].reason);
      programs[p.id] = { headline: (!sm.stale && sm.data.headline) || '', drivers };
    });
    return { bullets, programs, attention: P.attention(pid) };
  };

  // Performance-to-budget rows shared by the program page and both deck renderers.
  P.perfRows = function (prog, pid) {
    const f = P.eff(prog, pid, 'financials').data, d = P.eff(prog, pid, 'delivery').data, s = P.eff(prog, pid, 'supply').data, y = P.ytd(prog, pid);
    // [label, month actual, month budget, ytd actual, ytd budget, formatter, lowerIsBetter]
    return [['Sales', f.salesAct, f.salesBud, y.salesAct, y.salesBud, u.money, false], ['Shipsets', f.qtyAct, f.qtyBud, y.qtyAct, y.qtyBud, (v) => u.num(v), false],
      ['Gross margin', f.gmAct, f.gmBud, y.gmAct, y.gmBud, u.pct, false], ['Labor hrs / shipset', d.hrsAct, d.hrsTarget, y.hrsAvg, d.hrsTarget, (v) => u.num(v), true], ['Material / shipset', s.matAct, s.matBud, y.matAvg, s.matBud, u.money, true]];
  };
  P.varClass = (a, b, lower) => (u.nil(a) || u.nil(b) || a === b ? '' : (lower ? a < b : a > b) ? 'var-good' : 'var-bad');
})();
