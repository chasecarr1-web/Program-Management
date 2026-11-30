/*
 * PMR Central — dependency-free SVG charts.
 * One measure per chart, one axis, a neutral dashed reference line for budget/target, and a
 * hover tooltip on every mark (data-tip is picked up by the global tooltip in ui.js).
 */
(function () {
  const P = (window.PMR = window.PMR || {});
  const esc = P.u.esc;
  const C = { series: '#257de0', ref: '#5d6b7e', grid: '#e7ebf0', axis: '#c2c9d3', ink: '#16202e', muted: '#5d6b7e', surface: '#ffffff' };
  P.chartColors = C;

  function niceStep(span, n) {
    const raw = span / n, mag = Math.pow(10, Math.floor(Math.log10(raw || 1))), r = raw / mag;
    return (r <= 1 ? 1 : r <= 2 ? 2 : r <= 5 ? 5 : 10) * mag;
  }
  P.axis = function (vals, zero) {
    let lo = Math.min(...vals), hi = Math.max(...vals);
    if (zero) { lo = Math.min(0, lo); hi = Math.max(0, hi); }
    if (lo === hi) { hi = lo + 1; lo = lo - 1; }
    const pad = (hi - lo) * 0.08;
    if (!zero) { lo -= pad; } hi += pad;
    const step = niceStep(hi - lo, 4);
    lo = Math.floor(lo / step) * step; hi = Math.ceil(hi / step) * step;
    const ticks = []; for (let v = lo; v <= hi + step / 2; v += step) ticks.push(+v.toFixed(6));
    return { lo, hi, ticks };
  };

  // opts: { pts:[{label,v}], type:'bar'|'line', ref, refLabel, fmt, name, w, h }
  P.chart = function (o) {
    const W = o.w || 440, H = o.h || 180, m = { t: 14, r: 56, b: 24, l: 44 };
    const fmt = o.fmt || ((v) => P.u.num(v)), pts = o.pts, vals = pts.map((p) => p.v).filter((v) => v != null);
    if (!vals.length) return '<div class="empty">No submitted data to plot yet</div>';
    const ax = P.axis(vals.concat(o.ref != null ? [o.ref] : []), o.type !== 'line');
    const iw = W - m.l - m.r, ih = H - m.t - m.b, bw = iw / pts.length;
    const y = (v) => m.t + ih - ((v - ax.lo) / (ax.hi - ax.lo)) * ih, x = (i) => m.l + bw * (i + 0.5);
    let s = `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.name || '')}">`;
    ax.ticks.forEach((t) => { s += `<line x1="${m.l}" x2="${W - m.r}" y1="${y(t)}" y2="${y(t)}" stroke="${t === 0 ? C.axis : C.grid}"/><text x="${m.l - 6}" y="${y(t) + 3.5}" text-anchor="end" class="tk">${esc(fmt(t))}</text>`; });
    const every = pts.length > 8 ? 2 : 1;
    pts.forEach((p, i) => { if ((pts.length - 1 - i) % every === 0) s += `<text x="${x(i)}" y="${H - 7}" text-anchor="middle" class="tk">${esc(p.label)}</text>`; });
    const tip = (p) => esc((o.name ? o.name + ' · ' : '') + p.label + ': ' + fmt(p.v) + (o.ref != null ? '  (' + (o.refLabel || 'target') + ' ' + fmt(o.ref) + ')' : ''));
    if (o.type === 'line') {
      let d = '', pen = false;
      pts.forEach((p, i) => { if (p.v == null) { pen = false; return; } d += (pen ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(p.v).toFixed(1); pen = true; });
      s += `<path d="${d}" fill="none" stroke="${C.series}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`;
      pts.forEach((p, i) => { if (p.v != null) s += `<circle cx="${x(i)}" cy="${y(p.v)}" r="4" fill="${C.series}" stroke="${C.surface}" stroke-width="2"/><rect x="${x(i) - bw / 2}" y="${m.t}" width="${bw}" height="${ih}" fill="transparent" data-tip="${tip(p)}"/>`; });
    } else {
      const w = Math.min(26, bw - 4), y0 = y(0);
      pts.forEach((p, i) => {
        if (p.v == null) return;
        const yy = y(p.v), top = Math.min(yy, y0), hgt = Math.max(1.5, Math.abs(yy - y0)), r = Math.min(3, hgt), l = x(i) - w / 2;
        const path = p.v >= 0 ? `M${l} ${top + hgt}V${top + r}q0 ${-r} ${r} ${-r}h${w - 2 * r}q${r} 0 ${r} ${r}V${top + hgt}Z` : `M${l} ${top}V${top + hgt - r}q0 ${r} ${r} ${r}h${w - 2 * r}q${r} 0 ${r} ${-r}V${top}Z`;
        s += `<path d="${path}" fill="${C.series}"/><rect x="${x(i) - bw / 2}" y="${m.t}" width="${bw}" height="${ih}" fill="transparent" data-tip="${tip(p)}"/>`;
      });
    }
    if (o.ref != null) s += `<line x1="${m.l}" x2="${W - m.r}" y1="${y(o.ref)}" y2="${y(o.ref)}" stroke="${C.ref}" stroke-width="1.5" stroke-dasharray="5 4"/><text x="${W - m.r + 5}" y="${y(o.ref) + 3.5}" class="tk ref">${esc(o.refLabel || 'Target')}</text>`;
    // direct label on the latest point only
    let li = -1; pts.forEach((p, i) => { if (p.v != null) li = i; });
    if (li >= 0) { const p = pts[li]; let ly = y(Math.max(p.v, 0)) - 7; if (o.ref != null && Math.abs(ly - y(o.ref)) < 9 && li === pts.length - 1) ly -= 8; s += `<text x="${x(li)}" y="${Math.max(10, ly)}" text-anchor="middle" class="lb">${esc(fmt(p.v))}</text>`; }
    return s + '</svg>';
  };

  // 4x4 probability / impact matrix. Cells show the risk ids that sit there.
  P.matrix = function (risks) {
    let s = '<div class="matrix"><div class="mx-y">Probability</div><div class="mx-grid">';
    for (let p = 4; p >= 1; p--) {
      s += `<div class="mx-lab">${P.LEVEL[p]}</div>`;
      for (let i = 1; i <= 4; i++) {
        const sc = p * i, zone = sc >= P.RULES.risk[1] ? 'R' : sc >= P.RULES.risk[0] ? 'Y' : 'G';
        const here = risks.filter((r) => r.type === 'Risk' && r.prob === p && r.impact === i);
        s += `<div class="mx-cell mx-${zone}">${here.map((r) => `<b data-tip="${esc(r.id + ': ' + r.title)}">${esc(r.id.replace('R-', ''))}</b>`).join('')}</div>`;
      }
    }
    s += '<div></div>' + [1, 2, 3, 4].map((i) => `<div class="mx-lab">${P.LEVEL[i]}</div>`).join('') + '</div><div class="mx-x">Impact</div></div>';
    return s;
  };
})();
