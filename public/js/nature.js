// 1.91 : nature des cartes. Réseau de chemins (calculé depuis le plan), végétation découpée en zones de 24 m
// (seules les zones proches et visibles sont dessinées), coffres et distributeurs du Battle Royale regroupés.
// Purement visuel : AUCUNE collision ajoutée, rien de plus haut que 40 cm dans la zone de jeu.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CELL } from '/shared/maps.js';

const hash = (a, b, s = 0) => { let h = (a * 374761393 + b * 668265263 + s * 2147483647) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const smooth = t => t * t * (3 - 2 * t);
export function vnoise(x, z, s = 0) { const i = Math.floor(x), j = Math.floor(z), u = smooth(x - i), v = smooth(z - j); return (hash(i, j, s) * (1 - u) + hash(i + 1, j, s) * u) * (1 - v) + (hash(i, j + 1, s) * (1 - u) + hash(i + 1, j + 1, s) * u) * v; }

// ---------- portes de l'enceinte (décor) : milieu de chaque côté, alignées avec les façades d'arch.js ----------
export function gates(m) {
  const a = Math.floor((m.h - 2) / 2), b = Math.floor((m.w - 2) / 2), c = v => (v + 0.5) * CELL;
  return [[CELL + 1.5, c(m.h - 2 - a)], [(m.w - 1) * CELL - 1.5, c(1 + a)], [c(1 + b), CELL + 1.5], [c(m.w - 2 - b), (m.h - 1) * CELL - 1.5]];
}

// ---------- chemins : plus courts trajets du centre vers chaque porte, regroupés comme de vrais sentiers ----------
const CACHE = new Map();
export function pathMap(m, ppm = 2) {
  if (!m.structures) return null; const hit = CACHE.get(m.id); if (hit && hit.ppm === ppm) return hit;
  const [W, H] = m.size, S = m.structures, N = W * H, free = new Uint8Array(N).fill(1), near = new Uint8Array(N);
  const fill = (A, x0, z0, x1, z1, v) => { for (let z = Math.max(0, Math.floor(z0)); z < Math.min(H, Math.ceil(z1)); z++) for (let x = Math.max(0, Math.floor(x0)); x < Math.min(W, Math.ceil(x1)); x++) A[z * W + x] = v; };
  for (const b of m.boxes) { if (b.min[1] > 1 || b.max[1] < 0.4) continue; fill(near, b.min[0] - 1.8, b.min[2] - 1.8, b.max[0] + 1.8, b.max[2] + 1.8, 1); }
  for (const b of m.boxes) { if (b.min[1] > 1 || b.max[1] < 0.4) continue; fill(free, b.min[0] - 0.5, b.min[2] - 0.5, b.max[0] + 0.5, b.max[2] + 0.5, 0); }
  for (const b of S.buildings) fill(free, b.floor.x0, b.floor.z0, b.floor.x1, b.floor.z1, 0);
  for (const p of S.props) if (['wheat', 'pond', 'rail'].includes(p.type)) { const r = p.rot % 2, w = (r ? p.d : p.w) / 2, d = (r ? p.w : p.d) / 2; if (p.type !== 'rail') fill(free, p.x - w, p.z - d, p.x + w, p.z + d, 0); }
  const snap = (x, z) => { for (let r = 0; r < 9; r++) for (let k = 0; k < Math.max(1, r * 8); k++) { const a = k / Math.max(1, r * 8) * 6.283, i = Math.floor(x + Math.cos(a) * r), j = Math.floor(z + Math.sin(a) * r); if (i > 3 && j > 3 && i < W - 4 && j < H - 4 && free[j * W + i]) return j * W + i; } return -1; };
  const hub = S.props.filter(p => ['fountain', 'well', 'gazebo'].includes(p.type)).sort((a, b) => Math.hypot(a.x - W / 2, a.z - H / 2) - Math.hypot(b.x - W / 2, b.z - H / 2))[0];
  const cx = hub && Math.hypot(hub.x - W / 2, hub.z - H / 2) < W * 0.33 ? hub.x : W / 2, cz = hub && cx === hub.x ? hub.z : H / 2, src = snap(cx, cz);
  const dist = new Float64Array(N).fill(1e9), prev = new Int32Array(N).fill(-1), heap = []; // tas binaire
  const push = (d, n) => { heap.push([d, n]); let i = heap.length - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => { const r = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; let i = 0; for (;;) { let c = i * 2 + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[i][0] <= heap[c][0]) break; [heap[c], heap[i]] = [heap[i], heap[c]]; i = c; } } return r; };
  if (src >= 0) { dist[src] = 0; push(0, src); }
  while (heap.length) { const [d, n] = pop(); if (d > dist[n]) continue; const x = n % W, z = (n - x) / W;
    for (let k = 0; k < 8; k++) { const dx = [1, -1, 0, 0, 1, 1, -1, -1][k], dz = [0, 0, 1, -1, 1, -1, 1, -1][k], i = x + dx, j = z + dz; if (i < 1 || j < 1 || i >= W - 1 || j >= H - 1) continue; const q = j * W + i; if (!free[q]) continue; const nd = d + (k > 3 ? 1.414 : 1) * (1 + vnoise(i / 9, j / 9, 3) * 1.6 + near[q] * 2.2); if (nd < dist[q]) { dist[q] = nd; prev[q] = n; push(nd, q); } } }
  const w = Math.round(W * ppm), h = Math.round(H * ppm), path = new Float32Array(w * h), paved = new Float32Array(w * h);
  const disc = (x, z, r, v, soft = 0.9) => { const R = r + soft; for (let j = Math.max(0, Math.floor((z - R) * ppm)); j <= Math.min(h - 1, (z + R) * ppm); j++) for (let i = Math.max(0, Math.floor((x - R) * ppm)); i <= Math.min(w - 1, (x + R) * ppm); i++) { const d = Math.hypot((i + 0.5) / ppm - x, (j + 0.5) / ppm - z), t = Math.min(1, Math.max(0, (R - d) / (2 * soft))), q = j * w + i; if (t > path[q]) path[q] = t; if (v && t * v > paved[q]) paved[q] = t * v; } };
  const trace = (x, z, r, v, from) => { let n = snap(x, z); if (n < 0 || dist[n] > 1e8) return; const P = from ? [from] : []; let g = 0; while (n >= 0 && g++ < 2000) { P.push([n % W + 0.5, Math.floor(n / W) + 0.5]); n = prev[n]; }
    const Q = P.map((p, i) => { let a = 0, b = 0, c = 0; for (let k = -4; k <= 4; k++) { const q = P[Math.min(P.length - 1, Math.max(0, i + k))]; a += q[0]; b += q[1]; c++; } return i < 2 ? p : [a / c, b / c]; });
    for (let i = 0; i < Q.length; i++) { const wob = 0.88 + vnoise(Q[i][0] / 5, Q[i][1] / 5, 7) * 0.24; disc(Q[i][0], Q[i][1], r * wob, v); if (Q[i + 1]) disc((Q[i][0] + Q[i + 1][0]) / 2, (Q[i][1] + Q[i + 1][1]) / 2, r * wob, v); } };
  for (const g of gates(m)) trace(g[0], g[1], 2.1, 1, g);
  for (const b of S.buildings) for (const d of b.doors) for (const s of [-1, 1]) { const x = d.x + (d.vert ? s * 1.4 : 0), z = d.z + (d.vert ? 0 : s * 1.4), F = b.floor; if (x > F.x0 && x < F.x1 && z > F.z0 && z < F.z1) continue; trace(x, z, 0.8, 0, [x - (d.vert ? s * 0.9 : 0), z - (d.vert ? 0 : s * 0.9)]); }
  for (const [u, v] of [[0.12, 0.12], [0.5, 0.1], [0.88, 0.12], [0.9, 0.5], [0.88, 0.88], [0.5, 0.9], [0.12, 0.88], [0.1, 0.5], [0.3, 0.3], [0.7, 0.3], [0.7, 0.7], [0.3, 0.7]]) trace(W * u, H * v, 1.15, 0); // sentiers vers les coins
  for (const [x, z] of m.chests) if (!S.buildings.some(b => x > b.floor.x0 && x < b.floor.x1 && z > b.floor.z0 && z < b.floor.z1)) trace(x, z, 0.7, 0);
  if (src >= 0) disc(cx, cz, 7, 1, 1.1);
  for (const p of S.props) if (p.type === 'pump') disc(p.x, p.z, 4, 1); else if (p.type === 'fountain' || p.type === 'well') disc(p.x, p.z, 3.8, 1); else if (p.type === 'stall') disc(p.x, p.z, 2.4, 1); else if (p.type === 'rail') for (let k = -2; k <= 2; k++) disc(p.x + (p.rot % 2 ? 0 : k), p.z + (p.rot % 2 ? k : 0), 1.5, 0, 0.6);
  const out = { ppm, w, h, path, paved, at(x, z) { const i = Math.floor(x * ppm), j = Math.floor(z * ppm); return i < 0 || j < 0 || i >= w || j >= h ? 0 : path[j * w + i]; } }; CACHE.set(m.id, out); return out;
}

// ---------- végétation ----------
const SWAY = `#include <begin_vertex>
      vec4 wp0 = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0); float fd = 1.0 - smoothstep(uD * 0.62, uD, distance(wp0.xz, cameraPosition.xz)); transformed *= fd;
      float sw = sin(uT * 1.7 + wp0.x * 0.35 + wp0.z * 0.27) * 0.05 + sin(uT * 3.1 + wp0.x * 0.9) * 0.018; float hh = clamp(abs(position.y) * 4.0, 0.0, 1.0); transformed.x += sw * hh * fd; transformed.z += sw * 0.6 * hh * fd;`;
function tuftGeo(kind, base, tip) {
  const pos = [], col = [], head = [], nor = [], nb = kind === 'grass' ? 7 : 4;
  for (let k = 0; k < nb; k++) { // brins larges et courbés, base de la couleur du sol
    const a = (k / nb) * 6.283 + (k % 2) * 0.4, ca = Math.cos(a), sa = Math.sin(a), r0 = 0.03 + (k % 3) * 0.02, h = (kind === 'grass' ? 0.21 : 0.13) * (0.72 + ((k * 37) % 10) / 18), lean = 0.08 + (k % 3) * 0.04, w = kind === 'grass' ? 0.024 : 0.012, px = -sa * w, pz = ca * w;
    const v = [[ca * r0 - px, 0, sa * r0 - pz, 0], [ca * r0 + px, 0, sa * r0 + pz, 0], [ca * (r0 + lean * 0.4) + px * 0.75, h * 0.6, sa * (r0 + lean * 0.4) + pz * 0.75, 0.6], [ca * (r0 + lean * 0.4) - px * 0.75, h * 0.6, sa * (r0 + lean * 0.4) - pz * 0.75, 0.6], [ca * (r0 + lean), h, sa * (r0 + lean), 1]];
    for (const t of [[0, 1, 2], [0, 2, 3], [3, 2, 4]]) for (const i of t) { const q = v[i], c = base.clone().lerp(tip, q[3]); pos.push(q[0], q[1], q[2]); col.push(c.r, c.g, c.b); head.push(-1); nor.push(ca * 0.25, 1, sa * 0.25); }
  }
  return geo(pos, col, head, nor);
}
function geo(pos, col, head, nor) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('head', new THREE.Float32BufferAttribute(head, 1)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); return g; }
function flowerGeo(stem) { // trois fleurs à cinq pétales par touffe, tiges fines
  const pos = [], col = [], head = [], nor = [], T = (P, c, h) => { for (const p of P) { pos.push(...p); col.push(c.r, c.g, c.b); head.push(h); nor.push(0, 1, 0); } }, heart = new THREE.Color('#ffd65a');
  for (const [x, z, h, r, ax] of [[0, 0, 0.3, 0.078, 0.2], [0.14, 0.06, 0.23, 0.066, 1.3], [-0.09, 0.13, 0.2, 0.06, 2.4]]) {
    T([[x - 0.006, 0, z], [x + 0.006, 0, z], [x, h, z]], stem, 0); T([[x, 0, z - 0.006], [x, 0, z + 0.006], [x, h, z]], stem, 0);
    for (let k = 0; k < 5; k++) { const a = ax + k * 1.2566, b = a + 0.62, c = a - 0.62; T([[x, h, z], [x + Math.cos(c) * r * 0.72, h + 0.014, z + Math.sin(c) * r * 0.72], [x + Math.cos(a) * r, h + 0.008, z + Math.sin(a) * r]], stem, 1); T([[x, h, z], [x + Math.cos(a) * r, h + 0.008, z + Math.sin(a) * r], [x + Math.cos(b) * r * 0.72, h + 0.014, z + Math.sin(b) * r * 0.72]], stem, 1); }
    const q = r * 0.3; T([[x - q, h + 0.018, z - q], [x + q, h + 0.018, z - q], [x, h + 0.02, z + q]], heart, 0);
  } return geo(pos, col, head, nor);
}
function wheatGeo() { const pos = [], col = [], head = [], nor = [], a0 = new THREE.Color('#b8923c'), a1 = new THREE.Color('#f2cf68'), a2 = new THREE.Color('#e0b24a'); // cinq tiges et leurs épis
  for (let k = 0; k < 5; k++) { const a = k * 1.2566 + 0.3, r = 0.05 + (k % 2) * 0.09, x = Math.cos(a) * r, z = Math.sin(a) * r, h = 0.62 + ((k * 37) % 10) / 50, l = 0.07, tx = x + Math.cos(a) * l, tz = z + Math.sin(a) * l, px = -Math.sin(a), pz = Math.cos(a), T = (P, C) => P.forEach((p, i) => { pos.push(...p); col.push(C[i].r, C[i].g, C[i].b); head.push(-1); nor.push(Math.cos(a) * 0.3, 1, Math.sin(a) * 0.3); });
    T([[x - px * 0.012, 0, z - pz * 0.012], [x + px * 0.012, 0, z + pz * 0.012], [tx, h, tz]], [a0, a0, a2]); const w = 0.032, e = 0.23, ex = tx + Math.cos(a) * 0.05, ez = tz + Math.sin(a) * 0.05; T([[tx, h - 0.03, tz], [tx + px * w, h + 0.07, tz + pz * w], [ex, h + e, ez]], [a2, a1, a1]); T([[tx, h - 0.03, tz], [ex, h + e, ez], [tx - px * w, h + 0.07, tz - pz * w]], [a2, a1, a2]); T([[tx, h - 0.03, tz], [tx + Math.cos(a) * w * 1.4, h + 0.08, tz + Math.sin(a) * w * 1.4], [ex, h + e, ez]], [a2, a2, a1]); }
  return geo(pos, col, head, nor); }
function leafGeo() { const pos = [], col = [], head = [], nor = [], w = new THREE.Color('#fff'); for (const [x, z, a] of [[0, 0, 0.3], [0.34, 0.2, 2], [-0.22, 0.38, 4], [0.1, -0.4, 5.2]]) { const c = Math.cos(a), s = Math.sin(a), P = (u, v, y) => [x + u * c - v * s, y, z + u * s + v * c]; for (const t of [[P(-0.09, 0, 0.03), P(0, 0.05, 0.022), P(0.1, 0, 0.045)], [P(-0.09, 0, 0.03), P(0.1, 0, 0.045), P(0, -0.05, 0.022)]]) for (const p of t) { pos.push(...p); col.push(w.r, w.g, w.b); head.push(1); nor.push(0, 1, 0); } } return geo(pos, col, head, nor); }

export function buildVegetation(S, m, look, { density = 1 } = {}) {
  const nat = look.nat || {}, kind = nat.grass || m.theme.floor === 'moss' ? 'grass' : m.theme.floor === 'sandfloor' ? 'sand' : null; if (!kind || density <= 0) return null;
  let sd = 5 + m.id.length; const R = () => (sd = (sd * 16807) % 2147483647) / 2147483647, big = !!m.structures, Z = big ? 24 : 32, D = big ? 34 + 16 * Math.min(1.4, density) : 42, P = pathMap(m);
  const F = (m.structures?.buildings || []).map(b => b.floor), solid = m.boxes.filter(b => b.min[1] < 0.3 && b.kind !== 'wall' && b.vis !== 'hwall'), G = new Map(), gk = (x, z) => Math.floor(x / 4) * 1000 + Math.floor(z / 4);
  for (const b of solid) for (let i = Math.floor(b.min[0] / 4); i <= Math.floor(b.max[0] / 4); i++) for (let j = Math.floor(b.min[2] / 4); j <= Math.floor(b.max[2] / 4); j++) { const k = i * 1000 + j; if (!G.has(k)) G.set(k, []); G.get(k).push(b); }
  const inside = (x, z) => F.some(f => x > f.x0 - 0.35 && x < f.x1 + 0.35 && z > f.z0 - 0.35 && z < f.z1 + 0.35) || (G.get(gk(x, z)) || []).some(b => x > b.min[0] - 0.12 && x < b.max[0] + 0.12 && z > b.min[2] - 0.12 && z < b.max[2] + 0.12);
  const C = h => new THREE.Color(h), gb = kind === 'grass' ? C(nat.grass?.[0] || look.dust).multiplyScalar(0.86) : C('#a88a54'), gt = kind === 'grass' ? C(nat.grass?.[1] || look.dust2).lerp(C(nat.grass?.[0] || look.dust2), 0.3).multiplyScalar(1.16) : C('#d9b878');
  const lists = { tuft: new Map(), flower: new Map(), leaf: new Map(), wheat: new Map() }, put = (L, x, z, s, sy, c) => { const k = Math.floor(x / Z) + ',' + Math.floor(z / Z); if (!L.has(k)) L.set(k, []); L.get(k).push([x, z, s, sy, c]); };
  const pal = (nat.flowers || []).map(C), leaves = (nat.leaves || []).map(C), per = (kind === 'grass' ? (big ? 2.1 : 1.1) : 0.14) * density * 16;
  for (const [i, j] of [...m.floor, ...(m.cover || [])]) {
    const n = Math.floor(per * (0.6 + R() * 0.8)); for (let k = 0; k < n; k++) { const x = (i + R()) * 4, z = (j + R()) * 4, cl = vnoise(x / 6.5, z / 6.5, 11); if (big && R() > (cl - 0.28) * 2.1) continue; if (inside(x, z) || (P && P.at(x, z) > 0.22 + R() * 0.2)) continue; const s = (0.75 + R() * 0.7) * (0.7 + cl * 0.75), v = 0.86 + R() * 0.26; put(lists.tuft, x, z, s, s * (0.75 + R() * 0.5), [v, v * (0.97 + R() * 0.06), v]); }
    if (pal.length) { const nf = Math.floor(6.5 * Math.min(1.3, density) * (nat.flowerK ?? 1) + R()); for (let k = 0; k < nf; k++) { const x = (i + R()) * 4, z = (j + R()) * 4, f = vnoise(x / 8, z / 8, 23); if (f < 0.56 && R() > 0.1) continue; if (inside(x, z) || (P && P.at(x, z) > 0.25)) continue; const c = pal[Math.floor(vnoise(x / 11, z / 11, 31) * pal.length * 1.6 + R() * 0.9) % pal.length], s = 0.85 + R() * 0.5; put(lists.flower, x, z, s, s * (0.85 + R() * 0.35), [c.r, c.g, c.b]); } } // par massifs de même couleur
    if (leaves.length) { const nl = Math.floor(6 * Math.min(1.3, density) + R()); for (let k = 0; k < nl; k++) { const x = (i + R()) * 4, z = (j + R()) * 4; if (vnoise(x / 7, z / 7, 41) < 0.42 || inside(x, z)) continue; const c = leaves[Math.floor(R() * leaves.length)]; put(lists.leaf, x, z, 0.8 + R() * 0.8, 1, [c.r, c.g, c.b]); } }
  }
  if (big && kind === 'grass') for (const p of m.structures.props) if (p.type === 'wheat') { const n = Math.floor(150 * Math.min(1.3, density)); for (let k = 0; k < n; k++) { const row = Math.floor(R() * 9), u = (R() - 0.5) * 7.4, v = -3.4 + row * 0.85 + (R() - 0.5) * 0.5, x = p.x + (p.rot % 2 ? v : u), z = p.z + (p.rot % 2 ? u : v), t = 0.9 + R() * 0.25; put(lists.wheat, x, z, 0.9 + R() * 0.4, 0.88 + R() * 0.28, [t, t, t]); } } // blé : épis qui ondulent
  const uT = { value: 0 }, uD = { value: D }, mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  mat.onBeforeCompile = s => { s.uniforms.uT = uT; s.uniforms.uD = uD; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float head; attribute vec3 aTint; uniform float uT; uniform float uD;').replace('#include <color_vertex>', 'vColor.rgb = head < -0.5 ? color * aTint : mix(color, aTint, head);').replace('#include <begin_vertex>', SWAY); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;'); }; // les deux faces éclairées comme le sol
  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), SC = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), meshes = []; let count = 0;
  const make = (L, g) => { for (const [, A] of L) { const n = A.length, gg = g.clone(), T = new Float32Array(n * 3), me = new THREE.InstancedMesh(gg, mat, n); let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; A.forEach(([x, z, s, sy, c], k) => { M4.compose(V.set(x, 0, z), Q.setFromAxisAngle(UP, hash(k, n, 5) * 6.283), SC.set(s, sy, s)); me.setMatrixAt(k, M4); T.set(c, k * 3); x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); });
    gg.setAttribute('aTint', new THREE.InstancedBufferAttribute(T, 3)); me.boundingSphere = new THREE.Sphere(new THREE.Vector3((x0 + x1) / 2, 0.2, (z0 + z1) / 2), Math.hypot(x1 - x0, z1 - z0) / 2 + 0.6); me.receiveShadow = true; me.userData.noAO = true; me.matrixAutoUpdate = false; S.add(me); meshes.push(me); count += n; } };
  make(lists.tuft, tuftGeo(kind, gb, gt)); if (lists.flower.size) make(lists.flower, flowerGeo(C(nat.grass?.[0] || look.dust).multiplyScalar(0.8))); if (lists.leaf.size) make(lists.leaf, leafGeo()); if (lists.wheat.size) make(lists.wheat, wheatGeo());
  if (kind === 'sand') { const pg = new THREE.IcosahedronGeometry(0.035, 0), pts = [...lists.tuft.values()].flat(), n = Math.min(3000, Math.floor(pts.length * 0.3)), me = new THREE.InstancedMesh(pg, new THREE.MeshStandardMaterial({ color: '#9a8a70', roughness: 0.9 }), n); // cailloux
    for (let k = 0; k < n; k++) { const [x, z] = pts[(k * 7) % pts.length], s = 0.6 + R() * 1.6; M4.compose(V.set(x + (R() - 0.5) * 2, 0.02, z + (R() - 0.5) * 2), Q.setFromAxisAngle(UP, R() * 6.28), SC.set(s, s * 0.5, s * (0.7 + R() * 0.6))); me.setMatrixAt(k, M4); } me.receiveShadow = true; me.userData.noAO = true; me.userData.all = true; me.frustumCulled = false; S.add(me); meshes.push(me); }
  return { on: true, meshes, count, dist: D, update(T, cam) { uT.value = T; for (const o of meshes) { if (!this.on) { o.visible = false; continue; } if (!cam || o.userData.all) { o.visible = true; continue; } const b = o.boundingSphere, r = D + b.radius, dx = b.center.x - cam.x, dz = b.center.z - cam.z; o.visible = dx * dx + dz * dz < r * r && Math.abs(cam.y) < 60; } } };
}

// ---------- coffres et distributeurs : un seul dessin par matière, quel que soit leur nombre ----------
const tint = (g, c) => { const k = new THREE.Color(c), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([k.r, k.g, k.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
const bx = (w, h, d, x, y, z, c) => tint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), c);
const HALO = () => { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,0.8)'); r.addColorStop(0.45, 'rgba(255,255,255,0.24)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(cv); };
function halos(S, P, y, size, color) { // halos face à la caméra, additifs
  const mat = new THREE.ShaderMaterial({ uniforms: { t: { value: HALO() }, c: { value: new THREE.Color(color) } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'varying vec2 vU; void main() { vU = uv; vec4 p = modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0); p.xy += position.xy * length(instanceMatrix[0].xyz); gl_Position = projectionMatrix * p; }', fragmentShader: 'uniform sampler2D t; uniform vec3 c; varying vec2 vU; void main() { gl_FragColor = vec4(c, texture2D(t, vU).a); \n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n }' });
  const me = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), mat, P.length), M = new THREE.Matrix4(); me.frustumCulled = false; me.userData.noAO = true; me.renderOrder = 2;
  const set = (i, on) => { me.setMatrixAt(i, on ? M.makeScale(size, size, size).setPosition(P[i][0], y, P[i][1]) : M.makeScale(0, 0, 0)); me.instanceMatrix.needsUpdate = true; }; P.forEach((_, i) => set(i, true)); S.add(me); return set;
}
function inst(S, g, mat, n) { const me = new THREE.InstancedMesh(g, mat, n); me.frustumCulled = false; me.receiveShadow = true; S.add(me); return me; }
export function buildChests(S, list) {
  const wood = '#8a5530', dark = '#6a3d20', iron = '#3c4150', gold = '#e0a83c', n = list.length; if (!n) return [];
  const base = mergeGeometries([bx(1.08, 0.46, 0.66, 0, 0.29, 0, wood), bx(1.12, 0.07, 0.7, 0, 0.08, 0, dark), ...[-0.18, 0, 0.18].map(y => bx(1.085, 0.012, 0.665, 0, 0.3 + y * 0.8, 0, dark)), ...[-0.42, 0.42].map(x => bx(0.1, 0.5, 0.71, x, 0.29, 0, iron)), ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => bx(0.12, 0.1, 0.12, a * 0.49, 0.06, b * 0.28, gold)), bx(0.24, 0.2, 0.04, 0, 0.42, 0.345, gold), bx(0.96, 0.02, 0.54, 0, 0.515, 0, '#ffd98a')]);
  const arc = (w, r0, c, x = 0) => { const g = new THREE.CylinderGeometry(1, 1, w, 10, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(0); g.applyMatrix4(new THREE.Matrix4().makeBasis(new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0.27 * r0, 0), new THREE.Vector3(0, 0, 0.35 * r0))); g.computeVertexNormals(); g.translate(x, 0.02, 0.35); return tint(g, c); };
  const lidG = mergeGeometries([bx(1.1, 0.05, 0.7, 0, 0.02, 0.35, dark), arc(1.08, 1, wood), arc(0.1, 1.05, iron, -0.42), arc(0.1, 1.05, iron, 0.42)]);
  const glowG = mergeGeometries([new THREE.BoxGeometry(1.13, 0.035, 0.73).translate(0, 0.0, 0.35), new THREE.BoxGeometry(0.09, 0.09, 0.03).translate(0, -0.12, 0.725)]);
  const std = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.15 }), B = inst(S, base, std, n), L = inst(S, lidG, std, n), K = inst(S, glowG, new THREE.MeshBasicMaterial({ toneMapped: false }), n), halo = halos(S, list, 0.7, 2.6, '#ffc95c'), M = new THREE.Matrix4(), on = new THREE.Color('#ffcf5a'), off = new THREE.Color('#6a4a1c');
  const lid = (i, open) => { { const a = -(list[i][2] || 0) * Math.PI / 2; M.makeRotationY(a).multiply(new THREE.Matrix4().makeRotationX(open ? -1.9 : 0).setPosition(0, 0.52, -0.35)); M.elements[12] += list[i][0]; M.elements[14] += list[i][1]; } // 1.92 : le coffre s'ouvre vers la pièce
    L.setMatrixAt(i, M); K.setMatrixAt(i, M); K.setColorAt(i, open ? off : on); L.instanceMatrix.needsUpdate = K.instanceMatrix.needsUpdate = true; K.instanceColor.needsUpdate = true; halo(i, !open); };
  return list.map(([x, z, r], i) => { B.setMatrixAt(i, M.makeRotationY(-(r || 0) * Math.PI / 2).setPosition(x, 0, z)); lid(i, false); return { position: new THREE.Vector3(x, 0, z), userData: { open: false }, open() { this.userData.open = true; lid(i, true); } }; });
}
export function buildDispensers(S, list) {
  const n = list.length; if (!n) return []; const W = '#eef2f6', G = '#2f3b4a', T = '#1fae86';
  const body = mergeGeometries([bx(0.8, 1.7, 0.56, 0, 1.0, 0, W), bx(0.86, 0.18, 0.64, 0, 0.09, 0, G), bx(0.86, 0.16, 0.64, 0, 1.92, 0, T), bx(0.6, 0.3, 0.6, 0, 0.62, 0, G), bx(0.66, 0.05, 0.62, 0, 0.42, 0, T), bx(0.62, 0.62, 0.585, 0, 1.36, 0, '#d5e3ea')]);
  const cr = []; for (const z of [0.305, -0.305]) cr.push(new THREE.BoxGeometry(0.42, 0.13, 0.02).translate(0, 1.36, z), new THREE.BoxGeometry(0.13, 0.42, 0.02).translate(0, 1.36, z), new THREE.BoxGeometry(0.5, 0.03, 0.02).translate(0, 0.86, z));
  const B = inst(S, body, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.2 }), n), K = inst(S, mergeGeometries(cr), new THREE.MeshBasicMaterial({ toneMapped: false }), n), halo = halos(S, list, 1.4, 3, '#3dffa8'), M = new THREE.Matrix4(), on = new THREE.Color('#3dffa8'), off = new THREE.Color('#41525a');
  return list.map(([x, z], i) => { M.makeTranslation(x, 0, z); B.setMatrixAt(i, M); K.setMatrixAt(i, M); K.setColorAt(i, on); let was = -1; return { position: new THREE.Vector3(x, 0, z), userData: { cd: 0 }, state(cd) { this.userData.cd = cd; const st = !cd ? 0 : 1 + Math.floor(performance.now() / 400) % 2; if (st === was) return; was = st; K.setColorAt(i, st === 1 ? off : on); K.instanceColor.needsUpdate = true; halo(i, !cd); } }; });
}
// calques transparents identiques réunis en un seul dessin
export function mergePlanes(group) { const by = new Map(); for (const o of [...group.children]) { o.updateMatrix(); const g = o.geometry.clone().applyMatrix4(o.matrix); if (!by.has(o.material)) by.set(o.material, []); by.get(o.material).push(g); group.remove(o); } for (const [m, G] of by) group.add(new THREE.Mesh(mergeGeometries(G), m)); }
// ---------- dirigeable de départ du Battle Royale (l'avant est vers +Z) ----------
export function buildAirship() {
  const parts = [], V = '#6a45e0', V2 = '#8a68f4', G = '#f2b84a', W = '#f6f0e4', D = '#2c2350', R = z => { const u = (z + 9) / 18; return 3.25 * Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(u, 0.86))), 0.62); }, N = 26, S = 24, cy = 3.6;
  const pos = [], col = [], idx = [], c = [V, W, V2].map(x => new THREE.Color(x)), gold = new THREE.Color(G); // enveloppe à douze fuseaux
  for (let i = 0; i < N; i++) for (let j = 0; j < S; j++) { const z0 = -9 + 18 * i / N, z1 = -9 + 18 * (i + 1) / N, a0 = j / S * 6.2832, a1 = (j + 1) / S * 6.2832, k = pos.length / 3, q = i === 6 || i === 19 ? gold : c[(j >> 1) % 6 === 1 ? 1 : (j >> 1) % 2 ? 2 : 0]; for (const [z, a] of [[z0, a0], [z0, a1], [z1, a1], [z1, a0]]) { const r = i === 6 || i === 19 ? R(z) * 1.012 : R(z); pos.push(Math.cos(a) * r, cy + Math.sin(a) * r, z); col.push(q.r, q.g, q.b); } idx.push(k, k + 1, k + 2, k, k + 2, k + 3); }
  const hull = new THREE.BufferGeometry(); hull.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); hull.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); hull.setIndex(idx); hull.computeVertexNormals(); { const n = hull.attributes.normal, p = hull.attributes.position; for (let i = 0; i < n.count; i++) { const x = p.getX(i), y = p.getY(i) - cy, z = p.getZ(i), dr = (R(Math.min(8.9, z + 0.05)) - R(Math.max(-8.9, z - 0.05))) / 0.1, l = Math.hypot(x, y) || 1, m = Math.hypot(1, dr) || 1; n.setXYZ(i, x / l / m, y / l / m, -dr / m); } }
  const shape = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(3.4, 0), new THREE.Vector2(2.7, 2.6), new THREE.Vector2(0.4, 2.6)]); // empennage accroché à l'enveloppe
  for (let k = 0; k < 4; k++) { const f = new THREE.ExtrudeGeometry(shape, { depth: 0.2, bevelEnabled: false }).translate(0, 0, -0.1).rotateY(-Math.PI / 2).translate(0, 1.35, -8.9).rotateZ(k * Math.PI / 2).translate(0, cy, 0); f.deleteAttribute('uv'); parts.push(tint(f.index ? f.toNonIndexed() : f, k % 2 ? G : V)); }
  const B = (...a) => { const g = bx(...a); g.deleteAttribute('uv'); return g.toNonIndexed(); };
  parts.push(B(2.3, 1.2, 5.4, 0, -0.75, 0.4, W), B(2.5, 0.22, 5.8, 0, -1.4, 0.4, G), B(2.5, 0.2, 5.8, 0, -0.1, 0.4, D), B(1.5, 0.9, 0.9, 0, -0.75, 3.3, W)); for (const x of [-1, 1]) { for (const z of [-1.6, 0.4, 2.4]) parts.push(B(0.1, 0.9, 0.1, x * 0.9, 0.3, z, D)); parts.push(B(1.1, 0.14, 0.3, x * 1.7, -0.7, -1.6, D), B(0.7, 0.7, 1.5, x * 2.35, -0.7, -1.7, G), B(0.12, 2.1, 0.22, x * 2.35, -0.7, -2.55, D), B(2.1, 0.12, 0.22, x * 2.35, -0.7, -2.55, D)); }
  const g = new THREE.Group(), mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.05 }), lit = []; g.add(new THREE.Mesh(hull, mat), new THREE.Mesh(mergeGeometries(parts), mat));
  for (const x of [-1.17, 1.17]) for (let k = 0; k < 5; k++) lit.push(new THREE.BoxGeometry(0.04, 0.5, 0.66).translate(x, -0.62, -1.7 + k * 1.02)); lit.push(new THREE.BoxGeometry(1.1, 0.4, 0.04).translate(0, -0.62, 3.77)); g.add(new THREE.Mesh(mergeGeometries(lit), new THREE.MeshBasicMaterial({ color: '#ffe0a0', toneMapped: false })));
  const moon = new THREE.Shape(); moon.absarc(0, 0, 1.25, 0.9, 5.4, false); moon.absarc(0.62, 0.0, 0.98, 4.95, 1.33, true); for (const x of [-1, 1]) { const m = new THREE.Mesh(new THREE.ShapeGeometry(moon, 20), new THREE.MeshBasicMaterial({ color: '#ffe9b8', side: THREE.DoubleSide })); m.position.set(x * 3.3, cy, 0.3); m.rotation.y = x * Math.PI / 2; g.add(m); }
  return g;
}
