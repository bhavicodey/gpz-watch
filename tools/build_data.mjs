// Usage: node tools/build_data.mjs <satellite workbook.xlsx> [model plan.xlsx]
// Rebuilds data/satellites.json from the GPZ Watch spreadsheets.
import fs from 'fs'; import XLSX from 'xlsx';
import { parseSheets, workbookSheets } from '../src/data.js';
const files = process.argv.slice(2); if (!files.length) { console.error('Give at least one .xlsx file'); process.exit(1); }
const sheets = Object.assign({}, ...files.map(f => workbookSheets(XLSX, XLSX.read(fs.readFileSync(f), { cellDates: false }))));
const list = parseSheets(sheets);
fs.writeFileSync(new URL('../data/satellites.json', import.meta.url), '[\n' + list.map(o => JSON.stringify(o)).join(',\n') + '\n]\n');
console.log(list.length + ' satellites written');
