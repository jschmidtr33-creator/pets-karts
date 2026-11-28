// Retos diarios y semanales, logros y premio diario. Todo se guarda en el perfil del jugador.
import { save, persist, TRACKS, CUPS, CHARS, CHAR_ORDER, KARTS, CHAR_PRICE, charUnlocked, kartUnlocked, trackUnlocked, totalStars, MAX_STARS } from './data.js';

const pad = (n) => String(n).padStart(2, '0');
const dayKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const weekKey = (d = new Date()) => { const m = new Date(d); m.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return dayKey(m); };
const seeded = (str) => { let h = 2166136261; for (const c of str) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 10000) / 10000; }; };
const pick = (arr, n, rand) => { const a = [...arr]; const out = []; while (out.length < n && a.length) out.push(a.splice(Math.floor(rand() * a.length), 1)[0]); return out; };

// métrica → cómo suma una carrera
const METRIC = {
  races: (r) => 1, wins: (r) => (r.place === 1 ? 1 : 0), podiums: (r) => (r.place <= 3 ? 1 : 0), top5: (r) => (r.place <= 5 ? 1 : 0),
  coins: (r) => r.stats.coins, tricks: (r) => r.stats.tricks, turbos: (r) => r.stats.turbos, items: (r) => r.stats.items, boxes: (r) => r.stats.boxes,
  clean: (r) => (r.stats.hits === 0 ? 1 : 0), trackwin: (r, c) => (r.place === 1 && r.track === c.track ? 1 : 0), cups: () => 0
};

const DAILY_POOL = [
  { m: 'wins', n: 1, text: 'Gana 1 carrera', pay: 80 },
  { m: 'podiums', n: 2, text: 'Termina en el podio 2 veces', pay: 60 },
  { m: 'races', n: 3, text: 'Corre 3 carreras', pay: 50 },
  { m: 'coins', n: 25, text: 'Recoge 25 monedas en la pista', pay: 60 },
  { m: 'tricks', n: 5, text: 'Haz 5 trucos en el aire', pay: 60 },
  { m: 'turbos', n: 10, text: 'Haz 10 mini-turbos derrapando', pay: 60 },
  { m: 'items', n: 8, text: 'Usa 8 premios', pay: 50 },
  { m: 'boxes', n: 12, text: 'Abre 12 cajas de premio', pay: 50 },
  { m: 'clean', n: 1, text: 'Termina una carrera sin que te golpeen', pay: 100 },
  { m: 'top5', n: 3, text: 'Termina 3 veces entre los 5 primeros', pay: 50 },
  { m: 'trackwin', n: 1, text: 'Gana en {pista}', pay: 120 }
];
const WEEKLY_POOL = [
  { m: 'wins', n: 5, text: 'Gana 5 carreras', pay: 300 },
  { m: 'races', n: 15, text: 'Corre 15 carreras', pay: 250 },
  { m: 'coins', n: 150, text: 'Recoge 150 monedas en la pista', pay: 300 },
  { m: 'tricks', n: 30, text: 'Haz 30 trucos en el aire', pay: 250 },
  { m: 'turbos', n: 60, text: 'Haz 60 mini-turbos', pay: 250 },
  { m: 'cups', n: 1, text: 'Gana una copa (podio en el Modo Aventura)', pay: 400 },
  { m: 'clean', n: 3, text: 'Termina 3 carreras sin que te golpeen', pay: 350 }
];

export const ACHIEVEMENTS = [
  { id: 'r1', text: 'Primera carrera', desc: 'Termina tu primera carrera', pay: 50, ok: (L) => L.races >= 1 },
  { id: 'w1', text: 'Primera victoria', desc: 'Gana una carrera', pay: 100, ok: (L) => L.wins >= 1 },
  { id: 'w10', text: 'Piloto veloz', desc: 'Gana 10 carreras', pay: 300, ok: (L) => L.wins >= 10 },
  { id: 'w50', text: 'Leyenda de la pista', desc: 'Gana 50 carreras', pay: 1000, ok: (L) => L.wins >= 50 },
  { id: 'r50', text: 'Kilómetros encima', desc: 'Corre 50 carreras', pay: 400, ok: (L) => L.races >= 50 },
  { id: 'c100', text: 'Bolsillos llenos', desc: 'Recoge 100 monedas en la pista', pay: 100, ok: (L) => L.coins >= 100 },
  { id: 'c1000', text: 'Millonario', desc: 'Recoge 1.000 monedas en la pista', pay: 500, ok: (L) => L.coins >= 1000 },
  { id: 't50', text: 'Acróbata', desc: 'Haz 50 trucos en el aire', pay: 250, ok: (L) => L.tricks >= 50 },
  { id: 'd200', text: 'Rey del derrape', desc: 'Haz 200 mini-turbos', pay: 300, ok: (L) => L.turbos >= 200 },
  { id: 'clean', text: 'Intocable', desc: 'Gana una carrera sin que te golpeen', pay: 200, ok: (L) => L.cleanWins >= 1 },
  { id: 'star3', text: 'Perfección', desc: 'Consigue 3 estrellas en una pista', pay: 100, ok: () => Object.values(save.stars).some(s => s >= 3) },
  { id: 'stars', text: 'Coleccionista de estrellas', desc: 'Consigue todas las estrellas', pay: 1500, ok: () => totalStars() >= MAX_STARS },
  { id: 'cup1', text: 'Campeón', desc: 'Gana tu primera copa', pay: 300, ok: () => Object.keys(save.cupsWon).length >= 1 },
  { id: 'cupAll', text: 'Gran campeón', desc: 'Gana todas las copas', pay: 1500, ok: () => CUPS.every(c => save.cupsWon[c.id]) },
  { id: 'buyC', text: 'Nuevo fichaje', desc: 'Compra tu primer piloto', pay: 80, ok: () => save.ownedChars.length >= 1 },
  { id: 'all5', text: 'Equipo completo', desc: 'Ten 10 pilotos', pay: 300, ok: () => CHAR_ORDER.filter(charUnlocked).length >= 10 },
  { id: 'allC', text: 'Todos a bordo', desc: 'Ten todos los pilotos', pay: 1500, ok: () => CHAR_ORDER.every(charUnlocked) },
  { id: 'buyK', text: 'Carro nuevo', desc: 'Compra tu primer carro', pay: 80, ok: () => save.ownedKarts.length >= 2 },
  { id: 'allK', text: 'Garaje lleno', desc: 'Ten todos los carros', pay: 1000, ok: () => KARTS.every(kartUnlocked) },
  { id: 'max', text: 'A fondo', desc: 'Lleva una mejora al nivel máximo', pay: 200, ok: () => Object.values(save.kartUps).some(u => Object.values(u).some(v => v >= 5)) },
  { id: 'style', text: 'Con estilo', desc: 'Compra una pintura, rines o estela', pay: 60, ok: () => { const o = save.custom?.owned; return !!o && (o.paint.length + o.rim.length + o.trail.length) >= 1; } },
  { id: 'tt', text: 'Contra el reloj', desc: 'Marca un récord en Contrarreloj', pay: 60, ok: () => Object.keys(save.records || {}).length >= 1 },
  { id: 'ttAll', text: 'Dueño del cronómetro', desc: 'Marca récord en todas las pistas', pay: 800, ok: () => TRACKS.every(t => (save.records || {})[t.id]) },
  { id: 'streak7', text: 'Fiel a la pista', desc: 'Entra 7 días seguidos', pay: 500, ok: () => (save.streak?.n || 0) >= 7 }
];

export const DAILY_GIFT = [50, 75, 100, 125, 150, 200, 300];

function ensure() {
  save.life ||= { races: 0, wins: 0, podiums: 0, coins: 0, tricks: 0, turbos: 0, items: 0, boxes: 0, cleanWins: 0 };
  save.ach ||= {};
  const today = dayKey(), wk = weekKey();
  if (!save.daily || save.daily.day !== today) {
    const rand = seeded(today + save.name); const open = TRACKS.filter(trackUnlocked);
    save.daily = { day: today, list: pick(DAILY_POOL, 3, rand).map(c => ({ ...c, track: c.m === 'trackwin' ? open[Math.floor(rand() * open.length)].id : undefined, p: 0, claimed: false })) };
  }
  if (!save.weekly || save.weekly.week !== wk) save.weekly = { week: wk, list: pick(WEEKLY_POOL, 3, seeded(wk + save.name)).map(c => ({ ...c, p: 0, claimed: false })) };
}
export const challengeText = (c) => c.text.replace('{pista}', TRACKS.find(t => t.id === c.track)?.name || '');
export function lists() { ensure(); return { daily: save.daily.list, weekly: save.weekly.list }; }
const done = (c) => c.p >= c.n;
export function pendingCount() { ensure(); return [...save.daily.list, ...save.weekly.list].filter(c => done(c) && !c.claimed).length + ACHIEVEMENTS.filter(a => save.ach[a.id] === 'ready').length + (giftReady() ? 1 : 0); }

// llamar al terminar una carrera. Devuelve los textos de lo que se completó para avisar.
export function recordRace(r) {
  ensure(); const L = save.life; const news = [];
  L.races++; if (r.place === 1) L.wins++; if (r.place <= 3) L.podiums++;
  for (const k of ['coins', 'tricks', 'turbos', 'items', 'boxes']) L[k] += r.stats[k] || 0;
  if (r.place === 1 && r.stats.hits === 0) L.cleanWins++;
  for (const c of [...save.daily.list, ...save.weekly.list]) { if (done(c)) continue; c.p = Math.min(c.n, c.p + METRIC[c.m](r, c)); if (done(c)) news.push('Reto completado: ' + challengeText(c)); }
  news.push(...checkAchievements()); persist(); return news;
}
export function recordCup() { ensure(); const news = []; for (const c of save.weekly.list) if (c.m === 'cups' && !done(c)) { c.p++; news.push('Reto completado: ' + c.text); } news.push(...checkAchievements()); persist(); return news; }
export function checkAchievements() { ensure(); const news = []; for (const a of ACHIEVEMENTS) if (!save.ach[a.id] && a.ok(save.life)) { save.ach[a.id] = 'ready'; news.push('Logro: ' + a.text); } if (news.length) persist(); return news; }
export function claimChallenge(kind, i) { ensure(); const c = (kind === 'w' ? save.weekly : save.daily).list[i]; if (!c || !done(c) || c.claimed) return 0; c.claimed = true; save.paws += c.pay; persist(); return c.pay; }
export function claimAchievement(id) { const a = ACHIEVEMENTS.find(x => x.id === id); if (!a || save.ach[id] !== 'ready') return 0; save.ach[id] = 'claimed'; save.paws += a.pay; persist(); return a.pay; }

// premio diario con racha
export function giftReady() { return (save.streak?.last || '') !== dayKey(); }
export function giftPreview() { const s = save.streak || { n: 0, last: '' }; const y = new Date(); y.setDate(y.getDate() - 1); const n = s.last === dayKey(y) ? s.n + 1 : 1; return { n, pay: DAILY_GIFT[(n - 1) % 7] }; }
export function claimGift() { if (!giftReady()) return 0; const { n, pay } = giftPreview(); save.streak = { n, last: dayKey() }; save.paws += pay; checkAchievements(); persist(); return pay; }
