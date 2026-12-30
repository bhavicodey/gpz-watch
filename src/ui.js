// Panels: satellite list, details, overview, method. All text from data goes through esc().
import { STATUS, GEO_SMA, DISPOSAL_KM, above, conflicts, meanMotion, gcatEcc, devAgreement } from './data.js';
import { designOf, MODELS } from './models.js';
import { purposeOf } from './purposes.js';
import { customOf } from './inspector.js';
import { isFlagged, pathway, reasons, missed, OUTSIDE } from './pathways.js';
export const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const n0 = v => Math.round(v).toLocaleString('en-US');
export const km = v => Math.abs(v) < .5 ? '0 km' : `${v > 0 ? '+' : v < 0 ? '−' : ''}${n0(Math.abs(v))} km`;
export const mark = (k, hollow) => { const c = STATUS[k].color, f = hollow ? `fill="none" stroke="${c}" stroke-width="2"` : `fill="${c}"`; return `<svg class="mk" viewBox="0 0 12 12" aria-hidden="true">${k === 'noncompliant' ? `<path d="M6 .8 11.2 6 6 11.2.8 6Z" ${f}/>` : k === 'ambiguous' ? `<path d="M6 1 11 10.6H1Z" ${f}/>` : `<circle cx="6" cy="6" r="${k === 'active' ? 3 : 4.4}" ${f}/>`}</svg>`; };
const link = u => /^https?:\/\//.test(u || '') ? `<a href="${esc(u)}">${esc(new URL(u).hostname.replace(/^www\./, ''))}</a>` : '';
// A row with no value is left out, unless `na` says what its absence means.
const row = (k, v, src, na) => v == null && !na ? '' : `<tr><td>${k}</td><td>${v ?? na}${src && v != null ? `<small>${src}</small>` : ''}</td></tr>`;

// ---------- the satellite card ----------
const yes = s => s.outcome && s.outcome !== 'unverified';
export function facts(s, x) { // the five fields of the concept sketch, plus where it is
  const d = above(s), ot = OUTSIDE[s.id];
  const disposal = ot?.fate || (s.outcome === 'noncompliant' ? 'Source says it was not properly disposed' : s.outcome === 'active' ? 'Not due: a source lists it in service' : s.outcome === 'compliant' ? 'Source reports a graveyard orbit' : s.plan === 'active' ? 'Not judged: the rules see no end of life' : s.plan === 'compliant' ? 'Reached a graveyard orbit, by the rules' : s.plan === 'noncompliant' ? 'No disposal orbit found' : 'Unclear');
  const move = s.man === 0 ? 'no change over 30 km' : `${s.man} change${s.man > 1 ? 's' : ''} over 30 km`;
  return [['Last maneuver', s.lastMan || (s.man === 0 ? 'None detected' : null)], ['Type', s.gcat?.cls ? esc(s.gcat.cls) + ' (GCAT)' : s.region === 'IN GPZ' ? 'In the protected zone' : s.region ? 'Outside the protected zone' : null], ['Goal', purposeOf(s.id)?.text], ['Disposal', disposal],
    ['Behavior', `${km(d)} from GEO, tilted up to ${s.inc.toFixed(1)}°, ${move}`], ['Position', x.src === 'tle' ? 'Computed from loaded elements' : x.src === 'longitude' ? `${Math.abs(s.lon).toFixed(2)}° ${s.lon < 0 ? 'W' : 'E'}, recorded` : 'Not recorded. Drawn at a placeholder']].filter(r => r[1]);
}
function alertFor(s) {
  if (missed(s)) return `Possible missed case: rated Active, but it has never maneuvered and its orbit has tilted to ${s.inc.toFixed(1)}°, like an abandoned satellite.`;
  if (s.outcome === 'active' && s.plan === 'noncompliant') return 'Probable false alarm: a source lists this satellite as still in service.';
  if (yes(s) && s.plan !== s.outcome) return `The rules say ${STATUS[s.plan].label}. The source says ${STATUS[s.outcome].label}.`;
  return '';
}
export function card(s, x, fleet, { tab, branch, dev }) {
  const fl = isFlagged(s), ot = OUTSIDE[s.id], pu = purposeOf(s.id), a = alertFor(s), T = (k, t) => `<button type="button" data-tab="${k}" aria-pressed="${tab === k}">${t}</button>`;
  let h = `<div class="hd"><h2>${esc(s.name)}</h2><button type="button" data-act="close" aria-label="Close and return to the whole ring">Close</button></div><p class="dim">${s.country ? esc(s.country) + '. ' : ''}NORAD ${s.id}${s.year ? `. Launched ${s.year}` : ''}</p>
  <div class="st2"><div>${mark(s.plan || 'unverified')}<b>${s.plan ? STATUS[s.plan].long : 'Not rated'}</b><span>GPZ Watch rules</span></div><div>${s.outcome ? mark(s.outcome) : '<i class="mk"></i>'}<b${s.outcome ? '' : ' class="na"'}>${!s.outcome ? 'Not checked' : s.outcome === 'active' ? 'Still operating' : STATUS[s.outcome].label}</b><span>Independent source</span></div></div>
  ${a ? `<p class="note">${a}</p>` : ''}<div class="tabs">${T('sum', 'Summary')}${T('why', 'Details')}</div>`;
  if (tab === 'sum') h += `<dl class="kv">${facts(s, x).map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>${pu ? `<p class="dim" style="margin-top:10px;font-size:14px">${ot ? `Goal and disposal are from outside the project data: ${link(pu.link)}, ${link(ot.link)}` : `Goal is public information from outside the project data. Look it up: ${link(pu.link)}`}</p>` : ''}<div class="bt"><button type="button" data-act="inspect">Look at the spacecraft</button></div>`;
  if (tab === 'why') h += assessment(s, branch, dev) + `<details><summary>Orbit and spreadsheet data</summary>${allData(s, x, fleet)}</details>`;
  return h;
}
function assessment(s, branch, dev) {
  const ev = s.evidence, fl = isFlagged(s), ot = OUTSIDE[s.id], agree = yes(s) && s.plan === s.outcome; let h = '';
  if (fl) h += `<h3>${s.plan === 'noncompliant' ? 'Why it was flagged' : 'Why it needs a second look'}</h3><ul class="why">${reasons(s).map(r => `<li>${r}</li>`).join('')}</ul>`;
  h += `<h3>Evidence</h3>${ev?.says || s.source ? `<p>${esc(ev?.says || s.source)}</p><p class="dim">${[ev?.type ? ev.type + ' source' : '', link(ev?.link)].filter(Boolean).join(', ')}</p>${ev?.flag ? `<p class="dim">${esc(ev.flag)}</p>` : ''}` : '<p class="dim">No independent source is recorded.</p>'}`;
  if (ot) h += `<p>${ot.text}</p><p class="dim">Outside the project data: ${ot.name}, ${link(ot.link)}</p>`;
  h += `<h3>Confidence</h3><p>${s.outcome === 'unverified' ? 'Low. No usable independent source was found, or sources conflict. Treat the rule result as a lead to check.' : s.outcome ? agree ? `Higher. A ${esc((ev?.type || 'listed').toLowerCase())} source agrees with the rules.` : 'Contested. The rules and the source disagree, so read the source.' : s.plan === 'active' ? 'Not assessed for disposal. The rules treat it as in service or not at end of life.' : 'Rule result only. No independent label is recorded.'}</p>`;
  if (s.plan === 'noncompliant' && dev.n >= 20) h += `<p class="dim">In the ${dev.n} labelled development cases, ${dev.noncompliant.hit} of ${dev.noncompliant.said} Non-Compliant flags matched the source.</p>`;
  if (!fl) return h;
  const p = pathway(s);
  h += `<h3>What happens next</h3><p class="steps">Identified <span>→</span> Assessed <span>→</span> one of these paths</p><div class="brs"><button type="button" class="sv" data-branch="service" aria-pressed="${branch === 'service'}">Extend the mission<small>If it still works but is low on fuel</small></button><button type="button" class="db" data-branch="debris" aria-pressed="${branch === 'debris'}">Track as debris<small>If it no longer responds</small></button></div><p style="margin-top:10px"><b>${p.title}.</b> ${p.why}</p>`;
  if (branch === 'service') h += `<p class="note ok">Concept only. A Mission Extension Vehicle (MEV) docks and takes over steering, or a robotic craft fits a Mission Extension Pod (MEP). MEV-1 did this for Intelsat 901 from 2020 to 2025. It depends on the satellite’s condition, its design and what the provider can do. ${p.lead === 'debris' ? `Nothing in the project data supports servicing ${esc(s.name)}.` : `No service is proposed for ${esc(s.name)}.`}</p>`;
  if (branch === 'debris') h += '<p class="note ok">Concept only. Repeated tracking narrows down where an object will be, so operators can steer around it. The beams and the stretched volume are illustrations, not measured coverage or error.</p>';
  return h;
}
function allData(s, x, fleet) {
  const d = above(s), e = fleet.elements(x), g = s.gcat, ge = gcatEcc(g), early = g && !/^GEO/.test(g.cls || ''), D = designOf(s.design || 1), c = s.raw ? conflicts(s.raw) : [], names = c.filter(r => r[0] === 'Name'), diff = c.filter(r => r[0] !== 'Name');
  let h = `<h3>Orbit</h3><table>${row('Final average height', d == null ? null : `${km(d)} from GEO`, `Orbit radius ${n0(s.fin)} km. Median of last 5 records`)}${row('Orbit region', s.region === 'IN GPZ' ? 'In the protected zone' : s.region ? 'Outside the protected zone' : null, `By median orbit radius, ${n0(s.med)} km`)}
  ${row('Inclination now', e ? e.inc.toFixed(2) + '°' : null, 'From loaded elements')}${row('Highest inclination', s.inc.toFixed(2) + '°', 'Since reaching GEO')}
  ${row('Eccentricity', e ? e.ecc.toFixed(5) : ge != null ? ge.toFixed(5) : null, e ? 'From loaded elements' : `Calculated from GCAT, ${esc(g?.epoch)}${early ? '. Launch-phase orbit, not its GEO orbit' : ''}`)}
  ${row('Mean motion', e ? e.mm.toFixed(5) + ' rev/day' : s.fin ? meanMotion(s.fin).toFixed(5) + ' rev/day' : null, e ? 'From loaded elements' : 'Calculated from final orbit radius')}${row('Control lost', s.loss ? (s.lossCensored ? 'Before tracking data begins' : s.loss) : null, s.lossCensored ? 'The recorded date is a placeholder' : 'Estimated by the rules', 'None found')}
  ${row('Mission purpose', purposeOf(s.id)?.text, 'From outside the project data')}</table>
  <h3>How it is drawn here</h3><p>${x.src === 'tle' ? `Position computed with SGP4 from elements dated ${e.epoch.toISOString().slice(0, 10)}.` : x.src === 'longitude' ? `At its recorded longitude${x.hold ? ', held there' : ', then drifting at the rate its height implies'}.` : 'The spreadsheet has no longitude, so its place along the orbit is a placeholder. Its height is real.'}${x.rec ? '' : ' When selected, its path tilts by its highest inclination; the direction of tilt is not in the data.'} ${customOf(s.design) ? `Model: your file, ${esc(customOf(s.design).name)}.` : `Model: an illustration of the “${esc(D.name)}” design.`}</p>`;
  h += `<h3>How the sheets compare</h3>${names.map(r => `<p>GCAT calls it “${esc(r[2])}”. Rows are matched by NORAD ID, not name.</p>`).join('')}${diff.length ? `<table>${diff.map(r => row(r[0], `${esc(r[1])} in Satellite Data`, `${esc(r[2])} in ${esc(r[3])}`)).join('')}</table><p class="dim">The Satellite Data value is the one used.</p>` : '<p class="dim">Country and launch year agree wherever more than one sheet gives them.</p>'}`;
  h += '<h3>Every spreadsheet field</h3>' + Object.entries(s.raw || {}).map(([n, f]) => `<details${n === 'Satellite Data' ? ' open' : ''}><summary>${esc(n)}</summary><table>${Object.entries(f).map(([k, v]) => row(esc(k), /^https?:/.test(v) ? link(v) : esc(v))).join('')}</table></details>`).join('');
  return h + '<p class="dim" style="margin-top:10px">Tracking data to 30 December 2025. Blank cells are left out.</p>';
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
  const a = devAgreement(list), pc = (x, y) => y ? Math.round(x / y * 100) + '%' : 'n/a', c = f => list.filter(f).length;
  return `<form method="dialog"><button class="x">Close</button></form><h2 id="hM">How it works</h2>
  <p>GPZ Watch reads the public tracking history of ${list.length} satellites near GEO and applies fixed rules to orbit height, maneuvers and loss of control. Results are then compared with independent sources: space agencies, operators and catalogues.</p>
  <h3>Why this ring matters</h3><p>At 35,786 km above the equator a satellite keeps pace with Earth and hangs over one place. There is only one such ring, and no air drag clears it, so whatever is abandoned there stays.</p>
  <h3>How a satellite is rated</h3><ul><li><b>Compliant.</b> Its final average orbit is at least ${DISPOSAL_KM} km above GEO.</li><li><b>Non-Compliant.</b> It shows signs of end of life but stays in or near the belt with no disposal orbit.</li><li><b>Ambiguous.</b> Its behaviour fits neither pattern.</li><li><b>Active.</b> Not at end of life, so not judged.</li></ul>
  <h3>How well the rules do so far</h3>
  <p>On the ${a.n} labelled satellites set aside for development:</p><ul>
  <li>${a.noncompliant.hit} of ${a.noncompliant.said} Non-Compliant flags were right (precision ${pc(a.noncompliant.hit, a.noncompliant.said)}).</li>
  <li>The rules caught ${a.noncompliant.hit} of ${a.noncompliant.real} satellites that sources call Non-Compliant (recall ${pc(a.noncompliant.hit, a.noncompliant.real)}). The project’s target is 85%.</li>
  <li>${a.compliant.hit} of ${a.compliant.said} Compliant ratings were right (precision ${pc(a.compliant.hit, a.compliant.said)}).</li></ul>
  <p>Most misses share one cause. The rules use average height, but the guideline depends on the lowest point of the orbit. The separate test set is locked and is not scored here. Precision here covers only satellites with a Compliant or Non-Compliant label; GOES 15, flagged but found to be in service, falls outside it.</p>
  <p>The rules can also miss satellites entirely. ${list.filter(missed).map(s => esc(s.name)).join(' and ')} are rated Active but have never maneuvered in the tracking data and sit on tilted orbits. SKYNET 1 is known to have been dead since the 1970s.</p>
  <h3>What is real in the 3D view, and what is not</h3><ul>
  <li>Earth’s rotation, the Sun’s direction and the stars are computed for the date and time being shown, starting from now.</li>
  <li>${c(s => s.lon != null)} satellites sit at a recorded longitude. ${c(s => s.lon == null)} have none, so they are spaced evenly and drawn hollow. Load orbital elements to replace both with computed positions.</li>
  <li>Earth is drawn 1.7 times larger than it should be next to the ring, and heights are stretched 12 times about GEO so the zone can be seen. “True scale”, under More, removes both. The cross-section is always true to scale.</li>
  <li>Spacecraft are drawn thousands of times too large. Attitude is illustrative. The models illustrate 19 general designs. They are not engineering CAD.</li>
  <li>Motion is computed, not tracked live: two-body, from final orbit height. Trails show direction of travel only. A satellite within 15 km of GEO is held at its recorded longitude; slow natural drift is not modelled.</li>
  <li>Each satellite’s goal comes from public information about its programme, not from the project spreadsheets. Secret missions are worded as reported.</li>
  <li>Servicing and tracking scenes are concepts, not plans for any satellite.</li></ul>
  <h3>Sources</h3><p>Orbits: Space-Track.org. Catalogue: J. McDowell, <a href="https://planet4589.org/space/gcat/">GCAT</a>. Zone and disposal guideline: IADC Space Debris Mitigation Guidelines (IADC-02-01). Servicing: <a href="https://www.space.com/space-exploration/satellites/2-private-satellites-undock-after-pioneering-life-extension-mission">MEV-1 and Intelsat 901</a>, <a href="https://spaceflightnow.com/2026/07/21/live-coverage-spacex-to-launch-novel-geosynchronous-robotic-servicing-satellite-on-decade-long-mission/?mr=falcon-9">MRV and the first three MEPs, launched 21 July 2026</a>. Earth imagery: NASA Blue Marble and Black Marble. Stars: d3-celestial catalogue. Built with Three.js and satellite.js.</p>
  <p>GPZ Watch is a project by Bhavishyaa Vignesh and Akhilesh Madhavan.</p>`;
}
