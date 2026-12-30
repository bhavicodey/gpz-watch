// The zone cross-section: every satellite at TRUE scale, height above GEO against the highest
// inclination on record. Nothing here is a placeholder, unlike longitude in the 3D view.
import { STATUS, above } from './data.js';
const NS = 'http://www.w3.org/2000/svg';
const el = (n, a, t) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); if (t != null) e.textContent = t; return e; };
export function makeProfile(svg, onPick, onHover) {
  let list = [], keyOf = s => s.plan, onOf = () => true, sel = null, big = false; const nodes = new Map(); let sx, sy;
  function draw() {
    const W = svg.clientWidth, H = svg.clientHeight; if (!W || !H) return; svg.replaceChildren(); nodes.clear(); svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    const L = 40, R = 16, T = big ? 34 : 24, B = big ? 46 : 34, x0 = -260, x1 = big && W > 700 ? 960 : 640, y1 = 18.5; sx = v => L + (Math.max(x0 + 8, Math.min(x1 - 8, v)) - x0) / (x1 - x0) * (W - L - R); sy = v => H - B - v / y1 * (H - T - B);
    const raw = v => L + (v - x0) / (x1 - x0) * (W - L - R);
    svg.append(el('rect', { x: raw(-200), y: sy(15), width: raw(200) - raw(-200), height: sy(0) - sy(15), class: 'zone' }));
    svg.append(el('rect', { x: raw(235), y: T, width: W - R - raw(235), height: H - B - T, class: 'gravef' }));
    for (const v of W < 520 ? [-200, 0, 235, 600] : x1 > 700 ? [-200, -100, 0, 100, 235, 400, 600, 800] : [-200, -100, 0, 100, 235, 400, 600]) { svg.append(el('line', { x1: raw(v), x2: raw(v), y1: T, y2: H - B, class: v === 0 ? 'geo' : v === 235 ? 'grave' : 'grid' })); svg.append(el('text', { x: raw(v), y: H - B + 16, class: 'tick', 'text-anchor': 'middle' }, v > 0 ? '+' + v : v < 0 ? '−' + -v : 'GEO')); }
    for (const v of [0, 5, 10, 15]) { svg.append(el('line', { x1: L, x2: W - R, y1: sy(v), y2: sy(v), class: 'grid' })); svg.append(el('text', { x: L - 7, y: sy(v) + 4, class: 'tick', 'text-anchor': 'end' }, v + '°')); }
    svg.append(el('text', { x: raw(-200) + 6, y: T - 7, class: 'lab v' }, W < 520 ? 'Protected zone' : 'Protected zone, ±200 km and ±15°'), el('text', { x: raw(235) + 6, y: T - 7, class: 'lab c' }, W < 520 ? '235 km line' : 'Disposal orbits, 235 km and higher'));
    if (big) svg.append(el('text', { x: (L + W - R) / 2, y: H - 8, class: 'tick', 'text-anchor': 'middle' }, W > 620 ? 'Final average height relative to GEO, km. Vertical axis: highest inclination on record.' : 'Across: km from GEO. Up: highest inclination.'));
    const g = el('g', {}); svg.append(g); const r = big && W > 700 ? 5.4 : 3.6, rank = { active: 0, unverified: 1, compliant: 2, ambiguous: 3, noncompliant: 4 };
    for (const s of [...list].sort((a, b) => rank[keyOf(a)] - rank[keyOf(b)])) {
      const k = keyOf(s), x = sx(above(s)), y = sy(Math.min(18, s.inc ?? 0)), c = STATUS[k].color, on = onOf(s);
      const q = r * 1.35, e = k === 'noncompliant' ? el('path', { d: `M${x} ${y - q}L${x + q} ${y}L${x} ${y + q}L${x - q} ${y}Z` }) : k === 'ambiguous' ? el('path', { d: `M${x} ${y - q}L${x + q} ${y + q * .8}L${x - q} ${y + q * .8}Z` }) : el('circle', { cx: x, cy: y, r: k === 'active' ? r * .72 : r });
      e.setAttribute('fill', c); e.setAttribute('class', 'pt' + (on ? '' : ' off')); e.dataset.id = s.id; g.append(e); nodes.set(s.id, [x, y]);
      if (above(s) > x1) { if (big && W > 700) g.append(el('text', { x: x - 9, y: y + 4, class: 'tick halo', 'text-anchor': 'end' }, `${s.name} +${Math.round(above(s)).toLocaleString('en-US')} km →`)); }
    }
    mark();
  }
  function mark() { svg.querySelector('.sel')?.remove(); const p = sel != null && nodes.get(sel); if (p) { const g = el('g', { class: 'sel' }); g.append(el('circle', { cx: p[0], cy: p[1], r: big ? 11 : 8 })); svg.append(g); } }
  const near = e => { const b = svg.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top; let best = null, d = 14 * 14; for (const [id, p] of nodes) { const s = list.find(o => o.id === id); if (!onOf(s)) continue; const k = (p[0] - x) ** 2 + (p[1] - y) ** 2; if (k < d) { d = k; best = s; } } return best; };
  svg.addEventListener('click', e => { const s = near(e); if (s) onPick(s); });
  svg.addEventListener('pointermove', e => { const s = near(e); svg.style.cursor = s ? 'pointer' : ''; onHover(s, e.clientX, e.clientY); });
  svg.addEventListener('pointerleave', () => onHover(null));
  let raf = 0; const ro = new ResizeObserver(() => { cancelAnimationFrame(raf); raf = requestAnimationFrame(draw); }); ro.observe(svg);
  return { draw, set(l, k, o) { list = l; keyOf = k; onOf = o; draw(); }, select(id) { sel = id; mark(); }, size(b) { big = b; draw(); } };
}
