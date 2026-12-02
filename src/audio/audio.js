// Música y efectos de sonido 100% sintetizados (Web Audio). Composiciones originales.
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
const SCALES = { major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10], dorian: [0, 2, 3, 5, 7, 9, 10] };

// Música con carácter de juego de acción: guitarras con distorsión, metales épicos, arpegios synthwave,
// subidas antes del estribillo y baterías con más pegada. Composiciones originales.
const SONGS = {
  menu:    { bpm: 112, root: 50, scale: 'minor', prog: [0, 5, 2, 6], bass: 'slap', drums: 'anthem', lead: 'synth', chords: 'saw', brass: true, sub: true, riser: true },
  park:    { bpm: 162, root: 48, scale: 'major', prog: [0, 5, 3, 4], bass: 'rock', drums: 'kart', lead: 'chip', chords: 'stab', guitar: 'mute', riser: true },
  beach:   { bpm: 100, root: 50, scale: 'minor', prog: [0, 5, 2, 6], bass: 'calypso', drums: 'dembow', lead: 'steel', chords: 'pluck', sub: true },
  snow:    { bpm: 140, root: 46, scale: 'minor', prog: [0, 5, 6, 4], bass: 'slap', drums: 'anthem', lead: 'bell', chords: 'saw', brass: true, riser: true },
  night:   { bpm: 118, root: 45, scale: 'minor', prog: [0, 5, 2, 6], bass: 'disco', drums: 'disco', lead: 'synth', chords: 'saw', arp: true, sub: true },
  volcano: { bpm: 176, root: 40, scale: 'minor', prog: [0, 5, 6, 4], bass: 'rock', drums: 'metal', lead: 'synth', chords: 'none', guitar: 'chug', riser: true },
  rainbow: { bpm: 128, root: 48, scale: 'major', prog: [0, 4, 5, 3], bass: 'disco', drums: 'edm', lead: 'chip', chords: 'saw', arp: true, riser: true, sub: true },
  space:   { bpm: 120, root: 49, scale: 'dorian', prog: [0, 3, 1, 4], bass: 'disco', drums: 'disco', lead: 'synth', chords: 'saw', arp: true, sub: true },
  monsters: { bpm: 168, root: 42, scale: 'minor', prog: [0, 5, 3, 4], bass: 'rock', drums: 'metal', lead: 'chip', chords: 'none', guitar: 'chug', brass: true },
  boss:    { bpm: 182, root: 40, scale: 'minor', prog: [0, 5, 6, 4], bass: 'rock', drums: 'metal', lead: 'synth', chords: 'none', guitar: 'chug', brass: true, riser: true },
  orbit:   { bpm: 124, root: 47, scale: 'dorian', prog: [0, 3, 6, 4], bass: 'disco', drums: 'edm', lead: 'synth', chords: 'saw', arp: true, sub: true }
};
const DRUMS = {
  funk:  { k: 'x.....x...x.....', s: '....x..x....x...', h: 'x.xxx.xxx.xxx.xx', hv: 0.32, clap: '....x.......x...' },
  kart:  { k: 'x.....x.x.....x.', s: '....x.......x...', h: 'x.x.x.x.x.x.x.x.', hv: 0.38, clap: '............x...' },
  latin: { k: 'x..x..x.x..x..x.', s: '...x..x....x..x.', h: 'xxx.xxx.xxx.xxx.', hv: 0.3, clap: '' },
  rock:  { k: 'x.x...x.x.x.....', s: '....x.......x...', h: 'x.x.x.x.x.x.x.x.', hv: 0.4, clap: '' },
  anthem: { k: 'x.....x.x.......', s: '....x.......x...', h: 'x.x.x.x.x.x.x.x.', hv: 0.3, clap: '....x.......x...' },
  dembow: { k: 'x...x...x...x...', s: '...x..x....x..x.', h: 'x.x.x.x.x.x.x.x.', hv: 0.28, clap: '' },
  edm:   { k: 'x...x...x...x...', s: '....x.......x...', h: '..x...x...x...x.', hv: 0.5, clap: '....x.......x...' },
  metal: { k: 'x.xxx.x.x.xxx.x.', s: '....x.......x...', h: 'x.x.x.x.x.x.x.x.', hv: 0.34, clap: '' },
  disco: { k: 'x...x...x...x...', s: '....x.......x...', h: '..x...x...x...x.', hv: 0.45, clap: '....x.......x...' }
};
const RHYTHMS = ['x.x.x..x..x.x...', 'x..x..x.x.x.....', 'x.xx..x...x.x...', '..x.x..xx.x.....', 'x...x.x..xx.x...', 'x.x...x.x..x.x..'];

function prng(seed) { let s = 0; for (const ch of seed) s = (s * 31 + ch.charCodeAt(0)) >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

function compose(name, def) {
  const R = prng(name); const sc = SCALES[def.scale]; const steps = 16 * 8; // 8 compases
  const deg = (d) => def.root + 12 + sc[((d % 7) + 7) % 7] + 12 * Math.floor(d / 7);
  const chordOf = (bar) => def.prog[bar % def.prog.length];
  const phrase = () => { const rh = RHYTHMS[(R() * RHYTHMS.length) | 0]; const notes = []; let d = 2 + ((R() * 3) | 0); for (let i = 0; i < 16; i++) { if (rh[i] === 'x') { d += [-1, 1, 1, -1, 2, -2, 3, 0][(R() * 8) | 0]; d = Math.max(0, Math.min(9, d)); notes.push(d); } else notes.push(null); } return notes; };
  const A = [phrase(), phrase()], B = [phrase(), phrase()];
  const order = [A[0], A[1], A[0], B[0], B[0], B[1], A[0], A[1]];
  const lead = []; order.forEach((ph, bar) => { const ch = chordOf(bar); ph.forEach((d, i) => { if (d === null) lead.push(null); else { let n = deg(d + ch); if (i === 0 || i === 8) n = deg(ch + [0, 2, 4][(R() * 3) | 0] + 7); lead.push(n); } }); });
  return { lead, chordOf, deg, steps };
}

export class GameAudio {
  constructor() { this.ctx = null; this.music = null; this.vol = { music: 0.6, sfx: 0.8 }; this.tempoMul = 1; }
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    const ctx = this.ctx = new C();
    this.comp = ctx.createDynamicsCompressor(); this.comp.threshold.value = -18; this.comp.ratio.value = 5; this.comp.attack.value = 0.005; this.comp.release.value = 0.15; this.comp.connect(ctx.destination);
    this.master = ctx.createGain(); this.master.gain.value = 0.75; this.limiter = ctx.createDynamicsCompressor(); this.limiter.threshold.value = -3; this.limiter.ratio.value = 20; this.limiter.attack.value = 0.001; this.limiter.release.value = 0.08; this.comp.disconnect(); this.comp.connect(this.limiter); this.limiter.connect(ctx.destination); this.master.connect(this.comp);
    this.musicBus = ctx.createGain(); this.musicBus.connect(this.master);
    this.sfxBus = ctx.createGain(); this.sfxBus.connect(this.master);
    // reverberación
    const len = ctx.sampleRate * 1.6, ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3); }
    this.verb = ctx.createConvolver(); this.verb.buffer = ir; this.verbIn = ctx.createGain(); this.verbIn.gain.value = 0.22; this.verbIn.connect(this.verb); this.verb.connect(this.musicBus);
    this.noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const nd = this.noise.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    const curve = new Float32Array(1024); for (let i = 0; i < 1024; i++) { const x = i / 512 - 1; curve[i] = Math.tanh(x * 4); } this.dist = ctx.createWaveShaper(); this.dist.curve = curve; this.distG = ctx.createGain(); this.distG.gain.value = 0.5; this.dist.connect(this.distG); this.distG.connect(this.musicBus);
    this.setVolumes(this.vol.music, this.vol.sfx);
  }
  setVolumes(m, s) { this.vol = { music: m, sfx: s }; if (!this.ctx) return; this.musicBus.gain.setTargetAtTime(m * 1.15 * (this.songMul || 1), this.ctx.currentTime, 0.05); this.sfxBus.gain.setTargetAtTime(s * 0.6, this.ctx.currentTime, 0.05); }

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
    if (kind === 'chip') { this._tone('square', f, t, len, vol * 0.32, d, { lp: 3200, vib: len > 0.25, verb: true, a: 0.006 }); this._tone('triangle', f * 2, t, Math.min(len, 0.12), vol * 0.18, d); }
    else if (kind === 'steel') { this._tone('sine', f, t, 0.45, vol * 0.75, d, { verb: true }); this._tone('sine', f * 2.76, t, 0.12, vol * 0.18, d); this._tone('triangle', f * 2, t, 0.08, vol * 0.15, d); }
    else if (kind === 'bell') { this._tone('sine', f * 2, t, len * 1.8, vol * 0.5, d, { verb: true }); this._tone('sine', f * 4.01, t, len * 0.5, vol * 0.14, d); this._tone('square', f, t, len, vol * 0.12, d, { lp: 2200 }); }
    else if (kind === 'synth') { this._tone('sawtooth', f, t, len, vol * 0.3, d, { lp: 2400, q: 3, vib: len > 0.25, verb: true, a: 0.01 }); this._tone('square', f, t, len, vol * 0.14, d, { detune: 9, lp: 2000 }); }
    else this._tone('triangle', f, t, len, vol, d, { verb: true });
  }
  _chord(style, notes, t, stepDur, vol = 1) {
    const d = this.musicBus;
    for (const n of notes) { const f = mtof(n);
      if (style === 'stab') { this._tone('sawtooth', f, t, stepDur * 0.9, 0.05 * vol, d, { lp: 1900, q: 2, verb: true }); this._tone('square', f, t, stepDur * 0.9, 0.025 * vol, d, { lp: 1500 }); }
      else if (style === 'pluck') this._tone('triangle', f, t, 0.2, 0.08 * vol, d, { lp: 2200 });
      else if (style === 'disco') this._tone('sawtooth', f, t, stepDur * 1.5, 0.035 * vol, d, { lp: 1600, verb: true }); }
  }
  _drum(kind, t, vol) {
    const d = this.musicBus;
    if (kind === 'k') { this._tone('sine', 170, t, 0.38, vol * 1.6, d, { slide: 42, slideT: 0.1 }); this._tone('triangle', 900, t, 0.02, vol * 0.4, d, { slide: 120 }); this._noise(t, 0.012, vol * 0.4, d, 'lowpass', 4000); }
    else if (kind === 's') { this._noise(t, 0.24, vol * 0.85, d, 'bandpass', 1900, 0.55); this._tone('sine', 185, t, 0.09, vol * 0.5, d, { slide: 140 }); this._tone('triangle', 220, t, 0.12, vol * 0.6, d, { slide: 160 }); this._noise(t, 0.12, vol * 0.2, this.verbIn, 'highpass', 3000); }
    else if (kind === 'h') this._noise(t, 0.04, vol * 0.2, d, 'highpass', 7500);
    else if (kind === 'crash') this._noise(t, 1.4, vol * 0.35, d, 'highpass', 5000, 0.5);
    else if (kind === 'tom') this._tone('sine', vol, t, 0.25, 0.7, d, { slide: vol * 0.6 });
    else if (kind === 'clap') { for (let k = 0; k < 3; k++) this._noise(t + k * 0.011, 0.05 + k * 0.03, vol * 0.4, d, 'bandpass', 1300, 0.9); }
  }
  _power(m, t, len, vol) { const c = this.ctx; for (const [iv, dt] of [[0, -6], [7, 5], [12, 0]]) { const o = c.createOscillator(), g = c.createGain(), f = c.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.value = mtof(m + iv); o.detune.value = dt; f.type = 'lowpass'; f.frequency.value = len < 0.2 ? 1400 : 3200; o.connect(f); f.connect(g); g.connect(this.dist); this._env(g, t, 0.004, vol, len, len > 0.2 ? vol * 0.4 : 0); o.start(t); o.stop(t + len + 0.1); } }
  _brass(notes, t, len, vol) { const c = this.ctx; for (const n of notes) for (const dt of [-8, 8]) { const o = c.createOscillator(), g = c.createGain(), f = c.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.value = mtof(n); o.detune.value = dt; f.type = 'lowpass'; f.Q.value = 1.5; f.frequency.setValueAtTime(500, t); f.frequency.linearRampToValueAtTime(3200, t + 0.06); f.frequency.exponentialRampToValueAtTime(1100, t + len); o.connect(f); f.connect(g); g.connect(this.musicBus); g.connect(this.verbIn); this._env(g, t, 0.03, vol, len, vol * 0.5); o.start(t); o.stop(t + len + 0.1); } }
  // ---------- secuenciador ----------
  playMusic(name) {
    if (!this.ctx) return; if (this.music && this.music.name === name) return; this.stopMusic();
    const def = SONGS[name] || SONGS.menu; const song = compose(name, def);
    this.songMul = { snow: 1.6, night: 1.8, menu: 1.25, space: 1.2 }[name] || 1; this.setVolumes(this.vol.music, this.vol.sfx);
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
      const dr = DRUMS[def.drums]; const fill = bar % 8 === 7 && s16 >= 12;
      if (!fill) { for (const k of ['k', 's', 'h']) if (dr[k][s16] === 'x') this._drum(k, t, k === 'h' ? dr.hv : 0.85); if (dr.clap && dr.clap[s16] === 'x') this._drum('clap', t, 0.8); }
      if (fill) this._drum(s16 % 2 ? 's' : 'tom', t, s16 % 2 ? 0.6 : [220, 190, 160, 130][s16 - 12]);
      if (s16 === 0 && bar % 4 === 0) this._drum('crash', t, 0.7);
      // bajo
      const bp = { slap: { 0: 0, 3: 12, 6: 0, 7: 12, 10: 7, 12: 0, 14: 12 }, calypso: { 0: 0, 3: 7, 6: 12, 8: 0, 11: 7, 14: 12 }, disco: { 0: 0, 2: 12, 4: 0, 6: 12, 8: 0, 10: 12, 12: 0, 14: 12 }, rock: { 0: 0, 2: 0, 4: 0, 6: 0, 8: 0, 10: 7, 12: 5, 14: 0 } }[def.bass];
      if (bp[s16] !== undefined) { const n = root + 12 + bp[s16]; this._tone('sawtooth', mtof(n), t, stepDur * 1.1, 0.3, this.musicBus, { lp: 900, q: 5 }); this._tone('sine', mtof(n), t, stepDur * 1.2, 0.32, this.musicBus); }
      // acordes
      const tri = [0, 2, 4].concat(def.sevenths ? [6] : []).map(o => song.deg(ch + o) - 12);
      if (def.chords === 'stab' && (s16 === 2 || s16 === 6 || s16 === 10 || s16 === 14)) this._chord('stab', tri, t, stepDur, s16 === 6 || s16 === 14 ? 1 : 0.7);
      if (def.chords === 'pluck' && s16 % 4 === 2) this._chord('pluck', tri.map(n => n + 12), t, stepDur);
      if (def.chords === 'disco' && s16 % 2 === 0) this._chord('disco', tri, t, stepDur, s16 % 4 === 2 ? 1 : 0.5);
      if (def.chords === 'saw' && (s16 === 0 || s16 === 8)) for (const n of tri) for (const dt of [-12, 0, 12]) this._tone('sawtooth', mtof(n), t, stepDur * 7.5, 0.017, this.musicBus, { detune: dt, lp: 2200, verb: true, a: 0.04, sus: 0.008 });
      if (def.guitar && bar % 8 !== 7) { const pr = root + 24; if (def.guitar === 'chug') { if (s16 % 2 === 0 || (s16 % 4 === 3 && bar % 2)) this._power(pr, t, s16 % 8 === 0 ? stepDur * 3 : stepDur * 0.7, s16 % 8 === 0 ? 0.11 : 0.07); } else if (s16 % 2 === 0) this._power(pr, t, s16 === 0 || s16 === 8 ? stepDur * 3.5 : stepDur * 0.8, s16 === 0 || s16 === 8 ? 0.09 : 0.05); }
      if (def.brass && ((s16 === 0 && bar % 2 === 0) || (s16 === 10 && bar % 2 === 1))) this._brass(tri.map(n => n + 12), t, s16 === 0 ? stepDur * 6 : stepDur * 3, 0.03);
      if (def.arp) { const an = tri.concat(tri.map(n => n + 12)); this._tone('square', mtof(an[[0, 1, 2, 3, 4, 3, 2, 1][s16 % 8] % an.length] + 12), t, stepDur * 0.8, 0.028, this.musicBus, { lp: 2600, verb: true }); }
      if (def.sub && dr.k[s16] === 'x') this._tone('sine', mtof(root + 12), t, stepDur * 2.5, 0.22, this.musicBus, { slide: mtof(root + 12) * 0.98 });
      if (def.riser && bar % 8 === 7 && s16 === 0) this._noise(t, stepDur * 16, 0.12, this.musicBus, 'bandpass', 300, 1.2, { sweep: 7000, a: stepDur * 12 });
      // brillo: arpegio de marimba cada dos tiempos
      if (s16 % 4 === 3 && bar % 2 === 1) this._tone('sine', mtof(song.deg(ch + [0, 2, 4, 7][(s16 >> 2) % 4]) + 12), t, 0.15, 0.06, this.musicBus);
      // melodía
      const ln = song.lead[i]; if (ln) { let len = 1; while (len < 6 && song.lead[(i + len) % song.steps] === null) len++; this._inst(def.lead, ln, t, stepDur * len * 0.9, 0.22); }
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
      case 'coin': this._tone('triangle', 988, t, 0.06, 0.16, d); this._tone('triangle', 1318, t + 0.06, 0.16, 0.16, d); break;
      case 'box': for (let k = 0; k < 6; k++) this._tone('triangle', mtof(72 + k * 3 + (k % 2) * 4), t + k * 0.035, 0.08, 0.16, d); break;
      case 'tick': this._tone('triangle', 600 + Math.random() * 300, t, 0.025, 0.06, d); break;
      case 'got': this._tone('square', 784, t, 0.07, 0.14, d); this._tone('square', 1046, t + 0.07, 0.07, 0.14, d); this._tone('square', 1568, t + 0.14, 0.16, 0.14, d); break;
      case 'boost': this._noise(t, 0.55, 0.25, d, 'bandpass', 400, 1, { sweep: 1600 }); this._tone('triangle', 110, t, 0.45, 0.14, d, { slide: 260 }); break;
      case 'spark': this._tone('triangle', [0, 520, 700, 900][arg] || 520, t, 0.1, 0.12, d, { slide: ([0, 520, 700, 900][arg] || 520) * 1.3 }); break;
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
      case 'glide': this._noise(t, 0.9, 0.25, d, 'bandpass', 500, 1, { sweep: 1400 }); [67, 72, 76].forEach((n, k) => this._tone('triangle', mtof(n), t + k * 0.08, 0.3, 0.12, d)); break;
      case 'thunder': this._noise(t, 1.2, 0.5, d, 'lowpass', 2400, 1, { sweep: 120 }); this._tone('sawtooth', 60, t, 1, 0.3, d, { slide: 30, lp: 400 }); this._noise(t, 0.15, 0.5, d, 'highpass', 3000); break;
      case 'ghost': this.voice('alien', 0.6); break;
      case 'sonic': this._tone('sawtooth', 80, t, 0.6, 0.3, d, { slide: 40, lp: 900 }); this._noise(t, 0.5, 0.3, d, 'lowpass', 1200, 1, { sweep: 200 }); break;
      case 'lap': [72, 76, 79, 84].forEach((n, k) => this._tone('square', mtof(n), t + k * 0.08, 0.12, 0.13, d)); break;
      case 'final': [67, 72, 76, 79, 84, 88].forEach((n, k) => this._tone('square', mtof(n), t + k * 0.07, 0.14, 0.13, d, { lp: 3500 })); break;
      case 'finish': [[72, 0], [76, 0.12], [79, 0.24], [84, 0.36], [79, 0.56], [84, 0.68]].forEach(([n, o]) => { this._tone('square', mtof(n), t + o, 0.2, 0.14, d, { verb: true }); this._tone('triangle', mtof(n - 12), t + o, 0.2, 0.2, d); }); break;
      case 'buy': [76, 79, 84, 88].forEach((n, k) => this._tone('triangle', mtof(n), t + k * 0.06, 0.2, 0.18, d)); break;
      case 'unlock': [60, 64, 67, 72, 76, 79, 84].forEach((n, k) => this._tone('square', mtof(n), t + k * 0.06, 0.25, 0.1, d, { verb: true })); break;
      case 'warn': [0, 0.22].forEach(o => { this._tone('square', 880, t + o, 0.1, 0.1, d, { lp: 2500 }); this._tone('square', 660, t + o + 0.1, 0.1, 0.1, d, { lp: 2500 }); }); break;
      case 'laser': this._tone('sawtooth', 1800, t, 0.35, 0.1, d, { slide: 300, lp: 3500 }); this._tone('square', 2400, t + 0.05, 0.2, 0.05, d, { slide: 600 }); break;
      case 'meteor': this._tone('sine', 1400, t, 0.9, 0.12, d, { slide: 250 }); this._noise(t + 0.5, 0.6, 0.3, d, 'lowpass', 1200, 1, { sweep: 150 }); break;
      case 'chest': [72, 76, 79, 84, 88, 91].forEach((n, k) => this._tone('triangle', mtof(n), t + k * 0.05, 0.3, 0.14, d, { verb: true })); this._noise(t, 0.4, 0.12, d, 'highpass', 6000); break;
      case 'ring': [84, 91].forEach((n, k) => this._tone('sine', mtof(n), t + k * 0.06, 0.35, 0.16, d, { verb: true })); break;
      case 'gotcha': this._tone('square', 220, t, 0.12, 0.14, d, { slide: 660, lp: 2500 }); [76, 81].forEach((n, k) => this._tone('triangle', mtof(n), t + 0.12 + k * 0.07, 0.12, 0.14, d)); break;
      case 'steal': this._noise(t, 0.18, 0.25, d, 'bandpass', 3000, 2, { sweep: 6000 }); this._tone('triangle', 900, t + 0.08, 0.15, 0.14, d, { slide: 1500 }); break;
      case 'stolen': this._tone('square', 500, t, 0.35, 0.12, d, { slide: 180, lp: 1500 }); break;
      case 'freeze': for (let k = 0; k < 10; k++) this._tone('sine', 2000 + Math.random() * 2500, t + k * 0.03, 0.15, 0.05, d); this._noise(t, 0.5, 0.15, d, 'highpass', 5000); break;
      case 'glue': this._tone('sine', 160, t, 0.4, 0.25, d, { slide: 70, vib: true }); this._noise(t, 0.3, 0.2, d, 'lowpass', 500); break;
      case 'tornado': this._noise(t, 1, 0.35, d, 'bandpass', 300, 2, { sweep: 2000 }); break;
      case 'monster': this._tone('sawtooth', 95, t, 0.6, 0.25, d, { slide: 60, lp: 700, vib: true }); this._noise(t, 0.5, 0.2, d, 'lowpass', 400); break;
      case 'boss': [43, 43, 46].forEach((n, k) => this._tone('sawtooth', mtof(n), t + k * 0.25, 0.4, 0.2, d, { lp: 900 })); break;
      case 'star': for (let k = 0; k < 8; k++) this._tone('triangle', mtof(79 + k * 2), t + k * 0.04, 0.12, 0.12, d); break;
      case 'win': [72, 76, 79, 84].forEach((n, k) => this._tone('square', mtof(n), t + k * 0.09, 0.18, 0.12, d, { lp: 4000 })); break;
      case 'path': [79, 83, 86].forEach((n, k) => this._tone('triangle', mtof(n), t + k * 0.05, 0.2, 0.14, d)); break;
      case 'grav': this._tone('sine', 120, t, 0.8, 0.2, d, { slide: 480, vib: true }); break;
      case 'wrong': this._tone('square', 200, t, 0.2, 0.12, d, { lp: 1200 }); break;
    }
  }
  // voces de las mascotas
  // Voces con emoción para los pilotos: vocales sintetizadas (formantes) con la entonación de cada gesto.
  // emo: hurt (¡ay!), happy (¡yuju!), laugh (¡jajaja!), got (¡oh!), attack (¡ja!), win (¡sí!)
  emote(kind, size = 1, emo = 'happy', vol = 1) {
    if (!this.ctx) return; const c = this.ctx, d = this.sfxBus, t0 = c.currentTime + 0.01;
    if (kind === 'robot') { const seq = { hurt: [12, 7, 0, -5], happy: [0, 4, 7, 12], laugh: [7, 0, 7, 0, 7], got: [0, 12], attack: [12, 12, 0], win: [0, 4, 7, 12, 16] }[emo] || [0, 7]; seq.forEach((n, k) => this._tone('square', 420 * size * Math.pow(2, n / 12), t0 + k * 0.08, 0.07, 0.2 * vol, d, { lp: 2600 })); return; }
    if (kind === 'growl') { const f = emo === 'hurt' ? [240, 110] : emo === 'laugh' ? [150, 120] : [120, 170]; const n = emo === 'laugh' ? 3 : 1; for (let k = 0; k < n; k++) { const o = c.createOscillator(), g = c.createGain(), lp = c.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f[0] / size, t0 + k * 0.16); o.frequency.exponentialRampToValueAtTime(f[1] / size, t0 + k * 0.16 + 0.3); lp.type = 'lowpass'; lp.frequency.value = 700; o.connect(lp); lp.connect(g); g.connect(d); this._env(g, t0 + k * 0.16, 0.02, 0.8 * vol, 0.3); o.start(t0 + k * 0.16); o.stop(t0 + k * 0.16 + 0.4); this._noise(t0 + k * 0.16, 0.3, 0.12, d, 'lowpass', 500, 2); } return; }
    const V = { a: [800, 1250], e: [520, 1850], i: [320, 2300], o: [520, 900], u: [360, 820] };
    const f0 = (kind === 'alien' ? 330 : 165) * size;
    // [vocal, inicio, duración, tono desde, tono hasta, aire]
    const S = { hurt: [['a', 0, 0.22, 1.7, 1.3, 0.4], ['i', 0.2, 0.2, 1.3, 0.85, 0]], happy: [['u', 0, 0.12, 1.0, 1.3, 0.2], ['u', 0.15, 0.22, 1.35, 1.75, 0]], laugh: [0, 1, 2].map(k => ['a', k * 0.13, 0.09, 1.45 - k * 0.12, 1.3 - k * 0.12, 0.6]), got: [['o', 0, 0.22, 1.0, 1.45, 0]], attack: [['a', 0, 0.14, 1.5, 1.2, 0.4]], win: [['i', 0, 0.3, 1.2, 1.6, 0]] }[emo] || [['a', 0, 0.15, 1, 1.2, 0]];
    for (const [v, st, dur, p0, p1, air] of S) { const t = t0 + st, o = c.createOscillator(), o2 = c.createOscillator(), mix = c.createGain(), g = c.createGain(); o.type = 'sawtooth'; o2.type = 'triangle'; o.frequency.setValueAtTime(f0 * p0, t); o.frequency.exponentialRampToValueAtTime(f0 * p1, t + dur); o2.frequency.setValueAtTime(f0 * p0, t); o2.frequency.exponentialRampToValueAtTime(f0 * p1, t + dur);
      const vib = c.createOscillator(), vg = c.createGain(); vib.frequency.value = 6; vg.gain.value = f0 * 0.03; vib.connect(vg); vg.connect(o.frequency); vib.start(t); vib.stop(t + dur + 0.1);
      o.connect(mix); o2.connect(mix); for (const [ff, q, gg] of [[V[v][0], 6, 1], [V[v][1], 8, 0.55], [2800, 6, 0.18]]) { const bp = c.createBiquadFilter(), bg = c.createGain(); bp.type = 'bandpass'; bp.frequency.value = ff * (kind === 'alien' ? 1.3 : 1) * (size > 1.2 ? 1.12 : 1); bp.Q.value = q; bg.gain.value = gg; mix.connect(bp); bp.connect(bg); bg.connect(g); }
      g.connect(d); g.connect(this.verbIn); this._env(g, t, 0.015, 2.1 * (vol ?? 1), dur, 0); o.start(t); o2.start(t); o.stop(t + dur + 0.1); o2.stop(t + dur + 0.1);
      if (air) this._noise(Math.max(c.currentTime, t - 0.03), 0.06, 0.3 * air * (vol ?? 1), d, 'bandpass', 1500, 1); }
  }
  voice(kind, size = 1, delay = 0) {
    if (!this.ctx) return; const t = this.ctx.currentTime + 0.01 + delay, d = this.sfxBus, c = this.ctx;
    const formant = (f0, f1, dur, fF, vol) => { const o = c.createOscillator(), bp = c.createBiquadFilter(), g = c.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur); bp.type = 'bandpass'; bp.frequency.value = fF; bp.Q.value = 3; o.connect(bp); bp.connect(g); g.connect(d); this._env(g, t, 0.01, vol, dur); o.start(t); o.stop(t + dur + 0.05); };
    if (kind === 'dog') { formant(520 / size, 260 / size, 0.16, 900 / size, 0.5); this._noise(t, 0.06, 0.12, d, 'bandpass', 1500 / size, 1); }
    else if (kind === 'cat') { const o = c.createOscillator(), g = c.createGain(), bp = c.createBiquadFilter(); o.type = 'sawtooth'; bp.type = 'bandpass'; bp.frequency.setValueAtTime(900, t); bp.frequency.linearRampToValueAtTime(2200, t + 0.25); bp.frequency.linearRampToValueAtTime(1100, t + 0.55); bp.Q.value = 4; o.frequency.setValueAtTime(600 * size, t); o.frequency.linearRampToValueAtTime(820 * size, t + 0.2); o.frequency.linearRampToValueAtTime(560 * size, t + 0.55); o.connect(bp); bp.connect(g); g.connect(d); this._env(g, t, 0.05, 0.45, 0.55); o.start(t); o.stop(t + 0.65); }
    else if (kind === 'bunny') { this._tone('sine', 1400, t, 0.08, 0.15, d, { slide: 2000 }); this._tone('sine', 1600, t + 0.1, 0.08, 0.15, d, { slide: 2300 }); }
    else if (kind === 'hero') { formant(170 * size, 230 * size, 0.12, 750 * size, 0.45); formant(230 * size, 300 * size, 0.16, 1100 * size, 0.4); }
    else if (kind === 'robot') { [0, 7, 12, 7].forEach((n, k) => this._tone('square', 440 * size * Math.pow(2, n / 12), t + k * 0.07, 0.06, 0.08, d, { lp: 2500 })); }
    else if (kind === 'alien') { const o = c.createOscillator(), g = c.createGain(), l = c.createOscillator(), lg = c.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(500 * size, t); o.frequency.exponentialRampToValueAtTime(900 * size, t + 0.4); l.frequency.value = 18; lg.gain.value = 120; l.connect(lg); lg.connect(o.frequency); o.connect(g); g.connect(d); this._env(g, t, 0.02, 0.25, 0.45); o.start(t); o.stop(t + 0.5); l.start(t); l.stop(t + 0.5); }
    else if (kind === 'growl') { formant(140 / size, 90 / size, 0.4, 500 / size, 0.5); this._noise(t, 0.35, 0.15, d, 'lowpass', 600 / size, 2); }
    else if (kind === 'otter') { for (let k = 0; k < 3; k++) this._tone('square', 1500 + k * 200, t + k * 0.07, 0.05, 0.08, d, { slide: 2400, lp: 3000 }); }
  }

  // ---------- motor del kart del jugador ----------
  startEngine() {
    if (!this.ctx || this.engine) return; const c = this.ctx;
    const o1 = c.createOscillator(), o2 = c.createOscillator(), lp = c.createBiquadFilter(), g = c.createGain();
    o1.type = 'triangle'; o2.type = 'sawtooth'; o2.detune.value = -1200 + 8; lp.type = 'lowpass'; lp.frequency.value = 400; lp.Q.value = 0.7; g.gain.value = 0;
    o1.connect(lp); o2.connect(lp); lp.connect(g); g.connect(this.sfxBus); o1.start(); o2.start();
    const ns = c.createBufferSource(); ns.buffer = this.noise; ns.loop = true; const nb = c.createBiquadFilter(); nb.type = 'bandpass'; nb.frequency.value = 2200; nb.Q.value = 1.5; const ng = c.createGain(); ng.gain.value = 0; ns.connect(nb); nb.connect(ng); ng.connect(this.sfxBus); ns.start();
    this.engine = { o1, o2, lp, g, ns, ng, nb };
  }
  updateEngine(speed01, boosting, drifting, offroad) {
    const e = this.engine; if (!e) return; const t = this.ctx.currentTime;
    const f = 38 + speed01 * 70 + (boosting ? 18 : 0);
    e.o1.frequency.setTargetAtTime(f, t, 0.06); e.o2.frequency.setTargetAtTime(f, t, 0.06);
    e.lp.frequency.setTargetAtTime(260 + speed01 * 420 + (boosting ? 200 : 0), t, 0.08);
    e.g.gain.setTargetAtTime(0.012 + speed01 * 0.022, t, 0.1);
    e.ng.gain.setTargetAtTime(drifting ? 0.03 : offroad && speed01 > 0.2 ? 0.02 : 0, t, 0.05); e.nb.frequency.setTargetAtTime(offroad ? 400 : 1400, t, 0.05);
  }
  stopEngine() { const e = this.engine; if (!e) return; const t = this.ctx.currentTime; e.g.gain.setTargetAtTime(0, t, 0.05); e.ng.gain.setTargetAtTime(0, t, 0.05); setTimeout(() => { try { e.o1.stop(); e.o2.stop(); e.ns.stop(); } catch { /* ya detenido */ } }, 300); this.engine = null; }
}
export const audio = new GameAudio();
import { HERO_VOICE } from '../engine/heroes.js';
export const SPECIES_VOICE = { ...HERO_VOICE, kiara: ['dog', 0.72], michi: ['cat', 1], volt: ['robot', 1], zorg: ['alien', 1], nova: ['robot', 1.4], draco: ['growl', 0.8], ronin: ['growl', 1.3], tibu: ['growl', 0.7], bao: ['growl', 1.1], catrina: ['alien', 0.7], yeti: ['growl', 0.55], tito: ['growl', 0.6], bruno: ['growl', 0.5], octavia: ['alien', 1.2], fenix: ['growl', 1.5], lumi: ['cat', 1.4] };
