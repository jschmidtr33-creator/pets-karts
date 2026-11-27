// Música y efectos de sonido 100% sintetizados (Web Audio). Composiciones originales.
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
const SCALES = { major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10], dorian: [0, 2, 3, 5, 7, 9, 10] };

const SONGS = {
  menu:    { bpm: 104, root: 60, scale: 'major', prog: [0, 5, 3, 4], bass: 'walk', drums: 'light', lead: 'bell', arp: 'slow', swing: 0.08 },
  park:    { bpm: 138, root: 62, scale: 'major', prog: [0, 4, 5, 3], bass: 'bounce', drums: 'pop', lead: 'square', arp: 'fast' },
  beach:   { bpm: 114, root: 65, scale: 'major', prog: [0, 3, 4, 0], bass: 'synco', drums: 'tropical', lead: 'marimba', arp: 'none', swing: 0.1 },
  snow:    { bpm: 122, root: 64, scale: 'major', prog: [0, 5, 3, 4], bass: 'walk', drums: 'pop', lead: 'bell', arp: 'fast' },
  night:   { bpm: 142, root: 57, scale: 'minor', prog: [0, 5, 2, 6], bass: 'eighths', drums: 'four', lead: 'saw', arp: 'fast' },
  volcano: { bpm: 156, root: 52, scale: 'dorian', prog: [0, 0, 6, 5], bass: 'eighths', drums: 'rock', lead: 'square', arp: 'none' },
  rainbow: { bpm: 128, root: 67, scale: 'major', prog: [0, 4, 5, 3], bass: 'bounce', drums: 'four', lead: 'triangle', arp: 'fast' }
};
const DRUMS = {
  light:    { k: 'x.......x.......', s: '....x.......x...', h: '..x...x...x...x.' },
  pop:      { k: 'x.....x.x.......', s: '....x.......x...', h: 'x.x.x.x.x.x.x.x.' },
  tropical: { k: 'x.....x...x.....', s: '...x..x....x..x.', h: 'xxx.xxx.xxx.xxx.' },
  four:     { k: 'x...x...x...x...', s: '....x.......x...', h: '..x...x...x...x.' },
  rock:     { k: 'x.x...x.x.x...x.', s: '....x.......x...', h: 'x.x.x.x.x.x.x.x.' }
};
const RHYTHMS = ['x.x.x...x.x.x...', 'x..x..x.x...x...', 'x...x.x.x.x.....', 'x.xx..x.x..x....', 'x...x...x.x.x.x.', 'xx..x...x..xx...'];

function prng(seed) { let s = 0; for (const ch of seed) s = (s * 31 + ch.charCodeAt(0)) >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

function compose(name, def) {
  const R = prng(name); const sc = SCALES[def.scale]; const steps = 16 * 8; // 8 compases
  const deg = (d) => def.root + sc[((d % 7) + 7) % 7] + 12 * Math.floor(d / 7);
  const chordOf = (bar) => def.prog[bar % def.prog.length];
  const phrase = () => { const rh = RHYTHMS[(R() * RHYTHMS.length) | 0]; const notes = []; let d = 2 + ((R() * 3) | 0); for (let i = 0; i < 16; i++) { if (rh[i] === 'x') { d += [-2, -1, -1, 1, 1, 2, 0, 3][(R() * 8) | 0]; d = Math.max(0, Math.min(9, d)); notes.push(d); } else notes.push(null); } return notes; };
  const A = [phrase(), phrase()], B = [phrase(), phrase()];
  const order = [A[0], A[1], A[0], B[0], B[0], B[1], A[0], A[1]];
  const lead = []; order.forEach((ph, bar) => { const ch = chordOf(bar); ph.forEach((d, i) => { if (d === null) lead.push(null); else { let n = deg(d + ch); if (i === 0 || i === 8) n = deg(ch + [0, 2, 4][(R() * 3) | 0] + 7); lead.push(n + 12); } }); });
  return { lead, chordOf, deg, steps };
}

export class GameAudio {
  constructor() { this.ctx = null; this.music = null; this.vol = { music: 0.6, sfx: 0.8 }; this.tempoMul = 1; }
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    const ctx = this.ctx = new C();
    this.comp = ctx.createDynamicsCompressor(); this.comp.threshold.value = -14; this.comp.ratio.value = 4; this.comp.connect(ctx.destination);
    this.master = ctx.createGain(); this.master.gain.value = 0.9; this.master.connect(this.comp);
    this.musicBus = ctx.createGain(); this.musicBus.connect(this.master);
    this.sfxBus = ctx.createGain(); this.sfxBus.connect(this.master);
    // reverberación
    const len = ctx.sampleRate * 1.6, ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3); }
    this.verb = ctx.createConvolver(); this.verb.buffer = ir; this.verbIn = ctx.createGain(); this.verbIn.gain.value = 0.22; this.verbIn.connect(this.verb); this.verb.connect(this.musicBus);
    this.noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const nd = this.noise.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    this.setVolumes(this.vol.music, this.vol.sfx);
  }
  setVolumes(m, s) { this.vol = { music: m, sfx: s }; if (!this.ctx) return; this.musicBus.gain.setTargetAtTime(m * 0.55, this.ctx.currentTime, 0.05); this.sfxBus.gain.setTargetAtTime(s, this.ctx.currentTime, 0.05); }

  // ---------- instrumentos ----------
  _env(g, t, a, peak, d, sus = 0) { g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(Math.max(0.0001, sus || 0.0001), t + a + d); }
  _tone(type, freq, t, dur, vol, dest, opts = {}) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(freq, t);
    if (opts.slide) o.frequency.exponentialRampToValueAtTime(opts.slide, t + (opts.slideT || dur));
    if (opts.detune) o.detune.value = opts.detune;
    if (opts.vib) { const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = 5.5; lg.gain.value = freq * 0.012; l.connect(lg); lg.connect(o.frequency); l.start(t); l.stop(t + dur + 0.1); }
    let node = o; if (opts.lp) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = opts.lp; f.Q.value = opts.q || 1; o.connect(f); node = f; }
    node.connect(g); g.connect(dest); this._env(g, t, opts.a ?? 0.005, vol, dur, opts.sus);
    if (opts.verb) g.connect(this.verbIn);
    o.start(t); o.stop(t + (opts.a ?? 0.005) + dur + 0.05); return o;
  }
  _noise(t, dur, vol, dest, type = 'highpass', freq = 6000, q = 0.7, opts = {}) {
    const c = this.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; f.type = type; f.frequency.setValueAtTime(freq, t); if (opts.sweep) f.frequency.exponentialRampToValueAtTime(opts.sweep, t + dur); f.Q.value = q;
    s.connect(f); f.connect(g); g.connect(dest); this._env(g, t, opts.a ?? 0.002, vol, dur); s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.05);
  }
  _inst(kind, m, t, len, vol) {
    const f = mtof(m), d = this.musicBus;
    if (kind === 'square') { this._tone('square', f, t, len, vol * 0.5, d, { lp: 2600, vib: true, verb: true }); this._tone('square', f, t, len, vol * 0.25, d, { detune: 8, lp: 2000 }); }
    else if (kind === 'saw') { this._tone('sawtooth', f, t, len, vol * 0.45, d, { lp: 3200, vib: true, verb: true }); this._tone('sawtooth', f, t, len, vol * 0.3, d, { detune: -12, lp: 2400 }); }
    else if (kind === 'triangle') this._tone('triangle', f, t, len, vol * 0.9, d, { vib: true, verb: true });
    else if (kind === 'bell') { this._tone('sine', f, t, len * 2.2, vol * 0.7, d, { verb: true }); this._tone('sine', f * 2.01, t, len, vol * 0.25, d); this._tone('sine', f * 3.98, t, len * 0.4, vol * 0.12, d); }
    else if (kind === 'marimba') { this._tone('triangle', f, t, 0.22, vol * 0.95, d, { verb: true }); this._tone('sine', f * 4, t, 0.06, vol * 0.25, d); }
  }
  _drum(kind, t, vol) {
    const d = this.musicBus, c = this.ctx;
    if (kind === 'k') { this._tone('sine', 150, t, 0.28, vol * 1.1, d, { slide: 42, slideT: 0.16 }); this._noise(t, 0.02, vol * 0.25, d, 'lowpass', 1800); }
    else if (kind === 's') { this._noise(t, 0.16, vol * 0.55, d, 'bandpass', 1900, 0.6); this._tone('triangle', 210, t, 0.09, vol * 0.4, d, { slide: 150 }); }
    else if (kind === 'h') this._noise(t, 0.035, vol * 0.22, d, 'highpass', 8000);
  }

  // ---------- secuenciador ----------
  playMusic(name) {
    if (!this.ctx) return; if (this.music && this.music.name === name) return; this.stopMusic();
    const def = SONGS[name] || SONGS.menu; const song = compose(name, def);
    const m = this.music = { name, def, song, step: 0, next: this.ctx.currentTime + 0.12 };
    m.timer = setInterval(() => this._tick(), 25);
  }
  stopMusic() { if (this.music) { clearInterval(this.music.timer); this.music = null; } }
  setTempo(mul) { this.tempoMul = mul; }
  _tick() {
    const m = this.music; if (!m || !this.ctx) return; const { def, song } = m;
    const stepDur = 60 / (def.bpm * this.tempoMul) / 4;
    while (m.next < this.ctx.currentTime + 0.12) {
      const i = m.step % song.steps, s16 = i % 16, bar = Math.floor(i / 16); let t = m.next; if (def.swing && s16 % 2) t += stepDur * def.swing;
      const ch = song.chordOf(bar); const root = def.root + SCALES[def.scale][ch % 7] - 24;
      const dr = DRUMS[def.drums]; for (const k of ['k', 's', 'h']) if (dr[k][s16] === 'x') this._drum(k, t, k === 'h' ? 0.6 : 0.8);
      // bajo
      const bp = { walk: { 0: 0, 4: 7, 8: 12, 12: 7 }, bounce: { 0: 0, 3: 0, 6: 12, 8: 7, 11: 0, 14: 12 }, synco: { 0: 0, 3: 7, 6: 0, 10: 12, 12: 7 }, eighths: { 0: 0, 2: 0, 4: 12, 6: 0, 8: 0, 10: 12, 12: 7, 14: 0 } }[def.bass];
      if (bp[s16] !== undefined) { const n = root + bp[s16]; this._tone(def.bass === 'eighths' ? 'sawtooth' : 'triangle', mtof(n), t, stepDur * 1.8, def.bass === 'eighths' ? 0.22 : 0.42, this.musicBus, { lp: 700, q: 4 }); }
      // acorde
      if (s16 === 0) { const tri = [0, 2, 4].map(o => song.deg(ch + o)); for (const n of tri) this._tone(def.lead === 'saw' ? 'sawtooth' : 'triangle', mtof(n), t, stepDur * 15, 0.05, this.musicBus, { a: 0.08, lp: 1400, verb: true, sus: 0.03 }); }
      // arpegio
      if (def.arp !== 'none' && (def.arp === 'fast' || s16 % 2 === 0)) { const tri = [0, 2, 4, 7]; const n = song.deg(ch + tri[(i >> (def.arp === 'fast' ? 0 : 1)) % 4]) + 12; this._tone('triangle', mtof(n), t, stepDur * 0.9, 0.06, this.musicBus); }
      // melodía
      const ln = song.lead[i]; if (ln) { let len = 1; while (len < 4 && song.lead[(i + len) % song.steps] === null) len++; this._inst(def.lead, ln, t, stepDur * len * 0.95, 0.16); }
      m.step++; m.next += stepDur;
    }
  }

  // ---------- efectos ----------
  sfx(name, arg) {
    if (!this.ctx) return; const t = this.ctx.currentTime + 0.005, d = this.sfxBus;
    switch (name) {
      case 'click': this._tone('square', 880, t, 0.05, 0.12, d, { lp: 3000 }); break;
      case 'select': this._tone('square', 660, t, 0.06, 0.12, d); this._tone('square', 990, t + 0.06, 0.09, 0.12, d); break;
      case 'back': this._tone('square', 660, t, 0.06, 0.1, d); this._tone('square', 440, t + 0.06, 0.08, 0.1, d); break;
      case 'count': this._tone('square', arg ? 880 : 440, t, arg ? 0.6 : 0.22, 0.22, d, { lp: 4000 }); break;
      case 'coin': this._tone('square', 1318, t, 0.06, 0.13, d); this._tone('square', 1976, t + 0.06, 0.18, 0.13, d); break;
      case 'box': for (let k = 0; k < 6; k++) this._tone('triangle', mtof(72 + k * 3 + (k % 2) * 4), t + k * 0.035, 0.08, 0.16, d); break;
      case 'tick': this._tone('square', 1200 + Math.random() * 600, t, 0.025, 0.06, d); break;
      case 'got': this._tone('square', 784, t, 0.07, 0.14, d); this._tone('square', 1046, t + 0.07, 0.07, 0.14, d); this._tone('square', 1568, t + 0.14, 0.16, 0.14, d); break;
      case 'boost': this._noise(t, 0.6, 0.35, d, 'bandpass', 600, 1, { sweep: 3200 }); this._tone('sawtooth', 120, t, 0.5, 0.12, d, { slide: 420, lp: 1500 }); break;
      case 'spark': this._tone('square', [0, 900, 1300, 1800][arg] || 900, t, 0.08, 0.1, d, { slide: ([0, 900, 1300, 1800][arg] || 900) * 1.5 }); break;
      case 'hop': this._tone('square', 300, t, 0.08, 0.08, d, { slide: 520 }); break;
      case 'hit': this._tone('sawtooth', 520, t, 0.5, 0.2, d, { slide: 90, lp: 2000 }); this._noise(t, 0.25, 0.3, d, 'lowpass', 900); break;
      case 'bump': this._tone('sine', 110, t, 0.15, 0.3, d, { slide: 60 }); this._noise(t, 0.08, 0.2, d, 'lowpass', 600); break;
      case 'throw': this._noise(t, 0.3, 0.25, d, 'bandpass', 2400, 2, { sweep: 700 }); break;
      case 'shield': for (let k = 0; k < 8; k++) this._tone('sine', mtof(84 + k * 2), t + k * 0.03, 0.25, 0.07, d); break;
      case 'splash': this._noise(t, 0.4, 0.4, d, 'lowpass', 800, 1, { sweep: 200 }); this._tone('sine', 300, t, 0.2, 0.12, d, { slide: 90 }); break;
      case 'boom': this._noise(t, 0.7, 0.5, d, 'lowpass', 1600, 1, { sweep: 120 }); this._tone('sine', 90, t, 0.6, 0.4, d, { slide: 35 }); break;
      case 'squeak': this._tone('sine', 1800, t, 0.12, 0.12, d, { slide: 2600 }); this._tone('sine', 2200, t + 0.13, 0.1, 0.1, d, { slide: 1700 }); break;
      case 'slip': this._tone('sine', 900, t, 0.5, 0.1, d, { slide: 200 }); break;
      case 'magnet': this._tone('sine', 200, t, 0.6, 0.15, d, { slide: 900, vib: true }); break;
      case 'bark': this.voice('dog', 1); this.voice('dog', 1, 0.22); break;
      case 'lap': [72, 76, 79, 84].forEach((n, k) => this._tone('square', mtof(n), t + k * 0.08, 0.12, 0.13, d)); break;
      case 'final': [67, 72, 76, 79, 84, 88].forEach((n, k) => this._tone('square', mtof(n), t + k * 0.07, 0.14, 0.13, d, { lp: 3500 })); break;
      case 'finish': [[72, 0], [76, 0.12], [79, 0.24], [84, 0.36], [79, 0.56], [84, 0.68]].forEach(([n, o]) => { this._tone('square', mtof(n), t + o, 0.2, 0.14, d, { verb: true }); this._tone('triangle', mtof(n - 12), t + o, 0.2, 0.2, d); }); break;
      case 'buy': [76, 79, 84, 88].forEach((n, k) => this._tone('triangle', mtof(n), t + k * 0.06, 0.2, 0.18, d)); break;
      case 'unlock': [60, 64, 67, 72, 76, 79, 84].forEach((n, k) => this._tone('square', mtof(n), t + k * 0.06, 0.25, 0.1, d, { verb: true })); break;
      case 'wrong': this._tone('square', 200, t, 0.2, 0.12, d, { lp: 1200 }); break;
    }
  }
  // voces de las mascotas
  voice(kind, size = 1, delay = 0) {
    if (!this.ctx) return; const t = this.ctx.currentTime + 0.01 + delay, d = this.sfxBus, c = this.ctx;
    const formant = (f0, f1, dur, fF, vol) => { const o = c.createOscillator(), bp = c.createBiquadFilter(), g = c.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur); bp.type = 'bandpass'; bp.frequency.value = fF; bp.Q.value = 3; o.connect(bp); bp.connect(g); g.connect(d); this._env(g, t, 0.01, vol, dur); o.start(t); o.stop(t + dur + 0.05); };
    if (kind === 'dog') { formant(520 / size, 260 / size, 0.16, 900 / size, 0.5); this._noise(t, 0.06, 0.12, d, 'bandpass', 1500 / size, 1); }
    else if (kind === 'cat') { const o = c.createOscillator(), g = c.createGain(), bp = c.createBiquadFilter(); o.type = 'sawtooth'; bp.type = 'bandpass'; bp.frequency.setValueAtTime(900, t); bp.frequency.linearRampToValueAtTime(2200, t + 0.25); bp.frequency.linearRampToValueAtTime(1100, t + 0.55); bp.Q.value = 4; o.frequency.setValueAtTime(600 * size, t); o.frequency.linearRampToValueAtTime(820 * size, t + 0.2); o.frequency.linearRampToValueAtTime(560 * size, t + 0.55); o.connect(bp); bp.connect(g); g.connect(d); this._env(g, t, 0.05, 0.45, 0.55); o.start(t); o.stop(t + 0.65); }
    else if (kind === 'bunny') { this._tone('sine', 1400, t, 0.08, 0.15, d, { slide: 2000 }); this._tone('sine', 1600, t + 0.1, 0.08, 0.15, d, { slide: 2300 }); }
    else if (kind === 'otter') { for (let k = 0; k < 3; k++) this._tone('square', 1500 + k * 200, t + k * 0.07, 0.05, 0.08, d, { slide: 2400, lp: 3000 }); }
  }

  // ---------- motor del kart del jugador ----------
  startEngine() {
    if (!this.ctx || this.engine) return; const c = this.ctx;
    const o1 = c.createOscillator(), o2 = c.createOscillator(), lp = c.createBiquadFilter(), g = c.createGain();
    o1.type = 'sawtooth'; o2.type = 'square'; o2.detune.value = -1200 + 8; lp.type = 'lowpass'; lp.frequency.value = 600; lp.Q.value = 2; g.gain.value = 0;
    o1.connect(lp); o2.connect(lp); lp.connect(g); g.connect(this.sfxBus); o1.start(); o2.start();
    const ns = c.createBufferSource(); ns.buffer = this.noise; ns.loop = true; const nb = c.createBiquadFilter(); nb.type = 'bandpass'; nb.frequency.value = 2200; nb.Q.value = 1.5; const ng = c.createGain(); ng.gain.value = 0; ns.connect(nb); nb.connect(ng); ng.connect(this.sfxBus); ns.start();
    this.engine = { o1, o2, lp, g, ns, ng, nb };
  }
  updateEngine(speed01, boosting, drifting, offroad) {
    const e = this.engine; if (!e) return; const t = this.ctx.currentTime;
    const f = 48 + speed01 * 120 + (boosting ? 40 : 0);
    e.o1.frequency.setTargetAtTime(f, t, 0.06); e.o2.frequency.setTargetAtTime(f, t, 0.06);
    e.lp.frequency.setTargetAtTime(500 + speed01 * 1500 + (boosting ? 900 : 0), t, 0.08);
    e.g.gain.setTargetAtTime(0.05 + speed01 * 0.07, t, 0.1);
    e.ng.gain.setTargetAtTime(drifting ? 0.09 : offroad && speed01 > 0.2 ? 0.05 : 0, t, 0.05); e.nb.frequency.setTargetAtTime(offroad ? 500 : 2400, t, 0.05);
  }
  stopEngine() { const e = this.engine; if (!e) return; const t = this.ctx.currentTime; e.g.gain.setTargetAtTime(0, t, 0.05); e.ng.gain.setTargetAtTime(0, t, 0.05); setTimeout(() => { try { e.o1.stop(); e.o2.stop(); e.ns.stop(); } catch { /* ya detenido */ } }, 300); this.engine = null; }
}
export const audio = new GameAudio();
export const SPECIES_VOICE = { luna: ['cat', 1.25], rocco: ['dog', 0.75], wally: ['dog', 1.1], coco: ['bunny', 1], otto: ['otter', 1], kira: ['dog', 0.95], mishi: ['cat', 1], bella: ['dog', 1.5], max: ['dog', 0.85], sombra: ['cat', 0.85], bruno: ['dog', 0.65], nube: ['cat', 1.1] };
