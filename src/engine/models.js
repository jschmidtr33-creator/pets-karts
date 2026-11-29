import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
// Carga de modelos CC0 de naturaleza para decorar las pistas.
const _loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder); const _cache = {};
const loadGLB = (url) => (_cache[url] ||= new Promise((res, rej) => _loader.load(url, res, undefined, rej)));
// convierte un modelo en piezas {geometry, material} listas para instanciar
function partsOf(gltf) { const out = []; gltf.scene.updateMatrixWorld(true); gltf.scene.traverse(o => { if (o.isMesh) { const g = o.geometry.clone(); for (const k of Object.keys(g.attributes)) { const at = g.attributes[k]; if (at.normalized || !(at.array instanceof Float32Array)) { const f = new Float32Array(at.count * at.itemSize); for (let i = 0; i < at.count; i++) for (let c = 0; c < at.itemSize; c++) f[i * at.itemSize + c] = at.getComponent(i, c); g.setAttribute(k, new THREE.BufferAttribute(f, at.itemSize)); } } g.applyMatrix4(o.matrixWorld); const m = o.material.clone(); if (m.roughness !== undefined) m.roughness = Math.max(m.roughness, 0.6); out.push({ g, m, name: o.name }); } }); return out; }
export async function loadModelParts(names) { const out = {}; const got = await Promise.all(names.map(n => loadGLB(`./arcade/nature/${n}.glb`).then(g => partsOf(g)).catch(() => null))); names.forEach((n, i) => { if (got[i]) out[n] = got[i]; }); return out; }
