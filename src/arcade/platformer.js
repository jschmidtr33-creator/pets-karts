// Modo Arcade: plataformas a pie, estilo Crash Bandicoot.
// El nivel avanza hacia +Z. El personaje corre, salta, gira (tornado) y rompe cajas.
import * as THREE from 'three';
import { makeCharacter } from '../engine/pets.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
let _envTex = null;
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries as mergeG } from 'three/addons/utils/BufferGeometryUtils.js';
import { SpriteParticles } from '../engine/fx.js';
import { audio } from '../audio/audio.js';

const V3 = THREE.Vector3;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const GRAV = 44, JUMP = 15.2, RUN = 13, SPIN_T = 0.42;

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

// ---------- modelos 3D profesionales (CC0): personajes KayKit y naturaleza flo-bit ----------
export const ARC_HEROES = [
  { id: 'knight', name: 'Caballero', col: '#3b82f6' }, { id: 'barbarian', name: 'Bárbaro', col: '#d9480f' },
  { id: 'mage', name: 'Maga', col: '#7c3aed' }, { id: 'rogue', name: 'Pícaro', col: '#2f9e44' }, { id: 'rogue_hooded', name: 'Encapuchada', col: '#495057' }
];
const NATURE = {
  jungla: { trees: ['common_tree_1', 'common_tree_2', 'common_tree_3'], bushes: ['bush_1', 'bush_2', 'bush_3', 'bush_4', 'bush_5', 'bush_berries_1', 'bush_berries_2'], small: ['flower_1', 'flower_2', 'flower_3', 'plant_1', 'plant_2', 'plant_3', 'mushroom_1', 'mushroom_2', 'mushroom_group_1'], stones: ['stone_1', 'stone_2', 'stone_3', 'stone_4', 'stone_5'], clouds: ['cloud_1', 'cloud_2', 'cloud_3'] },
  costa: { trees: ['palm_tree_1', 'palm_tree_2', 'palm_tree_3'], bushes: ['bush_1', 'bush_3', 'bush_5', 'bush_berries_1'], small: ['plant_1', 'plant_2', 'plant_3', 'flower_2', 'flower_3'], stones: ['stone_1', 'stone_2', 'stone_3', 'stone_4', 'stone_5'], clouds: ['cloud_1', 'cloud_2', 'cloud_3'] },
  nieve: { trees: ['pine_tree_1_snow', 'pine_tree_2_snow', 'pine_tree_3_snow', 'common_tree_1_snow', 'common_tree_2_snow'], bushes: [], small: ['stone_1', 'stone_3'], stones: ['stone_1', 'stone_2', 'stone_3', 'stone_4', 'stone_5'], clouds: ['cloud_1', 'cloud_2', 'cloud_3'] },
  volcan: { trees: ['dead_tree_1', 'dead_tree_2', 'dead_tree_3', 'common_tree_dead_1', 'common_tree_dead_2'], bushes: [], small: ['tree_stump_1', 'tree_stump_2', 'stone_2', 'stone_4'], stones: ['stone_1', 'stone_2', 'stone_3', 'stone_4', 'stone_5'], clouds: [] }
};
const _loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder); const _cache = {};
const loadGLB = (url) => (_cache[url] ||= new Promise((res, rej) => _loader.load(url, res, undefined, rej)));
// convierte un modelo en piezas {geometry, material} listas para instanciar
function partsOf(gltf) { const out = []; gltf.scene.updateMatrixWorld(true); gltf.scene.traverse(o => { if (o.isMesh) { const g = o.geometry.clone(); for (const k of Object.keys(g.attributes)) { const at = g.attributes[k]; if (at.normalized || !(at.array instanceof Float32Array)) { const f = new Float32Array(at.count * at.itemSize); for (let i = 0; i < at.count; i++) for (let c = 0; c < at.itemSize; c++) f[i * at.itemSize + c] = at.getComponent(i, c); g.setAttribute(k, new THREE.BufferAttribute(f, at.itemSize)); } } g.applyMatrix4(o.matrixWorld); const m = o.material.clone(); if (m.roughness !== undefined) m.roughness = Math.max(m.roughness, 0.6); out.push({ g, m, name: o.name }); } }); return out; }
export async function loadModelParts(names) { const out = {}; const got = await Promise.all(names.map(n => loadGLB(`./arcade/nature/${n}.glb`).then(g => partsOf(g)).catch(() => null))); names.forEach((n, i) => { if (got[i]) out[n] = got[i]; }); return out; }
export async function loadArcadeAssets(worldId, heroId) {
  const N = NATURE[worldId]; const names = [...new Set([...N.trees, ...N.bushes, ...N.small, ...N.stones, ...N.clouds])];
  const [hero, ...nat] = await Promise.all([loadGLB(`./arcade/chars/${heroId}.glb`), ...names.map(n => loadGLB(`./arcade/nature/${n}.glb`))]);
  const models = {}; names.forEach((n, i) => { models[n] = partsOf(nat[i]); }); return { hero, models, set: N };
}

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
  constructor({ renderer, level, charId, portrait = false, quality = 'alta', assets }) {
    this.quality = quality; this.assets = assets;
    this.lv = level; this.W = WORLDS[level.world]; this.renderer = renderer; const W = this.W;
    this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(58, 16 / 9, 0.1, 600); this.aspect = 16 / 9;
    this.events = []; this.state = 'intro'; this.introT = 1.6; this.time = 0; this.paused = false;
    this.lives = 4; this.coins = 0; this.deaths = 0; this.cratesBroken = 0;
    const { P, O, len } = design(level); this.P = P; this.len = len; this.parT = Math.round(len / RUN * 1.25 + 8);
    if (!_envTex) { const pm = new THREE.PMREMGenerator(renderer); _envTex = pm.fromScene(new RoomEnvironment(), 0.04).texture; pm.dispose(); } this.scene.environment = _envTex; this.scene.environmentIntensity = 0.55;
    this._buildWorld(); this._buildObjects(O); this._buildPlayer(charId);
    this.fx = new SpriteParticles(this.scene, 500); this.glowFx = new SpriteParticles(this.scene, 300, { additive: true });
    this.spawn = new V3(0, 0, 3); this._respawn(true);
    // luz de borde y colores más vivos (estilo animación) en todo el nivel
    const seen = new Set(); this.scene.traverse(o => { if (!o.isMesh) return; for (const m of [].concat(o.material)) { if (!m || seen.has(m) || !(m.isMeshStandardMaterial || m.isMeshPhysicalMaterial) || m.onBeforeCompile.toString().includes('rimF')) continue; seen.add(m); const str = o.isSkinnedMesh ? 0.55 : 0.22;
      m.onBeforeCompile = (sh) => { sh.uniforms.rimStr = { value: str }; sh.fragmentShader = 'uniform float rimStr;\n' + sh.fragmentShader.replace('#include <opaque_fragment>', 'float rimF = pow(1.0 - saturate(dot(normalize(normal), normalize(vViewPosition))), 2.4);\noutgoingLight += mix(vec3(1.0, 0.95, 0.85), diffuseColor.rgb, 0.4) * rimF * rimStr;\noutgoingLight = mix(vec3(dot(outgoingLight, vec3(0.299, 0.587, 0.114))), outgoingLight, 1.12);\n#include <opaque_fragment>'); }; m.customProgramCacheKey = () => 'arcrim' + str; m.needsUpdate = true; } });
  }
  // ---------- mundo ----------
  _buildWorld() {
    const W = this.W, s = this.scene; const R = rng(this.lv.seed + 5); const hexs = (c) => '#' + c.toString(16).padStart(6, '0');
    // cielo con degradado y sol
    const sky = document.createElement('canvas'); sky.width = 512; sky.height = 512; const g = sky.getContext('2d'); const gr = g.createLinearGradient(0, 0, 0, 512); gr.addColorStop(0, hexs(W.sky[0])); gr.addColorStop(0.75, hexs(W.sky[1])); gr.addColorStop(1, hexs(W.fog)); g.fillStyle = gr; g.fillRect(0, 0, 512, 512);
    const sg = g.createRadialGradient(330, 300, 4, 330, 300, 150); sg.addColorStop(0, W.id === 'volcan' ? 'rgba(255,200,140,.95)' : 'rgba(255,255,235,.95)'); sg.addColorStop(0.12, W.id === 'volcan' ? 'rgba(255,150,90,.55)' : 'rgba(255,248,210,.55)'); sg.addColorStop(1, 'rgba(255,240,200,0)'); g.fillStyle = sg; g.fillRect(0, 0, 512, 512);
    const st = new THREE.CanvasTexture(sky); st.colorSpace = THREE.SRGBColorSpace; s.background = st; s.fog = new THREE.Fog(W.fog, 50, 170);
    s.add(new THREE.HemisphereLight(W.id === 'volcan' ? 0xffd0b0 : 0xeaf4ff, W.side, W.id === 'volcan' ? 1.9 : 1.35));
    const sun = new THREE.DirectionalLight(W.id === 'volcan' ? 0xffb080 : 0xfff0d6, 2.9); sun.position.set(-12, 22, -8); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); const sc = sun.shadow.camera; sc.left = -16; sc.right = 16; sc.top = 18; sc.bottom = -14; sc.near = 1; sc.far = 90; sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.03; s.add(sun); s.add(sun.target); this.sun = sun;
    const rim = new THREE.DirectionalLight(W.id === 'volcan' ? 0xff6a3a : 0xbfd8ff, 0.9); rim.position.set(10, 8, 30); s.add(rim);
    // texturas procedurales para las plataformas
    const tex = (draw, size = 256) => { const c = document.createElement('canvas'); c.width = c.height = size; const x = c.getContext('2d'); draw(x, size); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; };
    const shade = (hex, k) => { const c = new THREE.Color(hex); c.offsetHSL(0, 0, k); return '#' + c.getHexString(); };
    const topTex = tex((x, n) => { x.fillStyle = hexs(W.top); x.fillRect(0, 0, n, n);
      for (let i = 0; i < 2600; i++) { const px = R() * n, py = R() * n; x.fillStyle = shade(W.top, (R() - 0.5) * (W.snowy ? 0.06 : 0.16)); if (W.id === 'jungla') { x.fillRect(px, py, 1.5, 4 + R() * 5); } else x.fillRect(px, py, 2 + R() * 3, 2 + R() * 3); }
      if (W.id === 'costa') { x.strokeStyle = shade(W.top, -0.06); x.lineWidth = 2; for (let i = 0; i < 9; i++) { x.beginPath(); for (let k = 0; k <= n; k += 8) x.lineTo(k, i * 30 + 10 + Math.sin(k * 0.05 + i) * 5); x.stroke(); } }
      if (W.id === 'jungla') for (let i = 0; i < 26; i++) { x.fillStyle = ['#fff6a8', '#ff8fd8', '#ffffff', '#ffb347'][i % 4]; x.beginPath(); x.arc(R() * n, R() * n, 2.5, 0, 7); x.fill(); }
      if (W.snowy) for (let i = 0; i < 120; i++) { x.fillStyle = 'rgba(160,200,255,.5)'; x.fillRect(R() * n, R() * n, 2, 2); }
      if (W.id === 'volcan') { x.strokeStyle = '#2a1a16'; x.lineWidth = 3; for (let i = 0; i < 14; i++) { x.beginPath(); let px = R() * n, py = R() * n; x.moveTo(px, py); for (let k = 0; k < 5; k++) { px += (R() - 0.5) * 60; py += (R() - 0.5) * 60; x.lineTo(px, py); } x.stroke(); } } });
    const lavaGlow = W.id === 'volcan' ? tex((x, n) => { x.fillStyle = '#000'; x.fillRect(0, 0, n, n); x.strokeStyle = '#ff5a12'; x.lineWidth = 2.2; const R2 = rng(this.lv.seed + 9); for (let i = 0; i < 14; i++) { x.beginPath(); let px = R2() * n, py = R2() * n; x.moveTo(px, py); for (let k = 0; k < 5; k++) { px += (R2() - 0.5) * 60; py += (R2() - 0.5) * 60; x.lineTo(px, py); } x.stroke(); } }) : null;
    const sideTex = tex((x, n) => { x.fillStyle = hexs(W.side); x.fillRect(0, 0, n, n); for (let b = 0; b < 8; b++) { x.fillStyle = shade(W.side, (R() - 0.5) * 0.12); x.fillRect(0, b * n / 8 + (R() - 0.5) * 6, n, n / 8 * (0.5 + R() * 0.6)); }
      for (let i = 0; i < 70; i++) { x.fillStyle = shade(W.rock, (R() - 0.5) * 0.2); x.beginPath(); x.ellipse(R() * n, R() * n, 4 + R() * 12, 3 + R() * 8, R() * 3, 0, 7); x.fill(); x.fillStyle = 'rgba(255,255,255,.12)'; } });
    // franja superior del costado: pasto/arena/nieve que cuelga sobre la tierra
    const lipTex = tex((x, n) => { x.fillStyle = hexs(W.side); x.fillRect(0, 0, n, n); x.fillStyle = hexs(W.top); x.beginPath(); x.moveTo(0, 0); for (let k = 0; k <= n; k += 8) x.lineTo(k, n * 0.45 + Math.sin(k * 0.21) * 10 + R() * 22); x.lineTo(n, 0); x.fill(); x.fillStyle = shade(W.top, -0.12); x.fillRect(0, 0, n, 6); });
    const uvScale = (geo, w, h, l, tile) => { const uv = geo.attributes.uv; for (let f = 0; f < 6; f++) { const [su, sv] = f < 2 ? [l, h] : f < 4 ? [w, l] : [w, h]; for (let v = 0; v < 4; v++) { const i = f * 4 + v; uv.setXY(i, uv.getX(i) * su / tile, uv.getY(i) * sv / tile); } } uv.needsUpdate = true; return geo; };
    const topM = new THREE.MeshStandardMaterial({ map: topTex, roughness: W.snowy ? 0.55 : 0.9, emissiveMap: lavaGlow, emissive: lavaGlow ? new THREE.Color(1.6, 0.5, 0.1) : new THREE.Color(0), emissiveIntensity: 1 });
    const sideM = new THREE.MeshStandardMaterial({ map: sideTex, roughness: 0.92 }); const lipM = new THREE.MeshStandardMaterial({ map: lipTex, roughness: 0.9 });
    this.platMeshes = []; this.topM = topM;
    for (const p of this.P) {
      const w = p.x1 - p.x0, l = p.z1 - p.z0, h = p.move ? 0.8 : 14; const grp = new THREE.Group();
      const body = new THREE.Mesh(uvScale(new THREE.BoxGeometry(w, h, l), w, h, l, 4), sideM); body.position.y = -h / 2 - 0.9; body.receiveShadow = true; body.castShadow = !!p.move; grp.add(body);
      const lip = new THREE.Mesh(uvScale(new THREE.BoxGeometry(w + 0.12, 0.7, l + 0.12), w, 1, l, 1), [lipM, lipM, topM, sideM, lipM, lipM]); lip.geometry.attributes.uv.needsUpdate = true; lip.position.y = -0.55; lip.receiveShadow = true; grp.add(lip);
      const top = new THREE.Mesh(uvScale(new THREE.BoxGeometry(w + 0.2, 0.22, l + 0.2), w, 0.22, l, 3), topM); top.position.y = -0.11; top.receiveShadow = true; top.castShadow = !!p.move; grp.add(top);
      grp.position.set((p.x0 + p.x1) / 2, p.top, (p.z0 + p.z1) / 2); s.add(grp); p.mesh = grp; p.cx = (p.x0 + p.x1) / 2; p.hw = w / 2; this.platMeshes.push(grp);
    }
    // ---------- detalles sobre las plataformas ----------
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(); const lush = W.id === 'jungla' || W.id === 'costa';
    this.windU = { value: 0 };
    const sway = (mat, k = 0.12) => { mat.onBeforeCompile = (sh) => { sh.uniforms.wt = this.windU; sh.vertexShader = 'uniform float wt;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n  #ifdef USE_INSTANCING\n  float ph = instanceMatrix[3].x * 0.35 + instanceMatrix[3].z * 0.22;\n  #else\n  float ph = 0.0;\n  #endif\n  float h = max(position.y, 0.0); transformed.x += sin(wt * 1.8 + ph) * h * ${k.toFixed(3)}; transformed.z += cos(wt * 1.3 + ph * 1.3) * h * ${(k * 0.6).toFixed(3)};`); }; mat.customProgramCacheKey = () => 'sway' + k; return mat; };
    // sendero por el centro de cada plataforma
    const pathTex = tex((x, n) => { x.clearRect(0, 0, n, n); const col = { jungla: '#a9824f', costa: '#e6c98a', nieve: '#cfdcee', volcan: '#8a6a5c' }[W.id];
      const gg = x.createLinearGradient(0, 0, n, 0); gg.addColorStop(0, 'rgba(0,0,0,0)'); gg.addColorStop(0.18, col); gg.addColorStop(0.82, col); gg.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = gg; x.fillRect(0, 0, n, n);
      if (W.id === 'volcan') { x.strokeStyle = 'rgba(40,24,20,.55)'; x.lineWidth = 3; for (let k = 0; k < 4; k++) { x.beginPath(); x.moveTo(n * 0.18, k * n / 4); x.lineTo(n * 0.82, k * n / 4 + 6); x.stroke(); } x.beginPath(); x.moveTo(n / 2, 0); x.lineTo(n / 2, n); x.stroke(); }
      else for (let i = 0; i < 900; i++) { const px = n * (0.2 + R() * 0.6), py = R() * n; x.fillStyle = `rgba(${W.snowy ? '140,170,210' : '60,40,20'},${0.08 + R() * 0.15})`; x.beginPath(); x.arc(px, py, 1 + R() * 3, 0, 7); x.fill(); }
      if (W.id === 'nieve') for (let k = 0; k < 8; k++) { x.fillStyle = 'rgba(120,150,200,.35)'; x.beginPath(); x.ellipse(n * (0.42 + (k % 2) * 0.16), k * n / 8 + 10, 7, 11, 0, 0, 7); x.fill(); }
      if (W.id === 'jungla') for (let i = 0; i < 30; i++) { x.fillStyle = 'rgba(110,110,100,.9)'; x.beginPath(); x.ellipse(n * (0.25 + R() * 0.5), R() * n, 4 + R() * 6, 3 + R() * 4, R() * 3, 0, 7); x.fill(); } }, 256);
    const pathM = new THREE.MeshStandardMaterial({ map: pathTex, transparent: true, roughness: 0.95, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 });
    for (const p of this.P) { if (p.x1 - p.x0 < 3.5) continue; const w = Math.min(3.4, (p.x1 - p.x0) - 1.6), l = p.z1 - p.z0; const pg = new THREE.PlaneGeometry(w, l); pg.rotateX(-Math.PI / 2); const uv = pg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) * l / 3.4); const pm = new THREE.Mesh(pg, pathM); pm.position.set(0, 0.012, 0); pm.receiveShadow = true; p.mesh.add(pm); }
    // pasto 3D que se mueve con el viento (jungla y costa)
    if (lush) { const blade = new THREE.BufferGeometry(); const bp = [], bc = []; const base = new THREE.Color(W.trees[2]).multiplyScalar(0.7), tip = new THREE.Color(W.id === 'costa' ? 0xd8e08a : 0x9bea5c);
      for (let b = 0; b < 5; b++) { const a = b * 1.26, ox = Math.cos(a) * 0.12, oz = Math.sin(a) * 0.12, h = 0.38 + (b % 3) * 0.12, w = 0.05, lean = 0.12; const dx = Math.cos(a + 1.57) * w, dz = Math.sin(a + 1.57) * w; bp.push(ox - dx, 0, oz - dz, ox + dx, 0, oz + dz, ox + Math.cos(a) * lean, h, oz + Math.sin(a) * lean); bc.push(base.r, base.g, base.b, base.r, base.g, base.b, tip.r, tip.g, tip.b); }
      blade.setAttribute('position', new THREE.Float32BufferAttribute(bp, 3)); blade.setAttribute('color', new THREE.Float32BufferAttribute(bc, 3)); blade.computeVertexNormals();
      const gm = sway(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.8 }), 0.35); const spots = [];
      const dens = this.quality === 'baja' ? 0.35 : (matchMedia('(pointer: coarse)').matches ? 0.6 : 1.4); for (const p of this.P) { if (p.move) continue; const w = p.x1 - p.x0, l = p.z1 - p.z0; const n = Math.floor(w * l * dens); for (let i = 0; i < n; i++) { const x = p.x0 + 0.2 + R() * (w - 0.4); if (Math.abs(x - p.cx) < Math.min(1.7, w / 2 - 0.8) && w > 3.5 && R() < 0.85) continue; spots.push(x, p.top, p.z0 + 0.2 + R() * (l - 0.4)); } }
      const gi = new THREE.InstancedMesh(blade, gm, spots.length / 3); for (let i = 0; i < spots.length / 3; i++) { const sc = 0.8 + R() * 0.9; m4.compose(new V3(spots[i * 3], spots[i * 3 + 1], spots[i * 3 + 2]), q.setFromEuler(e.set(0, R() * 6, 0)), new V3(sc, sc * (0.8 + R() * 0.6), sc)); gi.setMatrixAt(i, m4); } gi.receiveShadow = true; s.add(gi); }
    // helechos / matas en los bordes, cristales de hielo o rocas de lava
    const fernTex = tex((x, n) => { x.clearRect(0, 0, n, n); x.strokeStyle = '#2f7a2a'; x.lineWidth = 4; x.beginPath(); x.moveTo(n / 2, n); x.quadraticCurveTo(n / 2 + 10, n / 2, n / 2 - 6, 8); x.stroke(); for (let k = 0; k < 13; k++) { const t = k / 13, py = n - t * (n - 12), len = (1 - t) * n * 0.42 + 8; for (const sd of [-1, 1]) { x.fillStyle = k % 2 ? '#3f9a34' : '#4fb03f'; x.beginPath(); x.ellipse(n / 2 + sd * len / 2, py - 6, len / 2, 5, sd * -0.35, 0, 7); x.fill(); } } }, 128);
    const deco = []; for (const p of this.P) { if (p.move) continue; const w = p.x1 - p.x0, l = p.z1 - p.z0; for (let i = 0; i < Math.floor(l / 1.4); i++) for (const sx of [-1, 1]) if (R() < 0.8) deco.push(new V3(p.cx + sx * (w / 2 - 0.2 - R() * 0.35), p.top, p.z0 + 0.5 + i * 1.4 + R() * 0.7)); }
    if (false) {}
    else { const decoG = W.snowy ? new THREE.OctahedronGeometry(0.3) : new THREE.DodecahedronGeometry(0.32); const decoM = W.snowy ? new THREE.MeshPhysicalMaterial({ color: 0xcdeaff, roughness: 0.05, transmission: 0.3, metalness: 0, clearcoat: 1, emissive: 0x2a6aa8, emissiveIntensity: 0.45 }) : W.id === 'volcan' ? new THREE.MeshStandardMaterial({ color: 0x2a1e1a, emissive: 0xff4a10, emissiveIntensity: 0.7, roughness: 0.6 }) : new THREE.MeshStandardMaterial({ color: W.id === 'costa' ? 0xd8c8a8 : 0x8c947c, roughness: 0.92, flatShading: true });
      const decoI = new THREE.InstancedMesh(decoG, decoM, deco.length); deco.forEach((pos, i) => { const sc = 0.6 + R() * 0.8; m4.compose(pos.clone().setY(pos.y + 0.15 * sc), q.setFromEuler(e.set(R() * 0.4, R() * 6, R() * 0.4)), new V3(sc, sc * (W.snowy ? 1.8 : 0.8), sc)); decoI.setMatrixAt(i, m4); }); decoI.castShadow = true; s.add(decoI); }
    // abismo: agua con olas, hielo o lava que fluye
    const pitCol = { water: [0.1, 0.48, 0.78], ice: [0.38, 0.6, 0.85], lava: [1.4, 0.36, 0.06] }[W.pit];
    const pitM = new THREE.ShaderMaterial({ fog: true, transparent: W.pit !== 'lava', uniforms: { ...THREE.UniformsLib.fog, t: { value: 0 }, col: { value: new THREE.Vector3(...pitCol) }, lava: { value: W.pit === 'lava' ? 1 : 0 } },
      vertexShader: `varying vec2 vW; uniform float t; uniform float lava; #include <fog_pars_vertex>
        void main(){ vec3 p = position; vec4 w = modelMatrix * vec4(p,1.0); w.y += (sin(w.x*0.35+t*1.4)+sin(w.z*0.28+t*1.1))*0.22*(1.0-lava*0.5); vW = w.xz; vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition; #include <fog_vertex> }`.replace(/#include <fog_pars_vertex>/, '\n#include <fog_pars_vertex>\n').replace(/#include <fog_vertex>/, '\n#include <fog_vertex>\n'),
      fragmentShader: `varying vec2 vW; uniform float t; uniform vec3 col; uniform float lava; #include <fog_pars_fragment>
        float n(vec2 p){ return sin(p.x)*sin(p.y); }
        void main(){ vec2 p = vW*0.18; float c = n(p*1.7+vec2(t*0.35,t*0.25)) + n(p*3.1-vec2(t*0.3,-t*0.4))*0.6 + n(p*6.3+vec2(t*0.6,0.0))*0.3;
          vec3 base = col; vec3 o;
          if (lava > 0.5) { float k = smoothstep(-0.2, 1.2, c); o = mix(vec3(0.45,0.06,0.02), col*1.25, k) + vec3(1.6,1.0,0.3)*pow(max(c-0.6,0.0),2.0); }
          else { float caus = pow(abs(c), 3.0); o = base*0.75 + vec3(0.75,0.95,1.0)*caus*0.55; }
          gl_FragColor = vec4(o, lava > 0.5 ? 1.0 : 0.9); #include <fog_fragment> }`.replace(/#include <fog_pars_fragment>/, '\n#include <fog_pars_fragment>\n').replace(/#include <fog_fragment>/, '\n#include <fog_fragment>\n') });
    if (W.pit === 'lava') pitM.toneMapped = false;
    const pit = new THREE.Mesh(new THREE.PlaneGeometry(240, this.len + 200, 120, 120), pitM); pit.rotation.x = -Math.PI / 2; pit.position.set(0, -7, this.len / 2); s.add(pit); this.pit = pit;
    // ---------- paredes laterales y árboles (modelos 3D) ----------
    const nW = Math.floor(this.len / 2.6) + 20; const sideAt = (i) => (i % 2 ? 1 : -1);
    const groundNear = (z) => { const near = this.P.find(p => z >= p.z0 - 2 && z <= p.z1 + 2); return near ? near.top : 0; };
    { const bankTopM = new THREE.MeshStandardMaterial({ map: topTex, roughness: 0.9 }); const bankSideM = sideM;
      let zc = -30; const bankH = (z) => groundNear(z) - 2.4; const segs = []; while (zc < this.len + 30) { const l = 6; segs.push([zc, l, bankH(zc + l / 2)]); zc += l; }
      // terreno esculpido: valle con colinas a los lados y acantilado hacia el abismo (reemplaza los muros cuadrados)
      const hB = (z) => (bankH(z - 5) + bankH(z) * 2 + bankH(z + 5)) / 4;
      const vn = (x, z) => { const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi; const hsh = (a, b) => { const t = Math.sin(a * 127.1 + b * 311.7 + this.lv.seed) * 43758.5453; return t - Math.floor(t); }; const u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf); return (hsh(xi, zi) * (1 - u) + hsh(xi + 1, zi) * u) * (1 - v) + (hsh(xi, zi + 1) * (1 - u) + hsh(xi + 1, zi + 1) * u) * v; };
      const fbm = (x, z) => vn(x, z) * 0.55 + vn(x * 2.1, z * 2.1) * 0.3 + vn(x * 4.3, z * 4.3) * 0.15;
      const terH = (x, z) => { const ax = Math.abs(x), b = hB(z), n = fbm(x * 0.06, z * 0.06) - 0.45; if (ax < 26) return b + n * 0.8 * Math.max(0, (ax - 11) / 15); const t = ax - 26; return b + n * 0.8 + Math.pow(Math.min(t, 60), 1.3) * 0.2 * (0.6 + fbm(x * 0.02 + 5, z * 0.02) * 0.9) + n * Math.min(t, 40) * 0.25; };
      const pal = { jungla: { lo: 0x4f9a2f, hi: 0x7cc04a, rock: 0x6d5a48, top: 0x3d7a28 }, costa: { lo: 0xe6cf92, hi: 0x86b84c, rock: 0x9a7a58, top: 0x5f9a3a }, nieve: { lo: 0xf3f7ff, hi: 0xffffff, rock: 0x7f8fa8, top: 0xdde8f8 }, volcan: { lo: 0x3a2a26, hi: 0x2a201e, rock: 0x1c1514, top: 0x4a2a20 } }[W.id] || { lo: 0x4f9a2f, hi: 0x7cc04a, rock: 0x6d5a48, top: 0x3d7a28 };
      const cLo = new THREE.Color(pal.lo), cHi = new THREE.Color(pal.hi), cRock = new THREE.Color(pal.rock), cTop = new THREE.Color(pal.top), tmpC = new THREE.Color();
      const xs = [10.15, 10.55, 11.5, 13, 15, 17.5, 20, 23, 26, 30, 35, 41, 48, 56, 65, 75, 88, 104]; const z0 = -45, z1 = this.len + 70, dz = 2.5; const nz = Math.ceil((z1 - z0) / dz) + 1;
      const terM = new THREE.MeshStandardMaterial({ vertexColors: true, map: topTex, roughness: 0.95 });
      for (const sx of [-1, 1]) { const pos = [], col = [], uv = [], idx = [];
        for (let r = 0; r < nz; r++) { const z = z0 + r * dz; for (let c2 = 0; c2 < xs.length; c2++) { const x = sx * xs[c2]; let y = c2 === 0 ? -10 : terH(x, z); pos.push(x, y, z); uv.push(x / 7, z / 7);
          let cc; if (c2 <= 1) cc = cRock; else { const slope = Math.abs(terH(x + sx * 1.5, z) - y) / 1.5 + Math.abs(terH(x, z + 1.5) - y) / 1.5; const hh = (y - hB(z)) / 25; cc = tmpC.copy(cLo).lerp(cHi, Math.min(1, fbm(x * 0.15, z * 0.15))).lerp(cTop, Math.min(1, Math.max(0, hh))); if (slope > 0.55) cc = cc.clone().lerp(cRock, Math.min(1, (slope - 0.55) * 1.4)); if (W.snowy && hh > 0.3) cc = cc.clone().lerp(new THREE.Color(0xffffff), 0.7); }
          col.push(cc.r, cc.g, cc.b); } }
        const nx = xs.length; for (let r = 0; r < nz - 1; r++) for (let c2 = 0; c2 < nx - 1; c2++) { const a = r * nx + c2, b2 = a + 1, c3 = a + nx, d = c3 + 1; if (sx > 0) idx.push(a, c3, b2, b2, c3, d); else idx.push(a, b2, c3, b2, d, c3); }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
        const ter = new THREE.Mesh(g, terM); ter.receiveShadow = true; s.add(ter); }
      this._bankH = hB; this._terH = terH; }
    const A = this.assets; const tint = (m) => { if (m.color) { if (W.id === 'volcan') m.color.multiplyScalar(0.7); else { const hsl = {}; m.color.getHSL(hsl); m.color.setHSL(hsl.h, Math.min(1, hsl.s * 1.05), Math.min(0.62, hsl.l * 1.55 + 0.04)); } } return m; };
    const placeModels = (list, xf, opts = {}) => { // xf: arreglo de {name, pos, rot, sc}
      for (const name of list) { const items = xf.filter(t => t.name === name); if (!items.length) continue;
        for (const part of A.models[name]) { const mat = tint(part.m.clone()); if (opts.emissive && /leaves|White/i.test(part.m.name)) { mat.emissive = new THREE.Color(opts.emissive); mat.emissiveIntensity = 0.25; }
          const im = new THREE.InstancedMesh(part.g, mat, items.length); items.forEach((t, i) => { m4.compose(t.pos, q.setFromEuler(e.set(0, t.rot, 0)), new V3(t.sc, t.sc, t.sc)); im.setMatrixAt(i, m4); }); im.castShadow = !!opts.shadow; im.receiveShadow = !opts.noRecv; s.add(im); } } };
    const pick = (arr) => arr[Math.floor(R() * arr.length)];
    // muros: arbustos densos (jungla/costa), montículos de nieve (nieve) o columnas de basalto (volcán)
    if (A.set.bushes.length) { const xf = []; for (let i = 0; i < nW * 2.2; i++) { const sx = sideAt(i); const z = Math.floor(i / 2) * 1.15 - 20 + R(); const tier = R(); xf.push({ name: pick(A.set.bushes), pos: new V3(sx * (11 + tier * 10), this._bankH(z) - 0.3, z), rot: R() * 6, sc: 1.3 + R() * 1.4 + tier * 1.2 }); } placeModels(A.set.bushes, xf); }
    else if (W.snowy) { const bushG = (() => { const g2 = new THREE.IcosahedronGeometry(1, 3); const pa = g2.attributes.position; for (let i = 0; i < pa.count; i++) { const k = 1 + Math.sin(pa.getX(i) * 3.1) * Math.sin(pa.getY(i) * 2.7) * 0.1; pa.setXYZ(i, pa.getX(i) * k, pa.getY(i) * k, pa.getZ(i) * k); } g2.computeVertexNormals(); return g2; })();
      const im = new THREE.InstancedMesh(bushG, new THREE.MeshStandardMaterial({ color: 0xf2f7ff, roughness: 0.5 }), nW * 3); for (let i = 0; i < nW * 3; i++) { const sx = sideAt(i); const z = Math.floor(i / 2) * 0.9 - 20 + R() * 1.2; const tier = R(); const sc = 2.4 + R() * 2.6 + tier * 2; m4.compose(new V3(sx * (12 + tier * 10), this._bankH(z) - 1.2 + tier * 1.5, z), q.setFromEuler(e.set(0, R() * 6, 0)), new V3(sc, sc * 0.7, sc)); im.setMatrixAt(i, m4); } im.receiveShadow = true; im.castShadow = true; s.add(im); }
    else { const colG = new THREE.CylinderGeometry(1, 1, 1, 6); colG.translate(0, 0.5, 0); const cols = new THREE.InstancedMesh(colG, new THREE.MeshStandardMaterial({ color: 0x2e2422, roughness: 0.85, flatShading: true }), nW * 3);
      for (let i = 0; i < nW * 3; i++) { const sx = sideAt(i); const z = Math.floor(i / 2) * 0.9 - 20 + R(); const gx = sx * (10.5 + R() * 12); m4.compose(new V3(gx, this._bankH(z) - 8, z), q.identity(), new V3(0.9 + R() * 0.8, 12 + R() * 9 + Math.abs(gx) * 0.25, 0.9 + R() * 0.8)); cols.setMatrixAt(i, m4); } cols.castShadow = true; cols.receiveShadow = true; s.add(cols);
      const cracks = new THREE.InstancedMesh(new THREE.BoxGeometry(0.12, 1, 0.12), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 0.6, 0.1), toneMapped: false }), nW); for (let i = 0; i < nW; i++) { const sx = sideAt(i); m4.compose(new V3(sx * (10.4 + R() * 3), groundNear(i * 2.6) - 3 + R() * 6, i * 2.6 - 20), q.setFromEuler(e.set(0, 0, (R() - 0.5) * 0.6)), new V3(1, 1.5 + R() * 3, 1)); cracks.setMatrixAt(i, m4); } s.add(cracks); }
    // árboles
    { const xf = []; const nT = Math.floor(this.len / 3.2); for (let i = 0; i < nT * 2; i++) { const sx = sideAt(i); const z = (i >> 1) * 3.2 - 20 + R() * 2; xf.push({ name: pick(A.set.trees), pos: new V3(sx * (12 + R() * 12), this._bankH(z) - 0.2, z), rot: R() * 6, sc: (W.palm ? 1.0 : 1.05) + R() * 0.6 }); } placeModels(A.set.trees, xf, { shadow: true }); }
    // piedras a los lados y plantas/flores/hongos en los bordes de las plataformas
    { const xf = []; for (let i = 0; i < Math.floor(nW * 0.6); i++) { const sx = sideAt(i); const z = i * 4.3 - 20 + R() * 2; xf.push({ name: pick(A.set.stones), pos: new V3(sx * (11 + R() * 3), this._bankH(z) - 0.25, z), rot: R() * 6, sc: 1.2 + R() * 2 }); } placeModels(A.set.stones, xf); }
    { const xf = []; for (const p of this.P) { if (p.move) continue; const w = p.x1 - p.x0, l = p.z1 - p.z0; for (let i = 0; i < Math.floor(l / 1.7); i++) for (const sx of [-1, 1]) if (R() < 0.7) xf.push({ name: pick(A.set.small), pos: new V3(p.cx + sx * (w / 2 - 0.3 - R() * 0.4), p.top, p.z0 + 0.5 + i * 1.7 + R() * 0.8), rot: R() * 6, sc: 0.55 + R() * 0.5 }); } placeModels(A.set.small, xf); }
    // nubes
    if (W.id !== 'volcan') { const cc = document.createElement('canvas'); cc.width = 256; cc.height = 128; const x = cc.getContext('2d'); for (let i = 0; i < 9; i++) { const gx = 40 + i * 22 + (Math.random() - 0.5) * 20, gy = 70 + (Math.random() - 0.5) * 24, r = 26 + Math.random() * 26; const gg = x.createRadialGradient(gx, gy, 0, gx, gy, r); gg.addColorStop(0, 'rgba(255,255,255,.95)'); gg.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gg; x.fillRect(0, 0, 256, 128); }
      const ct = new THREE.CanvasTexture(cc); ct.colorSpace = THREE.SRGBColorSpace; this.clouds = []; for (let i = 0; i < 16; i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: ct, transparent: true, depthWrite: false, opacity: 0.9, fog: false })); const sc = 30 + R() * 30; sp.scale.set(sc, sc / 2, 1); sp.position.set((R() - 0.5) * 220, 28 + R() * 22, R() * (this.len + 120)); s.add(sp); this.clouds.push(sp); } }
    // rayos de luz entre los árboles (jungla) y brillo cálido (volcán)
    if (W.id === 'jungla' || W.id === 'costa') { const rc = document.createElement('canvas'); rc.width = 64; rc.height = 256; const rx = rc.getContext('2d'); const rg = rx.createLinearGradient(0, 0, 0, 256); rg.addColorStop(0, 'rgba(255,250,210,.55)'); rg.addColorStop(1, 'rgba(255,250,210,0)'); rx.fillStyle = rg; rx.fillRect(0, 0, 64, 256); const hg = rx.createLinearGradient(0, 0, 64, 0); hg.addColorStop(0, 'rgba(0,0,0,1)'); hg.addColorStop(0.5, 'rgba(0,0,0,0)'); hg.addColorStop(1, 'rgba(0,0,0,1)'); rx.globalCompositeOperation = 'destination-out'; rx.fillStyle = hg; rx.fillRect(0, 0, 64, 256);
      const rt = new THREE.CanvasTexture(rc); const rm = new THREE.MeshBasicMaterial({ map: rt, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.22, side: THREE.DoubleSide, fog: false });
      for (let i = 0; i < Math.floor(this.len / 18); i++) { const ray = new THREE.Mesh(new THREE.PlaneGeometry(3 + R() * 3, 22), rm); const sd = i % 2 ? 1 : -1; ray.position.set(sd * (7.5 + R() * 5), groundNear(i * 18 + 20) + 9, i * 18 + 20 + R() * 10); ray.rotation.set(0, Math.PI / 2 + (R() - 0.5) * 0.4, sd * 0.35); s.add(ray); } }
    // colinas y montañas en capas para dar profundidad
    for (let layer = 0; layer < 3; layer++) { const col = new THREE.Color(W.fog).lerp(new THREE.Color(W.id === 'volcan' ? W.rock : W.trees[2]), 0.55 - layer * 0.15); const mtM = new THREE.MeshStandardMaterial({ color: col, roughness: 1, flatShading: true });
      for (let i = 0; i < 12; i++) { const h = 12 + layer * 10 + R() * 16; const mt = new THREE.Mesh(new THREE.ConeGeometry(h * (0.9 + R() * 0.5), h, 7), mtM); const side = i % 2 ? 1 : -1; mt.position.set(i < 6 ? side * (70 + layer * 40 + R() * 30) : (R() - 0.5) * 300, -10 + h / 2, i < 6 ? R() * this.len : this.len + 60 + layer * 50 + R() * 40); s.add(mt);
        if (W.snowy || layer === 2 && W.id !== 'volcan' && W.id !== 'costa') { const cap = new THREE.Mesh(new THREE.ConeGeometry(h * 0.3, h * 0.32, 7), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7, flatShading: true })); cap.position.set(mt.position.x, mt.position.y + h * 0.34, mt.position.z); s.add(cap); }
        if (W.id === 'volcan' && layer === 2 && i === 7) { const glowTop = new THREE.Mesh(new THREE.ConeGeometry(h * 0.12, h * 0.08, 7), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 0.7, 0.1), toneMapped: false })); glowTop.position.set(mt.position.x, mt.position.y + h * 0.48, mt.position.z); s.add(glowTop); this.volcTop = glowTop.position.clone(); } } }
  }
  // ---------- objetos ----------
  _buildObjects(O) {
    const s = this.scene; this.crates = []; this.coinsL = []; this.enemies = []; this.spikes = []; this.checks = [];
    const tex = {}; const crateM = (k) => (tex[k] ||= new THREE.MeshStandardMaterial({ map: crateTex(k), roughness: 0.7 })); const cg = new RoundedBoxGeometry(1.2, 1.2, 1.2, 3, 0.07);
    const coinG = new THREE.CylinderGeometry(0.42, 0.42, 0.12, 20); coinG.rotateX(Math.PI / 2); const coinM = new THREE.MeshStandardMaterial({ color: 0xffc94a, metalness: 1, roughness: 0.22, emissive: 0x6a4200, emissiveIntensity: 0.6 });
    for (const o of O) {
      if (['wood', 'tnt', 'bounce', 'life', 'check'].includes(o.t)) { const m = new THREE.Mesh(cg, crateM(o.t)); m.position.set(o.x, o.y + 0.6, o.z); m.castShadow = true; m.receiveShadow = true; s.add(m); this.crates.push({ kind: o.t, m, pos: m.position, alive: true, fuse: -1 }); }
      else if (o.t === 'coin') { const m = new THREE.Mesh(coinG, coinM); m.position.set(o.x, o.y, o.z); m.castShadow = true; s.add(m); this.coinsL.push({ m, pos: m.position, alive: true, on: o.on }); }
      else if (o.t === 'crab' || o.t === 'beetle') this.enemies.push(this._makeEnemy(o));
      else if (o.t === 'spike') { const g = new THREE.Group(); const sm = new THREE.MeshStandardMaterial({ color: 0xc9ced8, metalness: 0.8, roughness: 0.3 }); const base = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.15, 1.6), new THREE.MeshStandardMaterial({ color: 0x3a3d46 })); g.add(base); for (let i = 0; i < 4; i++) { const sp = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.9, 6), sm); sp.position.set((i % 2 - 0.5) * 0.7, 0.45, (Math.floor(i / 2) - 0.5) * 0.7); sp.castShadow = true; g.add(sp); } g.position.set(o.x, o.y, o.z); s.add(g); this.spikes.push({ g, pos: g.position, base: o.y, ph: o.z }); }
      else if (o.t === 'goal') { const g = new THREE.Group(); const ring = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.32, 16, 48), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.2, 0.3), toneMapped: false })); ring.position.y = 3; g.add(ring); const disc = new THREE.Mesh(new THREE.CircleGeometry(2.4, 40), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.6, 1.4, 2), toneMapped: false, transparent: true, opacity: 0.55, side: THREE.DoubleSide })); disc.position.y = 3; g.add(disc); const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.7), new THREE.MeshStandardMaterial({ color: 0x39d0ff, emissive: 0x1a6aa0, metalness: 0.4, roughness: 0.1 })); gem.position.y = 3; g.add(gem); const beam = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.6, 30, 32, 1, true), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.6, 1.2, 1.8), transparent: true, opacity: 0.12, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })); beam.position.y = 15; g.add(beam); g.position.set(o.x, o.y, o.z); s.add(g); this.goal = { g, pos: g.position, gem, ring }; }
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
    const g = new THREE.Group(); const gl = this.assets.hero; const model = SkeletonUtils.clone(gl.scene); model.scale.setScalar(0.95); g.add(model);
    model.traverse(o => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; if (o.material) { o.material = o.material.clone(); o.material.roughness = 0.65; } } });
    this.mixer = new THREE.AnimationMixer(model); this.acts = {}; for (const clip of gl.animations) this.acts[clip.name] = this.mixer.clipAction(clip);
    for (const k of ['Jump_Start', 'Jump_Land', 'Death_A', 'Hit_A', '2H_Melee_Attack_Spinning']) if (this.acts[k]) { this.acts[k].setLoop(THREE.LoopOnce, 1); this.acts[k].clampWhenFinished = true; }
    this.curAct = null; this._play('Idle'); this.ch = model; this.legs = null; this.pl = g; this.scene.add(g);
    const sh = new THREE.Mesh(new THREE.CircleGeometry(0.55, 24), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.32, depthWrite: false })); sh.rotation.x = -Math.PI / 2; this.scene.add(sh); this.shadow = sh;
    const swirl = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.12, 8, 32, Math.PI * 1.6), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.6, 2), toneMapped: false, transparent: true, opacity: 0.7 })); swirl.rotation.x = Math.PI / 2; swirl.visible = false; g.add(swirl); this.swirl = swirl;
    this.p = { pos: new V3(), vel: new V3(), onGround: false, ground: null, face: 0, spin: 0, spinCd: 0, hurtT: 0, inv: 0, run: 0, coyote: 0, jumpBuf: 0, dead: 0 };
  }
  _play(name, fade = 0.15, ts = 1) { const a = this.acts[name]; if (!a) return; a.timeScale = ts; if (this.curAct === name) return; const prev = this.acts[this.curAct]; a.reset().setEffectiveWeight(1).fadeIn(fade).play(); if (prev) prev.fadeOut(fade); this.curAct = name; }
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
    this._deathWhy = why;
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
      let mx = (inp.right ? -1 : 0) + (inp.left ? 1 : 0); if (inp.ax != null) mx = -inp.ax; const mz = inp.down ? -0.9 : inp.run ? 1 : 0; // con espacio corre, como el acelerador
      const ml = Math.hypot(mx, mz);
      const acc = p.onGround ? 150 : 85; const tvx = mx * RUN * 0.95, tvz = mz * RUN; const turnK = Math.sign(tvz) !== Math.sign(p.vel.z) && Math.abs(p.vel.z) > 1 ? 1.8 : 1; // giro rápido al devolverse
      p.vel.x += clamp(tvx - p.vel.x, -acc * dt, acc * dt); p.vel.z += clamp(tvz - p.vel.z, -acc * turnK * dt, acc * turnK * dt);
      if (ml > 0.15) { const tf = Math.atan2(mx * 0.6, mz); let d = tf - p.face; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; p.face += d * Math.min(1, dt * 22); }
      if (inp.jumpEdge) p.jumpBuf = 0.14; else p.jumpBuf -= dt; p.coyote = p.onGround ? 0.1 : p.coyote - dt;
      if (p.jumpBuf > 0 && p.coyote > 0) { p.vel.y = JUMP; p.onGround = false; p.coyote = 0; p.jumpBuf = 0; audio.sfx('hop'); }
      if (!inp.jump && p.vel.y > 4) p.vel.y -= GRAV * dt * 1.2; // salto corto si se suelta
      p.spinCd -= dt; if (inp.spinEdge && p.spinCd <= 0) { p.spin = SPIN_T; p.spinCd = SPIN_T + 0.15; audio.sfx('sonic'); if (!p.onGround && p.vel.y < 2) p.vel.y = Math.max(p.vel.y, 2); }
      if (p.spin > 0) p.spin -= dt;
      p.vel.y -= GRAV * dt * (p.spin > 0 && p.vel.y < 0 ? 0.55 : p.vel.y < 0 ? 1.25 : 1); // cae más rápido = salto más ágil
      // carry con plataforma móvil
      if (p.onGround && p.ground?.move) { const prev = Math.sin((this.time - dt) * p.ground.move.sp + p.ground.move.ph) * p.ground.move.ax; p.pos.x += this._platPos(p.ground) - prev; }
      const oldY = p.pos.y; p.pos.addScaledVector(p.vel, dt);
      // límites laterales de la plataforma actual (paredes invisibles suaves solo al costado de cajas)
      const gnd = this._groundAt(p.pos.x, p.pos.z, Math.max(oldY, p.pos.y) + 0.01);
      if (gnd && p.vel.y <= 0 && p.pos.y <= gnd.top && oldY >= gnd.top - 0.6) { p.pos.y = gnd.top; p.vel.y = 0; if (!p.onGround) { p.landT = 0.18; audio.sfx('bump'); for (let i = 0; i < 5; i++) this.fx.emit(p.pos.clone(), new V3((Math.random() - 0.5) * 3, 1, (Math.random() - 0.5) * 3), 0.4, new THREE.Color(1, 1, 1), 0.4); } p.onGround = true; p.ground = gnd; }
      else { p.onGround = false; if (gnd == null || p.pos.y > gnd.top + 0.01) p.ground = null; }
      // no atravesar el frente de una plataforma más alta
      for (const pl of this.P) { if (pl.top > p.pos.y + 0.5 && p.pos.z > pl.z0 - 0.3 && p.pos.z < pl.z0 + 0.4 && p.pos.x > pl.x0 + this._platPos(pl) && p.pos.x < pl.x1 + this._platPos(pl) && p.vel.z > 0) { p.pos.z = pl.z0 - 0.3; p.vel.z = 0; } }
      if (p.pos.y < -5) this._die('fall');
      // cajas: sólidas, se rompen al caer encima o con el giro
      for (const c of this.crates) { if (!c.alive) continue; const dx = p.pos.x - c.pos.x, dz = p.pos.z - c.pos.z, top = c.pos.y + 0.6;
        if (p.spin > 0 && Math.abs(dx) < 1.6 && Math.abs(dz) < 1.6 && Math.abs(p.pos.y + 0.8 - c.pos.y) < 1.4) { this._breakCrate(c, 'spin'); continue; }
        if (Math.abs(dx) < 0.95 && Math.abs(dz) < 0.95) {
          if (p.vel.y <= 0 && p.pos.y >= top - 0.45 && oldY >= top - 0.05) { if (c.kind === 'tnt') { this._breakCrate(c, 'jump'); p.pos.y = top; p.vel.y = JUMP * 0.85; } else if (c.kind === 'check' || c.kind === 'life') { this._breakCrate(c, 'jump'); p.vel.y = JUMP * 0.6; } else { p.vel.y = c.kind === 'bounce' ? JUMP * 1.35 : JUMP * 0.75; this._breakCrate(c, 'jump'); } p.onGround = false; }
          else if (p.pos.y + 1.6 > c.pos.y - 0.6 && p.pos.y < top - 0.3) { if (c.kind === 'tnt') this._explode(c); else { this._breakCrate(c, 'ram'); p.vel.z *= 0.6; } }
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
    if (this.state === 'win') { this.winT += dt; this.pl.rotation.y += (Math.PI - this.pl.rotation.y) * Math.min(1, dt * 4); if (this.winT > 2.6 && !this.done) { this.done = true; this.events.push({ type: 'results' }); } }
    this.fx.update(dt); this.glowFx.update(dt); this._anim(dt); this._camera(dt);
  }
  _anim(dt) {
    const p = this.p, g = this.pl; g.position.copy(p.pos); if (this.state !== 'win') g.rotation.y = p.face + (p.spin > 0 ? (SPIN_T - p.spin) / SPIN_T * Math.PI * 2 : 0);
    const sp = Math.hypot(p.vel.x, p.vel.z);
    if (this.state === 'win') this._play('Cheer', 0.25);
    else if (p.dead > 0) this._play(this._deathWhy === 'fall' ? 'Jump_Idle' : 'Death_A', 0.1);
    else if (p.spin > 0) this._play('2H_Melee_Attack_Spinning', 0.06, 2.4);
    else if (!p.onGround) this._play(p.vel.y > 2 ? 'Jump_Start' : 'Jump_Idle', 0.12, p.vel.y > 2 ? 1.6 : 1);
    else if (p.landT > 0) this._play('Jump_Land', 0.05, 1.8);
    else if (sp > 1) this._play('Running_A', 0.15, 0.75 + sp / RUN * 0.55); else this._play('Idle', 0.2);
    p.landT = (p.landT || 0) - dt; this.mixer.update(dt);
    this.swirl.visible = p.spin > 0; if (p.spin > 0) this.swirl.rotation.z += dt * 30;
    g.visible = p.hidden ? false : (p.inv > 0 ? Math.floor(this.time * 14) % 2 === 0 : true);
    const gnd = this._groundAt(p.pos.x, p.pos.z, p.pos.y + 0.05); this.shadow.visible = !!gnd && p.dead <= 0; if (gnd) { this.shadow.position.set(p.pos.x, gnd.top + 0.03, p.pos.z); const h = p.pos.y - gnd.top; this.shadow.scale.setScalar(Math.max(0.4, 1 - h * 0.08)); }
    this.pit.material.uniforms.t.value = this.time; this.windU.value = this.time; this.pit.position.z = p.pos.z * 0.0 + this.len / 2;
    if (this.clouds) for (const c of this.clouds) { c.position.x += dt * 1.2; if (c.position.x > 130) c.position.x = -130; }
    if (this.topM.emissiveMap) this.topM.emissiveIntensity = 0.75 + Math.sin(this.time * 2.2) * 0.25;
    // polvo al correr
    this._dustT = (this._dustT || 0) - dt; const spd = Math.hypot(p.vel.x, p.vel.z);
    if (p.onGround && spd > 5 && this._dustT <= 0 && p.dead <= 0) { this._dustT = 0.07; const dc = this.W.snowy ? new THREE.Color(1, 1, 1) : new THREE.Color(this.W.top).lerp(new THREE.Color(1, 1, 1), 0.4); this.fx.emit(p.pos.clone().add(new V3((Math.random() - 0.5) * 0.4, 0.15, -0.3)), new V3((Math.random() - 0.5) * 1.5, 0.8 + Math.random(), -p.vel.z * 0.08), 0.5, dc, 0.55); }
    // clima de cada mundo alrededor de la cámara
    this._wxT = (this._wxT || 0) - dt; if (this._wxT <= 0) { this._wxT = 0.04; const c = this.camera.position; const at = new V3(c.x + (Math.random() - 0.5) * 30, c.y + 6 + Math.random() * 6, c.z + 4 + Math.random() * 30); const id = this.W.id;
      if (id === 'nieve') this.fx.emit(at, new V3((Math.random() - 0.5) * 1.5, -2.5 - Math.random() * 1.5, (Math.random() - 0.5) * 1.5), 5, new THREE.Color(1, 1, 1), 0.28);
      else if (id === 'volcan') { this.glowFx.emit(new V3(at.x, p.pos.y - 6 + Math.random() * 2, at.z), new V3((Math.random() - 0.5) * 1.5, 2.5 + Math.random() * 3, (Math.random() - 0.5) * 1.5), 3, new THREE.Color(3, 1.1, 0.25), 0.22); if (Math.random() < 0.4) this.fx.emit(at, new V3((Math.random() - 0.5), -0.6, (Math.random() - 0.5)), 5, new THREE.Color(0.35, 0.3, 0.3), 0.3); }
      else if (id === 'jungla' && Math.random() < 0.35) this.fx.emit(at, new V3((Math.random() - 0.5) * 2, -1.2, (Math.random() - 0.5) * 2), 6, new THREE.Color().setHSL(0.15 + Math.random() * 0.12, 0.75, 0.45), 0.35);
      else if (id === 'costa' && Math.random() < 0.25) this.glowFx.emit(new V3(at.x, -6.6, at.z), new V3(0, 0.3, 0), 1.2, new THREE.Color(1.4, 1.4, 1.2), 0.35); }
    if (this.volcTop && Math.random() < 0.3) this.fx.emit(this.volcTop.clone(), new V3((Math.random() - 0.5) * 3, 6 + Math.random() * 4, (Math.random() - 0.5) * 3), 4, new THREE.Color(0.25, 0.2, 0.2), 9);
  }
  _camera(dt) {
    const p = this.p; const portrait = this.aspect < 1; const back = portrait ? 8.2 : 5.9, up = portrait ? 4.4 : 2.9;
    const target = new V3(p.pos.x * 0.55, Math.max(p.pos.y, this.p.ground?.top ?? p.pos.y) + up, p.pos.z - back);
    const a = 1 - Math.exp(-dt * 7); this.camPos.lerp(target, a); this.camLook.lerp(new V3(p.pos.x * 0.8, p.pos.y + 1.4, p.pos.z + 7), a);
    this.camera.fov = portrait ? 72 : 60; this.camera.position.copy(this.camPos); this.camera.lookAt(this.camLook);
    this.sun.position.set(p.pos.x - 12, p.pos.y + 22, p.pos.z - 8); this.sun.target.position.set(p.pos.x, p.pos.y, p.pos.z + 4);
  }
  hud() { return { lives: this.lives, coins: this.coins, crates: this.cratesBroken, total: this.totalCrates, time: this.time - 1.6 < 0 ? 0 : this.state === 'win' || this.state === 'over' ? this.endTime ?? (this.endTime = this.time - 1.6) : this.time - 1.6, par: this.parT, prog: clamp(this.p.pos.z / this.len, 0, 1) }; }
  result() { const time = this.endTime ?? (this.time - 1.6); return { done: this.state === 'win', time, coins: this.coins, allCrates: this.cratesBroken >= this.totalCrates, crates: this.cratesBroken, total: this.totalCrates, fast: this.state === 'win' && time <= this.parT, noDeath: this.state === 'win' && this.deaths === 0, par: this.parT }; }
  dispose() { this.scene.traverse(o => { o.geometry?.dispose?.(); }); while (this.scene.children.length) this.scene.remove(this.scene.children[0]); }
}
