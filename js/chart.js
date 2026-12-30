const NS = 'http://www.w3.org/2000/svg';
const el = (n, a, t) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); if (t != null) e.textContent = t; return e; };
const short = n => Math.abs(n) >= 1000 ? `$${+(n / 1000).toFixed(1)}k` : `$${Math.round(n)}`;
function ticks(lo, hi) { const raw = (hi - lo) / 4 || 1, p = 10 ** Math.floor(Math.log10(raw)), s = [1,2,2.5,5,10].map(k => k * p).find(k => k >= raw); const a = []; for (let t = Math.floor(lo / s) * s; t < hi + s; t += s) a.push(t); return a; }
// series: [{name, color (css var), values:[number|null]}]
export function lineChart(box, labels, series, fmt, zero = true) {
  const W = Math.max(300, box.clientWidth || 340), H = 210, L = 44, R = 10, T = 12, B = 26;
  const all = series.flatMap(s => s.values).filter(v => v != null); box.textContent = '';
  if (!all.length) { box.textContent = 'Nothing to plot yet.'; return; }
  const tk = ticks(zero ? Math.min(0, ...all) : Math.min(...all), Math.max(...all)), lo = tk[0], hi = tk.at(-1);
  const x = i => labels.length < 2 ? (L + W - R) / 2 : L + i * (W - L - R) / (labels.length - 1), y = v => T + (hi - v) / (hi - lo || 1) * (H - T - B);
  const svg = el('svg', { viewBox:`0 0 ${W} ${H}`, role:'img', 'aria-label':`${series.map(s => s.name).join(' and ')} by month. The table below has the same numbers.` });
  for (const t of tk) { svg.append(el('line', { x1:L, x2:W - R, y1:y(t), y2:y(t), class:'grid' }), el('text', { x:L - 6, y:y(t) + 4, 'text-anchor':'end' }, short(t))); }
  const step = Math.ceil(labels.length / (W > 520 ? 12 : 6));
  labels.forEach((l, i) => { if (i % step === 0) svg.append(el('text', { x:x(i), y:H - 6, 'text-anchor':'middle' }, l.slice(0, 3))); });
  for (const s of series) {
    let d = '', pen = false; s.values.forEach((v, i) => { if (v == null) return; d += `${pen ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`; pen = true; });
    const p = el('path', { d, fill:'none', 'stroke-width':2.25, 'stroke-linejoin':'round', 'stroke-linecap':'round' }); p.style.stroke = `var(${s.color})`; svg.append(p);
    if (s.values.filter(v => v != null).length === 1) { const i = s.values.findIndex(v => v != null), c = el('circle', { cx:x(i), cy:y(s.values[i]), r:4.5 }); c.style.fill = `var(${s.color})`; svg.append(c); }
  }
  const hair = el('line', { y1:T, y2:H - B, class:'grid', visibility:'hidden' }); svg.append(hair); box.append(svg);
  const tip = document.createElement('div'); tip.className = 'tip'; tip.hidden = true; box.append(tip);
  const move = e => {
    const r = svg.getBoundingClientRect(), px = (e.clientX - r.left) / r.width * W, i = Math.max(0, Math.min(labels.length - 1, Math.round((px - L) / ((W - L - R) / Math.max(1, labels.length - 1)))));
    const got = series.filter(s => s.values[i] != null); hair.setAttribute('x1', x(i)); hair.setAttribute('x2', x(i)); hair.setAttribute('visibility', 'visible');
    tip.textContent = `${labels[i]}: ` + (got.length ? got.map(s => (series.length > 1 ? s.name + ' ' : '') + fmt(s.values[i])).join(', ') : 'no data'); tip.hidden = false;
    const w = tip.offsetWidth; tip.style.left = Math.max(0, Math.min(r.width - w, x(i) / W * r.width - w / 2)) + 'px';
  };
  svg.addEventListener('pointermove', move); svg.addEventListener('pointerdown', move);
  svg.addEventListener('pointerleave', () => { tip.hidden = true; hair.setAttribute('visibility', 'hidden'); });
}
