// 1.90 : sculpture des personnages par champs de distance (outil hors ligne, n'est jamais envoyé aux joueurs).
// Une forme = une fonction (x, y, z) → distance signée en mètres. L'avant du personnage est vers -Z, les pieds à y = 0.
export const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
export const mix = (a, b, t) => a + (b - a) * t;
export const ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
export const smax = (a, b, k) => -smin(-a, -b, k);
export const gauss = (d, s) => Math.exp(-(d * d) / (2 * s * s));

// ---------- primitives ----------
export const sphere = (cx, cy, cz, r) => (x, y, z) => Math.hypot(x - cx, y - cy, z - cz) - r;
export const ellipsoid = (cx, cy, cz, rx, ry, rz) => (x, y, z) => { const a = (x - cx) / rx, b = (y - cy) / ry, c = (z - cz) / rz, k0 = Math.hypot(a, b, c), k1 = Math.hypot(a / rx, b / ry, c / rz); return k1 < 1e-9 ? -Math.min(rx, ry, rz) : k0 * (k0 - 1) / k1; };
export const cone = (a, b, ra, rb) => { // capsule à deux rayons
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], l2 = bx * bx + by * by + bz * bz;
  return (x, y, z) => { const px = x - a[0], py = y - a[1], pz = z - a[2], t = clamp((px * bx + py * by + pz * bz) / l2); return Math.hypot(px - bx * t, py - by * t, pz - bz * t) - (ra + (rb - ra) * t); };
};
export const box = (cx, cy, cz, hx, hy, hz, r = 0.004) => (x, y, z) => { const a = Math.abs(x - cx) - hx + r, b = Math.abs(y - cy) - hy + r, c = Math.abs(z - cz) - hz + r; return Math.hypot(Math.max(a, 0), Math.max(b, 0), Math.max(c, 0)) + Math.min(Math.max(a, b, c), 0) - r; };
export const cyl = (cx, cy, cz, r, h, rd = 0.003, axis = 'y') => (x, y, z) => { const p = x - cx, q = y - cy, s = z - cz; const [u, v, w] = axis === 'y' ? [p, s, q] : axis === 'x' ? [q, s, p] : [p, q, s]; const a = Math.hypot(u, v) - r + rd, b = Math.abs(w) - h + rd; return Math.min(Math.max(a, b), 0) + Math.hypot(Math.max(a, 0), Math.max(b, 0)) - rd; };
export const torus = (cx, cy, cz, R, r, axis = 'y') => (x, y, z) => { const p = x - cx, q = y - cy, s = z - cz; const [u, v, w] = axis === 'y' ? [p, s, q] : axis === 'x' ? [q, s, p] : [p, q, s]; return Math.hypot(Math.hypot(u, v) - R, w) - r; };
export const tube = (pts, r) => { // tuyau le long d'une suite de points (courbe lissée)
  const P = spline(pts, 8), seg = []; for (let i = 1; i < P.length; i++) seg.push(cone(P[i - 1], P[i], r, r)); return union(...seg);
};
export function spline(pts, n = 8) { const o = []; const g = i => pts[clamp(i, 0, pts.length - 1)]; for (let i = 0; i < pts.length - 1; i++) for (let k = 0; k < n; k++) { const t = k / n, [a, b, c, d] = [g(i - 1), g(i), g(i + 1), g(i + 2)]; o.push(a.map((_, j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t))); } o.push(pts[pts.length - 1]); return o; }
// contour 2D (polygone convexe ou non) → distance signée ; sert à découper les plaques vues de face ou de côté
export const poly = (pts, r = 0) => (px, py) => {
  let d = 1e9, s = 1; const n = pts.length;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[j], ex = bx - ax, ey = by - ay, wx = px - ax, wy = py - ay, t = clamp((wx * ex + wy * ey) / (ex * ex + ey * ey)), dx = wx - ex * t, dy = wy - ey * t;
    d = Math.min(d, dx * dx + dy * dy); const c1 = py >= ay, c2 = py < by, c3 = ex * wy > ey * wx; if ((c1 && c2 && c3) || (!c1 && !c2 && !c3)) s = -s;
  }
  return s * Math.sqrt(d) - r;
};
export const line2 = (pts, w) => (px, py) => { let d = 1e9; for (let i = 1; i < pts.length; i++) { const [ax, ay] = pts[i - 1], [bx, by] = pts[i], ex = bx - ax, ey = by - ay, wx = px - ax, wy = py - ay, t = clamp((wx * ex + wy * ey) / (ex * ex + ey * ey)); d = Math.min(d, Math.hypot(wx - ex * t, wy - ey * t)); } return d - w; };

// ---------- opérations ----------
export const union = (...f) => f.length === 1 ? f[0] : (x, y, z) => { let d = 1e9; for (let i = 0; i < f.length; i++) { const v = f[i](x, y, z); if (v < d) d = v; } return d; };
export const sunion = (k, ...f) => (x, y, z) => { let d = f[0](x, y, z); for (let i = 1; i < f.length; i++) d = smin(d, f[i](x, y, z), k); return d; };
export const sub = (a, b, k = 0.004) => (x, y, z) => smax(a(x, y, z), -b(x, y, z), k);
export const inter = (a, b, k = 0.004) => (x, y, z) => smax(a(x, y, z), b(x, y, z), k);
export const mirror = f => (x, y, z) => f(Math.abs(x), y, z);
export const off = (f, r) => (x, y, z) => f(x, y, z) - r;
export const move = (f, dx, dy, dz) => (x, y, z) => f(x - dx, y - dy, z - dz);
export const rot = (f, rx = 0, ry = 0, rz = 0, c = [0, 0, 0]) => { // tourne la forme autour de c (ordre X puis Y puis Z)
  const [cx, sx, cy, sy, cz, sz] = [Math.cos(rx), Math.sin(rx), Math.cos(ry), Math.sin(ry), Math.cos(rz), Math.sin(rz)];
  return (X, Y, Z) => { let x = X - c[0], y = Y - c[1], z = Z - c[2], t; t = x * cz + y * sz; y = -x * sz + y * cz; x = t; t = x * cy - z * sy; z = x * sy + z * cy; x = t; t = y * cx + z * sx; z = -y * sx + z * cx; y = t; return f(x + c[0], y + c[1], z + c[2]); };
};
export const scale3 = (f, sx, sy, sz, c = [0, 0, 0]) => { const m = Math.min(sx, sy, sz); return (x, y, z) => f((x - c[0]) / sx + c[0], (y - c[1]) / sy + c[1], (z - c[2]) / sz + c[2]) * m; };
// coque posée sur un corps : épouse la surface `base` décalée de `o`, d'épaisseur `th`, découpée par `region`
export const shell = (base, o, th, region, bev = 0.004) => (x, y, z) => { const b = base(x, y, z) - o; const s = smax(b - th, -b - 0.012, 0.002); return s > 0.06 ? s : smax(s, region(x, y, z), bev); };
// régions : contour vu de face (z < 0 devant, > 0 derrière) ou de côté
export const front = (p2, zmax = 0.0, sym = true) => (x, y, z) => Math.max(p2(sym ? Math.abs(x) : x, y), z - zmax);
export const back = (p2, zmin = 0.0, sym = true) => (x, y, z) => Math.max(p2(sym ? Math.abs(x) : x, y), zmin - z);
export const side = (p2, xmin = 0.0) => (x, y, z) => Math.max(p2(z, y), xmin - x);

// ---------- bruit ----------
const H = (i, j, k) => { let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(k, 1274126177); h = Math.imul(h ^ (h >>> 13), 1103515245); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
export function noise(x, y, z) { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = x - i, g = y - j, h = z - k, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), w = h * h * (3 - 2 * h); return mix(mix(mix(H(i, j, k), H(i + 1, j, k), u), mix(H(i, j + 1, k), H(i + 1, j + 1, k), u), v), mix(mix(H(i, j, k + 1), H(i + 1, j, k + 1), u), mix(H(i, j + 1, k + 1), H(i + 1, j + 1, k + 1), u), v), w) * 2 - 1; }
// pli de tissu : crête douce qui fait le tour d'un membre, légèrement inclinée et irrégulière
export const fold = (x, y, z, f, tilt, seed) => { const a = noise(x * 9 + seed, y * 9, z * 9) * 1.3, v = Math.sin((y + (x * tilt + z * tilt * 0.7)) * f + a * 2.2 + seed * 1.7); return v > 0 ? Math.pow(v, 1.5) : v * 0.25; };

// ---------- maillage (surface nets) ----------
export function meshSDF(f, min, max, h) {
  const nx = Math.ceil((max[0] - min[0]) / h) + 3, ny = Math.ceil((max[1] - min[1]) / h) + 3, nz = Math.ceil((max[2] - min[2]) / h) + 3, ox = min[0] - h, oy = min[1] - h, oz = min[2] - h;
  const G = new Float32Array(nx * ny * nz).fill(1), B = 6, R = B * h * 0.87 * 1.35, at = (i, j, k) => i + nx * (j + ny * k);
  for (let k0 = 0; k0 < nz; k0 += B) for (let j0 = 0; j0 < ny; j0 += B) for (let i0 = 0; i0 < nx; i0 += B) {
    const c = f(ox + (i0 + B / 2) * h, oy + (j0 + B / 2) * h, oz + (k0 + B / 2) * h);
    const far = Math.abs(c) > R + h; for (let k = k0; k < Math.min(k0 + B, nz); k++) for (let j = j0; j < Math.min(j0 + B, ny); j++) for (let i = i0; i < Math.min(i0 + B, nx); i++) G[at(i, j, k)] = far ? c : f(ox + i * h, oy + j * h, oz + k * h);
  }
  const V = [], N = [], id = new Int32Array(nx * ny * nz).fill(-1), I = [];
  const C = [[0, 1], [0, 2], [0, 4], [1, 3], [1, 5], [2, 3], [2, 6], [3, 7], [4, 5], [4, 6], [5, 7], [6, 7]], g = new Float64Array(8);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let m = 0; for (let c = 0; c < 8; c++) { g[c] = G[at(i + (c & 1), j + (c >> 1 & 1), k + (c >> 2 & 1))]; if (g[c] < 0) m |= 1 << c; }
    if (m === 0 || m === 255) continue;
    let px = 0, py = 0, pz = 0, n = 0;
    for (const [a, b] of C) { if ((m >> a & 1) === (m >> b & 1)) continue; const t = g[a] / (g[a] - g[b]); px += mix(a & 1, b & 1, t); py += mix(a >> 1 & 1, b >> 1 & 1, t); pz += mix(a >> 2 & 1, b >> 2 & 1, t); n++; }
    let x = ox + (i + px / n) * h, y = oy + (j + py / n) * h, z = oz + (k + pz / n) * h, gx, gy, gz;
    for (let it = 0; it < 3; it++) { const e = h * 0.3, d = f(x, y, z); [gx, gy, gz] = grad(f, x, y, z, e); const s = clamp(d, -h * 0.6, h * 0.6) * (it < 2 ? 1 : 0); x -= gx * s; y -= gy * s; z -= gz * s; }
    id[at(i, j, k)] = V.length / 3; V.push(x, y, z); N.push(gx, gy, gz);
  }
  const quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (flip) I.push(a, c, b, a, d, c); else I.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = G[at(i, j, k)] < 0;
    if (s !== G[at(i + 1, j, k)] < 0) quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)], !s);
    if (s !== G[at(i, j + 1, k)] < 0) quad(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)], !s);
    if (s !== G[at(i, j, k + 1)] < 0) quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)], !s);
  }
  return { V, N, I };
}
export function grad(f, x, y, z, e) { let gx = f(x + e, y, z) - f(x - e, y, z), gy = f(x, y + e, z) - f(x, y - e, z), gz = f(x, y, z + e) - f(x, y, z - e); const l = Math.hypot(gx, gy, gz) || 1; return [gx / l, gy / l, gz / l]; }
