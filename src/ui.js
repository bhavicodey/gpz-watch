// Panels: satellite list, details, overview, method. All text from data goes through esc().
import { STATUS, DISPOSAL_KM, above, meanMotion, totals } from './data.js';
import { designOf, MODELS } from './models.js';
import { purposeOf } from './purposes.js';
import { customOf } from './inspector.js';
import { isFlagged, pathway, reasons } from './pathways.js';
export const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const n0 = v => Math.round(v).toLocaleString('en-US');
export const km = v => v == null ? 'no orbit data' : Math.abs(v) < .5 ? '0 km' : `${v > 0 ? '+' : v < 0 ? '−' : ''}${n0(Math.abs(v))} km`;
export const mark = (k, hollow) => { const c = STATUS[k].color, f = hollow ? `fill="none" stroke="${c}" stroke-width="2"` : `fill="${c}"`; return `<svg class="mk" viewBox="0 0 12 12" aria-hidden="true">${k === 'noncompliant' ? `<path d="M6 .8 11.2 6 6 11.2.8 6Z" ${f}/>` : k === 'ambiguous' ? `<path d="M6 1 11 10.6H1Z" ${f}/>` : `<circle cx="6" cy="6" r="4.4" ${f}/>`}</svg>`; };
const link = u => /^https?:\/\//.test(u || '') ? `<a href="${esc(u)}">${esc(new URL(u).hostname.replace(/^www\./, ''))}</a>` : '';
// A row with no value is left out, unless `na` says what its absence means.
const row = (k, v, src, na) => v == null && !na ? '' : `<tr><td>${k}</td><td>${v ?? na}${src && v != null ? `<small>${src}</small>` : ''}</td></tr>`;

// ---------- the satellite card ----------
const RESULT = { graveyard: 'Reached a graveyard orbit', 'raised too low': 'Raised, but too low', 'left in GEO': 'Left in the working ring', 'below GEO': 'Ended up below the working ring', 'no data': 'Not enough tracking data' };
export function facts(s, x) {
  const d = above(s);
  return [['Retired', s.retired ? esc(s.retired) + (s.life === 'early failure' ? ', an early failure' : '') : null], ['Goal', purposeOf(s.id)?.text], ['Disposal', RESULT[s.result] || esc(s.result)],
    ['Lowest point', s.peri == null ? null : `${km(s.peri)} from GEO. The line is +${DISPOSAL_KM} km`], ['Average height', d == null ? null : `${km(d)} from GEO`], ['Last maneuver', s.lastMan || (d == null ? null : 'None detected')],
    ['Position', x.src === 'tle' ? 'Computed from loaded elements' : 'Not recorded. Its place along the ring is illustrative']].filter(r => r[1]);
}
function alertFor(s) {
  if (s.plan === 'ambiguous') return reasons(s)[0];
  if (s.agree === 'no') return `Close to the line: GPZ Watch puts its lowest point at ${km(s.peri)}, GCAT at ${km(s.gcatPeri)}. They fall on opposite sides of ${DISPOSAL_KM} km.`;
  if (['compliant', 'noncompliant'].includes(s.evidenceLabel) && s.evidenceLabel !== s.plan) return `One outside source points to ${STATUS[s.evidenceLabel].label} instead. See Details.`;
  return '';
}
export function card(s, x, fleet, { tab, branch }) {
  const pu = purposeOf(s.id), a = alertFor(s), T = (k, t) => `<button type="button" data-tab="${k}" aria-pressed="${tab === k}">${t}</button>`;
  let h = `<div class="hd"><h2>${esc(s.name)}</h2><button type="button" data-act="close" aria-label="Close and return to the whole ring">Close</button></div><p class="dim">${s.country ? esc(s.country) + '. ' : ''}NORAD ${s.id}${s.year ? `. Launched ${s.year}` : ''}${s.alias ? `. Also ${esc(s.alias)}` : ''}</p>
  <div class="st2"><div>${mark(s.plan || 'unverified')}<b>${STATUS[s.plan || 'unverified'].long}</b><span>GPZ Watch</span></div><div><i class="mk"></i><b${s.agree ? '' : ' class="na"'}>${s.agree === 'yes' ? 'Same side of the line' : s.agree === 'no' ? 'Other side of the line' : 'Not compared'}</b><span>GCAT orbit check</span></div></div>
  ${a ? `<p class="note">${a}</p>` : ''}<div class="tabs">${T('sum', 'Summary')}${T('why', 'Details')}</div>`;
  if (tab === 'sum') h += `<dl class="kv">${facts(s, x).map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>${pu ? `<p class="dim" style="margin-top:10px;font-size:14px">Goal and country are public information from outside the spreadsheet. Look it up: ${link(pu.link)}</p>` : ''}<div class="bt"><button type="button" data-act="inspect">Look at the spacecraft</button></div>`;
  if (tab === 'why') h += assessment(s, branch) + `<details><summary>Orbit and spreadsheet data</summary>${allData(s, x, fleet)}</details>`;
  return h;
}
function assessment(s, branch) {
  const ev = s.evidence;
  let h = `<h3>Why it has this label</h3><ul class="why">${reasons(s).map(r => `<li>${r}</li>`).join('')}</ul>`;
  h += `<h3>Check against GCAT</h3><p>${s.gcatPeri == null ? 'GCAT gives no lowest point to compare.' : `GCAT puts its lowest point at ${km(s.gcatPeri)} from GEO. ${s.agree === 'yes' ? 'That falls on the same side of the line.' : s.agree === 'no' ? 'That falls on the other side of the line.' : 'There is no GPZ Watch result to compare it with.'}`}</p>`;
  if (ev?.says) h += `<h3>What another source says</h3><p>${esc(ev.says)}</p><p class="dim">${[ev.type ? ev.type + ' source' : '', link(ev.link)].filter(Boolean).join(', ')}</p>`;
  if (!isFlagged(s)) return h;
  const p = pathway(s);
  h += `<h3>What happens next</h3><p class="steps">Identified <span>→</span> Assessed <span>→</span> one of these paths</p><div class="brs"><button type="button" class="sv" data-branch="service" aria-pressed="${branch === 'service'}">Extend the mission<small>If it still works but is low on fuel</small></button><button type="button" class="db" data-branch="debris" aria-pressed="${branch === 'debris'}">Track as debris<small>If it no longer responds</small></button></div><p style="margin-top:10px"><b>${p.title}.</b> ${p.why}</p>`;
  if (branch === 'service') h += `<p class="note ok">Concept only. A Mission Extension Vehicle (MEV) docks and takes over steering, or a robotic craft fits a Mission Extension Pod (MEP). MEV-1 did this for Intelsat 901 from 2020 to 2025. It depends on the satellite’s condition, its design and what the provider can do. ${p.lead === 'debris' ? `Nothing in the project data supports servicing ${esc(s.name)}.` : `No service is proposed for ${esc(s.name)}.`}</p>`;
  if (branch === 'debris') h += '<p class="note ok">Concept only. Repeated tracking narrows down where an object will be, so operators can steer around it. The beams and the stretched volume are illustrations, not measured coverage or error.</p>';
  return h;
}
function allData(s, x, fleet) {
  const d = above(s), e = fleet.elements(x), D = designOf(s.design || 1);
  let h = `<h3>Orbit</h3><table>${row('Average height', d == null ? null : `${km(d)} from GEO`, 'Median of the last 5 records')}${row('Lowest point', s.peri == null ? null : `${km(s.peri)} from GEO`, 'Median since the last maneuver, up to 365 days')}
  ${row('Inclination now', e ? e.inc.toFixed(2) + '°' : null, 'From loaded elements')}${row('Highest inclination', s.inc == null ? null : s.inc.toFixed(2) + '°', 'From the earlier tracking run, not the final sheet')}
  ${row('Eccentricity', e ? e.ecc.toFixed(5) : null, 'From loaded elements')}${row('Mean motion', e ? e.mm.toFixed(5) + ' rev/day' : s.fin ? meanMotion(s.fin).toFixed(5) + ' rev/day' : null, e ? 'From loaded elements' : 'Calculated from average height')}</table>
  <h3>How it is drawn here</h3><p>${x.src === 'tle' ? `Position computed with SGP4 from elements dated ${e.epoch.toISOString().slice(0, 10)}.` : `The spreadsheet has no longitude, so its place along the ring is illustrative. ${d != null ? 'Its height is its final average height.' : s.alt != null ? 'It has no tracking orbit, so it is drawn at the lowest point GCAT gives.' : 'It has no recorded height either, so it is drawn at GEO.'}`}${x.rec || s.inc == null ? '' : ' When selected, its path tilts by its highest inclination; the direction of tilt is not in the data.'} ${customOf(s.design) ? `Model: your file, ${esc(customOf(s.design).name)}.` : `Model: an illustration of the “${esc(D.name)}” design, chosen by operator and era.`}</p>`;
  h += '<h3>Every spreadsheet field</h3>' + Object.entries(s.raw || {}).map(([n, f]) => `<details open><summary>${esc(n)}</summary><table>${Object.entries(f).map(([k, v]) => row(esc(k), esc(v))).join('')}</table></details>`).join('');
  return h + '<p class="dim" style="margin-top:10px">Blank cells are left out.</p>';
}
export const REGIONS = {
  geo: ['GEO, the geostationary ring', '35,786 km above Earth’s surface at the equator. Up here a satellite circles once per Earth rotation, so it stays over one place. Weather, broadcast and communications satellites depend on it, and there is only one.'],
  zone: ['Geostationary Protected Zone', 'The space around GEO that agencies ask operators to keep clear: 200 km above and below the ring, and 15° north and south of the equator. No air drag cleans it, so whatever is abandoned here stays.'],
  grave: ['Graveyard orbit', 'Where satellites should retire: at least 235 km above GEO, clear of the working ring. A satellite needs enough fuel left to climb there.'],
};

export function modelPanel(i) {
  const { d, c, tris, parts, detailed } = i.info();
  return `<div class="hd"><h2>${esc(d.name)}</h2><button type="button" data-act="back">Close</button></div><p class="dim">Reference in the model plan: ${esc(d.ref)}</p>
  <p class="note ok" style="margin-top:14px">${c ? `Showing your file, ${esc(c.name)} (${(c.size / 1048576).toFixed(1)} MB). It is now used for every satellite of this design when selected.` : MODELS[i.design] && !detailed ? 'Loading the model.' : 'This is an illustration of the design, not engineering CAD. Its proportions are approximate.'}</p>
  <h3>About this model</h3><table>${row('Type', c ? 'Your file' : 'Illustrative')}${row('Named parts', c || detailed ? null : String(parts))}${row('Triangles', n0(tris))}</table>
  <h3>Use your own model</h3><p>Export from Onshape as glTF binary (.glb). It is scaled to fit and stays on this device.</p>
  <div class="bt"><label class="btn" for="glb">Choose a .glb file</label><input id="glb" type="file" accept=".glb,model/gltf-binary">${c ? `<button type="button" data-turn="0">Turn on X</button><button type="button" data-turn="1">Turn on Y</button><button type="button" data-turn="2">Turn on Z</button><button type="button" data-act="unglb">Remove</button>` : ''}</div><p id="glbMsg" role="status" class="dim" style="margin-top:8px"></p>
  <h3>Which satellites use it</h3><p class="dim" id="users"></p>`;
}

export function method(list) {
  const t = totals(list), pc = v => v == null ? 'n/a' : Math.round(v * 100) + '%', c = f => list.filter(f).length;
  return `<form method="dialog"><button class="x">Close</button></form><h2 id="hM">How it works</h2>
  <p>GPZ Watch reads the public tracking history of ${t.all} retired satellites and checks where each one ended up. They were picked at random from the 404 GEO satellites that the GCAT catalogue lists as retired in 2003 to 2025.</p>
  <h3>Why this ring matters</h3><p>At 35,786 km above the equator a satellite keeps pace with Earth and hangs over one place. There is only one such ring, and no air drag clears it, so whatever is abandoned there stays.</p>
  <h3>How a satellite is rated</h3><ul><li><b>Compliant.</b> Its final orbit stays at least ${DISPOSAL_KM} km above GEO, even at its lowest point.</li><li><b>Non-Compliant.</b> Its final orbit dips below that line.</li><li><b>Ambiguous.</b> The classifier could not confirm what happened, usually because the tracking data does not show the full raise. ${c(s => s.plan === 'ambiguous' && s.result === 'graveyard')} of these ${t.ambiguous} have a final orbit high enough to pass.</li><li><b>No data.</b> Too little public tracking data to judge.</li></ul>
  <h3>Results</h3><p>Of ${t.used} satellites with enough data:</p><ul><li>${t.compliant} are Compliant, ${t.noncompliant} Non-Compliant and ${t.ambiguous} Ambiguous.</li><li>Of the Non-Compliant ones, ${t.low} were raised too low, ${t.left} were left in GEO and ${t.below} ended up below it.</li><li>Among clear cases, meaning Compliant plus Non-Compliant, ${pc(t.share)} are Compliant.</li>${t.periods.length ? `<li>That share by retirement year: ${t.periods.map(p => `${p.p.replace('-', ' to ')}, ${pc(p.share)}`).join('; ')}.</li>` : ''}</ul>
  <h3>How the results were checked</h3><p>Each final orbit was compared with the one in GCAT. ${t.same} of ${t.same + t.differ} fall on the same side of the ${DISPOSAL_KM} km line. The ${t.differ} that differ are all close to it. The line is strict: a satellite at 234 km is Non-Compliant.</p>
  <h3>What is real in the 3D view, and what is not</h3><ul>
  <li>Earth’s rotation, the Sun’s direction and the stars are computed for the date and time being shown, starting from now.</li>
  <li>Heights come from the data. The final spreadsheet has no longitudes, so satellites are spaced evenly along the ring. Load orbital elements to replace that with computed positions.</li>
  <li>Earth is drawn 1.7 times larger than it should be next to the ring, and heights are stretched 12 times about GEO so the zone can be seen. “True scale”, under More, removes both. The cross-section is always true to scale.</li>
  <li>Spacecraft are drawn thousands of times too large. Attitude is illustrative. The models illustrate 19 general designs. They are not engineering CAD.</li>
  <li>Motion is computed, not tracked live: two-body, from final orbit height. Trails show direction of travel only.</li>
  <li>Each satellite’s country and goal come from public information about its programme, not from the final spreadsheet. The spacecraft design is chosen by operator and era. Secret missions are worded as reported.</li>
  <li>Servicing and tracking scenes are concepts, not plans for any satellite.</li></ul>
  <h3>Sources</h3><p>Orbits: Space-Track.org. Catalogue: J. McDowell, <a href="https://planet4589.org/space/gcat/">GCAT</a>. Zone and disposal guideline: IADC Space Debris Mitigation Guidelines (IADC-02-01). Servicing: <a href="https://www.space.com/space-exploration/satellites/2-private-satellites-undock-after-pioneering-life-extension-mission">MEV-1 and Intelsat 901</a>, <a href="https://spaceflightnow.com/2026/07/21/live-coverage-spacex-to-launch-novel-geosynchronous-robotic-servicing-satellite-on-decade-long-mission/?mr=falcon-9">MRV and the first three MEPs, launched 21 July 2026</a>. Earth imagery: NASA Blue Marble and Black Marble. Stars: d3-celestial catalogue. Built with Three.js and satellite.js.</p>
  <p>GPZ Watch is a project by Bhavishyaa Vignesh and Akhilesh Madhavan.</p>`;
}
