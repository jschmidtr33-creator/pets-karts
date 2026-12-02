// Datos del juego: pilotos, karts, pistas, copas, premios y progreso guardado.
import EXTRA from './tracks-extra.json';
import { CHARS } from '../engine/pets.js';
export { CHARS };

import { track as teleTrack } from './tele.js';
import { HERO_ORDER, HERO_PRICE, HERO_CHARS, OUTFITS, HATS, FACES, NECKS, BACKS, setLookProvider } from '../engine/heroes.js';
export { OUTFITS, HATS, FACES, NECKS, BACKS, HERO_CHARS };
export const CHAR_ORDER = [...HERO_ORDER];
// Precio en monedas de cada piloto (0 = gratis desde el inicio)
export const CHAR_PRICE = { ...HERO_PRICE };
// precios de los pilotos animales retirados (se devuelven las monedas a quien los compró)
const OLD_PRICE = { zorg: 150, ronin: 200, tibu: 300, draco: 400, catrina: 500, yeti: 600, tito: 800, bruno: 1000, octavia: 1200, fenix: 1500, lumi: 1800 };
// Pilotos que se desbloquean ganando copas
export const CHAR_UNLOCK = { acero: { cup: 'hueso', text: 'Gana la Copa Nitro' }, freya: { cup: 'estambre', text: 'Gana la Copa Rayo' } };

// Carrocerías: modifican las estadísticas base del piloto
export const KARTS = [
  { id: 'classic', name: 'Go-Kart Pro', desc: 'Go-kart de competencia: equilibrado para cualquier pista', mod: { vel: 0, acc: 0, man: 0, peso: 0, off: 0 }, unlock: null },
  { id: 'buggy', name: 'Buggy Garra', desc: 'Buggy de dunas con jaula y llantas de tacos: ideal para tierra y nieve', mod: { vel: -0.3, acc: 0.4, man: 0, peso: 0.5, off: 0.35 }, unlock: { cup: 'croqueta', text: 'Gana la Copa Turbo' } },
  { id: 'bolido', name: 'Bólido GT', desc: 'Deportivo de lujo: velocidad máxima altísima, cuesta arrancar', mod: { vel: 0.8, acc: -0.6, man: -0.2, peso: 0.2, off: -0.1 }, unlock: { cup: 'hueso', text: 'Gana la Copa Nitro' } },
  { id: 'burbuja', name: 'Burbuja', desc: 'Microcoche con cúpula de cristal: acelera y gira como un rayo', mod: { vel: -0.2, acc: 0.7, man: 0.7, peso: -0.4, off: 0 }, unlock: { stars: 18, text: '18 estrellas' } },
  { id: 'lowrider', name: 'Lowrider', desc: 'Clásico cromado de los 60: pesado y estable, empuja a todos', mod: { vel: 0.4, acc: -0.2, man: -0.3, peso: 1.2, off: 0 }, unlock: { cup: 'estambre', text: 'Gana la Copa Rayo' } },
  { id: 'jeep', name: 'Jeep Rugido', desc: '4x4 todoterreno: no pierde velocidad en tierra ni pasto', mod: { vel: 0.2, acc: 0.2, man: -0.1, peso: 0.9, off: 0.6 }, unlock: null },
  { id: 'cohete', name: 'Cohete', desc: 'Motor a reacción: la velocidad más alta del juego', mod: { vel: 1.2, acc: 0.1, man: 0.1, peso: 0.3, off: 0 }, unlock: null },
  { id: 'monstruo', name: 'Monstruo', desc: 'Llantas gigantes: aplasta todo y no le importa la tierra', mod: { vel: 0.6, acc: 0.5, man: 0, peso: 1.6, off: 0.5 }, unlock: null },
  { id: 'formula', name: 'Fórmula Veloz', desc: 'Monoplaza de carreras: gira como en rieles y vuela en las rectas', mod: { vel: 0.9, acc: 0.6, man: 0.9, peso: -0.4, off: -0.3 }, unlock: null },
  { id: 'rally', name: 'Rally Tormenta', desc: 'Auto de rally: derrapa largo y no le teme a la tierra', mod: { vel: 0.5, acc: 0.6, man: 0.5, peso: 0.2, off: 0.5 }, unlock: null },
  { id: 'muscle', name: 'Muscle Trueno', desc: 'Clásico americano V8: arranque brutal y mucho peso', mod: { vel: 0.8, acc: 1.0, man: -0.3, peso: 1.0, off: -0.1 }, unlock: null },
  { id: 'bomberos', name: 'Bomberos 911', desc: 'Camión con escalera y sirena: empuja a todos fuera del camino', mod: { vel: 0.3, acc: 0.3, man: -0.2, peso: 1.9, off: 0.3 }, unlock: null },
  { id: 'hover', name: 'Hover X', desc: 'Flota sobre cojines de energía: manejo perfecto en cualquier terreno', mod: { vel: 1.0, acc: 0.8, man: 1.0, peso: 0.1, off: 0.8 }, unlock: null }
];
// Precio en monedas de cada carro
export const KART_PRICE = { classic: 0, buggy: 200, burbuja: 300, bolido: 450, lowrider: 600, jeep: 900, cohete: 1300, monstruo: 1600, formula: 1100, rally: 750, muscle: 1000, bomberos: 1400, hover: 2200 };

export const UPGRADES = [
  { id: 'motor', name: 'Motor', col: '#ff4f9a', desc: 'Velocidad máxima' },
  { id: 'llantas', name: 'Llantas', col: '#ffd23f', desc: 'Aceleración y agarre fuera de pista' },
  { id: 'turbo', name: 'Turbo', col: '#ff7a1a', desc: 'Duración de los turbos' },
  { id: 'derrape', name: 'Derrape', col: '#3ad6ff', desc: 'Carga del mini-turbo' },
  { id: 'peso', name: 'Peso', col: '#b388ff', desc: 'Resistencia a choques' }
];
// ---------- personalización (se compra con monedas) ----------
export const PAINTS = [
  { id: 'orig', name: 'Original', price: 0 },
  { id: 'rojo', name: 'Rojo Fuego', body: 0xd7261e, acc: 0x15181f, finish: 'brillo', price: 60 },
  { id: 'azul', name: 'Azul Eléctrico', body: 0x1f5bd6, acc: 0xf4f6fb, finish: 'brillo', price: 60 },
  { id: 'lima', name: 'Verde Lima', body: 0x7bd320, acc: 0x15181f, finish: 'brillo', price: 60 },
  { id: 'chicle', name: 'Rosa Chicle', body: 0xff5fa8, acc: 0xffffff, finish: 'brillo', price: 60 },
  { id: 'naranja', name: 'Naranja Racing', body: 0xff7a1a, acc: 0x1b1d24, finish: 'brillo', price: 60 },
  { id: 'mate', name: 'Negro Mate', body: 0x1c1d22, acc: 0xff3b30, finish: 'mate', price: 100 },
  { id: 'perla', name: 'Blanco Perla', body: 0xf4f2ee, acc: 0x8a93a6, finish: 'brillo', price: 100 },
  { id: 'militar', name: 'Verde Militar', body: 0x4b5a32, acc: 0xc9b07a, finish: 'mate', price: 100 },
  { id: 'galaxia', name: 'Morado Galaxia', body: 0x5a2aa8, acc: 0x19d3c5, finish: 'metal', price: 200 },
  { id: 'cromo', name: 'Cromo', body: 0xe3e6ee, acc: 0x1f5bd6, finish: 'metal', price: 250 },
  { id: 'oro', name: 'Oro Puro', body: 0xffc94a, acc: 0x2a1a00, finish: 'metal', price: 300 },
  { id: 'galaxia', name: 'Galaxia Neón', body: 0x1a0838, acc: 0xc45bff, neon: [1.6, 0.5, 3], finish: 'metal', price: 0, pass: 10, how: 'Nivel 10 del pase' },
  { id: 'oroT', name: 'Oro de Campeón', body: 0xffc94a, acc: 0x15181f, finish: 'metal', price: 0, pass: 25, how: 'Nivel 25 del pase' },
  { id: 'escamas', name: 'Escamas de Dragón', body: 0x6a1fb8, acc: 0xffc94a, neon: [1.6, 0.4, 2.2], finish: 'metal', price: 0, boss: 'dragon', how: 'Vence al Dragón Rey' },
  { id: 'magma', name: 'Piel de Gólem', body: 0x3a3a40, acc: 0xff6a1a, neon: [2.2, 0.7, 0.1], finish: 'mate', price: 0, boss: 'golem', how: 'Vence al Gólem Rey' },
  { id: 'neoncian', name: 'Neón Cian', body: 0x10141c, acc: 0x00e5ff, neon: [0.15, 1.5, 1.9], finish: 'brillo', price: 300 },
  { id: 'neonrosa', name: 'Neón Rosa', body: 0x10141c, acc: 0xff3fa4, neon: [1.9, 0.2, 1.1], finish: 'brillo', price: 300 }
];
export const RIMS = [
  { id: 'cromo', name: 'Cromo', price: 0 },
  { id: 'negra', name: 'Negras', color: 0x15181f, price: 50 },
  { id: 'cometaR', name: 'Cometa', neon: [0.6, 2.6, 4], price: 0, pass: 16, how: 'Nivel 16 del pase' },
  { id: 'roja', name: 'Rojas', color: 0xd7261e, price: 80 },
  { id: 'blanca', name: 'Blancas', color: 0xf4f6fb, price: 80 },
  { id: 'dorada', name: 'Doradas', color: 0xffc94a, metal: true, price: 150 },
  { id: 'neonazul', name: 'Neón Azul', neon: [0.2, 1, 2.2], price: 200 },
  { id: 'neonverde', name: 'Neón Verde', neon: [0.4, 2.2, 0.4], price: 200 }
];
export const TRAILS = [
  { id: 'fuego', name: 'Fuego', col: [6, 2.2, 0.4], price: 0 },
  { id: 'estelar', name: 'Polvo Estelar', col: [4, 3, 6], price: 0, pass: 5, how: 'Nivel 5 del pase' },
  { id: 'aurora', name: 'Aurora', rainbow: true, col: [2, 5, 4], price: 0, pass: 20, how: 'Nivel 20 del pase' },
  { id: 'hielo', name: 'Hielo', col: [1.2, 3.2, 6], price: 120 },
  { id: 'veneno', name: 'Veneno', col: [1.2, 6, 0.8], price: 120 },
  { id: 'plasma', name: 'Plasma', col: [3.6, 0.8, 6], price: 150 },
  { id: 'chicle', name: 'Chicle', col: [6, 1, 3.4], price: 150 },
  { id: 'oro', name: 'Oro', col: [6, 4.4, 0.8], price: 200 },
  { id: 'arcoiris', name: 'Arcoíris', rainbow: true, price: 400 }
];
const CUSTOM_LIST = { paint: PAINTS, rim: RIMS, trail: TRAILS, outfit: OUTFITS, hat: HATS, face: FACES, neck: NECKS, back: BACKS };
const CUSTOM_DEF = { paint: 'orig', rim: 'cromo', trail: 'fuego', outfit: 'orig', hat: 'none', face: 'none', neck: 'none', back: 'none' };
const cust = () => (save.custom ||= { owned: { paint: [], rim: [], trail: [] }, paint: 'orig', rim: 'cromo', trail: 'fuego' });
export const customOwned = (kind, id) => { const it = CUSTOM_LIST[kind].find(x => x.id === id); if (it?.boss) return !!(save.bossWins || {})[it.boss]; if (it?.pass) return (save.season?.claimed || []).includes(it.pass); return it?.price === 0 || (cust().owned[kind] ||= []).includes(id); };
export function winBoss(type, cup) { const w = (save.bossWins ||= {}); const first = !w[type]; w[type] = (w[type] || 0) + 1; (save.bossCups ||= {})[cup] = true; persist(); return first; }
export const customSel = (kind) => CUSTOM_LIST[kind].find(x => x.id === cust()[kind]) || CUSTOM_LIST[kind].find(x => x.id === CUSTOM_DEF[kind]);
export function buyCustom(kind, id) { const it = CUSTOM_LIST[kind].find(x => x.id === id); if (!it || it.boss || it.pass || customOwned(kind, id) || save.paws < it.price) return false; save.paws -= it.price; (cust().owned[kind] ||= []).push(id); cust()[kind] = id; persist(); teleTrack('buy', { kind, id, price: it.price }); return true; }
export function equipCustom(kind, id) { if (!customOwned(kind, id)) return false; cust()[kind] = id; persist(); return true; }
// lo que recibe makeKart para el carro del jugador
// ropa y accesorios del piloto (solo pilotos humanoides; se guardan por piloto)
export const pilotLook = () => ({ mine: true, outfit: customSel('outfit').id, hat: customSel('hat').id, face: customSel('face').id, neck: customSel('neck').id, back: customSel('back').id });
setLookProvider((id) => id === save.char && HERO_CHARS[id] ? pilotLook() : {});
export const kartLook = () => { const p = customSel('paint'), r = customSel('rim'); return { paint: p.body != null ? p : null, rim: r.color != null || r.neon ? r : null }; };
export const upgradeCost = (lvl) => 40 + lvl * 40;

// Pistas: puntos de control (x, z) del circuito y tema visual/musical
export const TRACKS = [
  { id: 'parque', name: 'Valle Verde', cup: 'croqueta', theme: 'park', music: 'park', pts: [[249, 0], [254, 58], [191, 96], [165, 149], [91, 157], [34, 184], [-27, 146], [-97, 167], [-152, 137], [-167, 84], [-227, 52], [-322, 0], [-325, -75], [-234, -118], [-161, -146], [-69, -119], [-26, -142], [26, -143], [78, -134], [156, -141], [290, -146], [343, -79]] },
  { id: 'playa', name: 'Bahía del Sol', cup: 'croqueta', theme: 'beach', music: 'beach', pts: [[253, 0], [263, 60], [239, 120], [147, 133], [103, 176], [27, 148], [-24, 132], [-85, 146], [-183, 165], [-273, 137], [-265, 61], [-317, 0], [-266, -61], [-215, -108], [-175, -158], [-89, -152], [-30, -163], [21, -112], [82, -141], [204, -184], [300, -151], [295, -68]] },
  { id: 'cumbre', name: 'Pico Nevado', cup: 'croqueta', theme: 'snow', music: 'snow', pts: [[272, 0], [254, 53], [175, 79], [140, 110], [138, 187], [76, 221], [0, 189], [-78, 228], [-138, 187], [-197, 154], [-194, 88], [-148, 31], [-148, 0], [-231, -48], [-246, -111], [-191, -150], [-144, -195], [-68, -200], [0, -223], [62, -180], [92, -124], [117, -92], [197, -89], [285, -60]] },
  { id: 'mercado', name: 'Ruta del Otoño', cup: 'hueso', theme: 'autumn', music: 'park', pts: [[229, 0], [254, 53], [270, 122], [231, 181], [111, 151], [49, 144], [0, 173], [-49, 142], [-132, 179], [-223, 175], [-255, 115], [-245, 51], [-261, 0], [-236, -49], [-251, -113], [-203, -159], [-149, -202], [-53, -155], [0, -124], [55, -160], [135, -183], [183, -143], [298, -135], [309, -65]] },
  { id: 'bosque', name: 'Bosque Ámbar', cup: 'hueso', theme: 'autumn', music: 'snow', pts: [[273, 0], [252, 53], [175, 79], [147, 115], [149, 201], [81, 236], [0, 194], [-78, 229], [-139, 189], [-202, 158], [-197, 89], [-147, 31], [-147, 0], [-238, -50], [-255, -115], [-195, -153], [-145, -196], [-70, -204], [0, -235], [66, -192], [96, -130], [117, -91], [196, -88], [286, -60]] },
  { id: 'muelle', name: 'Costa Brava', cup: 'hueso', theme: 'beach', music: 'beach', pts: [[243, 0], [330, 69], [283, 128], [183, 143], [104, 141], [48, 139], [0, 138], [-61, 178], [-123, 166], [-200, 156], [-235, 106], [-336, 71], [-337, 0], [-250, -52], [-163, -74], [-160, -125], [-123, -167], [-55, -160], [0, -190], [55, -159], [123, -167], [201, -157], [277, -125], [279, -59]] },
  { id: 'neon', name: 'Neón City', cup: 'estambre', theme: 'night', music: 'night', pts: [[272, 0], [276, 53], [199, 82], [170, 118], [166, 189], [113, 233], [42, 268], [-31, 197], [-97, 200], [-119, 135], [-155, 108], [-172, 71], [-235, 45], [-282, 0], [-269, -52], [-193, -79], [-151, -105], [-178, -201], [-124, -255], [-41, -264], [32, -205], [95, -197], [135, -153], [169, -117], [182, -75], [256, -49]] },
  { id: 'volcan', name: 'Volcán Rojo', cup: 'estambre', theme: 'volcano', music: 'volcano', pts: [[321, 0], [261, 50], [213, 87], [154, 107], [83, 94], [65, 135], [34, 216], [-42, 269], [-107, 220], [-162, 184], [-218, 151], [-255, 105], [-212, 41], [-234, 0], [-232, -45], [-220, -91], [-222, -154], [-172, -195], [-113, -232], [-27, -174], [21, -135], [88, -182], [148, -168], [231, -160], [236, -97], [319, -62]] },
  { id: 'castillo', name: 'Castillo Ocaso', cup: 'estambre', theme: 'twilight', music: 'night', pts: [[336, 0], [284, 55], [247, 102], [159, 110], [134, 152], [86, 178], [28, 182], [-31, 201], [-73, 150], [-108, 123], [-189, 131], [-325, 133], [-314, 61], [-334, 0], [-332, -64], [-241, -99], [-154, -107], [-130, -147], [-76, -156], [-31, -200], [30, -192], [73, -151], [103, -116], [211, -146], [297, -122], [297, -57]] },
  { id: 'arcoiris', name: 'Ruta Estelar', cup: 'arcoiris', theme: 'space', music: 'space', ramps: [{"u": 0.126, "glide": true}, {"u": 0.286, "glide": true}, {"u": 0.446}, {"u": 0.66}, {"u": 0.827}], gaps: [[0.138, 0.168], [0.298, 0.328]], pts: [[326, 0], [246, 47], [217, 89], [222, 154], [163, 185], [102, 211], [30, 194], [-38, 242], [-110, 227], [-160, 182], [-170, 118], [-156, 64], [-160, 31], [-225, 0], [-297, -57], [-300, -123], [-230, -160], [-198, -224], [-109, -225], [-38, -247], [27, -175], [58, -121], [107, -122], [190, -132], [263, -108], [316, -61]] }
];
// pistas espaciales nuevas en las primeras copas
TRACKS.push({ id: 'nebulosa', name: 'Nebulosa Rosa', cup: 'croqueta', theme: 'nebula', music: 'space', ramps: [{"u": 0.193, "glide": true}, {"u": 0.315, "glide": true}, {"u": 0.436}, {"u": 0.584}, {"u": 0.736}, {"u": 0.863}], gaps: [[0.205, 0.235], [0.327, 0.357]], pts: [[268, 0], [236, 49], [214, 97], [154, 120], [133, 180], [68, 198], [0, 150], [-48, 142], [-113, 153], [-187, 146], [-263, 119], [-318, 67], [-276, 0], [-313, -66], [-242, -110], [-140, -110], [-92, -125], [-39, -113], [0, -167], [81, -235], [149, -202], [184, -144], [255, -115], [252, -53]] });
TRACKS.push({ id: 'cometa', name: 'Cinturón de Cometas', cup: 'hueso', theme: 'galaxy', music: 'orbit', ramps: [{"u": 0.088, "glide": true}, {"u": 0.258, "glide": true}, {"u": 0.482}, {"u": 0.65}, {"u": 0.813}], gaps: [[0.1, 0.13], [0.27, 0.3]], pts: [[309, 0], [268, 52], [178, 73], [131, 91], [120, 137], [78, 161], [35, 227], [-36, 229], [-125, 258], [-166, 188], [-239, 165], [-243, 100], [-258, 50], [-213, 0], [-190, -37], [-216, -89], [-189, -131], [-162, -184], [-96, -197], [-35, -227], [29, -188], [67, -139], [134, -152], [235, -163], [277, -114], [310, -60]] });
// pista de lava con lluvia de meteoritos
TRACKS.push({ id: 'meteoro', name: 'Lluvia de Meteoros', cup: 'estambre', theme: 'inferno', music: 'volcano', meteors: true, ramps: [{"u": 0.191}, {"u": 0.366}, {"u": 0.527}, {"u": 0.657}, {"u": 0.825}], pts: [[303, 0], [229, 44], [211, 87], [188, 130], [126, 143], [98, 202], [29, 189], [-24, 158], [-70, 145], [-154, 175], [-212, 147], [-337, 139], [-323, 62], [-339, 0], [-234, -45], [-172, -71], [-161, -111], [-120, -136], [-77, -160], [-30, -194], [32, -205], [82, -169], [153, -174], [241, -167], [317, -130], [289, -56]] });
TRACKS.push({ id: 'orbital', name: 'Estación Orbital', cup: 'arcoiris', theme: 'orbit', music: 'orbit', ramps: [{"u":  0.189,  "glide":  true},  {"u":  0.361,  "glide":  true},  {"u":  0.524},  {"u":  0.654},  {"u":  0.818}], gaps: [[0.201, 0.231], [0.373, 0.403]], pts: [[315, 0], [236, 45], [214, 88], [186, 129], [126, 143], [100, 207], [30, 193], [-25, 159], [-72, 148], [-161, 182], [-220, 153], [-349, 143], [-336, 65], [-353, 0], [-239, -46], [-173, -71], [-165, -115], [-124, -140], [-78, -161], [-30, -195], [32, -207], [82, -170], [155, -176], [252, -175], [338, -139], [306, -59]] });
// Copa Galaxia: cuatro pistas nuevas
TRACKS.push({ id: 'dulce', name: 'Valle de Caramelo', cup: 'galaxia', theme: 'rainbow', music: 'rainbow', ramps: [{"u": 0.105}, {"u": 0.306}, {"u": 0.514}, {"u": 0.682}, {"u": 0.85}], pts: [[304, 0], [266, 56], [213, 96], [140, 110], [85, 115], [40, 117], [0, 176], [-81, 236], [-160, 216], [-248, 194], [-239, 108], [-280, 59], [-288, 0], [-186, -39], [-176, -79], [-143, -112], [-133, -180], [-72, -210], [0, -206], [57, -165], [133, -181], [202, -158], [276, -125], [266, -56]] });
TRACKS.push({ id: 'agujero', name: 'Agujero Negro', cup: 'galaxia', theme: 'void', music: 'space', ramps: [{"u": 0.165, "glide": true}, {"u": 0.316, "glide": true}, {"u": 0.438}, {"u": 0.596}, {"u": 0.798}, {"u": 0.919}], gaps: [[0.177, 0.207], [0.328, 0.358]], pts: [[333, 0], [291, 56], [208, 86], [146, 101], [141, 160], [88, 182], [35, 225], [-30, 196], [-103, 213], [-147, 167], [-202, 140], [-189, 78], [-201, 39], [-304, 0], [-352, -68], [-266, -109], [-216, -149], [-170, -193], [-90, -186], [-24, -156], [21, -138], [72, -149], [139, -158], [227, -158], [298, -122], [294, -57]] });
TRACKS.push({ id: 'aurora', name: 'Glaciar Aurora', cup: 'galaxia', theme: 'snow', music: 'snow', ramps: [{"u": 0.156}, {"u": 0.299}, {"u": 0.492}, {"u": 0.715}, {"u": 0.835}], pts: [[282, 0], [256, 54], [207, 93], [128, 100], [92, 125], [49, 143], [0, 167], [-77, 226], [-161, 218], [-258, 202], [-256, 116], [-283, 59], [-238, 0], [-189, -40], [-198, -89], [-175, -137], [-95, -129], [-57, -167], [0, -178], [75, -220], [132, -179], [217, -170], [257, -116], [248, -52]] });
TRACKS.push({ id: 'encantado', name: 'Bosque Encantado', cup: 'galaxia', theme: 'twilight', music: 'night', ramps: [{"u": 0.09}, {"u": 0.35}, {"u": 0.492}, {"u": 0.703}, {"u": 0.865}], pts: [[236, 0], [191, 37], [204, 84], [175, 121], [144, 163], [98, 202], [34, 217], [-42, 274], [-115, 238], [-186, 211], [-153, 106], [-161, 66], [-216, 42], [-224, 0], [-257, -50], [-252, -104], [-194, -134], [-173, -196], [-119, -245], [-32, -204], [28, -182], [74, -153], [162, -183], [207, -143], [277, -114], [257, -50]] });
// rampas turbo en las pistas clásicas
const BOOST_RAMPS = {parque: [0.121, 0.242, 0.395, 0.522, 0.615], playa: [0.085, 0.185, 0.275, 0.526, 0.616], cumbre: [0.117, 0.26, 0.394, 0.5, 0.674], mercado: [0.137, 0.329, 0.421, 0.56, 0.65], bosque: [0.112, 0.211, 0.313, 0.501, 0.674], muelle: [0.113, 0.205, 0.337, 0.429, 0.544], neon: [0.17, 0.333, 0.431, 0.61, 0.761], volcan: [0.081, 0.175, 0.326, 0.419, 0.51], castillo: [0.082, 0.258, 0.356, 0.466, 0.556]};
for (const t of TRACKS) if (BOOST_RAMPS[t.id]) t.ramps = BOOST_RAMPS[t.id].map(u => ({ u }));
// rampas turbo extra en las pistas espaciales (además de las de cometa)
const SPACE_RAMPS = {arcoiris: [0.468, 0.56, 0.651, 0.749], orbital: [0.095, 0.277, 0.529, 0.644]};
for (const t of TRACKS) if (SPACE_RAMPS[t.id]) t.ramps = [...t.ramps.filter(r => r.glide), ...SPACE_RAMPS[t.id].map(u => ({ u }))];
export const CUPS = [
  { id: 'croqueta', name: 'Copa Turbo', col: '#ff4f9a', stars: 0, prize: 'Kart Buggy Garra' },
  { id: 'hueso', name: 'Copa Nitro', col: '#3ab4ff', stars: 6, prize: 'Kart Bólido + Catrina' },
  { id: 'estambre', name: 'Copa Rayo', col: '#ffd23f', stars: 14, prize: 'Kart Lowrider + Yeti' },
  { id: 'arcoiris', name: 'Copa Leyenda', col: '#b388ff', stars: 22, prize: 'Nitro Dorado al inicio' },
  { id: 'galaxia', name: 'Copa Galaxia', col: '#22e1ff', stars: 30, prize: '1.000 monedas', coins: 1000 }
];
// 35 copas más (140 pistas) generadas con las mismas reglas de diseño
const THEME_THUMB = { park: 'parque', beach: 'playa', autumn: 'bosque', snow: 'cumbre', night: 'neon', twilight: 'castillo', rainbow: 'dulce', volcano: 'volcan', inferno: 'meteoro', space: 'arcoiris', orbit: 'orbital', nebula: 'nebulosa', galaxy: 'cometa', void: 'agujero' };
for (const t of EXTRA.tracks) TRACKS.push({ ...t, thumb: THEME_THUMB[t.theme] });
for (const c of EXTRA.cups) CUPS.push(c);
// ---- variedad en pistas de tierra: cañón para planear, camino paralelo o atajo ----
const SPACE_TH = ['space', 'nebula', 'galaxy', 'void', 'orbit', 'rainbow'];
const hashU = (str) => { let h = 2166136261; for (const ch of str) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); h ^= h >>> 13; h = Math.imul(h, 2246822507); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
for (const t of TRACKS) if (['park', 'autumn', 'beach', 'jungle', 'forest'].includes(t.theme) && hashU(t.id + 'atardecer') < 0.33) t.sunset = true;
for (const t of TRACKS) { if (SPACE_TH.includes(t.theme) || t.gaps) continue; const r = hashU(t.id + 'forma'); t.feature = r < 0.38 ? 'canon' : r < 0.76 ? 'doble' : 'atajo';
  if (t.feature === 'canon') { const a = 0.28 + hashU(t.id + 'g') * 0.4; const b = a + 0.034; t.gaps = [[a, b]]; t.ramps = (t.ramps || []).filter(r => r.u < a - 0.05 || r.u > b + 0.04); t.ramps.push({ u: a - 0.0075, glide: true }); t.ramps.sort((x, y) => x.u - y.u); } }
export const MAX_STARS = TRACKS.length * 3;
export const POINTS = [10, 8, 6, 5, 4, 3, 2, 1];
export const starsFor = (pos) => (pos === 1 ? 3 : pos <= 3 ? 2 : pos <= 5 ? 1 : 0);
// monedas que ganas: cada moneda recogida vale 10, más un premio por el puesto
export const pawsFor = (pos, coins) => coins * 10 + [150, 110, 80, 60, 45, 35, 25, 20][pos - 1];

// ---------- progreso guardado (un perfil por nombre de jugador) ----------
const OLD_KEY = 'racekarts.save.v1', PKEY = 'racekarts.profiles.v1', LAST = 'racekarts.last';
const ZERO_UP = () => ({ motor: 0, llantas: 0, turbo: 0, derrape: 0, peso: 0 });
const fresh = () => ({ name: '', stars: {}, cupsWon: {}, paws: 0, kartUps: {}, ownedChars: [], ownedKarts: ['classic'], kart: 'classic', char: 'voltio', settings: { music: 0.6, sfx: 0.8, quality: 'alta' }, seenNew: {} });
function readProfiles() { try { return JSON.parse(localStorage.getItem(PKEY) || '{}'); } catch { return {}; } }
function fix(s) {
  s = { ...fresh(), ...s };
  if (s.upgrades) { s.kartUps[s.kart || 'classic'] = { ...ZERO_UP(), ...s.upgrades }; delete s.upgrades; } // saves viejos: mejoras globales → carro actual
  if (!s.migHeroes) { s.migHeroes = 1; const old = (s.ownedChars || []).filter(id => !HERO_CHARS[id]); s.paws = (s.paws || 0) + old.reduce((a, id) => a + (OLD_PRICE[id] || 0), 0); s.ownedChars = (s.ownedChars || []).filter(id => HERO_CHARS[id]); }
  if (!HERO_CHARS[s.char]) s.char = 'voltio'; if (!KARTS.find(k => k.id === s.kart)) s.kart = 'classic';
  return s;
}
export const save = (() => { const ps = readProfiles(); const last = localStorage.getItem(LAST); if (last && ps[last]) return fix(ps[last]); try { const old = localStorage.getItem(OLD_KEY); if (old) return fix(JSON.parse(old)); } catch { /* nada */ } return fresh(); })();
export const profileNames = () => Object.keys(readProfiles());
export const hasProfile = () => !!save.name && !!readProfiles()[save.name];
export function loadProfile(name) {
  name = name.trim().slice(0, 16); const ps = readProfiles(); const key = Object.keys(ps).find(k => k.toLowerCase() === name.toLowerCase());
  let data; if (key) { data = fix(ps[key]); name = key; } else if (!Object.keys(ps).length && (save.paws || Object.keys(save.stars).length)) data = fix(save); else data = fresh();
  for (const k of Object.keys(save)) delete save[k]; Object.assign(save, data, { name }); persist(); try { localStorage.setItem(LAST, name); } catch { /* sin almacenamiento */ }
  return !!key;
}
export const hooks = { onPersist: null };
export function adoptProfile(name, data, pin) { const ps = readProfiles(); const local = ps[Object.keys(ps).find(k => k.toLowerCase() === name.toLowerCase())]; const pick = !data ? (local || (Object.keys(ps).length ? fresh() : save)) : (local && (local.updated || 0) > (data.updated || 0) ? local : data); const s = fix(pick); for (const k of Object.keys(save)) delete save[k]; Object.assign(save, s, { name, pin }); persist(); }
export function persist() { if (!save.name) return; save.updated = Date.now(); hooks.onPersist?.(); try { const ps = readProfiles(); ps[save.name] = save; localStorage.setItem(PKEY, JSON.stringify(ps)); localStorage.setItem(LAST, save.name); } catch { /* sin almacenamiento */ } }
export function deleteProfile() { try { const ps = readProfiles(); delete ps[save.name]; localStorage.setItem(PKEY, JSON.stringify(ps)); localStorage.removeItem(LAST); localStorage.removeItem(OLD_KEY); } catch { /* nada */ } }
export const totalStars = () => Object.values(save.stars).reduce((a, b) => a + b, 0);
export const cupUnlocked = (cup) => totalStars() >= CUPS.find(c => c.id === cup).stars;
export const trackUnlocked = (t) => cupUnlocked(t.cup);
export function isUnlocked(u) { if (!u) return false; if (u.cup) return !!save.cupsWon[u.cup]; if (u.stars) return totalStars() >= u.stars; return false; }
// un piloto o carro es tuyo si es gratis, si lo compraste, o si lo ganaste en una copa
export const charUnlocked = (id) => CHAR_PRICE[id] === 0 || save.ownedChars.includes(id) || isUnlocked(CHAR_UNLOCK[id]);
export const kartUnlocked = (k) => KART_PRICE[k.id] === 0 || save.ownedKarts.includes(k.id) || isUnlocked(k.unlock);
export function buyChar(id) { const c = CHAR_PRICE[id]; if (charUnlocked(id) || save.paws < c) return false; save.paws -= c; save.ownedChars.push(id); persist(); teleTrack('buy', { kind: 'piloto', id, price: c }); return true; }
export function buyKart(id) { const c = KART_PRICE[id]; const k = KARTS.find(x => x.id === id); if (kartUnlocked(k) || save.paws < c) return false; save.paws -= c; save.ownedKarts.push(id); persist(); teleTrack('buy', { kind: 'kart', id, price: c }); return true; }
export const upgradesFor = (kartId) => (save.kartUps[kartId] ||= ZERO_UP());

// Estadísticas finales (escala 1–5 aprox) de piloto + kart + mejoras
export function finalStats(charId, kartId, upgrades = upgradesFor(kartId)) {
  const c = CHARS[charId].st; const m = KARTS.find(k => k.id === kartId).mod;
  return { vel: c[0] + m.vel + upgrades.motor * 0.18, acc: c[1] + m.acc + upgrades.llantas * 0.12, man: c[2] + m.man, peso: c[3] + m.peso + upgrades.peso * 0.2, off: m.off + upgrades.llantas * 0.05, turbo: 1 + upgrades.turbo * 0.08, derrape: 1 + upgrades.derrape * 0.1 };
}

// ---------- nivel de piloto y pase de temporada ----------
export const xpNeed = (lv) => 100 + (lv - 1) * 30;
export function pilot() { let xp = save.xp || 0, lv = 1; while (xp >= xpNeed(lv)) { xp -= xpNeed(lv); lv++; } return { lv, cur: xp, need: xpNeed(lv), pct: xp / xpNeed(lv) }; }
export const SEASON = { id: 'T1', name: 'Temporada 1 · Fiebre Galáctica', ends: '2027-01-31', tiers: 30, perTier: 160 };
const ssn = () => { if (!save.season || save.season.id !== SEASON.id) save.season = { id: SEASON.id, xp: 0, claimed: [] }; return save.season; };
export const passTier = () => Math.min(SEASON.tiers, Math.floor(ssn().xp / SEASON.perTier));
export const passPct = () => passTier() >= SEASON.tiers ? 1 : (ssn().xp % SEASON.perTier) / SEASON.perTier;
const COIN_T = { 1: 60, 2: 80, 3: 100, 4: 120, 6: 150, 7: 120, 8: 180, 9: 150, 11: 200, 12: 220, 13: 180, 14: 250, 15: 300, 17: 250, 18: 280, 19: 300, 21: 320, 22: 350, 23: 300, 24: 400, 26: 400, 27: 450, 28: 500, 29: 600 };
export const PASS = Array.from({ length: SEASON.tiers }, (_, i) => { const t = i + 1; const paint = PAINTS.find(x => x.pass === t), rim = RIMS.find(x => x.pass === t), trail = TRAILS.find(x => x.pass === t);
  if (paint) return { t, kind: 'paint', id: paint.id, name: paint.name }; if (rim) return { t, kind: 'rim', id: rim.id, name: 'Rines ' + rim.name }; if (trail) return { t, kind: 'trail', id: trail.id, name: 'Estela ' + trail.name };
  if (t === 30) return { t, kind: 'char', id: 'ignea', name: 'Piloto Ígnea' }; return { t, kind: 'coins', n: COIN_T[t] || 100, name: (COIN_T[t] || 100) + ' monedas' }; });
export const passClaimable = () => PASS.filter(r => r.t <= passTier() && !ssn().claimed.includes(r.t)).length;
export function claimPass(t) { const r = PASS[t - 1]; const S2 = ssn(); if (!r || t > passTier() || S2.claimed.includes(t)) return null; S2.claimed.push(t); if (r.kind === 'coins') save.paws += r.n; if (r.kind === 'char' && !save.ownedChars.includes(r.id)) save.ownedChars.push(r.id); persist(); return r; }
export function addXP(n) { const b = pilot().lv, bt = passTier(); save.xp = (save.xp || 0) + n; ssn().xp += n; persist(); return { n, lvUp: pilot().lv > b ? pilot().lv : 0, tierUp: passTier() > bt ? passTier() : 0 }; }
export const xpForRace = (place, n, stars = 0) => Math.round(40 + Math.max(0, n - place) * 10 + stars * 15);
