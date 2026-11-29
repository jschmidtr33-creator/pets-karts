// Monstruos y personajes rivales que estorban en las copas lejanas (geometría procedural).
import * as THREE from 'three';
const phys = (o) => new THREE.MeshPhysicalMaterial(o);
const glow = (r, g, b, extra = {}) => new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b), toneMapped: false, ...extra });
const S = (r, m, p = [0, 0, 0], s, seg = 24) => { const x = new THREE.Mesh(new THREE.SphereGeometry(r, seg, Math.round(seg * 0.7)), m); x.position.set(...p); if (s) x.scale.set(...s); return x; };
const lumpy = (r, detail, amp, seed) => { const g = new THREE.IcosahedronGeometry(r, detail); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); const k = 1 + amp * Math.sin(x * 3.1 + seed) * Math.cos(y * 2.7 + seed * 2) * Math.sin(z * 3.3 + seed * 3); p.setXYZ(i, x * k, y * k, z * k); } g.computeVertexNormals(); return g; };
const shade = (m) => { m.traverse(o => { if (o.isMesh) { o.castShadow = true; } }); return m; };
function eyes(g, y, z, sep, r, col = [5, 1.2, 0.3]) { const e = []; for (const s of [-1, 1]) { const w = S(r, glow(...col), [s * sep, y, z]); g.add(w); e.push(w); } return e; }

// Gólem de piedra: pisotea y lanza una onda expansiva.
export function golem(tint = 0x7a7f8a) {
  const g = new THREE.Group(); const rock = new THREE.MeshStandardMaterial({ color: tint, roughness: 0.9, flatShading: true }); const moss = new THREE.MeshStandardMaterial({ color: 0x4f8a3a, roughness: 1, flatShading: true }); const lava = glow(5, 1.6, 0.3);
  const body = new THREE.Mesh(lumpy(1.9, 1, 0.12, 1), rock); body.position.y = 3.4; body.scale.set(1.15, 1, 0.9); g.add(body);
  const head = new THREE.Mesh(lumpy(1.0, 1, 0.14, 4), rock); head.position.set(0, 5.6, 0.35); g.add(head);
  const cap = new THREE.Mesh(lumpy(1.05, 1, 0.2, 7), moss); cap.position.set(0, 6.05, 0.2); cap.scale.set(1, 0.45, 1); g.add(cap);
  eyes(g, 5.7, 1.2, 0.38, 0.16); const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.12, 0.1), lava); mouth.position.set(0, 5.2, 1.22); g.add(mouth);
  const arms = []; for (const s of [-1, 1]) { const arm = new THREE.Group(); arm.position.set(s * 2.3, 4.4, 0); const up = new THREE.Mesh(lumpy(0.7, 1, 0.15, s * 3), rock); up.position.y = -0.9; up.scale.set(0.9, 1.5, 0.9); const fist = new THREE.Mesh(lumpy(0.95, 1, 0.12, s * 5), rock); fist.position.y = -2.4; arm.add(up, fist); g.add(arm); arms.push(arm); }
  for (const s of [-1, 1]) { const leg = new THREE.Mesh(lumpy(0.8, 1, 0.12, s * 9), rock); leg.position.set(s * 0.95, 1.0, 0); leg.scale.set(1, 1.4, 1); g.add(leg); }
  for (let k = 0; k < 5; k++) { const c = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.5 + k * 0.1, 0.05), lava); c.position.set(-0.9 + k * 0.45, 3.2 + Math.sin(k * 2) * 0.5, 1.68); c.rotation.z = (k - 2) * 0.3; g.add(c); }
  g.userData = { arms, body }; return shade(g);
}
// Babosa gigante: cruza la pista y deja todo pegajoso.
export function slime(col = 0x5fe36a) {
  const g = new THREE.Group(); const m = phys({ color: col, roughness: 0.08, transmission: 0.35, thickness: 1.5, clearcoat: 1, emissive: col, emissiveIntensity: 0.12 });
  const body = S(1.6, m, [0, 1.25, 0], [1.3, 0.85, 1.3], 32); g.add(body);
  const w = phys({ color: 0xffffff, roughness: 0.2 }), b = phys({ color: 0x050508, roughness: 0.05, clearcoat: 1 });
  const stalks = []; for (const s of [-1, 1]) { const st = new THREE.Group(); st.position.set(s * 0.6, 2.2, 0.9); const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.16, 0.9, 10), m); stem.position.y = 0.4; const eye = S(0.32, w, [0, 1.0, 0]); const pu = S(0.16, b, [0, 1.02, 0.22]); st.add(stem, eye, pu); g.add(st); stalks.push(st); }
  const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.08, 8, 20, Math.PI), b); mouth.rotation.z = Math.PI; mouth.position.set(0, 1.35, 2.02); g.add(mouth);
  g.userData = { body, stalks }; return shade(g);
}
// Bola de pinchos rodante: viene de frente por un carril.
export function spikeBall() {
  const g = new THREE.Group(); const spin = new THREE.Group(); spin.position.y = 2.0; g.add(spin);
  const core = new THREE.Mesh(lumpy(1.6, 2, 0.06, 2), new THREE.MeshStandardMaterial({ color: 0x3a2a4a, roughness: 0.55, metalness: 0.3, flatShading: true })); spin.add(core);
  const sp = new THREE.MeshStandardMaterial({ color: 0xd9dde6, metalness: 0.9, roughness: 0.2 }); const geo = new THREE.ConeGeometry(0.28, 1.1, 8);
  const ico = new THREE.IcosahedronGeometry(1, 1).attributes.position; const seen = new Set();
  for (let i = 0; i < ico.count; i++) { const v = new THREE.Vector3(ico.getX(i), ico.getY(i), ico.getZ(i)).normalize(); const key = v.toArray().map(x => x.toFixed(2)).join(); if (seen.has(key)) continue; seen.add(key); const c = new THREE.Mesh(geo, sp); c.position.copy(v.clone().multiplyScalar(1.85)); c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v); spin.add(c); }
  for (let k = 0; k < 6; k++) { const crack = new THREE.Mesh(new THREE.TorusGeometry(1.62, 0.04, 6, 40, 0.8), glow(4, 0.6, 3)); crack.rotation.set(k * 1.1, k * 0.7, 0); spin.add(crack); }
  g.userData = { spin }; return shade(g);
}
// Dragón volador: sobrevuela la pista y deja caer bolas de fuego.
export function dragon(col = 0x8a2be2) {
  const g = new THREE.Group(); const skin = phys({ color: col, roughness: 0.35, clearcoat: 0.6, sheen: 0.6, sheenColor: new THREE.Color(0xff7ad9) }); const belly = phys({ color: 0xffc46a, roughness: 0.5 }); const horn = phys({ color: 0xfff3d6, roughness: 0.4 });
  const body = S(1.2, skin, [0, 0, 0], [1, 0.9, 1.8]); g.add(body); g.add(S(0.9, belly, [0, -0.35, 0.3], [0.9, 0.7, 1.5]));
  const head = new THREE.Group(); head.position.set(0, 0.6, 2.2); head.add(S(0.75, skin, [0, 0, 0], [1, 0.85, 1.2])); head.add(S(0.45, skin, [0, -0.15, 0.75], [1, 0.7, 1])); for (const s of [-1, 1]) { const h = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.7, 10), horn); h.position.set(s * 0.35, 0.65, -0.3); h.rotation.x = -0.6; head.add(h); } eyes(head, 0.2, 0.62, 0.32, 0.12, [5, 4, 0.5]); g.add(head);
  const wings = []; const ws = new THREE.Shape(); ws.moveTo(0, 0); ws.lineTo(3.6, 0.9); ws.lineTo(3.1, -0.3); ws.lineTo(2.3, 0.1); ws.lineTo(1.8, -0.8); ws.lineTo(1.0, -0.2); ws.lineTo(0, -1.0); ws.lineTo(0, 0);
  const wm = phys({ color: col, roughness: 0.5, side: THREE.DoubleSide, sheen: 1, sheenColor: new THREE.Color(0xff4fb0), transparent: true, opacity: 0.92 });
  for (const s of [-1, 1]) { const wg = new THREE.Group(); wg.position.set(s * 0.8, 0.5, 0.2); const w = new THREE.Mesh(new THREE.ShapeGeometry(ws), wm); w.rotation.x = -Math.PI / 2; w.scale.set(s, 1.3, 1); wg.add(w); g.add(wg); wings.push(wg); }
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.5, 3, 12), skin); tail.rotation.x = -Math.PI / 2; tail.position.set(0, 0, -2.8); g.add(tail);
  const tip = new THREE.Mesh(new THREE.OctahedronGeometry(0.4), glow(4, 0.8, 2.5)); tip.position.set(0, 0, -4.3); g.add(tip);
  g.userData = { wings, head }; return shade(g);
}
// Duende travieso: desde la orilla lanza barriles a la pista.
export function goblin() {
  const g = new THREE.Group(); const skin = phys({ color: 0x7ac943, roughness: 0.5, sheen: 0.5, sheenColor: new THREE.Color(0xd8ff9a) }); const cloth = phys({ color: 0x8a3a1e, roughness: 0.8 }); const hat = phys({ color: 0xd7261e, roughness: 0.6 });
  g.add(S(0.75, cloth, [0, 1.1, 0], [1, 1.2, 0.9])); const head = new THREE.Group(); head.position.y = 2.3; g.add(head);
  head.add(S(0.62, skin, [0, 0, 0])); head.add(S(0.18, skin, [0, -0.05, 0.62])); for (const s of [-1, 1]) { const ear = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.9, 10), skin); ear.position.set(s * 0.7, 0.1, 0); ear.rotation.z = -s * 1.2; head.add(ear); }
  eyes(head, 0.15, 0.5, 0.22, 0.11, [4, 4, 0.6]); const h = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.1, 16), hat); h.position.y = 0.75; h.rotation.z = 0.25; head.add(h); head.add(S(0.12, glow(4, 4, 4), [0.28, 1.25, 0]));
  const arm = new THREE.Group(); arm.position.set(0.7, 1.5, 0); const a = new THREE.Mesh(new THREE.CapsuleGeometry(0.15, 0.8, 6, 10), skin); a.position.y = 0.45; arm.add(a); g.add(arm);
  for (const s of [-1, 1]) { const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 0.5, 6, 10), skin); leg.position.set(s * 0.3, 0.35, 0); g.add(leg); }
  g.userData = { arm, head }; return shade(g);
}
export function fireball() { const g = new THREE.Group(); g.add(S(0.7, glow(6, 2.2, 0.4), [0, 0, 0], null, 16)); g.add(S(1.05, glow(3, 0.6, 0.1, { transparent: true, opacity: 0.45, depthWrite: false }), [0, 0, 0], null, 16)); return g; }
export function warnRing() { const m = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 48), glow(5, 0.8, 0.3, { transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide })); m.rotation.x = -Math.PI / 2; return m; }
