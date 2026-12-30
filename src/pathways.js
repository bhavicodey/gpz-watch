// The decision pathway for a flagged satellite. The project data has no health or fuel telemetry,
// so nothing here ever says a satellite can be serviced: it reports what the evidence rules out.
import { above, inZone, DISPOSAL_KM } from './data.js';
export const isFlagged = s => s.plan === 'noncompliant' || s.outcome === 'noncompliant';
// Rated Active, yet it never maneuvers and its orbit has tilted: how an abandoned satellite looks.
export const missed = s => s.plan === 'active' && s.man === 0 && s.inc > 5;
// Facts from outside the project spreadsheets, each with its source.
export const OUTSIDE = {
  4250: { goal: 'British military communications', fate: 'Dead since the 1970s, never moved to a graveyard orbit', text: 'Skynet-1A has been dead for decades. It now swings slowly about 105° west, where Earth’s gravity traps drifting satellites, and passes close to working ones.', name: 'BBC investigation, reported by EarthSky, 2024', link: 'https://earthsky.org/earth/skynet-satellite-skynet-1a-uk/' },
};
const LOST = /total loss|abandoned|control lost|lost control|went dark|loss of contact|could not be salvaged|failed right after/i;
const LOW = /too low|insufficient clearance|below the 235|non-compliant reorbit/i;
export function pathway(s) {
  const says = s.evidence?.says || '';
  if (s.outcome === 'active') return { kind: 'operating', lead: 'none', title: 'No action: a source says it is still operating', why: 'The rule flagged this satellite, but independent evidence shows it in service. It should be cleared on review, not routed anywhere.' };
  if (LOST.test(says)) return { kind: 'lost', lead: 'debris', title: 'Evidence points to debris monitoring', why: 'The source reports a failure or loss of control. Docking with an uncontrolled satellite is a different problem from extending a healthy one, so tracking comes first.' };
  if (LOW.test(says)) return { kind: 'low', lead: 'debris', title: 'Evidence points to continued monitoring', why: `The source reports a retirement burn that stopped short of a compliant orbit. The mission is over, so there is no service life to extend; the object needs tracking.` };
  return { kind: 'unknown', lead: 'open', title: 'Undecided: the deciding facts are not public', why: 'No source in the project data says whether this satellite still responds or how much fuel it has. Only its operator can settle which path applies.' };
}
// Why the GPZ Watch rules (or a source) flagged it: each line restates spreadsheet fields.
export function reasons(s) {
  const r = [], d = above(s), km = v => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(Math.round(v)).toLocaleString('en-US')} km`;
  if (s.plan === 'noncompliant') {
    r.push(d < DISPOSAL_KM ? `Its final average orbit is ${km(d)} from GEO, below the ${DISPOSAL_KM} km disposal line${inZone(s) ? ' and inside the protected zone’s height' : ''}.` : `Its final average orbit is ${km(d)} from GEO.`);
    if (s.ns === 'yes') r.push(`North–south control was lost: its orbit has tilted to as much as ${s.inc.toFixed(1)}°.`);
    if (s.ew === 'yes') r.push('East–west control was lost as well.');
    r.push(s.man ? `${s.man} orbit change${s.man > 1 ? 's' : ''} over 30 km ${s.man > 1 ? 'were' : 'was'} detected, the last on ${s.lastMan}, and none reached a disposal orbit.` : 'No orbit change over 30 km was detected in its tracking history.');
  } else {
    r.push(`The rules did not flag this one: they rated it ${s.plan === 'compliant' ? 'Compliant' : 'Ambiguous'} on an average height of ${km(d)}. An independent source disagrees.`);
    if (d >= DISPOSAL_KM) r.push('The rules use average height. An uneven orbit can average above the line while its lowest point dips back towards GEO.');
  }
  return r;
}
