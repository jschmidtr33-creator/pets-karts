import '@fontsource/lilita-one/400.css';
import '@fontsource/barlow-condensed/600.css';
import '@fontsource/barlow-condensed/700.css';
import '@fontsource/barlow-condensed/800.css';
import '@fontsource/barlow/500.css';
import '@fontsource/barlow/600.css';
import '@fontsource/barlow/700.css';
import './ui/style.css';
import { THREE, makeRenderer, studioEnv, makeKart, bakeKart, makeCharacter, glow, canvasTex, placeOnTrack } from './engine/engine.js';
import { buildWorld } from './engine/world.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { Race, ITEM_INFO } from './game/race.js';
import { gradePass } from './engine/fx.js';
import * as D from './game/data.js';
import * as PR from './game/progress.js';
import { cloud, Online } from './net/net.js';
import { loadModelParts } from './engine/models.js';
import { Platformer, WORLDS as ARC_WORLDS, LEVELS as ARC_LEVELS, ARC_HEROES, loadArcadeAssets } from './arcade/platformer.js';
import { THEMES, NATURE_FOR } from './engine/world.js';
const online = new Online();
import { audio, SPECIES_VOICE } from './audio/audio.js';

const V3 = THREE.Vector3;
const params = new URLSearchParams(location.search);
const ui = document.getElementById('ui');
const S = D.save;
let cloudT = 0; D.hooks.onPersist = () => { if (!S.pin || params.has('auto')) return; clearTimeout(cloudT); cloudT = setTimeout(() => { const { pin, ...data } = S; cloud.save(S.name, S.pin, data).catch(() => {}); }, 2500); };
const esc = (s) => String(s ?? '').replace(/[<>&"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]));
const hex = (n) => '#' + n.toString(16).padStart(6, '0');
const isTouch = matchMedia('(pointer: coarse)').matches;
const fmtT = (t) => { if (t == null) return '—'; const m = Math.floor(t / 60), s = t - m * 60; return `${m}:${s.toFixed(2).padStart(5, '0')}`; };

// ---------- íconos SVG ----------
const paw = (c = '#ffb81c', s = 26) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10.5" fill="${c}" stroke="rgba(0,0,0,.35)" stroke-width="1.2"/><path d="M13.2 4.5 7.5 13h4l-1.2 6.5L16.5 11h-4z" fill="#0b0f17"/></svg>`;
const star = (c = '#ffb81c', s = 22) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5l2.9 6 6.6.8-4.9 4.5 1.3 6.5L12 17l-5.9 3.3 1.3-6.5L2.5 9.3l6.6-.8z" fill="${c}" stroke="#0b0f17" stroke-width="1.6" stroke-linejoin="round"/></svg>`;
const lock = (s = 40) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2.5" fill="#0b0f17"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/><circle cx="12" cy="16" r="1.4" fill="#fff"/></svg>`;
const trophy = (s = 120) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3h10v4a5 5 0 0 1-10 0z" fill="#ffb81c" stroke="#0b0f17" stroke-width="1.3"/><path d="M7 5H4a3 3 0 0 0 3 4M17 5h3a3 3 0 0 1-3 4" fill="none" stroke="#ffb81c" stroke-width="1.6"/><path d="M10.5 12h3l.5 4h-4z" fill="#ff8a00"/><rect x="7.5" y="16" width="9" height="3" rx="1" fill="#ffb81c" stroke="#0b0f17" stroke-width="1.2"/><rect x="6" y="19" width="12" height="2.4" rx="1" fill="#8b5cf6" stroke="#0b0f17" stroke-width="1.2"/></svg>`;

// ---------- render principal ----------
const weakDevice = (navigator.hardwareConcurrency || 8) <= 2 || (navigator.deviceMemory || 8) <= 2; // solo equipos muy viejos arrancan en baja
if ((S.settings.qv || 0) < 2) { S.settings.qv = 2; S.settings.qualityChosen = false; S.settings.quality = 'alta'; } // reinicia la calidad elegida antes (el celular quedaba en BAJA)
let quality = S.settings.qualityChosen ? S.settings.quality : ((weakDevice && !isTouch) ? 'baja' : 'alta');
const maxPR = () => Math.min(devicePixelRatio || 1, isTouch ? (quality === 'alta' ? 2 : 1.6) : (quality === 'alta' ? 1.5 : 1.25));
const minPR = () => Math.min(devicePixelRatio || 1, isTouch ? (quality === 'alta' ? 2 : 1.6) : 0.8); // en celular la nitidez es fija: no se baja la resolución
let curPR = Math.min(devicePixelRatio || 1, isTouch ? 2 : 1.25);
const pixelRatio = () => Math.min(curPR, maxPR());
const renderer = makeRenderer(innerWidth, innerHeight, { exposure: 0.86 });
renderer.setPixelRatio(pixelRatio());
document.getElementById('stage').appendChild(renderer.domElement);
let composer, renderPass, bloomPass, aoPass = null;
function makeComposer() {
  const rt = new THREE.WebGLRenderTarget(innerWidth, innerHeight, { samples: 4, type: THREE.HalfFloatType });
  composer = new EffectComposer(renderer, rt); renderPass = new RenderPass(new THREE.Scene(), new THREE.PerspectiveCamera());
  bloomPass = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.42, 0.4, 1.6);
  composer.addPass(renderPass); aoPass = null; if (params.has('ao')) { aoPass = new GTAOPass(new THREE.Scene(), new THREE.PerspectiveCamera(), innerWidth, innerHeight); aoPass.updateGtaoMaterial({ radius: 1.6, distanceExponent: 1.5, thickness: 2, scale: 1.2, samples: 12 }); aoPass.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 12 }); aoPass.blendIntensity = 0.85; composer.addPass(aoPass); } composer.addPass(bloomPass); composer.addPass(new OutputPass()); composer.addPass(gradePass());
  const bs = bloomPass.setSize.bind(bloomPass); const bd = isTouch ? 4 : 2; bloomPass.setSize = (w, h) => bs(Math.round(w / bd), Math.round(h / bd)); // brillo a resolución reducida (más barato en celular)
  composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(innerWidth, innerHeight);
}
makeComposer();
function setQuality(q) { quality = q; applyPR(); }
const fpsEl = params.has('fps') ? Object.assign(document.body.appendChild(document.createElement('div')), { style: 'position:fixed;left:50%;top:6px;transform:translateX(-50%);z-index:99;background:rgba(0,0,0,.6);color:#9ff2a0;font:800 13px monospace;padding:3px 8px;border-radius:8px;pointer-events:none' }) : null;
function drawArc(scene, cam) { syncSize(); cam.aspect = lastW / lastH; cam.updateProjectionMatrix(); bloomPass.enabled = quality === 'alta'; renderPass.scene = scene; renderPass.camera = cam; if (aoPass) aoPass.enabled = false; composer.render(); }
function draw(scene, cam) { syncSize(); cam.aspect = lastW / lastH; cam.updateProjectionMatrix(); bloomPass.enabled = quality === 'alta'; renderPass.scene = scene; renderPass.camera = cam; if (aoPass) { aoPass.enabled = quality === 'alta'; aoPass.scene = scene; aoPass.camera = cam; } composer.render(); }
function applyPR() { syncSize(true); }
let lastW = 0, lastH = 0;
const viewSize = () => { const vv = window.visualViewport; return [Math.round(vv ? vv.width : innerWidth), Math.round(vv ? vv.height : innerHeight)]; };
function syncSize(force) { const [w, h] = viewSize(); if (!force && w === lastW && h === lastH) return; lastW = w; lastH = h; renderer.setPixelRatio(pixelRatio()); renderer.setSize(w, h); composer.setPixelRatio(pixelRatio()); composer.setSize(w, h); }
addEventListener('resize', () => syncSize()); addEventListener('orientationchange', () => { setTimeout(() => syncSize(true), 250); setTimeout(() => syncSize(true), 800); }); window.visualViewport?.addEventListener('resize', () => syncSize());

// ---------- miniaturas 3D para la interfaz ----------
const snapR = makeRenderer(360, 360, { alpha: true, exposure: 1.0, antialias: true }); snapR.shadowMap.enabled = false; const snapEnv = studioEnv(snapR);
const cache = {};
function snap(key, build, camPos, look, fov = 30) {
  if (cache[key]) return cache[key];
  const s = new THREE.Scene(); s.environment = snapEnv; s.environmentIntensity = 0.8;
  const k = new THREE.DirectionalLight(0xfff2e0, 2.6); k.position.set(2, 3, 4); s.add(k); const rim = new THREE.DirectionalLight(0xff9ad5, 1.6); rim.position.set(-3, 2, -2); s.add(rim);
  s.add(build()); const cam = new THREE.PerspectiveCamera(fov, 1, 0.1, 80); cam.position.set(...camPos); cam.lookAt(...look);
  snapR.setClearColor(0, 0); snapR.render(s, cam); return (cache[key] = snapR.domElement.toDataURL('image/png'));
}
const portrait = (id) => snap('p' + id, () => { const c = makeCharacter(id); c.rotation.y = 0.25; return c; }, [0.4, 1.15, 3.6], [0, 0.85, 0]);
const itemIcon = (id) => snap('i' + id, () => { const o = ITEM_INFO[id].make(); o.rotation.x += 0.25; o.rotation.y -= 0.5; return o; }, [0, 0.15, 4.0], [0, 0, 0], 32);
const kartIcon = (body, locked) => snap('k' + body + locked, () => { const k = makeKart(S.char || 'kiara', { body, noDriver: true, silhouette: locked }); k.rotation.y = -0.6; return k; }, [3.5, 3.2, 6.5], [0, 0.8, 0], 34);

// ---------- escenas de menú ----------
let menuWorld = null, menuScene = null; const menuCam = new THREE.PerspectiveCamera(44, 1, 0.1, 5000);
function buildMenuScene() {
  menuScene = new THREE.Scene(); const t = D.TRACKS[0]; const curve = new THREE.CatmullRomCurve3(t.pts.map(([x, z]) => new V3(x * 1.25, 0, z * 1.25)), true, 'centripetal');
  menuWorld = buildWorld(menuScene, renderer, { theme: 'park', curve, treeCount: quality === 'baja' || isTouch ? 220 : 420, grass: quality === 'baja' || isTouch ? 1500 : 6000, shadowSize: quality === 'baja' ? 1024 : 2048, banners: [0.035, 0.2, 0.42, 0.7], sunElev: 22, sunAz: 120 });
  for (const [id, u, lat] of [['kiara', 0.985, -3.2], ['michi', 0.985, 3.2], ['volt', 0.972, -6], ['draco', 0.972, 0], ['zorg', 0.972, 6], ['nova', 0.96, -3.2], ['tibu', 0.96, 3.2]]) { const k = bakeKart(makeKart(id)); placeOnTrack(k, curve, u, lat); menuScene.add(k); }
  const f = placeOnTrack(new THREE.Object3D(), curve, 0.004, 0); menuWorld.aimSun(f.p); menuWorld.focus = f;
  const hp = placeOnTrack(new THREE.Object3D(), curve, 0.03, 0); menuWorld.heroAt = hp;
  const ring = new THREE.Mesh(new THREE.RingGeometry(2.9, 3.4, 64), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.2, 0.5, 2.4), toneMapped: false, transparent: true, opacity: 0.8, depthWrite: false })); ring.rotation.x = -Math.PI / 2; ring.position.copy(hp.p).setY(0.06); menuScene.add(ring);
  const disc = new THREE.Mesh(new THREE.CircleGeometry(3.2, 48), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.16, depthWrite: false })); disc.rotation.x = -Math.PI / 2; disc.position.copy(hp.p).setY(0.05); menuScene.add(disc); menuWorld.heroRing = ring;
}
let menuHero = null, menuHeroKey = '';
function kartShow() { const H = menuWorld.heroAt; const bodies = D.KARTS.map(k => k.id); const chars = ['kiara', 'michi', 'volt', 'nova', 'bao', 'zorg', 'ronin', 'tibu', 'draco']; bodies.forEach((bd, i) => { const m = bakeKart(makeKart(chars[i % chars.length], { body: bd })); const col = i % 4, row = Math.floor(i / 4); m.position.copy(H.p).addScaledVector(H.n, (col - 1.5) * 5.2).addScaledVector(H.t, -row * 7); m.rotation.y = Math.atan2(H.t.x, H.t.z) + 0.6; menuScene.add(m); }); menuHero.visible = false; app.kartShow = true; }
function setMenuHero() { if (!menuScene || !menuWorld.heroAt) return; const look = D.kartLook(); const key = S.char + '|' + S.kart + '|' + JSON.stringify(look); if (key === menuHeroKey) return; menuHeroKey = key; if (menuHero) menuScene.remove(menuHero); menuHero = bakeKart(makeKart(S.char || 'kiara', { body: S.kart, ...look })); menuHero.position.copy(menuWorld.heroAt.p); menuHero.rotation.y = Math.atan2(menuWorld.heroAt.t.x, menuWorld.heroAt.t.z); menuHero.scale.setScalar(1.05); menuScene.add(menuHero); }
let studio = null;
function buildStudio() {
  const sc = new THREE.Scene(); sc.environment = studioEnv(renderer); sc.environmentIntensity = 0.45;
  const bg = canvasTex(64, 512, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#06080c'); gr.addColorStop(0.55, '#141b27'); gr.addColorStop(1, '#3a2414'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  sc.add(new THREE.Mesh(new THREE.SphereGeometry(200, 48, 24), new THREE.MeshBasicMaterial({ map: bg, side: THREE.BackSide })));
  const floor = new THREE.Mesh(new THREE.CircleGeometry(120, 64), new THREE.MeshPhysicalMaterial({ color: 0x14181f, roughness: 0.22, clearcoat: 1 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; sc.add(floor);
  const plat = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 5.6, 0.6, 80), new THREE.MeshPhysicalMaterial({ color: 0x2a2f3a, roughness: 0.25, metalness: 0.6, clearcoat: 1 })); plat.position.y = 0.3; plat.receiveShadow = true; sc.add(plat);
  for (const [R, c] of [[5.45, [3.2, 1.6, 0.2]], [5.95, [3, 0.3, 0.2]]]) { const t = new THREE.Mesh(new THREE.TorusGeometry(R, 0.07, 12, 140), glow(...c)); t.rotation.x = Math.PI / 2; t.position.y = R < 5.6 ? 0.62 : 0.05; sc.add(t); }
  const key = new THREE.DirectionalLight(0xfff0e6, 2.3); key.position.set(6, 12, 8); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); const ks = key.shadow.camera; ks.left = ks.bottom = -8; ks.right = ks.top = 8; sc.add(key);
  const r1 = new THREE.PointLight(0xff7a2e, 120, 30); r1.position.set(-6, 4, -5); sc.add(r1); const r2 = new THREE.PointLight(0x5aa8ff, 120, 30); r2.position.set(6, 3, -6); sc.add(r2); sc.add(new THREE.HemisphereLight(0xdfe6f0, 0x14181f, 0.3));
  const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 500); const pivot = new THREE.Group(); pivot.position.y = 0.6; sc.add(pivot);
  let cur = null; const st = { scene: sc, cam, offset: [0, 0],
    set(id, body, driver = true, look = D.kartLook()) { if (cur) pivot.remove(cur); cur = bakeKart(makeKart(id, { body, noDriver: !driver, ...look })); pivot.add(cur); },
    update(dt) { pivot.rotation.y += dt * 0.5; const a = innerWidth / innerHeight; cam.position.set(-1, 4.6, 17 * Math.max(1, 1.5 / a)); cam.lookAt(0, 1.9, 0); cam.setViewOffset(innerWidth, innerHeight, -innerWidth * st.offset[0], innerHeight * st.offset[1], innerWidth, innerHeight); } };
  return st;
}

// ---------- controles ----------
const keys = {}; let itemQueued = false;
const KEYMAP = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', Space: 'up', ShiftLeft: 'drift', ShiftRight: 'drift', KeyE: 'item', KeyX: 'item', KeyK: 'item', Enter: 'item' };
addEventListener('keydown', (e) => { if (e.repeat) return; audio.init(); const k = KEYMAP[e.code]; if (app.mode === 'race' && k) { e.preventDefault(); keys[k] = true; if (k === 'item') itemQueued = true; } if ((e.code === 'Escape' || e.code === 'KeyP') && app.mode === 'race') togglePause(); if (e.code === 'KeyM') { toggleMusic(); toast(S.settings.music ? 'Música activada' : 'Música quitada'); } });
addEventListener('keyup', (e) => { const k = KEYMAP[e.code]; if (k) keys[k] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; if (app.mode === 'race' && app.race && !app.race.paused && app.race.state !== 'finished') togglePause(); });
let padPrev = {};
function readInput() {
  const inp = { up: !!keys.up || touchState.auto, down: !!keys.down, left: !!keys.left || touchState.left, right: !!keys.right || touchState.right, drift: !!keys.drift || touchState.drift, itemEdge: itemQueued };
  itemQueued = false;
  if (swipe.id !== null) { const dx = swipe.x - swipe.x0; inp.steerAmt = -Math.max(-1, Math.min(1, dx / 70)); inp.drift = inp.drift || Math.abs(dx) > 95; }
  const gp = navigator.getGamepads ? [...navigator.getGamepads()].find(Boolean) : null;
  if (gp) { const ax = gp.axes[0] || 0; if (Math.abs(ax) > 0.2) inp.steerAmt = -ax; const b = (i) => gp.buttons[i]?.pressed; inp.up ||= b(0) || b(7); inp.down ||= b(6); inp.drift ||= b(5) || b(4); const it = b(1) || b(2); if (it && !padPrev.it) inp.itemEdge = true; padPrev.it = it; if (b(9) && !padPrev.st) togglePause(); padPrev.st = b(9); }
  return inp;
}
const touchState = { left: false, right: false, drift: false, auto: false };
const swipe = { id: null, x0: 0, x: 0, t0: 0, moved: false };
function swipeControls() {
  const zone = document.getElementById('swipeZone'); if (!zone) return;
  const down = (e) => { audio.init(); swipe.id = e.pointerId; swipe.x0 = swipe.x = e.clientX; swipe.t0 = performance.now(); swipe.moved = false; zone.setPointerCapture?.(e.pointerId); };
  const move = (e) => { if (e.pointerId !== swipe.id) return; swipe.x = e.clientX; if (Math.abs(swipe.x - swipe.x0) > 12) swipe.moved = true; };
  const up = (e) => { if (e.pointerId !== swipe.id) return; if (!swipe.moved && performance.now() - swipe.t0 < 260) itemQueued = true; swipe.id = null; touchState.steer = 0; touchState.drift = false; };
  zone.addEventListener('pointerdown', down); zone.addEventListener('pointermove', move); zone.addEventListener('pointerup', up); zone.addEventListener('pointercancel', up);
}
function touchControls() {
  if (!isTouch) return ''; touchState.auto = true;
  if (innerHeight > innerWidth) return `<div class="touch"><div id="swipeZone" style="position:absolute;left:0;right:0;bottom:0;height:62%;pointer-events:auto;touch-action:none"></div>
    <div id="swipeHint" class="dark" style="position:absolute;left:50%;bottom:calc(14vh + 40px);transform:translateX(-50%);padding:10px 16px;text-align:center;font-weight:600;font-size:14px;line-height:1.5;pointer-events:none;transition:opacity .6s">Desliza para girar · Desliza fuerte para derrapar<br>Toca para usar el premio</div></div>`;
  return `<div class="touch" id="touch">
    <button class="tb" data-t="left" style="left:3vw;bottom:5vh;width:88px;height:88px" aria-label="Izquierda"><svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg></button>
    <button class="tb" data-t="right" style="left:calc(3vw + 104px);bottom:5vh;width:88px;height:88px" aria-label="Derecha"><svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5l7 7-7 7"/></svg></button>
    <button class="tb" data-t="drift" style="right:3vw;bottom:5vh;width:96px;height:96px">DERRAPE</button>
    <button class="tb" data-t="item" style="right:calc(3vw + 110px);bottom:7vh;width:76px;height:76px">PREMIO</button>
    <button class="tb" data-t="down" style="right:calc(3vw + 20px);bottom:calc(5vh + 110px);width:64px;height:64px">FRENO</button></div>`;
}
function bindTouch() {
  document.querySelectorAll('#touch .tb').forEach(b => { const t = b.dataset.t;
    const on = (e) => { e.preventDefault(); audio.init(); b.classList.add('on'); if (t === 'item') itemQueued = true; else if (t === 'down') { keys.down = true; touchState.auto = false; } else touchState[t] = true; };
    const off = (e) => { e.preventDefault(); b.classList.remove('on'); if (t === 'down') { keys.down = false; touchState.auto = true; } else if (t !== 'item') touchState[t] = false; };
    b.addEventListener('pointerdown', on); b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off); b.addEventListener('pointerleave', off); });
}

// ---------- utilidades de UI ----------
const app = { mode: 'menu', view: 'boot', race: null, gp: null, menuT: 0 };
function screen(html, cls = '') { ui.innerHTML = `<div class="scr ${cls}">${html}</div>`; ui.querySelectorAll('[data-sfx]').forEach(b => b.addEventListener('pointerenter', () => audio.sfx('click'))); ui.querySelectorAll('button').forEach(b => b.addEventListener('pointerdown', () => haptic(12))); return ui.firstChild; }
let clickLock = 0; // evita que el toque de "empezar" active el botón que queda debajo
function on(sel, fn) { ui.querySelectorAll(sel).forEach(el => el.addEventListener('click', (e) => { if (performance.now() < clickLock) return; audio.init(); fn(el, e); })); }
let notifyT = 0; function notify(list, col = '#2fbf71') { const now = Date.now(); notifyT = Math.max(notifyT, now); for (const t of list) { setTimeout(() => { audio.sfx('unlock'); toast(t, col); }, notifyT - now + 400); notifyT += 2700; } }
function toast(text, col = '#ff3b30') { const t = document.createElement('div'); t.className = 'toast dark'; t.style.borderColor = col; t.textContent = text; ui.appendChild(t); setTimeout(() => t.remove(), 2600); }
const chipsHtml = () => `<div class="lb-cur"><div class="lb-pill">${star('#ffb81c', 22)}<span>${D.totalStars()}/${D.MAX_STARS}</span></div><div class="lb-pill" title="Monedas">${paw('#ffc93c', 22)}<span>${S.paws.toLocaleString('es')}</span></div></div>`;
function loading(text = 'Cargando pista…') { const d = document.createElement('div'); d.className = 'scr modal'; d.style.background = 'rgba(6,8,12,.88)'; d.innerHTML = `<div style="text-align:center"><div style="animation:pulse 1s infinite">${paw('#ff3b30', 72)}</div><div class="bung" style="font-size:28px;margin-top:10px">${text}</div></div>`; ui.appendChild(d); return d; }

// ---------- música sí/no ----------
const musicLabel = () => (S.settings.music > 0 ? '♪ MÚSICA: SÍ' : '♪ MÚSICA: NO');
const musicIc = () => S.settings.music > 0 ? ICO.music : ICO.mute;
const ICO = {
  trophy: '<svg viewBox="0 0 24 24"><path d="M7 3h10v3h3.5v2.5A4.5 4.5 0 0 1 16.2 13 5.5 5.5 0 0 1 13 15.6V18h3.5v3h-9v-3H11v-2.4A5.5 5.5 0 0 1 7.8 13 4.5 4.5 0 0 1 3.5 8.5V6H7zm0 5H5.5v.5A2.5 2.5 0 0 0 7.2 10.9 8 8 0 0 1 7 9zm10 0v1a8 8 0 0 1-.2 1.9 2.5 2.5 0 0 0 1.7-2.4V8z"/></svg>',
  flag: '<svg viewBox="0 0 24 24"><path d="M5 2h2v20H5zM8 3h12l-3 4.5L20 12H8z"/></svg>',
  clock: '<svg viewBox="0 0 24 24"><path d="M9 1h6v2.2h-2v1.9A8.5 8.5 0 1 1 11 5.1V3.2H9zm3 6a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zm-.9 2h1.8v4.6l3 1.8-.9 1.5-3.9-2.3zM18.6 4.6l1.4-1.4 1.8 1.8-1.4 1.4z"/></svg>',
  globe: '<svg viewBox="0 0 24 24"><path d="M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20zm-1.3 2.1A8 8 0 0 0 4.3 9.5H8c.4-2.1 1.3-4 2.7-5.4zm2.6 0c1.4 1.4 2.3 3.3 2.7 5.4h3.7a8 8 0 0 0-6.4-5.4zM12 4.6C10.9 5.8 10.2 7.5 9.9 9.5h4.2c-.3-2-1-3.7-2.1-4.9zM4 11.5a8 8 0 0 0 .3 2h3.6a17 17 0 0 1 0-2zm5.8 0a15 15 0 0 0 0 2h4.4a15 15 0 0 0 0-2zm6.3 0a17 17 0 0 1 0 2h3.6a8 8 0 0 0 0-2zM4.9 15.5a8 8 0 0 0 5.8 4.4c-1.3-1.3-2.2-2.8-2.7-4.4zm5.2 0c.4 1.5 1 2.8 1.9 3.9.9-1.1 1.5-2.4 1.9-3.9zm5.9 0c-.5 1.6-1.4 3.1-2.7 4.4a8 8 0 0 0 5.8-4.4z"/></svg>',
  wrench: '<svg viewBox="0 0 24 24"><path d="M21.7 6.3a6 6 0 0 1-7.9 7.4L6.4 21a2.4 2.4 0 0 1-3.4-3.4l7.3-7.4a6 6 0 0 1 7.4-7.9L14 6l.6 3.4L18 10z"/></svg>',
  target: '<svg viewBox="0 0 24 24"><path d="M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20zm0 3a7 7 0 1 0 0 14 7 7 0 0 0 0-14zm0 3a4 4 0 1 1 0 8 4 4 0 0 1 0-8zm0 2.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3z"/></svg>',
  gear: '<svg viewBox="0 0 24 24"><path d="M10.3 2h3.4l.5 2.6 1.9.8 2.2-1.5 2.4 2.4-1.5 2.2.8 1.9 2.6.5v3.4l-2.6.5-.8 1.9 1.5 2.2-2.4 2.4-2.2-1.5-1.9.8-.5 2.6h-3.4l-.5-2.6-1.9-.8-2.2 1.5-2.4-2.4 1.5-2.2-.8-1.9L2 13.7v-3.4l2.6-.5.8-1.9-1.5-2.2 2.4-2.4 2.2 1.5 1.9-.8zM12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7z"/></svg>',
  people: '<svg viewBox="0 0 24 24"><path d="M9 4a3.5 3.5 0 1 1 0 7 3.5 3.5 0 0 1 0-7zm7.5 1a3 3 0 1 1 0 6 3 3 0 0 1 0-6zM2 19c0-3.3 3-5.5 7-5.5s7 2.2 7 5.5v1H2zm15.2-5.4c2.8.3 4.8 2 4.8 4.4v1h-4.3v-1c0-1.7-.2-3.2-.5-4.4z"/></svg>',
  play: '<svg viewBox="0 0 24 24"><path d="M7 4.5v15a1 1 0 0 0 1.5.9l12-7.5a1 1 0 0 0 0-1.8l-12-7.5A1 1 0 0 0 7 4.5z"/></svg>',
  music: '<svg viewBox="0 0 24 24"><path d="M9 4.5 20 2v13.5a3 3 0 1 1-2-2.8V6.6l-7 1.6v9.3a3 3 0 1 1-2-2.8z"/></svg>',
  mute: '<svg viewBox="0 0 24 24"><path d="M3 9h4l5-4.5v15L7 15H3zm12.6.2 1.4-1.4 2 2 2-2 1.4 1.4-2 2 2 2-1.4 1.4-2-2-2 2-1.4-1.4 2-2z"/></svg>',
  run: '<svg viewBox="0 0 24 24"><path d="M14.5 2.5a2.2 2.2 0 1 1 0 4.4 2.2 2.2 0 0 1 0-4.4zM9.6 8.2l3.9-.9c.9-.2 1.7.2 2.1 1l1.6 3.2 3 1-.6 2-3.9-1.3-1-2-1.3 4 2.6 2.3V23h-2.2v-5.2l-3-2.5-1.2 3.7L4.3 20l-.5-2.1 4.4-.9 2.1-6.4-1.9.5-1.4 2.7-2-1 1.9-3.6z"/></svg>',
  chev: '<svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7-1.6-1.6L12.8 12 7.4 6.6z"/></svg>'
};
const musicBtn = () => `<button class="lb-ic" data-music="ic" aria-label="Activar o quitar la música">${musicIc()}</button>`;
function toggleMusic() { if (S.settings.music > 0) { S.settings.lastMusic = S.settings.music; S.settings.music = 0; } else S.settings.music = S.settings.lastMusic || 0.6; audio.setVolumes(S.settings.music, S.settings.sfx); D.persist(); document.querySelectorAll('[data-music]').forEach(b => { if (b.dataset.music === 'ic') b.innerHTML = musicIc(); else b.textContent = musicLabel(); }); const mu = document.getElementById('mu'); if (mu) mu.value = S.settings.music; }
document.addEventListener('click', (e) => { if (e.target.closest('[data-music]')) { audio.init(); toggleMusic(); } });

// ---------- pantallas ----------
const rrLogo = () => `<div class="rr-logo"><div class="row"><span class="rr-word a">RUSH</span><span class="rr-amp">&amp;</span><span class="rr-word b">RUN</span></div><div class="rr-tag">KARTS · AVENTURA · ARCADE</div></div>`;
const rrBits = () => `<div class="rr-bits">${Array.from({ length: 26 }, (_, i) => `<i style="left:${(i * 37) % 100}%;background:${['#ffd23f', '#ff3d7f', '#22e1ff', '#8cff4a', '#8b5cf6'][i % 5]};animation-duration:${7 + (i * 13) % 9}s;animation-delay:-${(i * 7) % 9}s;width:${8 + (i * 5) % 12}px;height:${8 + (i * 5) % 12}px;border-radius:${i % 3 ? 4 : 50}%"></i>`).join('')}</div>`;
function showBoot() {
  app.view = 'boot';
  screen(`<div class="shade"></div>${rrLogo()}
  ${rrBits()}<div class="rr-press">${isTouch ? '¡TOCA PARA JUGAR!' : '¡PRESIONA CUALQUIER TECLA!'}</div>`);
  const go = (ev) => { clickLock = performance.now() + 500; if (ev && ev.type === 'pointerdown') { const eat = (c) => { c.stopPropagation(); c.preventDefault(); }; addEventListener('click', eat, { capture: true, once: true }); setTimeout(() => removeEventListener('click', eat, { capture: true }), 2500); } removeEventListener('keydown', go); removeEventListener('pointerdown', go); audio.init(); audio.setVolumes(S.settings.music, S.settings.sfx); audio.playMusic('menu'); audio.sfx('select'); if (D.hasProfile() && S.pin) { syncCloud(); showTitle(); } else showName(); };
  setTimeout(() => { addEventListener('keydown', go); addEventListener('pointerdown', go); }, 200);
}
function showName() {
  app.view = 'name'; const names = D.profileNames();
  screen(`<div class="shade"></div><div class="modal"><div class="dark" style="width:min(470px,92vw);padding:24px 26px;display:flex;flex-direction:column;gap:12px">
    <div class="bung" style="font-size:32px;color:#ffb81c">¿QUIÉN JUEGA?</div>
    <div style="font-weight:700;font-size:14.5px;color:#c9d2e0">Tu nombre y una clave de 4 números guardan tus monedas, carros, pilotos y récords en la nube. Con ellos sigues tu partida en cualquier celular o computador.</div>
    <input id="nm" maxlength="16" autocomplete="nickname" placeholder="Tu nombre" value="${esc(S.name)}" style="font:700 22px Barlow,sans-serif;padding:12px 14px;border-radius:10px;border:2px solid rgba(255,255,255,.3);background:rgba(0,0,0,.35);color:#fff;outline:none">
    <input id="pin" maxlength="4" inputmode="numeric" pattern="[0-9]*" autocomplete="off" placeholder="Clave de 4 números" value="${esc(S.pin || '')}" style="font:700 22px Barlow,sans-serif;letter-spacing:6px;padding:12px 14px;border-radius:10px;border:2px solid rgba(255,255,255,.3);background:rgba(0,0,0,.35);color:#fff;outline:none">
    <button class="btn primary" id="go" data-sfx>¡A CORRER!</button>
    ${names.length ? `<div style="font-weight:800;font-size:13px;color:#aab4c8;margin-top:4px">EN ESTE DISPOSITIVO:</div><div style="display:flex;flex-wrap:wrap;gap:8px">${names.map(n => `<button class="btn" data-p="${esc(n)}" style="padding:8px 14px;font-size:15px" data-sfx>${esc(n)}</button>`).join('')}</div>` : ''}
  </div></div>`);
  const inp = ui.querySelector('#nm'), pin = ui.querySelector('#pin'); setTimeout(() => inp.focus(), 50);
  pin.addEventListener('input', () => { pin.value = pin.value.replace(/\D/g, '').slice(0, 4); });
  let busy = false;
  const go = async () => {
    const name = inp.value.trim(), p = pin.value.trim(); if (busy) return;
    if (!name) { audio.sfx('wrong'); toast('Escribe tu nombre'); inp.focus(); return; }
    if (!/^\d{4}$/.test(p)) { audio.sfx('wrong'); toast('La clave debe tener 4 números'); pin.focus(); return; }
    busy = true; ui.querySelector('#go').textContent = 'CONECTANDO…';
    try { const r = await cloud.login(name, p); D.adoptProfile(r.name, r.data, p); toast(r.created ? '¡Bienvenido, ' + S.name + '! Tu cuenta quedó creada' : '¡Hola de nuevo, ' + S.name + '!', '#2fbf71'); if (r.created) D.persist(); }
    catch (err) { busy = false; ui.querySelector('#go').textContent = '¡A CORRER!'; if (err.status === 401 || err.status === 400) { audio.sfx('wrong'); toast(err.message); return; } D.loadProfile(name); S.pin = p; D.persist(); toast('Sin conexión: por ahora se guarda solo en este dispositivo', '#ffb81c'); }
    audio.setVolumes(S.settings.music, S.settings.sfx); audio.sfx('select'); showTitle();
  };
  on('#go', go); for (const el of [inp, pin]) el.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); e.stopPropagation(); });
  on('[data-p]', (el) => { const n = el.dataset.p; inp.value = n; const ps = JSON.parse(localStorage.getItem('racekarts.profiles.v1') || '{}'); pin.value = ps[n]?.pin || ''; if (pin.value) go(); else pin.focus(); });
}
// al abrir el juego, trae la versión más nueva de la nube
// felicitaciones enviadas desde el servidor
function showCheer(text) {
  audio.sfx('unlock'); const d = document.createElement('div'); d.className = 'cheer';
  d.style.cssText = 'position:fixed;inset:0;z-index:60;display:flex;align-items:center;justify-content:center;pointer-events:auto;background:rgba(6,8,12,.35)';
  const conf = Array.from({ length: 70 }, () => { const c = ['#ffb81c', '#ff3b30', '#19d3c5', '#2fbf71', '#b57cff', '#ff8fd8'][Math.floor(Math.random() * 6)]; return `<i style="position:absolute;left:${Math.random() * 100}%;top:-20px;width:${6 + Math.random() * 8}px;height:${10 + Math.random() * 10}px;background:${c};border-radius:2px;transform:rotate(${Math.random() * 360}deg);animation:cheerFall ${2.2 + Math.random() * 2.5}s ${Math.random() * 1.2}s linear forwards"></i>`; }).join('');
  d.innerHTML = `<style>@keyframes cheerFall{to{transform:translateY(110vh) rotate(720deg)}}@keyframes cheerPop{0%{transform:scale(.3);opacity:0}60%{transform:scale(1.08);opacity:1}100%{transform:scale(1)}}</style><div style="position:absolute;inset:0;overflow:hidden;pointer-events:none">${conf}</div>
    <div class="dark" style="position:relative;padding:28px 34px;max-width:min(680px,92vw);text-align:center;animation:cheerPop .6s ease-out;border:3px solid #ffb81c;box-shadow:0 0 40px rgba(255,184,28,.45)"><div style="font-size:54px;line-height:1">🏆</div><div class="bung" style="font-size:clamp(30px,6vw,54px);line-height:1.05;color:#ffb81c;margin-top:8px">${esc(text)}</div><div style="font-weight:800;color:#c9d2e0;margin-top:12px;font-size:14px">Toca para seguir jugando</div></div>`;
  document.body.appendChild(d); const close = () => d.remove(); d.onclick = close; setTimeout(close, 9000);
}
function checkMessages() {
  if (!S.name || params.has('auto')) return; let seen = []; try { seen = JSON.parse(localStorage.getItem('racekarts.seenMsg') || '[]'); } catch { /* nada */ }
  cloud.msgs(S.name).then(list => { const m = list.find(x => !seen.includes(x.id)); if (!m) return; seen.push(m.id); try { localStorage.setItem('racekarts.seenMsg', JSON.stringify(seen)); } catch { /* nada */ } showCheer(m.text); }).catch((e) => console.warn('msg', e));
}
setInterval(checkMessages, 20000);
function syncCloud() { if (!S.pin || !S.name) return; cloud.login(S.name, S.pin).then(r => { if (r.data && (r.data.updated || 0) > (S.updated || 0)) { D.adoptProfile(r.name, r.data, S.pin); if (app.view === 'title') showTitle(); } else if (!r.data || (r.data.updated || 0) < (S.updated || 0)) D.persist(); }).catch(() => {}); }
function showTitle() { app.mission = null;
  setTimeout(checkMessages, 1200);
  app.view = 'title'; app.mode = 'menu'; audio.playMusic('menu'); setMenuHero(); if (params.has('kartshow') && !app.kartShow) { kartShow(); ui.innerHTML = ''; }
  const th = (id) => { const t = D.TRACKS.find(x => x.id === id); return `./thumbs/${t ? (t.thumb || t.id) : 'parque'}.jpg`; };
  const st = D.totalStars(), pct = Math.round(st / D.MAX_STARS * 100); const lvl = 1 + Math.floor(Math.sqrt(st * 2)); const pend = PR.pendingCount();
  const ch = D.CHARS[S.char] || D.CHARS.kiara; const kt = D.KARTS.find(k => k.id === S.kart) || D.KARTS[0];
  const arcDone = AW.reduce((a, w) => a + wDone(w), 0), arcTot = AW.reduce((a, w) => a + w.ms.length, 0);
  screen(`<div class="lb-shade"></div>
  <div class="lb-top">
    <button class="lb-prof" id="who" data-sfx><span class="av" style="background:${hex((ch.kart || [0x8b5cf6])[0])}"><img src="${portrait(S.char)}" alt=""><b class="lv">${lvl}</b></span><span class="pi"><span class="pn">${esc(S.name || 'Jugador')}</span><span class="pb"><i style="width:${Math.max(4, pct)}%"></i></span><span class="ps">Nivel ${lvl} · ${pct}% del juego</span></span></button>
    <div class="lb-cur"><div class="lb-pill">${star('#ffb81c', 22)}<span>${st}</span></div><div class="lb-pill">${paw('#ffc93c', 22)}<span>${S.paws.toLocaleString('es')}</span></div><button class="lb-ic" data-music="ic" aria-label="Música">${musicIc()}</button></div>
  </div>
  <div class="lb-logo">${rrLogo()}</div>
  <div class="lb-hero"><button class="lb-tag" id="sel" data-sfx><span class="hn">${esc(ch.name)}</span><span class="hk">${esc(kt.name)}</span><span class="hc">CAMBIAR ${ICO.chev}</span></button></div>
  <div class="lb-modes">
    <button class="lb-play" id="adv" data-sfx><span class="img" style="background-image:url(${th('cumbre')})"></span><span class="gl"></span><span class="pc">${ICO.play}</span><span class="tx"><span class="k">MODO AVENTURA</span><span class="n">JUGAR</span><span class="d">${D.CUPS.length} copas · ${st}/${D.MAX_STARS} estrellas</span></span></button>
    <div class="lb-grid">
      <button class="lb-card c-arc" id="arc" data-sfx><span class="img" style="background-image:url(${th('volcan')})"></span><span class="ico">${ICO.flag}</span><span class="n">Arcade</span><span class="d">${arcDone}/${arcTot} misiones</span></button>
      <button class="lb-card c-onl" id="onl" data-sfx><span class="img" style="background-image:url(${th('nebulosa')})"></span><span class="ico">${ICO.globe}</span><span class="n">Online</span><span class="d">Juega con amigos</span></button>
      <button class="lb-card c-free" id="free" data-sfx><span class="img" style="background-image:url(${th('playa')})"></span><span class="ico">${ICO.trophy}</span><span class="n">Carrera libre</span><span class="d">Elige pista</span></button>
      <button class="lb-card c-tt" id="tt" data-sfx><span class="img" style="background-image:url(${th('neon')})"></span><span class="ico">${ICO.clock}</span><span class="n">Contrarreloj</span><span class="d">Ranking mundial</span></button>
      <button class="lb-card c-plat" id="plat" data-sfx><span class="img" style="background-image:url(./arcade/thumbs/jungla.jpg)"></span><span class="ico">${ICO.run}</span><span class="n">Aventura a pie</span><span class="d">Corre, salta y gira · ${totalGems()} gemas</span></button>
    </div>
  </div>
  <nav class="lb-nav">
    <button id="gar" data-sfx>${ICO.wrench}<span>Garaje</span></button>
    <button id="sel2" data-sfx>${ICO.people}<span>Pilotos</span></button>
    <button id="ret" data-sfx>${ICO.target}<span>Retos</span>${pend ? `<b class="bd">${pend}</b>` : ''}</button>
    <button id="opt" data-sfx>${ICO.gear}<span>Opciones</span></button>
  </nav>`);
  on('#adv', () => { audio.sfx('select'); app.tt = false; showMap(); }); on('#arc', () => { audio.sfx('select'); showArcade(); }); on('#free', () => { audio.sfx('select'); app.tt = false; showSelect(() => showTrackPick()); }); on('#tt', () => { audio.sfx('select'); app.tt = true; showSelect(() => showTrackPick(true)); }); on('#gar', () => { audio.sfx('select'); showGarage(); }); on('#who', () => { audio.sfx('select'); showName(); }); on('#ret', () => { audio.sfx('select'); showChallenges('d'); });
  const pick = () => { audio.sfx('select'); app.tt = false; showSelect(() => showTitle()); }; on('#sel', pick); on('#sel2', pick);
  PR.checkAchievements(); if (PR.giftReady()) setTimeout(() => { if (app.view === 'title') showGift(); }, 500); on('#opt', () => { audio.sfx('select'); showOptions(); });
  on('#onl', () => { audio.sfx('select'); app.tt = false; showOnline(); });
  on('#plat', () => { audio.sfx('select'); showPlat(); });
  ui.querySelector('#adv').focus();
}
function showGift() {
  const { n, pay } = PR.giftPreview(); const d = document.createElement('div'); d.className = 'scr modal'; d.style.background = 'rgba(6,8,12,.7)';
  d.innerHTML = `<div class="dark" style="width:min(520px,92vw);padding:24px 26px;text-align:center"><div class="bung" style="font-size:32px;color:#ffb81c">PREMIO DIARIO</div>
    <div style="font-weight:700;color:#c9d2e0;margin:4px 0 14px">Entra cada día para que el premio crezca. Racha: <b style="color:#fff">${n} ${n === 1 ? 'día' : 'días'}</b></div>
    <div style="display:grid;grid-template-columns:repeat(7,1fr);gap:6px">${PR.DAILY_GIFT.map((v, i) => { const cur = i === (n - 1) % 7; const past = i < (n - 1) % 7; return `<div style="padding:8px 2px;border-radius:10px;background:${cur ? 'linear-gradient(180deg,#ffcf4a,#ff8a00)' : past ? 'rgba(47,191,113,.3)' : 'rgba(255,255,255,.08)'};color:${cur ? '#0b0f17' : '#fff'};font-weight:900;font-size:12px"><div>DÍA ${i + 1}</div><div style="font-size:15px">${past ? '✓' : v}</div></div>`; }).join('')}</div>
    <button class="btn primary" id="gift" style="margin-top:16px;width:100%;display:flex;align-items:center;justify-content:center;gap:8px">${paw('#fff3c4', 22)} RECLAMAR ${pay} MONEDAS</button></div>`;
  ui.appendChild(d); d.querySelector('#gift').onclick = () => { audio.init(); PR.claimGift(); audio.sfx('buy'); d.remove(); showTitle(); toast('+' + pay + ' monedas', '#2fbf71'); };
}
function showChallenges(tab) {
  app.view = 'retos'; const { daily, weekly } = PR.lists();
  const bar = (p, n) => `<div class="bar" style="flex:1"><i style="width:${Math.min(100, (p / n) * 100)}%;background:${p >= n ? '#2fbf71' : '#ffb81c'}"></i></div><span style="font-weight:900;font-size:13px;min-width:54px;text-align:right">${p}/${n}</span>`;
  const btn = (ready, claimed, pay, attr) => claimed ? `<span class="pill" style="background:#2fbf71;min-width:96px;text-align:center">COBRADO</span>` : `<button class="btn ${ready ? 'primary' : ''}" ${attr} ${ready ? '' : 'disabled'} style="padding:7px 10px;font-size:14px;min-width:96px;display:flex;align-items:center;justify-content:center;gap:4px" data-sfx>${paw(ready ? '#fff3c4' : '#ffc93c', 15)} ${pay}</button>`;
  const row = (title, sub, inner, b) => `<div class="dark" style="padding:12px 14px;margin-bottom:8px;display:flex;align-items:center;gap:12px"><div style="flex:1;min-width:0"><div style="font-weight:900;font-size:16px">${title}</div>${sub ? `<div style="font-weight:700;font-size:12.5px;color:#aab4c8">${sub}</div>` : ''}<div style="display:flex;align-items:center;gap:8px;margin-top:6px">${inner}</div></div>${b}</div>`;
  let body = '';
  if (tab === 'd') body = `<div class="sub" style="margin-bottom:8px">Cambian cada día a medianoche.</div>` + daily.map((c, i) => row(PR.challengeText(c), '', bar(c.p, c.n), btn(c.p >= c.n, c.claimed, c.pay, `data-cl="d${i}"`))).join('');
  if (tab === 'w') body = `<div class="sub" style="margin-bottom:8px">Cambian cada lunes. Dan más monedas.</div>` + weekly.map((c, i) => row(PR.challengeText(c), '', bar(c.p, c.n), btn(c.p >= c.n, c.claimed, c.pay, `data-cl="w${i}"`))).join('');
  if (tab === 'l') { const st = S.ach || {}; const got = PR.ACHIEVEMENTS.filter(a => st[a.id]).length; body = `<div class="sub" style="margin-bottom:8px">${got}/${PR.ACHIEVEMENTS.length} logros conseguidos.</div>` + PR.ACHIEVEMENTS.map(a => row((st[a.id] ? '🏅 ' : '🔒 ') + a.text, a.desc, '', btn(st[a.id] === 'ready', st[a.id] === 'claimed', a.pay, `data-ach="${a.id}"`))).join(''); }
  const cnt = (list) => list.filter(c => c.p >= c.n && !c.claimed).length; const achN = PR.ACHIEVEMENTS.filter(a => (S.ach || {})[a.id] === 'ready').length;
  const tabB = (id, label, n) => `<button class="btn ${tab === id ? 'primary' : ''}" data-tab="${id}" style="padding:9px 14px;font-size:15px" data-sfx>${label}${n ? ` <span class="pill" style="background:#ff3b30;color:#fff">${n}</span>` : ''}</button>`;
  screen(`<div style="position:absolute;inset:0;background:rgba(11,15,23,.72)"></div><div class="layout"><header><span class="bung outline title" style="color:#ffb81c">RETOS Y LOGROS</span><div class="hrow">${musicBtn()}${chipsHtml()}</div></header>
  <div style="display:flex;gap:8px;flex-wrap:wrap">${tabB('d', 'DIARIOS', cnt(daily))}${tabB('w', 'SEMANALES', cnt(weekly))}${tabB('l', 'LOGROS', achN)}</div>
  <main style="width:min(760px,100%);margin:10px auto 0">${body}</main><footer><button class="btn" id="bk" data-sfx>← VOLVER</button></footer></div>`);
  on('[data-tab]', (el) => { audio.sfx('click'); showChallenges(el.dataset.tab); });
  on('[data-cl]', (el) => { const v = el.dataset.cl; const pay = PR.claimChallenge(v[0], +v.slice(1)); if (pay) { audio.sfx('buy'); toast('+' + pay + ' monedas', '#2fbf71'); showChallenges(tab); } });
  on('[data-ach]', (el) => { const pay = PR.claimAchievement(el.dataset.ach); if (pay) { audio.sfx('buy'); toast('+' + pay + ' monedas', '#2fbf71'); showChallenges(tab); } });
  on('#bk', () => { audio.sfx('back'); showTitle(); });
}
// ---------- online ----------
const myInfo = () => ({ name: S.name || 'Piloto', char: S.char, kart: S.kart, paint: D.customSel('paint').id, rim: D.customSel('rim').id });
const lookOf = (i) => { const p = D.PAINTS.find(x => x.id === i.paint), rm = D.RIMS.find(x => x.id === i.rim); return { paint: p && p.body != null ? p : null, rim: rm && (rm.color != null || rm.neon) ? rm : null }; };
online.on('players', (r) => { if (app.view === 'lobby' && r.state === 'lobby') showLobby(); });
online.on('error', (m) => { audio.sfx('wrong'); toast(m.text); if (app.view === 'lobby' && !online.room) showOnline(); });
online.on('start', (m) => { const t = D.TRACKS.find(x => x.id === m.track) || D.TRACKS[0]; const players = {}; for (const p of online.room.players) players[p.id] = { ...p, look: lookOf(p) }; document.getElementById('pauseM')?.remove(); if (app.race) { app.race.dispose(); app.race = null; } app.view = 'loading'; app.gp = null; app.tt = false; app.net = { grid: m.grid.filter(id => players[id]), me: online.you, players }; startRace(t); });
online.on('go', () => { if (app.race?.net) { app.race.hold = false; if (hudEls) hudEls.center.innerHTML = ''; } });
online.on('s', (m) => app.race?.net && app.race.netApply(m.id, m.d));
online.on('ev', (m) => app.race?.net && app.race.netEvent(m.id, m.e));
online.on('left', (m) => { if (app.race?.net) { app.race.netRemove(m.id); feed('Un piloto salió de la carrera'); } });
online.on('close', () => { if (app.net || app.view === 'lobby') { toast('Se perdió la conexión con la sala', '#d7263d'); app.net = null; if (app.view === 'lobby') showOnline(); } });
function showOnline() {
  app.view = 'online'; app.net = null;
  screen(`<div style="position:absolute;inset:0;background:rgba(11,15,23,.72)"></div><div class="layout"><header><span class="bung outline title" style="color:#19d3c5">ONLINE</span><div class="hrow">${musicBtn()}${chipsHtml()}</div></header>
  <main style="display:flex;align-items:center;justify-content:center"><div class="dark" style="width:min(520px,94vw);padding:22px 24px;display:flex;flex-direction:column;gap:14px">
    <div style="display:flex;align-items:center;gap:12px"><img src="${portrait(S.char)}" style="width:64px;height:64px;border-radius:50%;background:${hex(D.CHARS[S.char].kart[0])}" alt=""><div style="flex:1"><div class="bung" style="font-size:22px">${esc(S.name)}</div><div style="font-weight:800;color:#aab4c8;font-size:13px">${D.CHARS[S.char].name} · Kart ${D.KARTS.find(k => k.id === S.kart).name}</div></div><button class="btn" id="chg" style="padding:8px 12px;font-size:13px" data-sfx>CAMBIAR</button></div>
    <div style="font-weight:700;font-size:14px;color:#c9d2e0">Juega con amigos: uno crea la sala y comparte el código de 4 letras; los demás lo escriben para entrar. Hasta 8 pilotos.</div>
    <button class="btn primary" id="mk" data-sfx>CREAR SALA</button>
    <div style="display:flex;gap:8px"><input id="code" maxlength="4" placeholder="CÓDIGO" autocomplete="off" style="flex:1;min-width:0;font:800 24px 'Barlow Condensed',sans-serif;letter-spacing:8px;text-transform:uppercase;text-align:center;padding:10px;border-radius:10px;border:2px solid rgba(255,255,255,.3);background:rgba(0,0,0,.35);color:#fff;outline:none"><button class="btn teal" id="jn" data-sfx>UNIRME</button></div>
  </div></main><footer><button class="btn" id="bk" data-sfx>← VOLVER</button></footer></div>`);
  const code = ui.querySelector('#code'); code.addEventListener('input', () => { code.value = code.value.toUpperCase().replace(/[^A-Z]/g, ''); }); code.addEventListener('keydown', (e) => { if (e.key === 'Enter') ui.querySelector('#jn').click(); e.stopPropagation(); });
  const conn = async () => { try { await online.connect(); return true; } catch { audio.sfx('wrong'); toast('No se pudo conectar al servidor online'); return false; } };
  on('#mk', async () => { if (await conn()) { app.view = 'lobby'; online.send({ t: 'create', info: myInfo() }); } });
  on('#jn', async () => { if (code.value.length !== 4) { audio.sfx('wrong'); toast('El código tiene 4 letras'); return; } if (await conn()) { app.view = 'lobby'; online.send({ t: 'join', code: code.value, info: myInfo() }); } });
  on('#chg', () => { audio.sfx('select'); showSelect(() => showOnline()); });
  on('#bk', () => { audio.sfx('back'); online.leave(); showTitle(); });
}
function showLobby() {
  const room = online.room; if (!room) return; app.view = 'lobby'; app.net = null; const host = room.host === online.you; if (!app.lobbyTrack || !D.TRACKS.find(t => t.id === app.lobbyTrack)) app.lobbyTrack = 'parque'; // en línea se puede correr en todas las pistas
  screen(`<div style="position:absolute;inset:0;background:rgba(11,15,23,.72)"></div><div class="layout"><header><span class="bung outline title" style="color:#19d3c5">SALA</span><div class="hrow">${musicBtn()}${chipsHtml()}</div></header>
  <main style="display:flex;gap:16px;flex-wrap:wrap;align-items:flex-start;justify-content:center">
    <div class="dark" style="width:min(380px,94vw);padding:18px 20px"><div style="font-weight:800;color:#aab4c8;font-size:13px">CÓDIGO DE LA SALA</div><div class="bung" style="font-size:58px;letter-spacing:10px;color:#ffb81c;line-height:1.1">${room.code}</div><div style="font-weight:700;font-size:13px;color:#c9d2e0;margin-bottom:12px">Compártelo para que tus amigos entren desde Online → Unirme.</div>
      ${room.players.map(p => `<div style="display:flex;align-items:center;gap:10px;padding:6px 0;border-top:1px solid rgba(255,255,255,.08)">${D.CHARS[p.char] ? `<img src="${portrait(p.char)}" style="width:42px;height:42px;border-radius:50%;background:${hex(D.CHARS[p.char].kart[0])}" alt="">` : ''}<span style="flex:1;font-weight:900">${esc(p.name)}${p.id === online.you ? ' <span style="color:#19d3c5">(tú)</span>' : ''}</span>${p.id === room.host ? '<span class="pill" style="background:#ffb81c;color:#0b0f17">ANFITRIÓN</span>' : ''}</div>`).join('')}
      <div style="font-weight:800;font-size:12.5px;color:#aab4c8;margin-top:8px">${room.players.length}/8 pilotos</div></div>
    <div class="dark" style="width:min(520px,94vw);padding:18px 20px">${host ? `<div style="font-weight:800;color:#aab4c8;font-size:13px;margin-bottom:8px">ELIGE LA PISTA</div><div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:8px;max-height:44vh;overflow:auto">${D.TRACKS.map(t => `<button class="trk" data-lt="${t.id}" style="max-width:none;outline:${t.id === app.lobbyTrack ? '3px solid #ffb81c' : 'none'}" data-sfx><img src="./thumbs/${t.thumb || t.id}.jpg" alt=""><div class="cap"><span class="bung" style="font-size:14px">${t.name}</span></div></button>`).join('')}</div>
      <button class="btn primary" id="st" style="width:100%;margin-top:12px" data-sfx>EMPEZAR CARRERA</button>` : `<div class="bung" style="font-size:22px">Esperando al anfitrión…</div><div style="font-weight:700;color:#c9d2e0;margin-top:6px">La carrera empieza cuando el anfitrión elija la pista. Mientras tanto puedes cambiar tu piloto.</div>`}</div>
  </main><footer><button class="btn" id="bk" data-sfx>← SALIR DE LA SALA</button><button class="btn" id="chg" data-sfx>CAMBIAR PILOTO</button></footer></div>`);
  on('[data-lt]', (el) => { app.lobbyTrack = el.dataset.lt; audio.sfx('click'); showLobby(); });
  on('#st', () => { audio.sfx('select'); online.send({ t: 'start', track: app.lobbyTrack }); });
  on('#chg', () => { audio.sfx('select'); showSelect(() => { online.send({ t: 'hello', info: myInfo() }); showLobby(); }); });
  on('#bk', () => { audio.sfx('back'); online.leave(); showOnline(); });
}
function showOnlineResults() {
  const r = app.race; const res = r.results(); const me = res.player; hudEls = null; const paws = Math.round(D.pawsFor(me.place, res.coins) * (res.list.length > 1 ? 1 : 0.5)) + (res.bonus || 0); S.paws += paws; if (res.bossDown) D.winBoss(res.bossDown, app.track.cup); D.persist();
  const news = PR.recordRace({ place: me.place, track: app.track.id, stats: res.stats || {} }); audio.playMusic('menu');
  const byPlace = {}; for (const k of r.karts) byPlace[k.place] = k;
  screen(`<div style="position:absolute;inset:0;background:rgba(11,15,23,.7)"></div><div class="layout" style="align-items:center">
  <header style="flex-direction:column;justify-content:center"><div class="bung ${me.place <= 3 ? 'big' : 'pink'}" style="font-size:clamp(40px,6vw,90px);line-height:1">FIN · ${me.place}º LUGAR</div><div class="chip dark">${paw('#ffc93c', 22)}<span>+${paws} monedas</span></div></header>
  <main style="width:min(620px,100%)"><div class="dark res" style="width:100%">${res.list.map(x => { const k = byPlace[x.place]; return `<div class="r ${x.isPlayer ? 'me' : ''}"><span class="bung" style="width:30px">${x.place}</span><img src="${portrait(x.id)}" style="background:${hex(D.CHARS[x.id].kart[0])}" alt=""><span style="flex:1">${esc(x.isPlayer ? S.name : (k?.name || D.CHARS[x.id].name))}</span><span style="opacity:.85">${x.time != null ? fmtT(x.time) : 'en carrera…'}</span></div>`; }).join('')}</div></main>
  <footer style="justify-content:center"><button class="btn primary" id="lb">VOLVER A LA SALA</button><button class="btn" id="out">SALIR</button></footer></div>`);
  notify(news);
  on('#lb', () => { audio.sfx('select'); if (app.race) { app.race.dispose(); app.race = null; } app.mode = 'menu'; app.net = null; if (online.room?.host === online.you) online.send({ t: 'lobby' }); showLobby(); });
  on('#out', () => { audio.sfx('back'); online.leave(); exitRace(); });
}
// ---------- MODO ARCADE (misiones en kart por mundos) ----------
const AW = [
  { id: 'valle', name: 'Valle Turbo', col: '#2fbf71', ms: [['parque', 'coins', 15], ['playa', 'place', 3], ['cumbre', 'boxes', 8], ['mercado', 'turbos', 5], ['bosque', 'hits', 2], ['muelle', 'place', 1]] },
  { id: 'fuego', name: 'Noche y Fuego', col: '#ff5a2a', ms: [['neon', 'items', 8], ['volcan', 'place', 2], ['castillo', 'coins', 20], ['meteoro', 'place', 3], ['arcoiris', 'tricks', 4], ['nebulosa', 'place', 1]] },
  { id: 'galaxia', name: 'Galaxia', col: '#8a5cff', ms: [['cometa', 'coins', 20], ['orbital', 'place', 2], ['dulce', 'boxes', 10], ['agujero', 'hits', 1], ['aurora', 'turbos', 8], ['encantado', 'place', 1]] },
  { id: 'monstruos', name: 'Tierra de Monstruos', col: '#ff7a5a', ms: [['c10t1', 'monsters', 2], ['c12t2', 'place', 3], ['c14t3', 'coins', 22], ['c16t1', 'monsters', 4], ['c18t2', 'place', 2], ['c20t3', 'monsters', 5]] },
  { id: 'jefes', name: 'Reino de los Jefes', col: '#ffb81c', ms: [['c10t4', 'boss', 1], ['c13t4', 'boss', 1], ['c22t4', 'boss', 1], ['c27t4', 'boss', 1], ['c32t4', 'boss', 1], ['c40t4', 'boss', 1]] }
].map((w, wi) => ({ ...w, wi, ms: w.ms.filter(([t]) => D.TRACKS.some(x => x.id === t)).map(([track, type, n], i) => ({ id: w.id + (i + 1), wi, i, track, type, n })) }));
const MTXT = { coins: (n) => `Recoge ${n} monedas`, place: (n) => n === 1 ? 'Gana la carrera' : `Termina entre los ${n} primeros`, boxes: (n) => `Abre ${n} cajas de premio`, turbos: (n) => `Haz ${n} turbos de derrape`, items: (n) => `Usa ${n} premios`, tricks: (n) => `Haz ${n} piruetas en las rampas`, hits: (n) => n <= 1 ? 'Top 3 recibiendo máximo 1 golpe' : `Top 3 recibiendo máximo ${n} golpes`, monsters: (n) => `Derrota ${n} monstruos`, boss: () => 'Vence al jefe' };
const MICO = { coins: '🪙', place: '🏁', boxes: '🎁', turbos: '🔥', items: '🎯', tricks: '🤸', hits: '🛡️', monsters: '👹', boss: '👑' };
const arcSave = () => (S.arcK ||= {});
const mStars = (m) => arcSave()[m.id] || 0;
const mOpen = (m) => m.i === 0 || mStars(AW[m.wi].ms[m.i - 1]) > 0;
const wDone = (w) => w.ms.filter(m => mStars(m) > 0).length;
const wOpen = (wi) => wi === 0 || wDone(AW[wi - 1]) >= 4;
const arcTotal = () => AW.reduce((a, w) => a + w.ms.reduce((b, m) => b + mStars(m), 0), 0);
function mProgress(m, r) { const st = r.st || {}; const v = { coins: r.coinsGot || 0, boxes: st.boxes, turbos: st.turbos, items: st.items, tricks: st.tricks, monsters: st.monsters, hits: st.hits }[m.type]; return v; }
function mLive(m, r) { const v = mProgress(m, r); if (m.type === 'place') return `${MICO.place} Posición ${r.player.place}º / meta ${m.n}º`; if (m.type === 'boss') return r.boss ? `👑 ${r.boss.name}: ${Math.max(0, r.boss.hp)}/${r.boss.max}` : (r.bossDown ? '👑 ¡Jefe vencido!' : '👑 Vence al jefe'); if (m.type === 'hits') return `🛡️ Golpes ${v}/${m.n} · top 3`; return `${MICO[m.type]} ${Math.min(v, m.n)}/${m.n}`; }
function mCheck(m, res, r) { const me = res.player; const v = mProgress(m, r); if (m.type === 'place') return me.place <= m.n; if (m.type === 'boss') return !!res.bossDown; if (m.type === 'hits') return v <= m.n && me.place <= 3; return v >= m.n; }
function showArcade() {
  app.view = 'arcade'; app.mission = null; audio.playMusic('menu');
  screen(`<div style="position:absolute;inset:0;background:rgba(11,15,23,.7)"></div><div class="layout"><header><span class="bung outline title" style="color:#ff5fa8">ARCADE</span><div class="hrow">${musicBtn()}<div class="chip dark">⭐ ${arcTotal()}/${AW.reduce((a, w) => a + w.ms.length * 3, 0)}</div>${chipsHtml()}</div></header>
  <main><div style="font-weight:900;color:#c9d2e0;margin-bottom:10px">Misiones en kart por mundos. Completa 4 misiones para abrir el siguiente mundo.</div><div class="cards" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:14px">${AW.map((w, wi) => { const open = wOpen(wi); const t = D.TRACKS.find(x => x.id === w.ms[0].track);
    return `<button class="trk ${open ? '' : 'locked'}" data-w="${wi}" style="max-width:none;aspect-ratio:4/3;border:3px solid ${w.col}" data-sfx><img src="./thumbs/${t.thumb || t.id}.jpg" alt="" loading="lazy"><div class="cap" style="flex-direction:column;align-items:flex-start"><span class="bung" style="font-size:22px;color:${w.col}">MUNDO ${wi + 1}</span><span class="bung" style="font-size:18px">${w.name}</span><span style="font-weight:900;font-size:13px">${wDone(w)}/${w.ms.length} misiones · ⭐ ${w.ms.reduce((a, m) => a + mStars(m), 0)}</span></div>${open ? '' : `<div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;gap:8px;background:rgba(0,0,0,.45);font-weight:900">${lock(26)} 4 misiones del mundo ${wi}</div>`}</button>`; }).join('')}</div></main>
  <footer><button class="btn" id="bk" data-sfx>← VOLVER</button></footer></div>`);
  on('[data-w]', (el) => { const wi = +el.dataset.w; if (!wOpen(wi)) { audio.sfx('wrong'); toast('Completa 4 misiones del mundo anterior'); return; } audio.sfx('select'); showArcWorld(wi); });
  on('#bk', () => { audio.sfx('back'); showTitle(); });
}
function showArcWorld(wi) {
  app.view = 'arcworld'; const w = AW[wi]; audio.playMusic({ valle: 'park', fuego: 'volcano', galaxia: 'space', monstruos: 'monsters', jefes: 'boss' }[w.id]);
  screen(`<div style="position:absolute;inset:0;background:rgba(11,15,23,.72)"></div><div class="layout"><header><span class="bung outline title" style="color:${w.col}">${w.name.toUpperCase()}</span><div class="hrow">${musicBtn()}${chipsHtml()}</div></header>
  <main><div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:12px">${w.ms.map(m => { const t = D.TRACKS.find(x => x.id === m.track); const open = mOpen(m); const s = mStars(m);
    return `<button class="dark" data-m="${m.id}" style="display:flex;gap:10px;align-items:center;padding:10px;border-radius:16px;border:2px solid ${s ? w.col : 'rgba(255,255,255,.12)'};text-align:left;color:#fff;${open ? '' : 'opacity:.5'}" data-sfx><img src="./thumbs/${t.thumb || t.id}.jpg" style="width:92px;height:62px;object-fit:cover;border-radius:10px" alt=""><div style="display:flex;flex-direction:column;gap:3px"><span class="bung" style="font-size:16px;color:${w.col}">MISIÓN ${m.i + 1} · ${t.name}</span><span style="font-weight:900;font-size:14px">${MICO[m.type]} ${MTXT[m.type](m.n)}</span><span style="font-size:15px">${open ? [0, 1, 2].map(i => `<span style="color:${i < s ? '#ffb81c' : 'rgba(255,255,255,.25)'}">★</span>`).join('') : lock(16)}</span></div></button>`; }).join('')}</div>
  <div style="font-weight:800;color:#aab4c8;margin-top:12px">★ misión cumplida · ★★ y además top 3 · ★★★ y además 1er lugar</div></main>
  <footer><button class="btn" id="bk" data-sfx>← MUNDOS</button></footer></div>`);
  on('[data-m]', (el) => { const m = w.ms.find(x => x.id === el.dataset.m); if (!mOpen(m)) { audio.sfx('wrong'); toast('Completa la misión anterior'); return; } audio.sfx('select'); startMission(m); });
  on('#bk', () => { audio.sfx('back'); showArcade(); });
}
function startMission(m) { app.gp = null; app.tt = false; app.mission = m; startRace(D.TRACKS.find(x => x.id === m.track)); }
function showMissionResults() {
  const r = app.race; const m = app.mission; const res = r.results(); const me = res.player; hudEls = null; const w = AW[m.wi];
  const ok = mCheck(m, res, r); const stars = ok ? 1 + (me.place <= 3 ? 1 : 0) + (me.place === 1 ? 1 : 0) : 0; const prev = mStars(m);
  let pay = D.pawsFor(me.place, res.coins) + (res.bonus || 0); if (res.bossDown) D.winBoss(res.bossDown, app.track.cup);
  { const ts = D.starsFor(me.place); if (ts > (S.stars[app.track.id] || 0)) S.stars[app.track.id] = ts; } // las misiones también cuentan para las estrellas de la pista
  if (params.has('auto')) window.__results = true; if (stars > prev) { pay += (stars - prev) * (30 + m.wi * 15); arcSave()[m.id] = stars; } S.paws += pay; D.persist(); audio.playMusic('menu'); audio.sfx(ok ? 'unlock' : 'wrong');
  const next = w.ms[m.i + 1] || (AW[m.wi + 1] && wOpen(m.wi + 1) ? AW[m.wi + 1].ms[0] : null);
  screen(`<div style="position:absolute;inset:0;background:rgba(11,15,23,.72)"></div><div class="modal"><div class="dark" style="padding:24px 28px;text-align:center;min-width:min(420px,92vw)">
    <div class="bung ${ok ? 'big' : 'pink'}" style="font-size:clamp(38px,7vw,64px);line-height:1">${ok ? '¡MISIÓN CUMPLIDA!' : 'MISIÓN FALLIDA'}</div>
    <div style="font-weight:900;font-size:17px;margin:8px 0">${MICO[m.type]} ${MTXT[m.type](m.n)}</div>
    <div style="font-size:42px;letter-spacing:6px">${[0, 1, 2].map(i => `<span style="color:${i < Math.max(stars, prev) ? '#ffb81c' : 'rgba(255,255,255,.2)'}">★</span>`).join('')}</div>
    <div style="font-weight:900;margin:6px 0 14px">${me.place}º lugar · ${paw('#ffc93c', 18)} +${pay} monedas</div>
    <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap">${ok && next ? '<button class="btn primary" id="mn" data-sfx>SIGUIENTE MISIÓN</button>' : ''}<button class="btn ${ok && next ? '' : 'primary'}" id="mr" data-sfx>REINTENTAR</button><button class="btn" id="mw" data-sfx>MISIONES</button></div></div></div>`);
  if (next) on('#mn', () => { audio.sfx('select'); startMission(next); });
  on('#mr', () => { audio.sfx('select'); startMission(m); }); on('#mw', () => { audio.sfx('back'); if (app.race) { app.race.dispose(); app.race = null; } app.mode = 'menu'; showArcWorld(m.wi); });
}
// ---------- AVENTURA A PIE (plataformas estilo Crash) ----------
const ARC_MISSIONS = [['done', '🏁', 'Llega a la meta'], ['crates', '📦', 'Rompe todas las cajas'], ['fast', '⏱', 'Gánale al reloj'], ['nodeath', '❤', 'Sin perder vidas']];
const platSave = () => (S.arcade ||= { lv: {} });
const lvState = (id) => platSave().lv[id] || {};
const gemsOf = (id) => ARC_MISSIONS.filter(([k]) => lvState(id)[k]).length;
const lvOpen = (lv) => lv.diff === 0 || !!lvState(ARC_LEVELS[lv.diff - 1].id).done;
const worldOpen = (wi) => wi === 0 || ARC_LEVELS.filter(l => l.world === wi - 1).every(l => lvState(l.id).done);
const totalGems = () => ARC_LEVELS.reduce((a, l) => a + gemsOf(l.id), 0);
const akeys = {}; let arcJump = false, arcSpin = false;
const ARC_KEYS = { ArrowUp: 'jump', KeyW: 'jump', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', Space: 'run', KeyK: 'jump', KeyX: 'spin', KeyJ: 'spin', ShiftLeft: 'spin', ShiftRight: 'spin', KeyE: 'spin' };
addEventListener('keydown', (e) => { if (app.mode !== 'arcade') return; const k = ARC_KEYS[e.code]; if (k) { e.preventDefault(); if (!e.repeat) { if (k === 'jump') arcJump = true; if (k === 'spin') arcSpin = true; } akeys[k] = true; } if (e.code === 'Escape' || e.code === 'KeyP') arcPause(); });
addEventListener('keyup', (e) => { const k = ARC_KEYS[e.code]; if (k) akeys[k] = false; });
const astick = { id: null, x0: 0, y0: 0, x: 0, y: 0 }; const aright = { id: null, x0: 0, y0: 0, t0: 0 }; let apadPrev = {};
function readArcInput() {
  const inp = { run: !!akeys.run || astick.id !== null, down: !!akeys.down, left: !!akeys.left, right: !!akeys.right, jump: !!akeys.jump || astick.jumpHeld, jumpEdge: arcJump, spinEdge: arcSpin }; arcJump = arcSpin = false;
  if (astick.id !== null) { const dx = astick.x - astick.x0; if (Math.abs(dx) > 6) inp.ax = Math.max(-1, Math.min(1, dx / 55)); if (astick.y - astick.y0 > 34) { inp.down = true; inp.run = false; } } // arrastrar hacia abajo = devolverse
  const gp = navigator.getGamepads ? [...navigator.getGamepads()].find(Boolean) : null;
  if (gp) { const ax = gp.axes[0] || 0, ay = gp.axes[1] || 0; if (Math.abs(ax) > 0.2) inp.ax = ax; if (ay > 0.5) inp.down = true; if (gp.buttons[7]?.pressed || gp.buttons[3]?.pressed || ay < -0.4) inp.run = true; const b = (i) => gp.buttons[i]?.pressed; const j = b(0), s = b(2) || b(1); inp.jump ||= j; if (j && !apadPrev.j) inp.jumpEdge = true; if (s && !apadPrev.s) inp.spinEdge = true; apadPrev = { j, s }; if (gp.buttons[12]?.pressed && !apadPrev.u) inp.jumpEdge = true; apadPrev.u = gp.buttons[12]?.pressed; if (gp.buttons[13]?.pressed) inp.down = true; if (gp.buttons[14]?.pressed) inp.left = true; if (gp.buttons[15]?.pressed) inp.right = true; }
  return inp;
}
function arcTouch() {
  const z = document.getElementById('arcZone'); if (!z) return;
  z.addEventListener('pointerdown', (e) => { audio.init(); if (astick.id !== null) { arcJump = true; return; } Object.assign(astick, { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, t0: performance.now(), jumped: false, moved: false, jumpHeld: false }); z.setPointerCapture?.(e.pointerId); });
  z.addEventListener('pointermove', (e) => { if (e.pointerId !== astick.id) return; astick.x = e.clientX; astick.y = e.clientY; if (Math.abs(e.clientX - astick.x0) > 14) astick.moved = true; if (!astick.jumped && astick.y0 - e.clientY > 38 && astick.y0 - e.clientY > Math.abs(e.clientX - astick.x0) * 0.8) { astick.jumped = true; astick.jumpHeld = true; arcJump = true; } });
  const up = (e) => { if (e.pointerId !== astick.id) return; if (!astick.moved && !astick.jumped && performance.now() - astick.t0 < 250) arcSpin = true; astick.id = null; astick.jumpHeld = false; };
  z.addEventListener('pointerup', up); z.addEventListener('pointercancel', up);
}
function showPlat() {
  app.view = 'arcade'; audio.playMusic('menu');
  screen(`<div style="position:absolute;inset:0;background:rgba(11,15,23,.7)"></div><div class="layout"><header><span class="bung outline title" style="color:#ff8a00">MODO ARCADE</span><div class="hrow">${musicBtn()}<div class="chip dark">💎<span>${totalGems()}/${ARC_LEVELS.length * 4}</span></div>${chipsHtml()}</div></header>
  <div class="sub">Corre, salta y gira con tu personaje. Rompe cajas, esquiva enemigos y consigue las 4 gemas de cada nivel.</div>
  <main><div class="cards" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:14px">${ARC_WORLDS.map((w, wi) => { const open = worldOpen(wi); const lvs = ARC_LEVELS.filter(l => l.world === wi); const g = lvs.reduce((a, l) => a + gemsOf(l.id), 0);
    return `<button class="trk ${open ? '' : 'locked'}" data-w="${wi}" style="max-width:none;aspect-ratio:4/3" data-sfx><img src="./arcade/thumbs/${w.id}.jpg" alt=""><div class="cap" style="flex-direction:column;align-items:flex-start;gap:2px"><span style="font-weight:900;font-size:12px;color:#ffb81c">MUNDO ${wi + 1}</span><span class="bung" style="font-size:22px">${w.name}</span><span style="font-weight:800;font-size:13px">💎 ${g}/${lvs.length * 4}</span></div>${open ? '' : `<div class="lockov">${lock(34)}<div style="font-weight:900;font-size:13px;margin-top:6px">Termina el mundo ${wi}</div></div>`}</button>`; }).join('')}</div></main>
  <footer><button class="btn" id="bk" data-sfx>← VOLVER</button><div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center"><span style="font-weight:900;font-size:13px;color:#aab4c8">HÉROE:</span>${ARC_HEROES.map(h => `<button class="btn ${(S.arcHero || 'knight') === h.id ? 'primary' : ''}" data-h="${h.id}" style="padding:8px 12px;font-size:13px" data-sfx><span style="display:inline-block;width:10px;height:10px;border-radius:50%;background:${h.col};margin-right:6px"></span>${h.name}</button>`).join('')}</div></footer></div>`);
  on('[data-h]', (el) => { S.arcHero = el.dataset.h; D.persist(); audio.sfx('click'); showPlat(); });
  on('[data-w]', (el) => { const wi = +el.dataset.w; if (!worldOpen(wi)) { audio.sfx('wrong'); toast('Termina todos los niveles del mundo anterior'); return; } audio.sfx('select'); showPlatWorld(wi); });
  on('#bk', () => { audio.sfx('back'); showTitle(); });
}
function showPlatWorld(wi) {
  app.view = 'arcworld'; const w = ARC_WORLDS[wi]; const lvs = ARC_LEVELS.filter(l => l.world === wi);
  screen(`<div style="position:absolute;inset:0;background:linear-gradient(180deg,rgba(11,15,23,.35),rgba(11,15,23,.8)),url(./arcade/thumbs/${w.id}.jpg) center/cover"></div><div class="layout"><header><span class="bung outline title" style="color:#ffb81c">MUNDO ${wi + 1} · ${w.name.toUpperCase()}</span><div class="hrow">${musicBtn()}${chipsHtml()}</div></header>
  <main style="display:flex;align-items:center;justify-content:center"><div style="display:flex;gap:18px;flex-wrap:wrap;justify-content:center;align-items:center">${lvs.map((l, i) => { const open = lvOpen(l); const st = lvState(l.id);
    return `${i ? '<div style="width:40px;height:6px;border-radius:3px;background:repeating-linear-gradient(90deg,#ffb81c 0 10px,transparent 10px 18px)"></div>' : ''}<button class="dark" data-l="${l.id}" style="width:min(250px,80vw);padding:16px;border-radius:18px;border:3px solid ${st.done ? '#2fbf71' : open ? '#ffb81c' : 'rgba(255,255,255,.15)'};color:#fff;text-align:left;opacity:${open ? 1 : 0.55}" data-sfx>
      <div style="font-weight:900;font-size:12px;color:#ffb81c">NIVEL ${wi + 1}-${i + 1}</div><div class="bung" style="font-size:24px;line-height:1.1">${l.name}</div>
      <div style="display:flex;gap:6px;margin-top:10px">${ARC_MISSIONS.map(([k, ic]) => `<span title="${k}" style="width:40px;height:40px;border-radius:10px;display:flex;align-items:center;justify-content:center;font-size:20px;background:${st[k] ? 'rgba(57,208,255,.25)' : 'rgba(255,255,255,.07)'};filter:${st[k] ? 'none' : 'grayscale(1) opacity(.45)'}">${ic}</span>`).join('')}</div>
      ${st.best ? `<div style="font-weight:800;font-size:12.5px;color:#9ff2e9;margin-top:8px">Mejor tiempo: ${fmtT(st.best)}</div>` : ''}${open ? '' : `<div style="font-weight:800;font-size:12.5px;margin-top:8px">${lock(14)} Termina el nivel anterior</div>`}</button>`; }).join('')}</div></main>
  <footer><button class="btn" id="bk" data-sfx>← MUNDOS</button></footer></div>`);
  on('[data-l]', (el) => { const lv = ARC_LEVELS.find(l => l.id === el.dataset.l); if (!lvOpen(lv)) { audio.sfx('wrong'); toast('Termina el nivel anterior primero'); return; } audio.sfx('select'); arcBrief(lv); });
  on('#bk', () => { audio.sfx('back'); showPlat(); });
}
function arcBrief(lv) {
  const st = lvState(lv.id); const d = document.createElement('div'); d.className = 'scr modal'; d.style.background = 'rgba(6,8,12,.7)';
  const par = Math.round(0); d.innerHTML = `<div class="dark" style="width:min(480px,92vw);padding:22px 24px"><div style="font-weight:900;font-size:12px;color:#ffb81c">NIVEL ${lv.world + 1}-${lv.idx + 1}</div><div class="bung" style="font-size:30px">${lv.name}</div>
    <div style="font-weight:800;color:#aab4c8;margin:6px 0 10px">MISIONES (cada una da una gema 💎 y 50 monedas)</div>
    ${ARC_MISSIONS.map(([k, ic, txt]) => `<div style="display:flex;align-items:center;gap:10px;padding:7px 0;border-top:1px solid rgba(255,255,255,.08)"><span style="font-size:22px;width:30px;text-align:center">${ic}</span><span style="flex:1;font-weight:800">${txt}</span><span style="font-weight:900;color:${st[k] ? '#2fbf71' : '#aab4c8'}">${st[k] ? '✓ HECHA' : 'pendiente'}</span></div>`).join('')}
    <div style="font-weight:700;font-size:13px;color:#c9d2e0;margin-top:10px">${isTouch ? 'Mantén el dedo en la pantalla para correr, desliza a los lados para moverte, arrastra hacia abajo para devolverte, desliza hacia arriba para saltar y toca rápido para dar la vuelta.' : 'Barra espaciadora: correr · Flecha ↑: saltar · Flechas ← →: moverte · Flecha ↓: retroceder · X o Shift: dar la vuelta (tornado)'}</div>
    <div style="display:flex;gap:8px;margin-top:14px"><button class="btn" id="bx" style="flex:1">ATRÁS</button><button class="btn primary" id="bp" style="flex:2">¡JUGAR!</button></div></div>`;
  ui.appendChild(d); d.querySelector('#bx').onclick = () => { audio.sfx('back'); d.remove(); }; d.querySelector('#bp').onclick = () => { audio.init(); audio.sfx('select'); d.remove(); startArcade(lv); };
}
function startArcade(lv) {
  const l = loading('Preparando el nivel…'); app.mode = 'arcade'; app.view = 'arcplay';
  const hero = ARC_HEROES.find(h => h.id === S.arcHero) ? S.arcHero : 'knight';
  loadArcadeAssets(ARC_WORLDS[lv.world].id, hero).then(assets => { if (app.arc) app.arc.dispose(); if (app.race) { app.race.dispose(); app.race = null; }
    app.arc = new Platformer({ renderer, level: lv, charId: S.char, quality, assets }); app.arcLv = lv; l.remove(); audio.playMusic(ARC_WORLDS[lv.world].song); buildArcHud(); })
    .catch(() => { l.remove(); app.mode = 'menu'; toast('No se pudieron cargar los modelos del nivel. Revisa tu conexión.'); showPlat(); });
}
let arcHud = null;
function buildArcHud() {
  screen(`<div class="hud" style="position:absolute;inset:0;pointer-events:none">
    <div style="position:absolute;left:max(12px,env(safe-area-inset-left));top:max(10px,env(safe-area-inset-top));display:flex;flex-direction:column;gap:6px">
      <div class="chip dark"><span style="font-size:20px">❤</span><span id="aL">×4</span></div>
      <div class="chip dark">${paw('#ffc93c', 22)}<span id="aC">0</span></div>
      <div class="chip dark">📦<span id="aB">0/0</span></div></div>
    <div style="position:absolute;right:max(12px,env(safe-area-inset-right));top:max(10px,env(safe-area-inset-top));display:flex;gap:8px;align-items:flex-start;pointer-events:auto"><div class="chip dark" style="flex-direction:column;align-items:flex-end;gap:0"><span class="bung" id="aT" style="font-size:24px">0:00.00</span><span id="aP" style="font-size:12px;font-weight:800;color:#aab4c8"></span></div><button class="btn" id="aPause" style="padding:8px 12px">II</button></div>
    <div style="position:absolute;left:50%;transform:translateX(-50%);bottom:max(14px,env(safe-area-inset-bottom));width:min(420px,70vw);height:8px;border-radius:4px;background:rgba(0,0,0,.35)"><i id="aProg" style="display:block;height:100%;width:0;border-radius:4px;background:linear-gradient(90deg,#ffb81c,#ff3b30)"></i></div>
    <div id="aCenter" style="position:absolute;left:0;right:0;top:32%;text-align:center"></div>
    ${isTouch ? '<div id="arcZone" style="position:absolute;inset:0;pointer-events:auto;touch-action:none"></div>' : ''}</div>`);
  arcHud = { L: ui.querySelector('#aL'), C: ui.querySelector('#aC'), B: ui.querySelector('#aB'), T: ui.querySelector('#aT'), P: ui.querySelector('#aP'), prog: ui.querySelector('#aProg'), center: ui.querySelector('#aCenter') };
  on('#aPause', () => arcPause()); arcTouch(); arcCenter('¡A CORRER!', 1400);
}
function arcCenter(text, ms = 1100, col = '#ffb81c') { if (!arcHud) return; arcHud.center.innerHTML = `<div class="bung" style="font-size:clamp(34px,7vw,72px);color:${col};text-shadow:0 4px 0 rgba(0,0,0,.35)">${text}</div>`; clearTimeout(arcHud.ct); arcHud.ct = setTimeout(() => { if (arcHud) arcHud.center.innerHTML = ''; }, ms); }
function updateArcHud() {
  const a = app.arc; if (!a || !arcHud) return; const h = a.hud(); arcHud.L.textContent = '×' + h.lives; arcHud.C.textContent = h.coins; arcHud.B.textContent = h.crates + '/' + h.total; arcHud.T.textContent = fmtT(h.time); arcHud.T.style.color = h.time > h.par ? '#ff8a7a' : '#fff'; arcHud.P.textContent = '⏱ Meta en ' + fmtT(h.par); arcHud.prog.style.width = (h.prog * 100).toFixed(1) + '%';
  for (const e of a.events) { if (e.type === 'msg') arcCenter(e.text, 1000, '#9ff2e9'); else if (e.type === 'die') arcCenter(e.why === 'fall' ? '¡CAÍSTE!' : '¡AY!', 1100, '#ff5a4a'); else if (e.type === 'win') arcCenter('¡NIVEL COMPLETADO!', 2200); else if (e.type === 'results') showArcResults(); else if (e.type === 'over') setTimeout(showArcOver, 600); }
  a.events.length = 0;
}
function arcPause() {
  const a = app.arc; if (!a || a.state === 'win' || a.state === 'over') return; const ex = document.getElementById('arcPauseM'); if (ex) { ex.remove(); a.paused = false; return; } a.paused = true;
  const d = document.createElement('div'); d.className = 'scr modal'; d.id = 'arcPauseM'; d.innerHTML = `<div class="dark" style="padding:26px 30px;display:flex;flex-direction:column;gap:12px;min-width:280px;text-align:center"><div class="bung" style="font-size:30px;color:#ffb81c">PAUSA</div><button class="btn primary" id="pc">CONTINUAR</button><button class="btn" id="pr">REINICIAR NIVEL</button><button class="btn" id="pq">SALIR AL MUNDO</button></div>`; ui.appendChild(d);
  d.querySelector('#pc').onclick = () => { d.remove(); a.paused = false; }; d.querySelector('#pr').onclick = () => { d.remove(); startArcade(app.arcLv); }; d.querySelector('#pq').onclick = () => { d.remove(); exitArcade(); };
}
function exitArcade(toWorld = true) { const lv = app.arcLv; if (app.arc) { app.arc.dispose(); app.arc = null; } arcHud = null; app.mode = 'menu'; if (toWorld && lv) showPlatWorld(lv.world); else showPlat(); }
function showArcResults() {
  app.view = 'arcres'; const a = app.arc; const lv = app.arcLv; const r = a.result(); arcHud = null; const st = (platSave().lv[lv.id] ||= {}); const got = { done: r.done, crates: r.done && r.allCrates, fast: r.fast, nodeath: r.noDeath }; const fresh = [];
  for (const [k] of ARC_MISSIONS) if (got[k] && !st[k]) { st[k] = true; fresh.push(k); }
  if (r.done && (!st.best || r.time < st.best)) st.best = r.time; const pay = r.coins + fresh.length * 50; S.paws += pay; D.persist(); audio.playMusic('menu');
  const next = ARC_LEVELS[lv.diff + 1];
  screen(`<div style="position:absolute;inset:0;background:rgba(11,15,23,.72)"></div><div class="layout" style="align-items:center"><header style="flex-direction:column;justify-content:center"><div class="bung big" style="font-size:clamp(38px,6vw,80px);line-height:1">¡NIVEL COMPLETADO!</div><div class="bung" style="font-size:28px">${lv.name} · ${fmtT(r.time)}</div></header>
  <main style="width:min(520px,100%)"><div class="dark res" style="width:100%">${ARC_MISSIONS.map(([k, ic, txt]) => `<div class="r ${fresh.includes(k) ? 'me' : ''}"><span style="font-size:22px;width:30px">${ic}</span><span style="flex:1">${txt}${k === 'crates' ? ` (${r.crates}/${r.total})` : k === 'fast' ? ` (meta ${fmtT(r.par)})` : ''}</span><span>${st[k] ? (fresh.includes(k) ? '💎 ¡NUEVA!' : '💎') : '—'}</span></div>`).join('')}
    <div class="r"><span style="flex:1">Monedas</span><span>+${pay}${fresh.length ? ` (gemas +${fresh.length * 50})` : ''}</span></div></div></main>
  <footer style="justify-content:center">${next && next.world === lv.world ? '<button class="btn primary" id="nx">SIGUIENTE NIVEL</button>' : next ? '<button class="btn primary" id="nw">¡SIGUIENTE MUNDO!</button>' : ''}<button class="btn" id="rp">REPETIR</button><button class="btn" id="wm">MUNDO</button></footer></div>`);
  if (fresh.length) audio.sfx('unlock'); notify(PR.checkAchievements());
  on('#nx', () => { audio.sfx('select'); if (app.arc) { app.arc.dispose(); app.arc = null; } arcBrief(next); }); on('#nw', () => { audio.sfx('select'); exitArcade(false); showPlatWorld(next.world); });
  on('#rp', () => { audio.sfx('select'); startArcade(lv); }); on('#wm', () => { audio.sfx('back'); exitArcade(); });
  if (params.has('auto')) window.__results = true;
}
function showArcOver() {
  const a = app.arc; if (!a) return; const lv = app.arcLv; arcHud = null; const coins = a.coins; S.paws += Math.floor(coins / 2); D.persist();
  screen(`<div style="position:absolute;inset:0;background:rgba(11,15,23,.7)"></div><div class="modal"><div class="dark" style="padding:26px 30px;text-align:center;min-width:300px"><div class="bung pink" style="font-size:48px">SIN VIDAS</div><div style="font-weight:800;color:#c9d2e0;margin:6px 0 14px">Te quedas con la mitad de las monedas: +${Math.floor(coins / 2)}</div><div style="display:flex;gap:8px;justify-content:center"><button class="btn primary" id="rp">REINTENTAR</button><button class="btn" id="wm">MUNDO</button></div></div></div>`);
  on('#rp', () => { audio.sfx('select'); startArcade(lv); }); on('#wm', () => { audio.sfx('back'); exitArcade(); });
}
function showMap() {
  app.view = 'map'; app.mission = null;
  const rows = D.CUPS.map(c => { const open = D.cupUnlocked(c.id); const trks = D.TRACKS.filter(t => t.cup === c.id); const got = trks.reduce((a, t) => a + (S.stars[t.id] || 0), 0);
    return `<div class="cuprow"><button class="cupc dark" data-cup="${c.id}" style="border-color:${c.col};${open ? '' : 'opacity:.75'}" ${open ? '' : 'disabled'} data-sfx>
      <span class="bung" style="font-size:19px;color:${c.col};line-height:1.1">${c.name}</span>
      <span style="font-weight:900;font-size:14px">${got}/${trks.length * 3} <span style="color:#ffb81c">★</span> ${S.cupsWon[c.id] ? '· ' + trophy(18) : ''}</span>
      <span style="font-weight:800;font-size:12.5px;color:#aab4c8">Premio: ${c.prize}</span>
      ${(() => { const n = +(/^c(\d+)$/.exec(c.id) || [0, 0])[1]; return n >= 10 ? `<span style="font-weight:900;font-size:12.5px;color:#ff7a5a">👹 Monstruos ${'★'.repeat(Math.min(5, 1 + Math.floor((n - 10) / 6)))}</span><span style="font-weight:900;font-size:12.5px;color:#ffb81c">👑 ${(S.bossCups || {})[c.id] ? 'Jefe vencido' : 'Jefe: ' + (n % 2 ? 'Dragón Rey' : 'Gólem Rey')}</span>` : ''; })()}
      ${open ? `<span class="btn primary" style="padding:8px 12px;font-size:14px;text-align:center;margin-top:6px">JUGAR COPA</span>` : `<span style="display:flex;align-items:center;gap:6px;font-weight:900;color:#ffb81c">${lock(22)} ${c.stars} ★</span>`}</button>
      ${trks.map(t => `<div class="trk ${open ? '' : 'locked'}" ${open ? `data-tr="${t.id}" role="button" tabindex="0" title="Correr solo esta pista"` : ''}>${open ? '<span class="trk-go">▶ CORRER</span>' : ''}<img src="./thumbs/${t.thumb || t.id}.jpg" alt="" loading="lazy"><div class="cap"><span class="bung" style="font-size:17px">${t.name}</span>${open ? `<span style="display:flex;gap:2px">${[0, 1, 2].map(i => star(i < (S.stars[t.id] || 0) ? '#ffb81c' : 'rgba(255,255,255,.25)', 20)).join('')}</span>` : ''}</div>${open ? '' : `<div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;gap:8px;padding-bottom:26px">${lock(36)}<span class="bung" style="color:#ffb81c">${c.stars} ★</span></div>`}</div>`).join('')}</div>`; }).join('');
  screen(`<div style="position:absolute;inset:0;background:rgba(11,15,23,.7)"></div><div class="layout">
  <header><span class="bung outline title" style="color:#ffb81c">MODO AVENTURA</span><div class="hrow">${musicBtn()}${chipsHtml()}</div></header>
  <div class="sub">Gana estrellas en cada pista (3 por ganar, 2 por podio, 1 por quedar entre los 5 primeros) para abrir nuevas copas, karts y pilotos.</div>
  <main>${rows}</main><footer><button class="btn" id="bk" data-sfx>← VOLVER</button></footer></div>`);
  on('#bk', () => { audio.sfx('back'); showTitle(); });
  on('[data-cup]', (el) => { audio.sfx('select'); const cup = el.dataset.cup; showSelect(() => startCup(cup)); });
  on('[data-tr]', (el) => { const t = D.TRACKS.find(x => x.id === el.dataset.tr); if (!t) return; audio.sfx('select'); app.gp = null; app.tt = false; app.mission = null; app.fromMap = true; startRace(t); });
}
function showSelect(next) {
  app.view = 'select'; let sel = D.charUnlocked(S.char) ? S.char : 'kiara'; let body = D.kartUnlocked(D.KARTS.find(k => k.id === S.kart)) ? S.kart : 'classic'; if (body !== S.kart) S.kart = body;
  if (!studio) studio = buildStudio(); studio.offset = innerWidth > 900 ? [0.22, 0.12] : [0, 0.2]; studio.set(sel, body);
  const render = () => {
    const c = D.CHARS[sel]; const st = D.finalStats(sel, body); const own = D.charUnlocked(sel); const price = D.CHAR_PRICE[sel]; const okTxt = own ? '¡LISTO!' : `${paw('#fff3c4', 20)} COMPRAR ${price.toLocaleString('es')}`; const lab = [['Velocidad', st.vel, '#ff3b30'], ['Aceleración', st.acc, '#ffb81c'], ['Manejo', st.man, '#3ad6ff'], ['Peso', st.peso, '#b388ff']];
    const statsHtml = lab.map(([n, v, col]) => `<div class="stat"><b>${n}</b><div class="bar"><i style="width:${Math.max(6, Math.min(100, v * 20))}%;background:${col}"></i></div></div>`).join('');
    screen(`<div class="layout"><header><span class="bung outline title" style="color:#ffb81c">ELIGE TU PILOTO</span><div class="hrow">${musicBtn()}${chipsHtml()}</div></header>
    <main><div class="selmain"><div class="chargrid">${D.CHAR_ORDER.map(id => { const ch = D.CHARS[id]; const open = D.charUnlocked(id); return `<button class="card ${id === sel ? 'sel' : ''} ${open ? '' : 'locked'}" data-c="${id}" style="background:linear-gradient(170deg,${hex(ch.kart[0])} 0%,#0b0f17 105%)" data-sfx><img src="${portrait(id)}" alt=""><div class="cap"><div class="bung" style="font-size:14px;line-height:1.1">${ch.name}</div>${open ? `<div style="font-weight:800;font-size:11px;color:#aab4c8">${ch.breed}</div>` : `<div style="display:flex;align-items:center;justify-content:center;gap:3px;font-weight:900;font-size:12px;color:#ffc93c">${paw('#ffc93c', 13)}${D.CHAR_PRICE[id].toLocaleString('es')}</div>`}</div>${open ? '' : `<div class="lockov" style="background:rgba(6,8,12,.3);align-items:flex-start;padding-top:8px">${lock(22)}</div>`}</button>`; }).join('')}</div>
    <div class="info-desk dark"><div style="display:flex;align-items:center;justify-content:space-between;gap:8px"><span class="bung" style="font-size:34px">${c.name}</span><span class="pill" style="background:#ff3b30">${c.vibe}</span></div>
      <div style="font-weight:900;font-size:16px;color:#e8edf5;margin-bottom:10px">${c.breed} · Kart ${D.KARTS.find(k => k.id === body).name}</div>${statsHtml}
      <div style="display:flex;gap:10px;margin-top:14px"><button class="btn" data-bk data-sfx>←</button><button class="btn primary" data-ok style="flex:1;display:flex;align-items:center;justify-content:center;gap:6px${own || S.paws >= price ? '' : ';filter:grayscale(.7)'}" data-sfx>${okTxt}</button></div></div></div></main>
    <footer><div class="info-mob dark"><img src="${portrait(sel)}" alt="" style="width:52px;height:52px;border-radius:50%;background:${hex(c.kart[0])}"><div style="flex:1;min-width:0"><div class="bung" style="font-size:18px;line-height:1.1">${c.name} <span class="pill" style="background:#ff3b30;font-family:Barlow;font-size:11px;vertical-align:middle">${c.vibe}</span></div><div style="font-weight:800;font-size:12px;color:#e8edf5">${c.breed}</div></div><button class="btn" data-bk style="padding:12px 14px" data-sfx>←</button><button class="btn primary" data-ok style="padding:12px 14px;display:flex;align-items:center;gap:4px${own || S.paws >= price ? '' : ';filter:grayscale(.7)'}" data-sfx>${okTxt}</button></div></footer></div>`);
    on('[data-c]', (el) => { const id = el.dataset.c; sel = id; const v = SPECIES_VOICE[id]; audio.voice(v[0], v[1]); studio.set(sel, body); render(); });
    on('[data-bk]', () => { audio.sfx('back'); showTitle(); });
    on('[data-ok]', () => {
      if (!D.charUnlocked(sel)) { if (D.buyChar(sel)) { audio.sfx('unlock'); toast('¡' + D.CHARS[sel].name + ' es tuyo!', '#2fbf71'); S.char = sel; D.persist(); render(); notifyT = Date.now() + 2000; notify(PR.checkAchievements()); } else { audio.sfx('wrong'); toast(`Te faltan ${(D.CHAR_PRICE[sel] - S.paws).toLocaleString('es')} monedas. ¡Recoge monedas en las carreras!`); } return; }
      audio.sfx('select'); S.char = sel; S.kart = body; D.persist(); next(); });
  };
  render();
}
function showTrackPick(tt = false) {
  app.view = 'tracks'; studio && (studio.offset = [0, 0]);
  screen(`<div style="position:absolute;inset:0;background:rgba(11,15,23,.72)"></div><div class="layout"><header><span class="bung outline title" style="color:#19d3c5">${tt ? 'CONTRARRELOJ' : 'CARRERA LIBRE'}</span><div class="hrow">${musicBtn()}${chipsHtml()}</div></header>
  ${tt ? '<div class="sub" style="margin-bottom:8px">Corre solo contra el reloj con 3 Nitros. Tu mejor carrera queda grabada como un fantasma para que compitas contra él. Cada récord nuevo da 40 monedas.</div>' : ''}<main><div class="cards" style="grid-template-columns:repeat(auto-fill,minmax(260px,1fr))">${D.TRACKS.map(t => { const open = D.trackUnlocked(t); return `<button class="trk ${open ? '' : 'locked'}" data-t="${t.id}" style="max-width:none" data-sfx><img src="./thumbs/${t.thumb || t.id}.jpg" alt=""><div class="cap"><span class="bung" style="font-size:17px">${t.name}</span>${tt ? `<span class="bung" style="font-size:16px;color:${(S.records || {})[t.id] ? '#19d3c5' : '#aab4c8'}">${(S.records || {})[t.id] ? '⏱ ' + fmtT(S.records[t.id].time) : 'Sin récord'}</span><span class="wb" data-wb="${t.id}" style="position:absolute;left:8px;top:8px;padding:3px 8px;border-radius:8px;background:rgba(11,15,23,.75);font-weight:800;font-size:12px;display:none"></span>` : `<span style="display:flex;gap:2px">${[0, 1, 2].map(i => star(i < (S.stars[t.id] || 0) ? '#ffb81c' : 'rgba(255,255,255,.25)', 18)).join('')}</span>`}</div>${open ? '' : `<div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;padding-bottom:26px">${lock(36)}</div>`}</button>`; }).join('')}</div></main><footer><button class="btn" id="bk" data-sfx>← VOLVER</button></footer></div>`);
  on('#bk', () => { audio.sfx('back'); showTitle(); });
  if (tt) cloud.bests().then(list => { for (const b of list) { const el = ui.querySelector(`[data-wb="${b.track}"]`); if (el) { el.style.display = 'block'; el.textContent = '🌎 ' + b.name + ' · ' + fmtT(b.time); } } }).catch(() => {});
  on('[data-t]', (el) => { const t = D.TRACKS.find(x => x.id === el.dataset.t); if (!D.trackUnlocked(t)) { audio.sfx('wrong'); toast('Consigue más estrellas en Modo Aventura'); return; } audio.sfx('select'); app.gp = null; app.tt = tt; startRace(t); });
}
function showGarage() {
  app.view = 'garage'; if (!studio) studio = buildStudio(); studio.offset = innerWidth > 900 ? [-0.12, 0.08] : [0, 0.25]; let body = S.kart; let tab = 'mej'; let prev = null; studio.set(S.char, body);
  const LIST = { paint: D.PAINTS, rim: D.RIMS, trail: D.TRAILS }; const LABEL = { paint: 'PINTURA', rim: 'RINES', trail: 'ESTELA' };
  const hx = (n) => '#' + n.toString(16).padStart(6, '0'); const nc = (c) => { const m = Math.max(...c); return `rgb(${c.map(v => Math.round(v / m * 255)).join(',')})`; };
  const swatch = (kind, it) => { const s = 'width:44px;height:44px;border-radius:50%;border:3px solid rgba(255,255,255,.7);flex:none;'; if (kind === 'paint') return it.body == null ? `<div style="${s}background:conic-gradient(${hx(D.CHARS[S.char].kart[0])} 0 50%,${hx(D.CHARS[S.char].kart[1])} 0)"></div>` : `<div style="${s}background:conic-gradient(${hx(it.body)} 0 60%,${it.neon ? nc(it.neon) : hx(it.acc)} 0);${it.neon ? 'box-shadow:0 0 14px ' + nc(it.neon) : ''}"></div>`; if (kind === 'rim') return `<div style="${s}background:radial-gradient(circle,#222 0 28%,${it.neon ? nc(it.neon) : it.color != null ? hx(it.color) : '#dfe3ea'} 30% 62%,#111 64%);${it.neon ? 'box-shadow:0 0 14px ' + nc(it.neon) : ''}"></div>`; return `<div style="${s}background:${it.rainbow ? 'linear-gradient(90deg,#ff3b30,#ffb81c,#2fbf71,#19d3c5,#5b6cff,#b57cff)' : `linear-gradient(90deg,transparent,${nc(it.col)})`};box-shadow:0 0 12px ${it.rainbow ? '#b57cff' : nc(it.col)}"></div>`; };
  const preview = () => { const look = D.kartLook(); if (prev && prev.kind !== 'trail') { const it = LIST[prev.kind].find(x => x.id === prev.id); if (prev.kind === 'paint') look.paint = it.body != null ? it : null; else look.rim = it.color != null || it.neon ? it : null; } studio.set(S.char, body, true, look); };
  const customHtml = () => { const kind = tab; const cur = D.customSel(kind).id; const sel = prev && prev.kind === kind ? prev.id : cur; const it = LIST[kind].find(x => x.id === sel); const own = D.customOwned(kind, sel);
    return `<div style="font-weight:800;font-size:13.5px;color:#aab4c8;margin-bottom:8px">${kind === 'trail' ? 'El color del fuego y las chispas cuando usas turbo.' : kind === 'paint' ? 'Se aplica a todos tus carros.' : 'Los rines de tus llantas.'}</div>
    <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(96px,1fr));gap:8px;max-height:min(46vh,330px);overflow:auto;padding:2px">${LIST[kind].map(x => { const o = D.customOwned(kind, x.id); return `<button data-cu="${x.id}" style="display:flex;flex-direction:column;align-items:center;gap:5px;padding:8px 4px;border-radius:12px;background:${x.id === sel ? 'rgba(255,184,28,.22)' : 'rgba(255,255,255,.06)'};border:2px solid ${x.id === sel ? '#ffb81c' : 'transparent'};color:#fff" data-sfx>${swatch(kind, x)}<span style="font-weight:900;font-size:12px;line-height:1.1;text-align:center">${x.name}</span><span style="font-weight:900;font-size:11.5px;color:${x.id === cur ? '#2fbf71' : o ? '#9ff2e9' : '#ffc93c'};display:flex;align-items:center;gap:3px">${x.id === cur ? 'USANDO' : o ? 'TUYO' : x.boss ? '👑 JEFE' : paw('#ffc93c', 12) + x.price}</span></button>`; }).join('')}</div>
    ${sel === cur ? '' : !own && it.boss ? `<div style="margin-top:12px;font-weight:900;color:#ffb81c;text-align:center">👑 ${it.how} en las copas lejanas</div>` : own ? `<button class="btn teal" id="cuEq" style="width:100%;margin-top:12px" data-sfx>USAR ${it.name.toUpperCase()}</button>` : `<button class="btn primary" id="cuBuy" style="width:100%;margin-top:12px;display:flex;align-items:center;justify-content:center;gap:6px${S.paws >= it.price ? '' : ';filter:grayscale(.7)'}" data-sfx>${paw('#fff3c4', 20)} COMPRAR ${it.name.toUpperCase()} · ${it.price}</button>`}`; };
  const render = () => {
    const tabsHtml = `<div style="display:flex;gap:6px;margin-bottom:12px;flex-wrap:wrap">${[['mej', 'MEJORAS'], ['paint', LABEL.paint], ['rim', LABEL.rim], ['trail', LABEL.trail]].map(([id, l]) => `<button class="btn ${tab === id ? 'primary' : ''}" data-tb="${id}" style="padding:7px 12px;font-size:13.5px" data-sfx>${l}</button>`).join('')}</div>`;
    const k = D.KARTS.find(x => x.id === body); const st = D.finalStats(S.char, body); const owned = D.kartUnlocked(k); const UP = D.upgradesFor(body); const price = D.KART_PRICE[body];
    screen(`<div class="layout"><header><span class="bung outline title" style="color:#19d3c5">GARAJE</span><div class="hrow">${musicBtn()}${chipsHtml()}</div></header>
    <main><div class="dark gpanel">${tabsHtml}${tab === 'mej' ? `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><span class="bung" style="font-size:26px">${k.name}</span>${S.kart === body ? '<span class="pill" style="background:#2fbf71">EQUIPADO</span>' : ''}</div>
      <div style="font-weight:900;font-size:15px;color:#bfefff;margin:2px 0 10px">${k.desc}</div>
      ${owned ? '' : `<div style="padding:10px 12px;border-radius:12px;background:rgba(255,184,28,.14);border:2px solid #ffb81c;font-weight:900;font-size:14px;margin-bottom:8px">Este carro aún no es tuyo. Cómpralo para correr con él y mejorarlo.</div>`}
      ${D.UPGRADES.map(u => { const lv = UP[u.id]; const cost = D.upgradeCost(lv); const max = lv >= 5; return `<div class="stat"><b style="width:80px">${u.name}</b><div style="display:flex;gap:4px;flex:1">${[0, 1, 2, 3, 4].map(i => `<div style="flex:1;height:15px;border-radius:5px;background:${i < lv ? u.col : 'rgba(255,255,255,.14)'};box-shadow:${i < lv ? '0 0 8px ' + u.col : 'none'}"></div>`).join('')}</div><button class="up" data-u="${u.id}" ${max || !owned || S.paws < cost ? 'disabled' : ''} style="display:flex;align-items:center;gap:4px;padding:5px 9px;border-radius:12px;background:${max ? '#2fbf71' : '#ffb81c'};color:#0b0f17;font-weight:900;font-size:13px;min-width:78px;justify-content:center;opacity:${!max && (!owned || S.paws < cost) ? .5 : 1}" title="${u.desc}" data-sfx>${max ? 'MÁX' : paw('#fff3c4', 15) + cost}</button></div>`; }).join('')}
      <div style="margin-top:10px;padding:10px 12px;border-radius:14px;background:rgba(25,211,197,.15);border:2px dashed #19d3c5;font-weight:900;font-size:14px">Velocidad ${(st.vel).toFixed(1)} · Aceleración ${(st.acc).toFixed(1)} · Turbo +${Math.round((st.turbo - 1) * 100)}%</div>
      ${owned ? (S.kart !== body ? '<button class="btn teal" id="eq" style="width:100%;margin-top:12px" data-sfx>EQUIPAR</button>' : '') : `<button class="btn primary" id="buy" style="width:100%;margin-top:12px;display:flex;align-items:center;justify-content:center;gap:6px${S.paws >= price ? '' : ';filter:grayscale(.7)'}" data-sfx>${paw('#fff3c4', 20)} COMPRAR ${price.toLocaleString('es')}</button>`}` : customHtml()}</div></main>
    <footer class="gfoot"><button class="btn" id="bk" data-sfx>← VOLVER</button><div class="kartrow">${D.KARTS.map(x => { const open = D.kartUnlocked(x); return `<button class="card ${x.id === body ? 'sel' : ''}" data-k="${x.id}" style="background:${open ? 'linear-gradient(170deg,#1f6f8b,#10233f)' : 'linear-gradient(170deg,#2a2440,#120a22)'}" data-sfx><img src="${kartIcon(x.id, !open)}" alt="" style="position:absolute;left:50%;top:-8%;transform:translateX(-50%);width:88%"><div class="cap"><div class="bung" style="font-size:13px">${x.name}</div><div style="font-weight:900;font-size:11px;color:${open ? '#9ff2e9' : '#ffb81c'}">${open ? (S.kart === x.id ? 'Equipado' : 'Tuyo') : paw('#ffc93c', 11) + ' ' + D.KART_PRICE[x.id].toLocaleString('es')}</div></div>${open ? '' : `<div style="position:absolute;left:50%;top:28%;transform:translateX(-50%)">${lock(34)}</div>`}</button>`; }).join('')}</div></footer></div>`);
    on('[data-k]', (el) => { body = el.dataset.k; audio.sfx('click'); preview(); render(); });
    on('#eq', () => { S.kart = body; D.persist(); audio.sfx('buy'); render(); });
    on('[data-u]', (el) => { const id = el.dataset.u; const UP = D.upgradesFor(body); const cost = D.upgradeCost(UP[id]); if (S.paws < cost || UP[id] >= 5) { audio.sfx('wrong'); return; } S.paws -= cost; UP[id]++; D.persist(); audio.sfx('buy'); render(); notify(PR.checkAchievements()); });
    on('#buy', () => { if (D.buyKart(body)) { S.kart = body; D.persist(); audio.sfx('unlock'); toast('¡El ' + D.KARTS.find(x => x.id === body).name + ' es tuyo!', '#2fbf71'); render(); notifyT = Date.now() + 2000; notify(PR.checkAchievements()); } else { audio.sfx('wrong'); toast(`Te faltan ${(D.KART_PRICE[body] - S.paws).toLocaleString('es')} monedas`); } });
    on('#bk', () => { audio.sfx('back'); showTitle(); });
    on('[data-tb]', (el) => { tab = el.dataset.tb; prev = null; audio.sfx('click'); preview(); render(); });
    on('[data-cu]', (el) => { prev = { kind: tab, id: el.dataset.cu }; audio.sfx('click'); if (D.customOwned(tab, prev.id)) { D.equipCustom(tab, prev.id); prev = null; } preview(); render(); });
    on('#cuEq', () => { D.equipCustom(tab, prev.id); prev = null; audio.sfx('buy'); preview(); render(); });
    on('#cuBuy', () => { const it = LIST[tab].find(x => x.id === prev.id); if (D.buyCustom(tab, prev.id)) { prev = null; audio.sfx('unlock'); toast('¡' + it.name + ' es tuyo!', '#2fbf71'); preview(); render(); notifyT = Date.now() + 2000; notify(PR.checkAchievements()); } else { audio.sfx('wrong'); toast(`Te faltan ${(it.price - S.paws).toLocaleString('es')} monedas`); } });
  };
  render();
}
function showOptions() {
  app.view = 'options';
  screen(`<div class="modal"><div class="dark" style="width:min(560px,92vw);padding:24px 28px"><div class="bung" style="font-size:32px;color:#ffb81c;margin-bottom:10px">OPCIONES</div>
    <div class="stat"><b>Música</b>${musicBtn()}</div>
    ${isTouch ? `<div class="stat"><b>Vibración</b><button class="btn ${S.settings.vib === false ? '' : 'primary'}" id="vibB" style="padding:8px 16px">${S.settings.vib === false ? 'NO' : 'SÍ'}</button></div>` : ''}
    <label class="stat"><b>Volumen música</b><input class="slider" type="range" min="0" max="1" step="0.05" value="${S.settings.music}" id="mu"></label>
    <label class="stat"><b>Efectos</b><input class="slider" type="range" min="0" max="1" step="0.05" value="${S.settings.sfx}" id="fx"></label>
    <div class="stat"><b>Gráficos</b><button class="btn ${quality === 'alta' ? 'primary' : ''}" data-q="alta" style="padding:8px 14px" data-sfx>ALTA</button><button class="btn ${quality === 'baja' ? 'primary' : ''}" data-q="baja" style="padding:8px 14px" data-sfx>RÁPIDA</button></div>
    <div style="margin-top:14px;font-weight:900;font-size:14.5px;line-height:1.7;color:#c9d2e0"><div class="bung" style="font-size:18px;color:#fff">CONTROLES</div>
      Espacio, flecha arriba o W: acelerar · Flechas o A/D: girar · Shift: saltar y derrapar (mantén para cargar el mini-turbo) · E, X o Enter: usar premio · Esc o P: pausa · M: silenciar música<br>Control: stick para girar, A o RT acelera, LB/RB derrape, B o X premio. En celular aparecen botones en pantalla.<br>Truco: acelera justo cuando dice "1" para una salida turbo.</div>
    <div style="display:flex;gap:10px;margin-top:16px"><button class="btn primary" id="ok" data-sfx>LISTO</button><button class="btn" id="reset" data-sfx style="margin-left:auto;font-size:13px">BORRAR PROGRESO</button></div></div></div>`);
  ui.querySelector('#mu').addEventListener('input', (e) => { S.settings.music = +e.target.value; audio.setVolumes(S.settings.music, S.settings.sfx); D.persist(); });
  ui.querySelector('#fx').addEventListener('input', (e) => { S.settings.sfx = +e.target.value; audio.setVolumes(S.settings.music, S.settings.sfx); audio.sfx('coin'); D.persist(); });
  on('[data-q]', (el) => { quality = S.settings.quality = el.dataset.q; S.settings.qualityChosen = true; D.persist(); setQuality(quality); showOptions(); });
  on('#ok', () => { audio.sfx('back'); showTitle(); });
  on('#reset', () => { if (confirmReset()) { D.deleteProfile(); location.reload(); } });
}
let resetArmed = 0; function confirmReset() { if (Date.now() - resetArmed < 3000) return true; resetArmed = Date.now(); toast('Toca otra vez para borrar todo el progreso', '#d7263d'); return false;   on('#vibB', () => { S.settings.vib = S.settings.vib === false; D.persist(); if (S.settings.vib) haptic([60, 40, 60]); showOptions(); });
}

// ---------- carreras ----------
function startCup(cupId) {
  const tracks = D.TRACKS.filter(t => t.cup === cupId); app.gp = { cup: cupId, tracks, i: 0, points: {}, history: [], rivals: D.CHAR_ORDER.filter(c => c !== S.char).sort(() => Math.random() - 0.5).slice(0, 7) };
  startRace(tracks[0]);
}
const ghostKey = (id) => `racekarts.ghost.${S.name}.${id}`;
function loadGhost(id) { try { const g = JSON.parse(localStorage.getItem(ghostKey(id)) || 'null'); if (!g) return null; const p = D.PAINTS.find(x => x.id === g.paint), rm = D.RIMS.find(x => x.id === g.rim); g.look = { paint: p && p.body != null ? p : null, rim: rm && (rm.color != null || rm.neon) ? rm : null }; return g; } catch { return null; } }
function saveGhost(id, race, time) { try { localStorage.setItem(ghostKey(id), JSON.stringify({ char: S.char, kart: S.kart, paint: D.customSel('paint').id, rim: D.customSel('rim').id, dt: 0.1, time, s: race.rec })); } catch { /* sin espacio */ } }
// Vibración: Android usa navigator.vibrate; iPhone (Safari iOS 18+) no lo tiene, así que se usa el truco del interruptor oculto que produce un toque háptico.
let hapLabel = null;
function hapTick() { if (!hapLabel) { hapLabel = document.createElement('label'); hapLabel.setAttribute('aria-hidden', 'true'); hapLabel.style.cssText = 'position:fixed;left:-9999px;top:0;width:1px;height:1px;overflow:hidden;opacity:0;pointer-events:none'; const inp = document.createElement('input'); inp.type = 'checkbox'; inp.setAttribute('switch', ''); inp.tabIndex = -1; hapLabel.appendChild(inp); document.body.appendChild(hapLabel); } try { hapLabel.click(); } catch (_) {} }
function haptic(p) { if (!isTouch || S.settings.vib === false) return; if (navigator.vibrate) { try { navigator.vibrate(p); } catch (_) {} return; } const pulses = Array.isArray(p) ? p.filter((_, i) => i % 2 === 0) : [p]; let t = 0; pulses.forEach((ms, i) => { setTimeout(hapTick, t); if (ms >= 60) setTimeout(hapTick, t + 45); t += ms + (Array.isArray(p) ? (p[i * 2 + 1] || 0) : 0); }); }
function musicFor(t) { const n = +(/^c(\d+)$/.exec(t.cup || '') || [0, 0])[1]; if (n >= 10) { const ct = D.TRACKS.filter(x => x.cup === t.cup); return ct[ct.length - 1].id === t.id ? 'boss' : 'monsters'; } return t.music; }
function startRace(track) { renderer.shadowMap.autoUpdate = true;
  const l = loading(`Cargando ${track.name}…`); audio.stopMusic();
  const th = THEMES[track.theme] || {}; const want = th.space ? [] : [...new Set([...(th.trees || []), 'bush'].flatMap(k => NATURE_FOR[k] || []))];
  const natP = want.length ? loadModelParts(want).catch(() => null) : Promise.resolve(null);
  setTimeout(async () => {
    const nature = await natP;
    if (app.race) { app.race.dispose(); app.race = null; }
    const scene = new THREE.Scene();
    const tt = !!app.tt && !app.gp && !app.net; const ghost = tt ? loadGhost(track.id) : null; const net = app.net || null;
    const race = new Race({ renderer, scene, track, playerChar: S.char, playerKart: S.kart, upgrades: D.upgradesFor(S.kart), look: D.kartLook(), trail: D.customSel('trail'), quality, rivals: app.gp ? app.gp.rivals : null, tt, ghost, net, nature });
    if (app.gp && app.gp.cup === 'arcoiris' && S.cupsWon.arcoiris) { race.player.item = 'dorada'; race.player.count = 1; }
    app.race = race; app.track = track; app.mode = 'race'; app.view = 'race'; l.remove();
    audio.playMusic(musicFor(track)); buildHud(); if (params.has('auto')) window.__raceReady = true; if (net) { online.send({ t: 'loaded' }); center('ESPERANDO A LOS DEMÁS…', 'pink', 60000); }
  }, 60);
}
let hudEls = null, miniBg = null, lastHud = {}, msgTimer = 0;
function buildHud() {
  const r = app.race;
  screen(`<div id="hud">
    <div class="itembox glass" id="hItem"><span class="pill" id="hItemN" style="display:none"></span></div>
    <div class="coins glass">${paw('#ffc93c', 26)}<span class="bung" id="hCoins" style="font-size:24px;text-shadow:0 2px 8px rgba(0,0,0,.6)">×00</span></div>
    <div class="rank" id="hRank"></div>
    <div class="lapt"><div class="bung outline" style="font-size:clamp(24px,3vw,40px)" id="hLap">VUELTA 1/3</div><div class="bung" id="hTime" style="font-size:clamp(16px,1.8vw,26px);margin-top:2px;text-shadow:0 3px 0 #0b0f17">0:00.00</div><div style="font-weight:900;font-size:14px;margin-top:4px;text-shadow:0 2px 0 #0b0f17">${app.track.name}</div></div>
    <div class="mini glass"><canvas id="hMini" width="240" height="240"></canvas></div>
    <div class="chargebar" id="hCharge" style="opacity:0"><div class="bung" style="font-size:16px;letter-spacing:2px;text-shadow:0 2px 0 #0b0f17">MINI-TURBO</div><div class="bar"><i id="hChargeI" style="width:0%"></i></div></div>
    <div class="place"><div class="bung big p" id="hPlace">12</div><div class="o" id="hPlaceO">º/12</div></div>
    <canvas id="hSpeed" style="position:absolute;inset:0;width:100%;height:100%"></canvas>
    <div class="feed" id="hFeed"></div><div id="hCenter"></div>
    <div class="hrow" style="position:absolute;right:clamp(14px,2.4vw,36px);top:clamp(110px,11vw,150px);pointer-events:auto"><button class="btn mbtn" data-music aria-label="Música">${S.settings.music > 0 ? '♪ SÍ' : '♪ NO'}</button><button class="btn" id="hPause" style="padding:8px 14px;font-size:14px" aria-label="Pausa">II</button></div>
  </div>${touchControls()}`);
  if (r.tt) { ui.querySelector('.place').style.display = 'none'; const rec = (S.records || {})[app.track.id]; ui.querySelector('#hRank').outerHTML = `<div class="rank" id="hRank"><div class="me" style="flex-direction:column;align-items:flex-start;gap:2px;padding:8px 14px"><span style="font-size:12px;opacity:.8">RÉCORD</span><span class="bung" style="font-size:22px">${rec ? fmtT(rec.time) : '—'}</span></div><div id="hSplits" style="display:none;flex-direction:column;align-items:flex-start;gap:2px;padding:6px 14px"></div></div>`; }
  hudEls = { item: ui.querySelector('#hItem'), itemN: ui.querySelector('#hItemN'), coins: ui.querySelector('#hCoins'), rank: ui.querySelector('#hRank'), lap: ui.querySelector('#hLap'), time: ui.querySelector('#hTime'), mini: ui.querySelector('#hMini'), charge: ui.querySelector('#hCharge'), chargeI: ui.querySelector('#hChargeI'), place: ui.querySelector('#hPlace'), placeO: ui.querySelector('#hPlaceO'), feed: ui.querySelector('#hFeed'), center: ui.querySelector('#hCenter'), speed: ui.querySelector('#hSpeed') };
  speedLines = Array.from({ length: 48 }, () => ({ a: Math.random() * Math.PI * 2, r: Math.random(), w: 1 + Math.random() * 2.5, l: 0.2 + Math.random() * 0.25 }));
  on('#hPause', () => togglePause()); bindTouch(); swipeControls(); setTimeout(() => { const h = document.getElementById('swipeHint'); if (h) h.style.opacity = 0; }, 6000); lastHud = {};
  // fondo del minimapa
  const td = r.td; const xs = td.p.map(p => p.x), zs = td.p.map(p => p.z); const mnx = Math.min(...xs), mnz = Math.min(...zs); const sc = 200 / Math.max(Math.max(...xs) - mnx, Math.max(...zs) - mnz);
  const mp = (p) => [(p.x - mnx) * sc + 20, (p.z - mnz) * sc + 20]; miniBg = { mp };
  const c = document.createElement('canvas'); c.width = c.height = 240; const g = c.getContext('2d'); g.lineJoin = 'round';
  const path = () => { g.beginPath(); td.p.forEach((p, i) => { const [x, y] = mp(p); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.closePath(); };
  path(); g.strokeStyle = 'rgba(11,15,23,.55)'; g.lineWidth = 16; g.stroke(); path(); g.strokeStyle = '#fff'; g.lineWidth = 8; g.stroke(); miniBg.c = c;
}
function center(text, cls = 'big', dur = 1100) { if (!hudEls) return; hudEls.center.innerHTML = `<div class="center bung ${cls} pop">${text}</div>`; clearTimeout(msgTimer); msgTimer = setTimeout(() => { if (hudEls) hudEls.center.innerHTML = ''; }, dur); }
function feed(text, col = '#ff3b30') { if (!hudEls) return; const d = document.createElement('div'); d.className = 'dark'; d.style.borderColor = col; d.textContent = text; hudEls.feed.appendChild(d); setTimeout(() => d.remove(), 2800); while (hudEls.feed.children.length > 3) hudEls.feed.firstChild.remove(); }
let rouletteI = 0, speedLines = [], speedI = 0;
function drawSpeed(dt, h) {
  const c = hudEls.speed; const W = innerWidth, H = innerHeight; if (c.width !== W) { c.width = W; c.height = H; } const g = c.getContext('2d'); g.clearRect(0, 0, W, H);
  const target = h.boost ? 1 : h.speed01 > 0.92 ? 0.25 : 0; speedI += (target - speedI) * Math.min(1, dt * 6); if (speedI < 0.02 || h.state !== 'race') return;
  const cx = W / 2, cy = H * 0.42, R = Math.hypot(W, H) / 2; g.lineCap = 'round';
  for (const s of speedLines) { s.r += dt * (2.2 + s.w * 0.4); if (s.r > 1) { s.r = 0.35 + Math.random() * 0.2; s.a = Math.random() * Math.PI * 2; } const r1 = R * s.r, r2 = r1 + R * s.l; g.strokeStyle = `rgba(255,255,255,${0.55 * speedI * Math.min(1, (s.r - 0.35) * 4)})`; g.lineWidth = s.w; g.beginPath(); g.moveTo(cx + Math.cos(s.a) * r1, cy + Math.sin(s.a) * r1 * 0.7); g.lineTo(cx + Math.cos(s.a) * r2, cy + Math.sin(s.a) * r2 * 0.7); g.stroke(); }
}
function updateHud(dt) {
  const r = app.race; if (!r || !hudEls) return; const h = r.hud();
  if (app.mission) { let me = hudEls.mis; if (!me) { me = hudEls.mis = document.createElement('div'); me.style.cssText = 'position:absolute;left:50%;bottom:calc(12px + env(safe-area-inset-bottom));transform:translateX(-50%);pointer-events:none;background:rgba(20,12,40,.78);border:2px solid #ff5fa8;border-radius:12px;padding:4px 12px;font:900 15px Barlow,sans-serif;color:#fff;white-space:nowrap'; hudEls.center.parentNode.appendChild(me); } const tx = mLive(app.mission, r); if (me._t !== tx) { me._t = tx; me.textContent = tx; } }
  { const b = r.boss; let el = hudEls.boss; if (b && !el) { el = hudEls.boss = document.createElement('div'); el.style.cssText = 'position:absolute;left:50%;bottom:calc(52px + env(safe-area-inset-bottom));transform:translateX(-50%);width:min(420px,48vw);pointer-events:none;text-align:center;font:900 15px Barlow,sans-serif;color:#fff;text-shadow:0 2px 0 #000'; el.innerHTML = `<div class="bn"></div><div style="height:14px;border-radius:8px;background:rgba(0,0,0,.55);border:2px solid #ffb81c;overflow:hidden;margin-top:3px"><div class="hp" style="height:100%;width:100%;background:linear-gradient(90deg,#ff3b30,#ff9a1a);transition:width .25s"></div></div>`; hudEls.center.parentNode.appendChild(el); }
    if (el) { if (!b) { el.remove(); hudEls.boss = null; } else { const k = b.hp + '/' + b.dead; if (el._k !== k) { el._k = k; el.querySelector('.bn').textContent = '👑 ' + b.name + (b.dead ? ' · ¡VENCIDO!' : ''); el.querySelector('.hp').style.width = Math.max(0, b.hp / b.max * 100) + '%'; } } } }
  if (h.coins !== lastHud.coins) hudEls.coins.textContent = '×' + String(h.coins).padStart(2, '0');
  const lap = `VUELTA <span style="color:#ffc93c">${h.lap}</span>/${h.laps}`; if (lap !== lastHud.lap) hudEls.lap.innerHTML = lap;
  hudEls.time.textContent = fmtT(h.time); drawSpeed(dt, h);
  if (h.place !== lastHud.place) { hudEls.place.textContent = h.place; hudEls.placeO.textContent = `º/${h.n}`; }
  // premio
  const itemKey = h.item === 'roulette' ? 'roulette' : (h.item || '') + h.count + (h.golden ? 'g' : '');
  if (h.item === 'roulette') { rouletteI += dt; if (rouletteI > 0.08) { rouletteI = 0; const ids = Object.keys(ITEM_INFO); const id = ids[(Math.random() * ids.length) | 0]; hudEls.item.querySelector('img')?.remove(); const im = new Image(); im.src = itemIcon(id); hudEls.item.prepend(im); hudEls.itemN.style.display = 'none'; } }
  else if (itemKey !== lastHud.item) { hudEls.item.querySelectorAll('img,.cnt').forEach(e => e.remove()); if (h.item) { const im = new Image(); im.src = itemIcon(h.item); hudEls.item.prepend(im); hudEls.itemN.style.display = ''; hudEls.itemN.textContent = ITEM_INFO[h.item].name.toUpperCase(); hudEls.itemN.style.background = ITEM_INFO[h.item].col; if (h.count > 1) { const c = document.createElement('div'); c.className = 'cnt'; c.textContent = h.count; hudEls.item.appendChild(c); } } else if (h.golden) { const im = new Image(); im.src = itemIcon('dorada'); im.style.opacity = '.6'; hudEls.item.prepend(im); hudEls.itemN.style.display = ''; hudEls.itemN.textContent = '¡TURBO ILIMITADO!'; hudEls.itemN.style.background = '#ff8a00'; } else hudEls.itemN.style.display = 'none'; }
  lastHud = { coins: h.coins, lap, place: h.place, item: itemKey };
  // mini-turbo
  hudEls.charge.style.opacity = h.drift >= 0 ? 1 : 0; if (h.drift >= 0) { const pct = Math.min(100, h.charge / 3 * 100); hudEls.chargeI.style.width = pct + '%'; hudEls.chargeI.style.background = ['#ffffff', '#3ab4ff', '#ff8a1f', '#ff4fd0'][h.drift]; }
  // ranking (cada 0.25 s)
  r._rk = (r._rk || 0) + dt; if (!r.tt && r._rk > 0.25) { r._rk = 0; const me = r.player; const top = h.order.slice(0, 4); if (!top.includes(me)) top.push(me); hudEls.rank.innerHTML = top.map(k => `<div class="${k === me ? 'me' : ''}"><span class="n">${k.place}</span><img src="${portrait(k.id)}" style="background:${hex(D.CHARS[k.id].kart[0])}" alt=""><span>${k === me ? esc(S.name || D.CHARS[k.id].name) : esc(k.name || D.CHARS[k.id].name)}</span></div>`).join(''); }
  // minimapa
  const g = hudEls.mini.getContext('2d'); g.clearRect(0, 0, 240, 240); g.drawImage(miniBg.c, 0, 0); if (r.ghostMesh && r.ghostMesh.visible) { const [gx, gy] = miniBg.mp(r.ghostMesh.position); g.beginPath(); g.arc(gx, gy, 7, 0, 7); g.fillStyle = 'rgba(255,255,255,.55)'; g.fill(); g.lineWidth = 2; g.strokeStyle = '#19d3c5'; g.stroke(); } for (const k of [...r.karts].reverse()) { const [x, y] = miniBg.mp(k.pos); g.beginPath(); g.arc(x, y, k.isPlayer ? 8 : 5.5, 0, 7); g.fillStyle = hex(D.CHARS[k.id].kart[0]); g.fill(); g.lineWidth = k.isPlayer ? 3 : 2; g.strokeStyle = '#fff'; g.stroke(); }
  // eventos
  for (const e of r.events) {
    if (e.type === 'count') center(String(e.n), 'pink', 900);
    else if (e.type === 'go') { center('¡YA!', 'big', 900); if (app.mission) feed('🎯 Misión: ' + MTXT[app.mission.type](app.mission.n)); }
    else if (e.type === 'msg') center(e.text, 'big', 1400);
    else if (e.type === 'feed') feed(e.text);
    if (e.type === 'finish' && r.net) online.send({ t: 'fin', time: r.player.finishTime });
    else if (e.type === 'vib') haptic(e.p);
    else if (e.type === 'say') { let b = hudEls.say; if (!b) { b = hudEls.say = document.createElement('div'); b.style.cssText = 'position:absolute;left:50%;bottom:calc(96px + env(safe-area-inset-bottom));transform:translateX(-50%) scale(.6);opacity:0;transition:transform .18s,opacity .18s;pointer-events:none;background:#fff;color:#2a0a4a;border-radius:18px;padding:6px 14px;font:900 17px Barlow,sans-serif;box-shadow:0 4px 0 rgba(0,0,0,.25);white-space:nowrap'; hudEls.center.parentNode.appendChild(b); } b.textContent = `${D.CHARS[S.char].name}: ${e.text}`; b.style.opacity = 1; b.style.transform = 'translateX(-50%) scale(1)'; clearTimeout(b._t); b._t = setTimeout(() => { b.style.opacity = 0; b.style.transform = 'translateX(-50%) scale(.6)'; }, 1500); }
    else if (e.type === 'ink') { const f = document.createElement('div'); f.style.cssText = 'position:absolute;inset:0;pointer-events:none;transition:opacity 1.2s;opacity:1;background:' + [[22, 30], [68, 24], [40, 62], [80, 70], [15, 78], [55, 45]].map(([x, y], i) => `radial-gradient(circle at ${x}% ${y}%, rgba(28,8,44,.94) 0 ${9 + i % 3 * 4}%, transparent ${12 + i % 3 * 4}%)`).join(','); hudEls.center.parentNode.appendChild(f); center('¡TINTA!', 'pink', 900); setTimeout(() => { f.style.opacity = 0; }, 2600); setTimeout(() => f.remove(), 4000); }
    else if (e.type === 'flash') { const f = document.createElement('div'); f.style.cssText = 'position:absolute;inset:0;background:#fff;opacity:.85;transition:opacity .5s;pointer-events:none'; hudEls.center.parentNode.appendChild(f); requestAnimationFrame(() => { f.style.opacity = 0; }); setTimeout(() => f.remove(), 600); }
    else if (e.type === 'finish') { const ord = r.tt ? fmtT(r.player.finishTime) : `${e.place}º LUGAR`; hudEls.center.innerHTML = `<div class="center pop" style="display:flex;flex-direction:column;align-items:center;gap:0"><div class="bung big" style="font-size:clamp(70px,13vw,190px);line-height:1">FIN</div><div class="bung ${e.place <= 3 ? 'big' : 'pink'}" style="font-size:clamp(34px,5.5vw,84px);line-height:1.1">${ord}</div></div>`; clearTimeout(msgTimer); if (hudEls.charge) hudEls.charge.style.opacity = 0; }
    else if (e.type === 'split') { const sp = document.getElementById('hSplits'); if (sp) { sp.style.display = 'flex'; } if (sp) sp.insertAdjacentHTML('beforeend', `<span style="font-weight:900;font-size:14px">Vuelta ${e.lap}: ${fmtT(e.t)}</span>`); center('VUELTA ' + e.lap + ' · ' + fmtT(e.t), 'big', 1300); }
    else if (e.type === 'results') r.net ? showOnlineResults() : r.tt ? showTTResults() : app.mission ? showMissionResults() : showResults();
  }
}
function togglePause() {
  const r = app.race; if (!r || r.state === 'finished') return;
  if (r.net) { const ex = document.getElementById('pauseM'); if (ex) { ex.remove(); return; } const d = document.createElement('div'); d.className = 'scr modal'; d.id = 'pauseM'; d.innerHTML = `<div class="dark" style="padding:26px 30px;display:flex;flex-direction:column;gap:12px;min-width:280px;text-align:center"><div class="bung" style="font-size:30px;color:#ffb81c">CARRERA ONLINE</div><div style="font-weight:700;color:#c9d2e0">La carrera sigue mientras ves este menú.</div><button class="btn primary" id="pc">CONTINUAR</button><button class="btn" id="pq">SALIR DE LA SALA</button></div>`; ui.appendChild(d); d.querySelector('#pc').onclick = () => d.remove(); d.querySelector('#pq').onclick = () => { d.remove(); exitRace(); }; return; } r.paused = !r.paused;
  if (r.paused) { audio.sfx('back'); audio.updateEngine(0, false, false, false); const d = document.createElement('div'); d.className = 'scr modal'; d.id = 'pauseM'; d.innerHTML = `<div class="dark" style="padding:26px 30px;display:flex;flex-direction:column;gap:12px;min-width:280px;text-align:center"><div class="bung" style="font-size:36px;color:#ffb81c">PAUSA</div><button class="btn primary" id="pc">CONTINUAR</button><button class="btn" id="pr">REINICIAR</button><button class="btn" id="pq">SALIR AL MENÚ</button></div>`; ui.appendChild(d);
    d.querySelector('#pc').onclick = () => togglePause(); d.querySelector('#pr').onclick = () => { d.remove(); r.paused = false; startRace(app.track); }; d.querySelector('#pq').onclick = () => { d.remove(); exitRace(); }; d.querySelector('#pc').focus(); }
  else { audio.sfx('select'); document.getElementById('pauseM')?.remove(); }
}
function arcBot(a) { const p = a.p; const ahead = a._groundAt(p.pos.x, p.pos.z + 2.2, p.pos.y + 0.05); const higher = a.P.some(pl => pl.top > p.pos.y + 0.3 && pl.z0 > p.pos.z && pl.z0 < p.pos.z + 2.5); const tgt = a.P.find(pl => pl.z1 > p.pos.z + 1); const cx = tgt ? tgt.cx + a._platPos(tgt) : 0; return { run: true, right: p.pos.x > cx + 0.6, left: p.pos.x < cx - 0.6, jump: true, jumpEdge: p.onGround && (!ahead || higher || a.crates.some(c => c.alive && c.kind === 'tnt' && Math.abs(c.pos.x - p.pos.x) < 1.4 && c.pos.z - p.pos.z > 0 && c.pos.z - p.pos.z < 2.6)), spinEdge: a.enemies.some(e => e.alive && e.pos.distanceTo(p.pos) < 2.6) }; }
function exitRace() { if (app.race) { app.race.dispose(); app.race = null; } app.mode = 'menu'; hudEls = null; app.gp = null; app.tt = false; app.fromMap = false; if (app.net) { app.net = null; online.leave(); } touchState.auto = false; showTitle(); }

function showResults() {
  const r = app.race; const res = r.results(); const me = res.player; const t = app.track; hudEls = null;
  const stars = D.starsFor(me.place); const prevStars = S.stars[t.id] || 0; const paws = D.pawsFor(me.place, res.coins) + (res.bonus || 0);
  const bossFirst = res.bossDown ? D.winBoss(res.bossDown, t.cup) : false;
  const before = snapshotUnlocks();
  S.stars[t.id] = Math.max(prevStars, stars); S.paws += paws; D.persist();
  const gp = app.gp; if (gp) { res.list.forEach(x => gp.points[x.id] = (gp.points[x.id] || 0) + D.POINTS[x.place - 1]); gp.history.push(me.place); }
  const news = PR.recordRace({ place: me.place, track: t.id, stats: res.stats || {} });
  const after = snapshotUnlocks(); const newOnes = after.filter(x => !before.includes(x));
  audio.playMusic('menu');
  screen(`<div style="position:absolute;inset:0;background:rgba(11,15,23,.7)"></div><div class="layout" style="align-items:center">
  <header style="flex-direction:column;justify-content:center"><div class="bung ${me.place <= 3 ? 'big' : 'pink'}" style="font-size:clamp(40px,6vw,90px);line-height:1">${me.place === 1 ? 'FIN · ¡1º LUGAR!' : 'FIN · ' + me.place + 'º LUGAR'}</div>
  <div class="hrow" style="justify-content:center"><div class="chip dark">${[0, 1, 2].map(i => star(i < stars ? '#ffb81c' : 'rgba(255,255,255,.25)', 24)).join('')}<span style="margin-left:4px">${stars > prevStars ? '¡NUEVO RÉCORD!' : t.name}</span></div><div class="chip dark" title="Monedas ganadas">${paw('#ffc93c', 22)}<span>+${paws} monedas (${res.coins} recogidas${res.bonus ? ' · premios +' + res.bonus : ''})</span></div></div></header>
  <main style="width:min(720px,100%)"><div class="dark res" style="width:100%">${res.list.map(x => `<div class="r ${x.isPlayer ? 'me' : ''}"><span class="bung" style="width:30px">${x.place}</span><img src="${portrait(x.id)}" style="background:${hex(D.CHARS[x.id].kart[0])}" alt=""><span style="flex:1">${x.isPlayer && S.name ? S.name.replace(/</g, '&lt;') + ' · ' + D.CHARS[x.id].name : D.CHARS[x.id].name}</span><span style="opacity:.85">${x.time != null ? fmtT(x.time) : ''}</span>${gp ? `<span class="bung" style="width:64px;text-align:right">+${D.POINTS[x.place - 1]}</span>` : ''}</div>`).join('')}</div></main>
  <footer style="justify-content:center">${gp ? `<button class="btn primary" id="nx">${gp.i < gp.tracks.length - 1 ? 'SIGUIENTE PISTA' : 'VER RESULTADOS DE LA COPA'}</button>` : `<button class="btn primary" id="again">REVANCHA</button><button class="btn" id="menu">${app.fromMap ? 'COPAS' : 'MENÚ'}</button>`}</footer></div>`);
  notify(newOnes.map(n => '¡Desbloqueaste ' + n + '!'), '#ffb81c'); notify(news); if (res.bossDown) notify([bossFirst ? `👑 ¡Venciste al ${res.bossDown === 'dragon' ? 'Dragón Rey' : 'Gólem Rey'}! Pintura exclusiva desbloqueada en el Garaje` : '👑 ¡Jefe vencido otra vez!'], '#ffb81c');
  if (me.place <= 3) audio.voice(...SPECIES_VOICE[S.char]);
  on('#again', () => { audio.sfx('select'); startRace(t); }); on('#menu', () => { audio.sfx('back'); const fm = app.fromMap; exitRace(); if (fm) showMap(); });
  on('#nx', () => { audio.sfx('select'); gp.i++; if (gp.i < gp.tracks.length) startRace(gp.tracks[gp.i]); else showCupEnd(); });
  if (params.has('auto')) window.__results = true;
}
function showTTResults() {
  const r = app.race; const t = app.track; hudEls = null; const time = r.player.finishTime; S.records ||= {}; const prev = S.records[t.id];
  const isRec = !prev || time < prev.time; let pay = 0;
  if (isRec) { S.records[t.id] = { time, laps: r.lapTimes.slice(0, 3) }; saveGhost(t.id, r, time); pay = 40; S.paws += pay; }
  const best0 = S.records[t.id]; const loadWorld = () => cloud.top(t.id).then(list => { const el = document.getElementById('world'); if (!el) return; el.innerHTML = list.length ? list.slice(0, 10).map((x, i) => `<div class="r ${x.name.toLowerCase() === S.name.toLowerCase() ? 'me' : ''}"><span class="bung" style="width:28px">${i + 1}</span>${D.CHARS[x.ch] ? `<img src="${portrait(x.ch)}" style="background:${hex(D.CHARS[x.ch].kart[0])}" alt="">` : ''}<span style="flex:1">${esc(x.name)}</span><span>${fmtT(x.time)}</span></div>`).join('') : '<div class="r"><span>Aún no hay récords en esta pista</span></div>'; }).catch(() => { const el = document.getElementById('world'); if (el) el.innerHTML = '<div class="r"><span>Sin conexión con el ranking</span></div>'; });
  if (S.pin) cloud.record(S.name, S.pin, { track: t.id, time: best0.time, ch: S.char, kart: S.kart }).then(loadWorld, loadWorld); else setTimeout(loadWorld, 0);
  S.paws += r.player.coins * 5; D.persist(); audio.playMusic('menu'); if (isRec) audio.sfx('unlock');
  const diff = prev ? time - prev.time : null; const best = Math.min(...r.lapTimes.slice(0, 3));
  screen(`<div style="position:absolute;inset:0;background:rgba(11,15,23,.72)"></div><div class="layout" style="align-items:center">
  <header style="flex-direction:column;justify-content:center"><div class="bung ${isRec ? 'big' : 'pink'}" style="font-size:clamp(40px,6vw,86px);line-height:1">${isRec ? '¡NUEVO RÉCORD!' : 'FIN'}</div>
  <div class="bung" style="font-size:clamp(34px,5vw,64px);color:#fff">${fmtT(time)}</div>
  ${diff != null ? `<div class="chip dark" style="color:${diff < 0 ? '#2fbf71' : '#ff5a4a'}"><span>${diff < 0 ? '−' : '+'}${fmtT(Math.abs(diff))} vs. tu fantasma</span></div>` : '<div class="chip dark"><span>Primer tiempo: ya tienes fantasma en esta pista</span></div>'}</header>
  <main style="width:min(520px,100%);overflow:auto"><div class="dark res" style="width:100%">${r.lapTimes.slice(0, 3).map((v, i) => `<div class="r ${v === best ? 'me' : ''}"><span class="bung" style="flex:1">Vuelta ${i + 1}</span><span>${fmtT(v)}${v === best ? ' · mejor' : ''}</span></div>`).join('')}
  <div class="r"><span style="flex:1">Monedas</span><span>+${pay + r.player.coins * 5}${pay ? ' (récord +40)' : ''}</span></div></div>
  <div class="bung" style="font-size:20px;margin:12px 0 6px;color:#19d3c5">🌎 RANKING MUNDIAL · ${esc(t.name)}</div><div class="dark res" id="world" style="width:100%"><div class="r"><span>Cargando…</span></div></div></main>
  <footer style="justify-content:center"><button class="btn primary" id="again">REINTENTAR</button><button class="btn" id="other">OTRA PISTA</button><button class="btn" id="menu">MENÚ</button></footer></div>`);
  on('#again', () => { audio.sfx('select'); startRace(t); }); on('#other', () => { audio.sfx('select'); if (app.race) { app.race.dispose(); app.race = null; } app.mode = 'menu'; showTrackPick(true); }); on('#menu', () => { audio.sfx('back'); exitRace(); });
  notify(PR.checkAchievements()); if (params.has('auto')) window.__results = true;
}
function snapshotUnlocks() { const out = []; for (const c of D.CUPS) if (D.cupUnlocked(c.id)) out.push(c.name); for (const k of D.KARTS) if (D.kartUnlocked(k)) out.push('el kart ' + k.name); for (const id of D.CHAR_ORDER) if (D.charUnlocked(id)) out.push('a ' + D.CHARS[id].name); return out; }
function showCupEnd() {
  const gp = app.gp; const cup = D.CUPS.find(c => c.id === gp.cup); if (app.race) { app.race.dispose(); app.race = null; } app.mode = 'menu';
  const table = Object.entries(gp.points).sort((a, b) => b[1] - a[1]); const myRank = table.findIndex(([id]) => id === S.char) + 1;
  const before = snapshotUnlocks(); const cupDef = D.CUPS.find(c => c.id === gp.cup); if (myRank <= 3 && cupDef?.coins && !S.cupsWon[gp.cup]) { S.paws += cupDef.coins; setTimeout(() => toast('¡Premio de la copa: +' + cupDef.coins + ' monedas!', '#2fbf71'), 900); } if (myRank <= 3) S.cupsWon[gp.cup] = true; const cupNews = myRank <= 3 ? PR.recordCup() : PR.checkAchievements(); S.paws += [300, 200, 120][myRank - 1] || 0; D.persist(); const newOnes = snapshotUnlocks().filter(x => !before.includes(x));
  audio.playMusic('menu'); audio.sfx(myRank <= 3 ? 'finish' : 'lap');
  const top = table.slice(0, 3); const pod = [1, 0, 2].map(i => top[i]).filter(Boolean);
  screen(`<div style="position:absolute;inset:0;background:radial-gradient(1000px 600px at 50% 20%,#4a2a8a,#0b0f17)"></div>
  <div style="position:absolute;left:0;right:0;top:3vh;text-align:center"><div class="bung big" style="font-size:clamp(36px,5vw,80px)">${myRank <= 3 ? '¡' + cup.name.toUpperCase() + '!' : cup.name.toUpperCase()}</div><div class="sub" style="margin-top:6px">${myRank === 1 ? '¡Campeón de la copa!' : myRank <= 3 ? 'Terminaste en el podio · Premio: ' + cup.prize : `Quedaste en el lugar ${myRank}. Termina en el podio para ganar la copa.`}</div></div>
  <div style="position:absolute;left:50%;transform:translateX(-50%);top:clamp(140px,22vh,220px);display:flex;align-items:flex-end;gap:clamp(8px,2vw,24px)">${pod.map(([id, pts]) => { const rank = table.findIndex(x => x[0] === id) + 1; const h = [0, 200, 150, 110][rank]; return `<div style="display:flex;flex-direction:column;align-items:center;width:clamp(110px,14vw,200px)">${rank === 1 ? trophy(80) : ''}<img src="${portrait(id)}" style="width:100%;" alt=""><div style="width:100%;height:${h}px;border-radius:16px 16px 0 0;background:${['', '#ffc93c', '#cfd6e6', '#ff9a5a'][rank]};border:4px solid #0b0f17;display:flex;flex-direction:column;align-items:center;justify-content:center;color:#0b0f17"><span class="bung" style="font-size:48px">${rank}</span><span style="font-weight:900">${D.CHARS[id].name} · ${pts}</span></div></div>`; }).join('')}</div>
  <div style="position:absolute;left:0;right:0;bottom:4vh;display:flex;justify-content:center;gap:14px"><button class="btn primary" id="mp">MODO AVENTURA</button><button class="btn" id="mn">MENÚ</button></div>`);
  notify(newOnes.map(n => '¡Desbloqueaste ' + n + '!'), '#ffb81c'); notify(cupNews);
  app.gp = null; on('#mp', () => { audio.sfx('select'); showMap(); }); on('#mn', () => { audio.sfx('back'); showTitle(); });
}

// ---------- bucle principal ----------
let last = performance.now(); let fpsN = 0, fpsT = 0, fps = 0;
window.__app = app; window.__audio = audio; window.__raceInfo = () => { const r = app.race; if (!r) return { view: app.view, fps }; const p = r.player; return { pr: +pixelRatio().toFixed(2), calls: renderer.info.render.calls, tris: renderer.info.render.triangles, fps, state: r.state, t: +r.time.toFixed(1), lap: p.lap, place: p.place, speed: +p.speed.toFixed(1), lat: +(p.lat || 0).toFixed(1), item: p.item, coins: p.coins, hz: r.hazards.length, pj: r.projectiles.length }; };
function frame(now) {
  requestAnimationFrame(frame); renderer.info.autoReset = false; renderer.info.reset(); const last0 = last; const dt = Math.min(0.05, (now - last) / 1000); last = now; fpsN++; fpsT += dt; if (fpsT > 1) { fps = fpsN; fpsN = 0; fpsT = 0; }
  if (app.mode === 'race' && app.race) {
    const r = app.race; if (r.state === 'race' && !r.paused) { r._pf = (r._pf || 0) + (now - last0) / 1000; r._pn = (r._pn || 0) + 1; if (r._pf > 2) { const f = r._pn / r._pf; r._pf = 0; r._pn = 0;
      if (f < 45 && curPR > minPR()) { curPR = Math.max(minPR(), curPR - 0.15); applyPR(); } else if (f > 57 && curPR < maxPR()) { curPR = Math.min(maxPR(), curPR + 0.1); applyPR(); }
      else if (f < 38 && curPR <= minPR() + 0.01 && quality === 'alta' && !S.settings.qualityChosen && !isTouch) { setQuality('baja'); }
      if (isTouch && f < 40) { r._slow = (r._slow || 0) + 1; if (r._slow === 1) r.scene.traverse(o => { if (o.userData.lite) o.visible = false; }); if (r._slow === 2) { renderer.shadowMap.autoUpdate = false; r._shadowSkip = true; } }
      if (fpsEl) fpsEl.textContent = `${Math.round(f)} fps · ${renderer.getPixelRatio().toFixed(2)}x${r._slow ? ' · ahorro ' + Math.min(2, r._slow) : ''}`; } }
    if (r._shadowSkip) { r._sf = (r._sf || 0) + 1; renderer.shadowMap.needsUpdate = r._sf % 2 === 0; }
    const steps = +params.get('sim') || 1; for (let s = 0; s < steps; s++) { const sdt = steps > 1 ? 1 / 30 : dt; const inp = params.has('auto') ? r._ai(r.player, sdt) : readInput(); r.update(sdt, inp); if (s < steps - 1) updateHud(sdt); } if (r.net && online.connected) { r._ns = (r._ns || 0) + dt; if (r._ns > 0.066 && r.state !== 'intro') { r._ns = 0; online.send({ t: 's', d: r.netState() }); } for (const e of r.netOut) online.send({ t: 'ev', e }); r.netOut.length = 0; } r.aspect = lastW / Math.max(1, lastH); updateHud(dt); r.camera.aspect = innerWidth / innerHeight; draw(r.scene, r.camera);
  } else if (app.mode === 'arcade' && app.arc) { const a = app.arc; if (a.state === 'play' && !a.paused) { a._pf = (a._pf || 0) + (now - last0) / 1000; a._pn = (a._pn || 0) + 1; if (a._pf > 2) { const f = a._pn / a._pf; a._pf = 0; a._pn = 0; if (f < 45 && curPR > minPR()) { curPR = Math.max(minPR(), curPR - 0.15); applyPR(); } else if (f > 57 && curPR < maxPR()) { curPR = Math.min(maxPR(), curPR + 0.1); applyPR(); } } } a.aspect = lastW / Math.max(1, lastH); const steps = +params.get('sim') || 1; for (let s = 0; s < steps; s++) a.update(steps > 1 ? 1 / 30 : dt, params.has('arcbot') ? arcBot(a) : readArcInput()); updateArcHud(); if (aoPass) aoPass.enabled = false; drawArc(a.scene, a.camera);
  } else if (['select', 'garage'].includes(app.view) && studio) { studio.update(dt); draw(studio.scene, studio.cam); }
  else if (menuScene && (['title', 'boot'].includes(app.view) || (app._mt = (app._mt || 0) + dt) > 0.083)) { app._mt = 0; app.menuT += dt; menuWorld.update?.(dt); const f = menuWorld.focus; if (app.kartShow) { const H = menuWorld.heroAt; menuCam.fov = 40; if (params.get('kartshow') === '2') { menuCam.position.copy(H.p).addScaledVector(H.t, 5.5).addScaledVector(H.n, 2.6).setY(2.6); menuCam.lookAt(H.p.clone().addScaledVector(H.n, 1.5).setY(1.6)); } else { menuCam.position.copy(H.p).addScaledVector(H.t, 13).addScaledVector(H.n, 4).setY(8); menuCam.lookAt(H.p.clone().addScaledVector(H.t, -3.5).setY(0.8)); } menuCam.updateProjectionMatrix(); } else if (app.view === 'title' && menuHero) { const H = menuHero.position, por = menuCam.aspect < 1; const ang = menuHero.rotation.y + 0.75 + Math.sin(app.menuT * 0.22) * 0.45; const R = por ? 15 : 12.5; menuCam.fov = por ? 48 : 36; menuCam.position.set(H.x + Math.sin(ang) * R, por ? 4.4 : 3.3, H.z + Math.cos(ang) * R); const rt = new V3(Math.cos(ang), 0, -Math.sin(ang)); const tgt = H.clone().setY(por ? 0.1 : 1.3).addScaledVector(rt, por ? 0 : 3.6); menuCam.lookAt(tgt); menuWorld.heroRing.rotation.z += dt * 0.6; { const c = menuHero.userData.char; if (c && c.userData.base) { c.rotation.y = Math.sin(app.menuT * 0.7) * 0.3; c.rotation.z = Math.sin(app.menuT * 1.3) * 0.04; c.position.y = c.userData.base.y + Math.abs(Math.sin(app.menuT * 2.2)) * 0.04; } } menuWorld.heroRing.material.opacity = 0.55 + Math.sin(app.menuT * 3) * 0.25; menuCam.updateProjectionMatrix(); } else { const a = Math.sin(app.menuT * 0.12) * 0.35; menuCam.fov = 44; menuCam.position.copy(f.p).addScaledVector(f.n, 4.5 + a * 6); menuCam.position.y = 2.4 + Math.sin(app.menuT * 0.2) * 0.4; const tg = menuWorld.curve.getPointAt(0.976); menuCam.lookAt(tg.x, 2.6, tg.z); menuCam.updateProjectionMatrix(); } draw(menuScene, menuCam); }
}

// ---------- arranque ----------
async function boot() {
  await Promise.all([document.fonts.load('800 40px "Barlow Condensed"'), document.fonts.load('600 20px Barlow')]).catch(() => {});
  audio.setVolumes(S.settings.music, S.settings.sfx);
  if (params.has('thumb')) return renderThumb(params.get('thumb'));
  const l = loading('Preparando la pista…'); await new Promise(r => setTimeout(r, 30)); buildMenuScene(); l.remove();
  requestAnimationFrame(frame);
  if (params.has('arcbot')) { if (!S.name) S.name = 'Prueba'; S.char = params.get('char') || 'kiara'; S.arcHero = params.get('hero') || 'knight'; startArcade(ARC_LEVELS.find(l => l.id === params.get('arcbot')) || ARC_LEVELS[0]); window.__arcReady = true; return; }
  if (params.has('auto')) { if (!S.name) S.name = 'Prueba'; app.tt = params.has('tt'); const t = D.TRACKS.find(x => x.id === params.get('auto')) || D.TRACKS[0]; S.char = params.get('char') || 'kiara'; const mi = params.get('mission') && AW.flatMap(w => w.ms).find(m => m.id === params.get('mission')); if (mi) { startMission(mi); return; } startRace(t); return; }
  showBoot();
}
// miniaturas para el mapa (se generan con un script al compilar)
function renderThumb(id) {
  const t = D.TRACKS.find(x => x.id === id); const scene = new THREE.Scene(); const race = new Race({ renderer, scene, track: t, playerChar: 'kiara', playerKart: 'classic', upgrades: D.upgradesFor('classic'), quality: 'alta' });
  race.state = 'race'; race.raceStart = 0; const pu = 0.08; for (const [i, k] of race.karts.entries()) { const u = pu + (7 - i) * 0.005 * (i % 2 ? 1 : 1.2); const ii = race.td.at(Math.round(u * race.td.N)); k.pos.copy(race.td.p[ii]).addScaledVector(race.td.n[ii], ((i % 3) - 1) * 4); k.heading = race.td.heading(ii); k.idx = ii; }
  race._syncMeshes(0); const p = race.player; const ii = p.idx; const back = race.td.p[race.td.at(ii - Math.round(11 * race.td.perUnit))]; race.camera.position.copy(back).setY(5.5); race.camera.lookAt(race.td.p[race.td.at(ii + Math.round(16 * race.td.perUnit))].clone().setY(1.5)); race.world.aimSun(p.pos);
  draw(scene, race.camera); window.__done = true;
}
boot();
