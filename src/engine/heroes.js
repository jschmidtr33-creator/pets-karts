// Pilotos humanoides: superhéroes, princesas, rudos, robots y guerreros.
// Proporciones heroicas (cabeza pequeña, torso ancho) en el mismo marco que los pilotos animales:
// origen en el asiento, +z hacia el volante, manos en (±0.3, 0.2, 0.72).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
const V3 = THREE.Vector3;
const phys = (o) => new THREE.MeshPhysicalMaterial(o);
const std = (o) => new THREE.MeshStandardMaterial(o);
const glowM = (hex, k = 2.4) => new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k), toneMapped: false });
const cloth = (hex, o = {}) => phys({ color: hex, roughness: 0.5, clearcoat: 0.35, clearcoatRoughness: 0.4, ...o });
const shiny = (hex, o = {}) => phys({ color: hex, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.08, ...o });
const skin = (hex) => phys({ color: new THREE.Color(hex).offsetHSL(0, 0.08, -0.04), roughness: 0.5, clearcoat: 0.2 });
const hairM = (hex) => phys({ color: hex, roughness: 0.42, sheen: 0.8, sheenColor: new THREE.Color(hex).lerp(new THREE.Color(0xffffff), 0.45), clearcoat: 0.4 });
const metal = (hex, r = 0.22) => std({ color: hex, metalness: 1, roughness: r });
const MT = { white: phys({ color: 0xffffff, roughness: 0.2, clearcoat: 0.8 }), black: phys({ color: 0x0b0a10, roughness: 0.1, clearcoat: 1 }), gold: metal(0xffc94a, 0.2), silver: metal(0xe6e8ef, 0.16), chrome: metal(0xffffff, 0.1), dark: metal(0x3a3d46, 0.32), hi: new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 3, 3), toneMapped: false }) };

function sph(r, mat, pos, scale, seg = 28) { const m = new THREE.Mesh(new THREE.SphereGeometry(r, seg, Math.round(seg * 0.7)), mat); if (pos) m.position.set(...pos); if (scale) m.scale.set(...scale); return m; }
const P = (m, x, y, z, rx = 0, ry = 0, rz = 0) => { m.position.set(x, y, z); m.rotation.set(rx, ry, rz); return m; };
// cápsula entre dos puntos (extremidades)
function limb(a, b, r, mat, r2 = r) {
  const A = new V3(...a), B = new V3(...b); const len = A.distanceTo(B);
  const m = new THREE.Mesh(r2 === r ? new THREE.CapsuleGeometry(r, len, 6, 14) : new THREE.CylinderGeometry(r2, r, len, 14), mat);
  m.position.copy(A).add(B).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(new V3(0, 1, 0), B.clone().sub(A).normalize()); return m;
}
function shapeMesh(pts, mat, depth = 0.03, s = 1) { const sh = new THREE.Shape(); pts.forEach(([x, y], i) => i ? sh.lineTo(x * s, y * s) : sh.moveTo(x * s, y * s)); return new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 2 }), mat); }
const star = (n = 5, R = 1, r = 0.42) => Array.from({ length: n * 2 + 1 }, (_, i) => { const a = i / (n * 2) * Math.PI * 2 + Math.PI / 2, q = i % 2 ? r : R; return [Math.cos(a) * q, Math.sin(a) * q]; });
const EMBLEMS = {
  bolt: [[0.15, 1], [-0.45, -0.05], [-0.02, -0.05], [-0.2, -1], [0.45, 0.15], [0.03, 0.15], [0.15, 1]],
  star: star(), diamond: [[0, 1], [0.7, 0], [0, -1], [-0.7, 0], [0, 1]],
  shield: [[-0.8, 0.9], [0.8, 0.9], [0.8, 0.1], [0, -1], [-0.8, 0.1], [-0.8, 0.9]],
  flame: [[0, 1], [0.35, 0.35], [0.6, -0.2], [0.4, -0.8], [0, -1], [-0.4, -0.8], [-0.6, -0.2], [-0.3, 0.2], [-0.15, -0.1], [0, 1]],
  hex: Array.from({ length: 7 }, (_, i) => [Math.cos(i / 6 * Math.PI * 2) * 0.9, Math.sin(i / 6 * Math.PI * 2) * 0.9]),
  snow: star(6, 1, 0.3)
};

// ---------- elenco ----------
export const HERO_CHARS = {
  voltio: { name: 'Capitán Voltio', breed: 'Superhéroe', vibe: 'Valiente', kart: [0x1f4fd6, 0xd7261e], num: 1, st: [4, 4, 4, 4] },
  rubi:   { name: 'Princesa Rubí', breed: 'Princesa', vibe: 'Elegante', kart: [0xc8143c, 0xffc94a], num: 3, st: [4, 5, 4, 2] },
  titan:  { name: 'Titán-X', breed: 'Robot de combate', vibe: 'Indestructible', kart: [0x2a2e38, 0xff6a00], num: 100, st: [4, 2, 3, 5] },
  aurora: { name: 'Aurora', breed: 'Superheroína', vibe: 'Veloz', kart: [0x6a2cd6, 0x19d3c5], num: 11, st: [5, 4, 4, 2] },
  brutus: { name: 'Brutus', breed: 'Motociclista', vibe: 'Rudo', kart: [0x1b1b1f, 0xff7a1a], num: 13, st: [5, 3, 2, 5] },
  jade:   { name: 'Princesa Jade', breed: 'Princesa guerrera', vibe: 'Ágil', kart: [0x1f8a5a, 0xffc94a], num: 8, st: [4, 5, 5, 2] },
  rex:    { name: 'Rex', breed: 'Mercenario', vibe: 'Implacable', kart: [0x4a5a2a, 0xd7261e], num: 45, st: [5, 4, 3, 4] },
  nexus:  { name: 'Nexus', breed: 'Androide', vibe: 'Calculadora', kart: [0xf2f4f8, 0x19d3ff], num: 101, st: [4, 5, 5, 3] },
  acero:  { name: 'Sir Acero', breed: 'Caballero', vibe: 'Noble', kart: [0x8a94a6, 0x1f3f8a], num: 12, st: [4, 3, 4, 5] },
  freya:  { name: 'Freya', breed: 'Vikinga', vibe: 'Feroz', kart: [0x6b3a1e, 0x2f7de0], num: 7, st: [5, 4, 3, 4] },
  ignea:  { name: 'Ígnea', breed: 'Heroína de fuego', vibe: 'Ardiente', kart: [0x1b1214, 0xff5a1f], num: 77, st: [5, 5, 4, 3] }
};
export const HERO_ORDER = ['voltio', 'rubi', 'titan', 'aurora', 'brutus', 'jade', 'rex', 'nexus', 'acero', 'freya', 'ignea'];
export const HERO_PRICE = { voltio: 0, rubi: 0, titan: 0, aurora: 250, brutus: 300, jade: 400, rex: 600, nexus: 700, acero: 900, freya: 1100, ignea: 1400 };
export const HERO_VOICE = { voltio: ['hero', 0.9], rubi: ['hero', 1.5], titan: ['robot', 0.6], aurora: ['hero', 1.45], brutus: ['hero', 0.7], jade: ['hero', 1.55], rex: ['hero', 0.8], nexus: ['robot', 1.2], acero: ['hero', 0.85], freya: ['hero', 1.35], ignea: ['hero', 1.4] };

const S = {
  voltio: { skin: 0xe8b48f, suit: 0x1f4fd6, acc: 0xd7261e, belt: 0xffc94a, emblem: ['bolt', 0xffc94a], cape: 0xd7261e, hair: ['quiff', 0x1a1410], mask: 0x1f4fd6, iris: 0x2f6fe0, brows: 0x1a1410, jaw: 1.1, boots: 0xd7261e },
  aurora: { skin: 0xf1c7a5, suit: 0x6a2cd6, acc: 0x19d3c5, belt: 0x19d3c5, emblem: ['star', 0x7ff6ee], cape: 0x19d3c5, hair: ['long', 0xe9ecf5], mask: 0x19d3c5, iris: 0x8a4dff, brows: 0xb9bccb, fem: true, lips: 0xc2486a },
  rubi:   { skin: 0xd9a07a, gown: 0xc8143c, acc: 0xffc94a, hair: ['wavy', 0x5a3018], crown: 'tiara', gem: 0xff1f4f, iris: 0x5a3a1e, brows: 0x3d2010, fem: true, lips: 0xd2456a, earrings: 0xffc94a },
  jade:   { skin: 0xf0c9a0, gown: 0x1f8a5a, acc: 0xffc94a, hair: ['bun', 0x14110f], pin: 0x2fd48a, iris: 0x2a1a10, brows: 0x14110f, fem: true, lips: 0xc8465a, earrings: 0x2fd48a, armor: true },
  brutus: { skin: 0xc48a62, vest: 0x1b1b1f, shirtless: true, hair: ['bald'], beard: 0x3a2414, shades: true, brows: 0x2a1a10, jaw: 1.18, emblem: ['flame', 0xff7a1a], chain: true, bulk: 1.15, wrist: 0x1b1b1f },
  rex:    { skin: 0xa8704a, suit: 0x4a5a2a, acc: 0x2c3318, hair: ['mohawk', 0xd7261e], patch: true, brows: 0x1a120c, iris: 0x3a6a2a, jaw: 1.12, armor: 0x3b4224, scar: true, belt: 0x2a2418, bulk: 1.08 },
  titan:  { robot: 'titan', suit: 0x6a7282, acc: 0xff6a00, visor: 0xff2a1a, bulk: 1.15 },
  nexus:  { robot: 'nexus', suit: 0xf2f4f8, acc: 0x19d3ff, visor: 0x19d3ff },
  acero:  { knight: true, suit: 0xb8c0cc, acc: 0x1f3f8a, emblem: ['shield', 0xffc94a], plume: 0xd7261e, bulk: 1.08 },
  freya:  { skin: 0xf3cfb3, suit: 0x6b3a1e, acc: 0x2f7de0, hair: ['braids', 0xc2461a], helm: 'viking', fur: 0xe8dcc8, iris: 0x2f7de0, brows: 0x9a3412, fem: true, lips: 0xb84a4a, belt: 0x3a2414, emblem: ['snow', 0xbfe6ff] },
  ignea:  { skin: 0xd99a6e, suit: 0x1b1214, acc: 0xff5a1f, belt: 0xff5a1f, emblem: ['flame', 0xffb21f], hair: ['flame', 0xff7a1a], iris: 0xff7a1a, brows: 0x2a1208, fem: true, lips: 0x9a2a2a, glowEyes: false }
};

function eye(g, sx, o) {
  const e = new THREE.Group(); e.position.set(sx * 0.088, 1.135, 0.205); e.rotation.y = sx * 0.18; e.userData.eye = { s: 1, ry: sx * 0.18 };
  e.add(sph(0.048, MT.white, [0, 0, 0], [1.15, o.fem ? 0.78 : 0.62, 0.45], 18));
  e.add(sph(0.03, shiny(o.iris || 0x4a3020, { roughness: 0.12 }), [0, -0.003, 0.016], [1, 1.05, 0.5], 16));
  e.add(sph(0.016, MT.black, [0, -0.003, 0.024], [1, 1, 0.5], 12));
  e.add(sph(0.008, MT.hi, [0.01, 0.01, 0.03], null, 8));
  // párpado superior (línea) y pestañas
  const lid = new THREE.Mesh(new THREE.TorusGeometry(0.05, o.fem ? 0.008 : 0.006, 5, 16, Math.PI * 0.9), MT.black); lid.position.set(0, 0.002, 0.008); lid.rotation.z = Math.PI * 0.05; lid.scale.set(1.15, o.fem ? 0.78 : 0.62, 1); e.add(lid);
  if (o.fem) { const l = limb([sx * 0.045, 0.02, 0.01], [sx * 0.075, 0.04, 0.0], 0.006, MT.black); e.add(l); }
  g.add(e);
}
function brow(g, sx, col, ang = 0.12, th = 0.014) { g.add(P(new THREE.Mesh(new THREE.CapsuleGeometry(th, 0.07, 4, 8), hairM(col)), sx * 0.09, 1.19, 0.222, 0, sx * 0.2, Math.PI / 2 + sx * ang)); }

function hair(g, kind, col) {
  const h = hairM(col);
  if (kind === 'bald') return;
  if (kind === 'flame') { const gm = glowM(col, 2.2), gm2 = glowM(0xffd23f, 2.4); g.add(cap(0.262, gm, 1.15, -0.5, [1.02, 1.05, 1.02])); for (let i = 0; i < 9; i++) { const a = (i / 8 - 0.5) * 2.4; const c = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.34 - Math.abs(a) * 0.05, 10), i % 2 ? gm2 : gm); P(c, Math.sin(a) * 0.17, 1.36, -0.06 - Math.cos(a) * 0.08, -0.6, 0, -a * 0.35); g.add(c); } return; }
  // casquete
  g.add(cap(0.264, h, 1.15, -0.45, [1.04, 1.08, 1.04]));
  g.add(sph(0.22, h, [0, 1.12, -0.11], [1.12, 1.05, 0.9]));
  if (kind === 'quiff') { g.add(P(new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.18, 6, 12), h), 0.02, 1.34, 0.1, 1.2, 0, 0.15)); g.add(P(new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.018, 6, 12, Math.PI * 1.4), h), -0.06, 1.25, 0.23, 0, 0.3, 0.6)); for (const sx of [-1, 1]) g.add(sph(0.06, h, [sx * 0.23, 1.12, 0.02], [0.5, 1.2, 1])); }
  if (kind === 'long' || kind === 'wavy') { g.add(sph(0.25, h, [0, 0.96, -0.13], [1.15, 1.5, 0.75])); for (const sx of [-1, 1]) { for (let k = 0; k < (kind === 'wavy' ? 4 : 1); k++) g.add(kind === 'wavy' ? sph(0.075, h, [sx * (0.2 + (k % 2) * 0.04), 1.08 - k * 0.12, 0.02 - k * 0.03]) : limb([sx * 0.2, 1.2, 0.04], [sx * 0.24, 0.72, -0.02], 0.065, h)); } g.add(P(new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.2, 6, 12), h), 0.06, 1.3, 0.17, 0.2, 0, 1.2)); }
  if (kind === 'bun') { g.add(sph(0.12, h, [0, 1.36, -0.12])); g.add(torus(0.12, 0.02, h, [0, 1.36, -0.12], [Math.PI / 2, 0, 0])); for (const sx of [-1, 1]) g.add(sph(0.06, h, [sx * 0.22, 1.12, 0.04], [0.5, 1.3, 1])); }
  if (kind === 'mohawk') { g.children.pop(); g.children.pop(); const st = hairM(0x2a1a10); g.add(cap(0.256, phys({ color: 0x3a2618, roughness: 0.9 }), 1.15, -0.45, [1.02, 1.04, 1.02])); for (let i = 0; i < 6; i++) { const c = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.2, 8), h); P(c, 0, 1.4 - Math.abs(i - 1.5) * 0.02, 0.14 - i * 0.07, -0.25 - i * 0.12, 0, 0); g.add(c); } void st; }
  if (kind === 'braids') { g.add(P(new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.18, 6, 12), h), 0, 1.3, 0.17, 0.4, 0, 1.3)); for (const sx of [-1, 1]) { for (let k = 0; k < 5; k++) g.add(sph(0.055 - k * 0.004, h, [sx * (0.22 + k * 0.012), 1.0 - k * 0.085, 0.02 + k * 0.02], [1, 1.2, 1])); g.add(sph(0.025, MT.gold, [sx * 0.27, 0.6, 0.11], [1.4, 0.8, 1.4])); } }
}
// casquete (media esfera inclinada): cubre cráneo sin tapar la cara
function cap(r, mat, y = 1.15, tilt = -0.42, sc = [1, 1, 1], z = -0.015) { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.56), mat); m.position.set(0, y, z); m.rotation.x = tilt; m.scale.set(...sc); return m; }
function torus(R, r, mat, pos, rot) { const m = new THREE.Mesh(new THREE.TorusGeometry(R, r, 8, 24), mat); m.position.set(...pos); if (rot) m.rotation.set(...rot); return m; }

function face(g, o) {
  const sk = skin(o.skin); const jaw = o.jaw || 1;
  g.add(limb([0, 0.82, -0.01], [0, 0.98, 0.0], 0.085 * (o.bulk || 1), sk));
  g.add(sph(0.25, sk, [0, 1.14, 0], [0.92, 1.05, 0.98]));
  g.add(sph(0.19, sk, [0, 1.02, 0.045], [0.95 * jaw, 0.82, 0.95])); // mandíbula
  g.add(sph(0.035, sk, [0, 1.07, 0.245], [0.8, 1.1, 0.9])); // nariz
  for (const sx of [-1, 1]) g.add(sph(0.045, sk, [sx * 0.235, 1.12, 0.0], [0.5, 1, 0.8])); // orejas
  for (const sx of [-1, 1]) eye(g, sx, o);
  for (const sx of [-1, 1]) brow(g, sx, o.brows || 0x2a1a10, o.fem ? 0.08 : (o.shades ? 0 : 0.16), o.fem ? 0.011 : 0.016);
  // boca: sonrisa confiada asimétrica
  const lip = o.lips ? shiny(o.lips, { roughness: 0.35 }) : phys({ color: new THREE.Color(o.skin).multiplyScalar(0.62), roughness: 0.6 });
  const m = new THREE.Mesh(new THREE.TorusGeometry(0.055, o.lips ? 0.013 : 0.009, 6, 16, Math.PI * 0.75), lip); P(m, 0.008, 1.0, 0.212, 0, 0, Math.PI * 1.13); m.scale.set(1, 0.45, 1); g.add(m);
  if (o.fem) { for (const sx of [-1, 1]) g.add(sph(0.04, phys({ color: 0xff8fa8, roughness: 0.7, transparent: false }), [sx * 0.15, 1.05, 0.17], [1.2, 0.6, 0.4])); }
  if (o.earrings) for (const sx of [-1, 1]) g.add(sph(0.022, shiny(o.earrings), [sx * 0.24, 1.06, 0.01]));
  if (o.beard) { const b = hairM(o.beard); g.add(sph(0.2, b, [0, 0.99, 0.05], [1.0 * jaw, 0.75, 0.95])); g.add(P(new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.02, 6, 14, Math.PI), b), 0, 1.035, 0.225, 0, 0, Math.PI)); g.add(sph(0.05, lip, [0, 1.0, 0.24], [1.1, 0.35, 0.5])); }
  if (o.shades) { const sm = shiny(0x0b0a10, { roughness: 0.05 }); for (const sx of [-1, 1]) g.add(sph(0.062, sm, [sx * 0.09, 1.13, 0.215], [1.25, 0.75, 0.35])); g.add(P(new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.018, 0.02), sm), 0, 1.16, 0.228)); }
  if (o.mask) { const mm = shiny(o.mask); const msk = shapeMesh([[-1, 0.3], [-0.5, 0.55], [0, 0.35], [0.5, 0.55], [1, 0.3], [0.85, -0.25], [0.3, -0.25], [0, 0.0], [-0.3, -0.25], [-0.85, -0.25], [-1, 0.3]], mm, 0.015, 0.17); P(msk, 0, 1.13, 0.2, -0.05, 0, 0); const bent = msk.geometry; bent.computeBoundingBox(); const pos = bent.attributes.position; for (let i = 0; i < pos.count; i++) { const x = pos.getX(i); pos.setZ(i, pos.getZ(i) - x * x * 1.6); } bent.computeVertexNormals(); g.add(msk); }
  if (o.patch) { g.add(sph(0.055, MT.black, [0.09, 1.135, 0.22], [1.1, 1, 0.35])); g.add(limb([-0.24, 1.22, 0.0], [0.24, 1.05, 0.05], 0.009, MT.black)); }
  if (o.scar) g.add(P(new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.11, 0.01), phys({ color: 0x7a3a2a })), -0.09, 1.12, 0.238, 0, 0, 0.3));
  if (o.visor) { const vm = phys({ color: o.visor, roughness: 0.05, clearcoat: 1, metalness: 0.4, transparent: false }); const v = sph(0.27, vm, [0, 1.15, 0.03], [0.98, 0.42, 1.0]); g.add(v); }
}

function torso(g, o, mats) {
  const bulk = o.bulk || 1; const { suit, acc } = mats;
  // pecho en V y cintura
  g.add(sph(0.27, suit, [0, 0.58, -0.01], [1.38 * bulk, 0.92, 0.82]));
  g.add(sph(0.24, suit, [0, 0.36, 0], [1.12 * bulk, 1.0, 0.8]));
  g.add(sph(0.23, suit, [0, 0.13, 0.02], [1.1, 0.7, 0.85]));
  // hombros (deltoides)
  for (const sx of [-1, 1]) g.add(sph(0.13 * bulk, o.armor ? mats.armor : suit, [sx * 0.37 * bulk, 0.68, -0.01], [1.1, 0.95, 1]));
  // cinturón
  if (o.belt) { const b = torus(0.26, 0.035, shiny(o.belt), [0, 0.2, 0.02], [Math.PI / 2, 0, 0]); b.scale.set(1.08, 0.86, 1); g.add(b); g.add(P(new THREE.Mesh(new RoundedBoxGeometry(0.11, 0.08, 0.03, 2, 0.012), MT.gold), 0, 0.2, 0.235)); }
  // emblema
  if (o.emblem) { const [k, c] = o.emblem; const em = shapeMesh(EMBLEMS[k], k === 'flame' || k === 'snow' ? glowM(c, 1.6) : shiny(c, { metalness: 0.6, roughness: 0.2 }), 0.025, 0.085); P(em, 0, 0.58, 0.215, -0.32, 0, 0); g.add(em); }
}
function arms(g, o, mats, bare) {
  const bulk = o.bulk || 1; const up = bare || mats.suit, fore = bare || mats.suit; const hand = bare || mats.glove;
  for (const sx of [-1, 1]) {
    const sh = [sx * 0.39 * bulk, 0.64, 0], el = [sx * 0.42 * bulk, 0.4, 0.3], wr = [sx * 0.31, 0.24, 0.64];
    g.add(limb(sh, el, 0.078 * bulk, up, 0.1 * bulk)); g.add(sph(0.095 * bulk, up, [sh[0] * 1.02, 0.54, 0.12], [0.9, 1, 1.15])); g.add(sph(0.075 * bulk, up, el)); g.add(limb(el, wr, 0.072 * bulk, fore, 0.062 * bulk));
    if (bare && o.wrist) g.add(torus(0.07, 0.022, cloth(o.wrist), [wr[0] * 0.97, 0.26, 0.6], [0.3, sx * -0.3, 0]));
    else g.add(torus(0.075, 0.022, mats.acc, [wr[0] * 0.98, 0.255, 0.6], [0.3, sx * -0.3, 0]));
    g.add(sph(0.085, hand, [sx * 0.3, 0.21, 0.72], [1, 0.85, 1.15])); g.add(sph(0.038, hand, [sx * 0.23, 0.26, 0.73], [0.9, 1.3, 1]));
  }
}

export function makeHero(id) {
  const o = S[id]; const g = new THREE.Group(); const bulk = o.bulk || 1;
  const mats = { suit: cloth(o.suit ?? o.gown ?? 0x333333), acc: shiny(o.acc ?? 0xffc94a), glove: shiny(o.acc ?? 0x222222, { roughness: 0.4 }), armor: metal(typeof o.armor === 'number' ? o.armor : 0xffc94a, 0.3) };
  // piernas sentadas (casi ocultas en el kart)
  const legM = o.robot || o.knight ? metal(o.suit, 0.3) : cloth(o.gown ? o.gown : (o.vest ? 0x22242c : o.suit));
  for (const sx of [-1, 1]) { g.add(limb([sx * 0.15, 0.04, 0.04], [sx * 0.17, 0.1, 0.55], 0.1 * bulk, legM)); g.add(limb([sx * 0.17, 0.1, 0.55], [sx * 0.17, -0.25, 0.72], 0.08, o.boots ? shiny(o.boots) : legM)); }

  if (o.robot) {
    const body = metal(o.suit, o.robot === 'nexus' ? 0.15 : 0.3), accM = o.robot === 'nexus' ? glowM(o.acc, 1.8) : shiny(o.acc), dark = MT.dark;
    if (o.robot === 'nexus') { body.metalness = 0.2; body.roughness = 0.2; }
    g.add(sph(0.27, body, [0, 0.56, 0], [1.4 * bulk, 0.95, 0.85])); g.add(sph(0.22, dark, [0, 0.3, 0], [1.1, 1, 0.8])); g.add(sph(0.22, body, [0, 0.13, 0.02], [1.15, 0.7, 0.85]));
    // placas pectorales y núcleo
    for (const sx of [-1, 1]) g.add(P(new THREE.Mesh(new RoundedBoxGeometry(0.24, 0.2, 0.05, 3, 0.02), body), sx * 0.13, 0.6, 0.2, -0.3, sx * 0.25, 0));
    g.add(sph(0.06, glowM(o.visor, 2.4), [0, 0.47, 0.21], [1, 1, 0.5]));
    for (const sx of [-1, 1]) { const pad = sph(0.17 * bulk, o.robot === 'titan' ? accM : body, [sx * 0.42 * bulk, 0.7, 0], [1.05, 0.8, 1.05]); g.add(pad); if (o.robot === 'nexus') g.add(limb([sx * 0.2, 0.75, 0.17], [sx * 0.1, 0.35, 0.2], 0.012, accM)); }
    arms(g, o, { suit: dark, acc: accM, glove: body }, null);
    g.children.slice(-12).forEach(m => { if (m.material === dark && m.geometry.type === 'CapsuleGeometry') { /* antebrazos metálicos */ } });
    // cabeza
    const head = new THREE.Group(); g.add(head);
    head.add(limb([0, 0.8, 0], [0, 0.97, 0], 0.08, dark));
    if (o.robot === 'titan') {
      head.add(P(new THREE.Mesh(new RoundedBoxGeometry(0.4, 0.34, 0.4, 4, 0.08), body), 0, 1.14, 0));
      head.add(P(new THREE.Mesh(new RoundedBoxGeometry(0.42, 0.1, 0.1, 3, 0.03), MT.black), 0, 1.16, 0.17));
      const vis = new THREE.Group(); vis.position.set(0, 1.16, 0.22); vis.userData.eye = { s: 1, ry: 0 }; vis.add(P(new THREE.Mesh(new RoundedBoxGeometry(0.34, 0.045, 0.02, 2, 0.01), glowM(o.visor, 2.6)), 0, 0, 0)); head.add(vis);
      head.add(P(new THREE.Mesh(new RoundedBoxGeometry(0.22, 0.12, 0.08, 2, 0.02), dark), 0, 1.02, 0.18)); for (let i = 0; i < 3; i++) head.add(P(new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.012, 0.01), accM), 0, 0.99 + i * 0.03, 0.225));
      for (const sx of [-1, 1]) { head.add(P(new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.06, 16), accM), sx * 0.22, 1.14, 0, 0, 0, Math.PI / 2)); head.add(P(new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.18, 8), MT.chrome), sx * 0.12, 1.38, -0.05, 0, 0, sx * 0.2)); }
      head.add(P(new THREE.Mesh(new RoundedBoxGeometry(0.08, 0.1, 0.36, 2, 0.02), accM), 0, 1.33, 0));
    } else {
      head.add(sph(0.23, body, [0, 1.15, 0], [0.92, 1.12, 1]));
      head.add(sph(0.2, shiny(0x0b0d14, { roughness: 0.05 }), [0, 1.15, 0.085], [0.85, 0.6, 0.82]));
      for (const sx of [-1, 1]) { const e = new THREE.Group(); e.position.set(sx * 0.07, 1.16, 0.245); e.userData.eye = { s: 1, ry: 0 }; e.add(sph(0.035, glowM(o.visor, 2.6), [0, 0, 0], [1.4, 0.7, 0.4], 14)); head.add(e); }
      for (const sx of [-1, 1]) { head.add(sph(0.07, accM, [sx * 0.21, 1.15, 0], [0.4, 1, 1])); head.add(limb([sx * 0.2, 1.3, 0.05], [sx * 0.05, 1.37, 0.12], 0.008, accM)); }
      head.add(limb([0, 1.38, -0.15], [0, 1.0, -0.2], 0.01, accM));
    }
    g.userData.head = head; finish(g); return g;
  }

  if (o.knight) {
    const plate = metal(o.suit, 0.25), tab = cloth(o.acc), gold = MT.gold;
    g.add(sph(0.27, plate, [0, 0.58, -0.01], [1.4 * bulk, 0.94, 0.84])); g.add(sph(0.24, plate, [0, 0.34, 0], [1.12, 1, 0.8])); g.add(sph(0.23, plate, [0, 0.13, 0.02], [1.1, 0.7, 0.85]));
    g.add(P(new THREE.Mesh(new RoundedBoxGeometry(0.34, 0.52, 0.04, 3, 0.02), tab), 0, 0.42, 0.205, -0.2, 0, 0));
    const em = shapeMesh(EMBLEMS.shield, gold, 0.02, 0.09); P(em, 0, 0.5, 0.23, -0.2, 0, 0); g.add(em);
    for (const sx of [-1, 1]) { for (let k = 0; k < 3; k++) g.add(sph(0.16 - k * 0.02, plate, [sx * (0.42 - k * 0.01) * bulk, 0.72 - k * 0.07, 0], [1.1, 0.55, 1.1])); }
    arms(g, o, { suit: plate, acc: gold, glove: plate }, null);
    const head = new THREE.Group(); g.add(head); head.add(limb([0, 0.8, 0], [0, 0.97, 0], 0.09, plate));
    head.add(sph(0.25, plate, [0, 1.15, 0], [0.95, 1.12, 1.02]));
    head.add(P(new THREE.Mesh(new THREE.CylinderGeometry(0.235, 0.22, 0.18, 24), plate), 0, 1.06, 0.01));
    const slit = new THREE.Group(); slit.position.set(0, 1.15, 0.235); slit.userData.eye = { s: 1, ry: 0 }; slit.add(P(new THREE.Mesh(new RoundedBoxGeometry(0.3, 0.035, 0.03, 2, 0.01), MT.black), 0, 0, 0)); head.add(slit);
    for (let i = 0; i < 4; i++) for (const sx of [-1, 1]) head.add(P(new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.012, 0.02), MT.black), sx * 0.06, 1.04 - i * 0.025, 0.226));
    head.add(P(new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.3, 0.03), gold), 0, 1.15, 0.245));
    head.add(P(new THREE.Mesh(new THREE.TorusGeometry(0.245, 0.018, 6, 28), gold), 0, 1.22, 0, Math.PI / 2, 0, 0));
    const pl = shiny(o.plume); for (let k = 0; k < 6; k++) head.add(sph(0.075, pl, [0, 1.42 + Math.sin(k * 0.5) * 0.05, -0.02 - k * 0.07], [0.7, 1, 1.3]));
    g.userData.head = head; finish(g); return g;
  }

  // ---- humanos ----
  const head = new THREE.Group(); g.add(head);
  const skM = skin(o.skin || 0xe0b090);
  if (o.gown) {
    const gown = mats.suit, gold = MT.gold, lace = shiny(o.acc, { metalness: 0.7, roughness: 0.25 });
    g.add(sph(0.2, skM, [0, 0.66, 0.02], [1.15, 0.6, 0.75])); // escote
    g.add(sph(0.255, gown, [0, 0.5, 0], [1.2, 0.85, 0.8])); g.add(sph(0.22, gown, [0, 0.33, 0], [0.98, 1.0, 0.78])); g.add(sph(0.3, gown, [0, 0.08, 0.04], [1.25, 0.7, 1.05]));
    const neck = torus(0.2, 0.018, lace, [0, 0.66, 0.01], [Math.PI / 2 - 0.25, 0, 0]); neck.scale.set(1.35, 0.95, 1); g.add(neck);
    g.add(P(new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.025, 8, 24), lace), 0, 0.24, 0.02, Math.PI / 2, 0, 0));
    g.add(P(shapeMesh(EMBLEMS.diamond, shiny(o.gem || o.pin || 0xff1f4f, { roughness: 0.05 }), 0.02, 0.05), 0, 0.55, 0.205, -0.2, 0, 0));
    for (const sx of [-1, 1]) g.add(sph(0.14, gown, [sx * 0.37, 0.68, 0], [1.1, 0.9, 1.05])); // mangas abullonadas
    if (o.armor) for (const sx of [-1, 1]) g.add(sph(0.13, gold, [sx * 0.37, 0.72, 0], [1.2, 0.55, 1.15]));
    arms(g, o, { suit: skM, acc: lace, glove: shiny(0xfaf3ea) }, null);
    g.add(P(new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.012, 6, 20), gold), 0, 0.72, 0.1, Math.PI / 2 - 0.5, 0, 0)); // collar
  } else if (o.shirtless) {
    const vest = cloth(o.vest, { roughness: 0.35, clearcoat: 0.6 });
    g.add(sph(0.27, skM, [0, 0.58, -0.01], [1.4 * bulk, 0.92, 0.82])); g.add(sph(0.24, skM, [0, 0.36, 0], [1.1 * bulk, 1, 0.8]));
    for (const sx of [-1, 1]) { g.add(sph(0.26, vest, [sx * 0.2, 0.5, -0.02], [0.75, 1.3, 0.9])); }
    g.add(sph(0.23, cloth(0x2a2c36), [0, 0.13, 0.02], [1.15, 0.7, 0.85]));
    g.add(torus(0.26, 0.035, shiny(0x2a1a10), [0, 0.2, 0.02], [Math.PI / 2, 0, 0])); g.add(P(new THREE.Mesh(new RoundedBoxGeometry(0.13, 0.09, 0.03, 2, 0.012), MT.silver), 0, 0.2, 0.25));
    for (const sx of [-1, 1]) g.add(sph(0.14 * bulk, skM, [sx * 0.39 * bulk, 0.68, -0.01], [1.1, 0.95, 1]));
    if (o.chain) for (let k = 0; k < 9; k++) { const a = (k / 8 - 0.5) * 2.2; g.add(torus(0.022, 0.007, MT.silver, [Math.sin(a) * 0.17, 0.66 - Math.cos(a) * 0.12, 0.2 + Math.cos(a) * 0.03], [0, k % 2 ? Math.PI / 2 : 0, 0])); }
    const em = shapeMesh(EMBLEMS.flame, glowM(o.emblem[1], 1.5), 0.02, 0.06); P(em, -0.2, 0.42, 0.18, -0.1, -0.3, 0); g.add(em);
    arms(g, o, mats, skM);
  } else {
    if (o.armor && typeof o.armor === 'number') { mats.armor = cloth(o.armor, { roughness: 0.6 }); }
    torso(g, o, mats);
    if (o.armor && typeof o.armor === 'number') { g.add(P(new THREE.Mesh(new RoundedBoxGeometry(0.5, 0.34, 0.08, 3, 0.03), mats.armor), 0, 0.52, 0.17, -0.25, 0, 0)); for (let i = 0; i < 3; i++) g.add(P(new THREE.Mesh(new RoundedBoxGeometry(0.1, 0.12, 0.05, 2, 0.015), cloth(o.acc)), (i - 1) * 0.13, 0.34, 0.21, -0.1, 0, 0)); g.add(limb([-0.3, 0.68, 0.12], [0.25, 0.2, 0.2], 0.03, cloth(0x2a2418))); }
    if (o.fur) for (const sx of [-1, 1]) g.add(sph(0.16, phys({ color: o.fur, roughness: 0.9, sheen: 1, sheenColor: new THREE.Color(0xffffff) }), [sx * 0.3, 0.73, -0.02], [1.4, 0.7, 1.2]));
    arms(g, o, mats, null);
  }
  if (o.cape) { const cg = new THREE.CylinderGeometry(0.36, 0.62, 1.0, 24, 1, true, Math.PI * 0.62, Math.PI * 0.76); const cm = cloth(o.cape, { side: THREE.DoubleSide }); const c = new THREE.Mesh(cg, cm); c.userData.keep = true; c.position.set(0, 0.25, -0.02); c.rotation.x = 0.25; g.add(c); for (const sx of [-1, 1]) g.add(sph(0.05, MT.gold, [sx * 0.24, 0.72, 0.14])); }
  face(head, o);
  if (o.hair) hair(head, o.hair[0], o.hair[1]);
  if (o.crown === 'tiara') { const t = shapeMesh([[-1, 0], [-0.7, 0.35], [-0.4, 0.2], [0, 0.75], [0.4, 0.2], [0.7, 0.35], [1, 0], [-1, 0]], MT.gold, 0.02, 0.15); P(t, 0, 1.33, 0.1, -0.35, 0, 0); head.add(t); head.add(sph(0.03, shiny(o.gem, { roughness: 0.03 }), [0, 1.39, 0.13], [1, 1.3, 0.6])); }
  if (o.pin) { head.add(limb([-0.15, 1.42, -0.2], [0.15, 1.32, -0.05], 0.012, MT.gold)); head.add(sph(0.035, shiny(o.pin, { roughness: 0.05 }), [0.15, 1.32, -0.05])); head.add(sph(0.035, shiny(o.pin, { roughness: 0.05 }), [-0.15, 1.42, -0.2])); }
  if (o.helm === 'viking') { const hm = metal(0x9aa3b0, 0.3); head.add(cap(0.275, hm, 1.17, -0.3, [1.03, 1.0, 1.04], -0.01)); head.add(torus(0.268, 0.025, MT.gold, [0, 1.2, 0.0], [Math.PI / 2 - 0.3, 0, 0])); head.add(P(new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.12, 0.03), hm), 0, 1.25, 0.25, -0.3, 0, 0)); for (const sx of [-1, 1]) { const horn = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.26, 12), phys({ color: 0xf3e6c8, roughness: 0.4, clearcoat: 0.6 })); P(horn, sx * 0.3, 1.34, 0, 0, 0, -sx * 0.9); head.add(horn); } }
  g.userData.head = head; finish(g); return g;
}
function finish(g) { g.traverse(o => { if (o.isMesh) o.castShadow = true; }); }
