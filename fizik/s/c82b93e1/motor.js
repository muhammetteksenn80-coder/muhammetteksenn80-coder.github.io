/* Üç boyutlu sahne motoru ve ortak nesneler */
import { $, ICON, store } from './ortak.js';
import * as THREE from '../../lib/three.module.min.js';

/* ===== Yardımcılar ===== */
const TAU = Math.PI * 2, RAD = Math.PI / 180;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
/* Türkçe sayı yazımı: 12,3 ve gerçek eksi işareti */
function num(n, d = 1) {
  if (Math.abs(n) < 0.5 * 10 ** -d) n = 0;
  return n.toLocaleString('tr-TR', { minimumFractionDigits: d, maximumFractionDigits: d }).replace('-', '−');
}
/* Tekrarlanabilir rastgele sayı: sahneler her açılışta aynı görünür */
function rng(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const hash2 = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
function noise2(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  return lerp(lerp(hash2(xi, yi), hash2(xi + 1, yi), u), lerp(hash2(xi, yi + 1), hash2(xi + 1, yi + 1), u), v);
}
const fbm = (x, y) => noise2(x, y) * 0.55 + noise2(x * 2.1, y * 2.1) * 0.3 + noise2(x * 4.3, y * 4.3) * 0.15;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const COL = c => new THREE.Color(c);
/* Bütün simülasyonlarda aynı büyüklük aynı renkte */
const RENK = { hiz: '#1f7cff', ivme: '#ff8a00', kuvvet: '#f0386b', agirlik: '#7c4dff', tepki: '#12a150', surtunme: '#b4530a', x: '#1f7cff', y: '#ff8a00', beyaz: '#ffffff', E: '#0b98a8', B: '#2f6fe0', I: '#d98200', isi: '#f0502e', enerji: '#12a150' };

/* ===== Geometri: her nesne tek parça, renkleri köşelerinde ===== */
class Build {
  constructor() { this.p = []; this.n = []; this.c = []; }
  /* geo: three geometrisi, color: renk, o: konum/dönme/ölçek, to: tepedeki renk, jit: yüzey renk oynaması */
  add(geo, color, o = {}) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    if (o.warp) { const a = g.attributes.position; for (let i = 0; i < a.count; i++) { const v = o.warp(a.getX(i), a.getY(i), a.getZ(i)); a.setXYZ(i, v[0], v[1], v[2]); } }
    if (o.flat !== false) g.computeVertexNormals();
    g.applyMatrix4(new THREE.Matrix4().compose(
      V3(o.x || 0, o.y || 0, o.z || 0),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(o.rx || 0, o.ry || 0, o.rz || 0, o.order || 'XYZ')),
      V3(o.sx ?? o.s ?? 1, o.sy ?? o.s ?? 1, o.sz ?? o.s ?? 1)));
    const P = g.attributes.position, N = g.attributes.normal, a = COL(color), b = o.to ? COL(o.to) : null, t = COL('#fff');
    let lo = Infinity, hi = -Infinity;
    if (b) for (let i = 0; i < P.count; i++) { const y = P.getY(i); lo = Math.min(lo, y); hi = Math.max(hi, y); }
    for (let i = 0; i < P.count; i++) {
      this.p.push(P.getX(i), P.getY(i), P.getZ(i)); this.n.push(N.getX(i), N.getY(i), N.getZ(i));
      t.copy(a);
      if (o.paint) t.set(o.paint(P.getX(i), P.getY(i), P.getZ(i), i));
      else if (b) t.lerp(b, (P.getY(i) - lo) / (hi - lo || 1));
      let k = 1; if (o.jit) { const f = Math.floor(i / 3); k = 1 + (hash2(f, this.p.length % 977) - 0.5) * 2 * o.jit; }
      this.c.push(t.r * k, t.g * k, t.b * k);
    }
    return this;
  }
  /* Hazır renkli bir parçayı yerleştir */
  put(geo, o = {}) {
    const g = geo.clone().applyMatrix4(new THREE.Matrix4().compose(V3(o.x || 0, o.y || 0, o.z || 0),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(o.rx || 0, o.ry || 0, o.rz || 0)), V3(o.sx ?? o.s ?? 1, o.sy ?? o.s ?? 1, o.sz ?? o.s ?? 1)));
    for (const [k, dst] of [['position', this.p], ['normal', this.n], ['color', this.c]]) { const a = g.attributes[k].array; for (let i = 0; i < a.length; i++) dst.push(a[i]); }
    return this;
  }
  geo() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.computeBoundingSphere();
    return g;
  }
  mesh(mat = MAT.std(), shadow = true) { const m = new THREE.Mesh(this.geo(), mat); m.castShadow = shadow; m.receiveShadow = shadow; return m; }
}

/* Kenarlarda yumuşak ışık halkası: nesneleri arka plandan ayırır */
function rim(mat, color = '#ffffff', power = 0.35) {
  mat.onBeforeCompile = s => {
    s.uniforms.rimC = { value: COL(color) }; s.uniforms.rimP = { value: power };
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 rimC; uniform float rimP;')
      .replace('#include <opaque_fragment>', 'outgoingLight += rimC * rimP * pow(1.0 - saturate(dot(normalize(vViewPosition), normal)), 3.0);\n#include <opaque_fragment>');
  };
  mat.customProgramCacheKey = () => 'rim' + color + power;
  return mat;
}
const MAT = {
  std: ({ rimColor, rimPower = 0.18, ...o } = {}) => rim(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0, ...o }), rimColor, rimPower),
  shiny: (o = {}) => rim(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.28, metalness: 0.05, ...o }), '#ffffff', 0.3),
  metal: (o = {}) => rim(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.65, ...o }), '#ffffff', 0.25),
  glow: (color, o = {}) => new THREE.MeshBasicMaterial({ color, toneMapped: false, ...o })
};

const G = {
  box: (w = 1, h = 1, d = 1) => new THREE.BoxGeometry(w, h, d),
  cyl: (a, b, h, s = 12, open = false) => new THREE.CylinderGeometry(a, b, h, s, 1, open),
  cone: (r, h, s = 8) => new THREE.ConeGeometry(r, h, s),
  sph: (r = 1, a = 20, b = 14) => new THREE.SphereGeometry(r, a, b),
  ico: (r = 1, d = 1) => new THREE.IcosahedronGeometry(r, d),
  tor: (r, t, a = 10, b = 28, arc = TAU) => new THREE.TorusGeometry(r, t, a, b, arc),
  cap: (r, l, a = 6, b = 14) => new THREE.CapsuleGeometry(r, l, a, b),
  lathe: (pts, s = 24) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), s),
  /* Köşeleri yuvarlatılmış kutu */
  rbox(w, h, d, r = 0.1, k = 3) {
    r = Math.min(r, w / 2, h / 2, d / 2);
    const n = k * 2 + 1, g = new THREE.BoxGeometry(1, 1, 1, n, n, n).toNonIndexed(), P = g.attributes.position, N = g.attributes.normal, half = 0.5 / n, v = V3();
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i);
      const sx = Math.sign(v.x), sy = Math.sign(v.y), sz = Math.sign(v.z);
      v.set(v.x - sx * half, v.y - sy * half, v.z - sz * half).normalize();
      N.setXYZ(i, v.x, v.y, v.z);
      P.setXYZ(i, sx * (w / 2 - r) + v.x * r, sy * (h / 2 - r) + v.y * r, sz * (d / 2 - r) + v.z * r);
    }
    return g;
  },
  /* Pürüzlü taş/yaprak kümesi */
  blob(r = 1, d = 1, amt = 0.18, seed = 1) {
    const g = new THREE.IcosahedronGeometry(r, d), P = g.attributes.position, v = V3();
    for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); const k = 1 + (hash2(Math.round(v.x * 50) + seed, Math.round(v.y * 50) + Math.round(v.z * 50) * 1.7) - 0.5) * 2 * amt; P.setXYZ(i, v.x * k, v.y * k, v.z * k); }
    return g;
  }
};

/* ----- Doğa ----- */
const Prop = {
  tree(seed = 1, tones = ['#3f9a3a', '#8ed14b'], trunk = '#8a5a33') {
    const r = rng(seed), b = new Build(), h = 1.3 + r() * 0.5;
    b.add(G.cyl(0.13, 0.24, h, 7), trunk, { y: h / 2, to: '#a87443' });
    const n = 3 + Math.floor(r() * 2);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + r(), R = i ? 0.62 : 0, s = i ? 0.72 + r() * 0.2 : 1.05;
      b.add(G.blob(s, 1, 0.12, seed * 7 + i), tones[0], { x: Math.cos(a) * R, z: Math.sin(a) * R, y: h + 0.55 + (i ? r() * 0.3 : 0.55), to: tones[1], jit: 0.07 });
    }
    return b.geo();
  },
  pine(seed = 1, tones = ['#1f6b55', '#3fa06f'], snow = null) {
    const r = rng(seed), b = new Build();
    b.add(G.cyl(0.12, 0.2, 0.8, 6), '#6f4a2f', { y: 0.4 });
    for (let i = 0; i < 4; i++) {
      const s = 1.05 - i * 0.22, y = 1 + i * 0.62;
      b.add(G.cone(s, 1.15, 8), tones[0], { y, ry: r() * 3, to: tones[1], jit: 0.08 });
      if (snow) b.add(G.cone(s * 0.72, 0.7, 8), snow, { y: y + 0.26, ry: r() * 3, jit: 0.03 });
    }
    return b.geo();
  },
  rock(seed = 1, c1 = '#7d8794', c2 = '#b9c2cc') { return new Build().add(G.blob(1, 1, 0.22, seed), c1, { sy: 0.75, to: c2, jit: 0.08 }).geo(); },
  cloud(seed = 1) {
    const r = rng(seed), b = new Build(), n = 6 + Math.floor(r() * 3);
    for (let i = 0; i < n; i++) {
      const t = (i / (n - 1)) * 2 - 1, s = (1 - t * t * 0.72) * (0.9 + r() * 0.5);
      b.add(G.ico(1, 3), '#ffffff', { x: t * 3.1, y: s * 0.55, z: (r() - 0.5) * 1.3, s, flat: false, warp: (x, y, z) => [x, y < -0.35 ? -0.35 + (y + 0.35) * 0.15 : y, z] });
    }
    return b.geo();
  },
  bush(seed = 1, tones = ['#3f9a3a', '#9bdc55']) { const r = rng(seed), b = new Build(); for (let i = 0; i < 3; i++) b.add(G.blob(0.5 + r() * 0.25, 1, 0.14, seed + i), tones[0], { x: (i - 1) * 0.55, y: 0.3, z: (r() - 0.5) * 0.4, to: tones[1], jit: 0.07 }); return b.geo(); },
  grass(tones = ['#4aa83d', '#b6e85f']) {
    const b = new Build();
    for (let i = 0; i < 5; i++) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-0.05, 0, 0, 0.05, 0, 0, 0.02, 0.5 + (i % 3) * 0.12, 0], 3)); g.computeVertexNormals(); b.add(g, tones[0], { ry: i * 1.3, rx: 0.25 * Math.sin(i * 2), rz: 0.3 * Math.cos(i * 3), x: Math.cos(i * 1.3) * 0.1, z: Math.sin(i * 1.3) * 0.1, to: tones[1] }); }
    return b.geo();
  }
};

/* Aynı nesneden çok sayıda: tek çizimde */
function scatter(world, geo, list, mat = MAT.std(), shadow = true) {
  const m = new THREE.InstancedMesh(geo, mat, list.length), d = new THREE.Object3D();
  list.forEach((o, i) => {
    d.position.set(o.x || 0, o.y || 0, o.z || 0); d.rotation.set(o.rx || 0, o.ry || 0, o.rz || 0); d.scale.set(o.sx ?? o.s ?? 1, o.sy ?? o.s ?? 1, o.sz ?? o.s ?? 1);
    d.updateMatrix(); m.setMatrixAt(i, d.matrix); if (o.tint) m.setColorAt(i, COL(o.tint));
  });
  m.castShadow = shadow; m.receiveShadow = shadow; m.computeBoundingSphere();
  world.scene.add(m); return m;
}

/* Yükseklik fonksiyonundan üçgenlenmiş arazi; polar: ortada sık, ufka doğru seyrek halka ağ */
function terrain({ w, d, nx, nz, x = 0, z = 0, h, color, polar = 0 }) {
  const g = new THREE.PlaneGeometry(w, d, nx, nz); g.rotateX(-Math.PI / 2); const P = g.attributes.position;
  for (let i = 0; i < P.count; i++) {
    let px = P.getX(i), pz = P.getZ(i), sx = w / nx, sz = d / nz;
    if (polar) { const a = -(px / w + 0.5) * TAU, t = Math.max(0, pz / d + 0.5), r = w / 2 * Math.pow(t, polar); sx = Math.min(r * TAU / nx, w); sz = w / 2 * polar * Math.pow(Math.max(t, 0.01), polar - 1) / nz; sx = sz = Math.min(sx, sz); px = Math.cos(a) * r; pz = Math.sin(a) * r; }
    px += x; pz += z; const jx = (hash2(px, pz) - 0.5) * sx * 0.45, jz = (hash2(pz, px) - 0.5) * sz * 0.45;
    P.setXYZ(i, px + jx, h(px + jx, pz + jz), pz + jz);
  }
  const f = g.toNonIndexed(); f.computeVertexNormals();
  const Q = f.attributes.position, N = f.attributes.normal, c = new Float32Array(Q.count * 3), t = COL('#fff');
  for (let i = 0; i < Q.count; i += 3) {
    const cx = (Q.getX(i) + Q.getX(i + 1) + Q.getX(i + 2)) / 3, cy = (Q.getY(i) + Q.getY(i + 1) + Q.getY(i + 2)) / 3, cz = (Q.getZ(i) + Q.getZ(i + 1) + Q.getZ(i + 2)) / 3;
    t.set(color(cx, cy, cz, N.getY(i))); const k = 1 + (hash2(cx, cz) - 0.5) * 0.1;
    for (let j = 0; j < 3; j++) { c[(i + j) * 3] = t.r * k; c[(i + j) * 3 + 1] = t.g * k; c[(i + j) * 3 + 2] = t.b * k; }
  }
  f.setAttribute('color', new THREE.BufferAttribute(c, 3));
  const m = new THREE.Mesh(f, MAT.std({ rimPower: 0.05, roughness: 0.95 })); m.receiveShadow = true; m.castShadow = true; return m;
}

/* ===== Ortak nesneler ===== */
function gullGeo() { const b = new Build(); b.add(G.cap(0.16, 0.6, 4, 8), '#ffffff', { rz: Math.PI / 2 }); for (const s of [-1, 1]) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-0.2, 0, 0, 0.2, 0, 0, 0, 0.35, s * 1, 0.2, 0, 0, 0.1, 0.28, s * 1.7, 0, 0.35, s * 1], 3)); g.computeVertexNormals(); b.add(g, '#ffffff', { to: '#c6d4e4' }); } return b.geo(); }
/* Taş kule: gövde uzun, zemin altına iner; yalnızca gereken kadarı görünür */
function stoneTower(R = 5.6, H = 92) {
  const b = new Build(), n = 18, step = 2.3, tone = ['#d9c19a', '#cdb189', '#e4cfac', '#c4a67d'];
  for (let k = 0; k * step < H; k++) { const y = -k * step - step / 2; b.add(G.cyl(R, R, step, n, true), tone[k % 4], { y, ry: (k % 2) * Math.PI / n, jit: 0.085, flat: true }); if (k % 5 === 2) for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + 0.35 + (k % 2) * 0.5; b.add(G.box(0.95, 1.9, 0.5), '#5a4a3c', { x: Math.sin(a) * R * 0.985, z: Math.cos(a) * R * 0.985, y, ry: a }); b.add(G.box(1.35, 0.3, 0.6), '#f0dfc0', { x: Math.sin(a) * R, z: Math.cos(a) * R, y: y - 1.05, ry: a }); } }
  b.add(G.cyl(R + 1.5, R + 0.1, 1.3, n), '#c9ad84', { y: 0.1, to: '#ead7b6' }); b.add(G.cyl(R + 1.65, R + 1.65, 0.35, n), '#f3e4c8', { y: 0.92 });
  for (let i = 0; i < 26; i++) { const a = i / 26 * TAU; b.add(G.cyl(0.1, 0.1, 1.1, 5), '#8a96a8', { x: Math.sin(a) * (R + 1.45), z: Math.cos(a) * (R + 1.45), y: 1.6 }); } b.add(G.tor(R + 1.45, 0.12, 6, 36), '#6d7a8f', { y: 2.15, rx: Math.PI / 2 });
  b.add(G.cyl(R - 0.7, R - 0.7, 5.4, n), '#dcc6a1', { y: 3.6, jit: 0.05 }); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; b.add(G.box(1.25, 2.9, 0.4), '#46607f', { x: Math.sin(a) * (R - 0.72), z: Math.cos(a) * (R - 0.72), y: 3.7, ry: a, to: '#8fc4ea' }); }
  b.add(G.cyl(R - 0.1, R - 0.3, 0.6, n), '#f3e4c8', { y: 6.5 }); b.add(G.cone(R + 0.25, 8.6, n), '#51698c', { y: 11.1, to: '#7f9cc4', jit: 0.05 }); b.add(G.cyl(0.12, 0.2, 2, 6), '#ffc52e', { y: 16.2 }).add(G.sph(0.5, 10, 8), '#ffc52e', { y: 17.1 });
  return b.geo();
}
/* Çelik kafes kule: Ay ve Mars için */
function latticeTower(c1 = '#eef3fa', c2 = '#ff5a3c', H = 92, w = 6) {
  const b = new Build(), s = 6; for (const x of [-w / 2, w / 2]) for (const z of [-w / 2, w / 2]) for (let y = 0; y < H; y += s) b.add(G.cyl(0.3, 0.3, s, 6), (y / s) % 2 ? c2 : c1, { x, z, y: -y - s / 2 });
  for (let y = 0; y < H; y += s) { const L = Math.hypot(w, s), a = Math.atan2(s, w); for (const z of [-w / 2, w / 2]) { b.add(G.box(w, 0.26, 0.26), '#aab6c6', { y: -y, z }); b.add(G.box(L, 0.18, 0.18), '#93a1b5', { y: -y - s / 2, z, rz: (y / s) % 2 ? a : -a }); } for (const x of [-w / 2, w / 2]) { b.add(G.box(0.26, 0.26, w), '#aab6c6', { y: -y, x }); b.add(G.box(0.18, 0.18, L), '#93a1b5', { y: -y - s / 2, x, rx: (y / s) % 2 ? a : -a }); } }
  b.add(G.rbox(w + 2.4, 0.7, w + 2.4, 0.2), '#d6deea', { y: 0.35 }); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; b.add(G.cyl(0.12, 0.12, 1.6, 6), c2, { x: Math.cos(a) * 5.2, z: Math.sin(a) * 5.2, y: 1.4 }); } b.add(G.rbox(w - 1.4, 3.6, w - 1.4, 0.7), c1, { x: -0.6, y: 2.4, to: '#ffffff' }); b.add(G.rbox(w - 2.8, 1.2, 0.3, 0.14), '#2f4668', { x: -0.6, y: 2.9, z: w / 2 - 0.68, to: '#7fd0ff' });
  b.add(G.cyl(0.1, 0.1, 6, 6), '#c9d3e0', { x: -1.6, y: 7 }); b.add(G.sph(0.42, 10, 8), c2, { x: -1.6, y: 10.1 }); b.add(new THREE.SphereGeometry(1.5, 16, 8, 0, TAU, 0, 1.1), '#ffffff', { x: 1, y: 4.4, rx: 2.4, to: '#b9c6d6', flat: false }); return b.geo();
}
function astronautGeo() {
  const b = new Build(), W = '#f4f7fb'; b.add(G.cap(0.62, 0.7, 6, 14), W, { y: 1.75, flat: false, to: '#ffffff' }).add(G.sph(0.66, 20, 16), W, { y: 2.95, flat: false }).add(G.sph(0.56, 20, 16), '#ffb52e', { y: 2.98, z: 0.2, sx: 0.95, sy: 0.8, flat: false, to: '#ffe39a' }).add(G.rbox(1, 1.3, 0.6, 0.18), '#cfd8e4', { y: 2, z: -0.65 });
  for (const s of [-1, 1]) { b.add(G.cap(0.24, 0.7, 5, 10), W, { x: s * 0.82, y: 1.85, rz: s * 0.55, flat: false }).add(G.sph(0.25, 12, 10), '#ff6a3c', { x: s * 1.12, y: 1.35, flat: false }).add(G.cap(0.28, 0.6, 5, 10), W, { x: s * 0.32, y: 0.75, flat: false }).add(G.rbox(0.55, 0.35, 0.85, 0.14), '#7f8da3', { x: s * 0.33, y: 0.2, z: 0.1 }); } b.add(G.rbox(0.5, 0.32, 0.12, 0.05), '#1f7cff', { y: 1.95, z: 0.62 }); return b.geo();
}
function landerGeo() {
  const b = new Build(); b.add(G.cyl(3, 3.3, 2, 8), '#d99a2b', { y: 2.6, jit: 0.12, to: '#ffd877' }); b.add(G.cyl(2.2, 2.6, 1.8, 8), '#dfe6ef', { y: 4.5, jit: 0.05 }).add(G.cyl(1.2, 2.1, 1, 8), '#c3cedb', { y: 5.8 }); b.add(G.box(1, 0.8, 0.2), '#2f4668', { y: 4.7, z: 2.35, to: '#7fd0ff' });
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4, c = Math.cos(a), s = Math.sin(a); b.add(G.cyl(0.14, 0.14, 3.6, 6), '#b7c2d0', { x: c * 3.6, z: s * 3.6, y: 1.5, order: 'YXZ', ry: -a, rz: 0.55 }); b.add(G.cyl(0.8, 0.9, 0.22, 12), '#d99a2b', { x: c * 4.6, z: s * 4.6, y: 0.12 }); } b.add(G.cyl(0.05, 0.05, 2.4, 5), '#ffffff', { x: 0.6, y: 7.4 }); b.add(G.sph(0.8, 12, 8), '#ffffff', { x: -0.9, y: 6.9, sy: 0.35, rz: 0.5 }); return b.geo();
}
function roverGeo() {
  const b = new Build(); b.add(G.rbox(4, 0.9, 2.4, 0.2), '#f0f3f7', { y: 1.7 }).add(G.box(3.7, 0.12, 2.6), '#2b4f8f', { y: 2.25, to: '#4e83d6' }).add(G.cyl(0.12, 0.14, 1.9, 8), '#c9d3e0', { x: 1.5, y: 3.1 }).add(G.rbox(1, 0.55, 0.5, 0.12), '#ffffff', { x: 1.6, y: 4.2 }).add(G.cyl(0.18, 0.18, 0.12, 12), '#16305a', { x: 2.12, y: 4.2, z: 0.12, rz: Math.PI / 2 });
  for (const s of [-1, 1]) { b.add(G.box(3.7, 0.18, 0.18), '#8a97a9', { y: 1.15, z: s * 1.45 }); for (const x of [-1.7, 0, 1.7]) b.add(G.cyl(0.62, 0.62, 0.5, 14), '#3a4352', { x, y: 0.62, z: s * 1.55, rx: Math.PI / 2 }).add(G.cyl(0.3, 0.3, 0.56, 8), '#dfe6ef', { x, y: 0.62, z: s * 1.55, rx: Math.PI / 2 }); } b.add(new THREE.SphereGeometry(0.9, 14, 8, 0, TAU, 0, 1.1), '#ffffff', { x: -1.2, y: 2.6, rx: -0.5 }); return b.geo();
}
function domeGeo() { const b = new Build(); b.add(new THREE.SphereGeometry(5, 20, 10, 0, TAU, 0, Math.PI / 2), '#eef3fa', { flat: true, jit: 0.03, to: '#ffffff' }).add(G.cyl(5.2, 5.4, 0.8, 20), '#ff7a45', { y: 0.3 }).add(G.rbox(2.6, 2.6, 3, 0.4), '#dfe7f1', { y: 1.3, z: 5 }).add(G.rbox(1.6, 1.9, 0.3, 0.2), '#2f4668', { y: 1.2, z: 6.5, to: '#8fd8ff' }); for (let i = 0; i < 5; i++) { const a = -0.9 + i * 0.45; b.add(G.sph(0.62, 10, 8), '#ffe39a', { x: Math.sin(a) * 4.55, z: Math.cos(a) * 4.55, y: 2.4 }); } return b.geo(); }

/* Uzaydan Dünya: her üçgen tek renk, karalar hafif yüksek */
function earthGeo() {
  const g = new THREE.IcosahedronGeometry(1, 14), P = g.attributes.position, c = new Float32Array(P.count * 3), t = COL('#fff'), v = V3(), land = (x, y, z) => fbm(x * 1.9 + z * 0.7 + 4.2, y * 1.9 - z * 1.1 + 6.4), cloud = (x, y, z) => fbm(x * 2.2 - z * 1.3 + 11, y * 5.2 + z * 0.8 + 2);
  for (let i = 0; i < P.count; i += 3) {
    v.set(0, 0, 0); for (let j = 0; j < 3; j++) v.add(V3(P.getX(i + j), P.getY(i + j), P.getZ(i + j))); v.normalize(); const L = land(v.x, v.y, v.z), C = cloud(v.x, v.y, v.z), ice = Math.abs(v.y) > 0.87, k = C > 0.6 ? 1.045 : L > 0.53 ? 1.012 : 1;
    t.set(C > 0.6 || ice ? '#ffffff' : L > 0.6 ? '#c9b36a' : L > 0.53 ? '#4fae58' : L > 0.5 ? '#37a6e6' : '#1f6fd6'); for (let j = 0; j < 3; j++) { const q = i + j; P.setXYZ(q, P.getX(q) * k, P.getY(q) * k, P.getZ(q) * k); c.set([t.r, t.g, t.b], q * 3); }
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.computeVertexNormals(); return g;
}

/* Çatlak desenli buz yüzeyi; aur: yeşil kutup ışığı yansıması */
function iceMesh(w, L, W, fc, fN, fF, aur = 0, sky = '#79b4e6') {
  return new THREE.Mesh(new THREE.PlaneGeometry(L, W).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: { tex: { value: cells() }, c1: { value: COL('#a9dcf6') }, c2: { value: COL('#5fb2e6') }, sky: { value: COL(sky) }, eye: { value: w.cam.position }, aur: { value: aur }, t: { value: 0 }, fN: { value: fN }, fF: { value: fF }, fc: { value: COL(fc) } }, vertexShader: 'varying vec3 vW; void main(){ vec4 q=modelMatrix*vec4(position,1.); vW=q.xyz; gl_Position=projectionMatrix*viewMatrix*q; }', fragmentShader: `uniform sampler2D tex; uniform vec3 c1,c2,sky,eye,fc; uniform float t,fN,fF,aur; varying vec3 vW; void main(){ vec2 p=vW.xz; float a=texture2D(tex,p*.018).r,b=texture2D(tex,p.yx*.05+.3).r,g=texture2D(tex,p*.006).g; vec3 c=mix(c2,c1,g*1.3); c=mix(c,vec3(1.),(1.-smoothstep(.01,.06,a))*.6+(1.-smoothstep(.01,.05,b))*.22); vec3 V=eye-vW; float d=length(V); float fr=pow(1.-V.y/d,5.); c=mix(c,sky,fr*.55); c+=aur*vec3(.05,.42,.3)*exp(-pow((p.y+4.)*.16,2.))*(.35+.25*sin(p.x*.05+t*.3))*.5; c=mix(c,fc,smoothstep(fN,fF,d)); gl_FragColor=vec4(c,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` }));
}
/* Gölgeyi tutan saydam katman */
function shadowMesh(L, W, color = '#0b2a5c', k = 0.38) { const m = new THREE.Mesh(new THREE.PlaneGeometry(L, W).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ color, opacity: k })); m.position.y = 0.02; m.receiveShadow = true; return m; }

/* Işıklı noktalar; saydamlık 1'den küçükse parlama halkası gibi toplanır */
function glowPoints(pts, cs, s, o) {
  const g = new THREE.BufferGeometry().setFromPoints(pts), c = []; pts.forEach((_, i) => { const k = COL(cs[i % cs.length]); c.push(k.r, k.g, k.b); }); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  const m = new THREE.Points(g, new THREE.PointsMaterial({ size: s, vertexColors: true, map: discTex(), transparent: true, opacity: o, depthWrite: false, fog: false, toneMapped: false, blending: o < 1 ? THREE.AdditiveBlending : THREE.NormalBlending })); m.frustumCulled = false; return m;
}

/* ===== Bütün sahnelerin kullandığı nesneler ===== */
function cannonParts() {
  const body = new Build(), W = '#8a5a2b', W2 = '#b98243';
  for (const s of [-1, 1]) { body.add(G.rbox(3.6, 0.5, 0.34, 0.12), W, { x: -0.5, y: -0.42, z: s * 0.78, to: W2 }); body.add(G.rbox(1.5, 0.75, 0.34, 0.16), W, { x: -0.1, y: -0.12, z: s * 0.78, to: W2 }); }
  body.add(G.cyl(0.13, 0.13, 2.4, 10), '#3b4a66', { rx: Math.PI / 2, y: 0 });
  const wheel = new Build();
  wheel.add(G.tor(0.62, 0.13, 8, 22), '#5b3a1c').add(G.cyl(0.18, 0.18, 0.34, 12), '#ffc52e', { rx: Math.PI / 2 }); for (let i = 0; i < 4; i++) wheel.add(G.box(1.15, 0.13, 0.12), W2, { rz: i * Math.PI / 4 });
  const wg = wheel.geo(); for (const [x, s] of [[0.75, 1], [0.75, -1], [-1.6, 1], [-1.6, -1]]) body.put(wg, { x, y: -0.12, z: s * 1.12, s: x < 0 ? 0.78 : 1 });
  const barrel = new Build(), A = '#24407e', B = '#3f6fd1';
  barrel.add(G.lathe([[0, -1.35], [0.3, -1.3], [0.5, -1.12], [0.42, -0.95], [0.74, -0.8], [0.8, -0.5], [0.74, 0.6], [0.66, 2.1], [0.72, 2.45], [0.86, 2.6], [0.86, 2.86], [0.74, 2.95], [0.56, 2.95], [0.54, 1.6], [0, 1.5]], 28), A, { to: B, flat: false });
  for (const [y, r] of [[-0.42, 0.83], [0.72, 0.77], [2.2, 0.72]]) barrel.add(G.tor(r, 0.09, 8, 30), '#ffc52e', { y, rx: Math.PI / 2, flat: false });
  return { body: body.geo(), barrel: barrel.geo() };
}
function towerGeo(H) {
  const b = new Build(), W = '#a86f3a', D = '#7a4c23';
  for (const x of [-1.9, 1.9]) for (const z of [-1.5, 1.5]) b.add(G.cyl(0.2, 0.24, H, 8), W, { x, z, y: -H / 2, jit: 0.05 });
  for (let y = -1.6; y > -H; y -= 3) { for (const z of [-1.5, 1.5]) { b.add(G.box(4, 0.2, 0.16), D, { y, z }); b.add(G.box(4.7, 0.16, 0.12), W, { y: y - 1.5, z, rz: 0.66 }); } for (const x of [-1.9, 1.9]) b.add(G.box(0.16, 0.2, 3.1), D, { x, y }); }
  for (let i = 0; i < 9; i++) b.add(G.rbox(0.56, 0.2, 4.1, 0.06, 1), i % 2 ? '#c98f4e' : '#b67a3c', { x: -2.4 + i * 0.6, y: 0, jit: 0.04 });
  return b.geo();
}
function palmGeo(seed) {
  const r = rng(seed), b = new Build(), bend = 0.5 + r() * 0.7, n = 8; let px = 0, py = 0;
  for (let i = 0; i < n; i++) { const a = bend * (i / n) * 0.9; b.add(G.cyl(0.2 - i * 0.012, 0.24 - i * 0.012, 0.72, 7), i % 2 ? '#a9773f' : '#c08a4c', { x: px + Math.sin(a) * 0.32, y: py + Math.cos(a) * 0.32, rz: -a }); px += Math.sin(a) * 0.62; py += Math.cos(a) * 0.62; }
  for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + r(); b.add(G.cone(0.42, 2.7, 4), '#2f9b48', { x: px + Math.cos(a) * 1.05, y: py - 0.12, z: Math.sin(a) * 1.05, order: 'YXZ', ry: -a, rz: -Math.PI / 2 - 0.42, sz: 1, sx: 0.28, to: '#8fdc4d', jit: 0.08 }); }
  for (let i = 0; i < 3; i++) b.add(G.ico(0.2, 1), '#7a4a20', { x: px + Math.cos(i * 2.1) * 0.25, y: py - 0.2, z: Math.sin(i * 2.1) * 0.25 });
  return b.geo();
}
function houseGeo(wall = '#fff4e0', roof = '#f0584a', tepe = '#ff8a6b') {
  const b = new Build(); b.add(G.box(2.4, 1.7, 2), wall, { y: 0.85, to: '#ffffff' }); b.add(G.cone(2.05, 1.35, 4), roof, { y: 2.35, ry: Math.PI / 4, sz: 0.92, to: tepe });
  b.add(G.box(0.5, 0.9, 0.1), '#8a5a2b', { y: 0.45, z: 1.02 }); for (const x of [-0.72, 0.72]) b.add(G.box(0.42, 0.42, 0.1), '#5cc3ee', { x, y: 1.05, z: 1.02 }); b.add(G.box(0.3, 0.8, 0.3), '#c9b8a6', { x: 0.7, y: 2.6, z: -0.3 }); return b.geo();
}
function lighthouseGeo() {
  const b = new Build(); for (let i = 0; i < 5; i++) b.add(G.cyl(1.25 - i * 0.14 - 0.14, 1.25 - i * 0.14, 1.7, 18), i % 2 ? '#ff5a4f' : '#ffffff', { y: 0.85 + i * 1.7 });
  b.add(G.cyl(0.95, 0.95, 0.2, 18), '#394b6b', { y: 8.6 }); b.add(G.cyl(0.42, 0.42, 1, 12), '#ffe58a', { y: 9.2 }); b.add(G.cone(0.85, 0.9, 18), '#ff5a4f', { y: 10.1 }); return b.geo();
}
function boatGeo() {
  const b = new Build(); b.add(G.rbox(3.4, 0.8, 1.3, 0.3), '#ff7a45', { y: 0.3, warp: (x, y, z) => [x * (y < 0 ? 0.72 : 1), y, z * (y < 0 ? 0.6 : 1)], to: '#ffd9a0' }); b.add(G.cyl(0.07, 0.07, 4.2, 6), '#7a4c23', { y: 2.6 });
  const sail = (w, h, x) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, w, 0, 0.25, 0, h, 0, 0, 0, 0, 0, h, 0, w, 0, 0.25], 3)); g.computeVertexNormals(); b.add(g, '#ffffff', { x, y: 1.05, to: '#ffe9c7' }); }; sail(1.7, 3.2, 0.12); sail(-1.3, 2.5, -0.12); return b.geo();
}
function ringGeo(R = 2.5, t = 0.55) { const b = new Build(); for (let i = 0; i < 12; i++) b.add(G.tor(R, t, 10, 5, TAU / 12), i % 2 ? '#ffffff' : '#ff3f55', { rx: -Math.PI / 2, ry: 0, rz: 0, warp: (x, y, z) => { const a = i / 12 * TAU, c = Math.cos(a), s = Math.sin(a); return [x * c - y * s, x * s + y * c, z]; }, flat: false }); return b.geo(); }
function island(w, x, z, R, H, seed, o = {}) {
  const f = (px, pz) => { const d = Math.hypot(px - x, (pz - z) * (o.k || 1)) / R, n = fbm(px * 0.16 + seed, pz * 0.16) - 0.5; return (1 - Math.pow(clamp(d + n * 0.28, 0, 2), 2.4)) * H + n * H * 0.35 - (o.sink || 0.9); };
  const m = terrain({ w: R * 2.6, d: R * 2.6 / (o.k || 1), nx: o.n || 26, nz: o.n || 26, x, z, h: (a, b) => Math.max(-3, f(a, b)), color: (cx, cy, cz, up) => cy < (o.beach ?? 0.75) ? '#ffe2a0' : up < 0.72 ? (cy > H * 0.5 ? '#a8a29a' : '#c49a6c') : cy > H * 0.62 ? '#79c84b' : '#9adf5a' });
  w.add(m); return f;
}
function penguinGeo(scarf = '#ff4d5e', hat = null) {
  const b = new Build(), K = '#26365c', K2 = '#3a4f82', W = '#ffffff';
  b.add(G.sph(1, 26, 20), K, { y: 1.35, sx: 0.98, sy: 1.32, sz: 0.94, flat: false, to: K2 }).add(G.sph(0.93, 26, 20), W, { x: 0.18, y: 1.22, sx: 0.92, sy: 1.18, sz: 0.86, flat: false });
  b.add(G.sph(0.78, 26, 20), K, { y: 2.95, flat: false, to: K2 }); for (const s of [-1, 1]) b.add(G.sph(0.36, 18, 14), W, { x: 0.42, y: 2.92, z: s * 0.27, sx: 0.85, sy: 1.15, flat: false }).add(G.sph(0.115, 12, 10), '#0c1530', { x: 0.71, y: 3, z: s * 0.26, flat: false }).add(G.sph(0.04, 8, 6), '#ffffff', { x: 0.81, y: 3.05, z: s * 0.23, flat: false }).add(G.sph(0.13, 10, 8), '#ff9db0', { x: 0.6, y: 2.68, z: s * 0.46, sx: 0.5, sy: 0.7, flat: false });
  b.add(G.cone(0.21, 0.52, 10), '#ff9a2e', { x: 0.92, y: 2.78, rz: -Math.PI / 2, sx: 0.75, to: '#ffc04a' });
  b.add(G.tor(0.68, 0.17, 10, 24), scarf, { y: 2.32, rx: Math.PI / 2, flat: false }).add(G.rbox(0.3, 0.95, 0.14, 0.07), scarf, { x: -0.55, y: 1.95, z: 0.42, rz: -0.5 });
  if (hat) { b.add(new THREE.SphereGeometry(0.8, 20, 10, 0, TAU, 0, Math.PI / 2), hat, { y: 3.12, flat: false }).add(G.tor(0.77, 0.12, 8, 22), W, { y: 3.16, rx: Math.PI / 2, flat: false }).add(G.sph(0.2, 10, 8), W, { y: 3.98, flat: false }); } else if (hat !== false) b.add(G.tor(0.79, 0.09, 8, 26), '#7a4c23', { y: 3.12, rx: Math.PI / 2, ry: -0.12, flat: false }).add(G.cyl(0.24, 0.24, 0.16, 16), '#8fe0ff', { x: 0.72, y: 3.32, z: 0.27, rz: Math.PI / 2 }).add(G.cyl(0.24, 0.24, 0.16, 16), '#8fe0ff', { x: 0.72, y: 3.32, z: -0.27, rz: Math.PI / 2 }).add(G.tor(0.25, 0.06, 6, 16), '#ffc52e', { x: 0.8, y: 3.32, z: 0.27, ry: Math.PI / 2 }).add(G.tor(0.25, 0.06, 6, 16), '#ffc52e', { x: 0.8, y: 3.32, z: -0.27, ry: Math.PI / 2 });
  for (const s of [-1, 1]) b.add(G.sph(0.34, 12, 8), '#ff9a2e', { x: 0.28, y: 0.12, z: s * 0.42, sx: 1.4, sy: 0.42, flat: false }); return b.geo();
}
function flipperGeo() { return new Build().add(G.sph(0.5, 14, 10), '#26365c', { y: -0.62, sx: 0.55, sy: 1.5, sz: 0.24, flat: false, to: '#3a4f82' }).geo(); }
function sledGeo(engine = true) {
  const b = new Build(), W = '#b9743a', W2 = '#e0a05a'; for (let i = 0; i < 5; i++) b.add(G.rbox(6, 0.22, 0.5, 0.07, 1), i % 2 ? W : W2, { y: 0.92, z: (i - 2) * 0.56 });
  for (const s of [-1, 1]) { b.add(G.rbox(6.2, 0.2, 0.24, 0.08), '#ff4d5e', { x: 0, y: 0.13, z: s * 1.05 }); b.add(G.tor(0.72, 0.12, 8, 14, Math.PI * 0.62), '#ff4d5e', { x: 3.08, y: 0.84, z: s * 1.05, rz: -Math.PI / 2, flat: false }); for (const x of [-2, 0, 2]) b.add(G.box(0.2, 0.75, 0.2), '#8a5a2b', { x, y: 0.5, z: s * 1.05 }); }
  if (engine) for (const [x, d] of [[-3.1, 1], [3.55, -1]]) b.add(G.cyl(0.46, 0.5, 1.3, 16), '#e9eef6', { x, y: d > 0 ? 1.35 : 1.95, rz: Math.PI / 2, to: '#ffffff' }).add(G.cone(0.62, 0.62, 16), '#48577a', { x: x - d * 0.72, y: d > 0 ? 1.35 : 1.95, rz: d > 0 ? -Math.PI / 2 : Math.PI / 2 }).add(G.tor(0.5, 0.09, 8, 18), '#ffc52e', { x: x + d * 0.2, y: d > 0 ? 1.35 : 1.95, ry: Math.PI / 2 }); return b.geo();
}
function iglooGeo() { const b = new Build(); for (let k = 0; k < 6; k++) { const a = k / 6 * 1.35, r = Math.cos(a) * 4, y = Math.sin(a) * 4; for (let i = 0, n = 14 - k; i < n; i++) { const q = (i + (k % 2) * 0.5) / n * TAU; b.add(G.rbox(r * TAU / n * 0.95, 0.92, 0.7, 0.14, 1), i % 2 ? '#dff1ff' : '#c4e2fb', { x: Math.sin(q) * r, z: Math.cos(q) * r, y: y + 0.4, order: 'YXZ', ry: q, rx: -a, jit: 0.03 }); } } b.add(G.cyl(1.5, 1.5, 2.4, 14, true), '#c4e2fb', { z: 4.4, rx: Math.PI / 2, y: 0.4 }).add(G.cyl(1.1, 1.1, 0.2, 14), '#ffb84a', { z: 5.5, rx: Math.PI / 2, y: 0.4 }); return b.geo(); }
const crateGeo = (c = '#c98f4e', d = '#8a5a2b') => { const b = new Build(); b.add(G.box(0.92, 0.92, 0.92), c, { to: '#e0ad6b' }); for (const s of [-1, 1]) for (const [w, h, x, y] of [[1, 0.16, 0, 0.42], [1, 0.16, 0, -0.42], [0.16, 1, 0.42, 0], [0.16, 1, -0.42, 0]]) { b.add(G.box(w, h, 0.06), d, { x, y, z: s * 0.48 }); b.add(G.box(0.06, h, w), d, { z: x, y, x: s * 0.48 }); } for (const s of [-1, 1]) b.add(G.box(1.1, 0.13, 0.05), d, { z: s * 0.475, rz: 0.78 }); return b.geo(); };
function robotParts() {
  const b = new Build(), O = '#ff8a2b', O2 = '#ffb547', D = '#33405c';
  for (const s of [-1, 1]) { b.add(G.rbox(3.3, 1.15, 0.85, 0.5, 4), D, { y: 0.6, z: s * 1.05, flat: false }); for (const x of [-1, 0, 1]) b.add(G.cyl(0.36, 0.36, 0.92, 14), '#8fa0bd', { x, y: 0.6, z: s * 1.05, rx: Math.PI / 2 }).add(G.cyl(0.16, 0.16, 0.98, 10), '#ffc52e', { x, y: 0.6, z: s * 1.05, rx: Math.PI / 2 }); }
  b.add(G.rbox(1.9, 0.5, 1.5, 0.2), '#56678a', { y: 1.35 }).add(G.rbox(2.3, 2.1, 2.2, 0.42, 4), O, { y: 2.55, flat: false, to: O2 }).add(G.rbox(0.16, 1.1, 1.5, 0.07), '#23304c', { x: 1.12, y: 2.6 }).add(G.cyl(0.42, 0.5, 0.4, 14), '#56678a', { y: 3.75 });
  for (const s of [-1, 1]) b.add(G.sph(0.52, 18, 14), '#56678a', { x: 0.15, y: 3, z: s * 1.35, flat: false }); b.add(G.rbox(0.7, 1.4, 1.4, 0.2), D, { x: -1.3, y: 2.6 }).add(G.cyl(0.14, 0.14, 0.9, 8), '#8fa0bd', { x: -1.35, y: 3.6, z: 0.4 }).add(G.cyl(0.14, 0.14, 0.7, 8), '#8fa0bd', { x: -1.35, y: 3.5, z: -0.4 });
  const h = new Build(); h.add(G.rbox(1.7, 1.25, 1.75, 0.42, 4), '#fff2dd', { y: 0.62, flat: false, to: '#ffffff' }).add(G.rbox(0.2, 0.82, 1.42, 0.1), '#1b2742', { x: 0.82, y: 0.64 }).add(G.cyl(0.05, 0.05, 0.7, 6), '#8fa0bd', { y: 1.55 }).add(G.sph(0.18, 12, 10), '#ff4d5e', { y: 1.95, flat: false }); for (const s of [-1, 1]) h.add(G.cyl(0.32, 0.32, 0.24, 16), O, { y: 0.62, z: s * 0.95, rx: Math.PI / 2 });
  const a = new Build(); for (const s of [-1, 1]) a.add(G.cyl(0.2, 0.24, 1.9, 12), '#8fa0bd', { x: 1.05, y: 2.75, z: s * 1.35, rz: Math.PI / 2 + 0.22 }).add(G.rbox(0.34, 0.95, 0.75, 0.14), D, { x: 2.1, y: 2.5, z: s * 1.28 }).add(G.cyl(0.29, 0.29, 0.5, 12), O, { x: 1.2, y: 2.72, z: s * 1.35, rz: Math.PI / 2 + 0.22 });
  return { body: b.geo(), head: h.geo(), arms: a.geo() };
}
function containerGeo(c, c2) { const b = new Build(); b.add(G.box(12, 5, 5), c, { y: 2.5, to: c2 }); for (let i = 0; i < 17; i++) b.add(G.box(0.3, 4.2, 5.24), c, { x: -5.4 + i * 0.675, y: 2.5, to: c2 }); for (const x of [-5.95, 5.95]) for (const z of [-2.5, 2.5]) b.add(G.box(0.36, 5.1, 0.36), c, { x, y: 2.5, z }); for (const y of [0.15, 4.9]) for (const z of [-2.55, 2.55]) b.add(G.box(12.2, 0.32, 0.3), c, { y, z }); return b.geo(); }
function craneGeo() { const b = new Build(), R = '#ff5a3c', W = '#fff1e0'; for (const x of [-7, 7]) for (const z of [-5, 5]) b.add(G.box(1, 26, 1), R, { x, y: 13, z, to: '#ff8a5a' }); for (const z of [-5, 5]) { b.add(G.box(15, 1, 1), W, { y: 9, z }); b.add(G.box(15, 1.2, 1.2), R, { y: 25.5, z }); b.add(G.box(17.5, 0.5, 0.5), W, { y: 17, z, rz: 0.82 }); } b.add(G.box(3, 1.6, 52), R, { y: 27, z: 8, to: '#ff8a5a' }).add(G.box(4, 3, 4), W, { y: 24.6, z: 16 }).add(G.box(0.6, 14, 0.6), R, { y: 33, z: -2 }).add(G.box(0.3, 0.3, 30), '#56678a', { y: 33.5, z: 14, rx: 0.42 }); for (const x of [-0.8, 0.8]) b.add(G.box(0.1, 10, 0.1), '#33405c', { x, y: 18.5, z: 24 }); b.add(G.box(5, 0.6, 2.4), '#ffc52e', { y: 13.4, z: 24 }); return b.geo(); }
function shipGeo() { const b = new Build(); b.add(G.rbox(64, 9, 14, 2, 2), '#24407e', { y: 2, warp: (x, y, z) => [x + (x > 20 ? (y + 4.5) * 0.7 : 0), y, z * (x > 22 ? 0.45 : 1)] }).add(G.box(60, 1, 14.4), '#ff5a3c', { y: -1.4 }).add(G.box(9, 12, 12), '#ffffff', { x: -24, y: 12 }).add(G.box(9.3, 1.6, 12.3), '#33405c', { x: -24, y: 15.6 }).add(G.cyl(1.4, 1.6, 6, 12), '#ff5a3c', { x: -27, y: 20 }); const C = ['#ff7a45', '#1f9bd6', '#ffc52e', '#2fb872', '#e8475f']; const r = rng(3); for (let i = 0; i < 6; i++) for (let k = 0; k < 1 + Math.floor(r() * 3); k++) b.add(G.box(6.6, 3.2, 11), C[Math.floor(r() * 5)], { x: -14 + i * 7, y: 8.2 + k * 3.3, jit: 0.02 }); return b.geo(); }
function chimneyGeo(seed) {
  const r = rng(seed), b = new Build(), n = 1 + Math.floor(r() * 3); for (let i = 0; i < n; i++) { const a = i / n * TAU + r(), d = i ? 1.1 + r() * 0.6 : 0, h = (i ? 2.4 : 4) + r() * 1.6, w = 0.95 + r() * 0.35, x = Math.cos(a) * d, z = Math.sin(a) * d; b.add(G.lathe([[w * 1.3, 0], [w, h * 0.2], [w * 0.72, h * 0.5], [w * 0.5, h * 0.8], [w * 0.42, h]], 9), '#e8b98f', { x, z, paint: (px, py) => py / h < 0.2 ? '#dba27a' : py / h < 0.42 ? '#f0c8a0' : py / h < 0.58 ? '#e6b08c' : '#fbe3c4', jit: 0.05 }); b.add(G.blob(w * 0.66, 1, 0.16, seed + i), '#a47c63', { x, z, y: h + w * 0.22, sy: 0.55, to: '#c9a184', jit: 0.05 }); if (i === 0 && r() < 0.6) b.add(G.rbox(0.34, 0.5, 0.2, 0.08), '#6b4a3a', { x: 0, y: h * 0.32, z: w * 0.84 }).add(G.rbox(0.26, 0.3, 0.2, 0.08), '#6b4a3a', { x: 0.3, y: h * 0.52, z: w * 0.6 }); } return b.geo();
}
function balloonGeo(cs) {
  const b = new Build(), pts = [[0.02, 6.3], [1.2, 6.15], [2.3, 5.5], [2.95, 4.4], [3.05, 3.4], [2.7, 2.3], [1.9, 1.2], [1.05, 0.35], [0.75, 0]]; b.add(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])).reverse(), 24), cs[0], { flat: false, paint: (x, y, z, i) => { const t = Math.floor(i / 6 / 8); return y > 2.9 && y < 3.7 && cs[2] ? cs[2] : cs[t % 2]; } });
  b.add(G.rbox(1, 0.8, 1, 0.14, 1), '#8a5a2b', { y: -1.7, to: '#b9783c' }).add(G.box(1.1, 0.16, 1.1), '#5b3a1c', { y: -1.3 }); for (const x of [-0.42, 0.42]) for (const z of [-0.42, 0.42]) b.add(G.cyl(0.025, 0.025, 1.45, 4), '#5b3a1c', { x: x * 1.2, z: z * 1.2, y: -0.62 }); b.add(G.sph(0.24, 8, 6), '#ffd257', { y: -0.5, sy: 1.6 }); return b.geo();
}
function canopyGeo() {
  const b = new Build(), n = 13, cs = ['#ff4d5e', '#ffc52e', '#ffffff', '#1f7cff']; for (let i = 0; i < n; i++) { const a = (i - (n - 1) / 2) / n * 1.9, R = 8.4; b.add(G.rbox(1.4, 0.55, 5.2, 0.26, 2), cs[i % 4], { x: Math.sin(a) * R, y: Math.cos(a) * R, rz: -a, to: null }); } return b.geo();
}
function diver() {
  const mk = g => { const m = new THREE.Mesh(g, MAT.std({ roughness: 0.55 })); m.castShadow = m.receiveShadow = true; return m; }, S = '#1f7cff', S2 = '#4f9bff', D = '#26365c', g = new THREE.Group();
  const t = new Build(); t.add(G.rbox(0.78, 1.55, 1.12, 0.34, 4), S, { y: 0.1, flat: false, to: S2 }).add(G.rbox(0.8, 0.3, 1.14, 0.12), '#ffc52e', { y: -0.55 }).add(G.rbox(0.62, 1.3, 1, 0.24, 3), '#ff7a2e', { x: -0.58, y: 0.18, flat: false }).add(G.sph(0.56, 22, 16), '#ffffff', { x: 0.04, y: 1.42, flat: false, paint: (x, y, z) => Math.abs(z) < 0.12 ? '#ff4d5e' : '#ffffff' }).add(G.sph(0.44, 20, 14), '#2b3f66', { x: 0.22, y: 1.4, sy: 0.72, flat: false, to: '#7fd0ff' }); g.add(mk(t.geo()));
  const arm = new Build().add(G.cap(0.19, 0.95, 5, 12), S, { y: -0.6, flat: false }).add(G.sph(0.24, 12, 10), '#ffffff', { y: -1.24, flat: false }).geo(), leg = new Build().add(G.cap(0.25, 1.15, 5, 12), S, { y: -0.72, flat: false }).add(G.rbox(0.62, 0.34, 0.42, 0.14), D, { x: 0.1, y: -1.55 }).geo(); g.arms = [-1, 1].map(s => { const p = new THREE.Group(); p.position.set(0, 0.68, s * 0.62); p.add(mk(arm)); g.add(p); return p; }); g.legs = [-1, 1].map(s => { const p = new THREE.Group(); p.position.set(0, -0.62, s * 0.3); p.add(mk(leg)); g.add(p); return p; }); return g;
}
function cabinGeo(c, c2) { const b = new Build(); b.add(G.cyl(0.95, 0.8, 0.95, 16), c, { y: -1.75, to: c2 }).add(G.cyl(1.02, 1.02, 0.14, 16), '#fff3d8', { y: -1.24 }).add(G.cone(1.15, 0.6, 16), c, { y: -0.1, to: c2 }).add(G.sph(0.13, 8, 6), '#ffc52e', { y: 0.24 }).add(G.tor(1.1, 0.06, 6, 22), '#fff3d8', { y: -0.38, rx: Math.PI / 2 }); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; b.add(G.cyl(0.045, 0.045, 0.9, 5), '#fff3d8', { x: Math.cos(a) * 0.86, z: Math.sin(a) * 0.86, y: -0.82 }); } return b.geo(); }
function riderGeo(c) { const b = new Build(); b.add(G.cap(0.24, 0.3, 4, 10), c, { y: -1.12, flat: false }).add(G.sph(0.25, 14, 10), '#ffd9b8', { y: -0.72, flat: false }).add(new THREE.SphereGeometry(0.27, 14, 8, 0, TAU, 0, 1.5), '#5b3a1c', { y: -0.69, flat: false }); return b.geo(); }
function tentGeo(c) { const b = new Build(), n = 12; for (let i = 0; i < n; i++) { const a = i / n * TAU, w = TAU / n; b.add(new THREE.CylinderGeometry(3, 3, 2.4, 1, 1, true, a, w), i % 2 ? c : '#fff6e6', { y: 1.2 }); b.add(new THREE.CylinderGeometry(0.05, 3.5, 2.2, 1, 1, true, a, w), i % 2 ? '#fff6e6' : c, { y: 3.4 }); } b.add(G.cyl(0.06, 0.06, 1.4, 5), '#ffc52e', { y: 5 }).add(G.box(0.9, 0.45, 0.05), c, { x: 0.45, y: 5.45 }).add(G.box(1.3, 1.9, 0.2), '#ffd98a', { y: 0.95, z: 2.92 }); return b.geo(); }
function carGeo(c = '#ff4338', c2 = '#ff7a5c') {
  const b = new Build(); b.add(G.rbox(4.3, 0.85, 1.95, 0.32, 4), c, { y: 0.78, flat: false, to: c2 }).add(G.rbox(2.2, 0.8, 1.66, 0.34, 4), '#1f2d4d', { x: -0.25, y: 1.42, flat: false, to: '#5f8fd0' }).add(G.rbox(1.6, 0.14, 1.5, 0.07), '#ffffff', { x: -0.3, y: 1.84 }).add(G.rbox(4.32, 0.16, 0.5, 0.06), '#ffffff', { y: 1.13 }).add(G.rbox(0.5, 0.34, 2, 0.12), '#33405c', { x: 2.05, y: 0.52 }).add(G.rbox(0.5, 0.34, 2, 0.12), '#33405c', { x: -2.05, y: 0.52 }).add(G.rbox(0.5, 0.1, 2, 0.04), c, { x: -2.05, y: 1.62 }).add(G.box(0.12, 0.42, 0.1), '#33405c', { x: -2, y: 1.38, z: 0.7 }).add(G.box(0.12, 0.42, 0.1), '#33405c', { x: -2, y: 1.38, z: -0.7 });
  for (const s of [-1, 1]) { b.add(G.sph(0.2, 12, 10), '#fff3b8', { x: 2.08, y: 0.86, z: s * 0.66, sx: 0.5, flat: false }).add(G.rbox(0.08, 0.2, 0.46, 0.03), '#ff2a2a', { x: -2.14, y: 0.88, z: s * 0.62 }); for (const x of [1.35, -1.35]) b.add(G.cyl(0.46, 0.46, 0.36, 18), '#1b2436', { x, y: 0.46, z: s * 0.94, rx: Math.PI / 2 }).add(G.cyl(0.25, 0.25, 0.4, 10), '#dfe6f0', { x, y: 0.46, z: s * 0.94, rx: Math.PI / 2 }); } return b.geo();
}
const baleGeo = () => new Build().add(G.cyl(1, 1, 1.5, 16), '#e9bd55', { rx: Math.PI / 2, y: 1, to: '#ffe08a', jit: 0.06 }).add(G.cyl(1.02, 1.02, 0.12, 16), '#b98a2f', { rx: Math.PI / 2, y: 1, z: 0.4 }).add(G.cyl(1.02, 1.02, 0.12, 16), '#b98a2f', { rx: Math.PI / 2, y: 1, z: -0.4 }).geo();

/* ===== Ortamlar: gökyüzü, ışık, zemin ve süsler bir arada ===== */
const VAKIT = {
  gunduz: { sky: { top: '#3c98e8', mid: '#c2e7ff', low: '#e4f5ff', sun: [0.5, 0.5, -0.7], sunColor: '#fff6da', glow: 0.8 }, dir: [0.45, 0.85, 0.55], color: '#fff2d4', power: 3, hemi: ['#d9efff', '#93b96c', 1], bulut: ['#ffffff', '#bcd9f5', 0.3], env: 0.55, su: ['#0b86bd', '#2fd0cc'] },
  sabah: { sky: { top: '#58a8ee', mid: '#ffe9cf', low: '#fff3e0', sun: [-0.6, 0.2, -0.75], sunColor: '#fff0c8', glow: 1 }, dir: [-0.6, 0.65, 0.55], color: '#ffe4bd', power: 2.9, hemi: ['#dcecff', '#c2b083', 1], bulut: ['#fff8ee', '#ffd9b0', 0.35], env: 0.6, su: ['#2584c4', '#5fd0cf'] },
  aksam: { sky: { top: '#3a6fd0', mid: '#ffcf9f', low: '#ffbe8a', sun: [0.6, 0.12, -0.8], sunColor: '#ffe6a8', glow: 1.15 }, dir: [-0.5, 0.65, 0.6], color: '#ffd9ae', power: 2.9, hemi: ['#d5deff', '#c99a78', 1], bulut: ['#ffe9d8', '#ff9f7a', 0.4], env: 0.6, su: ['#2a6fb5', '#5cc0c4'] },
  gunbatimi: { sky: { top: '#3b2a86', mid: '#ff9e8a', low: '#ff8f86', sun: [0.35, 0.07, -0.9], sunColor: '#ffd38a', glow: 1.3, stars: 0.4 }, dir: [0.4, 0.65, 0.65], color: '#ffcaa8', power: 2.5, hemi: ['#c9b4ff', '#9a5f7c', 1.05], bulut: ['#ffb7b0', '#ff7f8f', 0.45], env: 0.6, su: ['#4a3f9e', '#c77bb0'] },
  gece: { sky: { top: '#070d33', mid: '#2a3f94', low: '#223580', sun: [-0.4, 0.24, -0.88], sunColor: '#e6edff', glow: 0.5, stars: 1 }, dir: [-0.5, 0.8, 0.5], color: '#b4c6ff', power: 1.7, hemi: ['#8ea4ff', '#2b3a6b', 1], bulut: ['#5a6fc2', '#2b3f94', 0.4], env: 0.5, su: ['#0b1f5c', '#2a62a8'] },
  firtina: { sky: { top: '#141a38', mid: '#4d5a87', low: '#3f4b76', sun: [0, 0.6, -0.8], glow: 0, disc: 0 }, dir: [-0.3, 0.9, 0.5], color: '#c3cef2', power: 1.6, hemi: ['#95a5da', '#2f3b5c', 1.05], bulut: ['#333e68', '#1a2144', 0.5], env: 0.5, su: ['#14305e', '#3c6c97'] },
  kutup: { sky: { top: '#0b1b4d', mid: '#4f8fd6', low: '#8fc4ee', sun: [-0.5, 0.2, -0.85], sunColor: '#d8ecff', glow: 0.7, stars: 0.8, aurora: 0.9 }, dir: [-0.45, 0.75, 0.55], color: '#dbe9ff', power: 2.2, hemi: ['#b7d6ff', '#7fa0d0', 1.1], env: 0.6, su: ['#1a5fa5', '#6fc6ea'] }
};
function gok(w, vakit, o = {}) {
  const q = VAKIT[vakit]; w.sky({ ...q.sky, fog: o.fog || [120, 800], env: q.env, ...o.sky });
  w.sun({ dir: q.dir, color: q.color, power: q.power, hemi: q.hemi, area: o.area || 26, center: o.center || [0, 4, 0], ...o.sun }); if (q.bulut && o.bulut !== 0) bulutlar(w, q.bulut, o.bulut || 12, o); return q;
}
function bulutlar(w, [c, e, k], n, { by = 62, br = 430, bs = 11, seed = 4 } = {}) {
  const R = rng(seed + 90), L = []; for (let i = 0; i < n; i++) { const a = (i + 0.2 + R() * 0.6) / n * 2.6 - 1.3; L.push({ x: Math.sin(a) * br, z: -Math.cos(a) * br, y: by + R() * 105, s: bs + R() * bs, sy: bs * 0.7 + R() * bs * 0.4, ry: -a }); }
  const m = new THREE.MeshStandardMaterial({ color: c, roughness: 1, emissive: e, emissiveIntensity: k, fog: false }), g = [7, 8, 9].map((s, i) => scatter(w, Prop.cloud(s), L.filter((_, j) => j % 3 === i), m, false)); w.ambient.push(t => g.forEach((q, i) => { q.position.x = Math.sin(t * 0.012 + i) * 16; }));
}
/* Sahnenin önünü kapatmadan çevreye serpiştir */
function serp(seed, n, r0, r1, { y = () => 0, s = [0.8, 1.3], on = 0.8, ok = () => true, pow = 0.6 } = {}) {
  const R = rng(seed), L = []; let k = 0;
  while (L.length < n && k++ < n * 40) { const a = R() * TAU, r = r0 + (r1 - r0) * Math.pow(R(), 1 / (pow + 0.4)), x = Math.sin(a) * r, z = Math.cos(a) * r, q = s[0] + R() * (s[1] - s[0]), t = R() * TAU; if ((z > 0 && Math.abs(x) < r0 * 0.8 + z * on) || !ok(x, z)) continue; L.push({ x, z, y: y(x, z) - 0.06, s: q, ry: t }); }
  return L;
}
const bol = (L, k) => Array.from({ length: k }, (_, i) => L.filter((_, j) => j % k === i));
const cicekGeo = c => { const b = new Build().add(G.cyl(0.03, 0.03, 0.42, 4), '#3f9a3a', { y: 0.2 }).add(G.ico(0.09, 0), '#ffd23e', { y: 0.47 }); for (let i = 0; i < 5; i++) b.add(G.ico(0.11, 0), c, { x: Math.cos(i / 5 * TAU) * 0.13, z: Math.sin(i / 5 * TAU) * 0.13, y: 0.43 }); return b.geo(); };
function daglar(w, c1, c2, { n = 17, r = 470, h = [50, 130], seed = 5, kar = null, y = -8, yay = 3 } = {}) {
  const R = rng(seed), b = new Build();
  for (let i = 0; i < n; i++) {
    const a = (i + R() * 0.7) / n * yay - yay / 2, H = h[0] + R() * (h[1] - h[0]), q = r * (0.9 + R() * 0.25), g = new THREE.ConeGeometry(H * (0.95 + R() * 0.5), H, 9, 5), P = g.attributes.position, top = y + H;
    for (let j = 0; j < P.count; j++) { const X = P.getX(j), Y = P.getY(j), Z = P.getZ(j), u = 0.5 - Y / H, k = 1 + (hash2(Math.round(X * 9) + i, Math.round(Z * 9) + Math.round(Y)) - 0.5) * 0.55 * u; P.setXYZ(j, X * k, Y + (hash2(Math.round(Z * 9), Math.round(X * 9) + i) - 0.5) * H * 0.13 * (u > 0.02 ? 1 : 0), Z * k); }
    b.add(g, c1, { x: Math.sin(a) * q, z: -Math.cos(a) * q, y: y + H / 2, ry: R() * 6, to: c2, jit: 0.05, ...(kar ? { paint: (X, Y, Z) => Y > top - H * 0.36 + (hash2(Math.floor(X / 9), Math.floor(Z / 9)) - 0.5) * H * 0.2 ? kar : Y > top - H * 0.7 ? c2 : c1 } : {}) });
  }
  const m = new THREE.Mesh(b.geo(), MAT.std({ rimPower: 0 })); w.add(m); return m;
}
/* Tepeli çayır. ic(x,z): ortadaki zeminin rengi; duz: x boyunca düz kalan şeridin yarı genişliği */
function cayir(w, { vakit = 'gunduz', r0 = 16, seed = 3, agac = 90, renk, agacRenk, cam = 0, dag = ['#7fa6cc', '#b5d3ea'], fog, area, duz = 0, ic, sky, sun, cicek = 90, kaya = 22, bulut, ok = () => true, tepe = 1, kesZ = 1e9, y0 = 0 } = {}) {
  const gc = vakit === 'gece' || vakit === 'firtina', gb = vakit === 'gunbatimi', C = renk || (gc ? ['#3f7f6a', '#35705f', '#2c6156', '#26544d'] : gb ? ['#6fb0a2', '#5a9c98', '#4b8890', '#3f7686'] : ['#98df62', '#7acd52', '#5fb648', '#47a147']); gok(w, vakit, { fog: fog || [90, 640], area: area || r0 * 1.5, seed, sky, sun, bulut });
  const h = (x, z) => { if (z > kesZ) return -60; const r = Math.hypot(x, z), k = duz ? smooth(duz, duz * 3, Math.abs(z)) : 1; return y0 + k * tepe * (smooth(r0 * 1.1, r0 * 3.4, r) * (fbm(x * 0.02 + seed, z * 0.02) - 0.42) * 15 + smooth(90, 330, r) * (4 + fbm(x * 0.01, z * 0.01 + seed) * 42)); };
  w.add(terrain({ w: 1300, d: 1300, nx: 112, nz: 46, polar: 2.3, h, color: (x, y, z, ny) => { const q = ic?.(x, z); if (q) return q; const n = fbm(x * 0.05 + 9, z * 0.05); return ny < 0.78 ? '#b79a6b' : C[n < 0.37 ? 0 : n < 0.5 ? 1 : n < 0.63 ? 2 : 3]; } }));
  const yer = (x, z) => (!duz || Math.abs(z) > duz * 1.15) && ok(x, z), T = agacRenk || (gc ? ['#1f5a55', '#3b8a74'] : gb ? ['#2f7f86', '#7fd0b0'] : ['#3f9a3a', '#93d44e']), L = serp(seed, agac, r0 * 1.5, 175, { y: h, s: [1.5, 2.6], ok: yer }), nc = Math.round(L.length * cam);
  bol(L.slice(nc), 3).forEach((l, i) => l.length && scatter(w, Prop.tree(seed + i, T, gc ? '#4a4258' : undefined), l)); if (nc) bol(L.slice(0, nc), 2).forEach((l, i) => scatter(w, Prop.pine(seed + i, gc ? ['#123f4c', '#23665f'] : undefined), l));
  scatter(w, Prop.bush(seed, T), serp(seed + 1, 34, r0 * 1.15, 90, { y: h, s: [0.7, 1.4], ok: yer })); scatter(w, Prop.grass(gc ? ['#2f6f5c', '#4f9a78'] : undefined), serp(seed + 2, 260, r0 * 0.9, 70, { y: h, s: [0.9, 1.8], on: 0.25, ok: yer }), MAT.std({ side: THREE.DoubleSide }), false); scatter(w, Prop.rock(seed, gc ? '#3f4a6b' : undefined, gc ? '#66739c' : undefined), serp(seed + 3, kaya, r0 * 1.1, 110, { y: h, s: [0.5, 1.6], ok: yer }));
  if (cicek) ['#ff6b8b', '#ffffff', '#ffcf3e'].forEach((c, i) => scatter(w, cicekGeo(gc ? { '#ff6b8b': '#8c5a9c', '#ffffff': '#a9b8e8', '#ffcf3e': '#c9a65c' }[c] : c), serp(seed + 20 + i, cicek / 3, r0 * 0.9, 48, { y: h, s: [1, 1.7], on: 0.3, ok: yer }), MAT.std(), false));
  if (dag) daglar(w, gc ? '#24346f' : gb ? '#6a4a92' : dag[0], gc ? '#3a4d92' : gb ? '#a878b4' : dag[1], { seed }); return h;
}
/* Kumsal ada: ortası düz, çevresi deniz */
function sahil(w, { vakit = 'gunduz', r0 = 13, seed = 2, palmiye = 13, renk = ['#ffe6ad', '#ffdc96'], cim = '#a3dc62', area, sky, fog, sun, uzak = 4, bulut, ok = () => true, ic, y = -1.6 } = {}) {
  const q = gok(w, vakit, { fog: fog || [150, 780], area: area || r0 * 1.7, seed, sky, sun, bulut }), Ri = r0 * 2.1, R = rng(seed + 5), far = []; for (let i = 0; i < uzak; i++) { const a = (i + 0.3 + R() * 0.5) / uzak * 2.2 - 1.1, d = 130 + R() * 130; far.push([Math.sin(a) * d, -Math.cos(a) * d, 16 + R() * 18]); }
  w.water({ y, deep: q.su[0], near: q.su[1], isles: [[0, -r0 * 0.3, Ri * 0.86, 1], ...far.map(f => [f[0], f[1], f[2] * 0.98, 1])], cell: 0.05 });
  const h = (x, z) => { const d = Math.hypot(x, z + r0 * 0.3) / Ri, n = fbm(x * 0.1 + seed, z * 0.1) - 0.5, r = Math.hypot(x, z); return -smooth(0.6, 1.14, d + n * 0.24) * (2.4 - y) + smooth(r0, r0 * 1.5, r) * Math.max(0, n) * 3.4 * (1 - smooth(0.7, 0.95, d)); };
  w.add(terrain({ w: Ri * 2.7, d: Ri * 2.7, nx: 72, nz: 22, polar: 1.1, z: -r0 * 0.3, h: (a, b) => Math.max(-4.5, h(a, b)), color: (cx, cy, cz, up) => { const c = ic?.(cx, cz); if (c) return c; const n = fbm(cx * 0.13 + 3, cz * 0.13); return cy < y + 0.55 ? '#ecca8d' : cim && Math.hypot(cx, cz) > r0 * 0.95 && n > 0.5 && cy > -0.7 ? cim : renk[n < 0.5 ? 0 : 1]; } }));
  const yer = (a, b) => h(a, b) > -0.6 && ok(a, b); bol(serp(seed, palmiye, r0 * 1.05, Ri * 0.85, { y: h, s: [1.1, 1.7], on: 1, ok: yer }), 2).forEach((l, i) => l.length && scatter(w, palmGeo(seed + i), l)); scatter(w, Prop.rock(seed, '#9d8a78', '#d6c4ac'), serp(seed + 1, 16, r0 * 1.1, Ri * 1.02, { y: h, s: [0.5, 1.5], ok })); scatter(w, Prop.bush(seed), serp(seed + 2, 12, r0 * 1.1, Ri * 0.8, { y: h, s: [0.8, 1.4], ok: yer }));
  far.forEach((f, i) => { const g = island(w, f[0], f[1], f[2], 9 + i * 3, seed + i, { sink: 2.4, n: 18 }); const l = []; for (let k = 0; k < 9; k++) { const a = R() * TAU, d = R() * f[2] * 0.6, x = f[0] + Math.cos(a) * d, z = f[1] + Math.sin(a) * d; l.push({ x, z, y: g(x, z) - 0.2, s: 2 + R() }); } scatter(w, Prop.tree(seed + i), l); }); return h;
}
/* Karlı düzlük */
function karli(w, { vakit = 'kutup', r0 = 16, seed = 6, agac = 90, area, yagis = 0, sky, ic, fog, sun, duz = 0, ok = () => true, bulut, kesZ = 1e9 } = {}) {
  gok(w, vakit, { fog: fog || [90, 620], area: area || r0 * 1.5, seed, sky, sun, bulut }); const koyu = vakit === 'gece' || vakit === 'kutup', C = koyu ? ['#c3d8f8', '#aec8f0', '#d3e4fc'] : ['#f4faff', '#e2eefb', '#ffffff'];
  const h = (x, z) => { if (z > kesZ) return -9; const r = Math.hypot(x, z), k = duz ? smooth(duz, duz * 3, Math.abs(z)) : 1; return k * (smooth(r0 * 1.05, r0 * 3, r) * (fbm(x * 0.024 + seed, z * 0.024) - 0.4) * 13 + smooth(90, 330, r) * (4 + fbm(x * 0.01, z * 0.01 + seed) * 40)); };
  w.add(terrain({ w: 1300, d: 1300, nx: 112, nz: 44, polar: 2.3, h, color: (x, y, z) => { const q = ic?.(x, z); if (q) return q; const n = fbm(x * 0.06, z * 0.06 + 4); return C[n < 0.42 ? 0 : n < 0.6 ? 1 : 2]; } }));
  const yer = (x, z) => (!duz || Math.abs(z) > duz * 1.15) && ok(x, z); bol(serp(seed, agac, r0 * 1.45, 180, { y: h, s: [1.7, 3.1], ok: yer }), 3).forEach((l, i) => scatter(w, Prop.pine(seed + i, koyu ? ['#17505e', '#2f7f7c'] : ['#1f6b55', '#3fa06f'], koyu ? '#dceaff' : '#ffffff'), l)); scatter(w, Prop.rock(seed, koyu ? '#6f86b5' : '#8b99ad', '#eef5ff'), serp(seed + 3, 24, r0 * 1.1, 100, { y: h, s: [0.6, 1.8], ok: yer }));
  daglar(w, koyu ? '#3c5fa8' : '#8fb1d6', koyu ? '#6b8fd0' : '#bcd5ee', { seed, kar: koyu ? '#d6e6ff' : '#ffffff', h: [60, 150] }); if (yagis) yagisKar(w, yagis, r0 * 2.6); return h;
}
function yagisKar(w, n, R, c = '#ffffff') {
  const g = new THREE.BufferGeometry(), P = new Float32Array(n * 3), r = rng(3); for (let i = 0; i < n; i++) P.set([(r() - 0.5) * R * 2, r() * R, (r() - 0.6) * R * 1.6], i * 3); g.setAttribute('position', new THREE.BufferAttribute(P, 3));
  const u = { t: { value: 0 }, R: { value: R }, px: { value: 600 }, c: { value: COL(c) } }, m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: u, vertexShader: 'uniform float t,R,px; void main(){ vec3 p=position; p.y=mod(p.y-t*(1.6+fract(p.x*7.)*1.2),R); p.x+=sin(t*.7+p.z)*.8; vec4 m=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*m; gl_PointSize=clamp((.13+.1*fract(p.z*3.))*px/-m.z,1.5,18.); }', fragmentShader: 'uniform vec3 c; void main(){ float a=smoothstep(.5,.25,length(gl_PointCoord-.5)); if(a<.02) discard; gl_FragColor=vec4(c,a*.9);\n#include <colorspace_fragment>\n}' })); m.frustumCulled = false; w.add(m); w.ambient.push(t => { u.t.value = t; u.px.value = view.h * renderer.getPixelRatio() / 0.536; }); return m;
}
/* Yağmur: hızlı düşen ince çizgiler */
function yagmur(w, n = 700, R = 60, c = '#b9cdf5') {
  const g = new THREE.BufferGeometry(), P = new Float32Array(n * 6), E = new Float32Array(n * 2), r = rng(8); for (let i = 0; i < n; i++) { const x = (r() - 0.5) * R * 2, y = r() * R, z = (r() - 0.7) * R * 1.3; P.set([x, y, z, x, y, z], i * 6); E[i * 2 + 1] = 1; } g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('e', new THREE.BufferAttribute(E, 1));
  const u = { t: { value: 0 }, R: { value: R }, c: { value: COL(c) } }, m = new THREE.LineSegments(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: u, vertexShader: 'attribute float e; uniform float t,R; varying float a; void main(){ vec3 p=position; p.y=mod(p.y-t*46.,R)-3.; p.y+=e*1.7; p.x+=(p.y)*.1; a=e; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }', fragmentShader: 'uniform vec3 c; varying float a; void main(){ gl_FragColor=vec4(c,(1.-a)*.42);\n#include <colorspace_fragment>\n}' })); m.frustumCulled = false; w.add(m); w.ambient.push(t => { u.t.value = t; }); return m;
}
/* Deniz altı */
function sualti(w, { r0 = 14, seed = 7, y = 0, area, balik = 46, fog = [26, 190], sky, h: H = 1 } = {}) {
  w.sky({ top: '#7be3ee', mid: '#1b93c6', low: '#0b5f9c', sun: [0.1, 0.95, -0.2], sunColor: '#e6ffff', glow: 1, disc: 0, fog, env: 0.75, ...sky }); w.sun({ dir: [0.2, 0.95, 0.4], color: '#d6fbff', power: 2.5, area: area || r0 * 1.7, center: [0, y + 6, 0], hemi: ['#a5f0ff', '#2b6f9c', 1.15] });
  const h = (x, z) => { const r = Math.hypot(x, z); return y + (smooth(r0 * 0.7, r0 * 2.4, r) * (fbm(x * 0.05 + seed, z * 0.05) - 0.38) * 12 + (fbm(x * 0.2, z * 0.2) - 0.5) * 0.7) * H; };
  w.add(terrain({ w: 480, d: 480, nx: 90, nz: 32, polar: 1.9, h, color: (x, cy, z, ny) => { const n = fbm(x * 0.09, z * 0.09 + 2); return ny < 0.8 ? '#6d8f9c' : n < 0.45 ? '#e9dca6' : n < 0.6 ? '#dccb93' : '#c4c08e'; } }));
  const mercan = (c1, c2, s) => { const b = new Build(), R = rng(s); for (let i = 0; i < 9; i++) { const a = R() * TAU, t = 0.25 + R() * 0.55, L = 1 + R() * 1.3; b.add(G.cap(0.13 + R() * 0.1, L, 3, 7), c1, { x: Math.cos(a) * t * 0.8, z: Math.sin(a) * t * 0.8, y: L * 0.5, rz: -Math.cos(a) * t, rx: Math.sin(a) * t, to: c2, flat: false }); } return b.geo(); }, yel = (c1, c2) => { const b = new Build(); for (let i = 0; i < 4; i++) b.add(G.tor(0.5 + i * 0.3, 0.07, 5, 14, Math.PI), c1, { y: 0.1, to: c2 }); for (let i = 1; i < 8; i++) { const a = i / 8 * Math.PI; b.add(G.cyl(0.04, 0.08, 1.4, 5), c1, { x: Math.cos(a) * 0.7, y: Math.sin(a) * 0.7 + 0.1, rz: a - Math.PI / 2 }); } return b.geo(); };
  const o = { y: h, s: [0.9, 2.1] }; [['#ff5d7d', '#ffb0a0'], ['#ff9a3e', '#ffd98a'], ['#a45be8', '#e3b1ff']].forEach((c, i) => scatter(w, mercan(...c, i + 3), serp(seed + i, 16, r0 * 0.95, 70, o))); scatter(w, yel('#ff5fa8', '#ffc0dd'), serp(seed + 9, 14, r0, 60, o)); scatter(w, Prop.rock(seed, '#4f7488', '#86aeb8'), serp(seed + 5, 26, r0, 90, { y: h, s: [0.8, 3] }));
  const yo = new Build(); for (let i = 0; i < 5; i++) yo.add(new THREE.PlaneGeometry(0.32, 3 + i * 0.4, 1, 6), '#1f8f6a', { x: (i - 2) * 0.35, z: Math.sin(i * 2) * 0.3, y: 1.5 + i * 0.2, ry: i, to: '#8fe07a', warp: (x, yy, z) => [x * (1 - Math.max(0, yy) * 0.18) + Math.sin(yy * 1.7 + i) * 0.16, yy, z] }); const ym = MAT.std({ side: THREE.DoubleSide }), yu = { value: 0 }, ob = ym.onBeforeCompile; ym.onBeforeCompile = s => { ob(s); s.uniforms.yt = yu; s.vertexShader = 'uniform float yt;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat yk=max(0.,position.y)*.16; transformed.x+=sin(yt*1.3+instanceMatrix[3].x+position.y*.8)*yk;'); }; ym.customProgramCacheKey = () => 'yosun'; scatter(w, yo.geo(), serp(seed + 7, 60, r0 * 0.95, 75, { y: h, s: [0.9, 1.9] }), ym, false);
  const bg = c => new Build().add(G.sph(0.5, 10, 8), c, { sx: 1.25, sy: 0.72, sz: 0.36, to: '#ffffff', flat: false }).add(G.cone(0.36, 0.55, 4), c, { x: -0.8, rz: -Math.PI / 2, sz: 0.3 }).add(G.cone(0.16, 0.4, 4), c, { y: 0.36, sz: 0.3 }).add(G.sph(0.07, 6, 5), '#14233f', { x: 0.42, y: 0.08, z: 0.13 }).add(G.sph(0.07, 6, 5), '#14233f', { x: 0.42, y: 0.08, z: -0.13 }).geo(), R = rng(seed), d = new THREE.Object3D();
  if (balik) ['#ffb52e', '#ff6a5c', '#4fd0e8'].forEach((c, k) => { const n = Math.ceil(balik / 3), L = Array.from({ length: n }, () => [r0 * 1.2 + R() * r0 * 1.6, 3 + R() * 12, R() * TAU, (0.05 + R() * 0.05) * (k % 2 ? -1 : 1), 0.7 + R() * 0.8]), m = new THREE.InstancedMesh(bg(c), MAT.std({ roughness: 0.5 }), n); m.frustumCulled = false; w.add(m); const f = t => { L.forEach((q, i) => { const a = q[2] + t * q[3], s = Math.sign(q[3]); d.position.set(Math.sin(a) * q[0] * 1.3, y + q[1] + Math.sin(t * 0.7 + i) * 0.5, Math.cos(a) * q[0] - r0 * 1.7); d.rotation.set(0, a + (s > 0 ? 0 : Math.PI) + Math.sin(t * 6 + i) * 0.12, 0); d.scale.setScalar(q[4]); d.updateMatrix(); m.setMatrixAt(i, d.matrix); }); m.instanceMatrix.needsUpdate = true; }; f(0); w.ambient.push(f); });
  const isk = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { t: yu }, vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 v; uniform float t; void main(){ float a=smoothstep(0.,.5,v.x)*smoothstep(1.,.5,v.x)*smoothstep(0.,.9,v.y)*(.75+.25*sin(t*.8+v.x*3.)); gl_FragColor=vec4(.65,1.,1.,a*.15); }' }), sh = new Build(); [-26, -14, -3, 10, 21, 33].forEach((x, i) => sh.add(new THREE.PlaneGeometry(4 + i % 3 * 2.6, 70), '#fff', { x, y: y + 26, z: -24 - i % 2 * 9, rz: 0.28 })); const sg = sh.geo(); { const uv = []; for (let i = 0; i < 6; i++) uv.push(0, 1, 0, 0, 1, 1, 0, 0, 1, 0, 1, 1); sg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); } const sm = new THREE.Mesh(sg, isk); sm.renderOrder = 4; w.add(sm);
  let nb = 0; w.ambient.push((t, dt) => { yu.value = t; nb += dt; if (nb > 0.35) { nb = 0; w.parts.emit({ n: 1, at: V3((R() - 0.5) * r0 * 3, y + 0.5, -r0 * 0.6 - R() * r0), vel: [0, 2.6, 0], spread: 0.4, color: ['#dffaff', '#ffffff'], size: 0.5, life: 5, shape: 1, alpha: 0.5 }); } }); return h;
}
/* Uzay: yıldızlar ve renkli bulutsu */
function uzay(w, { area = 26, n = 7, sky, c = ['#5a3cff', '#ff4fa3', '#25b9ff'] } = {}) {
  w.sky({ top: '#05071f', mid: '#141650', low: '#090b2c', sun: [0.7, 0.35, -0.6], sunColor: '#ffe9c4', glow: 0.5, stars: 1.2, disc: 0, fog: [2000, 3000], env: 0.6, ...sky }); w.sun({ dir: [0.65, 0.5, 0.55], color: '#fff3dd', power: 3.2, area, hemi: ['#8f9dff', '#2a1d5c', 0.8] });
  const R = rng(15); for (let i = 0; i < n; i++) { const a = (i + R()) / n * 2 - 1, s = hale(w, c[i % c.length], 330 + R() * 260, 0.22); s.position.set(a * 420, -60 + R() * 260, -640); s.renderOrder = -5; s.material.blending = THREE.AdditiveBlending; }
}
/* Şehir: x boyunca yol, arkada renkli binalar */
function sehir(w, { vakit = 'gunduz', seed = 4, L = 320, yol = 5.4, area = 30, bina = 1, fog, sky, sun, on = true, asfalt = '#5a6478' } = {}) {
  const gc = vakit === 'gece'; gok(w, vakit, { fog: fog || [110, 520], area, seed, sky, sun }); const R = rng(seed), z0 = -yol;
  const b = new Build().add(G.box(900, 0.4, 700), gc ? '#2f4a63' : '#a9d77a', { y: -0.75, z: -320 }).add(G.box(900, 0.5, yol * 2), asfalt, { y: -0.25 }).add(G.box(900, 0.75, 7), gc ? '#6c7899' : '#d9d3cb', { y: -0.2, z: z0 - 3.5 }).add(G.box(900, 0.75, 14), gc ? '#6c7899' : '#d9d3cb', { y: -0.2, z: yol + 7 }).add(G.box(900, 0.8, 0.4), '#f2efe9', { y: -0.18, z: z0 - 0.2 }).add(G.box(900, 0.8, 0.4), '#f2efe9', { y: -0.18, z: yol + 0.2 }); for (let x = -L; x < L; x += 7) b.add(G.box(3.4, 0.04, 0.28), '#ffffff', { x, y: 0.01 }); for (let x = -L; x < L; x += 3) b.add(G.box(0.07, 0.06, 7), gc ? '#59658a' : '#c3bcb2', { x, y: 0.17, z: z0 - 3.5 }); w.add(b.mesh(MAT.std({ rimPower: 0.02 })));
  const P = gc ? ['#4a5590', '#5d5a9a', '#3f6d95', '#7a5a8c', '#50709c'] : ['#ff9b7a', '#ffd074', '#8ec9e8', '#f3a6b8', '#9fd6a8', '#c6b2ec', '#f6e3c0'], cam1 = gc ? ['#ffe08a', '#ffd06a', '#39477a'] : ['#5f8cb8', '#7fb0d8', '#cfeaff'];
  const kat = (H, W, D, c, s) => { const g = new Build(), q = rng(s); g.add(G.box(W, H, D), c, { y: H / 2, jit: 0.02 }).add(G.box(W + 0.7, 0.7, D + 0.7), '#ffffff', { y: H + 0.3 }).add(G.box(W * 0.94, 2.6, 0.3), q() < 0.5 ? '#ffffff' : '#33405c', { y: 1.5, z: D / 2 + 0.02 }).add(G.box(W * 0.98, 0.3, 1.5), ['#ff5a5a', '#1f9bd6', '#2fae74'][Math.floor(q() * 3)], { y: 3.1, z: D / 2 + 0.7, rx: 0.25 }); if (q() < 0.6) g.add(G.cyl(0.9, 0.9, 1.7, 10), '#b3683f', { x: W * 0.2, y: H + 1.7 }).add(G.cone(1.1, 0.8, 10), '#7d4527', { x: W * 0.2, y: H + 2.9 }); for (let y = 4.6; y < H - 1.4; y += 2.9) for (let x = -W / 2 + 1.5; x < W / 2 - 0.9; x += 2.1) g.add(G.box(1.1, 1.6, 0.16), gc ? cam1[q() < 0.45 ? 0 : q() < 0.5 ? 1 : 2] : cam1[Math.floor(q() * 2.3)], { x, y, z: D / 2 + 0.05 }).add(G.box(1.3, 0.14, 0.3), '#ffffff', { x, y: y - 0.88, z: D / 2 + 0.1 }); return g.geo(); };
  const V = P.map((c, i) => kat(12 + i % 4 * 5, 9 + i % 3 * 2, 9, c, seed * 9 + i)), S = V.map(() => []); if (bina) for (let row = 0; row < 3; row++) for (let x = -L; x < L; x += 12.6) { const i = Math.floor(R() * V.length); S[i].push({ x: x + R() * 1.4 + row * 5, z: z0 - 12.5 - row * 17, y: -0.2, s: 1 + row * 0.28 }); } V.forEach((g, i) => S[i].length && scatter(w, g, S[i], MAT.std({ rimPower: 0.04 })));
  const tr = [], lm = []; for (let x = -L; x < L; x += 14) { tr.push({ x: x + 4 + R() * 2, z: z0 - 5.3, y: 0.1, s: 1.05 + R() * 0.3, ry: R() * 6 }); lm.push({ x: x + 11, z: z0 - 1.1, y: 0.1 }); } scatter(w, Prop.tree(seed, gc ? ['#1f5a55', '#3b8a74'] : undefined), tr); scatter(w, new Build().add(G.cyl(0.1, 0.17, 6.4, 8), '#33405c', { y: 3.2 }).add(G.box(1.5, 0.14, 0.14), '#33405c', { y: 6.3, z: 0.6, ry: Math.PI / 2 }).add(G.rbox(0.44, 0.24, 0.9, 0.08), gc ? '#fff3b8' : '#eef3fa', { y: 6.2, z: 1.3 }).geo(), lm);
  const uf = new Build(), Q = rng(seed + 2); for (let i = 0; i < 34; i++) { const H = 26 + Q() * 52, W = 12 + Q() * 12; uf.add(G.box(W, H, 12), gc ? '#2e3f7e' : '#a9c7e4', { x: -330 + i * 20 + Q() * 8, y: H / 2, z: -150 - Q() * 60, to: gc ? '#3b4d92' : '#c4dcf2' }); } if (bina) w.add(new THREE.Mesh(uf.geo(), MAT.std({ rimPower: 0 })));
}
/* Işıklı atölye: masa üstü y=0. Duvarda pencere, raflar ve bitkiler */
function atolye(w, { duvar = '#f6c98f', duvar2 = '#e6a96b', masa = '#c98a4a', gece = false, area = 17, W = 30, D = 11, pencere = -9, raf = 9.5, z = -15, sky, sun, masaYok = false, boy = 120 } = {}) {
  w.sky({ ...(gece ? VAKIT.gece.sky : VAKIT.gunduz.sky), fog: [200, 900], env: gece ? 0.5 : 0.7, ...sky }); w.sun(gece ? { dir: [0.35, 0.85, 0.75], color: '#ffd9a0', power: 2.1, area, hemi: ['#a9b2ff', '#7a5a4a', 0.75], ...sun } : { dir: [-0.42, 0.85, 0.8], color: '#fff0d2', power: 2.8, area, hemi: ['#eaf4ff', '#d9a878', 1], ...sun });
  const b = new Build(), F = -9.4, H = 52, R = rng(5), pw = 9.6, ph = 9, py = 6.6, L = boy, k = (x0, x1, y0, y1) => b.add(G.box(x1 - x0, y1 - y0, 0.8), duvar, { x: (x0 + x1) / 2, y: (y0 + y1) / 2, z: z - 0.4 });
  k(-L / 2, pencere - pw / 2, F, F + H); k(pencere + pw / 2, L / 2, F, F + H); k(pencere - pw / 2, pencere + pw / 2, F, py - ph / 2); k(pencere - pw / 2, pencere + pw / 2, py + ph / 2, F + H); b.add(G.box(L, 6.4, 0.5), duvar2, { y: F + 3.2, z: z + 0.2 }).add(G.box(L, 0.5, 0.9), '#fff6e8', { y: F + 6.5, z: z + 0.3 }); for (let x = -L / 2; x < L / 2; x += 2.4) b.add(G.box(0.12, 6, 0.1), '#000000', { x, y: F + 3.1, z: z + 0.48, paint: () => gece ? '#8a5a44' : '#cf9258' });
  for (let i = 0; i < 26; i++) b.add(G.box(L, 0.4, 2.3), ['#b47a48', '#a86f3f', '#bd8552', '#9f6839'][i % 4], { y: F - 0.2, z: z + 1.2 + i * 2.36, jit: 0.02 });
  for (const s of [-1, 1]) b.add(G.box(0.6, ph + 1.2, 1.2), '#ffffff', { x: pencere + s * pw / 2, y: py, z: z + 0.2 }); for (const s of [-1, 0, 1]) b.add(G.box(s ? pw + 1.2 : pw, s ? 0.6 : 0.3, s ? 1.2 : 0.5), '#ffffff', { x: pencere, y: py + s * ph / 2, z: z + 0.2 }); b.add(G.box(0.3, ph, 0.5), '#ffffff', { x: pencere, y: py, z: z + 0.1 }).add(G.box(pw + 2.4, 0.5, 2.2), '#ffffff', { x: pencere, y: py - ph / 2 - 0.4, z: z + 0.8 });
  const cv = gece ? '#4f5fae' : '#fff2dc'; for (const s of [-1, 1]) for (let i = 0; i < 4; i++) b.add(G.cap(0.5, ph + 0.6, 3, 7), i % 2 ? '#ff8f6b' : '#ff7c58', { x: pencere + s * (pw / 2 + 0.6 + i * 0.7), y: py + 0.2, z: z + 0.9, sz: 0.6 }); b.add(G.cyl(0.16, 0.16, pw + 8, 8), '#7a5236', { x: pencere, y: py + ph / 2 + 1.3, z: z + 1, rz: Math.PI / 2 });
  const kitap = ['#ff5d6c', '#1f9bd6', '#ffc52e', '#2fae74', '#a45be8', '#ff9a3e', '#f4f0e6']; for (let r = 0; r < 3; r++) { const y = 2.4 + r * 3.7; b.add(G.box(13, 0.4, 2.2), '#8d5a34', { x: raf, y, z: z + 1.2 }); for (const s of [-1, 1]) b.add(G.box(0.3, 1, 1.6), '#6f4526', { x: raf + s * 5, y: y - 0.6, z: z + 0.9 }); let x = raf - 6.1; while (x < raf + 5.6) { const t = R(); if (t < 0.62) { const q = 0.36 + R() * 0.4, hh = 1.7 + R() * 0.9; b.add(G.box(q, hh, 1.5), kitap[Math.floor(R() * 7)], { x: x + q / 2, y: y + 0.2 + hh / 2, z: z + 1.2 }); x += q + 0.05; } else if (t < 0.75) { b.add(G.cyl(0.62, 0.7, 1.5, 12), ['#8fe0ff', '#ffb1c4', '#c9f27a'][Math.floor(R() * 3)], { x: x + 0.8, y: y + 0.95, z: z + 1.2 }).add(G.cyl(0.4, 0.4, 0.3, 10), '#8a5a33', { x: x + 0.8, y: y + 1.85, z: z + 1.2 }); x += 1.8; } else if (t < 0.88) { b.add(G.cyl(0.6, 0.45, 1, 10), '#e2734a', { x: x + 0.9, y: y + 0.7, z: z + 1.2 }); for (let i = 0; i < 5; i++) b.add(G.blob(0.5, 1, 0.15, i), '#3f9a3a', { x: x + 0.9 + Math.cos(i * 1.3) * 0.42, y: y + 1.6 + (i % 2) * 0.35, z: z + 1.2 + Math.sin(i * 1.3) * 0.3, to: '#9bdc55' }); x += 2; } else x += 0.9; } }
  b.add(G.box(5.4, 7, 0.24), '#ffffff', { x: 0.6, y: 6.8, z: z + 0.15 }).add(G.box(4.8, 6.4, 0.28), gece ? '#3e5fb4' : '#3f9fe0', { x: 0.6, y: 6.8, z: z + 0.16, to: '#8fd6ff' }); for (let i = 0; i < 3; i++) b.add(G.tor(1.7, 0.07, 5, 40), '#ffffff', { x: 0.6, y: 6.8, z: z + 0.36, sx: 1, sy: 0.42, rz: i * Math.PI / 3, order: 'ZYX' }); b.add(G.cyl(0.36, 0.36, 0.1, 18), '#ffc52e', { x: 0.6, y: 6.8, z: z + 0.36, rx: Math.PI / 2 });
  for (const [x, s] of [[-19, 1.5], [21, 1.3]]) { b.add(G.cyl(1.5 * s, 1.1 * s, 2.6 * s, 14), '#5aa9d6', { x, y: F + 1.3 * s, z: z + 4 }); for (let i = 0; i < 11; i++) { const a = i / 11 * TAU, q = 0.5 + (i % 3) * 0.28; b.add(G.sph(1, 8, 6), '#2f8a45', { x: x + Math.cos(a) * 1.7 * s * q, y: F + (4 + (i % 4) * 1.1) * s, z: z + 4 + Math.sin(a) * 1.4 * s * q, sx: 1.25 * s, sy: 0.34 * s, sz: 0.62 * s, rz: Math.cos(a) * -0.9, ry: -a, to: '#8fd45a' }); } b.add(G.cyl(0.14 * s, 0.2 * s, 3.6 * s, 6), '#6f8a3a', { x, y: F + 4 * s, z: z + 4 }); }
  w.add(b.mesh(MAT.std({ rimPower: 0.03 })));
  if (!masaYok) { const m = new Build(), n = 5; for (let i = 0; i < n; i++) m.add(G.rbox(W, 0.8, D / n - 0.05, 0.1), masa, { y: -0.4, z: (i - (n - 1) / 2) * D / n, jit: 0.02 }); m.add(G.box(W - 2, 1.4, D - 1.6), '#7a4e2c', { y: -1.4 }); for (const x of [-1, 1]) for (const zz of [-1, 1]) m.add(G.box(1, 8.4, 1), '#8d5a34', { x: x * (W / 2 - 1.6), y: -5.2, z: zz * (D / 2 - 1.3) }); w.add(m.mesh(MAT.std({ rimPower: 0.05, roughness: 0.6 }))); }
  if (gece) { const l = hale(w, '#ffcf7a', 26, 0.4); l.position.set(-1, 17, z + 4); } else { const T = new Build(); for (let i = 0; i < 9; i++) T.add(G.ico(1, 2), i % 2 ? '#8fd25e' : '#7cc44f', { x: pencere - 36 + i * 9, y: -7, z: -70 - (i % 3) * 9, sx: 12, sy: 9 + (i % 3) * 3, sz: 9 }); w.add(new THREE.Mesh(T.geo(), MAT.std({ rimPower: 0 }))); }
}
/* Karanlık deney salonu: ışınlar iyi görünsün diye koyu zemin, ızgara ve tozlar */
function karanlik(w, { top = '#070a2c', mid = '#1c2770', low = '#121a52', izgara = '#4a63d8', zemin = '#0d1444', y = 0, area = 20, toz = 170, guc = 1.3, r = 60, hemi = ['#93a6ff', '#2a2f78', 0.85] } = {}) {
  w.sky({ top, mid, low, sun: [0, 0.4, -0.9], glow: 0, disc: 0, fog: [400, 900], env: 0.65, stars: 0 }); w.sun({ dir: [-0.35, 0.9, 0.6], color: '#dfe6ff', power: guc, area, hemi });
  const u = { a: { value: COL(zemin) }, b: { value: COL(izgara) }, m: { value: COL(mid) }, r: { value: r } }, f = new THREE.Mesh(new THREE.CircleGeometry(400, 64).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: u, vertexShader: 'varying vec3 p; void main(){ p=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'uniform vec3 a,b,m; uniform float r; varying vec3 p; float g(vec2 q,float s,float w){ vec2 d=abs(fract(q/s-.5)-.5)*s, e=fwidth(q)*.8+w; return max(smoothstep(e.x,0.,d.x),smoothstep(e.y,0.,d.y)); } void main(){ float d=length(p.xz), k=exp(-d*d/(r*r)); vec3 c=mix(m*.55,a,k); c+=b*(g(p.xz,2.,.012)*.16+g(p.xz,10.,.03)*.3)*k; c+=b*.16*exp(-d*d/(r*r*.09)); gl_FragColor=vec4(c,1.);\n#include <colorspace_fragment>\n}' })); f.position.y = y - 0.02; w.add(f); const g = new THREE.Mesh(new THREE.PlaneGeometry(120, 120).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ color: '#02041a', opacity: 0.55 })); g.position.y = y; g.receiveShadow = true; w.add(g);
  if (toz) { const R = rng(9), q = new THREE.BufferGeometry(), P = new Float32Array(toz * 3); for (let i = 0; i < toz; i++) P.set([(R() - 0.5) * 70, y + R() * 30, -R() * 40 + 8], i * 3); q.setAttribute('position', new THREE.BufferAttribute(P, 3)); const t = { value: 0 }, m = new THREE.Points(q, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t, c: { value: COL('#a9b8ff') } }, vertexShader: 'uniform float t; varying float a; void main(){ vec3 p=position; p.x+=sin(t*.2+p.z)*1.2; p.y+=sin(t*.3+p.x)*.8; a=.35+.35*sin(t+p.x*4.); vec4 m=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*m; gl_PointSize=clamp(140./-m.z,1.5,6.); }', fragmentShader: 'uniform vec3 c; varying float a; void main(){ gl_FragColor=vec4(c,a*smoothstep(.5,.1,length(gl_PointCoord-.5))); }' })); m.frustumCulled = false; w.add(m); w.ambient.push(s => { t.value = s; }); }
}
/* Kristalli mağara */
function magara(w, { seed = 3, r0 = 15, renk = ['#4a3a7a', '#5d4a94', '#3b2f66'], kristal = ['#58e0ff', '#ff7ad1', '#ffd05a', '#8a7bff'], area = 24, sky, duz = 0 } = {}) {
  w.sky({ top: '#171338', mid: '#33286a', low: '#221c4c', sun: [0, 0.5, -0.8], glow: 0, disc: 0, fog: [50, 170], env: 0.7, ...sky }); w.sun({ dir: [-0.35, 0.85, 0.65], color: '#ffe6c4', power: 2.1, area, hemi: ['#b3a8ff', '#4a356e', 1] });
  const zem = (x, z) => { const k = duz ? smooth(duz, duz * 2.4, Math.abs(z)) : smooth(r0 * 0.9, r0 * 1.6, Math.hypot(x, z)); return k * (fbm(x * 0.09 + seed, z * 0.09) - 0.3) * 6 + smooth(r0 * 1.2, r0 * 3.2, Math.hypot(x * (duz ? 0.35 : 1), z < 0 ? z * 1.25 : z * 0.4)) * 13; }, C = renk, tn = (x, y, z, up) => { const n = fbm(x * 0.12 + y * 0.1, z * 0.12); return C[n < 0.42 ? 0 : n < 0.56 ? 1 : 2]; };
  w.add(terrain({ w: 260, d: 260, nx: 84, nz: 30, polar: 1.6, h: zem, color: tn })); const b = new Build(), R = rng(seed); for (let i = 0; i < 46; i++) { const x = -110 + i * 4.9, z = -30 - R() * 26, H = 26 + R() * 26, s = 4 + R() * 5; b.add(G.cone(s, H, 7), C[Math.floor(R() * 3)], { x, y: 44 - H / 2 + R() * 6, z, rx: Math.PI, to: '#241c4a', jit: 0.08 }); } for (let i = 0; i < 40; i++) { const x = -110 + i * 5.6, H = 9 + R() * 20, s = 4 + R() * 5; b.add(G.cone(s, H, 7), C[Math.floor(R() * 3)], { x, y: H / 2 - 2, z: -40 - R() * 16, to: '#7a66b8', jit: 0.08 }); } w.add(new THREE.Mesh(b.geo(), MAT.std({ rimPower: 0.1, rimColor: '#a78cff' })));
  const kg = () => { const q = new Build(), r = rng(seed + 2); for (let i = 0; i < 6; i++) { const a = r() * TAU, t = i ? 0.25 + r() * 0.45 : 0, H = i ? 0.9 + r() * 1 : 2.3; q.add(G.lathe([[0.02, 0], [0.36, 0], [0.31, H], [0, H + 0.5]], 6), '#ffffff', { x: Math.cos(a) * t * 0.5, z: Math.sin(a) * t * 0.5, rz: -Math.cos(a) * t * 1.1, rx: Math.sin(a) * t * 1.1 }); } return q.geo(); }, g = kg();
  kristal.forEach((c, i) => { const L = serp(seed + i * 3, 11, r0 * 0.95, 48, { y: zem, s: [0.8, 2.6], on: 1.2, ok: (x, z) => !duz || Math.abs(z) > duz * 1.2 }), m = new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.55, roughness: 0.2, flatShading: true }); scatter(w, g, L, m); L.slice(0, 4).forEach(p => { const s = hale(w, c, 7 * p.s, 0.35); s.position.set(p.x, p.y + 1.4 * p.s, p.z); }); }); return zem;
}
/* Gün döngüsü: saate göre gökyüzü, güneş ve ortam ışığı */
const DONGU = [[0, 'gece'], [5, 'gece'], [7, 'sabah'], [10, 'gunduz'], [16, 'gunduz'], [18.6, 'aksam'], [20, 'gunbatimi'], [21.5, 'gece'], [24, 'gece']];
function gunIsigi(w, saat) { let i = 0; while (i < DONGU.length - 2 && DONGU[i + 1][0] <= saat) i++; const k = clamp((saat - DONGU[i][0]) / (DONGU[i + 1][0] - DONGU[i][0]), 0, 1), A = VAKIT[DONGU[i][1]], B = VAKIT[DONGU[i + 1][1]], c = (t, a, b) => t.copy(COL(a)).lerp(COL(b), k), u = w.skyU; c(u.top.value, A.sky.top, B.sky.top); c(u.mid.value, A.sky.mid, B.sky.mid); c(u.low.value, A.sky.low, B.sky.low); c(u.sc.value, A.sky.sunColor, B.sky.sunColor); u.stars.value = lerp(A.sky.stars || 0, B.sky.stars || 0, k); w.scene.fog.color.copy(u.mid.value); const g = (saat - 6) / 12 * Math.PI, gun = saat > 5.4 && saat < 20.4; u.sd.value.set(gun ? -Math.cos(g) * 0.8 : -0.4, gun ? Math.max(0.04, Math.sin(g) * 0.55) : 0.3, -0.75).normalize(); c(w.light.color, A.color, B.color); w.light.intensity = lerp(A.power, B.power, k); c(w.hemi.color, A.hemi[0], B.hemi[0]); c(w.hemi.groundColor, A.hemi[1], B.hemi[1]); w.scene.environmentIntensity = lerp(A.env, B.env, k) * (0.45 + 0.55 * w.light.intensity / 3); if (w.waterU) { c(w.waterU.deep.value, A.su[0], B.su[0]); c(w.waterU.near.value, A.su[1], B.su[1]); } return k; }

/* ===== Deney düzeneklerinin ortak parçaları ===== */
/* Yumuşak parıltı: her zaman kameraya bakar */
let glowT = null;
function glowTex() { if (glowT) return glowT; const S = 64, d = new Uint8Array(S * S * 4); for (let i = 0; i < S * S; i++) { const r = Math.min(1, Math.hypot(i % S - 31.5, Math.floor(i / S) - 31.5) / 31.5), a = Math.pow(1 - r, 2.2) * 255; d.set([a, a, a, 255], i * 4); } glowT = new THREE.DataTexture(d, S, S); glowT.magFilter = glowT.minFilter = THREE.LinearFilter; glowT.needsUpdate = true; return glowT; }
function hale(w, color, size = 3, op = 1) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, fog: false })); s.scale.setScalar(size); s.renderOrder = 12; w.add(s); return s; }
/* Cam: kenarları parlak, ortası saydam */
function CAM({ kenar = 0.75, op = 0.16, color, ...o } = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: op, roughness: 0.06, metalness: 0, side: THREE.DoubleSide, depthWrite: false, ...(color ? { color } : {}), ...o });
  m.onBeforeCompile = s => { s.uniforms.kn = { value: kenar }; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float kn;').replace('#include <opaque_fragment>', 'float fr = pow(1.0 - abs(dot(normalize(vViewPosition), normal)), 2.2); outgoingLight += vec3(0.75,0.92,1.0)*fr*kn; diffuseColor.a = mix(diffuseColor.a, 0.9, fr*kn);\n#include <opaque_fragment>'); }; m.customProgramCacheKey = () => 'cam' + kenar; return m;
}
/* Işığa az bağlı, rengi canlı kalan malzeme: tanecikler ve karanlık sahnelerdeki sıvılar için */
function CANLI(k = 0.55, o = {}) { const m = new THREE.MeshStandardMaterial({ roughness: 0.3, ...o }); m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * ' + k.toFixed(2) + ';'); }; m.customProgramCacheKey = () => 'canli' + k; return m; }
const SIVI = (o = {}) => new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: 0.62, roughness: 0.12, metalness: 0, depthWrite: false, ...o });
/* Kap ve içindeki sıvı. r verilirse silindir, yoksa kutu */
class Kap {
  constructor(w, { W = 4, D = 4, H = 5, r = 0, x = 0, y = 0, z = 0, color = '#2f9fe8', c2 = '#7fdcff', t = 0.14, op = 0.62, cam = true } = {}) {
    Object.assign(this, { W, D, H, r, x, y, z }); this.g = new THREE.Group(); this.g.position.set(x, y, z); w.add(this.g);
    if (cam) { const b = new Build(); if (r) b.add(G.cyl(r + t, r + t, H, 40, true), '#dff4ff', { y: H / 2, flat: false }).add(G.cyl(r + t, r + t, 0.12, 40), '#cfeaff', { y: -0.02 }).add(G.tor(r + t, 0.07, 8, 44), '#ffffff', { y: H, rx: Math.PI / 2, flat: false }); else { for (const s of [-1, 1]) b.add(G.box(t, H, D + t * 2), '#dff4ff', { x: s * (W / 2 + t / 2), y: H / 2 }).add(G.box(W, H, t), '#dff4ff', { z: s * (D / 2 + t / 2), y: H / 2 }); b.add(G.box(W + t * 2, 0.12, D + t * 2), '#cfeaff', { y: -0.02 }); } this.cam = new THREE.Mesh(b.geo(), CAM()); this.cam.renderOrder = 7; this.g.add(this.cam);
      if (!r) { const e = new Build(), q = 0.055; for (const a of [-1, 1]) for (const c of [-1, 1]) e.add(G.cyl(q, q, H, 6), '#ffffff', { x: a * (W / 2 + t), z: c * (D / 2 + t), y: H / 2 }); for (const yy of [0, H]) { for (const s of [-1, 1]) e.add(G.cyl(q, q, W + t * 2, 6), '#ffffff', { rz: Math.PI / 2, y: yy, z: s * (D / 2 + t) }).add(G.cyl(q, q, D + t * 2, 6), '#ffffff', { rx: Math.PI / 2, y: yy, x: s * (W / 2 + t) }); } const em = new THREE.Mesh(e.geo(), MAT.std({ transparent: true, opacity: 0.75 })); em.renderOrder = 8; this.g.add(em); } }
    const s = new Build(); if (r) s.add(new THREE.CylinderGeometry(r, r, 1, 40, 1), color, { y: 0.5, flat: false, to: c2 }); else s.add(G.box(W, 1, D), color, { y: 0.5, to: c2 }); this.su = new THREE.Mesh(s.geo(), SIVI({ opacity: op })); this.su.renderOrder = 5; const u = new Build(); if (r) u.add(new THREE.CircleGeometry(r, 40).rotateX(-Math.PI / 2), '#d9f6ff'); else u.add(new THREE.PlaneGeometry(W, D).rotateX(-Math.PI / 2), '#d9f6ff'); this.yuz = new THREE.Mesh(u.geo(), SIVI({ opacity: 0.42 })); this.yuz.renderOrder = 6; this.g.add(this.su, this.yuz); this.set(H * 0.7);
  }
  set(h) { this.h = h; this.su.visible = this.yuz.visible = h > 0.01; this.su.scale.y = Math.max(0.01, h); this.yuz.position.y = h + 0.012; return this; }
  renk(c) { this.su.material.color.set(c); return this; }
}
/* Kalın çizgiler: ışınlar, alan çizgileri, akım. Kameraya döner; kesikler ilerler */
class Cizgi {
  constructor(w, { n = 900, width = 0.09, color = '#ffffff', dash = 0, duty = 0.5, speed = 0, ok = 0, base = 0, glow = 0, op = 1, add = false, top = false, ro = 9, px = 0 } = {}) {
    this.n = n; this.color = COL(color); this.speed = speed; const g = this.g = new THREE.BufferGeometry(), A = (k, s) => { const a = new THREE.BufferAttribute(new Float32Array(n * 2 * s), s); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a.array; }; this.P = A('position', 3); this.T = A('tan', 3); this.S = A('inf', 3); this.C = A('color', 3); const ix = new Uint32Array(n * 6); this.ix = ix; g.setIndex(new THREE.BufferAttribute(ix, 1)); g.index.setUsage(THREE.DynamicDrawUsage);
    this.u = { ph: { value: 0 }, w: { value: width }, dash: { value: dash }, duty: { value: duty }, glow: { value: glow }, op: { value: op }, ok: { value: ok }, base: { value: base }, px: { value: px } };
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: !top, side: THREE.DoubleSide, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: this.u,
      vertexShader: 'attribute vec3 tan; attribute vec3 inf; attribute vec3 color; varying vec3 vC; varying vec3 vI; uniform float w,px; void main(){ vC=color; vI=inf; vec4 m=modelViewMatrix*vec4(position,1.); vec3 T=mat3(modelViewMatrix)*tan, N=cross(T,m.xyz); float l=length(N); N=l>1e-5?N/l:vec3(0.); m.xyz+=N*inf.x*(px>0.?px*-m.z:w); gl_Position=projectionMatrix*m; }',
      fragmentShader: 'uniform float ph,dash,duty,glow,op,ok,base; varying vec3 vC; varying vec3 vI; void main(){ float u=abs(vI.x), a=op*vI.z; vec3 c=vC; if(dash>0.){ float k=fract((vI.y+u*ok*dash-ph)/dash); a*=max(base,smoothstep(0.,.05,k)*smoothstep(duty+.05,duty,k)); } if(glow>0.){ c=mix(c,vec3(1.),smoothstep(.42,.0,u)*glow); a*=pow(max(0.,1.-u),1.15)*smoothstep(1.,.9,u); } else a*=smoothstep(1.,.8,u); if(a<.008) discard; gl_FragColor=vec4(c,a);\n#include <colorspace_fragment>\n}' }));
    this.m.frustumCulled = false; this.m.renderOrder = ro; w.add(this.m); if (dash) w.ambient.push((t, dt) => { this.u.ph.value += dt * this.speed; }); this.set([]);
  }
  /* L: [{p:[V3…], c:renk, a:saydamlık ya da dizi, s0}] */
  set(L) {
    let k = 0, q = 0; const t = V3(), c = COL('#fff');
    for (const l of L) { const p = l.p, m = p.length; if (m < 2 || k + m > this.n) continue; c.set(l.c || this.color); let s = l.s0 || 0; for (let i = 0; i < m; i++) { t.subVectors(p[Math.min(m - 1, i + 1)], p[Math.max(0, i - 1)]); if (i) s += p[i].distanceTo(p[i - 1]); const a = Array.isArray(l.a) ? l.a[i] : l.a ?? 1; for (let e = 0; e < 2; e++) { const j = (k + i) * 2 + e; this.P.set([p[i].x, p[i].y, p[i].z], j * 3); this.T.set([t.x, t.y, t.z], j * 3); this.S.set([e ? 1 : -1, s, a], j * 3); this.C.set([c.r, c.g, c.b], j * 3); } if (i < m - 1) { const v = (k + i) * 2; this.ix.set([v, v + 1, v + 2, v + 1, v + 3, v + 2], q); q += 6; } } k += m; }
    for (const a of ['position', 'tan', 'inf', 'color']) this.g.attributes[a].needsUpdate = true; this.g.index.needsUpdate = true; this.g.setDrawRange(0, q); this.m.visible = q > 0; return this;
  }
}
/* Alan iğneleri: her noktada alanın yönünü gösterir. f(p): V3 */
const igneGeo = (c1 = '#ff4d5e', c2 = '#f4f7fd', k = 0.2) => new Build().add(G.cone(k, 0.5, 4), c1, { x: 0.25, rz: -Math.PI / 2, sz: 0.4 }).add(G.cone(k, 0.5, 4), c2, { x: -0.25, rz: Math.PI / 2, sz: 0.4 }).geo();
const okGeo = (c = '#ffffff') => new Build().add(G.cyl(0.075, 0.075, 0.6, 6), c, { x: -0.16, rz: Math.PI / 2 }).add(G.cone(0.2, 0.36, 8), c, { x: 0.32, rz: -Math.PI / 2 }).geo();
class Igneler {
  constructor(w, pts, { s = 1, geo = igneGeo(), mat = MAT.shiny(), renk = null, shadow = false } = {}) { this.pts = pts; this.s = s; this.renk = renk; this.m = new THREE.InstancedMesh(geo, mat, pts.length); this.m.frustumCulled = false; this.m.castShadow = shadow; w.add(this.m); this.q = pts.map(() => new THREE.Quaternion()); this.sc = pts.map(() => 1); this.o = new THREE.Object3D(); this.ilk = true; if (renk) for (let i = 0; i < pts.length; i++) this.m.setColorAt(i, COL('#fff')); }
  /* boy(v): 0–1 büyüklük; k: dönme hızı */
  update(f, dt = 1, { boy = null, k = 9 } = {}) { const X = V3(1, 0, 0), q = new THREE.Quaternion(), c = COL('#fff'), a = this.ilk ? 1 : 1 - Math.exp(-k * dt); this.pts.forEach((p, i) => { const v = f(p, i), L = v.length(), b = boy ? boy(L, i) : 1; if (L > 1e-9) this.q[i].slerp(q.setFromUnitVectors(X, v.divideScalar(L)), a); this.sc[i] = lerp(this.sc[i], b, a); this.o.position.copy(p); this.o.quaternion.copy(this.q[i]); this.o.scale.setScalar(Math.max(0.001, this.s * this.sc[i])); this.o.updateMatrix(); this.m.setMatrixAt(i, this.o.matrix); if (this.renk) this.m.setColorAt(i, this.renk(b, c, i)); }); this.m.instanceMatrix.needsUpdate = true; if (this.renk) this.m.instanceColor.needsUpdate = true; this.ilk = false; }
}
/* Kablo: noktalardan geçen yumuşak boru */
const boruGeo = (pts, r = 0.1, c = '#33405c', seg = 48, k = 8, kapali = false, gerilim = 0.5) => new Build().add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => p.isVector3 ? p : V3(...p)), kapali, 'catmullrom', gerilim), seg, r, k, kapali), c, { flat: false }).geo();
const kablo = (w, pts, r, c, seg) => { const m = new THREE.Mesh(boruGeo(pts, r, c, seg), MAT.shiny()); m.castShadow = true; w.add(m); return m; };
/* Köşeleri yuvarlatılmış tel yolu: devreler için */
function telYolu(P, r = 0.5, k = 5) { const o = [], q = P.map(p => p.isVector3 ? p : V3(...p)); q.forEach((p, i) => { if (!i || i === q.length - 1) return o.push(p.clone()); const a = q[i - 1].clone().sub(p), b = q[i + 1].clone().sub(p), t = Math.min(r, a.length() / 2, b.length() / 2); a.setLength(t).add(p); b.setLength(t).add(p); for (let j = 0; j <= k; j++) { const u = j / k; o.push(a.clone().multiplyScalar((1 - u) * (1 - u)).addScaledVector(p, 2 * u * (1 - u)).addScaledVector(b, u * u)); } }); return o; }
const telGeo = (P, r = 0.09, c = '#33405c') => { const b = new Build(), y = V3(0, 1, 0), q = new THREE.Quaternion(), e = new THREE.Euler(); for (let i = 1; i < P.length; i++) { const d = P[i].clone().sub(P[i - 1]), L = d.length(); if (L < 1e-4) continue; e.setFromQuaternion(q.setFromUnitVectors(y, d.divideScalar(L))); const m = P[i].clone().add(P[i - 1]).multiplyScalar(0.5); b.add(G.cyl(r, r, L + r * 0.5, 8), c, { x: m.x, y: m.y, z: m.z, rx: e.x, ry: e.y, rz: e.z, flat: false }); } return b.geo(); };
/* Yol üzerinde s uzunluğundaki nokta */
class Yol { constructor(P) { this.p = P; this.s = [0]; for (let i = 1; i < P.length; i++) this.s.push(this.s[i - 1] + P[i].distanceTo(P[i - 1])); this.L = this.s[this.s.length - 1]; } at(s, o = V3()) { s = ((s % this.L) + this.L) % this.L; let a = 0, b = this.s.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (this.s[m] <= s) a = m; else b = m; } return o.lerpVectors(this.p[a], this.p[b], (s - this.s[a]) / (this.s[b] - this.s[a] || 1)); } }
/* Yol boyunca akan parlak tanecikler: akım, su, ısı */
class Akis { constructor(w, yol, { n = 24, r = 0.13, color = '#ffe14d', mat } = {}) { this.y = yol; this.n = n; this.f = 0; this.m = new THREE.InstancedMesh(G.sph(r, 10, 8), mat || MAT.glow(color), n); this.m.frustumCulled = false; this.m.renderOrder = 6; w.add(this.m); this.o = new THREE.Object3D(); this.adim(0); } adim(ds) { this.f += ds; for (let i = 0; i < this.n; i++) { this.y.at(this.f + i / this.n * this.y.L, this.o.position); this.o.updateMatrix(); this.m.setMatrixAt(i, this.o.matrix); } this.m.instanceMatrix.needsUpdate = true; } }
/* Pil: + ucu +x yönünde */
const pilGeo = (L = 3, r = 0.7, c = '#2b3a5c', c2 = '#ffb52e') => new Build().add(G.cyl(r, r, L * 0.68, 24), c, { x: -L * 0.13, rz: Math.PI / 2, flat: false }).add(G.cyl(r * 1.005, r * 1.005, L * 0.24, 24), c2, { x: L * 0.33, rz: Math.PI / 2, flat: false }).add(G.cyl(r * 0.36, r * 0.36, L * 0.08, 16), '#e6ecf4', { x: L * 0.49, rz: Math.PI / 2 }).add(G.cyl(r * 0.94, r * 0.94, L * 0.02, 24), '#c9d3e0', { x: L * 0.455, rz: Math.PI / 2 }).add(G.cyl(r * 0.94, r * 0.94, L * 0.02, 24), '#c9d3e0', { x: -L * 0.475, rz: Math.PI / 2 }).add(G.box(L * 0.1, 0.03, r * 0.16), '#ffffff', { x: L * 0.33, y: r * 1.005 }).add(G.box(r * 0.16, 0.03, L * 0.1), '#ffffff', { x: L * 0.33, y: r * 1.005 }).add(G.box(L * 0.1, 0.03, r * 0.16), '#ffffff', { x: -L * 0.36, y: r * 1.005 }).geo();
/* Ampul: set(0–1) parlaklık */
class Ampul {
  constructor(w, { s = 1, x = 0, y = 0, z = 0, color = '#ffd34d', taban = '#b8c3d2', duy = true } = {}) {
    this.g = new THREE.Group(); this.g.position.set(x, y, z); this.g.scale.setScalar(s); w.add(this.g); const b = new Build(); if (duy) b.add(G.cyl(0.85, 1, 0.35, 20), '#33405c', { y: 0.17 }).add(G.cyl(0.5, 0.56, 0.5, 18), '#4a5878', { y: 0.55 }); b.add(G.cyl(0.4, 0.4, 0.55, 16), taban, { y: 0.95 }).add(G.tor(0.41, 0.05, 5, 18), '#8a97a9', { y: 0.85, rx: Math.PI / 2 }).add(G.tor(0.41, 0.05, 5, 18), '#8a97a9', { y: 1.05, rx: Math.PI / 2 }); const m = b.mesh(MAT.metal({ metalness: 0.35 })); this.g.add(m);
    const c = new Build().add(G.lathe([[0.36, 0], [0.42, 0.25], [0.78, 0.75], [0.95, 1.2], [0.86, 1.7], [0.5, 2.02], [0, 2.12]], 26), '#ffffff', { y: 1.2, flat: false }).geo(); this.cam = new THREE.Mesh(c, CAM({ op: 0.2, kenar: 0.8 })); this.cam.renderOrder = 8; this.ic = new THREE.Mesh(c, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, toneMapped: false, depthWrite: false })); this.ic.renderOrder = 7; this.ic.scale.set(0.97, 0.99, 0.97);
    const f = new Build().add(G.cyl(0.03, 0.03, 0.9, 5), '#9aa6b8', { x: -0.2, y: 1.65 }).add(G.cyl(0.03, 0.03, 0.9, 5), '#9aa6b8', { x: 0.2, y: 1.65 }).geo(); this.fil = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([-0.2, -0.12, -0.04, 0.04, 0.12, 0.2].map((q, i) => V3(q, 2.1 + (i % 2 ? 0.18 : 0), 0))), 20, 0.035, 5), new THREE.MeshBasicMaterial({ color: '#7a5a48', toneMapped: false })); this.g.add(this.cam, this.ic, new THREE.Mesh(f, MAT.std()), this.fil);
    this.h1 = hale({ add: o => this.g.add(o) }, color, 5, 0); this.h2 = hale({ add: o => this.g.add(o) }, color, 11, 0); this.h1.position.y = this.h2.position.y = 2.3; this.k = 0;
  }
  set(k) { this.k = k = clamp(k, 0, 1.6); const q = Math.sqrt(k); this.ic.material.opacity = Math.min(0.92, q * 0.9); this.h1.material.opacity = Math.min(1, q * 0.95); this.h2.material.opacity = Math.min(0.9, k * 0.65); this.fil.material.color.set('#7a5a48').lerp(COL('#fff6d0'), Math.min(1, q * 1.4)); return this; }
  patlat() { this.set(0); this.cam.visible = this.fil.visible = false; } onar() { this.cam.visible = this.fil.visible = true; }
}
/* Harfler: N ve S. ust: üst yüze yatık yazılır */
function harf(b, h, x, y, z, q, ust = false, c = '#ffffff') { const t = q * 0.2, P = (g, u, v, r = 0) => b.add(g, c, ust ? { x: x + u, y, z: z - v, rx: -Math.PI / 2, rz: r } : { x: x + u, y: y + v, z, rz: r }); if (h === 'N') { P(G.box(t, q, 0.03), -q * 0.32, 0); P(G.box(t, q, 0.03), q * 0.32, 0); P(G.box(t, q * 1.12, 0.03), 0, 0, 0.56); } else { const r = q * 0.25; P(G.tor(r, t / 2, 4, 14, Math.PI * 1.3), 0, r, 0.1); P(G.tor(r, t / 2, 4, 14, Math.PI * 1.3), 0, -r, Math.PI + 0.1); } return b; }
/* Çubuk mıknatıs: N kırmızı ucu +x yönünde */
const miknatisGeo = (L = 5, h = 1.3, d = 1.3) => { const b = new Build().add(G.rbox(L / 2, h, d, 0.12), '#ff4338', { x: L / 4, to: '#ff7a5c' }).add(G.rbox(L / 2, h, d, 0.12), '#2f6fe0', { x: -L / 4, to: '#5b9bff' }), q = Math.min(h, d) * 0.55; for (const [H, x] of [['N', L * 0.34], ['S', -L * 0.34]]) { harf(b, H, x, 0, d / 2 + 0.012, q); harf(b, H, x, h / 2 + 0.012, 0, q, true); } return b.geo(); };
/* Bobin: x ekseni boyunca sarımlar */
const bobinGeo = (n = 8, r = 1.6, L = 4, t = 0.1, c = '#d9803a') => { const p = [], N = n * 22; for (let i = 0; i <= N; i++) { const a = i / 22 * TAU; p.push(V3(-L / 2 + L * i / N, Math.cos(a) * r, Math.sin(a) * r)); } return new Build().add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), N, t, 7), c, { flat: false }).geo(); };
/* Gösterge: ibreli ölçü aleti. set(-1..1 ya da 0..1) */
class Gosterge { constructor(w, { x = 0, y = 0, z = 0, s = 1, harf = '', orta = false, c = '#2b3a5c', rx = 0 } = {}) { this.orta = orta; this.g = new THREE.Group(); this.g.position.set(x, y, z); this.g.scale.setScalar(s); this.g.rotation.x = rx; w.add(this.g); const b = new Build().add(G.rbox(4, 3.4, 1.1, 0.35), c, { y: 1.7, flat: false }).add(G.rbox(3.4, 2.1, 0.12, 0.2), '#fffdf4', { y: 2.05, z: 0.54 }); for (let i = 0; i <= 10; i++) { const a = (i / 10 - 0.5) * 1.9; b.add(G.box(0.07, i % 5 ? 0.18 : 0.32, 0.03), '#33405c', { x: Math.sin(a) * 1.35, y: 1.1 + Math.cos(a) * 1.35, z: 0.62, rz: -a }); } b.add(G.cyl(0.18, 0.18, 0.1, 14), '#ff4338', { y: 1.1, z: 0.66, rx: Math.PI / 2 }); const m = b.mesh(MAT.std({ roughness: 0.5 })); this.g.add(m); this.i = new THREE.Mesh(new Build().add(G.box(0.08, 1.25, 0.04), '#ff4338', { y: 0.62 }).geo(), MAT.std()); this.i.position.set(0, 1.1, 0.66); this.g.add(this.i); this.a = 0; this.set(0, 1); } set(v, k = 0.2) { const h = -(this.orta ? clamp(v, -1.05, 1.05) * 0.95 : clamp(v, -0.03, 1.05) * 1.9 - 0.95); this.a = lerp(this.a, h, k); this.i.rotation.z = this.a; } }
/* Mum */
const mumGeo = (h = 2.4, c = '#fff1d6') => new Build().add(G.cyl(1, 1.1, 0.25, 20), '#d99a2b', { y: 0.12, to: '#ffd877' }).add(G.cyl(0.42, 0.44, h, 18), c, { y: 0.2 + h / 2, flat: false }).add(G.sph(0.2, 8, 6), c, { x: 0.38, y: h * 0.75, sy: 1.8 }).add(G.cyl(0.04, 0.04, 0.3, 5), '#4a3626', { y: h + 0.32 }).geo();
class Alev { constructor(w, s = 1) { this.g = new THREE.Group(); this.g.scale.setScalar(s); w.add(this.g); const L = [[0.3, '#ff8a1e'], [0.21, '#ffc93e'], [0.11, '#fff6d8']]; this.m = L.map(([r, c], i) => { const m = new THREE.Mesh(G.lathe([[0, -0.12], [r * 0.75, 0.02], [r, r * 0.9], [r * 0.7, r * 2.1], [r * 0.25, r * 3.1], [0, r * 3.6]], 14), new THREE.MeshBasicMaterial({ color: c, toneMapped: false, transparent: true, opacity: i ? 1 : 0.9 })); m.renderOrder = 6 + i; this.g.add(m); return m; }); this.h = hale({ add: o => this.g.add(o) }, '#ff9a3e', 4.4, 0.75); this.h.position.y = 0.4; w.ambient.push(t => { const k = 1 + Math.sin(t * 13) * 0.06 + Math.sin(t * 7.3) * 0.07; this.m.forEach((m, i) => { m.scale.set(1, k + i * 0.02, 1); m.rotation.z = Math.sin(t * 5 + i) * 0.06; }); this.h.material.opacity = 0.66 + Math.sin(t * 11) * 0.08; }); } }
/* Küçük insan: kolları ve bacakları hareketli. Yüzü +x yönüne bakar */
class Kisi {
  constructor(w, { tisort = '#ff6a3c', pant = '#2b4f8f', ten = '#ffcf9f', sac = '#5a3a22', sapka = null, canta = null, s = 1 } = {}) {
    this.g = new THREE.Group(); this.g.scale.setScalar(s); w.add(this.g); const b = new Build().add(G.rbox(0.62, 1.15, 0.9, 0.24), tisort, { y: 1.62, flat: false }).add(G.rbox(0.6, 0.35, 0.84, 0.14), pant, { y: 1.06, flat: false }).add(G.sph(0.52, 20, 16), ten, { y: 2.72, sy: 1.04, flat: false }).add(G.sph(0.1, 8, 6), ten, { x: 0.52, y: 2.66 }); for (const q of [-1, 1]) b.add(G.sph(0.07, 8, 6), '#1b2436', { x: 0.46, y: 2.8, z: q * 0.18 }).add(G.sph(0.11, 8, 6), ten, { y: 2.7, z: q * 0.52 });
    if (sapka) b.add(new THREE.SphereGeometry(0.57, 18, 9, 0, TAU, 0, Math.PI / 2), sapka, { y: 2.84, flat: false }).add(G.cyl(0.82, 0.82, 0.07, 20), sapka, { x: 0.12, y: 2.88 }); else b.add(new THREE.SphereGeometry(0.56, 18, 10, 0, TAU, 0, Math.PI * 0.55), sac, { y: 2.78, x: -0.07, rz: 0.28, flat: false }); if (canta) b.add(G.rbox(0.42, 0.95, 0.78, 0.16), canta, { x: -0.46, y: 1.7, flat: false }); this.govde = b.mesh(MAT.std({ roughness: 0.7 })); this.g.add(this.govde);
    const kol = new Build().add(G.cap(0.14, 0.62, 4, 10), tisort, { y: -0.3, flat: false }).add(G.sph(0.17, 10, 8), ten, { y: -0.78, flat: false }).geo(), bac = new Build().add(G.cap(0.18, 0.56, 4, 10), pant, { y: -0.36, flat: false }).add(G.rbox(0.46, 0.2, 0.3, 0.08), '#33405c', { x: 0.08, y: -0.86 }).geo(), p = (g, x, y, z) => { const m = new THREE.Mesh(g, MAT.std({ roughness: 0.7 })); m.castShadow = true; m.position.set(x, y, z); this.g.add(m); return m; }; this.kol = [p(kol, 0, 2.05, 0.58), p(kol, 0, 2.05, -0.58)]; this.bac = [p(bac, 0, 1, 0.22), p(bac, 0, 1, -0.22)];
  }
  yuru(f, k = 1) { const s = Math.sin(f) * 0.75 * k; this.bac[0].rotation.z = s; this.bac[1].rotation.z = -s; this.kol[0].rotation.z = -s * 0.8; this.kol[1].rotation.z = s * 0.8; this.govde.position.y = Math.abs(Math.cos(f)) * 0.07 * k; }
}
/* Kural kutusu ve ölçü listesi için kısa yazım */
const kural = (c, baslik, ...p) => `<div class="kural" style="--c:${c}"><h2>${baslik}</h2>${p.map(q => /^<(p|div)/.test(q) ? q : `<p>${q}</p>`).join('')}</div>`;
const olcu = (...L) => `<dl class="olcu">${L.map(([a, k]) => `<div><dt>${a}</dt><dd data-v="${k}"></dd></div>`).join('')}</dl>`;
const v_ = k => `<b data-v="${k}"></b>`;
/* Sağ el: avucu bir teli kavrar. Başparmak +y, parmaklar +y çevresinde sağ el yönünde kıvrılır */
function kavrayanEl(ten = '#ffcf9f', kol = '#1f7cff') { const b = new Build(), f0 = -0.5, o = { flat: false }, at = (f, r, y) => ({ x: Math.cos(f) * r, y, z: -Math.sin(f) * r }); for (let i = 0; i < 4; i++) { const y = 0.95 - i * 0.6, a = 3.9 - Math.abs(i - 1) * 0.18; b.add(G.tor(0.78, 0.28, 10, 26, a), ten, { y, rx: -Math.PI / 2, rz: f0, ...o }).add(G.sph(0.28, 12, 10), ten, { ...at(f0 + a, 0.78, y), ...o }).add(G.sph(0.31, 12, 10), ten, { ...at(f0, 0.8, y), ...o }); } const p = f0 - 0.75, c = at(p, 1.02, 0); b.add(G.rbox(0.72, 2.4, 1.5, 0.34, 4), ten, { ...c, ry: p, ...o }); const tx = Math.sin(p), tz = Math.cos(p); b.add(G.cap(0.52, 1.1, 6, 14), ten, { x: c.x + tx * 1.35, y: -0.1, z: c.z + tz * 1.35, rx: Math.PI / 2, rz: 0, order: 'YXZ', ry: p, ...o }).add(G.cyl(0.78, 0.86, 2.1, 20), kol, { x: c.x + tx * 2.9, y: -0.1, z: c.z + tz * 2.9, rx: Math.PI / 2, order: 'YXZ', ry: p, ...o }).add(G.cyl(0.92, 0.92, 0.36, 20), '#ffffff', { x: c.x + tx * 1.95, y: -0.1, z: c.z + tz * 1.95, rx: Math.PI / 2, order: 'YXZ', ry: p, ...o }); b.add(G.cap(0.3, 1.05, 6, 12), ten, { x: c.x * 0.9, y: 1.75, z: c.z * 0.9, rz: 0.1, ...o }).add(G.sph(0.42, 12, 10), ten, { x: c.x * 0.96, y: 1.05, z: c.z * 0.96, ...o }); return b.geo(); }
/* Açık sağ el: başparmak +x (akım), dört parmak +y (alan), avuç +z (kuvvet) yönüne bakar */
function acikEl(ten = '#ffcf9f', kol = '#1f7cff') { const b = new Build(), o = { flat: false }; b.add(G.rbox(2, 2.1, 0.62, 0.28, 4), ten, { y: 0, ...o }); [[0.72, 1.35], [0.24, 1.6], [-0.24, 1.5], [-0.71, 1.15]].forEach(([x, L]) => b.add(G.cap(0.235, L, 6, 12), ten, { x, y: 1 + L / 2, rz: -x * 0.06, ...o })); b.add(G.cap(0.27, 1, 6, 12), ten, { x: 1.35, y: 0.05, rz: -Math.PI / 2 + 0.28, ...o }).add(G.sph(0.46, 12, 10), ten, { x: 0.8, y: -0.4, z: 0.1, sz: 0.7, ...o }).add(G.cap(0.56, 0.5, 6, 14), ten, { y: -1.3, sz: 0.75, ...o }).add(G.cyl(0.8, 0.88, 1.7, 20), kol, { y: -2.75, sz: 0.85, ...o }).add(G.cyl(0.94, 0.94, 0.34, 20), '#ffffff', { y: -1.95, sz: 0.85, ...o }); return b.geo(); }
/* Işın demeti: parlak çizgi ve üzerinde ilerleyen ışık parçaları. L: [{p, a, c, k: kesikli uzantı}] */
class Isin {
  constructor(w, { color = '#ffd34d', width = 0.17, add = true, n = 900, top = false } = {}) { this.a = new Cizgi(w, { n, width, glow: add ? 0.9 : 0, add, color, ro: 10, top }); this.b = new Cizgi(w, { n, width: width * 0.55, color: '#ffffff', dash: 3.2, duty: 0.1, speed: 9, ro: 11, op: 0.95, top }); this.k = new Cizgi(w, { n: 500, width: width * 0.38, color, dash: 0.7, duty: 0.5, op: 0.85, ro: 9, top }); }
  set(L) { const g = L.filter(l => !l.k); this.a.set(g); this.b.set(g.filter(l => (l.a ?? 1) > 0.25)); this.k.set(L.filter(l => l.k)); return this; }
}
/* Yansıma ve kırılma: d birim yön, N yüzey normali. Kırılmazsa null */
const yansit = (d, N) => { const k = 2 * (d.x * N.x + d.y * N.y); return V3(d.x - k * N.x, d.y - k * N.y, 0); };
const kir = (d, N, n1, n2) => { let c = -(d.x * N.x + d.y * N.y), s = 1; if (c < 0) { c = -c; s = -1; } const r = n1 / n2, k = 1 - r * r * (1 - c * c); if (k < 0) return null; const q = r * c - Math.sqrt(k); return V3(r * d.x + q * N.x * s, r * d.y + q * N.y * s, 0); };
/* Işın ile doğru parçası: uzaklık ya da Infinity */
const kes = (p, d, a, b) => { const ex = b.x - a.x, ey = b.y - a.y, D = d.x * ey - d.y * ex; if (Math.abs(D) < 1e-9) return Infinity; const t = ((a.x - p.x) * ey - (a.y - p.y) * ex) / D, u = ((a.x - p.x) * d.y - (a.y - p.y) * d.x) / D; return t > 1e-5 && u >= 0 && u <= 1 ? t : Infinity; };
/* Açı yayı */
const yay = (o, r, a0, a1, z = 0.1, n = 18) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return V3(o.x + Math.cos(a) * r, o.y + Math.sin(a) * r, z); });
/* Kameranın altında tekrar eden zemin parçası: kur(kutu) bir kez çağrılır, n kopya döşenir */
class Tekrar { constructor(w, L, kur, n = 4) { this.L = L; const g0 = new THREE.Group(), k = { scene: g0, add: (...o) => { g0.add(...o); return o[0]; } }; kur(k); this.g = [g0]; for (let i = 1; i < n; i++) this.g.push(g0.clone()); w.add(...this.g); this.at(0); } at(x) { const n = this.g.length, c = Math.floor(x / this.L); this.g.forEach((g, i) => { g.position.x = (c + i - Math.floor((n - 1) / 2)) * this.L; }); } }
/* Lokomotif ve vagon: yüzü +x */
function trenGeo(c = '#ff4338', c2 = '#ff7a5c') { const b = new Build(); b.add(G.rbox(4.6, 0.5, 2, 0.12), '#33405c', { y: 0.95 }).add(G.cyl(0.85, 0.85, 2.9, 24), c, { x: 0.7, y: 2, rz: Math.PI / 2, to: c2, flat: false }).add(G.cyl(0.9, 0.9, 0.3, 24), '#ffc52e', { x: 2.1, y: 2, rz: Math.PI / 2 }).add(G.cyl(0.26, 0.34, 1, 14), '#33405c', { x: 1.5, y: 3.1 }).add(G.cyl(0.46, 0.3, 0.35, 14), '#ffc52e', { x: 1.5, y: 3.7 }).add(G.sph(0.36, 14, 10), '#ffc52e', { x: 0.2, y: 2.85, flat: false }).add(G.rbox(1.7, 2.5, 2, 0.16), c, { x: -1.35, y: 2.35, to: c2 }).add(G.rbox(2.1, 0.26, 2.4, 0.1), '#33405c', { x: -1.35, y: 3.7 }).add(G.box(0.7, 0.8, 2.04), '#bfe9ff', { x: -1.35, y: 2.8 }).add(G.cone(0.7, 0.9, 4), '#ffc52e', { x: 2.6, y: 0.75, rz: -Math.PI / 2, sz: 1.2 }).add(G.sph(0.24, 12, 10), '#fff6c8', { x: 2.3, y: 2.3 }); for (const z of [-0.95, 0.95]) { for (const x of [-1.6, -0.2, 1.2]) b.add(G.cyl(0.58, 0.58, 0.24, 20), '#1b2436', { x, y: 0.6, z, rx: Math.PI / 2 }).add(G.cyl(0.3, 0.3, 0.28, 12), '#e6edf7', { x, y: 0.6, z, rx: Math.PI / 2 }); b.add(G.box(2.9, 0.12, 0.08), '#e6edf7', { x: -0.2, y: 0.6, z: z * 1.17 }); } return b.geo(); }
function vagonGeo(c = '#ff4338', c2 = '#ff7a5c') { const b = new Build().add(G.rbox(4.2, 0.4, 2, 0.1), '#33405c', { y: 0.95 }).add(G.rbox(4.1, 2, 2, 0.2), c, { y: 2.1, to: c2 }).add(G.rbox(4.4, 0.26, 2.3, 0.12), '#ffffff', { y: 3.2 }).add(G.box(4.14, 0.24, 2.04), '#ffc52e', { y: 1.5 }); for (const x of [-1.35, 0, 1.35]) b.add(G.box(0.85, 0.8, 2.05), '#bfe9ff', { x, y: 2.4 }); for (const z of [-0.95, 0.95]) for (const x of [-1.3, 1.3]) b.add(G.cyl(0.46, 0.46, 0.24, 18), '#1b2436', { x, y: 0.5, z, rx: Math.PI / 2 }).add(G.cyl(0.22, 0.22, 0.28, 10), '#e6edf7', { x, y: 0.5, z, rx: Math.PI / 2 }); return b.geo(); }
/* Ray: x boyunca */
const rayGeo = (L, z = 0) => { const b = new Build(); for (let x = -L / 2 + 0.4; x < L / 2; x += 1) b.add(G.box(0.42, 0.14, 2.9), '#8d6a4a', { x, y: 0.02, z, jit: 0.05 }); for (const s of [-0.95, 0.95]) b.add(G.box(L, 0.18, 0.16), '#b9c4d4', { y: 0.16, z: z + s }); return b.geo(); };
/* Duran insan: kalabalıklar için tek parça */
function insanGeo({ tisort = '#ff6a3c', pant = '#2b4f8f', ten = '#ffcf9f', sac = '#5a3a22' } = {}) { const b = new Build(), o = { flat: false }; b.add(G.rbox(0.62, 1.15, 0.9, 0.24), tisort, { y: 1.62, ...o }).add(G.sph(0.52, 16, 12), ten, { y: 2.72, ...o }).add(new THREE.SphereGeometry(0.56, 16, 8, 0, TAU, 0, Math.PI * 0.55), sac, { y: 2.78, x: -0.07, rz: 0.28, ...o }); for (const q of [-1, 1]) b.add(G.cap(0.18, 0.7, 4, 8), pant, { y: 0.6, z: q * 0.22, ...o }).add(G.cap(0.14, 0.7, 4, 8), tisort, { y: 1.65, z: q * 0.58, rx: -q * 0.12, ...o }).add(G.rbox(0.46, 0.2, 0.3, 0.08), '#33405c', { x: 0.08, y: 0.12, z: q * 0.22 }).add(G.sph(0.07, 6, 5), '#1b2436', { x: 0.46, y: 2.8, z: q * 0.18 }); return b.geo(); }

/* ===== Dünya: ışık, gökyüzü, su, parçacık, ok, etiket, kamera ===== */
const canvas = document.getElementById('c'), labelBox = document.getElementById('etiketler');
let renderer = null;
function ensureRenderer() {
  if (renderer) return renderer;
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  return renderer;
}

/* Kusursuz döşenen hücre deseni: su yüzeyindeki köpük çizgileri ve buz çatlakları için */
let cellTex = null;
function cells() {
  if (cellTex) return cellTex;
  const S = 192, n = 34, r = rng(5), pts = Array.from({ length: n }, () => [r() * S, r() * S]);
  const data = new Uint8Array(S * S * 4);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    let a = 1e9, b = 1e9;
    for (const [px, py] of pts) {
      let dx = Math.abs(x - px), dy = Math.abs(y - py); if (dx > S / 2) dx = S - dx; if (dy > S / 2) dy = S - dy;
      const d = Math.sqrt(dx * dx + dy * dy); if (d < a) { b = a; a = d; } else if (d < b) b = d;
    }
    const i = (y * S + x) * 4; data[i] = clamp((b - a) * 14, 0, 255); data[i + 1] = clamp(a * 7, 0, 255); data[i + 2] = 0; data[i + 3] = 255;
  }
  cellTex = new THREE.DataTexture(data, S, S); cellTex.wrapS = cellTex.wrapT = THREE.RepeatWrapping;
  cellTex.magFilter = THREE.LinearFilter; cellTex.minFilter = THREE.LinearMipmapLinearFilter; cellTex.generateMipmaps = true; cellTex.needsUpdate = true;
  return cellTex;
}

/* Yuvarlak nokta dokusu: kar ve ışıklar için */
let discT = null;
function discTex() { if (discT) return discT; const S = 32, d = new Uint8Array(S * S * 4); for (let i = 0; i < S * S; i++) { const r = Math.hypot(i % S - 15.5, Math.floor(i / S) - 15.5) / 15.5; d.set([255, 255, 255, clamp((1 - r) * 420, 0, 255)], i * 4); } discT = new THREE.DataTexture(d, S, S); discT.magFilter = discT.minFilter = THREE.LinearFilter; discT.needsUpdate = true; return discT; }

/* Halkayı nasıl kullanacağını gösteren el; ilk sürüklemede kaybolur */
const EL = t => `<svg viewBox="0 0 34 38" aria-hidden="true"><path d="M12 4.4a3.1 3.1 0 0 1 6.2 0v11l1.3-.3a2.7 2.7 0 0 1 3.1 1.6 2.7 2.7 0 0 1 3.7 1.5 2.6 2.6 0 0 1 3.2 2.5v5.8c0 5.2-3.7 8.9-8.9 8.9H18c-3.1 0-5.2-1.3-6.9-3.8l-6-8.7a2.8 2.8 0 0 1 4.2-3.6l2.7 2.6z" fill="#fff" stroke="#16325a" stroke-width="2.2" stroke-linejoin="round"/></svg><span>${t}</span>`;
class World {
  constructor() {
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(30, 1, 1, 3000);
    this.t = 0; this.ambient = []; this.tags = new Map(); this.arrows = []; this.grips = [];
    this.rig = { x: 0, y: 5, d: 60, z: 0, az: 0, el: 0.08, ua: 0, ue: 0, gx: 0, gy: 5, gd: 60, gz: 0, gaz: 0, gel: 0.08, k: 3, shake: 0 };
    this.parts = new Particles(this);
  }
  add(...o) { this.scene.add(...o); return o[0]; }

  /* Gökyüzü kubbesi, sis ve ortam ışığı birlikte ayarlanır */
  sky({ top, mid, low = mid, sun = [0.4, 0.5, -0.6], sunColor = '#fff4d0', glow = 1, stars = 0, aurora = 0, fog = [120, 900], env = 0.55, disc = 1 }) {
    const u = this.skyU = { top: { value: COL(top) }, mid: { value: COL(mid) }, low: { value: COL(low) }, sd: { value: V3(...sun).normalize() }, sc: { value: COL(sunColor) }, glow: { value: glow }, disc: { value: disc }, stars: { value: stars }, aur: { value: aurora }, t: { value: 0 } };
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false, uniforms: u,
      vertexShader: 'varying vec3 vP; void main(){ vP = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.); gl_Position = p.xyww; }',
      fragmentShader: `uniform vec3 top,mid,low,sd,sc; uniform float glow,stars,aur,t,disc; varying vec3 vP;
        float h1(vec3 p){ return fract(sin(dot(p,vec3(12.9898,78.233,37.719)))*43758.5453); }
        float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); float a=h1(vec3(i,1.)),b=h1(vec3(i+vec2(1,0),1.)),c=h1(vec3(i+vec2(0,1),1.)),d=h1(vec3(i+vec2(1,1),1.)); return mix(mix(a,b,f.x),mix(c,d,f.x),f.y); }
        void main(){
          vec3 d = normalize(vP); float h = d.y;
          vec3 c = mix(mid, top, pow(clamp(h*1.25,0.,1.), .62)); c = mix(c, low, smoothstep(.02,-.18,h));
          float s = max(dot(d,sd),0.); c += sc*glow*(pow(s,48.)*.4 + pow(s,7.)*.2); c = mix(c, sc*1.35, disc*smoothstep(.9988,.9992,s));
          if(stars>0.){ vec3 g=floor(d*190.); float r=h1(g); vec3 q=fract(d*190.)-.5; float tw=.6+.4*sin(t*2.+r*60.); c += stars*smoothstep(.984,1.,r)*smoothstep(.42,.05,length(q))*tw*smoothstep(-.02,.25,h); }
          if(aur>0.){ float x=atan(d.x,-d.z)*3.; for(int i=0;i<3;i++){ float fi=float(i); float w=n2(vec2(x*1.3+fi*7.+t*.05,t*.07+fi))*.13+.035+fi*.05; float b=smoothstep(w,w+.015,h)*exp(-(h-w)*(10.-fi*1.5)); float ray=.55+.45*n2(vec2(x*16.+t*.4,fi*3.)); c += aur*b*ray*mix(vec3(.08,.95,.55),vec3(.45,.25,.95),clamp((h-w)*6.+fi*.22,0.,1.))*(.6-fi*.12); } }
          c += (h1(gl_FragCoord.xyz)-.5)/255.; gl_FragColor = vec4(c,1.);
          #include <colorspace_fragment>
        }`
    });
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(1000, 40, 24), mat); this.dome.frustumCulled = false; this.dome.renderOrder = -10; this.scene.add(this.dome);
    this.scene.fog = new THREE.Fog(mid, fog[0], fog[1]);
    this.env(env);
  }
  env(k) {
    const pm = new THREE.PMREMGenerator(ensureRenderer()), s = new THREE.Scene(), dome = this.dome.clone();
    s.add(dome); this.envRT?.dispose(); this.envRT = pm.fromScene(s, 0.02, 1, 2000); this.scene.environment = this.envRT.texture; this.scene.environmentIntensity = k; pm.dispose();
  }
  /* Güneş: gölge alanı ilgilenilen bölgeye oturur */
  sun({ dir = [0.5, 0.8, 0.5], color = '#fff3d6', power = 3, area = 40, center = [0, 0, 0], hemi = ['#cfe8ff', '#7fa05a', 0.9], map = 2048, soft = 3 }) {
    const l = this.light = new THREE.DirectionalLight(color, power), d = V3(...dir).normalize();
    this.sunDir = d; this.scene.add(l, l.target); l.castShadow = true; l.shadow.mapSize.set(map, map); l.shadow.bias = -0.0006; l.shadow.normalBias = 0.05; l.shadow.radius = soft;
    const s = l.shadow.camera; s.left = s.bottom = -area; s.right = s.top = area; s.near = 1; s.far = area * 6;
    this.shadowArea = area; this.shadowAt(...center);
    this.hemi = new THREE.HemisphereLight(...hemi); this.scene.add(this.hemi);
  }
  shadowAt(x, y, z) { const l = this.light, q = this.shadowArea / 1024 * 2; x = Math.round(x / q) * q; l.target.position.set(x, y, z); l.position.set(x, y, z).addScaledVector(this.sunDir, this.shadowArea * 3); }

  water({ y = 0, deep = '#0a7fb0', near = '#25c7c4', foam = '#ffffff', isles = [], size = 1600, cell = 0.055, x = 0 }) {
    const L = isles.slice(0, 8), arr = Array.from({ length: 8 }, (_, i) => new THREE.Vector4(...(L[i] || [9999, 9999, 1, 0])));
    const u = this.waterU = { t: { value: 0 }, deep: { value: COL(deep) }, near: { value: COL(near) }, foam: { value: COL(foam) }, isle: { value: arr }, tex: { value: cells() }, cell: { value: cell }, sd: this.skyU.sd, sc: this.skyU.sc, sky: this.skyU.mid, fogN: { value: this.scene.fog.near }, fogF: { value: this.scene.fog.far }, eye: { value: this.cam.position } };
    const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size, 1, 1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
      uniforms: u, toneMapped: true,
      vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }',
      fragmentShader: `uniform float t,cell,fogN,fogF; uniform vec3 deep,near,foam,sd,sc,sky,eye; uniform vec4 isle[8]; uniform sampler2D tex; varying vec3 vW;
        void main(){
          vec2 p = vW.xz; vec3 V = eye - vW; float dist = length(V); V /= dist;
          vec2 wob = vec2(sin(p.y*.35+t*.9), cos(p.x*.31-t*.8))*.35;
          float a = texture2D(tex,(p+wob)*cell+vec2(t*.006,t*.004)).r, b = texture2D(tex,(p.yx-wob)*cell*.62-vec2(t*.005,-t*.003)).r;
          float shore = 1e5; for(int i=0;i<8;i++){ shore = min(shore, length((p-isle[i].xy)*vec2(1.,isle[i].w>0.?isle[i].w:1.)) - isle[i].z); }
          float sh = smoothstep(15.,0.,shore); float det = smoothstep(420.,60.,dist);
          vec3 c = mix(deep, near, clamp(sh*.85 + (texture2D(tex,p*.004+t*.0006).g-.35)*.5, 0., 1.));
          float line = (1.-smoothstep(.02,.13,a))*.75 + (1.-smoothstep(.015,.09,b))*.45;
          c = mix(c, foam, clamp(line,0.,1.)*(.16+.4*sh)*det);
          float e = shore + (b-.5)*1.6; c = mix(c, foam, smoothstep(1.15,.55,e)*.95); float w = fract(shore*.13-t*.16); c = mix(c, foam, smoothstep(.86,.95,w)*smoothstep(1.,.97,w)*smoothstep(13.,2.,shore)*step(.6,shore)*.6);
          vec3 N = normalize(vec3((a-.4)*.24+sin(p.x*.7+t)*.05, 1., (b-.4)*.24+cos(p.y*.6-t)*.05));
          float fr = pow(1.-max(dot(N,V),0.),4.); c = mix(c, sky, clamp(fr,0.,1.)*.62);
          float sp = pow(max(dot(reflect(-V,N),sd),0.),220.); c += sc*sp*1.5;
          c = mix(c, sky, smoothstep(fogN,fogF,dist)); gl_FragColor = vec4(c,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }` }));
    m.position.set(x, y, 0); this.scene.add(m); return m;
  }

  /* ----- Çerçeveleme: verilen dikdörtgen görünür alana sığar ----- */
  frame(r, o = {}) {
    const v = view, fw = Math.max(80, v.w - v.l - v.r), fh = Math.max(80, v.h - v.t - v.b), t = Math.tan(this.cam.fov * RAD / 2);
    const g = this.rig; g.gx = (r.x0 + r.x1) / 2; g.gy = (r.y0 + r.y1) / 2; g.gz = o.z ?? 0;
    g.gd = Math.max((r.y1 - r.y0) / 2 / (t * fh / v.h), (r.x1 - r.x0) / 2 / (t * fw / v.h)) * (o.pad ?? 1.06);
    const hv = t * fh / v.h * g.gd; if (o.base !== undefined) g.gy = Math.max(g.gy, r.y0 + hv * (1 - 2 * o.base));
    if (o.az !== undefined) g.gaz = o.az; if (o.el !== undefined) g.gel = o.el; if (o.k) g.k = o.k;
    if (o.snap) { g.x = g.gx; g.y = g.gy; g.z = g.gz; g.d = g.gd; g.az = g.gaz; g.el = g.gel; }
  }
  shake(a) { if (!calm) this.rig.shake = Math.max(this.rig.shake, a); }
  update(dt) {
    this.t += dt; const t = this.t, g = this.rig;
    if (!calm) { if (this.skyU) this.skyU.t.value = t; if (this.waterU) this.waterU.t.value = t; for (const f of this.ambient) f(t, dt); }
    this.parts.update(dt);
    for (const k of ['x', 'y', 'z', 'd', 'az', 'el']) g[k] = damp(g[k], g['g' + k], g.k, dt);
    g.shake = damp(g.shake, 0, 6, dt);
    const az = g.az + g.ua, el = clamp(g.el + g.ue, 0.015, 1.45), c = this.cam, s = g.shake;
    c.position.set(g.x + Math.sin(az) * Math.cos(el) * g.d, g.y + Math.sin(el) * g.d, g.z + Math.cos(az) * Math.cos(el) * g.d);
    if (s > 0.002) c.position.add(V3(Math.sin(t * 61) * s, Math.cos(t * 53) * s, 0));
    c.lookAt(g.x, g.y, g.z);
    if (this.dome) this.dome.position.copy(c.position);
    const v = view; c.aspect = v.w / v.h; c.near = Math.max(0.5, g.d * 0.02); c.far = 2600;
    c.setViewOffset(v.w, v.h, -((v.w - v.r + v.l) / 2 - v.w / 2), -((v.h - v.b + v.t) / 2 - v.h / 2), v.w, v.h);
    c.updateMatrixWorld();
    for (const a of this.arrows) a.sync(c); for (const g of this.grips) if (g.off?.()) this.hide('tut-' + g.id); else this.tag('tut-' + g.id, g.get(), '', { cls: 'tut' }); const h = this.el && this.grips.find(g => !g.off?.()); if (h) this.tag('el', h.get(), EL(h.tap ? 'Dokun' : 'Bas ve sürükle'), { cls: h.tap ? 'tut el dur' : 'tut el' }); else this.hide('el'); this.syncTags();
  }

  /* ----- Etiketler: sahnedeki bir noktaya bağlı yazı ----- */
  tag(id, pos, html, o = {}) {
    let e = this.tags.get(id);
    if (!e) { const n = document.createElement('div'); n.className = 'et ' + (o.cls || ''); labelBox.append(n); e = { n, p: V3(), html: null, w: 0, h: 0, cls: o.cls, clamp: !/olcek|kutle|tut/.test(o.cls || '') }; this.tags.set(id, e); } else if (o.cls !== e.cls) { e.cls = o.cls; e.n.className = 'et ' + (o.cls || ''); e.clamp = !/olcek|kutle|tut/.test(o.cls || ''); e.w = 0; }
    e.p.copy(pos); e.dx = o.dx || 0; e.dy = o.dy || 0; e.on = true; e.ax = o.ax ?? 0.5; e.ay = o.ay ?? 0.5; e.op = o.op ?? 1;
    if (o.color && o.color !== e.color) { e.color = o.color; e.n.style.setProperty('--c', o.color); } if (html !== e.html) { e.html = html; e.n.innerHTML = html; e.w = 0; }
    return e;
  }
  /* Ok etiketi: okun ucundan sonra, ok doğrultusunda durur */
  vec(id, arrow, html, color, op = 1, side = 0) { if (!arrow.on) return this.hide(id); this.tag(id, arrow.tip(), html, side ? { cls: 'vek', color, op, ax: side > 0 ? 0 : 1, dx: side * 13, dy: -6 } : { cls: 'vek', color, op }).arrow = side ? null : arrow; }
  /* Elle taşınabilen nokta. get: yeri, set: yeni yeri alır, plane: 'z' dik düzlem, 'y' yatay düzlem */
  grip(id, get, set, plane = 'z', o = {}) { this.grips.push({ id, get, set, plane, r: 38, ...o }); }
  pick(x, y) { let best = null, bd = 1e9; const q = V3(); for (const g of this.grips) { if (g.off?.()) continue; q.copy(g.get()).project(this.cam); const d = Math.hypot((q.x * 0.5 + 0.5) * view.w - x, (-q.y * 0.5 + 0.5) * view.h - y); if (d < g.r && d < bd) { bd = d; best = g; } } return best; }
  drag(g, x, y) { const a = this.cam.position, d = V3(x / view.w * 2 - 1, 1 - y / view.h * 2, 0.5).unproject(this.cam).sub(a).normalize(), p = g.get(), k = g.plane === 'y' ? (p.y - a.y) / d.y : (p.z - a.z) / d.z; if (k > 0 && Number.isFinite(k)) g.set(a.clone().addScaledVector(d, k)); }
  hide(id) { const e = this.tags.get(id); if (e) e.on = false; }
  hideAll(prefix) { for (const [k, e] of this.tags) if (k.startsWith(prefix)) e.on = false; }
  syncTags() {
    const q = V3(), v = view, L = [];
    for (const e of this.tags.values()) {
      if (!e.on) { if (e.vis !== false) { e.n.style.display = 'none'; e.vis = false; } continue; }
      q.copy(e.p).project(this.cam); let x = (q.x * 0.5 + 0.5) * v.w + e.dx, y = (-q.y * 0.5 + 0.5) * v.h + e.dy; const ok = q.z < 1 && x > -60 && x < v.w + 60 && y > -40 && y < v.h + 40;
      if (ok !== e.vis) { e.n.style.display = ok ? '' : 'none'; e.vis = ok; } if (!ok) continue;
      if (!e.w) { e.w = e.n.offsetWidth; e.h = e.n.offsetHeight; }
      if (e.arrow) { const u = V3().copy(e.arrow.g.position).project(this.cam), ux = (q.x - u.x) * v.w, uy = -(q.y - u.y) * v.h, l = Math.hypot(ux, uy) || 1, cx = ux / l, cy = uy / l, k = Math.min(e.w / 2 / Math.max(0.001, Math.abs(cx)), e.h / 2 / Math.max(0.001, Math.abs(cy))) + 9; x += cx * k; y += cy * k; }
      /* Etiket ekranın dışına taşmasın; bağlı olduğu nokta görünmüyorsa hiç çıkmasın */
      const R = v.w - Math.max(0, v.r - 12); if (!e.clamp && !/tut/.test(e.cls || '')) { const dis = x < -3 || x > R + 3; if (dis !== !!e.dis) { e.dis = dis; e.n.style.visibility = dis ? 'hidden' : ''; } if (dis) continue; x = e.w < R ? clamp(x, e.w * e.ax + 3, R - e.w * (1 - e.ax) - 3) : x; }
      if (e.clamp) { x = clamp(x, e.w * e.ax + 6, v.w - Math.max(0, v.r - 12) - e.w * (1 - e.ax) - 6); y = clamp(y, e.h * e.ay + 6, v.h - e.h * (1 - e.ay) - 6); }
      if (/tut/.test(e.cls || '')) { e.n.style.transform = `translate(${(x - e.w * e.ax).toFixed(1)}px,${(y - e.h * e.ay).toFixed(1)}px)`; e.n.style.opacity = e.op; } else L.push({ e, x: x - e.w * e.ax, y: y - e.h * e.ay, w: e.w, h: e.h, o: /olcek/.test(e.cls || ''), f: e.op > 0.05, tx: 0, ty: 0, s: 0 });
    }
    this.ayir(L, v.w - Math.max(0, v.r - 12), v.h);
  }
  /* Üst üste binen etiketler kısa yönden ayrılır; ölçek yazısı başka bir etiketin altında kalırsa söner */
  ayir(L, W, H) {
    for (let k = 0; k < 4; k++) for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
      const a = L[i], b = L[j]; if ((a.o && b.o) || !a.f || !b.f) continue;
      const ax = a.x + a.tx, bx = b.x + b.tx, ay = a.y + a.ty, by = b.y + b.ty, gx = Math.min(ax + a.w, bx + b.w) - Math.max(ax, bx), gy = Math.min(ay + a.h, by + b.h) - Math.max(ay, by); if (gx < 1 || gy < 1) continue;
      if (a.o || b.o) { if (gx > 4 && gy > 4) (a.o ? a : b).s = 1; continue; }
      if (gx < gy) { const d = (ax + a.w / 2 <= bx + b.w / 2 ? 1 : -1) * (gx + 1) / 2; a.tx -= d; b.tx += d; } else { const d = (ay + a.h / 2 <= by + b.h / 2 ? 1 : -1) * (gy + 1) / 2; a.ty -= d; b.ty += d; }
    }
    for (const q of L) {
      const e = q.e; if (q.tx || q.ty) { q.tx = clamp(q.x + q.tx, Math.min(q.x, 4), Math.max(q.x, W - q.w - 4)) - q.x; q.ty = clamp(q.y + q.ty, Math.min(q.y, 4), Math.max(q.y, H - q.h - 4)) - q.y; }
      if (e.kx === undefined) { e.kx = q.tx; e.ky = q.ty; e.ks = q.s; } else { e.kx += (q.tx - e.kx) * 0.25; e.ky += (q.ty - e.ky) * 0.25; e.ks += (q.s - e.ks) * 0.25; }
      e.n.style.transform = `translate(${(q.x + e.kx).toFixed(1)}px,${(q.y + e.ky).toFixed(1)}px)`; e.n.style.opacity = (e.op * (1 - e.ks)).toFixed(2);
    }
  }
  render() { renderer.render(this.scene, this.cam); }
  dispose() {
    this.scene.traverse(o => { o.geometry?.dispose(); if (o.material) for (const m of [].concat(o.material)) m.dispose(); if (o.isInstancedMesh) o.dispose(); });
    this.envRT?.dispose(); this.light?.shadow.map?.dispose(); for (const e of this.tags.values()) e.n.remove(); this.tags.clear();
  }
}
/* Görünen alan: panelin kapladığı kenarlar düşülür */
const view = { w: 800, h: 600, l: 0, r: 0, t: 0, b: 0 };

/* ----- Parçacıklar ----- */
class Particles {
  constructor(world, n = 700) {
    this.n = n; this.i = 0; this.live = 0;
    const g = this.g = new THREE.BufferGeometry(), f = (k, s) => { const a = new THREE.BufferAttribute(new Float32Array(n * s), s); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a.array; };
    this.pos = f('position', 3); this.col = f('color', 3); this.inf = f('info', 4); /* boy, saydamlık, şekil, dönme */
    this.vel = new Float32Array(n * 3); this.life = new Float32Array(n); this.max = new Float32Array(n); this.par = Array.from({ length: n }, () => ({}));
    const mk = blending => new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending, uniforms: { px: { value: 600 } },
      vertexShader: 'attribute vec3 color; attribute vec4 info; varying vec3 vC; varying vec4 vI; uniform float px; void main(){ vC=color; vI=info; vec4 m=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*m; gl_PointSize = info.y<=0. ? 0. : clamp(info.x*px/-m.z,0.,260.); }',
      fragmentShader: `varying vec3 vC; varying vec4 vI; void main(){ vec2 q=gl_PointCoord-.5; float a=0.; vec3 c=vC;
        if(vI.z<.5){ float d=length(q); a=smoothstep(.5,.12,d); c*=1.-.22*smoothstep(-.1,.45,q.y); }
        else if(vI.z<1.5){ a=smoothstep(.5,.42,length(q)); }
        else if(vI.z<2.5){ float s=sin(vI.w),k=cos(vI.w); q=mat2(k,-s,s,k)*q; a=step(abs(q.x),.34)*step(abs(q.y),.2+.14*abs(sin(vI.w*1.7))); }
        else { float d=length(q); a=pow(max(0.,1.-d*2.),2.); }
        a*=vI.y; if(a<.01) discard; gl_FragColor=vec4(c,a);
        #include <colorspace_fragment>
      }` });
    this.pts = new THREE.Points(g, mk(THREE.NormalBlending)); this.pts.frustumCulled = false; this.pts.renderOrder = 15; world.scene.add(this.pts); this.world = world;
  }
  /* n adet: at konum, vel hız, spread dağılım, color renkler, size boy, life ömür, g yer çekimi, drag sürükleme, grow büyüme, shape 0 duman 1 top 2 konfeti 3 ışık */
  emit({ n = 1, at, vel = [0, 0, 0], spread = 1, color = ['#ffffff'], size = 1, life = 1, g = 0, drag = 0, grow = 0, shape = 0, alpha = 1, box = 0 }) {
    for (let k = 0; k < n; k++) {
      const i = this.i; this.i = (i + 1) % this.n; const a = Math.random() * TAU, b = Math.acos(2 * Math.random() - 1), s = spread * Math.cbrt(Math.random()), c = COL(color[Math.floor(Math.random() * color.length)]), sz = size * (0.65 + Math.random() * 0.7);
      this.pos.set([at.x + (Math.random() - 0.5) * box, at.y + (Math.random() - 0.5) * box, at.z + (Math.random() - 0.5) * box], i * 3);
      this.vel.set([vel[0] + Math.sin(b) * Math.cos(a) * s, vel[1] + Math.cos(b) * s, vel[2] + Math.sin(b) * Math.sin(a) * s], i * 3);
      this.col.set([c.r, c.g, c.b], i * 3); this.life[i] = this.max[i] = life * (0.7 + Math.random() * 0.6);
      this.inf.set([sz, alpha, shape, Math.random() * TAU], i * 4); this.par[i] = { g, drag, grow, sz, alpha, spin: (Math.random() - 0.5) * 12 };
    }
  }
  update(dt) {
    let any = false;
    for (let i = 0; i < this.n; i++) {
      if (this.life[i] <= 0) continue; any = true; const q = this.par[i], j = i * 3; this.life[i] -= dt; const u = Math.max(0, this.life[i] / this.max[i]), k = Math.exp(-q.drag * dt);
      this.vel[j] *= k; this.vel[j + 1] = this.vel[j + 1] * k - q.g * dt; this.vel[j + 2] *= k;
      this.pos[j] += this.vel[j] * dt; this.pos[j + 1] += this.vel[j + 1] * dt; this.pos[j + 2] += this.vel[j + 2] * dt;
      this.inf[i * 4] = q.sz * (1 + q.grow * (1 - u)); this.inf[i * 4 + 1] = q.alpha * Math.min(1, u * 2.2); this.inf[i * 4 + 3] += q.spin * dt; if (this.life[i] <= 0) this.inf[i * 4 + 1] = 0;
    }
    if (any || this.was) for (const k of ['position', 'color', 'info']) this.g.attributes[k].needsUpdate = true; this.was = any;
    this.pts.material.uniforms.px.value = view.h * renderer.getPixelRatio() / (2 * Math.tan(this.world.cam.fov * RAD / 2));
  }
  confetti(at, k = 1) { this.emit({ n: 110, at, vel: [0, 11 * k, 0], spread: 9 * k, color: ['#ff4d6d', '#ffc52e', '#1f7cff', '#2fd07f', '#ffffff', '#b46bff'], size: 0.9 * k, life: 2.2, g: 9 * k, drag: 0.9, shape: 2 }); }
  dust(at, color = ['#ffffff'], k = 1) { this.emit({ n: 14, at, vel: [0, 1.4 * k, 0], spread: 3.2 * k, color, size: 1.5 * k, life: 0.9, drag: 2.4, grow: 1.4, alpha: 0.75 }); }
  clear() { this.life.fill(0); for (let i = 0; i < this.n; i++) this.inf[i * 4 + 1] = 0; this.g.attributes.info.needsUpdate = true; }
}

/* ----- Vektör oku: beyaz çerçeveli, her şeyin önünde çizilir ----- */
class Arrow {
  constructor(world, color, o = {}) {
    this.g = new THREE.Group(); this.w = o.width ?? 0.0068; this.world = world; this.len = 0; this.v = V3(1, 0, 0); this.on = false;
    const mk = (c, r) => { const m = new THREE.MeshBasicMaterial({ color: c, depthTest: false, depthWrite: false, transparent: true, toneMapped: false, fog: false }), s = new THREE.Mesh(G.cyl(1, 1, 1, 12), m), h = new THREE.Mesh(G.cone(1, 1, 18), m); s.renderOrder = h.renderOrder = r; this.g.add(s, h); return [s, h]; };
    this.out = mk('#ffffff', 20); this.in = mk(color, 21); world.scene.add(this.g); this.g.visible = false; world.arrows.push(this);
  }
  set(at, vec, len) { this.on = len > 0.001; this.g.visible = this.on; if (!this.on) return this; this.g.position.copy(at); this.v.copy(vec).normalize(); this.len = len; this.g.quaternion.setFromUnitVectors(V3(0, 1, 0), this.v); return this; }
  off() { this.on = this.g.visible = false; }
  tip(extra = 0) { return this.g.position.clone().addScaledVector(this.v, this.len + extra); }
  /* Kalınlık ekrana göre sabit kalır */
  sync(cam) {
    if (!this.on) return; const px = cam.position.distanceTo(this.g.position) * this.w * clamp(760 / view.h, 0.8, 1.35), hr = px * 1.15, hl = Math.min(px * 2.5, this.len * 0.7), L = Math.max(0.001, this.len - hl), o = px * 0.2;
    this.in[0].scale.set(px * 0.42, L, px * 0.42); this.in[0].position.y = L / 2; this.in[1].scale.set(hr, hl, hr); this.in[1].position.y = L + hl / 2;
    this.out[0].scale.set(px * 0.42 + o, L + o, px * 0.42 + o); this.out[0].position.y = L / 2 - o / 2; this.out[1].scale.set(hr + o * 1.9, hl + o * 3.4, hr + o * 1.9); this.out[1].position.y = L + hl / 2 + o * 0.5;
  }
}

/* ----- İz: hareketin geçtiği yol, şerit olarak ----- */
class Trail {
  constructor(world, color, n = 240, width = 0.5, opacity = 0.9) {
    this.n = n; this.w = width; this.pts = []; const g = this.g = new THREE.BufferGeometry();
    this.p = new Float32Array(n * 6); this.a = new Float32Array(n * 2); g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setAttribute('al', new THREE.BufferAttribute(this.a, 1));
    const ix = []; for (let i = 0; i < n - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); g.setIndex(ix);
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { c: { value: COL(color) }, o: { value: opacity } }, vertexShader: 'attribute float al; varying float a; void main(){ a=al; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'uniform vec3 c; uniform float o; varying float a; void main(){ gl_FragColor=vec4(c,a*o);\n#include <colorspace_fragment>\n}' }));
    this.m.frustumCulled = false; this.m.renderOrder = 8; world.scene.add(this.m); this.clear();
  }
  clear() { this.pts = []; this.g.setDrawRange(0, 0); }
  push(v, min = 0.12) { const l = this.pts[this.pts.length - 1]; if (l && l.distanceTo(v) < min) return; this.pts.push(v.clone()); if (this.pts.length > this.n) this.pts.splice(1, 1); this.build(); }
  set(list) { this.pts = list; this.build(); }
  build() {
    const P = this.pts, k = P.length; if (k < 2) { this.g.setDrawRange(0, 0); return; }
    for (let i = 0; i < k; i++) { const a = P[Math.max(0, i - 1)], b = P[Math.min(k - 1, i + 1)], dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1, u = i / (k - 1), w = this.w * (this.taper === false ? 1 : 0.25 + 0.75 * u); this.p.set([P[i].x - dy / l * w, P[i].y + dx / l * w, P[i].z, P[i].x + dy / l * w, P[i].y - dx / l * w, P[i].z], i * 6); this.a[i * 2] = this.a[i * 2 + 1] = this.taper === false ? 1 : 0.15 + 0.85 * u; }
    this.g.attributes.position.needsUpdate = this.g.attributes.al.needsUpdate = true; this.g.setDrawRange(0, (k - 1) * 6);
  }
}
/* Aynı küçük nesneden değişen sayıda: zaman aralıklı izler */
class Dots {
  constructor(world, geo, mat, n = 80) { this.m = new THREE.InstancedMesh(geo, mat, n); this.m.count = 0; this.m.frustumCulled = false; this.n = n; this.o = new THREE.Object3D(); world.scene.add(this.m); }
  set(list, s = 1) { const k = Math.min(this.n, list.length); for (let i = 0; i < k; i++) { this.o.position.copy(list[i]); this.o.scale.setScalar(s); this.o.updateMatrix(); this.m.setMatrixAt(i, this.o.matrix); } this.m.count = k; this.m.instanceMatrix.needsUpdate = true; }
}

/* ===== Arayüz ===== */
/* Küçük çizgi grafik */
class Graph {
  constructor(cv) { this.cv = cv; this.x = cv.getContext('2d'); }
  draw({ tMax, lo, hi, unit, lines, marks = [], xName = 't', xUnit = 's' }) {
    const cv = this.cv, W = cv.clientWidth, H = cv.clientHeight, dpr = Math.min(2, devicePixelRatio || 1), c = this.x; if (!W) return;
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = W * dpr; cv.height = H * dpr; }
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
    const l = 40, r = 12, t = 22, b = 24, X = v => l + v / tMax * (W - l - r), Y = v => H - b - (v - lo) / (hi - lo) * (H - t - b);
    const nice = (span, n) => { const s = span / n, p = 10 ** Math.floor(Math.log10(s)), k = s / p; return (k <= 1 ? 1 : k <= 2 ? 2 : k <= 5 ? 5 : 10) * p; };
    c.font = '600 12px Nunito, sans-serif'; c.lineWidth = 1; c.textBaseline = 'middle';
    const sy = nice(hi - lo, 4), sx = nice(tMax, W < 300 ? 4 : 5);
    for (let v = Math.ceil(lo / sy - 1e-6) * sy; v <= hi + 1e-6; v += sy) { const z = Math.abs(v) < sy / 100; c.strokeStyle = z ? '#8fa5c6' : '#e2eaf6'; c.beginPath(); c.moveTo(l, Y(v)); c.lineTo(W - r, Y(v)); c.stroke(); c.fillStyle = '#5b7196'; c.textAlign = 'right'; c.fillText(num(v, sy < 1 ? 1 : 0), l - 6, Y(v)); }
    c.textAlign = 'center'; for (let v = sx; v <= tMax + 1e-6; v += sx) { c.strokeStyle = '#eef3fb'; c.beginPath(); c.moveTo(X(v), t); c.lineTo(X(v), H - b); c.stroke(); c.fillStyle = '#5b7196'; if (X(v) < W - 34) c.fillText(num(v, sx < 1 ? 1 : 0), X(v), H - b + 12); }
    c.fillStyle = '#16305a'; c.textAlign = 'right'; c.fillText(`${xName} (${xUnit})`, W - 4, H - b + 12); c.textAlign = 'left'; c.fillText(unit, 4, 9);
    c.save(); c.beginPath(); c.rect(l - 4, t - 5, W - l - r + 9, H - t - b + 10); c.clip();
    for (const m of marks) { c.strokeStyle = m.color; c.setLineDash([5, 5]); c.lineWidth = 2; c.beginPath(); c.moveTo(l, Y(m.y)); c.lineTo(W - r, Y(m.y)); c.stroke(); c.setLineDash([]); }
    c.lineJoin = 'round'; c.lineCap = 'round';
    for (const s of lines) if (s.fill && s.pts.length > 1) { c.globalAlpha = 0.22; c.fillStyle = s.color; c.beginPath(); c.moveTo(X(s.pts[0][0]), Y(0)); for (const p of s.pts) c.lineTo(X(p[0]), Y(p[1])); c.lineTo(X(s.pts[s.pts.length - 1][0]), Y(0)); c.fill(); c.globalAlpha = 1; }
    for (const s of lines) { if (!s.pts.length) continue; c.globalAlpha = s.ghost ? 0.3 : 1; c.strokeStyle = s.color; c.lineWidth = s.ghost ? 2 : 3; if (!s.dots) { c.beginPath(); s.pts.forEach((p, i) => i ? c.lineTo(X(p[0]), Y(p[1])) : c.moveTo(X(p[0]), Y(p[1]))); c.stroke(); } else { c.fillStyle = s.color; for (const p of s.pts) { c.beginPath(); c.arc(X(p[0]), Y(p[1]), 2.4, 0, 7); c.fill(); } } const e = s.pts[s.pts.length - 1]; if (!s.ghost) { c.fillStyle = '#fff'; c.beginPath(); c.arc(X(e[0]), Y(e[1]), 6, 0, 7); c.fill(); c.fillStyle = s.color; c.beginPath(); c.arc(X(e[0]), Y(e[1]), 4, 0, 7); c.fill(); } }
    c.restore(); let lx = l + 34; for (const s of lines) if (s.name) { c.globalAlpha = 1; c.fillStyle = s.color; c.beginPath(); c.arc(lx, 9, 4, 0, 7); c.fill(); c.fillStyle = '#16305a'; c.textAlign = 'left'; c.fillText(s.name, lx + 8, 9); lx += c.measureText(s.name).width + 26; }
    c.globalAlpha = 1;
  }
}

/* Bir simülasyonun ortak davranışı */
class Sim {
  constructor(app, mode) { this.app = app; this.mode = mode; this.w = new World(); this.state = 'idle'; this.t = 0; this.v = {}; for (const c of this.controls()) if (c.id) this.v[c.id] = c.val; }
  controls() { return []; } values() { return {}; } graph() { return null; } update() { } view() { } onSet() { } onReset() { } frame() { }
  mainLabel() { return this.state === 'run' ? 'Duraklat' : this.state === 'pause' ? 'Devam et' : this.start || 'Başlat'; }
  set(id, val) { this.v[id] = val; this.onSet(id, val); this.app.refresh(); }
  main() { if (this.state === 'run') this.state = 'pause'; else if (this.state === 'pause') this.state = 'run'; else { if (this.onStart() === false) return; this.state = 'run'; } this.app.refresh(); }
  onStart() { this.t = 0; }
  finish() { this.state = 'done'; this.app.refresh(); }
  reset() { this.state = 'idle'; this.t = 0; this.onReset(); this.app.refresh(); }
  done(i) { this.app.task(i); }
  /* Ortam değişince dünyayı baştan kur */
  rebuild() { this.w.dispose(); this.w = new World(); this.build(); this.frame(true); }
}

const App = {
  sim: null, def: null, speed: 1, raf: 0, last: 0, gid: null, slow: 0,
  open(def, mode) {
    this.close(); this.def = def; this.mode = mode || def.modes?.[0][0]; this.speed = 1; ensureRenderer(); canvas.style.opacity = 0;
    if (this.hold ??= !!window.HOLD) this.load(); else requestAnimationFrame(() => setTimeout(() => { if (this.def === def) this.load(); }));
  },
  load() {
    cancelAnimationFrame(this.raf); this.q = []; this.sim?.w.dispose(); labelBox.innerHTML = ''; const s = this.sim = new this.def.Sim(this, this.mode); this.gid = (s.graphs !== undefined ? s.graphs : this.def.graphs)?.[0]?.[0]; this.panel(); this.layout(); canvas.parentElement.style.touchAction = ''; s.build(); s.w.el = s.w.grips.length > 0 && store.get('el', 0) < 3; s.ready = true; if (s.w.grips.length) canvas.parentElement.style.touchAction = 'none'; s.onReset(); s.frame(true); this.refresh();
    scrollTo(0, 0); $('#panel').scrollTop = 0; const go = () => { if (this.sim !== s) return; canvas.style.opacity = 1; this.last = performance.now(); this.perf = null; if (!this.hold) this.raf = requestAnimationFrame(this.tick); };
    if (this.hold) return go(); s.view(0.001); s.w.update(0.001); renderer.compileAsync(s.w.scene, s.w.cam).then(go, go);
    if (!s.w.grips.length && !store.get('ipucu', 0)) { store.set('ipucu', 1); setTimeout(() => this.say('Sahneyi sürükleyerek çevirebilirsin'), 2500); }
  },
  close() { this.def = null; this.q = []; if (this.sayT) this.nextSay(); cancelAnimationFrame(this.raf); this.sim?.w.dispose(); this.sim = null; labelBox.innerHTML = ''; },
  layout() {
    const box = $('#sahne').getBoundingClientRect(), wide = matchMedia('(min-width:900px),(min-width:640px) and (max-height:560px)').matches, low = box.height < 560; if (!box.width || !renderer) return;
    view.w = Math.round(box.width); view.h = Math.round(box.height); view.l = wide ? (low ? 8 : 24) : 0; view.r = wide ? $('#panel').getBoundingClientRect().width + (low ? 14 : 36) : 0; view.t = wide && !low ? 84 : 58; view.b = wide ? (low ? 66 : 96) : 10;
    renderer.setPixelRatio(this.dpr()); renderer.setSize(view.w, view.h, false);
    for (const e of this.sim?.w.tags.values() || []) e.w = 0; if (this.sim?.ready) this.sim.frame();
  },
  /* Çözünürlük: çok büyük ekranlarda piksel sayısı sınırlı kalır */
  dpr() { return Math.min(devicePixelRatio || 1, this.maxDpr || 2, Math.sqrt(3.4e6 / (view.w * view.h))); },
  tick: null,
  step(dt) { const s = this.sim; if (!s) return; if (s.state === 'run') s.update(dt * this.speed); s.view(dt); s.w.update(dt); },
  paint() { this.sim.w.render(); this.live(); },

  panel() {
    const d = this.def, s = this.sim, P = $('#panel'), C = s.controls(), graphs = s.graphs !== undefined ? s.graphs : d.graphs;
    const pick = (id, label, opts, val, iki) => `<div class="satir"><span class="ad" id="l-${id}">${label}</span><div class="sec${iki ? ' iki' : ''}" role="group" aria-labelledby="l-${id}" data-pick="${id}">${opts.map(o => `<button type="button" data-val="${o[0]}" aria-pressed="${o[0] == val}">${o[1]}</button>`).join('')}</div></div>`;
    $('#ek').innerHTML = s.bar || ''; $('#ana').classList.remove('vur');
    P.innerHTML = (d.modes ? `<div class="sec mod" role="group" aria-label="Bölüm" data-pick="#mode">${d.modes.map(m => `<button type="button" data-val="${m[0]}" aria-pressed="${m[0] === this.mode}">${m[1]}</button>`).join('')}</div>` : '')
      + `<p class="soru">${s.ask || d.ask || ''}</p><div class="ayar">` + C.map(c => c.type === 'pick' ? pick(c.id, c.label, c.options, c.val, c.iki)
        : c.type === 'switch' ? `<label class="anahtar"><input type="checkbox" id="k-${c.id}" ${c.val ? 'checked' : ''}><i></i><span>${c.label}</span></label>`
          : c.type === 'button' ? `<button type="button" class="yan" id="b-${c.act}">${c.label}</button>`
            : `<div class="satir"><label for="k-${c.id}">${c.label}</label><output id="o-${c.id}" for="k-${c.id}"></output>${c.ince ? `<div class="adim"><button type="button" data-adim="-1" data-for="${c.id}" aria-label="Azalt">−</button>` : ''}<input type="range" id="k-${c.id}" min="${c.min}" max="${c.max}" step="${c.step}" value="${c.val}">${c.ince ? `<button type="button" data-adim="1" data-for="${c.id}" aria-label="Artır">+</button></div>` : ''}${c.chips ? `<div class="cip">${c.chips.map(v => `<button type="button" data-for="${c.id}" data-val="${v}">${c.fmt(v)}</button>`).join('')}</div>` : ''}</div>`).join('') + '</div>'
      + (s.rules ? `<div class="kurallar">${s.rules}</div>` : '')
      + (graphs?.length ? `<div class="grafik">${graphs.length > 1 ? `<div class="sec kucuk" role="group" aria-label="Grafik" data-pick="#graph">${graphs.map(g => `<button type="button" data-val="${g[0]}" aria-pressed="${g[0] === this.gid}">${g[1]}</button>`).join('')}</div>` : `<h2 class="gb">${graphs[0][1]} grafiği</h2>`}<canvas id="g" role="img" aria-label="Grafik"></canvas></div>` : '')
      + `<div class="gorevler"><h2>Görevler</h2><ol>${(s.tasks || d.tasks || []).map((t, i) => `<li data-i="${i}">${ICON.star}<span>${t}</span></li>`).join('')}</ol></div>` + (d.next ? `<a class="sonraki" href="#${d.next.id}"><span><small>Sıradaki sahne</small>${d.next.ad}</span>${ICON.back}</a>` : `<a class="sonraki" href="#${d.unite?.id || ''}"><span>Ünitenin bütün sahneleri</span>${ICON.back}</a>`);
    this.gr = $('#g') ? new Graph($('#g')) : null; this.nodes = [...P.querySelectorAll('[data-v]')].map(n => [n, n.dataset.v, null]); this.bars = [...P.querySelectorAll('[data-w]')].map(n => [n, n.dataset.w]); this.on = [...P.querySelectorAll('[data-on]')].map(n => [n, n.dataset.on]);
    for (const c of C) if (c.type === undefined) { const i = $('#k-' + c.id), out = $('#o-' + c.id); const show = () => { out.textContent = c.fmt(+i.value); i.style.setProperty('--p', (i.value - c.min) / (c.max - c.min) * 100 + '%'); i.setAttribute('aria-valuetext', c.fmt(+i.value)); }; c.show = show; show(); i.oninput = () => { show(); s.set(c.id, +i.value); }; }
      else if (c.type === 'switch') $('#k-' + c.id).onchange = e => s.set(c.id, e.target.checked);
      else if (c.type === 'button') $('#b-' + c.act).onclick = () => { s[c.act](); this.refresh(); };
    P.onclick = e => {
      const b = e.target.closest('button'); if (!b) return; const g = b.closest('[data-pick]');
      if (g) { const k = g.dataset.pick, v = b.dataset.val; for (const x of g.children) x.setAttribute('aria-pressed', x === b); if (k === '#mode') { if (v !== this.mode) { this.mode = v; this.load(); } } else if (k === '#graph') { this.gid = v; } else s.set(k, v); }
      else if (b.dataset.for) { const i = $('#k-' + b.dataset.for); if (b.dataset.adim) i[b.dataset.adim > 0 ? 'stepUp' : 'stepDown'](); else i.value = b.dataset.val; i.oninput(); }
    };
    this.ctl = C; this.marks();
  },
  /* Simülasyon bir ayarı kendisi değiştirdiğinde sürgüyü de güncelle */
  sync(id, val) { const g = $(`[data-pick="${id}"]`); if (g) for (const b of g.children) b.setAttribute('aria-pressed', b.dataset.val == val); const i = $('#k-' + id); if (i?.type === 'checkbox') i.checked = !!val; else if (i) { i.value = val; this.ctl.find(c => c.id === id)?.show?.(); } this.sim.v[id] = val; },
  refresh() {
    const s = this.sim; if (!s) return; const run = s.state === 'run', m = $('#ana'); m.innerHTML = ICON[s.mainIcon ? s.mainIcon() : run ? 'pause' : 'play'] + `<span>${s.mainLabel()}</span>`; m.hidden = !!s.noMain; $('#hiz').hidden = !!s.noHiz;
    $('#hiz').children[0].hidden = this.def.yavas === false; { const f = $('#hiz').children[2]; f.hidden = !this.def.fast; if (this.def.fast) { f.dataset.s = this.def.fast; f.textContent = this.def.fast + '×'; } } for (const b of $('#hiz').children) b.setAttribute('aria-pressed', +b.dataset.s === this.speed); 
  },
  live() {
    const V = this.sim.values(); for (const n of this.nodes) { const x = V[n[1]]; if (x !== undefined && x !== n[2]) { n[0].innerHTML = n[2] = x; } }
    for (const b of this.bars) b[0].style.setProperty('--w', clamp(V[b[1]] || 0, 0, 1) * 100 + '%'); for (const b of this.on) b[0].classList.toggle('etkin', !!V[b[1]]);
    const now = performance.now(); if (this.gr && (this.hold || now - this.slow > 60)) { this.slow = now; const g = this.sim.graph(this.gid); if (g) this.gr.draw(g); }
  },
  key() { return this.def.id + (this.def.modes ? '.' + this.mode : ''); },
  marks() { const a = store.get(this.key(), []); for (const li of $('#panel').querySelectorAll('.gorevler li')) li.classList.toggle('tamam', a.includes(+li.dataset.i)); },
  task(i) { const k = this.key(), a = store.get(k, []); if (a.includes(i)) return; a.push(i); store.set(k, a); this.marks(); this.say('Görev tamam!', true); },
  /* Bildirimler sıraya girer, üst üste binmez */
  say(text, star = false) { (this.q ||= []).push([text, star]); if (!this.sayT) this.nextSay(); },
  nextSay() {
    const n = $('#bildirim'), m = this.q.shift(); clearTimeout(this.sayT); if (!m) { n.classList.remove('ac'); this.sayT = 0; return; }
    n.innerHTML = (m[1] ? ICON.star : '') + `<span>${m[0]}</span>`; n.classList.add('ac'); this.sayT = setTimeout(() => this.nextSay(), this.q.length ? 1500 : 2600);
  }
};
App.tick = now => { App.raf = requestAnimationFrame(App.tick); const raw = (now - App.last) / 1000, dt = Math.min(0.05, raw); App.last = now; if (document.hidden || !App.sim) return; App.step(dt); App.paint(); App.adapt(raw); };
/* Yavaş cihazda çözünürlüğü kademeli düşür */
App.adapt = raw => { if (raw > 0.25) return; const a = App.perf ||= { t: 0, n: -20 }; if (a.n < 0) { a.n++; return; } a.t += raw; if (++a.n < 50) return; const f = a.t / a.n; a.t = a.n = 0; const cur = App.dpr(); if (f > 0.030 && cur > 0.8) { App.maxDpr = Math.max(0.75, cur * 0.78); if (App.maxDpr < 1.05 && App.sim.w.light) { App.sim.w.light.shadow.radius = 1; } App.layout(); } };

/* Basılı tutulan düğme: cb(true) basınca, cb(false) bırakınca */
function basili(id, cb) { const b = document.getElementById(id); if (!b) return; const f = v => e => { if (v) e.preventDefault?.(); b.classList.toggle('bas', v); cb(v); }; b.onpointerdown = e => { b.setPointerCapture(e.pointerId); f(true)(e); }; b.onpointerup = b.onpointercancel = b.onlostpointercapture = f(false); b.onkeydown = e => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) f(true)(e); }; b.onkeyup = e => { if (e.key === ' ' || e.key === 'Enter') f(false)(e); }; b.onblur = f(false); b.oncontextmenu = e => e.preventDefault(); }
/* ----- Denetimler ----- */
$('#ana').onclick = () => App.sim?.main();
$('#sifirla').onclick = () => { if (!App.sim) return; App.sim.w.rig.ua = App.sim.w.rig.ue = 0; App.sim.reset(); };
$('#hiz').onclick = e => { const b = e.target.closest('button'); if (b && App.sim) { App.speed = +b.dataset.s; App.refresh(); } };
canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); cancelAnimationFrame(App.raf); });
canvas.addEventListener('webglcontextrestored', () => { if (App.sim) App.load(); });
new ResizeObserver(() => { if (App.sim) App.layout(); }).observe($('#sahne'));
addEventListener('keydown', e => { if (!App.sim || /INPUT|BUTTON|A/.test(e.target.tagName)) return; if (e.code === 'Space' && !App.sim.noMain) { e.preventDefault(); App.sim.main(); } if (e.key === 'r') App.sim.reset(); });
/* Sahnede tutulabilen bir nokta varsa onu taşı, yoksa kamerayı çevir */
{
  let p = null, g = null, ilk = null; const c = canvas, at = e => { const b = c.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
  c.onpointerdown = e => { if (!App.sim) return; c.setPointerCapture(e.pointerId); g = App.sim.w.pick(...at(e)); if (g) { g.on = true; if (App.sim.w.el) { App.sim.w.el = false; store.set('el', store.get('el', 0) + 1); } g.tap?.(); return; } p = [e.clientX, e.clientY]; ilk = [e.clientX, e.clientY, performance.now()]; };
  c.onpointermove = e => { if (!App.sim) return; if (g) { App.sim.w.drag(g, ...at(e)); return; } if (!p) { c.style.cursor = App.sim.w.grips.length && App.sim.w.pick(...at(e)) ? 'move' : ''; return; } const r = App.sim.w.rig; r.ua = clamp(r.ua - (e.clientX - p[0]) * 0.004, -0.75, 0.75); r.ue = clamp(r.ue + (e.clientY - p[1]) * 0.003, -0.06, 0.7); p = [e.clientX, e.clientY]; };
  c.onpointerup = e => { if (g) g.on = false; else if (ilk && App.sim?.dokun && Math.hypot(e.clientX - ilk[0], e.clientY - ilk[1]) < 9 && performance.now() - ilk[2] < 600) { const [x, y] = at(e), a = App.sim.w.cam, d = V3(x / view.w * 2 - 1, 1 - y / view.h * 2, 0.5).unproject(a).sub(a.position).normalize(), k = ((App.sim.zemin ?? 0) - a.position.y) / d.y; if (k > 0) App.sim.dokun(a.position.clone().addScaledVector(d, k)); } p = g = ilk = null; }; c.onpointercancel = () => { if (g) g.on = false; p = g = ilk = null; }; c.ondblclick = () => { if (App.sim) App.sim.w.rig.ua = App.sim.w.rig.ue = 0; };
}

export { Akis, Alev, Ampul, App, Arrow, Build, CAM, CANLI, COL, Cizgi, DONGU, Dots, EL, G, Gosterge, Graph, Igneler, Isin, Kap, Kisi, MAT, Particles, Prop, RAD, RENK, SIVI, Sim, TAU, THREE, Tekrar, Trail, V3, VAKIT, World, Yol, acikEl, astronautGeo, atolye, baleGeo, balloonGeo, basili, boatGeo, bobinGeo, bol, boruGeo, bulutlar, cabinGeo, calm, cannonParts, canopyGeo, canvas, carGeo, cayir, cellTex, cells, chimneyGeo, cicekGeo, clamp, containerGeo, craneGeo, crateGeo, daglar, damp, discT, discTex, diver, domeGeo, earthGeo, ensureRenderer, fbm, flipperGeo, glowPoints, glowT, glowTex, gok, gullGeo, gunIsigi, hale, harf, hash2, houseGeo, iceMesh, iglooGeo, igneGeo, insanGeo, island, kablo, karanlik, karli, kavrayanEl, kes, kir, kural, labelBox, landerGeo, latticeTower, lerp, lighthouseGeo, magara, miknatisGeo, mumGeo, noise2, num, okGeo, olcu, palmGeo, penguinGeo, pilGeo, rayGeo, renderer, riderGeo, rim, ringGeo, rng, robotParts, roverGeo, sahil, scatter, sehir, serp, shadowMesh, shipGeo, sledGeo, smooth, stoneTower, sualti, telGeo, telYolu, tentGeo, terrain, towerGeo, trenGeo, uzay, v_, vagonGeo, view, yagisKar, yagmur, yansit, yay };
