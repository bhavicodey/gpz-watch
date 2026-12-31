// Satellite data: one parser for the GPZ Watch workbook, used by the build script
// (tools/build_data.mjs) and by "Load data" in the app, so both read it the same way.

export const GEO_SMA = 42164;      // km, the nominal GEO radius used in the spreadsheet
export const ZONE_KM = 200;        // half-height of the protected zone
export const ZONE_DEG = 15;        // half-width in latitude
export const DISPOSAL_KM = 235;    // minimum raise used by the GPZ Watch rules
export const MU = 398600.4418;     // km^3/s^2
export const R_EARTH = 6378.137;   // km

export const STATUS = {
  compliant:    { key: 'compliant',    label: 'Compliant',     long: 'Compliant',            color: '#35c9c4' },
  noncompliant: { key: 'noncompliant', label: 'Non-Compliant', long: 'Non-Compliant',        color: '#ff5f4d' },
  ambiguous:    { key: 'ambiguous',    label: 'Ambiguous',     long: 'Ambiguous',            color: '#f0a13a' },
  unverified:   { key: 'unverified',   label: 'No data',       long: 'Not enough tracking data', color: '#7d8894' },
};
export const statusKey = v => {
  const s = String(v || '').trim().toLowerCase();
  return s.startsWith('non-compliant') ? 'noncompliant' : s.startsWith('compliant') ? 'compliant' : s.startsWith('ambiguous') ? 'ambiguous' : s.startsWith('no data') ? 'unverified' : null;
};

const day = v => {
  if (v == null || v === '') return null;
  if (v instanceof Date) return isNaN(v) ? null : v.toISOString().slice(0, 10);
  if (typeof v === 'number') return new Date(Math.round((v - 25569) * 86400000)).toISOString().slice(0, 10);
  return String(v).slice(0, 10);
};
const num = v => { if (v === null || v === undefined || v === '') return null; const n = +String(v).replace(/,/g, ''); return isNaN(n) ? null : n; };
const txt = v => (v === null || v === undefined || String(v).trim() === '' ? null : String(v).trim());

// rows: array of arrays. Finds the header row by the NORAD column, wherever it sits.
function table(rows) {
  const h = rows.findIndex(r => r && r.some(c => /^norad( id)?$/i.test(String(c ?? '').trim())));
  if (h < 0) return [];
  const names = rows[h].map(c => String(c ?? '').trim());
  return rows.slice(h + 1).map(r => {
    const o = {};
    names.forEach((n, i) => { if (n && !(n in o)) o[n] = r[i]; });
    return o;
  }).filter(o => num(o.NORAD ?? o['NORAD ID']));
}

// The final sheet is found by its columns, so its tab can have any name.
const SMA = 'Final SMA above GEO (km)', PERI = 'Final perigee above GEO (km)', GPERI = 'GCAT perigee above GEO (km)';
export const NEEDS = ['NORAD', 'Satellite', 'Label', SMA, PERI];
const MONTH = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 };
// "2015 Jan 20", "2005 Sep?", "2025 Q3?" or "2003?" as a decimal year. mid: used when no month is given.
export function decimalYear(v, mid = .5) {
  const m = /^(\d{4})(?:\s+(?:Q(\d)|([A-Za-z]{3})[a-z]*(?:\s+(\d+))?))?/.exec(String(v ?? '').trim()); if (!m) return null;
  return +m[1] + (m[2] ? (+m[2] - .5) / 4 : m[3] ? ((MONTH[m[3].toLowerCase()] ?? 6) + (m[4] ? (+m[4] - 1) / 31 : .5)) / 12 : mid);
}

// sheets: { sheetName: rows[][] }. extras: details that are not in the final sheet (operator country,
// drawing, tilt, outside evidence), keyed by NORAD ID. See tools/extras.json.
export function parseSheets(sheets, extras = {}) {
  let tab = null, rows = [];
  for (const n in sheets) { const r = table(sheets[n]); if (r.length && NEEDS.every(k => k in r[0])) { tab = n; rows = r; break; } }
  return rows.map(o => {
    const id = num(o.NORAD), e = extras[id] || {}, sma = num(o[SMA]), gp = num(o[GPERI]), raw = {};
    for (const k in o) if (txt(o[k]) !== null) raw[k] = /last maneuver$/i.test(k) ? day(o[k]) : o[k];
    return {
      id, name: txt(o.Satellite) || String(id), alias: e.alias ?? null, country: e.country ?? null, lon: null,
      plan: statusKey(o.Label), result: txt(o.Outcome), why: txt(o['Why ambiguous']),
      fin: sma == null ? null : GEO_SMA + sma, peri: num(o[PERI]),
      alt: sma == null && gp != null ? GEO_SMA + gp : null, // height it is drawn at when there is no tracking orbit
      launched: txt(o.Launched), year: num(String(o.Launched ?? '').slice(0, 4)),
      retired: txt(o['Retired (GCAT)']), retYear: num(o['Retirement year']), period: txt(o['Retired in']),
      lastMan: day(o['Last maneuver']), manNear: txt(o['Maneuver within 1 year of retirement']), raise: txt(o['Raise seen in data']), life: txt(o['Life type']),
      ns: txt(o['N-S control lost']), ew: txt(o['E-W control lost']), gcatPeri: gp, agree: txt(o['Agrees with GCAT?']),
      inc: e.inc ?? null, evidence: e.evidence ?? null, evidenceLabel: e.evidenceLabel ?? null, design: e.design ?? null, raw: { [tab]: raw },
    };
  });
}

export function workbookSheets(XLSX, wb) {
  const out = {};
  for (const n of wb.SheetNames) out[n] = XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: true, defval: null });
  return out;
}

// ---- derived values: every one is computed from a spreadsheet field ----
export const above = s => (s.fin == null ? null : s.fin - GEO_SMA);               // average height, km from GEO
export const radius = s => s.fin ?? s.alt ?? GEO_SMA;                              // orbit radius it is drawn at
export const meanMotionRad = a => Math.sqrt(MU / (a * a * a));                     // rad/s, two-body
export const meanMotion = a => meanMotionRad(a) * 86400 / (2 * Math.PI);           // rev/day

// The headline numbers, counted from the list so they always match the data that is loaded.
export function totals(list) {
  const n = (k, l = list) => l.filter(s => s.plan === k).length, r = k => list.filter(s => s.plan === 'noncompliant' && s.result === k).length;
  const clear = l => { const c = n('compliant', l), t = c + n('noncompliant', l); return t ? c / t : null; };
  const periods = [...new Set(list.map(s => s.period).filter(Boolean))].sort().map(p => { const l = list.filter(s => s.period === p); return { p, share: clear(l) }; });
  return { all: list.length, compliant: n('compliant'), noncompliant: n('noncompliant'), ambiguous: n('ambiguous'), none: n('unverified'), used: list.length - n('unverified'), low: r('raised too low'), left: r('left in GEO'), below: r('below GEO'),
    share: clear(list), periods, same: list.filter(s => s.agree === 'yes').length, differ: list.filter(s => s.agree === 'no').length };
}
