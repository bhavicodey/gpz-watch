// Usage: node tools/build_data.mjs <final spreadsheet.xlsx>
// Rebuilds data/satellites.json from the final spreadsheet. Details the sheet does not have
// (operator country, drawing, tilt, outside evidence) come from tools/extras.json, by NORAD ID.
import fs from 'fs'; import XLSX from 'xlsx';
import { parseSheets, workbookSheets, NEEDS } from '../src/data.js';
const file = process.argv[2]; if (!file) { console.error('Give the spreadsheet as an .xlsx file'); process.exit(1); }
const extras = JSON.parse(fs.readFileSync(new URL('./extras.json', import.meta.url)));
const list = parseSheets(workbookSheets(XLSX, XLSX.read(fs.readFileSync(file), { cellDates: false })), extras);
if (!list.length) { console.error('No sheet has these columns: ' + NEEDS.join(', ')); process.exit(1); }
const bare = list.filter(s => !extras[s.id]); if (bare.length) console.log('No country or drawing in extras.json for: ' + bare.map(s => s.id).join(', '));
fs.writeFileSync(new URL('../data/satellites.json', import.meta.url), '[\n' + list.map(o => JSON.stringify(o)).join(',\n') + '\n]\n');
console.log(list.length + ' satellites written');
