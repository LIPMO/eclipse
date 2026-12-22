// 1.90 : corps habillé (tissu) et pièces d'équipement communes. Voir sdf.mjs pour le repère.
import { clamp, mix, ss, smin, smax, gauss, sphere, ellipsoid, cone, box, cyl, torus, tube, poly, line2, union, sunion, sub, inter, mirror, off, move, rot, scale3, shell, front, back, side, noise, fold } from './sdf.mjs';

// matières (index dans la palette de l'agent, voir public/js/agents3d.js)
export const CL = 0, CL2 = 1, ACC = 2, NEU = 3, DRK = 4, MET = 5, RUB = 6, GLO = 7, TEAM = 8, VIS = 9, LEA = 10, SKN = 11, HAI = 12, ACD = 13;

// ---------- squelette (pose de repos : bras écartés de 40°) ----------
export const BONES = ['pelvis', 'upper', 'head', 'armL', 'foreL', 'handL', 'armR', 'foreR', 'handR', 'legL', 'kneeL', 'footL', 'legR', 'kneeR', 'footR', 'cape1', 'cape2'];
export const B = Object.fromEntries(BONES.map((b, i) => [b, i]));
export const TH = 40 * Math.PI / 180, SY = 1.395, UP = 0.275, FO = 0.25; // écartement, hauteur d'épaule, longueurs bras / avant-bras
export const HIPY = 0.9, KNEEY = 0.495, ANKY = 0.1, HEADY = 1.635;
export const shoulderX = o => 0.178 * (o.sh || 1), hipX = o => 0.092 * (o.hip || 1);

// repère « bras qui pend » (côté droit, x positif) : l'épaule est à (sx, SY), le bras descend selon -Y
export const armSpace = (f, sx) => { const c = Math.cos(TH), s = Math.sin(TH); return (x, y, z) => { const dx = Math.abs(x) - sx, dy = y - SY; return f(dx * c + dy * s, -dx * s + dy * c, z); }; };

export function makeBody(o) {
  const bulk = o.bulk || 1, fem = o.fem || 0, sx = shoulderX(o), hx = hipX(o), loose = o.loose ?? 0.5, pl = 0.014 * loose; // ampleur du pantalon
  const wz = mix(0.098, 0.088, fem) * bulk, wx = mix(0.132, 0.112, fem) * bulk, hw = mix(0.15, 0.155, fem) * Math.sqrt(bulk);
  // torse sans plis : sert aussi de support aux plaques d'armure
  const torso = sunion(0.06,
    ellipsoid(0, 1.235, 0.004, mix(0.166, 0.146, fem) * bulk, 0.2, mix(0.118, 0.106, fem) * bulk),
    ellipsoid(0, 1.03, 0.0, wx, 0.15, wz),
    ellipsoid(0, 0.925, 0.006, hw, 0.115, 0.112 * bulk));
  const shoulders = mirror(sunion(0.05, cone([0.03, 1.4, 0.008], [sx - 0.008, 1.392, 0.004], 0.058 * bulk, 0.058 * bulk), cone([0.035, 1.49, 0.012], [sx - 0.05, 1.418, 0.014], 0.035, 0.045 * bulk)));
  const chest = mirror(fem ? ellipsoid(0.064, 1.268, -0.062, 0.066, 0.066, 0.056) : ellipsoid(0.072 * bulk, 1.3, -0.052, 0.084 * bulk, 0.066, 0.066 * bulk));
  const glute = mirror(ellipsoid(0.068, 0.9, 0.055, 0.082, 0.09, 0.075));
  const neck = cone([0, 1.44, 0.014], [0, 1.56, 0.0], 0.054, 0.05);
  const T = (x, y, z) => { let d = torso(x, y, z); d = smin(d, shoulders(x, y, z), 0.055); d = smin(d, chest(x, y, z), 0.04); d = smin(d, glute(x, y, z), 0.05); return smin(d, neck(x, y, z), 0.04); };
  const th = 0.083 * Math.sqrt(bulk) + pl, kn = 0.056 + pl, an = 0.045 + pl * 0.8;
  const leg = mirror(sunion(0.03, cone([hx, HIPY - 0.02, 0.004], [hx + 0.008, KNEEY, -0.004], th, kn), cone([hx + 0.008, KNEEY, -0.004], [hx + 0.01, ANKY, 0.012], kn, an), ellipsoid(hx + 0.008, 0.375, 0.026, 0.052 + pl * 0.7, 0.115, 0.05 + pl * 0.6), ellipsoid(hx, 0.71, -0.018, 0.075 + pl, 0.15, 0.074 + pl)));
  const ub = 0.05 * Math.sqrt(bulk) + pl * 0.45, armH = sunion(0.02, cone([0.0, 0.0, 0.002], [0, -UP, 0.004], ub + 0.004, 0.04 + pl * 0.5), cone([0, -UP, 0.004], [0, -UP - FO, -0.002], 0.041 + pl * 0.5, 0.03 + pl * 0.3), ellipsoid(0.008, -0.03, 0.002, 0.062 * bulk, 0.075, 0.062 * bulk), ellipsoid(0, -UP - 0.075, 0, 0.044, 0.085, 0.043));
  const arm = armSpace(armH, sx);
  const smooth = (x, y, z) => { let d = T(x, y, z); if (y < 1.05) d = smin(d, leg(x, y, z), 0.028); return y > 0.75 ? smin(d, arm(x, y, z), 0.035) : d; };
  // plis du tissu : genoux, chevilles, entrejambe, coudes, taille
  const amp = o.folds ?? 1, c = Math.cos(TH), s = Math.sin(TH);
  const cloth = (x, y, z) => {
    let d = smooth(x, y, z); if (Math.abs(d) > 0.03) return d;
    const ax = Math.abs(x), S = x < 0 ? 3 : 11, dx = ax - sx, dy = y - SY, v = -dx * s + dy * c, u = dx * c + dy * s; let k = 0;
    const isArm = v < -0.05 && Math.abs(u) < 0.09;
    if (isArm) k = (gauss(v + UP - 0.02, 0.05) * 0.006 + gauss(v + UP + FO - 0.05, 0.05) * 0.0055 + 0.0015) * fold(u, v, z, 105, 0.5, S);
    else if (y < 0.86) k = (gauss(y - KNEEY - 0.03, 0.05) * 0.0045 + gauss(y - 0.22, 0.06) * 0.008 + gauss(y - 0.8, 0.06) * 0.0045 + 0.0018) * (0.5 + loose) * fold(ax - hx, y, z, y < 0.4 ? 88 : 70, y > 0.65 ? 0.9 : 0.35, S);
    else k = (gauss(y - 1.06, 0.06) * 0.0042 + 0.0012) * fold(ax, y, z, 82, 0.35, 5);
    return d - k * amp;
  };
  return { smooth, cloth, torso: T, leg, arm, armH, sx, hx, o, th, kn, an };
}

// poids des os pour un point du corps : [osA, osB, poidsA]
export function bodyWeight(bd, x, y, z) {
  const s = Math.sin(TH), c = Math.cos(TH), ax = Math.abs(x), R = x >= 0, dx = ax - bd.sx, dy = y - SY, u = dx * c + dy * s, v = -dx * s + dy * c, a = R ? B.armR : B.armL, l = R ? B.legR : B.legL;
  const inArm = u > -0.085 && Math.abs(u) < 0.13 && v < 0.09 && (dx > -0.045);
  if (inArm && y > 0.85) {
    if (v < -UP - FO + 0.03) return [a + 2, a + 1, ss(-UP - FO + 0.03, -UP - FO - 0.03, v)];
    if (v < -UP + 0.05) return [a + 1, a, ss(-UP + 0.05, -UP - 0.05, v)];
    return [a, B.upper, ss(-0.05, 0.05, dx * 0.9 - v * 0.55 + 0.005)];
  }
  if (y < 0.93) {
    if (y < ANKY + 0.06) return [l + 2, l + 1, ss(ANKY + 0.06, ANKY, y)];
    if (y < KNEEY + 0.06) return [l + 1, l, ss(KNEEY + 0.06, KNEEY - 0.06, y)];
    return [l, B.pelvis, ss(0.93, 0.79, y) * ss(-0.012, 0.03, ax)];
  }
  if (y < 1.1) return [B.upper, B.pelvis, ss(0.92, 1.08, y)];
  return y > 1.45 && ax < 0.08 ? [B.head, B.upper, ss(1.46, 1.56, y)] : [B.upper, B.pelvis, 1];
}

// ---------- pièces communes ----------
// chaque pièce : { f: distance, min, max, h: taille de maille, bone, mat (index ou fonction), mir: copie miroir, tag: 'pack' | 'crest' }
const armBox = (sx, v0, v1, r) => { // boîte englobante d'une zone du bras (v0 > v1 : le long du bras) dans le repère du monde, côté droit
  const s = Math.sin(TH), c = Math.cos(TH), xs = [], ys = []; for (const v of [v0, v1]) for (const u of [-r, r]) { xs.push(sx + u * c - v * s); ys.push(SY + u * s + v * c); }
  return [[Math.min(...xs) - 0.005, Math.min(...ys) - 0.005, -r - 0.01], [Math.max(...xs) + 0.005, Math.max(...ys) + 0.005, r + 0.01]];
};
export const K = {
  // --- mains gantées, doigts refermés sur une poignée ---
  gloves(bd, { mat = RUB, knuck = DRK, cuff = CL2 } = {}) {
    const y0 = -UP - FO, w = [];
    const palm = sunion(0.014, box(0.002, y0 - 0.05, -0.002, 0.02, 0.042, 0.038, 0.016), cone([0, y0 + 0.01, 0], [0, y0 - 0.02, 0], 0.031, 0.028));
    for (let i = 0; i < 4; i++) { const z = -0.03 + i * 0.0195, l = [0.9, 1, 0.96, 0.82][i]; w.push(sunion(0.006, cone([0.008, y0 - 0.088, z], [-0.012, y0 - 0.088 - 0.026 * l, z], 0.0108, 0.0104), cone([-0.012, y0 - 0.088 - 0.026 * l, z], [-0.036, y0 - 0.1 - 0.008 * l, z], 0.0104, 0.0098), cone([-0.036, y0 - 0.1 - 0.008 * l, z], [-0.036, y0 - 0.078, z], 0.0098, 0.0088))); }
    w.push(sunion(0.008, cone([-0.004, y0 - 0.03, -0.034], [-0.022, y0 - 0.062, -0.052], 0.0135, 0.0115), cone([-0.022, y0 - 0.062, -0.052], [-0.04, y0 - 0.082, -0.044], 0.0115, 0.0098)));
    const hand = sunion(0.007, palm, ...w), kn = box(0.021, y0 - 0.062, 0.0, 0.007, 0.02, 0.034, 0.005), cf = sub(cyl(0, y0 + 0.012, 0, 0.041, 0.026, 0.008), cyl(0, y0 + 0.05, 0, 0.034, 0.02, 0.004)), [mn, mx] = armBox(bd.sx, y0 + 0.05, y0 - 0.14, 0.066);
    const all = union(hand, kn, cf), f = armSpace(all, bd.sx), kf = armSpace(kn, bd.sx), cff = armSpace(cf, bd.sx);
    return [{ f, min: mn, max: mx, h: 0.0032, bone: B.handR, mir: true, mat: (x, y, z) => kf(x, y, z) < 0.0015 ? knuck : cff(x, y, z) < 0.0015 ? cuff : mat }];
  },
  // --- bottes de combat : tige, coque de pointe, semelle crantée, sangles ---
  boots(bd, { mat = DRK, toe = NEU, sole = RUB, h = 0.27, strap = RUB, glow = false } = {}) {
    const x = bd.hx + 0.01, foot = sunion(0.03, ellipsoid(x + 0.003, 0.062, -0.085, 0.05, 0.048, 0.098), ellipsoid(x, 0.07, 0.022, 0.045, 0.06, 0.055), cone([x, 0.1, 0.014], [x, h - 0.03, 0.014], 0.054, 0.063));
    const topc = cyl(x, h - 0.012, 0.014, 0.071, 0.018, 0.009), so0 = (X, Y, Z) => Math.max(foot(X, 0.06, Z) - 0.007 + Math.abs(Y - 0.018) * 0.12, Math.abs(Y - 0.018) - 0.018);
    const sol = (X, Y, Z) => { const g = Math.abs(((Z * 34) % 1 + 1) % 1 - 0.5) - 0.18; return smax(so0(X, Y, Z), -Math.max(-g * 0.02 + 0.001, Y - 0.009), 0.002); };
    const cap = (X, Y, Z) => smax(smax(foot(X, Y, Z) - 0.008, -(foot(X, Y, Z) + 0.004), 0.002), Z + 0.098 + (Y - 0.05) * 0.5, 0.005);
    const heel = (X, Y, Z) => smax(smax(foot(X, Y, Z) - 0.008, Y - 0.105, 0.004), 0.03 - Z, 0.005);
    const st = [0.115, 0.165].map((y, i) => (X, Y, Z) => smax(foot(X, Y, Z) - 0.007, Math.abs(Y - y + (Z + 0.02) * (i ? 0.1 : 0.35)) - 0.011, 0.003)), bk = [0.115, 0.165].map(y => box(x + 0.062, y, -0.01, 0.007, 0.012, 0.014, 0.003));
    const f = union((X, Y, Z) => smax(foot(X, Y, Z), -(Y - 0.012), 0.004), sol, topc, cap, heel, ...st, ...bk);
    const m = (X, Y, Z) => { const E = 0.0014; const p = (g, v) => g(X, Y, Z) < E ? v : -1; for (const [g, v] of [[cap, toe], [heel, toe], [bk[0], MET], [bk[1], MET], [st[0], strap], [st[1], strap]]) { const r = p(g, v); if (r >= 0) return r; } return Y < 0.037 && so0(X, Y, Z) < E + 0.004 ? (glow && Y > 0.024 ? GLO : sole) : topc(X, Y, Z) < E ? strap : mat; };
    return [{ f, min: [x - 0.085, -0.006, -0.2], max: [x + 0.085, h + 0.015, 0.1], h: 0.0042, bone: B.footR, mir: true, mat: m, w: (X, Y) => [B.footR, B.kneeR, ss(0.16, 0.09, Y)] }];
  },
  // --- genouillères articulées ---
  knees(bd, { mat = ACC, trim = DRK, big = 1 } = {}) {
    const x = bd.hx + 0.008, base = bd.leg, reg = front(move(poly([[-0.045, -0.055], [0, -0.075], [0.045, -0.055], [0.05, 0.02], [0.03, 0.06], [-0.03, 0.06], [-0.05, 0.02]].map(p => [p[0] * big, p[1] * big]), 0.004), x, KNEEY, 0), -0.012, true);
    const plate = shell(base, 0.012, 0.017, reg, 0.007), up = shell(base, 0.007, 0.012, front(move(poly([[-0.05, 0.05], [0.05, 0.05], [0.042, 0.095], [-0.042, 0.095]], 0.003), x, KNEEY, 0), -0.01), 0.004), ridge = shell(base, 0.022, 0.014, front(move(poly([[-0.016, -0.05], [0.016, -0.05], [0.02, 0.03], [-0.02, 0.03]], 0.002), x, KNEEY, 0), -0.02), 0.005);
    const st = [0.045, -0.05].map(dy => (X, Y, Z) => smax(base(X, Y, Z) - 0.007, Math.abs(Y - KNEEY - dy) - 0.009, 0.003)), f = union(plate, up, ridge, ...st);
    return [{ f, min: [x - 0.1, KNEEY - 0.1, -0.13], max: [x + 0.1, KNEEY + 0.115, 0.1], h: 0.004, bone: B.kneeR, mir: true, mat: (X, Y, Z) => ridge(X, Y, Z) < 0.0014 ? trim : plate(X, Y, Z) < 0.0014 ? mat : up(X, Y, Z) < 0.0014 ? trim : RUB, w: (X, Y) => [B.kneeR, B.legR, ss(KNEEY + 0.09, KNEEY - 0.01, Y)] }];
  },
  // --- plaques de cuisse et de tibia ---
  thigh(bd, { mat = NEU, line = GLO, y0 = 0.62, y1 = 0.79 } = {}) {
    const x = bd.hx, reg = (X, Y, Z) => { const a = Math.atan2(Math.abs(X) - x, -Z - 0.002) * 0.085; return poly([[-0.02, y0 + 0.02], [0.03, y0], [0.1, y0 + 0.03], [0.115, y1 - 0.02], [0.07, y1], [0.0, y1 - 0.03]], 0.004)(a, Y); };
    const p = shell(bd.leg, 0.008, 0.014, reg, 0.006), gr = shell(bd.leg, 0.018, 0.02, (X, Y, Z) => { const a = Math.atan2(Math.abs(X) - x, -Z) * 0.085; return line2([[0.03, y0 + 0.035], [0.075, y0 + 0.05], [0.082, y1 - 0.04]], 0.0035)(a, Y); }, 0.001);
    const f = sub(p, gr, 0.002);
    return [{ f, min: [x - 0.06, y0 - 0.02, -0.14], max: [x + 0.14, y1 + 0.02, 0.1], h: 0.0042, bone: B.legR, mir: true, mat: (X, Y, Z) => gr(X, Y, Z) < 0.002 ? line : mat }];
  },
  shin(bd, { mat = NEU, mid = ACC, glow = true } = {}) {
    const x = bd.hx + 0.009, reg = front(move(poly([[-0.036, 0.255], [0.036, 0.255], [0.05, 0.37], [0.034, 0.425], [-0.034, 0.425], [-0.05, 0.37]], 0.004), x, 0, 0), -0.004), p = shell(bd.leg, 0.01, 0.015, reg, 0.006), r = shell(bd.leg, 0.022, 0.01, front(move(poly([[-0.012, 0.265], [0.012, 0.265], [0.018, 0.4], [-0.018, 0.4]], 0.002), x, 0, 0), -0.01), 0.004), g = shell(bd.leg, 0.021, 0.02, front(move(line2([[-0.026, 0.3], [-0.032, 0.37]], 0.003), x, 0, 0), -0.01, false), 0.001);
    const st = (X, Y, Z) => smax(bd.leg(X, Y, Z) - 0.007, Math.abs(Y - 0.33) - 0.01, 0.003), f = union(p, r, st);
    return [{ f, min: [x - 0.09, 0.235, -0.12], max: [x + 0.09, 0.445, 0.1], h: 0.0042, bone: B.kneeR, mir: true, mat: (X, Y, Z) => r(X, Y, Z) < 0.0014 ? mid : p(X, Y, Z) < 0.0014 ? (glow && Math.abs(Math.abs(X) - x - 0.03) < 0.0035 && Y > 0.3 && Y < 0.37 ? GLO : mat) : RUB }];
  },
  // --- ceinture : boucle, pochettes, étui de cuisse ---
  belt(bd, { mat = LEA, pouch = LEA, buckle = MET, pouches = 4, holster = true } = {}) {
    const T = bd.smooth, y = 0.965, band = (X, Y, Z) => smax(smax(T(X, Y, Z) - 0.014, -(T(X, Y, Z) - 0.0), 0.002), Math.abs(Y - y - Z * 0.05) - 0.021, 0.004), bz = -0.115 * (bd.o.bulk || 1), bk = union(box(0, y, bz - 0.01, 0.031, 0.024, 0.012, 0.005)), bk2 = box(0, y, bz - 0.021, 0.017, 0.012, 0.006, 0.003), parts = [band, bk, bk2], pp = [];
    const ring = [[0.42, 1], [0.85, 1], [1.55, 0.8], [2.2, 1], [2.75, 1]].slice(0, pouches); for (const [a, k] of ring) { const px = Math.sin(a) * 0.165 * (bd.o.bulk || 1), pz = -Math.cos(a) * 0.135; const b = rot(union(box(0, 0, 0, 0.029 * k, 0.04, 0.021, 0.008), box(0, 0.025, -0.003, 0.031 * k, 0.019, 0.022, 0.006)), 0, -a, 0), q = mirror(move(b, px, y - 0.022, pz)); pp.push(q); }
    const f = union(...parts, ...pp), btn = pp.length ? union(...pp) : () => 1;
    const out = [{ f, min: [-0.235, 0.89, -0.19], max: [0.235, 1.02, 0.18], h: 0.0042, bone: B.pelvis, mat: (X, Y, Z) => bk2(X, Y, Z) < 0.0014 ? GLO : bk(X, Y, Z) < 0.0014 ? buckle : btn(X, Y, Z) < 0.0014 ? pouch : mat }];
    if (holster) { const hx = bd.hx + bd.th + 0.012, hs = rot(sunion(0.008, box(hx, 0.735, 0.0, 0.016, 0.075, 0.032, 0.01), box(hx, 0.79, 0.015, 0.014, 0.03, 0.042, 0.008)), 0.12, 0, -0.03, [hx, 0.76, 0]), gun = rot(union(box(hx, 0.825, 0.026, 0.0115, 0.035, 0.017, 0.005), box(hx, 0.83, -0.004, 0.012, 0.014, 0.03, 0.004)), 0.12, 0, -0.03, [hx, 0.76, 0]), st = [0.72, 0.78].map(q => (X, Y, Z) => X < 0 ? 1 : smax(bd.leg(X, Y, Z) - 0.007, Math.abs(Y - q) - 0.009, 0.003)), g = union(hs, gun, ...st);
      out.push({ f: g, min: [0.0, 0.64, -0.13], max: [hx + 0.05, 0.89, 0.13], h: 0.0042, bone: B.legR, mat: (X, Y, Z) => gun(X, Y, Z) < 0.0014 ? DRK : hs(X, Y, Z) < 0.0014 ? RUB : RUB }); }
    return out;
  },
  // --- avant-bras : brassard, écran ou bobines ---
  bracer(bd, { mat = NEU, trim = ACC, kind = 'plate', lift = 0 } = {}) { // lift : épaisseur de la manche dessous
    const e = -UP, parts = [], P2 = [], A = lift ? (u, v, z) => bd.armH(u, v, z) - lift : bd.armH, reg = (p, umin = 0) => (u, v, z) => Math.max(p(z, v), umin - u);
    const pl = shell(A, 0.007, 0.015, reg(poly([[-0.036, e - 0.045], [0.036, e - 0.045], [0.042, e - 0.09], [0.032, e - 0.2], [-0.032, e - 0.2], [-0.042, e - 0.09]], 0.003), 0.004), 0.005); parts.push([pl, mat]);
    const el = shell(A, 0.008, 0.014, (u, v, z) => Math.hypot(v - e, z * 0.95) - 0.034 + Math.max(0, 0.006 - u) * 3, 0.006); parts.push([el, mat]);
    if (kind === 'screen') { P2.push([box(0.06, e - 0.125, 0, 0.014, 0.042, 0.027, 0.004), DRK]); P2.push([box(0.0735, e - 0.125, 0, 0.003, 0.032, 0.018, 0.0015), GLO]); }
    if (kind === 'coil') for (let i = 0; i < 4; i++) P2.push([torus(0, e - 0.075 - i * 0.034, 0, 0.053 - i * 0.003, 0.0062), i % 2 ? GLO : MET]);
    if (kind === 'blade') { P2.push([rot(sub(box(0.06, e - 0.15, 0.0, 0.0045, 0.14, 0.021, 0.003), (u, v, z) => (z + 0.021) * 0.9 - (v - e + 0.05) * -0.14 - 0.006), 0, 0, 0), MET]); P2.push([box(0.052, e - 0.09, 0, 0.012, 0.035, 0.014, 0.004), DRK]); }
    if (kind === 'vent') for (let i = 0; i < 3; i++) P2.push([box(0.05, e - 0.095 - i * 0.03, 0, 0.007, 0.008, 0.023, 0.003), i === 1 ? GLO : DRK]);
    if (kind === 'plate') { P2.push([box(0.049, e - 0.12, 0, 0.007, 0.05, 0.011, 0.004), trim]); }
    if (kind === 'shield') { P2.push([(u, v, z) => { const q = poly([[-0.075, e - 0.0], [0.075, e - 0.0], [0.085, e - 0.12], [0.0, e - 0.25], [-0.085, e - 0.12]], 0.01)(z, v); return smax(q, Math.abs(u - 0.066 + (z * z + (v - e + 0.1) ** 2) * 1.1) - 0.008, 0.005); }, mat]); P2.push([(u, v, z) => { const q = Math.abs(poly([[-0.05, e - 0.02], [0.05, e - 0.02], [0.06, e - 0.11], [0.0, e - 0.2], [-0.06, e - 0.11]], 0.004)(z, v)) - 0.004; return smax(q, Math.abs(u - 0.072 + (z * z + (v - e + 0.1) ** 2) * 1.1) - 0.006, 0.002); }, GLO]); }
    for (const [g, m] of P2) parts.push([lift && kind !== 'coil' ? (u, v, z) => g(u - lift, v, z) : lift ? (u, v, z) => g(u, v, z) - lift * 0.8 : g, m]);
    const f = union(...parts.map(p => p[0])), [mn, mx] = armBox(bd.sx, e + 0.06, kind === 'blade' ? e - 0.31 : e - 0.26, 0.1), PF = parts.map(p => [armSpace(p[0], bd.sx), p[1]]);
    return [{ f: armSpace(f, bd.sx), min: mn, max: mx, h: 0.0038, bone: B.foreR, mir: true, mat: (x, y, z) => { let b = 1e9, m = mat; for (const [g, v] of PF) { const d = g(x, y, z) - (v === GLO ? 0.0012 : 0); if (d < b) { b = d; m = v; } } return m; } }];
  },
  // --- épaulières (posées sur le corps habillé ; lift : épaisseur de la veste dessous) ---
  shoulder(bd, { mat = ACC, trim = DRK, kind = 'round', only = null, glow = true, lift = 0.0 } = {}) {
    const parts = [], c = Math.cos(TH), s = Math.sin(TH), uv = (x, y) => { const dx = Math.abs(x) - bd.sx, dy = y - SY; return [dx * c + dy * s, -dx * s + dy * c]; };
    const sh = (o, th, reg, bev, m) => parts.push([shell(bd.smooth, o + lift, th, (x, y, z) => { const [u, v] = uv(x, y); return reg(u, v, z); }, bev), m]), loc = (f, m) => parts.push([(x, y, z) => { const [u, v] = uv(x, y); return f(u - lift * 0.8, v - lift * 0.5, z); }, m]);
    if (kind === 'round') { sh(0.007, 0.02, (u, v, z) => ellipsoid(0.055, 0.0, 0, 0.092, 0.092, 0.082)(u, v, z), 0.008, mat); sh(0.006, 0.013, (u, v, z) => Math.max(Math.abs(v + 0.118) - 0.021, 0.0 - u, Math.abs(z) - 0.052), 0.004, trim); if (glow) sh(0.022, 0.008, (u, v, z) => Math.max(Math.abs(v + 0.05) - 0.0038, 0.012 - u, Math.abs(z) - 0.042), 0.0015, GLO); }
    if (kind === 'block') { loc(rot(sub(box(0.052, 0.024, 0, 0.066, 0.072, 0.085, 0.022), box(-0.03, -0.06, 0, 0.085, 0.078, 0.066, 0.03)), 0, 0, 0.12), mat); loc(rot(box(0.108, 0.004, 0, 0.014, 0.05, 0.058, 0.008), 0, 0, 0.12), trim); if (glow) loc(rot(box(0.121, 0.004, 0, 0.004, 0.032, 0.007, 0.002), 0, 0, 0.12), GLO); }
    if (kind === 'layer') for (let i = 0; i < 3; i++) sh(0.006 + (2 - i) * 0.006, 0.012, (u, v, z) => Math.max(ellipsoid(0.04, 0.02 - i * 0.047, 0, 0.1, 0.05, 0.075 - i * 0.006)(u, v, z), -0.02 - u), 0.005, i === 1 ? trim : mat);
    if (kind === 'spike') { sh(0.007, 0.018, (u, v, z) => ellipsoid(0.055, 0.01, 0, 0.085, 0.078, 0.075)(u, v, z), 0.007, mat); for (const [z, h] of [[-0.035, 0.09], [0.0, 0.125], [0.036, 0.085]]) loc(rot((u, v, w) => { const t = clamp((v - 0.045) / h); return Math.max(Math.abs(u - 0.035) + Math.abs(w - z) - 0.021 * (1 - t), 0.03 - v, v - 0.045 - h) * 0.7; }, 0, 0, -0.5, [0.03, 0.03, z]), GLO); }
    if (kind === 'light') sh(0.005, 0.013, (u, v, z) => Math.max(poly([[-0.05, 0.03], [0.05, 0.03], [0.056, -0.05], [0.0, -0.11], [-0.056, -0.05]], 0.004)(z, v), -0.005 - u), 0.005, mat);
    const f = union(...parts.map(p => p[0])), [mn, mx] = armBox(bd.sx, 0.2, -0.17, 0.15);
    const pc = { f, min: mn, max: mx, h: 0.0044, bone: B.armR, mir: only == null, mat: pick(parts, mat), w: () => [B.armR, B.upper, 0.7] }; if (only === 'L') pc.flip = true; return [pc];
  },
  // --- plastrons ---
  chest(bd, { kind = 'plate', mat = NEU, mat2 = ACC, trim = DRK, core = GLO, lift = 0 } = {}) {
    const T = lift ? (x, y, z) => bd.torso(x, y, z) - lift : bd.torso, P = [], bz = bd.o.bulk || 1;
    const F = (p, o, th, m, bev = 0.006, zm = 0.0, sym = true) => P.push([shell(T, o, th, front(p, zm, sym), bev), m]), K2 = (p, o, th, m, bev = 0.006, sym = true) => P.push([shell(T, o, th, back(p, 0.01, sym), bev), m]);
    if (kind === 'plate') { // plastron en deux pans avec noyau lumineux
      F(poly([[0.012, 1.385], [0.075, 1.4], [0.128, 1.37], [0.142 * bz, 1.27], [0.115, 1.19], [0.03, 1.165], [0.012, 1.2]], 0.003), 0.008, 0.026, mat, 0.009);
      F(poly([[0.045, 1.35], [0.105, 1.35], [0.115, 1.275], [0.06, 1.255]], 0.003), 0.03, 0.009, mat2, 0.004);
      F(poly([[0, 1.355], [0.016, 1.35], [0.02, 1.22], [0, 1.19]], 0.002), 0.012, 0.016, trim, 0.004); F(poly([[0, 1.335], [0.007, 1.33], [0.007, 1.245], [0, 1.235]], 0.001), 0.024, 0.008, core, 0.002);
      for (let i = 0; i < 3; i++) F(poly([[0, 1.15 - i * 0.047], [0.1 - i * 0.008, 1.158 - i * 0.047], [0.094 - i * 0.008, 1.12 - i * 0.047], [0, 1.108 - i * 0.047]], 0.002), 0.007, 0.012, i === 1 ? trim : mat, 0.005);
    } else if (kind === 'vest') { // gilet tactique : grande plaque, porte-chargeurs, radio
      F(poly([[0, 1.39], [0.06, 1.395], [0.105, 1.355], [0.13 * bz, 1.27], [0.13 * bz, 1.08], [0, 1.07]], 0.004), 0.01, 0.028, mat, 0.01);
      for (const x of [0, 0.078]) P.push([mirror(box(x, 1.135, -0.165 * bz + x * x * 2.2, 0.034, 0.053, 0.019, 0.008)), LEA], [mirror(box(x, 1.176, -0.168 * bz + x * x * 2.2, 0.036, 0.017, 0.021, 0.006)), trim]);
      P.push([box(-0.09, 1.3, -0.152 * bz, 0.021, 0.036, 0.016, 0.006), trim], [box(-0.1, 1.38, -0.142 * bz, 0.0035, 0.06, 0.0035, 0.002), RUB], [box(0.07, 1.315, -0.166 * bz, 0.036, 0.017, 0.005, 0.003), mat2], [box(0.07, 1.315, -0.1705 * bz, 0.026, 0.0045, 0.003, 0.001), core]);
    } else if (kind === 'harness') { // harnais croisé avec noyau rond
      F(poly([[0.0, 1.31], [0.05, 1.37], [0.1, 1.395], [0.135, 1.36], [0.1, 1.31], [0.03, 1.225], [0.0, 1.2]], 0.003), 0.008, 0.02, mat, 0.007);
      F(poly([[0.055, 1.24], [0.12, 1.29], [0.142 * bz, 1.25], [0.125, 1.17], [0.06, 1.15]], 0.003), 0.007, 0.016, mat2, 0.006);
      { const L = -lift; P.push([cyl(0, 1.262, -0.142 * bz + L, 0.04, 0.016, 0.006, 'z'), trim], [torus(0, 1.262, -0.158 * bz + L, 0.03, 0.005, 'z'), MET], [cyl(0, 1.262, -0.152 * bz + L, 0.024, 0.011, 0.006, 'z'), core]); }
      F(line2([[0.0, 1.2], [0.0, 1.0]], 0.012), 0.004, 0.01, trim, 0.003); F(line2([[0.0, 1.11], [0.16, 1.08]], 0.014), 0.004, 0.01, trim, 0.003);
    } else if (kind === 'heavy') { // cuirasse épaisse
      F(poly([[0, 1.4], [0.08, 1.41], [0.14, 1.375], [0.16 * bz, 1.26], [0.13, 1.16], [0.05, 1.12], [0, 1.115]], 0.004), 0.01, 0.042, mat, 0.014);
      F(poly([[0.0, 1.375], [0.045, 1.37], [0.02, 1.2], [0.0, 1.17]], 0.003), 0.045, 0.013, mat2, 0.006); F(line2([[0.055, 1.345], [0.115, 1.33], [0.12, 1.25]], 0.0045), 0.05, 0.006, core, 0.0015);
      for (let i = 0; i < 2; i++) F(poly([[0, 1.1 - i * 0.055], [0.12, 1.115 - i * 0.055], [0.115, 1.07 - i * 0.055], [0, 1.05 - i * 0.055]], 0.003), 0.009, 0.02, i ? trim : mat2, 0.007);
    } else if (kind === 'sleek') { // plastron fin asymétrique
      F(poly([[-0.13, 1.36], [-0.05, 1.4], [0.02, 1.33], [0.11, 1.24], [0.1, 1.17], [0.0, 1.14], [-0.1, 1.18], [-0.14, 1.26]], 0.003), 0.007, 0.017, mat, 0.006, 0, false);
      F(poly([[0.045, 1.4], [0.125, 1.37], [0.138, 1.28], [0.115, 1.262], [0.038, 1.342]], 0.003), 0.007, 0.017, mat2, 0.006, 0, false); F(line2([[0.03, 1.375], [0.13, 1.22]], 0.0042), 0.012, 0.012, core, 0.002, 0, false);
      F(poly([[0.0, 1.115], [0.085, 1.13], [0.08, 1.04], [0.0, 1.01]], 0.003), 0.005, 0.01, trim, 0.004);
    }
    K2(poly([[0, 1.4], [0.09, 1.39], [0.135, 1.3], [0.11, 1.17], [0, 1.14]], 0.004), 0.009, 0.022, mat, 0.008); K2(poly([[0, 1.36], [0.03, 1.35], [0.022, 1.0], [0, 1.0]], 0.003), 0.026, 0.012, trim, 0.005);
    for (const s of [1]) P.push([(X, Y, Z) => smax(smax(T(X, Y, Z) - 0.013, -(T(X, Y, Z)), 0.002), Math.abs(Math.abs(X) - 0.098 + (Y - 1.4) * 0.12) - 0.019 + Math.max(0, 1.3 - Y) * 3, 0.003), RUB]); // bretelles
    P.push([(X, Y, Z) => smax(T(X, Y, Z) - 0.011, Math.abs(Y - 1.2 - Math.abs(Z) * 0.05) - 0.018, 0.003), RUB]); // sangle latérale
    P.push([box(0.085, 1.415, -0.075 * bz, 0.02, 0.009, 0.014, 0.004), TEAM], [box(0, 1.33, 0.155 * bz, 0.05, 0.008, 0.012, 0.003), TEAM]);
    return [{ f: union(...P.map(p => p[0])), min: [-0.215 * Math.max(1, bz), 0.96, -0.235], max: [0.215 * Math.max(1, bz), 1.48, 0.19], h: 0.0042, bone: B.upper, mat: pick(P, mat) }];
  },
  // --- cols ---
  collar(bd, { kind = 'ring', mat = CL2, trim = ACC } = {}) {
    const P = [];
    if (kind === 'ring') { const r = (X, Y, Z) => { const a = Math.hypot(X, (Z - 0.008) * 0.95), h = 0.036 + 0.02 * ss(-0.05, 0.06, Z); return smax(Math.abs(a - 0.076 - (Y - 1.47) * 0.16) - 0.008, Math.abs(Y - 1.462 - h * 0.35) - h, 0.006); }; P.push([r, mat], [torus(0, 1.437, 0.008, 0.084, 0.0085), trim]); }
    if (kind === 'high') { const r = (X, Y, Z) => { const a = Math.hypot(X, Z - 0.012), an = Math.atan2(X, -Z), h = 0.055 + 0.028 * ss(0.4, 1.4, Math.abs(an)); return smax(smax(Math.abs(a - 0.088 - (Y - 1.45) * 0.28) - 0.008, Math.abs(Y - 1.46 - h * 0.4) - h, 0.006), 0.32 - Math.abs(an) - (1.44 - Y) * 0, 0.012) ; }; P.push([r, mat]); P.push([torus(0, 1.432, 0.012, 0.088, 0.009), trim]); }
    if (kind === 'scarf') { const f1 = (X, Y, Z) => { const a = Math.atan2(X, -Z), n = fold(X, Y, Z, 120, 0.8, 4) * 0.005, y = 1.462 + 0.016 * Math.sin(a * 2 + 1) - 0.012 * Math.cos(a); return Math.hypot(Math.hypot(X, Z - 0.006) - 0.083, (Y - y) * 0.72) - 0.03 - n; }, f2 = (X, Y, Z) => { const a = Math.atan2(X, -Z), n = fold(X, Y, Z, 130, -0.8, 9) * 0.004; return Math.hypot(Math.hypot(X, Z - 0.004) - 0.074, (Y - 1.51 + 0.012 * Math.sin(a + 2)) * 0.8) - 0.022 - n; }; P.push([sunion(0.01, f1, f2), mat]); }
    if (kind === 'fur') { const n = (X, Y, Z) => noise(X * 85, Y * 60, Z * 85) * 0.011 + noise(X * 190, Y * 150, Z * 190) * 0.005; P.push([(X, Y, Z) => (Math.hypot(Math.hypot(X, Z - 0.012) - 0.1, (Y - 1.468 - (Z > 0 ? Z * 0.4 : 0)) * 0.9) - 0.036 - n(X, Y, Z)) * 0.6, HAI]); }
    return [{ f: union(...P.map(p => p[0])), min: [-0.165, 1.385, -0.155], max: [0.165, 1.58, 0.18], h: 0.0042, bone: B.upper, mat: pick(P, mat), w: (x, y) => [B.head, B.upper, 0.35 * ss(1.46, 1.55, y)] }];
  },
};
export function pick(P, def) { return (x, y, z) => { let b = 1e9, m = def; for (const [g, v] of P) { const d = g(x, y, z) - (v === GLO || v === TEAM ? 0.0012 : 0); if (d < b) { b = d; m = v; } } return m; }; }
export { armBox };
