// Earth, sky, Sun and the orbital geometry. One scene unit is 1,000 km.
// Space frame: +X vernal equinox, +Y celestial north, so an inertial (x, y, z) maps to (x, z, -y).
import * as THREE from 'three';
import { Line2 } from '../vendor/addons/lines/Line2.js';
import { LineGeometry } from '../vendor/addons/lines/LineGeometry.js';
import { LineMaterial } from '../vendor/addons/lines/LineMaterial.js';
import { GEO_SMA, ZONE_KM, ZONE_DEG, DISPOSAL_KM, R_EARTH } from './data.js';

export const RAD = Math.PI / 180, G = GEO_SMA / 1000;
// Heights are stretched about GEO by `k`: at true scale the zone and the disposal line are
// under 1% of the orbit radius and cannot be told apart.
// `e` enlarges Earth for the same reason. set(1) is the stretched view, set(0) is true scale.
export const stretch = { k: 12, e: 1.7, s: 1, set(s) { this.s = s; this.k = 1 + 11 * s; this.e = 1 + .7 * s; } };
export const earthR = () => R_EARTH / 1000 * stretch.e;
export const drawR = km => Math.max(12, G + stretch.k * (km - GEO_SMA) / 1000);
export const eq = (r, a, y = 0) => new THREE.Vector3(Math.cos(a) * r, y, -Math.sin(a) * r);

export function gmst(ms) { const d = ms / 86400000 + 2440587.5 - 2451545.0; return ((280.46061837 + 360.98564736629 * d) % 360) * RAD; }
export function sunDir(ms) {
  const n = ms / 86400000 + 2440587.5 - 2451545.0, L = (280.46 + .9856474 * n) * RAD, g = (357.528 + .9856003 * n) * RAD;
  const l = L + (1.915 * Math.sin(g) + .02 * Math.sin(2 * g)) * RAD, e = 23.439 * RAD;
  return new THREE.Vector3(Math.cos(l), Math.sin(e) * Math.sin(l), -Math.cos(e) * Math.sin(l));
}

export function makeEarth(tex) {
  const g = new THREE.Group(), r = R_EARTH / 1000, sun = { value: new THREE.Vector3(1, 0, 0) };
  const mat = new THREE.ShaderMaterial({
    uniforms: { day: { value: tex.day }, night: { value: tex.night }, water: { value: tex.water }, height: { value: tex.height }, sun },
    vertexShader: `varying vec2 u; varying vec3 n,p; void main(){u=uv;n=normalize(mat3(modelMatrix)*normal);p=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    fragmentShader: `uniform sampler2D day,night,water,height;uniform vec3 sun;varying vec2 u;varying vec3 n,p;
      void main(){
        vec3 N=normalize(n),V=normalize(cameraPosition-p);
        vec3 E=normalize(cross(vec3(0.,1.,0.),N)+1e-5),T=cross(N,E); vec2 px=vec2(1./2048.,1./1024.);
        float hx=texture2D(height,u+vec2(px.x,0.)).r-texture2D(height,u-vec2(px.x,0.)).r, hy=texture2D(height,u+vec2(0.,px.y)).r-texture2D(height,u-vec2(0.,px.y)).r;
        vec3 B=normalize(N-(E*hx+T*hy)*1.5);
        float w=smoothstep(.35,.65,texture2D(water,u).r), s=dot(N,sun), lit=smoothstep(-.1,.28,s);
        vec3 c=texture2D(day,u).rgb; float l=dot(c,vec3(.3,.59,.11));
        vec3 land=mix(vec3(l),c,.78)*1.22, sea=mix(vec3(.007,.026,.058),c*.75,.34);
        vec3 a=mix(land,sea,w)*(.05+1.45*max(dot(B,sun),0.));
        a+=w*pow(max(dot(N,normalize(sun+V)),0.),70.)*vec3(.5,.58,.66)*.15*lit;
        a=mix(vec3(.004,.008,.016)+land*(1.-w)*.018+sea*.05,a,lit);
        a+=pow(texture2D(night,u).r,1.6)*vec3(1.,.74,.42)*1.15*(1.-smoothstep(-.12,.1,s));
        float f=pow(1.-max(dot(N,V),0.),3.2); a+=f*vec3(.22,.5,.95)*(.05+.95*smoothstep(-.25,.4,s))*.85;
        gl_FragColor=vec4(a,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
  g.add(new THREE.Mesh(new THREE.SphereGeometry(r, 128, 96), mat));
  const air = new THREE.Mesh(new THREE.SphereGeometry(r * 1.035, 96, 64), new THREE.ShaderMaterial({
    uniforms: { sun }, side: THREE.BackSide, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
    vertexShader: `varying vec3 n,p;void main(){n=normalize(mat3(modelMatrix)*normal);p=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    fragmentShader: `uniform vec3 sun;varying vec3 n,p;void main(){vec3 V=normalize(cameraPosition-p);float f=max(dot(-normalize(n),V),0.);float a=pow(smoothstep(0.,.27,f),1.7);float s=smoothstep(-.35,.5,dot(normalize(n),sun));gl_FragColor=vec4(vec3(.24,.52,1.)*a*s*.85,1.);}` }));
  g.add(air); g.userData.sun = sun; return g;
}

// Real star positions (Hipparcos-based catalogue, magnitude 4.6 and brighter), not random dots.
export function makeStars(list) {
  const n = list.length, P = new Float32Array(n * 3), C = new Float32Array(n * 3), S = new Float32Array(n), c = new THREE.Color();
  list.forEach(([ra, de, mag, bv], i) => {
    const a = ra * RAD, d = de * RAD, R = 1500; P.set([R * Math.cos(d) * Math.cos(a), R * Math.sin(d), -R * Math.cos(d) * Math.sin(a)], i * 3);
    const t = Math.min(1, Math.max(0, (bv + .2) / 1.8)); c.setRGB(.72 + .28 * t, .8 + .05 * t, 1 - .4 * t).multiplyScalar(Math.min(1, .26 + .9 * Math.pow(.62, mag)));
    C.set([c.r, c.g, c.b], i * 3); S[i] = Math.max(1, 3.6 - mag * .45);
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setAttribute('s', new THREE.BufferAttribute(S, 1));
  return new THREE.Points(g, new THREE.ShaderMaterial({ depthWrite: false, transparent: true, uniforms: { dpr: { value: 1 } },
    vertexShader: `attribute float s;attribute vec3 color;varying vec3 c;uniform float dpr;void main(){c=color;gl_PointSize=s*dpr;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec3 c;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(c,smoothstep(.5,.2,d));}` }));
}

// ---------- lines ----------
const lineMats = new Set();
export function setLineRes(w, h) { lineMats.forEach(m => m.resolution.set(w, h)); }
export function fatLine(pts, color, width, opacity = 1, extra = {}) {
  const g = new LineGeometry(); g.setPositions(pts.flatMap(p => [p.x, p.y, p.z]));
  const m = new LineMaterial({ color, linewidth: width, transparent: true, opacity, depthWrite: false, ...extra }); m.resolution.set(innerWidth, innerHeight); lineMats.add(m);
  const l = new Line2(g, m); l.userData = { full: pts.length - 1, base: opacity }; if (extra.dashed) l.computeLineDistances();
  return l;
}
export function setPoints(l, pts) { l.geometry.setPositions(pts.flatMap(p => [p.x, p.y, p.z])); if (l.material.dashed) l.computeLineDistances(); }
export const drawTo = (l, f) => { l.geometry.instanceCount = Math.max(0, Math.round(l.userData.full * f)); l.visible = f > 0; };
export const circle = (r, y = 0, n = 256, a0 = 0) => Array.from({ length: n + 1 }, (_, i) => eq(r, a0 + i / n * 2 * Math.PI, y));

// The GEO ring, the protected zone, and the disposal line. Everything here is rebuilt from
// kilometres whenever the height stretch changes.
export function makeOrbits() {
  const g = new THREE.Group(), VIOLET = 0x9a7bff, CYAN = 0x35c9c4;
  const ring = (km, lat, color, w, op, x) => { const l = fatLine(circle(1), color, w, op, x); l.userData.km = km; l.userData.lat = lat * RAD; g.add(l); return l; };
  const geo = ring(GEO_SMA, 0, 0xf3e6cf, 2, .95);
  const zone = [[-1, -1], [-1, 1], [1, -1], [1, 1]].map(([s, l]) => ring(GEO_SMA + s * ZONE_KM, l * ZONE_DEG, VIOLET, 1.3, .62));
  const zoneEq = [-1, 1].map(s => ring(GEO_SMA + s * ZONE_KM, 0, VIOLET, 1, .5));
  const grave = ring(GEO_SMA + DISPOSAL_KM, 0, CYAN, 2, .95);
  const shellMat = side => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { op: { value: .5 } },
    vertexShader: `varying vec3 n,p,o;void main(){o=position;n=normalize(mat3(modelMatrix)*normal);p=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    fragmentShader: `uniform float op;varying vec3 n,p,o;void main(){vec3 V=normalize(cameraPosition-p);float f=1.-abs(dot(normalize(n),V));float a=degrees(atan(o.z,o.x)),la=degrees(asin(clamp(o.y/length(o),-1.,1.)));
      float gx=abs(fract(a/15.+.5)-.5)*15.,gy=abs(fract(la/5.+.5)-.5)*5.;float w=max(fwidth(a),.0001);if(w>5.)w=.05;float line=max(1.-smoothstep(0.,1.4*w,gx),1.-smoothstep(0.,1.4*fwidth(la),gy));
      gl_FragColor=vec4(.60,.48,1.,op*(.035+.10*pow(f,2.)+.10*line));}` });
  const shells = [-1, 1].map(s => { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 160, 10, 0, Math.PI * 2, (90 - ZONE_DEG) * RAD, 2 * ZONE_DEG * RAD), shellMat()); m.userData.km = GEO_SMA + s * ZONE_KM; m.renderOrder = -1; g.add(m); return m; });
  // soft band that marks where disposal orbits begin
  const band = new THREE.Mesh(new THREE.RingGeometry(1, 2, 200, 1), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { op: { value: 1 }, a: { value: 1 }, b: { value: 2 } },
    vertexShader: `varying float r;uniform float a,b;void main(){vec2 d=normalize(position.xy);float t=step(1.5,length(position.xy));r=t;vec2 q=d*mix(a,b,t);gl_Position=projectionMatrix*modelViewMatrix*vec4(q,0.,1.);}`,
    fragmentShader: `uniform float op;varying float r;void main(){gl_FragColor=vec4(.2,.78,.76,op*.15*pow(1.-r,1.6));}` })); band.rotation.x = -Math.PI / 2; band.frustumCulled = false; g.add(band);
  // light that travels round the GEO ring
  const glow = new THREE.Mesh(new THREE.RingGeometry(G - 1.1, G + 1.1, 256, 1), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 }, op: { value: 1 } },
    vertexShader: `varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `uniform float t,op;varying vec2 p;void main(){float r=(length(p)-${G.toFixed(3)})/1.1,a=atan(p.y,p.x);float w=pow(.5+.5*cos(a-t*.55),14.);gl_FragColor=vec4(vec3(1.,.9,.74)*exp(-r*r*7.)*op*(.05+.42*w),1.);}` })); glow.rotation.x = -Math.PI / 2; g.add(glow);
  const rings = [geo, ...zone, ...zoneEq, grave];
  const update = () => {
    for (const l of rings) { const r = drawR(l.userData.km); l.scale.setScalar(r * Math.cos(l.userData.lat)); l.position.y = r * Math.sin(l.userData.lat); }
    for (const s of shells) s.scale.setScalar(drawR(s.userData.km));
    band.material.uniforms.a.value = drawR(GEO_SMA + DISPOSAL_KM); band.material.uniforms.b.value = drawR(GEO_SMA + 620);
  };
  update();
  return { group: g, glow, geo, zone: [...zone, ...zoneEq], shells, grave, band, update };
}

// Fixed annotations: the altitude dimension and a cut through the zone.
export function makeNotes() {
  const g = new THREE.Group(), dim = fatLine([eq(1, 0), eq(2, 0)], 0xd9e2ea, 1.2, .8), t1 = fatLine([eq(1, 0), eq(2, 0)], 0xd9e2ea, 1.2, .8), t2 = fatLine([eq(1, 0), eq(2, 0)], 0xd9e2ea, 1.2, .8);
  const cut = fatLine(Array.from({ length: 43 }, () => new THREE.Vector3()), 0xb9a4ff, 2.2, .95);
  const fill = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: 0x9a7bff, transparent: true, opacity: .2, side: THREE.DoubleSide, depthWrite: false }));
  g.add(dim, t1, t2, cut, fill);
  const at = { dim: 0, cut: 1 }, pt = (r, lat, a) => eq(r * Math.cos(lat), a, r * Math.sin(lat));
  const update = () => {
    const r0 = earthR(), a = at.dim; setPoints(dim, [eq(r0, a), eq(G, a)]); setPoints(t1, [eq(r0, a, -.9), eq(r0, a, .9)]); setPoints(t2, [eq(G, a, -.9), eq(G, a, .9)]);
    const lo = drawR(GEO_SMA - ZONE_KM), hi = drawR(GEO_SMA + ZONE_KM), L = ZONE_DEG * RAD, P = [], n = 20;
    for (let i = 0; i <= n; i++) P.push(pt(lo, -L + 2 * L * i / n, at.cut)); for (let i = 0; i <= n; i++) P.push(pt(hi, L - 2 * L * i / n, at.cut)); P.push(P[0].clone());
    setPoints(cut, P); const v = [], ix = []; for (let i = 0; i <= n; i++) { v.push(...P[i].toArray(), ...P[2 * n + 1 - i].toArray()); if (i) { const k = i * 2; ix.push(k - 2, k - 1, k, k, k - 1, k + 1); } }
    fill.geometry.dispose(); fill.geometry = new THREE.BufferGeometry(); fill.geometry.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); fill.geometry.setIndex(ix);
  };
  return { group: g, at, update, dim: [dim, t1, t2], cut: [cut, fill], pos: {
    alt: () => eq((G + earthR()) / 2, at.dim), cut: () => pt(drawR(GEO_SMA + ZONE_KM), ZONE_DEG * RAD, at.cut), cutMid: () => pt(drawR(GEO_SMA + ZONE_KM), -ZONE_DEG * RAD, at.cut) } };
}
