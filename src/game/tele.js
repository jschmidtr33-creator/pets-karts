// Estadísticas anónimas de juego y reportes de los probadores.
// Sin datos personales: un identificador aleatorio por navegador, el tipo de dispositivo y lo que pasa en el juego.
const PID_KEY = 'rr.pid';
let pid = ''; try { pid = localStorage.getItem(PID_KEY) || ''; if (!pid) { pid = Math.random().toString(36).slice(2, 12); localStorage.setItem(PID_KEY, pid); } } catch { pid = 'anon'; }
const sid = Math.random().toString(36).slice(2, 10);
const t0 = Date.now(); let queue = [], timer = null;

function gpu() { try { const c = document.createElement('canvas'), gl = c.getContext('webgl'); const e = gl && gl.getExtension('WEBGL_debug_renderer_info'); return e ? String(gl.getParameter(e.UNMASKED_RENDERER_WEBGL)).slice(0, 80) : ''; } catch { return ''; } }
export function deviceLabel() {
  const ua = navigator.userAgent;
  if (/iPhone/.test(ua)) return 'iPhone (iOS ' + ((/OS (\d+)/.exec(ua) || [])[1] || '?') + ')';
  if (/iPad|Macintosh/.test(ua) && navigator.maxTouchPoints > 1) return 'iPad';
  const a = /Android [\d.]+; ([^;)]+)/.exec(ua); if (a) return 'Android ' + a[1].replace(/ Build.*/, '').trim();
  if (/Android/.test(ua)) return 'Android';
  if (/Mac/.test(ua)) return 'Mac · ' + (/Edg\//.test(ua) ? 'Edge' : /Chrome/.test(ua) ? 'Chrome' : /Firefox/.test(ua) ? 'Firefox' : 'Safari');
  if (/Windows/.test(ua)) return 'Windows · ' + (/Edg\//.test(ua) ? 'Edge' : /Chrome/.test(ua) ? 'Chrome' : 'Otro');
  return 'Otro';
}
const DEV = { dev: deviceLabel(), w: screen.width, h: screen.height, dpr: devicePixelRatio || 1, mem: navigator.deviceMemory || 0, cores: navigator.hardwareConcurrency || 0, gpu: gpu() };

function flush(beacon) {
  if (!queue.length) return; const body = JSON.stringify({ pid, sid, ev: queue.splice(0, 50) });
  try { if (beacon && navigator.sendBeacon) navigator.sendBeacon('/api/ev', new Blob([body], { type: 'application/json' })); else fetch('/api/ev', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, keepalive: true }).catch(() => {}); } catch { /* sin conexión */ }
}
export function track(type, data = {}) {
  if (/[?&](auto|sim|kartshow|charshow)=/.test(location.search)) return; // pruebas automáticas no cuentan
  queue.push({ type, at: Date.now(), ...data }); clearTimeout(timer); timer = setTimeout(() => flush(false), queue.length > 20 ? 0 : 8000);
}
track('session', DEV);
addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') { track('ping', { dur: Math.round((Date.now() - t0) / 1000) }); flush(true); } });
setInterval(() => track('ping', { dur: Math.round((Date.now() - t0) / 1000) }), 60000);

export async function sendReport(text, ctx = {}) {
  const r = await fetch('/api/report', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ pid, text: String(text).slice(0, 1500), ...DEV, ...ctx, url: location.pathname }) });
  if (!r.ok) throw new Error('No se pudo enviar'); return true;
}
