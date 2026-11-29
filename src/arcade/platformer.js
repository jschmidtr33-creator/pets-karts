// Modo Arcade: plataformas a pie, estilo Crash Bandicoot.
// El nivel avanza hacia +Z. El personaje corre, salta, gira (tornado) y rompe cajas.
import * as THREE from 'three';
import { makeCharacter } from '../engine/pets.js';
import { bakeGroup } from '../engine/engine.js';
import { SpriteParticles } from '../engine/fx.js';
import { audio } from '../audio/audio.js';

const V3 = THREE.Vector3;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const GRAV = 34, JUMP = 13.2, RUN = 9.5, SPIN_T = 0.45;

// ---------- mundos y niveles ----------
export const WORLDS = [
  { id: 'jungla', name: 'Jungla Esmeralda', song: 'park', thumb: 'bosque', sky: [0x7ec8f0, 0xd8f0ff], fog: 0xbfe3c8, top: 0x5cc93a, side: 0x7a5534, rock: 0x6d6a5a, pit: 'water', trees: [0x2f9e44, 0x3fbf4f, 0x1f7a34], trunk: 0x6b4423 },
  { id: 'costa', name: 'Costa Dorada', song: 'beach', thumb: 'playa', sky: [0x5fb6f0, 0xfff0c8], fog: 0xf6dcb4, top: 0xf2d58e, side: 0xc79b5a, rock: 0xa08c68, pit: 'water', trees: [0x46b04a, 0x5cc25a, 0x3a9a3e], trunk: 0x9a6b3a, palm: true },
  { id: 'nieve', name: 'Picos Nevados', song: 'snow', thumb: 'cumbre', sky: [0x8fb8e8, 0xeef5ff], fog: 0xdfe9f6, top: 0xf6f9ff, side: 0x8a94a6, rock: 0x6d7584, pit: 'ice', trees: [0x2f6b4f, 0x3a7a5a, 0x24563f], trunk: 0x5a4030, snowy: true },
  { id: 'volcan', name: 'Cráter de Fuego', song: 'volcano', thumb: 'volcan', sky: [0x5a1e22, 0xff9a5a], fog: 0x9a5a48, top: 0x8a6a5a, side: 0x4a3530, rock: 0x5a4038, pit: 'lava', trees: [0x3a2a22, 0x4a3026, 0x2a1e1a], trunk: 0x2a1e1a, dead: true }
];
const LEVEL_NAMES = [
  ['Senda de Lianas', 'Templo Perdido', 'Río Salvaje'],
  ['Playa de Cangrejos', 'Muelle Roto', 'Acantilado Dorado'],
  ['Puente Helado', 'Cueva de Cristal', 'Cima Ventosa'],
  ['Río de Lava', 'Fortaleza de Ceniza', 'Corazón del Volcán']
];
export const LEVELS = WORLDS.flatMap((w, wi) => LEVEL_NAMES[wi].map((name, li) => ({ id: `${w.id}${li + 1}`, world: wi, idx: li, name, diff: wi * 3 + li, seed: 1337 + wi * 97 + li * 13 })));

// generador pseudoaleatorio con semilla (mismo nivel siempre igual)
function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// Diseño del nivel: una lista de plataformas y objetos sobre ellas
function design(lv) {
  const R = rng(lv.seed); const d = lv.diff; const segs = 30 + d * 2; const P = [], O = [];
  let z = 0, y = 0, x = 0;
  const plat = (len, w = 8, opts = {}) => { P.push({ x0: x - w / 2, x1: x + w / 2, z0: z, z1: z + len, top: y, ...opts }); z += len; };
  plat(14); O.push({ t: 'coin', x: 0, z: 8, y: 1.2 }, { t: 'coin', x: 0, z: 10, y: 1.2 }, { t: 'coin', x: 0, z: 12, y: 1.2 });
  let sinceCk = 0;
  for (let i = 0; i < segs; i++) {
    const r = R(); const gapP = 0.18 + d * 0.015, movP = d >= 2 ? 0.08 + d * 0.01 : 0, stepP = 0.16, narP = d >= 1 ? 0.1 : 0;
    if (r < gapP) { z += 2.6 + R() * Math.min(1.8, 0.8 + d * 0.12); const ny = clamp(y + (R() < 0.3 ? 1.2 : R() < 0.3 ? -1.2 : 0), -2, 6); y = ny; plat(6 + R() * 4); }
    else if (r < gapP + movP) { z += 1.2; P.push({ x0: -1.8, x1: 1.8, z0: z, z1: z + 3.6, top: y, move: { ax: 3 + R() * 2, sp: 0.9 + R() * 0.6, ph: R() * 6 } }); z += 3.6; plat(6); }
    else if (r < gapP + movP + stepP) { y = clamp(y + 1.2, -2, 6); plat(5 + R() * 3); }
    else if (r < gapP + movP + stepP + narP) { plat(7 + R() * 4, 2.6); }
    else plat(7 + R() * 5);
    const p = P[P.length - 1]; const cz = (p.z0 + p.z1) / 2; const w = p.x1 - p.x0; const k = R();
    sinceCk++;
    if (sinceCk >= 9 && !p.move && w > 5) { O.push({ t: 'check', x: p.x0 + 1.2, z: cz, y: p.top }); sinceCk = 0; }
    if (p.move) { O.push({ t: 'coin', x: 0, z: cz, y: p.top + 1.4, on: P.length - 1 }); continue; }
    if (k < 0.32 && w > 3) { const n = 1 + Math.floor(R() * 3); for (let c = 0; c < n; c++) O.push({ t: R() < 0.12 + d * 0.01 ? 'tnt' : R() < 0.1 ? 'life' : R() < 0.25 ? 'bounce' : 'wood', x: clamp((c - (n - 1) / 2) * 1.3 + (R() - 0.5) * 2, p.x0 + 0.8, p.x1 - 0.8), z: cz + (R() - 0.5) * 2, y: p.top }); if (R() < 0.3) O.push({ t: 'wood', x: (R() - 0.5) * 2, z: cz, y: p.top + 1.25 }); }
    else if (k < 0.32 + 0.16 + d * 0.025 && w > 5 && p.z1 - p.z0 > 6) O.push({ t: R() < 0.5 ? 'crab' : 'beetle', x: 0, z: cz, y: p.top, range: Math.min(3, w / 2 - 1) });
    else if (k < 0.62 + d * 0.01 && w > 3 && d >= 1) O.push({ t: 'spike', x: (R() - 0.5) * (w - 2.4), z: cz, y: p.top });
    if (R() < 0.55) { const lane = (R() - 0.5) * Math.max(0, w - 2); for (let c = 0; c < 4; c++) O.push({ t: 'coin', x: lane, z: p.z0 + 1 + c * 1.3, y: p.top + 1.2 }); }
  }
  plat(18); O.push({ t: 'goal', x: 0, z: z - 7, y });
  return { P, O, len: z };
}

// ---------- texturas ----------
function crateTex(kind) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  const base = { wood: '#c98a3c', bounce: '#c98a3c', life: '#c98a3c', tnt: '#d7261e', check: '#2f8fd8' }[kind];
  g.fillStyle = base; g.fillRect(0, 0, 128, 128); g.strokeStyle = 'rgba(60,30,0,.55)'; g.lineWidth = 10; g.strokeRect(5, 5, 118, 118);
  if (kind === 'wood' || kind === 'bounce' || kind === 'life') { g.lineWidth = 9; g.beginPath(); g.moveTo(10, 10); g.lineTo(118, 118); g.stroke(); for (let i = 1; i < 4; i++) { g.strokeStyle = 'rgba(90,50,10,.25)'; g.lineWidth = 2; g.beginPath(); g.moveTo(10, i * 32); g.lineTo(118, i * 32); g.stroke(); } }
  g.fillStyle = '#fff'; g.font = '900 54px "Barlow Condensed", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  if (kind === 'tnt') { g.fillStyle = '#ffd23f'; g.fillRect(8, 44, 112, 40); g.fillStyle = '#1b1d24'; g.fillText('TNT', 64, 66); }
  if (kind === 'bounce') { g.fillStyle = '#ffd23f'; g.beginPath(); g.moveTo(64, 30); g.lineTo(96, 70); g.lineTo(32, 70); g.fill(); g.fillRect(52, 70, 24, 26); }
  if (kind === 'life') { g.fillStyle = '#ff3b6b'; g.beginPath(); g.arc(50, 56, 18, 0, 7); g.arc(78, 56, 18, 0, 7); g.moveTo(34, 64); g.lineTo(64, 100); g.lineTo(94, 64); g.fill(); }
  if (kind === 'check') { g.fillText('C', 64, 68); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

export class Platformer {
  constructor({ renderer, level, charId, portrait = false }) {
    this.lv = level; this.W = WORLDS[level.world]; this.renderer = renderer; const W = this.W;
    this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(58, 16 / 9, 0.1, 600); this.aspect = 16 / 9;
    this.events = []; this.state = 'intro'; this.introT = 1.6; this.time = 0; this.paused = false;
    this.lives = 4; this.coins = 0; this.deaths = 0; this.cratesBroken = 0;
    const { P, O, len } = design(level); this.P = P; this.len = len; this.parT = Math.round(len / 6.2 + 8);
    this._buildWorld(); this._buildObjects(O); this._buildPlayer(charId);
    this.fx = new SpriteParticles(this.scene, 500); this.glowFx = new SpriteParticles(this.scene, 300, { additive: true });
    this.spawn = new V3(0, 0, 3); this._respawn(true);
  }
  // ---------- mundo ----------
  _buildWorld() {
    const W = this.W, s = this.scene;
    const sky = document.createElement('canvas'); sky.width = 4; sky.height = 256; const g = sky.getContext('2d'); const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, '#' + W.sky[0].toString(16).padStart(6, '0')); gr.addColorStop(1, '#' + W.sky[1].toString(16).padStart(6, '0')); g.fillStyle = gr; g.fillRect(0, 0, 4, 256);
    const st = new THREE.CanvasTexture(sky); st.colorSpace = THREE.SRGBColorSpace; s.background = st; s.fog = new THREE.Fog(W.fog, 45, 150);
    s.add(new THREE.HemisphereLight(W.id === 'volcan' ? 0xffd0b0 : 0xffffff, W.side, W.id === 'volcan' ? 1.9 : 1.5));
    const sun = new THREE.DirectionalLight(W.id === 'volcan' ? 0xffb080 : 0xfff2dd, 2.6); sun.position.set(-12, 22, -8); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); const sc = sun.shadow.camera; sc.left = -22; sc.right = 22; sc.top = 22; sc.bottom = -22; sc.near = 1; sc.far = 80; sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.03; s.add(sun); s.add(sun.target); this.sun = sun;
    // plataformas: capa superior (pasto/arena/nieve) y cuerpo de tierra/roca
    const topM = new THREE.MeshStandardMaterial({ color: W.top, roughness: 0.85 }); const sideM = new THREE.MeshStandardMaterial({ color: W.side, roughness: 0.9 });
    this.platMeshes = [];
    for (const p of this.P) {
      const w = p.x1 - p.x0, l = p.z1 - p.z0, h = p.move ? 0.8 : 14; const grp = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, l), sideM); body.position.y = -h / 2 - 0.3; body.receiveShadow = true; body.castShadow = !!p.move; grp.add(body);
      const top = new THREE.Mesh(new THREE.BoxGeometry(w + 0.2, 0.32, l + 0.2), topM); top.position.y = -0.16; top.receiveShadow = true; top.castShadow = !!p.move; grp.add(top);
      if (!p.move) for (let i = 0; i < Math.floor(l / 2.2); i++) for (const sx of [-1, 1]) { if (W.snowy || W.id === 'volcan') continue; const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.5, 5), topM); tuft.position.set(sx * (w / 2 + 0.05), 0.05, -l / 2 + 1 + i * 2.2 + (i % 2) * 0.6); grp.add(tuft); }
      grp.position.set((p.x0 + p.x1) / 2, p.top, (p.z0 + p.z1) / 2); s.add(grp); p.mesh = grp; p.cx = (p.x0 + p.x1) / 2; p.hw = w / 2; this.platMeshes.push(grp);
    }
    // abismo: agua, hielo o lava
    const pitCol = { water: 0x2a8fd0, ice: 0x6aa0d8, lava: 0xff5a1a }[W.pit];
    const pitM = W.pit === 'lava' ? new THREE.MeshBasicMaterial({ color: new THREE.Color(1.15, 0.32, 0.06), toneMapped: false }) : new THREE.MeshStandardMaterial({ color: pitCol, roughness: 0.15, metalness: 0.2, transparent: true, opacity: 0.92 });
    const pit = new THREE.Mesh(new THREE.PlaneGeometry(220, this.len + 160), pitM); pit.rotation.x = -Math.PI / 2; pit.position.set(0, -7, this.len / 2); s.add(pit); this.pit = pit;
    // bordes: paredes de roca y árboles a los lados
    const rockM = new THREE.MeshStandardMaterial({ color: W.rock, roughness: 0.95, flatShading: true });
    const rockG = new THREE.IcosahedronGeometry(1, 0); const nR = Math.floor(this.len / 3);
    const rocks = new THREE.InstancedMesh(rockG, rockM, nR * 2); const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(); const R = rng(this.lv.seed + 5);
    for (let i = 0; i < nR * 2; i++) { const sx = i % 2 ? 1 : -1; const sz = 3 + R() * 6; e.set(R() * 3, R() * 3, R() * 3); q.setFromEuler(e); m4.compose(new V3(sx * (13 + R() * 9), -6 + R() * 5, (i >> 1) * 3 - 20), q, new V3(sz, sz * (1 + R()), sz)); rocks.setMatrixAt(i, m4); }
    rocks.receiveShadow = true; s.add(rocks);
    const nT = Math.floor(this.len / 4); const trunkM = new THREE.MeshStandardMaterial({ color: W.trunk, roughness: 0.9 }); const leafMs = W.trees.map(c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.75, flatShading: true }));
    const trunkG = new THREE.CylinderGeometry(0.25, 0.4, 4, 6); trunkG.translate(0, 2, 0); const leafG = W.palm ? new THREE.ConeGeometry(2.4, 1.2, 7) : W.dead ? new THREE.ConeGeometry(0.5, 2.5, 4) : W.snowy ? new THREE.ConeGeometry(1.8, 4.2, 8) : new THREE.IcosahedronGeometry(2, 0);
    const trunks = new THREE.InstancedMesh(trunkG, trunkM, nT * 2); const leaves = leafMs.map(mm => new THREE.InstancedMesh(leafG, mm, nT * 2)); const cnt = leafMs.map(() => 0);
    for (let i = 0; i < nT * 2; i++) { const sx = i % 2 ? 1 : -1; const pos = new V3(sx * (10 + R() * 14), 0, (i >> 1) * 4 - 20 + R() * 2); const near = this.P.find(p => pos.z >= p.z0 - 2 && pos.z <= p.z1 + 2); pos.y = (near ? near.top : 0) - 1 + R() * 2; const sc = 0.9 + R() * 0.8;
      m4.compose(pos, q.identity(), new V3(sc, sc, sc)); trunks.setMatrixAt(i, m4); const li = Math.floor(R() * leafMs.length); m4.compose(pos.clone().setY(pos.y + 4 * sc + (W.snowy ? 1 : 0.6)), q.setFromEuler(e.set(0, R() * 3, 0)), new V3(sc, sc, sc)); leaves[li].setMatrixAt(cnt[li]++, m4); }
    trunks.castShadow = true; s.add(trunks); leaves.forEach((l, i) => { l.count = cnt[i]; l.castShadow = true; s.add(l); });
    // montañas lejanas
    const mtM = new THREE.MeshStandardMaterial({ color: new THREE.Color(W.fog).lerp(new THREE.Color(W.rock), 0.4), roughness: 1, flatShading: true });
    for (let i = 0; i < 14; i++) { const h = 30 + R() * 40; const mt = new THREE.Mesh(new THREE.ConeGeometry(h * 0.8, h, 6), mtM); mt.position.set((R() - 0.5) * 220, -8 + h / 2, this.len + 40 + R() * 60); s.add(mt); if (W.snowy) { const cap = new THREE.Mesh(new THREE.ConeGeometry(h * 0.28, h * 0.35, 6), new THREE.MeshStandardMaterial({ color: 0xffffff, flatShading: true })); cap.position.set(mt.position.x, mt.position.y + h * 0.33, mt.position.z); s.add(cap); } }
  }
  // ---------- objetos ----------
  _buildObjects(O) {
    const s = this.scene; this.crates = []; this.coinsL = []; this.enemies = []; this.spikes = []; this.checks = [];
    const tex = {}; const crateM = (k) => (tex[k] ||= new THREE.MeshStandardMaterial({ map: crateTex(k), roughness: 0.7 })); const cg = new THREE.BoxGeometry(1.2, 1.2, 1.2);
    const coinG = new THREE.CylinderGeometry(0.42, 0.42, 0.12, 20); coinG.rotateX(Math.PI / 2); const coinM = new THREE.MeshStandardMaterial({ color: 0xffc94a, metalness: 1, roughness: 0.22, emissive: 0x6a4200, emissiveIntensity: 0.6 });
    for (const o of O) {
      if (['wood', 'tnt', 'bounce', 'life', 'check'].includes(o.t)) { const m = new THREE.Mesh(cg, crateM(o.t)); m.position.set(o.x, o.y + 0.6, o.z); m.castShadow = true; m.receiveShadow = true; s.add(m); this.crates.push({ kind: o.t, m, pos: m.position, alive: true, fuse: -1 }); }
      else if (o.t === 'coin') { const m = new THREE.Mesh(coinG, coinM); m.position.set(o.x, o.y, o.z); m.castShadow = true; s.add(m); this.coinsL.push({ m, pos: m.position, alive: true, on: o.on }); }
      else if (o.t === 'crab' || o.t === 'beetle') this.enemies.push(this._makeEnemy(o));
      else if (o.t === 'spike') { const g = new THREE.Group(); const sm = new THREE.MeshStandardMaterial({ color: 0xc9ced8, metalness: 0.8, roughness: 0.3 }); const base = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.15, 1.6), new THREE.MeshStandardMaterial({ color: 0x3a3d46 })); g.add(base); for (let i = 0; i < 4; i++) { const sp = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.9, 6), sm); sp.position.set((i % 2 - 0.5) * 0.7, 0.45, (Math.floor(i / 2) - 0.5) * 0.7); sp.castShadow = true; g.add(sp); } g.position.set(o.x, o.y, o.z); s.add(g); this.spikes.push({ g, pos: g.position, base: o.y, ph: o.z }); }
      else if (o.t === 'goal') { const g = new THREE.Group(); const ring = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.32, 16, 48), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.2, 0.3), toneMapped: false })); ring.position.y = 3; g.add(ring); const disc = new THREE.Mesh(new THREE.CircleGeometry(2.4, 40), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.6, 1.4, 2), toneMapped: false, transparent: true, opacity: 0.55, side: THREE.DoubleSide })); disc.position.y = 3; g.add(disc); const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.7), new THREE.MeshStandardMaterial({ color: 0x39d0ff, emissive: 0x1a6aa0, metalness: 0.4, roughness: 0.1 })); gem.position.y = 3; g.add(gem); g.position.set(o.x, o.y, o.z); s.add(g); this.goal = { g, pos: g.position, gem, ring }; }
    }
    this.totalCrates = this.crates.length;
  }
  _makeEnemy(o) {
    const g = new THREE.Group(); const crab = o.t === 'crab'; const bodyM = new THREE.MeshStandardMaterial({ color: crab ? 0xe0452a : 0x6a2bd8, roughness: 0.4, metalness: 0.1 });
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.7, 20, 14), bodyM); body.scale.set(1.25, 0.65, 1); body.position.y = 0.6; body.castShadow = true; g.add(body);
    const eyeW = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2 }), eyeB = new THREE.MeshStandardMaterial({ color: 0x111111 });
    for (const sx of [-1, 1]) { const st = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.5), bodyM); st.position.set(sx * 0.3, 1.1, 0.3); g.add(st); const e = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), eyeW); e.position.set(sx * 0.3, 1.38, 0.32); g.add(e); const p = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), eyeB); p.position.set(sx * 0.3, 1.38, 0.46); g.add(p);
      if (crab) { const cl = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 10), bodyM); cl.scale.set(1, 0.7, 1.3); cl.position.set(sx * 1.05, 0.75, 0.35); cl.castShadow = true; g.add(cl); }
      else { const horn = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.5, 8), new THREE.MeshStandardMaterial({ color: 0xffd23f })); horn.position.set(sx * 0.25, 1.0, 0.55); horn.rotation.x = 0.8; g.add(horn); }
      for (let k = 0; k < 3; k++) { const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.6), new THREE.MeshStandardMaterial({ color: 0x3a1a10 })); leg.position.set(sx * (0.55 + k * 0.12), 0.25, -0.3 + k * 0.3); leg.rotation.z = sx * 0.9; g.add(leg); } }
    g.position.set(o.x, o.y, o.z); this.scene.add(g); return { g, pos: g.position, home: o.x, range: o.range, base: o.y, ph: o.z * 0.7, alive: true, crab, dead: 0 };
  }
  _buildPlayer(id) {
    const g = new THREE.Group(); const ch = makeCharacter(id); ch.scale.setScalar(0.95); ch.position.y = 1.05; g.add(ch);
    const legM = new THREE.MeshStandardMaterial({ color: 0x1b1d24, roughness: 0.6 }); const shoeM = new THREE.MeshPhysicalMaterial({ color: 0xff3b30, roughness: 0.4, clearcoat: 0.6 });
    this.legs = [-1, 1].map(sx => { const pv = new THREE.Group(); pv.position.set(sx * 0.22, 0.85, 0); const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.42, 4, 10), legM); leg.position.y = -0.3; pv.add(leg); const shoe = new THREE.Mesh(new THREE.SphereGeometry(0.17, 14, 10), shoeM); shoe.scale.set(1, 0.65, 1.5); shoe.position.set(0, -0.62, 0.08); pv.add(shoe); g.add(pv); return pv; });
    g.traverse(o => { if (o.isMesh) { o.castShadow = true; } }); this.ch = ch; this.pl = g; this.scene.add(g);
    const sh = new THREE.Mesh(new THREE.CircleGeometry(0.55, 24), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.32, depthWrite: false })); sh.rotation.x = -Math.PI / 2; this.scene.add(sh); this.shadow = sh;
    const swirl = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.12, 8, 32, Math.PI * 1.6), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.6, 2), toneMapped: false, transparent: true, opacity: 0.7 })); swirl.rotation.x = Math.PI / 2; swirl.visible = false; g.add(swirl); this.swirl = swirl;
    this.p = { pos: new V3(), vel: new V3(), onGround: false, ground: null, face: 0, spin: 0, spinCd: 0, hurtT: 0, inv: 0, run: 0, coyote: 0, jumpBuf: 0, dead: 0 };
  }
  // ---------- lógica ----------
  _respawn(first = false) {
    const p = this.p; p.pos.copy(this.spawn); p.pos.y = (this._groundAt(p.pos.x, p.pos.z, 99)?.top ?? 0) + (first ? 0 : 3); p.vel.set(0, 0, 0); p.dead = 0; p.inv = first ? 0 : 1.5; p.spin = 0; p.hidden = false;
    this.camPos = p.pos.clone().add(new V3(0, 5, -9)); this.camLook = p.pos.clone();
  }
  _platPos(pl) { return pl.move ? Math.sin(this.time * pl.move.sp + pl.move.ph) * pl.move.ax : 0; }
  _groundAt(x, z, maxTop) { let best = null; for (const pl of this.P) { if (z < pl.z0 || z > pl.z1) continue; const off = this._platPos(pl); if (x < pl.x0 + off - 0.25 || x > pl.x1 + off + 0.25) continue; if (pl.top <= maxTop + 0.05 && (!best || pl.top > best.top)) best = pl; } return best; }
  _die(why) {
    const p = this.p; if (p.dead > 0 || this.state !== 'play') return; p.dead = 1.4; this.lives--; this.deaths++; audio.sfx(why === 'fall' ? 'splash' : 'hit'); this.events.push({ type: 'die', why });
    for (let i = 0; i < 18; i++) this.fx.emit(p.pos.clone().setY(p.pos.y + 1), new V3((Math.random() - 0.5) * 8, Math.random() * 8, (Math.random() - 0.5) * 8), 0.8, new THREE.Color(1, 1, 1), 0.8);
    if (why !== 'fall') p.hidden = true;
  }
  _coinFx(pos, n = 1) { for (let i = 0; i < 6 * n; i++) this.glowFx.emit(pos.clone(), new V3((Math.random() - 0.5) * 5, Math.random() * 5, (Math.random() - 0.5) * 5), 0.5, new THREE.Color(2.4, 1.8, 0.4), 0.5); }
  _addCoins(n) { const before = Math.floor(this.coins / 50); this.coins += n; if (Math.floor(this.coins / 50) > before) { this.lives++; audio.sfx('unlock'); this.events.push({ type: 'msg', text: '¡VIDA EXTRA!' }); } }
  _breakCrate(c, how) {
    if (!c.alive) return; if (c.kind === 'tnt') { if (how === 'spin') this._explode(c); else if (c.fuse < 0) { c.fuse = 3; audio.sfx('tick'); } return; }
    c.alive = false; c.m.visible = false; this.cratesBroken++; audio.sfx('box');
    for (let i = 0; i < 14; i++) this.fx.emit(c.pos.clone(), new V3((Math.random() - 0.5) * 9, Math.random() * 8, (Math.random() - 0.5) * 9), 0.7, new THREE.Color(0.85, 0.55, 0.25), 0.6);
    if (c.kind === 'wood') { this._addCoins(3); this._coinFx(c.pos, 2); audio.sfx('coin'); }
    if (c.kind === 'bounce') { this._addCoins(5); this._coinFx(c.pos, 3); }
    if (c.kind === 'life') { this.lives++; audio.sfx('unlock'); this.events.push({ type: 'msg', text: '¡VIDA EXTRA!' }); }
    if (c.kind === 'check') { this.spawn.set(c.pos.x, c.pos.y, c.pos.z); this.events.push({ type: 'msg', text: '¡PUNTO DE CONTROL!' }); audio.sfx('got'); }
  }
  _explode(c) {
    c.alive = false; c.m.visible = false; this.cratesBroken++; audio.sfx('boom');
    for (let i = 0; i < 40; i++) this.glowFx.emit(c.pos.clone(), new V3((Math.random() - 0.5) * 14, Math.random() * 10, (Math.random() - 0.5) * 14), 0.7, new THREE.Color(3, 1.4, 0.3), 1.4);
    if (this.p.pos.distanceTo(c.pos) < 3 && this.p.inv <= 0) this._die('boom');
    for (const o of this.crates) if (o.alive && o !== c && o.pos.distanceTo(c.pos) < 2.5) { if (o.kind === 'tnt') { o.fuse = Math.min(o.fuse < 0 ? 0.25 : o.fuse, 0.25); } else this._breakCrate(o, 'boom'); }
    for (const e of this.enemies) if (e.alive && e.pos.distanceTo(c.pos) < 3) this._killEnemy(e);
  }
  _killEnemy(e) { e.alive = false; e.dead = 1; audio.sfx('bump'); this._addCoins(2); this._coinFx(e.pos.clone().setY(e.pos.y + 1), 1); }
  update(dt, inp) {
    if (this.paused) return; this.time += dt; const p = this.p;
    if (this.state === 'intro') { this.introT -= dt; if (this.introT <= 0) { this.state = 'play'; this.events.push({ type: 'go' }); } }
    const play = this.state === 'play';
    // plataformas móviles
    for (const pl of this.P) if (pl.move) pl.mesh.position.x = pl.cx + this._platPos(pl);
    // jugador
    if (p.dead > 0) { p.dead -= dt; if (p.dead <= 0) { if (this.lives <= 0) { this.state = 'over'; this.events.push({ type: 'over' }); } else this._respawn(); } }
    else if (play) {
      // movimiento relativo a la cámara (adelante = +Z)
      let mx = (inp.right ? -1 : 0) + (inp.left ? 1 : 0), mz = (inp.up ? 1 : 0) - (inp.down ? 1 : 0); if (inp.ax != null) { mx = -inp.ax; mz = -inp.ay; }
      const ml = Math.hypot(mx, mz); if (ml > 1) { mx /= ml; mz /= ml; }
      const acc = p.onGround ? 60 : 30; const tvx = mx * RUN, tvz = mz * RUN;
      p.vel.x += clamp(tvx - p.vel.x, -acc * dt, acc * dt); p.vel.z += clamp(tvz - p.vel.z, -acc * dt, acc * dt);
      if (ml > 0.15) { const tf = Math.atan2(mx, mz); let d = tf - p.face; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; p.face += d * Math.min(1, dt * 14); }
      if (inp.jumpEdge) p.jumpBuf = 0.14; else p.jumpBuf -= dt; p.coyote = p.onGround ? 0.1 : p.coyote - dt;
      if (p.jumpBuf > 0 && p.coyote > 0) { p.vel.y = JUMP; p.onGround = false; p.coyote = 0; p.jumpBuf = 0; audio.sfx('hop'); }
      if (!inp.jump && p.vel.y > 4) p.vel.y -= GRAV * dt * 1.2; // salto corto si se suelta
      p.spinCd -= dt; if (inp.spinEdge && p.spinCd <= 0) { p.spin = SPIN_T; p.spinCd = SPIN_T + 0.15; audio.sfx('sonic'); if (!p.onGround && p.vel.y < 2) p.vel.y = Math.max(p.vel.y, 2); }
      if (p.spin > 0) p.spin -= dt;
      p.vel.y -= GRAV * dt * (p.spin > 0 && p.vel.y < 0 ? 0.55 : 1);
      // carry con plataforma móvil
      if (p.onGround && p.ground?.move) { const prev = Math.sin((this.time - dt) * p.ground.move.sp + p.ground.move.ph) * p.ground.move.ax; p.pos.x += this._platPos(p.ground) - prev; }
      const oldY = p.pos.y; p.pos.addScaledVector(p.vel, dt);
      // límites laterales de la plataforma actual (paredes invisibles suaves solo al costado de cajas)
      const gnd = this._groundAt(p.pos.x, p.pos.z, Math.max(oldY, p.pos.y) + 0.01);
      if (gnd && p.vel.y <= 0 && p.pos.y <= gnd.top && oldY >= gnd.top - 0.6) { p.pos.y = gnd.top; p.vel.y = 0; if (!p.onGround) { audio.sfx('bump'); for (let i = 0; i < 5; i++) this.fx.emit(p.pos.clone(), new V3((Math.random() - 0.5) * 3, 1, (Math.random() - 0.5) * 3), 0.4, new THREE.Color(1, 1, 1), 0.4); } p.onGround = true; p.ground = gnd; }
      else { p.onGround = false; if (gnd == null || p.pos.y > gnd.top + 0.01) p.ground = null; }
      // no atravesar el frente de una plataforma más alta
      for (const pl of this.P) { if (pl.top > p.pos.y + 0.5 && p.pos.z > pl.z0 - 0.3 && p.pos.z < pl.z0 + 0.4 && p.pos.x > pl.x0 + this._platPos(pl) && p.pos.x < pl.x1 + this._platPos(pl) && p.vel.z > 0) { p.pos.z = pl.z0 - 0.3; p.vel.z = 0; } }
      if (p.pos.y < -5) this._die('fall');
      // cajas: sólidas, se rompen al caer encima o con el giro
      for (const c of this.crates) { if (!c.alive) continue; const dx = p.pos.x - c.pos.x, dz = p.pos.z - c.pos.z, top = c.pos.y + 0.6;
        if (p.spin > 0 && Math.abs(dx) < 1.6 && Math.abs(dz) < 1.6 && Math.abs(p.pos.y + 0.8 - c.pos.y) < 1.4) { this._breakCrate(c, 'spin'); continue; }
        if (Math.abs(dx) < 0.95 && Math.abs(dz) < 0.95) {
          if (p.vel.y <= 0 && p.pos.y >= top - 0.45 && oldY >= top - 0.05) { if (c.kind === 'tnt') { this._breakCrate(c, 'jump'); p.pos.y = top; p.vel.y = JUMP * 0.85; } else if (c.kind === 'check' || c.kind === 'life') { this._breakCrate(c, 'jump'); p.vel.y = JUMP * 0.6; } else { p.vel.y = c.kind === 'bounce' ? JUMP * 1.35 : JUMP * 0.75; this._breakCrate(c, 'jump'); } p.onGround = false; }
          else if (p.pos.y + 1.6 > c.pos.y - 0.6 && p.pos.y < top - 0.3) { if (Math.abs(dx) > Math.abs(dz)) { p.pos.x = c.pos.x + Math.sign(dx) * 0.95; p.vel.x = 0; } else { p.pos.z = c.pos.z + Math.sign(dz) * 0.95; p.vel.z = 0; } }
        } }
      // monedas
      for (const c of this.coinsL) { if (!c.alive) continue; if (p.pos.distanceToSquared(new V3(c.pos.x, c.pos.y - 0.9, c.pos.z)) < 1.3) { c.alive = false; c.m.visible = false; this._addCoins(1); audio.sfx('coin'); this._coinFx(c.pos); } }
      // enemigos
      for (const e of this.enemies) { if (!e.alive) continue; const dx = p.pos.x - e.pos.x, dz = p.pos.z - e.pos.z; if (dx * dx + dz * dz > 2.4 || Math.abs(p.pos.y - e.pos.y) > 1.6) continue;
        if (p.spin > 0) { this._killEnemy(e); e.fly = new V3(Math.sign(dx || 1) * -6, 10, 14); }
        else if (p.vel.y < 0 && p.pos.y > e.pos.y + 0.6) { this._killEnemy(e); p.vel.y = JUMP * 0.8; }
        else if (p.inv <= 0) this._die('enemy'); }
      for (const s of this.spikes) { const up = Math.sin(this.time * 2.2 + s.ph) > -0.2; s.g.children.slice(1).forEach(c => { c.position.y = up ? 0.45 : -0.3; }); if (up && p.inv <= 0 && Math.abs(p.pos.x - s.pos.x) < 0.95 && Math.abs(p.pos.z - s.pos.z) < 0.95 && p.pos.y < s.base + 0.6) this._die('spike'); }
      p.inv -= dt;
      // meta
      if (this.goal && Math.abs(p.pos.z - this.goal.pos.z) < 1.6 && Math.abs(p.pos.x - this.goal.pos.x) < 3.2 && p.pos.y > this.goal.pos.y - 1 && p.pos.y < this.goal.pos.y + 5) { this.state = 'win'; this.winT = 0; audio.sfx('finish'); this.events.push({ type: 'win' }); }
    }
    // TNT con mecha
    for (const c of this.crates) if (c.alive && c.fuse >= 0) { const prev = c.fuse; c.fuse -= dt; if (Math.ceil(prev) !== Math.ceil(c.fuse) && c.fuse > 0) audio.sfx('tick'); c.m.scale.setScalar(1 + Math.max(0, Math.sin(this.time * 20)) * 0.08); if (c.fuse <= 0) this._explode(c); }
    // enemigos patrullan
    for (const e of this.enemies) { if (e.alive) { e.pos.x = e.home + Math.sin(this.time * (e.crab ? 1.6 : 1.1) + e.ph) * e.range; e.g.rotation.y = Math.cos(this.time * (e.crab ? 1.6 : 1.1) + e.ph) > 0 ? -0.4 : 0.4; e.g.children[0].position.y = 0.6 + Math.abs(Math.sin(this.time * 9)) * 0.08; } else if (e.dead > 0) { e.dead -= dt; if (e.fly) { e.fly.y -= 30 * dt; e.pos.addScaledVector(e.fly, dt); e.g.rotation.x += dt * 10; } else e.g.scale.y = Math.max(0.05, e.g.scale.y - dt * 4); if (e.dead <= 0) e.g.visible = false; } }
    for (const c of this.coinsL) if (c.alive) { c.m.rotation.y += dt * 3; if (c.on != null) c.pos.x = this.P[c.on].cx + this._platPos(this.P[c.on]); }
    if (this.goal) { this.goal.gem.rotation.y += dt * 2; this.goal.ring.rotation.z += dt * 0.6; }
    if (this.state === 'win') { this.winT += dt; this.pl.rotation.y += dt * 6; if (this.winT > 2.2 && !this.done) { this.done = true; this.events.push({ type: 'results' }); } }
    this.fx.update(dt); this.glowFx.update(dt); this._anim(dt); this._camera(dt);
  }
  _anim(dt) {
    const p = this.p, g = this.pl; g.position.copy(p.pos); if (this.state !== 'win') g.rotation.y = p.face + (p.spin > 0 ? (SPIN_T - p.spin) / SPIN_T * Math.PI * 4 : 0);
    const sp = Math.hypot(p.vel.x, p.vel.z); p.run += dt * sp * 1.6; const sw = p.onGround ? Math.sin(p.run) * Math.min(1, sp / 4) * 0.9 : 0.5;
    this.legs[0].rotation.x = sw; this.legs[1].rotation.x = p.onGround ? -sw : -0.6; this.ch.position.y = 1.05 + (p.onGround ? Math.abs(Math.cos(p.run)) * 0.08 * Math.min(1, sp / 4) : 0); this.ch.rotation.x = p.onGround ? Math.min(1, sp / RUN) * 0.12 : -0.1;
    this.swirl.visible = p.spin > 0; if (p.spin > 0) this.swirl.rotation.z += dt * 30;
    g.visible = p.hidden ? false : (p.inv > 0 ? Math.floor(this.time * 14) % 2 === 0 : true);
    const gnd = this._groundAt(p.pos.x, p.pos.z, p.pos.y + 0.05); this.shadow.visible = !!gnd && p.dead <= 0; if (gnd) { this.shadow.position.set(p.pos.x, gnd.top + 0.03, p.pos.z); const h = p.pos.y - gnd.top; this.shadow.scale.setScalar(Math.max(0.4, 1 - h * 0.08)); }
    this.pit.material.opacity !== undefined && this.W.pit === 'lava' && (this.pit.material.color.setRGB(1.15 + Math.sin(this.time * 2) * 0.15, 0.32, 0.06));
  }
  _camera(dt) {
    const p = this.p; const portrait = this.aspect < 1; const back = portrait ? 12 : 9, up = portrait ? 7 : 5;
    const target = new V3(p.pos.x * 0.55, Math.max(p.pos.y, this.p.ground?.top ?? p.pos.y) + up, p.pos.z - back);
    const a = 1 - Math.exp(-dt * 5); this.camPos.lerp(target, a); this.camLook.lerp(new V3(p.pos.x * 0.75, p.pos.y + 1.2, p.pos.z + 6), a);
    this.camera.fov = portrait ? 70 : 58; this.camera.position.copy(this.camPos); this.camera.lookAt(this.camLook);
    this.sun.position.set(p.pos.x - 12, p.pos.y + 22, p.pos.z - 8); this.sun.target.position.set(p.pos.x, p.pos.y, p.pos.z + 4);
  }
  hud() { return { lives: this.lives, coins: this.coins, crates: this.cratesBroken, total: this.totalCrates, time: this.time - 1.6 < 0 ? 0 : this.state === 'win' || this.state === 'over' ? this.endTime ?? (this.endTime = this.time - 1.6) : this.time - 1.6, par: this.parT, prog: clamp(this.p.pos.z / this.len, 0, 1) }; }
  result() { const time = this.endTime ?? (this.time - 1.6); return { done: this.state === 'win', time, coins: this.coins, allCrates: this.cratesBroken >= this.totalCrates, crates: this.cratesBroken, total: this.totalCrates, fast: this.state === 'win' && time <= this.parT, noDeath: this.state === 'win' && this.deaths === 0, par: this.parT }; }
  dispose() { this.scene.traverse(o => { o.geometry?.dispose?.(); }); while (this.scene.children.length) this.scene.remove(this.scene.children[0]); }
}
