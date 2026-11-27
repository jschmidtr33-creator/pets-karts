import * as THREE from 'three';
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
const fur = (hex, extra = {}) => phys({ color: hex, roughness: 0.62, sheen: 1, sheenColor: new THREE.Color(0xffffff).lerp(new THREE.Color(hex), 0.3), sheenRoughness: 0.45, ...extra });
const gloss = (hex, extra = {}) => phys({ color: hex, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.08, ...extra });

function sph(r, mat, pos, scale, seg = 20) { const m = new THREE.Mesh(new THREE.SphereGeometry(r, seg, Math.round(seg * 0.7)), mat); if (pos) m.position.set(...pos); if (scale) m.scale.set(...scale); return m; }
function caps(r, len, mat) { return new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 6, 12), mat); }
function cone(r, h, mat, seg = 16) { return new THREE.Mesh(new THREE.ConeGeometry(r, h, seg), mat); }
function torus(R, r, mat, arc = Math.PI * 2) { return new THREE.Mesh(new THREE.TorusGeometry(R, r, 8, 28, arc), mat); }
const P = (m, x, y, z, rx = 0, ry = 0, rz = 0) => { m.position.set(x, y, z); m.rotation.set(rx, ry, rz); return m; };

// ------------ elenco ------------
// estilo: carácter, ojos, orejas, hocico, boca, cejas, accesorios
export const CHARS = {
  luna:   { name: 'Luna', breed: 'Gata persa', vibe: 'Tierna', kart: [0xff8fc8, 0xffffff], num: 1, st: [3, 5, 4, 2] },
  rocco:  { name: 'Rocco', breed: 'Bulldog inglés', vibe: 'Rudo', kart: [0x2b2d36, 0xff3b30], num: 13, st: [5, 2, 2, 5] },
  wally:  { name: 'Profe Wally', breed: 'Salchicha', vibe: 'Intelectual', kart: [0x1f5e3b, 0xd8b26a], num: 42, st: [3, 4, 5, 2] },
  coco:   { name: 'Coco', breed: 'Coneja belier', vibe: 'Dulce', kart: [0xb9a6ff, 0xfff1a8], num: 8, st: [2, 5, 5, 1] },
  otto:   { name: 'Otto', breed: 'Nutria', vibe: 'Aventurero', kart: [0x1e8fd6, 0xffb020], num: 5, st: [4, 4, 4, 3] },
  kira:   { name: 'Kira', breed: 'Husky siberiano', vibe: 'Competitiva', kart: [0xe8f0ff, 0x1f6bff], num: 11, st: [5, 4, 3, 3] },
  mishi:  { name: 'Mishi', breed: 'Gato callejero', vibe: 'Pícaro', kart: [0xff7a1a, 0x2b2d42], num: 9, st: [4, 5, 3, 2] },
  bella:  { name: 'Bella', breed: 'Pomerania', vibe: 'Diva', kart: [0xffd23f, 0xff3d7f], num: 2, st: [3, 4, 4, 1] },
  max:    { name: 'Max', breed: 'Pastor alemán', vibe: 'Héroe', kart: [0x1c3faa, 0xffc93c], num: 7, st: [4, 3, 4, 4] },
  sombra: { name: 'Sombra', breed: 'Gato negro', vibe: 'Misterioso', kart: [0x2a1640, 0x9b5cff], num: 0, st: [5, 3, 4, 2] },
  bruno:  { name: 'Bruno', breed: 'Rottweiler', vibe: 'Bonachón', kart: [0xd9381e, 0x2a2a2a], num: 99, st: [4, 2, 3, 5] },
  nube:   { name: 'Nube', breed: 'Gata siamesa', vibe: 'Elegante', kart: [0x9fd8ff, 0xf4efe4], num: 6, st: [4, 4, 4, 2] },
  kiara:  { name: 'Kiara', breed: 'San Bernardo', vibe: 'Protectora', kart: [0xc8322a, 0xfff1d6], num: 21, st: [3, 3, 3, 5] }
};

function eyes(g, o) {
  const { y = 0.08, z = 0.5, spread = 0.26, s = 1, iris = 0x3b2a1e, lashes = false, cat = false, glowIris = false, lids = 0 } = o;
  const irisM = glowIris ? glow(2.6, 2.0, 0.2) : gloss(iris, { roughness: 0.15 });
  for (const sx of [-1, 1]) {
    const e = new THREE.Group(); e.position.set(sx * spread, y, z); e.scale.setScalar(s); e.rotation.y = sx * 0.28;
    e.add(sph(0.17, M.white, [0, 0, 0], [0.92, 1.18, 0.55]));
    e.add(sph(0.12, irisM, [0, -0.01, 0.066], [0.92, 1.12, 0.5]));
    e.add(sph(0.07, M.black, [0, -0.01, 0.09], cat ? [0.35, 1.1, 0.4] : [0.9, 1.05, 0.4]));
    e.add(sph(0.036, hiMat, [0.04, 0.06, 0.12]));
    e.add(sph(0.017, hiMat, [-0.035, -0.05, 0.12]));
    if (lashes) for (let k = 0; k < 3; k++) { const l = caps(0.012, 0.07, M.black); P(l, sx * (0.07 + k * 0.035), 0.17 - k * 0.025, 0.04, 0, 0, sx * (-0.6 - k * 0.35)); e.add(l); }
    if (lids) { const lid = sph(0.175, o.lidMat, [0, 0.03, 0.005], [0.95, 0.6 * lids, 0.6]); lid.position.y = 0.11; e.add(lid); }
    g.add(e);
  }
}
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
  const lens = phys({ color: dark ? 0x111118 : 0xdff6ff, transmission: dark ? 0 : 0.9, transparent: true, opacity: dark ? 0.92 : 0.35, roughness: 0.02, metalness: dark ? 0.6 : 0, clearcoat: 1, depthWrite: false });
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

export function makeCharacter(id) {
  const g = new THREE.Group(); const head = new THREE.Group(); head.position.y = 0.98; g.add(head);
  let furMain = fur(0xffffff), shirt = 0xffffff, bodyFur = null;
  const add = (m) => { head.add(m); return m; };

  if (id === 'luna') { // gata persa blanca súper tierna
    furMain = fur(0xfdfbff); const pinkIn = M.pink;
    add(sph(0.6, furMain, [0, 0, 0], [1.12, 0.98, 1])); fluffRing(head, furMain, 0.62, 18, 0.19, 0.0);
    earPointy(head, -1, furMain, pinkIn, { x: 0.36, y: 0.42, h: 0.3, r: 0.17, tilt: 0.5 }); earPointy(head, 1, furMain, pinkIn, { x: 0.36, y: 0.42, h: 0.3, r: 0.17, tilt: 0.5 });
    add(sph(0.13, furMain, [-0.09, -0.17, 0.53], [1, 0.8, 0.8])); add(sph(0.13, furMain, [0.09, -0.17, 0.53], [1, 0.8, 0.8]));
    nose(head, -0.09, 0.62, 0.8, M.pink); catMouth(head, -0.2, 0.62);
    eyes(head, { y: 0.1, z: 0.48, spread: 0.27, s: 1.25, iris: 0x2ec4ff, lashes: true });
    for (const sx of [-1, 1]) add(sph(0.08, M.pink, [sx * 0.42, -0.12, 0.44], [1.3, 0.7, 0.4]));
    whiskers(head, -0.14, 0.55);
    bow(head, gloss(0xff4f9a), [0.36, 0.5, 0.15], 1.1);
    shirt = 0xff8fc8;
  } else if (id === 'rocco') { // bulldog rudo
    furMain = fur(0xd9a066); const muzzle = fur(0xf7ead6);
    add(sph(0.62, furMain, [0, 0, 0], [1.2, 0.92, 1]));
    add(sph(0.36, muzzle, [0, -0.2, 0.36], [1.35, 0.85, 0.75]));
    for (const sx of [-1, 1]) add(sph(0.22, muzzle, [sx * 0.2, -0.32, 0.42], [1, 0.95, 0.75]));
    nose(head, -0.06, 0.66, 1.5);
    for (const sx of [-1, 1]) { const f = cone(0.04, 0.12, M.white, 12); P(f, sx * 0.16, -0.36, 0.62, 0, 0, 0); add(f); }
    add(sph(0.18, furMain, [0, 0.36, 0.42], [2.2, 0.35, 0.5]));
    for (const sx of [-1, 1]) { const e = sph(0.16, fur(0x8a5a32), [sx * 0.55, 0.38, -0.05], [1.1, 0.7, 0.45]); e.rotation.z = sx * -0.6; add(e); }
    eyes(head, { y: 0.12, z: 0.47, spread: 0.3, s: 0.82, iris: 0x5a3415, lids: 0.9, lidMat: furMain });
    brows(head, fur(0x5a3415), 0.28, 0.56, 0.3, 0.45);
    const scar = caps(0.012, 0.16, gloss(0xb06a50)); P(scar, 0.3, 0.12, 0.6, 0, 0.3, 0.3); add(scar);
    collar(g, gloss(0x15151a), 0.56, 0.36, true);
    shirt = 0x26262e;
  } else if (id === 'wally') { // salchicha intelectual
    furMain = fur(0x9a4b1e); const muzzle = fur(0xb86a33);
    add(sph(0.55, furMain, [0, 0, 0], [1, 0.95, 1.05]));
    add(sph(0.3, muzzle, [0, -0.13, 0.5], [0.95, 0.75, 1.35]));
    nose(head, -0.04, 0.9, 1.2);
    earFloppy(head, -1, fur(0x6b3010), { x: 0.5, y: -0.1, len: 0.55, r: 0.17 }); earFloppy(head, 1, fur(0x6b3010), { x: 0.5, y: -0.1, len: 0.55, r: 0.17 });
    eyes(head, { y: 0.14, z: 0.45, spread: 0.22, s: 0.85, iris: 0x4a2a12 });
    glasses(head, 0.14, 0.55, 0.22, M.gold, 0.15);
    brows(head, fur(0x5a2a0c), 0.32, 0.5, 0.22, -0.15);
    smile(head, -0.26, 0.7, 0.1);
    const bt = new THREE.Group(); bt.position.set(0, 0.58, 0.32); for (const sx of [-1, 1]) { const w = cone(0.1, 0.2, gloss(0xc81e3a), 3); P(w, sx * 0.1, 0, 0, 0, 0, sx * Math.PI / 2); bt.add(w); } bt.add(sph(0.045, gloss(0xc81e3a))); g.add(bt);
    shirt = 0xf4efe4;
  } else if (id === 'coco') { // coneja belier dulce
    furMain = fur(0xf3e3cf);
    add(sph(0.56, furMain, [0, 0, 0], [1.1, 0.98, 1]));
    for (const sx of [-1, 1]) { const e = caps(0.16, 0.62, fur(0xe5c9a8)); e.scale.z = 0.45; P(e, sx * 0.58, -0.12, 0.0, 0, sx * 0.2, sx * 0.12); add(e); const inn = caps(0.1, 0.5, M.pink); inn.scale.z = 0.3; P(inn, sx * 0.6, -0.12, 0.06, 0, sx * 0.2, sx * 0.12); add(inn); }
    for (const sx of [-1, 1]) add(sph(0.14, fur(0xffffff), [sx * 0.09, -0.18, 0.47], [1, 0.85, 0.8]));
    nose(head, -0.08, 0.57, 0.75, M.pink);
    const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.08, 0.03), M.white); P(tooth, 0, -0.3, 0.55); add(tooth);
    eyes(head, { y: 0.1, z: 0.46, spread: 0.26, s: 1.2, iris: 0x7a4bd6, lashes: true });
    for (const sx of [-1, 1]) add(sph(0.08, M.pink, [sx * 0.4, -0.12, 0.42], [1.3, 0.7, 0.4]));
    const fl = new THREE.Group(); fl.position.set(-0.32, 0.45, 0.25); for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; fl.add(sph(0.08, gloss(0xff9ad5), [Math.cos(a) * 0.09, Math.sin(a) * 0.09, 0], [1, 1, 0.45])); } fl.add(sph(0.05, gloss(0xffd23f))); head.add(fl);
    shirt = 0xb9a6ff;
  } else if (id === 'otto') { // nutria aventurera
    furMain = fur(0x7a4e2c); const face = fur(0xe9d5b9);
    add(sph(0.55, furMain, [0, 0, 0], [1.15, 0.95, 1]));
    add(sph(0.38, face, [0, -0.12, 0.26], [1.25, 0.85, 0.9]));
    for (const sx of [-1, 1]) add(sph(0.15, face, [sx * 0.11, -0.18, 0.55], [1, 0.8, 0.8]));
    nose(head, -0.07, 0.68, 1.2);
    earRound(head, -1, furMain, null, { x: 0.5, y: 0.26, r: 0.1 }); earRound(head, 1, furMain, null, { x: 0.5, y: 0.26, r: 0.1 });
    eyes(head, { y: 0.1, z: 0.48, spread: 0.25, s: 0.9, iris: 0x2a1a0e });
    smile(head, -0.26, 0.64, 0.12);
    whiskers(head, -0.17, 0.62);
    const strap = torus(0.6, 0.045, gloss(0x3a2a1a)); P(strap, 0, 0.32, -0.05, Math.PI / 2 - 0.25, 0, 0); add(strap);
    for (const sx of [-1, 1]) { add(P(torus(0.13, 0.045, M.chrome), sx * 0.19, 0.42, 0.45, -0.45)); const l = sph(0.12, phys({ color: 0xffa640, roughness: 0.02, metalness: 0.4, clearcoat: 1, transparent: true, opacity: 0.85 }), [sx * 0.19, 0.42, 0.45], [1, 1, 0.35]); l.rotation.x = -0.45; add(l); }
    scarf(g, gloss(0xff6a3d), 0.58, 0.35);
    shirt = 0x2e7d4f;
  } else if (id === 'kira') { // husky competitiva
    furMain = fur(0x6f7885); const wht = fur(0xf8f9fc);
    add(sph(0.58, furMain, [0, 0, 0], [1.08, 0.98, 1]));
    add(sph(0.42, wht, [0, -0.12, 0.2], [1.2, 0.95, 0.95]));
    add(sph(0.16, wht, [0, 0.3, 0.42], [0.55, 1.6, 0.4]));
    add(sph(0.26, wht, [0, -0.17, 0.48], [1, 0.75, 1.1]));
    nose(head, -0.07, 0.74, 1.2);
    earPointy(head, -1, furMain, wht, { x: 0.34, y: 0.42, h: 0.46, r: 0.19, tilt: 0.25 }); earPointy(head, 1, furMain, wht, { x: 0.34, y: 0.42, h: 0.46, r: 0.19, tilt: 0.25 });
    eyes(head, { y: 0.1, z: 0.48, spread: 0.25, s: 0.92, iris: 0x38b6ff });
    brows(head, wht, 0.27, 0.53, 0.26, 0.15);
    const tongue = sph(0.08, M.pink, [0.06, -0.37, 0.58], [1, 0.4, 1.2]); add(tongue); smile(head, -0.3, 0.64, 0.12);
    const band = torus(0.59, 0.06, gloss(0xff3b30)); P(band, 0, 0.18, -0.02, Math.PI / 2 - 0.2, 0, 0); add(band);
    shirt = 0x1f6bff;
  } else if (id === 'mishi') { // gato naranja callejero, pícaro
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
  } else if (id === 'bella') { // pomerania diva
    furMain = fur(0xf4a640); const lite = fur(0xfde2b0);
    add(sph(0.55, furMain)); fluffRing(head, furMain, 0.6, 18, 0.21, -0.05); fluffRing(head, lite, 0.52, 14, 0.15, 0.12);
    add(sph(0.22, lite, [0, -0.15, 0.45], [1.1, 0.8, 1]));
    nose(head, -0.07, 0.65, 0.9);
    earPointy(head, -1, furMain, lite, { x: 0.3, y: 0.42, h: 0.24, r: 0.13, tilt: 0.3 }); earPointy(head, 1, furMain, lite, { x: 0.3, y: 0.42, h: 0.24, r: 0.13, tilt: 0.3 });
    eyes(head, { y: 0.1, z: 0.47, spread: 0.24, s: 1.15, iris: 0x2a160a, lashes: true });
    const tongue = sph(0.065, M.pink, [0, -0.31, 0.58], [1, 0.4, 1.2]); add(tongue); smile(head, -0.25, 0.6, 0.09);
    crown(head, [0.05, 0.62, 0.0], 1.05);
    collar(g, gloss(0xff3d7f), 0.58, 0.33, false, M.gold);
    shirt = 0xff3d7f;
  } else if (id === 'max') { // pastor alemán héroe
    furMain = fur(0xc98a43); const dark = fur(0x2a1c12);
    add(sph(0.56, furMain, [0, 0, 0], [1, 1, 1]));
    add(sph(0.56, dark, [0, 0.12, -0.12], [1.02, 0.88, 0.92]));
    add(sph(0.27, furMain, [0, -0.15, 0.45], [1, 0.78, 1.35]));
    add(sph(0.2, dark, [0, -0.06, 0.62], [0.85, 0.6, 0.8]));
    nose(head, -0.04, 0.82, 1.25);
    earPointy(head, -1, dark, furMain, { x: 0.3, y: 0.4, h: 0.5, r: 0.2, tilt: 0.2 }); earPointy(head, 1, dark, furMain, { x: 0.3, y: 0.4, h: 0.5, r: 0.2, tilt: 0.2 });
    eyes(head, { y: 0.12, z: 0.47, spread: 0.24, s: 0.9, iris: 0x6b3d12 });
    brows(head, furMain, 0.28, 0.52, 0.24, 0.12);
    smile(head, -0.28, 0.66, 0.11);
    collar(g, gloss(0x1c3faa), 0.58, 0.35, false, M.gold);
    shirt = 0x1c3faa;
  } else if (id === 'sombra') { // gato negro misterioso
    furMain = fur(0x1d1a24, { sheenColor: new THREE.Color(0x8a6bff) });
    add(sph(0.56, furMain, [0, 0, 0], [1.08, 0.96, 1]));
    for (const sx of [-1, 1]) add(sph(0.13, furMain, [sx * 0.09, -0.18, 0.49], [1, 0.8, 0.8]));
    nose(head, -0.09, 0.58, 0.75, gloss(0x3a2f45)); catMouth(head, -0.2, 0.59, gloss(0x6b5a80));
    earPointy(head, -1, furMain, gloss(0x3a2550), { h: 0.48, tilt: 0.28 }); earPointy(head, 1, furMain, gloss(0x3a2550), { h: 0.48, tilt: 0.28 });
    eyes(head, { y: 0.1, z: 0.46, spread: 0.26, s: 0.95, glowIris: true, cat: true, lids: 0.65, lidMat: furMain });
    whiskers(head, -0.13, 0.52);
    scarf(g, gloss(0x6a2bd6), 0.58, 0.35);
    shirt = 0x2a1640;
  } else if (id === 'bruno') { // rottweiler bonachón
    furMain = fur(0x1f1a17); const tan = fur(0xb5662a);
    add(sph(0.64, furMain, [0, 0, 0], [1.15, 0.96, 1]));
    add(sph(0.3, tan, [0, -0.2, 0.45], [1.25, 0.8, 1.1]));
    for (const sx of [-1, 1]) add(sph(0.06, tan, [sx * 0.22, 0.28, 0.55]));
    nose(head, -0.08, 0.78, 1.5);
    earFloppy(head, -1, furMain, { x: 0.55, y: 0.3, len: 0.18, r: 0.16, tilt: 0.9 }); earFloppy(head, 1, furMain, { x: 0.55, y: 0.3, len: 0.18, r: 0.16, tilt: 0.9 });
    eyes(head, { y: 0.12, z: 0.5, spread: 0.26, s: 0.85, iris: 0x4a2a10 });
    const tongue = sph(0.1, M.pink, [0, -0.42, 0.66], [1, 0.4, 1.2]); add(tongue); smile(head, -0.34, 0.72, 0.15);
    const hat = new THREE.Group(); hat.position.set(0, 0.42, -0.02); hat.rotation.x = -0.15; const hm = gloss(0xffc93c); hat.add(sph(0.5, hm, [0, 0, 0], [1.12, 0.62, 1.05])); const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.05, 48), hm); brim.position.y = -0.05; hat.add(brim); hat.add(P(new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.06, 1.0), hm), 0, 0.3, 0)); head.add(hat);
    collar(g, gloss(0xd9381e), 0.56, 0.38, false, M.silver);
    shirt = 0xd9381e;
  } else if (id === 'nube') { // gata siamesa elegante
    furMain = fur(0xf3e8d7); const point = fur(0x4a3426);
    add(sph(0.57, furMain, [0, 0, 0], [1.08, 0.96, 1]));
    add(sph(0.3, point, [0, -0.08, 0.36], [1.15, 1.0, 0.75]));
    for (const sx of [-1, 1]) add(sph(0.13, point, [sx * 0.09, -0.18, 0.5], [1, 0.8, 0.8]));
    nose(head, -0.09, 0.6, 0.75); catMouth(head, -0.2, 0.6, gloss(0x1a1010));
    earPointy(head, -1, point, gloss(0x7a5a48), { h: 0.46, tilt: 0.38 }); earPointy(head, 1, point, gloss(0x7a5a48), { h: 0.46, tilt: 0.38 });
    eyes(head, { y: 0.1, z: 0.49, spread: 0.26, s: 1.0, iris: 0x2f8cff, lashes: true, cat: true, lids: 0.35, lidMat: point });
    whiskers(head, -0.13, 0.55);
    for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2; g.add(sph(0.045, gloss(0xfffaf0, { roughness: 0.1, iridescence: 1 }), [Math.cos(a) * 0.36, 0.58 - Math.max(0, Math.sin(a)) * 0.05, Math.sin(a) * 0.36], null, 16)); }
    shirt = 0x9fd8ff;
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
  const shirtM = phys({ color: shirt, roughness: 0.55, sheen: 0.8, sheenColor: new THREE.Color(0xffffff) });
  g.add(sph(0.42, shirtM, [0, 0.2, 0], [1.05, 0.9, 0.85]));
  for (const sx of [-1, 1]) {
    const arm = caps(0.1, 0.42, shirtM); P(arm, sx * 0.38, 0.22, 0.35, Math.PI / 2 - 0.2, 0, sx * 0.35); g.add(arm);
    g.add(sph(0.14, bodyFur, [sx * 0.3, 0.2, 0.72]));
    for (let k = 0; k < 3; k++) g.add(sph(0.035, M.pink, [sx * 0.3 + (k - 1) * 0.06, 0.29, 0.8], [1, 0.6, 0.6], 12));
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
