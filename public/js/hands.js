// 1.86 : vraies mains pour la vue à la première personne. Main nue : peau (pores, paume plus claire, articulations rougies),
// dos de la main bombé avec tendons et veines, jointures saillantes, doigts effilés qui s'enroulent phalange par phalange
// autour de la prise, ongles, pouce charnu, index sur la détente. Avant-bras musclé (long supinateur, fléchisseurs, os du
// poignet, veines) et manche selon la tenue : bras tatoués et bracelets (Asphalte), sweat retroussé (Urbain), manche
// camouflage (Commando), combinaison et brassard blindé lumineux (tenues d'agent). Le couteau est tenu par une vraie main.
// Repère de construction (main droite) : axe de la prise = +Y, dos de la main vers +X, les doigts passent devant (-Z) vers -X,
// le talon de la main et le pouce sont derrière (+Z). La main gauche est la même main en miroir.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { poresNormal, fabric, armSkin, plainSkin } from './human.js';

const V3 = THREE.Vector3, TAU = Math.PI * 2;
const sm = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
const gs = (d, s) => Math.exp(-(d * d) / (2 * s * s));
const lerp = (a, b, t) => a + (b - a) * t;
const keys = k => y => { if (y <= k[0][0]) return k[0][1]; for (let i = 1; i < k.length; i++) if (y <= k[i][0]) return k[i - 1][1] + (k[i][1] - k[i - 1][1]) * sm((y - k[i - 1][0]) / (k[i][0] - k[i - 1][0])); return k[k.length - 1][1]; };
const rng = seed => { let s = seed % 2147483646 + 1; return () => (s = (s * 16807) % 2147483647) / 2147483647; };
const WHITE = new THREE.Color(1, 1, 1);

// ---------- textures et matériaux (créés une fois par apparence) ----------
let VN = null;
function veinsNormal() { // pores + veines en relief (u = tour du bras, dos de l'avant-bras au milieu ; v = le long du bras)
  if (VN) return VN;
  const S = 256, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'), R = rng(17);
  g.fillStyle = '#808080'; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(0,0,0,${0.1 + R() * 0.18})`; g.fillRect(R() * S, R() * S, 1.3, 1.3); }
  g.filter = 'blur(2.5px)'; g.strokeStyle = 'rgba(255,255,255,0.8)'; g.lineCap = g.lineJoin = 'round';
  const vein = (w, pts) => { g.lineWidth = w; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x * S, y * S) : g.moveTo(x * S, y * S))); g.stroke(); };
  vein(5, [[0.4, 1.02], [0.43, 0.8], [0.39, 0.6], [0.42, 0.4], [0.47, 0.18], [0.45, -0.02]]);
  vein(4, [[0.6, 1.02], [0.62, 0.76], [0.57, 0.55], [0.61, 0.3], [0.64, -0.02]]);
  vein(3.5, [[0.42, 0.62], [0.49, 0.53], [0.57, 0.5]]); vein(3, [[0.43, 0.3], [0.36, 0.18], [0.3, 0.05]]);
  vein(4, [[0.14, 1.02], [0.18, 0.6], [0.13, 0.2], [0.15, -0.02]]); vein(3.5, [[0.86, 0.92], [0.83, 0.4], [0.86, 0.1]]);
  g.filter = 'none';
  const src = g.getImageData(0, 0, S, S).data, img = g.createImageData(S, S), H = (x, y) => src[(((y + S) % S) * S + ((x + S) % S)) * 4] / 255;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const nx = (H(x - 1, y) - H(x + 1, y)) * 2.2, ny = (H(x, y + 1) - H(x, y - 1)) * 2.2, l = Math.hypot(nx, ny, 1), i = (y * S + x) * 4;
    img.data[i] = (nx / l * 0.5 + 0.5) * 255; img.data[i + 1] = (ny / l * 0.5 + 0.5) * 255; img.data[i + 2] = (1 / l * 0.5 + 0.5) * 255; img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  VN = new THREE.CanvasTexture(c); VN.wrapS = VN.wrapT = THREE.RepeatWrapping; return VN;
}
const MC = new Map();
function mats(L) {
  const key = [L.style, L.tone, L.suit, L.armor, L.glow, L.team].join('|');
  if (MC.has(key)) return MC.get(key);
  const tone = new THREE.Color(L.tone), warm = tone.clone().multiplyScalar(0.07), pores = poresNormal();
  const S = o => new THREE.MeshStandardMaterial({ roughness: 0.5, metalness: 0, ...o });
  const fab = (kind, color, rep, o = {}) => { const f = fabric(kind), map = f.map.clone(), nm = f.normalMap.clone(); map.repeat.set(rep[0], rep[1]); nm.repeat.set(rep[0], rep[1]); map.needsUpdate = nm.needsUpdate = true; return S({ map, normalMap: nm, normalScale: new THREE.Vector2(0.75, 0.75), color, roughness: 0.93, ...o }); };
  const m = {
    skin: S({ vertexColors: true, normalMap: pores, normalScale: new THREE.Vector2(0.42, 0.42), roughness: 0.47, emissive: warm }),
    nail: S({ color: tone.clone().lerp(new THREE.Color('#e9b9ae'), 0.4), roughness: 0.28, emissive: warm }),
    fore: S({ map: L.style === 'street' ? armSkin(L.tone, 'fore') : plainSkin(L.tone), normalMap: veinsNormal(), normalScale: new THREE.Vector2(0.75, 0.75), roughness: 0.5, emissive: warm }),
    up: S({ map: L.style === 'street' ? armSkin(L.tone, 'up') : plainSkin(L.tone), normalMap: pores, normalScale: new THREE.Vector2(0.4, 0.4), roughness: 0.52, emissive: warm }),
    metal: S({ color: '#dadde3', metalness: 1, roughness: 0.2 }),
    team: S({ color: L.team, emissive: L.team, emissiveIntensity: 0.3, roughness: 0.42 }),
    dark: S({ color: '#1c1d20', roughness: 0.72 }),
  };
  if (L.style === 'urban') { m.sleeve = fab('fleece', '#4a4e57', [3, 3]); m.cuff = fab('rib', '#40444c', [14, 1]); }
  else if (L.style === 'commando') { m.sleeve = fab('camo', '#ffffff', [3.2, 4.4]); m.cuff = fab('camo', '#cfcfcf', [3.2, 1]); }
  else if (L.style === 'agent') { m.sleeve = fab('ripstop', L.suit, [9, 12]); m.cuff = m.dark; m.armor = S({ color: L.armor, metalness: 0.55, roughness: 0.3 }); m.glow = S({ color: L.glow, emissive: L.glow, emissiveIntensity: 1.5 }); }
  MC.set(key, m); return m;
}
function skinColors(tone) {
  const t = new THREE.Color(tone);
  return { tone: t, palm: t.clone().lerp(new THREE.Color('#efc3ad'), 0.34), red: t.clone().lerp(new THREE.Color('#b04c45'), 0.26) };
}

// ---------- outils géométriques ----------
function paint(g, fn) { // couleur par sommet (espace linéaire) : fn(position, normale) → couleur
  const p = g.attributes.position, n = g.attributes.normal, c = new Float32Array(p.count * 3), P = new V3(), N = new V3();
  for (let i = 0; i < p.count; i++) { P.fromBufferAttribute(p, i); N.fromBufferAttribute(n, i); const col = fn(P, N); c[i * 3] = col.r; c[i * 3 + 1] = col.g; c[i * 3 + 2] = col.b; }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g;
}
function frameOf(axis, hint) { // repère orthonormé direct : y = axe, z = indice orthogonalisé, x = y × z
  const y = axis.clone().normalize(), z = hint.clone().addScaledVector(y, -hint.dot(y));
  if (z.lengthSq() < 1e-10) z.set(Math.abs(y.x) < 0.9 ? 1 : 0, Math.abs(y.x) < 0.9 ? 0 : 1, 0).addScaledVector(y, -(Math.abs(y.x) < 0.9 ? y.x : y.y));
  z.normalize(); return [new V3().crossVectors(y, z), y, z];
}
function place(g, o, F, sx = 1, sy = 1, sz = 1) { // pose une géométrie (normales analytiques) dans un repère, avec une échelle par axe
  const p = g.attributes.position, n = g.attributes.normal, v = new V3();
  for (let i = 0; i < p.count; i++) {
    v.copy(o).addScaledVector(F[0], p.getX(i) * sx).addScaledVector(F[1], p.getY(i) * sy).addScaledVector(F[2], p.getZ(i) * sz); p.setXYZ(i, v.x, v.y, v.z);
    v.set(0, 0, 0).addScaledVector(F[0], n.getX(i) / sx).addScaledVector(F[1], n.getY(i) / sy).addScaledVector(F[2], n.getZ(i) / sz).normalize(); n.setXYZ(i, v.x, v.y, v.z);
  }
  return g;
}
function tcap(A, B, r0, r1, dorsal, seg = 12) { // phalange : capsule effilée de A (rayon r0) à B (rayon r1), un peu aplatie côté dos
  const d = new V3().subVectors(B, A), L = Math.max(1e-4, d.length()), pts = [];
  for (let i = 0; i <= 4; i++) { const t = -Math.PI / 2 + i / 4 * Math.PI / 2; pts.push(new THREE.Vector2(Math.max(1e-5, r0 * Math.cos(t)), r0 * Math.sin(t))); }
  for (let i = 1; i < 4; i++) pts.push(new THREE.Vector2(lerp(r0, r1, i / 4), L * i / 4));
  for (let i = 0; i <= 4; i++) { const t = i / 4 * Math.PI / 2; pts.push(new THREE.Vector2(Math.max(1e-5, r1 * Math.cos(t)), L + r1 * Math.sin(t))); }
  const F = frameOf(d, dorsal);
  return place(new THREE.LatheGeometry(pts, seg), A, [F[0], F[1], F[2]], 1.07, 1, 0.9);
}
const ellip = (c, F, rx, ry, rz, ws = 12, hs = 9) => place(new THREE.SphereGeometry(1, ws, hs), c, F, rx, ry, rz);
// surface balayée : pt(u, θ) pour u ∈ [0, 1] (le long) et θ (le tour) ; coutures lissées ; couleur optionnelle col(u, θ)
function loft(us, nr, pt, { th0 = 0, vflip = false, col = null } = {}) {
  const ns = us.length - 1, cnt = (ns + 1) * (nr + 1), pos = new Float32Array(cnt * 3), uv = new Float32Array(cnt * 2), cl = col ? new Float32Array(cnt * 3) : null, idx = [];
  for (let i = 0; i <= ns; i++) for (let j = 0; j <= nr; j++) {
    const th = th0 + TAU * j / nr, q = pt(us[i], th), k = i * (nr + 1) + j;
    pos[k * 3] = q.x; pos[k * 3 + 1] = q.y; pos[k * 3 + 2] = q.z; uv[k * 2] = j / nr; uv[k * 2 + 1] = vflip ? 1 - us[i] : us[i];
    if (cl) { const c = col(us[i], th); cl[k * 3] = c.r; cl[k * 3 + 1] = c.g; cl[k * 3 + 2] = c.b; }
  }
  for (let i = 0; i < ns; i++) for (let j = 0; j < nr; j++) { const a = i * (nr + 1) + j, b = a + 1, c = a + nr + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); if (cl) g.setAttribute('color', new THREE.BufferAttribute(cl, 3));
  g.setIndex(idx); g.computeVertexNormals();
  const n = g.attributes.normal; for (let i = 0; i <= ns; i++) { const a = i * (nr + 1), b = a + nr, x = n.getX(a) + n.getX(b), y = n.getY(a) + n.getY(b), z = n.getZ(a) + n.getZ(b), l = Math.hypot(x, y, z) || 1; n.setXYZ(a, x / l, y / l, z / l); n.setXYZ(b, x / l, y / l, z / l); }
  return g;
}
const range = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => lerp(a, b, i / n));
function flipIdx(g) { const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; } g.index.needsUpdate = true; }

// ---------- la main ----------
const FING = [ // index, majeur, annulaire, auriculaire : angle de l'articulation sur la prise, hauteur, longueurs et rayons des phalanges
  { phi: -0.84, y: 0.0335, len: [0.048, 0.028, 0.022], r: [0.0107, 0.0099, 0.009], dy: 0.0003 },
  { phi: -0.79, y: 0.0123, len: [0.052, 0.032, 0.0235], r: [0.011, 0.0101, 0.0092], dy: -0.0008 },
  { phi: -0.74, y: -0.0085, len: [0.049, 0.03, 0.0225], r: [0.0105, 0.0096, 0.0088], dy: -0.0012 },
  { phi: -0.64, y: -0.0278, len: [0.039, 0.0225, 0.0195], r: [0.0094, 0.0087, 0.0079], dy: -0.0018 },
];
function buildHand({ a, b, trigger, cup, arm, C }) {
  const parts = { skin: [], nail: [] };
  const P = (phi, off, y) => new V3((a + off) * Math.cos(phi), y, (b + off) * Math.sin(phi));
  const out = v => new V3(v.x / (a + 0.012) ** 2, 0, v.z / (b + 0.012) ** 2).normalize(); // direction qui s'éloigne de la prise
  const col = (pf, red) => C.tone.clone().lerp(C.palm, pf).lerp(C.red, red);
  const skinPaint = (g, red = 0) => { parts.skin.push(paint(g, (p, n) => col(sm((0.12 - n.dot(out(p))) / 0.7), red))); };
  // chaîne de phalanges qui s'enroule autour de la prise (sens dir), en partant de l'articulation K
  const chain = (K, phi, y, lens, radii, dir, dy) => {
    let p = K; const segs = [];
    for (let k = 0; k < lens.length; k++) {
      const off = radii[k] + 0.0008; let q = p;
      for (let s = 0; s < 900; s++) { phi += dir * 0.005; q = P(phi, off, y + dy * (k + 1)); if (q.distanceTo(p) >= lens[k]) break; }
      segs.push([p, q]); p = q;
    }
    return segs;
  };
  const finger = (segs, radii, dorsalOf, tip = 0.86) => {
    segs.forEach(([p, q], k) => {
      const last = k === segs.length - 1, r0 = radii[k], r1 = last ? radii[k] * tip : radii[k + 1], D = dorsalOf(p.clone().lerp(q, 0.5)), d = q.clone().sub(p);
      skinPaint(tcap(p, q, r0, r1, D), last ? 0.08 : 0);
      if (k > 0) skinPaint(ellip(p.clone().addScaledVector(D, 0.0009), frameOf(d, D), r0 * 1.0, r0 * 1.08, r0 * 0.96, 10, 7), 0.12); // articulation
      if (last) { const F = frameOf(d, D), rm = lerp(r0, r1, 0.6); parts.nail.push(ellip(p.clone().addScaledVector(d, 0.64).addScaledVector(F[2], rm * 0.72), F, rm * 0.7, d.length() * 0.27, rm * 0.33, 12, 8)); } // ongle
    });
  };
  // doigts (l'index va sur la détente pour la main qui tire)
  const Ks = FING.map(f => P(f.phi, 0.0134, f.y));
  FING.forEach((f, i) => {
    let segs;
    if (i === 0 && trigger) { const k = Ks[0], p1 = k.clone().add(new V3(-0.006, 0.004, -0.044)), p2 = p1.clone().add(new V3(-0.019, -0.003, -0.013)), p3 = p2.clone().add(new V3(-0.012, -0.009, 0.004)); segs = [[k, p1], [p1, p2], [p2, p3]]; }
    else segs = chain(Ks[i], f.phi, f.y, f.len, f.r, -1, f.dy);
    finger(segs, f.r, m => (i === 0 && trigger ? out(m).multiplyScalar(0.5).add(new V3(0, 1, 0)).normalize() : out(m)));
    skinPaint(ellip(Ks[i].clone().addScaledVector(out(Ks[i]), 0.0034), frameOf(segs[0][1].clone().sub(Ks[i]), out(Ks[i])), f.r[0] * 1.06, f.r[0] * 1.12, f.r[0] * 0.98, 12, 8), 0.16); // jointure
  });
  // corps de la main : du poignet (u = 0) aux jointures (u = 1), section arrondie (dos bombé, paume pleine), tendons et veines
  const C3 = Ks.reduce((s, k) => s.add(k), new V3()).multiplyScalar(0.25), C2 = P(0.02, 0.0148, -0.004), C1 = P(0.62, 0.0175, -0.014), C0 = C1.clone().addScaledVector(arm, 0.04);
  const curve = new THREE.CatmullRomCurve3([C0, C1, C2, C3], false, 'centripetal'), Nk = [out(C1), out(C1), out(C2), out(C3)];
  const hwK = [0.031, 0.039, 0.0435, Ks[0].distanceTo(Ks[3]) / 2 + 0.0103], htK = [0.0198, 0.016, 0.0138, 0.013];
  const uk = Ks.map(k => (k.y - C3.y) / hwK[3]);
  const station = u => {
    const t = Math.min(1, u), c = curve.getPoint(t), T = curve.getTangent(t), k = Math.min(2.999, t * 3), i = Math.floor(k), f = sm(k - i);
    const n = Nk[i].clone().lerp(Nk[i + 1], f); n.addScaledVector(T, -n.dot(T)).normalize(); const w = new V3().crossVectors(n, T).normalize();
    let hw = lerp(hwK[i], hwK[i + 1], f), ht = lerp(htK[i], htK[i + 1], f);
    if (u > 1) { const ph = Math.min(1, (u - 1) / 0.1) * Math.PI / 2; c.addScaledVector(T, 0.0085 * Math.sin(ph)); hw *= Math.pow(Math.cos(ph), 0.45); ht *= Math.cos(ph); }
    return { c, n, w, hw, ht };
  };
  const ridge = (u, x) => { if (u > 1) return 0; let r = 0; const win = sm((u - 0.2) / 0.3) * (1 - sm((u - 0.93) / 0.07)); for (const k of uk) r += 0.0011 * gs(x - lerp(0.3 * k, k, sm((u - 0.1) / 0.9)), 0.085); const v = 0.0008 * (gs(x - lerp(0.12, 0.52, u), 0.04) + gs(x - lerp(-0.18, -0.48, u), 0.04)) * sm(u / 0.15) * (1 - sm((u - 0.72) / 0.1)); return r * win + v; };
  const us = [...range(0, 1, 24).slice(0, -1), ...range(1, 1.1, 4)];
  const body = loft(us, 30, (u, th) => {
    const S = station(u), cs = Math.cos(th), sn = Math.sin(th), x = Math.sign(cs) * Math.pow(Math.abs(cs), 0.7);
    let y = sn >= 0 ? S.ht * Math.pow(sn, 0.85) : -S.ht * Math.pow(-sn, 0.55); if (sn > 0) y += ridge(u, x) * sn * sn;
    return S.c.clone().addScaledVector(S.w, x * S.hw).addScaledVector(S.n, y);
  }, { col: (u, th) => col(sm((0.1 - Math.sin(th)) / 0.6), 0.1 * sm((u - 0.9) / 0.1) * Math.max(0, Math.sin(th))) });
  parts.skin.push(body);
  // pouce : base charnue (métacarpe + éminence thénar) depuis le poignet, puis deux phalanges et l'ongle
  const s2 = station(0.2), TB = s2.c.clone().addScaledVector(s2.w, s2.hw * 0.5).addScaledVector(s2.n, -s2.ht * 0.15);
  let TM, tsegs;
  if (cup) { TM = P(0.25, 0.0136, 0.037); const t1 = TM.clone().add(new V3(-0.004, 0.004, -0.036)), t2 = t1.clone().add(new V3(-0.004, 0.002, -0.03)); tsegs = [[TM, t1], [t1, t2]]; }
  else { TM = P(1.2, 0.0136, 0.0375); tsegs = chain(TM, 1.2, 0.0375, [0.037, 0.031], [0.0127, 0.0118], 1, 0.0045); }
  skinPaint(tcap(TB, TM, 0.0182, 0.0138, out(TB.clone().lerp(TM, 0.5))));
  finger(tsegs, [0.0127, 0.0118], out, 0.88);
  const s0 = station(0);
  return { parts, wrist: { c: C0, w: s0.w, n: s0.n } };
}

// ---------- avant-bras, coude, bras et manches (dans le repère de la vue) ----------
function buildArm({ W, E, wv, nv, side, L, M, put }) {
  const A = E.clone().sub(W).normalize(), P0 = W.clone().addScaledVector(A, -0.012), len = P0.distanceTo(E);
  const wR = wv.clone().addScaledVector(A, -wv.dot(A)).normalize(), nR = new V3().crossVectors(A, wR);
  const dS = Math.sign(nR.dot(nv)) || 1, thD = dS * Math.PI / 2, th0 = thD + Math.PI; // dos de l'avant-bras ; couture côté paume
  const rF = keys([[0, 0.0285], [0.07, 0.0296], [0.22, 0.0352], [0.42, 0.047], [0.62, 0.0565], [0.82, 0.0605], [1, 0.0575]]);
  const ex = s => lerp(1.27, 1.03, sm(s / 0.8)), ey = s => lerp(0.79, 0.97, sm(s / 0.8)), cosd = (th, c) => Math.max(0, Math.cos(th - c));
  const thB = thD * 0.5, thF = -dS * 2.1, thU = dS * 2.45; // long supinateur (dos, côté pouce), fléchisseurs (paume), os du poignet (côté auriculaire)
  const bulge = (s, th) => 0.0085 * gs(s - 0.66, 0.17) * cosd(th, thB) ** 2 + 0.0046 * gs(s - 0.58, 0.2) * cosd(th, thF) ** 2 + 0.0027 * gs(s - 0.07, 0.03) * cosd(th, thU) ** 6;
  const ring = (s, th, d) => { const r = rF(s), cs = Math.cos(th), sn = Math.sin(th); return P0.clone().addScaledVector(A, len * s).addScaledVector(wR, cs * (r * ex(s) + d)).addScaledVector(nR, sn * (r * ey(s) + d)); };
  // tronçon de s0 à s1 ; off = épaisseur au-dessus de la peau (fondue à zéro au début si ramp) ; band = bord arrondi des deux côtés
  const seg = (s0, s1, n, mat, off = 0, extra = null, o = {}) => put(mat, loft(range(0, 1, n), o.nr || 30, (u, th) => {
    const s = lerp(s0, s1, u); let d = off; if (o.ramp) d *= sm(u / o.ramp); if (o.band) d = d * Math.pow(Math.sin(Math.PI * u), 0.3) - 0.0006;
    return ring(s, th, d + bulge(s, th) + (extra ? extra(s, th, u) : 0));
  }, { th0, vflip: !!o.vflip }));
  const st = L.style;
  if (st === 'street') seg(0, 1, 40, M.fore, 0, null, { vflip: true });
  else if (st === 'urban') {
    seg(0, 0.56, 22, M.fore, 0, null, { vflip: true });
    seg(0.46, 1, 26, M.sleeve, 0.017, (s, th) => 0.0045 * Math.sin(s * 72 + Math.sin(th * 2 + s * 9) * 1.6) * sm((s - 0.5) / 0.08), { ramp: 0.06 }); // manche retroussée, plis
    seg(0.43, 0.51, 4, M.cuff, 0.021, null, { band: true }); // bord-côte
  } else if (st === 'commando') {
    seg(0, 0.1, 5, M.fore, 0, null, { vflip: true });
    seg(0.06, 1, 34, M.sleeve, 0.0095, (s, th) => 0.0022 * Math.sin(s * 48 + Math.sin(th * 3) * 1.2), { ramp: 0.05 });
    seg(0.045, 0.115, 4, M.cuff, 0.0135, null, { band: true });
    const vc = ring(0.08, thD, 0.016), F = frameOf(A, nR.clone().multiplyScalar(dS)); put(M.dark, ellip(vc, F, 0.016, 0.017, 0.0025, 10, 6)); // patte auto-agrippante
  } else { // tenues d'agent : combinaison, manchette, brassard blindé avec liseré lumineux
    seg(0, 0.085, 4, M.fore, 0, null, { vflip: true });
    seg(0.05, 1, 34, M.sleeve, 0.008, (s, th) => 0.0012 * Math.sin(s * 40 + th * 2), { ramp: 0.05 });
    seg(0.035, 0.08, 3, M.cuff, 0.0108, null, { band: true });
    seg(0.15, 0.6, 20, M.armor, 0.005, (s, th) => 0.0125 * sm((Math.cos(th - thD) - 0.12) / 0.3) * sm((s - 0.15) / 0.035) * sm((0.6 - s) / 0.035), { nr: 40 });
    const g0 = ring(0.2, thD, 0.0182 + bulge(0.2, thD)), g1 = ring(0.55, thD, 0.0182 + bulge(0.55, thD)); put(M.glow, tcap(g0, g1, 0.0017, 0.0017, nR.clone().multiplyScalar(dS), 8));
  }
  // bracelets au poignet (tenues sans manche jusqu'au poignet)
  if (st === 'street' || st === 'urban') {
    if (side === 'L') seg(0.072, 0.108, 3, M.team, 0.0034, null, { band: true });
    else if (st === 'street') { // gourmette en argent : maillons alternés le long du poignet
      const n = 26, sB = 0.09;
      for (let k = 0; k < n; k++) {
        const th = th0 + k / n * TAU, p = ring(sB, th, 0.0026 + bulge(sB, th)), t = ring(sB, th + 0.01, 0.0026 + bulge(sB, th + 0.01)).sub(p).normalize(), rad = p.clone().sub(P0.clone().addScaledVector(A, len * sB)).normalize();
        const tg = new THREE.TorusGeometry(0.0034, 0.0011, 5, 10); put(M.metal, place(tg, p, frameOf(t, k % 2 ? A : rad), 1, 1.4, 1));
      }
    }
  }
  // coude et bras (en grande partie hors de l'écran) : peau tatouée (Asphalte) ou manche
  const sleeveOff = st === 'street' ? 0 : st === 'urban' ? 0.017 : st === 'commando' ? 0.0095 : 0.008, upM = st === 'street' ? M.up : M.sleeve;
  const S = side === 'R' ? new V3(-0.06, 0.03, 0.6) : new V3(-0.42, 0.03, 0.58), U = S.clone().sub(E), lu = Math.min(0.34, U.length()); U.normalize();
  const eR = rF(1) + sleeveOff; put(upM, ellip(E, frameOf(A, nR), eR * 1.04, eR * 1.04, eR * 1.0, 16, 12));
  const uw = wR.clone().addScaledVector(U, -wR.dot(U)).normalize(), un = new V3().crossVectors(U, uw), rU = keys([[0, 0.057], [0.45, 0.066], [1, 0.062]]);
  put(upM, loft(range(0, 1, 12), 26, (u, th) => { const r = rU(u) + sleeveOff; return E.clone().addScaledVector(U, lu * u).addScaledVector(uw, Math.cos(th) * r * 1.05).addScaledVector(un, Math.sin(th) * r * 0.97); }, { th0 }));
}

// position de la main : prise verticale inclinée (poignée), garde-main/pompe (main d'appui) ou matrice fournie (couteau)
function placement(h, side) {
  if (h.mat) return new THREE.Matrix4().fromArray(h.mat);
  const m = new THREE.Matrix4();
  if (side === 'R' || h.cup) { m.makeRotationX(-(h.tilt || 0)); if (side === 'L') m.multiply(new THREE.Matrix4().makeScale(-1, 1, 1)); }
  else { const B = new THREE.Matrix4().makeBasis(new V3(0, 1, 0), new V3(0, 0, -1), new V3(-1, 0, 0)); m.makeRotationZ(h.roll || 0).multiply(B).multiply(new THREE.Matrix4().makeScale(-1, 1, 1)); }
  return m.premultiply(new THREE.Matrix4().makeTranslation(h.p[0], h.p[1], h.p[2]));
}
function buildAll(spec, L) {
  const M = mats(L), C = skinColors(L.tone), bins = new Map();
  const put = (mat, g) => { if (!g.attributes.color) paint(g, () => WHITE); if (!bins.has(mat)) bins.set(mat, []); bins.get(mat).push(g); };
  for (const side of ['R', 'L']) {
    const h = spec[side]; if (!h) continue;
    const m = placement(h, side), mirrored = m.determinant() < 0, m3 = new THREE.Matrix3().setFromMatrix4(m), m3i = m3.clone().invert();
    const eoff = new V3(...(h.e || (side === 'R' ? (h.cup ? [0.05, -0.22, 0.3] : [0.06, -0.21, 0.32]) : (h.cup ? [-0.12, -0.2, 0.3] : [-0.17, -0.19, 0.26]))));
    const hand = buildHand({ a: h.a, b: h.b, trigger: side === 'R' && !h.fist, cup: !!h.cup, arm: eoff.clone().applyMatrix3(m3i).normalize(), C });
    for (const k in hand.parts) for (const g of hand.parts[k]) { g.applyMatrix4(m); if (mirrored) flipIdx(g); put(M[k], g); }
    const W = hand.wrist.c.clone().applyMatrix4(m);
    buildArm({ W, E: W.clone().add(eoff), wv: hand.wrist.w.clone().applyMatrix3(m3).normalize(), nv: hand.wrist.n.clone().applyMatrix3(m3).normalize(), side, L, M, put });
  }
  return [...bins].map(([mat, gs]) => ({ mat, geo: mergeGeometries(gs) }));
}
const HC = new Map();
function normLook(l) {
  if (typeof l === 'string' || !l) l = { glow: l || undefined, armor: l || undefined };
  return { style: l.style || 'agent', tone: l.tone || '#c4865f', suit: l.suit || '#4b5366', armor: l.armor || '#59607a', glow: l.glow || '#19e3c4', team: l.team || '#19e3c4' };
}
// ajoute les deux mains et les avant-bras à la vue 1re personne. spec = { R, L } fourni par l'arme (guns-hd.js) ou knifeHands ;
// look = { style ('street' | 'urban' | 'commando' | 'agent'), tone (peau), suit, armor, glow, team } (une couleur seule = tenue d'agent)
export function addHands(parent, spec, look) {
  const L = normLook(look), key = JSON.stringify(spec, (k, v) => (typeof v === 'number' ? Math.round(v * 1e5) / 1e5 : v)) + JSON.stringify(L);
  let built = HC.get(key);
  if (!built) { built = buildAll(spec, L); HC.set(key, built); if (HC.size > 40) HC.delete(HC.keys().next().value); }
  const group = new THREE.Group(); group.name = 'hands';
  for (const { mat, geo } of built) { const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; group.add(mesh); }
  parent.add(group);
  return group;
}
// couteaux : main fermée sur le manche (jointures vers le haut à droite, doigts sous le manche, pouce par-dessus)
const KG = { tactique: [0, 0.022, 0.046, 0.018, 0.018], papillon: [0, 0.022, 0.05, 0.019, 0.016], karambit: [0, 0.025, 0.07, 0.014, 0.018], baionnette: [0, 0.022, 0.05, 0.0195, 0.0195], couronne: [0, 0.022, 0.05, 0.0185, 0.0185], dague: [0, 0.022, 0.05, 0.019, 0.019], bowie: [0, 0.018, 0.05, 0.018, 0.022] };
export function knifeHands(variant, rot) {
  const k = KG[variant] || KG.tactique, gm = 0.35;
  const B = new THREE.Matrix4().makeBasis(new V3(Math.cos(gm), Math.sin(gm), 0), new V3(0, 0, -1), new V3(-Math.sin(gm), Math.cos(gm), 0));
  const m = new THREE.Matrix4().makeRotationFromEuler(rot).multiply(new THREE.Matrix4().makeTranslation(k[0], k[1], k[2])).multiply(B);
  return { R: { mat: m.toArray(), a: k[3], b: k[4], fist: true, e: [0.12, -0.18, 0.29] } };
}
