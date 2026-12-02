// Servidor de Rush & Run: sirve el juego, guarda cuentas y récords en la nube y maneja las salas online.
import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { setupTele } from './tele-server.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const dist = path.join(__dirname, 'dist');
app.disable('x-powered-by');
app.use(express.json({ limit: '400kb' }));

// ---------- almacenamiento: Postgres si hay DATABASE_URL, si no un archivo JSON ----------
const keyOf = (name) => String(name || '').trim().toLowerCase().slice(0, 16);
const hashPin = (key, pin) => crypto.createHash('sha256').update('rk:' + key + ':' + pin).digest('hex');
let db;
async function initDb() {
  if (process.env.DATABASE_URL) {
    const { default: pg } = await import('pg');
    const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, ssl: /localhost|127\.0\.0\.1|\.railway\.internal/.test(process.env.DATABASE_URL) ? false : { rejectUnauthorized: false } });
    await pool.query(`CREATE TABLE IF NOT EXISTS players (key TEXT PRIMARY KEY, name TEXT NOT NULL, pin TEXT NOT NULL, data JSONB, updated TIMESTAMPTZ DEFAULT now());
      CREATE TABLE IF NOT EXISTS records (track TEXT NOT NULL, key TEXT NOT NULL, name TEXT NOT NULL, time REAL NOT NULL, ch TEXT, kart TEXT, updated TIMESTAMPTZ DEFAULT now(), PRIMARY KEY (track, key));`);
    db = {
      kind: 'postgres',
      getPlayer: async (key) => (await pool.query('SELECT name, pin, data FROM players WHERE key=$1', [key])).rows[0] || null,
      createPlayer: (key, name, pin) => pool.query('INSERT INTO players (key, name, pin) VALUES ($1,$2,$3)', [key, name, pin]),
      saveData: (key, data) => pool.query('UPDATE players SET data=$2, updated=now() WHERE key=$1', [key, data]),
      getRecord: async (track, key) => (await pool.query('SELECT time FROM records WHERE track=$1 AND key=$2', [track, key])).rows[0] || null,
      putRecord: (r) => pool.query(`INSERT INTO records (track, key, name, time, ch, kart) VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT (track, key) DO UPDATE SET name=$3, time=$4, ch=$5, kart=$6, updated=now()`, [r.track, r.key, r.name, r.time, r.ch, r.kart]),
      top: async (track, n) => (await pool.query('SELECT name, time, ch, kart FROM records WHERE track=$1 ORDER BY time ASC LIMIT $2', [track, n])).rows,
      bests: async () => (await pool.query('SELECT DISTINCT ON (track) track, name, time FROM records ORDER BY track, time ASC')).rows,
      list: async () => (await pool.query('SELECT name, data, updated FROM players ORDER BY updated DESC NULLS LAST')).rows.map(r => ({ name: r.name, data: r.data, updated: r.updated ? +new Date(r.updated) : null }))
    };
  } else {
    const dir = process.env.DATA_DIR || (fs.existsSync('/data') ? '/data' : path.join(__dirname, 'data'));
    fs.mkdirSync(dir, { recursive: true }); const file = path.join(dir, 'racekarts-db.json');
    let mem = { players: {}, records: {} }; try { mem = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { /* nuevo */ }
    let t = null; const flush = () => { clearTimeout(t); t = setTimeout(() => fs.writeFile(file, JSON.stringify(mem), () => {}), 500); };
    db = {
      kind: 'archivo ' + file,
      getPlayer: async (key) => mem.players[key] || null,
      createPlayer: async (key, name, pin) => { mem.players[key] = { name, pin, data: null, created: Date.now(), updated: Date.now() }; flush(); },
      saveData: async (key, data) => { mem.players[key].data = data; mem.players[key].updated = Date.now(); flush(); },
      getRecord: async (track, key) => mem.records[track]?.[key] || null,
      putRecord: async (r) => { (mem.records[r.track] ||= {})[r.key] = { name: r.name, time: r.time, ch: r.ch, kart: r.kart }; flush(); },
      top: async (track, n) => Object.values(mem.records[track] || {}).sort((a, b) => a.time - b.time).slice(0, n),
      bests: async () => Object.entries(mem.records).map(([track, m]) => { const b = Object.values(m).sort((a, c) => a.time - c.time)[0]; return b && { track, name: b.name, time: b.time }; }).filter(Boolean),
      list: async () => Object.values(mem.players).map(p => ({ name: p.name, data: p.data, updated: p.updated || null })).sort((a, b) => (b.updated || 0) - (a.updated || 0))
    };
  }
  console.log('Almacenamiento:', db.kind);
}
async function auth(req, res) {
  const key = keyOf(req.body?.name), pin = String(req.body?.pin || '');
  if (!key || !/^\d{4}$/.test(pin)) { res.status(400).json({ error: 'Nombre o clave inválidos' }); return null; }
  const p = await db.getPlayer(key); if (!p || p.pin !== hashPin(key, pin)) { res.status(401).json({ error: 'Clave incorrecta' }); return null; }
  return { key, p };
}
const wrap = (fn) => (req, res) => fn(req, res).catch((e) => { console.error(e); res.status(500).json({ error: 'Error del servidor' }); });

app.get('/health', (_req, res) => res.json({ ok: true, game: 'Rush & Run', storage: db?.kind }));
// entrar o crear cuenta con nombre + clave de 4 números
app.post('/api/login', wrap(async (req, res) => {
  const name = String(req.body?.name || '').trim().slice(0, 16), key = keyOf(name), pin = String(req.body?.pin || '');
  if (!key || !/^\d{4}$/.test(pin)) return res.status(400).json({ error: 'Escribe tu nombre y una clave de 4 números' });
  const p = await db.getPlayer(key);
  if (!p) { await db.createPlayer(key, name, hashPin(key, pin)); return res.json({ created: true, name, data: null }); }
  if (p.pin !== hashPin(key, pin)) return res.status(401).json({ error: 'Ese nombre ya existe y la clave no coincide' });
  res.json({ created: false, name: p.name, data: p.data });
}));
app.post('/api/save', wrap(async (req, res) => { const a = await auth(req, res); if (!a) return; const data = req.body.data; if (!data || typeof data !== 'object') return res.status(400).json({ error: 'Sin datos' }); await db.saveData(a.key, data); res.json({ ok: true }); }));
app.post('/api/record', wrap(async (req, res) => {
  const a = await auth(req, res); if (!a) return; const { track, time, ch, kart } = req.body;
  if (!/^[a-z0-9]{2,20}$/.test(track || '') || !(time > 40 && time < 3600)) return res.status(400).json({ error: 'Récord inválido' });
  const prev = await db.getRecord(track, a.key); if (!prev || time < prev.time) await db.putRecord({ track, key: a.key, name: a.p.name, time, ch: String(ch || '').slice(0, 16), kart: String(kart || '').slice(0, 16) });
  const top = await db.top(track, 100); res.json({ ok: true, rank: top.findIndex(r => r.name === a.p.name) + 1 });
}));
// mensajes para jugadores (felicitaciones): se muestran en el juego a quien coincida con el nombre
const MESSAGES = [
  { id: 'juana-1', to: /^juan/i, text: '¡Muy bien Juanita, sigue avanzando!' }
];
app.get('/api/msg', (req, res) => { const n = String(req.query.name || '').trim(); res.json(n ? MESSAGES.filter(m => m.to.test(n)).map(({ id, text }) => ({ id, text })) : []); });
app.get('/api/records/:track', wrap(async (req, res) => res.json(await db.top(String(req.params.track), 20))));
app.get('/api/bests', wrap(async (_req, res) => res.json(await db.bests())));

app.use(express.static(dist, { maxAge: '7d', index: false, setHeaders: (res, file) => { if (file.endsWith('.html') || file.endsWith('sw.js') || file.endsWith('.webmanifest')) res.setHeader('Cache-Control', 'no-cache'); if (file.endsWith('.webmanifest')) res.setHeader('Content-Type', 'application/manifest+json'); } }));
app.get('/api/estado', (_req, res) => res.json({ guardado: process.env.DATABASE_URL ? 'base de datos Postgres (permanente)' : fs.existsSync('/data') ? 'volumen /data (permanente)' : 'archivo dentro del servidor (se borra en cada actualización)' }));
setupTele(app, { listPlayers: () => db.list() });
app.get('*', (_req, res) => { res.setHeader('Cache-Control', 'no-cache'); res.sendFile(path.join(dist, 'index.html')); });

// ---------- salas online ----------
const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 64 * 1024 });
const rooms = new Map(); let nextId = 1;
const code4 = () => { const L = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; let c; do { c = Array.from({ length: 4 }, () => L[Math.floor(Math.random() * L.length)]).join(''); } while (rooms.has(c)); return c; };
const send = (ws, m) => { if (ws.readyState === 1) ws.send(JSON.stringify(m)); };
const cast = (room, m, except) => { const s = JSON.stringify(m); for (const c of room.clients) if (c !== except && c.readyState === 1) c.send(s); };
const roster = (room) => ({ t: 'players', code: room.code, host: room.host, state: room.state, track: room.track, players: room.clients.map(c => c.info) });
function leave(ws) {
  const room = ws.room; if (!room) return; room.clients = room.clients.filter(c => c !== ws); ws.room = null;
  if (!room.clients.length) { rooms.delete(room.code); return; }
  if (room.host === ws.info.id) room.host = room.clients[0].info.id;
  cast(room, { t: 'left', id: ws.info.id }); cast(room, roster(room)); checkGo(room);
}
function checkGo(room) { if (room.state === 'loading' && room.clients.every(c => c.loaded)) { room.state = 'racing'; cast(room, { t: 'go' }); } }
wss.on('connection', (ws) => {
  ws.info = { id: nextId++, name: 'Piloto', char: 'kiara', kart: 'classic', paint: 'orig', rim: 'cromo' }; ws.alive = true;
  ws.on('pong', () => { ws.alive = true; });
  ws.on('message', (buf) => {
    let m; try { m = JSON.parse(buf); } catch { return; } const room = ws.room;
    if (m.t === 'hello' || m.t === 'create' || m.t === 'join') { const i = m.info || {}; Object.assign(ws.info, { name: String(i.name || 'Piloto').slice(0, 16), char: String(i.char || 'kiara').slice(0, 16), kart: String(i.kart || 'classic').slice(0, 16), paint: String(i.paint || 'orig').slice(0, 16), rim: String(i.rim || 'cromo').slice(0, 16) }); if (room) cast(room, roster(room)); }
    if (m.t === 'create') { leave(ws); const r = { code: code4(), clients: [ws], host: ws.info.id, state: 'lobby', track: null }; rooms.set(r.code, r); ws.room = r; send(ws, { t: 'joined', you: ws.info.id }); send(ws, roster(r)); }
    else if (m.t === 'join') {
      const r = rooms.get(String(m.code || '').toUpperCase()); if (!r) return send(ws, { t: 'error', text: 'No existe una sala con ese código' });
      if (r.state !== 'lobby') return send(ws, { t: 'error', text: 'Esa sala ya está en carrera, espera a que termine' }); if (r.clients.length >= 8) return send(ws, { t: 'error', text: 'La sala está llena (8 pilotos)' });
      leave(ws); r.clients.push(ws); ws.room = r; send(ws, { t: 'joined', you: ws.info.id }); cast(r, roster(r));
    } else if (!room) return;
    else if (m.t === 'leave') leave(ws);
    else if (m.t === 'start' && room.host === ws.info.id && room.state === 'lobby' && room.clients.length >= 1) { room.state = 'loading'; room.track = String(m.track || 'parque'); room.clients.forEach(c => { c.loaded = false; }); cast(room, { t: 'start', track: room.track, grid: room.clients.map(c => c.info.id).sort(() => Math.random() - 0.5) }); cast(room, roster(room)); setTimeout(() => { if (room.state === 'loading') { room.clients.forEach(c => { c.loaded = true; }); checkGo(room); } }, 25000); }
    else if (m.t === 'loaded') { ws.loaded = true; checkGo(room); }
    else if (m.t === 's' || m.t === 'ev') cast(room, { ...m, id: ws.info.id }, ws);
    else if (m.t === 'fin') { ws.finTime = m.time; cast(room, { t: 'fin', id: ws.info.id, time: m.time }); }
    else if (m.t === 'lobby' && room.host === ws.info.id) { room.state = 'lobby'; cast(room, { t: 'lobby' }); cast(room, roster(room)); }
  });
  ws.on('close', () => leave(ws));
});
setInterval(() => { for (const ws of wss.clients) { if (!ws.alive) { ws.terminate(); continue; } ws.alive = false; ws.ping(); } }, 20000);

const port = process.env.PORT || 3000;
initDb().catch((e) => { console.error('No se pudo abrir la base de datos, uso memoria:', e.message); process.env.DATABASE_URL = ''; return initDb(); }).then(() => server.listen(port, () => console.log(`Rush & Run corriendo en el puerto ${port}`)));
