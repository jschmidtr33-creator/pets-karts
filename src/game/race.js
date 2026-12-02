// Lógica de carrera: física arcade, IA, premios, trampas, vueltas y efectos.
import { THREE, makeKart, bakeKart, mergeStatic, animFace, animPilot, ROAD_W, glow, rnd } from '../engine/engine.js';
import { buildWorld } from '../engine/world.js';
import * as IT from '../engine/items.js';
import * as MON from '../engine/monsters.js';
import { waterMaterial } from '../engine/world.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { CHARS, CHAR_ORDER, finalStats, TRACKS } from './data.js';
import { audio } from '../audio/audio.js';
import { SpriteParticles, blobShadow } from '../engine/fx.js';

const V3 = THREE.Vector3; const tmpV = new V3(), tmpV2 = new V3();
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const wrapA = (a) => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
const fwd = (h, out = new V3()) => out.set(Math.sin(h), 0, Math.cos(h));
const MOBILE = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;
const canvasTexLocal = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const LAPS = 3, HALF = ROAD_W / 2, OFF = HALF + 1.9, WALL = HALF + 10;

export const ITEM_INFO = {
  croqueta: { name: 'Nitro', make: IT.nitroItem, col: '#d7261e' },
  triple: { name: 'Triple Nitro', make: IT.tripleNitro, col: '#ff6a00' },
  dorada: { name: 'Nitro Dorado', make: IT.goldNitro, col: '#d99a00' },
  hueso: { name: 'Bumerán', make: IT.boomerang, col: '#1e6bd6' },
  estambre: { name: 'Misil Rastreador', make: IT.missile, col: '#b3140a' },
  burbuja: { name: 'Escudo', make: () => IT.bubbleShield(0.9), col: '#169c90' },
  iman: { name: 'Imán', make: IT.magnet, col: '#c81e1e' },
  ladrido: { name: 'Onda Sónica', make: IT.megaphone, col: '#6b3fd6' },
  lodo: { name: 'Mancha de Aceite', make: IT.oilSlick, col: '#2a2f3a' },
  raton: { name: 'Mina Rodante', make: IT.mine, col: '#4a5260' },
  falsa: { name: 'Caja Falsa', make: IT.fakeBox, col: '#b3140a' },
  pelos: { name: 'Abrojos', make: IT.caltrops, col: '#5a6270' },
  rayo: { name: 'Rayo', make: IT.lightning, col: '#e0a800' },
  bala: { name: 'Bala', make: IT.bulletShell, col: '#2a2f3a' },
  fantasma: { name: 'Fantasma', make: IT.ghost, col: '#6a6a90' },
  bomba: { name: 'Bomba', make: IT.bomb, col: '#15171d' },
  misil3: { name: 'Triple Misil', make: IT.tripleMissile, col: '#b3140a' },
  pegamento: { name: 'Pegamento', make: IT.glue, col: '#7a2bd6' },
  barril: { name: 'Barril Explosivo', make: IT.barrel, col: '#c8261e' },
  tornado: { name: 'Tornado', make: IT.tornado, col: '#7a8aa0' },
  hielo: { name: 'Rayo Congelante', make: IT.iceRay, col: '#38b6e8' },
  martillo: { name: 'Martillo Gigante', make: IT.hammer, col: '#ff3d7f' },
  tinta: { name: 'Nube de Tinta', make: IT.inkCloud, col: '#4a1a70' },
  enjambre: { name: 'Enjambre de Misiles', make: IT.swarm, col: '#b3140a' },
  estrella: { name: 'Súper Estrella', make: IT.superStar, col: '#ffb81c' },
  bolsa: { name: 'Bolsa de Monedas', make: IT.coinBag, col: '#9a6a34' },
  cofre: { name: 'Cofre del Tesoro', make: IT.chest, col: '#8a4a1e' }
};
const DIST_N = 8;
const DIST = {
  front: { lodo: 2.5, falsa: 2, pelos: 1.5, raton: 1.2, croqueta: 1.6, hueso: 1.8, burbuja: 1.5, pegamento: 1.8, barril: 1.6, bomba: 1, tornado: 1, bolsa: 1.2, martillo: 1, cofre: 0.4, hielo: 0.6 },
  mid: { croqueta: 2.4, triple: 1.4, hueso: 1.6, estambre: 1.8, lodo: 1.2, raton: 1.2, burbuja: 1.3, iman: 1.1, pelos: 0.8, falsa: 0.8, bomba: 1.4, fantasma: 1.2, misil3: 0.9, pegamento: 1, barril: 0.9, tornado: 1, hielo: 1.2, martillo: 1, tinta: 1.2, enjambre: 0.6, bolsa: 1, cofre: 0.4, estrella: 0.3 },
  back: { triple: 2.5, dorada: 1.6, estambre: 2.2, ladrido: 1.6, iman: 1.6, burbuja: 1.2, croqueta: 1.6, rayo: 0.9, bala: 1.6, misil3: 1.6, fantasma: 1.2, bomba: 1, hielo: 1.4, tinta: 1.4, enjambre: 1.4, estrella: 1.2, cofre: 0.5, bolsa: 0.6 }
};
function rollItem(place, n, skip) { const t0 = DIST[place <= 2 ? 'front' : place <= Math.ceil(n / 2) ? 'mid' : 'back']; const t = skip ? Object.fromEntries(Object.entries(t0).filter(([k]) => !skip.includes(k))) : t0; const tot = Object.values(t).reduce((a, b) => a + b, 0); let r = Math.random() * tot; for (const k in t) { r -= t[k]; if (r <= 0) return k; } return 'croqueta'; }

// ---------- partículas ----------
class Particles {
  constructor(scene, max, mat) {
    this.max = max; this.list = []; this.mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), mat, max);
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3); this.mesh.frustumCulled = false; this.mesh.count = 0; scene.add(this.mesh);
    this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.s = new V3();
  }
  emit(pos, vel, life, color, size, grav = 0, drag = 0) { if (this.list.length >= this.max) this.list.shift(); this.list.push({ p: pos.clone(), v: vel.clone(), life, l0: life, c: color, size, grav, drag }); }
  update(dt) {
    let n = 0; const keep = [];
    for (const a of this.list) { a.life -= dt; if (a.life <= 0) continue; a.v.y -= a.grav * dt; if (a.drag) a.v.multiplyScalar(1 - a.drag * dt); a.p.addScaledVector(a.v, dt); const k = a.life / a.l0; const s = a.size * (0.3 + 0.7 * k); this.s.set(s, s, s); this.m.compose(a.p, this.q, this.s); this.mesh.setMatrixAt(n, this.m); this.mesh.setColorAt(n, a.c); n++; keep.push(a); }
    this.list = keep; this.mesh.count = n; this.mesh.instanceMatrix.needsUpdate = true; if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}

// ---------- muestreo de la pista ----------
class TrackData {
  constructor(curve) {
    this.N = 1600; this.L = curve.getLength(); this.p = []; this.t = []; this.n = [];
    for (let i = 0; i < this.N; i++) { const u = i / this.N; const p = curve.getPointAt(u), t = curve.getTangentAt(u); this.p.push(p); this.t.push(t); this.n.push(new V3(-t.z, 0, t.x).normalize()); }
    this.perUnit = this.N / this.L;
  }
  nearest(pos, hint = -1) {
    let best = 1e18, bi = 0; const N = this.N;
    if (hint < 0) { for (let i = 0; i < N; i += 2) { const d = this.p[i].distanceToSquared(pos); if (d < best) { best = d; bi = i; } } hint = bi; best = 1e18; }
    for (let k = -50; k <= 50; k++) { const i = (hint + k + N) % N; const dx = this.p[i].x - pos.x, dz = this.p[i].z - pos.z; const d = dx * dx + dz * dz; if (d < best) { best = d; bi = i; } }
    const lat = (pos.x - this.p[bi].x) * this.n[bi].x + (pos.z - this.p[bi].z) * this.n[bi].z;
    return { idx: bi, lat };
  }
  at(i) { i = ((i % this.N) + this.N) % this.N; return i; }
  place(u, lat) { const i = this.at(Math.round(u * this.N)); return this.p[i].clone().addScaledVector(this.n[i], lat); }
  heading(i) { const t = this.t[this.at(i)]; return Math.atan2(t.x, t.z); }
}

export class Race {
  constructor({ renderer, scene, track, playerChar, playerKart, upgrades, quality = 'alta', rivals, look = {}, trail = null, tt = false, ghost = null, net = null, nature = null }) {
    this.net = net; this.hold = !!net; this.netOut = [];
    this.look = look; this.trail = trail; this.tt = tt; this.ghostData = ghost; this.rec = []; this.recT = 0; this.lapTimes = [];
    this.renderer = renderer; this.scene = scene; this.trackDef = track; this.time = 0; this.state = 'intro'; this.countdown = 4.2; this.paused = false;
    const curve2 = new THREE.CatmullRomCurve3(track.pts.map(([x, z]) => new V3(x * 1.6, 0, z * 1.6)), true, 'centripetal');
    this.world = buildWorld(scene, renderer, { nature, theme: track.theme, sunset: track.sunset || /[?&]sunset/.test(location.search), curve: curve2, ramps: track.ramps || [], gaps: track.gaps || [], treeCount: quality === 'baja' ? 320 : (MOBILE ? 300 : 700), grass: quality === 'baja' ? 1800 : (MOBILE ? 1500 : 10000), shadowSize: quality === 'baja' || MOBILE ? 1024 : 2048, banners: [0.18, 0.38, 0.6, 0.8], ads: [0.045, 0.11, 0.2, 0.3, 0.42, 0.52, 0.66, 0.75, 0.88, 0.955] });
    this.curve = curve2; this.td = new TrackData(curve2); this.space = !!this.world.th.space; this.gaps = track.gaps || [];
    this.rampIdx = (this.world.ramps || []).map(rp => ({ ...rp, i0: Math.round(rp.u * this.td.N) % this.td.N, i1: Math.round(rp.uEnd * this.td.N) % this.td.N }));
    this.smoke = new SpriteParticles(scene, 1200); this.glowS = new SpriteParticles(scene, 1400, { additive: true }); this.starsP = new SpriteParticles(scene, 160, { additive: true, star: true });
    const legacy = (sp, k, alpha = 1) => ({ emit: (p, v, l, c, s, grav = 0, drag = 0) => sp.emit(p, v, l, c, s * k, { grav, drag, alpha }), update: () => {} });
    this.glowP = legacy(this.glowS, 6); this.solidP = legacy(this.smoke, 7, 0.9); this.shake = 0;
    this.st = { tricks: 0, turbos: 0, hits: 0, items: 0, boxes: 0, glides: 0, monsters: 0 }; this.fxL = []; this.bonus = 0; this.karts = []; this.objects = []; this.boxes = []; this.coins = []; this.pads = []; this.hazards = []; this.projectiles = []; this.waves = []; this.events = [];
    // parrilla de salida
    const pool = CHAR_ORDER.filter(c => c !== playerChar).sort(() => Math.random() - 0.5); const ids = tt ? [playerChar] : [playerChar, ...(rivals || pool).filter(c => c !== playerChar)].slice(0, 8); this.ids = ids;
    // online: el jugador primero, luego los demás; la posición de salida la decide el servidor
    const slots = net ? [net.me, ...net.grid.filter(x => x !== net.me)] : null; if (net) ids.length = 0, slots.forEach(n => ids.push(n === net.me ? playerChar : net.players[n].char));
    ids.forEach((id, i0_) => {
      const gi = net ? net.grid.indexOf(slots[i0_]) : i0_; const i = gi;
      const isP = i0_ === 0; const last = ids.length - 1; const row = Math.floor((last - i) / 2); const lane = ((last - i) % 2 ? 1 : -1) * 4.8;
      const info = net && !isP ? net.players[slots[i0_]] : null;
      const body = isP ? playerKart : info ? info.kart : ['classic', 'buggy', 'bolido', 'jeep', 'burbuja', 'lowrider', 'cohete', 'monstruo', 'formula', 'rally', 'muscle', 'bomberos', 'hover'][(i * 5) % 13];
      const k = this._makeKart(id, body, isP, isP ? finalStats(id, playerKart, upgrades) : finalStats(id, body, { motor: 1, llantas: 1, turbo: 1, derrape: 1, peso: 1 }), info);
      const u = 1 - (row * 8 + 6) / this.td.L; const i0 = this.td.at(Math.round(u * this.td.N));
      k.pos.copy(this.td.p[i0]).addScaledVector(this.td.n[i0], lane); k.heading = this.td.heading(i0); k.idx = i0;
      k.ai.lane = lane * 0.8; k.ai.skill = 0.93 + (i / ids.length) * 0.08 + rnd() * 0.02; this.karts.push(k);
      if (info) { k.remote = true; k.netId = slots[i0_]; k.name = info.name; k.net = { x: k.pos.x, y: 0, z: k.pos.z, h: k.heading, sp: 0, lap: 0, idx: k.idx }; k.lap = 0; k.progress = k.idx / this.td.N - 1; }
    });
    this.player = this.karts[0]; this.player.isPlayer = true;
    if (!tt) this._placeBoxes(); else { this.boxes = []; this.player.item = 'triple'; this.player.count = 3; } this._placeCoins();
    if (ghost) this._makeGhost(ghost); this._placePads(); this._placeObstacles();
    this.aspect = 16 / 9; this.camPos = new V3(); this.camLook = new V3(); this.camera = new THREE.PerspectiveCamera(64, 16 / 9, 0.1, 5000); this.introT = 0;
    this._syncMeshes(0);
    const p = this.player; fwd(p.heading, tmpV); this.camPos.copy(p.pos).addScaledVector(tmpV, 14).setY(4); this.camLook.copy(p.pos).setY(1.5);
  }

  _makeKart(id, body, isPlayer, stats, info = null) {
    const mesh = bakeKart(makeKart(id, { body, ...(isPlayer ? this.look : info ? info.look : {}) }), { lite: !isPlayer });
    if (!isPlayer) { for (const w of [...(mesh.userData.front || []), ...(mesh.userData.rear || [])]) w.traverse(o => { o.castShadow = false; }); mesh.userData.char?.traverse(o => { o.castShadow = false; }); }
    if (info) { const c = document.createElement('canvas'); c.width = 256; c.height = 64; const g = c.getContext('2d'); g.font = '800 34px Barlow, sans-serif'; g.textAlign = 'center'; g.fillStyle = 'rgba(11,15,23,.7)'; const w = Math.min(250, g.measureText(info.name).width + 30); g.beginPath(); g.roundRect(128 - w / 2, 8, w, 48, 24); g.fill(); g.fillStyle = '#fff'; g.fillText(info.name, 128, 45); const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false, transparent: true })); sp.scale.set(4, 1, 1); sp.position.y = 5.2; sp.renderOrder = 10; mesh.add(sp); } mesh.rotation.order = 'YXZ'; this.scene.add(mesh);
    const fl = []; for (const s of [-1, 1]) { const f = IT.flame(1.3); f.rotation.x = -Math.PI / 2 - 0.35; f.position.set(s * 0.38, 1.25 + (body === 'buggy' ? 0.35 : 0), -2.25); f.visible = false; mesh.add(f); fl.push(f); }
    const shield = IT.bubbleShield(2.7); shield.position.y = 1.7; shield.visible = false; mesh.add(shield);
    const front = mesh.userData.front; const shadow = blobShadow(); this.scene.add(shadow);
    const glider = IT.glider(CHARS[id].kart[1]); glider.visible = false; mesh.add(glider);
    return { id, body, isPlayer, mesh, shadow, glider, gliding: false, air: false, trick: 0, frozen: 0, lastGood: 0, squash: 0, flames: fl, shieldMesh: shield, front, stats, pos: new V3(), heading: 0, speed: 0, y: 0, vy: 0, visDrift: 0, drift: 0, driftCharge: 0, driftStage: 0, boost: 0, spin: 0, spinAng: 0, slide: 0, slow: 0, shield: 0, golden: 0, magnet: 0, coins: 0, item: null, count: 0, roulette: 0, idx: 0, lap: 0, passedHalf: true, progress: 0, place: 1, finished: false, finishTime: 0, offroad: false, steer: 0, wallT: 0, rocket: 0,
      ai: { lane: 0, skill: 1, itemT: 0, laneT: rnd() * 10, driftHold: 0, stuck: 0 } };
  }
  _gapAt(u) { return this.gaps.some(([a, b]) => u > a - 0.012 && u < b + 0.012); }
  _placeBoxes() {
    for (const u of [0.06, 0.19, 0.32, 0.45, 0.58, 0.71, 0.84].map(u => this._gapAt(u) ? u + 0.05 : u)) for (let i = 0; i < 4; i++) { const lat = (i - 1.5) * 4.6; const g = this._goodBox(i + Math.round(u * 20)); g.position.copy(this.td.place(u, lat)).setY(1.6); this.scene.add(g); this.boxes.push({ g, active: true, t: 0, pos: g.position.clone() }); }
  }
  _goodBox(k = 0) {
    if (!this._boxTex) { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); const cols = ['#ff2d6f', '#ff9a1a', '#ffe14a', '#3ee06a', '#19c8ff', '#8b5cf6'];
      cols.forEach((col, i) => { g.fillStyle = col; g.beginPath(); g.moveTo(128, 128); g.arc(128, 128, 200, i / 6 * Math.PI * 2, (i + 1) / 6 * Math.PI * 2); g.fill(); });
      const rg = g.createRadialGradient(128, 128, 10, 128, 128, 150); rg.addColorStop(0, 'rgba(255,255,255,.2)'); rg.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = rg; g.fillRect(0, 0, 256, 256);
      g.strokeStyle = '#fff'; g.lineWidth = 14; g.strokeRect(7, 7, 242, 242); g.font = '900 200px "Barlow Condensed", Arial Narrow, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 16; g.strokeStyle = '#2a0a4a'; g.strokeText('?', 128, 142); g.fillStyle = '#fff'; g.fillText('?', 128, 142);
      this._boxTex = new THREE.CanvasTexture(c); this._boxTex.colorSpace = THREE.SRGBColorSpace; this._boxTex.anisotropy = 8;
      this._boxCore = new THREE.MeshBasicMaterial({ map: this._boxTex, toneMapped: false, color: new THREE.Color(1.1, 1.1, 1.1) });
      this._boxShell = new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.08, roughness: 0.02, clearcoat: 1, iridescence: 1, iridescenceIOR: 1.8, depthWrite: false, envMapIntensity: 2.5 });
      this._boxG = { core: new THREE.BoxGeometry(1.25, 1.25, 1.25), shell: new THREE.BoxGeometry(1.95, 1.95, 1.95), edge: new THREE.CylinderGeometry(0.1, 0.1, 1.95, 6), gem: new THREE.OctahedronGeometry(0.16), halo: new THREE.TorusGeometry(1.5, 0.07, 8, 40) }; }
    const G = this._boxG; if (!G.frame) { const parts = []; const h = 0.975; for (const ax of [0, 1, 2]) for (const a of [-h, h]) for (const b of [-h, h]) { const e = G.edge.clone(); if (ax === 0) { e.rotateZ(Math.PI / 2); e.translate(0, a, b); } else if (ax === 1) e.translate(a, 0, b); else { e.rotateX(Math.PI / 2); e.translate(a, b, 0); } parts.push(e); } G.frame = mergeGeometries(parts);
      const gp = []; for (let i = 0; i < 4; i++) { const gm = G.gem.clone().toNonIndexed(); const a = i / 4 * Math.PI * 2; gm.translate(Math.cos(a) * 1.55, 0.2, Math.sin(a) * 1.55); const c = new THREE.Color().setHSL(i * 0.25, 1, 0.5).multiplyScalar(1.8); const cols = []; for (let v = 0; v < gm.attributes.position.count; v++) cols.push(c.r, c.g, c.b); gm.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3)); gm.deleteAttribute('uv'); gm.deleteAttribute('normal'); gp.push(gm); } G.gems = mergeGeometries(gp); G.gemM = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }); }
    const grp = new THREE.Group(); const spin = new THREE.Group(); grp.add(spin);
    spin.add(new THREE.Mesh(G.core, this._boxCore), new THREE.Mesh(G.shell, this._boxShell));
    const col = new THREE.Color().setHSL((k * 0.17) % 1, 1, 0.5).multiplyScalar(1.5); const em = new THREE.MeshBasicMaterial({ color: col, toneMapped: false }); spin.add(new THREE.Mesh(G.frame, em));
    const halo = new THREE.Mesh(G.halo, new THREE.MeshBasicMaterial({ color: col.clone().multiplyScalar(0.8), toneMapped: false, transparent: true, opacity: 0.75, depthWrite: false })); halo.rotation.x = Math.PI / 2; halo.position.y = -1.25; grp.add(halo);
    const gems = new THREE.Mesh(G.gems, G.gemM); gems.rotation.y = k; grp.add(gems);
    grp.userData = { spin, em, halo, gems, hue: k * 0.17 }; return grp;
  }
  _placeCoins() {
    const coinTpl = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); const gr = g.createRadialGradient(55, 50, 5, 64, 64, 64); gr.addColorStop(0, '#fff3b0'); gr.addColorStop(0.6, '#ffc93c'); gr.addColorStop(1, '#d48a00'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); g.fillStyle = '#8a4f00'; g.beginPath(); g.moveTo(72, 18); g.lineTo(38, 72); g.lineTo(60, 72); g.lineTo(52, 112); g.lineTo(90, 54); g.lineTo(68, 54); g.closePath(); g.fill(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
    const face = new THREE.MeshStandardMaterial({ map: coinTpl, metalness: 0.8, roughness: 0.25, emissive: 0x6a4200, emissiveIntensity: 0.7 }); const rim = new THREE.MeshStandardMaterial({ color: 0xffc94a, metalness: 1, roughness: 0.2, emissive: 0x4a3000 });
    const geo = new THREE.CylinderGeometry(0.7, 0.7, 0.15, 20); geo.rotateX(Math.PI / 2);
    const spots = []; for (const [u, lat] of [[0.05, -6.5], [0.16, 4], [0.22, 5.5], [0.35, -3], [0.42, 4], [0.53, -6], [0.6, 2], [0.69, 0], [0.77, 6.5], [0.86, -2], [0.93, -4]]) for (let k = 0; k < 5; k++) { if (this._gapAt(u + k * 0.0035)) continue; spots.push(this.td.place(u + k * 0.0035, lat).setY(1.1)); }
    this.coinMesh = new THREE.InstancedMesh(geo, [rim, face, face], spots.length); this.coinMesh.castShadow = true; this.scene.add(this.coinMesh);
    spots.forEach((pos, i) => this.coins.push({ i, pos, active: true, t: 0 })); this._coinM = new THREE.Matrix4(); this._coinQ = new THREE.Quaternion(); this._coinS = new V3(1, 1, 1); this._coinZ = new V3(0, 0, 0); this._coinE = new THREE.Euler();
  }
  // ---------- online ----------
  netState() { const k = this.player; const r = (v) => Math.round(v * 100) / 100; return [r(k.pos.x), r(k.y), r(k.pos.z), r(k.heading), r(k.speed), k.lap, k.idx, k.boost > 0 ? 1 : 0, k.spin > 0 ? 1 : 0, r(k.visDrift || 0), k.finished ? r(k.finishTime) : 0]; }
  netApply(id, d) { const k = this.karts.find(x => x.netId === id); if (!k) return; const [x, y, z, h, sp, lap, idx, b, s, vd, fin] = d; Object.assign(k.net, { x, y, z, h, sp, lap, idx, b, s, vd }); k.netT = 0; if (fin && !k.finished) { k.finished = true; k.finishTime = fin; } }
  netEvent(id, e) { const k = this.karts.find(x => x.netId === id); if (!k || !e.it) return; k.pos.set(e.x, k.pos.y, e.z); k.heading = e.h; k.item = e.it; k.count = 1; k.roulette = 0; this._useItem(k); }
  netRemove(id) { const k = this.karts.find(x => x.netId === id); if (!k) return; this.karts = this.karts.filter(x => x !== k); this.scene.remove(k.mesh); if (k.shadow) this.scene.remove(k.shadow); }
  _netKart(k, dt) {
    const n = k.net; k.netT = (k.netT || 0) + dt; const ex = Math.min(k.netT, 0.25); const tx = n.x + Math.sin(n.h) * n.sp * ex, tz = n.z + Math.cos(n.h) * n.sp * ex;
    const a = Math.min(1, dt * 12); k.pos.x += (tx - k.pos.x) * a; k.pos.z += (tz - k.pos.z) * a; k.y += (n.y - k.y) * a;
    let dh = n.h - k.heading; while (dh > Math.PI) dh -= Math.PI * 2; while (dh < -Math.PI) dh += Math.PI * 2; k.heading += dh * a;
    k.speed = n.sp; k.lap = n.lap; k.idx = n.idx; k.progress = n.lap + n.idx / this.td.N; k.boost = n.b ? 0.1 : 0; k.spin = n.s ? Math.max(k.spin, 0.05) : 0; k.visDrift = n.vd || 0; k.air = k.y > 0.3; k.drift = 0;
  }
  // marcas de llantas en el piso al derrapar
  // lluvia de meteoritos: círculo rojo de aviso en la pista y, al caer, explosión que voltea los karts
  // mecánicas propias de cada pista espacial
  _spaceFx(dt, racing) {
    const deco = this.world.th.deco; const N = this.td.N; const T = this.time;
    if (!this.sfx) { this.sfx = { items: [] }; const okU = (u) => !this._gapAt(u) && !this._gapAt(u + 0.01) && !this._gapAt(u - 0.01) && !(this.trackDef.ramps || []).some(r => Math.abs(r.u - u) < 0.02);
      const spots = (n, off = 0) => { const out = []; for (let i = 0; i < n; i++) { let u = (i + 0.5) / n + off; let tries = 0; while (!okU(u) && tries++ < 20) u += 0.007; if (okU(u)) out.push(u % 1); } return out; };
      if (deco === 'classic') for (const u of spots(10, 0.03)) { const i = this.td.at(Math.round(u * N)); const lat = ((Math.round(u * 97) % 3) - 1) * 5; const p = this.td.p[i].clone().addScaledVector(this.td.n[i], lat); const ring = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.32, 12, 40), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 2.4, 0.4), toneMapped: false })); ring.position.copy(p).setY(2.4); ring.rotation.y = this.td.heading(i); this.scene.add(ring); this.sfx.items.push({ kind: 'ring', m: ring, pos: p, idx: i }); }
      if (deco === 'orbit') for (const u of spots(7, 0.05)) { const i = this.td.at(Math.round(u * N)); const p = this.td.p[i].clone(); const g = new THREE.Group(); g.position.copy(p); g.rotation.y = this.td.heading(i); const postM = new THREE.MeshStandardMaterial({ color: 0x9aa4b4, metalness: 0.9, roughness: 0.3 });
        for (const s of [-1, 1]) { const post = new THREE.Mesh(new THREE.BoxGeometry(1, 4.5, 1), postM); post.position.set(s * (HALF + 0.8), 2.25, 0); g.add(post); const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.45, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 0.3, 0.2), toneMapped: false })); lamp.position.set(s * (HALF + 0.8), 4.8, 0); g.add(lamp); }
        const beams = []; for (const y of [0.9, 2.2]) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, ROAD_W + 1.6, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 0.3, 0.3), toneMapped: false, transparent: true })); b.rotation.z = Math.PI / 2; b.position.y = y; g.add(b); beams.push(b); }
        this.scene.add(g); this.sfx.items.push({ kind: 'laser', g, beams, idx: i, ph: u * 7 }); }
      if (deco === 'nebula') for (const u of spots(8, 0.06)) { const i = this.td.at(Math.round(u * N)); const lat = ((Math.round(u * 53) % 3) - 1) * 5.5; const p = this.td.p[i].clone().addScaledVector(this.td.n[i], lat); const b = new THREE.Mesh(new THREE.SphereGeometry(3.4, 32, 20), new THREE.MeshPhysicalMaterial({ color: 0xff9ae6, transparent: true, opacity: 0.35, roughness: 0, emissive: 0xb0408a, emissiveIntensity: 0.6, depthWrite: false })); b.position.copy(p).setY(3); this.scene.add(b); this.sfx.items.push({ kind: 'bubble', m: b, pos: p, idx: i, cd: 0 }); }
      if (deco === 'void') for (const u of spots(6, 0.08)) { const i = this.td.at(Math.round(u * N)); const side = Math.round(u * 31) % 2 ? 1 : -1; const p = this.td.p[i].clone().addScaledVector(this.td.n[i], side * (HALF + 3)); const sw = new THREE.Mesh(new THREE.RingGeometry(1, 9, 48, 1, 0, Math.PI * 1.7), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 0.6, 3.2), transparent: true, opacity: 0.55, toneMapped: false, side: THREE.DoubleSide, depthWrite: false })); sw.rotation.x = -Math.PI / 2; sw.position.copy(p).setY(0.12); this.scene.add(sw); const core = new THREE.Mesh(new THREE.SphereGeometry(1.6, 24, 16), new THREE.MeshBasicMaterial({ color: 0x000000 })); core.position.copy(p).setY(1.6); this.scene.add(core); this.sfx.items.push({ kind: 'well', m: sw, pos: p, idx: i, side }); }
      if (deco === 'belt') { this.sfx.rockT = 2; this.sfx.rockG = new THREE.DodecahedronGeometry(1.8, 1); this.sfx.rockM = new THREE.MeshStandardMaterial({ color: 0x7a6a5a, roughness: 0.9, flatShading: true, emissive: 0x2a1408 }); }
    }
    const S = this.sfx;
    for (const it of S.items) {
      if (it.kind === 'ring') { it.m.rotation.z += dt * 2; for (const k of this.karts) { if (k.remote) continue; if (k.pos.distanceTo(it.pos) < 3.4 && k.y < 4.5 && (k._ringT || 0) < T) { k._ringT = T + 1; k.boost = Math.max(k.boost, 1.1 * k.stats.turbo); if (k.isPlayer) { audio.sfx('boost'); this.events.push({ type: 'msg', text: '¡ANILLO TURBO!' }); } } } }
      if (it.kind === 'laser') { const cyc = (T + it.ph) % 4.5; const on = cyc < 1.2, warn = cyc > 3.6; for (const b of it.beams) { b.visible = on || (warn && Math.floor(T * 10) % 2 === 0); b.material.opacity = on ? 0.95 : 0.35; }
        if (on && racing) for (const k of this.karts) { if (k.remote || k.y > 2.6) continue; const dz = ((k.idx - it.idx + N * 1.5) % N) - N / 2; if (Math.abs(dz) < 1.4 * this.td.perUnit && (k._lzT || 0) < T) { k._lzT = T + 1.5; if (this._hit(k, 'spin') && k.isPlayer) this.events.push({ type: 'msg', text: '¡LÁSER!' }); } } }
      if (it.kind === 'bubble') { it.m.scale.setScalar(1 + Math.sin(T * 2 + it.idx) * 0.06); for (const k of this.karts) { if (k.remote) continue; if (k.pos.distanceTo(it.pos) < 3.6 && (k._bbT || 0) < T) { k._bbT = T + 1.5; k.vy = 11; k.y = Math.max(k.y, 0.2); k.air = true; k.boost = Math.max(k.boost, 1.0 * k.stats.turbo); if (k.isPlayer) { audio.sfx('glide'); this.events.push({ type: 'msg', text: '¡ANTIGRAVEDAD!' }); } } } }
      if (it.kind === 'well') { it.m.rotation.z -= dt * 3; if (racing) for (const k of this.karts) { if (k.remote) continue; const d = k.pos.distanceTo(it.pos); if (d < 18) { const lat = this.td.nearest(k.pos, k.idx).lat; if (Math.abs(lat) < HALF - 1.2 || Math.sign(lat) !== it.side) { const pull = (1 - d / 18) * 5.5 * dt; k.pos.addScaledVector(this.td.n[k.idx], it.side * pull); } if (k.isPlayer && (k._wlT || 0) < T) { k._wlT = T + 3; this.events.push({ type: 'msg', text: '¡GRAVEDAD!' }); } } } }
    }
    if (deco === 'belt' && racing) { S.rocks ||= []; S.rockT -= dt; if (S.rockT <= 0 && S.rocks.length < 5) { S.rockT = 1.8 + Math.random() * 1.6; const p = this.player; const i = this.td.at(p.idx + Math.round((40 + Math.random() * 40) * this.td.perUnit)); const side = Math.random() < 0.5 ? -1 : 1; const m = new THREE.Mesh(S.rockG, S.rockM); m.castShadow = true; this.scene.add(m);
        S.rocks.push({ m, i, side, t: 0, T: 3.2 + Math.random() }); }
      for (let j = S.rocks.length - 1; j >= 0; j--) { const r = S.rocks[j]; r.t += dt; const f = r.t / r.T; const lat = r.side * (HALF + 14) * (1 - 2 * f); const pos = this.td.p[r.i].clone().addScaledVector(this.td.n[r.i], lat); pos.y = 1.8 + Math.abs(Math.sin(f * Math.PI * 3)) * 1.2; r.m.position.copy(pos); r.m.rotation.x += dt * 5; r.m.rotation.z += dt * 3;
        if (Math.random() < 0.5) this.glowS.emit(pos.clone(), new V3(0, 1, 0), 0.4, new THREE.Color(3, 1.2, 0.3), 1.2);
        for (const k of this.karts) { if (k.remote) continue; if (k.pos.distanceTo(pos) < 3 && k.y < 2.5 && (k._rkT || 0) < T) { k._rkT = T + 1.2; if (this._hit(k, 'spin') && k.isPlayer) this.events.push({ type: 'msg', text: '¡ASTEROIDE!' }); } }
        if (f >= 1) { this.scene.remove(r.m); S.rocks.splice(j, 1); } } }
  }
  _meteors(dt) {
    if (!this.metL) { this.metL = []; this.metT = 2; const g = new THREE.DodecahedronGeometry(1.6, 1); const pa = g.attributes.position; for (let i = 0; i < pa.count; i++) { const k = 0.85 + Math.sin(pa.getX(i) * 4.1 + pa.getY(i) * 3.3) * 0.15; pa.setXYZ(i, pa.getX(i) * k, pa.getY(i) * k, pa.getZ(i) * k); } g.computeVertexNormals(); this.metG = g;
      this.metM = new THREE.MeshStandardMaterial({ color: 0x2a1c18, roughness: 0.8, emissive: new THREE.Color(1.6, 0.45, 0.08), emissiveIntensity: 0.9, flatShading: true });
      this.ringG = new THREE.RingGeometry(3.2, 4.2, 40); this.ringG.rotateX(-Math.PI / 2); }
    if (this.state === 'race') { this.metT -= dt; if (this.metT <= 0 && this.metL.length < 7) { this.metT = 0.7 + Math.random() * 0.9;
      const tgt = Math.random() < 0.55 ? this.player : this.karts[Math.floor(Math.random() * this.karts.length)]; const ahead = Math.round((Math.max(20, Math.abs(tgt.speed)) * (1.6 + Math.random() * 0.6)) * this.td.perUnit); const i = this.td.at(tgt.idx + ahead);
      const pos = this.td.p[i].clone().addScaledVector(this.td.n[i], (Math.random() - 0.5) * (HALF * 1.6)); pos.y = 0.08;
      const ring = new THREE.Mesh(this.ringG, new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 0.4, 0.15), transparent: true, opacity: 0.8, depthWrite: false, toneMapped: false })); ring.position.copy(pos); this.scene.add(ring);
      const rock = new THREE.Mesh(this.metG, this.metM); rock.castShadow = true; const from = pos.clone().add(new V3(18 + Math.random() * 10, 80, -14 + Math.random() * 28)); rock.position.copy(from); this.scene.add(rock);
      this.metL.push({ pos, from, ring, rock, t: 0, T: 1.7 }); } }
    for (let j = this.metL.length - 1; j >= 0; j--) { const m = this.metL[j]; m.t += dt; const f = Math.min(1, m.t / m.T);
      m.rock.position.lerpVectors(m.from, m.pos, f * f); m.rock.rotation.x += dt * 4; m.rock.rotation.z += dt * 3;
      m.ring.scale.setScalar(1.25 - f * 0.35 + Math.sin(m.t * 18) * 0.04); m.ring.material.opacity = 0.45 + f * 0.5;
      this.glowS.emit(m.rock.position.clone(), new V3((Math.random() - 0.5) * 3, 6 + Math.random() * 4, (Math.random() - 0.5) * 3), 0.45, new THREE.Color(6, 1.6 + Math.random(), 0.3), 2.2 + Math.random() * 1.5);
      if (f >= 1) { this.scene.remove(m.rock); this.scene.remove(m.ring); m.ring.material.dispose(); this.metL.splice(j, 1);
        this._explode(m.pos.clone().setY(1), 4.6, null); for (let k = 0; k < 26; k++) this.glowS.emit(m.pos.clone().setY(1), new V3((Math.random() - 0.5) * 22, 6 + Math.random() * 12, (Math.random() - 0.5) * 22), 0.8, new THREE.Color(6, 2, 0.4), 1.6);
        if (m.pos.distanceTo(this.player.pos) < 9 && this.player.spin > 0) this.events.push({ type: 'msg', text: '¡METEORITO!' }); } }
  }
  _skids(dt) {
    if (this.space) return;
    if (!this.skidMesh) { const g = new THREE.PlaneGeometry(0.42, 1.0); g.rotateX(-Math.PI / 2); this.skidMesh = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ color: 0x14141a, transparent: true, opacity: 0.42, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), 900); this.skidMesh.count = 0; this.skidMesh.frustumCulled = false; this.skidMesh.renderOrder = 1; this.scene.add(this.skidMesh); this.skidI = 0; this._skM = new THREE.Matrix4(); this._skQ = new THREE.Quaternion(); this._skS = new V3(1, 1, 1); }
    for (const k of this.karts) {
      if (!(k.drift || (Math.abs(k.speed) > 20 && k.boost > 0 && k.isPlayer)) || k.y > 0.15 || k.remote) { k._skT = 0; continue; } if (k.pos.distanceToSquared(this.player.pos) > 3600) continue;
      k._skT = (k._skT || 0) - dt; if (k._skT > 0) continue; k._skT = 0.035;
      const f = fwd(k.heading), rt = new V3(f.z, 0, -f.x); this._skQ.setFromAxisAngle(new V3(0, 1, 0), k.heading + (k.drift ? (k.visDrift || 0) * 0.5 : 0));
      for (const sd of [-1, 1]) { const p = k.pos.clone().addScaledVector(f, -1.3).addScaledVector(rt, sd * 1.0); p.y = 0.065; this._skM.compose(p, this._skQ, this._skS); this.skidMesh.setMatrixAt(this.skidI, this._skM); this.skidI = (this.skidI + 1) % 900; this.skidMesh.count = Math.max(this.skidMesh.count, this.skidI); }
      this.skidMesh.instanceMatrix.needsUpdate = true;
    }
  }
  _makeGhost(g) {
    const m = bakeKart(makeKart(g.char, { body: g.kart, ...(g.look || {}) })); m.rotation.order = 'YXZ';
    m.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); o.material.transparent = true; o.material.opacity = 0.38; o.material.depthWrite = false; o.castShadow = false; } });
    m.visible = false; this.scene.add(m); this.ghostMesh = m;
  }
  _updateGhost() {
    const g = this.ghostData, m = this.ghostMesh; if (!g || !m || this.raceStart == null) return;
    const t = (this.time - this.raceStart) / g.dt; const i = Math.floor(t), n = g.s.length / 4; if (i >= n - 1) { m.visible = false; return; }
    const f = t - i, a = i * 4, b = a + 4, s = g.s; let dh = s[b + 3] - s[a + 3]; if (dh > Math.PI) dh -= Math.PI * 2; if (dh < -Math.PI) dh += Math.PI * 2;
    m.position.set(s[a] + (s[b] - s[a]) * f, s[a + 1] + (s[b + 1] - s[a + 1]) * f, s[a + 2] + (s[b + 2] - s[a + 2]) * f); m.rotation.y = s[a + 3] + dh * f;
    m.visible = true;
  }
  _record(dt) {
    const k = this.player; if (k.finished || this.raceStart == null) return; this.recT -= dt; if (this.recT > 0) return; this.recT += 0.1;
    const r2 = (v) => Math.round(v * 100) / 100; this.rec.push(r2(k.pos.x), r2(k.y), r2(k.pos.z), r2(k.heading));
  }
  _placeObstacles() {
    this.obstacles = []; const ramps = (track => (track.ramps || []).map(r => r.u))(this.trackDef);
    const spots = []; for (let i = 0; i < 26; i++) { const u = 0.04 + i * 0.037; if (this._gapAt(u) || ramps.some(r => Math.abs(r - u) < 0.025) || u > 0.97) continue; spots.push(u); }
    spots.forEach((u, n) => { const side = n % 2 ? 1 : -1; const kind = this.space ? 'cone' : (n % 3 === 0 ? 'crate' : 'cone');
      for (let k = 0; k < (kind === 'cone' ? 3 : 2); k++) { const lat = side * (HALF - 2.2 - k * (kind === 'cone' ? 1.6 : 1.8)); const m = kind === 'cone' ? IT.cone() : IT.crate(); const pos = this.td.place(u + k * 0.0015, lat); m.position.copy(pos); m.rotation.y = rnd() * 3; m.traverse(o => { if (o.isMesh) o.castShadow = true; }); this.scene.add(m); this.obstacles.push({ m, home: pos.clone(), pos: pos.clone(), vel: new V3(), t: 0, kind, r: kind === 'cone' ? 1.5 : 1.9 }); } });
  }
  _updateObstacles(dt) {
    for (const o of this.obstacles) {
      if (o.t > 0) { o.t -= dt; o.vel.y -= 25 * dt; o.pos.addScaledVector(o.vel, dt); o.m.position.copy(o.pos); o.m.rotation.x += dt * 8; o.m.rotation.z += dt * 6; if (o.t <= 0) { o.pos.copy(o.home); o.m.position.copy(o.home); o.m.rotation.set(0, rnd() * 3, 0); o.vel.set(0, 0, 0); o.m.visible = true; } else if (o.pos.y < -5) o.m.visible = false; continue; }
      for (const k of this.karts) { if (k.ghost > 0) continue; const dx = k.pos.x - o.pos.x, dz = k.pos.z - o.pos.z; if (dx * dx + dz * dz < o.r * o.r && k.y < 1.5) { fwd(k.heading, tmpV); o.vel.copy(tmpV).multiplyScalar(Math.max(12, k.speed * 0.8)).add(new V3((rnd() - 0.5) * 8, 9 + rnd() * 5, (rnd() - 0.5) * 8)); o.t = 7; if (k.bullet <= 0 && k.golden <= 0) k.speed *= o.kind === 'crate' ? 0.6 : 0.82; if (o.kind === 'crate') { this._burst(o.pos.clone().setY(1), 'coin'); if (!k.item && k.roulette <= 0 && rnd() < 0.5) { k.item = 'croqueta'; k.count = 1; if (k.isPlayer) { audio.sfx('got'); this.events.push({ type: 'feed', text: '¡La caja tenía un Nitro!' }); } } } if (k.isPlayer) audio.sfx('bump'); break; } }
    }
  }
  _placePads() {
    const tex = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); for (let k = 0; k < 3; k++) { const y = 200 - k * 75; g.fillStyle = k % 2 ? '#ffd23f' : '#ff7a1a'; g.beginPath(); g.moveTo(20, y); g.lineTo(128, y - 70); g.lineTo(236, y); g.lineTo(236, y + 34); g.lineTo(128, y - 36); g.lineTo(20, y + 34); g.fill(); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
    for (const [u, lat] of [[0.07, 5], [0.24, -5], [0.4, 0], [0.57, 0], [0.73, -5], [0.9, 5]]) { if (this._gapAt(u)) continue; const m = new THREE.Mesh(new THREE.PlaneGeometry(5, 6), new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false, color: new THREE.Color(2.2, 2.2, 2.2), depthWrite: false })); const i = this.td.at(Math.round(u * this.td.N)); m.position.copy(this.td.place(u, lat)).setY(0.09); m.rotation.set(0, this.td.heading(i), 0); m.rotateX(-Math.PI / 2); m.rotateZ(Math.PI); this.scene.add(m); this.pads.push({ pos: m.position.clone(), m }); }
  }

  // ---------- bucle ----------
  update(dt, input) {
    if (this.paused) return; dt = Math.min(dt, 1 / 20); this.events.length = 0; if (this.slowT > 0) { this.slowT -= dt; dt *= 0.32; } this.time += dt;
    if (this.state === 'intro' && this.hold) { this.countdown = 4.2; } else if (this.state === 'intro') { this.countdown -= dt; const c = Math.ceil(this.countdown - 0.2); if (c !== this._lastC && c <= 3 && c >= 1) { audio.sfx('count', 0); this._lastC = c; this.events.push({ type: 'count', n: c }); const L = this.world.startLights || []; L.forEach((m, i) => { if (i < 4 - c) m.color.setRGB(4, 0.25, 0.15); }); }
      if (input.up && this.countdown < 1.6) this.player.rocket += dt; if (input.up && this.countdown > 2.3) this.player.rocketBad = true;
      if (this.countdown <= 0.2) { this.state = 'race'; this.raceStart = this.time; audio.sfx('count', 1); (this.world.startLights || []).forEach(m => m.color.setRGB(0.3, 4, 0.8)); this.events.push({ type: 'go' }); audio.startEngine(); const p = this.player; if (p.rocket > 0.2 && p.rocket < 1.2 && !p.rocketBad) { p.boost = 1.1; p.speed = 30; audio.sfx('boost'); this.events.push({ type: 'msg', text: '¡SALIDA TURBO!' }); }
        for (const k of this.karts) if (!k.isPlayer && rnd() < 0.4) { k.boost = 0.6 + rnd() * 0.4; } } }
    const racing = this.state === 'race' || this.state === 'finished';
    for (const k of this.karts) { if (k.remote) { this._netKart(k, dt); continue; } if (racing) { const inp = k.isPlayer && !k.finished ? input : this._ai(k, dt); this._kartPhysics(k, inp, dt); } }
    if (racing && this.tt) { this._record(dt); this._updateGhost(); }
    if (racing) this._skids(dt);
    if (this.weather === undefined) { this._initWeather(); this._initCanyon(); this._initBranch(); if (!this.trackDef.feature || this.trackDef.feature === 'atajo') this._initShortcut(); this._scenery(); this._initCrowd(); } if (this.canyon) this._canyonFx(dt); if (this.vitrina) this._sceneryFx(dt); if (this.weather) this._weatherFx(dt); if (this.crowd) this._crowdFx(dt);
    if (this.trackDef.meteors && this.state !== 'intro') this._meteors(dt);
    if (this.space) this._spaceFx(dt, racing);
    if (this.fxL.length) this._fxList(dt); if (this.mons !== false && !this.tt && this.state !== 'intro') { this._monsters(dt, racing); if (this.boss) this._boss(dt, racing); }
    if (racing) { this._collideKarts(); this._pickups(dt); this._updateHazards(dt); this._updateProjectiles(dt); this._updateObstacles(dt); }
    this._ranking();
    this._fx(dt); this._syncMeshes(dt); this._camera(dt); const vh = (window.innerHeight || 800) * this.renderer.getPixelRatio(); this.smoke.update(dt, vh); this.glowS.update(dt, vh); this.starsP.update(dt, vh);
    if (this.state === 'finished') { this.finishT += dt; if (this.finishT > 5 && !this.done) { this.done = true; this.events.push({ type: 'results' }); } }
    const p = this.player; audio.updateEngine(clamp(Math.abs(p.speed) / 50, 0, 1), p.boost > 0, p.drift !== 0, p.offroad);
    this.world.aimSun(p.pos); this.world.update?.(dt); this._ambient(dt);
    // animación de cajas y monedas
    const rot = this.time * 1.4; for (const b of this.boxes) { if (!b.active) { b.t -= dt; if (b.t <= 0) { b.active = true; b.g.visible = true; } } const ud = b.g.userData; if (ud.spin) { ud.spin.rotation.set(rot * 0.6, rot, 0.3); ud.gems.rotation.y = -rot * 1.6; const hh = (ud.hue + this.time * 0.25) % 1; ud.em.color.setHSL(hh, 1, 0.5).multiplyScalar(1.5); ud.halo.material.color.setHSL(hh, 1, 0.5).multiplyScalar(1.2); const pu = 1 + Math.sin(this.time * 5 + b.pos.z) * 0.06; ud.spin.scale.setScalar(pu); ud.halo.scale.setScalar(1 + ((this.time * 0.8 + b.pos.x * 0.1) % 1) * 0.35); ud.halo.material.opacity = 0.8 - ((this.time * 0.8 + b.pos.x * 0.1) % 1) * 0.6; } else b.g.rotation.set(rot * 0.6, rot, 0.3); b.g.position.y = 1.8 + Math.sin(this.time * 2 + b.pos.x) * 0.25; }
    for (const c of this.coins) { if (!c.active) { c.t -= dt; if (c.t <= 0) c.active = true; } this._coinQ.setFromEuler(this._coinE.set(0, this.time * 3 + c.i * 0.4, 0)); this._coinM.compose(c.pos, this._coinQ, c.active ? this._coinS : this._coinZ); this.coinMesh.setMatrixAt(c.i, this._coinM); }
    this.coinMesh.instanceMatrix.needsUpdate = true; if (!this._coinBS) { this.coinMesh.computeBoundingSphere(); this._coinBS = true; }
  }

  _input0() { return { up: false, down: false, left: false, right: false, drift: false, item: false, itemEdge: false }; }
  _ai(k, dt) {
    const inp = this._input0(); if (k.finished && !k.isPlayer) { inp.up = true; }
    const a = k.ai; a.laneT += dt; const lane = clamp(a.lane + Math.sin(a.laneT * 0.35) * 3, -HALF + 2, HALF - 2);
    const look = Math.round((14 + Math.abs(k.speed) * 0.45) * this.td.perUnit); const i = this.td.at(k.idx + look);
    if (this.branch && a.brLap !== k.lap) { a.brLap = k.lap; a.useBranch = rnd() < 0.4; } const lbI = this.branch && a.useBranch ? this._lb(i) : 0;
    tmpV.copy(this.td.p[i]).addScaledVector(this.td.n[i], lbI ? lbI + clamp(lane, -3, 3) * 0.5 : lane).sub(k.pos);
    const desired = Math.atan2(tmpV.x, tmpV.z); const diff = wrapA(desired - k.heading);
    const st = clamp(diff * 2.6, -1, 1); inp.left = st > 0.08; inp.right = st < -0.08; inp.steerAmt = st; inp.up = true;
    // derrape en curvas cerradas
    const ahead = this.td.at(k.idx + Math.round(30 * this.td.perUnit)); const curv = Math.abs(wrapA(this.td.heading(ahead) - this.td.heading(k.idx)));
    if (k.drift === 0 && curv > 0.32 && k.speed > 26 && rnd() < 0.08) inp.drift = true; else if (k.drift !== 0) { a.driftHold += dt; inp.drift = !(a.driftHold > 0.6 && (k.driftStage >= 1 && curv < 0.12 || a.driftHold > 2.6)); if (!inp.drift) a.driftHold = 0; }
    // velocidad con "goma elástica" respecto al jugador
    const gap = k.progress - this.player.progress; k.aiMul = a.skill * (gap > 0.15 ? 0.93 : gap < -0.15 ? 1.07 : 1) * (this.player.finished ? 1 : 1);
    // uso de premios
    if (k.item && k.roulette <= 0) { a.itemT -= dt; if (a.itemT <= 0) { const it = k.item; let use = true;
      if (it === 'hueso' || it === 'estambre') use = this.karts.some(o => o !== k && o.place === k.place - 1 && o.pos.distanceTo(k.pos) < 60) || a.itemT < -5;
      if (['lodo', 'raton', 'falsa', 'pelos'].includes(it)) use = this.karts.some(o => o !== k && o.place === k.place + 1 && o.pos.distanceTo(k.pos) < 30) || a.itemT < -6;
      if (it === 'hielo' || it === 'tinta' || it === 'enjambre') use = k.place > 1 || a.itemT < -4;
      if (it === 'martillo') use = this.karts.some(o => o !== k && o.pos.distanceTo(k.pos) < 10) || a.itemT < -6;
      if (it === 'ladrido') use = this.karts.filter(o => o !== k && o.pos.distanceTo(k.pos) < 24).length >= 2 || a.itemT < -6;
      if (use) { inp.itemEdge = true; a.itemT = 0.4 + rnd() * 1.2; } } }
    if (k.golden > 0 && k.boost < 0.2) inp.itemEdge = true;
    return inp;
  }

  _kartPhysics(k, inp, dt) {
    k.shrink = k.shrink || 0; k.ghost = k.ghost || 0; k.bullet = k.bullet || 0;
    const s = k.stats; let maxS = (37 + s.vel * 3.4) * (1 + Math.min(k.coins, 10) * 0.008) * (k.aiMul || 1); const acc = 17 + s.acc * 4.4; const turnRate = 1.55 + s.man * 0.2;
    // posición en pista
    let hint = k.idx; k.inCut = false; const cut = this.cut; if (cut) { const ax = cut.b.x - cut.a.x, az = cut.b.z - cut.a.z; const t = ((k.pos.x - cut.a.x) * ax + (k.pos.z - cut.a.z) * az) / (ax * ax + az * az); if (t > 0 && t < 1) { const qx = cut.a.x + ax * t - k.pos.x, qz = cut.a.z + az * t - k.pos.z; if (qx * qx + qz * qz < 4.4 * 4.4) { k.inCut = true; hint = this.td.at(cut.i + Math.round(t * cut.m)); if (k.isPlayer && !cut.boosted && t > 0.42 && t < 0.58) { cut.boosted = true; k.boost = Math.max(k.boost, 1.1); audio.sfx('boost'); this.events.push({ type: 'vib', p: 30 }); if (!cut.found) { cut.found = true; this.events.push({ type: 'msg', text: '¡ATAJO SECRETO!' }); } } } } if (!k.inCut && k.isPlayer) cut.boosted = false; }
    const nr = this.td.nearest(k.pos, hint); const prevIdx = k.idx; k.idx = nr.idx; k.lat = nr.lat;
    k.onBranch = false; const br = this.branch; if (br) { const lb = this._lb(nr.idx); if (lb && Math.abs(nr.lat - lb) < br.w / 2 + 1.5 && Math.abs(nr.lat) > HALF - 1) { k.onBranch = true; if ((k._padT || 0) < this.time) for (const pd of br.pads) if (k.pos.distanceToSquared(pd) < 16) { k._padT = this.time + 0.8; k.boost = Math.max(k.boost, 0.9 * s.turbo); if (k.isPlayer) { audio.sfx('boost'); this.events.push({ type: 'vib', p: 25 }); if (!br.found) { br.found = true; this.events.push({ type: 'msg', text: '¡CAMINO ALTERNO!' }); } } } } }
    k.offroad = !this.space && !k.inCut && !k.onBranch && Math.abs(nr.lat) > OFF && k.boost <= 0 && k.y < 0.3;
    if (k.offroad) maxS *= clamp(0.52 + s.off, 0.4, 0.95);
    if (k.slow > 0) { k.slow -= dt; maxS *= 0.55; }
    if (k.boost > 0) { k.boost -= dt; maxS *= 1.38; k.speed = Math.max(k.speed, maxS * 0.9); }
    if (k.shrink > 0) { k.shrink -= dt; maxS *= 0.72; }
    if (k.ghost > 0) k.ghost -= dt;
    if (k.bullet > 0) { k.bullet -= dt; maxS *= 1.7; k.speed = maxS; inp = { ...this._ai(k, dt), itemEdge: false, drift: false }; k.drift = 0; }
    if (k.golden > 0) k.golden -= dt; if (k.shield > 0) k.shield -= dt; if (k.magnet > 0) k.magnet -= dt;
    if (k.frozen > 0) { k.frozen -= dt; k.speed = 0; }
    if (k.star > 0) { k.star -= dt; maxS *= 1.22; if (rnd() < 0.7) this.glowP.emit(k.pos.clone().setY(1 + rnd() * 1.5), new V3((rnd() - 0.5) * 3, 2 + rnd() * 2, (rnd() - 0.5) * 3), 0.5, new THREE.Color().setHSL((this.time * 1.5 + rnd() * 0.2) % 1, 1, 0.6).multiplyScalar(3), 0.16); }
    if (k.ink > 0) { k.ink -= dt; if (!k.isPlayer) maxS *= 0.86; }
    const ctrl = k.spin <= 0 && k.frozen <= 0; let steer = inp.steerAmt ?? ((inp.left ? 1 : 0) - (inp.right ? 1 : 0)); k.steer += (steer - k.steer) * Math.min(1, dt * 10); steer = k.steer;
    if (this.wet && !k.offroad) steer *= 0.84;
    if (k.slide > 0) { k.slide -= dt; steer = Math.sin(this.time * 9 + k.pos.x) * 1.2; }
    if (k.ink > 0 && !k.isPlayer) steer += Math.sin(this.time * 3.1 + k.pos.z) * 0.55;
    if (k.spin > 0) { k.spin -= dt; k.spinAng += dt * 14; k.speed *= 1 - 2.5 * dt; }
    // acelerar / frenar
    if (ctrl) { if (inp.up) k.speed += acc * dt * (1 - clamp(k.speed / maxS, 0, 1) * 0.65); else if (inp.down) k.speed -= (k.speed > 0 ? 38 : 14) * dt; else k.speed *= 1 - 0.9 * dt; }
    if (k.speed > maxS) k.speed -= Math.min(k.speed - maxS, 40 * dt); if (k.speed < -12) k.speed = -12;
    // derrape
    const grounded = k.y <= 0.001;
    if (ctrl && inp.drift && k.drift === 0 && grounded && Math.abs(steer) > 0.2 && k.speed > 16 && !k._driftLatch) { k.drift = Math.sign(steer); k.vy = 4.2; k.driftCharge = 0; k.driftStage = 0; k._driftLatch = true; if (k.isPlayer) audio.sfx('hop'); }
    if (!inp.drift) k._driftLatch = false;
    if (k.drift !== 0) {
      if (!inp.drift || k.speed < 10 || !ctrl) { const b = [0, 0.7, 1.2, 1.8][k.driftStage] * s.turbo; if (b > 0 && ctrl) { if (k.isPlayer) { this.st.turbos++; this.events.push({ type: 'vib', p: 18 + k.driftStage * 12 }); } k.boost = Math.max(k.boost, b); if (k.isPlayer) audio.sfx('boost'); } k.drift = 0; k.driftStage = 0; }
      else { const along = steer * k.drift; k.driftCharge += dt * (0.75 + 0.55 * Math.max(0, along)) * s.derrape; const st = k.driftCharge > 3.0 ? 3 : k.driftCharge > 2.0 ? 2 : k.driftCharge > 1.0 ? 1 : 0; if (st !== k.driftStage) { k.driftStage = st; if (k.isPlayer) audio.sfx('spark', st); } steer = k.drift * (1 + 0.45 * along) * 0.95; }
    }
    // giro
    const spd = Math.abs(k.speed); const tf = clamp(spd / 12, 0, 1) * (1 - 0.22 * clamp((spd - 30) / 25, 0, 1));
    if (ctrl || k.slide > 0) k.heading += steer * turnRate * tf * Math.sign(k.speed || 1) * dt * (k.drift ? 1.08 : 1);
    // mover
    fwd(k.heading, tmpV); const side = new V3(tmpV.z, 0, -tmpV.x);
    k.pos.addScaledVector(tmpV, k.speed * dt); if (k.drift) k.pos.addScaledVector(side, -k.drift * spd * 0.1 * dt);
    // suelo, rampas, planeo y vacío
    const N0 = this.td.N; const nrG = this.td.nearest(k.pos, k.idx); const uG = nrG.idx / N0; const gap = this.gaps.some(([a, b]) => uG > a && uG < b);
    const voidBelow = gap;
    for (const rp of this.rampIdx) { const span = (rp.i1 - rp.i0 + N0) % N0; const d = (nrG.idx - rp.i0 + N0) % N0; const dPrev = (prevIdx - rp.i0 + N0) % N0;
      if (Math.abs(nrG.lat) < HALF - 0.3 && k.vy <= 0.5) { if (d <= span && k.y <= rp.h + 0.2) k.y = Math.max(k.y, rp.h * d / span); if (dPrev <= span && d > span && d < span + 40 && k.y > rp.h * 0.6) { k.vy = rp.glide ? 9 : 8.5; k.air = true; k.gliding = rp.glide; k.trick = 0; if (!rp.glide) { k.boost = Math.max(k.boost, 0.6 * s.turbo); } if (k.isPlayer) { audio.sfx(rp.glide ? 'glide' : 'boost'); if (rp.glide) this.events.push({ type: 'msg', text: '¡A PLANEAR!' }); } } } }
    if (k.air && !k.gliding && k.trick === 0 && inp.drift && !k._trickLatch && k.vy < 7.5) { k.trick = 0.5; k._trickLatch = true; if (k.isPlayer) audio.sfx('hop'); }
    if (!inp.drift) k._trickLatch = false;
    if (k.trick > 0) k.trick = Math.max(0.001, k.trick - dt);
    const wasAir = k.y > 0.05; const grav = k.gliding ? 4.2 : 22; k.vy -= grav * dt; if (k.gliding) k.vy = Math.max(k.vy, -3.2);
    k.y += k.vy * dt;
    if (!voidBelow && k.y <= 0) { k.y = 0; if (wasAir || k.air) { k.squash = 0.2; if (k.trick > 0 && k.trick < 0.5) { if (k.isPlayer) this.st.tricks++; k.boost = Math.max(k.boost, 0.8 * s.turbo); if (k.isPlayer) audio.sfx('boost'); } k.trick = 0; } k.vy = 0; k.air = false; k.gliding = false; k.lastGood = nrG.idx; }
    else if (voidBelow && k.y < 0 && !k.air) k.air = true;
    if (k.y < -22) this._respawn(k);
    // muros
    const nr2 = this.td.nearest(k.pos, k.idx); const wallAt = this.space ? HALF + 0.3 : WALL; if (!k.inCut && !(this.branch && this._lb(nr2.idx) && Math.abs(nr2.lat - this._lb(nr2.idx)) < this.branch.w / 2 + 4) && Math.abs(nr2.lat) > wallAt && !(this.space && k.y > 3)) { const n = this.td.n[nr2.idx]; k.pos.addScaledVector(n, (Math.sign(nr2.lat) * wallAt - nr2.lat)); k.speed *= 0.55; const th = this.td.heading(nr2.idx); k.heading += wrapA(th - k.heading) * 0.35; if (k.isPlayer && k.wallT <= 0) { audio.sfx('bump'); k.wallT = 0.4; this.shake = 0.25; if (this.space) for (let i = 0; i < 10; i++) this.glowS.emit(k.pos.clone().addScaledVector(n, Math.sign(nr2.lat) * 1.2).setY(0.8), new V3((rnd() - 0.5) * 4, rnd() * 4, (rnd() - 0.5) * 4), 0.4, new THREE.Color(1, 2.5, 4), 0.4); } }
    if (k.wallT > 0) k.wallT -= dt;
    // pads de turbo
    for (const p of this.pads) if (Math.abs(p.pos.x - k.pos.x) < 2.6 && Math.abs(p.pos.z - k.pos.z) < 2.6) { if (k.boost < 0.5) { k.boost = 1.0 * s.turbo; if (k.isPlayer) audio.sfx('boost'); } }
    // usar premio
    if (ctrl && inp.itemEdge) this._useItem(k);
    if (k.roulette > 0) { k.roulette -= dt; if (k.isPlayer && Math.floor(k.roulette * 14) !== Math.floor((k.roulette + dt) * 14)) audio.sfx('tick'); if (k.roulette <= 0 && k.isPlayer) { audio.sfx('got'); this._say('got'); this.events.push({ type: 'item', item: k.item }); } }
    // vueltas
    const N = this.td.N; if (k.idx > N * 0.45 && k.idx < N * 0.55) k.passedHalf = true;
    if (prevIdx > N * 0.9 && k.idx < N * 0.1 && k.passedHalf) { k.lap++; k.passedHalf = false; if (k.isPlayer && k.lap > 1) { const tt = this.time - this.raceStart; this.lapTimes.push(tt - this.lapTimes.reduce((a, b) => a + b, 0)); if (this.tt) this.events.push({ type: 'split', lap: k.lap - 1, t: this.lapTimes[this.lapTimes.length - 1] }); } if (k.lap > LAPS && !k.finished) this._finish(k); else if (k.isPlayer && k.lap > 1) { if (k.lap === LAPS) { audio.sfx('final'); audio.setTempo(1.08); this.events.push({ type: 'msg', text: '¡ÚLTIMA VUELTA!' }); } else { audio.sfx('lap'); this.events.push({ type: 'msg', text: `VUELTA ${k.lap}/${LAPS}` }); } } }
    if (prevIdx < N * 0.1 && k.idx > N * 0.9 && k.lap > 0) { /* reversa sobre la meta */ k.passedHalf = true; }
    k.progress = k.lap + k.idx / N;
  }
  _respawn(k) {
    const N = this.td.N; let i = this.td.at(k.lastGood - Math.round(8 * this.td.perUnit)); while (this.gaps.some(([a, b]) => i / N > a - 0.005 && i / N < b + 0.005)) i = this.td.at(i - 10);
    k.pos.copy(this.td.p[i]); k.heading = this.td.heading(i); k.idx = i; k.y = 5; k.vy = 0; k.speed = 0; k.air = true; k.gliding = false; k.drift = 0; k.boost = 0; k.frozen = 1.1; k.trick = 0;
    if (k.isPlayer) { this.shake = 0.4; audio.sfx('hit'); this.events.push({ type: 'msg', text: '¡CAÍSTE!' }); }
  }
  _finish(k) {
    k.finished = true; k.finT = this.time; k.finishTime = this.time - this.raceStart;
    if (k.isPlayer) { this.state = 'finished'; this.finishT = 0; audio.stopEngine(); audio.setTempo(1); audio.sfx('finish'); this.events.push({ type: 'finish', place: k.place }); this.events.push({ type: 'vib', p: [80, 60, 160] }); if (k.place === 1) { this.slowT = 1.1; this._say('win'); } for (let i = 0; i < 70; i++) this.solidP.emit(k.pos.clone().setY(4 + rnd() * 3), new V3((rnd() - 0.5) * 16, 6 + rnd() * 10, (rnd() - 0.5) * 16), 2.2, new THREE.Color().setHSL(rnd(), 1, 0.55), 0.28, 9); }
  }
  _ranking() {
    const order = [...this.karts].sort((a, b) => (a.finished && b.finished) ? a.finishTime - b.finishTime : a.finished ? -1 : b.finished ? 1 : b.progress - a.progress);
    order.forEach((k, i) => { k.place = i + 1; }); this.order = order;
    const P = this.player; if (this.state === 'race' && P.place === 1 && this._lastPl > 1 && this.time - this.raceStart > 6) this._say('first'); this._lastPl = P.place;
  }
  _say(kind) { if ((this._sayT || 0) > this.time) return; this._sayT = this.time + (kind === 'hit' ? 1.2 : 3); const L = { attack: ['¡Toma esto!', '¡Ahí te va!', '¡Sorpresa!', '¡Cuidado adelante!', '¡Directo al blanco!'], hit: ['¡Auch!', '¡Oye, eso dolió!', '¡Me las pagarás!', '¡Uy, no!'], first: ['¡Voy primero!', '¡Nadie me alcanza!', '¡A comer polvo!'], win: ['¡Soy el mejor!', '¡Ganamos!', '¡Victoria!'], got: ['¡Oh!'] }[kind] || ['!']; this.events.push({ type: 'say', kind, text: L[(rnd() * L.length) | 0] }); }
  // ---------- clima ----------
  _initWeather() {
    const th = this.world.th; let h = 2166136261; for (const ch of this.trackDef.id + 'clima') h = Math.imul(h ^ ch.charCodeAt(0), 16777619); h ^= h >>> 13; h = Math.imul(h, 2246822507); h ^= h >>> 16; const r = (h >>> 0) / 4294967296; let w = null;
    if (this.space || th.lava || th.night && r > 0.5) w = null; else if (th.snow) w = r < 0.45 ? 'ventisca' : null; else if (th.ocean) w = r < 0.3 ? 'arena' : r < 0.5 ? 'lluvia' : null; else w = r < 0.32 ? 'lluvia' : r < 0.47 ? 'niebla' : null;
    this.weather = w; if (!w) return; const sc = this.scene; const f = sc.fog; const tint = { lluvia: 0x8a96a6, niebla: 0xc9d1da, arena: 0xd9b27a, ventisca: 0xe6eef7 }[w]; const dens = { lluvia: 0.55, niebla: 0.32, arena: 0.45, ventisca: 0.42 }[w];
    if (f) { f.color.lerp(new THREE.Color(tint), w === 'lluvia' ? 0.6 : 0.75); if (f.isFog) { f.near *= dens; f.far *= dens; } else if (f.isFogExp2) f.density /= dens; }
    if (this.world.light && w !== 'arena') this.world.light.intensity *= w === 'lluvia' ? 0.45 : 0.6;
    if (w === 'lluvia') { this.wet = true; const n = MOBILE ? 700 : 1800; const g = new THREE.BufferGeometry(); const pos = new Float32Array(n * 6); this._rain = { n, pos, off: [] }; for (let i = 0; i < n; i++) this._rain.off.push([(rnd() - 0.5) * 90, rnd() * 40, (rnd() - 0.5) * 90]); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); const m = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0xb8c8dc, transparent: true, opacity: 0.5, depthWrite: false })); m.frustumCulled = false; sc.add(m); this._rain.m = m;
      sc.traverse(o => { if (o.isMesh && o.material && o.material.name === 'road') { o.material.roughness = Math.min(o.material.roughness, 0.25); } }); }
    if (w === 'arena' || w === 'ventisca') { const n = MOBILE ? 500 : 1400; const g = new THREE.BufferGeometry(); const pos = new Float32Array(n * 3); this._dust = { n, pos, off: [] }; for (let i = 0; i < n; i++) this._dust.off.push([(rnd() - 0.5) * 90, rnd() * 20, (rnd() - 0.5) * 90]); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); const dot = canvasTexLocal(32, 32, (g2) => { const gr = g2.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.5, 'rgba(255,255,255,.7)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g2.fillStyle = gr; g2.fillRect(0, 0, 32, 32); }); const m = new THREE.Points(g, new THREE.PointsMaterial({ color: w === 'arena' ? 0xe8c48a : 0xffffff, size: w === 'arena' ? 0.22 : 0.35, map: dot, transparent: true, opacity: 0.85, depthWrite: false })); m.frustumCulled = false; sc.add(m); this._dust.m = m; }
  }
  _weatherFx(dt) {
    const c = this.camera.position, T = this.time;
    if (this._rain) { const R = this._rain, p = R.pos; for (let i = 0; i < R.n; i++) { const o = R.off[i]; o[1] -= dt * 55; if (o[1] < -2) o[1] += 40; const x = ((o[0] + 45 - c.x * 0) % 90), j = i * 6; const px = c.x + o[0], py = c.y - 8 + o[1], pz = c.z + o[2]; p[j] = px; p[j + 1] = py; p[j + 2] = pz; p[j + 3] = px + 0.25; p[j + 4] = py + 1.6; p[j + 5] = pz; } R.m.geometry.attributes.position.needsUpdate = true;
      for (const k of this.karts) if (k.speed > 20 && k.y < 0.1 && !k.offroad && rnd() < 0.5 && k.pos.distanceToSquared(c) < 3600) { const f = fwd(k.heading); this.smoke.emit(k.pos.clone().addScaledVector(f, -1.6).setY(0.3), new V3(-f.x * 4 + (rnd() - 0.5) * 3, 2 + rnd() * 2, -f.z * 4 + (rnd() - 0.5) * 3), 0.45, new THREE.Color(0.8, 0.85, 0.92), 0.7); }
      if (rnd() < dt * 0.06 && this.state === 'race') { this.events.push({ type: 'flash' }); setTimeout(() => audio.sfx('boom'), 600); } }
    if (this._dust) { const D = this._dust, p = D.pos, wind = this.weather === 'arena' ? 22 : 9; for (let i = 0; i < D.n; i++) { const o = D.off[i]; o[0] += dt * wind; o[1] -= dt * (this.weather === 'arena' ? 1 : 4); o[2] += Math.sin(T + i) * dt * 2; if (o[0] > 45) o[0] -= 90; if (o[1] < -1) o[1] += 20; p[i * 3] = c.x + o[0]; p[i * 3 + 1] = c.y - 6 + o[1]; p[i * 3 + 2] = c.z + o[2]; } D.m.geometry.attributes.position.needsUpdate = true; }
  }
  // ---------- pista vitrina (Valle Verde): cascada, río, molinos y aves ----------
  // ---------- escenografía viva por tema: molinos, cascadas, faros, telesillas, reflectores, volcanes ----------
  _scenery() {
    if (this.space) return; const td = this.td, W = this.world, N = td.N; const th = this.trackDef.theme || 'park'; const H = (x, z) => W.hAt(x, z, W.dist(x, z));
    let h = 2166136261; for (const ch of this.trackDef.id + 'esc') h = Math.imul(h ^ ch.charCodeAt(0), 16777619); const R = () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h ^= h >>> 13; return (h >>> 0) / 4294967296; };
    const at = (u, lat) => { const i = td.at(Math.round(((u % 1) + 1) % 1 * N)); const p = td.p[i].clone().addScaledVector(td.n[i], lat); p.y = H(p.x, p.z); return { p, i }; };
    const busy = (p, r) => { if (this.cut) { const a = this.cut.a, b = this.cut.b; const d = b.clone().sub(a); const t = clamp(p.clone().sub(a).dot(d) / d.lengthSq(), 0, 1); if (a.clone().addScaledVector(d, t).distanceTo(p) < r + 6) return true; } if (this.branch) for (let k = 0; k <= this.branch.m; k += 6) { const i = td.at(this.branch.i0 + k); if (td.p[i].clone().addScaledVector(td.n[i], this._lb(i)).distanceTo(p) < r + 8) return true; } if (this.canyon) { for (let i = this.canyon.ia; i <= this.canyon.ib; i += 4) if (td.p[td.at(i)].distanceTo(p) < r + 60) return true; } let mn = 1e9; for (let q = 0; q < N; q += 3) mn = Math.min(mn, td.p[q].distanceTo(p)); return mn < r + HALF + 4; };
    const V = { mills: [], birds: [], spin: [], beams: [], boats: [], chairs: [], fw: 0, volc: null, falls: [] }; this.vitrina = V; this.scenG = new THREE.Group(); this.scene.add(this.scenG);
    const green = ['park', 'autumn', 'twilight', 'rainbow'].includes(th);
    if (green || this.trackDef.id === 'parque') { this._windmills(2 + (R() * 3 | 0), R, at, busy); this._waterfall(R, at, busy, false); this._birds(2, 0x2a2a35, R); }
    if (th === 'beach') { this._lighthouse(R, at, busy); this._boats(R); this._birds(2, 0xf4f4f4, R); }
    if (th === 'snow') { this._skiLift(R, at, busy); this._waterfall(R, at, busy, true); }
    if (th === 'night' || th === 'twilight') { this._searchlights(R, at); V.fw = 1; }
    if (th === 'volcano' || th === 'inferno') this._volcano(R, at);
    // lo animado no se fusiona; lo demás se junta en pocas mallas (menos trabajo para el celular)
    const keep = (o) => o && o.traverse(m => { m.userData.keep = true; }); V.mills.forEach(keep); V.spin.forEach(x => keep(x.o)); V.beams.forEach(x => keep(x.o)); V.chairs.forEach(x => keep(x.ch)); V.birds.forEach(x => keep(x.m)); V.boats.forEach(x => keep(x.g)); V.falls.forEach(f => keep(f.rip));
    mergeStatic(this.scenG);
  }
  _sadd(...o) { this.scenG.add(...o); }
  _windmills(n, R, at, busy) { const V = this.vitrina; const millM = new THREE.MeshStandardMaterial({ color: 0xf4efe6, roughness: 0.6 }), roofM = new THREE.MeshStandardMaterial({ color: 0xc8322a, roughness: 0.5 }), bladeM = new THREE.MeshStandardMaterial({ color: 0xfff8ee, roughness: 0.7, side: THREE.DoubleSide }), winM = new THREE.MeshStandardMaterial({ color: 0x3a6a9a, roughness: 0.2, metalness: 0.4 });
    for (let k = 0, tries = 0; k < n && tries < 20; tries++) { const { p, i } = at(R(), (R() < 0.5 ? -1 : 1) * (65 + R() * 40)); if (busy(p, 8)) continue; k++; p.y -= 0.8; const g = new THREE.Group(); g.position.copy(p);
      const tower = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 3.6, 16, 18), millM); tower.position.y = 8; g.add(tower); const roof = new THREE.Mesh(new THREE.ConeGeometry(3.0, 4.5, 18), roofM); roof.position.y = 18.2; g.add(roof);
      for (let w = 0; w < 3; w++) { const win = new THREE.Mesh(new THREE.PlaneGeometry(1, 1.4), winM); win.position.set(0, 5 + w * 4, 3.4 - w * 0.4); g.add(win); }
      const hub = new THREE.Group(); hub.position.set(0, 15.5, 3.3); g.add(hub); for (let b = 0; b < 4; b++) { const arm = new THREE.Group(); arm.rotation.z = b * Math.PI / 2; const bl = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 9), bladeM); bl.position.set(0.8, 5, 0); arm.add(bl); const bar = new THREE.Mesh(new THREE.BoxGeometry(0.25, 10, 0.25), roofM); bar.position.y = 5; arm.add(bar); hub.add(arm); }
      g.lookAt(this.td.p[i].x, p.y, this.td.p[i].z); g.traverse(o => { if (o.isMesh) o.castShadow = true; }); this._sadd(g); V.mills.push(hub); } }
  _waterfall(R, at, busy, ice) { const V = this.vitrina, td = this.td; let lake, iw, side; for (let t = 0; t < 14; t++) { side = R() < 0.5 ? -1 : 1; const r = at(0.12 + R() * 0.76, side * (HALF + 32)); if (!busy(r.p, 18)) { lake = r.p; iw = r.i; break; } } if (!lake) return; lake.y = 0;
    const cliff = lake.clone().addScaledVector(td.n[iw], side * 17);
    this._terrainEdit((x, y, z) => { const d = Math.hypot(x - lake.x, z - lake.z); if (d > 30) return null; const f = d < 17 ? 1 : 1 - (d - 17) / 13; return { y: y * (1 - f) + -2.2 * f, c: d < 19 ? (ice ? [0.8, 0.86, 0.95] : [0.55, 0.5, 0.42]) : null }; });
    this._clearArea((x, z) => { if (Math.hypot(x - lake.x, z - lake.z) < 22 || Math.hypot(x - cliff.x, z - cliff.z) < 15) return true; const P2 = new V3(x, 0, z); const nr = td.nearest(P2); return nr.lat * side > HALF + 1 && Math.abs(nr.lat) < HALF + 34 && Math.abs(nr.idx - iw) < 18 * td.perUnit; });
    const rockM = new THREE.MeshStandardMaterial({ color: ice ? 0x9aa8bc : 0x8a8478, roughness: 0.95, flatShading: true }), topM = new THREE.MeshStandardMaterial({ color: ice ? 0xf4f8ff : 0x4f8a3a, roughness: 1, flatShading: true });
    const tang = td.t[iw]; const rg = new THREE.IcosahedronGeometry(1, 1); for (let k = 0; k < 30; k++) { const a = (k / 30 - 0.5) * 2.6; const rr = 10 + R() * 4; const base = cliff.clone().addScaledVector(tang, Math.sin(a) * rr).addScaledVector(td.n[iw], side * (Math.cos(a) * 6 - 1)); const tall = 13 + R() * 6 - Math.abs(a) * 3;
      for (let l = 0; l < 4; l++) { const rk = new THREE.Mesh(rg, l === 3 ? topM : rockM); const sz = 3.2 + R() * 2; rk.scale.set(sz * 1.3, sz * (l === 3 ? 0.6 : 1.1), sz * 1.2); rk.position.copy(base).setY(-1 + l * tall / 3.4); rk.rotation.set(R() * 3, R() * 3, 0); rk.castShadow = true; this._sadd(rk); } }
    const fallTex = canvasTexLocal(128, 256, (g) => { const gr = g.createLinearGradient(0, 0, 128, 0); gr.addColorStop(0, 'rgba(180,225,255,0)'); gr.addColorStop(0.15, ice ? 'rgba(220,240,255,.95)' : 'rgba(200,235,255,.9)'); gr.addColorStop(0.85, ice ? 'rgba(220,240,255,.95)' : 'rgba(200,235,255,.9)'); gr.addColorStop(1, 'rgba(180,225,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 256); for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(255,255,255,${0.3 + Math.random() * 0.6})`; g.fillRect(10 + Math.random() * 108, Math.random() * 256, 2 + Math.random() * 3, 14 + Math.random() * 30); } });
    fallTex.wrapT = THREE.RepeatWrapping; const fall = new THREE.Mesh(new THREE.PlaneGeometry(9, 17, 1, 8), new THREE.MeshBasicMaterial({ map: fallTex, transparent: true, depthWrite: false, side: THREE.DoubleSide, color: new THREE.Color(1.3, 1.4, 1.5) })); const fp = cliff.clone().addScaledVector(td.n[iw], -side * 4.2); fall.position.copy(fp).setY(7.2); fall.lookAt(lake.x, 7.2, lake.z); this._sadd(fall);
    const lakeM = new THREE.Mesh(new THREE.CircleGeometry(15, 48), ice ? new THREE.MeshPhysicalMaterial({ color: 0xbfe6ff, roughness: 0.05, clearcoat: 1, transparent: true, opacity: 0.9 }) : waterMaterial({ color: 0x1a6fae, opacity: 0.97, sky: 0xb8e2f8, scale: 2.2, ring: 15 })); lakeM.rotation.x = -Math.PI / 2; lakeM.position.copy(lake).setY(-0.4); this._sadd(lakeM);
    const rip = new THREE.Mesh(new THREE.RingGeometry(1.5, 2.2, 40), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5, depthWrite: false })); rip.rotation.x = -Math.PI / 2; rip.position.copy(fp).setY(-0.3); this._sadd(rip);
    V.falls.push({ tex: fallTex, base: fp.clone().setY(0.3), rip, ice }); }
  _birds(flocks, col, R) { const V = this.vitrina, td = this.td; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.4, -1.1, 0.1, -0.2, 0, 0, -0.3, 0, 0, 0.4, 1.1, 0.1, -0.2, 0, 0, -0.3], 3)); const m = new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide });
    for (let f = 0; f < flocks; f++) { const c = td.p[td.at(Math.round(R() * td.N))].clone(); for (let b = 0; b < 7; b++) { const mm = new THREE.Mesh(g, m); this._sadd(mm); V.birds.push({ m: mm, c, r: 40 + f * 15, off: new V3(((b % 2) * 2 - 1) * Math.ceil(b / 2) * 2.2, Math.random(), -Math.ceil(b / 2) * 2.4), sp: 0.12 + f * 0.04, ph: R() * 6, y: 28 + f * 6 }); } } }
  _lighthouse(R, at, busy) { const V = this.vitrina; for (let t = 0; t < 12; t++) { const { p, i } = at(R(), (R() < 0.5 ? -1 : 1) * (55 + R() * 30)); if (busy(p, 8)) continue; const g = new THREE.Group(); g.position.copy(p).setY(Math.max(p.y, 0) - 0.5);
      for (let k = 0; k < 6; k++) { const seg = new THREE.Mesh(new THREE.CylinderGeometry(2.6 - k * 0.22, 2.8 - k * 0.22, 3.2, 20), new THREE.MeshStandardMaterial({ color: k % 2 ? 0xffffff : 0xd7261e, roughness: 0.5 })); seg.position.y = 1.6 + k * 3.2; seg.castShadow = true; g.add(seg); }
      const lamp = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 2, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 3.6, 2.4), toneMapped: false })); lamp.position.y = 20.2; g.add(lamp); const cap = new THREE.Mesh(new THREE.ConeGeometry(2.2, 2, 16), new THREE.MeshStandardMaterial({ color: 0x2a2a35, metalness: 0.6, roughness: 0.4 })); cap.position.y = 22.2; g.add(cap);
      const beam = new THREE.Group(); beam.position.y = 20.2; const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 7, 60, 20, 1, true), new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 0.95, 0.75), transparent: true, opacity: 0.12, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })); cone.rotation.z = Math.PI / 2; cone.position.x = 30; beam.add(cone); g.add(beam); this._sadd(g); V.spin.push({ o: beam, sp: 0.8 }); return; } }
  _boats(R) { const V = this.vitrina; for (let b = 0; b < 3; b++) { const g = new THREE.Group(); const hull = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 1.4, 6, 12, 1), new THREE.MeshStandardMaterial({ color: [0xffffff, 0xd7261e, 0x2f8cff][b], roughness: 0.5 })); hull.rotation.x = Math.PI / 2; hull.scale.set(1, 1, 0.5); hull.position.y = 0.5; g.add(hull);
      const sail = new THREE.Mesh(new THREE.ConeGeometry(2.2, 7, 3), new THREE.MeshStandardMaterial({ color: 0xfff8ee, roughness: 0.7 })); sail.scale.z = 0.12; sail.position.set(0, 4.6, 0); g.add(sail); let pos = null; for (let t = 0; t < 40 && !pos; t++) { const a = R() * Math.PI * 2, r = 250 + R() * 450; const x = Math.cos(a) * r, z = Math.sin(a) * r; if (this.world.hAt(x, z, this.world.dist(x, z)) < -2.5) pos = new V3(x, 0, z); } if (!pos) continue; g.position.copy(pos); this._sadd(g); const a2 = R() * Math.PI * 2; V.boats.push({ g, dir: new V3(Math.cos(a2), 0, Math.sin(a2)), sp: 4 + R() * 3, ph: R() * 6 }); } }
  _skiLift(R, at, busy) { const V = this.vitrina; for (let t = 0; t < 12; t++) { const side = R() < 0.5 ? -1 : 1; const a = at(R(), side * 45), b = at(0, 0); const u0 = R(); const A = at(u0, side * 45), B = at(u0 + 0.02, side * 150); if (busy(A.p, 6)) continue; const p0 = A.p.clone(), p1 = B.p.clone(); p1.y = Math.max(p1.y, p0.y + 25);
      const towM = new THREE.MeshStandardMaterial({ color: 0x5a6070, metalness: 0.7, roughness: 0.4 }); const n = 6; const tops = [];
      for (let k = 0; k <= n; k++) { const q = p0.clone().lerp(p1, k / n); const gh = this.world.hAt(q.x, q.z, this.world.dist(q.x, q.z)); const top = q.clone().setY(Math.max(gh, 0) + 9 + (p1.y - p0.y) * 0 ); top.y = Math.max(gh, 0) + 9; const tw = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.5, top.y - gh, 8), towM); tw.position.set(q.x, (top.y + gh) / 2, q.z); tw.castShadow = true; this._sadd(tw); const arm = new THREE.Mesh(new THREE.BoxGeometry(4, 0.3, 0.3), towM); arm.position.copy(top); arm.lookAt(p1.x, top.y, p1.z); arm.rotateY(Math.PI / 2); this._sadd(arm); tops.push(top); }
      const cab = new THREE.MeshBasicMaterial({ color: 0x222222 }); for (let k = 0; k < n; k++) { const a1 = tops[k], a2 = tops[k + 1]; const d = a2.clone().sub(a1); const cb = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, d.length(), 4), cab); cb.position.copy(a1).addScaledVector(d, 0.5); cb.quaternion.setFromUnitVectors(new V3(0, 1, 0), d.normalize()); this._sadd(cb); }
      const chM = new THREE.MeshStandardMaterial({ color: 0xd7261e, roughness: 0.5 }); for (let c = 0; c < 10; c++) { const ch = new THREE.Group(); const seat = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.25, 0.9), chM); seat.position.y = -2.2; ch.add(seat); const back = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1, 0.15), chM); back.position.set(0, -1.7, -0.4); ch.add(back); const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.1, 4), cab); rod.position.y = -1.05; ch.add(rod); this._sadd(ch); V.chairs.push({ ch, tops, t: c / 10 }); } return; } }
  _searchlights(R, at) { const V = this.vitrina; for (let k = 0; k < 4; k++) { const { p } = at(k / 4 + R() * 0.1, (k % 2 ? 1 : -1) * (HALF + 14)); const g = new THREE.Group(); g.position.copy(p).setY(Math.max(p.y, 0)); const base = new THREE.Mesh(new THREE.CylinderGeometry(1, 1.3, 1.4, 14), new THREE.MeshStandardMaterial({ color: 0x3a3d46, metalness: 0.8, roughness: 0.3 })); base.position.y = 0.7; g.add(base);
      const beam = new THREE.Group(); beam.position.y = 1.6; const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 6, 90, 16, 1, true), new THREE.MeshBasicMaterial({ color: new THREE.Color().setHSL(k * 0.22, 0.7, 0.7), transparent: true, opacity: 0.13, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })); cone.position.y = 45; beam.add(cone); g.add(beam); this._sadd(g); V.beams.push({ o: beam, ph: R() * 6 }); } }
  _volcano(R, at) { const V = this.vitrina; const { p } = at(R(), (R() < 0.5 ? -1 : 1) * 260); p.y = Math.max(p.y, 0) - 6; const g = new THREE.Group(); g.position.copy(p);
    const cone = new THREE.Mesh(new THREE.CylinderGeometry(14, 80, 70, 24, 6, true), new THREE.MeshStandardMaterial({ color: 0x2a1e1a, roughness: 1, flatShading: true })); cone.position.y = 35; const pa = cone.geometry.attributes.position; for (let i = 0; i < pa.count; i++) { const k = 1 + (Math.random() - 0.5) * 0.12; pa.setX(i, pa.getX(i) * k); pa.setZ(i, pa.getZ(i) * k); } cone.geometry.computeVertexNormals(); g.add(cone);
    const crater = new THREE.Mesh(new THREE.CircleGeometry(13, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 1.4, 0.2), toneMapped: false })); crater.rotation.x = -Math.PI / 2; crater.position.y = 69; g.add(crater);
    for (let k = 0; k < 5; k++) { const fl = new THREE.Mesh(new THREE.BoxGeometry(2.2, 40, 1.2), new THREE.MeshBasicMaterial({ color: new THREE.Color(3.5, 0.9, 0.15), toneMapped: false })); const a = k / 5 * Math.PI * 2 + R(); fl.position.set(Math.cos(a) * 30, 40, Math.sin(a) * 30); fl.rotation.set(Math.sin(a) * 0.55, 0, -Math.cos(a) * 0.55); g.add(fl); }
    this._sadd(g); V.volc = { top: p.clone().setY(p.y + 70) }; }
  _sceneryFx(dt) { const V = this.vitrina, T = this.time, P = this.player.pos;
    for (const h of V.mills) h.rotation.z += dt * 0.9; for (const s of V.spin) s.o.rotation.y += dt * s.sp;
    for (const f of V.falls) { f.tex.offset.y -= dt * (f.ice ? 0.35 : 1.6); const q = (T * 0.8) % 1; f.rip.scale.setScalar(1 + q * 3); f.rip.material.opacity = 0.55 * (1 - q); if (!f.ice && rnd() < 0.6 && P.distanceToSquared(f.base) < 160 * 160) this.smoke.emit(f.base.clone().add(new V3((rnd() - 0.5) * 7, 0, (rnd() - 0.5) * 3)), new V3((rnd() - 0.5) * 3, 2 + rnd() * 2, (rnd() - 0.5) * 3), 1.4, new THREE.Color(0.95, 0.98, 1), 2.2, { grow: 2.5, alpha: 0.35, drag: 1 }); }
    for (const b of V.birds) { const a = T * b.sp; const dir = new V3(Math.cos(a + Math.PI / 2), 0, -Math.sin(a + Math.PI / 2)); const base = b.c.clone().add(new V3(Math.cos(a) * b.r, b.y + Math.sin(T * 0.7) * 2, Math.sin(a) * -b.r)); const sd = new V3(dir.z, 0, -dir.x); b.m.position.copy(base).addScaledVector(sd, b.off.x).addScaledVector(dir, b.off.z).setY(base.y + b.off.y); b.m.rotation.y = Math.atan2(dir.x, dir.z); b.m.scale.set(1, 1 + Math.sin(T * 9 + b.ph) * 0.9, 1); }
    for (const bt of V.boats) { const nx = bt.g.position.x + bt.dir.x * bt.sp * dt * 4, nz = bt.g.position.z + bt.dir.z * bt.sp * dt * 4; if (this.world.hAt(nx, nz, this.world.dist(nx, nz)) > -1.5) bt.dir.multiplyScalar(-1); else { bt.g.position.x += bt.dir.x * bt.sp * dt; bt.g.position.z += bt.dir.z * bt.sp * dt; } bt.g.position.y = -0.2 + Math.sin(T * 1.5 + bt.ph) * 0.25; bt.g.rotation.y = Math.atan2(bt.dir.x, bt.dir.z); bt.g.rotation.z = Math.sin(T * 1.2 + bt.ph) * 0.06; }
    for (const c of V.chairs) { c.t = (c.t + dt * 0.02) % 1; const n = c.tops.length - 1; const f = c.t * n; const k = Math.min(n - 1, Math.floor(f)); c.ch.position.copy(c.tops[k]).lerp(c.tops[k + 1], f - k); c.ch.rotation.z = Math.sin(T * 1.3 + c.t * 20) * 0.05; }
    for (const b of V.beams) { b.o.rotation.z = Math.sin(T * 0.5 + b.ph) * 0.6; b.o.rotation.x = Math.cos(T * 0.37 + b.ph) * 0.4; }
    if (V.fw && this.state !== 'intro' && rnd() < dt * 0.5) { const p = P.clone().add(new V3((rnd() - 0.5) * 120, 40 + rnd() * 25, (rnd() - 0.5) * 120)); const col = new THREE.Color().setHSL(rnd(), 1, 0.6).multiplyScalar(4); for (let i = 0; i < 50; i++) { const v = new V3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize().multiplyScalar(12 + rnd() * 4); this.glowS.emit(p, v, 1.4, col, 0.8, { grav: 4, drag: 1.1 }); } }
    if (V.volc && rnd() < dt * 3) { const p = V.volc.top.clone().add(new V3((rnd() - 0.5) * 10, 0, (rnd() - 0.5) * 10)); this.smoke.emit(p, new V3((rnd() - 0.5) * 6, 14 + rnd() * 8, (rnd() - 0.5) * 6), 6, new THREE.Color(0.22, 0.18, 0.18), 30, { grow: 2, alpha: 0.6, drag: 0.3 }); if (rnd() < 0.3) this.glowS.emit(p, new V3((rnd() - 0.5) * 30, 25 + rnd() * 15, (rnd() - 0.5) * 30), 3, new THREE.Color(5, 1.5, 0.2), 4, { grav: 14 }); }
  }
  // ---------- podio 3D de resultados ----------
  showPodium() {
    if (this.podium || this.space || this.net) return; const td = this.td, i0 = td.at(Math.round(-30 * td.perUnit)); const sd = 1; const c = td.p[i0].clone().addScaledVector(td.n[i0], sd * (HALF + 20)); c.y = 0;
    this._terrainEdit((x, y, z) => { const d = Math.hypot(x - c.x, z - c.z); if (d > 26) return null; const f = d < 16 ? 1 : 1 - (d - 16) / 10; return { y: y * (1 - f) + -0.1 * f }; });
    this._clearArea((x, z) => (x - c.x) ** 2 + (z - c.z) ** 2 < 15 * 15 && Math.abs(td.nearest(new V3(x, 0, z)).lat) > HALF + 1);
    const g = new THREE.Group(); g.position.copy(c); const face = Math.atan2(-td.n[i0].x * sd, -td.n[i0].z * sd); g.rotation.y = face; this.scene.add(g);
    const stage = new THREE.Mesh(new THREE.CylinderGeometry(9.5, 10, 0.4, 48), new THREE.MeshStandardMaterial({ color: 0x2a1650, roughness: 0.4, metalness: 0.3 })); stage.position.y = 0.2; stage.receiveShadow = true; g.add(stage);
    const ringM = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 0.8, 3), toneMapped: false }); const ring = new THREE.Mesh(new THREE.TorusGeometry(9.7, 0.12, 8, 80), ringM); ring.rotation.x = Math.PI / 2; ring.position.y = 0.42; g.add(ring);
    const spots = [[0, 2.4, 0xffc94a, 1], [-4.2, 1.6, 0xd8dde8, 2], [4.2, 1.0, 0xd08a4a, 3]]; const top = this.order.slice(0, 3); const P = { c: c.clone(), ang: face, t: 0, karts: [], g };
    spots.forEach(([x, h, col, n], i) => { const blk = new THREE.Mesh(new RoundedBoxGeometry(3.8, h, 3.6, 4, 0.18), new THREE.MeshPhysicalMaterial({ color: col, metalness: 0.75, roughness: 0.22, clearcoat: 1 })); blk.position.set(x, 0.4 + h / 2, 0); blk.castShadow = blk.receiveShadow = true; g.add(blk);
      const num = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.6), new THREE.MeshBasicMaterial({ map: canvasTexLocal(128, 128, (x2) => { x2.fillStyle = '#fff'; x2.font = '900 110px "Lilita One", sans-serif'; x2.textAlign = 'center'; x2.textBaseline = 'middle'; x2.fillText(String(n), 64, 70); }), transparent: true, toneMapped: false })); num.position.set(x, 0.4 + h / 2, 1.81); g.add(num);
      const k = top[i]; if (!k) return; const km = bakeKart(makeKart(k.id, { body: k.body, ...(k.isPlayer ? this.look : k.info?.look || {}) })); km.position.set(x, 0.4 + h, 0); km.rotation.y = 0.35 * Math.sign(-x || 0.0001) * (x ? 1 : 0); g.add(km); P.karts.push({ m: km, n, ph: i }); });
    this.podium = P;
  }
  _podiumFx(dt) { const P = this.podium; for (const pk of P.karts) { const ch = pk.m.userData.char; if (!ch || !ch.userData.base) continue; const t = P.t * (pk.n === 1 ? 7 : 5) + pk.ph; ch.position.y = ch.userData.base.y + Math.abs(Math.sin(t)) * (pk.n === 1 ? 0.6 : 0.35); ch.rotation.y = Math.sin(P.t * 2 + pk.ph) * 0.6; ch.rotation.z = Math.sin(t * 0.5) * 0.12; animPilot(ch, dt, { mood: pk.n <= 3 ? 1 : 3, cheer: pk.n <= 3 ? 1 : 0, look: Math.sin(P.t * 1.5 + pk.ph) * 0.4 }); }
    for (let i = 0; i < 3; i++) { const a = rnd() * Math.PI * 2, r = rnd() * 6; this.solidP.emit(new V3(P.c.x + Math.cos(a) * r, P.c.y + 9 + rnd() * 2, P.c.z + Math.sin(a) * r), new V3((rnd() - 0.5) * 2, -2 - rnd() * 2, (rnd() - 0.5) * 2), 3.2, new THREE.Color().setHSL(rnd(), 1, 0.55), 0.1, 3); }
    if (rnd() < dt * 1.5) { const p = new V3(P.c.x + (rnd() - 0.5) * 30, P.c.y + 18 + rnd() * 8, P.c.z + (rnd() - 0.5) * 30); const col = new THREE.Color().setHSL(rnd(), 1, 0.6).multiplyScalar(4); for (let i = 0; i < 40; i++) { const v = new V3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize().multiplyScalar(9 + rnd() * 3); this.glowS.emit(p, v, 1.2, col, 0.5, { grav: 4, drag: 1.2 }); } audio.sfx('boom'); } }
  // ---------- terreno: utilidades ----------
  _terrainEdit(fn) { const ter = this.scene.getObjectByName('terrain'); if (!ter) return; const pa = ter.geometry.attributes.position; const col = ter.geometry.attributes.color; let ch = false; for (let i = 0; i < pa.count; i++) { const r = fn(pa.getX(i), pa.getY(i), pa.getZ(i)); if (r) { pa.setY(i, r.y); if (col && r.c) col.setXYZ(i, r.c[0], r.c[1], r.c[2]); ch = true; } } if (ch) { pa.needsUpdate = true; if (col) col.needsUpdate = true; ter.geometry.computeVertexNormals(); ter.geometry.computeBoundingSphere(); } }
  _clearArea(test, keep = []) { const M = new THREE.Matrix4(), P = new V3(), Z = new THREE.Matrix4().makeScale(0, 0, 0); const boxes = new Set(this.boxes.map(b => b.g));
    this.scene.traverse(o => { if (o.name === 'terrain' || keep.includes(o) || boxes.has(o)) return; if (o.isInstancedMesh) { let ch = false; for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, M); P.setFromMatrixPosition(M).applyMatrix4(o.matrixWorld); if (test(P.x, P.z)) { o.setMatrixAt(i, Z); ch = true; } } if (ch) o.instanceMatrix.needsUpdate = true; } else if ((o.isMesh || o.isGroup) && o.parent === this.scene && !o.userData.keep) { if (test(o.position.x, o.position.z)) { const g = o.geometry; if (g && !g.boundingSphere) g.computeBoundingSphere(); if (!g || g.boundingSphere.radius < 15) o.visible = false; else if (g.index && g.attributes.position && !o.isSkinnedMesh) this._cutTris(o, test); } } }); }
  _cutTris(o, test) { const g = o.geometry, ix = g.index, pa = g.attributes.position; o.updateMatrixWorld(); const me = o.matrixWorld.elements; let ch = false; const arr = ix.array;
    for (let t = 0; t < ix.count; t += 3) { const a = arr[t], b = arr[t + 1], c = arr[t + 2]; if (a === b && b === c) continue; const lx = (pa.getX(a) + pa.getX(b) + pa.getX(c)) / 3, ly = (pa.getY(a) + pa.getY(b) + pa.getY(c)) / 3, lz = (pa.getZ(a) + pa.getZ(b) + pa.getZ(c)) / 3; const x = me[0] * lx + me[4] * ly + me[8] * lz + me[12], z = me[2] * lx + me[6] * ly + me[10] * lz + me[14]; if (test(x, z)) { arr[t + 1] = a; arr[t + 2] = a; ch = true; } }
    if (ch) ix.needsUpdate = true; }
  // ---------- cañón para planear ----------
  _initCanyon() {
    if (this.space || !this.gaps.length || this.trackDef.feature !== 'canon') return; const td = this.td, N = td.N; const [ga, gb] = this.gaps[0]; const ia = Math.round(ga * N), ib = Math.round(gb * N); const ext = Math.round(30 * td.perUnit);
    const pts = []; for (let i = ia - ext; i <= ib + ext; i += 2) { const j = td.at(i); pts.push({ p: td.p[j], f: i < ia ? 0 : i > ib ? 0 : Math.min(1, Math.min(i - ia, ib - i) / Math.max(2, 6 * td.perUnit) + 0.35) }); }
    let mnx = 1e9, mxx = -1e9, mnz = 1e9, mxz = -1e9; for (const q of pts) { mnx = Math.min(mnx, q.p.x); mxx = Math.max(mxx, q.p.x); mnz = Math.min(mnz, q.p.z); mxz = Math.max(mxz, q.p.z); }
    const R = 62; const th = this.world.th; const rock = th.snow ? [0.75, 0.8, 0.88] : th.lava ? [0.22, 0.14, 0.12] : [0.48, 0.36, 0.26];
    const fAt = (x, z) => { if (x < mnx - R || x > mxx + R || z < mnz - R || z > mxz + R) return 0; let bd = 1e9, bf = 0; for (const q of pts) { const dx = q.p.x - x, dz = q.p.z - z; const d = dx * dx + dz * dz; if (d < bd) { bd = d; bf = q.f; } } bd = Math.sqrt(bd); return Math.min(1, bf * 1.4) * (bd < 40 ? 1 : bd < R ? 1 - (bd - 40) / (R - 40) : 0); };
    this._terrainEdit((x, y, z) => { const f = fAt(x, z); if (f <= 0.01) return null; return { y: y * (1 - f) + -34 * f, c: f > 0.25 ? rock.map(c => c * (0.85 + Math.random() * 0.3)) : null }; });
    this._clearArea((x, z) => fAt(x, z) > 0.2 && Math.abs(td.nearest(new V3(x, 0, z)).lat) > HALF - 3);
    const liquid = th.lava ? new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 0.7, 0.15), toneMapped: false }) : waterMaterial({ color: th.snow ? 0x8fcff5 : 0x2a86d6, opacity: 0.92, sky: 0xc8ecff, scale: 1.5 });
    const pos = [], idx = []; let c = 0; for (let i = ia - ext; i <= ib + ext; i += 2) { const j = td.at(i); for (const sd of [-1, 1]) { const v = td.p[j].clone().addScaledVector(td.n[j], sd * 70); pos.push(v.x, -17, v.z); } if (c) idx.push(c * 2 - 2, c * 2 - 1, c * 2, c * 2 - 1, c * 2 + 1, c * 2); c++; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); const water = new THREE.Mesh(g, liquid); water.material.side = THREE.DoubleSide; this.scene.add(water);
    // aros para volar
    const rings = []; const nR = 3; for (let r = 0; r < nR; r++) { const i = td.at(Math.round(ia + (ib - ia) * (0.25 + r * 0.25))); const ring = new THREE.Mesh(new THREE.TorusGeometry(3.4, 0.32, 10, 40), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.8, 1.4, 0.2), toneMapped: false })); const lat = (r - 1) * 5; ring.position.copy(td.p[i]).addScaledVector(td.n[i], lat).setY(7 + r * 0.8); ring.rotation.y = td.heading(i); this.scene.add(ring); rings.push({ m: ring, got: new Set() }); }
    for (const sd of [-1, 1]) { const sg = new THREE.Mesh(new THREE.PlaneGeometry(7, 1.75), new THREE.MeshBasicMaterial({ map: canvasTexLocal(512, 128, (g2) => { g2.fillStyle = '#0a2a4a'; g2.fillRect(0, 0, 512, 128); g2.strokeStyle = '#39d0ff'; g2.lineWidth = 10; g2.strokeRect(5, 5, 502, 118); g2.fillStyle = '#fff'; g2.font = '900 76px "Barlow Condensed", Arial Narrow, sans-serif'; g2.textAlign = 'center'; g2.textBaseline = 'middle'; g2.fillText('¡A VOLAR! ▲', 256, 68); }), toneMapped: false, side: THREE.DoubleSide })); const j = td.at(ia - Math.round(40 * td.perUnit)); sg.position.copy(td.p[j]).addScaledVector(td.n[j], sd * (HALF + 3)).setY(4.5); sg.rotation.y = td.heading(j) + Math.PI; this.scene.add(sg); }
    this.canyon = { ia, ib, rings };
  }
  _canyonFx(dt) { const C = this.canyon; for (const r of C.rings) { r.m.rotation.z += dt * 1.5; for (const k of this.karts) { if (k.remote || r.got.has(k) || !k.air) continue; if (k.pos.distanceToSquared(r.m.position) + (k.y - r.m.position.y) ** 2 < 4.2 * 4.2) { r.got.add(k); k.boost = Math.max(k.boost, 0.7 * k.stats.turbo); if (k.isPlayer) { k.coins = Math.min(10, k.coins + 2); this.coinsGot = (this.coinsGot || 0) + 2; audio.sfx('coin'); this.events.push({ type: 'feed', text: '✨ ¡Aro! +2 monedas' }); this._burst(r.m.position.clone(), 'coin'); } } } if (r.got.has(this.player) && this.player.lap !== r.lap) { r.lap = this.player.lap; r.got.clear(); } }
    for (const k of this.karts) if (k.y < -15 && !k._splash) { k._splash = true; for (let i = 0; i < 20; i++) this.smoke.emit(k.pos.clone().setY(-16.5), new V3((rnd() - 0.5) * 8, 6 + rnd() * 6, (rnd() - 0.5) * 8), 0.9, this.world.th.lava ? new THREE.Color(1.5, 0.5, 0.1) : new THREE.Color(0.85, 0.92, 1), 1.4); if (k.isPlayer) audio.sfx('splash'); } else if (k.y > -5) k._splash = false; }
  // ---------- camino paralelo ----------
  _lb(i) { const B = this.branch; if (!B) return 0; const d = ((i - B.i0) % this.td.N + this.td.N) % this.td.N; if (d > B.m) return 0; const t = d / B.m; const e = t < 0.22 ? t / 0.22 : t > 0.78 ? (1 - t) / 0.22 : 1; const s = e * e * (3 - 2 * e); return B.side * B.D * s; }
  _initBranch() {
    if (this.space || this.trackDef.feature !== 'doble') return; const td = this.td, N = td.N, pu = td.perUnit; const D = ROAD_W + 10; let best = null;
    for (let i0 = Math.round(N * 0.15); i0 < N * 0.6; i0 += 12) for (const side of [-1, 1]) { const m = Math.round(330 * pu); if (i0 + m > N * 0.88) continue; let ok = true, curv = 0;
      for (let k = 0; k <= m && ok; k += 6) { const i = td.at(i0 + k); const t = k / m; const e = t < 0.22 ? t / 0.22 : t > 0.78 ? (1 - t) / 0.22 : 1; const lb = side * D * e * e * (3 - 2 * e); if (Math.abs(lb) < HALF) continue; const q = td.p[i].clone().addScaledVector(td.n[i], lb); let mn = 1e9; for (let j = 0; j < N; j += 2) { const dx = td.p[j].x - q.x, dz = td.p[j].z - q.z; const d = dx * dx + dz * dz; if (d < mn) mn = d; } if (Math.sqrt(mn) < Math.abs(lb) - 2.5 && Math.sqrt(mn) < HALF + 14) ok = false; }
      if (!ok) continue; for (let k = 0; k < m; k += 8) curv += wrapA(td.heading(td.at(i0 + k + 8)) - td.heading(td.at(i0 + k))); const score = -side * curv; if (!best || score > best.score) best = { i0, m, side, D, score }; }
    if (!best) return; this.branch = { ...best, w: 12, pads: [] }; const B = this.branch;
    // terreno plano y sin decoración
    const samp = []; for (let k = 0; k <= B.m; k += 3) { const i = td.at(B.i0 + k); samp.push(td.p[i].clone().addScaledVector(td.n[i], this._lb(i))); }
    const nearS = (x, z, r) => { for (const q of samp) { const dx = q.x - x, dz = q.z - z; if (dx * dx + dz * dz < r * r) return true; } return false; };
    let mnx = 1e9, mxx = -1e9, mnz = 1e9, mxz = -1e9; for (const q of samp) { mnx = Math.min(mnx, q.x); mxx = Math.max(mxx, q.x); mnz = Math.min(mnz, q.z); mxz = Math.max(mxz, q.z); }
    this._terrainEdit((x, y, z) => { if (x < mnx - 30 || x > mxx + 30 || z < mnz - 30 || z > mxz + 30) return null; let bd = 1e9; for (const q of samp) { const dx = q.x - x, dz = q.z - z; const d = dx * dx + dz * dz; if (d < bd) bd = d; } bd = Math.sqrt(bd); if (bd > 22) return null; const f = bd < 12 ? 1 : 1 - (bd - 12) / 10; return { y: y * (1 - f) + -0.1 * f }; });
    this._clearArea((x, z) => x > mnx - 12 && x < mxx + 12 && z > mnz - 12 && z < mxz + 12 && nearS(x, z, 12) && Math.abs(td.nearest(new V3(x, 0, z)).lat) > HALF - 1);
    // camino de tierra
    const tex = canvasTexLocal(256, 256, (g) => { g.fillStyle = '#a07040'; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${60 + Math.random() * 90},${40 + Math.random() * 50},${20 + Math.random() * 30},.5)`; g.fillRect(Math.random() * 256, Math.random() * 256, 3, 3); } g.fillStyle = 'rgba(60,35,15,.35)'; g.fillRect(60, 0, 26, 256); g.fillRect(170, 0, 26, 256); }); tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    const pos = [], uv = [], idx = []; let c = 0, vv = 0, prev = null; for (let k = 0; k <= B.m; k += 2) { const i = td.at(B.i0 + k); const lb = this._lb(i); if (Math.abs(lb) < 6) { prev = null; continue; } const ctr = td.p[i].clone().addScaledVector(td.n[i], lb); if (prev) vv += ctr.distanceTo(prev) / 12; prev = ctr; for (const sd of [-1, 1]) { const v = ctr.clone().addScaledVector(td.n[i], sd * B.w / 2); pos.push(v.x, 0.06, v.z); uv.push(sd < 0 ? 0 : 1, vv); } if (c) idx.push(c * 2 - 2, c * 2, c * 2 - 1, c * 2 - 1, c * 2, c * 2 + 1); c++; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); const road = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95, side: THREE.DoubleSide })); road.receiveShadow = true; road.userData.keep = true; this.scene.add(road);
    // cercas, turbos y letrero
    const postG = new THREE.CylinderGeometry(0.16, 0.2, 1.2, 6); const posts = []; for (let k = 0; k <= B.m; k += Math.max(2, Math.round(7 * pu))) { const i = td.at(B.i0 + k); const lb = this._lb(i); if (Math.abs(lb) < HALF + 7) continue; for (const sd of [-1, 1]) posts.push(td.p[i].clone().addScaledVector(td.n[i], lb + sd * (B.w / 2 + 0.6))); }
    const im = new THREE.InstancedMesh(postG, new THREE.MeshStandardMaterial({ color: 0x7a5230, roughness: 0.9 }), posts.length); const M = new THREE.Matrix4(); posts.forEach((p, i) => { M.makeTranslation(p.x, 0.6, p.z); im.setMatrixAt(i, M); }); im.castShadow = true; im.userData.keep = true; this.scene.add(im);
    const padM = new THREE.MeshBasicMaterial({ map: canvasTexLocal(128, 128, (g2) => { g2.fillStyle = '#ff8a00'; g2.fillRect(0, 0, 128, 128); g2.fillStyle = '#fff6a0'; for (const y of [10, 58]) { g2.beginPath(); g2.moveTo(64, y); g2.lineTo(118, y + 44); g2.lineTo(90, y + 44); g2.lineTo(64, y + 20); g2.lineTo(38, y + 44); g2.lineTo(10, y + 44); g2.closePath(); g2.fill(); } }), toneMapped: false, color: new THREE.Color(1.6, 1.6, 1.6) });
    for (const t of [0.34, 0.5, 0.66]) { const i = td.at(B.i0 + Math.round(B.m * t)); const p = td.p[i].clone().addScaledVector(td.n[i], this._lb(i)); const pad = new THREE.Mesh(new THREE.PlaneGeometry(5, 4), padM); pad.rotation.set(-Math.PI / 2, 0, td.heading(i) + Math.PI); pad.position.copy(p).setY(0.1); this.scene.add(pad); B.pads.push(p.setY(0)); }
    const j = td.at(B.i0 + Math.round(B.m * 0.18)); const sg = new THREE.Mesh(new THREE.PlaneGeometry(7, 1.75), new THREE.MeshBasicMaterial({ map: canvasTexLocal(512, 128, (g2) => { g2.fillStyle = '#3a1e0a'; g2.fillRect(0, 0, 512, 128); g2.strokeStyle = '#ff8a00'; g2.lineWidth = 10; g2.strokeRect(5, 5, 502, 118); g2.fillStyle = '#ffe14a'; g2.font = '900 64px "Barlow Condensed", Arial Narrow, sans-serif'; g2.textAlign = 'center'; g2.textBaseline = 'middle'; g2.fillText(B.side > 0 ? '◀ CAMINO ALTERNO' : 'CAMINO ALTERNO ▶', 256, 68); }), toneMapped: false, side: THREE.DoubleSide }));
    const jj = td.at(B.i0 - Math.round(10 * pu)); sg.position.copy(td.p[jj]).addScaledVector(td.n[jj], -B.side * (HALF + 3)).setY(4.3); sg.rotation.y = td.heading(jj) + Math.PI; this.scene.add(sg);
  }
  // ---------- atajo secreto ----------
  _initShortcut() {
    const th = this.world.th; if (this.space || th.lava || this.tt) return; const td = this.td, N = td.N, pu = td.perUnit; let best = null;
    for (let i = Math.round(N * 0.1); i < N * 0.85; i += 3) for (let A = 60; A <= 460; A += 10) { const m = Math.round(A * pu); if (m > N * 0.22 || i + m > N * 0.9) break; const j = td.at(i + m); const a = td.p[i], b = td.p[j]; const L = a.distanceTo(b); if (L < 28 || L > 220 || A / L < 1.12) continue; const save = A - L; if (best && save <= best.save) continue;
      let ok = true; for (let t = 0.1; t <= 0.9 && ok; t += 0.05) { const qx = a.x + (b.x - a.x) * t, qz = a.z + (b.z - a.z) * t; let mn = 1e9; for (let q = 0; q < N; q += 2) { const dx = td.p[q].x - qx, dz = td.p[q].z - qz; const d = dx * dx + dz * dz; if (d < mn) mn = d; } mn = Math.sqrt(mn); if ((t > 0.2 && t < 0.8 && mn < HALF + 5) || mn > 60) ok = false; }
      if (ok) best = { i, j, m, a: a.clone().setY(0), b: b.clone().setY(0), L, save }; }
    if (!best) return; this.cut = best; const { a, b, L } = best; const dir = b.clone().sub(a).normalize(); const ang = Math.atan2(dir.x, dir.z);
    const tex = canvasTexLocal(128, 512, (g) => { g.fillStyle = '#8a5a2e'; g.fillRect(0, 0, 128, 512); for (let y = 0; y < 512; y += 32) { g.fillStyle = y % 64 ? '#9c6a38' : '#7c4e26'; g.fillRect(4, y + 2, 120, 28); } g.fillStyle = '#ffd23f'; for (let y = 40; y < 512; y += 128) { g.beginPath(); g.moveTo(64, y); g.lineTo(100, y + 44); g.lineTo(78, y + 44); g.lineTo(78, y + 70); g.lineTo(50, y + 70); g.lineTo(50, y + 44); g.lineTo(28, y + 44); g.closePath(); g.fill(); } });
    tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(1, L / 24); const t0 = (HALF + 0.5) / L; const len = L * (1 - 2 * t0); const plank = new THREE.Mesh(new THREE.PlaneGeometry(7, len), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 })); tex.repeat.set(1, len / 24); plank.rotation.set(-Math.PI / 2, 0, ang + Math.PI); plank.position.copy(a).lerp(b, 0.5).setY(0.08); plank.receiveShadow = true; this.scene.add(plank);
    const neon = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.4, 3, 1.2), toneMapped: false }); for (const sd of [-1, 1]) for (let t = t0; t <= 1 - t0; t += 0.08) { const post = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.9, 6), neon); post.position.copy(a).lerp(b, t).addScaledVector(new V3(dir.z, 0, -dir.x), sd * 3.8).setY(0.45); this.scene.add(post); }
    const pad = new THREE.Mesh(new THREE.PlaneGeometry(5, 4), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 1.6, 0.2), toneMapped: false, transparent: true, opacity: 0.85 })); pad.rotation.set(-Math.PI / 2, 0, ang + Math.PI); pad.position.copy(a).lerp(b, 0.5).setY(0.12); this.scene.add(pad); this._cutPad = pad;
    const arch = new THREE.Group(); const sign = canvasTexLocal(512, 128, (g) => { g.fillStyle = '#2a0a4a'; g.fillRect(0, 0, 512, 128); g.strokeStyle = '#3ee06a'; g.lineWidth = 10; g.strokeRect(5, 5, 502, 118); g.fillStyle = '#ffe14a'; g.font = '900 84px "Barlow Condensed", Arial Narrow, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('¡ATAJO!', 256, 68); });
    const board = new THREE.Mesh(new THREE.PlaneGeometry(7, 1.75), new THREE.MeshBasicMaterial({ map: sign, toneMapped: false, side: THREE.DoubleSide })); board.position.y = 4.6; arch.add(board); for (const sd of [-1, 1]) { const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 5.4, 8), new THREE.MeshStandardMaterial({ color: 0x6a4a2a })); pole.position.set(sd * 3.6, 2.7, 0); arch.add(pole); }
    arch.position.copy(a).lerp(b, t0 + 0.04); arch.rotation.y = ang; this.scene.add(arch);
    // aplanar el terreno bajo el atajo
    let ter = this.scene.getObjectByName('terrain'); if (ter) { const pa = ter.geometry.attributes.position; const sx0 = b.x - a.x, sz0 = b.z - a.z, ll0 = sx0 * sx0 + sz0 * sz0; for (let i = 0; i < pa.count; i++) { const x = pa.getX(i), z = pa.getZ(i); let t = ((x - a.x) * sx0 + (z - a.z) * sz0) / ll0; t = clamp(t, 0, 1); const qx = a.x + sx0 * t - x, qz = a.z + sz0 * t - z; const d = Math.sqrt(qx * qx + qz * qz); if (d < 18) { const f = d < 9 ? 1 : 1 - (d - 9) / 9; pa.setY(i, pa.getY(i) * (1 - f) + -0.15 * f); } } pa.needsUpdate = true; ter.geometry.computeVertexNormals(); ter.geometry.computeBoundingSphere(); }
    // quitar decoración que tape el camino
    const sx = b.x - a.x, sz = b.z - a.z, ll = sx * sx + sz * sz; const near = (x, z, r) => { let t = ((x - a.x) * sx + (z - a.z) * sz) / ll; if (t < t0 || t > 1 - t0) return false; const qx = a.x + sx * t - x, qz = a.z + sz * t - z; if (qx * qx + qz * qz >= r * r) return false; P2.set(x, 0, z); return Math.abs(td.nearest(P2).lat) > HALF + 2; }; const P2 = new V3();
    const M = new THREE.Matrix4(), P = new V3(), Z = new THREE.Matrix4().makeScale(0, 0, 0);
    this.scene.traverse(o => { if (o.isInstancedMesh && o.count < 30000) { let ch = false; for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, M); P.setFromMatrixPosition(M).applyMatrix4(o.matrixWorld); if (near(P.x, P.z, 6)) { o.setMatrixAt(i, Z); ch = true; } } if (ch) o.instanceMatrix.needsUpdate = true; } else if ((o.isMesh || o.isGroup) && o.parent === this.scene && o !== plank && o !== pad) { if (near(o.position.x, o.position.z, 5.5)) { const bs = o.geometry && (o.geometry.boundingSphere || (o.geometry.computeBoundingSphere(), o.geometry.boundingSphere)); if (!o.geometry || bs.radius < 15) o.visible = false; } } });
  }
  // ---------- público en la meta ----------
  _initCrowd() {
    if (this.space) return; const td = this.td; const i0 = td.at(Math.round(-8 * td.perUnit)); const p0 = td.p[i0], n0 = td.n[i0], t0 = td.t[i0]; const per = 36; const tot = per * 2;
    const body = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.42, 0.7, 4, 8), new THREE.MeshStandardMaterial({ roughness: 0.6 }), tot); const head = new THREE.InstancedMesh(new THREE.SphereGeometry(0.36, 12, 8), new THREE.MeshStandardMaterial({ roughness: 0.55 }), tot);
    const stand = new THREE.MeshStandardMaterial({ color: 0x8a93a6, roughness: 0.8 }); const skins = [0xf1c8a0, 0xd9a06a, 0x8d5a3a, 0xffd9b8, 0x6a3e24]; const shirts = [0xff3d7f, 0xffc93c, 0x19d3c5, 0x8b5cf6, 0x3ee06a, 0xff6a1a, 0x2f8cff, 0xffffff];
    const base = []; let n = 0; const ang = Math.atan2(t0.x, t0.z);
    for (const sd of [-1, 1]) { for (let row = 0; row < 3; row++) { const step = new THREE.Mesh(new THREE.BoxGeometry(26, 0.8 + row * 0.8, 2.2), stand); step.position.copy(p0).addScaledVector(n0, sd * (HALF + 11 + row * 2.2)).setY((0.8 + row * 0.8) / 2); step.rotation.y = ang; step.receiveShadow = true; this.scene.add(step); }
      for (let c = 0; c < per; c++) { const row = c % 3, col = Math.floor(c / 3); const pos = p0.clone().addScaledVector(n0, sd * (HALF + 11 + row * 2.2)).addScaledVector(t0, (col - 5.5) * 2.1); pos.y = 0.8 + row * 0.8; base.push(pos); body.setColorAt(n, new THREE.Color(shirts[(n * 7) % shirts.length])); head.setColorAt(n, new THREE.Color(skins[(n * 3) % skins.length])); n++; } }
    body.castShadow = false; this.scene.add(body, head); this.crowd = { body, head, base, ph: base.map(() => rnd() * 6) }; this._crowdFx(0);
  }
  _crowdFx(dt) { const C = this.crowd; if (this.player.pos.distanceToSquared(C.base[0]) > 200 * 200 && dt) return; const M = new THREE.Matrix4(); const hype = this.state === 'finished' || this.state === 'intro' ? 2 : 1;
    for (let i = 0; i < C.base.length; i++) { const b = C.base[i]; const j = Math.max(0, Math.sin(this.time * (5 + (i % 4)) * hype + C.ph[i])) * 0.45 * hype; M.makeTranslation(b.x, b.y + 0.75 + j, b.z); C.body.setMatrixAt(i, M); M.makeTranslation(b.x, b.y + 1.65 + j, b.z); C.head.setMatrixAt(i, M); } C.body.instanceMatrix.needsUpdate = true; C.head.instanceMatrix.needsUpdate = true; }
  _collideKarts() {
    const K = this.karts; for (let i = 0; i < K.length; i++) for (let j = i + 1; j < K.length; j++) { const a = K[i], b = K[j]; if (a.ghost > 0 || b.ghost > 0) continue; if ((a.star > 0) !== (b.star > 0) && a.pos.distanceToSquared(b.pos) < 7) { const v = a.star > 0 ? b : a, s2 = a.star > 0 ? a : b; if (this._hit(v, 'lift') && s2.isPlayer) this.events.push({ type: 'feed', text: `⭐ ¡Arrollaste a ${CHARS[v.id].name}!` }); continue; } if (a.bullet > 0 && b.bullet <= 0 && a.pos.distanceToSquared(b.pos) < 6) { this._hit(b, 'spin'); continue; } if (b.bullet > 0 && a.bullet <= 0 && a.pos.distanceToSquared(b.pos) < 6) { this._hit(a, 'spin'); continue; } const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z; const d2 = dx * dx + dz * dz; if (d2 < 5.2 && d2 > 1e-4) { const d = Math.sqrt(d2), o = (2.28 - d); const wa = a.stats.peso + (a.golden > 0 ? 6 : 0), wb = b.stats.peso + (b.golden > 0 ? 6 : 0); const ta = wb / (wa + wb), tb = wa / (wa + wb); const nx = dx / d, nz = dz / d; a.pos.x -= nx * o * ta; a.pos.z -= nz * o * ta; b.pos.x += nx * o * tb; b.pos.z += nz * o * tb; if ((a.isPlayer || b.isPlayer) && !this._bumpT) { audio.sfx('bump'); this._bumpT = 0.3; } if (a.golden > 0 && b.golden <= 0) this._hit(b, 'spin'); if (b.golden > 0 && a.golden <= 0) this._hit(a, 'spin'); } }
    if (this._bumpT) { this._bumpT -= 1 / 60; if (this._bumpT <= 0) this._bumpT = 0; }
  }
  _pickups(dt) {
    for (const k of this.karts) {
      for (const b of this.boxes) if (b.active && Math.abs(b.pos.x - k.pos.x) < 2.2 && Math.abs(b.pos.z - k.pos.z) < 2.2) { b.active = false; b.t = 2.5; b.g.visible = false; this._burst(b.g.position, 'box');
        if (!k.item && k.roulette <= 0) { k.item = (k.isPlayer && this.boss && !this.boss.dead && rnd() < 0.55) ? ['estambre', 'misil3', 'hueso', 'enjambre', 'misil3'][(rnd() * 5) | 0] : rollItem(k.place, this.karts.length); k.count = k.item === 'triple' || k.item === 'misil3' ? 3 : 1; k.roulette = k.isPlayer ? 1.3 : 0.1; k.ai.itemT = 0.8 + rnd() * 2.5; if (k.isPlayer) { this.st.boxes++; audio.sfx('box'); this.events.push({ type: 'roulette' }); } } }
      const mr = k.magnet > 0 ? 12 : 1.8;
      for (const c of this.coins) if (c.active) { const dx = c.pos.x - k.pos.x, dz = c.pos.z - k.pos.z; if (dx * dx + dz * dz < mr * mr) { c.active = false; c.t = 9; if (k.coins < 10) k.coins++; if (k.isPlayer) { audio.sfx('coin'); this.coinsGot = (this.coinsGot || 0) + 1; } this._burst(c.pos, 'coin'); } }
    }
  }
  _useItem(k) {
    if (k.isPlayer && k.roulette <= 0 && ['triple', 'estambre', 'hueso', 'misil3', 'bomba', 'rayo', 'hielo', 'martillo', 'tinta', 'enjambre', 'ladrido'].includes(k.item)) this._say('attack');
    const it = k.item; if (!it || k.roulette > 0) { if (k.golden > 0 && k.boost < 0.3) { k.boost = 0.9 * k.stats.turbo; if (k.isPlayer) audio.sfx('boost'); } return; }
    if (k.isPlayer) { this.st.items++; if (this.net) this.netOut.push({ it, x: Math.round(k.pos.x * 100) / 100, z: Math.round(k.pos.z * 100) / 100, h: Math.round(k.heading * 1000) / 1000 }); } const f = fwd(k.heading); const done = () => { k.count--; if (k.count <= 0) { k.item = null; k.count = 0; } };
    if (it === 'croqueta' || it === 'triple') { k.boost = Math.max(k.boost, 1.15 * k.stats.turbo); if (k.isPlayer) audio.sfx('boost'); done(); }
    else if (it === 'dorada') { k.golden = 7.5; k.boost = 1 * k.stats.turbo; if (k.isPlayer) audio.sfx('boost'); done(); }
    else if (it === 'burbuja') { k.shield = 8; audio.sfx('shield'); done(); }
    else if (it === 'iman') { k.magnet = 5; if (k.isPlayer) audio.sfx('magnet'); const ahead = this.karts.find(o => o.place === k.place - 1); if (ahead && ahead.pos.distanceTo(k.pos) < 45) { ahead.slow = 2; k.boost = Math.max(k.boost, 1.1); } done(); }
    else if (it === 'ladrido') { audio.sfx('sonic'); const ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.25, 8, 48), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1, 3.4), toneMapped: false, transparent: true })); ring.rotation.x = Math.PI / 2; ring.position.copy(k.pos).setY(1.2); this.scene.add(ring); this.waves.push({ m: ring, t: 0 }); for (const o of this.karts) if (o !== k && o.pos.distanceTo(k.pos) < 26) this._hit(o, 'spin'); done(); }
    else if (it === 'rayo') { audio.sfx('thunder'); for (const o of this.karts) if (o !== k) { if (o.shield > 0) { o.shield = 0; continue; } if (o.ghost > 0 || o.bullet > 0) continue; o.shrink = 3.5; o.spin = Math.max(o.spin, 0.5); o.speed *= 0.5; o.drift = 0; if (o.isPlayer) this.events.push({ type: 'flash' }); } if (!k.isPlayer) this.events.push({ type: 'flash' }); this.events.push({ type: 'feed', text: `⚡ ${CHARS[k.id].name} usó el Rayo` }); if (this.mons) for (const mo of this.mons) this._stunMon(mo, k); if (this.boss && !this.boss.dead) this._bossDamage(2, k); done(); }
    else if (it === 'bala') { k.bullet = 4.5; if (k.isPlayer) audio.sfx('boost'); done(); }
    else if (it === 'fantasma') { k.ghost = 5; audio.sfx('ghost'); const victim = this.karts.filter(o => o !== k && o.item && o.roulette <= 0).sort((a, b) => a.place - b.place)[0]; if (victim) { k.item = victim.item; k.count = victim.count; victim.item = null; victim.count = 0; if (k.isPlayer) this.events.push({ type: 'feed', text: `Le robaste el premio a ${CHARS[victim.id].name}` }); if (victim.isPlayer) this.events.push({ type: 'feed', text: `${CHARS[k.id].name} te robó el premio` }); return; } done(); }
    else if (it === 'hielo') { const tg = this.karts.filter(o => o !== k && !o.finished && o.place < k.place).sort((a, b) => b.place - a.place)[0] || this.karts.filter(o => o !== k && !o.finished && o.place > k.place).sort((a, b) => a.place - b.place)[0]; audio.sfx('thunder'); if (tg) { this._beam(k.pos, tg.pos, new THREE.Color(1.2, 3.2, 5)); const ok = this._hit(tg, 'freeze'); if (ok && k.isPlayer) this.events.push({ type: 'feed', text: `❄️ ¡Congelaste a ${CHARS[tg.id].name}!` }); } done(); }
    else if (it === 'martillo') { audio.sfx('boom'); const hm = IT.hammer(); hm.scale.setScalar(3.2); hm.position.set(0, 4.5, 2); k.mesh.add(hm); this.fxL.push({ t: 0, T: 0.45, up: (f) => { hm.rotation.x = -1.4 + f * 2.6; if (f >= 1) k.mesh.remove(hm); } }); const ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.3, 8, 48), new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 1.2, 2.4), toneMapped: false, transparent: true })); ring.rotation.x = Math.PI / 2; ring.position.copy(k.pos).setY(0.6); this.scene.add(ring); this.fxL.push({ t: 0, T: 0.5, up: (f) => { const sc = 1 + f * 11; ring.scale.set(sc, sc, 1 + f * 3); ring.material.opacity = 1 - f; if (f >= 1) { this.scene.remove(ring); ring.geometry.dispose(); ring.material.dispose(); } } }); if (k.isPlayer) this.shake = 0.5;
      for (const o of this.karts) if (o !== k && o.pos.distanceTo(k.pos) < 11) { if (this._hit(o, 'lift') && k.isPlayer) this.events.push({ type: 'feed', text: `🔨 ¡Martillazo a ${CHARS[o.id].name}!` }); } this._monsterHit(k.pos, 11, k); done(); }
    else if (it === 'tinta') { audio.sfx('splash'); for (const o of this.karts) if (o !== k && o.place < k.place && !o.finished) { if (o.shield > 0) { o.shield = 0; continue; } if (o.ghost > 0 || o.bullet > 0 || o.star > 0 || o.golden > 0) continue; o.ink = 4.2; for (let i = 0; i < 14; i++) this.solidP.emit(o.pos.clone().setY(1.8), new V3((rnd() - 0.5) * 7, 3 + rnd() * 5, (rnd() - 0.5) * 7), 0.9, new THREE.Color(0.12, 0.04, 0.2), 0.3, 14); if (o.isPlayer) this.events.push({ type: 'ink' }); } this.events.push({ type: 'feed', text: `🐙 ${CHARS[k.id].name} lanzó Tinta` }); done(); }
    else if (it === 'enjambre') { audio.sfx('throw'); const ahead = this.karts.filter(o => o !== k && !o.finished && o.place < k.place).sort((a, b) => b.place - a.place); for (let j = 0; j < 5; j++) { const m = IT.missile(); m.scale.setScalar(0.8); this.scene.add(m); const ang = (j - 2) * 0.16; const v = fwd(k.heading + ang).multiplyScalar(58); this.projectiles.push({ type: 'estambre', m, owner: k, pos: k.pos.clone().addScaledVector(f, 3).addScaledVector(new V3(f.z, 0, -f.x), (j - 2) * 0.8).setY(1.1), vel: v, t: 0, target: ahead.length ? ahead[j % ahead.length] : null, idx: k.idx }); } done(); }
    else if (it === 'estrella') { k.star = 6.5; k.boost = Math.max(k.boost, 0.8 * k.stats.turbo); if (k.isPlayer) { audio.sfx('unlock'); this.events.push({ type: 'msg', text: '¡SÚPER ESTRELLA!' }); } done(); }
    else if (it === 'bolsa') { k.coins = Math.min(10, k.coins + 5); if (k.isPlayer) { this.bonus += 30; audio.sfx('coin'); this.events.push({ type: 'feed', text: '💰 ¡Bolsa de monedas! +30' }); } this._burst(k.pos.clone().setY(2.5), 'coin'); done(); }
    else if (it === 'cofre') { done(); if (k.isPlayer) { this.bonus += 80; audio.sfx('unlock'); this.events.push({ type: 'msg', text: '¡COFRE! +80' }); } this._burst(k.pos.clone().setY(2.5), 'coin'); k.item = rollItem(k.place, this.karts.length, ['cofre', 'bolsa']); k.count = k.item === 'triple' || k.item === 'misil3' ? 3 : 1; k.roulette = k.isPlayer ? 0.9 : 0.1; if (k.isPlayer) this.events.push({ type: 'roulette' }); }
    else if (it === 'bomba') { const m = ITEM_INFO.bomba.make(); m.scale.setScalar(1.4); this.scene.add(m); this.projectiles.push({ type: 'bomba', m, owner: k, pos: k.pos.clone().addScaledVector(f, 3).setY(1.6), vel: f.clone().multiplyScalar(Math.max(30, k.speed + 18)).setY(9), t: 0, idx: k.idx }); audio.sfx('throw'); done(); }
    else if (it === 'hueso' || it === 'estambre' || it === 'misil3') {
      const m = ITEM_INFO[it === 'misil3' ? 'estambre' : it].make(); m.scale.setScalar(it === 'hueso' ? 1.3 : 1.2); this.scene.add(m);
      const target = it !== 'hueso' ? this.karts.find(o => o.place === k.place - 1) : null;
      this.projectiles.push({ type: it === 'misil3' ? 'estambre' : it, m, owner: k, pos: k.pos.clone().addScaledVector(f, 3).setY(1.1), vel: f.clone().multiplyScalar(it === 'hueso' ? 78 : 60), t: 0, target, idx: k.idx }); audio.sfx('throw'); done();
    } else { // trampas: se sueltan detrás
      const m = ITEM_INFO[it].make(); const pos = k.pos.clone().addScaledVector(f, -4); m.position.copy(pos); if (it === 'lodo') m.scale.set(2.6, 1, 2.2); if (it === 'raton') m.scale.setScalar(1.4); if (it === 'falsa') { m.position.y = 1.4; m.scale.setScalar(1.4); } if (it === 'pelos') { m.position.y = 0.6; } if (it === 'pegamento') m.scale.set(2.6, 1, 2.2); if (it === 'barril') m.scale.setScalar(1.3); this.scene.add(m);
      this.hazards.push({ type: it, m, pos, owner: k, t: 0, hits: it === 'lodo' || it === 'pegamento' ? 3 : it === 'tornado' ? 4 : 1, idx: k.idx }); audio.sfx('throw'); done();
    }
    if (k.isPlayer) this.events.push({ type: 'used' });
  }
  // ---------- efectos simples ----------
  _fxList(dt) { for (const e of this.fxL) { e.t += dt; e.up(Math.min(1, e.t / e.T)); } this.fxL = this.fxL.filter(e => e.t < e.T); }
  _beam(a, b, col) { const d = b.clone().sub(a); const len = d.length(); const m = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, len, 10, 1, true), new THREE.MeshBasicMaterial({ color: col, toneMapped: false, transparent: true, depthWrite: false })); m.position.copy(a).add(b).multiplyScalar(0.5).setY(1.6); m.quaternion.setFromUnitVectors(new V3(0, 1, 0), d.normalize()); this.scene.add(m);
    for (let i = 0; i < 16; i++) this.glowP.emit(b.clone().setY(1.5), new V3((rnd() - 0.5) * 8, rnd() * 6, (rnd() - 0.5) * 8), 0.6, col, 0.2);
    this.fxL.push({ t: 0, T: 0.35, up: (f) => { m.material.opacity = 1 - f; m.scale.set(1 - f * 0.8, 1, 1 - f * 0.8); if (f >= 1) { this.scene.remove(m); m.geometry.dispose(); m.material.dispose(); } } }); }
  // ---------- monstruos de las copas lejanas ----------
  _monLevel() { const m = /^c(\d+)$/.exec(this.trackDef.cup || ''); const n = m ? +m[1] : 0; return n < 10 ? 0 : Math.min(5, 1 + Math.floor((n - 10) / 6)); }
  _initMonsters() {
    const lv = this._monLevel(); if (!lv) { this.mons = false; return; } this.mons = []; this.monLv = lv; const N = this.td.N; const spots = [];
    const plan = [['golem', 1 + Math.floor(lv / 2)], ['goblin', 1 + Math.floor((lv - 1) / 2)], ['slime', lv >= 2 ? lv - 1 : 0], ['ball', lv >= 3 ? lv - 2 : 0], ['dragon', lv >= 4 ? lv - 3 : 0]];
    const total = plan.reduce((a, b) => a + b[1], 0); let j = 0;
    for (const [type, cnt] of plan) for (let c = 0; c < cnt; c++) { const u = 0.12 + (j + 0.5) / total * 0.8 + (rnd() - 0.5) * 0.04; j++; const side = rnd() < 0.5 ? -1 : 1; let m, lat = 0;
      if (type === 'golem') { m = MON.golem([0x7a7f8a, 0x8a6a4a, 0x5a6a8a][c % 3]); lat = side * (HALF - 3.2); m.scale.setScalar(0.9 + lv * 0.05); }
      else if (type === 'goblin') { m = MON.goblin(); lat = side * (HALF + 3.5); m.scale.setScalar(1.3); }
      else if (type === 'slime') { m = MON.slime([0x5fe36a, 0xff5fd2, 0x5fb8ff][c % 3]); }
      else if (type === 'ball') { m = MON.spikeBall(); lat = (rnd() - 0.5) * (HALF * 1.2); }
      else { m = MON.dragon([0x8a2be2, 0xd7261e, 0x1e9b6a][c % 3]); m.scale.setScalar(1.3); }
      const idx = Math.round(u * N) % N; const mo = { type, m, idx, home: idx, lat, side, t: rnd() * 3, cd: 2 + rnd() * 2, stun: 0, pos: new V3(), ring: null, hp: 1 };
      if (type === 'golem') { mo.ring = MON.warnRing(); mo.ring.visible = false; this.scene.add(mo.ring); }
      this._placeMon(mo); this.scene.add(m); this.mons.push(mo); }
    this.monFly = []; this._initBoss(lv);
  }
  _initBoss(lv) {
    if (this.net || this.tt) return; const cupT = TRACKS.filter(t => t.cup === this.trackDef.cup); if (!cupT.length || cupT[cupT.length - 1].id !== this.trackDef.id) return;
    const n = +(/^c(\d+)$/.exec(this.trackDef.cup) || [0, 0])[1]; const type = n % 2 ? 'dragon' : 'golem';
    const m = type === 'dragon' ? MON.dragon(0x6a1fb8) : MON.golem(0x4a4048); m.scale.setScalar(type === 'dragon' ? 2.8 : 2.3);
    if (type === 'golem') { const crown = new THREE.Group(); const gold = new THREE.MeshStandardMaterial({ color: 0xffc94a, metalness: 1, roughness: 0.2 }); const band = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.95, 0.35, 20, 1, true), gold); band.material.side = THREE.DoubleSide; crown.add(band); for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; const sp = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.5, 8), gold); sp.position.set(Math.cos(a) * 0.88, 0.4, Math.sin(a) * 0.88); crown.add(sp); } crown.position.set(0, 6.55, 0.2); m.add(crown); }
    else { const head = m.userData.head; const gold = new THREE.MeshStandardMaterial({ color: 0xffc94a, metalness: 1, roughness: 0.2 }); for (let k = 0; k < 5; k++) { const sp = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.45, 8), gold); sp.position.set(-0.4 + k * 0.2, 0.75, -0.1); head.add(sp); } }
    const hp = 6 + lv * 2; this.boss = { type, m, hp, max: hp, pos: this.player.pos.clone().setY(type === 'dragon' ? 13 : 0), t: 0, cd: 3, cd2: 7, stun: 0, idx: this.player.idx, name: type === 'dragon' ? 'Dragón Rey' : 'Gólem Rey', dead: false, prevPh: 0 }; this.scene.add(m);
  }
  _bossDamage(n, by) { const b = this.boss; if (!b || b.dead || !by || !by.isPlayer) return; b.hp -= n; b.stun = 0.7; this._burst(b.m.position.clone().setY(b.type === 'dragon' ? b.pos.y : 6), 'boom'); this.shake = Math.max(this.shake, 0.3); audio.sfx('hit');
    if (b.hp <= 0) { b.dead = true; b.fall = 0; this.slowT = 1.3; this.events.push({ type: 'vib', p: [60, 40, 60, 40, 200] }); this.bonus += 150; this.bossDown = b.type; this.events.push({ type: 'msg', text: `¡VENCISTE AL ${b.name.toUpperCase()}!` }); this.events.push({ type: 'feed', text: '👑 +150 monedas' }); audio.sfx('unlock'); } else this.events.push({ type: 'feed', text: `💥 ${b.name}: ${b.hp}/${b.max}` }); }
  _boss(dt, racing) {
    const b = this.boss; if (!b) return; const P = this.player, td = this.td; b.t += dt;
    if (b.dead) { b.fall += dt; b.m.rotation.z = Math.min(1.4, b.fall * 1.2); b.m.position.y -= dt * (b.type === 'dragon' ? 10 : 3); if (rnd() < 0.6) this.smoke.emit(b.m.position.clone().setY(3), new V3((rnd() - 0.5) * 6, 4, (rnd() - 0.5) * 6), 1, new THREE.Color(0.4, 0.4, 0.45), 2.2); if (b.fall > 3) { this.scene.remove(b.m); this.boss = null; } return; }
    if (racing && !this._bossMsg && this.time - this.raceStart > 3) { this._bossMsg = true; this.events.push({ type: 'msg', text: `¡JEFE: ${b.name.toUpperCase()}!` }); }
    // persigue por turnos a cada corredor (jugador incluido) y se mantiene delante de él
    if (!b.vk || b.vk.finished || (b.vT || 0) < b.t) { b.vk = this._pickVictim(0.4); b.vT = b.t + 9 + rnd() * 4; } const V = racing ? b.vk : P;
    const ahead = Math.round((48 + Math.sin(b.t * 0.4) * 10) * td.perUnit); const ti = td.at(V.idx + ahead); const tgt = td.p[ti].clone().addScaledVector(td.n[ti], Math.sin(b.t * 0.6) * (b.type === 'dragon' ? 7 : 4)); tgt.y = b.type === 'dragon' ? 13 + Math.sin(b.t * 2) * 1.2 : 0;
    // el gólem se planta delante un rato, luego se hace a un lado para dejar pasar y vuelve
    if (b.type === 'golem' && racing) { const on = (b.t % 13) < 7; if (!on && b.asideIdx === undefined) { b.asideIdx = b.idx; b.side = Math.sign(b.pos.clone().sub(td.p[b.idx]).dot(td.n[b.idx])) || 1; } if (on) b.asideIdx = undefined; b.away = (b.away || 0) + ((on ? 0 : 1) - (b.away || 0)) * Math.min(1, dt * 2);
      if (b.asideIdx !== undefined) { tgt.copy(td.p[b.asideIdx]).addScaledVector(td.n[b.asideIdx], b.side * (HALF + 13)); tgt.y = 0; } }
    b.pos.lerp(tgt, Math.min(1, dt * (racing ? 2.2 : 6))); b.idx = b.asideIdx !== undefined ? b.asideIdx : ti; b.m.position.copy(b.pos); b.m.rotation.y = Math.atan2(V.pos.x - b.pos.x, V.pos.z - b.pos.z);
    const ud = b.m.userData; if (b.type === 'dragon') ud.wings.forEach((w, i) => w.rotation.z = (i ? 1 : -1) * Math.sin(b.t * 5) * 0.7); else { const step = Math.sin(b.t * 6); b.m.position.y = Math.abs(step) * 0.6; ud.arms.forEach((a, i) => a.rotation.x = (i ? 1 : -1) * step * 0.5 - (b.cd2 < 1 ? (1 - b.cd2) * 2.4 : 0)); }
    if (b.stun > 0) { b.stun -= dt; b.m.rotation.z = Math.sin(b.t * 30) * 0.08; } else b.m.rotation.z = 0;
    // daño por armas del jugador
    for (const p of this.projectiles) if (!p.dead && p.owner && p.owner.isPlayer) { const dx = p.pos.x - b.pos.x, dz = p.pos.z - b.pos.z; if (dx * dx + dz * dz < 60) { p.dead = true; this.scene.remove(p.m); this._bossDamage(1, p.owner); if (!this.boss) return; } }
    if (!racing || b.stun > 0 || (b.away || 0) > 0.3) return; const lv = this.monLv;
    b.cd -= dt; b.cd2 -= dt;
    if (b.cd <= 0) { b.cd = Math.max(1.8, 3.4 - lv * 0.25); const shots = b.type === 'dragon' ? 3 : 1; audio.sfx('throw');
      for (let j = 0; j < shots; j++) { const v = j === 0 ? V : this._pickVictim(0.2); const ai = td.at(v.idx + Math.round((Math.max(18, Math.abs(v.speed)) * 1.2 + j * 6) * td.perUnit)); const to = td.p[ai].clone().addScaledVector(td.n[ai], (rnd() - 0.5) * HALF * 1.2); to.y = 0.08; this._lob(b.m.position.clone().setY(b.type === 'dragon' ? b.pos.y : 9), to, b.type === 'dragon' ? 'fire' : 'rock', 1.3 + j * 0.15); } }
    if (b.cd2 <= 0) { b.cd2 = Math.max(4.5, 8 - lv * 0.5);
      if (b.type === 'dragon') { const ai = td.at(V.idx + Math.round(Math.max(20, V.speed) * 1.4 * td.perUnit)); const gapLat = (rnd() - 0.5) * HALF * 1.2; for (let j = -3; j <= 3; j++) { const lat = j * HALF / 3.3; if (Math.abs(lat - gapLat) < 3) continue; const to = td.p[ai].clone().addScaledVector(td.n[ai], lat); to.y = 0.08; this._lob(b.pos.clone(), to, 'fire', 1.5); } this.events.push({ type: 'feed', text: '🔥 ¡Lluvia de fuego! Busca el hueco' }); }
      else { this.shake = Math.max(this.shake, 0.6); audio.sfx('boom'); const ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.4, 8, 48), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 1.6, 0.6), toneMapped: false, transparent: true })); ring.rotation.x = Math.PI / 2; ring.position.copy(b.pos).setY(0.4); this.scene.add(ring); const R = 16; this.fxL.push({ t: 0, T: 0.6, up: (f) => { const sc = 1 + f * R; ring.scale.set(sc, sc, 1); ring.material.opacity = 1 - f; if (f >= 1) { this.scene.remove(ring); ring.geometry.dispose(); ring.material.dispose(); } } }); for (const k of this.karts) { if (k.remote || k.y > 1.5) continue; if (k.pos.distanceTo(b.pos) < R) this._hit(k, 'lift'); } } }
    // chocar con el gólem
    if (b.type === 'golem') for (const k of this.karts) { if (k.remote || (k._monT || 0) > this.time) continue; if (k.pos.distanceTo(b.pos) < 5) { k._monT = this.time + 1.2; this._hit(k, 'spin'); tmpV.copy(k.pos).sub(b.pos).setY(0).normalize(); k.pos.addScaledVector(tmpV, 2); } }
  }
  // a quién persiguen los monstruos y el jefe: a todos por turnos, no solo al jugador
  _pickVictim(pPlayer = 0.35) { const L = this.karts.filter(k => !k.remote && !k.finished); if (!L.length) return this.player; if (this.player && !this.player.finished && rnd() < pPlayer) return this.player; return L[(rnd() * L.length) | 0]; }
  _lob(from, to, kind, T) { const fb = kind === 'fire' ? MON.fireball() : new THREE.Mesh(this.metG || (this.metG = new THREE.DodecahedronGeometry(1.6, 1)), new THREE.MeshStandardMaterial({ color: 0x5a5058, roughness: 0.9, flatShading: true })); fb.position.copy(from); this.scene.add(fb); const ring = MON.warnRing(); ring.scale.setScalar(4.6); ring.position.copy(to); this.scene.add(ring);
    this.fxL.push({ t: 0, T, up: (f) => { fb.position.lerpVectors(from, to, f); fb.position.y = from.y * (1 - f) + Math.sin(f * Math.PI) * 8; fb.rotation.x += 0.15; ring.material.opacity = 0.4 + 0.5 * Math.abs(Math.sin(f * 20)); if (kind === 'fire' && rnd() < 0.7) this.glowS.emit(fb.position.clone(), new V3((rnd() - 0.5) * 2, 3, (rnd() - 0.5) * 2), 0.35, new THREE.Color(6, 1.8, 0.3), 1.4); if (f >= 1) { this.scene.remove(fb); this.scene.remove(ring); ring.material.dispose(); this._explode(to.clone().setY(1), 4.8, null); } } }); }
  _placeMon(mo, y = 0) { const i = this.td.at(mo.idx); mo.pos.copy(this.td.p[i]).addScaledVector(this.td.n[i], mo.lat); mo.pos.y = y; mo.m.position.copy(mo.pos); }
  _faceMon(mo, tx, tz) { mo.m.rotation.y = Math.atan2(tx - mo.pos.x, tz - mo.pos.z); }
  _stunMon(mo, by) { if (mo.stun > 0) return; mo.stun = 5; if (mo.ring) mo.ring.visible = false; this._burst(mo.pos.clone().setY(3), 'boom'); if (by && by.isPlayer) { this.bonus += 15; this.st.monsters++; const nm = { golem: 'Gólem', goblin: 'Duende', slime: 'Babosa', ball: 'Bola de Pinchos', dragon: 'Dragón' }[mo.type]; this.events.push({ type: 'feed', text: `👹 ¡Derrotaste al ${nm}! +15` }); } }
  _monsterHit(pos, r, by) { if (this.boss && !this.boss.dead && by && by.isPlayer) { const b = this.boss; const dx = pos.x - b.pos.x, dz = pos.z - b.pos.z; if (dx * dx + dz * dz < (r + 6) * (r + 6)) this._bossDamage(r > 10 ? 2 : 1, by); } if (!this.mons) return; for (const mo of this.mons) if (mo.type !== 'dragon' && mo.pos.distanceTo(pos) < r + 2.5) this._stunMon(mo, by); }
  _monTouch(mo, r, kind) { for (const k of this.karts) { if (k.remote || k.finished && !k.isPlayer) continue; if ((k._monT || 0) > this.time) continue; const dx = k.pos.x - mo.pos.x, dz = k.pos.z - mo.pos.z; if (dx * dx + dz * dz < r * r && k.y < 2.5) { k._monT = this.time + 1.4; if (this._hit(k, kind)) { if (kind === 'spin' || kind === 'lift') { tmpV.set(dx, 0, dz).normalize(); k.pos.addScaledVector(tmpV, 1.2); } } } } }
  _monsters(dt, racing) {
    if (this.mons === undefined) this._initMonsters(); if (!this.mons) return; const lv = this.monLv, T = this.time, P = this.player;
    if (racing && !this._monMsg && T - this.raceStart > 1.2) { this._monMsg = true; this.events.push({ type: 'msg', text: '¡CUIDADO: MONSTRUOS!' }); }
    for (const mo of this.mons) { mo.t += dt; const m = mo.m, ud = m.userData; const near = mo.pos.distanceToSquared(P.pos) < 260 * 260; m.visible = near || mo.type === 'dragon';
      // impactos de proyectiles
      if (mo.type !== 'dragon' && mo.stun <= 0) for (const p of this.projectiles) if (!p.dead && p.pos.distanceToSquared(mo.pos) < 16) { p.dead = true; this.scene.remove(p.m); this._stunMon(mo, p.owner); break; }
      if (mo.stun > 0) { mo.stun -= dt; m.rotation.z = Math.sin(mo.t * 12) * 0.25 * Math.min(1, mo.stun); if (rnd() < 0.3) this.glowP.emit(mo.pos.clone().setY(5), new V3((rnd() - 0.5) * 2, 1, (rnd() - 0.5) * 2), 0.6, new THREE.Color(4, 3.5, 0.6), 0.22); if (mo.stun <= 0) m.rotation.z = 0; if (mo.type !== 'ball' && mo.type !== 'dragon') continue; }
      let off = false; if (mo.type === 'golem' || mo.type === 'slime' || mo.type === 'goblin') { if (mo.lat0 === undefined) mo.lat0 = mo.lat; const on = ((mo.t + mo.home * 0.37) % 10) < 5.5; mo.away = (mo.away || 0) + ((on ? 0 : 1) - (mo.away || 0)) * Math.min(1, dt * 1.6); off = mo.away > 0.3; }
      const awayLat = (base) => base + (mo.side * (HALF + 11) - base) * (mo.away || 0);
      if (mo.type === 'golem') { mo.lat = awayLat(mo.lat0); this._placeMon(mo); const per = 4.2 - lv * 0.3; const ph = (mo.t % per) / per; const nk = this.karts.reduce((a, k) => { const d = k.pos.distanceToSquared(mo.pos); return d < a.d ? { k, d } : a; }, { k: P, d: 1e12 }); const nearAny = nk.d < 45 * 45; this._faceMon(mo, nk.k.pos.x, nk.k.pos.z); const R = 7 + lv * 0.6;
        const up = ph < 0.82 ? ph / 0.82 : 1 - (ph - 0.82) / 0.18; for (const [s, a] of ud.arms.map((a, i) => [i ? 1 : -1, a])) a.rotation.x = -up * 2.6; ud.body.position.y = 3.4 + up * 0.3;
        mo.ring.visible = near && nearAny && ph > 0.35 && !off; mo.ring.position.set(mo.pos.x, 0.09, mo.pos.z); mo.ring.scale.setScalar(R * (0.4 + 0.6 * Math.min(1, (ph - 0.35) / 0.47))); mo.ring.material.opacity = 0.3 + 0.6 * Math.abs(Math.sin(T * 10));
        if (mo.prevPh !== undefined && mo.prevPh < 0.82 && ph >= 0.82 && nearAny && !off) { if (mo.pos.distanceTo(P.pos) < 60) { this.shake = Math.max(this.shake, 0.5); audio.sfx('boom'); } const ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.35, 8, 48), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 2, 1), toneMapped: false, transparent: true })); ring.rotation.x = Math.PI / 2; ring.position.copy(mo.pos).setY(0.4); this.scene.add(ring); this.fxL.push({ t: 0, T: 0.45, up: (f) => { const sc = 1 + f * R; ring.scale.set(sc, sc, 1); ring.material.opacity = 1 - f; if (f >= 1) { this.scene.remove(ring); ring.geometry.dispose(); ring.material.dispose(); } } });
          for (let i = 0; i < 20; i++) this.smoke.emit(mo.pos.clone().add(new V3((rnd() - 0.5) * 6, 0.5, (rnd() - 0.5) * 6)), new V3((rnd() - 0.5) * 10, 2 + rnd() * 3, (rnd() - 0.5) * 10), 1.1, new THREE.Color(0.6, 0.5, 0.4), 1.6);
          if (racing) this._monTouch(mo, R, 'lift'); }
        mo.prevPh = ph; if (racing && !off) this._monTouch(mo, 3, 'spin'); }
      else if (mo.type === 'slime') { const span = HALF - 2; mo.lat = awayLat(Math.sin(mo.t * (0.35 + lv * 0.06) + mo.home) * span); this._placeMon(mo); const w = Math.sin(mo.t * 6); ud.body.scale.set(1.3 + w * 0.08, 0.85 - w * 0.08, 1.3 + w * 0.08); ud.stalks.forEach((s, i) => s.rotation.z = Math.sin(mo.t * 3 + i) * 0.25); this._faceMon(mo, mo.pos.x + this.td.n[this.td.at(mo.idx)].x * Math.cos(mo.t), mo.pos.z + this.td.n[this.td.at(mo.idx)].z * Math.cos(mo.t));
        if (rnd() < 0.15) this.solidP.emit(mo.pos.clone().setY(0.3), new V3((rnd() - 0.5) * 2, 1, (rnd() - 0.5) * 2), 0.8, new THREE.Color(0.3, 1.2, 0.4), 0.2, 6); if (racing && !off) this._monTouch(mo, 3.4, 'glue'); }
      else if (mo.type === 'ball') { const sp = 15 + lv * 2.5; mo.idx = this.td.at(mo.idx - Math.max(1, Math.round(sp * dt * this.td.perUnit))); mo.trav = (mo.trav || 0) + sp * dt; this._placeMon(mo); const i = this.td.at(mo.idx); const h = Math.atan2(this.td.t[i].x, this.td.t[i].z); m.rotation.y = h + Math.PI; ud.spin.rotation.x -= dt * sp / 2;
        if (rnd() < 0.5) this.glowP.emit(mo.pos.clone().setY(0.8), new V3((rnd() - 0.5) * 2, rnd(), (rnd() - 0.5) * 2), 0.5, new THREE.Color(4, 0.6, 3), 0.2);
        if (mo.stun > 0 || mo.trav > 320) { if (mo.stun > 0) mo.stun = 0; mo.trav = 0; m.rotation.z = 0; mo.idx = this.td.at(P.idx + Math.round((220 + rnd() * 120) * this.td.perUnit)); mo.lat = (rnd() - 0.5) * (HALF * 1.3); this._placeMon(mo); }
        else if (racing) this._monTouch(mo, 3.2, 'spin'); }
      else if (mo.type === 'goblin') { mo.lat = awayLat(mo.lat0); this._placeMon(mo); this._faceMon(mo, this.td.p[this.td.at(mo.idx)].x, this.td.p[this.td.at(mo.idx)].z); ud.head.rotation.z = Math.sin(mo.t * 4) * 0.15; mo.cd -= dt; ud.arm.rotation.x = mo.cd < 0.5 ? -(0.5 - Math.max(0, mo.cd)) * 5 : Math.sin(mo.t * 2) * 0.2;
        if (racing && mo.cd <= 0 && !off) { mo.cd = Math.max(2.2, 5.5 - lv * 0.6) + rnd(); const tgt = this.karts.find(k => { const d = ((mo.idx - k.idx + this.td.N * 1.5) % this.td.N) - this.td.N / 2; return d > 0 && d < 90 * this.td.perUnit; });
          if (tgt) { const i = this.td.at(mo.idx + Math.round((rnd() * 10 - 5) * this.td.perUnit)); const to = this.td.p[i].clone().addScaledVector(this.td.n[i], (rnd() - 0.5) * HALF * 1.4); to.y = 0; const b = ITEM_INFO.barril.make(); b.position.copy(mo.pos).setY(3); this.scene.add(b); const from = b.position.clone(); this.fxL.push({ t: 0, T: 0.8, up: (f) => { b.position.lerpVectors(from, to, f); b.position.y = from.y * (1 - f) + Math.sin(f * Math.PI) * 6; b.rotation.x += 0.2; if (f >= 1) { b.rotation.set(0, rnd() * 3, 0); b.position.y = 0; this.hazards.push({ type: 'barril', m: b, pos: to, owner: null, t: 1, hits: 1, idx: i }); } } }); } } }
      else if (mo.type === 'dragon') { const ahead = Math.round((70 + Math.sin(mo.t * 0.5 + mo.home) * 25) * this.td.perUnit); if (!mo.vk || mo.vk.finished || (mo.vT || 0) < mo.t) { mo.vk = racing ? this._pickVictim(0.35) : P; mo.vT = mo.t + 8 + rnd() * 5; } const VK = mo.vk; const tIdx = this.td.at(VK.idx + ahead + (this.mons.indexOf(mo) % 2) * Math.round(40 * this.td.perUnit)); const tgt = this.td.p[tIdx].clone().addScaledVector(this.td.n[tIdx], Math.sin(mo.t * 0.8) * 8); tgt.y = 15 + Math.sin(mo.t * 2) * 1.5;
        if (!racing) { mo.idx = tIdx; } mo.pos.lerp(tgt, Math.min(1, dt * 1.6)); m.position.copy(mo.pos); this._faceMon(mo, VK.pos.x, VK.pos.z); ud.wings.forEach((w, i) => w.rotation.z = (i ? 1 : -1) * Math.sin(mo.t * 7) * 0.6); m.rotation.z = mo.stun > 0 ? m.rotation.z : 0;
        mo.cd -= dt; if (racing && mo.cd <= 0 && mo.stun <= 0) { mo.cd = Math.max(1.6, 3.6 - lv * 0.35) + rnd(); audio.sfx('throw'); const v = rnd() < 0.6 ? VK : this._pickVictim(0.25); const ai = this.td.at(v.idx + Math.round(Math.max(18, Math.abs(v.speed)) * 1.25 * this.td.perUnit)); const to = this.td.p[ai].clone().addScaledVector(this.td.n[ai], (rnd() - 0.5) * HALF); to.y = 0.08;
          const fb = MON.fireball(); fb.position.copy(mo.pos); this.scene.add(fb); const ring = MON.warnRing(); ring.scale.setScalar(4.5); ring.position.copy(to); this.scene.add(ring); const from = mo.pos.clone();
          this.fxL.push({ t: 0, T: 1.25, up: (f) => { fb.position.lerpVectors(from, to, f * f); ring.material.opacity = 0.4 + 0.5 * Math.abs(Math.sin(f * 20)); if (rnd() < 0.7) this.glowS.emit(fb.position.clone(), new V3((rnd() - 0.5) * 2, 3, (rnd() - 0.5) * 2), 0.35, new THREE.Color(6, 1.8, 0.3), 1.4); if (f >= 1) { this.scene.remove(fb); this.scene.remove(ring); ring.material.dispose(); this._explode(to.clone().setY(1), 4.8, null); } } }); } }
    }
  }
  _explode(pos, radius, owner) {
    audio.sfx('boom'); this._burst(pos, 'boom'); if (pos.distanceTo(this.player.pos) < 40) this.shake = 0.6; if (owner) this._monsterHit(pos, radius, owner);
    for (const o of this.karts) if (o.pos.distanceTo(pos) < radius) { if (this._hit(o, 'lift') && owner && owner.isPlayer && o !== owner) this.events.push({ type: 'feed', text: `¡Le diste a ${CHARS[o.id].name}!` }); }
  }
  _hit(k, kind) {
    if (k.shield > 0) { k.shield = 0; audio.sfx('shield'); return false; }
    if (k.golden > 0 || k.ghost > 0 || k.bullet > 0 || k.star > 0) return false;
    k.hitT = 0.8; if (k.isPlayer) { this.events.push({ type: 'vib', p: [70, 30, 50] }); this._say('hit'); } else if (this.player && !k.remote && k.pos.distanceTo(this.player.pos) < 45 && (this._rvT || 0) < this.time) { this._rvT = this.time + 0.8; this.events.push({ type: 'rivalSay', id: k.id, emo: 'hurt', vol: Math.max(0.35, 1 - k.pos.distanceTo(this.player.pos) / 50) }); }
    if (kind === 'spin') { k.spin = 1.1; k.speed *= 0.35; k.drift = 0; k.coins = Math.max(0, k.coins - 3); }
    else if (kind === 'mud') { k.slow = 1.6; k.spin = 0.5; k.speed *= 0.5; k.drift = 0; }
    else if (kind === 'slip') { k.slide = 1.4; k.drift = 0; }
    else if (kind === 'glue') { k.slow = 2.6; k.speed *= 0.4; k.drift = 0; }
    else if (kind === 'freeze') { k.frozen = 1.7; k.speed *= 0.1; k.drift = 0; k.boost = 0; }
    else if (kind === 'lift') { k.spin = 1.2; k.vy = 9; k.air = true; k.speed *= 0.4; k.drift = 0; k.coins = Math.max(0, k.coins - 2); }
    this._burst(k.pos.clone().setY(2.5 + k.y), 'hit');
    if (k.isPlayer) { this.st.hits++; this.shake = 0.45; audio.sfx(kind === 'mud' ? 'splash' : kind === 'slip' ? 'slip' : kind === 'glue' ? 'glue' : kind === 'lift' ? 'tornado' : kind === 'freeze' ? 'freeze' : 'hit'); this.events.push({ type: 'hit' }); }
    return true;
  }
  _updateHazards(dt) {
    for (const h of this.hazards) {
      h.t += dt;
      if (h.type === 'raton' && h.t < 12) { const i = this.td.at(h.idx - Math.round(14 * dt * this.td.perUnit)); h.idx = i; tmpV.copy(this.td.p[i]).sub(h.pos).setY(0); h.pos.addScaledVector(tmpV.normalize(), 14 * dt); h.m.position.copy(h.pos); h.m.rotation.y = Math.atan2(tmpV.x, tmpV.z); }
      if (h.type === 'falsa') h.m.rotation.y += dt * 1.4;
      if (h.type === 'tornado') { if (h.t < 14) { const i = this.td.at(h.idx - Math.round(11 * dt * this.td.perUnit)); h.idx = i; const tgt = this.td.p[i].clone().addScaledVector(this.td.n[i], Math.sin(h.t * 0.8) * 6); tmpV.copy(tgt).sub(h.pos).setY(0); h.pos.addScaledVector(tmpV.normalize(), 11 * dt); } h.m.position.copy(h.pos); h.m.rotation.y += dt * 9; if (rnd() < 0.5) this.smoke.emit(h.pos.clone().add(new V3((rnd() - 0.5) * 3, rnd() * 5, (rnd() - 0.5) * 3)), new V3((rnd() - 0.5) * 4, 3, (rnd() - 0.5) * 4), 0.8, new THREE.Color(0.8, 0.82, 0.88), 1, { grow: 2.5, alpha: 0.35 }); }
      for (const k of this.karts) { if (h.dead || (k === h.owner && h.t < 1)) continue; const hr = h.type === 'lodo' || h.type === 'pegamento' ? 2.8 : h.type === 'tornado' ? 3.2 : 2; if (Math.abs(h.pos.x - k.pos.x) < hr && Math.abs(h.pos.z - k.pos.z) < hr) {
        const kind = h.type === 'lodo' ? 'mud' : h.type === 'pelos' ? 'slip' : h.type === 'pegamento' ? 'glue' : h.type === 'tornado' ? 'lift' : 'spin';
        if (h.type === 'barril') { this._explode(h.pos.clone().setY(1), 8, h.owner); h.dead = true; continue; }
        if (this._hit(k, kind)) { if (h.type === 'falsa') { audio.sfx('boom'); this._burst(h.pos.clone().setY(1.2), 'boom'); if (k.isPlayer) this.shake = 0.7; } if (h.type === 'lodo') for (let i = 0; i < 18; i++) this.solidP.emit(k.pos.clone().setY(0.6), new V3((rnd() - 0.5) * 8, 3 + rnd() * 6, (rnd() - 0.5) * 8), 0.9, new THREE.Color(0.35, 0.22, 0.12), 0.22, 18);
          if (k.isPlayer && h.owner !== k) { } if (h.owner && h.owner.isPlayer && h.owner !== k) this.events.push({ type: 'feed', text: `${CHARS[k.id].name} cayó en tu ${ITEM_INFO[h.type].name}` }); }
        h.hits--; if (h.hits <= 0) h.dead = true; } }
      if (h.t > 40) h.dead = true;
      if (h.dead) this.scene.remove(h.m);
    }
    this.hazards = this.hazards.filter(h => !h.dead);
    for (const w of this.waves) { w.t += dt; const s = 1 + w.t * 60; w.m.scale.set(s, s, 1 + w.t * 4); w.m.material.opacity = Math.max(0, 1 - w.t * 2.2); if (w.t > 0.5) { this.scene.remove(w.m); w.dead = true; } }
    this.waves = this.waves.filter(w => !w.dead);
  }
  _updateProjectiles(dt) {
    for (const p of this.projectiles) {
      p.t += dt;
      if (p.type === 'bomba') { p.vel.y -= 22 * dt; p.pos.addScaledVector(p.vel, dt); if (p.pos.y < 0.7) { p.pos.y = 0.7; p.vel.multiplyScalar(0.0); } p.m.position.copy(p.pos); if (rnd() < 0.6) this.glowS.emit(p.pos.clone().add(new V3(0.4, 1, 0)), new V3(0, 2, 0), 0.25, new THREE.Color(5, 3, 0.5), 0.25); if (p.t > 1.8) { this._explode(p.pos.clone(), 9, p.owner); p.dead = true; this.scene.remove(p.m); } continue; }
      if (p.type === 'hueso') { if (p.t > 1.1) { tmpV.copy(p.owner.pos).sub(p.pos).setY(0).normalize(); p.vel.lerp(tmpV.multiplyScalar(80), Math.min(1, dt * 4)); if (p.pos.distanceTo(p.owner.pos) < 3 && p.t > 1.4) p.dead = true; } p.m.rotation.z += dt * 20; if (p.t > 3.2) p.dead = true; }
      else { // estambre: sigue la pista y luego al objetivo
        const tg = p.target && !p.target.finished ? p.target : null; let aim;
        if (tg && tg.pos.distanceTo(p.pos) < 22) aim = tmpV.copy(tg.pos); else { p.idx = this.td.at(p.idx + Math.round(60 * dt * this.td.perUnit)); const nr = this.td.nearest(p.pos, p.idx); aim = tmpV.copy(this.td.p[this.td.at(nr.idx + Math.round(8 * this.td.perUnit))]); if (tg) aim.addScaledVector(this.td.n[nr.idx], clamp(tg.lat || 0, -HALF, HALF) * 0.6); }
        aim.sub(p.pos).setY(0).normalize().multiplyScalar(62); p.vel.lerp(aim, Math.min(1, dt * 6)); p.m.rotation.x += dt * 12; if (p.t > 8) p.dead = true;
        if (rnd() < 0.6) this.glowP.emit(p.pos, new V3((rnd() - 0.5), rnd(), (rnd() - 0.5)), 0.4, new THREE.Color(3.5, 1.2, 2.2), 0.09);
      }
      p.pos.addScaledVector(p.vel, dt); p.pos.y = 1.1; p.m.position.copy(p.pos);
      for (const k of this.karts) { if (p.dead || (k === p.owner && p.t < 1.2)) continue; if (k.pos.distanceToSquared(p.pos) < 5) { if (k !== p.owner) { const ok = this._hit(k, 'spin'); if (ok && p.owner.isPlayer) this.events.push({ type: 'feed', text: `¡Le diste a ${CHARS[k.id].name}!` }); p.dead = true; } } }
      const nr = this.td.nearest(p.pos, p.idx); p.idx = nr.idx; if (Math.abs(nr.lat) > WALL + 2) p.dead = true;
      if (p.dead) this.scene.remove(p.m);
    }
    this.projectiles = this.projectiles.filter(p => !p.dead);
  }
  _fx(dt) {
    const C = THREE.Color; const th = this.world.th;
    for (const k of this.karts) {
      const near = k.pos.distanceToSquared(this.player.pos) < 6400; if (!near) continue;
      if (this.lowFx && !k.isPlayer && (k.pos.distanceToSquared(this.camera.position) > 900 || rnd() < 0.5)) continue;
      fwd(k.heading + k.visDrift, tmpV); const side = tmpV2.set(tmpV.z, 0, -tmpV.x); const spd = Math.abs(k.speed);
      const wheel = (s) => k.pos.clone().addScaledVector(tmpV, -1.25).addScaledVector(side, s * 1.3).setY(0.35 + k.y);
      // derrape: chispas del color de la carga, brillo en llantas y humo
      if (k.drift) {
        const col = [new C(2.2, 2.2, 2.4), new C(0.5, 1.5, 6), new C(6, 2, 0.3), new C(5, 0.8, 4.2)][k.driftStage];
        for (const s of [-1, 1]) { const w = wheel(s);
          if (k.driftStage > 0) { this.glowS.emit(w, new V3(0, 0, 0), 0.06, col, 1.6 + Math.random() * 0.8);
            for (let i = 0; i < 1 + k.driftStage; i++) this.glowS.emit(w, new V3((rnd() - 0.5) * 5 + side.x * s * 3, 2 + rnd() * 4, (rnd() - 0.5) * 5 + side.z * s * 3).addScaledVector(tmpV, -5), 0.35, col, 0.35 + rnd() * 0.3, { grav: 16 }); }
          if (rnd() < 0.6) this.smoke.emit(w.clone().setY(0.4), new V3((rnd() - 0.5), 1 + rnd(), (rnd() - 0.5)).addScaledVector(tmpV, -2), 0.8, th.night ? new C(0.6, 0.6, 0.7) : new C(0.95, 0.95, 0.97), 1.0, { grow: 3.2, alpha: 0.38, drag: 1.5 }); }
      }
      if (k.isPlayer) { const bo = k.boost > 0; if (bo && !k._wasBoost) this.events.push({ type: 'boostfx' }); k._wasBoost = bo; }
      // turbo: llamarada brillante, brasas y estela de humo
      if (k.boost > 0) { const ex = k.pos.clone().addScaledVector(tmpV, -2.5).setY(1.3 + k.y);
        let c1 = new C(6, 2.2, 0.4), c2 = new C(5, 1.6 + rnd(), 0.3); const tr = k.isPlayer && this.trail;
        if (tr) { if (tr.rainbow) { c1 = new C().setHSL((this.time * 0.8) % 1, 1, 0.5).multiplyScalar(5); c2 = new C().setHSL((this.time * 0.8 + 0.15 + rnd() * 0.2) % 1, 1, 0.5).multiplyScalar(4.5); } else { c1 = new C(...tr.col); c2 = new C(...tr.col).multiplyScalar(0.8 + rnd() * 0.3); } }
        this.glowS.emit(ex, new V3(0, 0, 0), 0.05, c1, 3.2 + Math.random());
        this.glowS.emit(ex, tmpV.clone().multiplyScalar(-10).add(new V3((rnd() - 0.5) * 3, rnd() * 2, (rnd() - 0.5) * 3)), 0.3, c2, 0.5, { grow: 0.1 });
        if (tr) for (let i = 0; i < 2; i++) this.glowS.emit(ex.clone().add(new V3((rnd() - 0.5) * 1.5, rnd() - 0.3, (rnd() - 0.5) * 1.5)), tmpV.clone().multiplyScalar(-4), 0.7, c2, 0.4);
        if (rnd() < 0.5) this.smoke.emit(ex, tmpV.clone().multiplyScalar(-3).add(new V3(0, 1.5, 0)), 0.9, new C(0.55, 0.55, 0.6), 1.2, { grow: 3.5, alpha: 0.3, drag: 1 }); }
      // tierra/nieve/arena fuera de pista y polvo suave a alta velocidad
      if (k.offroad && spd > 12 && rnd() < 0.6 && k.pos.distanceToSquared(this.camera.position) < 2500) { const pc = th.snow ? new C(0.85, 0.9, 1) : th.ocean ? new C(0.8, 0.68, 0.42) : th.lava ? new C(0.25, 0.16, 0.13) : rnd() < 0.5 ? new C(0.35, 0.6, 0.2) : new C(0.42, 0.32, 0.22); const w = wheel(rnd() < 0.5 ? -1 : 1); this.solidP.emit(w.setY(0.3 + k.y), new V3((rnd() - 0.5) * 5, 3 + rnd() * 4, (rnd() - 0.5) * 5).addScaledVector(tmpV, -4), 0.7, pc, 0.16, 12); }
      if (k.offroad && spd > 8) { const col = th.snow ? new C(0.97, 0.98, 1) : th.ocean ? new C(0.9, 0.8, 0.55) : th.lava ? new C(0.35, 0.22, 0.18) : new C(0.55, 0.45, 0.3); for (const s of [-1, 1]) this.smoke.emit(wheel(s), new V3((rnd() - 0.5) * 3, 2 + rnd() * 2.5, (rnd() - 0.5) * 3).addScaledVector(tmpV, -3), 0.7, col, 0.8, { grow: 2.6, alpha: 0.65, grav: 3 }); }
      else if (spd > 32 && rnd() < 0.25) this.smoke.emit(wheel(rnd() < 0.5 ? -1 : 1), new V3(0, 0.6, 0).addScaledVector(tmpV, -2), 0.5, new C(0.85, 0.85, 0.88), 0.8, { grow: 2.2, alpha: 0.14 });
      // mareado: estrellitas girando
      if (k.spin > 0 && rnd() < 0.7) { const a = this.time * 9 + rnd(); this.starsP.emit(k.pos.clone().add(new V3(Math.cos(a) * 1.3, 4.2 + k.y, Math.sin(a) * 1.3)), new V3(-Math.sin(a) * 3, 0.5, Math.cos(a) * 3), 0.45, new C(3.2, 2.7, 0.6), 0.55); }
      if (k.golden > 0 && rnd() < 0.8) this.starsP.emit(k.pos.clone().add(new V3((rnd() - 0.5) * 3, 1 + rnd() * 2.5, (rnd() - 0.5) * 3)), new V3(0, 2, 0), 0.6, new C(4, 3.2, 0.8), 0.5);
      if (k.shield > 0 && rnd() < 0.3) this.glowS.emit(k.pos.clone().add(new V3((rnd() - 0.5) * 4, 1 + rnd() * 3, (rnd() - 0.5) * 4)), new V3(0, 0.5, 0), 0.6, new C(0.6, 2.4, 2.6), 0.35);
    }
  }
  _ambient(dt) {
    const th = this.world.th; const p = this.player.pos; const C = THREE.Color; this._amb = (this._amb || 0) + dt; if (this._amb < 0.05) return; this._amb = 0;
    const at = () => new V3(p.x + (rnd() - 0.5) * 70, 1 + rnd() * 12, p.z + (rnd() - 0.5) * 70);
    if (th.space) this.glowS.emit(at(), new V3((rnd() - 0.5), (rnd() - 0.5), (rnd() - 0.5)), 3, new C().setHSL(rnd(), 0.8, 0.7).multiplyScalar(2.2), 0.25);
    else if (th.night || th.lamps) this.glowS.emit(at().setY(0.8 + rnd() * 4), new V3((rnd() - 0.5) * 1.5, (rnd() - 0.5) * 0.8, (rnd() - 0.5) * 1.5), 3.5, new C(2.4, 3, 0.6), 0.22);
    else if (th.lava) this.glowS.emit(at().setY(0.5), new V3((rnd() - 0.5), 2 + rnd() * 2, (rnd() - 0.5)), 3, new C(5, 1.4, 0.2), 0.18);
    else if (th.snow) this.smoke.emit(at().setY(8 + rnd() * 8), new V3(0.6, -2.2, 0.3), 5, new C(1, 1, 1), 0.28, { alpha: 0.9 });
    else this.smoke.emit(at(), new V3((rnd() - 0.5) * 1.2, 0.3, (rnd() - 0.5) * 1.2), 4, new C(1, 0.97, 0.8), 0.16, { alpha: 0.8 });
  }
  _burst(pos, kind) {
    const C = THREE.Color;
    if (kind === 'box') { for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2; this.glowS.emit(pos, new V3(Math.cos(a) * 9, (rnd() - 0.3) * 4, Math.sin(a) * 9), 0.45, new C().setHSL(i / 24, 1, 0.6).multiplyScalar(3), 0.6, { drag: 3 }); }
      for (let i = 0; i < 18; i++) this.smoke.emit(pos, new V3((rnd() - 0.5) * 10, 3 + rnd() * 7, (rnd() - 0.5) * 10), 1.0, new C().setHSL(rnd(), 0.9, 0.6), 0.45, { grav: 12, alpha: 1 });
      this.glowS.emit(pos, new V3(0, 0, 0), 0.15, new C(3, 3, 3), 6); }
    else if (kind === 'coin') { for (let i = 0; i < 8; i++) this.starsP.emit(pos, new V3((rnd() - 0.5) * 6, rnd() * 6, (rnd() - 0.5) * 6), 0.5, new C(4, 3, 0.8), 0.45, { grav: 6 }); }
    else if (kind === 'hit') { for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; this.starsP.emit(pos, new V3(Math.cos(a) * 7, 3 + rnd() * 3, Math.sin(a) * 7), 0.7, new C(3.5, 3, 0.6), 0.9, { grav: 8, drag: 1.5 }); } this.glowS.emit(pos, new V3(), 0.12, new C(4, 3.5, 2), 5); }
    else if (kind === 'boom') { const ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.35, 8, 40), new THREE.MeshBasicMaterial({ color: new C(4, 1.6, 0.4), toneMapped: false, transparent: true, depthWrite: false })); ring.rotation.x = Math.PI / 2; ring.position.copy(pos).setY(0.6); this.scene.add(ring); this.fxL.push({ t: 0, T: 0.5, up: (f) => { const sc = 1 + f * 9; ring.scale.set(sc, sc, 1 + f * 2); ring.material.opacity = 1 - f; if (f >= 1) { this.scene.remove(ring); ring.geometry.dispose(); ring.material.dispose(); } } }); for (let i = 0; i < 16; i++) this.solidP.emit(pos.clone(), new V3((rnd() - 0.5) * 18, 6 + rnd() * 10, (rnd() - 0.5) * 18), 1.1, new C(0.18, 0.15, 0.14), 0.3, 26); this.glowS.emit(pos, new V3(), 0.25, new C(6, 2, 0.4), 12); for (let i = 0; i < 30; i++) this.glowS.emit(pos, new V3((rnd() - 0.5) * 16, rnd() * 10, (rnd() - 0.5) * 16), 0.6, new C(5, 1.5 + rnd(), 0.3), 0.7, { grav: 10 }); for (let i = 0; i < 12; i++) this.smoke.emit(pos, new V3((rnd() - 0.5) * 6, 3 + rnd() * 4, (rnd() - 0.5) * 6), 1.4, new C(0.3, 0.28, 0.3), 2, { grow: 6, alpha: 0.6, drag: 1.5 }); }
  }
  _syncMeshes(dt) {
    for (const k of this.karts) {
      k.visDrift += ((k.drift * 0.42) - k.visDrift) * Math.min(1, dt * 8);
      const m = k.mesh; m.position.set(k.pos.x, k.y, k.pos.z);
      if (k.squash > 0) k.squash = Math.max(0, k.squash - dt * 1.2); const sq = Math.sin(k.squash * 15) * k.squash; m.scale.set(1 + sq * 0.5, 1 - sq, 1 + sq * 0.5);
      k.shadow.position.set(k.pos.x, 0.07, k.pos.z); k.shadow.rotation.z = k.heading; const ss = 1 - Math.min(0.5, k.y * 0.15); k.shadow.scale.set(ss, ss, 1); m.rotation.y = k.heading + k.visDrift + (k.spin > 0 ? k.spinAng : 0);
      m.rotation.z = -k.steer * 0.05 * clamp(k.speed / 30, 0, 1) - k.drift * 0.05; m.rotation.x = k.boost > 0 ? -0.04 : 0;
      const ud = m.userData, spinW = k.speed * dt; for (const w of k.front) { if (k.front.length > 1) w.rotation.y = k.steer * 0.45; w.rotation.x += spinW / (w.userData.r || 0.45); } if (ud.rear) for (const w of ud.rear) w.rotation.x += (spinW + (k.drift && k.speed > 10 ? dt * 6 : 0)) / (w.userData.r || 0.5);
      const ch = ud.char; if (ch && ch.userData.base) { const B = ch.userData.base, sp = clamp(Math.abs(k.speed) / 40, 0, 1); const ht = (k.hitT || 0) > 0 ? (k.hitT -= dt) : 0; let rz = k.steer * 0.2 * sp + k.drift * 0.16, rx = (k.boost > 0 ? 0.14 : 0) - (k.acc || 0) * 0.04, ry = 0, y = B.y + Math.abs(Math.sin(this.time * 18 + k.pos.x)) * (k.offroad ? 0.06 : 0.012) * sp + k.squash * 0.6;
        if (ht > 0) { rz += Math.sin(ht * 30) * 0.35 * ht; ry = Math.sin(ht * 20) * 0.5 * ht; y += ht * 0.3; }
        if (k.finished) { const t = this.time - (k.finT || this.time); if (k.place <= 3) { y += Math.abs(Math.sin(t * 7)) * 0.35; ry = Math.sin(t * 3) * 0.6; } else { rz = 0.1; rx = 0.15; } }
        { const md = ht > 0 || k.spin > 0 ? 2 : k.finished ? (k.place <= 3 ? 1 : 3) : (k.boost > 0 || k.trick > 0 || (k.air && k.gliding)) ? 1 : 0; animPilot(ch, dt, { mood: md, steer: k.steer, cheer: (k.finished && k.place <= 3) || k.trick > 0 ? 1 : 0 }); }
        if (k.air && !k.gliding) { rx -= 0.25; y += 0.08; } if (k.trick > 0) ry += (1 - k.trick) * Math.PI * 2;
        ch.rotation.x += (rx - ch.rotation.x) * Math.min(1, dt * 10); ch.rotation.z += (rz - ch.rotation.z) * Math.min(1, dt * 10); ch.rotation.y = ry; ch.position.y = y; }
      const fl = k.boost > 0; for (const f of k.flames) { f.visible = fl; if (fl) f.scale.set(1, 0.8 + Math.random() * 0.5, 1); }
      k.shieldMesh.visible = k.shield > 0; if (k.shield > 0) k.shieldMesh.rotation.y += dt;
      const shr = k.shrink > 0 ? 0.6 : 1; m.scale.multiplyScalar(shr);
      if (!k.bulletMesh) { k.bulletMesh = IT.bulletShell(); k.bulletMesh.scale.setScalar(3.2); k.bulletMesh.rotation.y = -Math.PI / 2; k.bulletMesh.position.y = 1.6; k.bulletMesh.visible = false; m.add(k.bulletMesh); }
      if (!k.starMesh) { k.starMesh = IT.superStar(); k.starMesh.scale.setScalar(0.9); k.starMesh.position.y = 4.2; k.starMesh.visible = false; m.add(k.starMesh); k.iceMesh = IT.iceBlock(); k.iceMesh.visible = false; m.add(k.iceMesh); }
      k.starMesh.visible = k.star > 0; if (k.star > 0) k.starMesh.rotation.y += dt * 5; k.iceMesh.visible = k.frozen > 0;
      k.bulletMesh.visible = k.bullet > 0; m.visible = !(k.ghost > 0 && Math.floor(this.time * 14) % 3 === 0);
      k.glider.visible = k.gliding; if (k.gliding) { k.glider.scale.x = Math.min(1, k.glider.scale.x + dt * 4); k.glider.rotation.z = -k.steer * 0.25; } else k.glider.scale.x = 0.05;
      if (k.trick > 0) m.rotation.x = -(1 - k.trick / 0.5) * Math.PI * 2;
      k.shadow.visible = !(this.space && Math.abs(k.lat || 0) > HALF + 1) && k.y < 12;
    }
  }
  _camera(dt) {
    const p = this.player; const cam = this.camera;
    if (this.podium) { const P = this.podium; P.t += dt; const ang = P.ang + Math.sin(P.t * 0.35) * 0.35; const por = this.aspect < 1; const R = por ? 23 : 13.5; cam.position.set(P.c.x + Math.sin(ang) * R, P.c.y + (por ? 5.5 : 4.2), P.c.z + Math.cos(ang) * R); cam.lookAt(P.c.x, P.c.y + (por ? 3.4 : 2.4), P.c.z); cam.fov = por ? 60 : 46; cam.updateProjectionMatrix(); this._podiumFx(dt); return; }
    if (this.state === 'intro') { this.introT += dt; const a = Math.min(1, this.introT / 3.4); const e = a * a * (3 - 2 * a); const ang = p.heading + Math.PI * (1 - e); fwd(ang, tmpV); const want = tmpV2.copy(p.pos).addScaledVector(tmpV, -(9 + 7 * (1 - e))); want.y = 3.6 + 2 * (1 - e); this.camPos.lerp(want, 1 - Math.exp(-dt * 5)); fwd(p.heading, tmpV); this.camLook.copy(p.pos).addScaledVector(tmpV, 6 * e).setY(1.4); }
    else if (this.state === 'finished') { this.orbit = (this.orbit || 0) + dt * 0.4; const ang = p.heading + Math.PI + this.orbit; fwd(ang, tmpV); const want = tmpV2.copy(p.pos).addScaledVector(tmpV, 9); want.y = 3.2; this.camPos.lerp(want, 1 - Math.exp(-dt * 2)); this.camLook.copy(p.pos).setY(1.5); }
    else { const h = p.heading + p.visDrift * 0.45 + (p.spin > 0 ? 0 : 0); fwd(h, tmpV); const portrait = this.aspect < 1; const back = (portrait ? 9.4 : 7.6) + (p.boost > 0 ? 1.2 : 0); const want = tmpV2.copy(p.pos).addScaledVector(tmpV, -back); want.y = (portrait ? 4.1 : 2.95) + p.y + (p.gliding ? 1.5 : 0); this.camPos.lerp(want, 1 - Math.exp(-dt * 7)); const look = p.pos.clone().addScaledVector(tmpV, 9); look.y = 1.55 + p.y; this.camLook.lerp(look, 1 - Math.exp(-dt * 10)); }
    cam.position.copy(this.camPos); cam.lookAt(this.camLook);
    if (this.shake > 0) { this.shake = Math.max(0, this.shake - dt); const s = this.shake * 0.6; cam.position.x += (Math.random() - 0.5) * s; cam.position.y += (Math.random() - 0.5) * s; cam.rotation.z += (Math.random() - 0.5) * s * 0.05; }
    const fov = (this.aspect < 1 ? 84 : 66) + clamp(Math.abs(p.speed) / 50, 0, 1) * 8 + (p.boost > 0 ? 9 : 0); cam.fov += (fov - cam.fov) * Math.min(1, dt * 4); cam.updateProjectionMatrix();
  }
  results() {
    this._ranking(); const res = this.order.map((k, i) => ({ id: k.id, place: i + 1, time: k.finished ? k.finishTime : null, isPlayer: k.isPlayer }));
    return { list: res, player: res.find(r => r.isPlayer), coins: this.player.coins, bonus: this.bonus || 0, bossDown: this.bossDown || null, boss: this.boss ? { name: this.boss.name } : null, stats: { ...this.st, coins: this.coinsGot || 0 } };
  }
  hud() { const p = this.player; return { boost: p.boost > 0, speed01: clamp(Math.abs(p.speed) / 52, 0, 1), lap: clamp(p.lap, 1, LAPS), laps: LAPS, place: p.place, n: this.karts.length, coins: p.coins, item: p.roulette > 0 ? 'roulette' : p.item, count: p.count, time: this.state === 'intro' ? 0 : (p.finished ? p.finishTime : this.time - this.raceStart), drift: p.drift ? p.driftStage : -1, charge: p.driftCharge, order: this.order || this.karts, golden: p.golden > 0, shield: p.shield > 0, state: this.state, countdown: this.countdown }; }
  dispose() { audio.stopEngine(); audio.setTempo(1); this.scene.traverse(o => { if (o.isMesh || o.isInstancedMesh || o.isPoints) { o.geometry?.dispose?.(); } }); while (this.scene.children.length) this.scene.remove(this.scene.children[0]); }
}
