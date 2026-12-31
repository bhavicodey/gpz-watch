// The decision pathway for a Non-Compliant satellite. The project data has no health or fuel telemetry,
// so nothing here ever says a satellite can be serviced: it reports what the evidence rules out.
import { above, DISPOSAL_KM } from './data.js';
export const isFlagged = s => s.plan === 'noncompliant';
const LOST = /total loss|abandoned|control lost|lost control|went dark|loss of contact|could not be salvaged|failed right after/i;
export function pathway(s) {
  if (LOST.test(s.evidence?.says || '')) return { kind: 'lost', lead: 'debris', title: 'Evidence points to debris monitoring', why: 'The source reports a failure or loss of control. Docking with an uncontrolled satellite is a different problem from extending a healthy one, so tracking comes first.' };
  if (s.result === 'raised too low') return { kind: 'low', lead: 'debris', title: 'Evidence points to continued monitoring', why: 'It was raised at retirement but stopped short of a compliant orbit. The mission is over, so there is no service life to extend; the object needs tracking.' };
  return { kind: 'unknown', lead: 'open', title: 'Undecided: the deciding facts are not public', why: 'GCAT lists it as retired, but nothing in the project data says whether it still responds or how much fuel it has. Only its operator can settle which path applies.' };
}
const km = v => `${Math.abs(Math.round(v)).toLocaleString('en-US')} km ${v < 0 ? 'below' : 'above'} GEO`;
export const WHY = {
  'full raise not seen in data': 'The tracking data does not show the full raise, so the classifier could not confirm how it reached its final orbit.',
  'raise ended between 200 and 235 km': `Its raise ended between 200 and ${DISPOSAL_KM} km: out of the protected zone, but short of the line.`,
  'not seen settled in GEO first': 'The tracking data never shows it settled in GEO first, so there is no clear starting point to measure a raise from.',
  'orbit lowered, not raised': 'The data shows its orbit being lowered, not raised.',
};
// Why it has its label: each line restates spreadsheet fields.
export function reasons(s) {
  const r = [], d = above(s); if (d == null) return ['Public tracking data was too thin to judge its final orbit.'];
  if (s.plan === 'ambiguous') r.push(WHY[s.why] || s.why || 'The classifier could not confirm what happened.');
  if (s.peri != null) r.push(`The lowest point of its final orbit is ${km(s.peri)}, ${s.peri >= DISPOSAL_KM ? 'clear of' : 'short of'} the ${DISPOSAL_KM} km line.`);
  if (s.plan === 'noncompliant' && d >= DISPOSAL_KM) r.push(`Its average height, ${km(d)}, would pass. The orbit is uneven, so it still dips too low.`);
  if (s.result === 'left in GEO') r.push('It was left in the working ring.'); else if (s.result === 'raised too low') r.push('It was raised, but not enough.'); else if (s.result === 'below GEO') r.push('It ended up below the working ring.');
  return r;
}
