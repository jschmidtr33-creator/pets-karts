// Datos del juego: pilotos, karts, pistas, copas, premios y progreso guardado.
import { CHARS } from '../engine/pets.js';
export { CHARS };

export const CHAR_ORDER = ['luna', 'rocco', 'wally', 'coco', 'otto', 'kira', 'mishi', 'bella', 'max', 'sombra', 'bruno', 'nube'];
// Pilotos que se desbloquean ganando copas
export const CHAR_UNLOCK = { sombra: { cup: 'hueso', text: 'Gana la Copa Hueso' }, nube: { cup: 'estambre', text: 'Gana la Copa Estambre' } };

// Carrocerías: modifican las estadísticas base del piloto
export const KARTS = [
  { id: 'classic', name: 'Clásico', desc: 'Equilibrado para cualquier pista', mod: { vel: 0, acc: 0, man: 0, peso: 0, off: 0 }, unlock: null },
  { id: 'buggy', name: 'Buggy Garra', desc: 'Llantas todo terreno, ideal para tierra y nieve', mod: { vel: -0.3, acc: 0.4, man: 0, peso: 0.5, off: 0.35 }, unlock: { cup: 'croqueta', text: 'Gana la Copa Croqueta' } },
  { id: 'bolido', name: 'Bólido', desc: 'Velocidad máxima altísima, cuesta arrancar', mod: { vel: 0.8, acc: -0.6, man: -0.2, peso: 0.2, off: -0.1 }, unlock: { cup: 'hueso', text: 'Gana la Copa Hueso' } },
  { id: 'burbuja', name: 'Burbuja', desc: 'Acelera y gira como un rayo', mod: { vel: -0.2, acc: 0.7, man: 0.7, peso: -0.4, off: 0 }, unlock: { stars: 18, text: '18 estrellas' } },
  { id: 'lowrider', name: 'Lowrider', desc: 'Pesado y estable, empuja a todos', mod: { vel: 0.4, acc: -0.2, man: -0.3, peso: 1.2, off: 0 }, unlock: { cup: 'estambre', text: 'Gana la Copa Estambre' } }
];

export const UPGRADES = [
  { id: 'motor', name: 'Motor', col: '#ff4f9a', desc: 'Velocidad máxima' },
  { id: 'llantas', name: 'Llantas', col: '#ffd23f', desc: 'Aceleración y agarre fuera de pista' },
  { id: 'turbo', name: 'Turbo', col: '#ff7a1a', desc: 'Duración de los turbos' },
  { id: 'derrape', name: 'Derrape', col: '#3ad6ff', desc: 'Carga del mini-turbo' },
  { id: 'peso', name: 'Peso', col: '#b388ff', desc: 'Resistencia a choques' }
];
export const upgradeCost = (lvl) => 150 + lvl * 150;

// Pistas: puntos de control (x, z) del circuito y tema visual/musical
export const TRACKS = [
  { id: 'parque', name: 'Parque Croqueta', cup: 'croqueta', theme: 'park', music: 'park', pts: [[0, 0], [70, -14], [135, 8], [175, 70], [150, 140], [85, 160], [45, 120], [0, 128], [-60, 168], [-128, 132], [-150, 55], [-100, -8], [-50, -24]] },
  { id: 'playa', name: 'Playa Nutria', cup: 'croqueta', theme: 'beach', music: 'beach', pts: [[0, 0], [80, -12], [150, 18], [172, 90], [122, 140], [42, 112], [-20, 152], [-100, 142], [-142, 82], [-112, 20], [-60, -10]] },
  { id: 'cumbre', name: 'Cumbre Husky', cup: 'croqueta', theme: 'snow', music: 'snow', pts: [[0, 0], [62, 30], [92, 100], [52, 172], [-20, 192], [-92, 162], [-112, 92], [-152, 40], [-122, -30], [-52, -40]] },
  { id: 'mercado', name: 'Mercado de Pulgas', cup: 'hueso', theme: 'autumn', music: 'park', pts: [[0, 0], [100, 0], [152, 40], [152, 100], [112, 132], [70, 110], [30, 142], [-40, 142], [-112, 110], [-132, 50], [-90, 0]] },
  { id: 'bosque', name: 'Bosque Bigotes', cup: 'hueso', theme: 'autumn', music: 'snow', pts: [[0, 0], [50, -40], [120, -30], [162, 30], [130, 90], [152, 152], [90, 192], [20, 162], [-30, 192], [-100, 162], [-122, 90], [-70, 40]] },
  { id: 'muelle', name: 'Muelle Michi', cup: 'hueso', theme: 'beach', music: 'beach', pts: [[0, 0], [90, 20], [140, -20], [200, 20], [190, 100], [110, 120], [60, 180], [-20, 170], [-60, 110], [-120, 90], [-100, 20]] },
  { id: 'neon', name: 'Ciudad Gatuna Neón', cup: 'estambre', theme: 'night', music: 'night', pts: [[0, 0], [120, 0], [152, 30], [152, 120], [120, 152], [60, 152], [40, 110], [0, 110], [-20, 152], [-90, 152], [-122, 120], [-122, 30], [-90, 0]] },
  { id: 'volcan', name: 'Volcán Chihuahua', cup: 'estambre', theme: 'volcano', music: 'volcano', pts: [[0, 0], [70, -30], [140, 0], [162, 70], [112, 110], [132, 172], [60, 202], [0, 162], [-60, 192], [-132, 152], [-142, 70], [-80, 30]] },
  { id: 'castillo', name: 'Castillo Ronroneo', cup: 'estambre', theme: 'twilight', music: 'night', pts: [[0, 0], [60, -20], [130, -10], [170, 50], [140, 110], [80, 100], [40, 150], [-30, 170], [-100, 140], [-90, 80], [-140, 40], [-100, -10]] },
  { id: 'arcoiris', name: 'Arcoíris Peludo', cup: 'arcoiris', theme: 'rainbow', music: 'rainbow', pts: [[0, 0], [80, -30], [160, -10], [190, 60], [150, 120], [170, 180], [100, 210], [40, 170], [-20, 210], [-100, 190], [-150, 120], [-110, 70], [-160, 20], [-90, -20]] }
];
export const CUPS = [
  { id: 'croqueta', name: 'Copa Croqueta', col: '#ff4f9a', stars: 0, prize: 'Kart Buggy Garra' },
  { id: 'hueso', name: 'Copa Hueso', col: '#3ab4ff', stars: 6, prize: 'Kart Bólido + Sombra' },
  { id: 'estambre', name: 'Copa Estambre', col: '#ffd23f', stars: 14, prize: 'Kart Lowrider + Nube' },
  { id: 'arcoiris', name: 'Copa Arcoíris', col: '#b388ff', stars: 22, prize: 'Croqueta Dorada al inicio' }
];
export const MAX_STARS = TRACKS.length * 3;
export const POINTS = [15, 12, 10, 8, 7, 6, 5, 4, 3, 2, 1, 0];
export const starsFor = (pos) => (pos === 1 ? 3 : pos <= 3 ? 2 : pos <= 6 ? 1 : 0);
export const pawsFor = (pos, coins) => coins * 10 + [120, 90, 70, 55, 45, 35, 25, 20, 15, 10, 5, 5][pos - 1];

// ---------- progreso guardado ----------
const KEY = 'petskarts.save.v1';
const fresh = () => ({ stars: {}, cupsWon: {}, paws: 0, upgrades: { motor: 0, llantas: 0, turbo: 0, derrape: 0, peso: 0 }, kart: 'classic', char: 'luna', settings: { music: 0.6, sfx: 0.8, quality: 'alta' }, seenNew: {} });
export const save = (() => { try { return { ...fresh(), ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { return fresh(); } })();
export function persist() { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* sin almacenamiento */ } }
export const totalStars = () => Object.values(save.stars).reduce((a, b) => a + b, 0);
export const cupUnlocked = (cup) => totalStars() >= CUPS.find(c => c.id === cup).stars;
export const trackUnlocked = (t) => cupUnlocked(t.cup);
export function isUnlocked(u) { if (!u) return true; if (u.cup) return !!save.cupsWon[u.cup]; if (u.stars) return totalStars() >= u.stars; return true; }
export const charUnlocked = (id) => isUnlocked(CHAR_UNLOCK[id]);
export const kartUnlocked = (k) => isUnlocked(k.unlock);

// Estadísticas finales (escala 1–5 aprox) de piloto + kart + mejoras
export function finalStats(charId, kartId, upgrades = save.upgrades) {
  const c = CHARS[charId].st; const m = KARTS.find(k => k.id === kartId).mod;
  return { vel: c[0] + m.vel + upgrades.motor * 0.18, acc: c[1] + m.acc + upgrades.llantas * 0.12, man: c[2] + m.man, peso: c[3] + m.peso + upgrades.peso * 0.2, off: m.off + upgrades.llantas * 0.05, turbo: 1 + upgrades.turbo * 0.08, derrape: 1 + upgrades.derrape * 0.1 };
}
