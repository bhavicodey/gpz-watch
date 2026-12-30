// Satellite data: one parser for the GPZ Watch workbook, used by the build script
// (tools/build_data.mjs) and by "Load data" in the app, so both read it the same way.

export const GEO_SMA = 42164;      // km, the nominal GEO radius used in the spreadsheet
export const ZONE_KM = 200;        // half-height of the protected zone
export const ZONE_DEG = 15;        // half-width in latitude
export const DISPOSAL_KM = 235;    // minimum raise used by the GPZ Watch rules
export const MU = 398600.4418;     // km^3/s^2
export const R_EARTH = 6378.137;   // km

export const STATUS = {
  active:       { key: 'active',       label: 'Active',        long: 'Active (not at end of life)', color: '#c3d3e3' },
  compliant:    { key: 'compliant',    label: 'Compliant',     long: 'Compliant',                   color: '#35c9c4' },
  noncompliant: { key: 'noncompliant', label: 'Non-Compliant', long: 'Potentially Non-Compliant',   color: '#ff5f4d' },
  ambiguous:    { key: 'ambiguous',    label: 'Ambiguous',     long: 'Ambiguous',                   color: '#f0a13a' },
  unverified:   { key: 'unverified',   label: 'Unverified',    long: 'No usable source',            color: '#7d8894' },
};
export const statusKey = v => {
  const s = String(v || '').toLowerCase();
  if (s.startsWith('active')) return 'active';
  if (s.startsWith('non-compliant')) return 'noncompliant';
  if (s.startsWith('compliant')) return 'compliant';
  if (s.startsWith('ambiguous')) return 'ambiguous';
  if (s.startsWith('unverified')) return 'unverified';
  return null;
};

const day = v => {
  if (v == null || v === '') return null;
  if (v instanceof Date) return isNaN(v) ? null : v.toISOString().slice(0, 10);
  if (typeof v === 'number') return new Date(Math.round((v - 25569) * 86400000)).toISOString().slice(0, 10);
  return String(v).slice(0, 10);
};
const num = v => (v === null || v === undefined || v === '' || isNaN(+v) ? null : +v);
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

// Every filled cell for one satellite, sheet by sheet, under the spreadsheet's own column names.
const isDate = k => /date|last maneuver$|next maneuver$/i.test(k) && !/days|gcat/i.test(k);
function rawFields(sheets, id) {
  const out = {};
  for (const n in sheets) {
    const o = sheets[n].get(id); if (!o) continue; const f = {};
    for (const k in o) if (txt(o[k]) !== null) f[k] = typeof o[k] === 'number' && isDate(k) && o[k] > 20000 ? day(o[k]) : o[k];
    if (Object.keys(f).length > 1) out[n] = f;
  }
  return out;
}
// Where two sheets describe the same satellite differently. Nothing is overwritten: the
// "Satellite Data" value is the one used, and the other is listed beside it.
export function conflicts(raw) {
  const m = raw['Satellite Data'] || {}, g = raw['GCAT Match'] || {}, p = raw['All Satellites'] || {}, r = [];
  const norm = v => String(v ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');
  if (p.Country && m['Country of Origin'] && norm(p.Country) !== norm(m['Country of Origin'])) r.push(['Country', m['Country of Origin'], p.Country, 'All Satellites']);
  if (p['Launch Year'] && m['Launch Year (Est.)'] && +p['Launch Year'] !== +m['Launch Year (Est.)']) r.push(['Launch year', m['Launch Year (Est.)'], p['Launch Year'], 'All Satellites']);
  const gy = /^\d{4}/.exec(g['Launch Date'] || '')?.[0]; if (gy && m['Launch Year (Est.)'] && +gy !== +m['Launch Year (Est.)']) r.push(['Launch year', m['Launch Year (Est.)'], gy, 'GCAT Match']);
  const a = norm(m.Satellite), b = norm(g['GCAT Name']); if (b && !a.includes(b) && !b.includes(a)) r.push(['Name', m.Satellite, g['GCAT Name'], 'GCAT Match']);
  return r;
}

// sheets: { sheetName: rows[][] } from the main workbook and, if present, the model plan.
export function parseSheets(sheets) {
  const main = table(sheets['Satellite Data'] || Object.values(sheets)[0] || []);
  const by = (n) => new Map(table(sheets[n] || []).map(o => [num(o.NORAD), o]));
  const ev = by('Label Evidence'), gc = by('GCAT Match'), sp = by('Split'), md = by('All Satellites');
  const all = { 'Satellite Data': new Map(main.map(o => [num(o.NORAD ?? o['NORAD ID']), o])), 'To Review': by('To Review'), 'Label Evidence': ev, 'GCAT Match': gc, Split: sp, 'All Satellites': md };
  return main.map(o => {
    const id = num(o.NORAD ?? o['NORAD ID']), e = ev.get(id), g = gc.get(id), m = md.get(id);
    const loss = day(o['Control Loss Date']), notes = txt(o.Notes);
    return {
      id, name: txt(o.Satellite ?? o['Satellite name'] ?? o.Name) || String(id),
      country: txt(o['Country of Origin'] ?? o.Country),
      lon: num(o['Current Longitude (deg)']),
      plan: statusKey(o['plan_label (baseline)'] ?? o.plan_label),
      rule: txt(o.rule_output), region: txt(o['Orbit Region']),
      med: num(o['Median SMA (km)']), fin: num(o['Final SMA (km)']),
      man: num(o.Maneuvers), lastMan: day(o['Last Maneuver']), since: num(o['Days Since Last Maneuver']),
      raise: num(o['Total Raise (km)']), osc: txt(o.Oscillating),
      drift: num(o['E-W Drift (km/day)']), ns: txt(o['N-S Control Lost']), ew: txt(o['E-W Control Lost']),
      inc: num(o['Inc Max (deg)']), loss,
      lossCensored: !!loss && (loss <= '2000-01-09' || /censored/i.test(notes || '')),
      lossKind: txt(o['Undisposed Reason']), year: num(o['Launch Year (Est.)']),
      excluded: txt(o.exclude_reason), notes,
      outcome: statusKey(o.outcome_label), source: txt(o.label_source),
      evidence: e ? { type: txt(e['Source type']), says: txt(e['What the source says']), link: txt(e.Link), flag: txt(e.Flag) } : null,
      split: sp.has(id) ? txt(sp.get(id).split) : null,
      gcat: g && txt(g['GCAT ID']) ? {
        id: txt(g['GCAT ID']), name: txt(g['GCAT Name']), launch: txt(g['Launch Date'])?.replace(/\s+/g, ' ') ?? null,
        cls: txt(g['GCAT Orbit Class']), pe: num(g['Perigee (km)']), ap: num(g['Apogee (km)']),
        inc: num(g['Inc (deg)']), epoch: txt(g['Orbit Epoch'])?.replace(/\s+/g, ' ') ?? null } : null,
      design: m ? num(m['Model #']) : null, raw: rawFields(all, id), designNote: m ? [txt(m.Confidence), txt(m.Note)].filter(Boolean).join('. ') : null,
    };
  });
}

export function workbookSheets(XLSX, wb) {
  const out = {};
  for (const n of wb.SheetNames) out[n] = XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: true, defval: null });
  return out;
}

// ---- derived values: every one is computed from a spreadsheet field ----
export const above = s => (s.fin == null ? null : s.fin - GEO_SMA);               // km relative to GEO
export const meanMotionRad = a => Math.sqrt(MU / (a * a * a));                     // rad/s, two-body
export const meanMotion = a => meanMotionRad(a) * 86400 / (2 * Math.PI);           // rev/day
export const gcatEcc = g => (g && g.pe != null && g.ap != null ? (g.ap - g.pe) / (g.ap + g.pe + 2 * R_EARTH) : null);
export const inZone = s => Math.abs(above(s)) <= ZONE_KM;

// Baseline against independent labels, on the DEVELOPMENT split only.
// The locked test split is never scored here, so opening the app cannot leak test results.
export function devAgreement(list) {
  const d = list.filter(s => s.split === 'dev');
  const n = (p, o) => d.filter(s => (!p || s.plan === p) && (!o || s.outcome === o)).length;
  const score = k => ({ hit: n(k, k), said: n(k), real: n(null, k) });
  return { n: d.length, noncompliant: score('noncompliant'), compliant: score('compliant') };
}
