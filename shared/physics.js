// Physique et lancer de rayons partagés (client + serveur)
import { PLAYER } from './data.js';

export function overlaps(p, hw, h, b) {
  return p[0] + hw > b.min[0] && p[0] - hw < b.max[0] &&
         p[1] + h > b.min[1] && p[1] < b.max[1] &&
         p[2] + hw > b.min[2] && p[2] - hw < b.max[2];
}

// 1.60 : grille spatiale (XZ) pour ne tester que les boîtes proches au lieu de toutes (220 sur BELLEVUE).
// Purement une optimisation : les résultats sont identiques à la recherche exhaustive (même boîte touchée, même ordre).
const GRID = 8, GEPS = 1e-3;
export function indexBoxes(boxes) {
  if (!Array.isArray(boxes) || boxes.length < 24) return boxes;
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  for (const b of boxes) { if (b.min[0] < x0) x0 = b.min[0]; if (b.min[2] < z0) z0 = b.min[2]; if (b.max[0] > x1) x1 = b.max[0]; if (b.max[2] > z1) z1 = b.max[2]; }
  x0 -= 1; z0 -= 1; x1 += 1; z1 += 1;
  const nx = Math.max(1, Math.ceil((x1 - x0) / GRID)), nz = Math.max(1, Math.ceil((z1 - z0) / GRID));
  const cells = Array.from({ length: nx * nz }, () => []);
  const ci = (v, o, n) => Math.min(n - 1, Math.max(0, Math.floor((v - o) / GRID)));
  boxes.forEach((b, k) => {
    for (let j = ci(b.min[2] - GEPS, z0, nz); j <= ci(b.max[2] + GEPS, z0, nz); j++)
      for (let i = ci(b.min[0] - GEPS, x0, nx); i <= ci(b.max[0] + GEPS, x0, nx); i++) cells[j * nx + i].push(k);
  });
  Object.defineProperty(boxes, '_grid', { value: { x0, z0, nx, nz, cells, n: boxes.length, stamp: new Uint32Array(boxes.length), q: 0 }, configurable: true, writable: true, enumerable: false });
  return boxes;
}
// 1.94 : ajoute quelques boîtes mobiles (murs de glace) à une carte déjà indexée, sans refaire la grille : elles sont testées à part
export function withBoxes(base, extra) {
  const all = base.concat(extra), g = gridOf(base);
  if (g) Object.defineProperty(all, '_grid', { value: { ...g, n: all.length, fixed: base.length, stamp: new Uint32Array(all.length), q: 0 }, configurable: true, writable: true, enumerable: false });
  return all;
}
function gridOf(boxes) { const g = boxes && boxes._grid; return g && g.n === boxes.length ? g : null; }
function nextStamp(g) { if (++g.q > 4e9) { g.stamp.fill(0); g.q = 1; } return g.q; }
// boîtes pouvant toucher la zone [x0..x1] × [z0..z1], dans l'ordre d'origine
export function boxesNear(boxes, x0, z0, x1, z1) {
  const g = gridOf(boxes); if (!g) return boxes;
  const i0 = Math.max(0, Math.floor((x0 - g.x0) / GRID)), i1 = Math.min(g.nx - 1, Math.floor((x1 - g.x0) / GRID));
  const j0 = Math.max(0, Math.floor((z0 - g.z0) / GRID)), j1 = Math.min(g.nz - 1, Math.floor((z1 - g.z0) / GRID));
  if (!(i1 >= i0 && j1 >= j0)) return g.fixed === undefined ? [] : boxes.slice(g.fixed);
  if ((i1 - i0 + 1) * (j1 - j0 + 1) * 3 > g.nx * g.nz) return boxes;
  const q = nextStamp(g), ks = [];
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) for (const k of g.cells[j * g.nx + i]) if (g.stamp[k] !== q) { g.stamp[k] = q; ks.push(k); }
  ks.sort((a, b) => a - b);
  if (g.fixed !== undefined) for (let k = g.fixed; k < g.n; k++) ks.push(k);
  return ks.map(k => boxes[k]);
}

// Déplace pos (vec3, pieds) selon vel*dt avec collisions AABB. Retourne onGround.
export function collideMove(pos, vel, dt, boxes, hw = PLAYER.hw, h = PLAYER.h) {
  const speed = Math.hypot(vel[0], vel[1], vel[2]);
  if (gridOf(boxes)) {
    // 1.60 : seulement les boîtes proches ; si le joueur sort de la zone (cas d'un joueur coincé), on refait le calcul complet
    const r = hw + speed * dt + 0.5, lim = r - hw - 0.01, p0 = pos.slice(), v0 = vel.slice();
    const og = moveIn(pos, vel, dt, boxesNear(boxes, pos[0] - r, pos[2] - r, pos[0] + r, pos[2] + r), hw, h, speed, p0, lim);
    if (og !== null) return og;
    pos[0] = p0[0]; pos[1] = p0[1]; pos[2] = p0[2]; vel[0] = v0[0]; vel[1] = v0[1]; vel[2] = v0[2];
  }
  return moveIn(pos, vel, dt, boxes, hw, h, speed, null, 0);
}
function moveIn(pos, vel, dt, boxes, hw, h, speed, p0, lim) {
  const steps = Math.max(1, Math.ceil((speed * dt) / 0.3));
  const sdt = dt / steps;
  let onGround = false;
  for (let s = 0; s < steps; s++) {
    for (let axis of [0, 2, 1]) {
      const d = vel[axis] * sdt;
      if (!d) continue;
      pos[axis] += d;
      if (p0 && (Math.abs(pos[0] - p0[0]) > lim || Math.abs(pos[2] - p0[2]) > lim)) return null;
      for (const b of boxes) {
        if (!overlaps(pos, hw, h, b)) continue;
        if (axis === 1) {
          if (d < 0) { pos[1] = b.max[1]; onGround = true; } else pos[1] = b.min[1] - h;
          vel[1] = 0;
        } else {
          // petite marche : on monte automatiquement les rebords < 0.35
          if (b.max[1] - pos[1] <= 0.35 && b.max[1] - pos[1] > 0) {
            const old = pos[1]; pos[1] = b.max[1];
            if (boxes.some(o => overlaps(pos, hw, h, o))) pos[1] = old; else continue;
          }
          const ext = hw + 1e-4;
          pos[axis] = d > 0 ? b.min[axis] - ext : b.max[axis] + ext;
          vel[axis] = 0;
        }
        if (p0 && (Math.abs(pos[0] - p0[0]) > lim || Math.abs(pos[2] - p0[2]) > lim)) return null;
      }
      if (p0 && (Math.abs(pos[0] - p0[0]) > lim || Math.abs(pos[2] - p0[2]) > lim)) return null;
    }
    if (pos[1] <= 0) { pos[1] = 0; if (vel[1] < 0) vel[1] = 0; onGround = true; }
  }
  // détection du sol quand immobile verticalement
  if (!onGround) {
    const probe = [pos[0], pos[1] - 0.05, pos[2]];
    if (pos[1] <= 0.001) onGround = true;
    else for (const b of boxes) if (overlaps(probe, hw, h, b)) { onGround = true; break; }
  }
  return onGround;
}

// Expulse un joueur coincé dans une boîte (ex. mur posé sur lui)
export function depenetrate(pos, boxes, hw = PLAYER.hw, h = PLAYER.h) {
  for (const b of boxes) {
    if (!overlaps(pos, hw, h, b)) continue;
    const opts = [
      [0, b.min[0] - hw - 0.01], [0, b.max[0] + hw + 0.01],
      [2, b.min[2] - hw - 0.01], [2, b.max[2] + hw + 0.01],
      [1, b.max[1]],
    ];
    let best = null, bd = Infinity;
    for (const [ax, v] of opts) { const dd = Math.abs(pos[ax] - v); if (dd < bd) { bd = dd; best = [ax, v]; } }
    pos[best[0]] = best[1];
  }
}

export function rayAABB(o, d, min, max) {
  let tmin = -Infinity, tmax = Infinity;
  for (let a = 0; a < 3; a++) {
    if (Math.abs(d[a]) < 1e-9) {
      if (o[a] < min[a] || o[a] > max[a]) return Infinity;
    } else {
      let t1 = (min[a] - o[a]) / d[a], t2 = (max[a] - o[a]) / d[a];
      if (t1 > t2) { const t = t1; t1 = t2; t2 = t; }
      if (t1 > tmin) tmin = t1;
      if (t2 < tmax) tmax = t2;
      if (tmin > tmax) return Infinity;
    }
  }
  if (tmax < 0) return Infinity;
  return tmin >= 0 ? tmin : 0;
}

let castHit = null;
// distance du premier obstacle, sans créer d'objet (utilisé des milliers de fois par seconde par le serveur)
export function raycastT(o, d, maxT, boxes) {
  let best = maxT, hit = null;
  const g = gridOf(boxes);
  const fi = g ? Math.floor((o[0] - g.x0) / GRID) : -1, fj = g ? Math.floor((o[2] - g.z0) / GRID) : -1;
  if (g && fi >= 0 && fj >= 0 && fi < g.nx && fj < g.nz && Number.isFinite(maxT)) {
    // parcours des cases traversées par le rayon, dans l'ordre (Amanatides & Woo)
    let i = fi, j = fj, bestK = -1;
    const si = d[0] > 0 ? 1 : -1, sj = d[2] > 0 ? 1 : -1;
    const tdx = d[0] !== 0 ? GRID / Math.abs(d[0]) : Infinity, tdz = d[2] !== 0 ? GRID / Math.abs(d[2]) : Infinity;
    let tmx = d[0] !== 0 ? (g.x0 + (i + (d[0] > 0 ? 1 : 0)) * GRID - o[0]) / d[0] : Infinity;
    let tmz = d[2] !== 0 ? (g.z0 + (j + (d[2] > 0 ? 1 : 0)) * GRID - o[2]) / d[2] : Infinity;
    const q = nextStamp(g);
    for (;;) {
      for (const k of g.cells[j * g.nx + i]) {
        if (g.stamp[k] === q) continue; g.stamp[k] = q;
        const b = boxes[k], t = rayAABB(o, d, b.min, b.max);
        if (t < best || (t === best && hit && k < bestK)) { best = t; hit = b; bestK = k; }
      }
      const tExit = tmx < tmz ? tmx : tmz;
      if (best < tExit || tExit >= maxT) break;
      if (tmx < tmz) { i += si; tmx += tdx; } else { j += sj; tmz += tdz; }
      if (i < 0 || j < 0 || i >= g.nx || j >= g.nz) break;
    }
  } else {
    for (const b of boxes) {
      const t = rayAABB(o, d, b.min, b.max);
      if (t < best) { best = t; hit = b; }
    }
  }
  if (g && g.fixed !== undefined) for (let k = g.fixed; k < g.n; k++) { const b = boxes[k], t = rayAABB(o, d, b.min, b.max); if (t < best) { best = t; hit = b; } }
  if (d[1] < 0) { const t = -o[1] / d[1]; if (t >= 0 && t < best) { best = t; hit = FLOOR_HIT; } }
  castHit = hit;
  return best;
}
const FLOOR_HIT = Object.freeze({ kind: 'floor' });

export function raycastBoxes(o, d, maxT, boxes) {
  const best = raycastT(o, d, maxT, boxes), hit = castHit;
  return { t: best, box: hit === FLOOR_HIT ? { kind: 'floor' } : hit };
}

// 1.94 : vol d'une grenade, partagé : le joueur voit sa grenade partir tout de suite, le serveur calcule la même trajectoire
export function boxNormal(pt, b) {
  if (!b || !b.min) return [0, 1, 0]; // sol de la carte
  const d = [[pt[0] - b.min[0], [-1, 0, 0]], [b.max[0] - pt[0], [1, 0, 0]], [pt[1] - b.min[1], [0, -1, 0]], [b.max[1] - pt[1], [0, 1, 0]], [pt[2] - b.min[2], [0, 0, -1]], [b.max[2] - pt[2], [0, 0, 1]]];
  let best = d[0];
  for (const x of d) if (Math.abs(x[0]) < Math.abs(best[0])) best = x;
  return best[1];
}
export const THROW = { smoke: [17, 3, 2.2], molotov: [15, 3.5, 2.5], flash: [20, 2, 0.7], cryo: [17, 3, 2.2], frag: [17, 3.2, 2] }; // vitesse, élan vers le haut, mèche (s)
export function throwState(eye, dir, kind) {
  const [v, up] = THROW[kind];
  return { kind, pos: [eye[0] + dir[0] * 0.6, eye[1] + dir[1] * 0.6 - 0.1, eye[2] + dir[2] * 0.6], vel: [dir[0] * v, dir[1] * v + up, dir[2] * v], stopped: false };
}
// avance d'un pas ; rend 'land' quand un cocktail touche le sol, 'bounce' à chaque rebond, sinon null
export function flyNade(pr, dt, boxes) {
  if (pr.stopped) return null;
  const bounce = n => {
    const dot = pr.vel[0] * n[0] + pr.vel[1] * n[1] + pr.vel[2] * n[2];
    if (dot >= 0) return null;
    pr.vel = pr.vel.map((v, i) => (v - 2 * dot * n[i]) * 0.45);
    if (n[1] > 0.5) { pr.vel[0] *= 0.7; pr.vel[2] *= 0.7; if (Math.hypot(...pr.vel) < 1.2) { pr.stopped = true; pr.vel = [0, 0, 0]; } }
    return 'bounce';
  };
  let ev = null; pr.vel[1] -= 18 * dt;
  const step = pr.vel.map(v => v * dt), len = Math.hypot(...step);
  if (!(len > 0)) return null;
  const dir = step.map(v => v / len), r = raycastBoxes(pr.pos, dir, len, boxes);
  if (r.t < len) {
    const t = Math.max(0, r.t - 0.08); pr.pos = pr.pos.map((v, i) => v + dir[i] * t);
    const n = boxNormal(pr.pos, r.box);
    if (pr.kind === 'molotov' && n[1] > 0.5) return 'land';
    ev = bounce(n);
  } else pr.pos = pr.pos.map((v, i) => v + step[i]);
  if (pr.pos[1] <= 0.06 && pr.vel[1] < 0) { pr.pos[1] = 0.06; if (pr.kind === 'molotov') return 'land'; ev = bounce([0, 1, 0]) || ev; }
  return ev;
}

export function raySphere(o, d, c, r) {
  const ox = o[0] - c[0], oy = o[1] - c[1], oz = o[2] - c[2];
  const b = ox * d[0] + oy * d[1] + oz * d[2];
  const cc = ox * ox + oy * oy + oz * oz - r * r;
  const disc = b * b - cc;
  if (disc < 0) return Infinity;
  const s = Math.sqrt(disc);
  const t = -b - s;
  if (t >= 0) return t;
  if (-b + s >= 0) return 0;
  return Infinity;
}

export function hitboxes(p, crouch) {
  const h = crouch ? PLAYER.hCrouch : PLAYER.h;
  const x = p[0], y = p[1], z = p[2];
  return [
    { zone: 'head', min: [x - 0.2, y + h - 0.36, z - 0.2], max: [x + 0.2, y + h, z + 0.2] },
    { zone: 'body', min: [x - 0.36, y + h * 0.45, z - 0.36], max: [x + 0.36, y + h - 0.36, z + 0.36] },
    { zone: 'legs', min: [x - 0.3, y, z - 0.3], max: [x + 0.3, y + h * 0.45, z + 0.3] },
  ];
}

export function dirFromAngles(yaw, pitch) {
  const cp = Math.cos(pitch);
  return [-Math.sin(yaw) * cp, Math.sin(pitch), -Math.cos(yaw) * cp];
}

export function norm(v) {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
}

export function groundHeight(x, z, y, boxes) {
  let g = 0;
  for (const b of boxesNear(boxes, x - GEPS, z - GEPS, x + GEPS, z + GEPS)) {
    if (x >= b.min[0] && x <= b.max[0] && z >= b.min[2] && z <= b.max[2] && b.max[1] <= y + 0.2 && b.max[1] > g) g = b.max[1];
  }
  return g;
}
