// Casier (1.87) : modèles 3D des objets cosmétiques (couvre-chefs, dos, breloques), voiles de parachute, traînées,
// graffitis et vignettes du casier. Tout est procédural : formes simples, matières partagées, aucune image téléchargée.
// Repères : tête de rayon 0,16 centrée en 0 (l'avant vers -Z) ; dos : origine au milieu du dos, +Z vers l'arrière.
import * as THREE from 'three';
import { COSMETICS } from '/shared/cosmetics.js';

const TAU = Math.PI * 2;

// ---------- outils ----------
function kit(parent, all) {
  const cache = new Map();
  const M = (color, o = {}) => { const k = color + JSON.stringify(o); if (cache.has(k)) return cache.get(k); const m = new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...o }); all.push(m); cache.set(k, m); return m; };
  const G = (color, i = 1.6, o = {}) => M(color, { emissive: color, emissiveIntensity: i, ...o });
  const put = (geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sc = null, par = parent) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); if (sc) m.scale.set(...sc); m.castShadow = true; par.add(m); return m; };
  return { M, G, put };
}
// boîte aux arêtes arrondies (normales lisses calculées directement)
function rbox(w, h, d, r = 0.01, s = 3) {
  r = Math.min(r, w / 2, h / 2, d / 2);
  const g = new THREE.BoxGeometry(w, h, d, s, s, s), p = g.attributes.position, n = g.attributes.normal, v = new THREE.Vector3(), c = new THREE.Vector3();
  const hx = w / 2 - r, hy = h / 2 - r, hz = d / 2 - r;
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    c.set(Math.max(-hx, Math.min(hx, v.x)), Math.max(-hy, Math.min(hy, v.y)), Math.max(-hz, Math.min(hz, v.z)));
    v.sub(c);
    if (v.lengthSq() > 1e-12) { v.setLength(r); n.setXYZ(i, v.x / r, v.y / r, v.z / r); }
    v.add(c); p.setXYZ(i, v.x, v.y, v.z);
  }
  return g;
}
const sph = (r, ws = 16, hs = 12, ts = 0, tl = Math.PI) => new THREE.SphereGeometry(r, ws, hs, 0, TAU, ts, tl);
const cyl = (r0, r1, h, s = 16, open = false, t0 = 0, tl = TAU) => new THREE.CylinderGeometry(r0, r1, h, s, 1, open, t0, tl);
const tor = (r, t, rs = 8, ts = 24, arc = TAU) => new THREE.TorusGeometry(r, t, rs, ts, arc);
// tube qui s'affine (cornes, tiges) : rayon r0 → r1 sur la portion [t0, t1] de la courbe
class SubCurve extends THREE.Curve {
  constructor(c, t0, t1) { super(); this.c = c; this.t0 = t0; this.t1 = t1; }
  getPoint(t, o = new THREE.Vector3()) { return o.copy(this.c.getPoint(this.t0 + (this.t1 - this.t0) * t)); }
}
function taperTube(curve, r0, r1, t0 = 0, t1 = 1, seg = 16, rs = 10) {
  const sub = new SubCurve(curve, t0, t1), g = new THREE.TubeGeometry(sub, seg, 1, rs, false);
  const p = g.attributes.position, c = new THREE.Vector3(), v = new THREE.Vector3();
  for (let i = 0; i <= seg; i++) {
    const t = i / seg, r = r0 + (r1 - r0) * t; sub.getPointAt(t, c);
    for (let j = 0; j <= rs; j++) { const k = i * (rs + 1) + j; v.fromBufferAttribute(p, k).sub(c).multiplyScalar(r).add(c); p.setXYZ(k, v.x, v.y, v.z); }
  }
  g.computeVertexNormals();
  return g;
}
const UP = new THREE.Vector3(0, 1, 0), FWD = new THREE.Vector3(0, 0, 1);
const face = (m, n) => { m.quaternion.setFromUnitVectors(FWD, n.clone().normalize()); return m; };
function extrude(shape, depth, bevel = 0) {
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 12 });
  g.center(); return g;
}
function starShape(r0, r1, n = 5) { const s = new THREE.Shape(); for (let i = 0; i <= n * 2; i++) { const a = Math.PI / 2 + i * Math.PI / n, r = i % 2 ? r1 : r0; i ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r) : s.moveTo(Math.cos(a) * r, Math.sin(a) * r); } return s; }
function heartShape(k) { const s = new THREE.Shape(); s.moveTo(0, -k); s.bezierCurveTo(k * 1.3, -k * 0.2, k * 0.9, k * 1.05, 0, k * 0.45); s.bezierCurveTo(-k * 0.9, k * 1.05, -k * 1.3, -k * 0.2, 0, -k); return s; }
const C = c => new THREE.Color(c);
const darker = (c, k = 0.6) => '#' + C(c).multiplyScalar(k).getHexString();


// chapeaux des événements saisonniers (tête : rayon 0,16, l'avant est vers -Z)
export const HATS = ['santa', 'witch', 'party', 'crown', 'beanie', 'hearts', 'mask', 'fish', 'bunny', 'headphones', 'straw'];
function legacyHat(id, head, all) {
  const M = (color, o = {}) => { const m = new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...o }); all.push(m); return m; };
  const put = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0, sc = null) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); if (sc) m.scale.set(...sc); m.castShadow = true; head.add(m); return m; };
  const white = () => M('#f4f4f4', { roughness: 0.9 });
  switch (id) {
    case 'santa': { const red = M('#d62828', { roughness: 0.8 }), w = white(); put(new THREE.ConeGeometry(0.15, 0.32, 14), red, 0, 0.27, 0.03, 0.35); put(new THREE.TorusGeometry(0.14, 0.035, 8, 20), w, 0, 0.12, 0, Math.PI / 2); put(new THREE.SphereGeometry(0.045, 10, 8), w, 0, 0.4, 0.1); break; }
    case 'witch': { const blk = M('#1b1b25'), pur = M('#7b2cbf', { emissive: '#3c096c', emissiveIntensity: 0.6 }); put(new THREE.ConeGeometry(0.16, 0.44, 14), blk, 0, 0.34, 0.02, 0.18); put(new THREE.CylinderGeometry(0.32, 0.32, 0.02, 24), blk, 0, 0.13, 0); put(new THREE.CylinderGeometry(0.162, 0.162, 0.04, 16, 1, true), pur, 0, 0.17, 0); break; }
    case 'party': { const p = M('#ff4fa3', { emissive: '#ff4fa3', emissiveIntensity: 0.35 }), y = M('#ffd166', { emissive: '#ffd166', emissiveIntensity: 0.5 }); put(new THREE.ConeGeometry(0.09, 0.28, 12), p, 0.05, 0.27, 0, 0, 0, -0.25); put(new THREE.SphereGeometry(0.04, 8, 6), y, 0.085, 0.41, 0); put(new THREE.TorusGeometry(0.088, 0.012, 6, 16), y, 0.035, 0.17, 0, Math.PI / 2, 0, -0.25); break; }
    case 'crown': { const gold = M('#f4c430', { metalness: 0.9, roughness: 0.25, emissive: '#7a5c00', emissiveIntensity: 0.3 }), gem = M('#e63946', { emissive: '#e63946', emissiveIntensity: 0.6 }); put(new THREE.CylinderGeometry(0.13, 0.13, 0.07, 16, 1, true), gold, 0, 0.16, 0); for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; put(new THREE.ConeGeometry(0.03, 0.07, 4), gold, Math.cos(a) * 0.12, 0.225, Math.sin(a) * 0.12); } put(new THREE.SphereGeometry(0.022, 8, 6), gem, 0, 0.165, -0.13); break; }
    case 'beanie': { const b = M('#219ebc', { roughness: 0.95 }), w = white(); put(new THREE.SphereGeometry(0.168, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), b, 0, 0.03, 0); put(new THREE.TorusGeometry(0.16, 0.03, 8, 20), w, 0, 0.05, 0, Math.PI / 2); put(new THREE.SphereGeometry(0.05, 10, 8), w, 0, 0.21, 0); break; }
    case 'hearts': { const r = M('#ff4d6d', { emissive: '#ff4d6d', emissiveIntensity: 0.7 }), band = M('#ffb3c1'); put(new THREE.TorusGeometry(0.165, 0.012, 6, 20, Math.PI), band, 0, 0.02, 0, 0, Math.PI / 2, 0); [-0.08, 0.08].forEach(x => { put(new THREE.CylinderGeometry(0.004, 0.004, 0.12), band, x, 0.2, 0); put(new THREE.SphereGeometry(0.035, 8, 6), r, x - 0.018, 0.27, 0, 0, 0, 0, [1, 1, 0.7]); put(new THREE.SphereGeometry(0.035, 8, 6), r, x + 0.018, 0.27, 0, 0, 0, 0, [1, 1, 0.7]); put(new THREE.ConeGeometry(0.048, 0.05, 8), r, x, 0.235, 0, Math.PI); }); break; }
    case 'mask': { const m = M('#ff9f1c', { emissive: '#ff9f1c', emissiveIntensity: 0.3, metalness: 0.4 }), f = M('#2ec4b6', { emissive: '#2ec4b6', emissiveIntensity: 0.4 }); put(new THREE.BoxGeometry(0.32, 0.09, 0.05), m, 0, 0.02, -0.14); [-1, 1].forEach(sx => put(new THREE.ConeGeometry(0.025, 0.22, 6), f, sx * 0.17, 0.12, -0.1, 0, 0, sx * -0.5)); break; }
    case 'fish': { const o = M('#ff8c42', { emissive: '#ff8c42', emissiveIntensity: 0.25 }); put(new THREE.SphereGeometry(0.1, 12, 8), o, 0, 0.2, 0, 0, 0, 0, [1.6, 0.8, 0.6]); put(new THREE.ConeGeometry(0.06, 0.1, 4), o, 0.2, 0.2, 0, 0, 0, Math.PI / 2); break; }
    case 'bunny': { const w = white(), pk = M('#ffafcc'); [-0.07, 0.07].forEach(x => { put(new THREE.SphereGeometry(0.05, 10, 8), w, x, 0.3, 0, 0, 0, x > 0 ? -0.15 : 0.15, [0.7, 2.6, 0.45]); put(new THREE.SphereGeometry(0.03, 8, 6), pk, x, 0.3, -0.018, 0, 0, x > 0 ? -0.15 : 0.15, [0.6, 2.3, 0.3]); }); break; }
    case 'headphones': { const k = M('#222831', { metalness: 0.5, roughness: 0.4 }), n = M('#00bbf9', { emissive: '#00bbf9', emissiveIntensity: 0.8 }); put(new THREE.TorusGeometry(0.175, 0.016, 6, 20, Math.PI), k, 0, 0.02, 0, 0, Math.PI / 2, 0); [-1, 1].forEach(sx => { put(new THREE.CylinderGeometry(0.06, 0.06, 0.05, 14), k, sx * 0.17, 0, 0, 0, 0, Math.PI / 2); put(new THREE.CylinderGeometry(0.03, 0.03, 0.052, 10), n, sx * 0.172, 0, 0, 0, 0, Math.PI / 2); }); break; }
    case 'straw': { const st = M('#e9c46a', { roughness: 1 }), band = M('#e63946'); put(new THREE.CylinderGeometry(0.3, 0.3, 0.015, 24), st, 0, 0.13, 0); put(new THREE.CylinderGeometry(0.13, 0.15, 0.1, 18), st, 0, 0.19, 0); put(new THREE.CylinderGeometry(0.152, 0.152, 0.03, 18, 1, true), band, 0, 0.155, 0); break; }
  }
}

// ---------- couvre-chefs du casier ----------
export function addHat(id, head, all) {
  if (!id) return;
  if (!id.startsWith('h_')) { legacyHat(id, head, all); return; } // chapeaux des événements saisonniers
  const it = COSMETICS[id]; if (!it || it.slot !== 'hat') return;
  const legacy = { h_beanie: 'beanie', h_headphones: 'headphones', h_straw: 'straw', h_crown: 'crown' }[id];
  if (legacy) { legacyHat(legacy, head, all); return; }
  const { M, G, put } = kit(head, all), c = it.c || ['#888', '#fff'];
  const a = M(c[0], { roughness: 0.85 }), b = M(c[1], { roughness: 0.7 });
  switch (id) {
    case 'h_bandeau': {
      put(tor(0.163, 0.022, 10, 40), a, 0, 0.055, 0, Math.PI / 2);
      put(rbox(0.05, 0.024, 0.008, 0.003), b, 0, 0.055, -0.186);
      break;
    }
    case 'h_casquette': {
      put(sph(0.17, 26, 10, 0, Math.PI * 0.52), a, 0, 0.012, 0, 0, 0, 0, [1, 0.88, 1.02]);
      const brim = cyl(0.2, 0.2, 0.013, 24, false, Math.PI - 1.08, 2.16); brim.translate(0, 0, -0.07); brim.rotateX(-0.16); put(brim, a, 0, 0.035, 0);
      put(sph(0.014, 10, 8), a, 0, 0.162, 0);
      put(new THREE.CircleGeometry(0.03, 20), b, 0, 0.085, -0.163, 0, Math.PI, 0);
      break;
    }
    case 'h_bob': {
      put(cyl(0.135, 0.163, 0.115, 24), a, 0, 0.118, 0);
      put(cyl(0.165, 0.255, 0.055, 28, true), M(c[0], { roughness: 0.85, side: THREE.DoubleSide }), 0, 0.047, 0);
      put(cyl(0.162, 0.165, 0.026, 24, true), b, 0, 0.078, 0);
      break;
    }
    case 'h_bandana': {
      put(sph(0.168, 26, 10, 0, 1.36), a, 0, 0, 0);
      put(tor(0.163, 0.011, 6, 32), a, 0, 0.034, 0, Math.PI / 2);
      for (const s of [-1, 1]) { put(sph(1, 10, 8), a, s * 0.02, 0.04, 0.168, 0, 0, 0, [0.028, 0.02, 0.026]); put(new THREE.ConeGeometry(0.026, 0.11, 8), a, s * 0.028, -0.02, 0.176, -0.35, 0, s * 0.25); }
      for (let i = 0; i < 9; i++) { const az = i * 2.39, el = 0.45 + (i % 3) * 0.28, p = new THREE.Vector3(Math.sin(el) * Math.cos(az), Math.cos(el), Math.sin(el) * Math.sin(az)).multiplyScalar(0.169); face(put(new THREE.CircleGeometry(0.011, 10), b, p.x, p.y, p.z), p); }
      break;
    }
    case 'h_beret': {
      put(sph(0.175, 26, 12), a, 0.025, 0.132, 0.01, 0, 0, -0.18, [1.12, 0.36, 1.06]);
      put(tor(0.157, 0.012, 6, 30), M(darker(c[0], 0.7), { roughness: 0.9 }), 0, 0.1, 0, Math.PI / 2);
      put(cyl(0.006, 0.008, 0.03, 8), a, 0.015, 0.198, 0.01, 0, 0, -0.18);
      put(sph(0.016, 10, 8), b, -0.15, 0.13, -0.04);
      break;
    }
    case 'h_chapka': {
      const fur = M(c[1], { roughness: 1 });
      put(cyl(0.162, 0.168, 0.12, 26), a, 0, 0.11, 0);
      put(sph(0.162, 26, 8, 0, Math.PI / 2), a, 0, 0.17, 0, 0, 0, 0, [1, 0.32, 1]);
      put(tor(0.172, 0.042, 10, 30, 2.7), fur, 0, 0.075, 0, Math.PI / 2, 0, Math.PI / 2 - 1.35 + Math.PI);
      for (const s of [-1, 1]) { put(rbox(0.04, 0.15, 0.11, 0.018), a, s * 0.158, -0.005, 0.01); put(rbox(0.05, 0.03, 0.12, 0.014), fur, s * 0.16, -0.08, 0.01); }
      break;
    }
    case 'h_toque': {
      const w = M('#fbfbf7', { roughness: 0.95 });
      put(cyl(0.155, 0.16, 0.07, 26, true), M('#f1f1ec', { roughness: 0.95, side: THREE.DoubleSide }), 0, 0.095, 0);
      for (let i = 0; i < 6; i++) { const az = i / 6 * TAU; put(sph(0.088, 14, 10), w, Math.cos(az) * 0.085, 0.2, Math.sin(az) * 0.085); }
      put(sph(0.12, 18, 12), w, 0, 0.245, 0, 0, 0, 0, [1, 0.75, 1]);
      break;
    }
    case 'h_antennes': {
      put(tor(0.168, 0.01, 6, 28, Math.PI), a, 0, 0, 0.02);
      for (const s of [-1, 1]) {
        put(cyl(0.005, 0.005, 0.17, 6), a, s * 0.088, 0.225, 0.02, 0, 0, -s * 0.36);
        put(sph(0.028, 14, 10), G(c[1], 1.8), s * 0.118, 0.305, 0.02);
      }
      break;
    }
    case 'h_haut_forme': {
      put(cyl(0.25, 0.25, 0.014, 32), a, 0, 0.12, 0, 0, 0, 0, [1, 1, 0.9]);
      put(cyl(0.142, 0.13, 0.26, 28), a, 0, 0.255, 0);
      put(cyl(0.137, 0.135, 0.042, 28, true), b, 0, 0.152, 0);
      break;
    }
    case 'h_ranch': {
      const prof = [[0.12, 0], [0.19, 0.004], [0.25, 0.016], [0.3, 0.04], [0.315, 0.06]].map(([r, y]) => new THREE.Vector2(r, y));
      const brim = new THREE.LatheGeometry(prof, 36), p = brim.attributes.position;
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), r = Math.hypot(x, p.getZ(i)); p.setY(i, p.getY(i) + (x / 0.315) ** 2 * 0.07 * Math.min(1, Math.max(0, (r - 0.15) / 0.16))); }
      brim.computeVertexNormals();
      put(brim, M(c[0], { roughness: 0.85, side: THREE.DoubleSide }), 0, 0.11, 0, 0, 0, 0, [1, 1, 0.92]);
      const crown = cyl(0.112, 0.14, 0.17, 24), cp = crown.attributes.position;
      for (let i = 0; i < cp.count; i++) if (cp.getY(i) > 0.08) cp.setY(i, cp.getY(i) - 0.035 * Math.exp(-((cp.getX(i) / 0.05) ** 2)));
      crown.computeVertexNormals();
      put(crown, a, 0, 0.2, 0, 0, 0, 0, [1, 1, 0.9]);
      put(cyl(0.141, 0.139, 0.03, 24, true), b, 0, 0.13, 0, 0, 0, 0, [1, 1, 0.9]);
      break;
    }
    case 'h_aviateur': {
      put(sph(0.172, 26, 12, 0, 1.78), a, 0, -0.005, 0.004);
      for (const s of [-1, 1]) put(sph(1, 12, 10), a, s * 0.158, -0.05, 0.01, 0, 0, 0, [0.03, 0.08, 0.065]);
      const metal = M('#2b2b2b', { metalness: 0.8, roughness: 0.3 }), glass = M(c[1], { metalness: 0.6, roughness: 0.08, emissive: c[1], emissiveIntensity: 0.35 });
      put(tor(0.176, 0.009, 6, 32), M('#3a2a1c', { roughness: 0.8 }), 0, 0.1, 0, Math.PI / 2 - 0.18);
      const n = new THREE.Vector3(0, 0.5, -0.87);
      for (const s of [-1, 1]) {
        put(cyl(0.042, 0.042, 0.028, 18), metal, s * 0.052, 0.13, -0.13).quaternion.setFromUnitVectors(UP, n);
        face(put(new THREE.CircleGeometry(0.035, 18), glass, s * 0.052, 0.137, -0.142), n);
      }
      break;
    }
    case 'h_oreilles': {
      put(tor(0.17, 0.012, 6, 28, Math.PI), a, 0, 0, -0.01);
      const glow = G(c[1], 2);
      for (const s of [-1, 1]) {
        put(new THREE.ConeGeometry(0.062, 0.13, 3), a, s * 0.088, 0.205, -0.008, 0, 0, -s * 0.38, [1, 1, 0.42]);
        put(new THREE.ConeGeometry(0.04, 0.085, 3), glow, s * 0.087, 0.198, -0.024, 0, 0, -s * 0.38, [1, 1, 0.3]);
      }
      break;
    }
    case 'h_champignon': {
      put(sph(0.27, 30, 12, 0, Math.PI / 2), a, 0, 0.09, 0, 0, 0, 0, [1, 0.62, 1]);
      put(new THREE.RingGeometry(0.11, 0.27, 30), M(c[1], { roughness: 0.95, side: THREE.DoubleSide }), 0, 0.09, 0, Math.PI / 2);
      const spots = [[0, 0.15], [1.1, 0.75], [2.4, 0.95], [3.6, 0.7], [4.7, 1.05], [5.6, 0.6], [0.6, 1.25], [3.0, 1.3]];
      for (const [az, el] of spots) {
        const p = new THREE.Vector3(Math.sin(el) * Math.cos(az) * 0.27, Math.cos(el) * 0.27 * 0.62 + 0.09, Math.sin(el) * Math.sin(az) * 0.27);
        const nrm = new THREE.Vector3(p.x / 0.27, (p.y - 0.09) / (0.27 * 0.62 * 0.62), p.z / 0.27).normalize();
        const d = put(sph(0.04, 12, 8), b, p.x, p.y, p.z, 0, 0, 0, [1, 0.3, 1]); d.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), nrm);
      }
      break;
    }
    case 'h_aureole': {
      const glow = G(c[1], 2.6, { toneMapped: false });
      put(tor(0.12, 0.013, 10, 40), glow, 0, 0.31, 0, Math.PI / 2);
      const halo = new THREE.MeshBasicMaterial({ color: c[0], transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false }); all.push(halo);
      put(tor(0.12, 0.032, 8, 40), halo, 0, 0.31, 0, Math.PI / 2);
      break;
    }
    case 'h_cornes': {
      const glow = G(c[1], 2.2);
      for (const s of [-1, 1]) {
        const cv = new THREE.CatmullRomCurve3([new THREE.Vector3(s * 0.07, 0.11, -0.03), new THREE.Vector3(s * 0.12, 0.17, -0.01), new THREE.Vector3(s * 0.15, 0.25, 0.04), new THREE.Vector3(s * 0.13, 0.32, 0.1)]);
        put(taperTube(cv, 0.032, 0.016, 0, 0.6), a);
        put(taperTube(cv, 0.016, 0.003, 0.6, 1), glow);
      }
      break;
    }
    case 'h_visiere': {
      const glow = new THREE.MeshStandardMaterial({ color: c[1], emissive: c[1], emissiveIntensity: 1.6, transparent: true, opacity: 0.82, side: THREE.DoubleSide, roughness: 0.1 }); all.push(glow);
      put(cyl(0.172, 0.172, 0.056, 32, true, Math.PI - 1.25, 2.5), glow, 0, 0.03, 0);
      put(cyl(0.174, 0.174, 0.008, 32, true, Math.PI - 1.28, 2.56), M(c[0], { metalness: 0.7, roughness: 0.3, side: THREE.DoubleSide }), 0, 0.062, 0);
      for (const s of [-1, 1]) put(rbox(0.024, 0.06, 0.05, 0.01), M(c[0], { metalness: 0.7, roughness: 0.3 }), s * 0.164, 0.03, -0.055);
      break;
    }
    case 'h_tiare': {
      const silver = M('#e8edf2', { metalness: 0.95, roughness: 0.2 });
      const band = tor(0.165, 0.007, 6, 36, Math.PI * 1.05); band.rotateZ(-Math.PI * 0.025); band.rotateX(-Math.PI / 2); put(band, silver, 0, 0.085, 0, -0.18);
      const gem = new THREE.MeshStandardMaterial({ color: c[1], emissive: c[1], emissiveIntensity: 0.9, metalness: 0.2, roughness: 0.05, transparent: true, opacity: 0.92 }); all.push(gem);
      for (const [da, k] of [[0, 1], [0.24, 0.72], [-0.24, 0.72], [0.48, 0.5], [-0.48, 0.5]]) {
        const ang = Math.PI / 2 + da;
        put(new THREE.OctahedronGeometry(1, 0), gem, Math.cos(ang) * 0.165, 0.125 + k * 0.03, -Math.sin(ang) * 0.165 + 0.02, 0, 0, 0, [0.017, 0.045 * k, 0.012]);
      }
      break;
    }
  }
}

// ---------- accessoires de dos ----------
// real : personnage réaliste (dos plus étroit) ; sinon ancien modèle
export function addBack(id, upper, all, real = true) {
  const it = COSMETICS[id]; if (!it || it.slot !== 'back') return null;
  const g = new THREE.Group(); g.position.set(0, 0.3, real ? 0.135 : 0.15); upper.add(g);
  const { M, G, put } = kit(g, all), c = it.c || ['#666', '#fff'];
  const a = M(c[0], { roughness: 0.8 }), b = M(c[1], { roughness: 0.7 }), dark = M('#1b1d22', { roughness: 0.7 });
  const metal = M('#9aa3ad', { metalness: 0.85, roughness: 0.3 });
  switch (id) {
    case 'b_rando': {
      put(rbox(0.3, 0.4, 0.17, 0.035), a, 0, -0.02, 0.09);
      put(rbox(0.31, 0.08, 0.18, 0.03), M(darker(c[0], 0.8), { roughness: 0.8 }), 0, 0.17, 0.095);
      put(rbox(0.2, 0.14, 0.06, 0.02), a, 0, -0.07, 0.19);
      for (const s of [-1, 1]) put(rbox(0.022, 0.38, 0.012, 0.004), b, s * 0.09, -0.02, 0.182);
      put(cyl(0.055, 0.055, 0.36, 16), b, 0, 0.25, 0.08, 0, 0, Math.PI / 2);
      for (const s of [-1, 1]) put(tor(0.057, 0.006, 6, 18), dark, s * 0.11, 0.25, 0.08, 0, Math.PI / 2);
      break;
    }
    case 'b_urbain': {
      put(rbox(0.28, 0.42, 0.13, 0.03), a, 0, -0.03, 0.075);
      put(cyl(0.046, 0.046, 0.29, 16), a, 0, 0.2, 0.075, 0, 0, Math.PI / 2);
      put(rbox(0.05, 0.03, 0.02, 0.006), b, 0, 0.2, 0.125);
      for (const s of [-1, 1]) put(new THREE.BoxGeometry(0.02, 0.3, 0.004), G(c[1], 0.5), s * 0.075, -0.05, 0.142);
      put(rbox(0.285, 0.06, 0.135, 0.02), dark, 0, -0.22, 0.075);
      break;
    }
    case 'b_bonbonnes': {
      const tank = M(c[0], { metalness: 0.5, roughness: 0.35 });
      for (const s of [-1, 1]) {
        put(cyl(0.065, 0.065, 0.4, 20), tank, s * 0.072, -0.02, 0.085);
        put(sph(0.065, 20, 8, 0, Math.PI / 2), tank, s * 0.072, 0.18, 0.085);
        put(sph(0.065, 20, 8, Math.PI / 2, Math.PI / 2), tank, s * 0.072, -0.22, 0.085);
        put(cyl(0.018, 0.02, 0.05, 10), metal, s * 0.072, 0.265, 0.085);
        put(cyl(0.026, 0.026, 0.012, 12), dark, s * 0.072, 0.29, 0.085);
      }
      for (const y of [0.08, -0.13]) put(rbox(0.32, 0.035, 0.16, 0.01), M(c[1], { roughness: 0.8 }), 0, y, 0.08);
      const hose = new THREE.CatmullRomCurve3([new THREE.Vector3(0.072, 0.29, 0.085), new THREE.Vector3(0.14, 0.33, 0.04), new THREE.Vector3(0.17, 0.26, -0.04), new THREE.Vector3(0.15, 0.15, -0.1)]);
      put(new THREE.TubeGeometry(hose, 16, 0.009, 6), dark);
      break;
    }
    case 'b_radio': {
      put(rbox(0.26, 0.34, 0.12, 0.02), a, 0, -0.02, 0.07);
      put(new THREE.BoxGeometry(0.2, 0.14, 0.01), dark, 0, 0.05, 0.133);
      for (const [x, r] of [[-0.05, 0.016], [0.05, 0.016], [0.0, 0.01]]) put(cyl(r, r, 0.016, 12), M('#3a3a3a', { metalness: 0.4 }), x, 0.08, 0.142, Math.PI / 2);
      put(new THREE.BoxGeometry(0.16, 0.08, 0.008), M('#26282c', { roughness: 0.9 }), 0, -0.08, 0.132);
      for (let i = 0; i < 5; i++) put(new THREE.BoxGeometry(0.15, 0.004, 0.004), dark, 0, -0.112 + i * 0.016, 0.137);
      put(cyl(0.004, 0.006, 0.56, 6), dark, 0.09, 0.42, 0.08, 0, 0, -0.12);
      put(sph(0.01, 8, 6), dark, 0.123, 0.7, 0.08);
      put(sph(0.012, 10, 8), G(c[1], 2.2), -0.08, 0.13, 0.135);
      put(tor(0.06, 0.008, 6, 14, Math.PI), dark, 0, 0.15, 0.07);
      break;
    }
    case 'b_bouclier': {
      put(cyl(0.24, 0.24, 0.035, 32), a, 0, 0, 0.06, Math.PI / 2);
      for (const x of [-0.12, -0.04, 0.04, 0.12]) put(new THREE.BoxGeometry(0.005, 2 * Math.sqrt(0.0576 - x * x) * 0.98, 0.003), M(darker(c[0], 0.55)), x, 0, 0.0785);
      const rim = M(c[1], { metalness: 0.85, roughness: 0.3 });
      put(tor(0.24, 0.016, 8, 40), rim, 0, 0, 0.06);
      put(sph(0.06, 16, 10), rim, 0, 0, 0.078, 0, 0, 0, [1, 1, 0.55]);
      for (let i = 0; i < 8; i++) { const an = i / 8 * TAU; put(sph(0.01, 8, 6), rim, Math.cos(an) * 0.2, Math.sin(an) * 0.2, 0.08); }
      break;
    }
    case 'b_planche': {
      const s = new THREE.Shape(), L = 0.28, R = 0.1; s.moveTo(-R, -L); s.lineTo(-R, L); s.absarc(0, L, R, Math.PI, 0, true); s.lineTo(R, -L); s.absarc(0, -L, R, 0, Math.PI, true);
      const deck = new THREE.Group(); deck.position.set(0, -0.03, 0.04); deck.rotation.z = 0.18; g.add(deck);
      put(extrude(s, 0.014, 0.003), M('#1d1d1f', { roughness: 0.95 }), 0, 0, 0, 0, 0, 0, null, deck);
      put(extrude(s, 0.004), a, 0, 0, 0.011, 0, 0, 0, [0.96, 0.98, 1], deck);
      put(new THREE.PlaneGeometry(0.16, 0.26), b, 0, 0.02, 0.0135, 0, 0, 0.0, null, deck);
      for (const y of [-0.24, 0.24]) {
        put(rbox(0.13, 0.03, 0.03, 0.008), metal, 0, y, 0.03, 0, 0, 0, null, deck);
        for (const x of [-0.075, 0.075]) put(cyl(0.028, 0.028, 0.03, 14), M('#f2f2f2', { roughness: 0.5 }), x, y, 0.045, 0, 0, Math.PI / 2, null, deck);
      }
      break;
    }
    case 'b_lanterne': {
      const l = new THREE.Group(); l.position.set(0.13, -0.13, 0.06); g.add(l);
      put(cyl(0.004, 0.004, 0.16, 6), dark, 0.13, -0.0, 0.05, 0.2);
      put(cyl(0.05, 0.05, 0.016, 16), a, 0, -0.06, 0, 0, 0, 0, null, l);
      put(new THREE.ConeGeometry(0.056, 0.05, 16), a, 0, 0.06, 0, 0, 0, 0, null, l);
      for (let i = 0; i < 4; i++) { const an = i / 4 * TAU + Math.PI / 4; put(new THREE.BoxGeometry(0.008, 0.11, 0.008), a, Math.cos(an) * 0.043, 0, Math.sin(an) * 0.043, 0, 0, 0, null, l); }
      const glass = new THREE.MeshStandardMaterial({ color: c[1], emissive: c[1], emissiveIntensity: 2.2, transparent: true, opacity: 0.88, roughness: 0.2 }); all.push(glass);
      put(cyl(0.04, 0.04, 0.1, 14), glass, 0, 0, 0, 0, 0, 0, null, l);
      put(tor(0.018, 0.004, 6, 12), dark, 0, 0.095, 0, 0, 0, 0, null, l);
      break;
    }
    case 'b_guitare': {
      const gt = new THREE.Group(); gt.position.set(0.01, -0.02, 0); gt.rotation.z = -0.35; g.add(gt);
      put(sph(1, 22, 14), a, 0, -0.13, 0.08, 0, 0, 0, [0.17, 0.2, 0.07], gt);
      put(sph(1, 20, 12), a, 0, 0.11, 0.08, 0, 0, 0, [0.13, 0.14, 0.066], gt);
      put(rbox(0.075, 0.32, 0.052, 0.02), a, 0, 0.38, 0.08, 0, 0, 0, null, gt);
      const st = [[c[1], -0.04, -0.14, 0.03], ['#ffd166', 0.06, -0.08, 0.022], ['#06d6a0', -0.02, 0.1, 0.02], ['#4cc9f0', 0.05, -0.2, 0.018]];
      for (const [col, x, y, r] of st) put(new THREE.CircleGeometry(r, 16), M(col, { roughness: 0.5 }), x, y, 0.152 - Math.abs(y + 0.03) * 0.05, 0, 0, 0, null, gt);
      put(tor(0.03, 0.007, 6, 12, Math.PI), dark, -0.165, -0.06, 0.08, 0, 0, Math.PI / 2, null, gt);
      break;
    }
    case 'b_boombox': {
      put(rbox(0.38, 0.22, 0.11, 0.02), a, 0, 0.02, 0.065);
      const ring = G(c[1], 1.8);
      for (const s of [-1, 1]) {
        put(cyl(0.066, 0.066, 0.012, 24), dark, s * 0.11, 0.0, 0.122, Math.PI / 2);
        put(new THREE.ConeGeometry(0.052, 0.022, 24, 1, true), M('#3a3d44', { roughness: 0.8, side: THREE.DoubleSide }), s * 0.11, 0.0, 0.124, -Math.PI / 2);
        put(tor(0.066, 0.006, 6, 28), ring, s * 0.11, 0.0, 0.129);
      }
      put(new THREE.BoxGeometry(0.1, 0.06, 0.01), M('#2f3238', { roughness: 0.4, metalness: 0.3 }), 0, 0.03, 0.122);
      for (let i = 0; i < 5; i++) put(new THREE.BoxGeometry(0.024, 0.012, 0.02), i === 2 ? b : dark, -0.08 + i * 0.04, 0.135, 0.065);
      put(tor(0.15, 0.012, 8, 20, Math.PI), metal, 0, 0.13, 0.065);
      break;
    }
    case 'b_lame': {
      const sw = new THREE.Group(); sw.rotation.z = 0.65; sw.position.set(0, -0.02, 0); g.add(sw);
      put(rbox(0.05, 0.7, 0.03, 0.012), a, 0, -0.05, 0.035, 0, 0, 0, null, sw);
      put(rbox(0.054, 0.06, 0.034, 0.012), metal, 0, -0.38, 0.035, 0, 0, 0, null, sw);
      put(cyl(0.048, 0.048, 0.012, 18), metal, 0, 0.3, 0.035, 0, 0, 0, null, sw);
      put(cyl(0.017, 0.017, 0.2, 10), dark, 0, 0.41, 0.035, 0, 0, 0, null, sw);
      for (let i = 0; i < 6; i++) put(tor(0.018, 0.004, 4, 10), b, 0, 0.33 + i * 0.03, 0.035, Math.PI / 2, 0, 0, null, sw);
      put(sph(0.02, 10, 8), metal, 0, 0.52, 0.035, 0, 0, 0, null, sw);
      put(new THREE.BoxGeometry(0.026, 0.56, 0.006), M('#4a3020', { roughness: 0.9 }), 0, 0, 0.012, 0, 0, -0.65);
      break;
    }
    case 'b_cape': {
      const W = 0.44, H = 0.66, geo = new THREE.PlaneGeometry(W, H, 10, 14), p = geo.attributes.position;
      const cols = [], ca = C(c[0]), cb = C(c[1]);
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), y = p.getY(i), v = (H / 2 - y) / H;
        p.setXYZ(i, x * (1 + v * 0.28), y, 0.012 + v * v * 0.1 + 0.012 * Math.sin(x * 22 + v * 5) * v);
        const col = v > 0.93 ? cb : ca; cols.push(col.r, col.g, col.b);
      }
      geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3)); geo.computeVertexNormals();
      const capeM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide }); all.push(capeM);
      put(geo, capeM, 0, -0.11, 0);
      for (const s of [-1, 1]) put(sph(0.022, 12, 10), M('#d4af37', { metalness: 0.9, roughness: 0.25 }), s * 0.14, 0.22, 0.012);
      break;
    }
    case 'b_cristal': {
      const shard = new THREE.MeshStandardMaterial({ color: c[0], emissive: c[0], emissiveIntensity: 1.3, metalness: 0.2, roughness: 0.05, transparent: true, opacity: 0.92 }); all.push(shard);
      put(new THREE.OctahedronGeometry(1, 0), shard, 0, 0.06, 0.2, 0, 0.4, 0, [0.07, 0.17, 0.07]);
      for (const s of [-1, 1]) put(new THREE.OctahedronGeometry(1, 0), G(c[1], 1.5, { roughness: 0.1 }), s * 0.12, -0.04, 0.17, 0, 0, s * 0.3, [0.03, 0.075, 0.03]);
      put(tor(0.12, 0.005, 6, 36), G(c[1], 2), 0, 0.06, 0.2, Math.PI / 2);
      break;
    }
    case 'b_reacteur': {
      const steel = M(c[0], { metalness: 0.85, roughness: 0.28 });
      for (const s of [-1, 1]) {
        put(cyl(0.068, 0.068, 0.34, 20), steel, s * 0.085, 0, 0.085);
        put(sph(0.068, 20, 8, 0, Math.PI / 2), steel, s * 0.085, 0.17, 0.085);
        put(cyl(0.05, 0.068, 0.07, 20, true), M('#2a2c31', { metalness: 0.7, roughness: 0.4, side: THREE.DoubleSide }), s * 0.085, -0.205, 0.085);
        put(new THREE.CircleGeometry(0.048, 18), G(c[1], 3, { toneMapped: false }), s * 0.085, -0.236, 0.085, Math.PI / 2);
        const fl = new THREE.MeshBasicMaterial({ color: c[1], transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }); all.push(fl);
        put(new THREE.ConeGeometry(0.045, 0.17, 14, 1, true), fl, s * 0.085, -0.32, 0.085, Math.PI);
        put(cyl(0.07, 0.07, 0.02, 20, true), G(c[1], 1.2), s * 0.085, 0.08, 0.085);
        put(new THREE.BoxGeometry(0.008, 0.1, 0.06), steel, s * 0.155, -0.12, 0.085);
      }
      put(rbox(0.07, 0.3, 0.06, 0.012), dark, 0, 0, 0.06);
      break;
    }
    case 'b_ailes': {
      put(rbox(0.12, 0.14, 0.05, 0.015), a, 0, 0.08, 0.035);
      const blade = G(c[1], 1.15, { toneMapped: false }), edge = M(c[0], { metalness: 0.6, roughness: 0.3 });
      const veil = new THREE.MeshBasicMaterial({ color: c[1], transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false }); all.push(veil);
      for (const s of [-1, 1]) {
        const fan = new THREE.Shape(); fan.moveTo(0, 0);
        for (let k = 0; k < 4; k++) {
          const L = 0.52 - k * 0.08, an = 0.5 + k * 0.33, dx = Math.sin(an), dy = Math.cos(an);
          const cx = s * (0.05 + dx * L / 2), cy = 0.1 + dy * L / 2;
          put(rbox(0.022, L, 0.012, 0.005), blade, cx, cy, 0.07 + k * 0.012, 0, s * 0.22, -s * an);
          put(rbox(0.008, L * 0.96, 0.016, 0.003), edge, cx - s * dy * 0.014, cy + dx * 0.014, 0.068 + k * 0.012, 0, s * 0.22, -s * an);
          fan.lineTo(s * dx * L * 0.97, dy * L * 0.97);
        }
        fan.lineTo(0, 0);
        const m = put(new THREE.ShapeGeometry(fan), veil, s * 0.05, 0.1, 0.085); m.rotation.y = s * 0.12; m.renderOrder = 3;
      }
      break;
    }
    case 'b_anneau': {
      const glow = G(c[1], 2.2, { toneMapped: false });
      put(cyl(0.02, 0.02, 0.1, 10), a, 0, 0.12, 0.05, Math.PI / 2);
      put(tor(0.25, 0.012, 8, 56), glow, 0, 0.12, 0.12);
      put(tor(0.21, 0.004, 6, 48), G(c[1], 0.9), 0, 0.12, 0.12);
      for (const an of [Math.PI / 2, Math.PI / 2 + TAU / 3, Math.PI / 2 + 2 * TAU / 3]) put(sph(0.032, 14, 10), G(c[1], 2.8, { toneMapped: false }), Math.cos(an) * 0.25, 0.12 + Math.sin(an) * 0.25, 0.12);
      put(sph(0.04, 14, 10), a, 0, 0.12, 0.1);
      put(sph(0.018, 10, 8), glow, 0, 0.12, 0.135);
      break;
    }
    case 'b_drone': {
      const d = new THREE.Group(); d.position.set(0.2, 0.42, 0.02); d.rotation.set(0.12, -0.4, -0.08); g.add(d);
      const body = M(c[0], { metalness: 0.3, roughness: 0.35 });
      put(rbox(0.11, 0.035, 0.11, 0.014), body, 0, 0, 0, 0, 0, 0, null, d);
      for (const r of [Math.PI / 4, -Math.PI / 4]) put(new THREE.BoxGeometry(0.21, 0.012, 0.016), body, 0, 0.004, 0, 0, r, 0, null, d);
      const blur = new THREE.MeshBasicMaterial({ color: '#cfd8dc', transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide }); all.push(blur);
      for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        put(cyl(0.012, 0.012, 0.022, 10), dark, x * 0.074, 0.012, z * 0.074, 0, 0, 0, null, d);
        put(cyl(0.042, 0.042, 0.003, 18), blur, x * 0.074, 0.025, z * 0.074, 0, 0, 0, null, d);
        put(sph(0.006, 6, 4), G(z > 0 ? '#ff3b30' : c[1], 2), x * 0.074, 0.0, z * 0.074, 0, 0, 0, null, d);
      }
      put(sph(0.017, 12, 10), dark, 0, -0.022, -0.045, 0, 0, 0, null, d);
      put(new THREE.CircleGeometry(0.009, 12), G(c[1], 2), 0, -0.024, -0.062, 0, Math.PI, 0, null, d);
      break;
    }
  }
  return g;
}

// ---------- breloques (pendent sur le flanc de l'arme) ----------
// renvoie le pivot (le haut de l'anneau) ; la breloque pend vers -Y
export function buildCharm(id, all = []) {
  const it = COSMETICS[id]; if (!it || it.slot !== 'charm') return null;
  const pivot = new THREE.Group(), body = new THREE.Group(); body.position.y = -0.03; pivot.add(body);
  const { M, G, put } = kit(body, all), c = it.c || ['#ccc', '#888'];
  const chain = M('#c7ccd1', { metalness: 0.9, roughness: 0.25 });
  put(tor(0.0045, 0.0012, 6, 12), chain, 0, 0, 0, 0, 0, 0, null, pivot);
  put(tor(0.0042, 0.0011, 6, 12), chain, 0, -0.008, 0, 0, Math.PI / 2, 0, null, pivot);
  put(tor(0.0042, 0.0011, 6, 12), chain, 0, -0.016, 0, 0, 0, 0, null, pivot);
  put(tor(0.0042, 0.0011, 6, 12), chain, 0, -0.024, 0, 0, Math.PI / 2, 0, null, pivot);
  const a = M(c[0], { roughness: 0.45 }), b = M(c[1], { roughness: 0.45 });
  const gold = M('#ffd23f', { metalness: 0.9, roughness: 0.25 });
  switch (id) {
    case 'c_de': {
      put(rbox(0.02, 0.02, 0.02, 0.004), a, 0, -0.012, 0);
      put(sph(0.0022, 6, 4), b, 0, -0.012, -0.0102);
      for (const [dx, dy] of [[-0.005, 0.005], [0.005, -0.005]]) put(sph(0.0022, 6, 4), b, 0.0102, -0.012 + dy, dx);
      for (const [dx, dy] of [[-0.005, 0.005], [0, 0], [0.005, -0.005]]) put(sph(0.0022, 6, 4), b, -0.0102, -0.012 + dy, dx);
      break;
    }
    case 'c_cle': {
      put(tor(0.007, 0.002, 6, 14), a, 0, -0.006, 0);
      put(cyl(0.0018, 0.0018, 0.026, 8), a, 0, -0.026, 0);
      put(new THREE.BoxGeometry(0.006, 0.003, 0.0025), a, 0.003, -0.034, 0);
      put(new THREE.BoxGeometry(0.004, 0.003, 0.0025), a, 0.002, -0.029, 0);
      break;
    }
    case 'c_etoile': put(extrude(starShape(0.013, 0.006), 0.004, 0.0012), M(c[0], { metalness: 0.8, roughness: 0.3 }), 0, -0.012, 0); break;
    case 'c_coeur': put(extrude(heartShape(0.011), 0.005, 0.0015), M(c[0], { roughness: 0.25, metalness: 0.2 }), 0, -0.012, 0, 0, 0, Math.PI); break;
    case 'c_trefle': {
      for (const [x, y] of [[0.0045, 0], [-0.0045, 0], [0, 0.0045], [0, -0.0045]]) put(sph(0.0055, 10, 8), a, x, -0.012 + y, 0, 0, 0, 0, [1, 1, 0.45]);
      put(cyl(0.0012, 0.0012, 0.012, 6), a, 0.003, -0.022, 0, 0, 0, 0.4);
      break;
    }
    case 'c_lune': {
      const s = new THREE.Shape(); s.absarc(0, 0, 0.012, 0, TAU, false); const h = new THREE.Path(); h.absarc(0.006, 0.003, 0.0105, 0, TAU, true); s.holes.push(h);
      put(extrude(s, 0.004, 0.001), G(c[0], 0.6, { roughness: 0.3 }), 0, -0.012, 0);
      break;
    }
    case 'c_canard': {
      put(sph(0.01, 14, 10), a, 0, -0.016, 0, 0, 0, 0, [1.2, 0.85, 1]);
      put(sph(0.0068, 12, 10), a, 0, -0.006, -0.004);
      put(new THREE.ConeGeometry(0.003, 0.007, 8), b, 0, -0.0065, -0.0115, -Math.PI / 2);
      for (const s of [-1, 1]) put(sph(0.0012, 6, 4), M('#111'), s * 0.003, -0.0045, -0.0095);
      break;
    }
    case 'c_crane': {
      put(sph(0.009, 14, 10), a, 0, -0.01, 0);
      put(rbox(0.011, 0.006, 0.009, 0.002), a, 0, -0.019, -0.002);
      for (const s of [-1, 1]) put(sph(0.0028, 8, 6), b, s * 0.0036, -0.0105, -0.0078);
      break;
    }
    case 'c_piece': {
      put(cyl(0.013, 0.013, 0.003, 22), gold, 0, -0.013, 0, Math.PI / 2);
      put(tor(0.011, 0.0011, 6, 22), gold, 0, -0.013, -0.0018);
      put(new THREE.CircleGeometry(0.0055, 16), M('#3a2a00', { roughness: 0.6 }), 0.0015, -0.012, -0.0019, 0, Math.PI, 0);
      break;
    }
    case 'c_cactus': {
      put(cyl(0.0045, 0.005, 0.02, 10), a, 0, -0.014, 0);
      put(sph(0.0045, 10, 6, 0, Math.PI / 2), a, 0, -0.004, 0);
      for (const s of [-1, 1]) { put(cyl(0.0028, 0.0028, 0.008, 8), a, s * 0.0068, -0.012 + s * 0.002, 0); put(cyl(0.0028, 0.0028, 0.005, 8), a, s * 0.0045, -0.0155 + s * 0.002, 0, 0, 0, Math.PI / 2); }
      put(cyl(0.0065, 0.005, 0.008, 12), M('#c46a3c', { roughness: 0.9 }), 0, -0.027, 0);
      put(sph(0.0025, 8, 6), b, 0.001, -0.0015, 0);
      break;
    }
    case 'c_fusee': {
      put(cyl(0.005, 0.005, 0.018, 12), a, 0, -0.016, 0);
      put(new THREE.ConeGeometry(0.005, 0.009, 12), b, 0, -0.0025, 0);
      for (let i = 0; i < 3; i++) { const an = i / 3 * TAU; put(new THREE.BoxGeometry(0.0015, 0.007, 0.005), b, Math.cos(an) * 0.006, -0.024, Math.sin(an) * 0.006, 0, -an, 0); }
      put(new THREE.ConeGeometry(0.0035, 0.009, 10, 1, true), G('#ffbd00', 2.4), 0, -0.03, 0, Math.PI);
      break;
    }
    case 'c_fantome': {
      const gm = new THREE.MeshStandardMaterial({ color: c[0], emissive: c[1], emissiveIntensity: 0.25, transparent: true, opacity: 0.88, roughness: 0.5 }); all.push(gm);
      put(sph(0.009, 14, 8, 0, Math.PI / 2), gm, 0, -0.008, 0);
      put(cyl(0.009, 0.011, 0.014, 14, true), M(c[0], { transparent: true, opacity: 0.88, side: THREE.DoubleSide }), 0, -0.015, 0);
      for (const s of [-1, 1]) put(sph(0.0018, 6, 4), M('#1a1a1a'), s * 0.0034, -0.009, -0.0085);
      break;
    }
    case 'c_cristal': {
      put(new THREE.OctahedronGeometry(1, 0), G(c[0], 1.1, { roughness: 0.05, metalness: 0.2 }), 0, -0.016, 0, 0, 0.5, 0, [0.0065, 0.016, 0.0065]);
      put(new THREE.OctahedronGeometry(1, 0), G(c[1], 1.4, { roughness: 0.05 }), 0.006, -0.022, 0.002, 0, 0, 0.4, [0.0035, 0.008, 0.0035]);
      break;
    }
    case 'c_orbe': {
      put(sph(0.0065, 14, 10), G(c[0], 2.6, { toneMapped: false }), 0, -0.013, 0);
      const shell = new THREE.MeshStandardMaterial({ color: c[1], emissive: c[1], emissiveIntensity: 0.6, transparent: true, opacity: 0.35, roughness: 0.05, depthWrite: false }); all.push(shell);
      put(sph(0.011, 16, 12), shell, 0, -0.013, 0);
      put(tor(0.013, 0.0012, 6, 24), G(c[1], 1.8), 0, -0.013, 0, 1.1, 0.3, 0);
      break;
    }
    case 'c_eclipse': {
      put(tor(0.0115, 0.0022, 8, 28), G(c[1], 2.4, { toneMapped: false }), 0, -0.014, 0.001);
      put(sph(0.0105, 16, 12), M(c[0], { roughness: 0.4, metalness: 0.3 }), 0, -0.014, -0.001);
      for (let i = 0; i < 8; i++) { const an = i / 8 * TAU; put(new THREE.ConeGeometry(0.0016, 0.006, 6), G(c[1], 1.6), Math.cos(an) * 0.0155, -0.014 + Math.sin(an) * 0.0155, 0.001, 0, 0, an - Math.PI / 2); }
      break;
    }
  }
  return pivot;
}
// accroche la breloque sur le flanc gauche de l'arme (vers l'arrière), là où elle se voit à l'écran
export function addCharm(weapon, id, opts = {}) {
  const pivot = buildCharm(id); if (!pivot) return null;
  weapon.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(weapon.matrixWorld).invert(), box = new THREE.Box3(), tmp = new THREE.Box3();
  weapon.traverse(o => { if (o.isMesh && o.geometry) { o.geometry.computeBoundingBox(); tmp.copy(o.geometry.boundingBox).applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld)); box.union(tmp); } });
  if (box.isEmpty()) return null;
  const size = box.getSize(new THREE.Vector3()), ctr = box.getCenter(new THREE.Vector3());
  // flanc gauche, un peu en avant du milieu : visible en vue à la première personne (plus en arrière, elle sort de l'écran)
  pivot.position.set(box.min.x - 0.004, box.max.y - size.y * 0.3, ctr.z - size.z * 0.16);
  pivot.scale.setScalar((opts.scale || 1) * Math.max(0.9, Math.min(1.5, size.z / 0.6)));
  // out : écarte la breloque du flanc (part de sa demi-largeur) pour qu'elle ne rentre pas dans l'arme
  if (opts.out) { pivot.updateMatrixWorld(true); const cb = new THREE.Box3().setFromObject(pivot); pivot.position.x -= (cb.max.x - cb.min.x) * 0.5 * opts.out; }
  pivot.userData.charm = { rx: 0, rz: 0, vx: 0, vz: 0 };
  weapon.add(pivot);
  return pivot;
}
// balancier : la breloque pend vers le bas du monde et oscille quand l'arme bouge
const _q = new THREE.Quaternion(), _d = new THREE.Vector3();
// down : direction du bas dans le repère de la scène (vue à la 1re personne : dépend du regard)
export function swingCharm(pivot, dt, down = null) {
  const u = pivot?.userData?.charm; if (!u || !pivot.parent) return;
  pivot.parent.getWorldQuaternion(_q).invert();
  if (down) _d.copy(down); else _d.set(0, -1, 0);
  _d.applyQuaternion(_q);
  const tx = Math.atan2(-_d.z, -_d.y), tz = Math.atan2(_d.x, -_d.y), k = 90, damp = 6;
  dt = Math.min(dt, 0.05);
  u.vx += ((tx - u.rx) * k - u.vx * damp) * dt; u.rx += u.vx * dt;
  u.vz += ((tz - u.rz) * k - u.vz * damp) * dt; u.rz += u.vz * dt;
  u.rx = Math.max(-1.4, Math.min(1.4, u.rx)); u.rz = Math.max(-1.4, Math.min(1.4, u.rz));
  pivot.rotation.set(u.rx, 0, u.rz);
}

// ---------- parachutes ----------
const chuteTex = new Map();
function rng(seed) { let s = seed >>> 0 || 1; return () => ((s = Math.imul(s ^ (s >>> 15), 2246822507) ^ Math.imul(s ^ (s >>> 13), 3266489909)) >>> 0) / 4294967296; }
function drawChute(g, W, H, style, c, team) {
  const R = rng(W * 7 + style.length * 131 + (c?.[0] || team || '').length);
  const gores = (cols, n) => { for (let i = 0; i < n; i++) { g.fillStyle = cols[i % cols.length]; g.fillRect(i * W / n, 0, W / n + 1, H); } };
  switch (style) {
    case 'team': { const base = C(team || '#19e3c4'); gores(['#' + base.getHexString(), '#' + base.clone().lerp(C('#ffffff'), 0.35).getHexString()], 10); break; }
    case 'stripes': gores(c, 12); break;
    case 'checker': { const n = 16, m = 6; for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { g.fillStyle = c[(i + j) % 2]; g.fillRect(i * W / n, j * H / m, W / n + 1, H / m + 1); } break; }
    case 'dots': { g.fillStyle = c[0]; g.fillRect(0, 0, W, H); g.fillStyle = c[1]; for (let j = 0; j < 6; j++) for (let i = 0; i < 16; i++) { g.beginPath(); g.arc((i + (j % 2) * 0.5) * W / 16, (j + 0.5) * H / 6, H / 22, 0, TAU); g.fill(); } break; }
    case 'chevrons': { g.fillStyle = c[1]; g.fillRect(0, 0, W, H); g.fillStyle = c[0]; const n = 24; for (let i = -2; i < n + 2; i++) { const x = i * W / n; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + W / n / 2, 0); g.lineTo(x + W / n / 2 + H * 0.5, H); g.lineTo(x + H * 0.5, H); g.closePath(); g.fill(); } break; }
    case 'camo': { g.fillStyle = c[0]; g.fillRect(0, 0, W, H); for (let k = 1; k < c.length; k++) { g.fillStyle = c[k]; for (let i = 0; i < 26; i++) { const x = R() * W, y = R() * H, r = 10 + R() * 26; g.beginPath(); for (let a = 0; a < 9; a++) { const an = a / 9 * TAU, rr = r * (0.6 + R() * 0.6); a ? g.lineTo(x + Math.cos(an) * rr * 1.6, y + Math.sin(an) * rr) : g.moveTo(x + Math.cos(an) * rr * 1.6, y + Math.sin(an) * rr); } g.fill(); } } break; }
    case 'gradient': { const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, c[0]); gr.addColorStop(1, c[1]); g.fillStyle = gr; g.fillRect(0, 0, W, H); g.globalAlpha = 0.12; gores(['#ffffff', 'rgba(0,0,0,0)'], 12); g.globalAlpha = 1; break; }
    case 'flames': {
      g.fillStyle = c[0]; g.fillRect(0, 0, W, H);
      for (const [col, k] of [[c[1], 1], [c[2], 0.6]]) { g.fillStyle = col; for (let i = 0; i < 18; i++) { const x = (i + 0.5) * W / 18, h = H * (0.45 + R() * 0.4) * k, w = W / 18 * 0.9; g.beginPath(); g.moveTo(x - w / 2, H); g.bezierCurveTo(x - w * 0.6, H - h * 0.5, x + w * 0.1, H - h * 0.6, x, H - h); g.bezierCurveTo(x + w * 0.3, H - h * 0.55, x + w * 0.7, H - h * 0.4, x + w / 2, H); g.fill(); } }
      break;
    }
    case 'circuit': {
      g.fillStyle = c[0]; g.fillRect(0, 0, W, H); g.strokeStyle = c[1]; g.fillStyle = c[1]; g.lineWidth = 2; g.shadowColor = c[1]; g.shadowBlur = 6;
      for (let i = 0; i < 40; i++) { let x = R() * W, y = R() * H; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 3; k++) { if (R() < 0.5) x += (R() - 0.5) * 90; else y += (R() - 0.5) * 50; g.lineTo(x, y); } g.stroke(); g.beginPath(); g.arc(x, y, 3, 0, TAU); g.fill(); }
      g.shadowBlur = 0; break;
    }
    case 'stars': { g.fillStyle = c[0]; g.fillRect(0, 0, W, H); g.fillStyle = c[1]; for (let i = 0; i < 70; i++) { const x = R() * W, y = R() * H, r = R() < 0.15 ? 6 + R() * 5 : 1 + R() * 2.5; g.beginPath(); for (let k = 0; k <= 10; k++) { const an = -Math.PI / 2 + k * Math.PI / 5, rr = k % 2 ? r * 0.45 : r; k ? g.lineTo(x + Math.cos(an) * rr, y + Math.sin(an) * rr) : g.moveTo(x + Math.cos(an) * rr, y + Math.sin(an) * rr); } g.fill(); } break; }
    case 'rainbow': gores(['#ff3b3b', '#ff9f1c', '#ffd60a', '#3ddc84', '#19e3c4', '#3d8bff', '#8b5cff', '#ff4fd8'], 16); break;
    case 'galaxy': {
      g.fillStyle = c[0]; g.fillRect(0, 0, W, H);
      for (let i = 0; i < 14; i++) { const x = R() * W, y = R() * H, r = 30 + R() * 70, gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, (i % 2 ? c[1] : c[2]) + 'aa'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); }
      g.fillStyle = '#ffffff'; for (let i = 0; i < 120; i++) { g.globalAlpha = 0.4 + R() * 0.6; g.fillRect(R() * W, R() * H, 1.5, 1.5); } g.globalAlpha = 1;
      break;
    }
    default: gores(['#888', '#aaa'], 10);
  }
  // ourlet sombre en bas de la voile et coutures
  g.fillStyle = 'rgba(0,0,0,0.45)'; g.fillRect(0, H - 8, W, 8);
  g.strokeStyle = 'rgba(0,0,0,0.18)'; g.lineWidth = 1; for (let i = 0; i < 10; i++) { g.beginPath(); g.moveTo(i * W / 10, 0); g.lineTo(i * W / 10, H); g.stroke(); }
}
export function chuteCanvas(id, team) {
  const it = COSMETICS[id] && COSMETICS[id].slot === 'chute' ? COSMETICS[id] : COSMETICS.p_equipe;
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 256;
  drawChute(cv.getContext('2d'), 512, 256, it.style, it.c, team);
  return cv;
}
export function buildChute(id, team) {
  const it = COSMETICS[id] && COSMETICS[id].slot === 'chute' ? COSMETICS[id] : COSMETICS.p_equipe;
  const key = it.style === 'team' ? 'team' + team : id;
  let tex = chuteTex.get(key);
  if (!tex) { tex = new THREE.CanvasTexture(chuteCanvas(id, team)); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; chuteTex.set(key, tex); }
  const g = new THREE.Group();
  const canopy = new THREE.Mesh(new THREE.SphereGeometry(1.6, 24, 8, 0, TAU, 0, Math.PI / 2.4), new THREE.MeshStandardMaterial({ map: tex, side: THREE.DoubleSide, roughness: 0.7 }));
  canopy.scale.y = 0.55; canopy.position.y = 3.6; g.add(canopy);
  const lm = new THREE.MeshBasicMaterial({ color: '#dddddd' });
  for (const [x, z] of [[-1.1, -0.6], [1.1, -0.6], [-1.1, 0.6], [1.1, 0.6]]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 2.2, 3), lm); l.position.set(x * 0.55, 2.6, z * 0.55); l.rotation.z = -x * 0.25; l.rotation.x = z * 0.25; g.add(l); }
  // liseré aux couleurs de l'équipe au bord de la voile : on reconnaît toujours alliés et ennemis
  const hem = new THREE.Mesh(new THREE.TorusGeometry(1.6 * Math.sin(Math.PI / 2.4), 0.04, 6, 40), new THREE.MeshStandardMaterial({ color: team || '#19e3c4', emissive: team || '#19e3c4', emissiveIntensity: 0.35, roughness: 0.6 }));
  hem.rotation.x = Math.PI / 2; hem.position.y = 3.6 + 1.6 * Math.cos(Math.PI / 2.4) * 0.55; g.add(hem);
  g.userData.canopy = canopy;
  return g;
}

// ---------- traînées (particules) ----------
const SHAPES = new Map();
function shapeTex(shape) {
  if (SHAPES.has(shape)) return SHAPES.get(shape);
  const S = 64, cv = document.createElement('canvas'); cv.width = cv.height = S; const g = cv.getContext('2d');
  g.fillStyle = '#fff'; g.strokeStyle = '#fff'; g.translate(S / 2, S / 2);
  const poly = (n, r0, r1) => { g.beginPath(); for (let i = 0; i <= n * 2; i++) { const a = -Math.PI / 2 + i * Math.PI / n, r = i % 2 ? r1 : r0; i ? g.lineTo(Math.cos(a) * r, Math.sin(a) * r) : g.moveTo(Math.cos(a) * r, Math.sin(a) * r); } g.fill(); };
  switch (shape) {
    case 'soft': { const gr = g.createRadialGradient(0, 0, 0, 0, 0, S / 2); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.45, 'rgba(255,255,255,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(-S / 2, -S / 2, S, S); break; }
    case 'dot': { const gr = g.createRadialGradient(0, 0, 0, 0, 0, S / 2); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.3, 'rgba(255,255,255,0.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(-S / 2, -S / 2, S, S); break; }
    case 'ring': g.lineWidth = 4; g.beginPath(); g.arc(0, 0, S * 0.38, 0, TAU); g.stroke(); g.globalAlpha = 0.25; g.fill(); g.globalAlpha = 1; g.beginPath(); g.arc(-8, -9, 5, 0, TAU); g.fill(); break;
    case 'heart': g.beginPath(); g.moveTo(0, 22); g.bezierCurveTo(30, 2, 22, -26, 0, -12); g.bezierCurveTo(-22, -26, -30, 2, 0, 22); g.fill(); break;
    case 'note': g.beginPath(); g.ellipse(-8, 14, 11, 8, -0.4, 0, TAU); g.fill(); g.fillRect(1, -24, 5, 40); g.beginPath(); g.moveTo(6, -24); g.quadraticCurveTo(22, -14, 16, 2); g.quadraticCurveTo(18, -10, 6, -12); g.fill(); break;
    case 'leaf': g.beginPath(); g.moveTo(0, -26); g.quadraticCurveTo(24, -4, 0, 26); g.quadraticCurveTo(-24, -4, 0, -26); g.fill(); g.globalCompositeOperation = 'destination-out'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, -20); g.lineTo(0, 22); g.stroke(); break;
    case 'flake': g.lineWidth = 4; g.lineCap = 'round'; for (let i = 0; i < 6; i++) { g.rotate(Math.PI / 3); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -24); g.moveTo(0, -14); g.lineTo(7, -20); g.moveTo(0, -14); g.lineTo(-7, -20); g.stroke(); } break;
    case 'square': g.fillRect(-18, -18, 36, 36); break;
    case 'star4': poly(4, 28, 6); break;
    case 'star5': poly(5, 26, 11); break;
    case 'bolt': g.beginPath(); g.moveTo(6, -28); g.lineTo(-14, 4); g.lineTo(-1, 4); g.lineTo(-8, 28); g.lineTo(14, -6); g.lineTo(1, -6); g.closePath(); g.fill(); break;
  }
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  SHAPES.set(shape, tex);
  return tex;
}
export const TRAIL_STYLE = {
  spark: { shape: 'star4', life: 0.55, size: [0.2, 0.06], vel: 1.2, grav: -2.5, add: true },
  smoke: { shape: 'soft', life: 1.4, size: [0.35, 0.95], vel: 0.35, grav: 0.4, add: false, alpha: 0.5 },
  bubble: { shape: 'ring', life: 1.3, size: [0.16, 0.24], vel: 0.4, grav: 0.6, add: false },
  heart: { shape: 'heart', life: 1.1, size: [0.22, 0.14], vel: 0.5, grav: 0.5, add: false },
  note: { shape: 'note', life: 1.1, size: [0.24, 0.18], vel: 0.5, grav: 0.6, add: false },
  leaf: { shape: 'leaf', life: 1.3, size: [0.2, 0.16], vel: 0.6, grav: -0.8, add: false },
  snow: { shape: 'flake', life: 1.3, size: [0.18, 0.12], vel: 0.4, grav: -0.5, add: true },
  pixel: { shape: 'square', life: 0.9, size: [0.15, 0.08], vel: 0.6, grav: 0, add: false },
  star: { shape: 'star5', life: 1.0, size: [0.22, 0.05], vel: 0.6, grav: 0, add: true },
  fire: { shape: 'soft', life: 0.6, size: [0.34, 0.08], vel: 0.5, grav: 1.6, add: true },
  bolt: { shape: 'bolt', life: 0.32, size: [0.3, 0.24], vel: 0.9, grav: 0, add: true },
  rainbow: { shape: 'soft', life: 0.9, size: [0.26, 0.18], vel: 0.25, grav: 0, add: true, hue: true },
};
const PV = `attribute float size; attribute float alpha; attribute vec3 pcol; varying float vA; varying vec3 vC; uniform float uScale;
void main(){ vA = alpha; vC = pcol; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = size * uScale / max(0.1, -mv.z); gl_Position = projectionMatrix * mv; }`;
const PF = `uniform sampler2D map; varying float vA; varying vec3 vC;
void main(){ vec4 t = texture2D(map, gl_PointCoord); float a = t.a * vA; if (a < 0.01) discard; gl_FragColor = vec4(vC * t.rgb, a);
  #include <colorspace_fragment>
}`;
export class TrailFx {
  constructor(scene, max = 220) { this.scene = scene; this.max = max; this.sys = new Map(); this.uScale = 600; this.t = 0; }
  sysFor(id) {
    let s = this.sys.get(id); if (s) return s;
    const it = COSMETICS[id]; if (!it || it.slot !== 'trail') return null;
    const st = TRAIL_STYLE[it.style] || TRAIL_STYLE.spark, n = this.max;
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), size = new Float32Array(n), alpha = new Float32Array(n);
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('pcol', new THREE.BufferAttribute(col, 3));
    geo.setAttribute('size', new THREE.BufferAttribute(size, 1)); geo.setAttribute('alpha', new THREE.BufferAttribute(alpha, 1));
    const mat = new THREE.ShaderMaterial({ vertexShader: PV, fragmentShader: PF, uniforms: { map: { value: shapeTex(st.shape) }, uScale: { value: this.uScale } }, transparent: true, depthWrite: false, blending: st.add ? THREE.AdditiveBlending : THREE.NormalBlending });
    const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; pts.renderOrder = 5; this.scene.add(pts);
    s = { id, st, cols: (it.c || ['#ffffff']).map(C), pts, geo, mat, n, live: 0, p: [], acc: 0 };
    this.sys.set(id, s);
    return s;
  }
  // émet autour d'un point pendant dt secondes (rate particules par seconde)
  emit(id, x, y, z, dt, rate = 32, spread = 0.25) {
    const s = this.sysFor(id); if (!s) return;
    s.acc += rate * Math.min(dt, 0.1);
    while (s.acc >= 1) {
      s.acc -= 1;
      if (s.p.length >= s.n) s.p.shift();
      const st = s.st, a = Math.random() * TAU, r = Math.random() * spread;
      const col = st.hue ? new THREE.Color().setHSL((this.t * 0.35 + Math.random() * 0.08) % 1, 0.9, 0.6) : s.cols[(Math.random() * s.cols.length) | 0];
      s.p.push({ x: x + Math.cos(a) * r, y: y + (Math.random() - 0.5) * spread, z: z + Math.sin(a) * r, vx: (Math.random() - 0.5) * st.vel, vy: (Math.random() - 0.5) * st.vel, vz: (Math.random() - 0.5) * st.vel, age: 0, life: st.life * (0.75 + Math.random() * 0.5), col });
    }
  }
  update(dt, camera, viewH) {
    this.t += dt;
    if (camera && viewH) this.uScale = viewH / (2 * Math.tan((camera.fov || 70) * Math.PI / 360));
    for (const s of this.sys.values()) {
      const st = s.st, P = s.geo.attributes.position.array, Cc = s.geo.attributes.pcol.array, Sz = s.geo.attributes.size.array, A = s.geo.attributes.alpha.array;
      s.p = s.p.filter(q => (q.age += dt) < q.life);
      let i = 0;
      for (const q of s.p) {
        q.vy += st.grav * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt;
        if (st.shape === 'leaf' || st.shape === 'flake') q.x += Math.sin((q.age + i) * 5) * 0.4 * dt;
        const k = q.age / q.life;
        P[i * 3] = q.x; P[i * 3 + 1] = q.y; P[i * 3 + 2] = q.z;
        Cc[i * 3] = q.col.r; Cc[i * 3 + 1] = q.col.g; Cc[i * 3 + 2] = q.col.b;
        Sz[i] = st.size[0] + (st.size[1] - st.size[0]) * k;
        A[i] = (st.alpha ?? 1) * (k < 0.15 ? k / 0.15 : 1 - (k - 0.15) / 0.85);
        i++;
      }
      s.live = i; s.geo.setDrawRange(0, i);
      for (const n of ['position', 'pcol', 'size', 'alpha']) s.geo.attributes[n].needsUpdate = true;
      s.mat.uniforms.uScale.value = this.uScale;
      s.pts.visible = i > 0;
    }
  }
  clear() { for (const s of this.sys.values()) { s.p = []; s.pts.visible = false; } }
  dispose() { for (const s of this.sys.values()) { this.scene.remove(s.pts); s.geo.dispose(); s.mat.dispose(); } this.sys.clear(); }
}

// ---------- graffitis ----------
const sprayCv = new Map(), sprayTx = new Map();
function sprayPaint(g, S, it) {
  const [c1, c2, c3] = it.c || ['#19e3c4', '#0b3d36', '#ffffff'];
  const R = rng(S + (it.text || it.style || '').length * 977 + (c1 || '').charCodeAt(1));
  g.clearRect(0, 0, S, S); g.save(); g.translate(S / 2, S / 2);
  g.lineJoin = 'round'; g.lineCap = 'round';
  const outline = (fill, w = S * 0.035, stroke = c2) => { g.lineWidth = w; g.strokeStyle = stroke; g.stroke(); g.fillStyle = fill; g.fill(); };
  const k = S / 256;
  switch (it.style) {
    case 'text': case 'burst': {
      if (it.style === 'burst') { g.beginPath(); for (let i = 0; i <= 28; i++) { const an = i / 28 * TAU, r = (i % 2 ? 78 : 118) * k; i ? g.lineTo(Math.cos(an) * r, Math.sin(an) * r * 0.8) : g.moveTo(Math.cos(an) * r, Math.sin(an) * r * 0.8); } outline(c1); }
      const txt = it.text || 'GG'; let fs = 120 * k; g.font = `900 ${fs}px "Chakra Petch", Impact, sans-serif`;
      while (g.measureText(txt).width > S * 0.86 && fs > 30) { fs -= 4; g.font = `900 ${fs}px "Chakra Petch", Impact, sans-serif`; }
      g.rotate(-0.12); g.textAlign = 'center'; g.textBaseline = 'middle';
      g.lineWidth = 14 * k; g.strokeStyle = it.style === 'burst' ? '#ffffff' : c2; g.strokeText(txt, 0, 0);
      g.fillStyle = it.style === 'burst' ? c2 : c1; g.fillText(txt, 0, 0);
      g.fillStyle = 'rgba(255,255,255,0.55)'; g.fillText(txt, -3 * k, -4 * k); g.fillStyle = it.style === 'burst' ? c2 : c1; g.fillText(txt, 0, 2 * k);
      break;
    }
    case 'heart': g.beginPath(); g.moveTo(0, 86 * k); g.bezierCurveTo(120 * k, 10 * k, 90 * k, -100 * k, 0, -44 * k); g.bezierCurveTo(-90 * k, -100 * k, -120 * k, 10 * k, 0, 86 * k); outline(c1); break;
    case 'bolt': g.beginPath(); g.moveTo(26 * k, -110 * k); g.lineTo(-58 * k, 14 * k); g.lineTo(-6 * k, 14 * k); g.lineTo(-30 * k, 110 * k); g.lineTo(60 * k, -22 * k); g.lineTo(6 * k, -22 * k); g.closePath(); outline(c1); break;
    case 'smile': g.beginPath(); g.arc(0, 0, 100 * k, 0, TAU); outline(c1); g.fillStyle = c2; g.beginPath(); g.ellipse(-34 * k, -26 * k, 12 * k, 20 * k, 0, 0, TAU); g.ellipse(34 * k, -26 * k, 12 * k, 20 * k, 0, 0, TAU); g.fill(); g.lineWidth = 14 * k; g.strokeStyle = c2; g.beginPath(); g.arc(0, 8 * k, 58 * k, 0.25, Math.PI - 0.25); g.stroke(); break;
    case 'skull': g.beginPath(); g.arc(0, -16 * k, 88 * k, Math.PI * 0.85, Math.PI * 2.15); g.lineTo(46 * k, 96 * k); g.lineTo(-46 * k, 96 * k); g.closePath(); outline(c1); g.fillStyle = c2; g.beginPath(); g.arc(-34 * k, -6 * k, 24 * k, 0, TAU); g.arc(34 * k, -6 * k, 24 * k, 0, TAU); g.fill(); g.beginPath(); g.moveTo(0, 26 * k); g.lineTo(-12 * k, 48 * k); g.lineTo(12 * k, 48 * k); g.fill(); for (let i = -2; i <= 2; i++) g.fillRect(i * 16 * k - 3 * k, 70 * k, 6 * k, 24 * k); break;
    case 'crown': g.beginPath(); g.moveTo(-100 * k, 70 * k); g.lineTo(-110 * k, -60 * k); g.lineTo(-50 * k, 0); g.lineTo(0, -90 * k); g.lineTo(50 * k, 0); g.lineTo(110 * k, -60 * k); g.lineTo(100 * k, 70 * k); g.closePath(); outline(c1); g.fillStyle = '#ef233c'; for (const x of [-60, 0, 60]) { g.beginPath(); g.arc(x * k, 40 * k, 12 * k, 0, TAU); g.fill(); } break;
    case 'target': for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(0, 0, (110 - i * 22) * k, 0, TAU); g.fillStyle = i % 2 ? c2 : c1; g.fill(); } g.lineWidth = 6 * k; g.strokeStyle = '#111'; g.beginPath(); g.moveTo(-120 * k, 0); g.lineTo(120 * k, 0); g.moveTo(0, -120 * k); g.lineTo(0, 120 * k); g.stroke(); break;
    case 'flame': g.beginPath(); g.moveTo(0, -116 * k); g.bezierCurveTo(70 * k, -40 * k, 96 * k, 30 * k, 60 * k, 90 * k); g.bezierCurveTo(30 * k, 120 * k, -30 * k, 120 * k, -60 * k, 90 * k); g.bezierCurveTo(-96 * k, 30 * k, -40 * k, -30 * k, 0, -116 * k); outline(c1, S * 0.035, '#3a0d00'); g.beginPath(); g.moveTo(0, -30 * k); g.bezierCurveTo(40 * k, 10 * k, 50 * k, 60 * k, 20 * k, 92 * k); g.bezierCurveTo(0, 104 * k, -20 * k, 100 * k, -32 * k, 80 * k); g.bezierCurveTo(-44 * k, 40 * k, -10 * k, 10 * k, 0, -30 * k); g.fillStyle = c2; g.fill(); break;
    case 'thumb': g.beginPath(); g.moveTo(-70 * k, -10 * k); g.lineTo(-20 * k, -10 * k); g.lineTo(-10 * k, -90 * k); g.quadraticCurveTo(10 * k, -110 * k, 26 * k, -86 * k); g.lineTo(18 * k, -16 * k); g.lineTo(76 * k, -16 * k); g.quadraticCurveTo(100 * k, -10 * k, 90 * k, 14 * k); g.lineTo(80 * k, 86 * k); g.quadraticCurveTo(74 * k, 100 * k, 56 * k, 100 * k); g.lineTo(-70 * k, 100 * k); g.closePath(); outline(c1); g.fillStyle = c2; g.fillRect(-104 * k, -14 * k, 30 * k, 118 * k); break;
    case 'eclipse': {
      for (let i = 0; i < 16; i++) { g.save(); g.rotate(i / 16 * TAU); g.beginPath(); g.moveTo(-10 * k, -84 * k); g.lineTo(0, -124 * k); g.lineTo(10 * k, -84 * k); g.fillStyle = c1; g.fill(); g.restore(); }
      g.beginPath(); g.arc(0, 0, 84 * k, 0, TAU); g.fillStyle = c1; g.fill();
      g.beginPath(); g.arc(18 * k, -10 * k, 76 * k, 0, TAU); g.fillStyle = c2; g.fill();
      break;
    }
    case 'set': {
      // badge de collection : disque aux couleurs de la collection, bande, étoile et nom
      g.beginPath(); g.arc(0, -14 * k, 92 * k, 0, TAU); g.fillStyle = c1; g.fill(); g.lineWidth = 12 * k; g.strokeStyle = c2; g.stroke();
      g.save(); g.beginPath(); g.arc(0, -14 * k, 86 * k, 0, TAU); g.clip(); g.fillStyle = c3; g.globalAlpha = 0.85; g.rotate(-0.5); g.fillRect(-140 * k, -34 * k, 280 * k, 34 * k); g.restore();
      g.fillStyle = '#ffffff'; g.beginPath(); for (let i = 0; i <= 10; i++) { const an = -Math.PI / 2 + i * Math.PI / 5, r = (i % 2 ? 16 : 38) * k; i ? g.lineTo(Math.cos(an) * r, -22 * k + Math.sin(an) * r) : g.moveTo(Math.cos(an) * r, -22 * k + Math.sin(an) * r); } g.fill();
      const name = (it.text || '').toUpperCase(); let fs = 40 * k; g.font = `900 ${fs}px "Chakra Petch", Impact, sans-serif`;
      while (g.measureText(name).width > 220 * k && fs > 14) { fs -= 2; g.font = `900 ${fs}px "Chakra Petch", Impact, sans-serif`; }
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.rotate(-0.06);
      g.lineWidth = 9 * k; g.strokeStyle = '#111111'; g.strokeText(name, 0, 92 * k); g.fillStyle = '#ffffff'; g.fillText(name, 0, 92 * k);
      break;
    }
  }
  g.restore();
  // effet bombe : coulures sous les formes et grain
  const img = g.getImageData(0, 0, S, S), d = img.data;
  for (let n = 0; n < 9; n++) {
    const x = Math.floor(S * (0.2 + R() * 0.6)); let y = Math.floor(S * 0.55);
    while (y < S - 1 && d[(y * S + x) * 4 + 3] < 40) y++;
    while (y < S - 1 && d[((y + 1) * S + x) * 4 + 3] > 40) y++;
    if (y >= S - 2) continue;
    const len = Math.floor(S * (0.04 + R() * 0.12)), src = (y * S + x) * 4;
    for (let j = 1; j < len && y + j < S; j++) for (let w = 0; w < 3; w++) { const o = ((y + j) * S + x + w - 1) * 4; d[o] = d[src]; d[o + 1] = d[src + 1]; d[o + 2] = d[src + 2]; d[o + 3] = Math.max(d[o + 3], 220 * (1 - j / len)); }
  }
  for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 0) { const v = (R() - 0.5) * 26; d[i] = Math.max(0, Math.min(255, d[i] + v)); d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + v)); d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + v)); }
  g.putImageData(img, 0, 0);
}
export function sprayCanvas(id, S = 256) {
  const it = COSMETICS[id] && COSMETICS[id].slot === 'spray' ? COSMETICS[id] : COSMETICS.g_gg, key = id + '|' + S;
  if (sprayCv.has(key)) return sprayCv.get(key);
  const cv = document.createElement('canvas'); cv.width = cv.height = S;
  sprayPaint(cv.getContext('2d'), S, it);
  sprayCv.set(key, cv);
  return cv;
}
export function sprayTexture(id) {
  if (sprayTx.has(id)) return sprayTx.get(id);
  const t = new THREE.CanvasTexture(sprayCanvas(id)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  sprayTx.set(id, t);
  return t;
}
// graffiti posé : plan de 1,1 m collé à la surface (n : normale), légèrement tourné au hasard
export function makeSprayDecal(id, p, n, yaw = 0) {
  const mat = new THREE.MeshBasicMaterial({ map: sprayTexture(id), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, opacity: 0.95 });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1), mat);
  m.position.set(p[0] + n[0] * 0.02, p[1] + n[1] * 0.02, p[2] + n[2] * 0.02);
  if (Math.abs(n[1]) > 0.7) { m.rotation.set(-Math.PI / 2, 0, -yaw); }
  else { m.lookAt(m.position.x + n[0], m.position.y + n[1], m.position.z + n[2]); m.rotateZ((Math.random() - 0.5) * 0.25); }
  m.renderOrder = 2;
  return m;
}

// ---------- vignettes du casier ----------
let TR = null;
function thumbRig() {
  if (TR) return TR;
  const cv = document.createElement('canvas'); cv.width = cv.height = 192;
  const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, preserveDrawingBuffer: true }); renderer.debug.checkShaderErrors = false;
  renderer.setPixelRatio(1); renderer.setSize(192, 192, false); renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight('#ffffff', '#40384f', 1.7));
  const d = new THREE.DirectionalLight('#ffffff', 2.6); d.position.set(2, 3, 2.5); scene.add(d);
  const r = new THREE.DirectionalLight('#8b5cff', 1.2); r.position.set(-3, 1, -2); scene.add(r);
  const camera = new THREE.PerspectiveCamera(30, 1, 0.001, 50);
  TR = { cv, renderer, scene, camera };
  return TR;
}
const thumbs = new Map();
function render3d(obj, view) {
  const { renderer, scene, camera, cv } = thumbRig();
  const holder = new THREE.Group(); holder.add(obj); scene.add(holder);
  holder.rotation.set(view.rx || 0, view.ry || 0, 0);
  holder.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(holder), c = box.getCenter(new THREE.Vector3()), s = box.getSize(new THREE.Vector3());
  const dist = Math.max(s.x, s.y, s.z * 0.8) / (2 * Math.tan(15 * Math.PI / 180)) * 1.25 + s.z * 0.5;
  camera.position.set(c.x, c.y + (view.up || 0) * dist, c.z + dist); camera.lookAt(c);
  renderer.setClearColor(0x000000, 0); renderer.clear();
  renderer.render(scene, camera);
  const url = cv.toDataURL('image/png');
  scene.remove(holder);
  holder.traverse(o => { if (o.isMesh) { o.geometry.dispose(); (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => m.dispose()); } });
  return url;
}
function trailThumb(it) {
  const S = 160, cv = document.createElement('canvas'); cv.width = cv.height = S; const g = cv.getContext('2d');
  const st = TRAIL_STYLE[it.style] || TRAIL_STYLE.spark, img = shapeTex(st.shape).image, cols = it.c || ['#fff'];
  const R = rng(it.name.length * 31 + 7);
  for (let i = 0; i < 26; i++) {
    const t = i / 25, x = S * (0.12 + t * 0.76) + (R() - 0.5) * 14, y = S * (0.82 - t * 0.64 + Math.sin(t * 5) * 0.06) + (R() - 0.5) * 14, sz = (st.size[0] * 70) * (0.5 + t * 0.7);
    const tc = document.createElement('canvas'); tc.width = tc.height = 64; const tg = tc.getContext('2d');
    tg.drawImage(img, 0, 0, 64, 64); tg.globalCompositeOperation = 'source-in';
    tg.fillStyle = st.hue ? `hsl(${(t * 300) | 0},90%,60%)` : cols[i % cols.length]; tg.fillRect(0, 0, 64, 64);
    g.globalAlpha = 0.35 + t * 0.65; if (st.add) g.globalCompositeOperation = 'lighter';
    g.drawImage(tc, x - sz / 2, y - sz / 2, sz, sz); g.globalCompositeOperation = 'source-over';
  }
  g.globalAlpha = 1;
  return cv.toDataURL('image/png');
}
function chuteThumb(id, team) {
  const S = 160, cv = document.createElement('canvas'); cv.width = cv.height = S; const g = cv.getContext('2d'), src = chuteCanvas(id, team);
  g.save(); g.beginPath(); g.moveTo(S * 0.06, S * 0.62); g.quadraticCurveTo(S * 0.5, -S * 0.12, S * 0.94, S * 0.62);
  for (let i = 8; i >= 0; i--) { const x = S * (0.06 + i * 0.11); g.quadraticCurveTo(x + S * 0.055, S * 0.56, x, S * 0.62); }
  g.closePath(); g.clip(); g.drawImage(src, 0, 0, 256, 256, 0, S * 0.04, S, S * 0.6); g.restore();
  g.strokeStyle = 'rgba(230,230,230,.8)'; g.lineWidth = 1.2;
  for (const x of [0.1, 0.32, 0.68, 0.9]) { g.beginPath(); g.moveTo(S * x, S * 0.6); g.lineTo(S * 0.5, S * 0.86); g.stroke(); }
  g.fillStyle = '#2b2f3a'; g.beginPath(); g.arc(S * 0.5, S * 0.86, S * 0.05, 0, TAU); g.fill();
  return cv.toDataURL('image/png');
}
// image d'un objet (data URL), calculée une seule fois
export function cosThumb(id, team = '#19e3c4') {
  if (thumbs.has(id)) return thumbs.get(id);
  const it = COSMETICS[id]; if (!it) return '';
  let url = '';
  try {
    if (it.slot === 'hat') { const g = new THREE.Group(); addHat(id, g, []); url = render3d(g, { rx: 0.35, ry: Math.PI - 0.55 }); }
    else if (it.slot === 'back') { const up = new THREE.Group(); addBack(id, up, [], true); url = render3d(up, { rx: 0.15, ry: 0.6 }); }
    else if (it.slot === 'charm') { const p = buildCharm(id); url = render3d(p, { rx: 0.2, ry: -0.5 }); }
    else if (it.slot === 'chute') url = chuteThumb(id, team);
    else if (it.slot === 'trail') url = trailThumb(it);
    else if (it.slot === 'spray') url = sprayCanvas(id, 160).toDataURL('image/png');
  } catch (e) { console.warn('vignette', id, e); }
  thumbs.set(id, url);
  return url;
}
