import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { HERO_CHARS, makeHero } from './heroes.js';
const V3 = THREE.Vector3;
const phys = (o) => new THREE.MeshPhysicalMaterial(o);
const std = (o) => new THREE.MeshStandardMaterial(o);
const glow = (r, g, b) => new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b), toneMapped: false });

export const M = {
  white: phys({ color: 0xffffff, roughness: 0.22, clearcoat: 0.7 }),
  black: phys({ color: 0x0b0a10, roughness: 0.08, clearcoat: 1 }),
  chrome: std({ color: 0xffffff, metalness: 1, roughness: 0.12 }),
  rubber: std({ color: 0x18181c, roughness: 0.88 }),
  darkMetal: std({ color: 0x3a3d46, metalness: 0.85, roughness: 0.32 }),
  seat: phys({ color: 0x1d1a26, roughness: 0.45, clearcoat: 0.3 }),
  gold: std({ color: 0xffc94a, metalness: 1, roughness: 0.2 }),
  silver: std({ color: 0xe6e8ef, metalness: 1, roughness: 0.18 }),
  pink: phys({ color: 0xff8fb1, roughness: 0.45, sheen: 0.6, sheenColor: new THREE.Color(0xffd6e4) })
};
const hiMat = glow(3, 3, 3);
// Luz de borde suave (estilo película animada) para que los personajes se despeguen del fondo.
function rimLight(m, str = 0.45) { m.onBeforeCompile = (sh) => { sh.uniforms.rimStr = { value: str }; sh.fragmentShader = 'uniform float rimStr;\n' + sh.fragmentShader.replace('#include <opaque_fragment>', 'float rimF = pow(1.0 - saturate(dot(normalize(normal), normalize(vViewPosition))), 2.6);\noutgoingLight += mix(vec3(1.0), diffuseColor.rgb, 0.35) * rimF * rimStr;\n#include <opaque_fragment>'); }; m.customProgramCacheKey = () => 'rim' + str; return m; }
const fur = (hex, extra = {}) => rimLight(phys({ color: hex, roughness: 0.6, sheen: 1, sheenColor: new THREE.Color(0xffffff).lerp(new THREE.Color(hex), 0.3), sheenRoughness: 0.4, ...extra }));
const skinMat = (hex, extra = {}) => fur(hex, { roughness: 0.5, clearcoat: 0.3, ...extra });
const gloss = (hex, extra = {}) => phys({ color: hex, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.08, ...extra });

function sph(r, mat, pos, scale, seg = 36) { const m = new THREE.Mesh(new THREE.SphereGeometry(r, seg, Math.round(seg * 0.7)), mat); if (pos) m.position.set(...pos); if (scale) m.scale.set(...scale); return m; }
function caps(r, len, mat) { return new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 6, 12), mat); }
function cone(r, h, mat, seg = 16) { return new THREE.Mesh(new THREE.ConeGeometry(r, h, seg), mat); }
function torus(R, r, mat, arc = Math.PI * 2) { return new THREE.Mesh(new THREE.TorusGeometry(R, r, 8, 28, arc), mat); }
const P = (m, x, y, z, rx = 0, ry = 0, rz = 0) => { m.position.set(x, y, z); m.rotation.set(rx, ry, rz); return m; };

// ------------ elenco ------------
// estilo: carácter, ojos, orejas, hocico, boca, cejas, accesorios
export const CHARS = {
  kiara:   { name: 'Kiara', breed: 'San Bernardo', vibe: 'Protectora', kart: [0xc8322a, 0xfff1d6], num: 21, st: [3, 3, 3, 5] },
  michi:   { name: 'Michi', breed: 'Gato callejero', vibe: 'Pícaro', kart: [0xff7a1a, 0x2b2d42], num: 9, st: [4, 5, 3, 2] },
  volt:    { name: 'Volt', breed: 'Robot', vibe: 'Calculador', kart: [0x2a3a52, 0x39d0ff], num: 101, st: [4, 4, 4, 3] },
  zorg:    { name: 'Zorg', breed: 'Alienígena', vibe: 'Impredecible', kart: [0x2fbf71, 0x9b5cff], num: 51, st: [3, 5, 5, 1] },
  nova:    { name: 'Nova', breed: 'Astronauta', vibe: 'Precisa', kart: [0xf2f4f8, 0x1f5bd6], num: 7, st: [4, 4, 4, 2] },
  draco:   { name: 'Draco', breed: 'Dragón', vibe: 'Feroz', kart: [0x8c1616, 0xffb81c], num: 66, st: [5, 3, 2, 4] },
  ronin:   { name: 'Ronin', breed: 'Ninja', vibe: 'Silencioso', kart: [0x15181f, 0xd7261e], num: 13, st: [4, 5, 4, 1] },
  tibu:    { name: 'Tibu', breed: 'Tiburón', vibe: 'Agresivo', kart: [0x1e4a7a, 0xe8edf5], num: 88, st: [5, 3, 3, 4] },
  bao:     { name: 'Bao', breed: 'Panda', vibe: 'Tranquilo', kart: [0xf4f4f4, 0x15181f], num: 8, st: [3, 4, 4, 4] },
  catrina: { name: 'Catrina', breed: 'Calavera', vibe: 'Elegante', kart: [0x2a0f3a, 0xff3b6b], num: 2, st: [5, 4, 3, 2] },
  yeti:    { name: 'Yeti', breed: 'Criatura de nieve', vibe: 'Imparable', kart: [0xdfe9f5, 0x2f7de0], num: 99, st: [4, 2, 3, 5] },
  tito:    { name: 'Tito', breed: 'Dinosaurio', vibe: 'Rugidor', kart: [0x2f9e44, 0xffd23f], num: 65, st: [5, 4, 3, 4] },
  bruno:   { name: 'Bruno', breed: 'Gorila', vibe: 'Jefe', kart: [0x1b1d24, 0xffc94a], num: 1, st: [5, 3, 3, 5] },
  octavia: { name: 'Octavia', breed: 'Pulpo', vibe: 'Genio', kart: [0x7b2cbf, 0x19d3c5], num: 8, st: [4, 5, 5, 3] },
  fenix:   { name: 'Fénix', breed: 'Ave de fuego', vibe: 'Legendario', kart: [0xff5a1f, 0xffe066], num: 77, st: [5, 5, 4, 3] },
  lumi:    { name: 'Lumi', breed: 'Unicornio', vibe: 'Mágica', kart: [0xff8fd8, 0x8fd3ff], num: 33, st: [5, 5, 5, 3] }
};
Object.assign(CHARS, HERO_CHARS);

function eyes(g, o) {
  const { y = 0.08, z = 0.5, spread = 0.26, s = 1, iris = 0x3b2a1e, lashes = false, cat = false, glowIris = false, lids = 0 } = o;
  const irisM = glowIris ? glow(2.6, 2.0, 0.2) : gloss(iris, { roughness: 0.15 });
  for (const sx of [-1, 1]) {
    const e = new THREE.Group(); e.position.set(sx * spread, y, z); e.scale.setScalar(s); e.rotation.y = sx * 0.28; e.userData.eye = { s, ry: sx * 0.28 };
    e.add(sph(0.17, M.white, [0, 0, 0], [0.92, 1.18, 0.55]));
    e.add(sph(0.12, irisM, [0, -0.01, 0.066], [0.92, 1.12, 0.5]));
    if (!glowIris) e.add(sph(0.085, gloss(new THREE.Color(iris).lerp(new THREE.Color(0xffffff), 0.35).getHex(), { roughness: 0.15 }), [0, -0.035, 0.085], [0.92, 0.8, 0.4]));
    const lidLine = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.014, 6, 24, Math.PI * 0.85), M.black); lidLine.position.set(0, 0.012, 0.02); lidLine.rotation.z = Math.PI * 0.075; lidLine.scale.set(0.95, 1.2, 1); e.add(lidLine);
    e.add(sph(0.07, M.black, [0, -0.01, 0.09], cat ? [0.35, 1.1, 0.4] : [0.9, 1.05, 0.4]));
    e.add(sph(0.036, hiMat, [0.04, 0.06, 0.12]));
    e.add(sph(0.017, hiMat, [-0.035, -0.05, 0.12]));
    if (lashes) for (let k = 0; k < 3; k++) { const l = caps(0.012, 0.07, M.black); P(l, sx * (0.07 + k * 0.035), 0.17 - k * 0.025, 0.04, 0, 0, sx * (-0.6 - k * 0.35)); e.add(l); }
    if (lids) { const lid = sph(0.175, o.lidMat, [0, 0.03, 0.005], [0.95, 0.6 * lids, 0.6]); lid.position.y = 0.11; e.add(lid); }
    g.add(e);
    if (!glowIris && o.blush !== false) { const b = sph(0.085 * s, BLUSH, [sx * (spread + 0.07 * s), y - 0.19 * s, z - 0.015], [1.3, 0.62, 0.4]); b.rotation.y = sx * 0.5; g.add(b); }
  }
}
const BLUSH = new THREE.MeshStandardMaterial({ color: 0xff8fa8, roughness: 0.7 });
function brows(g, mat, y, z, spread, angle) {
  for (const sx of [-1, 1]) { const b = caps(0.035, 0.16, mat); P(b, sx * spread, y, z, 0, 0, Math.PI / 2 + sx * angle); g.add(b); }
}
function catMouth(g, y, z, mat = M.black) {
  for (const sx of [-1, 1]) { const a = torus(0.055, 0.014, mat, Math.PI); P(a, sx * 0.055, y, z, 0, 0, Math.PI); g.add(a); }
}
function smile(g, y, z, r = 0.14, tube = 0.024) { const m = torus(r, tube, M.black, Math.PI); P(m, 0, y, z, 0, 0, Math.PI); g.add(m); return m; }
function whiskers(g, y, z) {
  const wm = std({ color: 0xffffff, roughness: 0.4 });
  for (const sx of [-1, 1]) for (let k = 0; k < 3; k++) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.42, 6), wm); P(w, sx * 0.3, y + (k - 1) * 0.05, z, 0, 0, Math.PI / 2 + sx * (k - 1) * 0.18); g.add(w); }
}
function nose(g, y, z, s = 1, mat = M.black) { g.add(sph(0.07 * s, mat, [0, y, z], [1.35, 0.85, 0.85])); }
function earPointy(g, sx, outer, inner, o = {}) {
  const { x = 0.34, y = 0.48, h = 0.42, r = 0.2, tilt = 0.32, tipMat } = o;
  const e = new THREE.Group(); P(e, sx * x, y, -0.04, -0.1, 0, -sx * tilt);
  e.add(P(cone(r, h, outer), 0, h / 2, 0)); e.add(P(cone(r * 0.6, h * 0.72, inner), 0, h * 0.4, 0.06));
  if (tipMat) e.add(P(cone(r * 0.42, h * 0.32, tipMat), 0, h * 0.86, 0.005));
  g.add(e);
}
function earFloppy(g, sx, mat, o = {}) { const { x = 0.52, y = -0.02, len = 0.42, r = 0.15, tilt = 0.18 } = o; const e = caps(r, len, mat); e.scale.set(1, 1, 0.45); P(e, sx * x, y, -0.02, 0, sx * 0.25, sx * tilt); g.add(e); }
function earRound(g, sx, mat, inner, o = {}) { const { x = 0.4, y = 0.44, r = 0.16 } = o; g.add(sph(r, mat, [sx * x, y, -0.03], [1, 1, 0.5])); if (inner) g.add(sph(r * 0.62, inner, [sx * x, y, 0.03], [1, 1, 0.3])); }
function fluffRing(g, mat, R = 0.6, n = 16, r = 0.17, zc = 0.1) {
  for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; if (Math.sin(a) > 0.55) continue; g.add(sph(r * (0.85 + 0.3 * ((i * 37) % 7) / 7), mat, [Math.cos(a) * R, Math.sin(a) * R * 0.95 - 0.02, zc], [1, 1, 0.8], 24)); }
}
function bow(g, mat, pos, s = 1) {
  const b = new THREE.Group(); b.position.set(...pos); b.scale.setScalar(s);
  for (const sx of [-1, 1]) { const l = sph(0.15, mat, [sx * 0.15, 0, 0], [1.3, 0.85, 0.5]); l.rotation.z = sx * 0.3; b.add(l); }
  b.add(sph(0.065, mat)); b.rotation.z = 0.35; g.add(b);
}
function glasses(g, y, z, spread, frame = M.gold, R = 0.15, dark = false) {
  const lens = phys({ color: dark ? 0x111118 : 0xdff6ff, transparent: true, opacity: dark ? 0.92 : 0.35, roughness: 0.02, metalness: dark ? 0.6 : 0, clearcoat: 1, depthWrite: false });
  for (const sx of [-1, 1]) { g.add(P(torus(R, 0.022, frame), sx * spread, y, z)); g.add(sph(R, lens, [sx * spread, y, z], [1, 1, 0.12])); const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.5, 8), frame); P(arm, sx * (spread + R), y + 0.02, z - 0.25, Math.PI / 2, 0, 0); g.add(arm); }
  const br = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, spread * 2 - R * 2, 8), frame); P(br, 0, y + 0.03, z + 0.01, 0, 0, Math.PI / 2); g.add(br);
}
function crown(g, pos, s = 1) {
  const c = new THREE.Group(); c.position.set(...pos); c.scale.setScalar(s); c.rotation.z = 0.18;
  c.add(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.12, 40, 1, true), M.gold));
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; c.add(P(cone(0.05, 0.14, M.gold, 12), Math.cos(a) * 0.2, 0.12, Math.sin(a) * 0.2)); c.add(sph(0.022, gloss(i % 2 ? 0xff3d7f : 0x19d3c5, { roughness: 0.05 }), [Math.cos(a) * 0.2, 0.2, Math.sin(a) * 0.2], null, 12)); }
  g.add(c);
}
function collar(g, mat, y, R = 0.36, spikes = false, tag = null) {
  const c = torus(R, 0.05, mat); P(c, 0, y, 0, Math.PI / 2, 0, 0); g.add(c);
  if (spikes) for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; if (Math.sin(a) < -0.3) continue; const sp = cone(0.04, 0.12, M.silver, 12); sp.position.set(Math.cos(a) * (R + 0.05), y, Math.sin(a) * (R + 0.05)); sp.lookAt(new V3(Math.cos(a) * 5, y, Math.sin(a) * 5)); sp.rotateX(Math.PI / 2); g.add(sp); }
  if (tag) g.add(sph(0.07, tag, [0, y - 0.08, R + 0.04], [1, 1, 0.3]));
}
function scarf(g, mat, y, R = 0.36) { const c = torus(R, 0.08, mat); P(c, 0, y, 0, Math.PI / 2, 0, 0); g.add(c); const knot = sph(0.1, mat, [0.18, y - 0.05, R * 0.85]); g.add(knot); const tail = caps(0.06, 0.25, mat); P(tail, 0.24, y - 0.22, R * 0.8, 0.2, 0, 0.35); tail.scale.z = 0.5; g.add(tail); }

export function makeCharacter(id, opts) {
  if (HERO_CHARS[id]) return makeHero(id, opts);
  const g = new THREE.Group(); const head = new THREE.Group(); head.position.y = 0.98; g.add(head);
  let furMain = fur(0xffffff), shirt = 0xffffff, bodyFur = null;
  const add = (m) => { head.add(m); return m; };

  if (id === 'michi') { // gato naranja callejero, pícaro
    furMain = fur(0xf08a2c); const dark = fur(0xb85a12); const wht = fur(0xfff3e3);
    add(sph(0.58, furMain, [0, 0, 0], [1.12, 0.95, 1]));
    for (let k = 0; k < 3; k++) { const st = torus(0.5, 0.035, dark, 0.7); P(st, 0, 0.0, 0.0, -0.9 + k * 0.28, 0, Math.PI / 2 - 0.35); st.scale.set(1.12, 1, 1); add(st); }
    for (const sx of [-1, 1]) add(sph(0.14, wht, [sx * 0.1, -0.18, 0.5], [1, 0.8, 0.8]));
    nose(head, -0.09, 0.6, 0.8, M.pink); catMouth(head, -0.2, 0.6);
    earPointy(head, -1, furMain, M.pink, { tilt: 0.35 }); earPointy(head, 1, furMain, M.pink, { tilt: 0.35 });
    const notch = sph(0.06, fur(0xf08a2c), [0.47, 0.78, -0.02]); add(notch);
    eyes(head, { y: 0.1, z: 0.47, spread: 0.26, s: 0.95, iris: 0x7ed957, cat: true, lids: 0.5, lidMat: furMain });
    brows(head, dark, 0.27, 0.53, 0.26, -0.35);
    whiskers(head, -0.13, 0.53);
    scarf(g, gloss(0xd7263d), 0.58, 0.36);
    shirt = 0x2b2d42;
  } else if (id === 'volt') { // robot
    const steel = new THREE.MeshPhysicalMaterial({ color: 0x8d9bb0, metalness: 0.85, roughness: 0.28, clearcoat: 1 }); furMain = steel;
    add(P(new THREE.Mesh(new RoundedBoxGeometry(1.15, 0.98, 1.02, 4, 0.26), steel), 0, 0.02, 0));
    add(P(new THREE.Mesh(new RoundedBoxGeometry(0.95, 0.34, 0.12, 3, 0.1), gloss(0x05070a, { roughness: 0.05 })), 0, 0.08, 0.5));
    for (const sx of [-1, 1]) { add(P(new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.16, 4, 8), glow(0.4, 3.2, 4)), sx * 0.2, 0.08, 0.57, 0, 0, Math.PI / 2)); add(P(new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.12, 16), M.darkMetal || steel), sx * 0.6, 0.02, 0, 0, 0, Math.PI / 2)); }
    for (let k = 0; k < 3; k++) add(P(new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.035, 0.04), gloss(0x2a2f3a)), 0, -0.22 - k * 0.07, 0.52));
    add(P(new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.45, 8), steel), 0.25, 0.68, 0)); add(sph(0.08, glow(4, 0.5, 0.3), [0.25, 0.92, 0]));
    shirt = 0x2a3a52;
  } else if (id === 'zorg') { // alienígena
    const sk = skinMat(0x6ee06a, { sheenColor: new THREE.Color(0xd8ffd0) }); furMain = sk;
    add(sph(0.6, sk, [0, 0.08, 0], [1.02, 1.22, 1]));
    for (const sx of [-1, 1]) { const e = sph(0.2, M.black, [sx * 0.25, 0.08, 0.48], [1.35, 0.85, 0.5]); e.rotation.z = sx * -0.45; add(e); add(sph(0.045, hiMat, [sx * 0.2, 0.15, 0.58])); }
    smile(head, -0.26, 0.55, 0.1, 0.02);
    for (const sx of [-1, 1]) { const a = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.03, 0.5, 6), sk); P(a, sx * 0.22, 0.85, 0, 0, 0, sx * -0.35); add(a); add(sph(0.08, glow(1.5, 4, 1.2), [sx * 0.31, 1.08, 0])); }
    shirt = 0x9b5cff;
  } else if (id === 'nova') { // astronauta
    const suit = phys({ color: 0xf2f4f8, roughness: 0.45, clearcoat: 0.6 }); furMain = suit;
    add(sph(0.66, suit));
    add(sph(0.5, new THREE.MeshStandardMaterial({ color: 0xffb81c, metalness: 1, roughness: 0.06 }), [0, 0.02, 0.36], [1.05, 0.82, 0.68]));
    add(P(torus(0.53, 0.05, phys({ color: 0x1f5bd6, roughness: 0.4 })), 0, 0.02, 0.4, 0, 0, 0)); 
    for (const sx of [-1, 1]) add(P(new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.12, 16), phys({ color: 0x1f5bd6, roughness: 0.35 })), sx * 0.66, 0, 0, 0, 0, Math.PI / 2));
    add(sph(0.05, glow(4, 0.4, 0.3), [0.4, 0.45, 0.35]));
    shirt = 0xf2f4f8;
  } else if (id === 'draco') { // dragón
    const sk = skinMat(0xb3231a, { sheenColor: new THREE.Color(0xff8a5a) }); furMain = sk; const belly = skinMat(0xffc77a);
    add(sph(0.58, sk, [0, 0, -0.02], [1.05, 0.95, 1.05]));
    add(sph(0.34, sk, [0, -0.12, 0.5], [0.95, 0.7, 1.15])); add(sph(0.22, belly, [0, -0.26, 0.55], [1.1, 0.4, 1]));
    for (const sx of [-1, 1]) { add(sph(0.035, M.black, [sx * 0.1, -0.02, 0.88])); const h = cone(0.1, 0.55, phys({ color: 0xf2e6c8, roughness: 0.4 })); P(h, sx * 0.3, 0.5, -0.2, -0.7, 0, sx * -0.25); add(h); }
    for (let k = 0; k < 3; k++) add(P(cone(0.07, 0.22, gloss(0xffb81c)), 0, 0.55 - k * 0.12, -0.25 - k * 0.2, -0.6, 0, 0));
    eyes(head, { y: 0.17, z: 0.42, spread: 0.27, s: 0.85, iris: 0xffb81c, cat: true, lids: 0.6, lidMat: sk });
    brows(head, skinMat(0x6a0e0a), 0.33, 0.48, 0.27, 0.45);
    for (const sx of [-1, 1]) add(P(cone(0.03, 0.09, M.white), sx * 0.14, -0.33, 0.78, Math.PI, 0, 0));
    shirt = 0x2a2f3a;
  } else if (id === 'ronin') { // ninja
    const cloth = phys({ color: 0x1a1e27, roughness: 0.75, sheen: 0.6, sheenColor: new THREE.Color(0x4a5570) }); furMain = cloth;
    add(sph(0.58, cloth, [0, 0, 0], [1, 1.02, 1]));
    add(P(new THREE.Mesh(new RoundedBoxGeometry(0.88, 0.26, 0.4, 3, 0.1), skinMat(0xe3b48c)), 0, 0.08, 0.38));
    eyes(head, { y: 0.08, z: 0.55, spread: 0.2, s: 0.7, iris: 0x3a2a1e, lids: 0.7, lidMat: skinMat(0xe3b48c) });
    brows(head, cloth, 0.2, 0.6, 0.2, 0.4);
    const band = torus(0.6, 0.06, gloss(0xd7261e)); P(band, 0, 0.32, -0.02, Math.PI / 2 - 0.15, 0, 0); add(band);
    for (const k of [-1, 1]) { const t = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.6, 4, 8), gloss(0xd7261e)); t.scale.z = 0.4; P(t, k * 0.1, 0.15, -0.75, 0.9, k * 0.3, 0); add(t); }
    shirt = 0x15181f;
  } else if (id === 'tibu') { // tiburón
    const sk = skinMat(0x6f8aa6, { roughness: 0.4, clearcoat: 0.6 }); furMain = sk; const wh = skinMat(0xf2f4f8);
    add(sph(0.6, sk, [0, 0, 0], [1.15, 0.95, 1.15])); add(sph(0.5, wh, [0, -0.2, 0.22], [1.05, 0.65, 1]));
    const fin = cone(0.25, 0.6, sk, 3); P(fin, 0, 0.75, -0.15, -0.35, 0, 0); fin.scale.z = 0.4; add(fin);
    const mouth = torus(0.3, 0.05, M.black, Math.PI); P(mouth, 0, -0.18, 0.6, 0, 0, Math.PI); mouth.scale.y = 0.6; add(mouth);
    for (let k = 0; k < 7; k++) add(P(cone(0.035, 0.09, M.white), -0.24 + k * 0.08, -0.17, 0.66, Math.PI, 0, 0));
    eyes(head, { y: 0.16, z: 0.45, spread: 0.36, s: 0.6, iris: 0x111111, lids: 0.5, lidMat: sk });
    for (const sx of [-1, 1]) for (let k = 0; k < 3; k++) add(P(new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.18, 0.04), gloss(0x3a4a5e)), sx * (0.62 + k * 0.01), -0.05, 0.05 - k * 0.12));
    shirt = 0x1e4a7a;
  } else if (id === 'bao') { // panda
    const wh = fur(0xf6f6f2); furMain = wh; const bl = fur(0x15171c);
    add(sph(0.6, wh, [0, 0, 0], [1.12, 0.98, 1]));
    for (const sx of [-1, 1]) { earRound(head, sx, bl, null, { x: 0.46, y: 0.48, r: 0.19 }); const pt = sph(0.17, bl, [sx * 0.24, 0.08, 0.47], [1, 1.3, 0.5]); pt.rotation.z = sx * 0.5; add(pt); }
    add(sph(0.24, wh, [0, -0.17, 0.46], [1.1, 0.8, 0.9])); nose(head, -0.08, 0.68, 1.1);
    eyes(head, { y: 0.08, z: 0.5, spread: 0.24, s: 0.65, iris: 0x2a1a10 });
    smile(head, -0.25, 0.64, 0.09);
    shirt = 0x2fbf71;
  } else if (id === 'catrina') { // calavera elegante
    const bone = phys({ color: 0xf5f0e6, roughness: 0.4, clearcoat: 0.5 }); furMain = bone;
    add(sph(0.58, bone, [0, 0.05, 0], [1, 1.05, 1])); add(sph(0.36, bone, [0, -0.32, 0.18], [1, 0.7, 0.9]));
    for (const sx of [-1, 1]) { add(sph(0.17, M.black, [sx * 0.22, 0.06, 0.46], [1, 1.05, 0.5])); add(P(torus(0.2, 0.035, gloss([0xff3b6b, 0x19d3c5][(sx + 1) / 2])), sx * 0.22, 0.06, 0.5)); for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2; add(sph(0.035, gloss([0xffb81c, 0xff3b6b, 0x9b5cff, 0x19d3c5, 0x2fbf71][k]), [sx * 0.22 + Math.cos(a) * 0.27, 0.06 + Math.sin(a) * 0.27, 0.43])); } add(sph(0.025, glow(3, 0.4, 1.2), [sx * 0.22, 0.06, 0.55])); }
    add(P(cone(0.06, 0.1, M.black, 3), 0, -0.12, 0.56, Math.PI, 0, 0));
    for (let k = 0; k < 6; k++) add(P(new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.08, 0.02), gloss(0xffffff)), -0.14 + k * 0.056, -0.33, 0.48));
    add(P(torus(0.17, 0.012, M.black, Math.PI), 0, -0.3, 0.47, 0, 0, Math.PI));
    const hat = new THREE.Group(); hat.position.set(0.05, 0.6, -0.05); hat.rotation.z = -0.12; const hm = phys({ color: 0x15111c, roughness: 0.5, sheen: 0.6 });
    hat.add(new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.05, 32), hm)); hat.add(P(new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.38, 0.6, 28), hm), 0, 0.3, 0)); hat.add(P(new THREE.Mesh(new THREE.CylinderGeometry(0.385, 0.385, 0.1, 28), gloss(0xff3b6b)), 0, 0.1, 0));
    for (let k = 0; k < 5; k++) hat.add(sph(0.06, gloss([0xffb81c, 0xff3b6b, 0x9b5cff][k % 3]), [0.33, 0.14, -0.15 + k * 0.08])); head.add(hat);
    shirt = 0x2a0f3a;
  } else if (id === 'yeti') { // yeti
    const wh = fur(0xf2f6fb); furMain = wh; const face = skinMat(0x7d9ac2);
    add(sph(0.62, wh, [0, 0, 0], [1.15, 1.02, 1])); fluffRing(head, wh, 0.6, 16, 0.2, -0.02);
    add(sph(0.38, face, [0, -0.04, 0.36], [1.05, 0.95, 0.6]));
    for (const sx of [-1, 1]) { const h = cone(0.09, 0.45, phys({ color: 0xc9cfd8, roughness: 0.4 })); P(h, sx * 0.48, 0.52, -0.05, 0, 0, sx * -0.9); add(h); }
    eyes(head, { y: 0.1, z: 0.55, spread: 0.18, s: 0.7, iris: 0x2f7de0 });
    brows(head, wh, 0.26, 0.6, 0.18, 0.3);
    smile(head, -0.2, 0.62, 0.13); add(P(cone(0.035, 0.09, M.white), -0.07, -0.25, 0.66, Math.PI, 0, 0)); add(P(cone(0.035, 0.09, M.white), 0.07, -0.25, 0.66, Math.PI, 0, 0));
    shirt = 0x2f7de0;
  } else if (id === 'tito') { // dinosaurio con gafas de sol
    const sk = skinMat(0x3fae4f, { sheenColor: new THREE.Color(0xc8ffb0) }); furMain = sk; const belly = skinMat(0xf3e7a1);
    add(sph(0.56, sk, [0, 0.02, -0.05], [1.05, 1.0, 1.05])); add(sph(0.42, sk, [0, -0.1, 0.42], [1.05, 0.72, 1.1])); add(sph(0.3, belly, [0, -0.3, 0.5], [1.1, 0.4, 1.05]));
    for (let k = 0; k < 4; k++) add(P(cone(0.09 - k * 0.012, 0.24, gloss(0xffd23f)), 0, 0.6 - k * 0.1, -0.15 - k * 0.2, -0.5 - k * 0.2, 0, 0));
    for (const sx of [-1, 1]) add(sph(0.04, M.black, [sx * 0.12, 0.0, 0.88]));
    for (let k = 0; k < 6; k++) add(P(cone(0.03, 0.09, M.white), -0.2 + k * 0.08, -0.3, 0.82, Math.PI, 0, 0));
    smile(head, -0.27, 0.8, 0.22, 0.025);
    const sh = new THREE.Group(); sh.position.set(0, 0.2, 0.5); const lens = gloss(0x101018, { roughness: 0.05 });
    for (const sx of [-1, 1]) sh.add(P(new THREE.Mesh(new RoundedBoxGeometry(0.34, 0.18, 0.06, 3, 0.05), lens), sx * 0.2, 0, 0, 0, sx * 0.2, 0));
    sh.add(P(new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.03, 0.04), M.gold), 0, 0.04, 0.01)); head.add(sh);
    shirt = 0xffd23f;
  } else if (id === 'bruno') { // gorila jefe con cadena de oro
    const fr = fur(0x2a2a30); furMain = fr; const face = skinMat(0x4a3b36);
    add(sph(0.6, fr, [0, 0.05, 0], [1.15, 1.0, 1])); add(sph(0.42, face, [0, -0.05, 0.36], [1.1, 0.9, 0.6])); add(sph(0.26, face, [0, -0.22, 0.52], [1.25, 0.7, 0.8]));
    for (const sx of [-1, 1]) { earRound(head, sx, face, null, { x: 0.62, y: 0.05, r: 0.13 }); add(sph(0.03, M.black, [sx * 0.07, -0.13, 0.72])); }
    eyes(head, { y: 0.12, z: 0.52, spread: 0.18, s: 0.65, iris: 0x4a2a10, lids: 0.6, lidMat: face });
    add(P(new THREE.Mesh(new RoundedBoxGeometry(0.62, 0.12, 0.2, 3, 0.05), face), 0, 0.27, 0.48));
    smile(head, -0.3, 0.66, 0.11);
    const chain = torus(0.38, 0.045, M.gold); P(chain, 0, 0.5, 0.12, Math.PI / 2 + 0.5, 0, 0); g.add(chain);
    g.add(P(new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.04, 24), M.gold), 0, 0.32, 0.5, Math.PI / 2 - 0.3, 0, 0));
    const cap = new THREE.Group(); cap.position.set(0, 0.48, -0.02); cap.rotation.y = Math.PI; const cm = gloss(0xffc94a);
    cap.add(sph(0.52, cm, [0, 0, 0], [1.08, 0.5, 1.05])); cap.add(P(new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.04, 28, 1, false, 0, Math.PI), cm), 0, -0.05, -0.15, 0, Math.PI / 2, 0)); head.add(cap);
    shirt = 0x1b1d24;
  } else if (id === 'octavia') { // pulpo genio con sombrero de copa
    const sk = skinMat(0x9d4edd, { sheenColor: new THREE.Color(0xf0c8ff) }); furMain = sk; const spot = skinMat(0xc77dff);
    add(sph(0.64, sk, [0, 0.12, -0.05], [1.0, 1.15, 1.05]));
    for (let k = 0; k < 6; k++) { const a = k * 1.1; add(sph(0.07, spot, [Math.cos(a) * 0.45, 0.4 + Math.sin(a) * 0.15, Math.sin(a) * 0.3 - 0.1])); }
    for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2; const t = caps(0.09, 0.35, sk); P(t, Math.cos(a) * 0.45, -0.45, Math.sin(a) * 0.35, Math.sin(a) * 0.6, 0, -Math.cos(a) * 0.6); add(t); }
    eyes(head, { y: 0.05, z: 0.5, spread: 0.24, s: 0.95, iris: 0x19d3c5, lashes: true });
    glasses(head, 0.05, 0.6, 0.24, M.gold, 0.16);
    smile(head, -0.22, 0.58, 0.1);
    const hat = new THREE.Group(); hat.position.set(0.05, 0.78, -0.05); hat.rotation.z = -0.1; const hm = phys({ color: 0x111018, roughness: 0.4, sheen: 0.6 });
    hat.add(new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.05, 32), hm)); hat.add(P(new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.5, 28), hm), 0, 0.26, 0)); hat.add(P(new THREE.Mesh(new THREE.CylinderGeometry(0.305, 0.305, 0.09, 28), gloss(0x19d3c5)), 0, 0.08, 0)); head.add(hat);
    shirt = 0x19d3c5;
  } else if (id === 'fenix') { // ave de fuego legendaria
    const fr = fur(0xff6a1f, { emissive: new THREE.Color(0x5a1400) }); furMain = fr; const yel = fur(0xffd23f, { emissive: new THREE.Color(0x4a2a00) });
    add(sph(0.56, fr, [0, 0, 0], [1.05, 1.02, 1])); add(sph(0.32, yel, [0, -0.18, 0.38], [1.1, 0.8, 0.7]));
    const beak = cone(0.13, 0.36, gloss(0xffc94a)); P(beak, 0, -0.05, 0.66, Math.PI / 2, 0, 0); add(beak);
    for (let k = 0; k < 5; k++) { const f = cone(0.07, 0.55 - Math.abs(k - 2) * 0.08, k % 2 ? glow(4, 2.2, 0.4) : glow(5, 1.2, 0.2)); P(f, (k - 2) * 0.12, 0.72, -0.1 - Math.abs(k - 2) * 0.05, -0.35, 0, (k - 2) * -0.25); add(f); }
    eyes(head, { y: 0.15, z: 0.46, spread: 0.24, s: 0.8, iris: 0xff3b1f, cat: true, lids: 0.5, lidMat: fr });
    brows(head, fur(0x8a1a0a), 0.32, 0.5, 0.24, 0.35);
    for (const sx of [-1, 1]) { const w = cone(0.18, 0.6, glow(5, 1.6, 0.3)); P(w, sx * 0.55, 0.3, -0.35, -1.0, 0, sx * -1.1); w.scale.z = 0.35; g.add(w); }
    shirt = 0xff5a1f;
  } else if (id === 'lumi') { // unicornio mágico
    const wh = fur(0xfff7fd); furMain = wh; const muz = fur(0xffd9ef);
    add(sph(0.56, wh, [0, 0.02, -0.02], [1.0, 1.05, 1.08])); add(sph(0.3, muz, [0, -0.2, 0.48], [1.1, 0.8, 0.9]));
    for (const sx of [-1, 1]) { add(sph(0.035, fur(0xc9579a), [sx * 0.1, -0.16, 0.76])); earPointy(head, sx, wh, M.pink, { tilt: 0.2 }); }
    const horn = cone(0.09, 0.55, new THREE.MeshPhysicalMaterial({ color: 0xffe066, metalness: 0.6, roughness: 0.15, iridescence: 1, clearcoat: 1 })); P(horn, 0, 0.72, 0.22, 0.35, 0, 0); add(horn);
    const mane = [0xff5c8a, 0xffb84d, 0xffe066, 0x5ce0a0, 0x5cb8ff, 0xb57cff];
    mane.forEach((c, k) => add(sph(0.15, gloss(c), [0.05 - k * 0.02, 0.5 - k * 0.14, -0.3 - k * 0.07], [0.8, 1, 1])));
    eyes(head, { y: 0.1, z: 0.46, spread: 0.25, s: 1.0, iris: 0xb57cff, lashes: true });
    for (const sx of [-1, 1]) add(sph(0.07, M.pink, [sx * 0.38, -0.1, 0.42], [1.3, 0.7, 0.4]));
    smile(head, -0.3, 0.62, 0.08);
    for (let k = 0; k < 5; k++) add(sph(0.03, glow(4, 3.5, 1.5), [Math.cos(k * 1.3) * 0.7, 0.4 + Math.sin(k * 2.1) * 0.3, Math.sin(k * 1.3) * 0.4]));
    shirt = 0xff8fd8;
  }
  if (id === 'kiara') { // San Bernardo: grande, tierna y protectora
    furMain = fur(0xfdf8f0); const brown = fur(0xa8521f); const dark = fur(0x5a2a10);
    add(sph(0.64, furMain, [0, 0, 0], [1.18, 1.0, 1.02]));
    for (const sx of [-1, 1]) { add(sph(0.3, brown, [sx * 0.34, 0.18, 0.28], [1.05, 1.0, 0.75])); add(sph(0.2, dark, [sx * 0.3, 0.14, 0.38], [1.1, 0.9, 0.5])); }
    add(sph(0.36, brown, [0, 0.42, -0.1], [1.3, 0.7, 1.0]));
    add(sph(0.12, furMain, [0, 0.36, 0.55], [0.6, 1.4, 0.4]));
    for (const sx of [-1, 1]) add(sph(0.24, furMain, [sx * 0.16, -0.26, 0.46], [1, 0.95, 0.85]));
    nose(head, -0.08, 0.72, 1.45);
    earFloppy(head, -1, brown, { x: 0.62, y: 0.0, len: 0.42, r: 0.2, tilt: 0.25 }); earFloppy(head, 1, brown, { x: 0.62, y: 0.0, len: 0.42, r: 0.2, tilt: 0.25 });
    eyes(head, { y: 0.14, z: 0.52, spread: 0.28, s: 1.05, iris: 0x6b3a14, lashes: true });
    brows(head, dark, 0.32, 0.56, 0.28, -0.12);
    const tongue = sph(0.08, M.pink, [0, -0.43, 0.62], [1, 0.4, 1.2]); add(tongue); smile(head, -0.36, 0.66, 0.13);
    for (const sx of [-1, 1]) add(sph(0.08, M.pink, [sx * 0.46, -0.12, 0.46], [1.3, 0.7, 0.4]));
    bow(head, gloss(0xff4f9a), [-0.42, 0.56, 0.1], 0.9);
    collar(g, gloss(0xc8322a), 0.56, 0.37, false);
    const barrel = new THREE.Group(); barrel.position.set(0, 0.42, 0.4); barrel.rotation.z = Math.PI / 2;
    barrel.add(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.26, 16), fur(0xa8641f, { roughness: 0.5 })));
    for (const y of [-0.09, 0.09]) barrel.add(P(new THREE.Mesh(new THREE.TorusGeometry(0.112, 0.018, 6, 16), M.gold), 0, y, 0, Math.PI / 2, 0, 0));
    g.add(barrel);
    shirt = 0xc8322a;
  }
  bodyFur = furMain;
  // traje de piloto: tela con brillo suave, cuello, cremallera, emblema, hombreras y guantes
  const shirtM = phys({ color: shirt, roughness: 0.5, clearcoat: 0.35, clearcoatRoughness: 0.4 });
  const sc = new THREE.Color(shirt); const lum = sc.r * 0.3 + sc.g * 0.55 + sc.b * 0.15; const trimHex = lum > 0.55 ? 0x1b1d24 : 0xf4f6fb;
  const trim = phys({ color: trimHex, roughness: 0.45, clearcoat: 0.6 }); const glove = phys({ color: 0xf2f3f7, roughness: 0.5, clearcoat: 0.4 });
  g.add(sph(0.42, shirtM, [0, 0.2, 0], [1.05, 0.9, 0.85]));
  const suitCollar = torus(0.24, 0.055, trim); P(suitCollar, 0, 0.5, 0.02, Math.PI / 2 - 0.15, 0, 0); g.add(suitCollar);
  g.add(P(new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.36, 0.02), M.chrome), 0, 0.27, 0.36, -0.35, 0, 0));
  const band = torus(0.405, 0.03, trim); P(band, 0, 0.17, 0, Math.PI / 2, 0, 0); band.scale.set(1.05, 0.85, 1); g.add(band);
  { const st = new THREE.Shape(); for (let i = 0; i <= 10; i++) { const a = i / 10 * Math.PI * 2 + Math.PI / 2, r = i % 2 ? 0.035 : 0.085; i ? st.lineTo(Math.cos(a) * r, Math.sin(a) * r) : st.moveTo(Math.cos(a) * r, Math.sin(a) * r); } const em = new THREE.Mesh(new THREE.ExtrudeGeometry(st, { depth: 0.02, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 2 }), M.gold); P(em, 0.17, 0.33, 0.33, -0.45, 0, 0); g.add(em); }
  for (const sx of [-1, 1]) {
    g.add(sph(0.14, trim, [sx * 0.36, 0.38, 0.02], [1, 0.7, 1]));
    const arm = caps(0.1, 0.42, shirtM); P(arm, sx * 0.38, 0.22, 0.35, Math.PI / 2 - 0.2, 0, sx * 0.35); g.add(arm);
    const cuff = torus(0.105, 0.035, trim); P(cuff, sx * 0.32, 0.2, 0.62, 0.2, sx * -0.35, 0); g.add(cuff);
    g.add(sph(0.14, glove, [sx * 0.3, 0.2, 0.72], [1, 0.9, 1.1]));
    g.add(sph(0.06, glove, [sx * 0.2, 0.25, 0.74], [0.9, 1.2, 1]));
    g.add(sph(0.05, trim, [sx * 0.3, 0.3, 0.7], [1.6, 0.5, 1]));
    const stripe = caps(0.028, 0.36, trim); P(stripe, sx * 0.47, 0.25, 0.33, Math.PI / 2 - 0.2, 0, sx * 0.35); g.add(stripe);
  }
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  g.userData.head = head;
  return g;
}

// íconos de ítem en 3D
export function makeBone() {
  const g = new THREE.Group(); const m = gloss(0xfff6e0, { roughness: 0.35 });
  const shaft = caps(0.16, 1.0, m); shaft.rotation.z = Math.PI / 2; g.add(shaft);
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) g.add(sph(0.22, m, [sx * 0.62, sy * 0.16, 0]));
  return g;
}
export function makeYarn() {
  const g = new THREE.Group(); const m = phys({ color: 0xff3d7f, roughness: 0.7, sheen: 1, sheenColor: new THREE.Color(0xffc0d6) });
  g.add(sph(0.5, m));
  for (let i = 0; i < 9; i++) { const t = torus(0.5, 0.035, m); t.rotation.set(i * 0.7, i * 1.3, i * 0.4); g.add(t); }
  return g;
}
