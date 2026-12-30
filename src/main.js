// GPZ Watch 3D: start-up, selection, views and the frame loop. The parts live beside this file:
// data (spreadsheets), fleet (positions, markers, trails), scene (Earth, orbits), camera,
// explorer (search and filters), ui (card and text), inspector (spacecraft), profile (chart), tour.
import { setKnown } from './purposes.js';
import * as THREE from 'three';
import { RoomEnvironment } from '../vendor/addons/environments/RoomEnvironment.js';
import { STATUS, above, devAgreement, parseSheets, workbookSheets, GEO_SMA, DISPOSAL_KM } from './data.js';
import { RAD, G, stretch, earthR, drawR, eq, gmst, sunDir, makeEarth, makeStars, makeOrbits, makeNotes, fatLine, setPoints, setLineRes, drawTo } from './scene.js';
import { Fleet } from './fleet.js';
import { Rig } from './camera.js';
import { makeExplorer } from './explorer.js';
import { DESIGNS, buildServicer } from './models.js';
import { Inspector, detail, ensure, useGLB, turnGLB, dropGLB, restoreGLB, customOf } from './inspector.js';
import { makeProfile } from './profile.js';
import { esc, km, card, REGIONS, modelPanel, method } from './ui.js';
import { makeTour } from './tour.js';

const $ = i => document.getElementById(i), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const inline = window.GPZ_INLINE || {}; // filled in by the single-file build
// The address is a convenience: previews and embedded frames may forbid changing it.
const setAddress = h => { try { history.replaceState(null, '', h); } catch {} };

async function start() {
  let renderer; try { renderer = new THREE.WebGLRenderer({ canvas: $('gl'), antialias: true, powerPreference: 'high-performance' }); } catch { $('boot').firstChild.textContent = 'This browser cannot start WebGL, which the 3D view needs. Try Chrome, Edge, Firefox or Safari with hardware acceleration on.'; return; }
  let done = 0; const step = p => p.then(v => { $('boot').querySelector('b').style.width = ++done / 6 * 100 + '%'; return v; });
  const getJSON = async p => inline[p] ?? (await fetch(p)).json(), getTex = n => new THREE.TextureLoader().loadAsync(inline[`assets/${n}.jpg`] ?? `assets/${n}.jpg`);
  const [list0, stars, day, night, water, height] = await Promise.all([getJSON('data/satellites.json'), getJSON('data/stars.json'), getTex('earth-day'), getTex('earth-night'), getTex('earth-water'), getTex('earth-height')].map(step));
  setKnown(list0.map(s => s.id));
  let list = list0; day.colorSpace = THREE.SRGBColorSpace; for (const t of [day, night, water, height]) { t.anisotropy = 8; t.wrapS = THREE.RepeatWrapping; }
  Object.assign(renderer, { toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.08 }); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const env = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), .04).texture;

  // ---------- scene ----------
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x030406); scene.environment = env; scene.environmentIntensity = .38;
  const camera = new THREE.PerspectiveCamera(32, 1, .05, 4000), root = new THREE.Group(); scene.add(root); // root: everything fixed in space
  const T0 = Date.now(); let t = T0, playing = !calm, rate = 288, earthFrame = false;
  const earth = makeEarth({ day, night, water, height }), sky = makeStars(stars), orbits = makeOrbits(), notes = makeNotes(), fleet = new Fleet(list, T0);
  root.add(earth, sky, orbits.group, fleet.group); scene.add(notes.group);
  const sun = new THREE.DirectionalLight(0xfff4e4, 3.1), fill = new THREE.DirectionalLight(0xbcd0ff, 0); scene.add(sun, sun.target, fill, fill.target);
  const azim = v => Math.atan2(-v.z, v.x), path = fatLine(Array.from({ length: 182 }, (_, i) => eq(G, i)), 0xffffff, 2.2, .95); path.visible = false; root.add(path);
  const focus = new THREE.Group(), dock = new THREE.Group(), servicer = buildServicer(), lane = fatLine([new THREE.Vector3(), new THREE.Vector3(0, 0, -4)], 0xa8d58c, 1.6, .9, { dashed: true, dashSize: .12, gapSize: .1 }); dock.add(servicer, lane); focus.add(dock); root.add(focus);
  const cloud = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 24), new THREE.MeshBasicMaterial({ color: 0xea5a4a, wireframe: true, transparent: true, opacity: .07, depthWrite: false })); focus.add(cloud);
  const beams = [[-155, 20], [-105, 34], [-70, -30], [-18, 28], [20, -33], [70, 13], [115, -31], [150, 36]].map(([lo, la]) => { const l = fatLine([new THREE.Vector3(), new THREE.Vector3(1, 0, 0)], 0xea5a4a, 1.3, .7, { dashed: true, dashSize: .9, gapSize: .7 }); l.userData.st = [lo * RAD, la * RAD]; root.add(l); return l; });

  // ---------- state ----------
  let view = 'globe', sel = null, model = null, branch = null, demo = null, tab = 'sum', pathT = 0, region = null, lit = null, hot = null, noteA = 0, lastTouch = performance.now(), dev = devAgreement(list), match = () => true;
  const layers = { geo: true, zone: true, grave: true, trails: true, names: false }, vis = { geo: 0, zone: 0, grave: 0, dim: 0, cut: 0 }, show = { geo: 1, zone: .8, grave: 1, dim: 1, cut: 1 }; let spot = { geo: 24, grv: -14 }, intro = calm ? 1 : 0, sGoal = 1;
  const area = () => { const W = innerWidth, H = innerHeight, tour = document.body.classList.contains('tour'), m = W < 760, side = !tour && ((sel && !demo && view !== 'model') || view === 'model'); return { W, H, l: 0, r: side && !m ? 356 : 0, t: tour ? 0 : view === 'model' && m ? 190 : 50, b: tour ? H * (m ? .34 : .2) : side && m ? H * .5 : view === 'model' ? 10 : m ? 130 : 84 }; };
  const rig = new Rig(camera, $('gl'), root, area, calm), insp = new Inspector($('gl'), env), profile = makeProfile($('profile'), s => select(s.id), hover);
  const sunBase = () => azim(sunDir(t).applyQuaternion(root.quaternion)) - 48 * RAD; rig.base = sunBase(); notes.at.dim = 58 * RAD; notes.at.cut = -62 * RAD;
  const HOME = { az: 0, el: 27, z: 1 };

  // ---------- selection ----------
  const OFFS = { base: [6.6, 2.5, .55], service: [2.6, 6.6, 2], debris: [19, 6, 3.2] };
  // View from the sunlit side, far enough back for the free part of the window.
  const lift = (x, o) => { const a = area(), m = Math.max(1, .66 / ((a.H - a.t - a.b) / a.H), .8 / ((a.W - a.l - a.r) / a.H)), e = eq(1, fleet.angle(x, t) + Math.PI / 2); return [o[0] * m, o[1] * m * (e.dot(sunDir(t)) >= 0 ? 1 : -1), o[2] * m]; };
  function setModel(x) {
    if (model) focus.remove(model); model = null; if (!x) return; const dn = x.s.design || 1;
    ensure(dn).then(isNew => { if (isNew) { if (sel === x) setModel(x); if (insp.design === dn) { insp.show(dn); if (view === 'model') craft(); } } });
    model = detail(dn); model.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = false; }); model.userData.pop = calm ? 1 : 0; focus.add(model);
  }
  function select(id, o = {}) {
    const x = id == null ? null : fleet.byId.get(id); if (id != null && !x) return; if (view === 'model') setView('globe'); lastTouch = performance.now(); setRegion(null);
    const had = !!sel; sel = x; demo = o.demo || null; branch = o.branch || demo; pathT = 0; if (!o.keepTab) tab = o.branch ? 'why' : 'sum'; fleet.pick(x, t); setModel(x); path.visible = !!x && !demo; explorer.current(id); explorer.open(false); pop(null);
    document.body.classList.toggle('picked', !!x); $('card').hidden = !x || !!demo; profile.select(x ? id : null);
    if (x) { fleet.place(x, t, x.pos); path.material.color.set(STATUS[fleet.key(x.s)].color); drawCard(); rig.go({ x, off: lift(x, o.off || OFFS[branch || 'base']) }, o.ms ?? 2300); }
    else if (!o.stay && (had || o.home)) { rig.base = sunBase(); rig.go(HOME, o.ms ?? 2200); }
    if (!tour.on) setAddress(x ? '#norad-' + id : '#');
  }
  function drawCard(keep) { const b = $('cbody'), y = b.scrollTop; b.innerHTML = card(sel.s, sel, fleet, { tab, branch, dev }); b.scrollTop = keep ? y : 0; }
  $('card').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.tab) { tab = d.tab; if (tab !== 'why' && branch) { branch = null; rig.go({ x: sel, off: lift(sel, OFFS.base) }, 1500); } drawCard(); $('card').querySelector(`[data-tab=${d.tab}]`).focus({ preventScroll: true }); }
    else if (d.branch) { branch = branch === d.branch ? null : d.branch; pathT = 0; drawCard(true); $('card').querySelector(`[data-branch=${d.branch}]`).focus({ preventScroll: true }); rig.go({ x: sel, off: lift(sel, OFFS[branch || 'base']) }, 1700); }
    else if (d.act === 'close') select(null); else if (d.act === 'inspect') setView('model');
  });

  // ---------- views, panels and layers ----------
  function setView(v) {
    const was = view; if (v === was) return; view = v; document.body.dataset.view = v; $('section').hidden = v !== 'section'; $('inspect').hidden = $('craft').hidden = v !== 'model'; $('card').hidden = v === 'model' || !sel || !!demo;
    rig.active = v === 'globe'; insp.controls.enabled = v === 'model'; labels.replaceChildren(); cache.clear(); setRegion(null); pop(null); explorer.open(false);
    if (v === 'section') { if (!sel && !tour.on) { rig.base = rig.azimuth; rig.go({ az: 0, el: 3, z: .8 }, 1600); } requestAnimationFrame(() => profile.size(true)); }
    if (v === 'model') { insp.show(sel?.s.design || insp.design || 10); insp.ex = 0; $('explode').value = 0; $('design').value = insp.design; insp.home(); craft(); ensure(insp.design).then(n => { if (n) { insp.show(insp.design); if (view === 'model') craft(); } }); }
    if (was === 'section' && v === 'globe' && !sel && !tour.on) rig.go(HOME, 1600); resize();
  }
  $('bSection').onclick = () => setView('section'); $('bBack').onclick = () => setView('globe');
  function craft() { $('craft').innerHTML = modelPanel(insp); const u = list.filter(s => (s.design || 1) === insp.design); $('users').textContent = `${u.length} in the plan: ${u.slice(0, 14).map(s => s.name).join(', ')}${u.length > 14 ? ` and ${u.length - 14} more` : ''}.`; }
  $('craft').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.act === 'back') setView('globe'); else if (b.dataset.turn) turnGLB(insp.design, +b.dataset.turn).then(() => { insp.show(insp.design); if (sel) setModel(sel); }); else if (b.dataset.act === 'unglb') dropGLB(insp.design).then(() => { insp.show(insp.design); craft(); if (sel) setModel(sel); }); });
  async function glb(f) { const say = m => { const e = $('glbMsg'); if (e) e.textContent = m; }; say('Reading ' + f.name); try { const kept = await useGLB(insp.design, f); insp.show(insp.design); if (sel) setModel(sel); craft(); say(kept ? 'Saved on this device.' : 'Loaded for this visit; this browser would not store it.'); } catch (e) { say(`Could not read that file as .glb (${e.message}).`); } }
  $('craft').addEventListener('change', e => { if (e.target.id === 'glb' && e.target.files[0]) glb(e.target.files[0]); });
  $('design').innerHTML = Object.entries(DESIGNS).map(([k, d]) => `<option value="${k}">${esc(d.name)}</option>`).join(''); $('design').onchange = e => { const d = +e.target.value; insp.show(d); craft(); ensure(d).then(n => { if (n && insp.design === d) { insp.show(d); if (view === 'model') craft(); } }); };
  $('explode').oninput = e => { insp.ex = +e.target.value; };

  function pop(id) { $('menu').hidden = id !== 'menu'; $('bMenu').setAttribute('aria-expanded', id === 'menu'); if (id) explorer.open(false); }
  $('bMenu').onclick = () => pop($('menu').hidden ? 'menu' : null); $('bFind').onclick = () => { const on = $('explorer').hidden; pop(null); if (on && view === 'model') setView('globe'); explorer.open(on); };
  const box = (id, fn) => { $(id).onchange = e => fn(e.target.checked); }; box('lNames', v => layers.names = v);
  const setPlay = p => { playing = p; };
  const setTrue = on => { sGoal = on ? 0 : 1; $('lTrue').checked = on; $('scale').textContent = on ? 'True scale' : 'Not to scale'; }; box('lTrue', setTrue); setTrue(false);
  $('bHome').onclick = () => { if (sel) return select(null); setRegion(null); rig.base = sunBase(); rig.go(HOME); };
  function setRegion(r) { region = r === region ? null : r; $('info').hidden = !region; if (region) { const [h, p] = REGIONS[region]; $('info').innerHTML = `<h2>${h}</h2><p>${p}</p><button type="button">Close</button>`; $('info').querySelector('button').onclick = () => setRegion(null); } }

  const explorer = makeExplorer({ getList: () => list, fleet, onSelect: id => { explorer.clearText(); select(id); }, onHover: id => hot = id, onChange: (m, l) => { match = m; lit = l; profile.set(list, s => fleet.key(s), m); if (sel) path.material.color.set(STATUS[fleet.key(sel.s)].color); } });
  const summary = () => { $('sum').innerHTML = `<b>${list.length} satellites loaded.</b> ${list.filter(s => s.plan === 'noncompliant').length} look undisposed.`; const n = fleet.items.filter(x => x.src === 'placeholder').length; $('open').textContent = n ? `Open marks (${n}): position not recorded` : ''; };

  // ---------- pointing at things ----------
  const V1 = new THREE.Vector3(), scr = v => { V1.copy(v).project(camera); return [(V1.x + 1) / 2 * innerWidth, (1 - V1.y) / 2 * innerHeight, V1.z]; }, ow = v => v.clone().applyQuaternion(root.quaternion);
  const behindEarth = p => { const o = camera.position, d = p.clone().sub(o), L = d.length(); d.divideScalar(L); const b = o.dot(d), D = b * b - o.lengthSq() + earthR() ** 2; return D > 0 && -b - Math.sqrt(D) > 0 && -b - Math.sqrt(D) < L; };
  const nearest = (x, y, r = 14) => { let best = null, m = r * r; for (const i of fleet.items) { if (!i.on || i === sel) continue; const [a, b, z] = scr(ow(i.pos)); if (z > 1) continue; const d = (a - x) ** 2 + (b - y) ** 2 - (i.k === 'active' ? 0 : 30); if (d < m && !behindEarth(ow(i.pos))) { m = d; best = i; } } return best; };
  function hover(s, x, y) { const h = $('tip'); if (!s) { h.classList.remove('on'); return; } h.innerHTML = `${esc(s.name)}<small>${STATUS[fleet.key(s)].label}, ${km(above(s))} from GEO</small>`; h.style.left = Math.min(innerWidth - 230, x + 14) + 'px'; h.style.top = Math.max(8, y - 52) + 'px'; h.classList.add('on'); }
  let down = null; const touch = () => { lastTouch = performance.now(); }; for (const e of ['pointerdown', 'wheel', 'keydown']) addEventListener(e, touch, { passive: true });
  $('gl').addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; if (tour.on) tour.hold(); });
  $('gl').addEventListener('pointermove', e => { if (view !== 'globe' || tour.on || e.buttons || e.pointerType === 'touch') { hot = null; return hover(null); } const i = nearest(e.clientX, e.clientY); hot = i ? i.s.id : null; hover(i?.s, e.clientX, e.clientY); $('gl').style.cursor = i ? 'pointer' : ''; });
  $('gl').addEventListener('pointerleave', () => { hot = null; hover(null); });
  $('gl').addEventListener('pointerup', e => { if (view !== 'globe' || tour.on || !down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5) return; const i = nearest(e.clientX, e.clientY, e.pointerType === 'touch' ? 24 : 14); hover(null); if (i) select(i.s.id); else if (!$('explorer').hidden || !$('menu').hidden) { explorer.open(false); pop(null); } else if (region) setRegion(null); else if (sel) select(null); });
  addEventListener('keydown', e => { if (tour.on || document.querySelector('dialog[open]')) return; if (e.key === '/' && !e.target.matches('input,textarea,select')) { e.preventDefault(); if (view === 'model') setView('globe'); explorer.open(true); } if (e.key !== 'Escape') return; if (!$('explorer').hidden) { explorer.open(false); $('bFind').focus(); } else if (!$('menu').hidden) { pop(null); $('bMenu').focus(); } else if (view !== 'globe') setView('globe'); else if (region) setRegion(null); else if (sel) select(null); });
  $('gl').addEventListener('keydown', e => { const d = { ArrowLeft: [-.08, 0], ArrowRight: [.08, 0], ArrowUp: [0, -.06], ArrowDown: [0, .06], '+': [0, 0, .9], '=': [0, 0, .9], '-': [0, 0, 1.11] }[e.key]; if (!d || tour.on || rig.k < 1) return; e.preventDefault(); const c = view === 'model' ? insp.camera : camera, g = (view === 'model' ? insp : rig).controls.target, s = new THREE.Spherical().setFromVector3(c.position.clone().sub(g)); s.theta += d[0]; s.phi = Math.max(.05, Math.min(3.09, s.phi + d[1])); s.radius *= d[2] || 1; c.position.setFromSpherical(s).add(g); });

  // ---------- labels ----------
  const labels = $('labels'), cache = new Map(), mk = (tag, cls) => { const e = document.createElement(tag); e.className = cls; return e; }, br = mk('div', 'br'); let frameNo = 0, boxes = [];
  const lead = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); lead.setAttribute('class', 'lead'); lead.innerHTML = '<path/>';
  function label(id, cls, html, p, o = {}) { // p: world position. o.go: region it opens. o.soft: gives way to other labels
    let e = cache.get(id); if (!e) { e = mk(o.go ? 'button' : 'div', 'lb ' + cls); if (o.go) { e.type = 'button'; e.title = 'What is this?'; e.onclick = () => setRegion(o.go); } e.innerHTML = e._h = html; labels.append(e); cache.set(id, e); e._w = e.offsetWidth; } else if (e._h !== html) { e.innerHTML = e._h = html; e._w = e.offsetWidth; } e._on = frameNo;
    const [x, y, z] = scr(p), a = area(), w = e._w, h = html.includes('<small') ? 38 : 18, hid = z > 1 || o.off || behindEarth(p) || x < 4 || x > a.W - a.r - 4 || y < a.t || y > a.H - a.b; let dx = o.dx ?? 10; if (x + dx + w > a.W - a.r - 8) dx = -w - Math.abs(dx); if (x + dx < 8) dx = 8 - x;
    const b = [x + dx, Math.min(y + (o.dy ?? -9), a.H - a.b - h + 14), w, h], clash = o.soft && boxes.some(c => b[0] < c[0] + c[2] + 5 && b[0] + b[2] + 5 > c[0] && b[1] < c[1] + c[3] && b[1] + b[3] > c[1]); if (!hid && !clash) boxes.push(b); const op = hid || clash ? 0 : 1; e.style.opacity = op; e.style.pointerEvents = op ? '' : 'none'; e.style.transform = `translate(${b[0]}px,${b[1]}px)`;
  }
  function partLabels() {
    const a = area(), cx = (a.W - a.r) / 2, half = Math.min(300, (a.W - a.r) / 2 - 12), lines = [];
    if (insp.parts?.length) {
      const P = insp.parts.map(p => { V1.copy(p.userData.mid); p.localToWorld(V1).project(insp.camera); return { p, x: (V1.x + 1) / 2 * innerWidth, y: (1 - V1.y) / 2 * innerHeight }; }).sort((q, w) => q.x - w.x || q.p.id - w.p.id), cut = Math.ceil(P.length / 2);
      [P.slice(0, cut), P.slice(cut)].forEach((side, k) => { side.sort((q, w) => q.y - w.y); let y = 0; const st = Math.min(30, (a.H - a.t - a.b - 50) / side.length); side.forEach((q, n) => { y = Math.max(n ? y + st : a.t + (k || innerWidth > 1500 || innerWidth < 760 ? 24 : 160), Math.min(q.y, a.H - a.b - 14 - (side.length - n) * st)); const u = q.p.userData; q.ly = u.ly = u.ly == null ? y : u.ly + (y - u.ly) * .12; q.k = k; }); });
      for (const q of P) { const id = 'p' + q.p.id; let e = cache.get(id); if (!e) { e = mk('div', 'lb'); e.textContent = q.p.userData.part; labels.append(e); cache.set(id, e); e._w = e.offsetWidth; } e._on = frameNo; const lx = q.k ? Math.min(cx + half, a.W - a.r - e._w - 10) : Math.max(cx - half - e._w, 10), jx = q.k ? lx - 6 : lx + e._w + 6; e.style.transform = `translate(${lx}px,${q.ly - 9}px)`; lines.push(`M${jx} ${q.ly}L${jx + (q.k ? -22 : 22)} ${q.ly}L${q.x} ${q.y}`); }
    }
    if (!lead.parentNode) labels.prepend(lead); lead.firstChild.setAttribute('d', lines.join(''));
  }
  function drawLabels() {
    frameNo++; boxes = [];
    if (view === 'model') partLabels();
    else if (view === 'globe') {
      const m = innerWidth < 760, far = !sel || (tour.on && rig.pose.off?.[0] > 24), A = noteA, ready = intro > .7;
      if (far && ready) {
        label('alt', '', `35,786 km${m ? '' : '<small>above Earth’s surface at the equator</small>'}`, notes.pos.alt().applyAxisAngle(new THREE.Vector3(0, 1, 0), A), { off: vis.dim < .4 || !!sel, dx: 6, dy: 8, soft: m });
        label('zone', 'v', `Geostationary Protected Zone${m ? '' : '<small>±200 km in height, ±15° in latitude</small>'}`, notes.pos.cut().applyAxisAngle(new THREE.Vector3(0, 1, 0), A), { go: 'zone', off: vis.cut < .3 || !!sel, dx: m ? -20 : -40, dy: m ? -26 : -46 });
        label('geo', 'g', 'GEO', eq(G, A + spot.geo * RAD), { go: 'geo', off: vis.geo < .4 || !!sel, dx: 0, dy: spot.geo > 90 ? 16 : -30 });
        label('grv', 'c', `Graveyard orbit${m ? '' : `<small>at least ${DISPOSAL_KM} km above GEO</small>`}`, eq(drawR(GEO_SMA + DISPOSAL_KM + 260), A + spot.grv * RAD), { go: 'grave', off: vis.grave < .4 || !!sel, dx: -40, dy: spot.grv > 90 ? -50 : 14 });
      }
      if (sel && !demo) {
        const p = ow(sel.pos), px = Math.max(30, Math.min(460, 2.5 / camera.position.distanceTo(p) / Math.tan(16 * RAD) * innerHeight / 2 * 1.2)), [x, y] = scr(p); br.style.setProperty('--b', px + 'px'); br.style.setProperty('--c', STATUS[fleet.key(sel.s)].color); br.style.transform = `translate(${x - px / 2}px,${y - px / 2}px)`; br.style.opacity = px > 330 ? .25 : .8; if (!br.parentNode) labels.append(br); br._on = frameNo;
        if (tour.on || innerWidth < 760) label('sel', '', `${esc(sel.s.name)}<small>${sel.src === 'placeholder' ? 'Placeholder position' : sel.src === 'tle' ? 'Computed position' : 'Recorded longitude'}</small>`, p, { dx: -30, dy: px / 2 + 10 });
      }
      if (branch === 'service') label('svc', '', 'Servicing spacecraft<small>Concept, not to scale</small>', servicer.getWorldPosition(new THREE.Vector3()), { dx: 8, dy: 40, off: rig.k < .9 });
      if (branch === 'debris') label('trk', '', 'Tracking from the ground<small>Illustrative</small>', ow(sel.pos).multiplyScalar(.6), { dx: 14, off: rig.k < .9 });
      if (layers.names && !tour.on && ready) { let n = 0; for (const x of byRank) { if (!x.on || x === sel) continue; if (++n > 130) break; label('n' + x.s.id, 'n', esc(x.s.name), ow(x.pos), { soft: true, dx: 10, dy: -9 }); } }
    }
    for (const [k, e] of cache) if (e._on !== frameNo) { e.remove(); cache.delete(k); } if (br._on !== frameNo) br.remove(); if (view !== 'model') lead.remove();
  }
  let byRank = []; const rank = () => { const r = { noncompliant: 0, ambiguous: 1, compliant: 2, unverified: 3, active: 4 }; byRank = [...fleet.items].sort((a, b) => r[a.k] - r[b.k]); };

  // ---------- presentation ----------
  let keep = null;
  const tour = makeTour({
    enter() { keep = { rate, playing, frame: earthFrame, mode: fleet.mode }; select(null, { stay: true }); setView('globe'); fleet.mode = 'plan'; fleet.paint(); explorer.clear(); rate = 480; earthFrame = false; if (!calm) setPlay(true); rig.base = sunBase(); },
    leave() { rate = keep.rate; setPlay(keep.playing); earthFrame = keep.frame; fleet.mode = keep.mode; fleet.paint(); explorer.refresh(); Object.assign(show, { geo: 1, zone: .8, grave: 1, dim: 1, cut: 1 }); spot = { geo: 24, grv: -14 }; setTrue(false); setView('globe'); select(null, { home: true }); },
    reset(tr) { setTrue(tr); setView('globe'); }, show({ at, ...v }) { Object.assign(show, v); spot = { geo: 24, grv: -14, ...at }; }, scale() { setTrue(true); },
    free(az, el, z) { select(null, { stay: true }); rig.go({ az, el, z }, 3200); }, pick(id, o) { select(id, { ...o, ms: 3400 }); }, demo(b) { select(43562, { demo: b, ms: 3400 }); }, section() { select(null, { stay: true }); rig.go({ az: 0, el: 60, z: 1.6 }, 1500); setView('section'); },
  });
  $('bTour').onclick = () => tour.start(); $('bMethod').onclick = () => { pop(null); $('dMethod').innerHTML = method(list); $('dMethod').showModal(); };

  // ---------- loading spreadsheets and elements ----------
  const xlsx = () => window.XLSX ? Promise.resolve(window.XLSX) : new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'vendor/xlsx.full.min.js'; s.onload = () => ok(window.XLSX); s.onerror = () => no(new Error('the spreadsheet reader did not load')); document.head.append(s); });
  const replay = () => { if (!calm) fleet.marks.material.uniforms.app.value = 0; };
  function useElements(text) { const r = fleet.loadElements(text); if (!r.read) throw new Error('no orbital elements were found in it'); explorer.refresh(); summary(); rank(); if (sel) { fleet.pick(sel, t); drawCard(true); } replay(); return `${r.read} element sets read. ${fleet.items.filter(x => x.rec).length} of ${list.length} satellites now use computed positions.`; }
  function useRows(rows) {
    const good = rows.filter(s => s.fin != null && s.plan); if (!good.length) throw new Error('no satellite rows were found. It needs NORAD, Satellite, plan_label (baseline) and Final SMA (km) columns');
    const m = new Map(list.map(s => [s.id, s])); let add = 0, up = 0; for (const s of good) { const o = m.get(s.id); s.inc ??= 0; if (o) { up++; m.set(s.id, { ...s, raw: { ...o.raw, ...s.raw }, design: s.design ?? o.design, designNote: s.designNote ?? o.designNote, evidence: s.evidence ?? o.evidence, gcat: s.gcat ?? o.gcat, split: s.split ?? o.split }); } else { add++; m.set(s.id, s); } }
    select(null); list = [...m.values()]; dev = devAgreement(list); fleet.setList(list); explorer.options(); explorer.refresh(); summary(); rank(); replay(); return `${good.length} satellites read: ${add} added, ${up} replaced.${rows.length > good.length ? ` ${rows.length - good.length} rows skipped because they had no orbit height or rating.` : ''}`;
  }
  async function load(f) {
    const m = $('loadMsg'); m.textContent = `Reading ${f.name}`; try {
      if (/\.xlsx?$/i.test(f.name)) { const X = await xlsx(); m.textContent = useRows(parseSheets(workbookSheets(X, X.read(await f.arrayBuffer())))); }
      else { const s = await f.text(); if (/NORAD_CAT_ID|^1 [\dA-Z ]{5}/m.test(s)) m.textContent = useElements(s); else { const X = await xlsx(); m.textContent = useRows(parseSheets(workbookSheets(X, X.read(s, { type: 'string' })))); } }
    } catch (e) { m.textContent = `Could not use ${f.name}: ${e.message}.`; }
  }
  $('bLoad').onclick = () => { pop(null); $('dLoad').showModal(); }; $('file').onchange = e => { if (e.target.files[0]) load(e.target.files[0]); e.target.value = ''; };
  $('bPaste').onclick = () => { try { $('loadMsg').textContent = useElements($('paste').value); } catch (e) { $('loadMsg').textContent = `Could not use that text: ${e.message}.`; } };
  addEventListener('dragover', e => { e.preventDefault(); $('drop').classList.add('on'); }); addEventListener('dragleave', () => $('drop').classList.remove('on'));
  addEventListener('drop', e => { e.preventDefault(); $('drop').classList.remove('on'); const f = e.dataTransfer.files[0]; if (!f) return; if (/\.glb$/i.test(f.name)) { if (view !== 'model') setView('model'); glb(f); } else { if (!$('dLoad').open) $('dLoad').showModal(); load(f); } });

  // ---------- frame loop ----------
  function resize() {
    const W = innerWidth, H = innerHeight, dpr = Math.min(devicePixelRatio || 1, W < 760 ? 1.75 : 2); renderer.setPixelRatio(dpr); renderer.setSize(W, H, false); setLineRes(W, H); fleet.marks.material.uniforms.k.value = W < 760 ? .66 : 1; fleet.marks.material.uniforms.dpr.value = sky.material.uniforms.dpr.value = dpr;
    const a = area(); insp.fit0 = Math.min(1, (H - a.t - a.b) / H * 1.06, (W - a.r) / H * .95); if (view === 'globe' && rig.pose && !rig.pose.x && rig.k === 1 && performance.now() - lastTouch > 3e5) rig.go(rig.pose, 0);
  }
  addEventListener('resize', () => { resize(); if (!sel && view === 'globe') { rig.base = rig.azimuth; rig.go(rig.pose, 0); } });
  const wv = new THREE.Vector3(), wq = new THREE.Quaternion(), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)); let prev = performance.now(); noteA = rig.base;
  function animatePathway(dt, now) {
    const sv = branch === 'service', db = branch === 'debris'; pathT += rig.k > .85 ? dt : 0; servicer.visible = lane.visible = sv; cloud.visible = db;
    if (sv) {
      const c = (calm ? 6.5 : pathT) % 13, e = Math.min(1, c / 8), q = 1 - (1 - e) ** 2.4, drum = [2, 3].includes(sel.s.design) && !customOf(sel.s.design), stop = model?.userData.aft != null ? model.userData.aft * .95 - .3 : drum ? -.95 : -.62, z = -4.4 + (4.4 + stop) * q;
      dock.rotation.x = drum ? -Math.PI / 2 : 0; servicer.position.set(.5 * (1 - q), .25 * (1 - q), z); servicer.scale.setScalar(.95 * Math.max(.001, c > 12 ? 13 - c : Math.min(1, c * 2))); setPoints(lane, [new THREE.Vector3(0, 0, -.35), new THREE.Vector3(.5 * (1 - q), .25 * (1 - q), Math.min(-.36, z + .35))]); lane.visible = z < stop - .33;
    }
    for (const l of beams) { l.visible = false; if (!db) continue; const a = gmst(t) + l.userData.st[0], b = l.userData.st[1], R = earthR() * 1.003, P = eq(R * Math.cos(b), a, R * Math.sin(b)); l.visible = P.clone().normalize().dot(sel.pos.clone().sub(P).normalize()) > .1; if (l.visible) { setPoints(l, [P, sel.pos.clone().multiplyScalar(.985)]); l.material.dashOffset = -now / 1000 * 2.4; } }
    if (db) { const g = calm ? .5 : .5 + .5 * Math.cos(Math.min(pathT, 9) / 9 * Math.PI); cloud.scale.set(1.9 + 3.6 * g, 1.1 + .7 * g, 1.1 + .7 * g); }
  }
  function tick(now) {
    requestAnimationFrame(tick); const dt = Math.min(.1, (now - prev) / 1000); prev = now; tour.tick(dt); rig.project([camera, insp.camera], dt);
    if (view === 'model') { insp.fit = insp.fit0; insp.lean = 0; insp.spin = !calm; insp.controls.enabled = true; insp.update(dt); insp.camera.updateMatrixWorld(); renderer.render(insp.scene, insp.camera); drawLabels(); return; }
    if (playing) { t += dt * 1000 * rate; if (earthFrame) root.rotation.y -= 7.2921159e-5 * dt * rate; } root.updateMatrixWorld();
    // opening: orbits draw themselves, then satellites arrive and take their colours
    if (intro < 1) { intro = Math.min(1, intro + dt / 3.2); const e = 1 - (1 - intro) ** 3; drawTo(orbits.geo, e); orbits.zone.forEach(l => drawTo(l, Math.max(0, e * 1.3 - .3))); drawTo(orbits.grave, Math.max(0, e * 1.6 - .6)); }
    const M = fleet.marks.material.uniforms; M.app.value = calm ? 2 : Math.min(2, M.app.value + (intro > .3 ? dt * .42 : 0)); M.t.value = calm ? .4 : now / 1000;
    const L = { geo: layers.geo, zone: layers.zone, grave: layers.grave, dim: layers.geo, cut: layers.zone }, own = { geo: 'geo', dim: 'geo', zone: 'zone', cut: 'zone', grave: 'grave' };
    for (const k in vis) { const g = (tour.on || L[k] ? show[k] : 0) * (region ? (own[k] === region ? 1.9 : .25) : 1); vis[k] += (g - vis[k]) * Math.min(1, dt * 3); }
    const close = sel && rig.pose?.x && rig.pose.off[0] < 12 ? .5 : 1; orbits.geo.material.opacity = Math.min(1, (sel ? .7 : .34) * vis.geo); orbits.glow.material.uniforms.op.value = vis.geo * intro * (close < 1 ? .15 : 1); orbits.glow.material.uniforms.t.value = calm ? 0 : now / 1000;
    orbits.zone.forEach(l => l.material.opacity = Math.min(1, l.userData.base * .8 * vis.zone * close)); orbits.shells.forEach(s => s.material.uniforms.op.value = vis.zone * intro * .5 * close); orbits.grave.material.opacity = Math.min(1, .8 * vis.grave); orbits.band.material.uniforms.op.value = vis.grave * intro * 1.15;
    const nv = sel ? 0 : intro; notes.dim.forEach(l => { l.material.opacity = Math.min(1, .75 * vis.dim * nv); l.visible = vis.dim * nv > .02; }); notes.cut[0].material.opacity = Math.min(1, vis.cut * nv * .8); notes.cut[1].material.opacity = Math.min(.5, .16 * vis.cut * nv); notes.cut.forEach(l => l.visible = vis.cut * nv > .02);
    if (stretch.s !== sGoal) { const d = sGoal - stretch.s; stretch.set(calm || Math.abs(d) < .002 ? sGoal : stretch.s + d * Math.min(1, dt * 2.6)); orbits.update(); notes.update(); } earth.scale.setScalar(stretch.e);
    earth.rotation.y = gmst(t); const sd = sunDir(t).applyQuaternion(root.quaternion); earth.userData.sun.value.copy(sd); sun.position.copy(sd).multiplyScalar(200);
    const dist = camera.position.distanceTo(rig.controls.target), glowing = hot != null ? new Set([...(lit || []), hot]) : lit;
    fleet.update(t, dt, { hide: sel, near: Math.max(4, dist), zoom: sel ? 1 : Math.min(1, Math.max(0, (78 - dist) / 34)), trails: layers.trails || tour.on ? (sel ? .45 : 1) : 0, lit: glowing });
    rig.update(dt, view === 'globe' && !sel && !tour.on && !calm && playing && now - lastTouch > 7000); camera.updateMatrixWorld(); noteA += wrap(rig.azimuth - noteA) * (calm ? 1 : Math.min(1, dt * 3)); notes.group.rotation.y = noteA;
    if (sel) {
      focus.position.copy(sel.pos); focus.lookAt(root.position); if (model) { wv.copy(sunDir(t)).applyQuaternion(wq.copy(focus.quaternion).invert()); const a = Math.atan2(wv.x, wv.z); model.traverse(o => { if (o.userData.turn) o.rotation.y = a; }); model.userData.pop = Math.min(1, model.userData.pop + dt * 1.6); model.scale.setScalar(.95 * (1 - (1 - model.userData.pop) ** 3) + 1e-4); }
      fill.position.copy(camera.position); fill.target.position.copy(rig.controls.target); fill.intensity += (1.15 - fill.intensity) * Math.min(1, dt * 3);
      if (path.visible) { const P = fleet.orbitOf(sel, t); path.userData.p = Math.min(1, (path.userData.p || 0) + dt / 2.4); if (P) { setPoints(path, P); path.geometry.instanceCount = Math.max(1, Math.round((P.length - 1) * (calm ? 1 : path.userData.p))); } }
      animatePathway(dt, now);
    } else { path.userData.p = 0; fill.intensity = Math.max(0, fill.intensity - dt * 2); servicer.visible = lane.visible = cloud.visible = false; beams.forEach(l => l.visible = false); }
    scene.updateMatrixWorld(); renderer.render(scene, camera); drawLabels();
    const away = !!sel || view === 'globe' && rig.k === 1 && Math.abs(dist / rig.fit() - 1) > .12; if ($('bHome').hidden === away) $('bHome').hidden = !away;
  }
  const route = () => { const m = /^#norad-(\d+)$/.exec(location.hash); if (m && fleet.byId.has(+m[1])) { if (sel?.s.id !== +m[1]) select(+m[1]); } else if (location.hash === '#present' && !tour.on) tour.start(); };
  addEventListener('hashchange', route); orbits.update(); notes.update(); resize(); rig.project([camera, insp.camera]); explorer.options(); explorer.refresh(); summary(); rank(); rig.go(HOME, 0); if (!calm) { camera.position.multiplyScalar(1.7).applyAxisAngle(new THREE.Vector3(0, 1, 0), -.7); rig.go(HOME, 4200); }
  $('boot').classList.add('off'); setTimeout(() => $('boot').remove(), 1000); requestAnimationFrame(tick); route(); document.body.dataset.ready = '1'; restoreGLB().then(n => { if (n && sel) setModel(sel); });
  // For the console and for tests.
  window.GPZ = { fleet, select, setView, tour, insp, rig, explorer, load, settle() { if (rig.pose) rig.go(rig.pose, 0); if (model) model.userData.pop = 1; if (sel) sel.tilt = 1; path.userData.p = 1; stretch.set(sGoal); orbits.update(); notes.update(); intro = 1; drawTo(orbits.geo, 1); orbits.zone.forEach(l => drawTo(l, 1)); drawTo(orbits.grave, 1); fleet.marks.material.uniforms.app.value = 2; for (const k in vis) vis[k] = tour.on || k ? show[k] : 0; pathT = Math.max(pathT, 6); rig.project([camera, insp.camera]); }, get t() { return t; } };
}
start().catch(e => { console.error(e); const b = $('boot'); if (b) { b.classList.remove('off'); b.firstChild.textContent = 'The view could not start: ' + e.message; } });
