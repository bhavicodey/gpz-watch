// Search, filters, the results list and the status legend. All share one filter.
import { STATUS, above } from './data.js';
import { designOf } from './models.js';
import { esc, km, mark } from './ui.js';
const $ = i => document.getElementById(i), RANK = ['noncompliant', 'ambiguous', 'compliant', 'unverified', 'active'];
const byName = (a, b) => a.name.localeCompare(b.name);

export function makeExplorer({ getList, fleet, onChange, onSelect, onHover }) {
  const off = new Set(); let q = '', results = [];
  const f = { country: '', type: '', y0: '', y1: '' }, label = k => (fleet.mode === 'outcome' && k === 'active' ? 'Active or not checked' : STATUS[k].label);
  const match = s => !off.has(fleet.key(s)) && (!f.country || s.country === f.country) && (!f.type || String(s.design) === f.type) && (!f.y0 || (s.year && s.year >= +f.y0)) && (!f.y1 || (s.year && s.year <= +f.y1))
    && (!q || `${s.name} ${s.id} ${s.country || ''} ${s.gcat?.name || ''} ${label(fleet.key(s))}`.toLowerCase().includes(q));
  const opts = (v, any) => `<option value="">${any}</option>` + v.map(([k, t]) => `<option value="${esc(k)}">${esc(t)}</option>`).join('');
  function options() { // filled from the data, with counts
    const l = getList(), n = g => { const m = new Map(); l.forEach(s => { const k = g(s); if (k != null) m.set(k, (m.get(k) || 0) + 1); }); return [...m]; }, yrs = l.map(s => s.year).filter(Boolean), a = Math.min(...yrs), b = Math.max(...yrs), y = Array.from({ length: b - a + 1 }, (_, i) => [a + i, a + i]);
    $('fCountry').innerHTML = opts(n(s => s.country).sort((p, r) => r[1] - p[1] || p[0].localeCompare(r[0])).map(([k, c]) => [k, `${k} (${c})`]), 'All countries'); $('fType').innerHTML = opts(n(s => s.design).sort((p, r) => r[1] - p[1]).map(([k, c]) => [k, `${designOf(k).name} (${c})`]), 'All types');
    $('fY0').innerHTML = opts(y, String(a)); $('fY1').innerHTML = opts([...y].reverse(), String(b)); for (const [i, k] of [['fCountry', 'country'], ['fType', 'type'], ['fY0', 'y0'], ['fY1', 'y1']]) $(i).value = f[k];
  }
  const active = () => off.size || q || f.country || f.type || f.y0 || f.y1;
  function refresh() {
    const l = getList(), keys = fleet.mode === 'plan' ? ['noncompliant', 'ambiguous', 'compliant', 'active'] : ['noncompliant', 'compliant', 'unverified', 'active'];
    $('legend').innerHTML = keys.map(k => `<button type="button" data-k="${k}" aria-pressed="${!off.has(k)}" title="${off.has(k) ? 'Show' : 'Hide'} ${label(k)} satellites">${mark(k)}<span>${label(k)}</span><b>${l.filter(s => fleet.key(s) === k).length}</b></button>`).join('');
    const rank = (a, b) => RANK.indexOf(fleet.key(a)) - RANK.indexOf(fleet.key(b)) || byName(a, b); results = l.filter(match).sort(rank);
    $('list').innerHTML = results.map(s => `<li><button type="button" data-id="${s.id}">${mark(fleet.key(s), fleet.byId.get(s.id)?.src === 'placeholder')}<span><b>${esc(s.name)}</b><small>${esc(s.country || '')}</small></span><i>${s.id}<br>${km(above(s))}</i></button></li>`).join('') || '<li class="none">No satellite matches. Try fewer filters.</li>';
    const t = `${results.length} of ${l.length} satellites`; $('count').textContent = t; $('showing').hidden = !active(); $('showing').firstChild.textContent = 'Showing ' + t; $('bAll').disabled = !active();
    fleet.filter(match); current(api.selected); onChange(match, active() && results.length <= 60 ? new Set(results.map(s => s.id)) : null);
  }
  function current(id) { api.selected = id; $('list').querySelector('[aria-current]')?.removeAttribute('aria-current'); const b = id != null && $('list').querySelector(`[data-id="${id}"]`); if (b) { b.setAttribute('aria-current', 'true'); if (!$('explorer').hidden) b.scrollIntoView({ block: 'center' }); } }
  function clear() { off.clear(); q = $('q').value = ''; Object.assign(f, { country: '', type: '', y0: '', y1: '' }); options(); refresh(); }
  const api = { clearText() { if (q) { q = $('q').value = ''; refresh(); } }, selected: null, match, refresh, options, current, clear, get active() { return !!active(); },
    open(on) { $('explorer').hidden = !on; $('bFind').setAttribute('aria-expanded', on); if (on) { current(api.selected); if (innerWidth > 760) $('q').focus(); } else onHover(null); } };
  $('legend').onclick = e => { const k = e.target.closest('button')?.dataset.k; if (!k) return; off.has(k) ? off.delete(k) : off.add(k); refresh(); $('legend').querySelector(`[data-k=${k}]`).focus(); };
  $('q').oninput = e => { q = e.target.value.trim().toLowerCase(); refresh(); }; $('q').onkeydown = e => { if (e.key === 'Enter' && results[0]) onSelect(results[0].id); };
  for (const [i, k] of [['fCountry', 'country'], ['fType', 'type'], ['fY0', 'y0'], ['fY1', 'y1']]) $(i).onchange = e => { f[k] = e.target.value; refresh(); };
  $('bAll').onclick = $('bAll2').onclick = clear;
  $('list').onclick = e => { const b = e.target.closest('button'); if (b) onSelect(+b.dataset.id); }; const hot = e => { const b = e.target.closest('button'); onHover(b ? +b.dataset.id : null); };
  $('list').onpointerover = hot; $('list').onpointerleave = () => onHover(null); $('list').onfocus = null; $('list').addEventListener('focusin', hot);
  return api;
}
