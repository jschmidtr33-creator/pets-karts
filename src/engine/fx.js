// Efectos visuales: partículas suaves (humo, polvo, chispas), sombras de contacto y gradación de color.
import * as THREE from 'three';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

const softTex = (() => { let t = null; return () => { if (t) return t; const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.75)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); t = new THREE.CanvasTexture(c); return t; }; })();
const starTex = (() => { let t = null; return () => { if (t) return t; const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.translate(32, 32); g.fillStyle = '#fff'; g.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2 - Math.PI / 2, r = i % 2 ? 11 : 28; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.fill(); t = new THREE.CanvasTexture(c); return t; }; })();

// Sistema de partículas con tamaño, color y transparencia por partícula (un solo dibujo).
export class SpriteParticles {
  constructor(scene, max, { additive = false, star = false } = {}) {
    this.max = max; this.n = 0; this.list = [];
    const g = new THREE.BufferGeometry();
    this.pos = new Float32Array(max * 3); this.col = new Float32Array(max * 4); this.size = new Float32Array(max);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('acolor', new THREE.BufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('asize', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
    this.mat = new THREE.ShaderMaterial({
      uniforms: { map: { value: star ? starTex() : softTex() }, scale: { value: 600 } },
      vertexShader: `attribute vec4 acolor; attribute float asize; varying vec4 vC; uniform float scale;
        void main(){ vC = acolor; vec4 mv = modelViewMatrix * vec4(position,1.0); gl_PointSize = asize * scale / -mv.z; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform sampler2D map; varying vec4 vC; void main(){ vec4 t = texture2D(map, gl_PointCoord); gl_FragColor = vec4(vC.rgb, vC.a * t.a); if (gl_FragColor.a < 0.01) discard; }`,
      transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending
    });
    this.points = new THREE.Points(g, this.mat); this.points.frustumCulled = false; this.points.renderOrder = additive ? 3 : 2; scene.add(this.points);
  }
  // c: THREE.Color (puede ser > 1 para brillar con bloom)
  emit(p, v, life, c, size, opts = {}) {
    if (this.list.length >= this.max) this.list.shift();
    this.list.push({ x: p.x, y: p.y, z: p.z, vx: v.x, vy: v.y, vz: v.z, life, l0: life, r: c.r, g: c.g, b: c.b, a: opts.alpha ?? 1, s0: size, s1: opts.grow ?? size, grav: opts.grav || 0, drag: opts.drag || 0 });
  }
  update(dt, viewportH = 800) {
    this.mat.uniforms.scale.value = viewportH * 0.5;
    let n = 0; const keep = [];
    for (const a of this.list) {
      a.life -= dt; if (a.life <= 0) continue;
      a.vy -= a.grav * dt; if (a.drag) { const k = 1 - a.drag * dt; a.vx *= k; a.vy *= k; a.vz *= k; }
      a.x += a.vx * dt; a.y += a.vy * dt; a.z += a.vz * dt;
      const t = 1 - a.life / a.l0; const fade = t < 0.15 ? t / 0.15 : 1 - (t - 0.15) / 0.85;
      this.pos[n * 3] = a.x; this.pos[n * 3 + 1] = a.y; this.pos[n * 3 + 2] = a.z;
      this.col[n * 4] = a.r; this.col[n * 4 + 1] = a.g; this.col[n * 4 + 2] = a.b; this.col[n * 4 + 3] = a.a * Math.max(0, fade);
      this.size[n] = a.s0 + (a.s1 - a.s0) * t; n++; keep.push(a);
    }
    this.list = keep; this.n = n; const g = this.points.geometry; g.setDrawRange(0, n);
    g.attributes.position.needsUpdate = true; g.attributes.acolor.needsUpdate = true; g.attributes.asize.needsUpdate = true;
  }
}

// Sombra suave bajo cada kart
let shadowMat = null;
export function blobShadow() {
  if (!shadowMat) { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); const gr = g.createRadialGradient(32, 32, 4, 32, 32, 32); gr.addColorStop(0, 'rgba(0,0,0,0.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); shadowMat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }); }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 5.2), shadowMat); m.rotation.x = -Math.PI / 2; m.position.y = 0.06; m.renderOrder = 1; return m;
}

// Gradación de color: colores más vivos, un poco de contraste y viñeta (estilo caricatura)
export function gradePass() {
  return new ShaderPass({
    uniforms: { tDiffuse: { value: null }, sat: { value: 1.22 }, contrast: { value: 1.06 }, vig: { value: 0.32 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `uniform sampler2D tDiffuse; uniform float sat, contrast, vig; varying vec2 vUv;
      void main(){ vec4 c = texture2D(tDiffuse, vUv); float l = dot(c.rgb, vec3(0.2126,0.7152,0.0722));
        vec3 col = mix(vec3(l), c.rgb, sat); col = (col - 0.5) * contrast + 0.5;
        float d = distance(vUv, vec2(0.5)); col *= 1.0 - vig * smoothstep(0.35, 0.85, d);
        gl_FragColor = vec4(clamp(col, 0.0, 1.0), c.a); }`
  });
}
