import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

export { THREE };
const V3 = THREE.Vector3;

// ---------- utilidades ----------
let seed = 7;
export const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
function hash(x, y) { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); }
function vnoise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x, y) { let s = 0, a = 0.5, f = 1; for (let i = 0; i < 5; i++) { s += a * vnoise(x * f, y * f); f *= 2; a *= 0.5; } return s; }
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export function canvasTex(w, h, draw, rep, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  if (rep) t.repeat.set(rep[0], rep[1]);
  return t;
}
const phys = (o) => new THREE.MeshPhysicalMaterial(o);
const std = (o) => new THREE.MeshStandardMaterial(o);
export const glow = (r, g, b) => new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b), toneMapped: false });

// ---------- renderer ----------
export function makeRenderer(w, h, opts = {}) {
  const r = new THREE.WebGLRenderer({ antialias: !!opts.antialias, preserveDrawingBuffer: true, alpha: !!opts.alpha });
  r.setPixelRatio(1); r.setSize(w, h);
  r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = opts.exposure ?? 0.95;
  r.outputColorSpace = THREE.SRGBColorSpace;
  r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
  return r;
}
export function composer(renderer, scene, camera, w, h, bloom = [0.55, 0.45, 0.82]) {
  const rt = new THREE.WebGLRenderTarget(w, h, { samples: 8, type: THREE.HalfFloatType });
  const c = new EffectComposer(renderer, rt);
  c.addPass(new RenderPass(scene, camera));
  c.addPass(new UnrealBloomPass(new THREE.Vector2(w, h), bloom[0], bloom[1], bloom[2]));
  c.addPass(new OutputPass());
  return c;
}
export function studioEnv(renderer) {
  const p = new THREE.PMREMGenerator(renderer);
  return p.fromScene(new RoomEnvironment(), 0.04).texture;
}

import { CHARS, makeCharacter, M } from './pets.js';
import { RoundedBoxGeometry as RBG } from 'three/addons/geometries/RoundedBoxGeometry.js';
export { CHARS, makeCharacter };

// ---------- kart (mira hacia +z) ----------
function numberTex(n, bg) {
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#ffffff'; g.beginPath(); g.arc(128, 128, 118, 0, 7); g.fill();
    g.lineWidth = 14; g.strokeStyle = bg; g.stroke();
    g.fillStyle = '#141018'; g.font = '800 150px "Barlow Condensed", Arial Narrow, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(n), 128, 140);
  });
}
function wheel(r, w, hub, rimM = M.chrome) {
  const g = new THREE.Group();
  const tire = new THREE.Mesh(new THREE.CylinderGeometry(r, r, w, 24, 1), M.rubber); tire.rotation.z = Math.PI / 2; g.add(tire);
  const tread = new THREE.Mesh(new THREE.TorusGeometry(r - 0.02, 0.06, 6, 24), M.rubber);
  for (const s of [-1, 1]) { const t = tread.clone(); t.rotation.y = Math.PI / 2; t.position.x = s * w * 0.42; g.add(t); }
  for (const s of [-1, 1]) {
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.62, r * 0.62, 0.06, 20), rimM); rim.rotation.z = Math.PI / 2; rim.position.x = s * (w / 2 + 0.005); g.add(rim);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.28, r * 0.32, 0.1, 16), hub); cap.rotation.z = Math.PI / 2; cap.position.x = s * (w / 2 + 0.05); g.add(cap);
    for (let k = 0; k < 5; k++) { const sp = new THREE.Mesh(new THREE.BoxGeometry(0.04, r * 0.95, 0.09), rimM); sp.position.x = s * (w / 2 + 0.03); sp.rotation.x = k * Math.PI / 5; g.add(sp); }
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.5, r * 0.5, 0.03, 28), M.silver); disc.rotation.z = Math.PI / 2; disc.position.x = s * (w / 2 + 0.012); g.add(disc);
    const cal = new THREE.Mesh(new RBG(0.07, r * 0.32, r * 0.2, 2, 0.03), hub); cal.position.set(s * (w / 2 + 0.02), r * 0.36, -r * 0.1); g.userData.cal = (g.userData.cal || []).concat(cal); g.add(cal);
    const wall = new THREE.Mesh(new THREE.TorusGeometry(r * 0.8, 0.022, 6, 40), new THREE.MeshStandardMaterial({ color: 0x5a5d66, roughness: 0.7 })); wall.rotation.y = Math.PI / 2; wall.position.x = s * (w / 2 + 0.002); g.add(wall);
  }
  return g;
}
export function makeKart(id, opts = {}) {
  const c = CHARS[id]; const pt = opts.paint; const [bodyHex, accHex] = pt ? [pt.body, pt.acc] : c.kart;
  const fin = (hex) => pt?.finish === 'metal' ? std({ color: hex, metalness: 0.9, roughness: 0.18 }) : pt?.finish === 'mate' ? std({ color: hex, metalness: 0.1, roughness: 0.75 }) : phys({ color: hex, metalness: 0.35, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.04 });
  const paint = fin(bodyHex);
  const acc = pt?.neon ? glow(...pt.neon) : fin(accHex);
  const rimO = opts.rim; const rimM = !rimO ? M.chrome : rimO.neon ? glow(...rimO.neon) : rimO.metal ? std({ color: rimO.color, metalness: 1, roughness: 0.2 }) : phys({ color: rimO.color, roughness: 0.3, clearcoat: 1 });
  const k = new THREE.Group(); const chassis = new THREE.Group(); k.add(chassis);
  const add = (geo, mat, p, rot) => { const m = new THREE.Mesh(geo, mat); m.position.set(...p); if (rot) m.rotation.set(...rot); chassis.add(m); return m; };
  add(new RoundedBoxGeometry(1.9, 0.42, 3.1, 5, 0.19), paint, [0, 0.52, 0]);
  // franjas de carreras, tomas de aire, luces y arco de seguridad
  const stripeM = pt?.neon ? acc : fin(accHex);
  for (const s of [-1, 1]) add(new RoundedBoxGeometry(0.16, 0.03, 2.9, 2, 0.012), stripeM, [s * 0.24, 0.735, 0.05]);
  for (const s of [-1, 1]) { add(new RoundedBoxGeometry(0.05, 0.22, 0.7, 2, 0.04), M.rubber, [s * 1.365, 0.6, 0.45]); for (let q = 0; q < 3; q++) add(new THREE.BoxGeometry(0.06, 0.025, 0.62), M.darkMetal, [s * 1.37, 0.53 + q * 0.07, 0.45]); }
  for (const s of [-1, 1]) { add(new RoundedBoxGeometry(0.34, 0.12, 0.05, 2, 0.03), glow(4, 0.25, 0.2), [s * 0.5, 0.78, -1.84]); add(new THREE.TorusGeometry(0.11, 0.022, 8, 24), M.chrome, [s * 0.5, 0.55, 2.315]); }
  add(new THREE.TorusGeometry(0.46, 0.05, 10, 32, Math.PI), M.chrome, [0, 1.25, -0.98], [0, 0, 0]);
  add(new RoundedBoxGeometry(0.7, 0.16, 0.3, 2, 0.06), M.darkMetal, [0, 1.05, 0.78], [0.5, 0, 0]);
  add(new RoundedBoxGeometry(1.45, 0.38, 1.1, 5, 0.17), acc, [0, 0.5, 1.75]);
  add(new RoundedBoxGeometry(2.1, 0.16, 0.45, 4, 0.07), M.darkMetal, [0, 0.38, 2.25]);
  for (const s of [-1, 1]) add(new RoundedBoxGeometry(0.5, 0.42, 1.7, 5, 0.18), acc, [s * 1.12, 0.56, 0.15]);
  add(new RoundedBoxGeometry(1.05, 0.95, 0.28, 3, 0.12), M.seat, [0, 1.12, -0.72], [-0.15, 0, 0]);
  add(new RoundedBoxGeometry(1.3, 0.62, 0.95, 3, 0.18), M.darkMetal, [0, 0.98, -1.35]);
  for (const s of [-1, 1]) {
    const p = add(new THREE.CylinderGeometry(0.13, 0.16, 0.7, 24, 1, true), M.chrome, [s * 0.38, 1.12, -1.95], [Math.PI / 2 + 0.35, 0, 0]);
    p.material = M.chrome;
    const flameOn = opts.boost;
    const fl = add(new THREE.CircleGeometry(0.12, 24), flameOn ? glow(6, 2.2, 0.4) : glow(1.2, 0.3, 0.05), [s * 0.38, 1.24, -2.28], [Math.PI - 0.35, 0, 0]);
    if (flameOn) { const cone = add(new THREE.ConeGeometry(0.16, 1.4, 20, 1, true), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 1.6, 0.3), toneMapped: false, transparent: true, opacity: 0.85, side: THREE.DoubleSide }), [s * 0.38, 1.45, -2.85], [-Math.PI / 2 - 0.35, 0, 0]); cone.castShadow = false; const inner = add(new THREE.ConeGeometry(0.08, 0.9, 16), glow(6, 6, 4), [s * 0.38, 1.38, -2.6], [-Math.PI / 2 - 0.35, 0, 0]); }
  }
  add(new RoundedBoxGeometry(2.3, 0.1, 0.55, 4, 0.04), acc, [0, 1.78, -1.75], [0.12, 0, 0]);
  for (const s of [-1, 1]) { add(new RoundedBoxGeometry(0.08, 0.5, 0.6, 3, 0.03), paint, [s * 1.15, 1.6, -1.75]); add(new THREE.CylinderGeometry(0.04, 0.04, 0.55, 12), M.darkMetal, [s * 0.5, 1.5, -1.62]); }
  add(new THREE.CylinderGeometry(0.04, 0.04, 0.55, 12), M.darkMetal, [0, 1.05, 0.65], [0.9, 0, 0]);
  add(new THREE.TorusGeometry(0.26, 0.045, 12, 40), M.seat, [0, 1.25, 0.5], [0.7, 0, 0]);
  const plate = add(new THREE.CircleGeometry(0.28, 40), new THREE.MeshStandardMaterial({ map: numberTex(c.num, '#' + accHex.toString(16).padStart(6, '0')), roughness: 0.4 }), [0, 0.7, 2.31], [-0.45, 0, 0]);
  for (const s of [-1, 1]) add(new THREE.CircleGeometry(0.1, 24), glow(3, 3, 2.4), [s * 0.5, 0.55, 2.31]);
  for (const s of [-1, 1]) { const pl = add(new THREE.CircleGeometry(0.3, 40), plate.material, [s * 1.38, 0.6, 0.2], [0, s * Math.PI / 2, 0]); }
  const hub = phys({ color: accHex, metalness: 0.5, roughness: 0.25, clearcoat: 1 });
  const wr = [];
  for (const s of [-1, 1]) {
    const rw = wheel(0.56, 0.56, hub, rimM); rw.position.set(s * 1.28, 0.56, -1.15); k.add(rw);
    const fw = wheel(0.45, 0.42, hub, rimM); fw.position.set(s * 1.12, 0.45, 1.3); fw.rotation.y = opts.steer || 0; k.add(fw); wr.push(rw);
  }
  const allW = []; k.children.forEach(o => { if (o !== chassis) allW.push(o); });
  const body = opts.body || 'classic';
  if (body === 'buggy') { chassis.position.y += 0.35; allW.forEach(w => { w.scale.setScalar(1.4); w.position.y *= 1.4; w.position.x *= 1.08; }); const cage = new THREE.Group(); const cm = M.chrome; for (const s of [-1, 1]) { const b = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.06, 10, 32, Math.PI), cm); b.position.set(s * 0.62, 1.15, -0.55); b.rotation.y = Math.PI / 2; chassis.add(b); } const top = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.24, 10), cm); top.rotation.z = Math.PI / 2; top.position.set(0, 1.9, -0.55); chassis.add(top); for (const s of [-1, 1]) { const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.12, 0.2, 20), cm); lamp.rotation.x = Math.PI / 2; lamp.position.set(s * 0.35, 1.95, -0.3); chassis.add(lamp); const gl = new THREE.Mesh(new THREE.CircleGeometry(0.13, 20), glow(3, 3, 2.4)); gl.position.set(s * 0.35, 1.95, -0.19); chassis.add(gl); } }
  if (body === 'bolido') { chassis.scale.set(1, 0.85, 1.18); allW.forEach(w => { w.scale.setScalar(0.9); w.position.z *= 1.15; w.position.y *= 0.9; }); const wing = new THREE.Mesh(new RoundedBoxGeometry(2.9, 0.12, 0.8, 4, 0.05), acc); wing.position.set(0, 2.2, -1.9); wing.rotation.x = 0.15; chassis.add(wing); const fin = new THREE.Mesh(new RoundedBoxGeometry(0.1, 0.9, 1.2, 3, 0.04), paint); fin.position.set(0, 1.75, -1.6); chassis.add(fin); const nose2 = new THREE.Mesh(new RoundedBoxGeometry(2.4, 0.08, 0.6, 3, 0.03), acc); nose2.position.set(0, 0.3, 2.55); chassis.add(nose2); }
  if (body === 'burbuja') { allW.forEach(w => { const f = new THREE.Mesh(new THREE.SphereGeometry(0.75, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), paint); f.position.copy(w.position).setY(w.position.y + 0.05); f.scale.set(0.75, 0.7, 1); chassis.add(f); }); const dome = new THREE.Mesh(new THREE.SphereGeometry(1.1, 40, 24, 0, Math.PI * 2, 0, Math.PI / 2), paint); dome.scale.set(0.95, 0.55, 1.2); dome.position.set(0, 0.72, 1.35); chassis.add(dome); }
  if (body === 'cohete') { chassis.scale.set(0.95, 0.9, 1.22); allW.forEach(w => { w.scale.setScalar(0.85); w.position.y *= 0.85; w.position.z *= 1.12; }); const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.5, 2.2, 28), acc); tube.rotation.x = Math.PI / 2; tube.position.set(0, 1.15, -2.0); chassis.add(tube); const noz = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.34, 0.4, 28, 1, true), M.chrome); noz.rotation.x = Math.PI / 2; noz.position.set(0, 1.15, -3.2); chassis.add(noz); const fireC = new THREE.Mesh(new THREE.CircleGeometry(0.33, 24), glow(5, 2, 0.5)); fireC.position.set(0, 1.15, -3.25); fireC.rotation.y = Math.PI; chassis.add(fireC); for (let i = 0; i < 3; i++) { const f = new THREE.Mesh(new RoundedBoxGeometry(0.08, 0.8, 0.9, 3, 0.03), paint); const a = i * 2.094; f.position.set(Math.sin(a) * 0.55, 1.15 + Math.cos(a) * 0.55, -2.6); f.rotation.z = -a; chassis.add(f); } const tip = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.9, 28), paint); tip.rotation.x = Math.PI / 2; tip.position.set(0, 0.55, 2.6); tip.scale.set(1.4, 0.6, 1); chassis.add(tip); }
  if (body === 'monstruo') { chassis.position.y += 0.75; allW.forEach(w => { w.scale.setScalar(1.75); w.position.y *= 1.75; w.position.x *= 1.18; }); for (const s of [-1, 1]) for (const z of [-1.15, 1.3]) { const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 1.1, 10), M.chrome); sh.position.set(s * 1.1, 0.05, z); sh.rotation.z = s * 0.5; chassis.add(sh); } const bar = new THREE.Mesh(new RoundedBoxGeometry(2.6, 0.3, 0.3, 3, 0.1), M.darkMetal); bar.position.set(0, 0.35, 2.55); chassis.add(bar); for (const s of [-1, 1]) { const st = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.09, 1.0, 12), M.chrome); st.position.set(s * 0.7, 1.9, -1.5); chassis.add(st); const fl2 = new THREE.Mesh(new THREE.CircleGeometry(0.1, 16), glow(5, 1.6, 0.3)); fl2.position.set(s * 0.7, 2.41, -1.5); fl2.rotation.x = -Math.PI / 2; chassis.add(fl2); } }
  if (!opts.noDriver) { const ch = makeCharacter(id); ch.scale.setScalar(1.32); ch.position.set(0, 0.9 + (body === 'buggy' ? 0.35 : body === 'monstruo' ? 0.75 : 0), -0.4); k.add(ch); k.userData.char = ch; }
  if (body === 'lowrider') { chassis.position.y -= 0.18; chassis.scale.set(1.08, 0.9, 1.12); allW.forEach(w => { w.scale.setScalar(0.85); w.position.y *= 0.85; }); const chromeBar = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.3, 12), M.chrome); chromeBar.rotation.z = Math.PI / 2; chromeBar.position.set(0, 0.35, 2.45); chassis.add(chromeBar); for (const s of [-1, 1]) { const st = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.8, 10), M.chrome); st.rotation.x = Math.PI / 2; st.position.set(s * 1.0, 0.6, 0); chassis.add(st); } }
  if (opts.silhouette) { const sm = new THREE.MeshStandardMaterial({ color: 0x120a22, roughness: 0.5, metalness: 0.2 }); k.traverse(o => { if (o.isMesh) o.material = sm; }); }
  k.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  k.userData = { ...k.userData, chassis, rearWheels: wr };
  return k;
}

// ---------- pista ----------
export function trackCurve(pts = [[0, 0], [70, -14], [135, 8], [175, 70], [150, 140], [85, 160], [45, 120], [0, 128], [-60, 168], [-128, 132], [-150, 55], [-100, -8], [-50, -24]]) {
  return new THREE.CatmullRomCurve3(pts.map(([x, z]) => new V3(x * 1.25, 0, z * 1.25)), true, 'centripetal');
}
function ribbon(curve, N, a, b, y, vLen, mat) {
  const L = curve.getLength(); const pos = [], uv = [], idx = [];
  for (let i = 0; i <= N; i++) {
    const u = i / N; const p = curve.getPointAt(u % 1); const t = curve.getTangentAt(u % 1); const n = new V3(-t.z, 0, t.x).normalize();
    pos.push(p.x + n.x * a, y, p.z + n.z * a, p.x + n.x * b, y, p.z + n.z * b);
    uv.push(0, u * L / vLen, 1, u * L / vLen);
    if (i < N) { const q = i * 2; idx.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  if (g.attributes.normal.getY(0) < 0) { for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; } g.setIndex(idx); g.computeVertexNormals(); }
  const m = new THREE.Mesh(g, mat); m.receiveShadow = true; return m;
}
export const ROAD_W = 22;
export function placeOnTrack(obj, curve, u, lateral = 0, yawExtra = 0) {
  u = ((u % 1) + 1) % 1;
  const p = curve.getPointAt(u), t = curve.getTangentAt(u), n = new V3(-t.z, 0, t.x).normalize();
  obj.position.copy(p).addScaledVector(n, lateral);
  obj.rotation.y = Math.atan2(t.x, t.z) + yawExtra;
  return { p, t, n };
}

// ---------- efectos ----------
const puffTex = () => canvasTex(128, 128, (g, w, h) => { const gr = g.createRadialGradient(64, 64, 4, 64, 64, 62); gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
export function driftFX(scene, kart, color = [0.6, 1.4, 6]) {
  const sparkMat = glow(...color); const hot = glow(6, 6, 6);
  const pt = puffTex(); const smokeMat = new THREE.SpriteMaterial({ map: pt, color: 0xf2efe9, transparent: true, opacity: 0.3, depthWrite: false });
  kart.updateMatrixWorld(true);
  for (const w of kart.userData.rearWheels) {
    const base = new V3(); w.getWorldPosition(base); base.y = 0.15;
    const back = new V3(0, 0, -1).applyQuaternion(kart.quaternion); const side = new V3(1, 0, 0).applyQuaternion(kart.quaternion);
    for (let i = 0; i < 24; i++) {
      const s = new THREE.Mesh(new THREE.SphereGeometry(0.025 + rnd() * 0.03, 8, 6), rnd() < 0.3 ? hot : sparkMat);
      const d = rnd() * 2.2; s.position.copy(base).addScaledVector(back, d + 0.4).addScaledVector(side, (rnd() - 0.5) * 1.2); s.position.y += rnd() * 0.9 + d * 0.2; s.scale.set(1, 1, 3 + rnd() * 4); s.lookAt(s.position.clone().add(back)); scene.add(s);
    }
    for (let i = 0; i < 10; i++) { const sp = new THREE.Sprite(smokeMat); const d = 0.6 + i * 0.45; sp.position.copy(base).addScaledVector(back, d).addScaledVector(side, (rnd() - 0.5) * 0.8); sp.position.y = 0.3 + i * 0.12; const sc = 0.9 + i * 0.28; sp.scale.set(sc, sc, 1); scene.add(sp); }
  }
}
export function dustFX(scene, kart) {
  const smokeMat = new THREE.SpriteMaterial({ map: puffTex(), color: 0xe8dcc6, transparent: true, opacity: 0.35, depthWrite: false });
  kart.updateMatrixWorld(true);
  for (const w of kart.userData.rearWheels) { const base = new V3(); w.getWorldPosition(base); const back = new V3(0, 0, -1).applyQuaternion(kart.quaternion); for (let i = 0; i < 5; i++) { const sp = new THREE.Sprite(smokeMat); sp.position.copy(base).addScaledVector(back, 0.6 + i * 0.6); sp.position.y = 0.3 + i * 0.1; const sc = 0.7 + i * 0.3; sp.scale.set(sc, sc, 1); scene.add(sp); } }
}

// ---------- optimización: fusionar mallas ----------
import { mergeGeometries as _mg } from 'three/addons/utils/BufferGeometryUtils.js';
function _prep(o, rel, keepUv, keepColor) { let g = o.geometry.clone(); if (g.index) g = g.toNonIndexed(); for (const k of Object.keys(g.attributes)) if (!(k === 'position' || k === 'normal' || (keepUv && k === 'uv') || (keepColor && k === 'color'))) g.deleteAttribute(k); if (keepColor && !g.attributes.color) { const n = g.attributes.position.count; g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(n * 3).fill(1), 3)); } if (!g.attributes.normal) g.computeVertexNormals(); if (keepUv && !g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); g.applyMatrix4(rel); g.clearGroups(); return g; }
// Fusiona todas las mallas simples de un grupo en 3 mallas (mate, metálica, brillante) con color por vértice.
export function bakeGroup(group, opts = {}) {
  group.updateMatrixWorld(true); const inv = group.matrixWorld.clone().invert(); const B = { matte: [], paint: [], metal: [], glow: [], gloss: [], fur: [] }; const rm = [];
  group.traverse(o => { if (!o.isMesh || o.userData.keep || o.isInstancedMesh) return; const m = o.material; if (Array.isArray(m) || m.map || (m.transparent && !m.isMeshBasicMaterial)) return; if (opts.skip && opts.skip(o)) return;
    const g = _prep(o, new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld), false); const c = m.color || new THREE.Color(1, 1, 1); const n = g.attributes.position.count; const arr = new Float32Array(n * 3); for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; } g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    (m.isMeshBasicMaterial ? B.glow : m.metalness > 0.6 ? B.metal : (m.clearcoat >= 0.9 && m.roughness <= 0.16 && !m.sheen) ? B.gloss : m.sheen >= 0.5 ? B.fur : (m.clearcoat > 0.5 ? B.paint : B.matte)).push(g); rm.push(o); });
  rm.forEach(o => o.parent.remove(o));
  const mats = _bakeMats; const out = [];
  for (const k in B) if (B[k].length) { const mesh = new THREE.Mesh(_mg(B[k]), mats[k]); mesh.castShadow = k !== 'glow' && opts.shadow !== false; mesh.receiveShadow = k === 'matte' || k === 'paint' || k === 'fur'; mesh.userData.keep = true; group.add(mesh); out.push(mesh); }
  return out;
}
const _rim = (m, col = 0xffffff, k = 0.35) => { m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n  { float fr = pow(1.0 - clamp(dot(normalize(vNormal), normalize(vViewPosition)), 0.0, 1.0), 3.0); totalEmissiveRadiance += vec3(${new THREE.Color(col).r.toFixed(3)}, ${new THREE.Color(col).g.toFixed(3)}, ${new THREE.Color(col).b.toFixed(3)}) * fr * ${k.toFixed(2)}; }`); }; m.customProgramCacheKey = () => 'rim' + k; return m; };
const _bakeMats = { paint: _rim(new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.32, metalness: 0.2, clearcoat: 1, clearcoatRoughness: 0.06 }), 0xfff2d8, 0.4), matte: _rim(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.02 }), 0xfff2d8, 0.32), metal: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.18, metalness: 1 }), gloss: new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.06, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.02 }), fur: _rim(new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.58, metalness: 0, sheen: 1, sheenRoughness: 0.42, sheenColor: new THREE.Color(0xffffff), clearcoat: 0.12, clearcoatRoughness: 0.5 }), 0xfff4e6, 0.5), glow: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }) };
// Kart listo para jugar: ruedas delanteras separadas (para girar) y el resto fusionado.
export function bakeKart(k) {
  const front = k.children.filter(o => o !== k.userData.chassis && o.type === 'Group' && o.position.z > 0.5);
  for (const w of front) bakeGroup(w);
  bakeGroup(k, { skip: (o) => front.some(w => { let p = o.parent; while (p) { if (p === w) return true; p = p.parent; } return false; }) });
  k.userData.front = front; return k;
}
// Fusiona mallas estáticas del escenario que comparten material.
export function mergeStatic(root) {
  root.updateMatrixWorld(true); const groups = new Map();
  root.traverse(o => { if (!o.isMesh || o.isInstancedMesh || o.userData.keep || Array.isArray(o.material) || o.material.isShaderMaterial) return; const g = o.geometry; const key = o.material.uuid + (o.castShadow ? 's' : '') + (o.receiveShadow ? 'r' : ''); if (!groups.has(key)) groups.set(key, []); groups.get(key).push(o); });
  let saved = 0;
  for (const list of groups.values()) { if (list.length < 3) continue; const keepUv = !!list[0].material.map || !!list[0].material.alphaMap; const keepColor = !!list[0].material.vertexColors; const geos = list.map(o => _prep(o, o.matrixWorld, keepUv, keepColor)); const mg = _mg(geos); if (!mg) continue; const m = new THREE.Mesh(mg, list[0].material); m.castShadow = list[0].castShadow; m.receiveShadow = list[0].receiveShadow; root.add(m); list.forEach(o => o.parent.remove(o)); saved += list.length - 1; }
  return saved;
}
