/*
 * PMR Central — demo dataset.
 * Everything here is FICTIONAL: programs, customers, suppliers, people and numbers are invented
 * to exercise the workflow. Dates are generated relative to today so the demo always looks current.
 * Real program data must never be committed to this (public) repository.
 */
(function () {
  const P = (window.PMR = window.PMR || {});
  const u = P.u;

  const PEOPLE = [
    { id: 'me', name: 'Morgan Ellis', fn: 'Program Management Office', role: 'Admin', title: 'PMO Lead' },
    { id: 'pr', name: 'Priya Raman', fn: 'Program Management', role: 'PM', title: 'Program Manager' },
    { id: 'av', name: 'Alice Verano', fn: 'Program Management', role: 'PM', title: 'Program Manager' },
    { id: 'gk', name: 'Grant Keller', fn: 'Program Management', role: 'PM', title: 'Program Manager' },
    { id: 'jc', name: 'Jordan Clarke', fn: 'Program Management', role: 'PM', title: 'Program Manager' },
    { id: 'mo', name: 'Maya Okafor', fn: 'Finance', role: 'Contributor', title: 'Program Finance Analyst' },
    { id: 'ts', name: 'Tyrell Shaw', fn: 'Operations', role: 'Contributor', title: 'Value Stream Manager' },
    { id: 'cn', name: 'Carla Nguyen', fn: 'Operations', role: 'Contributor', title: 'Value Stream Manager' },
    { id: 'ab', name: 'Allen Brooks', fn: 'Quality', role: 'Contributor', title: 'Quality Engineering Lead' },
    { id: 'wc', name: 'Wes Calloway', fn: 'Supply Chain', role: 'Contributor', title: 'Commodity Manager' },
    { id: 'lh', name: 'Lena Hart', fn: 'Supply Chain', role: 'Contributor', title: 'Commodity Manager' },
    { id: 'dp', name: 'Dev Patel', fn: 'Engineering', role: 'Contributor', title: 'Chief Engineer' },
    { id: 'rl', name: 'Robert Lang', fn: 'Leadership', role: 'Executive', title: 'VP & General Manager' },
  ];

  const own = (pm, ops, scm) => ({ summary: pm, customer: pm, financials: 'mo', delivery: ops, quality: 'ab', supply: scm, engineering: 'dp' });
  // metric arrays are keyframes spread evenly across the history (oldest -> current month)
  const PROGRAMS = [
    { id: 'm20', name: 'Meridian M20 Fan Duct Panels', short: 'Meridian M20', customer: 'Halden Aero Engines', type: 'Production', pm: 'pr', owners: own('pr', 'ts', 'wc'),
      g: { sales: 1.72e6, qty: 7, lines: 3, gmBud: 28.8, gm: [27, 26.4, 25.8, 25.5], otd: [90, 84, 80, 76, 73], hrsT: 402, hrs: [470, 452, 446, 443], matB: 77150, mat: [76200, 77000, 77900], copq: [22e3, 30e3, 41e3], supOtd: [84, 86, 91], supQual: 98.2, onC: 83.6, score: 'Red', delinq: [14, 22, 31, 37], dval: 54e3, ec: [9, 0] },
      s: { headline: 'Deliveries remain behind customer request dates; upper-panel recovery lands next month and holds OTD near 80% until the lower panels catch up.',
        acc: ['Shipped 7 shipsets against a plan of 7', 'Countersink depth corrective action closed with the customer', 'Second-shift layup crew fully staffed'],
        pri: ['Burn down upper-panel delinquency by month end', 'Secure customer approval of the returned-part exclusion request', 'Hold labor at or below the trailing 12-month average'],
        fin: 'Margin 3 points under budget on labor overrun and scrap. Contract accounting recovery is running at roughly half of plan year to date.',
        ops: 'Tool turn time and a core material shortage drove the misses. Labor hours are trending down slowly toward the benchmark.',
        qual: 'Scorecard is Red from multi-line rejection tickets; one ticket with eight lines counts eight times. Exclusion request is still open with the customer.',
        sup: 'Core supplier lead time at 12 weeks with a 3% price increase. Seal supplier remains purchase-order to purchase-order; long-term agreement in work.',
        tech: 'No open technical concerns. Two drawing clarifications in work for the lower panel.',
        contract: 'Long-term agreement in force. Liquidated damages accruing on late upper panels.', commit: ['Upper-panel recovery schedule to customer weekly', 'Year-end financial report'], sent: 'Concerned',
        recovery: 'Upper panels recovered next month; lower panels by end of Q1', cons: 'Watch', consNote: 'Autoclave schedule is full on second shift', prev: 'Upper-panel delinquency grew; recovery plan agreed with the customer.' } },
    { id: 'a2k', name: 'Altair 2000 Integrated Powerplant', short: 'Altair 2000', customer: 'Boreal Turbines', type: 'Production', pm: 'av', owners: own('av', 'ts', 'lh'),
      g: { sales: 2.79e6, qty: 2, lines: 1, gmBud: -7.8, gm: [-9, -6, -3.5, -0.5], otd: [100, 100, 100], hrsT: 1450, hrs: [2230, 2140, 2060, 1950], matB: 1009500, mat: [993e3, 1012e3, 1021e3, 965e3], copq: [9e3, 4e3, 6e3], supOtd: [80, 84, 87], supQual: 99.6, onC: 72.2, score: 'Yellow', delinq: [0], dval: 0, ec: [14, 1] },
      s: { headline: 'Every shipset delivered on time this year; labor is still about 35% over target but has improved four months running.',
        acc: ['Three shipsets invoiced, one ahead of forecast', 'Inlet cover-plate paint issue contained; no new customer interventions since the fix', 'Open customer investigations reduced from 10 to 7'],
        pri: ['Complete the response to the customer request for quote on post-2029 volumes', 'Finish exit from the closing sheet-metal supplier', 'Close the five investigations open more than 90 days'],
        fin: 'Margin ahead of a negative budget on volume. Full-year outlook improves with the higher-priced units.',
        ops: 'Rolling three-month hours flat at the main plant. Take-or-pay volume depends on holding schedule.',
        qual: 'Customer rating is one level below target because of the cover-plate interventions earlier in the year; forecast to recover over the next two quarters.',
        sup: 'Material per shipset back under budget after one-time tariff cost. A sheet-metal supplier is closing; parts are moving to four alternates.',
        tech: 'Nozzle dimensional non-conformance under review with the supplier. Perforated skin corrosion root cause still open.',
        contract: 'Firm orders through next year at 15 shipsets. Request for quote received for reduced volumes after 2029; response in work.', commit: ['Quote response for post-2029 volumes', 'Quarterly supplier quality review'], sent: 'Neutral',
        recovery: '', cons: 'None', consNote: '', prev: 'On-time delivery held at 100%; labor trend improving.' } },
    { id: 'cor', name: 'Corvus Thrust Reverser', short: 'Corvus TR', customer: 'Stratos Aircraft', type: 'Production', pm: 'gk', owners: own('gk', 'cn', 'lh'),
      g: { sales: 1.56e6, qty: 4, lines: 2, gmBud: 36.3, gm: [35.5, 34.6, 33.8, 33.1], otd: [40, 100, 100, 100, 88, 62, 25, 0], hrsT: 200, hrs: [176, 184, 188, 199], matB: 184240, mat: [189e3, 192e3, 196e3, 193e3], copq: [6e3, 9e3, 14e3], supOtd: [91, 88, 79, 74], supQual: 97.1, onC: 72.7, score: 'Red', delinq: [0, 0, 0, 2, 6], dval: 195e3, ec: [6, 1] },
      s: { headline: 'On-time delivery fell to zero as non-conforming nozzles from the supplier starved the line; containment is in place and recovery depends on conforming nozzle supply.',
        acc: ['Five shipsets shipped against a plan of three to cut the backlog', 'First-article purchase orders released for the in-house actuator and valve', 'Long-lead actuator purchase orders now cover demand through next year'],
        pri: ['Recover delinquent shipsets within 30 days', 'Resident source inspector at the nozzle supplier', 'Machine the seven first-article fixtures'],
        fin: 'Sales ahead of budget on catch-up deliveries; margin 3 points under budget on premium freight and nozzle rework.',
        ops: 'Line is waiting on nozzles, not labor. Hours per shipset at target.',
        qual: 'Customer schedule and quality ratings both at the lowest level. Four of 15 parts rejected this month.',
        sup: 'Nozzle supplier dimensional conformance is the single driver. Actuator supplier is in a contract dispute; insourcing project mitigates.',
        tech: 'In-house actuator and control valve: prototype lug and gland produced internally. Critical path is the valve solenoid for first article.',
        contract: 'Demand steady at 45 shipsets a year. Actuator supplier dispute continues; parallel production planned through 2028.', commit: ['Weekly recovery call with the customer', 'First article inspection for in-house actuator'], sent: 'Escalated',
        recovery: 'Backlog cleared within 30 days if nozzle deliveries hold', cons: 'None', consNote: '', prev: 'Late nozzles pushed on-time delivery down for a second month.' } },
    { id: 'kes', name: 'Kestrel Thrust Reverser & Nacelle', short: 'Kestrel', customer: 'Stratos Aircraft', type: 'Production', pm: 'gk', owners: own('gk', 'cn', 'lh'),
      g: { sales: 0.81e6, qty: 3, lines: 3, gmBud: 6, gm: [3, 1, -3, -7], otd: [30, 100, 100, 100, 70, 50], hrsT: 550, hrs: [535, 520, 548, 562], matB: 214870, mat: [221e3, 224e3, 233e3, 238e3], copq: [9e3, 14e3, 24e3], supOtd: [88, 85, 82], supQual: 96.4, onC: 48.9, score: 'Red', delinq: [0, 0, 3, 5], dval: 41e3, ec: [11, 4] },
      s: { headline: 'Nacelle margin is negative and worsening: half the bill of material is off contract and material cost is 11% over budget.',
        acc: ['Composite prepreg price reduction negotiated, effective next year', 'Inlet skin hours 30% under budget on the last two lots', 'Machining package resourced at a saving per shipset'],
        pri: ['Move the top five off-contract part numbers onto agreements', 'Recover late cowling kits', 'Present nacelle pricing options to leadership'],
        fin: 'Thrust reverser margin near budget; nacelle margin deeply negative on material. Full-year outlook cut 5 points.',
        ops: 'Cowling kits averaging more than three weeks late. Reverser hours better than budget.',
        qual: 'Customer rejected one upper cowl door and two reversers this quarter.',
        sup: 'Only 49% of bill-of-material value is on contract. Hydraulic supplier increase of 20% this year and 7% next.',
        tech: 'Four engineering changes past due, all tied to cowling fit issues.',
        contract: 'Customer plans 30 shipsets next year and 42 the year after. Current pricing does not cover nacelle cost.', commit: ['Cowling kit recovery plan', 'Rate readiness review for 42 shipsets'], sent: 'Concerned',
        recovery: 'Cowling kits recovered in 6 weeks', cons: 'Watch', consNote: 'Two open bonding technician requisitions', prev: 'Nacelle material cost continued to climb; reverser stable.' } },
    { id: 'hx7', name: 'HX-7 Fan Cowl Doors', short: 'HX-7 Cowl Doors', customer: 'Pennine Aerostructures', type: 'Development', pm: 'jc', owners: own('jc', 'cn', 'wc'),
      g: { sales: 0.15e6, qty: 0, lines: 0, gmBud: 24, gm: [26, 25, 27], otd: [0], hrsT: null, hrs: [0], matB: null, mat: [0], copq: [0, 0], supOtd: [88, 91], supQual: 99, onC: 35, score: 'Not rated', delinq: [0], dval: 0, ec: [18, 1] },
      s: { headline: 'Build-to-print transition is on plan through the current tollgate; tooling spend is ahead of the approved baseline.',
        acc: ['Tollgate 13 passed with two minor actions', 'First development doors bonded', 'Optical inspection cell purchase approved'],
        pri: ['Close tollgate 13 actions', 'First article inspection readiness review', 'Hire and train the second-shift bonding crew ahead of rate'],
        fin: 'Non-recurring billing at 38% of budget for the month, timing only. Tooling spend to date is 8% over the approved amount.',
        ops: 'No production deliveries yet. Labor for rate production must be hired and trained before the ramp.',
        qual: 'No customer rating until production deliveries begin.',
        sup: 'Core material constraint is being expedited. 35% of the bill of material is on contract; sourcing is in progress.',
        tech: 'Design data package complete. One change past due on the latch fitting.',
        contract: 'Development contract with production options. Rate start is tied to first article approval.', commit: ['First article inspection package', 'Monthly tollgate status to customer'], sent: 'Positive',
        recovery: '', cons: 'Watch', consNote: 'Bonding crew not yet hired for rate', prev: 'Tooling design complete; first doors in layup.' } },
    { id: 'snt', name: 'Sentinel Inlet Duct', short: 'Sentinel Duct', customer: 'Northgate Defense Systems', type: 'Production', pm: 'jc', owners: own('jc', 'ts', 'wc'),
      g: { sales: 0.87e6, qty: 4, lines: 1, gmBud: 23.5, gm: [22, 22.5, 22, 22.4, 22, 22.3, 22.1, 22, 22.2, 22.4, 10.9], otd: [75, 80, 100, 100, 100], hrsT: 650, hrs: [700, 688, 676, 668], matB: 53760, mat: [53.6e3, 53.7e3, 53.9e3, 53.8e3, 54e3, 54.1e3, 54e3, 54.2e3, 54.1e3, 54.2e3, 67.9e3], copq: [14e3, 10e3, 8e3], supOtd: [88, 82, 80], supQual: 85.9, onC: 73.7, score: 'Green', delinq: [2, 0, 0], dval: 0, ec: [5, 0] },
      s: { headline: 'Record deliveries and 100% on time, but a retroactive resin price increase cut margin by more than half this month.',
        acc: ['Highest annual duct deliveries in program history', 'On time to every purchase order since June', 'Customer confirmed eligibility to return to delegated-inspection status'],
        pri: ['Recover the resin increase through the pending contract change proposal', 'Close negotiation of the next two production lots', 'Approve a second portable measurement arm'],
        fin: 'Margin 12.6 points under budget: the resin supplier increase was applied back to January. Request for equitable adjustment is with the customer.',
        ops: 'Throughput is limited by oven capacity. Turnover on the line continues to drive rework hours.',
        qual: 'Customer scorecard Green overall. One supplier corrective action request received on core material.',
        sup: 'Material per shipset up 26% with the resin increase. Core material is sole-source with only 100 sheets of safety stock.',
        tech: 'Process change to cut paint defects is in place. No open technical issues.',
        contract: 'Current lot runs to mid next year at a higher rate. Next two lots are in negotiation; a ten-year quote was issued to the customer.', commit: ['Ten-year quote follow-up meetings', 'Next-lot proposal update'], sent: 'Positive',
        recovery: '', cons: 'Constrained', consNote: 'Oven capacity; second measurement arm on order', prev: 'On-time delivery at 100% for the fourth month.' } },
  ];

  function rng(seed) { let a = seed; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const kf = (arr, t) => { if (arr.length === 1) return arr[0]; const x = t * (arr.length - 1), i = Math.min(arr.length - 2, Math.floor(x)); return arr[i] + (arr[i + 1] - arr[i]) * (x - i); };

  // Build one month of section data for a program. t = 0 (oldest) .. 1 (current month).
  function month(pg, t, rnd, narrative) {
    const g = pg.g, s = pg.s, j = (p) => 1 + (rnd() - 0.5) * 2 * p, last = t === 1;
    const qty = g.qty ? Math.max(0, Math.round(g.qty * (last ? 1 : j(0.25)))) : 0;
    const gm = +(kf(g.gm, t) + (last ? 0 : (rnd() - 0.5) * 1.6)).toFixed(1);
    const due = g.lines * Math.max(qty, g.qty ? 1 : 0), otd = Math.min(100, Math.max(0, kf(g.otd, t)));
    const n = narrative;
    return {
      summary: { healthOverride: 'Auto', healthRationale: '', headline: n === 'cur' ? s.headline : n === 'prev' ? s.prev : '', accomplishments: n === 'cur' ? s.acc : [], priorities: s.pri },
      financials: { salesAct: Math.round(g.qty ? (g.sales / g.qty) * qty : g.sales * j(0.5)), salesBud: g.sales, qtyAct: qty, qtyBud: g.qty, gmAct: gm, gmBud: g.gmBud, eacGm: +(kf(g.gm, 1) + 0.8).toFixed(1), commentary: n === 'cur' ? s.fin : '' },
      delivery: { linesDue: due, linesOnTime: Math.round((due * otd) / 100), delinqUnits: Math.round(kf(g.delinq, t)), delinqValue: Math.round(kf(g.delinq, t)) * g.dval, recovery: s.recovery,
        hrsAct: g.hrsT ? Math.round(kf(g.hrs, t) * (last ? 1 : j(0.03))) : null, hrsTarget: g.hrsT, constraint: s.cons, constraintNote: s.consNote, commentary: n === 'cur' ? s.ops : '' },
      quality: { scorecard: g.score, scorecardNote: '', copq: Math.round(kf(g.copq, t) * (last ? 1 : j(0.3))), escapes: last ? ({ cor: 4, kes: 1, m20: 2 }[pg.id] || 0) : rnd() < 0.25 ? 1 : 0, openCars: { m20: 3, a2k: 7, cor: 4, kes: 2, hx7: 0, snt: 1 }[pg.id], commentary: n === 'cur' ? s.qual : '' },
      supply: { matAct: g.matB ? Math.round(kf(g.mat, t) * (last ? 1 : j(0.02))) : null, matBud: g.matB, onContract: g.onC, supOtd: +(kf(g.supOtd, t) * (last ? 1 : j(0.03))).toFixed(1), supQual: g.supQual, shortages: { m20: 1, cor: 1, snt: 1 }[pg.id] || 0, commentary: n === 'cur' ? s.sup : '' },
      engineering: { ecOpen: g.ec[0], ecReleased: Math.round(rnd() * 3), ecPastDue: g.ec[1], techStatus: s.tech },
      customer: { contract: s.contract, commitments: s.commit, sentiment: s.sent },
    };
  }

  P.seed = function () {
    const T = u.today(), D = (n) => u.addDays(T, n);
    const cur = u.pshift(T.slice(0, 7), -1); // reporting the month that just closed
    const N = 10, rnd = rng(20261124);
    const db = { v: 1, org: { name: 'Aerostructures Division', review: 'Monthly Program Review' }, people: PEOPLE,
      programs: PROGRAMS.map(({ g, s, ...p }) => p), periods: [], entries: {}, risks: [], issues: [], actions: [], decisions: [], milestones: [], audit: [], notices: [] };

    for (let i = 0; i <= N; i++) {
      const id = u.pshift(cur, i - N), isCur = i === N, t = i / N;
      const pubIdeal = u.pshift(id, 1) + '-20', pub = pubIdeal < D(-8) ? pubIdeal : D(-8);
      db.periods.push(isCur
        ? { id, status: 'open', openedAt: D(-6), due: D(3), reviewDate: D(9), safety: 'Foreign object debris: check your work area and tool control before every shift handover.' }
        : { id, status: 'published', openedAt: u.addDays(pub, -14), due: u.addDays(pub, -6), reviewDate: u.addDays(pub, 3), publishedAt: pub, publishedBy: 'me', safety: '' });
      db.entries[id] = {};
      PROGRAMS.forEach((pg) => {
        const data = month(pg, t, rnd, isCur ? 'cur' : i === N - 1 ? 'prev' : '');
        db.entries[id][pg.id] = {};
        P.SECTIONS.forEach((sec) => {
          db.entries[id][pg.id][sec.key] = { data: data[sec.key], status: 'approved', by: pg.owners[sec.key], at: u.addDays(pub, -7), approvedBy: pg.pm, attachments: [] };
        });
      });
    }
    P.db = db;

    // The current period is built by the real carry-forward routine, then partly filled in
    // so the demo opens mid-cycle: some sections approved, some submitted, some not started.
    const full = db.entries[cur];
    P.seedFullMonth = () => full; // complete current-month data, used by tools/sample-deck.js
    db.entries[cur] = {};
    P.carryForward(cur);
    const put = (prog, key, status, extra) => {
      const e = db.entries[cur][prog][key], src = full[prog][key].data;
      if (status === 'draft') { const half = u.clone(e.data); const req = P.SEC[key].fields.filter((f) => f.m)[0]; if (req) half[req.k] = src[req.k]; e.data = half; }
      else e.data = u.clone(src);
      Object.assign(e, { status, by: db.programs.find((p) => p.id === prog).owners[key], at: D(-1 - Math.floor(rnd() * 4)) }, extra || {});
      if (status === 'approved') e.approvedBy = P.program(prog).pm;
    };
    ['m20', 'a2k'].forEach((p) => put(p, 'financials', 'approved'));
    ['cor', 'kes', 'hx7', 'snt'].forEach((p) => put(p, 'financials', 'submitted'));
    put('m20', 'delivery', 'submitted'); put('snt', 'delivery', 'submitted'); put('a2k', 'delivery', 'draft');
    ['m20', 'cor', 'kes', 'snt'].forEach((p) => put(p, 'quality', 'submitted'));
    put('a2k', 'quality', 'returned', { note: 'Open investigation count does not match the customer portal (portal shows 7). Please recheck and resubmit.' });
    put('m20', 'supply', 'approved', { attachments: [{ name: 'M20_BOM_cost_walk.xlsx', size: 48211 }] }); put('snt', 'supply', 'submitted'); put('hx7', 'supply', 'submitted'); put('cor', 'supply', 'submitted'); put('kes', 'supply', 'draft');
    put('cor', 'engineering', 'submitted'); put('hx7', 'engineering', 'submitted'); put('m20', 'engineering', 'submitted', { noChange: true });
    put('m20', 'summary', 'submitted'); put('m20', 'customer', 'submitted', { noChange: true }); put('snt', 'summary', 'draft');

    // ---- living registers (carry forward by nature; nobody re-types them each month)
    const R = (programs, title, category, prob, impact, mitigation, owner, ecd, o = {}) => db.risks.push(Object.assign({ id: 'R-' + String(db.risks.length + 101), type: 'Risk', programs, title, category, prob, impact, mitigation, owner, ecd, status: 'Open', trend: 'flat', created: D(-150), closed: null }, o));
    R(['a2k', 'cor', 'kes'], 'Sheet-metal supplier closing its facility', 'Supplier', 3, 3, 'Exit to four qualified alternates; last-time buy placed for 6 months of demand.', 'lh', D(25), { created: D(-120) });
    R(['cor'], 'Nozzle supplier dimensional non-conformance', 'Supplier', 4, 4, 'Resident source inspection; tooling correction at supplier; second source quote requested.', 'lh', D(30), { created: D(-70), trend: 'up' });
    R(['cor'], 'Actuator supplier contract dispute interrupts supply', 'Supplier', 2, 4, 'Insource actuator and control valve; parallel purchase orders through 2028.', 'gk', D(300), { created: D(-400) });
    R(['kes'], 'Half of bill-of-material value is off contract', 'Cost', 3, 3, 'Top five part numbers to long-term agreements; resourcing machining package.', 'lh', D(90), { created: D(-200) });
    R(['kes'], 'Nacelle pricing does not cover cost at next year’s rate', 'Cost', 3, 4, 'Pricing options to leadership; customer price discussion at contract renewal.', 'gk', D(45), { created: D(-20), trend: 'up' });
    R(['snt'], 'Sole-source core material with 100 sheets of safety stock', 'Supplier', 2, 4, 'Customer qualifying a second source (about 2 years); raise safety stock to 300 sheets.', 'wc', D(120), { created: D(-260) });
    R(['snt'], 'Oven capacity limits rate increase', 'Capacity', 3, 3, 'Third-shift cure cycles; capital request for an additional oven.', 'ts', D(150), { created: D(-180) });
    R(['snt'], 'Top-coat paint series change leaves line without stock', 'Supplier', 3, 3, 'Bridge buy from customer stock; qualify the replacement series.', 'wc', D(6), { created: D(-12), trend: 'up' });
    R(['m20'], 'Autoclave capacity constraint', 'Capacity', 2, 3, 'New autoclave commissioned next year; weekend cure cycles in the interim.', 'ts', D(210), { created: D(-300) });
    R(['m20'], 'Scrap cost above plan', 'Quality', 3, 2, 'Process control focus on yield improvements at layup and trim.', 'ab', D(60), { created: D(-240), trend: 'down' });
    R(['m20'], 'Fastener industry shortage', 'Supplier', 2, 2, 'Distributor allocation secured; alternate fastener approved by engineering.', 'wc', D(90), { created: D(-90) });
    R(['hx7'], 'Core material constraint delays first article', 'Supplier', 3, 3, 'Expedite fee approved; partial shipments accepted.', 'wc', D(20), { created: D(-45) });
    R(['hx7'], 'Bonding crew not trained before rate start', 'Resource', 3, 3, 'Hire ahead of need and train on development units.', 'cn', D(120), { created: D(-60) });
    R(['a2k'], 'Perforated skin corrosion root cause unknown', 'Technical', 2, 3, 'Supplier lab analysis; interim inspection at receiving.', 'dp', D(15), { created: D(-80) });
    R(['kes'], 'Composite prepreg price reduction next year', 'Cost', 3, 3, 'Negotiated agreement signed; applies to all purchase orders from January.', 'lh', D(40), { type: 'Opportunity', created: D(-30) });
    R(['cor', 'kes'], 'Resourced machining package saves cost per shipset', 'Cost', 3, 2, 'First articles at new source; cut-in at lot change.', 'lh', D(75), { type: 'Opportunity', created: D(-50) });
    R(['m20'], 'Prepreg fabric tearing at supplier', 'Supplier', 2, 3, 'Supplier and mill corrected slitting process.', 'wc', D(-40), { created: D(-210), closed: D(-40), status: 'Closed' });

    const I = (programs, title, impact, recovery, owner, ecd, escalated, created) => db.issues.push({ id: 'I-' + String(db.issues.length + 201), programs, title, impact, recovery, owner, ecd: D(ecd), escalated: !!escalated, status: 'Open', created: D(created), closed: null });
    I(['cor'], 'Line starved of conforming nozzles', 'Six shipsets delinquent; customer line at risk', 'Source inspection, premium freight, weekend shifts until backlog is cleared', 'gk', 28, true, -45);
    I(['snt'], 'Retroactive resin price increase', 'Year-to-date margin impact of about $445K', 'Request for equitable adjustment submitted; contract change proposal revised', 'jc', 40, true, -25);
    I(['m20'], 'Upper-panel delinquency to customer request dates', 'Liquidated damages accruing monthly', 'Tool turn-time board and added second-shift crew', 'ts', 30, false, -160);
    I(['kes'], 'Cowling kits averaging three weeks late', 'Customer schedule rating at lowest level', 'Kit shortage review daily; expedite fittings', 'cn', 42, false, -60);
    I(['a2k'], 'Seven customer investigations pending liability', 'Supplier rating held one level below target', 'Weekly review with customer quality; five oldest prioritised', 'ab', 35, false, -110);
    I(['hx7'], 'Tooling spend ahead of approved baseline', '8% over approved non-recurring budget', 'Re-baseline request with scope evidence', 'jc', 20, false, -30);

    const A = (programs, title, owner, due, o = {}) => db.actions.push(Object.assign({ id: 'A-' + String(db.actions.length + 301), programs, title, owner, due: D(due), source: 'Program review', status: 'Open', created: D(due - 30), closed: null }, o));
    A(['cor'], 'Place resident source inspector at nozzle supplier', 'lh', -18);
    A(['cor'], 'Send weekly recovery schedule to customer', 'gk', 2);
    A(['cor'], 'Request second-source quote for nozzles', 'lh', -4);
    A(['kes'], 'Prepare nacelle pricing options for leadership', 'gk', 10);
    A(['kes'], 'Long-term agreements for top five off-contract part numbers', 'lh', -22);
    A(['kes'], 'Fill two bonding technician requisitions', 'cn', 14);
    A(['snt'], 'Raise core material safety stock to 300 sheets', 'wc', 20);
    A(['snt'], 'Bridge buy of top-coat paint from customer', 'wc', -2);
    A(['snt'], 'Submit capital request for additional oven', 'ts', 30);
    A(['m20'], 'Obtain customer decision on rejection exclusion request', 'ab', -9);
    A(['m20'], 'Publish tool turn-time metric weekly', 'ts', 5);
    A(['a2k'], 'Complete quote response for post-2029 volumes', 'av', 12);
    A(['a2k'], 'Close five investigations open more than 90 days', 'ab', -30);
    A(['hx7'], 'Close two tollgate 13 actions', 'dp', 7);
    A(['hx7'], 'Submit re-baseline request for tooling', 'jc', 16);
    A(['m20'], 'Countersink corrective action closure', 'ab', -35, { closed: D(-33), status: 'Done' });
    A(['snt'], 'Implement paint defect process change', 'ab', -50, { closed: D(-52), status: 'Done' });

    const DC = (programs, type, title, ask, needBy, owner) => db.decisions.push({ id: 'D-' + String(db.decisions.length + 401), programs, type, title, ask, needBy: D(needBy), owner, status: 'Open', created: D(-15), closed: null });
    DC(['kes'], 'Decision', 'Nacelle pricing strategy for next year’s rate', 'Approve approach: reprice at renewal, or accept negative margin through next year', 12, 'gk');
    DC(['snt'], 'Decision', 'Capital for an additional cure oven', 'Approve capital request to remove the rate constraint', 30, 'jc');
    DC(['cor'], 'Escalation', 'Executive contact with nozzle supplier leadership', 'Leadership call to secure committed recovery dates', 5, 'gk');
    DC(['snt'], 'Help needed', 'Support for resin increase recovery with the customer', 'Contracts and finance support at the next negotiation session', 18, 'jc');
    DC(['hx7'], 'Decision', 'Hire bonding crew ahead of first article approval', 'Approve six requisitions one quarter early', 40, 'jc');

    const M = (prog, name, baseline, slip, done) => db.milestones.push({ id: 'M-' + String(db.milestones.length + 501), programs: [prog], name, baseline: D(baseline), forecast: D(baseline + slip), done: done != null ? D(done) : null, owner: P.program(prog).pm, created: D(-300) });
    M('hx7', 'Tollgate 12: tooling design release', -95, 0, -93); M('hx7', 'Tollgate 13: first development doors', -20, 0, -18);
    M('hx7', 'Tollgate 14: first article inspection', 75, 0); M('hx7', 'Tollgate 15: production readiness review', 140, 0); M('hx7', 'Rate production start', 200, 0);
    M('cor', 'First-article fixtures machined', -5, 20); M('cor', 'Valve solenoid delivery (critical path)', 110, 0); M('cor', 'In-house actuator first article complete', 300, 0);
    M('snt', 'Next two production lots on contract', 30, 0); M('snt', 'Second measurement arm in service', 45, 0);
    M('a2k', 'Supplier exit complete', 25, 0); M('m20', 'New autoclave commissioned', 210, 0);

    db.notices.push({ at: D(-6), to: 'all', text: u.plabel(cur) + ' review opened. Last month’s information is already filled in; update only what changed. Due ' + u.dshort(D(3)) + '.' });
    db.audit.push({ at: D(-6), by: 'me', text: 'Opened ' + u.plabel(cur) + ' reporting period; carried forward ' + PROGRAMS.length * P.SECTIONS.length + ' sections.' });
    return db;
  };
})();
