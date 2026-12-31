// Where every satellite is drawn, and how. Three position sources, never mixed up:
//   'tle'         propagated with SGP4/SDP4 from elements the viewer loads
//   'longitude'   the longitude recorded in the spreadsheet
//   'placeholder' no position in the data: spaced evenly round the orbit
import * as THREE from 'three';
import { twoline2satrec, json2satrec, propagate } from '../vendor/satellite.es.js';
import { STATUS, GEO_SMA, above, radius, meanMotionRad } from './data.js';
import { lowDetail } from './models.js';
import { RAD, G, drawR, eq, gmst } from './scene.js';

const HOLD_KM = 15; // closer to GEO than this, a recorded longitude is held rather than drifted
const W_EARTH = 7.2921159e-5;
const SHAPE = { compliant: 0, unverified: 0, ambiguous: 1, noncompliant: 2 };
const SEG = 9; // straight pieces in each trail

export class Fleet {
  constructor(list, t0) {
    this.t0 = t0; this.group = new THREE.Group(); this.mode = 'plan'; this.items = []; this.byId = new Map(); this.picked = null; this.setList(list);
  }
  setList(list) {
    this.group.clear(); this.meshes = []; this.picked = null;
    const none = list.filter(s => s.lon == null).sort((a, b) => a.id - b.id), g0 = gmst(this.t0);
    const order = new Map(none.map((s, i) => [s.id, i]));
    const old = this.byId;
    this.items = list.map((s, i) => {
      const src = s.lon != null ? 'longitude' : 'placeholder';
      const a0 = g0 + (s.lon != null ? s.lon : (order.get(s.id) * 360 / none.length) - 180) * RAD;
      const prev = old.get(s.id);
      return { s, i, src: prev?.rec ? 'tle' : src, base: src, rec: prev?.rec || null, a0, n: meanMotionRad(radius(s)), hold: s.lon != null && Math.abs(above(s) ?? 0) <= HOLD_KM, tilt: 0, want: 0, node: 0, a: prev?.a, pos: new THREE.Vector3(), on: true, size: 1, r: 0 };
    });
    this.byId = new Map(this.items.map(x => [x.s.id, x]));
    // instanced models, one mesh per design
    const groups = new Map(); for (const x of this.items) { const d = x.s.design || 1; (groups.get(d) || groups.set(d, []).get(d)).push(x); }
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: .45, roughness: .45, side: THREE.DoubleSide, emissive: 0x20242a });
    for (const [d, xs] of groups) { const m = new THREE.InstancedMesh(lowDetail(d), mat, xs.length); m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.userData.xs = xs; this.meshes.push(m); this.group.add(m); }
    this.makeMarks(); this.makeTrails(); this.paint();
  }
  // One draw call for every marker. Circles, triangles and diamonds are cut in the shader.
  makeMarks() {
    const n = this.items.length, geo = new THREE.BufferGeometry(), at = (k, s) => { const b = new THREE.BufferAttribute(new Float32Array(n * s), s); b.setUsage(THREE.DynamicDrawUsage); geo.setAttribute(k, b); return b; };
    this.aP = at('position', 3); this.aC = at('color', 3); this.aS = at('shape', 4); this.aF = at('fx', 2);
    const old = this.marks?.material.uniforms;
    this.marks = new THREE.Points(geo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: old || { dpr: { value: 1 }, t: { value: 0 }, k: { value: 1 }, app: { value: 0 } },
      vertexShader: `attribute vec3 color;attribute vec4 shape;attribute vec2 fx;uniform float dpr,k,app,t;varying vec3 c;varying vec4 s;varying vec2 f;varying float sc,fd,seed;
        void main(){float born=smoothstep(shape.w,shape.w+.12,app);c=mix(vec3(.74,.8,.86),color,smoothstep(shape.w+.18,shape.w+.5,app));s=shape;s.z*=born;f=fx;seed=shape.w;
          vec4 v=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*v;fd=smoothstep(4.,16.,-v.z);sc=fx.x+fx.y>.01?2.7:1.;
          float b=shape.x>1.5?13.5:shape.x>.5?12.5:shape.y>.5?9.:7.;gl_PointSize=b*sc*dpr*k*(1.+1.4*(1.-born));}`,
      fragmentShader: `uniform float t;varying vec3 c;varying vec4 s;varying vec2 f;varying float sc,fd,seed;
        void main(){vec2 p=(gl_PointCoord-.5)*vec2(2.,-2.)*sc;float L=length(p),d=s.x>1.5?(abs(p.x)+abs(p.y))*.95:s.x>.5?max(abs(p.x)*.94+p.y*.54,-p.y*1.05)*1.36+.02:L;
          float w=fwidth(d),o=1.-smoothstep(.84-w,.84+w,d),h=smoothstep(.46-w,.46+w,d);float lit=.82+.35*clamp(.5+p.y*.5-p.x*.25,0.,1.);
          float a=o*mix(1.,max(h,.36),s.y)*s.z;vec3 q=c*lit;
          float ph=fract(t*.32+seed*7.),rr=mix(.9,2.55,ph),pr=(1.-smoothstep(0.,.17,abs(L-rr)))*(1.-ph)*.6*f.x*s.z;
          float hr=(1.-smoothstep(.05,.2,abs(L-1.75)))*f.y*s.z;q=mix(q,vec3(1.),step(a,hr)*f.y);a=max(a,max(pr,hr));
          gl_FragColor=vec4(q,a*fd);if(gl_FragColor.a<.01)discard;}` }));
    this.marks.frustumCulled = false; this.marks.renderOrder = 5; this.group.add(this.marks);
    const ord = [...this.items].sort((a, b) => a.a0 % 6.283 - b.a0 % 6.283); ord.forEach((x, k) => { x.seq = .55 * k / ord.length + .18 * ((x.s.id * 37) % 100) / 100; });
  }
  // A short tail behind each marker, along the path it has just flown.
  makeTrails() {
    const n = this.items.length * SEG * 2, g = new THREE.BufferGeometry(); this.tP = new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage); this.tC = new THREE.BufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', this.tP); g.setAttribute('col', this.tC);
    const op = this.trails?.material.uniforms.op || { value: 0 };
    this.trails = new THREE.LineSegments(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { op },
      vertexShader: `attribute vec4 col;varying vec4 c;void main(){c=col;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`, fragmentShader: `uniform float op;varying vec4 c;void main(){gl_FragColor=vec4(c.rgb,c.a*op);}` }));
    this.trails.frustumCulled = false; this.trails.renderOrder = 4; this.group.add(this.trails);
  }
  key(s) { return s.plan || 'unverified'; }
  // Hollow means "placeholder position", so it is only used when some satellites have a real one.
  hollow(x) { return x.src === 'placeholder' && this.items.some(o => o.src !== 'placeholder'); }
  paint() {
    const c = new THREE.Color();
    for (const x of this.items) { const k = this.key(x.s); x.k = k; x.c = c.set(STATUS[k].color).clone(); this.aC.setXYZ(x.i, x.c.r, x.c.g, x.c.b); x.shape = SHAPE[k]; x.hollow = this.hollow(x) ? 1 : 0; x.full = 1; x.size = k === 'noncompliant' ? 1.5 : 1.05; }
    this.aC.needsUpdate = true;
  }
  filter(fn) { for (const x of this.items) x.on = fn(x.s, x); }
  // GP data as TLE/3LE text, or CelesTrak CSV/JSON. Returns how many satellites matched.
  loadElements(text) {
    const recs = [], t = text.trim();
    if (t[0] === '[' || t[0] === '{') { const j = JSON.parse(t); for (const o of Array.isArray(j) ? j : [j]) if (o.NORAD_CAT_ID) recs.push([+o.NORAD_CAT_ID, json2satrec(o)]); }
    else if (/NORAD_CAT_ID/.test(t.slice(0, 600))) { const [h, ...r] = t.split(/\r?\n/).map(l => l.split(',').map(v => v.replace(/^"|"$/g, ''))); for (const v of r) if (v.length >= h.length - 1) { const o = Object.fromEntries(h.map((k, i) => [k, v[i]])); recs.push([+o.NORAD_CAT_ID, json2satrec(o)]); } }
    else { const l = t.split(/\r?\n/).map(s => s.trimEnd()); for (let i = 0; i < l.length - 1; i++) if (/^1 [\dA-Z ]{5}/.test(l[i]) && /^2 /.test(l[i + 1])) recs.push([+l[i].slice(2, 7), twoline2satrec(l[i], l[i + 1])]); }
    let hit = 0; for (const [id, r] of recs) { const x = this.byId.get(id); if (x && r && !r.error) { if (x.rec && x.rec.jdsatepoch > r.jdsatepoch) continue; if (!x.rec) hit++; x.rec = r; x.h0 = null; x.src = 'tle'; } }
    this.paint(); return { read: recs.length, matched: hit };
  }
  elements(x) { const r = x.rec; if (!r) return null; const n = r.no_kozai ?? r.no; return { ecc: r.ecco, inc: r.inclo / RAD, mm: n * 1440 / (2 * Math.PI), node: r.nodeo / RAD, epoch: new Date((r.jdsatepoch + (r.jdsatepochF || 0) - 2440587.5) * 86400000) }; }
  raw(x, t) { // inertial position in km for a satellite with elements
    const p = propagate(x.rec, new Date(t)); return p && p.position && isFinite(p.position.x) ? p.position : null;
  }
  place(x, t, out) {
    if (x.rec) { const p = this.raw(x, t); if (p) { const d = Math.hypot(p.x, p.y, p.z); x.r = d; return out.set(p.x, p.z, -p.y).multiplyScalar(drawR(d) / d); } }
    const dt = (t - this.t0) / 1000, a = x.hold ? x.a0 + (gmst(this.t0) + W_EARTH * dt - gmst(this.t0)) : x.a0 + x.n * dt, r = drawR(x.r = radius(x.s));
    if (x.tilt < .001) return out.copy(eq(r, a));
    // A selected satellite is shown on a plane tilted by its highest recorded inclination.
    const u = a - x.node, i = x.s.inc * RAD * x.tilt, N = eq(1, x.node), T = eq(1, x.node + Math.PI / 2);
    return out.copy(N).multiplyScalar(Math.cos(u)).addScaledVector(T, Math.sin(u) * Math.cos(i)).add(new THREE.Vector3(0, Math.sin(u) * Math.sin(i), 0)).multiplyScalar(r);
  }
  angle(x, t) { const dt = (t - this.t0) / 1000; return x.hold ? x.a0 + W_EARTH * dt : x.a0 + x.n * dt; }
  pick(x, t) { if (this.picked) this.picked.want = 0; this.picked = x; if (x) { if (x.tilt < .01) x.node = this.angle(x, t); x.want = 1; } }
  orbitOf(x, t) { // closed path for the picked satellite, in the space frame
    if (x.rec) { const P = 2 * Math.PI / (x.rec.no_kozai ?? x.rec.no) * 60000, pts = []; for (let i = 0; i <= 180; i++) { const p = this.raw(x, t + (i / 180 - .5) * P); if (!p) return null; const d = Math.hypot(p.x, p.y, p.z); pts.push(new THREE.Vector3(p.x, p.z, -p.y).multiplyScalar(drawR(d) / d)); } return pts; }
    const r = drawR(radius(x.s)), i = (x.s.inc || 0) * RAD * x.tilt, N = eq(1, x.node), T = eq(1, x.node + Math.PI / 2).multiplyScalar(Math.cos(i)).add(new THREE.Vector3(0, Math.sin(i), 0));
    return Array.from({ length: 181 }, (_, k) => { const u = k / 180 * 2 * Math.PI; return N.clone().multiplyScalar(Math.cos(u) * r).addScaledVector(T, Math.sin(u) * r); });
  }
  // hide: the selected satellite (drawn separately in full detail). near: camera distance to it.
  // zoom: 0 when the whole ring is in view, 1 close up, where markers give way to spacecraft.
  update(t, dt, { hide = null, near = 0, zoom = 0, trails = 0, lit = null } = {}) {
    const o = this.dummy || (this.dummy = new THREE.Object3D()), v = this.tmp || (this.tmp = new THREE.Vector3()), h = this.tmp2 || (this.tmp2 = new THREE.Vector3()), q = this.tmp3 || (this.tmp3 = new THREE.Vector3());
    const e = Math.min(1, dt * 5);
    for (const x of this.items) {
      x.tilt += (x.want - x.tilt) * Math.min(1, dt * 2.2); if (Math.abs(x.want - x.tilt) < .002) x.tilt = x.want;
      this.place(x, t, x.pos); this.aP.setXYZ(x.i, x.pos.x, x.pos.y, x.pos.z);
      x.a = x.a == null ? 1 : x.a + ((x.on ? 1 : .07) - x.a) * e; const hot = lit && lit.has(x.s.id) ? 1 : 0; x.h = (x.h || 0) + (hot - (x.h || 0)) * e;
      this.aS.setXYZW(x.i, x.shape, x.hollow, x === hide ? 0 : x.a * x.full, x.seq); this.aF.setXY(x.i, x.k === 'noncompliant' && x.on ? 1 : 0, x.h > .02 ? x.h : 0);
    }
    this.aP.needsUpdate = this.aS.needsUpdate = this.aF.needsUpdate = true;
    const u = this.trails.material.uniforms.op; u.value += (trails - u.value) * Math.min(1, dt * 3); this.trails.visible = u.value > .01;
    if (this.trails.visible) {
      let n = 0; const step = 4.2 * RAD / SEG, app = this.marks.material.uniforms.app.value;
      for (const x of this.items) {
        this.normal(x, t, h); const a = x.a * (x.k === 'unverified' ? .3 : .62) * Math.min(1, Math.max(0, (app - x.seq - .2) * 3));
        for (let k = 0; k < SEG; k++) for (let m = 0; m < 2; m++) { const b = -(k + m) * step, cb = Math.cos(b), sb = Math.sin(b); q.crossVectors(h, x.pos); v.copy(x.pos).multiplyScalar(cb).addScaledVector(q, sb); this.tP.setXYZ(n, v.x, v.y, v.z); this.tC.setXYZW(n, x.c.r, x.c.g, x.c.b, a * (1 - (k + m) / SEG) ** 1.5); n++; }
      }
      this.tP.needsUpdate = this.tC.needsUpdate = true;
    }
    for (const mesh of this.meshes) {
      mesh.visible = zoom > .01; if (!mesh.visible) continue;
      mesh.userData.xs.forEach((x, k) => { o.position.copy(x.pos); o.lookAt(0, 0, 0); o.scale.setScalar(x.a < .5 || x === hide ? 1e-6 : zoom * x.size * .5 * (hide ? Math.min(1, Math.max(.1, (x.pos.distanceTo(hide.pos) - 1) / (near * 2.2))) : 1)); o.updateMatrix(); mesh.setMatrixAt(k, o.matrix); });
      mesh.instanceMatrix.needsUpdate = true;
    }
  }
  normal(x, t, out) { // direction the orbit turns about
    if (x.rec) { if (!x.h0) { const a = this.raw(x, t), b = this.raw(x, t + 6e5); x.h0 = a && b ? new THREE.Vector3(a.x, a.z, -a.y).cross(new THREE.Vector3(b.x, b.z, -b.y)).normalize() : new THREE.Vector3(0, 1, 0); } return out.copy(x.h0); }
    if (x.tilt < .001) return out.set(0, 1, 0);
    const i = x.s.inc * RAD * x.tilt; return out.copy(eq(1, x.node)).cross(eq(1, x.node + Math.PI / 2).multiplyScalar(Math.cos(i)).setY(Math.sin(i))).normalize();
  }
}
