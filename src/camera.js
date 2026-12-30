// The camera: eased moves between poses, station-keeping beside a satellite, and a slow idle turn.
// A pose is either { az, el, z } about Earth (z multiplies the distance that fits the whole ring)
// or { x, off } beside satellite x, with off = [outwards, east, north].
import * as THREE from 'three';
import { OrbitControls } from '../vendor/addons/controls/OrbitControls.js';
import { RAD, eq } from './scene.js';

export class Rig {
  constructor(camera, dom, root, area, calm) {
    Object.assign(this, { camera, root, area, calm, base: 0, pose: null, k: 1, ms: 1, from: null, last: null, shift: [0, 0], active: true });
    this.controls = Object.assign(new OrbitControls(camera, dom), { enableDamping: true, dampingFactor: .07, enablePan: false, rotateSpeed: .55, zoomSpeed: .8, minDistance: 1.6, maxDistance: 420 });
  }
  fit() { const a = this.area(), w = Math.max(200, a.W - a.l - a.r), h = Math.max(200, a.H - a.t - a.b), tn = Math.tan(16 * RAD); return Math.max(54 / (tn * w / a.H), 33 / (tn * h / a.H)); }
  frame(x, m) { const u = x.pos.clone().applyQuaternion(this.root.quaternion).normalize(), e = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), u).normalize(); return m.makeBasis(u, e, new THREE.Vector3().crossVectors(u, e)); }
  world(x) { return x.pos.clone().applyQuaternion(this.root.quaternion); }
  goal(p) {
    if (p.x) { const c = this.world(p.x); return [c.clone().add(new THREE.Vector3(...p.off).applyMatrix4(this.frame(p.x, new THREE.Matrix4()))), c]; }
    const d = this.fit() * p.z, el = p.el * RAD; return [eq(d * Math.cos(el), this.base + p.az * RAD, d * Math.sin(el)), new THREE.Vector3()];
  }
  go(p, ms = 1900) {
    this.from = [this.camera.position.clone(), this.controls.target.clone()]; this.pose = p; this.k = this.calm || !ms ? 1 : 0; this.ms = ms || 1; this.last = null;
    if (this.k === 1) { const [a, b] = this.goal(p); this.camera.position.copy(a); this.controls.target.copy(b); this.camera.lookAt(b); }
  }
  get azimuth() { const p = this.camera.position; return Math.atan2(-p.z, p.x); }
  update(dt, idle) {
    const p = this.pose, cam = this.camera, tgt = this.controls.target; if (!p) return; this.controls.enabled = this.active && this.k === 1;
    if (this.k < 1) {
      this.k = Math.min(1, this.k + dt * 1000 / this.ms); const k = this.k, e = k < .5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2, [a, b] = this.goal(p), f = this.from;
      const r = f[0].length() + (a.length() - f[0].length()) * e, q = new THREE.Quaternion().slerp(new THREE.Quaternion().setFromUnitVectors(f[0].clone().normalize(), a.clone().normalize()), e);
      cam.position.copy(f[0]).normalize().applyQuaternion(q).multiplyScalar(r); if (k === 1) cam.position.copy(a); tgt.lerpVectors(f[1], b, e); cam.lookAt(tgt);
    } else if (p.x) {
      const c = this.world(p.x); if (this.last) { const d = this.frame(p.x, new THREE.Matrix4()).multiply(this.last.m.clone().invert()); cam.position.sub(this.last.c).applyMatrix4(d).add(c); } tgt.copy(c);
    } else if (idle) cam.position.applyAxisAngle(new THREE.Vector3(0, 1, 0), dt * .011);
    if (p.x) this.last = { m: this.frame(p.x, new THREE.Matrix4()), c: this.world(p.x) };
    if (this.k === 1) this.controls.update();
  }
  // Keeps the subject centred in the free part of the window, easing as panels come and go.
  project(cams, dt) {
    const a = this.area(), to = [a.W / 2 - (a.l + (a.W - a.l - a.r) / 2), a.H / 2 - (a.t + (a.H - a.t - a.b) / 2)], e = this.calm || dt == null ? 1 : Math.min(1, dt * 4);
    this.shift = this.shift.map((v, i) => (Math.abs(to[i] - v) < .3 ? to[i] : v + (to[i] - v) * e));
    for (const c of cams) { c.aspect = a.W / a.H; c.setViewOffset(a.W, a.H, this.shift[0], this.shift[1], a.W, a.H); c.updateProjectionMatrix(); }
  }
}
