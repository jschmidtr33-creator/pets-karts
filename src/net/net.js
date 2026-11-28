// Conexión con el servidor: cuenta en la nube, récords mundiales y salas online.
const json = async (url, body) => { const r = await fetch(url, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : undefined); const d = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new Error(d.error || 'Error de conexión'), { status: r.status }); return d; };
export const cloud = {
  login: (name, pin) => json('./api/login', { name, pin }),
  save: (name, pin, data) => json('./api/save', { name, pin, data }),
  record: (name, pin, rec) => json('./api/record', { name, pin, ...rec }),
  top: (track) => json('./api/records/' + track),
  bests: () => json('./api/bests'),
  msgs: (name) => json('./api/msg?name=' + encodeURIComponent(name))
};

// Cliente de salas online (WebSocket)
export class Online {
  constructor() { this.ws = null; this.handlers = {}; this.you = null; this.room = null; this.queue = []; }
  on(t, fn) { this.handlers[t] = fn; }
  connect() {
    if (this.ws && this.ws.readyState <= 1) return Promise.resolve();
    return new Promise((res, rej) => {
      const ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws'); this.ws = ws;
      const to = setTimeout(() => { rej(new Error('No se pudo conectar')); ws.close(); }, 8000);
      ws.onopen = () => { clearTimeout(to); for (const m of this.queue) ws.send(JSON.stringify(m)); this.queue = []; res(); };
      ws.onerror = () => { clearTimeout(to); rej(new Error('No se pudo conectar')); };
      ws.onclose = () => { this.room = null; this.handlers.close?.(); };
      ws.onmessage = (e) => { let m; try { m = JSON.parse(e.data); } catch { return; } if (m.t === 'joined') this.you = m.you; if (m.t === 'players') this.room = m; this.handlers[m.t]?.(m); this.handlers.any?.(m); };
    });
  }
  send(m) { if (this.ws?.readyState === 1) this.ws.send(JSON.stringify(m)); else this.queue.push(m); }
  leave() { this.send({ t: 'leave' }); this.room = null; }
  get connected() { return this.ws?.readyState === 1; }
}
