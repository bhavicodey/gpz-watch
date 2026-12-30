// Spacecraft geometry, built in code. These are STAND-INS that follow the 19 designs in the
// team's model plan; none is an import of an engineering CAD file. A team .glb can replace any
// of them from the Model view (see inspector.js).
// Local axes: +Y north (solar wings), +Z towards Earth, +X east. Wingspan is about 2 units.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/addons/utils/BufferGeometryUtils.js';

export const DESIGNS = {
  1:  { name: 'Generic box comsat',            ref: 'ARABSAT 6A',        make: box, o: { p: 4, d: 'EW', r: .2 } },
  2:  { name: 'Spinner drum (HS-376 type)',    ref: 'PALAPA B4',         make: spinner, o: {} },
  3:  { name: 'Large spinner (Intelsat VI)',   ref: 'INTELSAT 602',      make: spinner, o: { big: true } },
  4:  { name: 'Weather satellite, one wing',   ref: 'GOES 16',           make: weather, o: {} },
  5:  { name: 'Cylinder body, two flat wings', ref: 'GORIZONT 25',       make: cylinder, o: {} },
  6:  { name: 'Radio satellite, large mesh reflector', ref: 'XM-7',      make: box, o: { p: 5, d: 'mesh', r: .5 } },
  7:  { name: 'Data relay, two boom dishes',   ref: 'TDRS 1',            make: relay, o: {} },
  8:  { name: 'US commercial comsat',          ref: 'GALAXY 18',         make: box, o: { p: 5, d: 'EW2', r: .19 } },
  9:  { name: 'US military, phased array',     ref: 'WGS 10 (USA 291)',  make: box, o: { p: 5, d: 'array', r: .12 } },
  10: { name: 'Large high-power comsat',       ref: 'INTELSAT 29E',      make: box, o: { p: 5, d: 'EW2', r: .22, bus: [.26, .42, .36] } },
  11: { name: 'European TV satellite',         ref: 'ASTRA 2F',          make: box, o: { p: 4, d: 'EW2', r: .2, foil: 0x2b2c30 } },
  12: { name: 'European-built comsat',         ref: 'EUTE 36D',          make: box, o: { p: 4, d: 'EW', r: .23, foil: 0x2b2c30 } },
  13: { name: 'Chinese-built comsat',          ref: 'CHINASAT 6C',       make: box, o: { p: 3, d: 'EW', r: .2, w: .27 } },
  14: { name: 'Indian-built comsat',           ref: 'GSAT 31',           make: box, o: { p: 3, d: 'EW', r: .18, w: .25, top: true } },
  15: { name: 'Modern Russian comsat',         ref: 'EXPRESS AM-6',      make: box, o: { p: 4, d: 'EW2', r: .2, bus: [.2, .46, .26], foil: 0x9fa4a8 } },
  16: { name: 'Japanese comsat',               ref: 'JCSAT 2B',          make: box, o: { p: 5, d: 'EW', r: .19 } },
  17: { name: 'Mobile broadband, steerable dishes', ref: 'INMARSAT 5-F2', make: box, o: { p: 5, d: 'steer', r: .09 } },
  18: { name: 'Spanish comsat',                ref: 'HISPASAT 30W-6',    make: box, o: { p: 5, d: 'EW', r: .21, top: true } },
  19: { name: 'Canadian high-throughput comsat', ref: 'TELSTAR 19V',     make: box, o: { p: 5, d: 'EW2', r: .23, bus: [.27, .4, .34] } },
};
// Models the team made (Meshy AI, December 2026), reduced for the web by tools/shrink_models.mjs.
// `named`: the file name says which satellite it follows. The rest are generic comsats, and which
// design each one stands for is our choice. `up`: the model's own +Y side faces Earth, not +Z.
// `spin`: a drum that spins about its own north-south axis, so its engine points south.
export const TEAM = {
  1: { file: 'arabsat-6a', named: true, mb: 33.6 }, 2: { file: 'palapa-b4', named: true, spin: true, mb: 45.3 }, 4: { file: 'goes-16', named: true, mb: 84.1 },
  5: { file: 'gorizont', named: true, up: true, mb: 74.6 }, 9: { file: 'wgs', named: true, up: true, mb: 70.5 }, 14: { file: 'gsat-31', named: true, up: true, mb: 51.0 },
  15: { file: 'express-am6', named: true, up: true, mb: 47.1 }, 17: { file: 'inmarsat', named: true, up: true, mb: 63.7 }, 19: { file: 'telstar', named: true, up: true, mb: 55.4 },
  8: { file: 'comsat', mb: 61.9 }, 10: { file: 'comms-b', up: true, mb: 71.0 }, 11: { file: 'comms-e', mb: 48.1 }, 12: { file: 'comms-a', mb: 34.3 },
  13: { file: 'comms-c', mb: 38.9 }, 16: { file: 'comms-f', mb: 39.9 }, 18: { file: 'comms-d', mb: 30.9 },
};
export const designOf = n => DESIGNS[n] || DESIGNS[1];

// ---------- materials ----------
function canvas(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return c; }
let M;
function mats() {
  if (M) return M;
  const cells = new THREE.CanvasTexture(canvas(256, 256, (g, w, h) => {
    g.fillStyle = '#0b1636'; g.fillRect(0, 0, w, h);
    const n = 8, s = w / n;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const v = ((x * 7 + y * 13) % 5) / 5;
      g.fillStyle = `rgb(${16 + v * 8},${32 + v * 12},${78 + v * 22})`;
      g.fillRect(x * s + 1.5, y * s + 1.5, s - 3, s - 3);
      g.fillStyle = 'rgba(190,205,230,.28)';
      for (let k = 1; k < 4; k++) g.fillRect(x * s + k * s / 4, y * s + 2, .8, s - 4);
    }
    g.fillStyle = 'rgba(205,215,235,.5)'; for (let y = 0; y <= n; y += 4) g.fillRect(0, y * s - 1, w, 2);
  }));
  cells.colorSpace = THREE.SRGBColorSpace; cells.wrapS = cells.wrapT = THREE.RepeatWrapping; cells.anisotropy = 8;
  // Crinkled foil: random facets as a height map.
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const foil = new THREE.CanvasTexture(canvas(256, 256, (g, w, h) => {
    g.fillStyle = '#808080'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 620; i++) {
      const x = rnd() * w, y = rnd() * h, r = 8 + rnd() * 26, a = rnd() * 6.28, v = 70 + rnd() * 120 | 0;
      const gr = g.createLinearGradient(x, y, x + Math.cos(a) * r, y + Math.sin(a) * r);
      gr.addColorStop(0, `rgba(${v},${v},${v},.65)`); gr.addColorStop(1, `rgba(${v},${v},${v},0)`);
      g.fillStyle = gr; g.beginPath(); g.moveTo(x, y);
      for (let k = 0; k < 3; k++) g.lineTo(x + Math.cos(a + k * .9 - .9) * r, y + Math.sin(a + k * .9 - .9) * r);
      g.fill();
    }
  }));
  foil.wrapS = foil.wrapT = THREE.RepeatWrapping;
  const S = (color, metalness, roughness, x) => new THREE.MeshStandardMaterial({ color, metalness, roughness, ...x });
  M = {
    cells: S(0xffffff, .55, .3, { map: cells }), foilMap: foil,
    gold: S(0xd09a3e, 1, .36, { bumpMap: foil, bumpScale: 1.6 }),
    carbon: S(0x1b1d21, .2, .62), metal: S(0xb9bfc6, 1, .32), dark: S(0x34383e, .8, .42),
    white: S(0xe9ebee, .05, .55), mirror: S(0xcfd8e2, 1, .12), dish: S(0xd7dade, .25, .42, { side: THREE.DoubleSide }),
    mesh: S(0xd8b25c, .9, .35, { side: THREE.DoubleSide, wireframe: true }), glass: S(0x0a0d14, .3, .05),
    nozzle: S(0x5b5148, .9, .38, { side: THREE.DoubleSide }),
  };
  return M;
}
const foilOf = c => { const m = mats(); if (!c) return m.gold; const k = 'foil' + c; return m[k] || (m[k] = new THREE.MeshStandardMaterial({ color: c, metalness: .75, roughness: .4, bumpMap: m.foilMap, bumpScale: 1.4 })); };

// ---------- parts ----------
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const boxG = (w, h, d) => new THREE.BoxGeometry(w, h, d);
function add(parent, geo, mat, p, rot) { const m = new THREE.Mesh(geo, mat); if (p) m.position.set(...p); if (rot) m.rotation.set(...rot); parent.add(m); return m; }
function rod(parent, a, b, r, mat) {
  const d = b.clone().sub(a), m = add(parent, new THREE.CylinderGeometry(r, r, d.length(), 8), mat);
  m.position.copy(a).addScaledVector(d, .5); m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); return m;
}
// A named part: `out` is the direction and distance it moves in the exploded view.
function part(root, name, out, at) { const g = new THREE.Group(); g.name = name; g.userData = { part: name, out: V(...out) }; if (at) g.position.set(...at); g.userData.home = g.position.clone(); root.add(g); return g; }

// Paraboloid opening towards +Z, radius r, depth from focal ratio.
function dish(g, r, mat, deep = .22, seg = 40) {
  const pts = []; for (let i = 0; i <= 10; i++) { const x = r * i / 10; pts.push(new THREE.Vector2(x, deep * r * (x / r) ** 2)); }
  const m = add(g, new THREE.LatheGeometry(pts, seg), mat, null, [Math.PI / 2, 0, 0]);
  add(g, new THREE.TorusGeometry(r, r * .02, 6, seg), mats().metal, [0, 0, deep * r]);
  return m;
}
function feed(g, z, s = 1) { const m = mats(); add(g, new THREE.CylinderGeometry(.018 * s, .008 * s, .05 * s, 14, 1, true), m.nozzle, [0, 0, z], [Math.PI / 2, 0, 0]); }

function wing(root, side, n, w, h, yBus, single) {
  const m = mats(), g = part(root, single ? 'Solar array' : side > 0 ? 'Solar array, north' : 'Solar array, south', [0, side * .34, 0]);
  const y0 = yBus + .1;
  add(g, new THREE.CylinderGeometry(.018, .018, .05, 14), m.dark, [0, side * (yBus + .02), 0]);
  rod(g, V(0, side * (yBus + .03), 0), V(-w * .42, side * y0, 0), .006, m.carbon);
  rod(g, V(0, side * (yBus + .03), 0), V(w * .42, side * y0, 0), .006, m.carbon);
  rod(g, V(-w * .46, side * y0, 0), V(w * .46, side * y0, 0), .006, m.carbon);
  for (let i = 0; i < n; i++) {
    const y = side * (y0 + h * (i + .5) + i * .012);
    add(g, boxG(w, h, .008), m.carbon, [0, y, 0]);
    const f = new THREE.PlaneGeometry(w * .97, h * .96), uv = f.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * 2, uv.getY(k) * 2 * h / w);
    add(g, f, m.cells, [0, y, .0052]);
    if (i) for (const x of [-.36, .36]) add(g, boxG(.02, .018, .014), m.metal, [x * w, side * (y0 + h * i + (i - .5) * .012), 0]);
  }
  g.userData.turn = true; return g;
}
function engine(root, z, s = 1) {
  const m = mats(), g = part(root, 'Apogee engine', [0, 0, -.3]);
  const p = []; for (let i = 0; i <= 8; i++) p.push(new THREE.Vector2(.014 * s + .045 * s * Math.sqrt(i / 8), -.1 * s * i / 8));
  add(g, new THREE.LatheGeometry(p, 24), m.nozzle, [0, 0, z], [Math.PI / 2, 0, 0]);
  add(g, new THREE.CylinderGeometry(.09 * s, .1 * s, .03 * s, 28, 1, true), m.metal, [0, 0, z + .005], [Math.PI / 2, 0, 0]);
}
function thrusters(g, X, Y, Z) { const m = mats(); for (const x of [-1, 1]) for (const y of [-1, 1]) add(g, new THREE.ConeGeometry(.011, .03, 10, 1, true), m.nozzle, [x * X * .86, y * Y * .86, -Z - .012], [Math.PI / 2, 0, 0]); }

// ---------- designs ----------
function box(o) {
  const m = mats(), root = new THREE.Group(), [bw, bh, bd] = o.bus || [.24, .34, .3], X = bw / 2, Y = bh / 2, Z = bd / 2;
  const bus = part(root, 'Spacecraft bus', [0, 0, 0]);
  add(bus, boxG(bw, bh, bd, 1, 1, 1), foilOf(o.foil));
  add(bus, boxG(bw * .9, bh * .02, bd * .88), m.metal, [0, 0, 0]);
  for (const s of [-1, 1]) add(bus, boxG(bw * .86, .012, bd * .86), m.mirror, [0, s * (Y + .005), 0]);
  add(bus, boxG(bw * .3, bh * .22, .012), m.dark, [-X * .4, -Y * .45, -Z - .004]);
  for (const x of [-1, 1]) add(bus, new THREE.CylinderGeometry(.012, .015, .035, 12), m.dark, [x * X * .7, Y * .72, -Z * .5 + (x > 0 ? Z * .2 : 0) - Z * .6], [.6 * x, 0, .5]);
  thrusters(bus, X, Y, Z);
  const pw = o.w || .23, ph = Math.min(.2, .8 / o.p);
  wing(root, 1, o.p, pw, ph, Y); wing(root, -1, o.p, pw, ph, Y);
  engine(root, -Z);
  const deck = part(root, 'Earth deck and feeds', [0, 0, .24]);
  add(deck, boxG(bw * .96, bh * .96, .012), o.foil ? m.white : m.gold, [0, 0, Z + .008]);
  const horns = o.d === 'array' ? [] : [[-.3, .3], [.3, .3], [-.3, -.3], [.3, -.3], [0, 0]];
  for (const [x, y] of horns) { const g = new THREE.Group(); g.position.set(x * bw, y * bh, Z + .01); deck.add(g); feed(g, .03, .9); }
  const omni = add(deck, new THREE.CylinderGeometry(.005, .005, .1, 8), m.metal, [X * .1, Y * .72, Z + .06], [Math.PI / 2, 0, 0]);
  add(deck, new THREE.ConeGeometry(.012, .03, 12), m.white, [omni.position.x, omni.position.y, Z + .12], [Math.PI / 2, 0, 0]);
  if (o.d === 'array') {
    for (const y of [-.24, .24]) {
      add(deck, boxG(bw * .8, bh * .36, .03), m.white, [0, y * bh, Z + .025]);
      for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) add(deck, new THREE.CylinderGeometry(.0085, .0085, .006, 6), m.dark, [(-.33 + i * .132) * bw, y * bh + (-.135 + j * .09) * bh, Z + .043], [Math.PI / 2, 0, 0]);
    }
  }
  const arm = (g, from, to) => { rod(g, from, to, .007, m.carbon); };
  const refl = (name, sx, y, r, out) => {
    const at = [sx * (X + r + .1), y, Z * .35], g = part(root, name, out);
    const d = new THREE.Group(); d.position.set(...at); d.rotation.y = -sx * .38; g.add(d); dish(d, r, m.dish);
    arm(g, V(sx * X, y * .5, -Z * .3), V(at[0] - sx * r * .35, y, at[2] - .02));
    arm(g, V(sx * X, y * .5 - .04, -Z * .3), V(at[0] - sx * r * .35, y - .05, at[2] - .02));
  };
  if (o.d === 'EW') { refl('Reflector, east', 1, 0, o.r, [.3, 0, .05]); refl('Reflector, west', -1, 0, o.r, [-.3, 0, .05]); }
  if (o.d === 'EW2') { const r = o.r * .74; for (const s of [1, -1]) { refl(s > 0 ? 'Reflector, north-east' : 'Reflector, south-east', 1, s * r * 1.03, r, [.3, s * .08, .05]); refl(s > 0 ? 'Reflector, north-west' : 'Reflector, south-west', -1, s * r * 1.03, r, [-.3, s * .08, .05]); } }
  if (o.d === 'array') { refl('Steerable dish, east', 1, 0, o.r, [.28, 0, .05]); refl('Steerable dish, west', -1, 0, o.r, [-.28, 0, .05]); }
  if (o.d === 'steer') {
    const g = part(root, 'Steerable dishes', [0, 0, .42]);
    [[-1, 1], [1, 1], [-1, 0], [1, 0], [-1, -1], [1, -1]].forEach(([x, y], i) => { const d = new THREE.Group(); d.position.set(x * (X + .06), y * .15, Z + .06); d.rotation.set(y * -.18, x * .22, 0); g.add(d); dish(d, o.r, m.dish); feed(d, .09, .5); rod(g, V(x * X * .8, y * .14, Z), d.position.clone().add(V(0, 0, -.005)), .006, m.carbon); });
  }
  if (o.d === 'mesh') {
    const g = part(root, 'Mesh reflector', [.2, 0, .45]), d = new THREE.Group(); d.position.set(.38, 0, Z + .5); d.rotation.set(0, -2.75, 0); g.add(d);
    dish(d, o.r, m.mesh, .16, 56); const back = dish(d, o.r * .995, new THREE.MeshStandardMaterial({ color: 0xc9a352, metalness: .7, roughness: .5, transparent: true, opacity: .28, side: THREE.DoubleSide, depthWrite: false }), .16, 48);
    for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; rod(d, V(0, 0, -.03), V(Math.cos(a) * o.r, Math.sin(a) * o.r, .16 * o.r), .003, m.carbon); }
    rod(g, V(X * .5, 0, Z), V(X + .3, 0, Z + .22), .01, m.carbon); rod(g, V(X + .3, 0, Z + .22), d.position.clone(), .01, m.carbon);
  }
  if (o.top) { const g = part(root, 'Earth-facing dish', [0, 0, .4]), d = new THREE.Group(); d.position.set(0, 0, Z + .09); g.add(d); dish(d, .1, m.dish); feed(d, .1, .7); rod(g, V(0, 0, Z), d.position.clone(), .008, m.carbon); }
  return root;
}
function drum(g, r, h, y, mat, seg = 56) { const c = new THREE.CylinderGeometry(r, r, h, seg, 1, true), uv = c.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * 7, uv.getY(k) * 7 * h / (6.283 * r)); return add(g, c, mat, [0, y, 0]); }
function spinner(o) {
  const m = mats(), root = new THREE.Group(), r = o.big ? .36 : .3, h1 = o.big ? .5 : .4, h2 = o.big ? .5 : .42;
  const up = part(root, 'Solar drum', [0, 0, 0]);
  drum(up, r, h1, .02, m.cells); drum(up, r * .985, .1, .02 + h1 / 2 + .05, m.mirror);
  for (const y of [.02 - h1 / 2, .02 + h1 / 2, .02 + h1 / 2 + .1]) add(up, new THREE.TorusGeometry(r, .006, 8, 56), m.metal, [0, y, 0], [Math.PI / 2, 0, 0]);
  add(up, new THREE.CylinderGeometry(r * .98, r * .98, .012, 56), m.gold, [0, .02 + h1 / 2 + .1, 0]);
  const sk = part(root, 'Telescoping solar skirt', [0, -.34, 0]), y2 = .02 - h1 / 2 - h2 / 2;
  drum(sk, r * 1.045, h2, y2, m.cells); add(sk, new THREE.TorusGeometry(r * 1.045, .007, 8, 56), m.metal, [0, y2 - h2 / 2, 0], [Math.PI / 2, 0, 0]); add(sk, new THREE.TorusGeometry(r * 1.045, .007, 8, 56), m.metal, [0, y2 + h2 / 2, 0], [Math.PI / 2, 0, 0]);
  add(sk, new THREE.CylinderGeometry(r * .92, r * .92, .02, 48), m.gold, [0, y2 - h2 * .3, 0]);
  const en = part(root, 'Apogee engine', [0, -.6, 0]); const p = []; for (let i = 0; i <= 8; i++) p.push(new THREE.Vector2(.02 + .06 * Math.sqrt(i / 8), -.12 * i / 8)); add(en, new THREE.LatheGeometry(p, 24), m.nozzle, [0, y2 - h2 * .3, 0]);
  const y3 = .02 + h1 / 2 + .11, an = part(root, 'De-spun antenna platform', [0, .36, 0]);
  add(an, new THREE.CylinderGeometry(.09, .13, .06, 32), m.dark, [0, y3 + .03, 0]);
  const mast = o.big ? .34 : .28; rod(an, V(0, y3 + .05, -.05), V(0, y3 + mast, -.1), .012, m.carbon);
  const d = new THREE.Group(); d.position.set(0, y3 + mast * .92, -.09); an.add(d); dish(d, o.big ? .32 : .26, m.dish);
  if (o.big) { const d2 = new THREE.Group(); d2.position.set(.3, y3 + .13, -.02); an.add(d2); dish(d2, .13, m.dish); rod(an, V(.08, y3 + .04, 0), V(.3, y3 + .13, -.03), .008, m.carbon); }
  const fa = new THREE.Group(); fa.position.set(0, y3 + .09, .2); an.add(fa); add(fa, boxG(.12, .06, .05), m.gold); for (const x of [-.04, 0, .04]) { const f = new THREE.Group(); f.position.set(x, .02, 0); f.rotation.y = Math.PI; fa.add(f); feed(f, .04, .7); } rod(an, V(0, y3 + .05, .06), V(0, y3 + .08, .2), .01, m.carbon);
  rod(an, V(-.06, y3 + .04, 0), V(-.06, y3 + mast + .3, 0), .005, m.metal);
  root.position.y = 0; const w = new THREE.Group(); root.children.slice().forEach(c => w.add(c)); w.position.y = .06; root.add(w); return root;
}
function weather() {
  const m = mats(), root = new THREE.Group(), bus = part(root, 'Spacecraft bus', [0, 0, 0]);
  add(bus, boxG(.3, .34, .42), m.gold); add(bus, boxG(.31, .06, .3), m.mirror, [0, .1, -.02]); thrusters(bus, .15, .17, .21); engine(root, -.21);
  wing(root, -1, 4, .34, .2, .17, true);
  const e = part(root, 'Earth-pointing sensors', [0, 0, .3]);
  add(e, boxG(.17, .16, .16), m.white, [-.05, .07, .29]); add(e, new THREE.CylinderGeometry(.045, .045, .02, 28), m.glass, [-.05, .07, .375], [Math.PI / 2, 0, 0]); add(e, boxG(.12, .012, .1), m.metal, [-.05, .155, .34]);
  add(e, boxG(.1, .1, .12), m.gold, [.09, -.08, .27]); add(e, new THREE.CylinderGeometry(.028, .028, .015, 24), m.glass, [.09, -.08, .333], [Math.PI / 2, 0, 0]);
  for (const x of [-.1, -.02]) { const f = new THREE.Group(); f.position.set(x, -.1, .22); e.add(f); feed(f, .03, 1.1); }
  const d = part(root, 'Communications dish', [.26, .05, .1]), k = new THREE.Group(); k.position.set(.24, .06, .16); k.rotation.y = -.25; d.add(k); dish(k, .11, m.dish); feed(k, .11, .6); rod(d, V(.15, .06, .05), V(.24, .06, .15), .008, m.carbon);
  const b = part(root, 'Magnetometer boom', [0, .4, 0]);
  rod(b, V(-.08, .17, -.1), V(-.08, .95, -.1), .008, m.carbon); add(b, boxG(.03, .05, .03), m.white, [-.08, .7, -.1]); add(b, boxG(.035, .06, .035), m.white, [-.08, .97, -.1]);
  const s = part(root, 'Solar instruments', [0, -.42, .12]); add(s, boxG(.1, .06, .08), m.dark, [0, -.2, .06]); return root;
}
function cylinder() {
  const m = mats(), root = new THREE.Group(), bus = part(root, 'Pressurised body', [0, 0, 0]);
  add(bus, new THREE.CylinderGeometry(.17, .17, .56, 44), m.metal, [0, 0, 0], [Math.PI / 2, 0, 0]); add(bus, new THREE.CylinderGeometry(.175, .175, .16, 44), m.gold, [0, 0, -.12], [Math.PI / 2, 0, 0]);
  const rad = part(root, 'Radiator band', [0, 0, -.3]); add(rad, new THREE.CylinderGeometry(.215, .215, .15, 44, 1, true), m.white, [0, 0, -.2], [Math.PI / 2, 0, 0]); add(rad, new THREE.TorusGeometry(.215, .006, 6, 44), m.metal, [0, 0, -.125]); add(rad, new THREE.TorusGeometry(.215, .006, 6, 44), m.metal, [0, 0, -.275]);
  engine(root, -.29); wing(root, 1, 2, .42, .32, .17); wing(root, -1, 2, .42, .32, .17);
  const f = part(root, 'Antenna platform', [0, 0, .32]); add(f, boxG(.32, .3, .02), m.gold, [0, 0, .3]);
  for (const [x, y, r] of [[-.16, .12, .13], [.17, .1, .11], [0, -.17, .1], [.2, -.14, .06]]) { const d = new THREE.Group(); d.position.set(x, y, .36); f.add(d); dish(d, r, m.dish); feed(d, r * .85, .7); rod(f, V(x * .6, y * .6, .3), V(x, y, .36), .008, m.carbon); }
  return root;
}
function relay() {
  const m = mats(), root = new THREE.Group(), bus = part(root, 'Spacecraft bus', [0, 0, 0]);
  add(bus, new THREE.CylinderGeometry(.18, .18, .26, 6), m.gold, [0, 0, -.02], [Math.PI / 2, 0, 0]); add(bus, new THREE.CylinderGeometry(.14, .14, .04, 6), m.mirror, [0, 0, .12], [Math.PI / 2, 0, 0]); engine(root, -.15);
  wing(root, 1, 2, .3, .3, .16); wing(root, -1, 2, .3, .3, .16);
  for (const s of [1, -1]) { const g = part(root, s > 0 ? 'Single-access dish, east' : 'Single-access dish, west', [s * .4, 0, .08]), d = new THREE.Group(); d.position.set(s * .6, 0, .14); g.add(d); dish(d, .33, m.mesh, .2, 44); dish(d, .33, new THREE.MeshStandardMaterial({ color: 0xd6b368, metalness: .8, roughness: .4, transparent: true, opacity: .4, side: THREE.DoubleSide, depthWrite: false }), .2); feed(d, .24, 1.2); for (let i = 0; i < 3; i++) { const a = i * 2.094; rod(d, V(Math.cos(a) * .3, Math.sin(a) * .3, .055), V(0, 0, .25), .004, m.carbon); } rod(g, V(s * .16, 0, 0), V(s * .6, 0, .13), .012, m.carbon); }
  const h = part(root, 'Multiple-access helix array', [0, 0, .36]); add(h, boxG(.24, .24, .02), m.white, [0, 0, .16]);
  for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) if ((i + j) % 2 === 0) add(h, new THREE.CylinderGeometry(.009, .012, .12, 10), m.gold, [-.09 + i * .045, -.09 + j * .045, .23], [Math.PI / 2, 0, 0]);
  return root;
}

export function buildModel(design) {
  const d = designOf(design), g = d.make(d.o);
  g.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
  return g;
}

// A generic servicing spacecraft for the concept animation. It carries no maker's markings.
export function buildServicer() {
  const m = mats(), g = new THREE.Group();
  add(g, boxG(.24, .24, .3), foilOf(0x8f979f)); add(g, boxG(.25, .1, .2), m.white); wing(g, 1, 3, .2, .16, .12); wing(g, -1, 3, .2, .16, .12); g.children.forEach(c => c.userData.turn = false);
  add(g, new THREE.CylinderGeometry(.075, .1, .05, 28), m.dark, [0, 0, .17], [Math.PI / 2, 0, 0]);
  rod(g, V(0, 0, .18), V(0, 0, .36), .012, m.metal); add(g, new THREE.ConeGeometry(.022, .05, 16), m.gold, [0, 0, .38], [Math.PI / 2, 0, 0]);
  for (let i = 0; i < 3; i++) { const a = i * 2.094 + .5; rod(g, V(Math.cos(a) * .08, Math.sin(a) * .08, .17), V(Math.cos(a) * .1, Math.sin(a) * .1, .27), .008, m.carbon); }
  return g;
}

// Low-detail merged geometry with baked vertex colours, for the instanced fleet.
const loCache = {};
export function lowDetail(design) {
  if (loCache[design]) return loCache[design];
  const src = buildModel(design), out = [], c = new THREE.Color(); src.updateMatrixWorld(true);
  src.traverse(o => {
    if (!o.isMesh || o.material.wireframe) return;
    o.geometry.computeBoundingSphere(); if (o.geometry.boundingSphere.radius * o.matrixWorld.getMaxScaleOnAxis() < .05) return;
    let g = o.geometry.clone(); g.applyMatrix4(o.matrixWorld);
    if (g.index && g.index.count > 900 && g.type === 'LatheGeometry') { /* dishes stay round enough at any distance the fleet is seen */ }
    c.copy(o.material === mats().cells ? new THREE.Color(0x24428c) : o.material.color);
    const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); if (!g.index) g.setIndex([...Array(n).keys()]); out.push(g);
  });
  return loCache[design] = mergeGeometries(out);
}
