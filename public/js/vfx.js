// 1.94 : moteur d'effets. Tout est préparé au chargement (particules, zones, fumées, murs, grenades, lumières) :
// lancer une bombe ne crée plus d'objet, ne compile plus de programme graphique et ne change plus le nombre de lumières.
// Particules : deux nuages seulement (lumineux et mat), un appel de dessin chacun.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { groundHeight } from '/shared/physics.js';

const TAU = Math.PI * 2, R = Math.random, rr = (a, b) => a + R() * (b - a);
export const TILE = { glow: 0, puff: 1, flame: 2, star: 3, ring: 4, flake: 5, plus: 6, chunk: 7 };
let atlasTex = null, noiseTex = null;
function atlas() { // 4 × 2 dessins de 128 pixels
  if (atlasTex) return atlasTex; const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d'), at = (i, f) => { g.save(); g.beginPath(); g.rect((i % 4) * 128, (i >> 2) * 128, 128, 128); g.clip(); g.translate((i % 4) * 128 + 64, (i >> 2) * 128 + 64); f(); g.restore(); };
  const rad = (r, st, x = 0, y = 0) => { const q = g.createRadialGradient(x, y, 0, x, y, r); for (const [o, a] of st) q.addColorStop(o, a); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); }, W = a => `rgba(255,255,255,${a})`;
  at(0, () => rad(62, [[0, W(1)], [0.25, W(0.62)], [0.6, W(0.14)], [1, W(0)]]));
  let s = 7; const rn = () => (s = (s * 16807) % 2147483647) / 2147483647;
  at(1, () => { for (let k = 0; k < 26; k++) { const a = rn() * TAU, d = rn() * 30, v = 205 + Math.round(-Math.sin(a) * d * 1.1), r = 14 + rn() * 16; rad(r, [[0, `rgba(${v},${v},${v},.5)`], [0.65, `rgba(${v},${v},${v},.34)`], [1, `rgba(${v},${v},${v},0)`]], Math.cos(a) * d, Math.sin(a) * d); } });
  at(2, () => { const tongue = (x, h, w, a) => { g.fillStyle = W(a); g.beginPath(); g.moveTo(x - w, 50); g.bezierCurveTo(x - w * 1.25, 18, x - w * 0.2, 6, x + w * 0.1, 50 - h); g.bezierCurveTo(x + w * 0.35, 12, x + w * 1.2, 22, x + w, 50); g.quadraticCurveTo(x, 62, x - w, 50); g.fill(); };
    g.filter = 'blur(3px)'; tongue(-20, 62, 20, 0.45); tongue(20, 72, 20, 0.45); tongue(0, 104, 26, 0.55); g.filter = 'blur(2px)'; tongue(-10, 48, 13, 0.55); tongue(11, 54, 12, 0.55); tongue(0, 74, 15, 0.8); g.filter = 'none'; });
  at(3, () => { g.fillStyle = '#fff'; g.beginPath(); for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, q = k % 2 ? 7 : 56; g.lineTo(Math.cos(a) * q, Math.sin(a) * q); } g.fill(); rad(26, [[0, W(1)], [1, W(0)]]); });
  at(4, () => { g.strokeStyle = W(0.25); g.lineWidth = 16; g.beginPath(); g.arc(0, 0, 48, 0, TAU); g.stroke(); g.strokeStyle = W(1); g.lineWidth = 5; g.beginPath(); g.arc(0, 0, 48, 0, TAU); g.stroke(); });
  at(5, () => { g.strokeStyle = '#fff'; g.lineWidth = 7; g.lineCap = 'round'; for (let k = 0; k < 6; k++) { g.rotate(Math.PI / 3); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -50); g.moveTo(0, -30); g.lineTo(13, -43); g.moveTo(0, -30); g.lineTo(-13, -43); g.stroke(); } });
  at(6, () => { g.fillStyle = '#fff'; g.fillRect(-13, -46, 26, 92); g.fillRect(-46, -13, 92, 26); });
  at(7, () => { g.fillStyle = '#fff'; g.beginPath(); g.moveTo(-40, -28); g.lineTo(18, -44); g.lineTo(44, 6); g.lineTo(12, 42); g.lineTo(-34, 30); g.fill(); g.fillStyle = 'rgba(0,0,0,.28)'; g.beginPath(); g.moveTo(44, 6); g.lineTo(12, 42); g.lineTo(-34, 30); g.lineTo(2, 4); g.fill(); });
  atlasTex = new THREE.CanvasTexture(c); atlasTex.colorSpace = THREE.NoColorSpace; atlasTex.generateMipmaps = true; atlasTex.minFilter = THREE.LinearMipmapLinearFilter; return atlasTex;
}
function noise() { // bruit doux et raccordable, 128 × 128
  if (noiseTex) return noiseTex; const N = 128, d = new Uint8Array(N * N * 4), G = [4, 8, 16, 32].map(n => ({ n, v: Array.from({ length: n * n * 2 }, () => R()) }));
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) for (let c = 0; c < 2; c++) { let v = 0, w = 0.5; for (const { n, v: V } of G) { const u = x / N * n, q = y / N * n, i = Math.floor(u), j = Math.floor(q), f = u - i, h = q - j, a = f * f * (3 - 2 * f), b = h * h * (3 - 2 * h), at = (p, r) => V[((r % n) * n + p % n) * 2 + c]; v += w * ((at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b); w *= 0.5; } d[(y * N + x) * 4 + c] = v / 0.9375 * 255; d[(y * N + x) * 4 + 3] = 255; }
  noiseTex = new THREE.DataTexture(d, N, N); noiseTex.wrapS = noiseTex.wrapT = THREE.RepeatWrapping; noiseTex.magFilter = THREE.LinearFilter; noiseTex.minFilter = THREE.LinearMipmapLinearFilter; noiseTex.generateMipmaps = true; noiseTex.needsUpdate = true; return noiseTex;
}
export const vfxTextures = () => [atlas(), noise()];
const END = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}';

// ---------- nuage de particules ----------
class Cloud {
  constructor(S, cap, add, fog) {
    this.cap = cap; this.n = 0; this.add = add; const f = k => new Float32Array(cap * k);
    this.p = f(3); this.v = f(3); this.t = f(1); this.life = f(1); this.s0 = f(1); this.s1 = f(1); this.col = f(3); this.a = f(1); this.g = f(1); this.drag = f(1); this.rot = f(1); this.w = f(1); this.tile = new Uint8Array(cap); this.floor = f(1); this.dep = f(1); this.ord = new Uint16Array(cap);
    const g = this.geo = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    const at = (k, w) => { const a = new THREE.InstancedBufferAttribute(f(w), w); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a; }; this.iP = at('iP', 4); this.iC = at('iC', 4); this.iM = at('iM', 2); g.instanceCount = 0;
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { map: { value: atlas() }, fogC: { value: fog?.color || new THREE.Color() }, fogR: { value: new THREE.Vector2(fog?.near ?? 1e4, fog?.far ?? 2e4) } }, defines: add ? { ADD: 1 } : {},
      vertexShader: `attribute vec4 iP, iC; attribute vec2 iM; varying vec2 vU; varying vec4 vC; varying float vF; uniform vec2 fogR;
void main(){ vec4 mv = viewMatrix * vec4(iP.xyz, 1.0); float c = cos(iM.x), s = sin(iM.x); mv.xy += mat2(c, s, -s, c) * position.xy * iP.w; float z = -mv.z; vF = clamp((z - fogR.x) / (fogR.y - fogR.x), 0.0, 1.0); vC = iC; vC.a *= smoothstep(0.25, 1.3, z); vec2 q = position.xy + 0.5; vU = vec2((mod(iM.y, 4.0) + q.x) * 0.25, 1.0 - (floor(iM.y / 4.0) + 1.0 - q.y) * 0.5); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform sampler2D map; uniform vec3 fogC; varying vec2 vU; varying vec4 vC; varying float vF; void main(){ vec4 t = texture2D(map, vU); float a = t.a * vC.a; if (a < 0.004) discard; vec3 c = vC.rgb * t.rgb;
#ifdef ADD
 gl_FragColor = vec4(c * a * (1.0 - vF), 1.0);
#else
 gl_FragColor = vec4(mix(c, fogC, vF), a);
#endif` + END });
    if (add) { m.blending = THREE.CustomBlending; m.blendSrc = THREE.OneFactor; m.blendDst = THREE.OneFactor; m.blendEquation = THREE.AddEquation; }
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false; this.mesh.renderOrder = add ? 12 : 11; this.mesh.userData.noAO = true; S.add(this.mesh);
  }
  put(x, y, z, vx, vy, vz, life, s0, s1, c, a, tile, grav = 0, drag = 0, w = 0, floor = -1e3) {
    let i = this.n; if (i >= this.cap) i = Math.floor(R() * this.cap); else this.n++; const j = i * 3;
    this.p[j] = x; this.p[j + 1] = y; this.p[j + 2] = z; this.v[j] = vx; this.v[j + 1] = vy; this.v[j + 2] = vz; this.t[i] = 0; this.life[i] = life; this.s0[i] = s0; this.s1[i] = s1; this.col[j] = c.r; this.col[j + 1] = c.g; this.col[j + 2] = c.b; this.a[i] = a; this.g[i] = grav; this.drag[i] = drag; this.rot[i] = tile === 2 ? rr(-0.25, 0.25) : R() * TAU; this.w[i] = w; this.tile[i] = tile; this.floor[i] = floor;
  }
  kill(i) { const e = --this.n; if (i === e) return; for (const k of ['p', 'v', 'col']) { const A = this[k]; A[i * 3] = A[e * 3]; A[i * 3 + 1] = A[e * 3 + 1]; A[i * 3 + 2] = A[e * 3 + 2]; } for (const k of ['t', 'life', 's0', 's1', 'a', 'g', 'drag', 'rot', 'w', 'tile', 'floor']) this[k][i] = this[k][e]; }
  step(dt, cam) {
    const { p, v } = this;
    for (let i = 0; i < this.n; i++) { if ((this.t[i] += dt) >= this.life[i]) { this.kill(i--); continue; } const j = i * 3, d = this.drag[i] ? Math.exp(-this.drag[i] * dt) : 1; v[j] *= d; v[j + 1] = v[j + 1] * d - this.g[i] * dt; v[j + 2] *= d; p[j] += v[j] * dt; p[j + 1] += v[j + 1] * dt; p[j + 2] += v[j + 2] * dt; this.rot[i] += this.w[i] * dt; if (p[j + 1] < this.floor[i]) { p[j + 1] = this.floor[i]; v[j + 1] *= -0.35; v[j] *= 0.6; v[j + 2] *= 0.6; this.w[i] *= 0.5; } }
    const n = this.n; this.geo.instanceCount = n; this.mesh.visible = n > 0 || !this.warm; this.warm = true; if (!n) return;
    let O = null; if (!this.add && n > 1) { O = this.ord.subarray(0, n); const e = cam.matrixWorldInverse.elements; for (let i = 0; i < n; i++) { O[i] = i; const j = i * 3; this.dep[i] = e[2] * p[j] + e[6] * p[j + 1] + e[10] * p[j + 2]; } O.sort((a, b) => this.dep[a] - this.dep[b]); } // du plus loin au plus près
    const A = this.iP.array, C = this.iC.array, M = this.iM.array;
    for (let q = 0; q < n; q++) { const i = O ? O[q] : q, j = i * 3, k = this.t[i] / this.life[i], o = q * 4, e = 1 - (1 - k) * (1 - k); A[o] = p[j]; A[o + 1] = p[j + 1]; A[o + 2] = p[j + 2]; A[o + 3] = this.s0[i] + (this.s1[i] - this.s0[i]) * e; C[o] = this.col[j]; C[o + 1] = this.col[j + 1]; C[o + 2] = this.col[j + 2]; C[o + 3] = this.a[i] * Math.min(1, k * 9) * (k < 0.35 ? 1 : 1 - (k - 0.35) / 0.65); M[q * 2] = this.rot[i]; M[q * 2 + 1] = this.tile[i]; }
    for (const [a, w] of [[this.iP, 4], [this.iC, 4], [this.iM, 2]]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * w); a.needsUpdate = true; }
  }
}

// ---------- modèles des grenades (couleurs par sommet, une seule matière) ----------
const paint = (g, hex) => { if (g.index) g = g.toNonIndexed(); const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g; };
const cyl = (r0, r1, h, y, c, s = 10) => paint(new THREE.CylinderGeometry(r0, r1, h, s).translate(0, y, 0), c), ball = (r, y, c, sy = 1) => paint(new THREE.SphereGeometry(r, 12, 8).scale(1, sy, 1).translate(0, y, 0), c), bx = (x, y, z, px, py, pz, c) => paint(new THREE.BoxGeometry(x, y, z).translate(px, py, pz), c);
const NADES = {
  frag: () => [ball(0.1, 0, '#4d6b3a', 1.15), cyl(0.101, 0.101, 0.018, 0.02, '#2c3d24', 12), cyl(0.085, 0.085, 0.018, -0.06, '#2c3d24', 12), cyl(0.04, 0.05, 0.06, 0.13, '#c8a24a'), bx(0.025, 0.13, 0.03, 0.065, 0.09, 0, '#d9dde2'), paint(new THREE.TorusGeometry(0.035, 0.007, 5, 12).translate(-0.06, 0.14, 0), '#ffd84a')],
  smoke: () => [cyl(0.075, 0.075, 0.24, 0, '#5b6478', 12), cyl(0.078, 0.078, 0.05, 0.03, '#c9d0ff', 12), cyl(0.05, 0.075, 0.03, 0.135, '#2c3140'), cyl(0.02, 0.02, 0.05, 0.17, '#d9dde2'), bx(0.02, 0.16, 0.03, 0.075, 0.1, 0, '#2c3140')],
  flash: () => [cyl(0.065, 0.065, 0.22, 0, '#eef2f7', 8), cyl(0.07, 0.07, 0.02, 0.07, '#39424f', 8), cyl(0.07, 0.07, 0.02, -0.07, '#39424f', 8), cyl(0.068, 0.068, 0.04, 0, '#ffe14d', 8), cyl(0.03, 0.045, 0.05, 0.135, '#39424f')],
  cryo: () => [paint(new THREE.IcosahedronGeometry(0.09, 0), '#b8f2ff'), paint(new THREE.TorusGeometry(0.1, 0.014, 6, 16).rotateX(Math.PI / 2), '#3a5a78'), paint(new THREE.TorusGeometry(0.1, 0.014, 6, 16), '#3a5a78'), cyl(0.03, 0.03, 0.04, 0.12, '#eef2f7')],
  molotov: () => [cyl(0.065, 0.07, 0.16, -0.03, '#d9581f', 10), cyl(0.028, 0.062, 0.06, 0.08, '#c9702e', 10), cyl(0.026, 0.026, 0.07, 0.14, '#8a3d18'), bx(0.035, 0.07, 0.035, 0, 0.19, 0, '#fff1c8'), cyl(0.071, 0.071, 0.04, -0.02, '#fff1c8', 10)],
};
const COL = { frag: '#ffb070', smoke: '#cdd6ff', flash: '#fff6c8', cryo: '#9ee7ff', molotov: '#ff8a2a' };
// mur de glace : prismes serrés, hauteurs irrégulières (boîte unité : x de −0,5 à 0,5, y de 0 à 1)
function iceGeo() {
  const G = []; let s = 11; const rn = () => (s = (s * 16807) % 2147483647) / 2147483647, N = 9;
  for (let r = 0; r < 2; r++) for (let k = 0; k < N; k++) { const h = 0.86 + rn() * 0.16 - r * 0.06, w = 1 / N, g = new THREE.CylinderGeometry(0.34, 0.62, 1, 6, 1).toNonIndexed(), p = g.attributes.position; g.rotateY(rn() * 1.2); for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i) + 0.5, z = p.getZ(i); if (y > 0.9) { y = h + x * 0.14; } p.setXYZ(i, (k + 0.5 + (r ? 0.5 : 0)) * w - 0.5 + x * w * 1.15 + (y - 0.5) * (rn() < 2 ? 0.01 : 0), y, (r ? 0.2 : -0.18) + z * 0.52); } g.computeVertexNormals(); const c = new THREE.Color().setHSL(0.53 + rn() * 0.03, 0.75, 0.72 + rn() * 0.14), n = p.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const nx = g.attributes.normal, q = 0.5 + p.getY(i) * 0.4 + nx.getX(i) * 0.2 + (Math.abs(nx.getZ(i)) > 0.8 ? 0.12 : 0) + ((k * 7 + r * 3) % 5) * 0.035; a[i * 3] = c.r * q; a[i * 3 + 1] = c.g * q; a[i * 3 + 2] = c.b * Math.min(1, q + 0.12); } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); G.push(g); }
  return mergeGeometries(G);
}

// zones au sol, ondes et brûlures : un disque, un programme, un genre par nombre
const Z = { fire: 0, shock: 1, frost: 2, wave: 3, scorch: 4, trap: 5 };
const ZONE_FS = `uniform float t, k, kind, seed; uniform vec3 c1, c2, fogC; uniform sampler2D nz; varying vec2 vP; varying float vF, vR;
void main(){ float r = length(vP); if (r > 1.0) discard; vec2 w = vP * vR; float a = 0.0; vec3 c = c1; float n = texture2D(nz, w * 0.11 + seed).r, ed = smoothstep(1.0, 0.985, r);
 if (kind < 0.5) { float m = texture2D(nz, w * 0.16 + vec2(t * 0.05, -t * 0.09) + seed).g, h = smoothstep(0.34, 0.72, n * 0.55 + m * 0.65 - r * r * 0.22); c = mix(vec3(0.05, 0.018, 0.01), c1, h); c = mix(c, c2, smoothstep(0.6, 1.0, h)); a = max(0.72 * smoothstep(1.0, 0.86, r + (n - 0.5) * 0.12), 0.0) * (0.55 + 0.45 * h); }
 else if (kind < 1.5) { float m = texture2D(nz, w * 0.09 + vec2(-t * 0.21, t * 0.17)).g, arc = pow(1.0 - abs(n + m - 1.0), 26.0) + pow(1.0 - abs(texture2D(nz, w * 0.17 - vec2(t * 0.3, t * 0.12)).r - 0.5) * 1.6, 22.0) * 0.8; c = mix(c1 * 0.35, c2, clamp(arc, 0.0, 1.0)); a = 0.3 + 0.7 * clamp(arc, 0.0, 1.0); }
 else if (kind < 2.5) { float m = texture2D(nz, w * 0.31 + seed).g, cr = pow(1.0 - abs(n - 0.5) * 2.0, 14.0) + 0.7 * pow(1.0 - abs(m - 0.5) * 2.0, 12.0); c = mix(c1, c2, clamp(cr + 0.25 * m, 0.0, 1.0)); a = 0.5 + 0.35 * clamp(cr, 0.0, 1.0); a *= smoothstep(1.0, 0.9, r + (m - 0.5) * 0.1); }
 else if (kind < 3.5) { float q = 1.0 - pow(1.0 - t, 2.2), d = r - q * 0.97; a = (smoothstep(-0.2, 0.0, d) * smoothstep(0.02, 0.0, d) * 0.9 + 0.12 * step(d, 0.0)) * (1.0 - t); c = mix(c1, c2, smoothstep(-0.05, 0.0, d)); }
 else if (kind < 4.5) { a = 0.8 * smoothstep(1.0, 0.12, r + (n - 0.5) * 0.7); c = c1; ed = 1.0; }
 else { float s = abs(fract(atan(vP.y, vP.x) * 0.9549 + t * 0.25) - 0.5); a = smoothstep(0.86, 0.9, r) * smoothstep(1.0, 0.96, r) * smoothstep(0.1, 0.14, s) + 0.16 * (0.6 + 0.4 * sin(t * 4.0)) * (1.0 - r); }
 if (kind < 2.5) { float rg = smoothstep(0.955, 0.97, r) * ed; c = mix(c, c2, rg); a = max(a * ed, rg * 0.85); }
 gl_FragColor = vec4(mix(c, fogC, vF), a * k * ed);` + END;
const ZONE_VS = `uniform float rad; uniform vec2 fogR; varying vec2 vP; varying float vF, vR; void main(){ vP = position.xy * 2.0; vR = rad; vec4 mv = modelViewMatrix * vec4(position, 1.0); vF = clamp((-mv.z - fogR.x) / (fogR.y - fogR.x), 0.0, 1.0); gl_Position = projectionMatrix * mv; }`;
// fumée : une sphère bosselée qui tourbillonne, ombrée façon dessin
const SMOKE_VS = `uniform float t, seed; uniform vec2 fogR; varying vec3 vN, vV, vO; varying float vF; void main(){ vec3 n = normalize(position); vO = n; float b = sin(n.x * 5.0 + seed + t * 0.5) * sin(n.y * 4.0 - t * 0.35 + seed) * sin(n.z * 5.0 + t * 0.42) * 0.075 + sin(n.x * 9.0 - t * 0.6) * sin(n.z * 8.0 + seed) * 0.03; vec4 w = modelMatrix * vec4(n * (0.93 + b), 1.0), mv = viewMatrix * w; vN = normalize(mat3(modelMatrix) * n); vV = cameraPosition - w.xyz; vF = clamp((-mv.z - fogR.x) / (fogR.y - fogR.x), 0.0, 1.0); gl_Position = projectionMatrix * mv; }`;
const SMOKE_FS = `uniform float t, k, seed, inside; uniform vec3 hi, lo, sun, fogC; uniform sampler2D nz; varying vec3 vN, vV, vO; varying float vF;
void main(){ if (gl_FrontFacing == (inside > 0.5)) discard; vec2 u = vec2(atan(vO.z, vO.x) * 0.3183, vO.y * 0.5); float n = texture2D(nz, u * vec2(1.0, 1.0) + vec2(t * 0.018 + seed, -t * 0.03)).r, m = texture2D(nz, u * vec2(2.0, 2.0) - vec2(t * 0.03, t * 0.02 - seed)).g; float d = dot(normalize(vN + (n - 0.5) * 1.1), sun) * 0.5 + 0.5 + (m - 0.5) * 0.35, l = smoothstep(0.28, 0.4, d) * 0.5 + smoothstep(0.55, 0.68, d) * 0.5; vec3 c = mix(lo, hi, l); float a = inside > 0.5 ? 1.0 : smoothstep(0.02, 0.3, dot(normalize(vN), normalize(vV)) + (n - 0.5) * 0.2); if (inside > 0.5) c = mix(lo, hi, 0.45 + (n - 0.5) * 0.5);
 gl_FragColor = vec4(mix(c, fogC, vF * 0.85), a * k);` + END;

export class Vfx {
  constructor(game, tier) {
    this.g = game; this.tier = tier; const S = this.S = game.scene, fog = S.fog, F = { fogC: { value: fog?.color || new THREE.Color() }, fogR: { value: new THREE.Vector2(fog?.near ?? 1e4, fog?.far ?? 2e4) } };
    this.k = [0.4, 0.75, 1][tier]; this.t = 0; this.cols = new Map(); this.hot = [];
    this.add = new Cloud(S, [170, 440, 900][tier], true, fog); this.mat = new Cloud(S, [110, 260, 460][tier], false, fog);
    // zones, ondes, brûlures, pièges
    const pg = new THREE.PlaneGeometry(1, 1), hide = m => { m.visible = false; m.userData.noAO = true; S.add(m); return m; };
    const zone = () => { const m = hide(new THREE.Mesh(pg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, uniforms: { ...F, t: { value: 0 }, k: { value: 0 }, kind: { value: 0 }, seed: { value: 0 }, rad: { value: 1 }, nz: { value: noise() }, c1: { value: new THREE.Color() }, c2: { value: new THREE.Color() } }, vertexShader: ZONE_VS, fragmentShader: ZONE_FS }))); m.rotation.x = -Math.PI / 2; m.renderOrder = 8; return m; };
    this.zones = Array.from({ length: 8 }, zone); this.waves = Array.from({ length: 8 }, zone); this.scorch = Array.from({ length: tier ? 6 : 3 }, zone); this.trapZ = Array.from({ length: 6 }, zone); this.wi = this.si = 0;
    // fumées
    const sg = new THREE.SphereGeometry(1, tier ? 36 : 22, tier ? 24 : 14); sg.deleteAttribute('uv'); sg.deleteAttribute('normal');
    this.smokes = Array.from({ length: 9 }, () => { const m = hide(new THREE.Mesh(sg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, uniforms: { ...F, t: { value: 0 }, k: { value: 0 }, seed: { value: R() * 9 }, inside: { value: 0 }, nz: { value: noise() }, sun: { value: game.sunDir }, hi: { value: this.c('#e9edfb') }, lo: { value: this.c('#8b94b8') } }, vertexShader: SMOKE_VS, fragmentShader: SMOKE_FS }))); m.renderOrder = 10; return m; });
    // murs de glace
    const ig = iceGeo(); this.walls = Array.from({ length: 4 }, () => { const m = hide(new THREE.Mesh(ig, new THREE.MeshStandardMaterial({ vertexColors: true, emissive: '#2bb8ff', emissiveIntensity: 0.22, transparent: true, opacity: 0.93, roughness: 0.16, metalness: 0.05 }))); m.castShadow = tier > 0; m.receiveShadow = false; return m; });
    // grenades en vol
    const nm = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.15, emissive: '#ffffff', emissiveIntensity: 0.06 }); this.nadeG = {}; this.nades = {};
    for (const k in NADES) { const g = this.nadeG[k] = mergeGeometries(NADES[k]()); g.scale(1.25, 1.25, 1.25); this.nades[k] = [0, 1, 2].map(() => { const m = hide(new THREE.Mesh(g, nm)); m.userData.kind = k; return m; }); }
    // piège : petit disque mécanique
    const tg = mergeGeometries([cyl(0.36, 0.44, 0.07, 0.035, '#2a2f3c', 8), cyl(0.2, 0.24, 0.05, 0.09, '#ffd166', 8), ...[0, 1, 2, 3].map(i => paint(new THREE.BoxGeometry(0.09, 0.1, 0.22).translate(0, 0.06, 0.4).rotateY(i * Math.PI / 2), '#454c60'))]); this.traps = [0, 1, 2, 3, 4, 5].map(() => hide(new THREE.Mesh(tg, nm)));
    // traces de balles et impacts de balles
    const bg = new THREE.BoxGeometry(0.018, 0.018, 1); this.tr = Array.from({ length: 36 }, () => { const m = hide(new THREE.Mesh(bg, new THREE.MeshBasicMaterial({ color: '#fff2c0', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }))); m.userData.t = 0; return m; }); this.ti = 0;
    this.busy = false;
  }
  c(h) { let v = this.cols.get(h); if (!v) this.cols.set(h, v = new THREE.Color(h)); return v; }
  free(pool) { return pool.find(m => !m.userData.on) || pool.reduce((a, b) => ((a.userData.on || 0) < (b.userData.on || 0) ? a : b)); }
  floor(p) { try { return groundHeight(p[0], p[2], (p[1] || 0) + 0.4, this.g.map.boxes); } catch { return 0; } }

  // ---------- particules simples ----------
  glow(p, color, size = 0.5, life = 0.25) { this.add.put(p[0], p[1], p[2], 0, 0, 0, life * 1.15, size * 1.1, size * 1.5, this.c(color), 0.95, TILE.glow); }
  // n particules lancées depuis un point ; o : { speed, up, size, grav, life, colors, tile, add, spread, drag }
  burst(p, n, o = {}) {
    n = Math.max(1, Math.round(n * this.k)); const C = o.add === false ? this.mat : this.add, fl = o.grav > 0 ? this.floor(p) + 0.03 : -1e3, cs = o.colors || [o.color || '#ffffff'];
    for (let i = 0; i < n; i++) { const a = R() * TAU, u = rr(-1, 1), q = Math.sqrt(1 - u * u), dx = Math.cos(a) * q, dy = u, dz = Math.sin(a) * q, s = (o.speed ?? 4) * rr(0.35, 1.1), sp = o.spread ?? 0.2, z = (o.size ?? 0.1) * rr(0.6, 1.4), sg = o.suck ? -1 : 1; C.put(p[0] + dx * sp, p[1] + dy * sp, p[2] + dz * sp, dx * s * sg, dy * s * sg + (o.up || 0) * rr(0.5, 1.2), dz * s * sg, (o.life ?? 0.7) * rr(0.6, 1.2), z, z * (o.grow ?? 0.3), this.c(cs[i % cs.length]), o.a ?? 1, TILE[o.tile || 'glow'], o.grav ?? 0, o.drag ?? 0, rr(-6, 6), fl); }
  }
  wave(p, color = '#ffffff', size = 6, life = 0.55, c2 = '#ffffff') { const m = this.waves[this.wi++ % this.waves.length], u = m.material.uniforms; m.visible = true; m.position.set(p[0], this.floor(p) + 0.07, p[2]); m.scale.setScalar(size * 2); u.rad.value = size; u.kind.value = Z.wave; u.c1.value.set(color); u.c2.value.set(c2); u.k.value = 1; u.t.value = 0; m.userData = { noAO: true, on: 1, life }; }
  burn(p, r) { const m = this.scorch[this.si++ % this.scorch.length], u = m.material.uniforms; m.visible = true; m.position.set(p[0], this.floor(p) + 0.03, p[2]); m.scale.setScalar(r * 2); u.rad.value = r; u.kind.value = Z.scorch; u.c1.value.set('#120c0a'); u.seed.value = R(); u.k.value = 1; m.userData = { noAO: true, on: 1, age: 0 }; }
  light(p, color, power, life) { this.hot.push({ p, c: this.c(color), i: power, t: life, life }); if (this.hot.length > 4) this.hot.shift(); }
  tracer(a, b, color = '#fff2c0') { const l = a.distanceTo(b); if (l < 0.5) return; const m = this.tr[this.ti++ % this.tr.length]; m.visible = true; m.scale.set(1, 1, l); m.position.copy(a).lerp(b, 0.5); m.lookAt(b); m.material.color.copy(this.c(color)); m.userData.t = 0.08; }

  // ---------- explosions ----------
  explosion(p, big = 1) {
    const k = big; p = [p[0], p[1] + 0.5 * k, p[2]]; this.glow(p, '#fff4d0', 5 * k, 0.12); this.glow(p, '#ff8a30', 6 * k, 0.28);
    this.burst(p, 16, { colors: ['#ffd27a', '#ff8a2a', '#ff5a1f'], speed: 7.5 * k, size: 1.4 * k, grow: 1.8, life: 0.45, tile: 'puff', drag: 5, up: 1.8, a: 0.5, spread: 0.5 });
    this.burst(p, 14, { add: false, colors: ['#4a4340', '#6d6460', '#8a807a'], speed: 3.6 * k, size: 1.5 * k, grow: 2.3, life: 1.5, tile: 'puff', drag: 2.6, up: 1.6, a: 0.75 });
    this.burst(p, 34, { colors: ['#fff0b0', '#ffb84a', '#ff7a2a'], speed: 13 * k, size: 0.13, grow: 0.2, life: 0.7, tile: 'star', grav: 13, up: 3 });
    this.burst(p, 16, { add: false, colors: ['#3a332e', '#5c5048', '#7d6f62'], speed: 8 * k, size: 0.2, grow: 0.9, life: 1.1, tile: 'chunk', grav: 16, up: 4 });
    this.wave(p, '#ff8a3c', 7 * k, 0.5, '#fff2d0'); this.burn(p, 2.1 * k); this.light([p[0], p[1] + 1, p[2]], '#ff9a4a', 90 * k, 0.45);
  }
  flashbang(p) { this.glow(p, '#ffffff', 7, 0.18); this.glow(p, '#dfe9ff', 4, 0.4); this.burst(p, 30, { colors: ['#ffffff', '#fff6c8', '#cfe0ff'], speed: 11, size: 0.2, grow: 0.2, life: 0.4, tile: 'star', drag: 3 }); this.burst(p, 7, { add: false, colors: ['#ffffff', '#dfe4ee'], speed: 2, size: 0.8, grow: 2, life: 0.8, tile: 'puff', drag: 2, a: 0.5 }); this.wave(p, '#ffffff', 5, 0.35); this.light(p, '#ffffff', 110, 0.3); }
  deploy(kind, p) { const q = [p[0], p[1] + 0.3, p[2]]; if (kind === 'fire') { this.burst(q, 22, { colors: ['#ffd27a', '#ff8a2a', '#ff5a1f'], speed: 5, size: 0.7, grow: 1.3, life: 0.45, tile: 'flame', up: 3, drag: 3 }); this.burst(q, 14, { add: false, colors: ['#bfe3c8', '#8fb89a'], speed: 5, size: 0.09, grow: 1, life: 0.8, tile: 'chunk', grav: 14, up: 2.5 }); this.light(q, '#ff8a3c', 40, 0.4); } else if (kind === 'shock') { this.burst(q, 26, { colors: ['#e8fbff', '#3fd0ff'], speed: 8, size: 0.22, grow: 0.2, life: 0.45, tile: 'star', up: 2, drag: 2 }); this.wave(p, '#3fd0ff', 5, 0.4); this.light(q, '#3fd0ff', 45, 0.4); } else { this.burst(q, 24, { colors: ['#ffffff', '#9ee7ff'], speed: 6, size: 0.26, grow: 0.7, life: 0.8, tile: 'flake', up: 2.5, drag: 2.4 }); this.burst(q, 8, { add: false, colors: ['#e4f7ff'], speed: 3, size: 1.1, grow: 2, life: 0.9, tile: 'puff', drag: 2, a: 0.5 }); } }

  // ---------- zones au sol ----------
  zoneOn(f) {
    const m = this.free(this.zones), kd = f.k === 'shock' ? 'shock' : f.k === 'frost' ? 'frost' : 'fire', u = m.material.uniforms, [a, b] = { fire: ['#ff5a14', '#ffd873'], shock: ['#1f8fe8', '#dffaff'], frost: ['#7fd0f2', '#ffffff'] }[kd];
    m.position.set(f.p[0], f.p[1] + 0.045, f.p[2]); m.scale.setScalar(0.2); u.kind.value = Z[kd]; u.rad.value = f.r; u.c1.value.set(a); u.c2.value.set(b); u.seed.value = R(); u.k.value = 0; m.visible = true;
    m.userData = { noAO: true, on: this.t + 1e-3, kind: kd, r: f.r, born: this.t, acc: 0, remain: f.u ?? 9 }; this.deploy(kd, f.p); return m;
  }
  zoneOff(m) { m.userData.on = 0; m.visible = false; }
  stepZone(m, dt) {
    const d = m.userData, u = m.material.uniforms, age = this.t - d.born, g = Math.min(1, age * 3.2), out = Math.min(1, Math.max(0, d.remain) / 0.6); d.remain -= dt; m.scale.setScalar(d.r * 2 * (1 - (1 - g) ** 3)); u.t.value = this.t; u.k.value = Math.min(1, age * 5) * out;
    const cp = this.g.camera.position, far = Math.hypot(cp.x - m.position.x, cp.z - m.position.z), q = this.k * out * (far > 45 ? 0.35 : 1), A = d.r * d.r; d.acc += dt * q * (d.kind === 'fire' ? 7 * A : d.kind === 'shock' ? 0.55 * A : 0.75 * A); const { x, y, z } = m.position; let n = Math.min(10, Math.floor(d.acc)); d.acc -= Math.floor(d.acc);
    while (n-- > 0) { const a = R() * TAU, r = Math.sqrt(R()) * d.r * g * 0.95, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
      if (d.kind === 'fire') { const e = 1 - r / d.r * 0.45; if (R() < 0.8) (R() < 0.45 ? this.mat : this.add).put(px, y + 0.35 * e, pz, rr(-0.2, 0.2), rr(1.1, 2.2) * e, rr(-0.2, 0.2), rr(0.4, 0.75), rr(1.1, 1.7) * e, 0.35, this.c(R() < 0.45 ? '#ffa030' : '#ff5a14'), 0.62, TILE.flame, 0, 0, rr(-0.6, 0.6)); else if (R() < 0.55) this.add.put(px, y + 0.3, pz, rr(-0.5, 0.5), rr(1.6, 3.2), rr(-0.5, 0.5), rr(0.8, 1.4), 0.09, 0.02, this.c('#ffcf7a'), 1, TILE.glow, -0.4); else this.mat.put(px, y + 1.2, pz, rr(-0.2, 0.2), rr(1, 1.7), rr(-0.2, 0.2), rr(1, 1.7), 0.6, 1.7, this.c('#3b3431'), 0.32, TILE.puff, 0, 0, rr(-0.7, 0.7)); }
      else if (d.kind === 'shock') { const h = R(); if (h < 0.55) this.add.put(px, y + rr(0.1, 1.2), pz, 0, 0, 0, rr(0.08, 0.18), rr(0.4, 1), 0.2, this.c(R() < 0.5 ? '#bff2ff' : '#3fb8ff'), 1, TILE.star); else this.add.put(px, y + 0.1, pz, 0, rr(1.5, 3.5), 0, rr(0.3, 0.7), 0.1, 0.03, this.c('#8fe6ff'), 1, TILE.glow); }
      else if (R() < 0.7) this.add.put(px, y + rr(1.6, 3), pz, rr(-0.5, 0.5), rr(-1.4, -0.7), rr(-0.5, 0.5), rr(1, 1.7), rr(0.1, 0.2), 0.1, this.c('#dff6ff'), 0.9, TILE.flake, 0, 0, rr(-2, 2)); else this.mat.put(px, y + 0.35, pz, rr(-0.4, 0.4), 0.15, rr(-0.4, 0.4), rr(1.2, 2), 1, 2, this.c('#e6f6ff'), 0.26, TILE.puff, 0, 0, rr(-0.4, 0.4)); }
    if (out > 0.1 && d.kind !== 'frost') this.zoneLight = { p: [x, y + 1, z], c: this.c(d.kind === 'shock' ? '#3fd0ff' : '#ff7a2a'), i: (20 + Math.sin(this.t * 17) * 4 + Math.sin(this.t * 29) * 3) * out };
  }

  // ---------- fumées ----------
  smokeOn(sm) { const m = this.free(this.smokes); m.visible = true; m.position.set(sm.p[0], sm.p[1], sm.p[2]); m.scale.setScalar(0.3); m.material.uniforms.seed.value = R() * 9; m.userData = { noAO: true, on: this.t + 1e-3, r: sm.r, born: this.t, p: sm.p, remain: sm.u, acc: 0 }; this.burst(sm.p, 12, { add: false, colors: ['#e9edfb', '#c3cae6'], speed: 5, size: 1.4, grow: 2, life: 0.8, tile: 'puff', drag: 3, a: 0.7 }); return m; }
  smokeOff(m) { m.userData.on = 0; m.visible = false; }
  stepSmoke(m, dt) {
    const d = m.userData, u = m.material.uniforms, age = this.t - d.born, g = 1 - (1 - Math.min(1, age * 2)) ** 3, out = d.remain < 1 ? Math.max(0, d.remain) : 1, cp = this.g.camera.position; d.remain -= dt; m.scale.setScalar(d.r * (0.25 + 0.75 * g) * (1 + (1 - out) * 0.12)); u.t.value = this.t; u.k.value = Math.min(1, age * 4) * out; u.inside.value = cp.distanceTo(m.position) < d.r * 0.97 ? 1 : 0;
    d.acc += dt * 9 * this.k * out; while (d.acc > 1) { d.acc--; const a = R() * TAU, q = rr(0.75, 0.98) * d.r, h = rr(-0.35, 0.8), c = Math.sqrt(1 - h * h); this.mat.put(d.p[0] + Math.cos(a) * q * c, d.p[1] + h * q, d.p[2] + Math.sin(a) * q * c, -Math.sin(a) * 0.5, 0.12, Math.cos(a) * 0.5, rr(1.4, 2.4), d.r * 0.3, d.r * 0.55, this.c(h > 0.1 ? '#e9edfb' : '#aab2d2'), 0.55, TILE.puff, 0, 0, rr(-0.5, 0.5)); }
  }

  // ---------- murs de glace ----------
  wallOn(w) { const m = this.free(this.walls), sx = w.max[0] - w.min[0], sy = w.max[1] - w.min[1], sz = w.max[2] - w.min[2], x = sx >= sz; m.visible = true; m.rotation.y = x ? 0 : Math.PI / 2; m.position.set((w.min[0] + w.max[0]) / 2, w.min[1], (w.min[2] + w.max[2]) / 2); m.scale.set(Math.max(sx, sz), sy * 0.02, Math.min(sx, sz)); m.userData = { noAO: true, on: this.t + 1e-3, box: { min: w.min, max: w.max }, h: sy, k: 0, hp0: w.hp || 400, hp: w.hp || 400, x, len: Math.max(sx, sz) }; for (let i = 0; i < 5; i++) { const q = (i / 4 - 0.5) * m.userData.len; this.burst([m.position.x + (x ? q : 0), w.min[1] + 0.3, m.position.z + (x ? 0 : q)], 5, { colors: ['#ffffff', '#9ee7ff'], speed: 2.6, size: 0.24, grow: 0.7, life: 0.8, tile: 'flake', up: 3, drag: 1.5 }); } return m; }
  wallOff(m) { const d = m.userData; d.on = 0; m.visible = false; for (let i = 0; i < 6; i++) { const q = (i / 5 - 0.5) * d.len, p = [m.position.x + (d.x ? q : 0), d.box.min[1] + d.h * 0.45, m.position.z + (d.x ? 0 : q)]; this.burst(p, 9, { add: false, colors: ['#d8f8ff', '#9be4fb', '#ffffff'], speed: 4, size: 0.34, grow: 0.8, life: 1, tile: 'chunk', grav: 13, up: 2, spread: 0.8 }); } this.burst([m.position.x, d.box.min[1] + 1, m.position.z], 8, { add: false, colors: ['#e6f6ff'], speed: 3, size: 1.2, grow: 2, life: 0.9, tile: 'puff', drag: 2, a: 0.5 }); }

  // ---------- grenades ----------
  nadeOn(kind) { const k = NADES[kind] ? kind : 'frag', P = this.nades[k]; let m = P.find(x => !x.userData.on); if (!m) { m = new THREE.Mesh(P[0].geometry, P[0].material); m.userData.noAO = true; this.S.add(m); P.push(m); } m.visible = true; m.userData = { noAO: true, on: 1, kind: k, spin: rr(6, 11), tr: 0, col: COL[k] }; m.rotation.set(R() * 3, R() * 3, 0); return m; }
  nadeOff(m) { m.userData.on = 0; m.visible = false; }
  nadeStep(m, dt, moving) { const d = m.userData; if (moving) { m.rotation.x += d.spin * dt; m.rotation.z += d.spin * 0.6 * dt; } if ((d.tr -= dt) <= 0) { d.tr = this.tier ? 0.025 : 0.05; const p = m.position, c = this.c(d.col); if (moving) this.add.put(p.x, p.y, p.z, 0, 0.1, 0, 0.38, 0.2, 0.05, c, 0.75, TILE.glow); if (d.kind === 'molotov') this.add.put(p.x, p.y + 0.2, p.z, rr(-0.2, 0.2), 1, rr(-0.2, 0.2), 0.3, 0.3, 0.1, this.c('#ff9a3c'), 0.9, TILE.flame); else if (d.kind === 'smoke') this.mat.put(p.x, p.y + 0.1, p.z, 0, 0.5, 0, 0.8, 0.15, 0.55, this.c('#dfe4f5'), 0.45, TILE.puff); else if (d.kind === 'cryo' && R() < 0.6) this.add.put(p.x, p.y, p.z, rr(-0.4, 0.4), 0.3, rr(-0.4, 0.4), 0.6, 0.13, 0.05, this.c('#dff6ff'), 0.9, TILE.flake); else if (d.kind === 'frag' && !moving) { d.bl = (d.bl || 0) + 1; if (d.bl % 6 === 0) this.glow([p.x, p.y + 0.15, p.z], '#ff3b2a', 0.5, 0.12); } } }

  // ---------- pièges ----------
  trapOn(p) { const i = this.traps.findIndex(m => !m.userData.on), k = i < 0 ? 0 : i, m = this.traps[k], z = this.trapZ[k], y = this.floor(p), u = z.material.uniforms; m.visible = z.visible = true; m.position.set(p[0], y, p[2]); m.userData = { noAO: true, on: 1, z }; z.position.set(p[0], y + 0.05, p[2]); z.scale.setScalar(3.2); u.rad.value = 1.6; u.kind.value = Z.trap; u.c1.value.set('#ffd166'); u.k.value = 0.9; this.burst([p[0], y + 0.2, p[2]], 8, { colors: ['#ffd166'], speed: 2, size: 0.12, life: 0.4, tile: 'star', up: 1 }); return m; }
  trapOff(m, hit) { if (!m?.userData.on) return; m.userData.on = 0; m.visible = m.userData.z.visible = false; if (hit) { const p = m.position.toArray(); p[1] += 0.3; this.burst(p, 26, { colors: ['#ffd166', '#fff3c8'], speed: 7, size: 0.2, grow: 0.3, life: 0.5, tile: 'star', up: 3, drag: 2 }); this.wave(p, '#ffd166', 3, 0.4); this.light(p, '#ffd166', 30, 0.3); } }

  // ---------- pouvoirs sans projectile : une signature visuelle chacun ----------
  power(type, p) {
    const q = [p[0], (p[1] || 0) + 1, p[2]], b = (n, o) => this.burst(q, n, o), col = (n, cs, tile = 'glow', h = 2.2, z = 0.16) => { n = Math.round(n * this.k); for (let i = 0; i < n; i++) { const a = R() * TAU, r = rr(0.35, 0.75); this.add.put(p[0] + Math.cos(a) * r, (p[1] || 0) + R() * 0.7, p[2] + Math.sin(a) * r, -Math.sin(a) * 1.2, rr(0.8, 1.2) * h, Math.cos(a) * 1.2, rr(0.6, 1.1), z, z * 0.5, this.c(cs[i % cs.length]), 0.95, TILE[tile]); } };
    switch (type) {
      case 'heal': col(16, ['#5dffa0', '#c8ffe0'], 'plus', 1.7, 0.2); this.wave(p, '#3dff8a', 1.8, 0.6); break;
      case 'shield': case 'fortress': col(22, type === 'fortress' ? ['#ffd873', '#fff3c8'] : ['#5fb8ff', '#d5efff'], 'star', 2, 0.22); this.wave(p, type === 'fortress' ? '#ffc94a' : '#4aa8ff', type === 'fortress' ? 18 : 2, type === 'fortress' ? 1 : 0.6); break;
      case 'recon': this.wave(p, '#19e3c4', 40, 1.1); b(10, { colors: ['#19e3c4', '#d8fff8'], speed: 3, size: 0.16, life: 0.6, tile: 'ring', grow: 3 }); break;
      case 'hunt': this.wave(p, '#ff2f4d', 40, 1.2); this.wave(p, '#ff2f4d', 24, 0.9); col(18, ['#ff4f6d', '#ffb0bd'], 'glow', 3); break;
      case 'dash': b(16, { colors: ['#ffffff', '#ffd0a0'], speed: 3, size: 0.18, life: 0.35, tile: 'star', drag: 3 }); this.burst([p[0], (p[1] || 0) + 0.2, p[2]], 6, { add: false, colors: ['#e8e2d8'], speed: 2.5, size: 0.5, grow: 2, life: 0.6, tile: 'puff', drag: 3, a: 0.45 }); break;
      case 'blink': case 'phantom': case 'invis': b(24, { colors: ['#b07cff', '#e6d5ff', '#6a3cff'], speed: 2.6, size: 0.24, life: 0.6, grow: 0.2, suck: type === 'blink', spread: type === 'blink' ? 1 : 0.4 }); b(7, { add: false, colors: ['#4a3a78', '#2c2450'], speed: 1.6, size: 0.9, grow: 1.8, life: 0.8, tile: 'puff', drag: 2, a: 0.55 }); break;
      case 'overdrive': col(28, ['#ff7a2a', '#ffd873'], 'flame', 2.4, 0.42); this.wave(p, '#ff6a1f', 3.5, 0.6); this.light(q, '#ff8a3c', 30, 0.5); break;
      case 'haste': col(16, ['#fff27a', '#ffffff'], 'star', 1.6, 0.18); this.wave(p, '#ffe14d', 2.2, 0.45); break;
      case 'grapple': b(8, { colors: ['#c95cff'], speed: 2, size: 0.15, life: 0.4 }); break;
      case 'drone': col(12, ['#7fe4ff'], 'ring', 3, 0.25); break;
      default: break;
    }
  }

  step(dt) {
    this.t += dt; this.zoneLight = null; const cam = this.g.camera;
    for (const m of this.zones) if (m.userData.on) this.stepZone(m, dt);
    for (const m of this.smokes) if (m.userData.on) this.stepSmoke(m, dt);
    for (const m of this.walls) if (m.userData.on) { const d = m.userData; d.k = Math.min(1, d.k + dt * 4.5); m.scale.y = d.h * (1 - (1 - d.k) ** 3); m.material.emissiveIntensity = 0.22 + (1 - d.hp / d.hp0) * 0.5; m.material.opacity = 0.93 - (1 - d.hp / d.hp0) * 0.25; }
    for (const m of this.waves) if (m.visible) { const u = m.material.uniforms; u.t.value += dt / m.userData.life; if (u.t.value >= 1) m.visible = false; }
    for (const m of this.scorch) if (m.visible) { m.userData.age += dt; const a = m.userData.age; m.material.uniforms.k.value = a > 9 ? Math.max(0, 1 - (a - 9) / 3) : 1; if (a > 12) m.visible = false; }
    for (const m of this.trapZ) if (m.visible) m.material.uniforms.t.value = this.t;
    for (const m of this.tr) if (m.visible) { m.userData.t -= dt; if (m.userData.t <= 0) m.visible = false; else m.material.opacity = m.userData.t / 0.08 * 0.9; }
    for (const h of this.hot) h.t -= dt; if (this.hot.length) this.hot = this.hot.filter(h => h.t > 0);
    this.add.step(dt, cam); this.mat.step(dt, cam);
  }
  // lumière la plus forte à prêter à une lampe du décor (le nombre de lumières ne change jamais)
  lights() { const a = this.hot.map(h => ({ p: h.p, c: h.c, i: h.i * (h.t / h.life) ** 1.5 })); if (this.zoneLight) a.push(this.zoneLight); return a.sort((x, y) => y.i - x.i); }
  reset() { for (const m of [...this.zones, ...this.smokes, ...this.walls, ...this.traps, ...Object.values(this.nades).flat()]) { m.userData.on = 0; m.visible = false; } for (const m of [...this.trapZ, ...this.waves, ...this.scorch]) m.visible = false; this.add.n = this.mat.n = 0; this.hot.length = 0; }
}
