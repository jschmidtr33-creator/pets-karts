// Estadísticas anónimas, reportes de probadores y panel privado (/admin?k=CLAVE).
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';

export function setupTele(app, opts = {}) {
  const dir = process.env.DATA_DIR || (fs.existsSync('/data') ? '/data' : path.join(process.cwd(), 'data'));
  fs.mkdirSync(dir, { recursive: true });
  const evFile = path.join(dir, 'telemetria.jsonl'), repFile = path.join(dir, 'reportes.jsonl');
  const load = (f) => { try { return fs.readFileSync(f, 'utf8').split('\n').filter(Boolean).map(l => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean); } catch { return []; } };
  let events = load(evFile).slice(-200000); const reports = load(repFile);
  const evOut = fs.createWriteStream(evFile, { flags: 'a' }), repOut = fs.createWriteStream(repFile, { flags: 'a' });
  const clip = (v, n = 60) => typeof v === 'string' ? v.slice(0, n) : typeof v === 'number' && isFinite(v) ? Math.round(v * 100) / 100 : typeof v === 'boolean' ? v : v == null ? null : undefined;
  const clean = (o, keys) => { const r = {}; for (const k of keys) { const v = clip(o[k], k === 'gpu' ? 80 : 60); if (v !== undefined) r[k] = v; } return r; };
  const KEYS = ['type', 'tname', 'at', 'dev', 'w', 'h', 'dpr', 'mem', 'cores', 'gpu', 'dur', 'track', 'cup', 'mode', 'place', 'n', 'secs', 'char', 'kart', 'fps', 'slow', 'quality', 'kind', 'id', 'price', 'stars', 'mission', 'gems'];
  const TYPES = new Set(['session', 'ping', 'race', 'quit', 'buy', 'mission', 'adv']);
  const rate = new Map(); setInterval(() => rate.clear(), 60000);
  const ip = (req) => String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();

  app.post('/api/ev', (req, res) => {
    const b = req.body || {}; const pid = clip(b.pid, 16), sid = clip(b.sid, 12); if (!pid || !sid || !Array.isArray(b.ev)) return res.status(400).end();
    const n = (rate.get(ip(req)) || 0) + b.ev.length; rate.set(ip(req), n); if (n > 300) return res.status(429).end();
    const now = Date.now();
    for (const e of b.ev.slice(0, 50)) { if (!e || !TYPES.has(e.type)) continue; const r = { ...clean(e, KEYS), pid, sid, ts: now }; events.push(r); evOut.write(JSON.stringify(r) + '\n'); }
    if (events.length > 220000) events = events.slice(-200000);
    res.status(204).end();
  });
  app.post('/api/report', (req, res) => {
    const b = req.body || {}; const text = String(b.text || '').trim().slice(0, 1500); if (text.length < 3) return res.status(400).json({ error: 'Vacío' });
    const n = (rate.get('r' + ip(req)) || 0) + 1; rate.set('r' + ip(req), n); if (n > 6) return res.status(429).json({ error: 'Espera un momento' });
    const r = { ts: Date.now(), text, ...clean(b, ['pid', 'name', 'dev', 'gpu', 'w', 'h', 'mem', 'view', 'track', 'trackName', 'char', 'kart', 'fps', 'quality']) };
    reports.push(r); repOut.write(JSON.stringify(r) + '\n'); res.json({ ok: true });
  });

  const okKey = (k) => { const K = process.env.ADMIN_KEY || ''; if (!K || !k) return false; const a = Buffer.from(String(k)), b = Buffer.from(K); return a.length === b.length && crypto.timingSafeEqual(a, b); };
  app.get('/admin/export', (req, res) => { if (!okKey(req.query.k)) return res.status(403).send('Clave incorrecta'); res.json({ events, reports }); });
  app.get('/admin', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store'); res.setHeader('X-Robots-Tag', 'noindex');
    if (!process.env.ADMIN_KEY) return res.send(page('Panel desactivado', '<p>Para activarlo agrega la variable <b>ADMIN_KEY</b> en Railway (Variables) y vuelve a abrir esta página con <code>/admin?k=TU_CLAVE</code>.</p>'));
    if (!okKey(req.query.k)) return res.status(403).send(page('Clave incorrecta', '<form><input name="k" type="password" placeholder="Clave" autofocus> <button>Entrar</button></form>'));
    let players = []; try { players = opts.listPlayers ? await opts.listPlayers() : []; } catch (_) { players = []; }
    res.send(page('Rush & Run · Panel', dashboard(events, reports, String(req.query.k), players)));
  });
}

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const avg = (a) => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;
const f1 = (v, d = 1) => v == null ? '—' : (+v).toFixed(d);
const pct = (a, b) => b ? Math.round(a / b * 100) + '%' : '—';
function table(head, rows) { return `<table><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr>${rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('') || `<tr><td colspan="${head.length}" class="mut">Sin datos todavía</td></tr>`}</table>`; }

function dashboard(E, R, k, PL = []) {
  const day = (ts) => new Date(ts - 5 * 3600e3).toISOString().slice(0, 10); // hora de Colombia
  const pids = new Set(E.map(e => e.pid)), sids = new Set(E.map(e => e.sid));
  const durBySid = {}; for (const e of E) if (e.type === 'ping') durBySid[e.sid] = Math.max(durBySid[e.sid] || 0, e.dur || 0);
  const devBySid = {}; for (const e of E) if (e.type === 'session') devBySid[e.sid] = e.dev || 'Otro';
  const races = E.filter(e => e.type === 'race'), quits = E.filter(e => e.type === 'quit'), buys = E.filter(e => e.type === 'buy'), mis = E.filter(e => e.type === 'mission');
  // actividad diaria
  const days = {}; for (const e of E) { const d = day(e.ts); (days[d] ||= { p: new Set(), r: 0 }).p.add(e.pid); if (e.type === 'race') days[d].r++; }
  const dayRows = Object.keys(days).sort().reverse().slice(0, 14).map(d => [d, days[d].p.size, days[d].r]);
  // pistas
  const T = {}; for (const e of races) { const t = T[e.track] ||= { r: 0, q: 0, pl: [], s: [], f: [], n: [] }; if (e.tname) t.name = e.tname; t.r++; t.pl.push(e.place); t.s.push(e.secs); if (e.fps) t.f.push(e.fps); if (e.n) t.n.push(e.n); }
  for (const e of quits) if (e.track) { const t = T[e.track] ||= { r: 0, q: 0, pl: [], s: [], f: [], n: [] }; if (e.tname) t.name = e.tname; t.q++; }
  const trackRows = Object.entries(T).map(([id, t]) => ({ id, ...t, ab: t.q / Math.max(1, t.r + t.q) })).sort((a, b) => b.ab - a.ab || b.r - a.r).slice(0, 40)
    .map(t => [esc(t.name || t.id), t.r, t.q, `<b class="${t.ab > 0.35 ? 'bad' : t.ab > 0.15 ? 'warn' : ''}">${pct(t.q, t.r + t.q)}</b>`, f1(avg(t.pl)) + ' / ' + f1(avg(t.n), 0), f1(avg(t.s), 0) + ' s', f1(avg(t.f), 0)]);
  // dispositivos
  const D = {}; for (const [sid, dev] of Object.entries(devBySid)) (D[dev] ||= { s: 0, f: [], slow: 0, r: 0, dur: [] }).s++;
  for (const e of races) { const dv = D[devBySid[e.sid]]; if (!dv) continue; dv.r++; if (e.fps) dv.f.push(e.fps); if ((e.slow || 0) >= 3) dv.slow++; }
  for (const [sid, d] of Object.entries(durBySid)) { const dv = D[devBySid[sid]]; if (dv) dv.dur.push(d); }
  const devRows = Object.entries(D).sort((a, b) => b[1].s - a[1].s).slice(0, 30).map(([dev, d]) => { const fa = avg(d.f); return [esc(dev), d.s, d.r, `<b class="${fa != null && fa < 30 ? 'bad' : fa != null && fa < 45 ? 'warn' : ''}">${f1(fa, 0)}</b>`, pct(d.slow, d.r), f1(avg(d.dur) / 60) + ' min']; });
  // compras
  const B = {}; for (const e of buys) { const b = B[e.kind + ' · ' + e.id] ||= { n: 0, c: 0 }; b.n++; b.c += e.price || 0; }
  const buyRows = Object.entries(B).sort((a, b) => b[1].n - a[1].n).slice(0, 40).map(([id, b]) => [esc(id), b.n, b.c]);
  // pilotos y karts usados
  const C = {}, K = {}; for (const e of races) { if (e.char) C[e.char] = (C[e.char] || 0) + 1; if (e.kart) K[e.kart] = (K[e.kart] || 0) + 1; }
  const top = (o) => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([a, b]) => `${esc(a)} <span class="mut">${b}</span>`).join(' · ') || '<span class="mut">Sin datos</span>';
  // misiones
  const M = {}; for (const e of mis) { const m = M[e.id] ||= { n: 0, s: [] }; m.n++; m.s.push(e.stars || 0); }
  const misRows = Object.entries(M).map(([id, m]) => ({ id, n: m.n, s: avg(m.s) })).sort((a, b) => a.s - b.s).slice(0, 25).map(m => [esc(m.id), m.n, `<b class="${m.s < 1 ? 'bad' : m.s < 2 ? 'warn' : ''}">${f1(m.s)}</b>`]);
  // reportes
  const repHtml = R.slice().reverse().slice(0, 150).map(r => `<div class="rep"><div class="mut">${new Date(r.ts).toLocaleString('es-CO', { timeZone: 'America/Bogota' })} · ${esc(r.name || 'anónimo')} · ${esc(r.dev)} · ${esc(r.trackName || r.view)} · ${r.fps ? esc(r.fps) + ' fps' : ''} · ${esc(r.quality || '')}</div><div>${esc(r.text)}</div></div>`).join('') || '<p class="mut">Todavía no hay reportes.</p>';
  const sessDur = avg(Object.values(durBySid));
  return `<h1>Rush &amp; Run · Panel de pruebas</h1><p class="mut">Datos anónimos. Actualiza la página para ver lo último. <a href="/admin/export?k=${encodeURIComponent(k)}">Descargar todo (JSON)</a></p>
  <div class="cards"><div class="card"><b>${pids.size}</b>jugadores</div><div class="card"><b>${sids.size}</b>sesiones</div><div class="card"><b>${f1(sessDur / 60)}</b>min por sesión</div><div class="card"><b>${races.length}</b>carreras terminadas</div><div class="card"><b>${pct(quits.length, races.length + quits.length)}</b>abandonos</div><div class="card"><b>${R.length}</b>reportes</div></div>
  <h2>👤 Jugadores registrados (${PL.length})</h2>${table(['Nombre', 'Última vez', 'Nivel', 'Monedas', 'Estrellas', 'Piloto', 'Aventura'], PL.map(p => { const d = p.data || {}; const st = Object.values(d.stars || {}).reduce((a, b) => a + (+b || 0), 0); let lvl = 1, x = d.xp || 0; while (x >= 100 + (lvl - 1) * 30) { x -= 100 + (lvl - 1) * 30; lvl++; } return [`<b>${esc(p.name)}</b>`, p.updated ? new Date(p.updated).toLocaleString('es-CO', { timeZone: 'America/Bogota' }) : '<span class="mut">antes del registro de fechas</span>', lvl, d.paws ?? '—', st, esc(d.char || '—'), d.adv ? Object.entries(d.adv).map(([w, v]) => w + ':' + '⭐'.repeat(v)).join(' ') : '—']; }))}
  <h2>🐞 Reportes de jugadores</h2>${repHtml}
  <h2>📅 Actividad (últimos 14 días)</h2>${table(['Día', 'Jugadores', 'Carreras'], dayRows)}
  <h2>🏁 Pistas (ordenadas por abandono)</h2>${table(['Pista', 'Terminadas', 'Abandonadas', 'Abandono', 'Lugar prom. / corredores', 'Duración', 'FPS'], trackRows)}
  <h2>📱 Dispositivos</h2>${table(['Dispositivo', 'Sesiones', 'Carreras', 'FPS prom.', 'Modo ahorro fuerte', 'Tiempo jugado'], devRows)}
  <h2>🎯 Misiones (las más difíciles primero)</h2>${table(['Misión', 'Jugadas', 'Estrellas prom.'], misRows)}
  <h2>🛒 Compras</h2>${table(['Artículo', 'Veces', 'Monedas gastadas'], buyRows)}
  <h2>⭐ Lo más usado en carrera</h2><p><b>Pilotos:</b> ${top(C)}</p><p><b>Karts:</b> ${top(K)}</p>`;
}
function page(title, body) {
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${esc(title)}</title><style>
  body{font:15px/1.45 system-ui,-apple-system,Segoe UI,sans-serif;background:#120a2e;color:#f3f0ff;margin:0;padding:20px;max-width:1100px;margin:auto}h1{color:#ffb81c;margin:.2em 0}h2{margin:1.6em 0 .5em;color:#9be7ff;font-size:19px}
  a{color:#9be7ff}.mut{color:#9a93bf;font-size:13px}.cards{display:flex;flex-wrap:wrap;gap:10px;margin:14px 0}.card{background:#21154a;border-radius:14px;padding:12px 16px;min-width:120px;color:#cfc8ef}.card b{display:block;font-size:26px;color:#fff}
  table{border-collapse:collapse;width:100%;background:#1b1140;border-radius:12px;overflow:hidden}th,td{padding:7px 10px;text-align:left;border-bottom:1px solid #2e2160}th{background:#2a1b5e;font-size:13px;color:#cfc8ef}
  .bad{color:#ff6b6b}.warn{color:#ffb81c}.rep{background:#1b1140;border-radius:12px;padding:10px 14px;margin:8px 0}input,button{font:inherit;padding:8px 12px;border-radius:10px;border:0}button{background:#ffb81c;font-weight:700}code{background:#2a1b5e;padding:2px 6px;border-radius:6px}
  @media(max-width:640px){body{padding:12px}td,th{padding:6px;font-size:12.5px}}</style></head><body>${body}</body></html>`;
}
