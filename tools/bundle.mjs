// Usage: node tools/bundle.mjs   ->  dist/GPZ-Watch-3D.html, one file that opens with a double-click.
import fs from 'fs'; import path from 'path'; import { build } from 'esbuild';
const S = './', r = p => fs.readFileSync(S + p), b64 = (p, t) => `data:${t};base64,${r(p).toString('base64')}`;
const js = (await build({ entryPoints: [S + 'src/main.js'], bundle: true, format: 'iife', write: false, minify: true, charset: 'utf8', alias: { three: path.resolve(S + 'vendor/three.module.min.js') } })).outputFiles[0].text;
const inline = { 'data/satellites.json': JSON.parse(r('data/satellites.json')), 'data/stars.json': JSON.parse(r('data/stars.json')) };
for (const n of ['earth-day', 'earth-night', 'earth-water', 'earth-height']) inline[`assets/${n}.jpg`] = b64(`assets/${n}.jpg`, 'image/jpeg');
for (const f of fs.readdirSync(S + 'models')) inline[`models/${f}`] = r('models/' + f).toString('base64');
const css = r('css/app.css').toString().replace(/url\(\.\.\/(assets\/[^)]+)\)/g, (_, p) => `url(${b64(p, 'font/woff2')})`), safe = s => s.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--');
let h = r('index.html').toString();
const sub = (a, b) => { if (!h.includes(a)) throw new Error('missing ' + a); h = h.replace(a, () => b); };
sub('<link rel="stylesheet" href="css/app.css">', `<style>${css}</style>`); sub('<script type="importmap">{"imports":{"three":"./vendor/three.module.min.js"}}</script>\n', '');
sub('<script type="module" src="src/main.js"></script>', `<script>${safe(r('vendor/xlsx.full.min.js').toString())}</script>\n<script>window.GPZ_INLINE=${safe(JSON.stringify(inline))}</script>\n<script>${safe(js)}</script>`);
fs.mkdirSync('dist', { recursive: true }); fs.writeFileSync('dist/GPZ-Watch-3D.html', h); console.log((h.length / 1048576).toFixed(1) + ' MB');
