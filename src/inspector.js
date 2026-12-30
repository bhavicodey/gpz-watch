// The Spacecraft view: a close-up of one design, and the place to swap in a CAD export.
// Any .glb dropped here replaces the model for that design, everywhere in the app, and is
// kept in this browser (IndexedDB).
import * as THREE from 'three';
import { OrbitControls } from '../vendor/addons/controls/OrbitControls.js';
import { GLTFLoader } from '../vendor/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from '../vendor/addons/libs/meshopt_decoder.module.js';
import { buildModel, designOf, MODELS } from './models.js';

const custom = new Map(); // design number -> { name, size, rot, group }
const ready = new Map(), files = new Map(); // design number -> group; file name -> load in progress
export const customOf = d => custom.get(d) || null;
export const modelOf = d => (!custom.has(d) && ready.has(d) ? MODELS[d] : null);
// Loads the detailed model for a design the first time it is needed. Resolves true if it is new.
export async function ensure(d) {
  const m = MODELS[d]; if (!m || ready.has(d) || custom.has(d)) return false; const u = `models/${m.file}.glb`, inl = window.GPZ_INLINE?.[u];
  if (!files.has(m.file)) files.set(m.file, (async () => parse(inl ? Uint8Array.from(atob(inl), c => c.charCodeAt(0)).buffer : await (await fetch(u)).arrayBuffer()))());
  try { const g = (await files.get(m.file)).clone(true), o = new THREE.Group(); // wings run along the file's X axis; ours run north-south
    if (!m.spin) g.quaternion.setFromRotationMatrix(m.up ? new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0)) : new THREE.Matrix4().makeRotationZ(Math.PI / 2)); o.add(g); o.updateMatrixWorld(true);
    const h = new THREE.Raycaster(m.spin ? new THREE.Vector3(0, -5, 0) : new THREE.Vector3(0, 0, -5), m.spin ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(0, 0, 1)).intersectObject(o, true)[0]; o.userData.aft = h ? h.point.getComponent(m.spin ? 1 : 2) : -.4; ready.set(d, o); return true; } catch (e) { console.warn('model', m.file, e); files.delete(m.file); return false; }
}
export function detail(design) { // full-detail model for a design: the .glb if one is loaded
  const c = custom.get(design); if (!c) return ready.has(design) ? ready.get(design).clone(true) : buildModel(design);
  const g = new THREE.Group(), i = c.group.clone(true); i.rotation.set(...c.rot.map(v => v * Math.PI / 2)); g.add(i); return g;
}
const idb = () => new Promise((ok, no) => { const r = indexedDB.open('gpz-watch', 1); r.onupgradeneeded = () => r.result.createObjectStore('models'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const tx = async (mode, fn) => { const db = await idb(); return new Promise((ok, no) => { const t = db.transaction('models', mode), q = fn(t.objectStore('models')); t.oncomplete = () => ok(q.result); t.onerror = () => no(t.error); }); };
async function parse(buf) {
  const l = new GLTFLoader(); l.setMeshoptDecoder(MeshoptDecoder); l.register(p => { p.textureLoader = new THREE.TextureLoader(p.options.manager); return { name: 'image-elements' }; });
  const g = (await l.parseAsync(buf, '')).scene, b = new THREE.Box3().setFromObject(g), s = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3()), w = new THREE.Group();
  const k = 2.2 / Math.max(s.x, s.y, s.z); g.position.addScaledVector(c, -1); w.scale.setScalar(k); w.add(g); const o = new THREE.Group(); o.add(w); return o;
}
export async function useGLB(design, file) { const buf = await file.arrayBuffer(), group = await parse(buf); const rec = { name: file.name, size: file.size, rot: [0, 0, 0] }; custom.set(design, { ...rec, group }); try { await tx('readwrite', s => s.put({ ...rec, buf }, design)); return true; } catch { return false; } }
export async function turnGLB(design, axis) { const c = custom.get(design); if (!c) return; c.rot[axis] = (c.rot[axis] + 1) % 4; try { const r = await tx('readonly', s => s.get(design)); if (r) { r.rot = c.rot; await tx('readwrite', s => s.put(r, design)); } } catch {} }
export async function dropGLB(design) { custom.delete(design); try { await tx('readwrite', s => s.delete(design)); } catch {} }
export async function restoreGLB() { try { const keys = await tx('readonly', s => s.getAllKeys()); for (const k of keys) { const r = await tx('readonly', s => s.get(k)); custom.set(k, { name: r.name, size: r.size, rot: r.rot, group: await parse(r.buf) }); } return keys.length; } catch { return 0; } }

export class Inspector {
  constructor(canvas, env) {
    this.scene = new THREE.Scene(); this.scene.background = this.bg = new THREE.Color(0x07090c); this.scene.environment = env; this.scene.environmentIntensity = .75;
    this.camera = new THREE.PerspectiveCamera(30, 1, .01, 100); this.controls = new OrbitControls(this.camera, canvas); Object.assign(this.controls, { enableDamping: true, enablePan: false, minDistance: 1.2, maxDistance: 11, enabled: false });
    const k = new THREE.DirectionalLight(0xfff1dd, 3.4); k.position.set(4, 5, 5); const f = new THREE.DirectionalLight(0x8fb2ff, .9); f.position.set(-5, 1, -3); this.scene.add(k, f);
    k.castShadow = true; k.shadow.mapSize.set(2048, 2048); Object.assign(k.shadow.camera, { left: -2, right: 2, top: 2, bottom: -2, near: 1, far: 16 }); k.shadow.bias = -.0006; k.shadow.normalBias = .012;
    const grid = this.grid = new THREE.PolarGridHelper(3, 12, 6, 96, 0x2a333d, 0x171c23); grid.position.y = -1.5; this.scene.add(grid);
    this.holder = new THREE.Group(); this.scene.add(this.holder); this.ex = 0; this.spin = true; this.wire = false; this.home();
  }
  home() { this.camera.position.set(2.9, 1.5, 4.6); this.controls.target.set(0, -.05, 0); }
  show(design) {
    this.design = design; this.holder.clear(); this.model = detail(design); this.holder.add(this.model); this.parts = []; let tri = 0;
    this.model.traverse(o => { if (o.userData.part) this.parts.push(o); if (o.isMesh) { tri += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; } });
    this.tris = Math.round(tri); this.setWire(this.wire); this.parts.forEach(p => { const b = new THREE.Box3().setFromObject(p); p.userData.mid = p.worldToLocal(b.getCenter(new THREE.Vector3())); });
  }
  setWire(on) { this.wire = on; if (on && !this.wm) this.wm = new THREE.MeshBasicMaterial({ color: 0x9fb4c8, wireframe: true, transparent: true, opacity: .35 }); this.model.traverse(o => { if (o.isMesh) { o.userData.mat ??= o.material; o.material = on ? this.wm : o.userData.mat; } }); }
  update(dt) { this.cur = (this.cur ?? 0) + (this.ex - (this.cur ?? 0)) * Math.min(1, dt * 7); for (const p of this.parts) p.position.copy(p.userData.home).addScaledVector(p.userData.out, this.cur * 1.15); this.holder.rotation.z = this.lean || 0; this.holder.scale.setScalar((this.fit ?? 1) * (1 - .32 * this.cur)); if (this.spin) this.holder.rotation.y += dt * .16; this.controls.update(); }
  info() { const d = designOf(this.design); return { d, detailed: modelOf(this.design), c: customOf(this.design), tris: this.tris, parts: this.parts.length }; }
}
