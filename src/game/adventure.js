// Modo Aventura a pie — Mundo 1: Islas del Cielo.
// El piloto recorre islas flotantes, junta gemas, rompe cajas, derrota monstruos
// y recupera 3 cristales para abrir el portal. Controles: moverse, saltar (doble salto) y golpear.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import * as MON from '../engine/monsters.js';
import { makeCharacter, bakeGroup, animFace, placeOnTrack } from '../engine/engine.js';
import { buildWorld } from '../engine/world.js';
import { audio } from '../audio/audio.js';

const V3 = THREE.Vector3; const rnd = Math.random;
const std = (c, r = 0.6, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
const glowM = (c, k = 2.2) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), toneMapped: false });
const at = (m, x, y, z) => { m.position.set(x, y, z); return m; };
const GRAV = 30, JUMP = 11.5, SPEED = 9.5;

// ---------- mundos ----------
// Cada mundo es un valle nuevo con un sendero recto (no es una pista de karts), construido con el mismo motor
// gráfico de las pistas: terreno, árboles 3D, pasto, cielo, luz y sombras. s = metros por el sendero, lat = metros a un lado.
export const WORLDS = [
  { id: 'w1', n: 1, name: 'Valle Verde', theme: 'park', music: 'park', len: 640, every: 34, slime: [0x5fe36a, 0xff5fd2, 0x5fb8ff], golem: 0x7a7f8a, npc: 'rubi', boss: 'Gólem de Piedra' },
  { id: 'w2', n: 2, name: 'Picos Nevados', theme: 'snow', music: 'snow', len: 720, every: 28, slime: [0x9fe3ff, 0xffffff, 0x7f9fff], golem: 0x9ab8e8, npc: 'freya', boss: 'Gólem de Hielo' },
  { id: 'w3', n: 3, name: 'Bosque de Otoño', theme: 'autumn', music: 'park', len: 800, every: 24, slime: [0xff9f3a, 0xd7261e, 0xffd23f], golem: 0x8a6a4a, npc: 'jade', boss: 'Gólem de Raíces' }
];
const X0 = -900, Z0 = -420;
// Recorrido por secciones (s en metros): inicio → arena 1 → barras giratorias → río con plataformas → arena 2
// → avalancha de rocas → campo de pinchos → arena del jefe → portal. Las arenas se cierran con muros de energía
// hasta derrotar todas las oleadas: no se pueden esquivar.
function makeLevel(w) {
  const k = w.len / 640, S = (v) => Math.round(v * k), n = w.n;
  const coin = []; const arc = (s0, lat, cnt, h = 2.2, gap = 1.6) => { for (let i = 0; i < cnt; i++) { const t = cnt > 1 ? i / (cnt - 1) : 0.5; coin.push([s0 + i * gap, lat, 1.1 + Math.sin(t * Math.PI) * h]); } };
  arc(18, 0, 5, 0.6); arc(S(62), 0, 4, 0.3);
  const spinners = [S(178), S(205)].map((s0, i) => ({ s: s0, len: 6.5, sp: (1.5 + n * 0.25) * (i % 2 ? -1 : 1) })); spinners.forEach(sp => arc(sp.s - 2, 0, 5, 2.4, 1));
  const river = { s0: S(232), s1: S(270) }; const rp = []; for (let i = 0, z = river.s0 + 4; z < river.s1 - 2; z += 6, i++) rp.push({ s: z, lat: i % 2 ? 2.5 : -2.5, mv: i % 2 === 1 ? { ax: 'x', a: 2.6 + n * 0.4, sp: 0.9 + n * 0.15 } : null }); rp.forEach(p => coin.push([p.s, p.lat, 2.4]));
  const boulders = { s0: S(382), s1: S(452), every: Math.max(1.1, 2.2 - n * 0.3) }; arc(S(400), 0, 6, 0.8, 3); arc(S(430), 0, 6, 0.8, 3);
  const spikes = []; for (let i = 0; i < 6 + n * 2; i++) spikes.push({ s: S(468) + i * 4.2, lat: ((i * 7) % 5 - 2) * 1.3, ph: i * 0.55 }); arc(S(470), 0, 6, 0.4, 4);
  const W = (a) => a; const sl = (c) => ['slime', c]; const gb = ['goblin'];
  const arenas = [
    { s0: S(90), s1: S(146), waves: [[sl(w.slime[0]), sl(w.slime[1]), sl(w.slime[0]), ...(n > 1 ? [sl(w.slime[2])] : [])], [sl(w.slime[2]), sl(w.slime[1]), gb, gb, ...(n > 2 ? [gb] : [])]] },
    { s0: S(300), s1: S(356), waves: [[gb, gb, sl(w.slime[0]), sl(w.slime[1]), ...(n > 1 ? [gb] : [])], [gb, gb, gb, sl(w.slime[2]), sl(w.slime[0]), ...(n > 2 ? [gb, gb] : [])]] },
    { s0: S(530), s1: S(596), boss: 1, waves: [[['golem', w.golem, 1]], [gb, gb, sl(w.slime[0])]] }
  ];
  arenas.forEach(a => arc(a.s1 + 4, 0, 5, 0.3));
  return { name: w.name, world: 'MUNDO ' + n, coins: coin, crates: [[S(58), 2, 0], [S(59.5), 2, 0], [S(58.7), 2, 1.3], [S(160), -2, 0], [S(290), 2, 0], [S(370), -2, 0], [S(510), 2, 0], [S(511.5), 2, 0]],
    enemies: [[S(64), 'slime', -1.5, w.slime[0]], [S(68), 'slime', 1.5, w.slime[1]], [S(285), 'goblin', 0]],
    hearts: [[S(158), 0], [S(372), 0], [S(520), 0]], checkpoints: [6, S(160), S(282), S(372), S(522)], spinners, river, riverPlats: rp, boulders, spikes, arenas,
    towers: [{ s: S(196), lat: 12, steps: 5, chest: 1 }, { s: S(500), lat: -12, steps: 5 + n, crystal: 1, mover: 1 }], npc: [10, 4.5], portal: [w.len - 10, 0] };
}
// sendero recto: el tramo jugable va en línea recta; la curva solo cierra el circuito lejos, detrás de las montañas
function pathCurve() { return new THREE.CatmullRomCurve3([[-900, -700], [-900, -380], [-900, -60], [-900, 260], [-900, 540], [-700, 1150], [500, 1350], [1350, 600], [1350, -600], [500, -1350], [-700, -1250]].map(([x, z]) => new V3(x, 0, z)), true, 'centripetal'); }

export class Adventure {
  constructor(renderer, { charId, ui, onExit, onWin, isTouch, world, nature, quality = 'alta' }) {
    this.renderer = renderer; this.ui = ui; this.onExit = onExit; this.onWin = onWin; this.isTouch = isTouch;
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(55, 1, 0.1, 900);
    this.t = 0; this.hearts = 3; this.maxHearts = 3; this.gems = 0; this.crystals = 0; this.lost = 0; this.state = 'intro'; this.cp = 0; this.keys = {}; this.joy = { x: 0, y: 0 }; this.camYaw = 0; this.fx = [];
    this.W = world; this.LV = makeLevel(world); this.nature = nature; this.quality = quality;
    this._env(); this._level(); this._player(charId); this._hud(); this._input();
    audio.playMusic(world.music || 'park');
  }
  // ---------- ambiente: el mismo mundo de las pistas de karts ----------
  _env() {
    this.curve = pathCurve();
    const low = this.quality === 'baja' || this.isTouch;
    let u0 = 1, u1 = 0; for (let i = 0; i <= 400; i++) { const q = this.curve.getPointAt(i / 400); if (Math.abs(q.x - X0) < 3 && q.z > Z0 - 60 && q.z < Z0 + this.W.len + 60) { u0 = Math.min(u0, i / 400); u1 = Math.max(u1, i / 400); } }
    this.world = buildWorld(this.scene, this.renderer, { nature: this.nature, theme: this.W.theme, curve: this.curve, path: true, bandU: [u0, u1], treeArea: [X0, Z0 + this.W.len / 2, 360, this.W.len + 300], ramps: [], gaps: [], treeCount: low ? 320 : 750, grass: low ? 1800 : 11000, shadowSize: low ? 1024 : 2048, sunElev: 34 });
    this.sun = this.world.light;
  }
  _T(s, lat = 0) { const p = new V3(X0 - lat, 0, Z0 + s); p.y = this._terrain(p.x, p.z); return { p, yaw: 0 }; }
  _terrain(x, z) { const w = this.world; return w.hAt ? Math.max(0, w.hAt(x, z, w.dist(x, z))) : 0; }
  // ---------- nivel ----------
  _level() {
    const s = this.scene, L = this.LV; this.plats = []; this.trees = [];
    const platMat = [std(0xffb21f, 0.35), std(0x4fb8ff, 0.35), std(0xb98cff, 0.35)], stone = std(0x9a8a7a, 0.85);
    const addPlat = this._addPlat = (x, z, top, r, k, mv) => { const g = new THREE.Group(); g.position.set(x, top, z); const tp = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.94, 0.7, 28), platMat[k % 3]); tp.position.y = -0.35; g.add(tp); const rim = new THREE.Mesh(new THREE.TorusGeometry(r * 0.97, 0.08, 6, 28), glowM(0xffffff, 1.2)); rim.rotation.x = Math.PI / 2; rim.position.y = 0.02; g.add(rim); const st = new THREE.Mesh(new THREE.ConeGeometry(r * 0.85, 1.8, 10), stone); st.material.flatShading = true; st.rotation.x = Math.PI; st.position.y = -1.6; g.add(st); g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); s.add(g); this.plats.push({ c: 1, r, g, bx: x, by: top, bz: z, dx: 0, dy: 0, dz: 0, mv }); return g; };
    this._towerTops = [];
    for (const tw of L.towers) { const base = this._T(tw.s, tw.lat).p; const dir = new V3(0, 0, 1); const side = new V3(-dir.z, 0, dir.x);
      for (let i = 0; i < tw.steps; i++) { const a = i * 1.0 + Math.PI; const x = base.x + Math.cos(a) * 5.6 * side.x + Math.sin(a) * 5.6 * dir.x, z = base.z + Math.cos(a) * 5.6 * side.z + Math.sin(a) * 5.6 * dir.z; addPlat(x, z, base.y + 1.1 * (i + 1), 2.8, i, tw.mover && i === tw.steps - 2 ? { ax: 'y', a: 1.1, sp: 0.9 } : null); }
      const topY = base.y + 1.1 * (tw.steps + 1) + 0.3; addPlat(base.x, base.z, topY, 4.2, 2);
      // trampolín al pie de la torre: te lanza directo arriba
      const padP = this._T(tw.s - 6, tw.lat > 0 ? 4.5 : -4.5).p; const pad = new THREE.Group(); pad.add(at(new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.7, 0.3, 28), std(0x2a1b5e, 0.4)), 0, 0.15, 0)); const ring = new THREE.Mesh(new THREE.TorusGeometry(1.25, 0.12, 8, 32), glowM(0x19ffb0, 2.6)); ring.rotation.x = Math.PI / 2; ring.position.y = 0.32; pad.add(ring); for (let k = 0; k < 2; k++) { const ar = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.6, 3), glowM(0x19ffb0, 2.2)); ar.position.set(0, 0.6 + k * 0.7, 0); pad.add(ar); } pad.position.copy(padP); s.add(pad); (this.pads ||= []).push({ m: pad, x: padP.x, y: padP.y, z: padP.z, tx: base.x, tz: base.z, ty: topY }); const col = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.6, topY - base.y, 14), std(0xd8d0e8, 0.5)); col.position.set(base.x, base.y + (topY - base.y) / 2 - 0.7, base.z); col.castShadow = true; s.add(col); this._towerTops.push({ ...tw, x: base.x, y: topY, z: base.z }); }
    // banderas de control
    this.cps = L.checkpoints.map(u => { const q = this._T(u, 4); return [q.p.x, q.p.y, q.p.z]; });
    this.flags = this.cps.map(([x, y, z], i) => { const f = new THREE.Group(); f.add(at(new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 3.6, 8), std(0xe8e8f0, 0.3, 0.6)), 0, 1.8, 0)); const cl = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1), new THREE.MeshStandardMaterial({ color: i === 0 ? 0x19d3c5 : 0x8a8aa0, side: THREE.DoubleSide })); cl.position.set(0.75, 3.05, 0); f.add(cl); f.position.set(x, y, z); s.add(f); return { f, cl, x, y, z }; });
    const P3 = (arr) => arr.map(([u, lat, up = 0]) => { const q = this._T(u, lat).p; return [q.x, q.y + up, q.z]; });
    L.gemsW = P3(L.coins); L.cratesW = P3(L.crates); L.heartsW = P3(L.hearts.map(([u, l]) => [u, l, 1.4]));
    const ct = this._towerTops.find(t => t.crystal); L.crystalsW = [{ from: 'boss' }, { chest: 1 }, { at: [ct.x, ct.y + 1.6, ct.z] }];
    const chT = this._towerTops.find(t => t.chest); L.chestW = [chT.x, chT.y, chT.z];
    const np = this._T(L.npc[0], L.npc[1]).p; L.npcW = [np.x, np.y, np.z]; const pp = this._T(L.portal[0], L.portal[1]); L.portalW = [pp.p.x, pp.p.y, pp.p.z]; L.portalYaw = pp.yaw;
    L.enemiesW = L.enemies.map(([u, t, lat, col, boss]) => { const q = this._T(u, lat).p; return { t, x: q.x, z: q.z, col, boss }; });
    // gemas
    // gemas
    // monedas doradas con estrella (en vez de gemas)
    const cg = new THREE.CylinderGeometry(0.5, 0.5, 0.12, 28); cg.rotateZ(Math.PI / 2); const cm = new THREE.MeshStandardMaterial({ color: 0xffc94a, metalness: 1, roughness: 0.22, emissive: 0x6a4a00, emissiveIntensity: 0.6 });
    const sg = new THREE.ExtrudeGeometry((() => { const sh = new THREE.Shape(); for (let i = 0; i <= 10; i++) { const a = i / 10 * Math.PI * 2 + Math.PI / 2, rr = i % 2 ? 0.13 : 0.3; i ? sh.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : sh.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); } return sh; })(), { depth: 0.05, bevelEnabled: false }); sg.rotateY(Math.PI / 2); sg.translate(0.06, 0, 0); const sm = new THREE.MeshStandardMaterial({ color: 0xfff1a0, metalness: 1, roughness: 0.1, emissive: 0xffd23f, emissiveIntensity: 0.7 });
    this._coinMesh = () => { const g = new THREE.Group(); g.add(new THREE.Mesh(cg, cm)); const st = new THREE.Mesh(sg, sm); g.add(st); const st2 = st.clone(); st2.rotation.y = Math.PI; g.add(st2); g.traverse(o => { if (o.isMesh) o.castShadow = true; }); return g; };
    this.gemL = L.gemsW.map(([x, y, z], i) => { const m = this._coinMesh(); m.position.set(x, y, z); s.add(m); return { m, x, y, z, ph: i * 0.5 }; });
    this.gemTotal = this.gemL.length;
    // cajas
    this.crates = L.cratesW.map(([x, y, z]) => { const m = new THREE.Mesh(new RoundedBoxGeometry(1.3, 1.3, 1.3, 2, 0.08), std(0xc8843e, 0.8)); const bands = new THREE.Mesh(new THREE.BoxGeometry(1.34, 0.18, 1.34), std(0x6a4022, 0.8)); m.add(bands); m.position.set(x, y + 0.65, z); m.castShadow = true; s.add(m); return { m, x, y, z, hp: 1 }; });
    // corazones
    this.heartL = L.heartsW.map(([x, y, z]) => { const h = new THREE.Group(); for (const sx of [-1, 1]) h.add(at(new THREE.Mesh(new THREE.SphereGeometry(0.32, 16, 12), glowM(0xff3b6b, 1.5)), sx * 0.22, 0.12, 0)); const c = new THREE.Mesh(new THREE.ConeGeometry(0.47, 0.62, 4), glowM(0xff3b6b, 1.5)); c.rotation.z = Math.PI; c.position.y = -0.24; h.add(c); h.position.set(x, y, z); s.add(h); return { m: h, x, y, z }; });
    // cristales
    this.crystalL = [];
    const crystal = () => { const g = new THREE.Group(); const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.7, 0), new THREE.MeshPhysicalMaterial({ color: 0xb98cff, roughness: 0.02, clearcoat: 1, emissive: 0x8a4dff, emissiveIntensity: 0.9, flatShading: true })); m.scale.y = 1.7; g.add(m); const ring = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.06, 8, 32), glowM(0xb98cff, 2.6)); ring.rotation.x = Math.PI / 2; g.add(ring); return g; };
    this._crystal = crystal;
    for (const c of L.crystalsW) { if (c.at) { const m = crystal(); m.position.set(...c.at); s.add(m); this.crystalL.push({ m, x: c.at[0], y: c.at[1], z: c.at[2], free: true }); } }
    // cofre
    const ch = L.chestW; const chest = new THREE.Group(); chest.add(new THREE.Mesh(new RoundedBoxGeometry(2, 1.2, 1.3, 3, 0.1), std(0x8a4a22, 0.7))); const lid = new THREE.Group(); lid.position.set(0, 0.6, -0.65); const lm = new THREE.Mesh(new RoundedBoxGeometry(2, 0.45, 1.3, 3, 0.1), std(0x8a4a22, 0.7)); lm.position.set(0, 0.22, 0.65); lid.add(lm); chest.add(lid); for (const x of [-0.7, 0.7]) chest.add(at(new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.3, 1.36), std(0xffc94a, 0.2, 1)), x, 0.05, 0)); chest.position.set(ch[0], ch[1] + 0.6, ch[2]); chest.rotation.y = -0.6; chest.traverse(o => { if (o.isMesh) o.castShadow = true; }); s.add(chest); this.chest = { m: chest, lid, x: ch[0], y: ch[1], z: ch[2], open: false };
    // portal
    const [px, py, pz] = L.portalW; const portal = new THREE.Group(); portal.add(new THREE.Mesh(new THREE.TorusGeometry(3, 0.45, 16, 48), std(0x2a2e38, 0.3, 0.8))); this.portalRing = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.12, 8, 48), glowM(0x6a6a80, 1)); portal.add(this.portalRing); this.portalDisc = new THREE.Mesh(new THREE.CircleGeometry(2.55, 40), new THREE.MeshBasicMaterial({ color: 0x2a2a3a, transparent: true, opacity: 0.55, toneMapped: false })); portal.add(this.portalDisc); portal.position.set(px, py + 3.3, pz); portal.rotation.y = L.portalYaw; s.add(portal); this.portal = { m: portal, x: px, y: py, z: pz, open: false };
    // princesa con la misión
    const npc = makeCharacter(this.W.npc, { pose: 'stand' }); for (const a of npc.userData.arms || []) a.rotation.x = a.userData.arm > 0 ? -0.5 : 1.0; bakeGroup(npc); const nw = new THREE.Group(); nw.add(npc); npc.position.y = 0.93; nw.position.set(...L.npcW); nw.rotation.y = Math.PI * 0.75; s.add(nw); this.npc = nw;
    const ex = new THREE.Group(); ex.add(at(new THREE.Mesh(new RoundedBoxGeometry(0.34, 0.9, 0.22, 2, 0.08), glowM(0xffd23f, 2)), 0, 0.55, 0)); ex.add(new THREE.Mesh(new THREE.SphereGeometry(0.19, 12, 10), glowM(0xffd23f, 2))); ex.position.set(L.npcW[0], L.npcW[1] + 3.3, L.npcW[2]); this.npcY = L.npcW[1]; s.add(ex); this.npcEx = ex;
    // monstruos
    this._mkEnemy = (e) => { const m = e.t === 'golem' ? MON.golem(e.col || 0x7a7f8a) : e.t === 'goblin' ? MON.goblin() : MON.slime(e.col || 0x5fe36a); const sc = e.t === 'golem' ? 0.62 : e.t === 'goblin' ? 0.6 : 0.62; m.scale.setScalar(sc * (e.boss ? 1.25 : 1)); const y = this._groundAt(e.x, e.z, 200); m.position.set(e.x, y, e.z); m.traverse(o => { if (o.isMesh) o.castShadow = true; }); s.add(m);
      const hp = e.t === 'golem' ? 12 : e.t === 'goblin' ? 3 : 2; return { ...e, m, hx: e.x, hz: e.z, y, hp, max: hp, r: e.t === 'golem' ? 1.6 : 0.95, vy: 0, cd: 1 + rnd() * 2, hitT: 0, dead: false, ph: rnd() * 6, slam: 0 }; };
    this.enemies = L.enemiesW.map(this._mkEnemy);
    this._hazardsBuild();
    const bar = document.createElement('div'); this.bossBar = bar;
  }
  _groundAt(x, z, fromY, reach = 0.65, pad = 0) { let best = { top: this._terrain(x, z) }; for (const p of this.plats) { const px = p.bx + p.dx, pz = p.bz + p.dz, top = p.by + p.dy; let inside; if (p.c) { const dx = x - px, dz = z - pz; inside = dx * dx + dz * dz < (p.r + pad) * (p.r + pad); } else inside = Math.abs(x - px) < p.w / 2 && Math.abs(z - pz) < p.d / 2; if (inside && top <= fromY + reach && top > best.top) best = { top, p }; } return best.top; }
  _platAt(x, z, y) { for (const p of this.plats) { const px = p.bx + p.dx, pz = p.bz + p.dz, top = p.by + p.dy; if (Math.abs(top - y) > 0.08) continue; if (p.c ? (x - px) ** 2 + (z - pz) ** 2 < p.r * p.r : Math.abs(x - px) < p.w / 2 && Math.abs(z - pz) < p.d / 2) return p; } return null; }
  // ---------- jugador ----------
  _player(charId) {
    const c = makeCharacter(charId, { pose: 'rig' }); this.rigBake(c); this._sword(c); const g = new THREE.Group(); g.add(c); c.position.y = 0.93; this.scene.add(g);
    const st = this._T(2, 0); this.camYaw = st.yaw; this.pl = { g, c, pos: st.p.clone(), vel: new V3(), vy: 0, onGround: true, jumps: 0, face: 0, punch: 0, inv: 0, run: 0, walkT: 0 }; this.pl.face = st.yaw; g.position.copy(this.pl.pos);
    const sh = new THREE.Mesh(new THREE.CircleGeometry(0.6, 20), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.25, depthWrite: false })); sh.rotation.x = -Math.PI / 2; this.scene.add(sh); this.blob = sh;
  }
  _sword(c) { const arm = (c.userData.arms || []).find(a => a.userData.arm > 0); if (!arm) return; const sh = arm.userData.sh || [0.39, 0.64, 0]; const g = new THREE.Group(); g.position.set(0.3 - sh[0], 0.23 - sh[1], 0.69 - sh[2]);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.05, 1.35), glowM(0x7fe8ff, 2.6)); blade.position.z = 0.78; g.add(blade); const edge = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.25, 4), glowM(0xcff6ff, 3)); edge.rotation.x = Math.PI / 2; edge.position.z = 1.57; g.add(edge);
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.08, 0.1), std(0xffc94a, 0.2, 1)); guard.position.z = 0.08; g.add(guard); const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.28, 8), std(0x2a1b5e, 0.5)); hilt.rotation.x = Math.PI / 2; hilt.position.z = -0.08; g.add(hilt); g.rotation.x = -0.35; arm.add(g); this.swordG = g; }
  rigBake(c) { const u = c.userData; const E = []; c.traverse(o => { if (o.userData.eye) E.push(o); }); for (const e of E) bakeGroup(e, { shadow: false }); u.eyes = E; if (u.headPivot) bakeGroup(u.headPivot); for (const a of u.arms || []) bakeGroup(a); for (const l of u.legs || []) { bakeGroup(l.knee); bakeGroup(l.hip); } bakeGroup(c); }
  _animate(dt) {
    const P = this.pl, c = P.c, u = c.userData; const sp = Math.hypot(P.vel.x, P.vel.z) / SPEED; P.walkT += dt * (sp > 0.05 ? 3 + sp * 8 : 0); P.sp2 = (P.sp2 || 0) + (Math.min(1, sp) - (P.sp2 || 0)) * Math.min(1, dt * 8); const k = Math.min(1, dt * 14), air = !P.onGround;
    for (const l of u.legs || []) { const ph = P.walkT + (l.sx > 0 ? 0 : Math.PI); let hx = -Math.sin(ph) * 0.55 * P.sp2, kx = Math.max(0, Math.sin(ph + 1.2)) * 0.8 * P.sp2; if (air) { hx = P.vy > 0 ? (l.sx > 0 ? -1.1 : -0.3) : -0.5; kx = P.vy > 0 ? (l.sx > 0 ? 1.4 : 0.6) : 0.5; } l.hip.rotation.x += (hx - l.hip.rotation.x) * k; l.knee.rotation.x += (kx - l.knee.rotation.x) * k; }
    for (const a of u.arms || []) { const sx = a.userData.arm; const ph = P.walkT + (sx > 0 ? Math.PI : 0); let rx = 1.05 + Math.sin(ph) * 0.4 * P.sp2, rz = sx * 0.08; if (air) { rx = 0.3; rz = sx * 0.35; } if (P.punch > 0 && sx > 0) { const f = 1 - P.punch / 0.3; rx = -1.9 + f * 2.4; rz = (P.slashDir || 1) * (0.9 - f * 1.6); } if (P.punch > 0 && sx < 0) { rx = 0.6; rz = -0.4; } if (P.shootPose > 0 && sx < 0) { rx = -0.25; rz = 0; } a.rotation.x += (rx - a.rotation.x) * Math.min(1, dt * (P.punch > 0 ? 30 : 14)); a.rotation.z += (rz - a.rotation.z) * k; }
    P.shootPose = Math.max(0, (P.shootPose || 0) - dt); c.rotation.x = 0.07 * P.sp2 + (P.punch > 0 ? 0.1 : 0); c.rotation.y = P.punch > 0 && P.combo === 3 ? Math.sin((1 - P.punch / 0.42) * Math.PI) * 0.6 : 0; c.position.y = 0.93 + (P.onGround ? Math.abs(Math.sin(P.walkT)) * 0.03 * P.sp2 + Math.sin(this.t * 2) * 0.01 : 0);
    if (u.headPivot) u.headPivot.rotation.y = 0; animFace(c, dt, P.inv > 1 ? 2 : this.state === 'win' ? 1 : 0, 0);
    c.visible = !(P.inv > 0 && Math.floor(P.inv * 12) % 2 === 0);
  }
  // ---------- entrada ----------
  _input() {
    this._kd = (e) => { const k = e.key.toLowerCase(); if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault(); if (!this.keys[k]) { if (k === ' ') this._jump(); if (k === 'j' || k === 'x' || k === 'enter' || k === 'f') this._punch(); if (k === 'k' || k === 'l' || k === 'e' || k === 'shift') this._shoot(); if (k === 'escape' || k === 'p') this._pause(); } this.keys[k] = true; };
    this._ku = (e) => { this.keys[e.key.toLowerCase()] = false; };
    addEventListener('keydown', this._kd); addEventListener('keyup', this._ku);
    // arrastrar con el mouse o el dedo (lado derecho) gira la cámara
    const cv = this.renderer.domElement; let drag = null;
    this._cm = (e) => { if (e.target === cv) e.preventDefault(); }; addEventListener('contextmenu', this._cm);
    this._pd = (e) => { if (e.target !== cv) return; if (e.pointerType === 'mouse') { if (e.button === 0) this._punch(); if (e.button === 2) this._shoot(); return; } if (e.pointerType === 'touch' && e.clientX < innerWidth * 0.45) return; drag = { x: e.clientX, id: e.pointerId }; };
    this._pm = (e) => { if (e.pointerType === 'mouse') { this.mouse = { x: e.clientX, y: e.clientY, on: !(e.target.closest && e.target.closest('button,input,textarea,.dark')) }; return; } if (drag && e.pointerId === drag.id) { this.camYaw -= (e.clientX - drag.x) * 0.006; drag.x = e.clientX; this.camManual = 1.5; } };
    this._pu = (e) => { if (drag && e.pointerId === drag.id) drag = null;  };
    this._ml = () => { if (this.mouse) this.mouse.on = false; }; document.addEventListener('mouseleave', this._ml); addEventListener('blur', this._ml); addEventListener('pointerdown', this._pd); addEventListener('pointermove', this._pm); addEventListener('pointerup', this._pu);
  }
  _jump() { if (this.state !== 'play') return; const P = this.pl; P.jumpBuf = 0.15; if (P.onGround || P.coyote > 0) { P.jumpBuf = 0; P.vy = JUMP; P.onGround = false; P.jumps = 1; P.coyote = 0; audio.sfx('hop'); this._dust(P.pos, 6); } else if (P.jumps < 2) { P.vy = JUMP * 0.92; P.jumps = 2; audio.sfx('spark'); this._ring(P.pos.clone().setY(P.pos.y + 0.3), 0x9be7ff); } }
  _nearestEnemy(range, fwdOnly) { const P = this.pl; let best = null, bd = range; const f = new V3(Math.sin(P.face), 0, Math.cos(P.face)); for (const e of this.enemies) { if (e.dead) continue; const d = e.m.position.clone().sub(P.pos).setY(0); const l = d.length(); if (l < bd && Math.abs(e.m.position.y - P.pos.y) < 4 && (!fwdOnly || d.normalize().dot(f) > -0.2 || l < 4)) { bd = l; best = e; } } return best; }
  _punch() { if (this.state !== 'play' || this.pl.punch > 0.12) return; const P = this.pl;
    // auto-apuntado: gira y se lanza hacia el monstruo más cercano
    const tgt = this._nearestEnemy(8, false); if (tgt) { const d = tgt.m.position.clone().sub(P.pos).setY(0); const l = d.length(); P.face = Math.atan2(d.x, d.z); if (l > 2.6 && l < 5) P.vel.addScaledVector(d.normalize(), Math.min(5, (l - 2.2) * 2.5)); }
    P.combo = (P.combo || 0) + 1; if (P.combo > 3) P.combo = 1; P.comboT = 0.7; const spin = P.combo === 3; P.punch = spin ? 0.42 : 0.3; P.slashDir = P.combo === 2 ? -1 : 1;
    audio.sfx(spin ? 'laser' : 'throw'); const f = new V3(Math.sin(P.face), 0, Math.cos(P.face)); const hitP = P.pos.clone().addScaledVector(f, 1.6).setY(P.pos.y + 1.2);
    this._arc(P, spin);
    let any = false; const R = spin ? 4.2 : 3.4;
    for (const e of this.enemies) { if (e.dead) continue; const d = e.m.position.clone().setY(0).sub(P.pos.clone().setY(0)); if (d.length() < R + e.r && (spin || d.normalize().dot(f) > -0.15) && Math.abs(e.m.position.y - P.pos.y) < 2.6) { this._hurtEnemy(e, spin ? 3 : 2, d.lengthSq() > 0 ? d.clone().normalize() : f); any = true; } }
    for (const c of this.crates) { if (c.hp <= 0) continue; if (c.m.position.distanceTo(hitP) < (spin ? 3.6 : 2.6)) { this._breakCrate(c); any = true; } }
    const ch = this.chest; if (!ch.open && ch.m.position.distanceTo(hitP) < 3) { this._openChest(); any = true; }
    if (any) { this.shake = spin ? 0.12 : 0.07; this.hitStop = 0.03; this.onHaptic?.(); }
  }
  _shoot() { if (this.state !== 'play' || (this.pl.shotCd || 0) > 0) return; const P = this.pl; P.shotCd = 0.28; const tgt = this._nearestEnemy(28, true);
    const from = P.pos.clone().setY(P.pos.y + 1.3).addScaledVector(new V3(Math.sin(P.face), 0, Math.cos(P.face)), 0.8); let dir; if (tgt) { dir = tgt.m.position.clone().setY(tgt.m.position.y + 1).sub(from).normalize(); P.face = Math.atan2(dir.x, dir.z); } else dir = new V3(Math.sin(P.face), 0, Math.cos(P.face));
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), glowM(0x5fd0ff, 3)); m.position.copy(from); const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.02, 1.4, 8), glowM(0x9be7ff, 2.4)); tr.rotation.x = Math.PI / 2; tr.position.z = -0.7; m.add(tr); m.lookAt(from.clone().add(dir)); this.scene.add(m);
    (this.shots ||= []).push({ m, v: dir.multiplyScalar(46), t: 0 }); audio.sfx('laser'); P.punch = Math.max(P.punch, 0.18); P.shootPose = 0.25; }
  _shots(dt) { if (!this.shots) return; for (let i = this.shots.length - 1; i >= 0; i--) { const s = this.shots[i]; s.t += dt; s.m.position.addScaledVector(s.v, dt); let hit = s.t > 0.9; for (const e of this.enemies) { if (e.dead || hit) continue; if (s.m.position.distanceTo(e.m.position.clone().setY(e.m.position.y + 1)) < e.r + 0.9) { this._hurtEnemy(e, 1, s.v.clone().setY(0).normalize(), true); hit = true; } }
      for (const c of this.crates) if (!hit && c.hp > 0 && s.m.position.distanceTo(c.m.position) < 1.1) { this._breakCrate(c); hit = true; }
      if (hit) { this._burst(s.m.position, 0x9be7ff, 6, 0.14); this.scene.remove(s.m); this.shots.splice(i, 1); } } }
  _pause() { if (this.state === 'play') { this.state = 'pause'; this._pauseUI(); } }
  // ---------- efectos ----------
  _burst(p, col = 0xfff3a0, n = 10, sz = 0.18) { for (let i = 0; i < n; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(sz, 6, 5), glowM(col, 2.4)); m.position.copy(p); this.scene.add(m); const v = new V3((rnd() - 0.5) * 8, rnd() * 7 + 2, (rnd() - 0.5) * 8); this.fx.push({ m, v, t: 0, T: 0.6 + rnd() * 0.3, g: 1 }); } }
  _dust(p, n = 5) { for (let i = 0; i < n; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.22, 6, 5), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7 })); m.position.copy(p).add(new V3((rnd() - 0.5) * 0.8, 0.15, (rnd() - 0.5) * 0.8)); this.scene.add(m); this.fx.push({ m, v: new V3((rnd() - 0.5) * 3, 1 + rnd(), (rnd() - 0.5) * 3), t: 0, T: 0.45, g: 0, grow: 2, fade: 1 }); } }
  _ring(p, col) { const m = new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.07, 6, 28), new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(2), transparent: true, toneMapped: false })); m.rotation.x = Math.PI / 2; m.position.copy(p); this.scene.add(m); this.fx.push({ m, v: new V3(), t: 0, T: 0.4, g: 0, grow: 5, fade: 1 }); }
  _arc(P, spin) { const m = new THREE.Mesh(new THREE.TorusGeometry(spin ? 3.4 : 2.6, spin ? 0.2 : 0.16, 6, 40, spin ? Math.PI * 2 : Math.PI * 1.1), new THREE.MeshBasicMaterial({ color: new THREE.Color(0x9be7ff).multiplyScalar(2.4), transparent: true, toneMapped: false })); m.position.copy(P.pos).setY(P.pos.y + 1.25); m.rotation.set(Math.PI / 2, 0, -P.face + Math.PI * (P.slashDir < 0 ? -0.05 : 0.0) - Math.PI * 0.05); this.scene.add(m); this.fx.push({ m, v: new V3(), t: 0, T: spin ? 0.3 : 0.2, g: 0, grow: 0.25, fade: 1, follow: P }); }
  _pop(text, p, col = '#fff3a0') { const d = document.createElement('div'); d.textContent = text; d.style.cssText = `position:absolute;font:28px "Lilita One",sans-serif;color:${col};text-shadow:0 3px 0 rgba(0,0,0,.5);pointer-events:none;transform:translate(-50%,-50%);transition:transform .7s ease-out,opacity .7s;z-index:5`; this.hud.appendChild(d); const v = p.clone().project(this.cam); d.style.left = (v.x * 0.5 + 0.5) * innerWidth + 'px'; d.style.top = (-v.y * 0.5 + 0.5) * innerHeight + 'px'; requestAnimationFrame(() => { d.style.transform = 'translate(-50%,-160%) scale(1.15)'; d.style.opacity = '0'; }); setTimeout(() => d.remove(), 750); }
  // ---------- eventos del juego ----------
  _hurtEnemy(e, dmg, dir, shot) { if (e.hitT > 0 && !shot) return; e.hp -= dmg; e.hitT = shot ? 0.12 : 0.22; e.kb = dir.clone().multiplyScalar(e.t === 'golem' ? 4 : 16); this._pop(String(dmg * 10), e.m.position.clone().setY(e.m.position.y + 2.2), '#ffffff'); this._burst(e.m.position.clone().setY(e.m.position.y + 1.2), 0xfff3a0, 8); audio.sfx('gotcha');
    if (e.hp <= 0) { e.dead = true; this._burst(e.m.position.clone().setY(e.m.position.y + 1), 0xffffff, 16, 0.25); audio.sfx(e.boss ? 'win' : 'boom'); this._pop(e.boss ? '¡DERROTADO!' : '¡POW!', e.m.position.clone().setY(e.m.position.y + 2.5)); this.scene.remove(e.m);
      for (let i = 0; i < (e.boss ? 6 : 2); i++) this._dropGem(e.m.position.clone().add(new V3((rnd() - 0.5) * 3, 1.2, (rnd() - 0.5) * 3)));
      if (e.boss) { const m = this._crystal(); m.position.copy(e.m.position).setY(e.y + 1.6); this.scene.add(m); this.crystalL.push({ m, x: m.position.x, y: m.position.y, z: m.position.z, free: true }); this._toast(`¡El ${this.W.boss.split(' ')[0]} soltó un cristal!`); if (this.bossUI) this.bossUI.remove(); } } }
  _dropGem(p) { const m = this._coinMesh(); m.scale.setScalar(0.8); m.position.copy(p); this.scene.add(m); this.gemL.push({ m, x: p.x, y: p.y, z: p.z, ph: rnd() * 6, bonus: true }); }
  _breakCrate(c) { c.hp = 0; this.scene.remove(c.m); audio.sfx('bump'); this._burst(c.m.position.clone(), 0xc8843e, 10, 0.22); for (let i = 0; i < 3; i++) this._dropGem(c.m.position.clone().add(new V3((rnd() - 0.5) * 2, 0.4, (rnd() - 0.5) * 2))); }
  _openChest() { const ch = this.chest; ch.open = true; audio.sfx('chest'); ch.lid.rotation.x = -1.6; this._burst(ch.m.position.clone().setY(ch.y + 1.6), 0xffd23f, 18); const m = this._crystal(); m.position.set(ch.x, ch.y + 2.6, ch.z); this.scene.add(m); this.crystalL.push({ m, x: ch.x, y: ch.y + 2.6, z: ch.z, free: true }); this._toast('¡Abriste el cofre!'); }
  _damage(from) { const P = this.pl; if (P.inv > 0 || this.state !== 'play') return; this.hearts--; this.lost++; P.inv = 1.6; audio.sfx('hit'); const d = P.pos.clone().sub(from).setY(0).normalize(); P.vel.addScaledVector(d, 6); P.vy = 4; P.onGround = false; this.shake = 0.35; this._hudUpdate(); this.onEmote?.('hurt'); if (this.hearts <= 0) this._gameOver(); }
  _fall(noLose) { const P = this.pl; if (noLose) { this.hearts++; this.lost--; } this.hearts--; this.lost++; audio.sfx('wrong'); this._hudUpdate(); if (this.hearts <= 0) return this._gameOver(); const [x, y, z] = this.cps[this.cp]; P.pos.set(x, y + 0.5, z); P.vel.set(0, 0, 0); P.vy = 0; P.inv = 1.6; this.camYaw = P.face; }
  _gameOver() { this.state = 'over'; audio.sfx('wrong'); this._endUI(false); }
  _win() { this.state = 'win'; audio.sfx('finish'); const allGems = this.gems >= Math.round(this.gemTotal * 0.8); const stars = 1 + (allGems ? 1 : 0) + (this.lost === 0 ? 1 : 0); this.stars = stars; this._endUI(true); this.onWin?.({ stars, gems: this.gems, time: this.t }); }
  // ---------- obstáculos y arenas ----------
  _hazardsBuild() {
    const s = this.scene, L = this.LV;
    this.spin = L.spinners.map(sp => { const b = this._T(sp.s, 0).p; const g = new THREE.Group(); g.position.copy(b); const post = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.6, 1.6, 14), std(0x2a2e38, 0.3, 0.8)); post.position.y = 0.8; g.add(post); const bar = new THREE.Group(); bar.position.y = 0.85; const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, sp.len * 2, 12), std(0xd7261e, 0.35)); rod.rotation.z = Math.PI / 2; bar.add(rod); for (let k = -3; k <= 3; k++) { if (!k) continue; const st = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.35, 12), std(0xffffff, 0.35)); st.rotation.z = Math.PI / 2; st.position.x = k * sp.len / 3.5; bar.add(st); } for (const sx of [-1, 1]) { const ball = new THREE.Mesh(new THREE.SphereGeometry(0.5, 16, 12), glowM(0xff5a3a, 1.8)); ball.position.x = sx * sp.len; bar.add(ball); } g.add(bar); g.traverse(o => { if (o.isMesh) o.castShadow = true; }); s.add(g); return { ...sp, g, bar, x: b.x, y: b.y, z: b.z, a: 0 }; });
    // río: agua brillante que cruza el valle; se cruza saltando por plataformas
    const r0 = this._T(L.river.s0, 0).p, r1 = this._T(L.river.s1, 0).p; const col = this.W.theme === 'snow' ? 0x4fd8ff : this.W.theme === 'autumn' ? 0xff7a1a : 0x2fb8ff; const lava = this.W.theme === 'autumn';
    const wm = new THREE.MeshStandardMaterial({ color: col, roughness: 0.1, metalness: 0.2, emissive: col, emissiveIntensity: lava ? 1.2 : 0.35, transparent: true, opacity: 0.88 }); const water = new THREE.Mesh(new THREE.PlaneGeometry(52, r1.z - r0.z, 20, 20), wm); water.rotation.x = -Math.PI / 2; water.position.set(X0, Math.max(r0.y, r1.y) + 0.2, (r0.z + r1.z) / 2); s.add(water); this.riverM = water; this.river = { z0: r0.z, z1: r1.z, y: water.position.y, lava };
    for (const sx of [-1, 1]) { const bank = new THREE.Mesh(new THREE.BoxGeometry(52, 0.5, 1.2), std(0x8a7a6a, 0.9)); bank.position.set(X0, water.position.y + 0.05, sx < 0 ? r0.z : r1.z); s.add(bank); }
    for (const rp of L.riverPlats) { const q = this._T(rp.s, rp.lat).p; this._addPlat(q.x, q.z, this.river.y + 0.9, 2.3, rp.s | 0, rp.mv); }
    // rocas rodando
    this.bould = { ...L.boulders, z0: Z0 + L.boulders.s0, z1: Z0 + L.boulders.s1, t: 0, list: [] };
    // pinchos
    this.spikes = L.spikes.map(sp => { const q = this._T(sp.s, sp.lat).p; const g = new THREE.Group(); g.position.copy(q); const base = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.2, 0.15, 20), std(0x3a3d46, 0.4, 0.7)); base.position.y = 0.08; g.add(base); const sp2 = new THREE.Group(); for (let k = 0; k < 7; k++) { const c = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.9, 6), std(0xe8e8f0, 0.2, 0.9)); const a = k / 7 * Math.PI * 2; c.position.set(k ? Math.cos(a) * 0.6 : 0, 0.45, k ? Math.sin(a) * 0.6 : 0); sp2.add(c); } g.add(sp2); const warn = new THREE.Mesh(new THREE.RingGeometry(0.95, 1.1, 24), glowM(0xff3b30, 2)); warn.rotation.x = -Math.PI / 2; warn.position.y = 0.17; g.add(warn); s.add(g); return { ...sp, g, sp: sp2, warn, x: q.x, y: q.y, z: q.z, up: 0 }; });
    // arenas con muros de energía
    this.arenas = L.arenas.map(a => ({ ...a, state: 'idle', wave: -1, walls: [] }));
  }
  _wall(z) { const m = new THREE.Mesh(new THREE.PlaneGeometry(46, 7), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.4, 1.6, 2.4), transparent: true, opacity: 0.4, side: THREE.DoubleSide, toneMapped: false, depthWrite: false })); m.position.set(X0, this._terrain(X0, z) + 3.4, z); this.scene.add(m); const g = new THREE.Mesh(new THREE.BoxGeometry(46, 0.25, 0.25), glowM(0x9be7ff, 2.6)); g.position.set(X0, m.position.y + 3.5, z); this.scene.add(g); return [m, g]; }
  _arenas(dt) {
    const P = this.pl, ps = P.pos.z - Z0;
    for (const a of this.arenas) {
      if (a.state === 'idle' && ps > a.s0 + 3 && ps < a.s1) { a.state = 'fight'; this.lock = a; a.walls = [...this._wall(Z0 + a.s0), ...this._wall(Z0 + a.s1)]; audio.sfx('warn'); this._toast(a.boss ? `¡${this.W.boss.toUpperCase()}!` : '¡EMBOSCADA! Derrota a todos'); a.wave = -1; a.next = 0.6; }
      if (a.state === 'fight') { for (const w of a.walls) { if (w.geometry.type === 'PlaneGeometry') w.material.opacity = 0.32 + Math.sin(this.t * 6) * 0.1; w.visible = Math.sign(this.cam.position.z - w.position.z) === Math.sign(P.pos.z - w.position.z); }
        const alive = this.enemies.some(e => !e.dead && e.arena === a); if (!alive) { a.next -= dt; if (a.next <= 0) { a.wave++; if (a.wave >= a.waves.length) { a.state = 'done'; this.lock = null; for (const w of a.walls) this.scene.remove(w); audio.sfx('unlock'); this._toast(a.boss ? '¡Jefe derrotado! Toma el cristal' : '¡Arena superada!'); this._burst(P.pos.clone().setY(P.pos.y + 2), 0xffd23f, 20); for (let i = 0; i < 6; i++) this._dropGem(P.pos.clone().add(new V3((rnd() - 0.5) * 6, 1.2, 3 + rnd() * 4))); }
            else { if (a.wave > 0) this._toast(`Oleada ${a.wave + 1}/${a.waves.length}`); a.waves[a.wave].forEach(([t, col, boss], i) => { const ang = i / a.waves[a.wave].length * Math.PI * 2; const z = Z0 + (a.s0 + a.s1) / 2 + Math.sin(ang) * 14, x = X0 + Math.cos(ang) * 7; const e = this._mkEnemy({ t, x, z, col, boss }); e.arena = a; this.enemies.push(e); this._burst(e.m.position.clone().setY(e.y + 1), 0xb98cff, 12); this._ring(e.m.position.clone().setY(e.y + 0.2), 0xb98cff); }); a.next = 0.9; audio.sfx('spark'); } } } }
    }
  }
  _bomb(from, to) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.45, 14, 10), std(0x1b1b22, 0.3)); const fuse = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), glowM(0xff8a1f, 3)); fuse.position.y = 0.45; m.add(fuse); m.position.copy(from); this.scene.add(m); const gy = this._groundAt(to.x, to.z, to.y + 2); const warn = new THREE.Mesh(new THREE.RingGeometry(2.2, 2.6, 32), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 0.6, 0.2), transparent: true, opacity: 0.8, toneMapped: false, side: THREE.DoubleSide })); warn.rotation.x = -Math.PI / 2; warn.position.set(to.x, gy + 0.08, to.z); this.scene.add(warn); (this.bombs ||= []).push({ m, warn, a: from.clone(), b: new V3(to.x, gy, to.z), t: 0, T: 1.1 }); audio.sfx('throw'); }
  _hazards(dt) {
    const P = this.pl, py = P.pos.y;
    // barras giratorias: hay que saltarlas
    for (const sp of this.spin) { sp.a += sp.sp * dt; sp.bar.rotation.y = sp.a; if (Math.abs(P.pos.z - sp.z) < sp.len + 1 && py < sp.y + 1.35) { const dx = P.pos.x - sp.x, dz = P.pos.z - sp.z; const ca = Math.cos(sp.a), sa = Math.sin(sp.a); const along = dx * ca - dz * sa, perp = dx * sa + dz * ca; if (Math.abs(along) < sp.len + 0.4 && Math.abs(perp) < 0.75 && Math.hypot(dx, dz) > 0.6) this._damage(new V3(sp.x, py, sp.z)); } }
    // río / lava
    const rv = this.river; if (P.pos.z > rv.z0 + 0.5 && P.pos.z < rv.z1 - 0.5 && P.onGround && Math.abs(py - this._terrain(P.pos.x, P.pos.z)) < 0.3) { audio.sfx('splash'); this._burst(P.pos.clone(), rv.lava ? 0xff7a1a : 0x9be7ff, 14); this._fall(); }
    this.riverM.material.emissiveIntensity = (rv.lava ? 1.1 : 0.32) + Math.sin(this.t * 3) * 0.1;
    // rocas rodando hacia el jugador
    const B = this.bould; if (P.pos.z > B.z0 - 30 && P.pos.z < B.z1 && this.state === 'play') { B.t -= dt; if (B.t <= 0) { B.t = B.every * (0.7 + rnd() * 0.6); const r = 1.3 + rnd() * 0.5; const m = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 1), std(this.W.theme === 'snow' ? 0xdfe8f5 : 0x8a7a6a, 0.9)); m.material.flatShading = true; m.castShadow = true; const x = X0 + (rnd() - 0.5) * 7; m.position.set(x, this._terrain(x, B.z1) + r, B.z1); this.scene.add(m); B.list.push({ m, r, v: 13 + this.W.n * 2 + rnd() * 3, hp: 2 }); } }
    for (let i = B.list.length - 1; i >= 0; i--) { const b = B.list[i]; b.m.position.z -= b.v * dt; b.m.rotation.x -= b.v * dt / b.r; b.m.position.y = this._terrain(b.m.position.x, b.m.position.z) + b.r; const d = b.m.position.distanceTo(P.pos.clone().setY(py + 0.9)); if (d < b.r + 0.6) this._damage(b.m.position);
      for (const s2 of this.shots || []) if (s2.m.position.distanceTo(b.m.position) < b.r + 0.5) { b.hp--; s2.t = 9; }
      if (P.punch > 0.2 && d < b.r + 2.4) b.hp = 0;
      if (b.hp <= 0 || b.m.position.z < B.z0 - 40) { if (b.hp <= 0) { this._burst(b.m.position, 0xc8b8a8, 14, 0.3); audio.sfx('boom'); this._dropGem(b.m.position.clone().setY(b.m.position.y)); } this.scene.remove(b.m); B.list.splice(i, 1); } }
    // pinchos que salen del piso
    for (const sp of this.spikes) { const c = (this.t * 0.7 + sp.ph) % 2; const up = c > 1.25 ? 1 : 0; sp.up += (up - sp.up) * Math.min(1, dt * 14); sp.sp.position.y = -0.85 + sp.up * 0.85; sp.warn.material.color.setRGB(c > 0.95 ? 3 : 0.6, 0.4, 0.2); if (sp.up > 0.6 && Math.hypot(P.pos.x - sp.x, P.pos.z - sp.z) < 1.2 && py < sp.y + 1) this._damage(new V3(sp.x, py, sp.z - 1)); }
    // bombas
    for (let i = (this.bombs || []).length - 1; i >= 0; i--) { const bm = this.bombs[i]; bm.t += dt; const k = Math.min(1, bm.t / bm.T); bm.m.position.lerpVectors(bm.a, bm.b, k); bm.m.position.y += Math.sin(k * Math.PI) * 5; bm.warn.material.opacity = 0.5 + Math.sin(bm.t * 20) * 0.3;
      if (k >= 1) { this.scene.remove(bm.m); this.scene.remove(bm.warn); this._burst(bm.b.clone().setY(bm.b.y + 0.5), 0xff8a1f, 18, 0.28); this._ring(bm.b.clone().setY(bm.b.y + 0.2), 0xff8a1f); audio.sfx('boom'); this.shake = 0.25; if (Math.hypot(P.pos.x - bm.b.x, P.pos.z - bm.b.z) < 2.6 && py < bm.b.y + 2) this._damage(bm.b); this.bombs.splice(i, 1); } }
  }
  // ---------- ciclo ----------
  update(dt) {
    dt = Math.min(dt, 0.05); if (this.hitStop > 0) { this.hitStop -= dt; dt *= 0.15; } this.t += dt; const P = this.pl;
    for (const p of this.plats) if (p.mv) { const o = Math.sin(this.t * p.mv.sp) * p.mv.a; const nx = p.mv.ax === 'x' ? o : 0, ny = p.mv.ax === 'y' ? o : 0; p.vx = (nx - p.dx) / dt; p.vyy = (ny - p.dy) / dt; p.dx = nx; p.dy = ny; p.g.position.set(p.bx + p.dx, p.by + p.dy, p.bz); }
    if (this.state === 'play') this._play(dt);
    // decoración viva
    for (const g of this.gemL) if (g.m.parent) { g.m.rotation.y += dt * 3.2; g.m.position.y = g.y + Math.sin(this.t * 3 + g.ph) * 0.12; }
    for (const h of this.heartL) if (h.m.parent) { h.m.rotation.y += dt * 2; h.m.position.y = h.y + Math.sin(this.t * 2) * 0.15; }
    for (const c of this.crystalL) if (c.m.parent) { c.m.rotation.y += dt * 1.5; c.m.children[1].rotation.z += dt; c.m.position.y = c.y + Math.sin(this.t * 2) * 0.2; }
    this.npcEx.position.y = this.npcY + 3.3 + Math.sin(this.t * 3) * 0.15; this.npcEx.visible = this.state === 'intro' || this.t < 3;
    if (this.portal.open) { this.portalDisc.rotation.z -= dt * 2; this.portalDisc.material.opacity = 0.65 + Math.sin(this.t * 5) * 0.15; }
    for (let i = this.fx.length - 1; i >= 0; i--) { const f = this.fx[i]; f.t += dt; const k = f.t / f.T; if (f.follow) f.m.position.copy(f.follow.pos).setY(f.follow.pos.y + 1.25); f.m.position.addScaledVector(f.v, dt); f.v.y -= (f.g ? 20 : 0) * dt; if (f.grow) f.m.scale.setScalar(1 + k * f.grow); if (f.fade && f.m.material) f.m.material.opacity = 1 - k; else f.m.scale.multiplyScalar(f.g ? 0.97 : 1); if (k >= 1) { this.scene.remove(f.m); this.fx.splice(i, 1); } }
    this._animate(dt); this._camera(dt);
    this.world.aimSun(P.pos); this.world.update?.(dt);
  }
  _play(dt) {
    const P = this.pl, K = this.keys;
    // dirección relativa a la cámara
    let ix = (K.d || K.arrowright ? 1 : 0) - (K.a || K.arrowleft ? 1 : 0) + this.joy.x, iz = (K.w || K.arrowup ? 1 : 0) - (K.s || K.arrowdown ? 1 : 0) + this.joy.y;
    // en compu: el personaje camina hacia donde está el puntero del mouse o touchpad; más lejos = más rápido
    if (!this.isTouch && this.mouse?.on && !ix && !iz) { const sp = P.pos.clone().setY(P.pos.y + 1).project(this.cam); const px = (sp.x * 0.5 + 0.5) * innerWidth, py = (-sp.y * 0.5 + 0.5) * innerHeight; const dx = this.mouse.x - px, dy = py - this.mouse.y; const L = Math.hypot(dx, dy); if (L > 45) { const m = Math.min(1, (L - 45) / 240); ix = dx / L * m; iz = dy / L * m; } } const il = Math.hypot(ix, iz); if (il > 1) { ix /= il; iz /= il; }
    const fwd = new V3(Math.sin(this.camYaw), 0, Math.cos(this.camYaw)), right = new V3(-fwd.z, 0, fwd.x); const want = new V3().addScaledVector(fwd, iz).addScaledVector(right, ix);
    // aceleración y frenado suaves (sin arrancones ni paradas en seco)
    const moving = want.lengthSq() > 0.01; const acc = P.onGround ? (moving ? 9 : 12) : 4; if (!(P.launchT > 0)) { P.vel.x += (want.x * SPEED - P.vel.x) * Math.min(1, dt * acc); P.vel.z += (want.z * SPEED - P.vel.z) * Math.min(1, dt * acc); }
    if (want.lengthSq() > 0.01) { const tf = Math.atan2(want.x, want.z); let d = tf - P.face; d = Math.atan2(Math.sin(d), Math.cos(d)); P.faceV = (P.faceV || 0) + (d * 14 - (P.faceV || 0)) * Math.min(1, dt * 10); P.face += P.faceV * dt; }
    P.g.rotation.y = P.face;
    // plataforma que mueve al jugador
    const on = P.onGround ? this._platAt(P.pos.x, P.pos.z, P.pos.y) : null; if (on && on.mv) { P.pos.x += (on.vx || 0) * dt * (on.mv.ax === 'x' ? 1 : 0); }
    // colisión con troncos de árboles
    const nx = P.pos.x + P.vel.x * dt, nz = P.pos.z + P.vel.z * dt; P.pos.x = nx; P.pos.z = nz;
    for (const t of this.trees) { const dx = P.pos.x - t.x, dz = P.pos.z - t.z, d = Math.hypot(dx, dz); if (d < t.r + 0.45 && d > 0) { P.pos.x = t.x + dx / d * (t.r + 0.45); P.pos.z = t.z + dz / d * (t.r + 0.45); } }
    for (const c of this.crates) if (c.hp > 0) { const dx = P.pos.x - c.m.position.x, dz = P.pos.z - c.m.position.z; if (Math.abs(dx) < 1.05 && Math.abs(dz) < 1.05 && P.pos.y < c.m.position.y + 0.4 && P.pos.y > c.m.position.y - 1.2) { if (Math.abs(dx) > Math.abs(dz)) P.pos.x = c.m.position.x + Math.sign(dx) * 1.1; else P.pos.z = c.m.position.z + Math.sign(dz) * 1.1; } }
    // límites del valle
    P.pos.x = Math.max(X0 - 22, Math.min(X0 + 22, P.pos.x)); P.pos.z = Math.max(Z0 - 25, Math.min(Z0 + this.W.len + 8, P.pos.z)); if (this.lock) P.pos.z = Math.max(Z0 + this.lock.s0 + 1.2, Math.min(Z0 + this.lock.s1 - 1.2, P.pos.z));
    // gravedad y piso
    P.vy -= GRAV * (P.vy < 0 ? 1.15 : 1) * dt; const prevY = P.pos.y; P.pos.y += P.vy * dt; const wasAir = !P.onGround;
    // en el aire se agarra del borde de una plataforma si llega casi a su altura (más fácil subirse)
    let gy = this._groundAt(P.pos.x, P.pos.z, prevY, wasAir && P.vy < 3 ? 1.3 : 0.65, wasAir ? 0.6 : 0.25);
    if (P.pos.y <= gy && prevY >= gy - 1.3) { P.pos.y = gy; if (wasAir && P.vy < -6) { this._dust(P.pos, 6); audio.sfx('tick'); } P.vy = 0; P.onGround = true; P.jumps = 0; P.coyote = 0.12; if (P.jumpBuf > 0) this._jump(); }
    else { if (P.onGround) P.coyote = 0.12; P.onGround = false; P.coyote = Math.max(0, (P.coyote || 0) - dt); }
    // aterrizar sobre cajas
    for (const c of this.crates) if (c.hp > 0) { const top = c.m.position.y + 0.65; if (Math.abs(P.pos.x - c.m.position.x) < 1.0 && Math.abs(P.pos.z - c.m.position.z) < 1.0 && prevY >= top - 0.4 && P.pos.y <= top && P.vy <= 0) { if (P.vy < -4) { this._breakCrate(c); P.vy = JUMP * 0.7; } else { P.pos.y = top; P.vy = 0; P.onGround = true; P.jumps = 0; } } }
    if (P.pos.y < -25) this._fall();
    P.inv = Math.max(0, P.inv - dt); P.punch = Math.max(0, P.punch - dt); P.jumpBuf = Math.max(0, (P.jumpBuf || 0) - dt); P.shotCd = Math.max(0, (P.shotCd || 0) - dt); P.combo = P.comboT > 0 ? P.combo : 0; P.comboT = Math.max(0, (P.comboT || 0) - dt);
    P.g.position.copy(P.pos); const sg = this._groundAt(P.pos.x, P.pos.z, P.pos.y + 0.1); this.blob.visible = sg !== null; if (sg !== null) { this.blob.position.set(P.pos.x, sg + 0.03, P.pos.z); this.blob.scale.setScalar(Math.max(0.4, 1 - (P.pos.y - sg) * 0.08)); }
    for (const pd of this.pads || []) { pd.m.children[1].rotation.z += dt * 3; if (Math.hypot(P.pos.x - pd.x, P.pos.z - pd.z) < 1.8 && Math.abs(P.pos.y - pd.y) < 0.8 && P.vy <= 0) { const h = pd.ty - P.pos.y + 2; const v = Math.sqrt(2 * GRAV * h); const T = v / GRAV + Math.sqrt(2 * 2 / (GRAV * 1.15)); P.vy = v; P.onGround = false; P.jumps = 1; P.launchT = T; P.launch = new V3((pd.tx - P.pos.x) / T, 0, (pd.tz - P.pos.z) / T); audio.sfx('boost'); this._ring(P.pos.clone().setY(P.pos.y + 0.3), 0x19ffb0); } }
    if (P.launchT > 0) { P.launchT -= dt; P.vel.x = P.launch.x; P.vel.z = P.launch.z; }
    // recoger cosas
    for (const g of this.gemL) if (g.m.parent && g.m.position.distanceTo(P.pos.clone().setY(P.pos.y + 1)) < 1.4) { this.scene.remove(g.m); this.gems++; audio.sfx('coin'); this._hudUpdate(); }
    for (const h of this.heartL) if (h.m.parent && h.m.position.distanceTo(P.pos.clone().setY(P.pos.y + 1)) < 1.4) { this.scene.remove(h.m); if (this.hearts < this.maxHearts) this.hearts++; audio.sfx('ring'); this._pop('+❤', h.m.position, '#ff6b8a'); this._hudUpdate(); }
    for (const c of this.crystalL) if (c.m.parent && c.m.position.distanceTo(P.pos.clone().setY(P.pos.y + 1)) < 1.8) { this.scene.remove(c.m); this.crystals++; audio.sfx('star'); this._burst(c.m.position, 0xb98cff, 20); this._hudUpdate(); this.onEmote?.('happy'); if (this.crystals >= 3) { this.portal.open = true; this.portalRing.material = glowM(0xb98cff, 3); this.portalDisc.material.color.setRGB(0.9, 0.4, 2.2); this._toast('¡Tienes los 3 cristales! El portal se abrió'); audio.sfx('unlock'); } else this._toast(`Cristal ${this.crystals}/3`); }
    // banderas de control
    this.cps.forEach(([x, y, z], i) => { if (i > this.cp && Math.hypot(P.pos.x - x, P.pos.z - z) < 4 && Math.abs(P.pos.y - y) < 2) { this.cp = i; this.flags[i].cl.material.color.set(0x19d3c5); audio.sfx('path'); this._toast('¡Punto de control!'); } });
    // portal
    const po = this.portal; if (po.open && Math.hypot(P.pos.x - po.x, P.pos.z - po.z) < 2.6 && Math.abs(P.pos.y - po.y) < 3) this._win();
    else if (!po.open && Math.hypot(P.pos.x - po.x, P.pos.z - po.z) < 3.5 && !this._portalMsgT) { this._portalMsgT = 1; this._toast(`El portal necesita 3 cristales (${this.crystals}/3)`); setTimeout(() => this._portalMsgT = 0, 4000); }
    this._enemies(dt); this._shots(dt); this._hazards(dt); this._arenas(dt);
  }
  _enemies(dt) {
    const P = this.pl;
    for (const e of this.enemies) { if (e.dead) continue; e.ph += dt; e.hitT = Math.max(0, e.hitT - dt); const m = e.m; const to = P.pos.clone().sub(m.position).setY(0); const dist = to.length(); const range = e.arena ? 60 : e.t === 'golem' ? 16 : e.t === 'goblin' ? 15 : 12; const sameLevel = Math.abs(P.pos.y - e.y) < 3;
      let tgt; if (dist < range && sameLevel && this.state === 'play') tgt = P.pos.clone(); else tgt = new V3(e.hx + Math.cos(e.ph * 0.4) * 2.5, 0, e.hz + Math.sin(e.ph * 0.4) * 2.5);
      const dir = tgt.sub(m.position).setY(0); const dl = dir.length(); const sp = (e.t === 'golem' ? 3.2 : e.t === 'goblin' ? 5.5 : 4.6) * (dist < range ? 1 : 0.5) * (1 + (this.W.n - 1) * 0.12);
      if (e.kb) { m.position.addScaledVector(e.kb, dt); e.kb.multiplyScalar(Math.max(0, 1 - dt * 6)); if (e.kb.lengthSq() < 0.05) e.kb = null; }
      if (dl > 0.3 && e.slam <= 0) { const step = dir.multiplyScalar(Math.min(dl, sp * dt) / dl); const nx = m.position.x + step.x, nz = m.position.z + step.z; const g = this._groundAt(nx, nz, e.y + 0.5); if (Math.abs(g - e.y) < 0.9) { m.position.x = nx; m.position.z = nz; e.y = g; } }
      
      m.rotation.y = Math.atan2(P.pos.x - m.position.x, P.pos.z - m.position.z) * (dist < range ? 1 : 0) + (dist < range ? 0 : e.ph * 0.4);
      // animación
      if (e.t === 'slime') { const hop = Math.abs(Math.sin(e.ph * 5)); m.position.y = e.y + hop * 0.5; m.scale.set(0.62 * (1 + (1 - hop) * 0.15), 0.62 * (0.85 + hop * 0.25), 0.62 * (1 + (1 - hop) * 0.15)); }
      else { m.position.y = e.y + Math.abs(Math.sin(e.ph * 6)) * 0.12; const ud = m.userData; if (ud.arms) ud.arms.forEach((a, i) => a.rotation.x = (i ? 1 : -1) * Math.sin(e.ph * 6) * 0.5 - (e.slam > 0 ? 2 : 0)); if (ud.arm) ud.arm.rotation.x = Math.sin(e.ph * 8) * 0.6; }
      if (e.hitT > 0) m.rotation.z = Math.sin(e.hitT * 60) * 0.15; else m.rotation.z = 0;
      // golpe del gólem: aviso y onda en el piso
      if (e.t === 'golem' && this.state === 'play') { e.cd -= dt; if (e.slam > 0) { e.slam -= dt; e.warn.scale.setScalar(1 + (1 - e.slam / 0.9) * 4.5); if (e.slam <= 0) { this.scene.remove(e.warn); this.shake = 0.4; audio.sfx('boom'); this._ring(m.position.clone().setY(e.y + 0.2), 0xffb21f); this._dust(m.position, 10); if (dist < 5.3 && P.onGround && Math.abs(P.pos.y - e.y) < 1) this._damage(m.position); } }
        else if (e.cd <= 0 && dist < 6 && sameLevel) { e.cd = 3.2; e.slam = 0.9; e.warn = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 40), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 1, 0.3), transparent: true, opacity: 0.8, toneMapped: false, side: THREE.DoubleSide })); e.warn.rotation.x = -Math.PI / 2; e.warn.position.copy(m.position).setY(e.y + 0.06); this.scene.add(e.warn); } }
      // contacto: pisotón o daño
      if (this.state === 'play' && dist < e.r + 0.5) { const top = m.position.y + (e.t === 'golem' ? 2.4 : 1.1); if (P.vy < -1 && P.pos.y > top - 0.6 && e.t !== 'golem') { this._hurtEnemy(e, e.t === 'slime' ? 2 : 1, to.clone().normalize().negate()); P.vy = JUMP * 0.8; P.jumps = 1; audio.sfx('squeak'); } else if (P.pos.y < top - 0.3) this._damage(m.position); }
      // los duendes lanzan bombas con aviso en el piso
      if (e.t === 'goblin' && this.state === 'play' && dist < 18 && dist > 4 && sameLevel) { e.bcd = (e.bcd ?? 1.5 + rnd() * 2) - dt; if (e.bcd <= 0) { e.bcd = Math.max(1.6, 3 - this.W.n * 0.4) + rnd(); this._bomb(m.position.clone().setY(e.y + 1.6), P.pos.clone().addScaledVector(P.vel, 0.5)); } }
      if (e.boss) this._bossHud(e, dist < 30 && sameLevel);
    }
  }
  _camera(dt) {
    const P = this.pl; this.camManual = Math.max(0, (this.camManual || 0) - dt);
    // la cámara se acomoda detrás del personaje cuando avanza
    // el sendero es recto: la cámara vuelve sola a mirar hacia adelante por el camino
    if (this.camManual <= 0 && this.state === 'play') { let d = 0 - this.camYaw; d = Math.atan2(Math.sin(d), Math.cos(d)); this.camYaw += d * Math.min(1, dt * 0.5); }
    if (this.state === 'intro') this.camYaw = 0.35;
    const dist = this.isTouch ? 11 : 10, h = 6.2; const tgt = P.pos.clone().add(new V3(-Math.sin(this.camYaw) * dist, h, -Math.cos(this.camYaw) * dist));
    if (!this._camInit) { this.cam.position.copy(tgt); this._camInit = true; } this.cam.position.lerp(tgt, Math.min(1, dt * 3.5)); { const gy = this._terrain(this.cam.position.x, this.cam.position.z) + 1.6; if (this.cam.position.y < gy) this.cam.position.y = gy; }
    this.shake = Math.max(0, (this.shake || 0) - dt); const sh = this.shake * 0.6; const look = P.pos.clone().setY(P.pos.y + 1.4).add(new V3(Math.sin(this.camYaw) * 5, 0, Math.cos(this.camYaw) * 5)).add(new V3((rnd() - 0.5) * sh, (rnd() - 0.5) * sh, 0));
    if (!this._lk) this._lk = look.clone(); this._lk.lerp(look, Math.min(1, dt * 6)); this.cam.lookAt(this._lk);
    // los árboles que tapan al personaje se vuelven transparentes
    const a = this.cam.position, b = P.pos.clone().setY(P.pos.y + 1.5), ab = b.clone().sub(a), L2 = ab.lengthSq();
    for (const t of this.trees) { const c = new V3(t.x, t.y + 3, t.z); const k = Math.max(0, Math.min(1, c.clone().sub(a).dot(ab) / L2)); const d = c.distanceTo(a.clone().addScaledVector(ab, k)); const want = d < 3.2 && k < 0.95 ? 0.18 : 1; if (Math.abs(want - t.op) > 0.01) { t.op += (want - t.op) * Math.min(1, dt * 8); t.g.traverse(o => { if (o.isMesh) { o.material.opacity = t.op; o.material.depthWrite = t.op > 0.9; } }); } }
  }
  // ---------- interfaz ----------
  _hud() {
    const h = document.createElement('div'); h.className = 'adv-hud'; h.style.cssText = 'position:absolute;inset:0;pointer-events:none;font-family:"Lilita One",sans-serif;color:#fff;text-shadow:0 3px 0 rgba(0,0,0,.45);z-index:20;user-select:none;-webkit-user-select:none'; this.ui.appendChild(h); this.hud = h;
    const pill = 'background:rgba(20,12,48,.78);border:3px solid rgba(255,255,255,.18);border-radius:18px;padding:6px 14px;display:inline-flex;align-items:center;gap:6px;font-size:22px';
    h.innerHTML = `<div style="position:absolute;left:14px;top:max(12px,env(safe-area-inset-top));display:flex;gap:${this.isTouch ? 5 : 8}px;flex-wrap:nowrap;${this.isTouch ? "transform:scale(.82);transform-origin:left top" : ""}"><span id="aH" style="${pill};color:#ff3b6b;font-size:${this.isTouch ? 20 : 26}px"></span><span style="${pill}">🪙 <b id="aG">0</b></span><span style="${pill}">🔮 <b id="aC">0</b>/3</span></div>
      <div style="position:absolute;right:14px;top:max(12px,env(safe-area-inset-top));display:flex;gap:8px;align-items:flex-start"><div style="${pill};flex-direction:column;align-items:flex-start;gap:0;font-size:15px;max-width:260px;${this.isTouch ? 'position:fixed;left:14px;right:auto;top:calc(max(12px,env(safe-area-inset-top)) + 54px);max-width:72vw' : ''}"><span style="color:#ffb81c">${this.LV.world} · ${this.LV.name.toUpperCase()}</span><span id="aM" style="font-family:system-ui;font-weight:800;font-size:13.5px;text-shadow:none"></span></div><button id="aP" style="pointer-events:auto;${pill};font-size:20px;cursor:pointer;color:#fff">II</button></div>
      <div id="aT" style="position:absolute;left:50%;top:24%;transform:translateX(-50%);font-size:30px;color:#fff3a0;opacity:0;transition:opacity .3s;text-align:center;white-space:nowrap"></div><div id="aB" style="position:absolute;left:50%;bottom:${this.isTouch ? 190 : 64}px;transform:translateX(-50%);width:min(420px,70vw);display:none"><div style="font-size:18px;text-align:center">👑 ${this.W.boss.toUpperCase()}</div><div style="height:14px;border-radius:8px;background:rgba(0,0,0,.5);border:2px solid rgba(255,255,255,.3);overflow:hidden"><div id="aBf" style="height:100%;background:linear-gradient(90deg,#ff3b30,#ffb21f);width:100%"></div></div></div>
      ${this.isTouch ? `<div id="aJ" style="pointer-events:auto;position:absolute;left:22px;bottom:calc(26px + env(safe-area-inset-bottom));width:140px;height:140px;border-radius:50%;background:rgba(255,255,255,.12);border:3px solid rgba(255,255,255,.3);touch-action:none"><div id="aJk" style="position:absolute;left:45px;top:45px;width:50px;height:50px;border-radius:50%;background:rgba(255,255,255,.55)"></div></div>
      <div style="position:absolute;right:20px;bottom:calc(26px + env(safe-area-inset-bottom));display:flex;gap:14px;align-items:flex-end"><div style="display:flex;flex-direction:column;gap:12px;align-items:center"><button id="aS" style="pointer-events:auto;width:70px;height:70px;border-radius:50%;border:3px solid rgba(255,255,255,.4);background:rgba(140,90,255,.6);font-size:30px;touch-action:none">🔫</button><button id="aA" style="pointer-events:auto;width:88px;height:88px;border-radius:50%;border:3px solid rgba(255,255,255,.4);background:rgba(255,90,60,.6);font-size:38px;touch-action:none">⚔️</button></div><button id="aJu" style="pointer-events:auto;width:100px;height:100px;border-radius:50%;border:3px solid rgba(255,255,255,.4);background:rgba(40,170,255,.55);font:30px 'Lilita One';color:#fff;touch-action:none">SALTA</button></div>`
        : `<div style="position:absolute;left:50%;bottom:12px;transform:translateX(-50%);font:700 13px system-ui;text-shadow:none;background:rgba(20,12,48,.6);padding:6px 12px;border-radius:12px;opacity:.85">Mouse o touchpad: el personaje va hacia el puntero (más lejos = más rápido) · Clic: espada · Clic derecho o K: disparar · Espacio: saltar · También WASD · Esc: pausa</div>`}`;
    h.querySelector('#aP').onclick = () => this._pause();
    if (this.isTouch) { const J = h.querySelector('#aJ'), Jk = h.querySelector('#aJk'); let id = null; const mv = (e) => { const r = J.getBoundingClientRect(); let x = (e.clientX - r.left - 70) / 55, y = (e.clientY - r.top - 70) / 55; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } const L2 = Math.hypot(x, y), dz = L2 < 0.18 ? 0 : Math.pow((L2 - 0.18) / 0.82, 1.4) / Math.max(L2, 1e-3); this.joy.x = x * dz; this.joy.y = -y * dz; Jk.style.left = 45 + x * 45 + 'px'; Jk.style.top = 45 + y * 45 + 'px'; };
      J.addEventListener('pointerdown', (e) => { id = e.pointerId; J.setPointerCapture(id); mv(e); }); J.addEventListener('pointermove', (e) => { if (e.pointerId === id) mv(e); }); const up = (e) => { if (e.pointerId !== id) return; id = null; this.joy.x = this.joy.y = 0; Jk.style.left = Jk.style.top = '45px'; }; J.addEventListener('pointerup', up); J.addEventListener('pointercancel', up);
      h.querySelector('#aJu').addEventListener('pointerdown', (e) => { e.preventDefault(); this._jump(); this.onHaptic?.(); }); h.querySelector('#aA').addEventListener('pointerdown', (e) => { e.preventDefault(); this._punch(); this.onHaptic?.(); }); h.querySelector('#aS').addEventListener('pointerdown', (e) => { e.preventDefault(); this._shoot(); this.onHaptic?.(); }); }
    this._hudUpdate(); this._intro();
  }
  _hudUpdate() { const q = (s) => this.hud.querySelector(s); q('#aH').innerHTML = Array.from({ length: this.maxHearts }, (_, i) => `<span style="opacity:${i < this.hearts ? 1 : 0.25}">❤</span>`).join(' '); q('#aG').textContent = this.gems; q('#aC').textContent = this.crystals;
    q('#aM').textContent = this.crystals >= 3 ? '🎯 ¡Entra al portal al final del camino!' : this.crystals === 0 ? '🎯 Recupera los 3 cristales del reino' : `🎯 Cristales recuperados: ${this.crystals}/3`; }
  _bossHud(e, show) { const b = this.hud.querySelector('#aB'); if (!b) return; b.style.display = show && !e.dead ? 'block' : 'none'; this.hud.querySelector('#aBf').style.width = (e.hp / e.max * 100) + '%'; }
  _toast(t) { const el = this.hud.querySelector('#aT'); el.textContent = t; el.style.opacity = 1; clearTimeout(this._tt); this._tt = setTimeout(() => el.style.opacity = 0, 2200); }
  _panel(html) { const d = document.createElement('div'); d.style.cssText = 'position:absolute;inset:0;display:flex;align-items:center;justify-content:center;background:rgba(10,6,30,.45);pointer-events:auto;z-index:30'; d.innerHTML = `<div class="dark" style="width:min(560px,92vw);padding:22px 24px;text-align:center;font-family:system-ui;text-shadow:none">${html}</div>`; this.hud.appendChild(d); return d; }
  _intro() { this.state = 'intro'; const d = this._panel(`<div class="bung" style="font-size:30px;color:#ffb81c">${{ rubi: 'PRINCESA RUBÍ', freya: 'FREYA', jade: 'PRINCESA JADE' }[this.W.npc]}</div><div style="font-weight:800;font-size:17px;margin:10px 0 6px">¡Qué bueno que llegaste! El ${this.W.boss} y sus monstruos robaron los <b style="color:#b98cff">3 cristales del reino</b>. Sin ellos el portal al siguiente mundo no abre.</div><div style="font-weight:700;font-size:14px;color:#cfd6e6;margin-bottom:14px">Uno lo tiene el ${this.W.boss.split(' ')[0]}, otro está en un cofre y el último en lo más alto de las islas. Tienes una <b>espada de energía</b> que apunta sola al monstruo más cercano (el tercer golpe seguido es un giro) y un <b>disparo</b> para atacar de lejos. Los <b>trampolines verdes</b> te suben a las torres.</div><button class="btn primary" id="aGo" style="font-size:20px;padding:12px 26px">¡ACEPTO LA MISIÓN!</button>`);
    d.querySelector('#aGo').onclick = () => { audio.sfx('select'); d.remove(); this.state = 'play'; this.t = 0; this._toast(this.isTouch ? '⚔️ espada · 🔫 disparo · los trampolines verdes te suben a las torres' : 'Mueve el puntero para caminar · Clic: espada · Espacio: saltar'); }; }
  _pauseUI() { const d = this._panel(`<div class="bung" style="font-size:32px;color:#ffb81c">PAUSA</div><div style="display:flex;flex-direction:column;gap:10px;margin-top:14px"><button class="btn primary" id="aR">CONTINUAR</button><button class="btn" id="aRe">REINICIAR MUNDO</button><button class="btn" id="aX">SALIR AL MENÚ</button></div>`);
    d.querySelector('#aR').onclick = () => { d.remove(); this.state = 'play'; }; d.querySelector('#aRe').onclick = () => { d.remove(); this.onRestart?.(); }; d.querySelector('#aX').onclick = () => { d.remove(); this.onExit?.(); }; }
  _endUI(win) { const st = this.stars || 0; const d = this._panel(win ? `<div class="bung" style="font-size:36px;color:#ffb81c">¡MUNDO COMPLETADO!</div><div style="font-size:44px;margin:6px 0">${'⭐'.repeat(st)}<span style="opacity:.25">${'⭐'.repeat(3 - st)}</span></div><div style="font-weight:800;font-size:16px;line-height:1.6">🪙 Monedas: ${this.gems}/${this.gemTotal}${this.gems >= Math.round(this.gemTotal * 0.8) ? ' ✔' : ' (junta el 80% para otra estrella)'}<br>❤ ${this.lost === 0 ? 'Sin perder vidas ✔' : `Perdiste ${this.lost} ${this.lost === 1 ? 'vida' : 'vidas'} (sin perder ninguna: otra estrella)`}<br>⏱ ${Math.floor(this.t / 60)}:${String(Math.floor(this.t % 60)).padStart(2, '0')}</div><div id="aRw" style="font-weight:900;color:#7ff6a0;margin:10px 0"></div><div style="font-weight:700;color:#cfd6e6;font-size:14px;margin-bottom:12px">${this.W.n < WORLDS.length ? `¡Desbloqueaste el Mundo ${this.W.n + 1}: ${WORLDS[this.W.n].name}!` : '¡Completaste todos los mundos!'}</div><div style="display:flex;gap:10px;justify-content:center"><button class="btn" id="aRe">JUGAR OTRA VEZ</button><button class="btn primary" id="aX">MENÚ</button></div>`
      : `<div class="bung" style="font-size:34px;color:#ff6b6b">¡TE QUEDASTE SIN VIDAS!</div><div style="font-weight:800;margin:10px 0 16px">Llevabas ${this.crystals}/3 cristales y ${this.gems} monedas. ¡Inténtalo de nuevo!</div><div style="display:flex;gap:10px;justify-content:center"><button class="btn primary" id="aRe">REINTENTAR</button><button class="btn" id="aX">MENÚ</button></div>`);
    d.querySelector('#aRe').onclick = () => { d.remove(); this.onRestart?.(); }; d.querySelector('#aX').onclick = () => { d.remove(); this.onExit?.(); }; this.endPanel = d; }
  dispose() { removeEventListener('keydown', this._kd); removeEventListener('keyup', this._ku); removeEventListener('pointerdown', this._pd); removeEventListener('pointermove', this._pm); removeEventListener('pointerup', this._pu); removeEventListener('contextmenu', this._cm); document.removeEventListener('mouseleave', this._ml); removeEventListener('blur', this._ml); this.hud?.remove(); this.scene.traverse(o => { if (o.geometry) o.geometry.dispose(); }); }
}
