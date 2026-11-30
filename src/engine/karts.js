// Karts: cada carrocería es un vehículo distinto (go-kart, deportivo, buggy, jeep, burbuja, lowrider, cohete, monstruo).
// El kart mira hacia +z; el suelo está en y = 0. Las ruedas delanteras son grupos hijos de k con z > 0.5 (para girar).
import * as THREE from 'three';
import { RoundedBoxGeometry as RBG } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { CHARS, makeCharacter, M } from './pets.js';

const V3 = THREE.Vector3;
const phys = (o) => new THREE.MeshPhysicalMaterial(o);
const std = (o) => new THREE.MeshStandardMaterial(o);
const glow = (r, g, b) => new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b), toneMapped: false });
const GLASS = phys({ color: 0xa8dcff, roughness: 0.02, metalness: 0, clearcoat: 1, transparent: true, opacity: 0.32, depthWrite: false, envMapIntensity: 2 });
const HEAD = glow(3.2, 3.1, 2.7), TAIL = glow(4, 0.25, 0.18), AMBER = glow(4, 1.8, 0.2);
const tread = std({ color: 0x1b1b20, roughness: 0.95 });

function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
const numCache = new Map();
function numberMat(n, bg) { const key = n + bg; if (!numCache.has(key)) numCache.set(key, new THREE.MeshStandardMaterial({ roughness: 0.35, map: canvasTex(256, 256, (g) => { g.fillStyle = '#fff'; g.beginPath(); g.arc(128, 128, 118, 0, 7); g.fill(); g.lineWidth = 16; g.strokeStyle = bg; g.stroke(); g.fillStyle = '#141018'; g.font = '800 150px "Barlow Condensed", Arial Narrow, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(n), 128, 140); }) })); return numCache.get(key); }

// ---------- ruedas ----------
function makeWheel(kind, r, w, hub, rimM, accM) {
  const g = new THREE.Group(); const rot = (m) => { m.rotation.z = Math.PI / 2; return m; };
  if (kind === 'hover') { const pad = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.1, w * 0.5, 24), M.darkMetal); pad.position.y = -r * 0.55; g.add(pad); const glw = new THREE.Mesh(new THREE.CircleGeometry(r * 0.95, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.6, 2.4, 4), toneMapped: false })); glw.rotation.x = Math.PI / 2; glw.position.y = -r * 0.8; g.add(glw); const ring = new THREE.Mesh(new THREE.TorusGeometry(r * 0.75, 0.05, 6, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 3, 5), toneMapped: false })); ring.rotation.x = Math.PI / 2; ring.position.y = -r * 0.82; g.add(ring); return g; }
  const knob = kind === 'knobby' || kind === 'monster' || kind === 'offroad';
  g.add(rot(new THREE.Mesh(new THREE.CylinderGeometry(r * (knob ? 0.93 : 1), r * (knob ? 0.93 : 1), w, 30, 1), M.rubber)));
  for (const s of [-1, 1]) { const sw = new THREE.Mesh(new THREE.TorusGeometry(r * (knob ? 0.9 : 0.97) - 0.03, Math.min(0.09, w * 0.16), 8, 30), M.rubber); sw.rotation.y = Math.PI / 2; sw.position.x = s * w * 0.44; g.add(sw); }
  if (knob) { const n = kind === 'monster' ? 18 : 16; const bg = new THREE.BoxGeometry(w * 0.42, r * 0.16, r * 0.3); for (let i = 0; i < n; i++) for (const s of [-1, 1]) { const b = new THREE.Mesh(bg, tread); const a = (i + (s > 0 ? 0.5 : 0)) / n * Math.PI * 2; b.position.set(s * w * 0.24, Math.cos(a) * r * 0.95, Math.sin(a) * r * 0.95); b.rotation.x = -a; g.add(b); } }
  else { const gr = new THREE.Mesh(new THREE.TorusGeometry(r - 0.01, 0.012, 4, 40), tread); gr.rotation.y = Math.PI / 2; g.add(gr); }
  const rimR = r * (kind === 'sport' ? 0.74 : kind === 'wire' ? 0.6 : kind === 'monster' ? 0.55 : 0.62);
  for (const s of [-1, 1]) {
    const x = s * (w / 2 + 0.01); const rimRing = new THREE.Mesh(new THREE.TorusGeometry(rimR, rimR * 0.1, 8, 36), rimM); rimRing.rotation.y = Math.PI / 2; rimRing.position.x = x; g.add(rimRing);
    const back = rot(new THREE.Mesh(new THREE.CylinderGeometry(rimR, rimR, 0.04, 28), M.darkMetal)); back.position.x = x - s * 0.03; g.add(back);
    const sp = kind === 'wire' ? 18 : kind === 'sport' ? 10 : kind === 'slick' ? 5 : 6; const spG = new THREE.BoxGeometry(0.05, rimR * 1.9, kind === 'wire' ? 0.022 : kind === 'sport' ? 0.06 : 0.1);
    for (let i = 0; i < sp; i++) { const m = new THREE.Mesh(spG, rimM); m.position.x = x; m.rotation.x = i / sp * Math.PI + (kind === 'wire' ? s * 0.12 : 0); g.add(m); }
    if (kind === 'sport') { const disc = rot(new THREE.Mesh(new THREE.CylinderGeometry(rimR * 0.82, rimR * 0.82, 0.03, 30), M.silver)); disc.position.x = x - s * 0.02; g.add(disc); const cal = new THREE.Mesh(new RBG(0.08, rimR * 0.5, rimR * 0.34, 2, 0.03), accM); cal.position.set(x - s * 0.01, rimR * 0.5, -rimR * 0.2); g.add(cal); }
    if (kind === 'offroad' || kind === 'monster') { const bl = new THREE.SphereGeometry(0.028, 6, 4); for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; const b = new THREE.Mesh(bl, M.chrome); b.position.set(x + s * 0.02, Math.cos(a) * rimR * 0.92, Math.sin(a) * rimR * 0.92); g.add(b); } }
    const cap = rot(new THREE.Mesh(new THREE.CylinderGeometry(rimR * 0.3, rimR * 0.36, 0.1, 18), hub)); cap.position.x = x + s * 0.04; g.add(cap);
    if (kind === 'wire') { const ww = new THREE.Mesh(new THREE.TorusGeometry(r * 0.8, r * 0.09, 8, 36), std({ color: 0xf4f1ea, roughness: 0.5 })); ww.rotation.y = Math.PI / 2; ww.position.x = s * (w / 2 + 0.005); g.add(ww); }
  }
  return g;
}

// ---------- utilidades de modelado ----------
function builder(root) {
  const add = (geo, mat, p = [0, 0, 0], r, s) => { const m = new THREE.Mesh(geo, mat); m.position.set(...p); if (r) m.rotation.set(...r); if (s) m.scale.set(...s); root.add(m); return m; };
  const box = (w, h, d, rad, mat, p, r, s) => add(new RBG(w, h, d, 4, Math.min(rad, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001)), mat, p, r, s);
  const tube = (a, b, rad, mat) => { const A = new V3(...a), B = new V3(...b); const d = B.clone().sub(A); const m = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad, d.length(), 12), mat); m.position.copy(A).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(new V3(0, 1, 0), d.normalize()); root.add(m); return m; };
  const sym = (fn) => { fn(-1); fn(1); };
  const disc = (r, mat, p, r2) => add(new THREE.CircleGeometry(r, 28), mat, p, r2);
  const lamp = (r, mat, p, face = 1) => { add(new THREE.TorusGeometry(r, r * 0.16, 8, 28), M.chrome, p); disc(r * 0.95, mat, [p[0], p[1], p[2] + face * 0.005], face < 0 ? [0, Math.PI, 0] : null); };
  return { add, box, tube, sym, disc, lamp };
}

// Cada carrocería devuelve ruedas, posición del piloto, placas de número y escapes.
const BODIES = {
  classic(b, P) { // go-kart de competencia
    const { box, tube, sym, add } = b;
    box(1.5, 0.12, 3.6, 0.05, M.darkMetal, [0, 0.3, 0]);
    sym(s => { tube([s * 0.78, 0.36, -1.6], [s * 0.78, 0.36, 1.7], 0.05, M.chrome); tube([s * 0.78, 0.36, 1.7], [s * 0.45, 0.42, 2.15], 0.05, M.chrome); });
    sym(s => { box(0.5, 0.42, 1.6, 0.18, P.paint, [s * 1.02, 0.52, 0.05], [0, s * -0.06, 0]); box(0.06, 0.12, 1.4, 0.03, P.acc, [s * 1.28, 0.6, 0.05]); });
    box(1.55, 0.36, 0.95, 0.17, P.paint, [0, 0.5, 1.85], [0.16, 0, 0]); box(1.1, 0.1, 0.7, 0.05, P.acc, [0, 0.7, 1.82], [0.16, 0, 0]);
    box(2.0, 0.14, 0.32, 0.06, M.darkMetal, [0, 0.36, 2.42]);
    box(2.45, 0.2, 0.34, 0.08, P.acc, [0, 0.45, -2.05]);
    box(0.5, 0.45, 0.6, 0.1, M.darkMetal, [0.6, 0.72, -1.15]); add(new THREE.CylinderGeometry(0.17, 0.17, 0.2, 18), P.acc, [0.6, 1.05, -1.15]);
    box(1.0, 0.95, 0.85, 0.22, M.seat, [0, 0.82, -0.5], [-0.12, 0, 0]);
    tube([0, 0.5, 1.4], [0, 1.0, 0.62], 0.04, M.darkMetal); add(new THREE.TorusGeometry(0.25, 0.045, 10, 32), M.seat, [0, 1.04, 0.56], [0.75, 0, 0]);
    return { wheels: { kind: 'slick', rear: [0.5, 0.62, 1.2, -1.3], front: [0.42, 0.5, 1.1, 1.38] }, driver: [0, 0.68, -0.38], plates: [[0, 0.82, 2.32, -0.6, 0], [-1.3, 0.55, 0.1, 0, -Math.PI / 2], [1.3, 0.55, 0.1, 0, Math.PI / 2]], exhaust: [[-0.55, 0.62, -2.2]] };
  },
  bolido(b, P) { // deportivo GT
    const { box, sym, add, tube } = b;
    box(2.3, 0.5, 4.5, 0.24, P.paint, [0, 0.62, -0.05]);
    box(2.1, 0.3, 1.5, 0.15, P.paint, [0, 0.86, 1.45], [0.14, 0, 0]);
    box(1.2, 0.08, 1.3, 0.04, P.acc, [0, 1.02, 1.4], [0.14, 0, 0]);
    box(1.45, 0.22, 1.5, 0.1, M.seat, [0, 0.83, -0.3]);
    add(new RBG(1.7, 0.55, 0.06, 3, 0.025), GLASS, [0, 1.16, 0.62], [-0.85, 0, 0]);
    sym(s => { box(0.12, 0.42, 0.06, 0.03, M.darkMetal, [s * 0.83, 1.14, 0.62], [-0.85, 0, 0]); });
    sym(s => { for (const z of [-1.35, 1.45]) add(new THREE.TorusGeometry(0.6, 0.08, 8, 30, Math.PI), P.acc, [s * 1.12, 0.52, z], [0, Math.PI / 2, 0]); });
    sym(s => { box(0.08, 0.32, 0.95, 0.04, M.black, [s * 1.15, 0.72, -0.55]); for (let i = 0; i < 3; i++) box(0.09, 0.03, 0.85, 0.01, M.darkMetal, [s * 1.16, 0.62 + i * 0.1, -0.55]); });
    sym(s => { box(0.55, 0.08, 0.06, 0.03, HEAD, [s * 0.66, 0.78, 2.22], [0, s * 0.2, 0]); box(0.6, 0.12, 0.05, 0.03, M.black, [s * 0.66, 0.79, 2.2], [0, s * 0.2, 0]); });
    box(2.35, 0.06, 0.45, 0.03, P.acc, [0, 0.36, 2.25]); box(1.0, 0.18, 0.06, 0.04, M.black, [0, 0.55, 2.24]);
    box(2.0, 0.07, 0.07, 0.03, TAIL, [0, 0.86, -2.3]); box(2.1, 0.22, 0.1, 0.05, M.black, [0, 0.62, -2.3]);
    for (let i = -2; i <= 2; i++) box(0.04, 0.2, 0.4, 0.015, M.darkMetal, [i * 0.35, 0.36, -2.2]);
    sym(s => tube([s * 0.55, 0.9, -1.85], [s * 0.6, 1.5, -2.0], 0.05, M.darkMetal));
    box(2.4, 0.08, 0.6, 0.04, P.acc, [0, 1.55, -2.0], [0.12, 0, 0]); sym(s => box(0.06, 0.32, 0.7, 0.03, P.paint, [s * 1.2, 1.48, -2.0]));
    return { wheels: { kind: 'sport', rear: [0.52, 0.58, 1.08, -1.35], front: [0.48, 0.5, 1.06, 1.45] }, driver: [0, 0.72, -0.45], plates: [[-1.16, 0.7, 0.55, 0, -Math.PI / 2], [1.16, 0.7, 0.55, 0, Math.PI / 2]], exhaust: [[-0.35, 0.45, -2.38], [0.35, 0.45, -2.38]] };
  },
  buggy(b, P) { // buggy de dunas
    const { box, tube, sym, add } = b; const C = M.darkMetal;
    box(1.55, 0.42, 2.5, 0.18, P.paint, [0, 0.95, -0.1]);
    box(1.35, 0.3, 0.9, 0.12, P.paint, [0, 1.0, 1.55], [0.3, 0, 0]); box(1.7, 0.12, 0.3, 0.05, C, [0, 0.8, 2.05]);
    box(0.95, 0.85, 0.8, 0.2, M.seat, [0, 1.35, -0.45], [-0.12, 0, 0]);
    const pts = [[0.75, 1.1, -1.05], [0.72, 2.35, -0.95], [0.65, 2.35, 0.25], [0.72, 1.15, 0.95]];
    sym(s => { for (let i = 0; i < 3; i++) tube(pts[i].map((v, j) => j ? v : v * s), pts[i + 1].map((v, j) => j ? v : v * s), 0.06, P.acc); tube([s * 0.75, 1.1, -1.05], [s * 0.75, 1.0, -2.0], 0.05, C); tube([s * 0.72, 2.35, -0.95], [s * 0.75, 1.15, -2.0], 0.05, C); });
    tube([-0.72, 2.35, -0.95], [0.72, 2.35, -0.95], 0.06, P.acc); tube([-0.65, 2.35, 0.25], [0.65, 2.35, 0.25], 0.06, P.acc); tube([-0.72, 2.35, -0.95], [0.65, 2.35, 0.25], 0.045, C);
    box(1.3, 0.12, 0.22, 0.05, M.black, [0, 2.5, 0.25]); for (let i = 0; i < 4; i++) { add(new THREE.CircleGeometry(0.1, 18), HEAD, [-0.45 + i * 0.3, 2.5, 0.37]); }
    box(0.9, 0.5, 0.7, 0.12, C, [0, 1.15, -1.55]); add(new THREE.CylinderGeometry(0.2, 0.2, 0.3, 18), P.acc, [0.25, 1.55, -1.55], [0, 0, Math.PI / 2]);
    sym(s => { for (const z of [-1.3, 1.45]) tube([s * 0.7, 1.05, z], [s * 1.15, 0.7, z], 0.07, P.acc); });
    sym(s => { b.lamp(0.13, HEAD, [s * 0.42, 1.12, 2.0]); });
    return { wheels: { kind: 'knobby', rear: [0.72, 0.64, 1.3, -1.3], front: [0.62, 0.52, 1.25, 1.45] }, driver: [0, 1.2, -0.32], plates: [[-0.79, 0.97, -0.1, 0, -Math.PI / 2], [0.79, 0.97, -0.1, 0, Math.PI / 2]], exhaust: [[-0.35, 1.5, -2.0], [0.35, 1.5, -2.0]] };
  },
  jeep(b, P) { // 4x4 todoterreno
    const { box, tube, sym, add } = b; const C = M.darkMetal;
    box(2.15, 0.75, 3.9, 0.12, P.paint, [0, 1.05, 0]);
    box(1.85, 0.22, 1.7, 0.06, M.seat, [0, 1.36, -0.55]);
    box(1.6, 0.66, 0.1, 0.04, C, [0, 1.06, 1.97]); for (let i = 0; i < 7; i++) box(0.09, 0.44, 0.06, 0.03, M.black, [-0.54 + i * 0.18, 1.06, 2.02]);
    sym(s => b.lamp(0.19, HEAD, [s * 0.82, 1.15, 2.02]));
    sym(s => { box(0.5, 0.1, 1.45, 0.04, P.acc, [s * 1.18, 1.3, 1.35]); box(0.5, 0.1, 1.45, 0.04, P.acc, [s * 1.18, 1.3, -1.35]); box(0.3, 0.08, 1.4, 0.03, C, [s * 1.18, 0.62, 0]); });
    box(2.4, 0.22, 0.25, 0.08, C, [0, 0.75, 2.12]); add(new THREE.CylinderGeometry(0.15, 0.15, 0.5, 16), C, [0, 0.8, 2.25], [0, 0, Math.PI / 2]);
    box(2.0, 0.07, 0.07, 0.02, C, [0, 2.05, 0.6]); sym(s => box(0.07, 0.72, 0.07, 0.02, C, [s * 0.98, 1.7, 0.6], [-0.15, 0, 0])); add(new THREE.PlaneGeometry(1.88, 0.66), GLASS, [0, 1.72, 0.62], [-0.15, 0, 0]);
    sym(s => { tube([s * 0.88, 1.42, -1.25], [s * 0.88, 2.15, -1.05], 0.065, C); }); tube([-0.88, 2.15, -1.05], [0.88, 2.15, -1.05], 0.065, C); sym(s => tube([s * 0.88, 2.15, -1.05], [s * 0.88, 2.0, 0.55], 0.055, C));
    sym(s => box(0.25, 0.12, 0.06, 0.03, TAIL, [s * 0.85, 1.15, -1.98]));
    return { wheels: { kind: 'offroad', rear: [0.62, 0.56, 1.2, -1.35], front: [0.62, 0.56, 1.2, 1.35] }, driver: [0, 1.0, -0.5], plates: [[-1.08, 1.0, 0.3, 0, -Math.PI / 2], [1.08, 1.0, 0.3, 0, Math.PI / 2]], exhaust: [[0.7, 0.6, -2.0]], spare: [0, 1.2, -2.18] };
  },
  burbuja(b, P) { // microcoche burbuja
    const { add, sym, box } = b;
    add(new THREE.SphereGeometry(1, 40, 28), P.paint, [0, 0.82, 0.1], null, [1.22, 0.62, 1.95]);
    add(new THREE.TorusGeometry(1, 0.05, 10, 60), M.chrome, [0, 0.82, 0.1], [Math.PI / 2, 0, 0], [1.24, 1.97, 1]);
    add(new THREE.SphereGeometry(1, 36, 24, 0, Math.PI * 2, 0, Math.PI / 2), GLASS, [0, 1.12, -0.3], null, [0.98, 1.22, 1.15]);
    add(new THREE.TorusGeometry(1, 0.045, 8, 48), M.chrome, [0, 1.13, -0.3], [Math.PI / 2, 0, 0], [0.99, 1.16, 1]);
    sym(s => { b.lamp(0.22, HEAD, [s * 0.55, 1.0, 1.95]); add(new THREE.SphereGeometry(0.08, 12, 8), M.black, [s * 0.55, 1.0, 2.0]); });
    box(0.7, 0.08, 0.05, 0.03, M.chrome, [0, 0.7, 2.02]); sym(s => box(0.22, 0.1, 0.05, 0.03, TAIL, [s * 0.55, 0.92, -1.82]));
    sym(s => { for (const z of [-1.0, 1.15]) add(new THREE.SphereGeometry(0.55, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), P.acc, [s * 0.98, 0.55, z], null, [0.6, 0.6, 0.95]); });
    return { wheels: { kind: 'slick', rear: [0.42, 0.42, 1.0, -1.0], front: [0.42, 0.42, 1.0, 1.15] }, driver: [0, 0.62, -0.3], plates: [[-1.2, 0.85, 0.2, 0, -Math.PI / 2], [1.2, 0.85, 0.2, 0, Math.PI / 2]], exhaust: [[0, 0.45, -1.95]] };
  },
  lowrider(b, P) { // clásico cruiser
    const { box, add, sym, tube } = b;
    box(2.25, 0.5, 4.9, 0.2, P.paint, [0, 0.62, 0]);
    box(1.9, 0.18, 1.7, 0.08, P.paint, [0, 0.92, 1.5]); box(1.9, 0.12, 1.3, 0.06, P.paint, [0, 0.9, -1.75]);
    box(1.85, 0.2, 1.5, 0.08, std({ color: 0xf2e6d0, roughness: 0.55 }), [0, 0.86, -0.35]);
    add(new RBG(1.9, 0.38, 0.05, 3, 0.02), GLASS, [0, 1.07, 0.6], [-0.55, 0, 0]);
    tube([-1.15, 0.45, 2.48], [1.15, 0.45, 2.48], 0.09, M.chrome); tube([-1.15, 0.45, -2.48], [1.15, 0.45, -2.48], 0.09, M.chrome);
    sym(s => { tube([s * 1.14, 0.74, -2.3], [s * 1.14, 0.74, 2.3], 0.025, M.chrome); box(0.14, 0.3, 0.9, 0.06, P.acc, [s * 0.95, 1.02, -2.05], [0.35, 0, 0]); b.lamp(0.12, TAIL, [s * 0.75, 0.68, -2.47], -1); b.lamp(0.16, HEAD, [s * 0.75, 0.72, 2.47]); });
    for (let i = 0; i < 9; i++) box(0.05, 0.28, 0.05, 0.02, M.chrome, [-0.6 + i * 0.15, 0.66, 2.46]);
    sym(s => { for (const z of [-1.6, 1.6]) add(new THREE.TorusGeometry(0.55, 0.06, 8, 30, Math.PI), M.chrome, [s * 1.13, 0.47, z], [0, Math.PI / 2, 0]); });
    return { wheels: { kind: 'wire', rear: [0.44, 0.42, 1.03, -1.6], front: [0.44, 0.42, 1.03, 1.6] }, driver: [0, 0.66, -0.4], plates: [[-1.14, 0.62, -0.2, 0, -Math.PI / 2], [1.14, 0.62, -0.2, 0, Math.PI / 2]], exhaust: [[-0.6, 0.38, -2.5], [0.6, 0.38, -2.5]] };
  },
  cohete(b, P) { // bólido cohete
    const { add, box, sym } = b;
    add(new THREE.CapsuleGeometry(0.72, 3.0, 10, 28), P.paint, [0, 0.82, -0.1], [Math.PI / 2, 0, 0], [1.25, 1, 0.8]);
    add(new THREE.ConeGeometry(0.72, 1.2, 28), P.acc, [0, 0.82, 2.35], [Math.PI / 2, 0, 0], [1.25, 1, 0.8]);
    box(1.2, 0.35, 1.4, 0.15, M.seat, [0, 1.25, -0.35]);
    add(new THREE.SphereGeometry(0.75, 28, 16, 0, Math.PI * 2, 0, Math.PI / 2), GLASS, [0, 1.28, 0.1], null, [0.85, 0.7, 1.3]);
    add(new THREE.CylinderGeometry(0.55, 0.42, 0.7, 28, 1, true), M.chrome, [0, 0.95, -2.35], [Math.PI / 2, 0, 0]);
    add(new THREE.CircleGeometry(0.45, 28), glow(5, 2, 0.6), [0, 0.95, -2.68], [0, Math.PI, 0]);
    sym(s => { box(0.06, 0.85, 1.1, 0.03, P.acc, [s * 0.75, 1.3, -1.6], [0, 0, s * -0.5]); box(1.2, 0.06, 0.8, 0.03, P.acc, [s * 1.05, 0.65, 1.2], [0, 0, s * 0.12]); });
    box(0.06, 0.9, 1.0, 0.03, P.acc, [0, 1.65, -1.7]);
    sym(s => box(0.4, 0.06, 0.05, 0.02, HEAD, [s * 0.35, 0.9, 2.55], [0, s * 0.4, 0]));
    return { wheels: { kind: 'sport', rear: [0.48, 0.5, 1.15, -1.35], front: [0.42, 0.42, 1.0, 1.5] }, driver: [0, 0.82, -0.55], plates: [[-0.93, 0.85, 0.3, 0, -Math.PI / 2], [0.93, 0.85, 0.3, 0, Math.PI / 2]], exhaust: [] };
  },
  monstruo(b, P) { // monster truck
    const { box, tube, sym, add } = b; const C = M.darkMetal; const Y = 1.55;
    box(2.3, 0.65, 4.2, 0.18, P.paint, [0, Y + 0.3, 0]);
    box(2.1, 0.5, 1.3, 0.15, P.paint, [0, Y + 0.85, 0.2]); box(1.75, 0.18, 1.2, 0.06, M.seat, [0, Y + 1.12, 0.2]);
    box(1.9, 0.2, 1.6, 0.06, M.black, [0, Y + 0.68, -1.3]);
    sym(s => { tube([s * 0.95, Y + 1.1, -0.5], [s * 0.95, Y + 2.0, -0.35], 0.07, C); tube([s * 0.95, Y + 2.0, -0.35], [s * 0.95, Y + 1.2, 0.85], 0.06, C); }); tube([-0.95, Y + 2.0, -0.35], [0.95, Y + 2.0, -0.35], 0.07, C);
    box(1.5, 0.14, 0.25, 0.05, M.black, [0, Y + 2.12, -0.35]); for (let i = 0; i < 4; i++) add(new THREE.CircleGeometry(0.1, 16), AMBER, [-0.45 + i * 0.3, Y + 2.12, -0.21]);
    box(2.5, 0.28, 0.3, 0.1, C, [0, Y + 0.1, 2.2]); sym(s => b.lamp(0.18, HEAD, [s * 0.75, Y + 0.42, 2.12]));
    sym(s => { for (const z of [-1.5, 1.5]) { tube([s * 0.8, Y, z], [s * 1.35, 1.0, z], 0.1, P.acc); tube([s * 0.6, Y - 0.1, z - 0.2], [s * 1.3, 1.05, z + 0.1], 0.06, M.chrome); } });
    sym(s => { add(new THREE.CylinderGeometry(0.13, 0.1, 1.1, 14), M.chrome, [s * 0.7, Y + 1.0, -2.0]); });
    return { wheels: { kind: 'monster', rear: [1.05, 0.9, 1.5, -1.5], front: [1.05, 0.9, 1.5, 1.5] }, driver: [0, Y + 0.55, -0.15], plates: [[-1.16, Y + 0.35, 0.3, 0, -Math.PI / 2], [1.16, Y + 0.35, 0.3, 0, Math.PI / 2]], exhaust: [] };
  }
};
Object.assign(BODIES, {
  formula(b, P) { // monoplaza tipo Fórmula
    const { box, sym, add, tube } = b;
    add(new THREE.CapsuleGeometry(0.42, 3.4, 8, 20), P.paint, [0, 0.5, 0.1], [Math.PI / 2, 0, 0], [1.25, 1, 0.75]);
    add(new THREE.ConeGeometry(0.42, 1.2, 20), P.paint, [0, 0.45, 2.4], [Math.PI / 2, 0, 0], [1.25, 1, 0.65]);
    box(2.5, 0.06, 0.55, 0.03, P.acc, [0, 0.25, 2.55]); sym(s => box(0.06, 0.32, 0.55, 0.02, P.acc, [s * 1.25, 0.36, 2.55]));
    sym(s => box(0.55, 0.38, 1.6, 0.15, P.paint, [s * 0.62, 0.5, -0.45]));
    box(0.95, 0.5, 0.9, 0.2, M.seat, [0, 0.72, -0.25]);
    tube([0, 1.0, 0.35], [0, 1.45, -0.35], 0.05, M.darkMetal); sym(s => tube([s * 0.35, 0.8, -0.6], [0, 1.45, -0.35], 0.05, M.darkMetal));
    add(new THREE.CylinderGeometry(0.22, 0.28, 0.5, 14), P.acc, [0, 1.15, -0.85], [0.2, 0, 0]);
    box(2.2, 0.08, 0.6, 0.04, P.acc, [0, 1.25, -2.05], [0.15, 0, 0]); sym(s => box(0.05, 0.6, 0.75, 0.02, P.paint, [s * 1.1, 1.05, -2.05])); box(0.1, 0.55, 0.3, 0.03, M.darkMetal, [0, 0.9, -1.95]);
    sym(s => { tube([s * 0.4, 0.5, 1.3], [s * 0.95, 0.42, 1.55], 0.035, M.darkMetal); tube([s * 0.5, 0.5, -1.0], [s * 1.0, 0.45, -1.4], 0.035, M.darkMetal); });
    box(0.3, 0.06, 0.05, 0.02, TAIL, [0, 0.62, -2.08]);
    return { wheels: { kind: 'slick', rear: [0.52, 0.66, 1.15, -1.4], front: [0.44, 0.5, 1.1, 1.55] }, driver: [0, 0.58, -0.2], plates: [[0, 0.62, 2.0, -1.0, 0], [-0.9, 0.55, -0.45, 0, -Math.PI / 2], [0.9, 0.55, -0.45, 0, Math.PI / 2]], exhaust: [[0, 0.7, -1.75]] };
  },
  rally(b, P) { // hatchback de rally
    const { box, sym, add } = b;
    box(2.2, 0.62, 3.8, 0.22, P.paint, [0, 0.78, 0]);
    box(1.9, 0.5, 1.8, 0.2, P.paint, [0, 1.3, -0.5]); box(1.6, 0.12, 1.4, 0.05, M.seat, [0, 1.58, -0.5]);
    add(new RBG(1.75, 0.5, 0.05, 3, 0.02), GLASS, [0, 1.3, 0.45], [-0.6, 0, 0]);
    box(0.5, 0.14, 0.55, 0.05, M.black, [0, 1.62, -0.2]);
    box(2.0, 0.07, 0.45, 0.03, P.acc, [0, 1.6, -1.45]);
    box(2.25, 0.1, 1.2, 0.04, P.acc, [0, 0.9, 1.2]);
    for (let i = 0; i < 4; i++) b.lamp(0.14, HEAD, [-0.66 + i * 0.44, 1.05, 1.92]);
    sym(s => { box(0.5, 0.45, 0.05, 0.02, M.black, [s * 0.95, 0.4, -1.75]); box(0.2, 0.12, 0.05, 0.03, TAIL, [s * 0.85, 0.98, -1.92]); for (const z of [-1.3, 1.3]) add(new THREE.TorusGeometry(0.58, 0.07, 8, 30, Math.PI), M.black, [s * 1.1, 0.5, z], [0, Math.PI / 2, 0]); });
    box(2.3, 0.18, 0.22, 0.06, M.darkMetal, [0, 0.45, 1.95]);
    return { wheels: { kind: 'offroad', rear: [0.52, 0.5, 1.1, -1.3], front: [0.52, 0.5, 1.1, 1.3] }, driver: [0, 1.0, -0.55], plates: [[-1.11, 0.85, 0.2, 0, -Math.PI / 2], [1.11, 0.85, 0.2, 0, Math.PI / 2]], exhaust: [[0.6, 0.45, -1.95]] };
  },
  muscle(b, P) { // muscle car americano
    const { box, sym, add, tube } = b;
    box(2.3, 0.55, 4.6, 0.18, P.paint, [0, 0.66, 0]);
    box(0.9, 0.18, 1.2, 0.08, M.darkMetal, [0, 1.0, 1.3]); add(new THREE.CylinderGeometry(0.18, 0.22, 0.25, 14), M.chrome, [0, 1.15, 1.3]);
    sym(s => box(0.28, 0.02, 4.4, 0.01, P.acc, [s * 0.3, 0.945, 0]));
    box(1.95, 0.22, 1.5, 0.08, M.seat, [0, 0.95, -0.55]); add(new RBG(1.9, 0.42, 0.05, 3, 0.02), GLASS, [0, 1.15, 0.35], [-0.55, 0, 0]);
    box(2.1, 0.25, 0.08, 0.04, M.black, [0, 0.72, 2.3]); for (let i = 0; i < 6; i++) box(0.05, 0.18, 0.05, 0.02, M.chrome, [-0.5 + i * 0.2, 0.72, 2.34]);
    sym(s => { b.lamp(0.15, HEAD, [s * 0.8, 0.72, 2.34]); box(0.5, 0.12, 0.05, 0.03, TAIL, [s * 0.65, 0.78, -2.31]); });
    box(2.0, 0.07, 0.4, 0.03, P.acc, [0, 1.05, -2.15]); sym(s => box(0.06, 0.14, 0.3, 0.02, P.acc, [s * 0.9, 0.98, -2.15]));
    tube([-1.1, 0.42, 2.32], [1.1, 0.42, 2.32], 0.07, M.chrome); tube([-1.1, 0.42, -2.32], [1.1, 0.42, -2.32], 0.07, M.chrome);
    sym(s => { for (const z of [-1.5, 1.5]) add(new THREE.TorusGeometry(0.6, 0.06, 8, 30, Math.PI), M.black, [s * 1.14, 0.52, z], [0, Math.PI / 2, 0]); tube([s * 1.05, 0.35, 0.6], [s * 1.05, 0.35, -1.0], 0.07, M.chrome); });
    return { wheels: { kind: 'sport', rear: [0.56, 0.62, 1.12, -1.5], front: [0.5, 0.52, 1.08, 1.5] }, driver: [0, 0.66, -0.55], plates: [[-1.16, 0.65, 0.4, 0, -Math.PI / 2], [1.16, 0.65, 0.4, 0, Math.PI / 2]], exhaust: [[-0.6, 0.35, -2.35], [0.6, 0.35, -2.35]] };
  },
  bomberos(b, P) { // camión de bomberos
    const { box, sym, add, tube } = b; const red = std({ color: 0xd7261e, roughness: 0.35, metalness: 0.2 }); const C = M.chrome;
    box(2.3, 1.1, 4.6, 0.15, red, [0, 1.25, -0.1]);
    box(2.2, 0.9, 1.5, 0.15, red, [0, 1.95, 1.4]); box(1.7, 0.2, 1.1, 0.06, M.seat, [0, 2.42, 1.15]); add(new RBG(1.9, 0.5, 0.05, 3, 0.02), GLASS, [0, 2.15, 2.15]);
    for (let i = 0; i < 3; i++) box(2.32, 0.06, 4.4, 0.02, i === 1 ? std({ color: 0xffffff, roughness: 0.5 }) : C, [0, 0.95 + i * 0.25, -0.1]);
    sym(s => { for (let i = 0; i < 3; i++) box(0.05, 0.6, 0.9, 0.04, C, [s * 1.16, 1.35, -1.6 + i * 1.0]); });
    sym(s => { box(0.4, 0.18, 0.2, 0.06, glow(4, 0.3, 0.2), [s * 0.55, 2.5, 1.85]); box(0.4, 0.18, 0.2, 0.06, glow(0.4, 1, 5), [s * 0.15 - 0.0, 2.5, 1.85]); });
    const lad = [[-0.45, 2.05, -2.2], [0.45, 2.05, -2.2]]; sym(s => tube([s * 0.45, 2.0, -2.3], [s * 0.45, 2.3, 0.6], 0.05, C)); for (let i = 0; i < 8; i++) { const z = -2.2 + i * 0.38; tube([-0.45, 2.02 + i * 0.037, z], [0.45, 2.02 + i * 0.037, z], 0.03, C); }
    add(new THREE.CylinderGeometry(0.35, 0.35, 1.6, 18), C, [0, 1.95, -1.2], [0, 0, Math.PI / 2]);
    box(2.4, 0.3, 0.3, 0.1, C, [0, 0.62, 2.25]); sym(s => b.lamp(0.17, HEAD, [s * 0.78, 1.05, 2.16]));
    return { wheels: { kind: 'offroad', rear: [0.62, 0.62, 1.2, -1.5], front: [0.62, 0.56, 1.2, 1.5] }, driver: [0, 1.8, 1.25], plates: [[-1.16, 1.3, 0.3, 0, -Math.PI / 2], [1.16, 1.3, 0.3, 0, Math.PI / 2]], exhaust: [[0.85, 0.5, -2.45]] };
  },
  hover(b, P) { // aerodeslizador futurista
    const { box, sym, add } = b;
    add(new THREE.SphereGeometry(1, 36, 20), P.paint, [0, 0.95, 0], null, [1.25, 0.42, 2.2]);
    add(new THREE.TorusGeometry(1, 0.06, 8, 60), glow(0.6, 2.6, 4), [0, 0.92, 0], [Math.PI / 2, 0, 0], [1.27, 2.22, 1]);
    add(new THREE.SphereGeometry(0.8, 28, 16, 0, Math.PI * 2, 0, Math.PI / 2), GLASS, [0, 1.15, -0.1], null, [0.9, 0.8, 1.4]);
    sym(s => { box(1.2, 0.06, 0.9, 0.03, P.acc, [s * 1.3, 1.0, -1.2], [0, s * -0.3, s * -0.15]); box(0.06, 0.7, 0.8, 0.03, P.acc, [s * 0.5, 1.45, -1.8], [0, 0, s * -0.3]); });
    sym(s => { add(new THREE.CylinderGeometry(0.3, 0.38, 0.8, 18, 1, true), M.chrome, [s * 0.55, 1.0, -2.0], [Math.PI / 2, 0, 0]); add(new THREE.CircleGeometry(0.28, 18), glow(1, 3, 5), [s * 0.55, 1.0, -2.41], [0, Math.PI, 0]); });
    sym(s => box(0.5, 0.06, 0.05, 0.02, glow(1.5, 3.5, 5), [s * 0.45, 0.98, 2.15], [0, s * 0.35, 0]));
    return { wheels: { kind: 'hover', rear: [0.5, 0.5, 1.0, -1.2], front: [0.5, 0.5, 1.0, 1.2] }, driver: [0, 0.82, -0.2], plates: [[-1.24, 0.95, 0.4, 0, -Math.PI / 2], [1.24, 0.95, 0.4, 0, Math.PI / 2]], exhaust: [] };
  }
});
export const KART_BODIES = Object.keys(BODIES);

export function makeKart(id, opts = {}) {
  const c = CHARS[id]; const pt = opts.paint; const [bodyHex, accHex] = pt ? [pt.body, pt.acc] : c.kart;
  const fin = (hex) => pt?.finish === 'metal' ? std({ color: hex, metalness: 0.9, roughness: 0.18 }) : pt?.finish === 'mate' ? std({ color: hex, metalness: 0.1, roughness: 0.75 }) : phys({ color: hex, metalness: 0.3, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.03, sheen: 0.25, sheenColor: new THREE.Color(0xffffff) });
  const paint = fin(bodyHex); const acc = pt?.neon ? glow(...pt.neon) : fin(accHex);
  const rimO = opts.rim; const rimM = !rimO ? M.chrome : rimO.neon ? glow(...rimO.neon) : rimO.metal ? std({ color: rimO.color, metalness: 1, roughness: 0.2 }) : phys({ color: rimO.color, roughness: 0.3, clearcoat: 1 });
  const hub = phys({ color: accHex, metalness: 0.5, roughness: 0.25, clearcoat: 1 });
  const k = new THREE.Group(); const chassis = new THREE.Group(); k.add(chassis);
  const body = BODIES[opts.body] ? opts.body : 'classic'; const b = builder(chassis);
  const spec = BODIES[body](b, { paint, acc, accHex });
  // número de carrera
  const nm = numberMat(c.num, '#' + accHex.toString(16).padStart(6, '0'));
  for (const [x, y, z, rx, ry] of spec.plates) b.add(new THREE.CircleGeometry(0.27, 32), nm, [x + Math.sign(x) * 0.01, y, z + (x ? 0 : 0.01)], [rx, ry, 0]);
  // escapes (con fuego cuando hay turbo)
  for (const [x, y, z] of spec.exhaust) { b.add(new THREE.CylinderGeometry(0.11, 0.13, 0.5, 18, 1, true), M.chrome, [x, y, z + 0.15], [Math.PI / 2 + 0.25, 0, 0]); b.add(new THREE.CircleGeometry(0.1, 18), opts.boost ? glow(6, 2.2, 0.4) : glow(1.2, 0.3, 0.05), [x, y - 0.06, z - 0.1], [Math.PI - 0.25, 0, 0]);
    if (opts.boost) { const cone = b.add(new THREE.ConeGeometry(0.15, 1.3, 18, 1, true), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 1.6, 0.3), toneMapped: false, transparent: true, opacity: 0.85, side: THREE.DoubleSide }), [x, y - 0.15, z - 0.7], [-Math.PI / 2 - 0.25, 0, 0]); cone.castShadow = false; b.add(new THREE.ConeGeometry(0.07, 0.8, 14), glow(6, 6, 4), [x, y - 0.1, z - 0.45], [-Math.PI / 2 - 0.25, 0, 0]); } }
  if (body === 'cohete' && opts.boost) { const cone = b.add(new THREE.ConeGeometry(0.42, 2.2, 20, 1, true), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 1.6, 0.3), toneMapped: false, transparent: true, opacity: 0.85, side: THREE.DoubleSide }), [0, 0.95, -3.7], [-Math.PI / 2, 0, 0]); cone.castShadow = false; }
  if (pt?.neon) b.add(new THREE.PlaneGeometry(1.9, 3.4), new THREE.MeshBasicMaterial({ color: new THREE.Color(...pt.neon).multiplyScalar(0.35), toneMapped: false, transparent: true, opacity: 0.55, depthWrite: false }), [0, 0.08, 0], [-Math.PI / 2, 0, 0]);
  // ruedas
  const { kind, rear, front } = spec.wheels; const wr = [];
  for (const s of [-1, 1]) {
    const rw = makeWheel(kind, rear[0], rear[1], hub, rimM, acc); rw.position.set(s * rear[2], rear[0], rear[3]); rw.userData.r = rear[0]; k.add(rw); wr.push(rw);
    const fw = makeWheel(kind, front[0], front[1], hub, rimM, acc); fw.position.set(s * front[2], front[0], front[3]); fw.rotation.y = opts.steer || 0; fw.userData.r = front[0]; k.add(fw);
  }
  if (spec.spare) { const sp = makeWheel('offroad', 0.5, 0.4, hub, rimM, acc); sp.position.set(...spec.spare); sp.rotation.y = Math.PI / 2; chassis.add(sp); }
  if (!opts.noDriver) { const ch = makeCharacter(id); ch.scale.setScalar(1.32); ch.position.set(...spec.driver); k.add(ch); k.userData.char = ch; }
  if (opts.silhouette) { const sm = new THREE.MeshStandardMaterial({ color: 0x120a22, roughness: 0.5, metalness: 0.2 }); k.traverse(o => { if (o.isMesh) o.material = sm; }); }
  k.traverse(o => { if (o.isMesh) { const tr = o.material && o.material.transparent; o.castShadow = !tr; o.receiveShadow = true; } });
  k.userData = { ...k.userData, chassis, rearWheels: wr };
  return k;
}
