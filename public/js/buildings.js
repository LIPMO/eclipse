// 1.62 : rendu des vrais bâtiments (murs fins, fenêtres, portes, sols, plafonds, toits) et des meubles.
// Tout est fusionné en quelques maillages (couleurs par sommet) pour garder un bon nombre d'images par seconde.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { normalMapFor } from './models.js';
// 1.70 : relief (normal map) sur les murs, toits et sols des bâtiments
const withRelief = (mat, strength) => { try { const n = mat.map && normalMapFor(mat.map, strength); if (n) { mat.normalMap = n; mat.normalScale.set(1, 1); } } catch { /* */ } return mat; };

const canvasTex = (w, h, draw, rep = [1, 1]) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); t.anisotropy = 4; return t;
};
let rnd = 1; const R = () => (rnd = (rnd * 16807) % 2147483647) / 2147483647;
const TEX = {};
function tex(kind) {
  if (TEX[kind]) return TEX[kind];
  if (kind === 'plaster') TEX[kind] = canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); for (let i = 0; i < 900; i++) { const v = 225 + R() * 30 | 0; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(R() * w, R() * h, 2, 2); } });
  if (kind === 'wood') TEX[kind] = canvasTex(256, 256, (g, w, h) => { for (let y = 0; y < h; y += 32) for (let x = (y / 32) % 2 * 64; x < w + 128; x += 128) { const v = 150 + R() * 40 | 0; g.fillStyle = `rgb(${v},${v * 0.68 | 0},${v * 0.42 | 0})`; g.fillRect(x - 128, y, 127, 31); g.fillStyle = 'rgba(60,35,15,.25)'; for (let k = 0; k < 4; k++) g.fillRect(x - 128 + R() * 120, y + R() * 28, 30 + R() * 50, 1); } });
  if (kind === 'concrete') TEX[kind] = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#9a9a96'; g.fillRect(0, 0, w, h); for (let i = 0; i < 2500; i++) { const v = 130 + R() * 50 | 0; g.fillStyle = `rgba(${v},${v},${v - 4},.5)`; g.fillRect(R() * w, R() * h, 2, 2); } g.strokeStyle = 'rgba(60,60,60,.35)'; g.strokeRect(0, 0, w, h); });
  if (kind === 'tiles') TEX[kind] = canvasTex(128, 128, (g, w, h) => { for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { g.fillStyle = (x + y) % 2 ? '#e9e6df' : '#d4d0c6'; g.fillRect(x * 32, y * 32, 31, 31); } });
  if (kind === 'rooftile') TEX[kind] = canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 16) for (let x = (y / 16) % 2 * 8; x < w + 16; x += 16) { g.fillStyle = `rgba(0,0,0,${0.12 + R() * 0.12})`; g.beginPath(); g.arc(x, y + 16, 8, Math.PI, 0); g.fill(); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x - 8, y + 15, 16, 1); } });
  return TEX[kind];
}
const col = c => new THREE.Color(c);
function colored(geo, c) { const n = geo.attributes.position.count, a = new Float32Array(n * 3); const C = col(c); for (let i = 0; i < n; i++) { a[i * 3] = C.r; a[i * 3 + 1] = C.g; a[i * 3 + 2] = C.b; } geo.setAttribute('color', new THREE.BufferAttribute(a, 3)); return geo; }
// boîte : taille, centre, couleur (coordonnées locales du meuble)
const P = (w, h, d, x, y, z, c, b = 'solid') => ({ w, h, d, x, y, z, c, b });
const FABRIC = ['#5a6b8c', '#8c5a5a', '#5f7d5a', '#7a6a55', '#454d5c', '#9a7b4f', '#6b5a8c'], BLANKET = ['#c94f4f', '#4f7fc9', '#d9b54a', '#5aa37a', '#a35aa3', '#e07a4f'];
const CARS = ['#c92a2a', '#2a5ac9', '#e8e8e8', '#222428', '#d9a62a', '#3a8a5a', '#7a7f88'], BOOKS = ['#b33', '#36a', '#3a6', '#c93', '#639', '#e64', '#2aa'];
function parts(type, seed) {
  const f = FABRIC[seed % FABRIC.length], wd = '#8a5a34', wdd = '#5a3a20', W = '#f2f0ea', st = '#c8ccd2', dk = '#26282c';
  switch (type) {
    case 'sofa': return [P(2.2, 0.42, 0.95, 0, 0.21, 0, f), P(1.0, 0.14, 0.72, -0.52, 0.49, 0.1, f), P(1.0, 0.14, 0.72, 0.52, 0.49, 0.1, f), P(2.2, 0.55, 0.22, 0, 0.62, -0.36, f), P(0.2, 0.64, 0.95, -1.0, 0.32, 0, f), P(0.2, 0.64, 0.95, 1.0, 0.32, 0, f), P(0.45, 0.35, 0.12, -0.6, 0.72, -0.2, BLANKET[seed % 6])];
    case 'armchair': return [P(1, 0.42, 0.95, 0, 0.21, 0, f), P(0.65, 0.14, 0.72, 0, 0.49, 0.1, f), P(1, 0.55, 0.22, 0, 0.62, -0.36, f), P(0.18, 0.64, 0.95, -0.41, 0.32, 0, f), P(0.18, 0.64, 0.95, 0.41, 0.32, 0, f)];
    case 'table': return [P(1.6, 0.06, 0.95, 0, 0.73, 0, wd), ...[[-0.72, -0.4], [0.72, -0.4], [-0.72, 0.4], [0.72, 0.4]].map(([x, z]) => P(0.07, 0.7, 0.07, x, 0.35, z, wdd)), P(0.3, 0.04, 0.3, 0.2, 0.78, 0, W)];
    case 'chair': return [P(0.45, 0.05, 0.45, 0, 0.45, 0, wd), P(0.45, 0.45, 0.05, 0, 0.7, -0.2, wd), ...[[-0.19, -0.19], [0.19, -0.19], [-0.19, 0.19], [0.19, 0.19]].map(([x, z]) => P(0.04, 0.45, 0.04, x, 0.22, z, wdd))];
    case 'bed': return [P(1.2, 0.3, 2.05, 0, 0.15, 0, wd), P(1.1, 0.22, 1.95, 0, 0.41, 0.02, W), P(1.14, 0.07, 1.25, 0, 0.55, 0.38, BLANKET[seed % 6]), P(0.7, 0.12, 0.35, 0, 0.58, -0.72, '#ffffff'), P(1.2, 0.95, 0.08, 0, 0.48, -1.0, wdd)];
    case 'wardrobe': return [P(1.3, 2.05, 0.6, 0, 1.025, 0, wd), P(0.02, 1.9, 0.02, 0, 1.03, 0.305, wdd), P(0.04, 0.25, 0.04, -0.08, 1.05, 0.32, st), P(0.04, 0.25, 0.04, 0.08, 1.05, 0.32, st)];
    case 'counter': return [P(2.6, 0.86, 0.65, 0, 0.43, 0, W), P(2.62, 0.06, 0.67, 0, 0.89, 0, '#3c3f45'), P(0.6, 0.03, 0.42, 0.55, 0.93, 0.02, st), P(0.55, 0.04, 0.5, -0.7, 0.93, 0, dk), ...[-1.0, -0.35, 0.3, 0.95].map(x => P(0.6, 0.02, 0.02, x, 0.6, 0.33, '#9aa0a8'))];
    case 'fridge': return [P(0.8, 1.85, 0.72, 0, 0.925, 0, '#e8ecef'), P(0.78, 0.02, 0.02, 0, 1.25, 0.37, '#9aa0a8'), P(0.04, 0.5, 0.05, 0.3, 1.55, 0.38, st), P(0.04, 0.35, 0.05, 0.3, 0.9, 0.38, st)];
    case 'tv': return [P(1.7, 0.5, 0.45, 0, 0.25, 0, wdd), P(1.3, 0.78, 0.05, 0, 0.98, -0.05, '#0b0c10'), P(1.22, 0.7, 0.01, 0, 0.98, -0.02, '#3d6bd8', 'glow'), P(0.3, 0.06, 0.2, 0, 0.53, -0.05, dk)];
    case 'shelf': { const o = [P(1.6, 1.95, 0.4, 0, 0.975, 0, wd)]; for (let r = 0; r < 4; r++) for (let k = 0; k < 7; k++) { const h = 0.24 + ((seed + r * 7 + k) % 5) * 0.03; o.push(P(0.17, h, 0.28, -0.62 + k * 0.205, 0.2 + r * 0.46 + h / 2, 0.08, BOOKS[(seed + r + k * 3) % BOOKS.length])); } return o; }
    case 'bathtub': return [P(1.75, 0.6, 0.8, 0, 0.3, 0, '#f6f6f4'), P(1.5, 0.02, 0.56, 0, 0.56, 0, '#8fc6e8', 'glow'), P(0.06, 0.25, 0.06, -0.78, 0.72, 0, st)];
    case 'desk': return [P(1.4, 0.05, 0.7, 0, 0.74, 0, wd), P(0.05, 0.72, 0.65, -0.65, 0.36, 0, wdd), P(0.05, 0.72, 0.65, 0.65, 0.36, 0, wdd), P(0.55, 0.36, 0.03, 0, 1.0, -0.22, dk), P(0.5, 0.31, 0.01, 0, 1.0, -0.2, '#5b8cff', 'glow')];
    case 'lamp': return [P(0.3, 0.04, 0.3, 0, 0.02, 0, dk), P(0.04, 1.4, 0.04, 0, 0.72, 0, dk), P(0.38, 0.3, 0.38, 0, 1.5, 0, '#ffe2a8', 'glow')];
    case 'plant': return [P(0.4, 0.4, 0.4, 0, 0.2, 0, '#b0603a'), P(0.6, 0.55, 0.6, 0, 0.72, 0, '#3f8a3a'), P(0.35, 0.35, 0.35, 0.05, 1.05, 0.02, '#4fa548')];
    case 'rug': return [P(2.4, 0.02, 1.6, 0, 0.01, 0, BLANKET[(seed + 2) % 6]), P(2.0, 0.021, 1.2, 0, 0.012, 0, '#efe6d2')];
    case 'rack': { const o = []; for (const x of [-1.95, 1.95]) for (const z of [-0.55, 0.55]) o.push(P(0.1, 3.3, 0.1, x, 1.65, z, '#2f5fb3')); for (const y of [0.15, 1.25, 2.35]) { o.push(P(4, 0.08, 1.2, 0, y, 0, '#e8762a')); for (let k = 0; k < 3; k++) if ((seed + k + y * 3 | 0) % 4) { const h = 0.6 + ((seed + k) % 3) * 0.12; o.push(P(1.1, h, 0.95, -1.3 + k * 1.3, y + 0.04 + h / 2, 0, (seed + k) % 2 ? '#b98a55' : '#a87a48')); } } return o; }
    case 'pallet': return [P(1.3, 0.15, 1.3, 0, 0.075, 0, '#c9a46a'), P(1.2, 1.05, 1.2, 0, 0.67, 0, '#b98a55'), P(1.22, 0.06, 1.22, 0, 0.95, 0, '#e8e2d0')];
    case 'forklift': return [P(1.3, 1.1, 1.5, 0, 0.75, 0.35, '#f2b705'), P(1.1, 0.06, 1.1, 0, 2.08, 0.4, dk), ...[[-0.55, -0.05], [0.55, -0.05], [-0.55, 0.85], [0.55, 0.85]].map(([x, z]) => P(0.06, 1.0, 0.06, x, 1.55, z, dk)), P(1.0, 2.1, 0.12, 0, 1.05, -0.65, '#3a3d42'), P(0.14, 0.06, 1.0, -0.3, 0.12, -1.2, dk), P(0.14, 0.06, 1.0, 0.3, 0.12, -1.2, dk), ...[[-0.62, -0.2], [0.62, -0.2], [-0.62, 0.95], [0.62, 0.95]].map(([x, z]) => P(0.25, 0.55, 0.55, x, 0.28, z, '#111'))];
    case 'container': { const c = ['#c0392b', '#2471a3', '#1e8449', '#b9770e', '#7d3c98'][seed % 5], o = [P(2.5, 2.6, 6, 0, 1.3, 0, c)]; for (let k = -2.7; k <= 2.7; k += 0.45) { o.push(P(2.54, 2.5, 0.06, 0, 1.3, k, col(c).multiplyScalar(0.75).getStyle())); } return o; }
    case 'pump': return [P(0.9, 0.15, 0.55, 0, 0.075, 0, '#8a8f96'), P(0.8, 1.55, 0.45, 0, 0.9, 0, W), P(0.82, 0.25, 0.47, 0, 1.45, 0, '#d93a2b'), P(0.4, 0.22, 0.02, 0, 1.1, 0.235, '#7fe0ff', 'glow'), P(0.08, 0.6, 0.08, 0.45, 0.85, 0, dk)];
    case 'pillar': return [P(0.5, 4.6, 0.5, 0, 2.3, 0, W), P(0.52, 0.4, 0.52, 0, 3.6, 0, '#d93a2b')];
    case 'cashier': return [P(2.2, 1.0, 0.75, 0, 0.5, 0, wd), P(2.24, 0.05, 0.79, 0, 1.02, 0, '#ececec'), P(0.4, 0.22, 0.35, 0.5, 1.15, 0, dk), P(0.3, 0.2, 0.02, 0.5, 1.33, -0.1, '#7fe0ff', 'glow')];
    case 'storeshelf': { const o = [P(3, 0.15, 0.85, 0, 0.075, 0, '#8a8f96'), P(3, 1.7, 0.08, 0, 0.85, 0, '#d8dbe0')]; for (let r = 0; r < 4; r++) for (const s of [-1, 1]) { o.push(P(3, 0.04, 0.38, 0, 0.3 + r * 0.42, s * 0.22, '#c8ccd2')); for (let k = 0; k < 8; k++) o.push(P(0.28, 0.24, 0.24, -1.3 + k * 0.37, 0.44 + r * 0.42, s * 0.22, BOOKS[(seed + r * 3 + k + (s > 0 ? 2 : 0)) % BOOKS.length])); } return o; }
    case 'drinks': { const o = [P(2.4, 2, 0.75, 0, 1, 0, '#d0d4d9'), P(2.2, 1.7, 0.02, 0, 1.05, 0.38, '#cdeeff', 'glow')]; for (let r = 0; r < 4; r++) for (let k = 0; k < 10; k++) o.push(P(0.14, 0.3, 0.14, -0.95 + k * 0.21, 0.4 + r * 0.42, 0.25, BOOKS[(r + k) % BOOKS.length])); return o; }
    case 'car': { const c = CARS[seed % CARS.length]; return [P(2, 0.7, 4.3, 0, 0.6, 0, c), P(1.8, 0.6, 2.2, 0, 1.2, -0.2, c), P(1.82, 0.45, 2.0, 0, 1.2, -0.2, '#1c2633'), ...[[-0.95, -1.35], [0.95, -1.35], [-0.95, 1.35], [0.95, 1.35]].map(([x, z]) => P(0.28, 0.66, 0.66, x, 0.33, z, '#111')), P(0.4, 0.15, 0.04, -0.6, 0.7, 2.16, '#fff6d0', 'glow'), P(0.4, 0.15, 0.04, 0.6, 0.7, 2.16, '#fff6d0', 'glow'), P(0.4, 0.13, 0.04, -0.6, 0.7, -2.16, '#ff3030', 'glow'), P(0.4, 0.13, 0.04, 0.6, 0.7, -2.16, '#ff3030', 'glow')]; }
    case 'tree': return [P(0.4, 3, 0.4, 0, 1.5, 0, '#6b4a2b'), { ico: 2.3, x: 0, y: 4.2, z: 0, c: ['#3f8a3a', '#4a9a3f', '#367a33'][seed % 3] }, { ico: 1.5, x: 0.6, y: 5.6, z: -0.3, c: '#4fa548' }];
    case 'hedge': return [P(3.6, 1.2, 0.8, 0, 0.6, 0, '#3e7f34'), P(3.4, 0.25, 0.6, 0, 1.25, 0, '#4a9a3f')];
    case 'bench': return [P(1.8, 0.06, 0.45, 0, 0.45, 0.05, wd), P(1.8, 0.4, 0.06, 0, 0.7, -0.2, wd), P(0.08, 0.45, 0.5, -0.8, 0.22, 0, dk), P(0.08, 0.45, 0.5, 0.8, 0.22, 0, dk)];
    // 1.63
    case 'pew': return [P(2.6, 0.06, 0.45, 0, 0.45, 0.05, wd), P(2.6, 0.5, 0.06, 0, 0.72, -0.2, wd), P(0.07, 0.45, 0.5, -1.25, 0.22, 0, wdd), P(0.07, 0.45, 0.5, 1.25, 0.22, 0, wdd), P(2.6, 0.06, 0.12, 0, 0.98, -0.2, wdd)];
    case 'altar': return [P(2, 1.0, 1, 0, 0.5, 0, '#efe9dc'), P(2.1, 0.08, 1.1, 0, 1.04, 0, '#d9c27a'), P(1.6, 0.02, 0.8, 0, 1.09, 0, '#8a2a2a'), P(0.08, 0.5, 0.08, -0.6, 1.35, 0, '#d9c27a'), P(0.08, 0.5, 0.08, 0.6, 1.35, 0, '#d9c27a'), P(0.06, 0.1, 0.06, -0.6, 1.65, 0, '#ffd27a', 'glow'), P(0.06, 0.1, 0.06, 0.6, 1.65, 0, '#ffd27a', 'glow'), P(0.06, 0.9, 0.06, 0, 1.55, -0.3, '#d9c27a'), P(0.5, 0.06, 0.06, 0, 1.8, -0.3, '#d9c27a')];
    case 'schooldesk': return [P(1.1, 0.05, 0.6, 0, 0.72, 0, '#c9a46a'), P(0.05, 0.7, 0.55, -0.5, 0.35, 0, '#5f6670'), P(0.05, 0.7, 0.55, 0.5, 0.35, 0, '#5f6670'), P(0.4, 0.04, 0.4, -0.25, 0.45, 0.55, '#5f6670'), P(0.4, 0.04, 0.4, 0.25, 0.45, 0.55, '#5f6670'), P(0.25, 0.02, 0.32, 0.2, 0.75, 0, '#ffffff')];
    case 'blackboard': return [P(3, 1.3, 0.06, 0, 1.6, 0, '#1f3a2a'), P(3.1, 0.08, 0.12, 0, 0.94, 0.04, '#8a5a34'), P(3.1, 0.06, 0.08, 0, 2.27, 0, '#8a5a34'), P(1.2, 0.02, 0.01, -0.5, 1.9, 0.04, '#f2f2f2'), P(0.8, 0.02, 0.01, -0.7, 1.7, 0.04, '#f2f2f2'), P(0.9, 0.02, 0.01, 0.4, 1.5, 0.04, '#f2f2f2')];
    case 'tractor': return [P(1.2, 1.0, 2.0, 0, 1.0, 0.5, '#2f8f3a'), P(1.3, 1.2, 1.2, 0, 1.8, -0.6, '#2f8f3a'), P(1.25, 0.9, 1.1, 0, 2.0, -0.6, '#1c2633'), P(1.4, 0.08, 1.4, 0, 2.45, -0.6, '#e8e8e8'), P(0.12, 0.6, 0.12, 0.35, 1.8, 1.2, '#333'), { cyl: [0.75, 0.75, 0.45], rz: 1, x: -0.85, y: 0.75, z: -0.9, c: '#141414' }, { cyl: [0.75, 0.75, 0.45], rz: 1, x: 0.85, y: 0.75, z: -0.9, c: '#141414' }, { cyl: [0.45, 0.45, 0.35], rz: 1, x: -0.75, y: 0.45, z: 1.15, c: '#141414' }, { cyl: [0.45, 0.45, 0.35], rz: 1, x: 0.75, y: 0.45, z: 1.15, c: '#141414' }];
    case 'hay': return [{ cyl: [0.6, 0.6, 1.2], rz: 1, x: 0, y: 0.5, z: 0, c: ['#d9b54a', '#cfa83f', '#e0c060'][seed % 3] }];
    case 'cafetable': return [P(0.8, 0.04, 0.8, 0, 0.74, 0, '#f2f0ea'), P(0.08, 0.72, 0.08, 0, 0.36, 0, dk), P(0.5, 0.04, 0.5, 0, 0.02, 0, dk), { cyl: [0.06, 0.07, 0.14], x: 0.15, y: 0.83, z: 0.1, c: '#7a3a1a' }];
    case 'fountain': return [{ cyl: [1.7, 1.8, 0.6], x: 0, y: 0.3, z: 0, c: '#cfc8bb' }, { cyl: [1.5, 1.5, 0.05], x: 0, y: 0.58, z: 0, c: '#6fb6e8', b: 'glow' }, { cyl: [0.3, 0.4, 1.4], x: 0, y: 1.0, z: 0, c: '#cfc8bb' }, { cyl: [0.7, 0.5, 0.2], x: 0, y: 1.7, z: 0, c: '#cfc8bb' }, { cyl: [0.12, 0.25, 0.6], x: 0, y: 2.1, z: 0, c: '#bfe6ff', b: 'glass' }];
    case 'silo': return [{ cyl: [2.1, 2.1, 9.5], x: 0, y: 4.75, z: 0, c: '#c8ccd2' }, { cyl: [0.2, 2.2, 1.6], x: 0, y: 10.3, z: 0, c: '#9aa0a8' }, ...[2, 4, 6, 8].map(y => ({ cyl: [2.13, 2.13, 0.12], x: 0, y, z: 0, c: '#9aa0a8' })), P(0.1, 9.5, 0.5, 2.15, 4.75, 0, '#6b7079')];
    case 'well': return [{ cyl: [0.8, 0.8, 0.8], x: 0, y: 0.4, z: 0, c: '#9a9488' }, { cyl: [0.6, 0.6, 0.02], x: 0, y: 0.75, z: 0, c: '#1a2a3a' }, P(0.1, 1.6, 0.1, -0.7, 1.2, 0, wdd), P(0.1, 1.6, 0.1, 0.7, 1.2, 0, wdd), P(1.8, 0.1, 1.2, 0, 2.05, 0, '#8a3a3a'), P(1.5, 0.06, 0.06, 0, 1.7, 0, wdd)];
    case 'wheat': { const o = []; for (let r = 0; r < 9; r++) o.push(P(7.4, 0.85 + (r % 3) * 0.05, 0.45, 0, 0.45, -3.4 + r * 0.85, r % 2 ? '#d9b54a' : '#cfa83f')); return o; }
    case 'fence': return [P(0.1, 1.1, 0.1, -1.95, 0.55, 0, wd), P(0.1, 1.1, 0.1, 0, 0.55, 0, wd), P(0.1, 1.1, 0.1, 1.95, 0.55, 0, wd), P(4, 0.1, 0.05, 0, 0.85, 0, '#a8774a'), P(4, 0.1, 0.05, 0, 0.45, 0, '#a8774a')];
    case 'rail': return [P(4, 0.12, 0.08, 0, 0.16, -0.72, '#8a8f96'), P(4, 0.12, 0.08, 0, 0.16, 0.72, '#8a8f96'), ...[-1.6, -0.8, 0, 0.8, 1.6].map(x => P(0.25, 0.1, 2.2, x, 0.05, 0, '#5a3a20'))];
    case 'wagon': return [P(3, 2.8, 12, 0, 2.2, 0, ['#2a5ac9', '#c92a2a', '#2f8f3a'][seed % 3]), P(3.04, 0.9, 11, 0, 2.6, 0, '#1c2633'), P(3.1, 0.2, 12.2, 0, 3.7, 0, '#d8dbe0'), ...[-4.2, 4.2].flatMap(z => [-0.72, 0.72].map(x => P(0.3, 0.7, 0.7, x, 0.5, z, '#111')))];
    case 'gazebo': { const o = []; for (const [x, z] of [[-2.6, -2.6], [2.6, -2.6], [-2.6, 2.6], [2.6, 2.6]]) o.push(P(0.25, 3, 0.25, x, 1.5, z, W)); o.push(P(6.2, 0.2, 6.2, 0, 3.05, 0, W), P(4.6, 0.6, 4.6, 0, 3.4, 0, '#8a3a3a'), P(2.4, 0.5, 2.4, 0, 3.9, 0, '#8a3a3a'), P(6, 0.3, 6, 0, 0.15, 0, '#cfc8bb')); return o; }
    case 'streetlamp': return [P(0.14, 4.6, 0.14, 0, 2.3, 0, dk), P(0.9, 0.08, 0.14, 0.4, 4.6, 0, dk), P(0.4, 0.15, 0.3, 0.8, 4.5, 0, '#fff1c0', 'glow')];
    case 'goal': return [P(0.12, 2.4, 0.12, -3.6, 1.2, 0, W), P(0.12, 2.4, 0.12, 3.6, 1.2, 0, W), P(7.3, 0.12, 0.12, 0, 2.4, 0, W), P(7.2, 2.3, 0.02, 0, 1.2, -0.9, '#e8e8e8', 'glass')];
    case 'pond': return [P(9, 0.05, 6, 0, 0.03, 0, '#3d7fb8', 'glow'), P(9.6, 0.25, 0.3, 0, 0.12, -3.1, '#9a9488'), P(9.6, 0.25, 0.3, 0, 0.12, 3.1, '#9a9488'), P(0.3, 0.25, 6.2, -4.7, 0.12, 0, '#9a9488'), P(0.3, 0.25, 6.2, 4.7, 0.12, 0, '#9a9488')];
    case 'stall': { const c = ['#c92a2a', '#2a5ac9', '#2f8f3a', '#d9a62a'][seed % 4]; return [P(2.8, 0.9, 1.4, 0, 0.45, 0.1, wd), P(0.08, 2.4, 0.08, -1.35, 1.2, -0.7, wdd), P(0.08, 2.4, 0.08, 1.35, 1.2, -0.7, wdd), P(3, 0.08, 1.8, 0, 2.4, 0, c), P(3, 0.4, 0.04, 0, 2.2, 0.9, '#ffffff'), ...[-0.9, -0.3, 0.3, 0.9].map((x, i) => P(0.45, 0.18, 0.45, x, 1.0, 0.1, ['#e64', '#3a6', '#c93', '#b33'][i]))]; }
    case 'tomb': return [P(0.9, 0.25, 2, 0, 0.12, 0, '#8a8f96'), P(0.8, 0.9, 0.15, 0, 0.6, -0.9, '#9aa0a8'), P(0.1, 0.5, 0.05, 0, 1.2, -0.9, '#9aa0a8'), P(0.35, 0.1, 0.05, 0, 1.3, -0.9, '#9aa0a8')];
    case 'bush': return [{ ico: 0.8, x: 0, y: 0.6, z: 0, c: '#3e7f34' }];
    case 'crane': return [P(1.2, 14, 1.2, 0, 7, 0, '#f2b705'), P(14, 0.8, 0.8, 4, 14, 0, '#f2b705'), P(1.6, 1.4, 1.6, 0, 14.8, 0, '#3a3d42'), P(2.4, 2, 2.4, -2.5, 13.6, 0, '#5a5f68'), P(0.06, 6, 0.06, 9, 10.6, 0, dk), P(1.2, 0.6, 1.2, 9, 7.4, 0, '#c0392b'), P(3, 0.8, 3, 0, 0.4, 0, '#5a5f68')];
    case 'trashbin': return [P(0.7, 1.0, 0.7, 0, 0.5, 0, '#2f6b3a'), P(0.75, 0.1, 0.75, 0, 1.05, 0, '#24552d')];
  }
  return [P(1, 1, 1, 0, 0.5, 0, '#888')];
}

export function buildStructures(scene, map, { shadows = true } = {}) {
  const S = map.structures; if (!S) return;
  rnd = 7;
  const B = { solid: [], glow: [], glass: [], wall: [], frame: [] };
  const M4 = new THREE.Matrix4(), RY = new THREE.Matrix4();
  // --- meubles et décor ---
  S.props.forEach((pr, n) => {
    const seed = Math.abs(Math.round(pr.x * 7 + pr.z * 13)) + n;
    RY.makeRotationY(-pr.rot * Math.PI / 2);
    for (const q of parts(pr.type, seed)) {
      const g = q.ico ? new THREE.IcosahedronGeometry(q.ico, 0) : q.cyl ? new THREE.CylinderGeometry(q.cyl[0], q.cyl[1], q.cyl[2], 14) : new THREE.BoxGeometry(q.w, q.h, q.d);
      if (q.rz) g.rotateZ(Math.PI / 2);
      colored(g, q.c); g.translate(q.x, q.y, q.z); g.applyMatrix4(RY); g.translate(pr.x, pr.y || 0, pr.z);
      (B[q.b || 'solid'] || B.solid).push(g);
    }
  });
  // --- bâtiments ---
  const floors = {}, ceil = [], roofs = [], flat = [];
  for (const b of S.buildings) {
    for (const w of b.walls) if (w.vis === 'hwall') {
      const sx = w.max[0] - w.min[0], sy = w.max[1] - w.min[1], sz = w.max[2] - w.min[2];
      const g = new THREE.BoxGeometry(sx, sy, sz); colored(g, b.color);
      const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * Math.max(sx, sz) / 2, uv.getY(i) * sy / 2);
      g.translate((w.min[0] + w.max[0]) / 2, (w.min[1] + w.max[1]) / 2, (w.min[2] + w.max[2]) / 2); B.wall.push(g);
    }
    // plinthe sombre en bas des murs extérieurs (ancre le bâtiment au sol)
    for (const win of b.wins) {
      const along = win.vert ? [0.06, win.h, win.w] : [win.w, win.h, 0.06];
      for (const s of [-1, 1]) {
        const g = colored(new THREE.BoxGeometry(...along), '#ffffff'); g.translate(win.x + (win.vert ? s * 0.22 : 0), win.y + win.h / 2, win.z + (win.vert ? 0 : s * 0.22)); B.glass.push(g);
        for (const [fw, fh, oy] of [[win.w + 0.2, 0.1, win.y - 0.05], [win.w + 0.2, 0.1, win.y + win.h + 0.05]]) { const f = colored(new THREE.BoxGeometry(win.vert ? 0.1 : fw, fh, win.vert ? fw : 0.1), '#f4f4f4'); f.translate(win.x + (win.vert ? s * 0.24 : 0), oy, win.z + (win.vert ? 0 : s * 0.24)); B.frame.push(f); }
        const m = colored(new THREE.BoxGeometry(win.vert ? 0.08 : 0.06, win.h, win.vert ? 0.06 : 0.08), '#f4f4f4'); m.translate(win.x + (win.vert ? s * 0.24 : 0), win.y + win.h / 2, win.z + (win.vert ? 0 : s * 0.24)); B.frame.push(m);
      }
    }
    for (const d of b.doors) { // encadrement de porte
      for (const s of [-1, 1]) { const g = colored(new THREE.BoxGeometry(d.vert ? 0.5 : 0.1, 2.35, d.vert ? 0.1 : 0.5), '#6b4a2b'); g.translate(d.x + (d.vert ? 0 : s * 0.85), 1.175, d.z + (d.vert ? s * 0.85 : 0)); B.frame.push(g); }
      const t = colored(new THREE.BoxGeometry(d.vert ? 0.5 : 1.8, 0.1, d.vert ? 1.8 : 0.5), '#6b4a2b'); t.translate(d.x, 2.35, d.z); B.frame.push(t);
    }
    const F = b.floor; (floors[F.kind] ||= []).push(F);
    ceil.push({ ...F, y: b.wallH - 0.02 });
    const r = b.roof;
    if (r.kind === 'gable') roofs.push({ ...r, color: b.roofColor, wallColor: b.color }); else flat.push({ ...r, color: b.roofColor });
  }
  const add = (geos, mat, cast = true) => { if (!geos.length) return; const mixed = geos.some(g => !g.index); const geo = mergeGeometries(mixed ? geos.map(g => g.index ? g.toNonIndexed() : g) : geos); if (!geo) { console.warn('bâtiments : fusion impossible'); return; } const m = new THREE.Mesh(geo, mat); m.castShadow = cast && shadows; m.receiveShadow = true; scene.add(m); return m; };
  add(B.wall, withRelief(new THREE.MeshStandardMaterial({ map: tex('plaster'), vertexColors: true, roughness: 0.92 }), 2));
  add(B.solid, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: 0.05 }));
  add(B.frame, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }), false);
  add(B.glow, new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }), false);
  add(B.glass, new THREE.MeshStandardMaterial({ color: '#9fc9e8', roughness: 0.08, metalness: 0.5, transparent: true, opacity: 0.55, vertexColors: false }), false);
  // sols et plafonds
  for (const [kind, list] of Object.entries(floors)) {
    const geos = list.map(F => { const g = new THREE.PlaneGeometry(F.x1 - F.x0, F.z1 - F.z0); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (F.x1 - F.x0) / 4, uv.getY(i) * (F.z1 - F.z0) / 4); g.rotateX(-Math.PI / 2); g.translate((F.x0 + F.x1) / 2, 0.02, (F.z0 + F.z1) / 2); return g; });
    add(geos, withRelief(new THREE.MeshStandardMaterial({ map: tex(kind === 'wood' ? 'wood' : kind === 'tiles' ? 'tiles' : 'concrete'), roughness: kind === 'tiles' ? 0.35 : 0.75 }), kind === 'tiles' ? 1.5 : 2.5), false);
  }
  add(ceil.map(F => { const g = new THREE.PlaneGeometry(F.x1 - F.x0, F.z1 - F.z0); g.rotateX(Math.PI / 2); g.translate((F.x0 + F.x1) / 2, F.y, (F.z0 + F.z1) / 2); return g; }), new THREE.MeshBasicMaterial({ color: '#bdb8ad' }), false); // plafond non éclairé : sinon la lumière du sol le teinte en vert
  // toits plats
  add(flat.map(r => { const g = colored(new THREE.BoxGeometry(r.x1 - r.x0 + 0.5, 0.3, r.z1 - r.z0 + 0.5), r.color); g.translate((r.x0 + r.x1) / 2, r.y + 0.15, (r.z0 + r.z1) / 2); return g; }), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }));
  // toits à deux pans : deux pentes en tuiles + pignons de la couleur des murs
  const rg = [], gab = [];
  for (const r of roofs) {
    const o = 0.55, y0 = r.y + 0.25, ridge = y0 + r.rise;
    const [a0, a1, c0, c1] = r.ridgeX ? [r.x0 - o, r.x1 + o, r.z0, r.z1] : [r.z0 - o, r.z1 + o, r.x0, r.x1];
    const mid = (c0 + c1) / 2, half = (c1 - c0) / 2, slope = r.rise / half, yE = y0 - o * slope;
    const V = (a, y, c) => r.ridgeX ? [a, y, c] : [c, y, a];
    const quad = (p1, p2, p3, p4) => { const g = new THREE.BufferGeometry(); const pos = [...p1, ...p2, ...p3, ...p1, ...p3, ...p4]; g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); const L = Math.hypot(half + o, r.rise + o * slope) / 2, A = (a1 - a0) / 2; g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, A, 0, A, L, 0, 0, A, L, 0, L], 2)); g.computeVertexNormals(); return colored(g, r.color); };
    rg.push(quad(V(a0, yE, c0 - o), V(a1, yE, c0 - o), V(a1, ridge, mid), V(a0, ridge, mid)));
    rg.push(quad(V(a1, yE, c1 + o), V(a0, yE, c1 + o), V(a0, ridge, mid), V(a1, ridge, mid)));
    for (const a of [a0 + o, a1 - o]) { const g = new THREE.BufferGeometry(); const p = [...V(a, y0 - 0.25, c0), ...V(a, y0 - 0.25, c1), ...V(a, ridge, mid)]; g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0.5, 1], 2)); g.computeVertexNormals(); gab.push(colored(g, r.wallColor)); }
  }
  add(rg, withRelief(new THREE.MeshStandardMaterial({ map: tex('rooftile'), vertexColors: true, roughness: 0.8, side: THREE.DoubleSide }), 4));
  add(gab, new THREE.MeshStandardMaterial({ map: tex('plaster'), vertexColors: true, roughness: 0.9, side: THREE.DoubleSide }));
  // auvents (station-service)
  add(S.canopies.map(c => { const g = colored(new THREE.BoxGeometry(c.x1 - c.x0, 0.6, c.z1 - c.z0), '#f4f4f0'); g.translate((c.x0 + c.x1) / 2, c.y + 0.25, (c.z0 + c.z1) / 2); return g; })
    .concat(S.canopies.map(c => { const g = colored(new THREE.BoxGeometry(c.x1 - c.x0 + 0.1, 0.35, c.z1 - c.z0 + 0.1), '#d93a2b'); g.translate((c.x0 + c.x1) / 2, c.y + 0.25, (c.z0 + c.z1) / 2); return g; })), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }));
  add(S.canopies.map(c => { const g = colored(new THREE.PlaneGeometry(c.x1 - c.x0 - 1, c.z1 - c.z0 - 1), '#fffbe8'); g.rotateX(Math.PI / 2); g.translate((c.x0 + c.x1) / 2, c.y - 0.06, (c.z0 + c.z1) / 2); return g; }), new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }), false);
}
// minicarte / aperçu : toits et auvents
export function drawStructures(g, map, s, ox, oy) {
  const S = map.structures; if (!S) return;
  const k = s / 4;
  for (const c of S.canopies) { g.fillStyle = '#d9d9d2'; g.fillRect(ox + c.x0 * k, oy + c.z0 * k, (c.x1 - c.x0) * k, (c.z1 - c.z0) * k); }
  for (const b of S.buildings) { const r = b.roof; g.fillStyle = b.roofColor; g.fillRect(ox + r.x0 * k, oy + r.z0 * k, (r.x1 - r.x0) * k, (r.z1 - r.z0) * k); g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = 1; g.strokeRect(ox + r.x0 * k, oy + r.z0 * k, (r.x1 - r.x0) * k, (r.z1 - r.z0) * k);
    if (r.kind === 'gable') { g.strokeStyle = 'rgba(255,255,255,.35)'; g.beginPath(); if (r.ridgeX) { g.moveTo(ox + r.x0 * k, oy + (r.z0 + r.z1) / 2 * k); g.lineTo(ox + r.x1 * k, oy + (r.z0 + r.z1) / 2 * k); } else { g.moveTo(ox + (r.x0 + r.x1) / 2 * k, oy + r.z0 * k); g.lineTo(ox + (r.x0 + r.x1) / 2 * k, oy + r.z1 * k); } g.stroke(); } }
  for (const pr of S.props) if (pr.type === 'tree') { g.fillStyle = '#3f8a3a'; g.beginPath(); g.arc(ox + pr.x * k, oy + pr.z * k, Math.max(1.5, 2.2 * k), 0, 7); g.fill(); }
    else if (pr.type === 'car' || pr.type === 'container') { g.fillStyle = pr.type === 'car' ? '#9aa0a8' : '#8a5a4a'; const sx = (pr.rot % 2 ? pr.d : pr.w) * k, sz = (pr.rot % 2 ? pr.w : pr.d) * k; g.fillRect(ox + pr.x * k - sx / 2, oy + pr.z * k - sz / 2, sx, sz); }
}
