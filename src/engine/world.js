import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { canvasTex, trackCurve, placeOnTrack, ROAD_W, rnd, glow, mergeStatic } from './engine.js';
const V3 = THREE.Vector3;

function hash(x, y) { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); }
function vnoise(x, y) { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi; const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf); const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }
function ridged(x, y) { let s = 0, a = 0.55, f = 1; for (let i = 0; i < 5; i++) { const n = 1 - Math.abs(2 * vnoise(x * f, y * f) - 1); s += a * n * n; f *= 2.1; a *= 0.5; } return s; }
function fbm(x, y) { let s = 0, a = 0.5, f = 1; for (let i = 0; i < 5; i++) { s += a * vnoise(x * f, y * f); f *= 2; a *= 0.5; } return s; }
const n3 = (p) => vnoise(p.x * 1.7 + p.z * 0.3, p.y * 1.7 + p.z * 1.1) - 0.5;
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// ---------- geometrías con color por vértice ----------
function colorize(g, fn) { g = g.index ? g.toNonIndexed() : g; const p = g.attributes.position; const c = []; const tmp = new THREE.Color(); const v = new V3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); fn(v, tmp, i); c.push(tmp.r, tmp.g, tmp.b); } g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); if (g.attributes.uv) g.deleteAttribute('uv'); return g; }
function blob(r, detail, amp, seedOff) { let g = new THREE.IcosahedronGeometry(r, detail); g.deleteAttribute('normal'); g.deleteAttribute('uv'); g = mergeVertices(g); const p = g.attributes.position; const v = new V3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const n = vnoise(v.x * 1.3 + seedOff, v.y * 1.3 + v.z * 0.7) - 0.5; v.multiplyScalar(1 + n * amp); p.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); return g; }
const C = (h) => new THREE.Color(h);

function broadleaf(leafA, leafB, seedOff = 0) {
  const parts = [];
  const trunk = new THREE.CylinderGeometry(0.32, 0.55, 4.2, 7, 1); trunk.translate(0, 2.1, 0);
  parts.push(colorize(trunk, (v, c) => c.copy(C(0x6b4126)).lerp(C(0x8a5a36), v.y / 4.2)));
  for (const [x, z, a] of [[0.9, 0.3, 0.8], [-0.8, -0.2, -0.7]]) { const br = new THREE.CylinderGeometry(0.12, 0.2, 1.8, 6); br.translate(0, 0.9, 0); br.rotateZ(a); br.translate(0, 2.6, 0); parts.push(colorize(br, (v, c) => c.set(0x6b4126))); }
  const blobs = [[0, 5.4, 0, 2.3], [1.5, 4.6, 0.4, 1.7], [-1.4, 4.8, -0.3, 1.8], [0.3, 4.5, 1.4, 1.6], [-0.2, 4.4, -1.4, 1.6], [0.2, 6.6, 0.1, 1.5]];
  blobs.forEach(([x, y, z, r], k) => { const b = blob(r, 2, 0.28, seedOff + k * 3.1); b.translate(x, y, z); parts.push(colorize(b, (v, c) => { const t = smooth(3.0, 7.5, v.y); c.copy(leafA).lerp(leafB, t); const ao = 0.62 + 0.38 * smooth(3.2, 6.0, v.y); c.multiplyScalar(ao); })); });
  return mergeGeometries(parts);
}
function deadTree() {
  const parts = []; const trunk = new THREE.CylinderGeometry(0.25, 0.55, 5, 8, 3); trunk.translate(0, 2.5, 0); parts.push(colorize(trunk, (v, c) => c.set(0x3a2a22)));
  for (const [a, y, r] of [[0.9, 2.6, 0.3], [-0.8, 3.4, 1.6], [0.7, 4.2, 3.2], [-0.6, 4.6, 4.4]]) { const br = new THREE.CylinderGeometry(0.08, 0.18, 2.2, 6); br.translate(0, 1.1, 0); br.rotateZ(a); br.rotateY(r); br.translate(0, y, 0); parts.push(colorize(br, (v, c) => c.set(0x3a2a22))); }
  return mergeGeometries(parts);
}
function pine(snow) {
  const parts = []; const trunk = new THREE.CylinderGeometry(0.25, 0.4, 2.2, 8); trunk.translate(0, 1.1, 0); parts.push(colorize(trunk, (v, c) => c.set(0x5a3a22)));
  const tiers = [[3.0, 2.8, 1.6], [2.4, 2.6, 3.3], [1.8, 2.3, 4.8], [1.15, 2.0, 6.1]];
  tiers.forEach(([r, h, y], k) => {
    const cg = new THREE.ConeGeometry(r, h, 12, 4); const p = cg.attributes.position; const v = new V3();
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const a = Math.atan2(v.z, v.x); const rr = Math.hypot(v.x, v.z); const f = 1 + 0.12 * Math.sin(a * 6 + k) + 0.06 * (vnoise(v.x * 2, v.z * 2) - 0.5); p.setXYZ(i, v.x * f, v.y - (rr / r) * 0.25, v.z * f); }
    cg.computeVertexNormals(); cg.translate(0, y, 0);
    parts.push(colorize(cg, (v, c) => { const t = smooth(y - h / 2, y + h / 2, v.y); c.copy(C(0x1f5f3a)).lerp(C(0x3f9a52), t * 0.8); c.multiplyScalar(0.7 + 0.3 * t); }));
    if (snow) { const s = new THREE.ConeGeometry(r * 0.82, h * 0.42, 12, 1); s.translate(0, y + h * 0.18, 0); const sp = s.attributes.position; for (let i = 0; i < sp.count; i++) { const a = Math.atan2(sp.getZ(i), sp.getX(i)); sp.setY(i, sp.getY(i) - (sp.getY(i) < y + h * 0.1 ? 0.18 * (1 + Math.sin(a * 5 + k)) : 0)); } s.computeVertexNormals(); parts.push(colorize(s, (v, c) => c.set(0xf4f8ff))); }
  });
  return mergeGeometries(parts);
}
function palm() {
  const parts = []; const pts = []; for (let i = 0; i <= 10; i++) { const t = i / 10; pts.push(new V3(t * t * 2.2, t * 8.5, 0)); }
  const curve = new THREE.CatmullRomCurve3(pts); const tube = new THREE.TubeGeometry(curve, 24, 0.32, 10);
  { const p = tube.attributes.position; for (let i = 0; i < p.count; i++) { const t = Math.floor(i / 11) / 24; const k = 1 - t * 0.35; const ctr = curve.getPoint(t); p.setX(i, ctr.x + (p.getX(i) - ctr.x) * k); p.setZ(i, ctr.z + (p.getZ(i) - ctr.z) * k); } }
  parts.push(colorize(tube, (v, c) => { const ring = 0.5 + 0.5 * Math.sin(v.y * 7); c.copy(C(0x9a7046)).lerp(C(0xc79a62), ring * 0.6); }));
  const top = curve.getPoint(1);
  for (let k = 0; k < 9; k++) {
    const L = 4.6 + rnd() * 0.8; const fr = new THREE.PlaneGeometry(1.4, L, 6, 14); const p = fr.attributes.position;
    for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i) + L / 2; const t = y / L; const w = Math.sin(Math.PI * Math.min(1, t * 1.15)) * (1 - t * 0.5); x = x * w; const fold = Math.abs(x) * 0.35; p.setXYZ(i, x, fold, y); p.setY(i, fold - t * t * 2.6 + t * 0.9); }
    fr.computeVertexNormals(); fr.rotateY(k / 9 * Math.PI * 2 + rnd() * 0.3); fr.translate(top.x, top.y + 0.1, top.z);
    parts.push(colorize(fr, (v, c) => { const d = Math.hypot(v.x - top.x, v.z - top.z); c.copy(C(0x2f8a3a)).lerp(C(0x8ed05a), smooth(0, 4.5, d)); }));
  }
  for (let k = 0; k < 3; k++) { const s = new THREE.SphereGeometry(0.32, 12, 8); s.translate(top.x + Math.cos(k * 2.1) * 0.35, top.y - 0.25, top.z + Math.sin(k * 2.1) * 0.35); parts.push(colorize(s, (v, c) => c.set(0x5b3a1c))); }
  return mergeGeometries(parts.map(g => { g.deleteAttribute('uv'); if (!g.attributes.normal) g.computeVertexNormals(); return g; }));
}
function bush(a, b) { const parts = []; [[0, 0.7, 0, 1.1], [0.9, 0.55, 0.2, 0.85], [-0.8, 0.6, -0.1, 0.9]].forEach(([x, y, z, r], k) => { const g = blob(r, 2, 0.3, k * 5); g.translate(x, y, z); parts.push(colorize(g, (v, c) => { c.copy(a).lerp(b, smooth(0, 1.6, v.y)); c.multiplyScalar(0.7 + 0.3 * smooth(0, 1.4, v.y)); })); }); return mergeGeometries(parts); }
function tuft(colA, colB) { const parts = []; for (let i = 0; i < 9; i++) { const h = 0.55 + rnd() * 0.6; const g = new THREE.BufferGeometry(); const w = 0.07; g.setAttribute('position', new THREE.Float32BufferAttribute([-w, 0, 0, w, 0, 0, 0, h, 0.08], 3)); g.computeVertexNormals(); g.rotateY(rnd() * Math.PI); g.rotateZ((rnd() - 0.5) * 0.6); g.translate((rnd() - 0.5) * 0.5, 0, (rnd() - 0.5) * 0.5); parts.push(colorize(g, (v, c) => c.copy(colA).lerp(colB, v.y / h))); } return mergeGeometries(parts); }
function flower() { const parts = []; const stem = new THREE.CylinderGeometry(0.02, 0.02, 0.5, 4); stem.translate(0, 0.25, 0); parts.push(colorize(stem, (v, c) => c.set(0x3f8f2f))); for (let k = 0; k < 5; k++) { const p = new THREE.SphereGeometry(0.1, 8, 6); p.scale(1, 0.4, 0.6); p.translate(0.1, 0.52, 0); p.rotateY(k / 5 * Math.PI * 2); parts.push(colorize(p, (v, c) => c.set(0xffffff))); } const ce = new THREE.SphereGeometry(0.07, 8, 6); ce.translate(0, 0.55, 0); parts.push(colorize(ce, (v, c) => c.set(0xffd23f))); return mergeGeometries(parts); }
// helecho: hojas largas arqueadas con folíolos
function fern(colA, colB) { const parts = []; for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2 + rnd() * 0.3, L = 0.9 + rnd() * 0.5, pts = []; for (let k = 0; k <= 8; k++) { const t = k / 8; pts.push([Math.cos(a) * t * L, Math.sin(t * Math.PI * 0.8) * 0.55 * L - t * t * 0.15, Math.sin(a) * t * L, t]); }
    const pos = [], col = []; const ca = new THREE.Color(colA), cb = new THREE.Color(colB); for (let k = 0; k < 8; k++) { const [x0, y0, z0, t0] = pts[k], [x1, y1, z1] = pts[k + 1]; const w = 0.16 * (1 - t0 * 0.85); const nx = -Math.sin(a) * w, nz = Math.cos(a) * w; for (const sd of [-1, 1]) { pos.push(x0, y0, z0, x1, y1, z1, x0 + nx * sd, y0 - 0.04, z0 + nz * sd); const c = ca.clone().lerp(cb, t0); for (let q = 0; q < 3; q++) col.push(c.r, c.g, c.b); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); parts.push(g); } return mergeGeometries(parts); }
// planta de hojas anchas (tipo alocasia/banano pequeño)
function bigLeaf(colA, colB) { const parts = []; for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2 + rnd() * 0.5, h = 0.5 + rnd() * 0.5; const stem = new THREE.CylinderGeometry(0.025, 0.035, h, 5); stem.translate(0, h / 2, 0); stem.rotateZ(0.25); stem.rotateY(a); parts.push(colorize(stem, (v, c) => c.set(colB))); const lf = new THREE.SphereGeometry(0.35, 10, 6); lf.scale(0.55, 0.06, 1.1); lf.rotateX(-0.5); lf.translate(0, 0, 0.35); lf.rotateY(a); lf.translate(Math.sin(a) * 0.12, h + 0.02, Math.cos(a) * 0.12); parts.push(colorize(lf, (v, c) => c.set(colA).lerp(new THREE.Color(colB), 0.3 + 0.3 * Math.abs(v.x) / 0.2))); } return mergeGeometries(parts.map(g => g.index ? g.toNonIndexed() : g)); }
// roca con musgo en la parte de arriba
function mossRock(col, moss) { const g = blob(1, 1, 0.5, 10); g.scale(1.25, 0.8, 1); return colorize(g, (v, c) => { c.set(col).multiplyScalar(0.65 + 0.35 * smooth(-0.6, 0.7, v.y)); c.lerp(new THREE.Color(moss), smooth(0.15, 0.6, v.y + Math.sin(v.x * 7) * 0.12)); }); }
function rock(col) { const g = blob(1, 1, 0.45, 9); g.scale(1.3, 0.75, 1); return colorize(g, (v, c) => { c.set(col).multiplyScalar(0.7 + 0.35 * smooth(-0.6, 0.7, v.y)); }); }

function scatter(scene, geo, mat, list, opts = {}) {
  const cell = opts.cell ?? 160; const cells = new Map();
  for (const it of list) { const key = Math.floor(it.x / cell) + ',' + Math.floor(it.z / cell); if (!cells.has(key)) cells.set(key, []); cells.get(key).push(it); }
  for (const part of cells.values()) scatterOne(scene, geo, mat, part, opts);
}
function scatterOne(scene, geo, mat, list, opts = {}) {
  const im = new THREE.InstancedMesh(geo, mat, list.length); const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  list.forEach((it, i) => { e.set(it.tilt || 0, it.rot ?? rnd() * Math.PI * 2, 0); q.setFromEuler(e); m.compose(new V3(it.x, it.y, it.z), q, new V3(it.s, it.s * (it.sy || 1), it.s)); im.setMatrixAt(i, m); if (it.col) im.setColorAt(i, it.col); });
  im.castShadow = opts.cast ?? true; im.receiveShadow = true; if (opts.lite) im.userData.lite = true; im.computeBoundingSphere(); scene.add(im); return im;
}

// ---------- temas ----------
// modelos 3D (CC0, flo-bit) que reemplazan a los árboles hechos por código
export const NATURE_FOR = { leaf: ['common_tree_1', 'common_tree_2', 'common_tree_3'], leafLight: ['common_tree_2', 'common_tree_3'], autumn: ['common_tree_1_autumn', 'common_tree_2_autumn', 'pine_tree_1_autumn'], autumnRed: ['common_tree_3_autumn', 'pine_tree_2_autumn', 'pine_tree_3_autumn'], pine: ['pine_tree_1', 'pine_tree_2', 'pine_tree_3'], pineSnow: ['pine_tree_1_snow', 'pine_tree_2_snow', 'pine_tree_3_snow', 'common_tree_1_snow'], palm: ['palm_tree_1', 'palm_tree_2', 'palm_tree_3'], dead: ['dead_tree_1', 'dead_tree_2', 'dead_tree_3', 'common_tree_dead_1'], bush: ['bush_1', 'bush_2', 'bush_3', 'bush_4', 'bush_5', 'bush_berries_1'] };
export const THEMES = {
  park: { rock: 0x77705f, dirt: 0x8a6a45, sunElev: 34, sunAz: 150, turb: 2.2, ray: 1.3, mie: 0.003, fog: 0xcde4f2, grassA: 0x62c93c, grassB: 0x3fa52f, far: 0xa9c47a, edge: 0xb39463, trees: ['leaf', 'leaf', 'leaf', 'leafLight', 'cherry', 'pine'], env: 0.6, hemi: [0xd6ecff, 0x5a8a3a, 0.75], sun: 0xfff1d6, sunI: 3.3 },
  beach: { rock: 0xa08c68, dirt: 0xc9a978, sunElev: 7, sunAz: 205, turb: 7, ray: 2.6, mie: 0.012, fog: 0xf3c9a0, grassA: 0xe9d39c, grassB: 0xdcc07e, far: 0x8fb05a, edge: 0xe9d39c, trees: ['palm', 'palm', 'palm', 'palm', 'bush'], env: 0.55, hemi: [0xffd2b0, 0x7a6a40, 0.7], sun: 0xffb36b, sunI: 3.6, ocean: true },
  autumn: { rock: 0x80705c, dirt: 0x8a5a35, sunElev: 26, sunAz: 140, turb: 3, ray: 1.4, mie: 0.004, fog: 0xe8d9c4, grassA: 0x9bb04a, grassB: 0x6f8f3a, far: 0xb08a4a, edge: 0xa88456, trees: ['autumn', 'autumnRed', 'autumn', 'pine', 'leaf'], env: 0.6, hemi: [0xffe6c8, 0x6a5a2a, 0.7], sun: 0xffe0b0, sunI: 3.2 },
  inferno: { rock: 0x241a18, dirt: 0x3a1e14, sunElev: 4, sunAz: 140, turb: 10, ray: 4.5, mie: 0.03, fog: 0x8a3a26, grassA: 0x4a2e26, grassB: 0x33201a, far: 0x2a1612, edge: 0x4a2a20, trees: ['dead', 'dead', 'dead'], env: 0.45, hemi: [0xff8a5a, 0x2a1008, 0.7], sun: 0xff6a2a, sunI: 3.6, lava: true, lavaPools: true },
  volcano: { rock: 0x2e2522, dirt: 0x4a2a1a, sunElev: 9, sunAz: 120, turb: 9, ray: 3.5, mie: 0.02, fog: 0xb8775a, grassA: 0x6a4a3a, grassB: 0x4a3028, far: 0x3a2420, edge: 0x5a3a2a, trees: ['dead', 'dead', 'bush'], env: 0.5, hemi: [0xffb08a, 0x3a2018, 0.65], sun: 0xff9a5a, sunI: 3.4, lava: true },
  night: { rock: 0x3a3f4f, dirt: 0x3a3426, sunElev: -6, sunAz: 200, turb: 2, ray: 0.6, mie: 0.002, fog: 0x161a33, grassA: 0x2f5a3a, grassB: 0x24452f, far: 0x1d2a40, edge: 0x3a3a4a, trees: ['leaf', 'pine'], env: 0.4, hemi: [0x6a7ac0, 0x1a2030, 1.0], sun: 0xa9bcff, sunI: 1.8, night: true, lamps: true },
  twilight: { rock: 0x5a5068, dirt: 0x5a4a3a, sunElev: 2, sunAz: 230, turb: 6, ray: 4, mie: 0.01, fog: 0x8a6aa8, grassA: 0x4a8a5a, grassB: 0x3a6a4a, far: 0x5a4a7a, edge: 0x6a5a6a, trees: ['pine', 'leaf', 'cherry'], env: 0.5, hemi: [0xc0a0ff, 0x3a3050, 0.8], sun: 0xffa0c0, sunI: 2.4, lamps: true },
  rainbow: { rock: 0xb8a0d8, dirt: 0xd8b8e8, sunElev: 30, sunAz: 160, turb: 1.5, ray: 2.2, mie: 0.003, fog: 0xf0d6ff, grassA: 0xa6f0c6, grassB: 0x8fd9ff, far: 0xffc6e6, edge: 0xffd6f0, trees: ['candy', 'candy2', 'cherry', 'candy3'], env: 0.7, hemi: [0xffe0ff, 0x9ad0ff, 0.85], sun: 0xfff0ff, sunI: 3, rainbow: true },
  void: { space: true, deco: 'void', road: 'grid', pal: ['#1a0838', '#5b2bd6', '#c45bff', '#ffffff', '#c45bff', '#5b2bd6'], rail: [[3.2, 0.6, 4], [4, 4, 4]], neb: [0x8a2bff, 0x2b2bff, 0xff2b8a], bg: ['#000000', '#08021a', '#1a0838'] },
  space: { space: true, deco: 'classic', pal: ['#ff3b6b', '#ff8a00', '#ffd23f', '#2fe07a', '#39d0ff', '#6b5bff', '#c45bff'], rail: [[0.3, 2.4, 4], [4, 0.6, 2.6]], neb: [0x6b2bff, 0xff2b8a, 0x2b8aff], bg: ['#05020f', '#1a0838', '#3a0d4a'] },
  nebula: { space: true, deco: 'nebula', road: 'glass', pal: ['#ff4fd8', '#b44bff', '#5b6cff', '#19d3c5', '#5b6cff', '#b44bff'], rail: [[3.6, 0.5, 3.2], [0.3, 2.8, 3.4]], neb: [0xff2bb4, 0x7a2bff, 0x19c4d3], bg: ['#08010f', '#2a0838', '#4a0d4a'] },
  galaxy: { space: true, deco: 'belt', road: 'hex', pal: ['#ffd23f', '#ff8a00', '#ff3b30', '#ffd23f', '#ffffff'], rail: [[4, 2.6, 0.4], [4, 0.9, 0.3]], neb: [0xff8a1a, 0xffd23f, 0x2b6bff], bg: ['#020208', '#0a0a24', '#1a1040'] },
  orbit: { space: true, deco: 'orbit', road: 'metal', pal: ['#0a2a4a', '#103a66', '#39d0ff', '#103a66', '#0a2a4a'], rail: [[4, 1.6, 0.2], [0.3, 2.6, 4]], neb: [0x1a6bff, 0xff7a1a, 0x13c4b0], bg: ['#010409', '#06142a', '#0c2a44'], station: true },
  snow: { rock: 0x6d7584, dirt: 0x7d7a74, sunElev: 24, sunAz: 120, turb: 1.4, ray: 0.9, mie: 0.002, fog: 0xdbe7f6, grassA: 0xf3f7ff, grassB: 0xdfe8f7, far: 0xe9eff9, edge: 0xc9d4e6, trees: ['pineSnow', 'pineSnow', 'pineSnow', 'pine'], env: 0.7, hemi: [0xe0efff, 0xb9c8e0, 0.8], sun: 0xfff6ea, sunI: 3.0, snow: true }
};


// ---------- piezas compartidas por todas las pistas ----------
const inGap = (u, gaps) => (gaps || []).some(([a, b]) => u > a && u < b);
export function makeRibbon(scene, curve, a, b, y, vLen, mat, gaps) {
  const N = 1000, L = curve.getLength(); const pos = [], uv = [], idx = [];
  for (let i = 0; i <= N; i++) { const u = i / N; const p = curve.getPointAt(u % 1); const t = curve.getTangentAt(u % 1); const n = new V3(-t.z, 0, t.x).normalize(); pos.push(p.x + n.x * a, y, p.z + n.z * a, p.x + n.x * b, y, p.z + n.z * b); uv.push(0, u * L / vLen, 1, u * L / vLen); if (i < N && !inGap((i + 0.5) / N, gaps)) { const q = i * 2; idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  let ny = 0; const na = g.attributes.normal; for (let i = 0; i < na.count; i++) ny += na.getY(i); if (ny < 0) { for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; } g.setIndex(idx); g.computeVertexNormals(); }
  const m = new THREE.Mesh(g, mat); m.receiveShadow = true; scene.add(m); return m;
}
export function makeGantry(scene, curve, th) {
  const archTex = canvasTex(1024, 160, (g, W, H) => { g.fillStyle = '#0b0f17'; g.fillRect(0, 0, W, H); for (let x = 0; x < W; x += 32) { g.fillStyle = (x / 32) % 2 ? '#111' : '#eee'; g.fillRect(x, 0, 32, 14); g.fillStyle = (x / 32) % 2 ? '#eee' : '#111'; g.fillRect(x, H - 14, 32, 14); } g.font = '800 84px "Barlow Condensed", Arial Narrow'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ffb81c'; g.fillText('RUSH & RUN', W / 2, H / 2 + 4); });
  const arch = new THREE.Group(); const metalM = new THREE.MeshStandardMaterial({ color: 0x1c2230, metalness: 0.8, roughness: 0.35 }); const redM = new THREE.MeshPhysicalMaterial({ color: 0xd7261e, roughness: 0.3, clearcoat: 1 });
  for (const s of [-1, 1]) { const pil = new THREE.Mesh(new RoundedBoxGeometry(1.4, 11, 1.4, 3, 0.2), redM); pil.position.set(s * (ROAD_W / 2 + 2.6), 5.5, 0); arch.add(pil); }
  const archFace = new THREE.MeshStandardMaterial({ map: archTex, roughness: 0.4, emissiveMap: archTex, emissive: 0xffffff, emissiveIntensity: 0.35 });
  const beam = new THREE.Mesh(new RoundedBoxGeometry(ROAD_W + 7, 2.4, 1.2, 3, 0.2), [metalM, metalM, metalM, metalM, archFace, archFace]); beam.position.y = 11.4; arch.add(beam);
  const lightBox = new THREE.Mesh(new RoundedBoxGeometry(7, 1.6, 0.8, 3, 0.2), metalM); lightBox.position.set(0, 9.3, -0.4); arch.add(lightBox);
  const startLights = []; for (let i = 0; i < 4; i++) { const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.12, 0.02, 0.02), toneMapped: false }); const l = new THREE.Mesh(new THREE.CircleGeometry(0.5, 20), m); l.position.set(-2.4 + i * 1.6, 9.3, -0.81); l.rotation.y = Math.PI; arch.add(l); startLights.push(m); const l2 = l.clone(); l2.position.z = 0.01; l2.rotation.y = 0; arch.add(l2); }
  arch.traverse(o => { if (o.isMesh) { o.castShadow = true; o.userData.keep = true; } }); placeOnTrack(arch, curve, 0); scene.add(arch);

  return startLights;
}
// Rampas: turbo (naranja) o cometa (azul, para planear sobre huecos)
export function makeRamps(scene, curve, ramps) {
  const L = curve.getLength(); const out = [];
  const tex = (glide) => canvasTex(256, 512, (g, W, H) => { g.fillStyle = glide ? '#0a2a4a' : '#2a1206'; g.fillRect(0, 0, W, H); g.fillStyle = glide ? '#39d0ff' : '#ff8a00'; for (let y = H - 60; y > 0; y -= 110) { g.beginPath(); g.moveTo(20, y + 40); g.lineTo(W / 2, y - 30); g.lineTo(W - 20, y + 40); g.lineTo(W - 20, y + 75); g.lineTo(W / 2, y + 5); g.lineTo(20, y + 75); g.fill(); } g.fillStyle = 'rgba(255,255,255,.8)'; g.fillRect(0, 0, 10, H); g.fillRect(W - 10, 0, 10, H); });
  const mats = { true: null, false: null };
  for (const r of ramps) {
    const glide = !!r.glide; const len = glide ? 14 : 10, h = glide ? 2.2 : 1.5, w = ROAD_W - 1;
    if (!mats[glide]) { const t = tex(glide); mats[glide] = new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: 0.9, roughness: 0.4 }); }
    const geo = new THREE.BoxGeometry(w, h, len, 1, 1, 1); geo.translate(0, h / 2, len / 2); const pa = geo.attributes.position; for (let i = 0; i < pa.count; i++) if (pa.getY(i) > 0.01) pa.setY(i, h * pa.getZ(i) / len + 0.02); geo.computeVertexNormals();
    const plain = new THREE.MeshStandardMaterial({ color: 0x222831, roughness: 0.6, metalness: 0.4 }); const m = new THREE.Mesh(geo, [plain, plain, mats[glide], plain, plain, plain]);
    placeOnTrack(m, curve, r.u, 0); m.castShadow = true; m.receiveShadow = true; m.userData.keep = true; scene.add(m);
    out.push({ u: r.u, uEnd: (r.u + len / L) % 1, glide, h });
  }
  return out;
}

// ---------- agua con olas animadas, reflejo del cielo y destellos del sol ----------
export const WATER_T = { value: 0 };
export function waterMaterial({ color = 0x1690b8, opacity = 0.92, sky = 0x9fd6f0, scale = 1, ring = 0 } = {}) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.12, metalness: 0.1, transparent: true, opacity, depthWrite: false, envMapIntensity: 0.55 });
  m.onBeforeCompile = (sh) => { sh.uniforms.uT = WATER_T; sh.uniforms.uSky = { value: new THREE.Color(sky) }; sh.uniforms.uSc = { value: scale }; sh.uniforms.uRing = { value: ring };
    sh.vertexShader = 'varying vec3 vWPos; varying vec3 vLoc;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz; vLoc = transformed;');
    sh.fragmentShader = 'uniform float uT; uniform vec3 uSky; uniform float uSc; uniform float uRing; varying vec3 vWPos; varying vec3 vLoc;\n' + sh.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      vec2 wp = vWPos.xz * uSc; float t = uT; vec2 gw = vec2(0.0);
      gw += vec2(cos(wp.x * 0.08 + t * 1.1), cos(wp.y * 0.06 + t * 0.9)) * 0.32;
      gw += vec2(cos(wp.x * 0.21 - wp.y * 0.13 + t * 1.7), cos(wp.y * 0.19 + wp.x * 0.11 + t * 1.4)) * 0.17;
      gw += vec2(cos(wp.x * 0.57 + wp.y * 0.41 + t * 2.6), cos(wp.y * 0.49 - wp.x * 0.33 + t * 2.2)) * 0.08;
      vec3 nW = normalize(vec3(-gw.x, 1.0, -gw.y)); normal = normalize((viewMatrix * vec4(nW, 0.0)).xyz);`).replace('#include <opaque_fragment>', `float fr = pow(1.0 - max(dot(normal, normalize(vViewPosition)), 0.0), 3.0); outgoingLight *= vec3(0.62, 0.78, 0.9); outgoingLight = mix(outgoingLight, uSky * 0.9, fr * 0.42);
      // ondas de luz (cáusticas) que se mueven, destellos del sol y espuma en la orilla
      vec2 cw = vWPos.xz * uSc * 0.35; float ca = sin(cw.x * 1.7 + sin(cw.y * 1.3 + t * 0.9) * 1.6 + t * 1.2) * sin(cw.y * 1.9 + sin(cw.x * 1.1 - t * 0.7) * 1.4 - t);
      outgoingLight += vec3(0.55, 0.8, 0.9) * smoothstep(0.55, 0.95, ca) * 0.12 * (1.0 - fr);
      float sp = sin(vWPos.x * uSc * 2.3 + t * 3.1) * sin(vWPos.z * uSc * 2.9 - t * 2.7) * sin((vWPos.x + vWPos.z) * uSc * 1.7 + t * 1.9);
      outgoingLight += vec3(1.6, 1.5, 1.3) * smoothstep(0.82, 0.98, sp) * (0.35 + fr * 0.8);
      if (uRing > 0.0) { float rr = length(vLoc.xy) / uRing; outgoingLight = mix(outgoingLight * vec3(0.45, 0.62, 0.8), outgoingLight * 1.12 + vec3(0.02, 0.08, 0.06), smoothstep(0.35, 0.95, rr)); float fo = smoothstep(0.82, 0.98, rr) * (0.6 + 0.4 * sin(atan(vLoc.y, vLoc.x) * 18.0 + t * 2.0)); fo += smoothstep(0.9, 0.97, fract(rr * 3.0 - t * 0.25)) * smoothstep(0.55, 0.85, rr) * 0.35; outgoingLight = mix(outgoingLight, vec3(1.0), clamp(fo, 0.0, 0.9)); }
      #include <opaque_fragment>`); };
  m.customProgramCacheKey = () => 'agua' + scale + '_' + ring; return m;
}
function shoreFoam(m) { m.onBeforeCompile = (sh) => { sh.uniforms.uT = WATER_T; sh.vertexShader = 'varying vec3 vWP2;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvWP2 = (modelMatrix * vec4(transformed, 1.0)).xyz;');
  sh.fragmentShader = 'uniform float uT; varying vec3 vWP2;\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
    float dy = vWP2.y + 2.5; diffuseColor.rgb *= mix(0.68, 1.0, smoothstep(-0.3, 1.4, dy));
    float fl = 0.25 + 0.22 * sin(uT * 1.2 + vWP2.x * 0.05); float foam = smoothstep(0.45, 0.0, abs(dy - fl)); foam *= 0.55 + 0.45 * sin(vWP2.x * 0.35 + vWP2.z * 0.2 + uT * 2.3);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0), clamp(foam, 0.0, 1.0) * 0.9);`); }; m.customProgramCacheKey = () => 'espuma'; }
const LITE = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches; // celulares: versión liviana para no agotar la memoria
export function buildWorld(scene, renderer, opts = {}) {
  if ((THEMES[opts.theme] || {}).space) return buildSpace(scene, renderer, opts);
  // atardecer: sol bajo y dorado, cielo naranja, sombras largas (algunas pistas verdes)
  const th0 = THEMES[opts.theme || 'park']; const th = opts.sunset && !th0.night && !th0.snow && !th0.lava ? { ...th0, sunElev: 8, sunAz: (th0.sunAz + 40) % 360, turb: 6.5, ray: 2.8, mie: 0.012, fog: 0xf0c6a0, hemi: [0xffd2a8, 0x6a5030, th0.hemi[2] * 0.9], sun: 0xffa860, sunI: th0.sunI * 1.05, env: th0.env * 0.9 } : th0; const curve = opts.curve || trackCurve();
  const sun = new V3().setFromSphericalCoords(1, THREE.MathUtils.degToRad(90 - (opts.sunElev ?? th.sunElev)), THREE.MathUtils.degToRad(opts.sunAz ?? th.sunAz));
  const mkSky = () => { const s = new Sky(); s.scale.setScalar(6000); const u = s.material.uniforms; u.turbidity.value = th.turb; u.rayleigh.value = th.ray; u.mieCoefficient.value = th.mie; u.mieDirectionalG.value = 0.86; u.sunPosition.value.copy(sun); return s; };
  scene.add(mkSky()); const envScene = new THREE.Scene(); envScene.add(mkSky());
  // Con el reflejo del cielo, los metales (dorado, plata, cromo) se ven negros de noche, al atardecer y en algunos celulares:
  // se usa un estudio de luz neutro que siempre funciona, teñido con el tono del cielo de la pista.
  const pm = new THREE.PMREMGenerator(renderer);
  if (!opts.skyEnv) { const room = new RoomEnvironment(); room.add(new THREE.HemisphereLight(new THREE.Color(th.fog).lerp(new THREE.Color(0xffffff), 0.4), 0x6a6458, 3)); scene.environment = pm.fromScene(room, 0.03).texture; scene.environmentIntensity = Math.max(0.55, th.env * 0.85); }
  else { scene.environment = pm.fromScene(envScene).texture; scene.environmentIntensity = th.env; }
  scene.fog = new THREE.Fog(th.fog, 320, 1700);
  scene.add(new THREE.HemisphereLight(th.hemi[0], th.hemi[1], th.hemi[2] * 0.75));
  const ldir = th.night ? new V3().setFromSphericalCoords(1, THREE.MathUtils.degToRad(48), THREE.MathUtils.degToRad(140)) : sun;
  const sl = new THREE.DirectionalLight(th.sun, th.sunI * 1.15); sl.castShadow = true; sl.shadow.mapSize.set(2048, 2048);
  const sc = sl.shadow.camera; sc.left = -70; sc.right = 70; sc.top = 70; sc.bottom = -70; sc.near = 1; sc.far = 500; sl.shadow.bias = -0.0004; sl.shadow.normalBias = 0.04; sl.shadow.radius = 4;
  scene.add(sl, sl.target); if (opts.shadowSize) sl.shadow.mapSize.set(opts.shadowSize, opts.shadowSize);
  const aimSun = (focus) => { sl.target.position.copy(focus); sl.position.copy(focus).addScaledVector(ldir, 200); };

  // ---- pista ----
  const N = 1000; const L = curve.getLength();
  const ribbon = (a, b, y, vLen, mat) => makeRibbon(scene, curve, a, b, y, vLen, mat, opts.gaps);
  const asphalt = canvasTex(LITE ? 512 : 1024, LITE ? 512 : 1024, (g, w, h) => {
    // asfalto realista: base oscura, variación suave en manchas grandes, grano fino y desgaste por donde pasan las llantas
    g.fillStyle = th.snow ? '#5d626e' : '#45444c'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 60; i++) { const x = Math.random() * w, y = Math.random() * h, r = 60 + Math.random() * 180; const gr = g.createRadialGradient(x, y, 0, x, y, r); const lt = Math.random() < 0.5; gr.addColorStop(0, lt ? 'rgba(120,118,128,0.10)' : 'rgba(20,18,24,0.12)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); }
    for (const cx of [0.3, 0.7]) { const gr = g.createLinearGradient(w * (cx - 0.13), 0, w * (cx + 0.13), 0); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.5, 'rgba(8,6,12,0.22)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); }
    for (let i = 0; i < (LITE ? 65000 : 260000); i++) { const v = 40 + Math.random() * 70 | 0; g.fillStyle = `rgba(${v},${v - 2},${v + 6},${0.10 + Math.random() * 0.22})`; g.fillRect(Math.random() * w, Math.random() * h, 1, 1); }
    for (let i = 0; i < 9000; i++) { const v = 120 + Math.random() * 60 | 0; g.fillStyle = `rgba(${v},${v},${v + 6},${0.12 + Math.random() * 0.2})`; const s2 = 1 + Math.random() * 1.2; g.fillRect(Math.random() * w, Math.random() * h, s2, s2); }
    for (let i = 0; i < 26; i++) { const x = w * (Math.random() < 0.5 ? 0.3 : 0.7) + (Math.random() - 0.5) * 60; g.strokeStyle = `rgba(10,8,14,${0.08 + Math.random() * 0.1})`; g.lineWidth = 6 + Math.random() * 10; g.beginPath(); g.moveTo(x, Math.random() * h); g.lineTo(x + (Math.random() - 0.5) * 30, Math.random() * h); g.stroke(); }
    g.strokeStyle = 'rgba(25,22,30,0.30)'; g.lineWidth = 1.5; for (let i = 0; i < 10; i++) { g.beginPath(); let x = Math.random() * w, y = Math.random() * h; g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (Math.random() - 0.5) * 40; y += Math.random() * 30; g.lineTo(x, y); } g.stroke(); }
  });
  const roughTex = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#e4e4e4'; g.fillRect(0, 0, w, h); for (let i = 0; i < 3000; i++) { const v = 170 + Math.random() * 85 | 0; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); } }, null, false);
  const roadN = (() => { const S = 256, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'); const h = new Float32Array(S * S); for (let i = 0; i < S * S; i++) h[i] = Math.random(); const img = g.createImageData(S, S); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = y * S + x; const dx = h[y * S + ((x + 1) % S)] - h[y * S + ((x - 1 + S) % S)]; const dy = h[((y + 1) % S) * S + x] - h[((y - 1 + S) % S) * S + x]; const nx = -dx, ny = -dy, nz = 1.6, l = Math.hypot(nx, ny, nz); img.data[i * 4] = (nx / l * 0.5 + 0.5) * 255; img.data[i * 4 + 1] = (ny / l * 0.5 + 0.5) * 255; img.data[i * 4 + 2] = (nz / l * 0.5 + 0.5) * 255; img.data[i * 4 + 3] = 255; } g.putImageData(img, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(4, 4); return t; })();
  // modo aventura: sendero de tierra y piedras en vez de asfalto, sin elementos de carreras
  const PATH = !!opts.path; const PW = PATH ? 3.2 : ROAD_W / 2;
  if (PATH) { const dirt = canvasTex(512, 512, (g, w, h) => { const base = th.snow ? ['#d9dde6', '#c4cad6'] : th.lava ? ['#4a3a34', '#3a2c28'] : ['#9a7a52', '#8a6a44']; g.fillStyle = base[0]; g.fillRect(0, 0, w, h); for (let i = 0; i < 26000; i++) { g.fillStyle = Math.random() < 0.5 ? base[1] : 'rgba(255,255,255,0.08)'; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
      for (let i = 0; i < 160; i++) { const x = Math.random() * w, y = Math.random() * h, r = 3 + Math.random() * 9; const v = th.snow ? 200 + Math.random() * 40 | 0 : 120 + Math.random() * 60 | 0; g.fillStyle = `rgb(${v},${v - 8},${v - 18})`; g.beginPath(); g.ellipse(x, y, r, r * 0.7, Math.random() * 3, 0, Math.PI * 2); g.fill(); g.fillStyle = 'rgba(0,0,0,0.18)'; g.beginPath(); g.ellipse(x + 1.5, y + 2, r, r * 0.6, 0, 0, Math.PI * 2); g.fill(); } });
    ribbon(-PW, PW, 0.03, 10, new THREE.MeshStandardMaterial({ map: dirt, roughness: 0.95, normalMap: roadN, normalScale: new THREE.Vector2(0.9, 0.9) })); }
  else ribbon(-ROAD_W / 2, ROAD_W / 2, 0.03, 18, new THREE.MeshStandardMaterial({ map: asphalt, roughnessMap: roughTex, roughness: 0.9, normalMap: roadN, normalScale: new THREE.Vector2(0.35, 0.35) }));
  const curbTex = canvasTex(128, 256, (g, w, h) => { g.fillStyle = '#e8242c'; g.fillRect(0, 0, w, h / 2); g.fillStyle = '#fbfbfb'; g.fillRect(0, h / 2, w, h / 2); g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(0, 0, w * 0.12, h); g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(w * 0.88, 0, w * 0.12, h); });
  const curbM = new THREE.MeshPhysicalMaterial({ map: curbTex, roughness: 0.35, clearcoat: 0.7 });
  if (!PATH) { ribbon(ROAD_W / 2, ROAD_W / 2 + 1.9, 0.12, 3.8, curbM); ribbon(-ROAD_W / 2 - 1.9, -ROAD_W / 2, 0.12, 3.8, curbM); }
  const lineM = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 });
  if (!PATH) { ribbon(ROAD_W / 2 - 0.8, ROAD_W / 2 - 0.45, 0.05, 4, lineM); ribbon(-ROAD_W / 2 + 0.45, -ROAD_W / 2 + 0.8, 0.05, 4, lineM); }
  const edgeTex = canvasTex(64, 256, (g, w, h) => { const gr = g.createLinearGradient(0, 0, w, 0); const c = new THREE.Color(th.edge); const rgb = `${c.r * 255 | 0},${c.g * 255 | 0},${c.b * 255 | 0}`; gr.addColorStop(0, `rgba(${rgb},1)`); gr.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = gr; g.fillRect(0, 0, w, h); for (let i = 0; i < 800; i++) { g.fillStyle = `rgba(90,70,50,${Math.random() * 0.3})`; g.fillRect(Math.random() * w * 0.7, Math.random() * h, 2, 2); } });
  const edgeM = new THREE.MeshStandardMaterial({ map: edgeTex, transparent: true, roughness: 1, depthWrite: false });
  if (PATH) { const pc = new THREE.Color(th.snow ? 0xc4cad6 : th.lava ? 0x3a2c28 : 0x8a6a44); const pe = canvasTex(64, 64, (g, w, h) => { const gr = g.createLinearGradient(0, 0, w, 0); const rgb = `${pc.r * 255 | 0},${pc.g * 255 | 0},${pc.b * 255 | 0}`; gr.addColorStop(0, `rgba(${rgb},1)`); gr.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
    const peM = new THREE.MeshStandardMaterial({ map: pe, transparent: true, roughness: 1, depthWrite: false }); ribbon(PW, PW + 2.5, 0.07, 8, peM); ribbon(-PW - 2.5, -PW, 0.07, 8, peM); } else { ribbon(ROAD_W / 2 + 1.9, ROAD_W / 2 + 5, 0.07, 8, edgeM); ribbon(-ROAD_W / 2 - 1.9, -ROAD_W / 2 - 5, 0.07, 8, edgeM); }
  // marcas de derrape
  const skidM = new THREE.MeshBasicMaterial({ color: 0x15121a, transparent: true, opacity: 0.32, depthWrite: false });
  for (let s = 0; s < (PATH ? 0 : 14); s++) { const u0 = rnd(); const lat = (rnd() - 0.5) * ROAD_W * 0.6; const pts = []; for (let k = 0; k < 20; k++) { const u = u0 + k * 0.0009; const { p, n } = placeOnTrack(new THREE.Object3D(), curve, u); pts.push(p.clone().addScaledVector(n, lat + Math.sin(k * 0.2) * 1.2).setY(0.06)); } for (const off of [-0.65, 0.65]) { const c2 = new THREE.CatmullRomCurve3(pts.map(p => p.clone().add(new V3(off, 0, 0)))); const tg = new THREE.TubeGeometry(c2, 30, 0.14, 3); tg.scale(1, 0.05, 1); const m = new THREE.Mesh(tg, skidM); scene.add(m); } }
  // línea de salida
  if (!PATH) {
  const chk = canvasTex(256, 64, (g, w, h) => { const s = 16; for (let y = 0; y < h / s; y++) for (let x = 0; x < w / s; x++) { g.fillStyle = (x + y) % 2 ? '#111' : '#fff'; g.fillRect(x * s, y * s, s, s); } });
  const st = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_W, 4), new THREE.MeshStandardMaterial({ map: chk, roughness: 0.6 })); const sp0 = placeOnTrack(new THREE.Object3D(), curve, 0); st.position.copy(sp0.p).setY(0.07); st.rotation.set(0, Math.atan2(sp0.t.x, sp0.t.z), 0); st.rotateX(-Math.PI / 2); st.receiveShadow = true; scene.add(st); }

  // ---- terreno ----
  const samples = []; for (let i = 0; i < 500; i++) samples.push(curve.getPointAt(i / 500)); const minZ = Math.min(...samples.map(s => s.z));
  const dist = (x, z) => { let d = 1e9; for (const s of samples) { const dx = s.x - x, dz = s.z - z; const q = dx * dx + dz * dz; if (q < d) d = q; } return Math.sqrt(d); };
  const hAt = (x, z, d) => { let h = (fbm(x * 0.007 + 3, z * 0.007 + 7) * 80 - 24) * smooth(PATH ? PW + 5 : ROAD_W / 2 + 6, PATH ? 75 : 95, d); if (th.ocean) h -= 30 * smooth(minZ - 25, minZ - 90, z) * smooth(14, 34, d); const mtnMask = smooth(560, 1050, d) * (th.ocean ? smooth(minZ - 120, minZ + 80, z) : 1); h += mtnMask * (ridged(x * 0.0022 + 11, z * 0.0022 + 5) * (th.snow ? 420 : 360) + 20); return Math.max(h, th.ocean ? -14 : -0.2) - 0.15; };
  const T = 3200, S = 330; const tg = new THREE.PlaneGeometry(T, T, S, S); tg.rotateX(-Math.PI / 2); const pa = tg.attributes.position; const cols = [];
  const gA = C(th.grassA), gB = C(th.grassB), gF = C(th.far), tmp = new THREE.Color();
  for (let i = 0; i < pa.count; i++) { const x = pa.getX(i), z = pa.getZ(i); const d = dist(x, z); const h = hAt(x, z, d); pa.setY(i, h); tmp.copy(gA).lerp(gB, smooth(0.35, 0.7, fbm(x * 0.025, z * 0.025))); if (th.ocean) tmp.lerp(gF, smooth(40, 90, d) * smooth(minZ - 50, minZ, z)); else tmp.lerp(gF, smooth(22, 70, h) * 0.6); if (th.ocean && h < -1) tmp.lerp(C(0xd8c088), 1); cols.push(tmp.r, tmp.g, tmp.b); }
  tg.computeVertexNormals();
  { const nA = tg.attributes.normal; const rockC = C(th.rock ?? 0x7a7466), snowC = C(0xf4f7fc), dirtC = C(th.dirt ?? 0x8a6a45); const snowLine = th.snow ? 30 : th.lava || th.night ? 9999 : 150;
    for (let i = 0; i < pa.count; i++) { const x = pa.getX(i), y = pa.getY(i), z = pa.getZ(i), ny = nA.getY(i); tmp.setRGB(cols[i * 3], cols[i * 3 + 1], cols[i * 3 + 2]);
      const nz = fbm(x * 0.02, z * 0.02); if (!th.snow && y < 3 && nz > 0.62) tmp.lerp(dirtC, smooth(0.62, 0.72, nz) * 0.7);
      const steep = smooth(0.86, 0.6, ny), high = smooth(40, 120, y); tmp.lerp(rockC, Math.max(steep, high * 0.85));
      if (y > snowLine) tmp.lerp(snowC, smooth(snowLine, snowLine + 60, y) * smooth(0.45, 0.75, ny));
      tmp.multiplyScalar(0.82 + 0.18 * ny + (fbm(x * 0.08, z * 0.08) - 0.5) * 0.12); cols[i * 3] = tmp.r; cols[i * 3 + 1] = tmp.g; cols[i * 3 + 2] = tmp.b; } }
  tg.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  const grassTex = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#bdbdbd'; g.fillRect(0, 0, w, h); for (let i = 0; i < 40000; i++) { const v = 140 + Math.random() * 115 | 0; g.fillStyle = `rgba(${v},${v},${v},0.55)`; g.fillRect(Math.random() * w, Math.random() * h, 1.2, 2 + Math.random() * 5); } }, [220, 220]);
  const terrN = roadN.clone(); terrN.repeat.set(160, 160); terrN.needsUpdate = true; const terrain = new THREE.Mesh(tg, new THREE.MeshStandardMaterial({ vertexColors: true, map: grassTex, roughness: th.snow ? 0.6 : 0.95, normalMap: terrN, normalScale: new THREE.Vector2(0.8, 0.8) })); terrain.receiveShadow = true; terrain.name = 'terrain'; scene.add(terrain);
  // variación de color a gran escala (parches más claros/oscuros y secos) para que el pasto no se vea plano
  { const mac = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); for (let i = 0; i < 220; i++) { const x = Math.random() * w, y = Math.random() * h, r = 8 + Math.random() * 46, v = Math.random() < 0.5 ? 60 + Math.random() * 40 | 0 : 160 + Math.random() * 60 | 0; for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) { const gr = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r); gr.addColorStop(0, `rgba(${v},${v},${v},0.35)`); gr.addColorStop(1, `rgba(${v},${v},${v},0)`); g.fillStyle = gr; g.fillRect(x + dx - r, y + dy - r, r * 2, r * 2); } } });
    mac.wrapS = mac.wrapT = THREE.RepeatWrapping; const prevOBC = terrain.material.onBeforeCompile; const dry = new THREE.Color(th.snow ? 0xdfe6f0 : th.lava ? 0x5a3a2a : 0xb8b060);
    terrain.material.onBeforeCompile = (sh, r) => { prevOBC && prevOBC.call(terrain.material, sh, r); sh.uniforms.uMac = { value: mac }; sh.uniforms.uDry = { value: dry };
      sh.vertexShader = 'varying vec2 vMacUv;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vMacUv = position.xz;');
      sh.fragmentShader = 'uniform sampler2D uMac; uniform vec3 uDry; varying vec2 vMacUv;\n' + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
        float m1 = texture2D(uMac, vMacUv / 210.0).r, m2 = texture2D(uMac, vMacUv / 47.0 + 0.37).r, m3 = texture2D(uMac, vMacUv / 9.0 + 0.71).r;
        float mv = (m1 - 0.5) * 0.9 + (m2 - 0.5) * 0.5 + (m3 - 0.5) * 0.22; diffuseColor.rgb *= 1.0 + mv * 0.55; diffuseColor.rgb = mix(diffuseColor.rgb, uDry * (0.8 + m3 * 0.3), smoothstep(0.62, 0.8, m1) * 0.35);`); };
    terrain.material.customProgramCacheKey = () => 'terrain-mac'; terrain.material.needsUpdate = true; }
  if (th.ocean) shoreFoam(terrain.material);
  let waterN = null; if (th.ocean) { waterN = (() => { const S = 256, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'); const img = g.createImageData(S, S); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const a = Math.sin(x / S * Math.PI * 8 + Math.sin(y / S * Math.PI * 4) * 2), b = Math.cos(y / S * Math.PI * 6 + Math.sin(x / S * Math.PI * 2) * 3); const i = (y * S + x) * 4; img.data[i] = (a * 0.35 + 0.5) * 255; img.data[i + 1] = (b * 0.35 + 0.5) * 255; img.data[i + 2] = 255; img.data[i + 3] = 255; } g.putImageData(img, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(60, 60); return t; })();
    const w = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000), waterMaterial({ color: 0x1690b8, opacity: 0.93, sky: 0x9fd6f0 })); w.rotation.x = -Math.PI / 2; w.position.y = -2.5; w.userData.keep = true; scene.add(w); }

  // ---- vegetación ----
  const geos = { autumn: broadleaf(C(0xc2571a), C(0xffb340), 2), autumnRed: broadleaf(C(0x9a2a1a), C(0xff6a3d), 6), candy: broadleaf(C(0xff7ac8), C(0xffd6f0), 3), candy2: broadleaf(C(0x7ab8ff), C(0xd6ecff), 5), candy3: broadleaf(C(0xb38aff), C(0xffe08a), 7), dead: deadTree(), leaf: broadleaf(C(0x2f8a3a), C(0x7fd34e), 0), leafLight: broadleaf(C(0x4aa53a), C(0xb7e35a), 4), cherry: broadleaf(C(0xd9669a), C(0xffc2dc), 8), pine: pine(false), pineSnow: pine(true), palm: palm(), bush: bush(C(0x2f7f35), C(0x6cc24a)) };
  const wind = { value: 0 }; const sway = (m, amp) => { m.onBeforeCompile = (s) => { s.uniforms.uWind = wind; s.vertexShader = 'uniform float uWind;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
        vec3 ip = vec3(instanceMatrix[3][0], 0.0, instanceMatrix[3][2]);
      #else
        vec3 ip = vec3(0.0);
      #endif
      float hgt = max(0.0, position.y); float w = sin(uWind * 1.7 + ip.x * 0.05 + ip.z * 0.04) + 0.5 * sin(uWind * 3.1 + ip.z * 0.09);
      transformed.x += w * hgt * hgt * ${amp}; transformed.z += w * hgt * hgt * ${amp} * 0.6;`); }; m.customProgramCacheKey = () => 'sway' + amp; return m; };
  const vmat = sway(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }), '0.0016'); const vmatDS = sway(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide }), '0.06'); const rockMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }); const vmatPalm = sway(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide }), '0.0022');
  const lists = {}; Object.keys(geos).forEach(k => lists[k] = []);
  const natSel = {}; const natPick = (kind) => { if (!natSel[kind]) { const l = [...(NATURE_FOR[kind] || [])].filter(n => !opts.nature || opts.nature[n]); for (let i = l.length - 1; i > 0; i--) { const j = (rnd() * (i + 1)) | 0; [l[i], l[j]] = [l[j], l[i]]; } natSel[kind] = l.slice(0, opts.natVariety || 3); if (!natSel[kind].length) natSel[kind] = NATURE_FOR[kind] || []; } const L = natSel[kind]; return L[(rnd() * L.length) | 0]; }; // pocas variantes por tipo = muchas menos llamadas de dibujo
  let guard = 0, placed = 0; const modelLists = {};
  while (placed < (opts.treeCount ?? 650) && guard++ < 60000) {
    const TA = opts.treeArea; const x = TA ? TA[0] + (rnd() - 0.5) * TA[2] : (rnd() - 0.5) * 1700, z = TA ? TA[1] + (rnd() - 0.5) * TA[3] : (rnd() - 0.5) * 1500; const d = dist(x, z); if (d < (PATH ? PW + 11 : ROAD_W / 2 + 7)) continue; const h = hAt(x, z, d); if (th.ocean && h < -0.5) continue;
    const kind = th.trees[(rnd() * th.trees.length) | 0]; const s = (kind === 'bush' ? 0.9 : 1) * (0.85 + rnd() * 0.6) * (kind.startsWith('pine') ? 1.5 : kind === 'palm' ? 1.15 : 1.05);
    const nm = opts.nature && NATURE_FOR[kind] ? natPick(kind) : null;
    if (nm && opts.nature[nm]) { (modelLists[nm] ||= []).push({ x, y: h - 0.2, z, s: (kind === 'bush' ? 1.3 : 1.45) * (0.85 + rnd() * 0.6) }); placed++; continue; }
    lists[kind].push({ x, y: h - 0.1, z, s, tilt: kind === 'palm' ? 0 : (rnd() - 0.5) * 0.08 }); placed++;
  }
  // franja densa de árboles 3D junto a la pista (solo con modelos)
  if (opts.nature) { const kinds = th.trees.filter(k => NATURE_FOR[k]); const nBand = opts.treeCount ? Math.round(opts.treeCount * 0.55) : 380;
    for (let i = 0; i < nBand && kinds.length; i++) { const BU = opts.bandU; const u = BU ? BU[0] + rnd() * (BU[1] - BU[0]) : rnd(); const side = rnd() < 0.5 ? -1 : 1; const off = (PATH ? PW + 12 : ROAD_W / 2 + 9) + Math.pow(rnd(), 1.4) * (PATH ? 40 : 55); const { p, n } = placeOnTrack(new THREE.Object3D(), curve, u, 0); const pos = p.clone().addScaledVector(n, side * off); const d = dist(pos.x, pos.z); if (d < (PATH ? PW + 11 : ROAD_W / 2 + 7)) continue; const h = hAt(pos.x, pos.z, d); if (th.ocean && h < -0.5) continue;
      const kind = kinds[(rnd() * kinds.length) | 0]; const nm = natPick(kind); if (!opts.nature[nm]) continue; (modelLists[nm] ||= []).push({ x: pos.x, y: h - 0.2, z: pos.z, s: 1.3 + rnd() * 0.8 }); } }
  for (const k in lists) if (lists[k].length) scatter(scene, geos[k], k === 'palm' ? vmatPalm : vmat, lists[k]);
  for (const nm in modelLists) for (const part of opts.nature[nm]) { const mt = th.lava ? part.m.clone() : sway(part.m.clone(), '0.0045'); if (mt.color && !th.lava) { const hsl = {}; mt.color.getHSL(hsl); mt.color.setHSL(hsl.h, Math.min(1, hsl.s * 1.05), Math.min(0.6, hsl.l * 1.5 + 0.04)); } scatter(scene, part.g, mt, modelLists[nm], { cell: 600 }); }
  // pasto, flores, rocas al borde
  const tuftG = th.snow ? null : tuft(th.ocean ? C(0x6f8f3a) : C(0x2f7f2a), th.ocean ? C(0xc9d47a) : C(0x9be05a));
  const tufts = [], flowers = [], rocks = [], bushes = [];
  const flowerCols = [0xff5fa2, 0xffd23f, 0xffffff, 0x8b5cf6, 0xff7a1a].map(C);
  for (let i = 0; i < (opts.grass ?? 12000); i++) { const u = rnd(); const side = rnd() < 0.5 ? -1 : 1; const off = (PATH ? PW + 2 : ROAD_W / 2 + 3) + Math.pow(rnd(), 1.6) * 40; const { p, n } = placeOnTrack(new THREE.Object3D(), curve, u, side * off); const x = p.x + n.x * side * off * 0 , z = p.z; const pos = p.clone().addScaledVector(n, side * off); const d = dist(pos.x, pos.z); if (d < ROAD_W / 2 + 2.4) continue; const h = hAt(pos.x, pos.z, d); if (th.ocean && h < -0.5) continue;
    const r = rnd(); if (r < 0.75 && tuftG) tufts.push({ x: pos.x, y: h, z: pos.z, s: 0.8 + rnd() * 0.9 }); else if (r < 0.9 && !th.snow) flowers.push({ x: pos.x, y: h, z: pos.z, s: 0.8 + rnd() * 0.7, col: flowerCols[(rnd() * 5) | 0] }); else if (r < 0.95) rocks.push({ x: pos.x, y: h, z: pos.z, s: 0.4 + rnd() * 1.1, col: C(0xffffff) }); else bushes.push({ x: pos.x, y: h, z: pos.z, s: 0.6 + rnd() * 0.6 }); }
  if (tuftG && !th.lavaPools) scatter(scene, tuftG, vmatDS, tufts, { cast: false, lite: true });
  if (flowers.length && !th.lavaPools) scatter(scene, flower(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }), flowers, { cast: false, lite: true });
  scatter(scene, rock(th.snow ? 0x8a93a3 : 0x9a948a), rockMat, rocks);
  if (th.lavaPools) {} else if (!th.snow && opts.nature && opts.nature.bush_1) { const bl = {}; for (const b of bushes) { const nm = natPick('bush'); (bl[nm] ||= []).push({ ...b, s: b.s * 0.8 }); } for (const nm in bl) for (const part of opts.nature[nm] || []) { const mt = sway(part.m.clone(), '0.008'); if (mt.color) { const hsl = {}; mt.color.getHSL(hsl); mt.color.setHSL(hsl.h, hsl.s, Math.min(0.55, hsl.l * 1.5 + 0.04)); } scatter(scene, part.g, mt, bl[nm], { cell: 600 }); } }
  else if (!th.snow) scatter(scene, geos.bush, vmat, bushes);
  else scatter(scene, rock(0xf4f8ff), rockMat, bushes.map(b => ({ ...b, s: b.s * 1.4, sy: 0.5 })));

  // ---- franja de vegetación densa junto a la pista (helechos, plantas de hoja ancha, rocas con musgo) ----
  const AUT = /autumn/.test(opts.theme || '') || (th.trees || []).includes('autumn'); if (!th.lavaPools && !th.night && opts.belt !== false) { const ferns = [], leafs = [], mrocks = [], N = opts.belt ?? (LITE ? 900 : opts.grass != null && opts.grass < 4000 ? 2600 : 6500);
    const lush = !th.snow && !th.lava && !th.ocean; const rockMoss = th.snow ? 0xf4f8ff : AUT ? 0x9a8a3a : th.ocean ? 0xd8c890 : 0x5f9a3a;
    for (let i = 0; i < N; i++) { const BU = opts.bandU; const u = BU ? BU[0] + rnd() * (BU[1] - BU[0]) : rnd(); const side = rnd() < 0.5 ? -1 : 1; const off = (PATH ? PW + 6 : ROAD_W / 2 + 6.2) + Math.pow(rnd(), 2.2) * 14; const { p, n } = placeOnTrack(new THREE.Object3D(), curve, u, 0); const pos = p.clone().addScaledVector(n, side * off); const d = dist(pos.x, pos.z); if (d < (PATH ? PW + 1.6 : ROAD_W / 2 + 5.4)) continue; const h = hAt(pos.x, pos.z, d); if (th.ocean && h < -0.3) continue;
      const k = rnd(); if (lush && k < 0.5) ferns.push({ x: pos.x, y: h, z: pos.z, s: (1.4 + rnd() * 1.4) * (PATH ? 0.6 : 1), ry: rnd() * 6 }); else if (lush && k < 0.72) leafs.push({ x: pos.x, y: h, z: pos.z, s: (1.6 + rnd() * 1.6) * (PATH ? 0.55 : 1), ry: rnd() * 6 }); else if (k < (lush ? 0.86 : 0.35)) mrocks.push({ x: pos.x, y: h - 0.15, z: pos.z, s: 0.6 + rnd() * 1.6, ry: rnd() * 6 }); else if (k < 0.92 && !lush && !th.snow && !th.lava) ferns.push({ x: pos.x, y: h, z: pos.z, s: 0.8 + rnd() * 0.8, ry: rnd() * 6 }); }
    const vm = sway(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, side: THREE.DoubleSide }), '0.012');
    const fernA = AUT ? 0x8a8a2a : th.ocean ? 0x4f8f3a : 0x2f8a2f, fernB = AUT ? 0xd8a03a : th.ocean ? 0x9fd06a : 0x8ee05a;
    if (ferns.length) scatter(scene, fern(fernA, fernB), vm, ferns, { cast: false, lite: true });
    if (leafs.length) scatter(scene, bigLeaf(AUT ? 0xb85a1e : 0x3aa046, AUT ? 0x6a3a14 : 0x2a6a2a), vm, leafs, { cast: true });
    if (mrocks.length) scatter(scene, mossRock(th.snow ? 0x8a93a3 : th.lava ? 0x2e2522 : 0x8a847a, th.lava ? 0x5a2a1a : rockMoss), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 }), mrocks); }

  scene.userData.sunset = !!(opts.sunset && th !== th0);
  // ---- rayos de sol entre los árboles (luz volumétrica falsa: planos aditivos inclinados hacia el sol) ----
  if (!LITE && !th.night && !th.lava && !th.lavaPools && opts.rays !== false && (opts.sunElev ?? th.sunElev) > 3) { const rayTex = canvasTex(64, 256, (g, w, h) => { const gy = g.createLinearGradient(0, 0, 0, h); gy.addColorStop(0, 'rgba(255,255,255,0)'); gy.addColorStop(0.25, 'rgba(255,255,255,0.9)'); gy.addColorStop(0.7, 'rgba(255,255,255,0.5)'); gy.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gy; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'destination-in'; const gx = g.createLinearGradient(0, 0, w, 0); gx.addColorStop(0, 'rgba(0,0,0,0)'); gx.addColorStop(0.5, 'rgba(0,0,0,1)'); gx.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gx; g.fillRect(0, 0, w, h); });
    const warm = new THREE.Color(th.sun).lerp(new THREE.Color(0xffffff), opts.sunset ? 0.15 : 0.45); const rm = new THREE.MeshBasicMaterial({ map: rayTex, color: warm, transparent: true, opacity: opts.sunset ? 0.3 : 0.2, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
    const parts = []; const nR = opts.raysN ?? (opts.grass != null && opts.grass < 4000 ? 28 : 60); const up = new V3(0, 1, 0); const dir = ldir.clone().normalize(); const q = new THREE.Quaternion().setFromUnitVectors(up, dir);
    for (let i = 0; i < nR; i++) { const BU = opts.bandU; const u = BU ? BU[0] + rnd() * (BU[1] - BU[0]) : rnd(); const side = rnd() < 0.5 ? -1 : 1; const off = (PATH ? PW + 6 : ROAD_W / 2 + 9) + rnd() * 22; const { p, n } = placeOnTrack(new THREE.Object3D(), curve, u, 0); const pos = p.clone().addScaledVector(n, side * off); const d = dist(pos.x, pos.z); const h = hAt(pos.x, pos.z, d); const L = 22 + rnd() * 18, W = 3 + rnd() * 5;
      for (const rot of [0, Math.PI / 2]) { const g = new THREE.PlaneGeometry(W, L); g.translate(0, L / 2, 0); g.rotateY(rot + rnd() * 0.4); g.applyQuaternion(q); g.translate(pos.x, h, pos.z); parts.push(g); } }
    if (parts.length) { const rays = new THREE.Mesh(mergeGeometries(parts), rm); rays.renderOrder = 4; rays.frustumCulled = false; scene.add(rays); } }

  // ---- nubes pintadas ----
  let cloudG = null;
  if (!th.night) { const tint = opts.sunset ? [255, 196, 150] : th.ocean ? [255, 214, 186] : th.lava ? [200, 150, 140] : [255, 255, 255]; const shade = opts.sunset ? [214, 140, 150] : th.ocean ? [236, 186, 170] : th.lava ? [170, 120, 110] : [222, 230, 244];
    const cloudTex = [0, 1, 2].map(v => canvasTex(LITE ? 512 : 1024, LITE ? 256 : 512, (g, W, H) => { const R = (a, b) => a + Math.random() * (b - a);
      // cúmulo suave: capas de bocanadas difusas, base plana y sombreada, cima iluminada
      const puff = (x, y, r, col, a) => { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(${col},${a})`); gr.addColorStop(0.55, `rgba(${col},${a * 0.6})`); gr.addColorStop(1, `rgba(${col},0)`); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); };
      const base = H * 0.7; for (let k = 0; k < 70; k++) { const t = Math.random(), x = W * (0.12 + t * 0.76), env = Math.sin(t * Math.PI); const y = base - Math.random() * H * 0.42 * env, r = R(40, 120) * W / 1024 * (0.45 + env * 0.7); puff(x, Math.min(y, base - r * 0.35), r, shade, 0.55); }
      for (let k = 0; k < 90; k++) { const t = Math.random(), x = W * (0.14 + t * 0.72), env = Math.sin(t * Math.PI); const y = base - H * 0.08 - Math.random() * H * 0.45 * env, r = R(30, 95) * W / 1024 * (0.4 + env * 0.7); puff(x, Math.min(y, base - r * 0.5), r, tint, 0.5); }
      g.globalCompositeOperation = 'destination-in'; const fade = g.createLinearGradient(0, base - 10, 0, base + 40); fade.addColorStop(0, 'rgba(0,0,0,1)'); fade.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = fade; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'source-over'; }));
    cloudG = new THREE.Group(); scene.add(cloudG); for (let i = 0; i < 46; i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: cloudTex[i % 3], transparent: true, depthWrite: false, fog: false, opacity: 0.92 })); const a = rnd() * Math.PI * 2, R = 1000 + rnd() * 1200; sp.position.set(Math.cos(a) * R, 520 + rnd() * 380, Math.sin(a) * R); const s = 420 + rnd() * 460; sp.scale.set(s, s * 0.5, 1); cloudG.add(sp); }
    // capa baja de nubes cerca del horizonte para dar profundidad
    for (let i = 0; i < 18; i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: cloudTex[i % 3], transparent: true, depthWrite: false, fog: false, opacity: 0.7 })); const a = rnd() * Math.PI * 2, R = 2100 + rnd() * 500; sp.position.set(Math.cos(a) * R, 170 + rnd() * 120, Math.sin(a) * R); const s = 700 + rnd() * 500; sp.scale.set(s, s * 0.3, 1); cloudG.add(sp); } }

  // ---- barreras, llantas y vallas ----
  const tireG = new THREE.TorusGeometry(0.55, 0.26, 12, 24); tireG.rotateX(Math.PI / 2);
  const tires = []; const tireCols = [C(0xe8242c), C(0xfbfbfb), C(0x222226)];
  for (const [u0, u1, side] of PATH ? [] : opts.tireWalls ?? [[0.1, 0.16, 1], [0.3, 0.37, -1], [0.55, 0.6, 1], [0.78, 0.84, -1], [0.92, 0.97, 1]]) for (let u = u0; u < u1; u += 0.0028) { const o = new THREE.Object3D(); placeOnTrack(o, curve, u, side * (ROAD_W / 2 + 4.2)); const p = o.position; for (let k = 0; k < 3; k++) tires.push({ x: p.x, y: 0.26 + k * 0.5, z: p.z, s: 1, rot: 0, col: tireCols[(Math.round(u / 0.0028) + k) % 3] }); }
  scatter(scene, tireG, new THREE.MeshStandardMaterial({ roughness: 0.7, color: 0xffffff }), tires);
  const ads = ['RUSH & RUN', 'VOLT ENERGY', 'APEX OIL', 'NITRO EXPRESS', 'DRACO MOTORS', 'TURBO FUEL'];
  const adCols = [['#0b0f17', '#ffb81c'], ['#d7261e', '#fff'], ['#10161f', '#fff'], ['#ffb81c', '#0b0f17'], ['#1a3a8a', '#fff'], ['#f2f2f2', '#d7261e']];
  (PATH ? [] : opts.ads ?? [0.045, 0.13, 0.25, 0.47, 0.62, 0.88, 0.955]).forEach((u, i) => { const side = i % 2 ? -1 : 1; const [bg, fg] = adCols[i % 6]; const tx = canvasTex(1024, 192, (g, w, h) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = fg; g.font = '800 96px "Barlow Condensed", Arial Narrow, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(ads[i % 6], w / 2, h / 2 + 6); });
    const board = new THREE.Mesh(new RoundedBoxGeometry(14, 2.6, 0.4, 3, 0.15), new THREE.MeshPhysicalMaterial({ map: tx, roughness: 0.4, clearcoat: 0.6, emissiveMap: th.night || th.lamps ? tx : null, emissive: th.night || th.lamps ? 0xffffff : 0x000000, emissiveIntensity: th.night ? 1.2 : 0.4 })); const bo = new THREE.Object3D(); const { t } = placeOnTrack(bo, curve, u, side * (ROAD_W / 2 + 7.5)); board.position.copy(bo.position).setY(2.2); board.rotation.y = Math.atan2(t.x, t.z) + Math.PI / 2 * side; board.castShadow = true; scene.add(board);
    for (const s of [-1, 1]) { const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 1.4, 8), new THREE.MeshStandardMaterial({ color: 0x777, metalness: 0.8, roughness: 0.3 })); leg.position.copy(board.position).addScaledVector(t, s * 6).setY(0.6); scene.add(leg); } });

  // ---- extras por tema ----
  if (th.lamps) {
    const poleM = new THREE.MeshStandardMaterial({ color: 0x2a2d3a, metalness: 0.8, roughness: 0.4 }); const bulb = glow(5, 3.6, 2.0);
    const haloT = canvasTex(128, 128, (g) => { const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,220,160,0.9)'); gr.addColorStop(1, 'rgba(255,200,120,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); });
    const haloM = new THREE.SpriteMaterial({ map: haloT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    for (let u = 0, i = 0; u < 1; u += 0.022, i++) { const side = i % 2 ? 1 : -1; const o = new THREE.Object3D(); const { t } = placeOnTrack(o, curve, u, side * (ROAD_W / 2 + 3)); const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, 7, 8), poleM); pole.position.copy(o.position).setY(3.5); scene.add(pole); const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 2, 6), poleM); arm.rotation.z = Math.PI / 2; const nn = new V3(-t.z, 0, t.x).multiplyScalar(-side); arm.position.copy(o.position).addScaledVector(nn, 1).setY(7); arm.rotation.y = Math.atan2(nn.x, nn.z) + Math.PI / 2; scene.add(arm); const b = new THREE.Mesh(new THREE.SphereGeometry(0.35, 16, 12), bulb); b.position.copy(o.position).addScaledVector(nn, 2).setY(6.8); scene.add(b); const h = new THREE.Sprite(haloM); h.position.copy(b.position); h.scale.set(5, 5, 1); scene.add(h); }
  }
  if (th.night) {
    const g = new THREE.BufferGeometry(); const pos = []; for (let i = 0; i < 2500; i++) { const v = new V3().randomDirection(); v.y = Math.abs(v.y) * 0.9 + 0.08; v.normalize().multiplyScalar(2500); pos.push(v.x, v.y, v.z); } g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    scene.add(new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: 4, sizeAttenuation: true, fog: false, toneMapped: false })));
    const moon = new THREE.Mesh(new THREE.SphereGeometry(60, 32, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 2.2, 2.4), fog: false, toneMapped: false })); moon.position.copy(ldir).multiplyScalar(1800); scene.add(moon);
    for (let i = 0; i < 26; i++) { const a = i / 26 * Math.PI * 2; const R = 850 + rnd() * 250; const hgt = 60 + rnd() * 160; const tower = new THREE.Mesh(new THREE.BoxGeometry(30 + rnd() * 20, hgt, 30 + rnd() * 20), new THREE.MeshStandardMaterial({ color: 0x1e2236, roughness: 0.8, emissive: [0xff3d7f, 0x19d3c5, 0xffd23f, 0x8b5cf6][i % 4], emissiveIntensity: 0.08 })); tower.position.set(Math.cos(a) * R, hgt / 2, Math.sin(a) * R); scene.add(tower); const neon = new THREE.Mesh(new THREE.BoxGeometry(tower.geometry.parameters.width + 0.5, 1.2, tower.geometry.parameters.depth + 0.5), glow(...[[4, 0.8, 2], [0.4, 3.5, 3.2], [4, 3, 0.6], [2.2, 1, 4]][i % 4])); neon.position.copy(tower.position).setY(hgt * (0.55 + rnd() * 0.4)); scene.add(neon); }
  }
  if (th.lavaPools) { // charcos y ríos de lava a los lados de la pista
    const lavaM = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.9, 0.5, 0.08), toneMapped: false }); const crustM = new THREE.MeshStandardMaterial({ color: 0x1a100c, roughness: 1 });
    for (let i = 0; i < 70; i++) { const o = new THREE.Object3D(); const side = i % 2 ? 1 : -1; const lat = ROAD_W / 2 + 5 + rnd() * 9; placeOnTrack(o, curve, i / 70 + rnd() * 0.006, side * lat); const r = 4 + rnd() * 6;
      const pool = new THREE.Mesh(new THREE.CircleGeometry(r, 28), lavaM); pool.rotation.x = -Math.PI / 2; pool.scale.set(1, 0.55 + rnd() * 0.6, 1); pool.rotation.z = rnd() * 3; pool.position.copy(o.position).setY(Math.max(hAt(o.position.x, o.position.z, lat), hAt(o.position.x, o.position.z, lat + r)) + 0.7); scene.add(pool);
      const rim = new THREE.Mesh(new THREE.RingGeometry(r, r + 1.2, 28), crustM); rim.rotation.copy(pool.rotation); rim.scale.copy(pool.scale); rim.position.copy(pool.position).setY(pool.position.y + 0.02); scene.add(rim); }
  }
  if (th.lava) {
    const vol = new THREE.Mesh(new THREE.CylinderGeometry(40, 210, 260, 48, 6, true), new THREE.MeshStandardMaterial({ color: 0x3a2420, roughness: 1 })); vol.position.set(60, 110, 1250); scene.add(vol);
    const crater = new THREE.Mesh(new THREE.CircleGeometry(40, 32), glow(6, 1.6, 0.2)); crater.rotation.x = -Math.PI / 2; crater.position.set(60, 239, 1250); scene.add(crater);
    for (let k = 0; k < 7; k++) { const fl = new THREE.Mesh(new THREE.CylinderGeometry(3, 7, 160, 8), glow(5, 1.2, 0.15)); fl.position.set(60 + Math.cos(k) * 70, 150, 1250 + Math.sin(k) * 40 - 60); fl.rotation.z = Math.cos(k) * 0.5; fl.rotation.x = -0.35; scene.add(fl); }
    const smokeT = canvasTex(128, 128, (g) => { const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(70,60,60,0.8)'); gr.addColorStop(1, 'rgba(70,60,60,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); });
    for (let k = 0; k < 14; k++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeT, transparent: true, depthWrite: false, fog: false })); s.position.set(60 + (rnd() - 0.5) * 60, 260 + k * 22, 1250 + (rnd() - 0.5) * 40); s.scale.setScalar(80 + k * 12); scene.add(s); }
    for (let i = 0; i < 40; i++) { const o = new THREE.Object3D(); const side = rnd() < 0.5 ? -1 : 1; placeOnTrack(o, curve, rnd(), side * (ROAD_W / 2 + 8 + rnd() * 20)); const crack = new THREE.Mesh(new THREE.PlaneGeometry(0.6 + rnd(), 5 + rnd() * 8), glow(5, 1.4, 0.2)); crack.rotation.x = -Math.PI / 2; crack.rotation.z = rnd() * 3; crack.position.copy(o.position).setY(hAt(o.position.x, o.position.z, dist(o.position.x, o.position.z)) + 0.12); scene.add(crack); }
  }
  if (th.rainbow) {
    const cols = [[4, 0.6, 0.8], [4, 2, 0.4], [4, 3.6, 0.6], [0.8, 3.4, 1], [0.6, 1.8, 4], [2.2, 0.8, 4]];
    cols.forEach((c, i) => { const arc = new THREE.Mesh(new THREE.TorusGeometry(420 - i * 14, 7, 12, 120, Math.PI), new THREE.MeshBasicMaterial({ color: new THREE.Color(...c).multiplyScalar(0.45), transparent: true, opacity: 0.75, fog: false, toneMapped: false })); arc.position.set(20, -20, 650); scene.add(arc); });
  }

  // ---- flechas en las curvas ----
  { const chevT = (dir) => canvasTex(512, 128, (g, W, H) => { g.fillStyle = '#1b1035'; g.fillRect(0, 0, W, H); g.fillStyle = '#ffd23f'; for (let x = -20; x < W; x += 110) { g.beginPath(); if (dir > 0) { g.moveTo(x, 14); g.lineTo(x + 50, 14); g.lineTo(x + 90, 64); g.lineTo(x + 50, 114); g.lineTo(x, 114); g.lineTo(x + 40, 64); } else { g.moveTo(x + 90, 14); g.lineTo(x + 40, 14); g.lineTo(x, 64); g.lineTo(x + 40, 114); g.lineTo(x + 90, 114); g.lineTo(x + 50, 64); } g.fill(); } g.strokeStyle = '#ff3d7f'; g.lineWidth = 10; g.strokeRect(5, 5, W - 10, H - 10); });
    const mats = { 1: new THREE.MeshStandardMaterial({ map: chevT(1), roughness: 0.5, emissiveMap: chevT(1), emissive: 0xffffff, emissiveIntensity: th.night || th.lamps ? 0.8 : 0.15 }), [-1]: new THREE.MeshStandardMaterial({ map: chevT(-1), roughness: 0.5, emissiveMap: chevT(-1), emissive: 0xffffff, emissiveIntensity: th.night || th.lamps ? 0.8 : 0.15 }) };
    const legM = new THREE.MeshStandardMaterial({ color: 0x555a66, metalness: 0.7, roughness: 0.4 }); const boardG = new THREE.BoxGeometry(6, 1.5, 0.25); const legG = new THREE.CylinderGeometry(0.12, 0.12, 1.4, 6);
    const NS = PATH ? 0 : 600; let lastU = -1;
    for (let i = 0; i < NS; i++) { const u = i / NS; const a = curve.getTangentAt(u), b = curve.getTangentAt((u + 0.02) % 1); const turn = a.x * b.z - a.z * b.x; if (Math.abs(turn) < 0.16 || u - lastU < 0.012) continue; lastU = u;
      const outer = turn > 0 ? 1 : -1; const o = new THREE.Object3D(); const { t } = placeOnTrack(o, curve, (u + 0.012) % 1, outer * (ROAD_W / 2 + 4.5));
      const board = new THREE.Mesh(boardG, mats[outer > 0 ? -1 : 1]); board.position.copy(o.position).setY(1.9); board.rotation.y = Math.atan2(t.x, t.z) + Math.PI / 2 * outer + Math.PI / 2 * (outer > 0 ? 1 : -1) + Math.PI / 2; board.castShadow = true; scene.add(board);
      for (const s of [-1.8, 1.8]) { const leg = new THREE.Mesh(legG, legM); leg.position.copy(board.position).addScaledVector(t, s).setY(0.7); scene.add(leg); } }
  }
  // ---- globos aerostáticos ----
  if (!th.night && !th.lava && !th.snow) {
    const stripes = [['#ff3d7f', '#ffd23f'], ['#19d3c5', '#ffffff'], ['#8b5cf6', '#ffd23f'], ['#ff7a1a', '#ffffff'], ['#2fbf71', '#ffd23f']].map(([a, b]) => new THREE.MeshStandardMaterial({ roughness: 0.6, map: canvasTex(256, 64, (g, W, H) => { for (let x = 0; x < W; x += 32) { g.fillStyle = (x / 32) % 2 ? a : b; g.fillRect(x, 0, 32, H); } }) }));
    const basketM = new THREE.MeshStandardMaterial({ color: 0x8a5a2a, roughness: 0.9 }); const env = new THREE.SphereGeometry(7, 20, 14); env.scale(1, 1.15, 1); const bask = new THREE.BoxGeometry(2.4, 1.8, 2.4);
    for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2 + rnd(); const R = 300 + rnd() * 600; const x = Math.cos(a) * R, z = Math.sin(a) * R, y = 70 + rnd() * 90;
      const e = new THREE.Mesh(env, stripes[i % 5]); e.position.set(x, y, z); e.rotation.y = rnd() * 3; scene.add(e); const b = new THREE.Mesh(bask, basketM); b.position.set(x, y - 11, z); scene.add(b); }
  }

  // ---- puentes de patrocinio y banderas a cuadros ----
  { const trussM = new THREE.MeshStandardMaterial({ color: 0x2a2f3a, metalness: 0.85, roughness: 0.35 }); const half = ROAD_W / 2 + 3.5;
    const bridgeTx = ['RUSH & RUN GRAND PRIX', 'VOLT ENERGY', 'APEX OIL'].map((t, i) => canvasTex(1024, 128, (g, W, H) => { g.fillStyle = ['#0b0f17', '#d7261e', '#10161f'][i]; g.fillRect(0, 0, W, H); g.fillStyle = ['#ffb81c', '#ffffff', '#ffb81c'][i]; g.font = '800 78px "Barlow Condensed", Arial Narrow'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, W / 2, H / 2 + 4); g.fillStyle = 'rgba(255,255,255,.85)'; g.fillRect(0, 0, W, 6); g.fillRect(0, H - 6, W, 6); }));
    const bMats = bridgeTx.map(t => new THREE.MeshStandardMaterial({ map: t, roughness: 0.5, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: th.night || th.lamps ? 0.9 : 0.12 }));
    (PATH ? [] : opts.banners ?? [0.2, 0.45, 0.72]).forEach((u, bi) => { const o = new THREE.Object3D(); const { p, n, t } = placeOnTrack(o, curve, u); const yaw = Math.atan2(t.x, t.z);
      for (const s of [-1, 1]) { const P = p.clone().addScaledVector(n, s * half); for (const dz of [-0.6, 0.6]) for (const dx of [-0.6, 0.6]) { const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 9, 0.18), trussM); post.position.copy(P).addScaledVector(t, dz).addScaledVector(n, dx).setY(4.5); post.castShadow = true; scene.add(post); }
        for (let y = 1; y < 9; y += 1.5) { const r = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 1.3), trussM); r.position.copy(P).setY(y); r.rotation.y = yaw; scene.add(r); } }
      const beam = new THREE.Mesh(new THREE.BoxGeometry(half * 2 + 1.6, 1.6, 0.5), bMats[bi % 3]); beam.position.copy(p).setY(9); beam.rotation.y = yaw + Math.PI / 2; beam.castShadow = true; scene.add(beam);
      const top = new THREE.Mesh(new THREE.BoxGeometry(half * 2 + 1.6, 0.25, 1.4), trussM); top.position.copy(p).setY(9.95); top.rotation.y = yaw + Math.PI / 2; scene.add(top); });
    const flagT = canvasTex(128, 96, (g) => { const s = 16; for (let y = 0; y < 6; y++) for (let x = 0; x < 8; x++) { g.fillStyle = (x + y) % 2 ? '#111' : '#f4f4f4'; g.fillRect(x * s, y * s, s, s); } });
    const flagM = new THREE.MeshStandardMaterial({ map: flagT, side: THREE.DoubleSide, roughness: 0.7 }); const flagG = new THREE.PlaneGeometry(2.2, 1.5, 8, 2); { const fp = flagG.attributes.position; for (let i = 0; i < fp.count; i++) fp.setZ(i, Math.sin((fp.getX(i) + 1.1) * 2.6) * 0.18 * (fp.getX(i) + 1.1)); flagG.computeVertexNormals(); }
    const poleG = new THREE.CylinderGeometry(0.06, 0.06, 5, 6);
    for (let i = 0; i < (PATH ? 0 : 18); i++) { const u = (i + 0.5) / 18; const side = i % 2 ? 1 : -1; const o = new THREE.Object3D(); const { t } = placeOnTrack(o, curve, u, side * (ROAD_W / 2 + 3.2)); const pole = new THREE.Mesh(poleG, trussM); pole.position.copy(o.position).setY(2.5); scene.add(pole); const fl = new THREE.Mesh(flagG, flagM); fl.position.copy(o.position).addScaledVector(t, -1.1).setY(4.2); fl.rotation.y = Math.atan2(t.x, t.z) + Math.PI / 2; fl.castShadow = true; scene.add(fl); }
  }

  // ---- pórtico de salida con semáforo y rampas ----
  const startLights = PATH ? null : makeGantry(scene, curve, th);
  const ramps = makeRamps(scene, curve, opts.ramps || []);

  // ---- nieve cayendo ----
  if (th.snow) { const g = new THREE.BufferGeometry(); const pos = []; for (let i = 0; i < 6000; i++) pos.push((rnd() - 0.5) * 300, rnd() * 60, (rnd() - 0.5) * 300); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); const flake = canvasTex(32, 32, (c) => { const gr = c.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = gr; c.fillRect(0, 0, 32, 32); }); const pts = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.35, map: flake, transparent: true, depthWrite: false })); scene.add(pts); scene.userData.snow = pts; }

  if (!th.night && (opts.sunElev ?? th.sunElev) > 3) { const flareT = (r0, inner) => canvasTex(128, 128, (g) => { const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, `rgba(255,248,230,${inner})`); gr.addColorStop(r0, 'rgba(255,220,170,0.25)'); gr.addColorStop(1, 'rgba(255,200,150,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); });
    // (el Lensflare de three.js dibujaba un cuadro negro con el postproceso: se usa un halo simple)
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: flareT(0.25, 1), color: new THREE.Color(1.2, 1.1, 0.95), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false })); halo.position.copy(sun).multiplyScalar(2500); halo.scale.setScalar(900); halo.renderOrder = -1; scene.add(halo); }
  mergeStatic(scene);
  let tt = 0; const update = (dt) => { tt += dt; wind.value = tt; WATER_T.value = tt; if (cloudG) cloudG.rotation.y += dt * 0.006; if (waterN) { waterN.offset.x += dt * 0.012; waterN.offset.y += dt * 0.007; } };
  return { curve, aimSun, sun, hAt, dist, th, light: sl, startLights, ramps, update };
}

// ---------- objetos en pista ----------
export function pawCoins(scene, curve, u0, n, lat, step = 0.0035) {
  const tex = canvasTex(256, 256, (g) => { const gr = g.createRadialGradient(110, 100, 10, 128, 128, 128); gr.addColorStop(0, '#fff3b0'); gr.addColorStop(0.6, '#ffc93c'); gr.addColorStop(1, '#d48a00'); g.fillStyle = gr; g.fillRect(0, 0, 256, 256); g.fillStyle = '#c27a00'; g.beginPath(); g.ellipse(128, 160, 48, 40, 0, 0, 7); g.fill(); for (const [x, y] of [[66, 106], [102, 66], [154, 66], [190, 106]]) { g.beginPath(); g.ellipse(x, y, 20, 26, 0, 0, 7); g.fill(); } });
  const faceM = new THREE.MeshStandardMaterial({ map: tex, metalness: 0.85, roughness: 0.25, emissive: 0x6a4200, emissiveIntensity: 0.6 });
  const rimM = new THREE.MeshStandardMaterial({ color: 0xffc94a, metalness: 1, roughness: 0.2, emissive: 0x4a3000 });
  for (let i = 0; i < n; i++) { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.16, 40), [rimM, faceM, faceM]); placeOnTrack(m, curve, u0 + i * step, lat); m.position.y = 1.2; m.rotation.x = Math.PI / 2; m.rotation.z = 0.4 + i * 0.5; m.castShadow = true; scene.add(m); }
}
export function itemBoxes(scene, curve, u, n = 4, fake = -1) {
  const mk = (cols, ch) => canvasTex(256, 256, (g, w, h) => { const gr = g.createLinearGradient(0, 0, w, h); cols.forEach((c, i) => gr.addColorStop(i / (cols.length - 1), c)); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(255,255,255,0.95)'; g.font = '800 190px "Barlow Condensed", Arial Narrow, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(ch, w / 2, h / 2 + 12); });
  const good = mk(['#ff3d7f', '#ffc93c', '#19d3c5', '#8b5cf6'], '?'); const bad = mk(['#ff2a2a', '#7a0018'], '?');
  const glowT = canvasTex(128, 128, (g) => { const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); });
  for (let i = 0; i < n; i++) { const g = new THREE.Group(); placeOnTrack(g, curve, u, (i - (n - 1) / 2) * 3.4); g.position.y = 1.7; const isFake = i === fake;
    const shell = new THREE.Mesh(new RoundedBoxGeometry(1.7, 1.7, 1.7, 5, 0.25), new THREE.MeshPhysicalMaterial({ color: isFake ? 0xffb0b0 : 0xffffff, transparent: true, opacity: 0.4, roughness: 0.02, clearcoat: 1, iridescence: 1, iridescenceIOR: 1.35, envMapIntensity: 2.5, depthWrite: false }));
    const core = new THREE.Mesh(new RoundedBoxGeometry(1.15, 1.15, 1.15, 4, 0.18), new THREE.MeshBasicMaterial({ map: isFake ? bad : good, toneMapped: false, color: new THREE.Color(1.5, 1.5, 1.5) }));
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowT, color: isFake ? 0xff4040 : 0xfff0c0, transparent: true, opacity: 0.55, depthWrite: false })); halo.scale.set(4.2, 4.2, 1);
    const inner = new THREE.Group(); inner.add(core, shell); inner.rotation.set(0.5, i * 0.7, 0.6); g.add(halo, inner); scene.add(g); }
}
export function boostPad(scene, curve, u, lat = 0) {
  const tex = canvasTex(256, 256, (g, w, h) => { g.clearRect(0, 0, w, h); for (let k = 0; k < 3; k++) { const y = 200 - k * 75; g.fillStyle = k % 2 ? '#ffd23f' : '#ff7a1a'; g.beginPath(); g.moveTo(20, y); g.lineTo(128, y - 70); g.lineTo(236, y); g.lineTo(236, y + 34); g.lineTo(128, y - 36); g.lineTo(20, y + 34); g.fill(); } });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(5, 6), new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false, color: new THREE.Color(2.2, 2.2, 2.2) }));
  const { p, t } = placeOnTrack(new THREE.Object3D(), curve, u, lat); m.position.copy(p).setY(0.08); m.rotation.set(0, Math.atan2(t.x, t.z), 0); m.rotateX(-Math.PI / 2); m.rotateZ(Math.PI); scene.add(m);
}

// ---------- pistas espaciales ----------
function buildSpace(scene, renderer, opts) {
  const th = THEMES[opts.theme]; const curve = opts.curve || trackCurve(); const L = curve.getLength(); const gaps = opts.gaps || [];
  // fondo, luz y reflejos
  const bg = canvasTex(64, 512, (g, W, H) => { const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, th.bg[0]); gr.addColorStop(0.55, th.bg[1]); gr.addColorStop(1, th.bg[2]); g.fillStyle = gr; g.fillRect(0, 0, W, H); });
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(4000, 32, 16), new THREE.MeshBasicMaterial({ map: bg, side: THREE.BackSide, fog: false })));
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.5;
  scene.add(new THREE.HemisphereLight(0xb8a8ff, 0x140a2a, 1.1));
  const sl = new THREE.DirectionalLight(0xffffff, 2.4); sl.castShadow = true; sl.shadow.mapSize.set(opts.shadowSize || 2048, opts.shadowSize || 2048); const sc = sl.shadow.camera; sc.left = -70; sc.right = 70; sc.top = 70; sc.bottom = -70; sc.near = 1; sc.far = 500; sl.shadow.bias = -0.0004; sl.shadow.normalBias = 0.04; scene.add(sl, sl.target);
  const ldir = new V3(0.4, 1, 0.3).normalize(); const aimSun = (f) => { sl.target.position.copy(f); sl.position.copy(f).addScaledVector(ldir, 200); };
  // pista arcoíris / neón
  const roadStyles = {
    metal: (g, W, H) => { g.fillStyle = '#5a6272'; g.fillRect(0, 0, W, H); for (let x = 0; x < W; x += 64) for (let y = 0; y < H; y += 64) { g.fillStyle = (x / 64 + y / 64) % 2 ? '#6a7384' : '#535b6a'; g.fillRect(x + 2, y + 2, 60, 60); g.fillStyle = '#9aa4b4'; for (const [a, b] of [[8, 8], [54, 8], [8, 54], [54, 54]]) { g.beginPath(); g.arc(x + a, y + b, 2.5, 0, 7); g.fill(); } } for (let y = 0; y < H; y += 24) { g.fillStyle = (y / 24) % 2 ? '#ffd23f' : '#111'; g.fillRect(0, y, 18, 24); g.fillRect(W - 18, y, 18, 24); } g.fillStyle = '#39d0ff'; g.fillRect(W / 2 - 3, 0, 6, H); },
    glass: (g, W, H) => { const gr = g.createLinearGradient(0, 0, W, 0); gr.addColorStop(0, '#ff5fd0'); gr.addColorStop(0.5, '#b06bff'); gr.addColorStop(1, '#5fd8ff'); g.fillStyle = gr; g.fillRect(0, 0, W, H); g.globalAlpha = 0.35; for (let i = 0; i < 30; i++) { g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(Math.random() * W, Math.random() * H, 20 + Math.random() * 40, 6 + Math.random() * 10, 0, 0, 7); g.fill(); } g.globalAlpha = 1; g.fillStyle = 'rgba(255,255,255,.7)'; g.fillRect(0, 0, W, 3); },
    hex: (g, W, H) => { g.fillStyle = '#3a2000'; g.fillRect(0, 0, W, H); const r = 18; for (let row = 0; row < H / (r * 1.5) + 1; row++) for (let col = 0; col < W / (r * 1.732) + 1; col++) { const cx = col * r * 1.732 + (row % 2) * r * 0.866, cy = row * r * 1.5; g.beginPath(); for (let k = 0; k < 6; k++) { const a = Math.PI / 3 * k + Math.PI / 6; g.lineTo(cx + Math.cos(a) * (r - 2), cy + Math.sin(a) * (r - 2)); } g.closePath(); g.fillStyle = ['#ffd23f', '#ffb020', '#ff9a1a'][(row + col) % 3]; g.fill(); } },
    grid: (g, W, H) => { g.fillStyle = '#05010f'; g.fillRect(0, 0, W, H); g.strokeStyle = '#c45bff'; g.lineWidth = 3; for (let x = 0; x <= W; x += 32) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); } g.strokeStyle = '#39d0ff'; for (let y = 0; y <= H; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); } g.fillStyle = '#ffffff'; g.fillRect(0, 0, 10, H); g.fillRect(W - 10, 0, 10, H); }
  };
  const roadT = canvasTex(512, 256, roadStyles[th.road] || ((g, W, H) => { const n = th.pal.length; for (let i = 0; i < n; i++) { g.fillStyle = th.pal[i]; g.fillRect(i * W / n, 0, W / n + 1, H); } g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, 0, W, H); g.fillStyle = 'rgba(255,255,255,.25)'; for (let y = 0; y < H; y += 32) g.fillRect(0, y, W, 2); g.fillStyle = 'rgba(255,255,255,.55)'; g.fillRect(0, 0, 6, H); g.fillRect(W - 6, 0, 6, H); }));
  const roadM = new THREE.MeshPhysicalMaterial({ map: roadT, emissiveMap: roadT, emissive: 0xffffff, emissiveIntensity: th.road === 'metal' ? 0.15 : th.road === 'grid' ? 1.2 : 0.75, transparent: th.road === 'glass', opacity: th.road === 'glass' ? 0.78 : 1, roughness: 0.15, metalness: 0.2, clearcoat: 1, clearcoatRoughness: 0.05 });
  makeRibbon(scene, curve, -ROAD_W / 2, ROAD_W / 2, 0.03, 10, roadM, gaps);
  const under = makeRibbon(scene, curve, -ROAD_W / 2, ROAD_W / 2, -0.4, 10, new THREE.MeshStandardMaterial({ color: 0x0a0814, roughness: 0.6, side: THREE.DoubleSide }), gaps);
  for (const [s, col] of [[-1, th.rail[0]], [1, th.rail[1]]]) makeRibbon(scene, curve, s * (ROAD_W / 2 + 0.05), s * (ROAD_W / 2 + 0.6), 0.25, 4, new THREE.MeshBasicMaterial({ color: new THREE.Color(...col), toneMapped: false, side: THREE.DoubleSide }), gaps);
  // luces en los bordes
  const bulbs = []; const bulbCols = th.pal.map(c => new THREE.Color(c).multiplyScalar(3));
  for (let i = 0; i < 520; i++) { const u = i / 520; if (inGap(u, gaps)) continue; for (const s of [-1, 1]) { const o = new THREE.Object3D(); placeOnTrack(o, curve, u, s * (ROAD_W / 2 + 0.35)); bulbs.push({ x: o.position.x, y: 0.55, z: o.position.z, s: 0.22, col: bulbCols[(i + (s > 0 ? 3 : 0)) % bulbCols.length] }); } }
  { const im = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshBasicMaterial({ toneMapped: false }), bulbs.length); const mm = new THREE.Matrix4(); bulbs.forEach((b, i) => { mm.compose(new V3(b.x, b.y, b.z), new THREE.Quaternion(), new V3(b.s, b.s, b.s)); im.setMatrixAt(i, mm); im.setColorAt(i, b.col); }); scene.add(im); }
  // arcos de luz sobre la pista
  for (let k = 0; k < 9; k++) { const u = (k + 0.5) / 9; if (inGap(u, gaps) || inGap(u + 0.01, gaps) || inGap(u - 0.01, gaps)) continue; const o = new THREE.Object3D(); const { p, t } = placeOnTrack(o, curve, u, 0); const c = new THREE.Color(th.pal[k % th.pal.length]).multiplyScalar(2.6);
    for (const [r, off] of [[ROAD_W / 2 + 3, 0], [ROAD_W / 2 + 3.6, 2.5]]) { const arc = new THREE.Mesh(new THREE.TorusGeometry(r, 0.22, 8, 48, Math.PI), new THREE.MeshBasicMaterial({ color: c, toneMapped: false })); arc.position.copy(p).addScaledVector(t, off); arc.rotation.y = Math.atan2(t.x, t.z) + Math.PI / 2; scene.add(arc); } }
  // estrellas, nebulosas, planetas y asteroides
  { const gg = new THREE.BufferGeometry(); const pos = [], col = []; for (let i = 0; i < 5000; i++) { const v = new V3().randomDirection().multiplyScalar(1500 + rnd() * 1500); pos.push(v.x, v.y, v.z); const c = new THREE.Color().setHSL(0.55 + rnd() * 0.4, 0.6, 0.75 + rnd() * 0.25).multiplyScalar(1.5 + rnd() * 2); col.push(c.r, c.g, c.b); } gg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); gg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); scene.add(new THREE.Points(gg, new THREE.PointsMaterial({ size: 3.2, sizeAttenuation: false, vertexColors: true, fog: false, toneMapped: false }))); }
  const nebT = canvasTex(256, 256, (g) => { const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128); gr.addColorStop(0, 'rgba(255,255,255,0.55)'); gr.addColorStop(0.4, 'rgba(255,255,255,0.18)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 256, 256); });
  for (let i = 0; i < 16; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: nebT, color: th.neb[i % 3], transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); const v = new V3().randomDirection(); v.y = Math.abs(v.y) * 0.6 - 0.1; s.position.copy(v.normalize().multiplyScalar(2200)); s.scale.setScalar(900 + rnd() * 900); scene.add(s); }
  const planet = (r, colA, colB, pos, ring) => { const t = canvasTex(256, 128, (g, W, H) => { for (let y = 0; y < H; y += 6) { g.fillStyle = (Math.floor(y / 6) + (rnd() < 0.3 ? 1 : 0)) % 2 ? colA : colB; g.fillRect(0, y, W, 6); } }); const m = new THREE.Mesh(new THREE.SphereGeometry(r, 48, 24), new THREE.MeshStandardMaterial({ map: t, roughness: 0.8, emissive: new THREE.Color(colA), emissiveIntensity: 0.15, fog: false })); m.position.copy(pos); m.rotation.z = 0.3; scene.add(m); if (ring) { const rg = new THREE.Mesh(new THREE.RingGeometry(r * 1.4, r * 2.1, 64), new THREE.MeshBasicMaterial({ color: new THREE.Color(colB).multiplyScalar(1.2), side: THREE.DoubleSide, transparent: true, opacity: 0.6, fog: false })); rg.position.copy(pos); rg.rotation.set(1.2, 0.3, 0.2); scene.add(rg); } };
  const rockG = new THREE.IcosahedronGeometry(1, 1); const rockM = new THREE.MeshStandardMaterial({ color: 0x5a5470, roughness: 0.9, flatShading: true }); const rocks = new THREE.InstancedMesh(rockG, rockM, 160); { const mm = new THREE.Matrix4(); for (let i = 0; i < 160; i++) { const o = new THREE.Object3D(); placeOnTrack(o, curve, rnd(), (rnd() < 0.5 ? -1 : 1) * (ROAD_W + 15 + rnd() * 120)); const s = 2 + rnd() * 9; mm.compose(new V3(o.position.x, -30 + rnd() * 70, o.position.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd() * 3, rnd() * 3, rnd() * 3)), new V3(s, s * (0.6 + rnd() * 0.5), s)); rocks.setMatrixAt(i, mm); } } rocks.castShadow = true; scene.add(rocks);
  if (th.station) { const ringM = new THREE.MeshStandardMaterial({ color: 0x9aa4b4, metalness: 0.9, roughness: 0.3 }); const st = new THREE.Group(); st.add(new THREE.Mesh(new THREE.TorusGeometry(160, 14, 16, 96), ringM)); for (let k = 0; k < 6; k++) { const sp = new THREE.Mesh(new THREE.CylinderGeometry(4, 4, 320, 8), ringM); sp.rotation.z = k * Math.PI / 6; st.add(sp); } st.add(new THREE.Mesh(new THREE.SphereGeometry(40, 32, 16), ringM)); for (let k = 0; k < 40; k++) { const a = k / 40 * Math.PI * 2; const l = new THREE.Mesh(new THREE.SphereGeometry(3, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(k % 2 ? 0.3 : 4, k % 2 ? 2.4 : 1.6, k % 2 ? 4 : 0.2), toneMapped: false })); l.position.set(Math.cos(a) * 160, Math.sin(a) * 160, 15); st.add(l); } st.position.set(200, 120, -700); st.rotation.set(0.5, 0.4, 0); scene.add(st); }
  // ---------- decorado propio de cada pista espacial ----------
  const animated = []; const deco = th.deco || 'classic';
  if (deco === 'classic') { // Ruta Estelar: planeta gigante con anillos y estrellas fugaces
    planet(420, '#ff8a3d', '#ffd29a', new V3(-900, 380, -1300), true); planet(90, '#39d0ff', '#1a4a8a', new V3(900, 160, 400), false); planet(60, '#c45bff', '#ff7ad9', new V3(300, 420, 1100), true);
    const sh = []; for (let i = 0; i < 6; i++) { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.02, 60, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 3, 2.4), toneMapped: false, transparent: true, opacity: 0.9, fog: false })); m.rotation.z = Math.PI / 2.6; scene.add(m); sh.push({ m, t: rnd() * 6 }); }
    animated.push((dt) => { for (const s of sh) { s.t -= dt; if (s.t < 0) { s.t = 4 + rnd() * 5; s.p = new V3((rnd() - 0.5) * 1600, 300 + rnd() * 300, (rnd() - 0.5) * 1600); s.v = new V3(-260, -120, (rnd() - 0.5) * 80); } if (s.p) { s.p.addScaledVector(s.v, dt); s.m.position.copy(s.p); s.m.visible = s.t > 2.5; } } });
  }
  if (deco === 'orbit') { // Estación Orbital: planeta azul enorme abajo, paneles solares y antenas
    const earthT = canvasTex(512, 256, (g, W, H) => { g.fillStyle = '#1a4aa8'; g.fillRect(0, 0, W, H); for (let i = 0; i < 40; i++) { g.fillStyle = ['#2f9e44', '#3fae54', '#c8a060'][i % 3]; g.beginPath(); g.ellipse(rnd() * W, 30 + rnd() * (H - 60), 20 + rnd() * 50, 10 + rnd() * 30, rnd() * 3, 0, 7); g.fill(); } g.fillStyle = 'rgba(255,255,255,.55)'; for (let i = 0; i < 60; i++) { g.beginPath(); g.ellipse(rnd() * W, rnd() * H, 15 + rnd() * 40, 4 + rnd() * 8, 0, 0, 7); g.fill(); } });
    const earth = new THREE.Mesh(new THREE.SphereGeometry(900, 64, 32), new THREE.MeshStandardMaterial({ map: earthT, roughness: 0.8, emissive: 0x0a1a3a, emissiveIntensity: 0.4 })); earth.position.set(200, -1150, 300); scene.add(earth); animated.push((dt) => { earth.rotation.y += dt * 0.01; });
    const atm = new THREE.Mesh(new THREE.SphereGeometry(940, 48, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.4, 0.8, 2), transparent: true, opacity: 0.18, side: THREE.BackSide, blending: THREE.AdditiveBlending, toneMapped: false })); atm.position.copy(earth.position); scene.add(atm);
    const panelT = canvasTex(128, 64, (g, W, H) => { g.fillStyle = '#0a1a40'; g.fillRect(0, 0, W, H); g.strokeStyle = '#5a8aff'; g.lineWidth = 2; for (let x = 0; x <= W; x += 16) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); } for (let y = 0; y <= H; y += 16) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); } });
    const panelM = new THREE.MeshStandardMaterial({ map: panelT, metalness: 0.6, roughness: 0.25, emissive: 0x1a3a8a, emissiveIntensity: 0.4, side: THREE.DoubleSide }); const metal = new THREE.MeshStandardMaterial({ color: 0xc8ccd6, metalness: 0.9, roughness: 0.3 });
    for (let i = 0; i < 26; i++) { const u = i / 26 + 0.01; if (inGap(u, gaps)) continue; const s = i % 2 ? 1 : -1; const o = new THREE.Object3D(); placeOnTrack(o, curve, u, s * (ROAD_W / 2 + 16 + rnd() * 10)); const g = new THREE.Group(); g.position.copy(o.position).setY(4 + rnd() * 8); g.rotation.y = rnd() * 3;
      g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 14, 8), metal).rotateZ(Math.PI / 2)); for (const sx of [-1, 1]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(5, 3), panelM); p.position.x = sx * 4.5; p.rotation.x = -0.4; g.add(p); }
      if (i % 3 === 0) { const dish = new THREE.Mesh(new THREE.SphereGeometry(2.4, 20, 10, 0, Math.PI * 2, 0, 1.1), metal); dish.position.y = 2; dish.rotation.x = -0.8; g.add(dish); } scene.add(g); animated.push((dt) => { g.rotation.y += dt * 0.15; }); }
  }
  if (deco === 'nebula') { // Nebulosa Rosa: nubes de gas que se atraviesan y cristales flotantes
    const cloudT = canvasTex(256, 256, (g) => { for (let i = 0; i < 14; i++) { const x = 60 + rnd() * 136, y = 60 + rnd() * 136, r = 40 + rnd() * 60; const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,0.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 256, 256); } });
    for (let i = 0; i < 90; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: cloudT, color: [0xff5fd0, 0xb06bff, 0x5fd8ff][i % 3], transparent: true, opacity: 0.45, depthWrite: false, blending: THREE.AdditiveBlending })); const o = new THREE.Object3D(); placeOnTrack(o, curve, rnd(), (rnd() - 0.5) * 70); s.position.copy(o.position).setY(2 + rnd() * 14); s.scale.setScalar(18 + rnd() * 26); scene.add(s); }
    const crysM = new THREE.MeshPhysicalMaterial({ color: 0xff8ae0, roughness: 0.05, metalness: 0.1, emissive: 0x8a1a6a, emissiveIntensity: 0.7, flatShading: true });
    for (let i = 0; i < 40; i++) { const s = i % 2 ? 1 : -1; const o = new THREE.Object3D(); placeOnTrack(o, curve, rnd(), s * (ROAD_W / 2 + 10 + rnd() * 30)); const g = new THREE.Group(); for (let k = 0; k < 4; k++) { const c = new THREE.Mesh(new THREE.OctahedronGeometry(1, 0), crysM); c.scale.set(1, 3 + rnd() * 3, 1); c.position.set((rnd() - 0.5) * 3, 0, (rnd() - 0.5) * 3); c.rotation.set(rnd() * 0.6, rnd() * 3, rnd() * 0.6); g.add(c); }
      g.position.copy(o.position).setY(-2 + rnd() * 16); g.scale.setScalar(1 + rnd() * 1.6); scene.add(g); const ph = rnd() * 6, y0 = g.position.y; animated.push((dt, t) => { g.rotation.y += dt * 0.3; g.position.y = y0 + Math.sin(t * 0.8 + ph) * 1.2; }); }
    planet(140, '#ff5fd0', '#7a1aa8', new V3(-600, 240, 700), true);
  }
  if (deco === 'belt') { // Cinturón de Cometas: sol dorado, cinturón de asteroides y cometas
    const sun = new THREE.Mesh(new THREE.SphereGeometry(160, 48, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 2.6, 0.8), toneMapped: false, fog: false })); sun.position.set(-1100, 300, -600); scene.add(sun);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: nebT, color: 0xffb040, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); halo.scale.setScalar(1400); halo.position.copy(sun.position); scene.add(halo);
    const beltM = new THREE.MeshStandardMaterial({ color: 0x6a5a50, roughness: 0.95, flatShading: true }); const beltG = new THREE.DodecahedronGeometry(1, 0); const belt = new THREE.InstancedMesh(beltG, beltM, 700); const mm = new THREE.Matrix4();
    for (let i = 0; i < 700; i++) { const o = new THREE.Object3D(); placeOnTrack(o, curve, rnd(), (rnd() < 0.5 ? -1 : 1) * (ROAD_W / 2 + 6 + rnd() * 90)); const sc = 0.6 + rnd() * rnd() * 9; mm.compose(o.position.clone().setY(-14 + rnd() * 30), new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd() * 3, rnd() * 3, rnd() * 3)), new V3(sc, sc * (0.6 + rnd() * 0.6), sc)); belt.setMatrixAt(i, mm); } belt.castShadow = true; scene.add(belt);
    const comets = []; for (let i = 0; i < 5; i++) { const g = new THREE.Group(); g.add(new THREE.Mesh(new THREE.IcosahedronGeometry(6, 1), new THREE.MeshStandardMaterial({ color: 0xbfe8ff, emissive: 0x6ab8ff, emissiveIntensity: 1 }))); const tail = new THREE.Mesh(new THREE.ConeGeometry(6, 120, 16, 1, true), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.6, 1.4, 2.4), transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide })); tail.rotation.z = Math.PI / 2; tail.position.x = 60; g.add(tail); scene.add(g); comets.push({ g, t: rnd() * 20, sp: 60 + rnd() * 40, y: 120 + rnd() * 200, z: (rnd() - 0.5) * 1600 }); }
    animated.push((dt) => { for (const c of comets) { c.t += dt; c.g.position.set(-1400 + ((c.t * c.sp) % 2800), c.y, c.z); } });
  }
  if (deco === 'void') { // Agujero Negro: disco de luz girando y espirales
    const bh = new THREE.Group(); bh.position.set(300, 380, -1300); bh.rotation.x = 1.2; scene.add(bh);
    bh.add(new THREE.Mesh(new THREE.SphereGeometry(140, 48, 24), new THREE.MeshBasicMaterial({ color: 0x000000, fog: false })));
    const diskT = canvasTex(512, 512, (g) => { const gr = g.createRadialGradient(256, 256, 70, 256, 256, 256); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.2, 'rgba(255,200,120,1)'); gr.addColorStop(0.5, 'rgba(200,80,255,.75)'); gr.addColorStop(1, 'rgba(40,0,80,0)'); g.fillStyle = gr; g.fillRect(0, 0, 512, 512); g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 40; i++) { g.strokeStyle = `rgba(0,0,0,${0.2 + rnd() * 0.4})`; g.lineWidth = 2 + rnd() * 6; g.beginPath(); g.arc(256, 256, 90 + rnd() * 160, rnd() * 6, rnd() * 6 + 1.5); g.stroke(); } });
    const disk = new THREE.Mesh(new THREE.RingGeometry(150, 520, 96), new THREE.MeshBasicMaterial({ map: diskT, transparent: true, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false, color: new THREE.Color(2, 1.6, 2.2) })); bh.add(disk);
    const halo = new THREE.Mesh(new THREE.TorusGeometry(150, 10, 12, 96), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 2, 1.2), toneMapped: false, fog: false })); halo.rotation.x = -1.2; bh.add(halo);
    animated.push((dt) => { disk.rotation.z += dt * 0.35; });
    const pts = new THREE.BufferGeometry(); const pp = []; for (let i = 0; i < 1500; i++) { const a = rnd() * Math.PI * 2, r = 600 + rnd() * 900; pp.push(Math.cos(a) * r, (rnd() - 0.5) * 60, Math.sin(a) * r); } pts.setAttribute('position', new THREE.Float32BufferAttribute(pp, 3));
    const sp = new THREE.Points(pts, new THREE.PointsMaterial({ color: new THREE.Color(2, 1, 3), size: 3, sizeAttenuation: true, toneMapped: false, fog: false })); sp.position.copy(bh.position); sp.rotation.x = 1.2; scene.add(sp); animated.push((dt) => { sp.rotation.y += dt * 0.05; });
  }
  // marca de salida, pórtico y rampas
  const chk = canvasTex(256, 64, (g, W, H) => { const s = 16; for (let y = 0; y < H / s; y++) for (let x = 0; x < W / s; x++) { g.fillStyle = (x + y) % 2 ? '#111' : '#fff'; g.fillRect(x * s, y * s, s, s); } });
  const st0 = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_W, 4), new THREE.MeshStandardMaterial({ map: chk, emissiveMap: chk, emissive: 0xffffff, emissiveIntensity: 0.4 })); const sp0 = placeOnTrack(new THREE.Object3D(), curve, 0); st0.position.copy(sp0.p).setY(0.08); st0.rotation.set(0, Math.atan2(sp0.t.x, sp0.t.z), 0); st0.rotateX(-Math.PI / 2); scene.add(st0);
  const startLights = makeGantry(scene, curve, { ...th, night: true }); const ramps = makeRamps(scene, curve, opts.ramps || []);
  mergeStatic(scene);
  let tAcc = 0; const update = (dt) => { tAcc += dt; for (const f of animated) f(dt, tAcc); };
  return { curve, aimSun, sun: ldir, hAt: () => 0, dist: () => 0, th, light: sl, startLights, ramps, update };
}
