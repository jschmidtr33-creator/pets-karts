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
  r.shadowMap.enabled = true; r.shadowMap.type = matchMedia('(pointer: coarse)').matches ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap; // sombra suave es cara en celular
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

// ---------- karts: ver karts.js ----------
export { makeKart, KART_BODIES } from './karts.js';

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
const _rim = (m, col = 0xffffff, k = 0.35) => { m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n  { float fr = pow(1.0 - clamp(dot(normalize(vNormal), normalize(vViewPosition)), 0.0, 1.0), 3.0); totalEmissiveRadiance += mix(vec3(${new THREE.Color(col).r.toFixed(3)}, ${new THREE.Color(col).g.toFixed(3)}, ${new THREE.Color(col).b.toFixed(3)}), diffuseColor.rgb * 1.4, 0.55) * fr * ${k.toFixed(2)}; }`); }; m.customProgramCacheKey = () => 'rim' + k; return m; };
// pintura con escamas metálicas: destellos finos que titilan al mover la cámara, bajo un barniz brillante
const _flake = (m) => { if (typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches) return m; const prev = m.onBeforeCompile; m.onBeforeCompile = (sh, r) => { prev && prev(sh, r); sh.vertexShader = 'varying vec3 vFlP;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vFlP = position;');
  sh.fragmentShader = 'varying vec3 vFlP;\nfloat flH(vec3 p){ return fract(sin(dot(floor(p), vec3(12.9898, 78.233, 37.719))) * 43758.5453); }\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
   { vec3 fp = vFlP * 140.0; float h = flH(fp); float h2 = flH(fp + 17.3); vec3 fn = normalize(vec3(h - 0.5, h2 - 0.5, 1.0)); float sp = pow(max(dot(fn, normalize(vViewPosition + vec3(h2 * 3.0))), 0.0), 40.0); totalEmissiveRadiance += diffuseColor.rgb * 0.35 * step(0.82, h) * sp + vec3(0.9) * step(0.985, h) * sp * 0.6; }`); }; m.customProgramCacheKey = () => 'flake'; return m; };
const _bakeMats = { paint: _flake(_rim(new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.28, metalness: 0.35, clearcoat: 1, clearcoatRoughness: 0.04 }), 0xfff2d8, 0.26)), matte: _rim(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.02 }), 0xfff2d8, 0.2), metal: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.18, metalness: 1 }), gloss: new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.06, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.02 }), fur: _rim(new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.58, metalness: 0, sheen: 1, sheenRoughness: 0.42, sheenColor: new THREE.Color(0xffffff), clearcoat: 0.12, clearcoatRoughness: 0.5 }), 0xfff4e6, 0.3), glow: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }) };
// Ojos vivos: parpadeo aleatorio, mirada hacia la curva y gestos (1 = feliz, 2 = golpeado, 3 = triste).
export function animFace(ch, dt, mood = 0, look = 0) {
  const E = ch && ch.userData.eyes; if (!E || !E.length) return; const u = ch.userData;
  if (u.bt === undefined) u.bt = 0.8 + Math.random() * 2.5; u.bt -= dt; let sy = 1;
  if (u.bt < 0) { const p = -u.bt / 0.16; if (p >= 1) u.bt = Math.random() < 0.2 ? 0.25 : 1.8 + Math.random() * 3.2; else sy = 0.08 + Math.abs(1 - 2 * p) * 0.92; }
  u.mood = (u.mood || 0) + ((mood === 1 ? 1 : 0) - (u.mood || 0)) * Math.min(1, dt * 10);
  u.hurt = (u.hurt || 0) + ((mood === 2 || mood === 3 ? 1 : 0) - (u.hurt || 0)) * Math.min(1, dt * 10);
  u.lk = (u.lk || 0) + (look - (u.lk || 0)) * Math.min(1, dt * 6);
  u.br = (u.br || 0) + dt; const breath = Math.sin(u.br * 2.2);
  for (const e of E) { const d = e.userData.eye, sx = Math.sign(e.position.x) || 1;
    // cejas: arriba si está feliz, en V si está bravo (golpe), caídas si está triste
    if (d.brow) { const bs = d.brow; e.position.y = (e.userData.y0 ??= e.position.y) + u.mood * 0.018 - (mood === 2 ? u.hurt * 0.012 : 0) + breath * 0.001; e.rotation.z = (mood === 2 ? -bs * 0.45 : mood === 3 ? bs * 0.4 : 0) * u.hurt + u.mood * bs * 0.12; continue; }
    if (d.mouth) { const open = mood === 2 || mood === 3 ? u.hurt : 0; e.scale.set(1 + u.mood * 0.45, Math.max(0.001, (1 + u.mood * 0.9) * (1 - open)), 1); e.rotation.z = mood === 3 ? Math.PI * u.hurt : 0; if (mood === 3) e.scale.y = Math.max(0.001, 1); continue; }
    if (d.mouthO) { const open = mood === 2 ? u.hurt : 0; e.scale.setScalar(Math.max(0.001, open * (0.9 + Math.sin(u.br * 18) * 0.08))); continue; }
    e.scale.set(d.s * (1 + u.mood * 0.06), d.s * Math.min(sy, 1 - u.mood * 0.55 - u.hurt * 0.35), d.s);
    e.rotation.z = u.hurt * sx * (mood === 3 ? 0.3 : -0.32) + u.mood * sx * -0.08;
    e.rotation.y = d.ry + u.lk * 0.22; }
}
// Cuerpo vivo: brazos que giran el volante, cabeza que mira la curva, festejo y susto.
// st: { steer, mood (0 normal, 1 feliz, 2 golpe, 3 triste), cheer (0..1), look }
export function animPilot(ch, dt, st = {}) {
  if (!ch) return; animFace(ch, dt, st.mood || 0, st.look ?? -(st.steer || 0)); const u = ch.userData; if (!u.live) return; { const b = Math.sin((u.br || 0) * 2.2); for (const a2 of u.arms || []) a2.position.y = (a2.userData.py0 ??= a2.position.y) + b * 0.006; if (u.headPivot) u.headPivot.position.y = (u.headPivot.userData.py0 ??= u.headPivot.position.y) + b * 0.008; }
  u.pt = (u.pt || 0) + dt; const t = u.pt, k = Math.min(1, dt * 9); const steer = st.steer || 0, cheer = st.cheer || 0, hit = st.mood === 2 ? 1 : 0;
  u.ch2 = (u.ch2 || 0) + (cheer - (u.ch2 || 0)) * Math.min(1, dt * 5); u.hit2 = (u.hit2 || 0) + (hit - (u.hit2 || 0)) * Math.min(1, dt * 8);
  for (const a of u.arms || []) { const sx = a.userData.arm; let rx = -steer * sx * 0.2, rz = 0;
    rx += u.ch2 * (-1.95 + Math.sin(t * 9 + sx) * 0.18); rz += u.ch2 * sx * (0.35 + (sx > 0 ? Math.sin(t * 11) * 0.3 : 0));
    rx += u.hit2 * (-0.9 + Math.sin(t * 28 + sx * 2) * 0.35); rz += u.hit2 * sx * 0.4;
    a.rotation.x += (rx - a.rotation.x) * k; a.rotation.z += (rz - a.rotation.z) * k; }
  const h = u.headPivot; if (h) { const ry = (st.look ?? -steer) * 0.32 + u.hit2 * Math.sin(t * 22) * 0.25, rx = -u.ch2 * 0.22 + (st.mood === 3 ? 0.25 : 0); h.rotation.y += (ry - h.rotation.y) * k; h.rotation.x += (rx - h.rotation.x) * k; h.rotation.z += (u.ch2 * Math.sin(t * 6) * 0.12 - h.rotation.z) * k; }
}
// Kart listo para jugar: ruedas delanteras separadas (para girar) y el resto fusionado.
export function bakeKart(k, opts = {}) {
  // ruedas (giran), piloto (se anima) y carrocería se fusionan por separado
  const wheels = k.children.filter(o => o !== k.userData.chassis && o !== k.userData.char && o.type === 'Group');
  let front = wheels.filter(w => w.position.z > 0.5); let rear = wheels.filter(w => w.position.z <= 0.5);
  if (opts.lite && front.length === 2) { const ax = new THREE.Group(); ax.position.set(0, front[0].position.y, front[0].position.z); ax.userData.r = front[0].userData.r; k.add(ax); for (const w of front) { w.position.y = 0; w.position.z = 0; ax.add(w); } wheels.splice(wheels.indexOf(front[0]), 1); wheels.splice(wheels.indexOf(front[1]), 1); wheels.push(ax); front = [ax]; }
  if (rear.length === 2 && Math.abs(rear[0].position.z - rear[1].position.z) < 0.01 && Math.abs(rear[0].position.y - rear[1].position.y) < 0.01) { // un solo eje trasero = menos mallas
    const ax = new THREE.Group(); ax.position.set(0, rear[0].position.y, rear[0].position.z); ax.userData.r = rear[0].userData.r; k.add(ax); for (const w of rear) { w.position.y = 0; w.position.z = 0; ax.add(w); } wheels.splice(0, wheels.length, ...front, ax); rear = [ax]; }
  const sep = [...wheels]; if (k.userData.char && !opts.lite) sep.push(k.userData.char); if (opts.lite) k.userData.char = null;
  if (k.userData.char && !opts.lite) { const E = []; k.userData.char.traverse(o => { if (o.userData.eye) E.push(o); }); for (const e of E) bakeGroup(e, { shadow: false }); const cu = k.userData.char.userData; cu.eyes = E; if (cu.headPivot) bakeGroup(cu.headPivot); for (const a of cu.arms || []) bakeGroup(a); cu.live = true; }
  for (const g of sep) bakeGroup(g);
  for (const w of wheels) w.rotation.order = 'YXZ';
  bakeGroup(k, { skip: (o) => sep.some(w => { let p = o.parent; while (p) { if (p === w) return true; p = p.parent; } return false; }) });
  if (k.userData.char) { const c = k.userData.char; c.userData.base = { y: c.position.y, z: c.position.z }; }
  k.userData.front = front; k.userData.rear = rear; return k;
}
// Fusiona mallas estáticas del escenario que comparten material.
export function mergeStatic(root) {
  root.updateMatrixWorld(true); const groups = new Map();
  root.traverse(o => { if (!o.isMesh || o.isInstancedMesh || o.userData.keep || Array.isArray(o.material) || o.material.isShaderMaterial) return; const g = o.geometry; const key = o.material.uuid + (o.castShadow ? 's' : '') + (o.receiveShadow ? 'r' : ''); if (!groups.has(key)) groups.set(key, []); groups.get(key).push(o); });
  let saved = 0;
  for (const list of groups.values()) { if (list.length < 3) continue; const keepUv = !!list[0].material.map || !!list[0].material.alphaMap; const keepColor = !!list[0].material.vertexColors; const geos = list.map(o => _prep(o, o.matrixWorld, keepUv, keepColor)); const mg = _mg(geos); if (!mg) continue; const m = new THREE.Mesh(mg, list[0].material); m.castShadow = list[0].castShadow; m.receiveShadow = list[0].receiveShadow; root.add(m); list.forEach(o => o.parent.remove(o)); saved += list.length - 1; }
  return saved;
}
