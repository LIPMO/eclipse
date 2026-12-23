// 1.90 : matière « peinte » des décors. Une seule matière pour tout le décor d'une carte : chaque sommet porte sa couleur,
// son type de surface (enduit, pierre, bois, métal, tissu, feuillage, neige, verre, sols…) et ses coordonnées en mètres.
// Le dessin (joints, usure des bords, coulures, sable ou mousse au pied des murs, ombres douces) est calculé dans le shader :
// aucune texture répétée, et très peu d'appels de dessin.
import * as THREE from 'three';
import { pathMap } from './nature.js';

export const K = { PAINT: 0, PLASTER: 1, STONE: 2, WOOD: 3, METAL: 4, PAVE: 5, CLOTH: 6, LEAF: 7, SNOW: 8, GLASS: 9, RUIN: 10, LAWN: 11, ROAD: 12, MOSAIC: 13, TILES: 14, TOWER: 15, ICEFLOOR: 16, SHOP: 17, BRICK: 18, CHECK: 19, INDOOR: 20 };

// ---------- bruit répétable (R : doux, G : fin, B : cellules, A : coulures verticales) ----------
let noiseTex = null;
export function paintNoise() {
  if (noiseTex) return noiseTex;
  const N = 256, d = new Uint8Array(N * N * 4); let s = 12345; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const lat = p => { const a = new Float32Array(p * p); for (let i = 0; i < a.length; i++) a[i] = rnd(); return (x, y) => { const X = x / N * p, Y = y / N * p, i = Math.floor(X), j = Math.floor(Y), f = X - i, g = Y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), A = (m, n) => a[(((n % p) + p) % p) * p + ((m % p) + p) % p]; return (A(i, j) * (1 - u) + A(i + 1, j) * u) * (1 - v) + (A(i, j + 1) * (1 - u) + A(i + 1, j + 1) * u) * v; }; };
  const fb = ps => { const L = ps.map(lat); return (x, y) => { let r = 0, w = 0, k = 1; for (const l of L) { r += l(x, y) * k; w += k; k *= 0.55; } return r / w; }; };
  const a = fb([4, 8, 16, 32]), b = fb([24, 48, 96, 128]), st = [fb([64, 128]), fb([4, 8])], C = 9, pts = Array.from({ length: C * C }, (_, k) => [(k % C + rnd()) / C * N, (Math.floor(k / C) + rnd()) / C * N]);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let d1 = 1e9, d2 = 1e9; for (const p of pts) { let dx = Math.abs(p[0] - x), dy = Math.abs(p[1] - y); if (dx > N / 2) dx = N - dx; if (dy > N / 2) dy = N - dy; const q = dx * dx + dy * dy; if (q < d1) { d2 = d1; d1 = q; } else if (q < d2) d2 = q; }
    const i = (y * N + x) * 4, q = v => Math.max(0, Math.min(255, v * 255)); d[i] = q((a(x, y) - 0.5) * 1.9 + 0.5); d[i + 1] = q((b(x, y) - 0.5) * 1.8 + 0.5); d[i + 2] = q((Math.sqrt(d2) - Math.sqrt(d1)) / 14); d[i + 3] = q((st[0](x, 7) * 0.65 + st[1](x, y) * 0.5 - 0.55) * 2.2 + 0.5);
  }
  const t = noiseTex = new THREE.DataTexture(d, N, N, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}

// ---------- plan d'occultation : ombre douce des murs (R : large, G : au contact) ----------
export function occlusionMap(m, ppm = 3) {
  const [W, H] = m.size, w = Math.round(W * ppm), h = Math.round(H * ppm), wide = new Float32Array(w * h), near = new Float32Array(w * h);
  const fill = (A, b, v) => { const x0 = Math.max(0, Math.round(b.min[0] * ppm)), x1 = Math.min(w, Math.round(b.max[0] * ppm)), z0 = Math.max(0, Math.round(b.min[2] * ppm)), z1 = Math.min(h, Math.round(b.max[2] * ppm)); for (let z = z0; z < z1; z++) for (let x = x0; x < x1; x++) A[z * w + x] = Math.max(A[z * w + x], v); };
  for (const b of m.boxes) { if (b.min[1] > 0.4) continue; const tall = b.max[1] - b.min[1]; if (tall > 2) fill(wide, b, b.kind === 'wall' ? 1 : 0.6); fill(near, b, Math.min(1, 0.45 + tall * 0.4)); }
  const blur = (A, r) => { const B = new Float32Array(A.length); for (let k = 0; k < 2; k++) { for (let z = 0; z < h; z++) { let s = 0; for (let x = -r; x <= r; x++) s += A[z * w + Math.min(w - 1, Math.max(0, x))]; for (let x = 0; x < w; x++) { B[z * w + x] = s / (2 * r + 1); s += A[z * w + Math.min(w - 1, x + r + 1)] - A[z * w + Math.max(0, x - r)]; } } for (let x = 0; x < w; x++) { let s = 0; for (let z = -r; z <= r; z++) s += B[Math.min(h - 1, Math.max(0, z)) * w + x]; for (let z = 0; z < h; z++) { A[z * w + x] = s / (2 * r + 1); s += B[Math.min(h - 1, z + r + 1) * w + x] - B[Math.max(0, z - r) * w + x]; } } } };
  blur(wide, Math.round(1.7 * ppm)); blur(near, Math.max(1, Math.round(0.42 * ppm)));
  const d = new Uint8Array(w * h * 4); for (let i = 0; i < w * h; i++) { d[i * 4] = wide[i] * 255; d[i * 4 + 1] = near[i] * 255; }
  const P = pathMap(m, ppm); if (P && P.w === w && P.h === h) for (let i = 0; i < w * h; i++) { d[i * 4 + 2] = P.path[i] * 255; d[i * 4 + 3] = P.paved[i] * 255; } // 1.91 : B = chemin, A = pavé
  const t = new THREE.DataTexture(d, w, h, THREE.RGBAFormat); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}

const PARS = /* glsl */`
varying vec3 vWP; varying vec3 vWN; varying vec4 vLoc; varying vec4 vCol; varying vec4 vSurf;
uniform sampler2D tN; uniform sampler2D tOcc; uniform vec2 uInv; uniform vec3 uDust; uniform vec3 uDust2; uniform float uDustK; uniform vec3 uShade; uniform vec3 uGrout; uniform vec3 uLit; uniform float uWet; uniform vec3 uRoad; uniform vec3 uPath;
float gR, gM, gE, gH; vec3 gEc;
float h21(vec2 p) { p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
vec3 toLin(vec3 c) { return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)); }
float jointLine(float d, float w) { float a = fwidth(d); return 1.0 - smoothstep(w, w + max(a, 0.004), d); } // 1 dans le joint
`;
const BODY = /* glsl */`
{
  int k = int(vSurf.w * 255.0 + 0.5); vec3 c = toLin(vCol.rgb); gR = vSurf.x; gM = vSurf.y; gE = vSurf.z * 4.0; gH = 0.0; gEc = vec3(0.0);
  vec2 q = vLoc.xy; bool flatUp = vWN.y > 0.6; vec3 wp = vWP; vec4 n1 = texture2D(tN, (k == 5 || k >= 10 && k <= 12 || k == 16 ? wp.xz : q + wp.xz * 0.13) * 0.085), n2 = texture2D(tN, (k == 5 || k >= 10 && k <= 12 || k == 16 ? wp.xz : q) * 0.43 + 0.37);
  vec4 occT = texture2D(tOcc, (wp.xz + vWN.xz * 0.55) * uInv); vec2 occ = occT.rg; float far = smoothstep(18.0, 60.0, length(vViewPosition));
  float dust = 0.0;
  if (k == 1) { // enduit : nuances larges, usure basse, coulures sous les corniches
    c *= 0.93 + 0.14 * n1.r; c = mix(c, c * vec3(0.86, 0.83, 0.82), smoothstep(0.55, 0.85, n1.a) * smoothstep(1.0, 8.5, wp.y) * 0.55);
    float chip = smoothstep(0.74, 0.78, n1.r * 0.62 + n2.r * 0.42 + (1.0 - smoothstep(0.0, 1.7, wp.y)) * 0.12); chip *= step(0.86, vSurf.x) * 0.6; c = mix(c, c * 0.74 + uGrout * 0.16, chip); gH = (n2.g - 0.5) * 0.004 * (1.0 - far) - chip * 0.008; gR = 0.93;
  } else if (k == 2 || k == 18) { // pierre de taille / brique
    vec2 s = k == 2 ? vec2(1.0, 0.5) : vec2(0.26, 0.085); float r = floor(q.y / s.y); vec2 g = vec2(q.x / s.x + mod(r, 2.0) * 0.5, r), f = vec2(fract(g.x) * s.x, mod(q.y, s.y)); float w = k == 2 ? 0.009 : 0.006; vec2 e = min(f, s - f); float j = jointLine(min(e.x, e.y), w), id = h21(vec2(floor(g.x), r));
    c *= 0.86 + 0.24 * id; c *= 0.94 + 0.12 * n2.r; c = mix(c, c * 1.16, (1.0 - smoothstep(w, w + 0.05, min(e.x, e.y))) * (1.0 - j) * 0.6); c = mix(c, uGrout, j * 0.6 * (1.0 - far * 0.6)); gH = (1.0 - j) * 0.011 + (n2.g - 0.5) * 0.006 * (1.0 - far); gR = 0.9;
  } else if (k == 3) { // planches
    float s = 0.19, r = floor(q.y / s), f = mod(q.y, s), e = min(f, s - f), id = h21(vec2(r, floor(vLoc.z * 7.0))); float gr = texture2D(tN, vec2(q.x * 0.05 + id * 3.0, q.y * 1.3 + id)).g; c *= 1.02 + 0.3 * id + 0.34 * (gr - 0.5); float j = jointLine(e, 0.006); c = mix(c, c * 0.42, j * (1.0 - far)); gH = (1.0 - j) * 0.006 + gr * 0.003 * (1.0 - far); gR = 0.8;
  } else if (k == 4) { // métal peint
    c *= 0.95 + 0.1 * n1.r; float sc = smoothstep(0.8, 0.86, n2.r * 0.6 + n1.b * 0.35); c = mix(c, c * 0.7 + 0.03, sc * 0.35); gR = mix(gR, gR + 0.18, n1.r * 0.6);
  } else if (k == 5) { // dallage : grandes dalles de grès, rangées décalées, bandes de petits pavés
    vec2 p = wp.xz; float band = step(0.86, fract(p.x / 16.0)) + step(0.86, fract(p.y / 16.0)); vec2 s = band > 0.5 ? vec2(0.56) : vec2(2.29, 1.147); float r = floor(p.y / s.y); vec2 g = vec2(p.x / s.x + (band > 0.5 ? 0.0 : mod(r, 2.0) * 0.5), r), f = vec2(fract(g.x) * s.x, mod(p.y, s.y)), e = min(f, s - f); float id = h21(vec2(floor(g.x), r) + band * 17.0), j = jointLine(min(e.x, e.y), 0.013);
    c *= (band > 0.5 ? 0.84 : 0.95) + 0.13 * id; c *= 0.93 + 0.14 * n1.r; c = mix(c, c * 1.1, (1.0 - smoothstep(0.013, 0.07, min(e.x, e.y))) * 0.5); float jf = 1.0 - smoothstep(0.02, 0.12, max(fwidth(p.x), fwidth(p.y))); c = mix(c, uGrout, j * 0.42 * (0.35 + 0.65 * jf)); gH = (1.0 - j) * 0.012 * jf * (1.0 - far) + (n2.g - 0.5) * 0.005 * (1.0 - far); gR = 0.86;
    dust = smoothstep(0.1, 0.42, occ.g * 0.8 + occ.r * 0.35 + (n1.r - 0.5) * 0.5 + (n2.r - 0.5) * 0.16);
  } else if (k == 10) { // dalles anciennes, herbe dans les joints
    vec2 p = wp.xz + (n1.rb - 0.5) * 0.35; vec2 s = vec2(1.5, 1.15); float r = floor(p.y / s.y); vec2 g = vec2(p.x / s.x + mod(r, 2.0) * 0.5, r), f = vec2(fract(g.x) * s.x, mod(p.y, s.y)), e = min(f, s - f); float id = h21(vec2(floor(g.x), r)), ed = min(e.x, e.y), j = 1.0 - smoothstep(0.02, 0.05, ed);
    c *= 0.84 + 0.24 * id; c *= 0.9 + 0.2 * n1.r; c = mix(c, c * 1.12, (1.0 - smoothstep(0.05, 0.13, ed)) * 0.6); float gs = smoothstep(0.5, 0.75, (1.0 - smoothstep(0.0, 0.14, ed)) * 0.55 + n2.r * 0.5); vec3 gc = mix(uDust, uDust2, n2.g); c = mix(mix(c, uGrout, j * 0.7), gc, gs * 0.85); gH = (1.0 - j) * 0.018 * (1.0 - far); gR = 0.92;
    dust = smoothstep(0.42, 0.62, occ.g * 0.75 + occ.r * 0.3 + n1.r * 0.62 + (n2.r - 0.5) * 0.3);
  } else if (k == 11) { // pelouse
    #ifdef LITE
    c = mix(c * 0.88, uDust2, (n1.r * 0.6 + n2.r * 0.4) * 0.62); c *= 0.9 + 0.2 * n2.g; if (occT.b > 0.35) c = mix(c, mix(uPath * (0.9 + 0.2 * n2.r), uRoad * (0.86 + 0.24 * h21(floor(wp.xz / vec2(0.62, 0.46)))), step(0.5, occT.a)), smoothstep(0.4, 0.52, occT.b + (n1.r - 0.5) * 0.35));
#else
    float s = n1.r * 0.6 + n2.r * 0.4, st = texture2D(tN, wp.xz * 0.021).r, st2 = texture2D(tN, wp.xz * 0.0093 + 0.4).g; c = mix(c * 0.84, uDust2, s * 0.62); c = mix(c, c * vec3(1.14, 1.1, 0.84), smoothstep(0.45, 0.8, st) * 0.6); c = mix(c, c * vec3(0.78, 0.9, 0.86), smoothstep(0.5, 0.72, st2) * 0.55);
    float bl = texture2D(tN, vec2(wp.x * 1.9 + wp.z * 0.6, wp.z * 1.9 - wp.x * 0.6)).g; c *= 0.86 + 0.28 * mix(bl, 0.5, far); gH = (n2.g * 0.02 + bl * 0.012) * (1.0 - far); gR = 0.96;
    float e = occT.b + ((n1.r - 0.5) * 0.42 + (n2.r - 0.5) * 0.26) * step(0.01, occT.b); // chemins au bord irrégulier
    if (e > 0.18) { float rim = smoothstep(0.2, 0.4, e), dirt = smoothstep(0.4, 0.5, e); c = mix(c, c * 0.72, rim * (1.0 - dirt)); vec3 dc = uPath * (0.86 + 0.26 * n1.r) * (0.92 + 0.16 * n2.g); dc = mix(dc, dc * 0.8, smoothstep(0.6, 0.45, e) * 0.5); vec2 pq = wp.xz * 3.1; float peb = step(0.83, h21(floor(pq))) * smoothstep(0.42, 0.26, length(fract(pq) - 0.5)); dc = mix(dc, dc * 1.28 + 0.03, peb * (1.0 - far)); 
      float pv = smoothstep(0.42, 0.62, occT.a + (n2.r - 0.5) * 0.35); if (pv > 0.0) { // pavés arrondis, posés en rangées décalées
        vec2 ps = vec2(0.62, 0.46), pp = wp.xz + (n1.gb - 0.5) * 0.14; float r = floor(pp.y / ps.y); vec2 g = vec2(pp.x / ps.x + mod(r, 2.0) * 0.5, r), f = (vec2(fract(g.x), fract(pp.y / ps.y)) - 0.5) * ps; float id = h21(vec2(floor(g.x), r)); vec2 qq = abs(f) - ps * 0.5 + 0.12; float sd = length(max(qq, 0.0)) + min(max(qq.x, qq.y), 0.0) - 0.12, fw = max(fwidth(wp.x), fwidth(wp.z)), jf = 1.0 - smoothstep(0.03, 0.16, fw), jn = smoothstep(-0.045 - fw, -0.012, sd);
        vec3 pc = uRoad * (0.84 + 0.3 * id) * (0.93 + 0.14 * n2.r); pc = mix(pc, pc * 1.14, smoothstep(-0.05, -0.12, sd) * 0.5 * jf); pc = mix(pc, mix(uGrout * 0.8, uDust2 * 0.7, smoothstep(0.55, 0.7, n1.r)), jn * mix(0.35, 0.8, jf)); dc = mix(dc, pc, pv); gH = mix(gH, (1.0 - jn) * 0.016 * jf * (1.0 - far), pv); gR = mix(gR, 0.84, pv); }
      c = mix(c, dc, dirt); }
#endif
  } else if (k == 12) { // chaussée humide
    c *= 0.86 + 0.24 * n1.r; c *= 0.93 + 0.14 * n2.g; vec2 e = abs(fract(wp.xz / 4.0) - 0.5) * 4.0; float j = jointLine(2.0 - max(e.x, e.y), 0.02); c = mix(c, c * 0.45, j); float pud = smoothstep(0.52, 0.62, texture2D(tN, wp.xz * 0.04 + 0.3).r + (n1.r - 0.5) * 0.2) * uWet; gR = mix(0.62 - n2.g * 0.12, 0.06, pud); c = mix(c, c * 0.5, pud); gM = pud * 0.25; gH = (1.0 - j) * 0.006 + (1.0 - pud) * n2.g * 0.004 * (1.0 - far);
  } else if (k == 16) { // neige tassée, plaques de métal dégagées
    vec2 g = floor(wp.xz / 4.0); float id = h21(g); vec2 f = fract(wp.xz / 4.0) * 4.0, e = min(f, 4.0 - f); float plate = step(0.62, id) * step(0.25, min(e.x, e.y)), sn = smoothstep(0.32, 0.56, n1.r * 0.7 + n2.r * 0.3 + occ.g * 0.7); vec2 pf = fract(wp.xz / 1.0), pe = min(pf, 1.0 - pf); float j = jointLine(min(pe.x, pe.y), 0.012);
    vec3 snow = c * (0.92 + 0.12 * n1.r); snow = mix(snow, snow * vec3(0.8, 0.88, 1.0), smoothstep(0.4, 0.8, n2.r) * 0.35); float pl = plate * (1.0 - sn); c = mix(snow, uGrout * (0.8 + 0.3 * n2.r) * (1.0 - j * 0.5), pl); gR = mix(0.72, 0.45, pl); gM = pl * 0.4; gH = (1.0 - pl) * (0.03 + n1.r * 0.05 + n2.g * 0.008) * (1.0 - far) + pl * (1.0 - j) * 0.004;
    float gl = step(0.985, h21(floor(wp.xz * 60.0))) * (1.0 - pl) * (1.0 - smoothstep(4.0, 14.0, length(vViewPosition))); gE += gl * 0.4; gEc = vec3(gl * 0.5);
  } else if (k == 13) { // carreaux de faïence : étoiles à huit branches
    vec2 s = vec2(0.24), f = fract(q / s) - 0.5; float a = max(abs(f.x), abs(f.y)), b = (abs(f.x) + abs(f.y)) * 0.7071, st = min(a, b), id = h21(floor(q / s)); vec3 c2 = toLin(vec3(0.95, 0.93, 0.87)); vec3 col = st < 0.17 ? uLit : st < 0.27 ? c2 : a < 0.33 && b < 0.45 ? c : c * 0.72 + c2 * 0.1; col *= 0.93 + 0.12 * id; float j = jointLine(0.5 - a, 0.02); c = mix(col, uGrout, j * 0.6); gR = 0.28; gH = (1.0 - j) * 0.003;
  } else if (k == 19) { // carrelage
    vec2 g = floor(q / 0.5), f = fract(q / 0.5) * 0.5, e = min(f, 0.5 - f); c *= mod(g.x + g.y, 2.0) < 0.5 ? 1.0 : 0.82; c *= 0.96 + 0.08 * h21(g); float j = jointLine(min(e.x, e.y), 0.006); c = mix(c, uGrout, j * 0.4); gR = 0.3; gH = (1.0 - j) * 0.002;
  } else if (k == 14) { // tuiles
    float r = floor(q.y / 0.26); vec2 f = vec2(fract(q.x / 0.24 + mod(r, 2.0) * 0.5) - 0.5, fract(q.y / 0.26)); float id = h21(vec2(floor(q.x / 0.24 + mod(r, 2.0) * 0.5), r)); c *= 0.8 + 0.3 * id; c *= 0.62 + 0.42 * smoothstep(0.0, 0.3, f.y); c *= 1.0 - abs(f.x) * 0.35; gH = (0.25 - f.x * f.x) * 0.05 * (1.0 - far) - f.y * 0.012; gR = 0.8;
  } else if (k == 6) { c *= 0.92 + 0.14 * n1.r; gH = sin(q.x * 160.0) * sin(q.y * 160.0) * 0.0006 * (1.0 - smoothstep(2.0, 8.0, length(vViewPosition))); gR = 0.95; }
  else if (k == 7) { float t = texture2D(tN, (q + wp.xz * 0.4 + wp.y * 0.3) * 0.9).b * 0.55 + n1.r * 0.45; c *= 0.8 + 0.5 * t; c = mix(c, c * vec3(1.35, 1.25, 0.6), smoothstep(0.55, 0.9, n2.r) * 0.5); gR = 0.9; }
  else if (k == 8) { c *= 0.95 + 0.08 * n1.r; gH = (n1.r * 0.05 + n2.g * 0.006) * (1.0 - far); gR = 0.7; }
  else if (k == 9) { float v = vLoc.y / max(vLoc.w, 0.01), fr = pow(1.0 - saturate(dot(normalize(vNormal), normalize(vViewPosition))), 2.0); c = mix(c * 0.55, c * 1.5, v * v) ; c += vec3(0.10, 0.13, 0.16) * smoothstep(0.02, 0.0, abs(fract((q.x + q.y) * 0.45 + 0.2) - 0.5) - 0.12) * 0.55; c += fr * 0.12; gR = 0.12; gM = 0.25; }
  else if (k == 17) { // vitrine éclairée : étagères et silhouettes
    float v = q.y / max(vLoc.w, 0.01), sh = step(0.86, fract(q.y / 0.62)), it = step(h21(vec2(floor(q.x / 0.2), floor(q.y / 0.62))) * 0.65 + 0.1, 1.0 - fract(q.y / 0.62)) * step(0.12, fract(q.x / 0.2)); vec3 L = c * (0.75 + 0.5 * v), ic = mix(c, vec3(h21(vec2(floor(q.x / 0.2), 3.0 + floor(q.y / 0.62))), 0.25, 0.4), 0.45); c = mix(mix(ic * 0.5, L, it), L * 0.25, sh); gE = 0.8; gEc = c; gR = 0.1; }
  else if (k == 15) { // immeuble au loin : fenêtres allumées
    vec2 s = vec2(1.7, 1.5), g = floor(q / s), f = fract(q / s); float id = h21(g + floor(vLoc.z)), on = step(0.62, id), w = step(0.18, f.x) * step(f.x, 0.82) * step(0.22, f.y) * step(f.y, 0.78); c *= 0.85 + 0.3 * n1.r; vec3 lc = mix(uLit, vec3(1.0, 0.72, 0.38), step(0.8, id)); c = mix(c, c * 0.5 + 0.01, w); gEc = lc * w * on * (0.3 + 0.7 * h21(g + 7.0)); gE = 1.0; gR = mix(0.8, 0.15, w); }
  else { c *= 0.94 + 0.1 * n1.r; }
  // arêtes éclaircies (objets de petite taille : vLoc.zw = dimensions de la face)
  if (vLoc.w > 0.0 && (k == 0 || k == 3 || k == 4 || k == 2 || k == 20)) { vec2 e = min(vLoc.xy, vLoc.zw - vLoc.xy); float d = min(e.x, e.y), sz = min(0.03, min(vLoc.z, vLoc.w) * 0.22), ed = (1.0 - smoothstep(sz * 0.35, sz, d + (n2.g - 0.5) * sz * 0.9)) * (1.0 - far); c = mix(c, c * 1.22 + 0.025, ed * 0.75); }
  // sable, mousse ou neige accumulés
  if (k <= 4 || k == 13 || k == 18) { float y = wp.y, f = flatUp ? 0.75 : 0.0; dust = max(smoothstep(0.62, 0.0, y - n1.r * 0.45 + 0.12) * 0.62, f * smoothstep(0.35, 0.7, n1.r * 0.6 + n2.r * 0.4 + 0.12)); if ((k == 1 || k == 3) && vSurf.x < 0.86) dust *= flatUp ? 0.0 : 0.35; }
  dust *= uDustK; if (dust > 0.0) { c = mix(c, mix(uDust, uDust2, n2.g), dust); gR = mix(gR, 0.95, dust); gM *= 1.0 - dust; gH = mix(gH, n2.g * 0.008 * (1.0 - far), dust * 0.8); }
  // ombre douce teintée : pied des murs, ruelles, coins
  float ao = vCol.a; if (vWN.y > 0.6 && wp.y < 0.3) ao *= 1.0 - smoothstep(0.02, 0.62, occ.g) * 0.62; else { ao *= mix(0.66, 1.0, smoothstep(0.0, 1.5, wp.y)); ao *= 1.0 - smoothstep(0.5, 1.0, occ.r) * mix(0.55, 0.12, smoothstep(0.0, 9.0, wp.y)); }
  ao *= 1.0 - smoothstep(0.3, 0.95, occ.r) * 0.16 * step(wp.y, 0.3);
  c *= mix(uShade, vec3(1.0), clamp(ao, 0.0, 1.0)); if (k == 15 || k == 17) c *= 1.0; diffuseColor.rgb = c;
}
`;
// params : { dust, dust2, dustK, shade, grout, lit, wet, size, occ, low }
export function paintMaterial(o) {
  const c = h => new THREE.Color(h), m = o.low ? new THREE.MeshLambertMaterial() : new THREE.MeshStandardMaterial({ roughness: 1, metalness: 1, envMapIntensity: 1 }); // préréglage Bas : éclairage simple, bien plus léger
  const U = m.userData.U = { tN: { value: paintNoise() }, tOcc: { value: o.occ }, uInv: { value: new THREE.Vector2(1 / o.size[0], 1 / o.size[1]) }, uDust: { value: c(o.dust) }, uDust2: { value: c(o.dust2 || o.dust) }, uDustK: { value: o.dustK ?? 1 }, uShade: { value: new THREE.Vector3(...(o.shade || [0.36, 0.33, 0.46])) }, uGrout: { value: c(o.grout || '#8a7a66') }, uLit: { value: c(o.lit || '#ffb347') }, uWet: { value: o.wet || 0 }, uRoad: { value: c(o.road || '#c9b698') }, uPath: { value: c(o.path || o.dust) } };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aCol; attribute vec4 aLoc; attribute vec4 aSurf; varying vec3 vWP; varying vec3 vWN; varying vec4 vLoc; varying vec4 vCol; varying vec4 vSurf;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWP = (modelMatrix * vec4(position, 1.0)).xyz; vWN = mat3(modelMatrix) * normal; vLoc = aLoc; vCol = aCol; vSurf = aSurf;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + PARS).replace('#include <color_fragment>', BODY)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gR;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = gM;')
      .replace('#include <normal_fragment_maps>', o.low ? '' : '{ vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1); vec3 gd = sign(det) * (dFdx(gH) * r1 + dFdy(gH) * r2); vec3 nn = abs(det) * normal - gd; float l2 = dot(nn, nn); if (l2 > 1e-30) normal = nn * inversesqrt(l2); }')
      .replace('#include <opaque_fragment>', 'outgoingLight = clamp(outgoingLight, vec3(0.0), vec3(2.6)); if (!(outgoingLight.x + outgoingLight.y + outgoingLight.z < 1000.0)) outgoingLight = vec3(0.2); // jamais de valeur invalide (le halo en ferait une tache noire)\n#include <opaque_fragment>')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += (dot(gEc, gEc) > 0.0 ? gEc : diffuseColor.rgb) * gE;');
  };
  if (o.low) m.defines = { ...(m.defines || {}), LITE: 1 };
  m.customProgramCacheKey = () => 'paint191' + (o.low ? 'L' : ''); return m;
}

// ---------- constructeur de géométrie : pièces regroupées par zones de 32 m (tri rapide hors champ) ----------
// 1.93 : écrit directement dans des tableaux typés (plus de petits tableaux temporaires) : cartes construites bien plus vite, mêmes octets en sortie
class Bucket {
  constructor() { this.nv = 0; this.ni = 0; this.cap = 256; this.capI = 384; this.p = new Float32Array(768); this.n = new Int8Array(1024); this.c = new Uint8Array(1024); this.l = new Float32Array(1024); this.s = new Uint8Array(1024); this.i = new Uint32Array(384); }
  room(v, k) {
    const up = (A, n) => { const B = new A.constructor(n); B.set(A); return B; };
    if (this.nv + v > this.cap) { while (this.nv + v > this.cap) this.cap *= 2; const c = this.cap; this.p = up(this.p, c * 3); this.n = up(this.n, c * 4); this.c = up(this.c, c * 4); this.l = up(this.l, c * 4); this.s = up(this.s, c * 4); }
    if (this.ni + k > this.capI) { while (this.ni + k > this.capI) this.capI *= 2; this.i = up(this.i, this.capI); }
  }
  v(x, y, z, nx, ny, nz, c, a, u, w, d0, d1, r, m, e, k) {
    const q = this.nv++, o = q * 4, t = q * 3; this.p[t] = x; this.p[t + 1] = y; this.p[t + 2] = z; this.n[o] = nx * 127; this.n[o + 1] = ny * 127; this.n[o + 2] = nz * 127; this.c[o] = c[0]; this.c[o + 1] = c[1]; this.c[o + 2] = c[2]; this.c[o + 3] = a * 255;
    this.l[o] = u; this.l[o + 1] = w; this.l[o + 2] = d0; this.l[o + 3] = d1; this.s[o] = r * 255; this.s[o + 1] = m * 255; this.s[o + 2] = e / 4 * 255; this.s[o + 3] = k;
  }
}
export class Builder {
  constructor(zone = 32) { this.z = zone; this.B = new Map(); }
  bucket(x, z) { const k = (Math.floor(x / this.z) + 4096) * 8192 + Math.floor(z / this.z) + 4096; let b = this.B.get(k); if (!b) this.B.set(k, b = new Bucket()); return b; }
  static col(h) { let v = Builder.cache.get(h); if (!v) { const c = parseInt(h.slice(1), 16); Builder.cache.set(h, v = [c >> 16 & 255, c >> 8 & 255, c & 255]); } return v; }
  // quadrilatère p0..p3 (sens inverse des aiguilles vu de face) ; o : { c, k, r, m, e, ao, uv, dim }
  quad(P, n, o, b) {
    b = b || this.bucket(P[0][0], P[0][2]); const L = P.length, c = Builder.col(o.c), i = b.nv, uv = o.uv, d0 = o.dim ? o.dim[0] : 0, d1 = o.dim ? o.dim[1] : 0, ao = o.ao ?? 1, aa = Array.isArray(ao), na = Array.isArray(n[0]), r = o.r ?? 0.75, m = o.m ?? 0, e = o.e ?? 0, kk = o.k ?? 0; b.room(L, (L - 2) * 3);
    for (let k = 0; k < L; k++) { const p = P[k], N = na ? n[k] : n; b.v(p[0], p[1], p[2], N[0], N[1], N[2], c, aa ? ao[k] : ao, uv[k][0], uv[k][1], d0, d1, r, m, e, kk); }
    for (let k = 1; k < L - 1; k++) { b.i[b.ni++] = i; b.i[b.ni++] = i + k; b.i[b.ni++] = i + k + 1; }
  }
  // boîte orientée : centre, dimensions, lacet ; faces : lettres à dessiner (défaut : tout sauf le dessous)
  box(x, y, z, sx, sy, sz, o, ry = 0, faces = 'xXzZY') {
    const c = Math.cos(ry), s = Math.sin(ry), h0 = sx / 2, h1 = sy / 2, h2 = sz / 2, b = this.bucket(x, z), lo = o.lo ?? 1, A = o.ao ?? 1, C = Builder.col(o.c), r = o.r ?? 0.75, m = o.m ?? 0, e = o.e ?? 0, k = o.k ?? 0; b.room(24, 36);
    for (let f = 0; f < 6; f++) { const F = FACES[f]; if (!faces.includes(F.k)) continue; const i = b.nv, w = F.w ? sz : sx, hh = F.h ? sz : sy, nx = F.n[0] * c + F.n[2] * s, ny = F.n[1], nz = -F.n[0] * s + F.n[2] * c;
      for (let q = 0; q < 4; q++) { const v = F.v[q], a = v[0] * h0, d = v[2] * h2; b.v(x + a * c + d * s, y + v[1] * h1, z - a * s + d * c, nx, ny, nz, C, F.a === 0 ? (q < 2 ? A * lo : A) : F.a === 1 ? A : A * 0.7, q === 1 || q === 2 ? w : 0, q > 1 ? hh : 0, w, hh, r, m, e, k); }
      const I = b.i; I[b.ni++] = i; I[b.ni++] = i + 1; I[b.ni++] = i + 2; I[b.ni++] = i; I[b.ni++] = i + 2; I[b.ni++] = i + 3; }
  }
  // solide de révolution : profil [[rayon, y]…] autour de (x, z)
  lathe(x, z, prof, seg, o, sx = 1, sz = 1, a0 = 0) {
    const b = this.bucket(x, z); let vy = 0; for (let k = 0; k < prof.length - 1; k++) { const [r0, y0] = prof[k], [r1, y1] = prof[k + 1], L = Math.hypot(r1 - r0, y1 - y0) || 1, nr = (y1 - y0) / L, ny = -(r1 - r0) / L;
      for (let j = 0; j < seg; j++) { const A = a0 + j / seg * Math.PI * 2, B = a0 + (j + 1) / seg * Math.PI * 2, p = (r, y, a) => [x + Math.cos(a) * r * sx, y, z - Math.sin(a) * r * sz], n = a => [Math.cos(a) * nr, ny, -Math.sin(a) * nr]; const w = 6.283 * Math.max(r0, r1) / seg; this.quad([p(r0, y0, A), p(r0, y0, B), p(r1, y1, B), p(r1, y1, A)], [n(A), n(B), n(B), n(A)], { ...o, uv: [[j * w, vy], [j * w + w, vy], [j * w + w, vy + L], [j * w, vy + L]], dim: [0, 0] }, b); } vy += L; }
  }
  // touffe de feuillage : sphère déformée, plus sombre dessous
  blob(x, y, z, r, o, sy = 0.8, seed = 1, seg = 7) {
    const b = this.bucket(x, z), R = (a, v) => r * (0.88 + 0.16 * Math.sin(a * 3 + seed * 1.7 + v * 2.1) * Math.cos(v * 2.3 + seed) + 0.08 * Math.sin(a * 5 + seed * 2.3)), rows = Math.max(3, seg - 2), P = (i, j) => { const v = -Math.PI / 2 + i / rows * Math.PI, a = (j % seg) / seg * Math.PI * 2, q = i === 0 || i === rows ? r * 0.8 : R(a, v), n = [Math.cos(v) * Math.cos(a), Math.sin(v), -Math.cos(v) * Math.sin(a)]; return { p: [x + n[0] * q, y + n[1] * q * sy, z + n[2] * q], n, ao: 0.5 + 0.5 * (i / rows) }; };
    for (let i = 0; i < rows; i++) for (let j = 0; j < seg; j++) { const q = [P(i, j), P(i, j + 1), P(i + 1, j + 1), P(i + 1, j)]; this.quad(q.map(v => v.p), q.map(v => v.n), { k: K.LEAF, r: 0.85, ...o, ao: q.map(v => v.ao), uv: [[j * 0.5, i * 0.5], [j * 0.5 + 0.5, i * 0.5], [j * 0.5 + 0.5, i * 0.5 + 0.5], [j * 0.5, i * 0.5 + 0.5]].map(([a, c]) => [a * r, c * r]) }, b); }
  }
  build(S, mat, { cast = true, receive = true } = {}) {
    const out = []; for (const b of this.B.values()) { if (!b.ni) continue; const g = new THREE.BufferGeometry(), n = b.nv, at = (k, a, w, nm) => g.setAttribute(k, new THREE.BufferAttribute(a.slice(0, n * w), w, nm)); at('position', b.p, 3, false); at('normal', b.n, 4, true); at('aCol', b.c, 4, true); at('aLoc', b.l, 4, false); at('aSurf', b.s, 4, true); g.setIndex(new THREE.BufferAttribute(n > 65535 ? b.i.slice(0, b.ni) : new Uint16Array(b.i.subarray(0, b.ni)), 1)); const m = new THREE.Mesh(g, mat); m.castShadow = cast; m.receiveShadow = receive; m.matrixAutoUpdate = false; S.add(m); out.push(m); } this.B.clear(); return out;
  }
}
const FACES = [ // coins (−1/1), normale, w/h : dimension utilisée pour la texture, a : ombrage (0 : bas assombri, 1 : dessus, 2 : dessous)
  { k: 'Z', v: [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]], n: [0, 0, 1], w: 0, h: 0, a: 0 }, { k: 'z', v: [[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]], n: [0, 0, -1], w: 0, h: 0, a: 0 },
  { k: 'X', v: [[1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1]], n: [1, 0, 0], w: 1, h: 0, a: 0 }, { k: 'x', v: [[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]], n: [-1, 0, 0], w: 1, h: 0, a: 0 },
  { k: 'Y', v: [[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]], n: [0, 1, 0], w: 0, h: 1, a: 1 }, { k: 'y', v: [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]], n: [0, -1, 0], w: 0, h: 1, a: 2 }];
Builder.cache = new Map();
