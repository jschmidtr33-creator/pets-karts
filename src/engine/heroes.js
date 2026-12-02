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
// extremidad continua (sin uniones visibles): tubo por curva con radio variable
function tubeVar(pts, radii, mat, seg = 22, rad = 16) {
  const curve = new THREE.CatmullRomCurve3(pts.map(p => new V3(...p))); const geo = new THREE.TubeGeometry(curve, seg, 1, rad, false);
  const rAt = (t) => { const f = t * (radii.length - 1), i = Math.min(radii.length - 2, Math.floor(f)), u = f - i, k = u * u * (3 - 2 * u); return radii[i] * (1 - k) + radii[i + 1] * k; };
  const pos = geo.attributes.position, c = new V3(), v = new V3();
  for (let i = 0; i <= seg; i++) { curve.getPointAt(i / seg, c); const rr = rAt(i / seg); for (let j = 0; j <= rad; j++) { const idx = i * (rad + 1) + j; v.fromBufferAttribute(pos, idx).sub(c).multiplyScalar(rr).add(c); pos.setXYZ(idx, v.x, v.y, v.z); } }
  geo.computeVertexNormals(); const g = new THREE.Group(); g.add(new THREE.Mesh(geo, mat));
  g.add(sph(radii[0], mat, pts[0], null, 18)); g.add(sph(radii[radii.length - 1], mat, pts[pts.length - 1], null, 18)); return g;
}
// torso torneado: cintura, pecho y hombros en una sola pieza
const TORSO = {};
function torsoGeo(fem) { const k = fem ? 'f' : 'm'; if (TORSO[k]) return TORSO[k]; const P2 = fem ? [[0.001, 0], [0.2, 0.02], [0.215, 0.12], [0.17, 0.3], [0.2, 0.44], [0.24, 0.55], [0.25, 0.63], [0.22, 0.71], [0.13, 0.77], [0.08, 0.8], [0.001, 0.81]] : [[0.001, 0], [0.2, 0.02], [0.215, 0.12], [0.195, 0.28], [0.225, 0.42], [0.265, 0.55], [0.28, 0.64], [0.245, 0.72], [0.14, 0.78], [0.09, 0.8], [0.001, 0.81]];
  const geo = new THREE.LatheGeometry(P2.map(([x, y]) => new THREE.Vector2(x, y)), 32); const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) { const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i); let zz = z * 0.74; if (z > 0 && y > 0.4 && y < 0.7) zz += (fem ? 0.05 : 0.025) * Math.sin((y - 0.4) / 0.3 * Math.PI) * Math.max(0, 1 - Math.abs(x) / 0.25); if (z < 0 && y > 0.45) zz *= 0.92; pos.setXYZ(i, x * (fem ? 1.18 : 1.3), y, zz); }
  geo.computeVertexNormals(); return TORSO[k] = geo; }
// cabeza esculpida: mentón, pómulos, arco de la ceja y cuencas de los ojos
const HEADS = {};
function headGeo(jaw = 1, fem = false) { const k = jaw + (fem ? 'f' : 'm'); if (HEADS[k]) return HEADS[k]; const geo = new THREE.SphereGeometry(0.25, 56, 40), pos = geo.attributes.position;
  const taper = Math.max(0.12, Math.min(0.42, 0.34 - (jaw - 1) * 1.1 + (fem ? 0.06 : 0)));
  const g2 = (a, b, w) => Math.exp(-(((a - b) / w) ** 2));
  for (let i = 0; i < pos.count; i++) { let x = pos.getX(i) / 0.25, y = pos.getY(i) / 0.25, z = pos.getZ(i) / 0.25; const nx = x, ny = y, nz = z;
    if (ny < -0.05) { const t = Math.min(1, (-ny - 0.05) / 0.95); x *= 1 - taper * t * t; z *= 1 - 0.12 * t; if (nz > 0.2) z += 0.1 * t * nz; }
    y *= ny < 0 ? 1.12 : 1.04;
    if (nz < 0) z *= 0.94;
    if (nz > 0.55) z -= 0.05 * (nz - 0.55);
    z += (fem ? 0.02 : 0.045) * g2(ny, 0.2, 0.08) * Math.max(0, nz - 0.65) * 3 * Math.max(0, 1 - Math.abs(nx) / 0.6);
    x += 0.035 * Math.sign(nx) * g2(ny, -0.08, 0.12) * g2(Math.abs(nx), 0.72, 0.15) * Math.max(0, nz);
    for (const sx of [-1, 1]) z -= 0.05 * g2(nx, sx * 0.36, 0.13) * g2(ny, 0.02, 0.1) * Math.max(0, nz);
    pos.setXYZ(i, x * 0.25, y * 0.25, z * 0.25); }
  geo.computeVertexNormals(); return HEADS[k] = geo; }
function hand(g, sx, mat, pos) { const h = new THREE.Group(); h.position.set(...pos); h.rotation.set(0.15, -sx * 0.35, 0);
  h.add(sph(0.058, mat, [0, 0, 0], [0.95, 0.6, 1.1], 18));
  for (let k = 0; k < 4; k++) { const x = (k - 1.5) * 0.026 * sx * -1, L = [0.9, 1, 0.97, 0.82][k]; h.add(tubeVar([[x, 0.005, 0.045], [x * 1.05, 0.012, 0.085 * L + 0.02], [x * 1.05, -0.03, 0.1 * L + 0.025], [x, -0.06, 0.08 * L + 0.02]], [0.017, 0.016, 0.015, 0.013], mat, 8, 8)); }
  h.add(tubeVar([[-sx * 0.04, -0.005, 0.0], [-sx * 0.07, -0.01, 0.04], [-sx * 0.06, -0.03, 0.08]], [0.02, 0.018, 0.015], mat, 6, 8)); g.add(h); }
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
  ignea:  { name: 'Ígnea', breed: 'Heroína de fuego', vibe: 'Ardiente', kart: [0x1b1214, 0xff5a1f], num: 77, st: [5, 5, 4, 3] },
  kaze:   { name: 'Kaze', breed: 'Ninja', vibe: 'Sigiloso', kart: [0x15171d, 0xd7261e], num: 4, st: [4, 5, 5, 2] },
  ladrillo: { name: 'Don Ladrillo', breed: 'Albañil', vibe: 'Trabajador', kart: [0xffc21a, 0x2a2e38], num: 50, st: [3, 4, 3, 5] },
  xeno:   { name: 'Xeno', breed: 'Alienígena', vibe: 'Misterioso', kart: [0x8a4dff, 0x7ad36a], num: 51, st: [4, 5, 5, 2] },
  cero:   { name: 'Agente Cero', breed: 'Espía elegante', vibe: 'Elegante', kart: [0x111216, 0xc9ccd4], num: 0, st: [5, 4, 4, 3] },
  morgo:  { name: 'Morgo', breed: 'Monstruo', vibe: 'Bestial', kart: [0x2f5a3a, 0xb8e04a], num: 66, st: [4, 3, 2, 5] },
  tex:    { name: 'Tex', breed: 'Vaquero', vibe: 'Tranquilo', kart: [0x8a4a22, 0xf3d9a8], num: 10, st: [4, 4, 4, 4] },
  perla:  { name: 'Madame Perla', breed: 'Elegante', vibe: 'Glamorosa', kart: [0x5b2a86, 0xf4efe6], num: 9, st: [5, 4, 4, 2] },
  yume:   { name: 'Yume', breed: 'Kunoichi', vibe: 'Letal', kart: [0x3a1f5a, 0xff4f9a], num: 22, st: [5, 5, 4, 1] },
  noctis: { name: 'Conde Noctis', breed: 'Vampiro', vibe: 'Siniestro', kart: [0x14080c, 0xb3122e], num: 13, st: [5, 4, 3, 3] },
  coral:  { name: 'Capitana Coral', breed: 'Pirata', vibe: 'Audaz', kart: [0x9a1a1a, 0xffc94a], num: 7, st: [5, 4, 4, 3] }
};
export const HERO_ORDER = ['voltio', 'rubi', 'titan', 'kaze', 'aurora', 'ladrillo', 'brutus', 'xeno', 'jade', 'tex', 'cero', 'morgo', 'rex', 'nexus', 'perla', 'yume', 'acero', 'noctis', 'coral', 'freya', 'ignea'];
export const HERO_PRICE = { voltio: 0, rubi: 0, titan: 0, aurora: 250, brutus: 300, jade: 400, rex: 600, nexus: 700, acero: 900, freya: 1100, ignea: 1400, kaze: 0, ladrillo: 200, xeno: 450, cero: 500, morgo: 550, tex: 400, perla: 650, yume: 750, noctis: 850, coral: 950 };
export const HERO_VOICE = { voltio: ['hero', 0.9], rubi: ['hero', 1.5], titan: ['robot', 0.6], aurora: ['hero', 1.45], brutus: ['hero', 0.7], jade: ['hero', 1.55], rex: ['hero', 0.8], nexus: ['robot', 1.2], acero: ['hero', 0.85], freya: ['hero', 1.35], ignea: ['hero', 1.4], kaze: ['hero', 1.05], ladrillo: ['hero', 0.75], xeno: ['alien', 1.1], cero: ['hero', 0.9], morgo: ['growl', 0.5], tex: ['hero', 0.8], perla: ['hero', 1.5], yume: ['hero', 1.5], noctis: ['hero', 0.65], coral: ['hero', 1.35] };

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
  kaze:   { skin: 0xd8a47c, suit: 0x15171d, acc: 0xd7261e, ninja: 0x15171d, band: 0xd7261e, iris: 0x2a1a10, brows: 0x111111, belt: 0xd7261e, katana: true },
  yume:   { skin: 0xf0c9a0, suit: 0x3a1f5a, acc: 0xff4f9a, ninja: 0x2a1640, band: 0xff4f9a, tail: 0x14110f, iris: 0x8a2a5a, brows: 0x14110f, fem: true, belt: 0xff4f9a, katana: true },
  ladrillo: { skin: 0xc89068, suit: 0x3e5f8f, acc: 0xffb21f, safety: 0xff7a1a, hat: 'hardhat', mustache: 0x2a1a10, hair: ['short', 0x2a1a10], brows: 0x2a1a10, iris: 0x4a3020, jaw: 1.12, bulk: 1.12, belt: 0x5a3a1e, boots: 0x6a4020 },
  xeno:   { skin: 0x7ad36a, suit: 0xc8ccd6, acc: 0x9b5cff, alien: true, belt: 0x9b5cff, emblem: ['hex', 0xb98cff], jaw: 0.78 },
  cero:   { skin: 0xe2b28c, suit: 0x111216, acc: 0xffffff, tux: true, hair: ['slick', 0x1a1410], brows: 0x1a1410, iris: 0x3a5a7a, jaw: 1.08 },
  morgo:  { skin: 0x4f9a7a, vest: 0x5a3a22, shirtless: true, monster: true, iris: 0xffd21f, brows: 0x234a3a, jaw: 1.3, bulk: 1.28, wrist: 0x3a2414 },
  tex:    { skin: 0xd49a6a, suit: 0xb8843e, acc: 0x8a4a22, vest2: 0x6a3a1a, scarf: 0xc8202a, hat: 'cowboy', mustache: 0x5a3018, hair: ['short', 0x5a3018], brows: 0x4a2814, iris: 0x3a6a8a, jaw: 1.1, belt: 0x4a2a14, boots: 0x5a3018 },
  perla:  { skin: 0xf3d0b5, gown: 0x5b2a86, acc: 0xf4efe6, sleeveless: true, pearls: true, hair: ['bun', 0xe8c46a], iris: 0x2f7de0, brows: 0x9a7a3a, fem: true, lips: 0xb3123e, earrings: 0xf4efe6, gem: 0xf4efe6 },
  noctis: { skin: 0xe8e2ec, suit: 0x111216, acc: 0xb3122e, tux: true, cape: 0x111216, collar: 0xb3122e, fangs: true, hair: ['slick', 0x0b0a10], brows: 0x0b0a10, iris: 0xb3122e, jaw: 1.05 },
  coral:  { skin: 0xd9a07a, suit: 0x9a1a1a, acc: 0xffc94a, coat: true, hat: 'pirate', hair: ['wavy', 0x8a2a12], iris: 0x2a6a4a, brows: 0x6a1a0a, fem: true, lips: 0xb3123e, earrings: 0xffc94a, belt: 0x3a2414, boots: 0x2a1a10 },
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
function brow(g, sx, col, ang = 0.12, th = 0.014) { const b = new THREE.Group(); b.position.set(sx * 0.09, 1.19, 0.222); b.rotation.set(0, sx * 0.2, 0); b.userData.eye = { brow: sx, s: 1, ry: sx * 0.2, z0: 0 }; b.add(P(new THREE.Mesh(new THREE.CapsuleGeometry(th, 0.07, 4, 8), hairM(col)), 0, 0, 0, 0, 0, Math.PI / 2 + sx * ang)); g.add(b); }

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
  if (kind === 'short') { g.add(P(new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.16, 6, 12), h), 0, 1.33, 0.14, 0.3, 0, Math.PI / 2)); }
  if (kind === 'slick') { const pk = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.12, 4), h); P(pk, 0, 1.3, 0.2, 2.6, Math.PI / 4, 0); pk.scale.set(1, 1, 0.4); g.add(pk); for (const sx of [-1, 1]) g.add(sph(0.06, h, [sx * 0.23, 1.14, 0.0], [0.45, 1.1, 1])); }
  if (kind === 'braids') { g.add(P(new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.18, 6, 12), h), 0, 1.3, 0.17, 0.4, 0, 1.3)); for (const sx of [-1, 1]) { for (let k = 0; k < 5; k++) g.add(sph(0.055 - k * 0.004, h, [sx * (0.22 + k * 0.012), 1.0 - k * 0.085, 0.02 + k * 0.02], [1, 1.2, 1])); g.add(sph(0.025, MT.gold, [sx * 0.27, 0.6, 0.11], [1.4, 0.8, 1.4])); } }
}
// casquete (media esfera inclinada): cubre cráneo sin tapar la cara
function cap(r, mat, y = 1.15, tilt = -0.42, sc = [1, 1, 1], z = -0.015) { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.56), mat); m.position.set(0, y, z); m.rotation.x = tilt; m.scale.set(...sc); return m; }
function torus(R, r, mat, pos, rot) { const m = new THREE.Mesh(new THREE.TorusGeometry(R, r, 8, 24), mat); m.position.set(...pos); if (rot) m.rotation.set(...rot); return m; }

function face(g, o) {
  const sk = skin(o.skin); const jaw = o.jaw || 1;
  g.add(limb([0, 0.82, -0.01], [0, 0.98, 0.0], 0.085 * (o.bulk || 1), sk));
  const hd = new THREE.Mesh(headGeo(jaw, o.fem), sk); hd.position.set(0, 1.14, 0); hd.scale.set(0.92, 1, 0.98); g.add(hd);
  // nariz: puente, punta y aletas
  g.add(limb([0, 1.15, 0.222], [0, 1.08, 0.252], o.fem ? 0.014 : 0.018, sk)); g.add(sph(o.fem ? 0.024 : 0.03, sk, [0, 1.075, 0.25], [1, 0.85, 0.9])); for (const sx of [-1, 1]) g.add(sph(0.017, sk, [sx * 0.022, 1.066, 0.236]));
  // orejas con forma
  for (const sx of [-1, 1]) { const e = new THREE.Mesh(new THREE.TorusGeometry(0.034, 0.013, 8, 14, Math.PI * 1.5), sk); P(e, sx * 0.228, 1.12, 0.0, 0, sx * Math.PI / 2, -Math.PI * 0.25); e.scale.set(1, 1.35, 1); g.add(e); g.add(sph(0.026, sk, [sx * 0.222, 1.12, 0.0], [0.5, 1.2, 0.9])); }
  if (o.alien) { g.add(sph(0.27, sk, [0, 1.25, -0.04], [0.98, 1.12, 1.02])); for (const sx of [-1, 1]) { const e = new THREE.Group(); e.position.set(sx * 0.1, 1.15, 0.2); e.rotation.set(0, sx * 0.3, -sx * 0.45); e.userData.eye = { s: 1, ry: sx * 0.3 }; e.add(sph(0.07, shiny(0x07060c, { roughness: 0.03 }), [0, 0, 0], [1.45, 0.82, 0.5], 20)); e.add(sph(0.016, MT.hi, [0.03, 0.02, 0.035], null, 8)); g.add(e); g.add(limb([sx * 0.1, 1.42, -0.02], [sx * 0.2, 1.62, 0.02], 0.012, shiny(o.skin))); g.add(sph(0.035, glowM(0xb98cff, 2.4), [sx * 0.2, 1.63, 0.02])); }
    const mm = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.007, 5, 12, Math.PI * 0.7), MT.black); P(mm, 0, 1.0, 0.2, 0, 0, Math.PI * 1.15); g.add(mm); return; }
  for (const sx of [-1, 1]) eye(g, sx, o);
  if (o.monster) { for (const sx of [-1, 1]) { const t = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.1, 10), shiny(0xf3ead2)); P(t, sx * 0.085, 1.0, 0.2, 0.25, 0, -sx * 0.15); g.add(t); const hn = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.16, 10), shiny(0x3a2a1a)); P(hn, sx * 0.17, 1.38, -0.02, -0.2, 0, -sx * 0.55); g.add(hn); } g.add(sph(0.2, sk, [0, 1.2, 0.08], [1.05, 0.35, 0.75])); }
  for (const sx of [-1, 1]) brow(g, sx, o.brows || 0x2a1a10, o.fem ? 0.08 : (o.shades ? 0 : 0.16), o.fem ? 0.011 : 0.016);
  // boca: sonrisa confiada asimétrica
  const lip = o.lips ? shiny(o.lips, { roughness: 0.35 }) : phys({ color: new THREE.Color(o.skin).multiplyScalar(0.62), roughness: 0.6 });
  g.add(sph(0.03, o.lips ? lip : sk, [0, 0.985, 0.212], [1.4, 0.45, 0.5])); // boca con gestos: sonrisa (normal), sonrisa grande (feliz) y boca abierta con dientes (golpe / sorpresa)
  const mg = new THREE.Group(); mg.position.set(0.008, 1.0, 0.212); mg.userData.eye = { mouth: 1, s: 1, ry: 0 }; const m = new THREE.Mesh(new THREE.TorusGeometry(0.055, o.lips ? 0.013 : 0.009, 6, 16, Math.PI * 0.75), lip); m.rotation.z = Math.PI * 1.13; m.scale.set(1, 0.45, 1); mg.add(m); g.add(mg);
  const mo = new THREE.Group(); mo.position.set(0.004, 0.992, 0.208); mo.userData.eye = { mouthO: 1, s: 1, ry: 0 }; mo.add(sph(0.034, phys({ color: 0x4a1420, roughness: 0.6 }), [0, 0, 0], [1.25, 1, 0.45], 16)); mo.add(sph(0.026, MT.white, [0, 0.019, 0.006], [1.35, 0.32, 0.45], 12)); mo.add(sph(0.018, phys({ color: 0xe8687a, roughness: 0.5 }), [0, -0.016, 0.006], [1.3, 0.5, 0.45], 10)); mo.scale.setScalar(0.001); g.add(mo);
  if (o.fem) { for (const sx of [-1, 1]) g.add(sph(0.04, phys({ color: 0xff8fa8, roughness: 0.7, transparent: false }), [sx * 0.15, 1.05, 0.17], [1.2, 0.6, 0.4])); }
  if (o.earrings) for (const sx of [-1, 1]) g.add(sph(0.022, shiny(o.earrings), [sx * 0.24, 1.06, 0.01]));
  if (o.beard) { const b = hairM(o.beard); g.add(sph(0.2, b, [0, 0.99, 0.05], [1.0 * jaw, 0.75, 0.95])); g.add(P(new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.02, 6, 14, Math.PI), b), 0, 1.035, 0.225, 0, 0, Math.PI)); g.add(sph(0.05, lip, [0, 1.0, 0.24], [1.1, 0.35, 0.5])); }
  if (o.mustache) { const mh = hairM(o.mustache); for (const sx of [-1, 1]) g.add(P(new THREE.Mesh(new THREE.CapsuleGeometry(0.022, 0.06, 4, 10), mh), sx * 0.04, 1.03, 0.235, 0, sx * 0.3, Math.PI / 2 + sx * 0.35)); }
  if (o.fangs) for (const sx of [-1, 1]) g.add(P(new THREE.Mesh(new THREE.ConeGeometry(0.01, 0.035, 8), MT.white), sx * 0.025, 0.985, 0.218, Math.PI, 0, 0));
  if (o.ninja) { const nm = cloth(o.ninja); g.add(sph(0.205, nm, [0, 1.02, 0.05], [1.0, 0.72, 0.98])); g.add(cap(0.268, nm, 1.15, -0.2, [1.03, 1.06, 1.04])); g.add(sph(0.25, nm, [0, 1.1, -0.07], [1.0, 1.0, 0.9])); const bd = torus(0.262, 0.022, cloth(o.band), [0, 1.24, -0.005], [Math.PI / 2 - 0.25, 0, 0]); g.add(bd); for (const sx of [-1, 1]) g.add(limb([sx * 0.04, 1.2, -0.25], [sx * 0.12, 1.02, -0.42], 0.022, cloth(o.band))); if (o.tail) { g.add(sph(0.06, hairM(o.tail), [0, 1.36, -0.2])); g.add(limb([0, 1.36, -0.22], [0, 0.95, -0.36], 0.055, hairM(o.tail), 0.03)); } }
  if (o.shades) { const sm = shiny(0x0b0a10, { roughness: 0.05 }); for (const sx of [-1, 1]) g.add(sph(0.062, sm, [sx * 0.09, 1.13, 0.215], [1.25, 0.75, 0.35])); g.add(P(new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.018, 0.02), sm), 0, 1.16, 0.228)); }
  if (o.mask) { const mm = shiny(o.mask); const msk = shapeMesh([[-1, 0.3], [-0.5, 0.55], [0, 0.35], [0.5, 0.55], [1, 0.3], [0.85, -0.25], [0.3, -0.25], [0, 0.0], [-0.3, -0.25], [-0.85, -0.25], [-1, 0.3]], mm, 0.015, 0.17); P(msk, 0, 1.13, 0.2, -0.05, 0, 0); const bent = msk.geometry; bent.computeBoundingBox(); const pos = bent.attributes.position; for (let i = 0; i < pos.count; i++) { const x = pos.getX(i); pos.setZ(i, pos.getZ(i) - x * x * 1.6); } bent.computeVertexNormals(); g.add(msk); }
  if (o.patch) { g.add(sph(0.055, MT.black, [0.09, 1.135, 0.22], [1.1, 1, 0.35])); g.add(limb([-0.24, 1.22, 0.0], [0.24, 1.05, 0.05], 0.009, MT.black)); }
  if (o.scar) g.add(P(new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.11, 0.01), phys({ color: 0x7a3a2a })), -0.09, 1.12, 0.238, 0, 0, 0.3));
  if (o.visor) { const vm = phys({ color: o.visor, roughness: 0.05, clearcoat: 1, metalness: 0.4, transparent: false }); const v = sph(0.27, vm, [0, 1.15, 0.03], [0.98, 0.42, 1.0]); g.add(v); }
}

function torso(g, o, mats) {
  const bulk = o.bulk || 1; const { suit, acc } = mats;
  // pecho en V y cintura
  const tb = new THREE.Mesh(torsoGeo(o.fem), suit); tb.scale.set(bulk, 1, bulk * 0.98); tb.position.set(0, 0.0, 0.0); g.add(tb);
  // hombros (deltoides)
  for (const sx of [-1, 1]) g.add(sph(0.13 * bulk, o.armor ? mats.armor : suit, [sx * 0.37 * bulk, 0.68, -0.01], [1.1, 0.95, 1]));
  // cinturón
  if (o.belt) { const b = torus(0.26, 0.035, shiny(o.belt), [0, 0.2, 0.02], [Math.PI / 2, 0, 0]); b.scale.set(1.08, 0.86, 1); g.add(b); g.add(P(new THREE.Mesh(new RoundedBoxGeometry(0.11, 0.08, 0.03, 2, 0.012), MT.gold), 0, 0.2, 0.235)); }
  // emblema
  if (o.emblem) { const [k, c] = o.emblem; const em = shapeMesh(EMBLEMS[k], k === 'flame' || k === 'snow' ? glowM(c, 1.6) : shiny(c, { metalness: 0.6, roughness: 0.2 }), 0.025, 0.085); P(em, 0, 0.58, 0.215, -0.32, 0, 0); g.add(em); }
}
function arms(g, o, mats, bare) {
  const bulk = o.bulk || 1; const up = bare || mats.suit, fore = bare || mats.suit; const handM = bare || mats.glove;
  const root = g;
  for (const sx of [-1, 1]) {
    g = new THREE.Group(); g.userData.arm = sx; root.add(g); (root.userData.arms ||= []).push(g);
    const sh = [sx * 0.39 * bulk, 0.64, 0]; g.userData.sh = sh; const el = [sx * 0.42 * bulk, 0.4, 0.3], wr = [sx * 0.31, 0.24, 0.64];
    const b = bulk * (o.fem ? 0.85 : 1); const mid1 = [sx * 0.41 * bulk, 0.52, 0.14], mid2 = [sx * 0.37 * bulk, 0.32, 0.47];
    g.add(tubeVar([sh, mid1, el], [0.1 * b, 0.092 * b, 0.07 * b], up)); g.add(tubeVar([el, mid2, wr], [0.07 * b, 0.068 * b, 0.05 * b], fore));
    if (bare && o.wrist) g.add(torus(0.058, 0.018, cloth(o.wrist), [wr[0] * 0.97, 0.25, 0.62], [0.3, sx * -0.3, 0]));
    else g.add(torus(0.058, 0.016, mats.acc, [wr[0] * 0.98, 0.25, 0.62], [0.3, sx * -0.3, 0]));
    hand(g, sx, handM, [sx * 0.3, 0.23, 0.69]);
  }
}

export function makeHero(id, opts = {}) {
  const L = lookOf(id); const OF = OUTFITS.find(x => x.id === L.outfit); let o = S[id]; if (OF && OF.col != null) { o = { ...o }; if (o.gown) o.gown = OF.col; else if (o.shirtless) o.vest = OF.col; else o.suit = OF.col; if (o.ninja) o.ninja = OF.col; } const g = new THREE.Group(); const bulk = o.bulk || 1;
  const mats = { suit: OF && OF.metal ? metal(OF.col, 0.25) : cloth(o.suit ?? o.gown ?? 0x333333), acc: shiny(o.acc ?? 0xffc94a), glove: shiny(o.acc ?? 0x222222, { roughness: 0.4 }), armor: metal(typeof o.armor === 'number' ? o.armor : 0xffc94a, 0.3) };
  // piernas sentadas (casi ocultas en el kart)
  const legM = o.robot || o.knight ? metal(o.suit, 0.3) : cloth(o.gown ? o.gown : (o.vest ? 0x22242c : o.suit));
  if (opts.pose) legsStanding(g, o, legM, bulk, opts.pose, opts.phase || 0);
  else for (const sx of [-1, 1]) { g.add(tubeVar([[sx * 0.14, 0.06, 0.02], [sx * 0.16, 0.08, 0.3], [sx * 0.17, 0.1, 0.55]], [0.12 * bulk, 0.105 * bulk, 0.085], legM)); g.add(tubeVar([[sx * 0.17, 0.1, 0.55], [sx * 0.17, -0.08, 0.64], [sx * 0.17, -0.25, 0.72]], [0.085, 0.075, 0.065], o.boots ? shiny(o.boots) : legM)); }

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
    g.userData.head = head; accessories(g, head, L, o); finish(g); return g;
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
    g.userData.head = head; accessories(g, head, L, o); finish(g); return g;
  }

  // ---- humanos ----
  const head = new THREE.Group(); g.add(head);
  const skM = skin(o.skin || 0xe0b090);
  if (o.gown) {
    const gown = mats.suit, gold = MT.gold, lace = shiny(o.acc, { metalness: 0.7, roughness: 0.25 });
    { const tb = new THREE.Mesh(torsoGeo(true), skM); g.add(tb); const bd = new THREE.Mesh(torsoGeo(true), gown); bd.scale.set(1.04, 0.885, 1.06); g.add(bd); } // escote
    g.add(sph(0.3, gown, [0, 0.08, 0.04], [1.25, 0.7, 1.05]));
    const neck = torus(0.2, 0.018, lace, [0, 0.66, 0.01], [Math.PI / 2 - 0.25, 0, 0]); neck.scale.set(1.35, 0.95, 1); g.add(neck);
    g.add(P(new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.025, 8, 24), lace), 0, 0.24, 0.02, Math.PI / 2, 0, 0));
    g.add(P(shapeMesh(EMBLEMS.diamond, shiny(o.gem || o.pin || 0xff1f4f, { roughness: 0.05 }), 0.02, 0.05), 0, 0.55, 0.205, -0.2, 0, 0));
    for (const sx of [-1, 1]) g.add(sph(0.14, o.sleeveless ? skM : gown, [sx * 0.37, 0.68, 0], o.sleeveless ? [0.95, 0.85, 0.95] : [1.1, 0.9, 1.05])); // mangas abullonadas
    if (o.pearls) for (let k = 0; k < 13; k++) { const a = (k / 12 - 0.5) * 2.4; g.add(sph(0.021, shiny(0xf7f2ea, { roughness: 0.15 }), [Math.sin(a) * 0.14, 0.74 - Math.cos(a) * 0.09, 0.13 + Math.cos(a) * 0.05], null, 10)); }
    if (o.armor) for (const sx of [-1, 1]) g.add(sph(0.13, gold, [sx * 0.37, 0.72, 0], [1.2, 0.55, 1.15]));
    arms(g, o, { suit: skM, acc: lace, glove: shiny(0xfaf3ea) }, null);
    if (!o.pearls) g.add(P(new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.012, 6, 20), gold), 0, 0.72, 0.1, Math.PI / 2 - 0.5, 0, 0)); // collar
  } else if (o.shirtless) {
    const vest = cloth(o.vest, { roughness: 0.35, clearcoat: 0.6 });
    { const tb = new THREE.Mesh(torsoGeo(false), skM); tb.scale.set(bulk * 1.04, 1, bulk); g.add(tb); for (const sx of [-1, 1]) g.add(sph(0.11, skM, [sx * 0.12 * bulk, 0.56, 0.12], [1.15, 0.75, 0.55])); for (let k = 0; k < 3; k++) for (const sx of [-1, 1]) g.add(sph(0.045, skM, [sx * 0.05, 0.42 - k * 0.08, 0.16], [1, 0.8, 0.5])); }
    for (const sx of [-1, 1]) { g.add(sph(0.26, vest, [sx * 0.2, 0.5, -0.02], [0.75, 1.3, 0.9])); }
    g.add(sph(0.23, cloth(0x2a2c36), [0, 0.13, 0.02], [1.15, 0.7, 0.85]));
    g.add(torus(0.26, 0.035, shiny(0x2a1a10), [0, 0.2, 0.02], [Math.PI / 2, 0, 0])); g.add(P(new THREE.Mesh(new RoundedBoxGeometry(0.13, 0.09, 0.03, 2, 0.012), MT.silver), 0, 0.2, 0.25));
    for (const sx of [-1, 1]) g.add(sph(0.14 * bulk, skM, [sx * 0.39 * bulk, 0.68, -0.01], [1.1, 0.95, 1]));
    if (o.chain) for (let k = 0; k < 9; k++) { const a = (k / 8 - 0.5) * 2.2; g.add(torus(0.022, 0.007, MT.silver, [Math.sin(a) * 0.17, 0.66 - Math.cos(a) * 0.12, 0.2 + Math.cos(a) * 0.03], [0, k % 2 ? Math.PI / 2 : 0, 0])); }
    if (o.emblem) { const em = shapeMesh(EMBLEMS.flame, glowM(o.emblem[1], 1.5), 0.02, 0.06); P(em, -0.2, 0.42, 0.18, -0.1, -0.3, 0); g.add(em); }
    arms(g, o, mats, skM);
  } else {
    if (o.armor && typeof o.armor === 'number') { mats.armor = cloth(o.armor, { roughness: 0.6 }); }
    torso(g, o, mats);
    if (o.armor && typeof o.armor === 'number') { g.add(P(new THREE.Mesh(new RoundedBoxGeometry(0.5, 0.34, 0.08, 3, 0.03), mats.armor), 0, 0.52, 0.17, -0.25, 0, 0)); for (let i = 0; i < 3; i++) g.add(P(new THREE.Mesh(new RoundedBoxGeometry(0.1, 0.12, 0.05, 2, 0.015), cloth(o.acc)), (i - 1) * 0.13, 0.34, 0.21, -0.1, 0, 0)); g.add(limb([-0.3, 0.68, 0.12], [0.25, 0.2, 0.2], 0.03, cloth(0x2a2418))); }
    if (o.tux) { const sh = shapeMesh([[-0.55, 1], [0.55, 1], [0, -1], [-0.55, 1]], MT.white, 0.02, 0.16); P(sh, 0, 0.56, 0.205, -0.3, 0, 0); g.add(sh); const bt = shiny(o.collar ? 0x0b0a10 : 0x0b0a10); for (const sx of [-1, 1]) { const c = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.07, 4), bt); P(c, sx * 0.035, 0.71, 0.18, 0, 0, sx * Math.PI / 2); g.add(c); g.add(P(new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.36, 0.02), shiny(0x1d1e24, { roughness: 0.1 })), sx * 0.1, 0.52, 0.2, -0.3, 0, sx * 0.32)); } g.add(sph(0.018, bt, [0, 0.71, 0.19])); for (let i = 0; i < 2; i++) g.add(sph(0.012, MT.black, [0, 0.5 - i * 0.09, 0.225 - i * 0.01])); if (o.collar) for (const sx of [-1, 1]) g.add(P(new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.3, 0.02), cloth(o.collar, { side: THREE.DoubleSide })), sx * 0.16, 0.88, -0.05, -0.25, sx * 0.5, 0)); }
    if (o.safety) { const sv = cloth(o.safety); for (const sx of [-1, 1]) g.add(sph(0.26, sv, [sx * 0.19, 0.48, -0.02], [0.75, 1.25, 0.92])); for (const y of [0.4, 0.55]) { const b = torus(0.27, 0.018, glowM(0xe8edf5, 1.1), [0, y, 0.0], [Math.PI / 2, 0, 0]); b.scale.set(1.2, 0.8, 1); g.add(b); } }
    if (o.coat) { for (let i = 0; i < 3; i++) for (const sx of [-1, 1]) g.add(sph(0.02, MT.gold, [sx * 0.09, 0.6 - i * 0.12, 0.215 - i * 0.005])); for (const sx of [-1, 1]) g.add(P(new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.3, 0.02), MT.gold), sx * 0.13, 0.55, 0.2, -0.3, 0, sx * 0.3)); g.add(sph(0.2, MT.white, [0, 0.64, 0.05], [0.6, 0.45, 0.8])); }
    if (o.vest2) for (const sx of [-1, 1]) g.add(sph(0.26, cloth(o.vest2), [sx * 0.19, 0.48, -0.02], [0.75, 1.25, 0.92]));
    if (o.scarf) { g.add(torus(0.13, 0.04, cloth(o.scarf), [0, 0.76, 0.02], [Math.PI / 2 - 0.3, 0, 0])); const tri = shapeMesh([[-0.6, 0.4], [0.6, 0.4], [0, -0.7], [-0.6, 0.4]], cloth(o.scarf), 0.02, 0.15); P(tri, 0, 0.68, 0.16, -0.3, 0, 0); g.add(tri); }
    if (o.fur) for (const sx of [-1, 1]) g.add(sph(0.16, phys({ color: o.fur, roughness: 0.9, sheen: 1, sheenColor: new THREE.Color(0xffffff) }), [sx * 0.3, 0.73, -0.02], [1.4, 0.7, 1.2]));
    arms(g, o, mats, null);
  }
  if (o.cape) { const cg = new THREE.CylinderGeometry(0.32, 0.5, 0.8, 24, 1, true, Math.PI * 0.62, Math.PI * 0.76); const cm = cloth(o.cape, { side: THREE.DoubleSide }); const c = new THREE.Mesh(cg, cm); c.userData.keep = true; c.position.set(0, 0.34, -0.06); c.rotation.x = 0.2; g.add(c); for (const sx of [-1, 1]) g.add(sph(0.05, MT.gold, [sx * 0.24, 0.72, 0.14])); }
  if (o.katana) { const k = new THREE.Group(); k.position.set(0, 0.55, -0.24); k.rotation.z = 0.7; k.add(P(new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.9, 0.025), MT.black), 0, 0, 0)); k.add(P(new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.24, 10), cloth(o.acc)), 0, 0.57, 0)); k.add(P(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.02, 14), MT.gold), 0, 0.45, 0)); g.add(k); }
  face(head, o);
  if (o.hair) hair(head, o.hair[0], o.hair[1]);
  if (o.crown === 'tiara') { const t = shapeMesh([[-1, 0], [-0.7, 0.35], [-0.4, 0.2], [0, 0.75], [0.4, 0.2], [0.7, 0.35], [1, 0], [-1, 0]], MT.gold, 0.02, 0.15); P(t, 0, 1.33, 0.1, -0.35, 0, 0); head.add(t); head.add(sph(0.03, shiny(o.gem, { roughness: 0.03 }), [0, 1.39, 0.13], [1, 1.3, 0.6])); }
  if (o.pin) { head.add(limb([-0.15, 1.42, -0.2], [0.15, 1.32, -0.05], 0.012, MT.gold)); head.add(sph(0.035, shiny(o.pin, { roughness: 0.05 }), [0.15, 1.32, -0.05])); head.add(sph(0.035, shiny(o.pin, { roughness: 0.05 }), [-0.15, 1.42, -0.2])); }
  if (o.hat) hat(head, o.hat);
  if (o.helm === 'viking') { const hm = metal(0x9aa3b0, 0.3); head.add(cap(0.275, hm, 1.17, -0.3, [1.03, 1.0, 1.04], -0.01)); head.add(torus(0.268, 0.025, MT.gold, [0, 1.2, 0.0], [Math.PI / 2 - 0.3, 0, 0])); head.add(P(new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.12, 0.03), hm), 0, 1.25, 0.25, -0.3, 0, 0)); for (const sx of [-1, 1]) { const horn = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.26, 12), phys({ color: 0xf3e6c8, roughness: 0.4, clearcoat: 0.6 })); P(horn, sx * 0.3, 1.34, 0, 0, 0, -sx * 0.9); head.add(horn); } }
  g.userData.head = head; accessories(g, head, L, o); finish(g); return g;
}
function hat(g, kind, col) {
  if (kind === 'hardhat') { const y = shiny(col || 0xffc21a); g.add(cap(0.285, y, 1.17, -0.15, [1.03, 0.95, 1.06])); { const br = P(new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.31, 0.02, 28), y), 0, 1.2, 0.04, -0.15, 0, 0); br.scale.set(1, 1, 1.12); g.add(br); } g.add(P(new THREE.Mesh(new RoundedBoxGeometry(0.05, 0.08, 0.42, 2, 0.02), y), 0, 1.42, -0.01, -0.15, 0, 0)); }
  if (kind === 'cowboy') { const b = cloth(col || 0x6a3a1a, { roughness: 0.7 }); g.add(P(new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.23, 0.2, 24), b), 0, 1.4, -0.02, -0.12, 0, 0)); g.add(sph(0.19, b, [0, 1.48, -0.03], [1, 0.4, 1.1])); const br = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.02, 32), b); P(br, 0, 1.3, 0.0, -0.12, 0, 0); g.add(br); g.add(P(new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.015, 6, 24), shiny(0x2a1a10)), 0, 1.33, -0.01, Math.PI / 2 - 0.12, 0, 0)); }
  if (kind === 'pirate') { const b = cloth(col || 0x111216); g.add(cap(0.27, b, 1.2, -0.2, [1.02, 0.9, 1.02])); const br = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.02, 3), b); P(br, 0, 1.3, -0.02, -0.15, Math.PI, 0); g.add(br); for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2; g.add(P(new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.36, 6), MT.gold), Math.sin(a + Math.PI / 3) * 0.2, 1.31, -0.02 - Math.cos(a + Math.PI / 3) * 0.2, 0, a + Math.PI / 3 + Math.PI / 2, Math.PI / 2)); } g.add(P(shapeMesh(star(5, 1, 0.45), MT.white, 0.01, 0.05), 0, 1.36, 0.25, -0.15, 0, 0)); }
  if (kind === 'cap') { const b = shiny(col || 0xd7261e, { roughness: 0.4 }); g.add(cap(0.272, b, 1.17, -0.3, [1.03, 1.0, 1.04])); const v = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.02, 24, 1, false, -Math.PI / 2, Math.PI), b); P(v, 0, 1.26, 0.2, -0.25, 0, 0); v.scale.set(1, 1, 0.9); g.add(v); g.add(sph(0.025, b, [0, 1.42, -0.04])); }
  if (kind === 'crown') { const c = shapeMesh([[-1, 0], [-1, 0.9], [-0.6, 0.45], [-0.3, 1], [0, 0.5], [0.3, 1], [0.6, 0.45], [1, 0.9], [1, 0], [-1, 0]], MT.gold, 0.02, 0.15); P(c, 0, 1.36, 0.12, -0.25, 0, 0); g.add(c); for (const x of [-0.08, 0, 0.08]) g.add(sph(0.02, shiny(0xff1f4f, { roughness: 0.03 }), [x, 1.39, 0.15])); g.add(torus(0.17, 0.02, MT.gold, [0, 1.37, -0.02], [Math.PI / 2 - 0.25, 0, 0])); }
  if (kind === 'phones') { const b = shiny(col || 0x15181f); g.add(P(new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.02, 8, 24, Math.PI), b), 0, 1.17, -0.02, 0, Math.PI / 2, 0)); for (const sx of [-1, 1]) { g.add(P(new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.06, 20), b), sx * 0.26, 1.14, 0, 0, 0, Math.PI / 2)); g.add(P(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.065, 16), glowM(0x19d3ff, 1.6)), sx * 0.265, 1.14, 0, 0, 0, Math.PI / 2)); } }
  if (kind === 'beret') { const b = cloth(col || 0x111216); g.add(sph(0.27, b, [0.04, 1.33, -0.02], [1.05, 0.35, 1.05])); g.add(sph(0.02, b, [0.04, 1.43, -0.02])); }
  if (kind === 'tophat') { const b = shiny(col || 0x111216, { roughness: 0.3 }); g.add(P(new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.32, 24), b), 0, 1.5, -0.02, -0.1, 0, 0)); g.add(P(new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.02, 28), b), 0, 1.35, 0.0, -0.1, 0, 0)); g.add(P(new THREE.Mesh(new THREE.CylinderGeometry(0.172, 0.172, 0.05, 24), cloth(0xb3122e)), 0, 1.4, -0.01, -0.1, 0, 0)); }
  if (kind === 'devil') for (const sx of [-1, 1]) { const hn = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.17, 12), shiny(0xd7261e)); P(hn, sx * 0.15, 1.39, 0.03, 0, 0, -sx * 0.4); g.add(hn); }
  if (kind === 'halo') g.add(torus(0.17, 0.022, glowM(0xffe48a, 2.2), [0, 1.5, -0.02], [Math.PI / 2, 0, 0]));
}
// ---------- personalización (ropa y accesorios del piloto del jugador) ----------
export const OUTFITS = [
  { id: 'orig', name: 'Original', price: 0 }, { id: 'negro', name: 'Negro', col: 0x15171d, price: 100 }, { id: 'blanco', name: 'Blanco', col: 0xf2f4f8, price: 100 },
  { id: 'rojo', name: 'Rojo', col: 0xc8202a, price: 100 }, { id: 'azul', name: 'Azul', col: 0x1f4fd6, price: 100 }, { id: 'verde', name: 'Verde', col: 0x1f8a4a, price: 100 },
  { id: 'rosa', name: 'Rosa', col: 0xff5fa8, price: 120 }, { id: 'morado', name: 'Morado', col: 0x6a2cd6, price: 120 }, { id: 'naranja', name: 'Naranja', col: 0xff7a1a, price: 120 },
  { id: 'militar', name: 'Militar', col: 0x4a5a2a, price: 150 }, { id: 'dorado', name: 'Dorado', col: 0xffc94a, metal: true, price: 450 }, { id: 'plata', name: 'Plata', col: 0xdfe3ea, metal: true, price: 400 }
];
export const HATS = [
  { id: 'none', name: 'Nada', ic: '✖', price: 0 }, { id: 'cap', name: 'Gorra', ic: '🧢', price: 150 }, { id: 'beret', name: 'Boina', ic: '🎨', price: 150 }, { id: 'hardhat', name: 'Casco de obra', ic: '⛑️', price: 200 },
  { id: 'phones', name: 'Audífonos', ic: '🎧', price: 250 }, { id: 'cowboy', name: 'Sombrero vaquero', ic: '🤠', price: 300 }, { id: 'pirate', name: 'Sombrero pirata', ic: '🏴‍☠️', price: 350 },
  { id: 'devil', name: 'Cuernitos', ic: '😈', price: 350 }, { id: 'tophat', name: 'Sombrero de copa', ic: '🎩', price: 400 }, { id: 'halo', name: 'Aureola', ic: '😇', price: 450 }, { id: 'crown', name: 'Corona', ic: '👑', price: 600 }
];
export const FACES = [
  { id: 'none', name: 'Nada', ic: '✖', price: 0 }, { id: 'mustache', name: 'Bigote', ic: '👨', price: 150 }, { id: 'shades', name: 'Lentes de sol', ic: '🕶️', price: 150 },
  { id: 'aviator', name: 'Lentes aviador', ic: '😎', price: 250 }, { id: 'mask', name: 'Antifaz', ic: '🎭', price: 200 }, { id: 'neon', name: 'Visor neón', ic: '🥽', price: 350 }, { id: 'monocle', name: 'Monóculo', ic: '🧐', price: 300 }
];
export const NECKS = [
  { id: 'none', name: 'Nada', ic: '✖', price: 0 }, { id: 'bowtie', name: 'Corbatín', ic: '🎀', price: 150 }, { id: 'scarf', name: 'Bufanda', ic: '🧣', price: 150 },
  { id: 'medal', name: 'Medalla', ic: '🏅', price: 250 }, { id: 'pearls', name: 'Collar de perlas', ic: '📿', price: 300 }, { id: 'chain', name: 'Cadena de oro', ic: '⛓️', price: 350 }
];
export const BACKS = [
  { id: 'none', name: 'Nada', ic: '✖', price: 0 }, { id: 'capeR', name: 'Capa roja', ic: '🦸', price: 300 }, { id: 'capeN', name: 'Capa negra', ic: '🦇', price: 300 },
  { id: 'katana', name: 'Katana', ic: '⚔️', price: 450 }, { id: 'bat', name: 'Alas de murciélago', ic: '🦇', price: 500 }, { id: 'angel', name: 'Alas de ángel', ic: '🪽', price: 600 }, { id: 'jet', name: 'Mochila cohete', ic: '🚀', price: 700 }
];
let lookProvider = () => ({}), override = null;
export function setLookProvider(fn) { lookProvider = fn; }
export function previewLook(look) { override = look; }
function lookOf(id) { const L = lookProvider(id) || {}; return override && L.mine ? { ...L, ...override } : L; }
export const lookKey = (id) => JSON.stringify(lookOf(id));
function accessories(g, head, L, o) {
  const fixedHead = o.robot || o.knight || o.helm || o.hat || o.ninja;
  if (L.hat && L.hat !== 'none' && !fixedHead) hat(head, L.hat);
  if (L.hat === 'halo' || L.hat === 'phones') { if (fixedHead && L.hat === 'halo') hat(head, 'halo'); }
  const F = L.face; const fz = o.robot === 'titan' ? 0.04 : 0;
  if (F === 'shades' || F === 'aviator') { const lens = shiny(F === 'aviator' ? 0x3a2a12 : 0x0b0a10, { roughness: 0.04, metalness: F === 'aviator' ? 0.5 : 0 }); for (const sx of [-1, 1]) { head.add(sph(0.062, lens, [sx * 0.09, 1.13, 0.22 + fz], F === 'aviator' ? [1.15, 1.0, 0.35] : [1.25, 0.75, 0.35])); if (F === 'aviator') head.add(torus(0.062, 0.008, MT.gold, [sx * 0.09, 1.13, 0.225 + fz], [0, 0, 0])); } head.add(P(new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.014, 0.02), F === 'aviator' ? MT.gold : lens), 0, 1.165, 0.232 + fz)); }
  if (F === 'mask') { const msk = shapeMesh([[-1, 0.3], [-0.5, 0.55], [0, 0.35], [0.5, 0.55], [1, 0.3], [0.85, -0.25], [0.3, -0.25], [0, 0.0], [-0.3, -0.25], [-0.85, -0.25], [-1, 0.3]], shiny(0x111216), 0.015, 0.17); P(msk, 0, 1.13, 0.2 + fz, -0.05, 0, 0); const gp = msk.geometry.attributes.position; for (let i = 0; i < gp.count; i++) { const x = gp.getX(i); gp.setZ(i, gp.getZ(i) - x * x * 1.6); } msk.geometry.computeVertexNormals(); head.add(msk); }
  if (F === 'neon') head.add(sph(0.27, glowM(0x19d3ff, 1.4), [0, 1.14, 0.04 + fz], [0.98, 0.22, 1.0]));
  if (F === 'monocle') { head.add(torus(0.05, 0.009, MT.gold, [0.09, 1.135, 0.235 + fz])); head.add(limb([0.13, 1.1, 0.23 + fz], [0.16, 0.85, 0.2], 0.004, MT.gold)); }
  if (F === 'mustache' && !o.robot) { const mh = hairM(o.hair ? o.hair[1] : 0x2a1a10); for (const sx of [-1, 1]) head.add(P(new THREE.Mesh(new THREE.CapsuleGeometry(0.022, 0.06, 4, 10), mh), sx * 0.04, 1.03, 0.235, 0, sx * 0.3, Math.PI / 2 + sx * 0.35)); }
  const N = L.neck;
  if (N === 'bowtie') for (const sx of [-1, 1]) { const c = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.08, 4), shiny(0xd7261e)); P(c, sx * 0.04, 0.73, 0.17, 0, 0, sx * Math.PI / 2); g.add(c); }
  if (N === 'scarf') { const sc = cloth(0xffb21f); g.add(torus(0.14, 0.05, sc, [0, 0.77, 0.0], [Math.PI / 2 - 0.25, 0, 0])); g.add(limb([0.08, 0.74, 0.14], [0.14, 0.45, 0.2], 0.04, sc)); }
  if (N === 'medal') { g.add(limb([-0.12, 0.76, 0.12], [0, 0.55, 0.22], 0.012, cloth(0x1f4fd6))); g.add(limb([0.12, 0.76, 0.12], [0, 0.55, 0.22], 0.012, cloth(0xd7261e))); g.add(P(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.015, 20), MT.gold), 0, 0.5, 0.225, Math.PI / 2 - 0.3, 0, 0)); }
  if (N === 'pearls') for (let k = 0; k < 13; k++) { const a = (k / 12 - 0.5) * 2.4; g.add(sph(0.021, shiny(0xf7f2ea, { roughness: 0.15 }), [Math.sin(a) * 0.15, 0.74 - Math.cos(a) * 0.09, 0.14 + Math.cos(a) * 0.06], null, 10)); }
  if (N === 'chain') for (let k = 0; k < 11; k++) { const a = (k / 10 - 0.5) * 2.3; g.add(torus(0.024, 0.008, MT.gold, [Math.sin(a) * 0.17, 0.7 - Math.cos(a) * 0.14, 0.17 + Math.cos(a) * 0.06], [0, k % 2 ? Math.PI / 2 : 0, 0])); }
  const B = L.back;
  if (B === 'capeR' || B === 'capeN') { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.5, 0.8, 24, 1, true, Math.PI * 0.62, Math.PI * 0.76), cloth(B === 'capeR' ? 0xc8202a : 0x111216, { side: THREE.DoubleSide })); c.userData.keep = true; c.position.set(0, 0.34, -0.06); c.rotation.x = 0.2; g.add(c); for (const sx of [-1, 1]) g.add(sph(0.05, MT.gold, [sx * 0.24, 0.72, 0.14])); }
  if (B === 'katana' && !o.katana) { const k = new THREE.Group(); k.position.set(0, 0.55, -0.24); k.rotation.z = 0.7; k.add(new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.9, 0.025), MT.black)); k.add(P(new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.24, 10), cloth(0xd7261e)), 0, 0.57, 0)); g.add(k); }
  if (B === 'angel' || B === 'bat') for (const sx of [-1, 1]) { const w = new THREE.Group(); w.position.set(sx * 0.12, 0.6, -0.22); w.rotation.set(0.2, sx * 0.5, sx * -0.25); const m = B === 'angel' ? phys({ color: 0xffffff, roughness: 0.6, sheen: 1, sheenColor: new THREE.Color(0xffffff) }) : shiny(0x1b1020); for (let f = 0; f < 4; f++) w.add(P(new THREE.Mesh(new THREE.CapsuleGeometry(B === 'angel' ? 0.06 : 0.035, 0.32 - f * 0.05, 4, 10), m), sx * (0.12 + f * 0.09), 0.1 - f * 0.06, 0, 0, 0, sx * (1.0 + f * 0.25))); if (B === 'bat') w.add(P(shapeMesh([[0, 0], [1, 0.5], [0.8, -0.1], [0.6, -0.5], [0.3, -0.2], [0, 0]], m, 0.01, 0.42), 0, 0.05, 0, 0, sx < 0 ? Math.PI : 0, 0)); g.add(w); }
  if (B === 'jet') { const j = metal(0xdfe3ea, 0.2); for (const sx of [-1, 1]) { g.add(P(new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.4, 16), j), sx * 0.11, 0.55, -0.3)); g.add(P(new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.12, 16), shiny(0xd7261e)), sx * 0.11, 0.81, -0.3)); g.add(P(new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.18, 12), glowM(0xff8a1f, 2.6)), sx * 0.11, 0.26, -0.3, Math.PI, 0, 0)); } }
}
// piernas de pie / corriendo (modo a pie). pose: 'stand' | 'run' | 'jump'
// piernas articuladas (cadera y rodilla) para el modo aventura: se animan al caminar, correr y saltar
function legsRig(g, o, legM, bulk) {
  const shoe = o.boots ? shiny(o.boots) : o.robot || o.knight ? metal(o.suit, 0.3) : shiny(0xf2f4f8, { roughness: 0.35 }), sole = shiny(o.acc ?? 0xd7261e), shin = o.boots ? shiny(o.boots) : legM;
  g.userData.legs = [];
  for (const sx of [-1, 1]) { const hip = new THREE.Group(); hip.position.set(sx * 0.13 * bulk, 0.04, 0); g.add(hip);
    hip.add(tubeVar([[0, 0, 0], [sx * 0.005, -0.2, 0.025], [sx * 0.01, -0.42, 0.03]], [0.12 * bulk, 0.1 * bulk, 0.08], legM));
    const knee = new THREE.Group(); knee.position.set(sx * 0.01, -0.42, 0.03); hip.add(knee);
    knee.add(tubeVar([[0, 0, 0], [0, -0.2, -0.015], [0, -0.42, -0.03]], [0.08, 0.07, 0.055], shin));
    knee.add(P(new THREE.Mesh(new RoundedBoxGeometry(0.14, 0.1, 0.27, 3, 0.04), shoe), 0, -0.46, 0.03)); knee.add(P(new THREE.Mesh(new RoundedBoxGeometry(0.15, 0.035, 0.29, 2, 0.015), sole), 0, -0.51, 0.03));
    g.userData.legs.push({ hip, knee, sx }); }
  if (o.gown) { const sk = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.5, 0.62, 28, 1, true), cloth(o.gown, { side: THREE.DoubleSide })); sk.position.set(0, -0.22, 0.02); sk.userData.keep = true; g.add(sk); g.add(P(new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.025, 6, 32), shiny(o.acc)), 0, -0.53, 0.02, Math.PI / 2, 0, 0)); }
}
function legsStanding(g, o, legM, bulk, pose, ph) {
  if (pose === 'rig') return legsRig(g, o, legM, bulk);
  const shoe = o.boots ? shiny(o.boots) : o.robot || o.knight ? metal(o.suit, 0.3) : shiny(0xf2f4f8, { roughness: 0.35 }), sole = shiny(o.acc ?? 0xd7261e);
  for (const sx of [-1, 1]) { const fw = pose === 'run' ? Math.sin(ph + (sx > 0 ? 0 : Math.PI)) : 0, jump = pose === 'jump';
    const hip = [sx * 0.13 * bulk, 0.04, 0], knee = jump ? [sx * 0.15, -0.3, sx > 0 ? 0.32 : 0.12] : [sx * 0.14, -0.42 + Math.max(0, fw) * 0.08, 0.08 + fw * 0.26], ank = jump ? [sx * 0.15, -0.62, sx > 0 ? 0.05 : -0.22] : [sx * 0.14, fw < 0 ? -0.66 - fw * 0.1 : -0.84 + fw * 0.06, fw < 0 ? -0.1 + fw * 0.42 : 0.06 + fw * 0.2];
    g.add(tubeVar([hip, [(hip[0] + knee[0]) / 2, (hip[1] + knee[1]) / 2, (hip[2] + knee[2]) / 2 + 0.02], knee], [0.12 * bulk, 0.1 * bulk, 0.08], legM));
    g.add(tubeVar([knee, [(knee[0] + ank[0]) / 2, (knee[1] + ank[1]) / 2, (knee[2] + ank[2]) / 2 - 0.02], ank], [0.08, 0.07, 0.055], o.boots ? shiny(o.boots) : legM));
    const sh = new THREE.Group(); sh.position.set(...ank); sh.rotation.x = fw < 0 ? -0.9 * -fw : jump ? 0.4 : 0; sh.add(P(new THREE.Mesh(new RoundedBoxGeometry(0.14, 0.1, 0.27, 3, 0.04), shoe), 0, -0.04, 0.06)); sh.add(P(new THREE.Mesh(new RoundedBoxGeometry(0.15, 0.035, 0.29, 2, 0.015), sole), 0, -0.09, 0.06)); g.add(sh); }
  if (o.gown) { const sk = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.5, 0.62, 28, 1, true), cloth(o.gown, { side: THREE.DoubleSide })); sk.position.set(0, -0.22, 0.02); sk.userData.keep = true; g.add(sk); g.add(P(new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.025, 6, 32), shiny(o.acc)), 0, -0.53, 0.02, Math.PI / 2, 0, 0)); }
}
// recoloca un grupo para que gire sobre su articulación (hombro o cuello)
function pivot(grp, p) { grp.position.set(...p); for (const c of grp.children) c.position.sub(new V3(...p)); }
function finish(g) { if (g.userData.head) { pivot(g.userData.head, [0, 0.9, 0]); g.userData.headPivot = g.userData.head; } for (const a of g.userData.arms || []) pivot(a, a.userData.sh); g.traverse(o => { if (o.isMesh) o.castShadow = true; }); }
