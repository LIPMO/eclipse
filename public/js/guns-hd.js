// 1.85 : armes réalistes (arme en main et aperçu de la Collection). Pièces mécaniques détaillées, matériaux réalistes
// (acier phosphaté, aluminium anodisé, polymère granuleux, caoutchouc, verre traité), découpes réelles (fentes du garde-main,
// pontet, passant de sangle). Repère : l'arme pointe vers -Z, origine ≈ poignée ; profils latéraux en [avant, haut].
// Les positions des viseurs et de la bouche du canon sont celles des modèles simples (la visée ne bouge pas).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// ---------- géométrie ----------
function mkShape(pts) {
  const s = new THREE.Shape();
  pts.forEach((p, i) => { if (i === 0) s.moveTo(p[0], p[1]); else if (p.length === 4) s.quadraticCurveTo(p[2], p[3], p[0], p[1]); else s.lineTo(p[0], p[1]); });
  return s;
}
function profGeo(pts, width, { bevel = 0.003, holes = [], uv = 2.6, seg = 8 } = {}) {
  const s = mkShape(pts);
  for (const h of holes) { const hp = new THREE.Path(); h.forEach((p, i) => i ? hp.lineTo(p[0], p[1]) : hp.moveTo(p[0], p[1])); s.holes.push(hp); }
  const b = Math.min(bevel, width * 0.3), depth = Math.max(0.001, width - b * 2);
  const geo = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: b > 0, bevelThickness: b, bevelSize: b * 0.8, bevelSegments: 2, curveSegments: seg });
  geo.translate(0, 0, -depth / 2); geo.rotateY(Math.PI / 2);
  const a = geo.attributes.uv; for (let i = 0; i < a.count; i++) a.setXY(i, a.getX(i) * uv, a.getY(i) * uv);
  return geo;
}
const pill = (f, y, len, h) => { const r = h / 2, n = 6, pts = []; for (let i = 0; i <= n; i++) { const a = -Math.PI / 2 + Math.PI * i / n; pts.push([f + len / 2 - r + Math.cos(a) * r, y + Math.sin(a) * r]); } for (let i = 0; i <= n; i++) { const a = Math.PI / 2 + Math.PI * i / n; pts.push([f - len / 2 + r + Math.cos(a) * r, y + Math.sin(a) * r]); } return pts; };
const boxGeo = (w, h, d, x, y, z, r = 0.002) => { const rr = Math.min(r, h * 0.3, d * 0.3, w * 0.3); const g = profGeo([[-d / 2 + rr, -h / 2 + rr], [d / 2 - rr, -h / 2 + rr], [d / 2 - rr, h / 2 - rr], [-d / 2 + rr, h / 2 - rr]], w, { bevel: rr }); g.translate(x, y, z); return g; };
const tubeGeo = (r, len, x, y, z, seg = 18, r2 = r) => { const g = new THREE.CylinderGeometry(r2, r, len, seg); g.rotateX(Math.PI / 2); g.translate(x, y, z); return g; };
const rodXGeo = (r, len, x, y, z, seg = 12) => { const g = new THREE.CylinderGeometry(r, r, len, seg); g.rotateZ(Math.PI / 2); g.translate(x, y, z); return g; };
const rodYGeo = (r, len, x, y, z, seg = 12) => { const g = new THREE.CylinderGeometry(r, r, len, seg); g.translate(x, y, z); return g; };

// ---------- matériaux (créés une fois) ----------
function heightNormal(size, h, strength) { // carte de normales calculée depuis une fonction de hauteur (motif répétable)
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d'), img = g.createImageData(size, size), H = new Float32Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) H[y * size + x] = h(x / size, y / size);
  const at = (x, y) => H[((y + size) % size) * size + ((x + size) % size)];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    let nx = (at(x - 1, y) - at(x + 1, y)) * strength, ny = (at(x, y + 1) - at(x, y - 1)) * strength, nz = 1; const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
    const i = (y * size + x) * 4; img.data[i] = (nx * 0.5 + 0.5) * 255; img.data[i + 1] = (ny * 0.5 + 0.5) * 255; img.data[i + 2] = (nz * 0.5 + 0.5) * 255; img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t;
}
function roughVar(size, base, amp) { // rugosité légèrement irrégulière (usure, traces d'usinage)
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d'), img = g.createImageData(size, size);
  let sd = 7; const R = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < size * size; i++) { const v = Math.max(0, Math.min(255, (base + (R() - 0.5) * amp + Math.sin(i % size * 0.9) * amp * 0.25) * 255)); img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v; img.data[i * 4 + 3] = 255; }
  g.putImageData(img, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
let MAT = null;
export function mats() {
  if (MAT) return MAT;
  let sd = 3; const R = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  const dots = Array.from({ length: 900 }, () => [R(), R(), 0.006 + R() * 0.012]);
  const stipple = heightNormal(128, (u, v) => { let h = 0; for (let k = 0; k < 40; k++) { const d = dots[(Math.floor(u * 30) * 31 + Math.floor(v * 30) * 7 + k) % dots.length]; const dx = Math.min(Math.abs(u - d[0]), 1 - Math.abs(u - d[0])), dy = Math.min(Math.abs(v - d[1]), 1 - Math.abs(v - d[1])); h = Math.max(h, 1 - Math.hypot(dx, dy) / d[2]); } return Math.max(0, h); }, 2.2);
  const knurl = heightNormal(64, (u, v) => Math.abs(Math.sin((u + v) * Math.PI * 8)) * Math.abs(Math.sin((u - v) * Math.PI * 8)), 3.5);
  const ribs = heightNormal(64, (u, v) => 0.5 + 0.5 * Math.sin(v * Math.PI * 16), 1.6);
  const rough = roughVar(64, 0.42, 0.18);
  MAT = {
    steel: new THREE.MeshStandardMaterial({ color: '#3d4046', metalness: 0.75, roughness: 0.38, roughnessMap: rough }),
    groove: new THREE.MeshStandardMaterial({ color: '#0e0f11', metalness: 0.4, roughness: 0.7 }),
    bright: new THREE.MeshStandardMaterial({ color: '#9aa1ab', metalness: 1, roughness: 0.22 }),
    alu: new THREE.MeshStandardMaterial({ color: '#3a3d44', metalness: 0.6, roughness: 0.46, roughnessMap: rough }),
    poly: new THREE.MeshStandardMaterial({ color: '#222428', metalness: 0.05, roughness: 0.82, normalMap: stipple, normalScale: new THREE.Vector2(0.9, 0.9) }),
    polySmooth: new THREE.MeshStandardMaterial({ color: '#202226', metalness: 0.05, roughness: 0.62 }),
    rubber: new THREE.MeshStandardMaterial({ color: '#141516', metalness: 0, roughness: 0.95, normalMap: ribs, normalScale: new THREE.Vector2(0.8, 0.8) }),
    knurl: new THREE.MeshStandardMaterial({ color: '#3a3d43', metalness: 0.9, roughness: 0.35, normalMap: knurl }),
    bore: new THREE.MeshBasicMaterial({ color: '#050505' }),
    white: new THREE.MeshBasicMaterial({ color: '#f2f2ea' }),
    tritium: new THREE.MeshBasicMaterial({ color: '#7dff9c', toneMapped: false }),
    glass: new THREE.MeshPhysicalMaterial({ color: '#16304a', metalness: 0.2, roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.02, transparent: true, opacity: 0.85, emissive: '#0b2140', emissiveIntensity: 0.5 }),
    wood: new THREE.MeshStandardMaterial({ color: '#5a3a22', metalness: 0, roughness: 0.6 }),
  };
  return MAT;
}

// ---------- assemblage ----------
function kit(g) {
  const parts = new Map(); // matériau → géométries (fusionnées à la fin : peu d'objets à dessiner)
  const put = (geo, mat) => { if (!parts.has(mat)) parts.set(mat, []); parts.get(mat).push(geo); return geo; };
  const done = () => { for (const [mat, geos] of parts) { const m = new THREE.Mesh(mergeGeometries(geos.map(x => x.index ? x.toNonIndexed() : x)), mat); m.castShadow = true; m.receiveShadow = true; g.add(m); } };
  return { put, done };
}
// rail Picatinny : semelle + dents régulières
function rail(put, mat, z0, z1, y, w = 0.05) {
  put(boxGeo(w * 0.86, 0.008, Math.abs(z1 - z0), 0, y, (z0 + z1) / 2, 0.002), mat);
  for (let z = Math.max(z0, z1) - 0.006; z > Math.min(z0, z1) + 0.004; z -= 0.0125) put(boxGeo(w, 0.0065, 0.0072, 0, y + 0.0068, z, 0.0012), mat);
}
// pontet découpé (anneau) + détente
function guard(put, poly, steel, f0, y0, len = 0.075) {
  put(profGeo([[f0, y0], [f0 + len, y0], [f0 + len + 0.006, y0 - 0.012], [f0 + len - 0.004, y0 - 0.045], [f0, y0 - 0.045], [f0 - 0.006, y0 - 0.035]], 0.012, { bevel: 0.002, holes: [[[f0 + 0.008, y0 - 0.008], [f0 + len - 0.004, y0 - 0.008], [f0 + len - 0.01, y0 - 0.036], [f0 + 0.004, y0 - 0.036]]] }), poly);
  put(profGeo([[f0 + 0.036, y0], [f0 + 0.046, y0], [f0 + 0.042, y0 - 0.018, f0 + 0.047, y0 - 0.01], [f0 + 0.032, y0 - 0.03], [f0 + 0.036, y0 - 0.016, f0 + 0.038, y0 - 0.008]], 0.006, { bevel: 0.001 }), steel);
}
// poignée-pistolet granuleuse avec creux de doigt et repose-paume
function pistolGrip(put, mat, f0, y0, w = 0.042, len = 0.135) {
  put(profGeo([[f0 - 0.032, y0], [f0 + 0.022, y0], [f0 + 0.012, y0 - 0.05, f0 + 0.02, y0 - 0.025], [f0 + 0.02, y0 - 0.07], [f0 + 0.002, y0 - len, f0 + 0.022, y0 - 0.11], [f0 - 0.056, y0 - len - 0.006, f0 - 0.03, y0 - len - 0.008], [f0 - 0.07, y0 - len + 0.02, f0 - 0.072, y0 - len], [f0 - 0.05, y0 - 0.02, f0 - 0.062, y0 - 0.06]], w, { bevel: 0.006, uv: 3.5 }), mat);
}
// cache-flamme à cage (fentes) au bout du canon
function birdcage(put, M, z, y, r = 0.016, len = 0.06) {
  put(tubeGeo(r * 0.62, len, 0, y, z + len / 2, 14), M.steel);
  for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2 + 0.3; put(boxGeo(0.005, 0.005, len * 0.7, Math.cos(a) * r * 0.9, y + Math.sin(a) * r * 0.9, z + len * 0.45, 0.0015), M.steel); }
  put(tubeGeo(r, 0.01, 0, y, z + len - 0.004, 18), M.steel); put(tubeGeo(r, 0.008, 0, y, z + 0.006, 18), M.steel);
  put(tubeGeo(r * 0.45, 0.002, 0, y, z - 0.0005, 12), M.bore);
}
// vis à tête fendue sur un flanc
function screw(put, M, x, y, z) { put(rodXGeo(0.0045, 0.003, x, y, z, 10), M.bright); }

// rail latéral (sx = -1 gauche, 1 droite ; x0 = flanc) et rail inférieur (dents vers le bas)
function sideRail(put, mat, sx, x0, y, z0, z1) {
  put(boxGeo(0.008, 0.02, Math.abs(z1 - z0), x0 + sx * 0.004, y, (z0 + z1) / 2, 0.002), mat);
  for (let z = Math.max(z0, z1) - 0.006; z > Math.min(z0, z1) + 0.004; z -= 0.0125) put(boxGeo(0.0065, 0.024, 0.0072, x0 + sx * 0.0105, y, z, 0.0012), mat);
}
function railDown(put, mat, z0, z1, y, w = 0.044) {
  put(boxGeo(w * 0.86, 0.008, Math.abs(z1 - z0), 0, y - 0.004, (z0 + z1) / 2, 0.002), mat);
  for (let z = Math.max(z0, z1) - 0.006; z > Math.min(z0, z1) + 0.004; z -= 0.0125) put(boxGeo(w, 0.0065, 0.0072, 0, y - 0.0108, z, 0.0012), mat);
}
const circ = (f, y, r, n = 14) => Array.from({ length: n }, (_, i) => { const a = -i / n * Math.PI * 2; return [f + Math.cos(a) * r, y + Math.sin(a) * r]; });
// teintes réalistes du modèle standard : terre (FDE) et vert armée (OD), revêtement céramique ou polymère légèrement granuleux
function finish(kind) {
  const M = mats(); M.fin ||= {};
  if (M.fin[kind]) return M.fin[kind];
  const [c, r, m] = { fde: ['#a68f6a', 0.56, 0.15], fdeLow: ['#98825c', 0.72, 0.05], od: ['#5b6251', 0.58, 0.15], odLow: ['#4d5345', 0.74, 0.05] }[kind];
  return (M.fin[kind] = new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, normalMap: M.poly.normalMap, normalScale: new THREE.Vector2(0.22, 0.22) }));
}
// bouclier thermique : tôle percée de trous ronds en quinconce (découpe par masque alpha, pas de géométrie en plus)
function heatShield() {
  const M = mats(); if (M.heat) return M.heat;
  const c = document.createElement('canvas'); c.width = 128; c.height = 512; const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, 128, 512); g.fillStyle = '#000';
  for (let j = 0; j < 11; j++) for (let i = 0; i < 3; i++) { const v = 40 + j * 40 + (i === 1 ? 20 : 0); if (v > 480) continue; g.beginPath(); g.ellipse(22 + i * 42, v, 11, 14, 0, 0, Math.PI * 2); g.fill(); }
  const t = new THREE.CanvasTexture(c);
  return (M.heat = new THREE.MeshStandardMaterial({ color: '#25272b', metalness: 0.7, roughness: 0.42, alphaMap: t, alphaTest: 0.5, side: THREE.DoubleSide }));
}

export function buildGunHD(g, model, { body, accent, dark, skin = '' }) {
  const M = mats(), K = kit(g), put = K.put;
  let out = null;
  switch (model) {
    case 'dmr': { // plateforme AR (tireur d'élite) : boîtiers usinés, garde-main flottant à fentes, chargeur en aluminium
      const dmr = model === 'dmr', hgEnd = dmr ? 0.68 : 0.63, muzzleZ = dmr ? -0.78 : -0.74, by = dmr ? 0.065 : 0.07;
      // boîtier supérieur + rail continu + assistance de fermeture + fenêtre d'éjection + déflecteur + levier d'armement
      put(profGeo([[-0.1, 0.03], [0.3, 0.03], [0.3, 0.1], [-0.075, 0.1], [-0.1, 0.086]], 0.064, { bevel: 0.004 }), body);
      rail(put, body, 0.09, -(hgEnd - 0.01), 0.104, 0.05);
      put(tubeGeo(0.011, 0.04, 0.036, 0.074, 0.045, 14), body); put(tubeGeo(0.0125, 0.012, 0.036, 0.074, 0.07, 16), M.knurl);
      put(boxGeo(0.003, 0.026, 0.072, 0.0335, 0.067, -0.02, 0.001), M.bore);
      put(boxGeo(0.004, 0.03, 0.076, 0.0345, 0.067, -0.02, 0.0015), M.steel); put(boxGeo(0.0045, 0.004, 0.07, 0.0365, 0.074, -0.02, 0.001), M.steel);
      put(boxGeo(0.012, 0.024, 0.02, 0.036, 0.07, 0.03, 0.004), body);
      put(boxGeo(0.018, 0.008, 0.05, 0, 0.096, 0.112, 0.002), M.steel); put(boxGeo(0.062, 0.011, 0.014, 0, 0.096, 0.14, 0.003), M.knurl);
      // boîtier inférieur, puits de chargeur, goupilles, sélecteur, arrêtoir de culasse, bouton de chargeur
      put(profGeo([[-0.1, -0.012], [0.085, -0.012], [0.088, -0.038], [0.188, -0.038], [0.2, 0.03], [-0.1, 0.03]], 0.06, { bevel: 0.004 }), body);
      for (const [y, z] of [[0.012, 0.075], [0.012, -0.18]]) for (const sx of [-1, 1]) put(rodXGeo(0.005, 0.004, sx * 0.0315, y, z, 12), M.bright);
      put(rodXGeo(0.008, 0.004, -0.0315, 0.0, 0.0, 14), M.steel); put(boxGeo(0.004, 0.007, 0.03, -0.034, 0.004, 0.012, 0.0015), M.steel);
      put(boxGeo(0.0045, 0.03, 0.013, -0.033, -0.002, -0.075, 0.002), M.steel); put(rodXGeo(0.0065, 0.005, 0.0325, -0.018, -0.072, 12), M.steel);
      guard(put, body, M.steel, -0.04, -0.012);
      pistolGrip(put, M.poly, -0.032, -0.012);
      // garde-main flottant : plaques latérales à fentes (on voit le canon au travers), chanfreins, plaque inférieure, bague avant
      const hz0 = 0.3, hl = hgEnd - hz0, slots = [];
      for (let f = hz0 + 0.06; f < hgEnd - 0.03; f += 0.085) slots.push(pill(f, 0.064, 0.055, 0.013).map(p => [p[0], p[1]]));
      for (const sx of [-1, 1]) { const pl = profGeo([[hz0, 0.032], [hgEnd, 0.032], [hgEnd, 0.096], [hz0, 0.096]], 0.006, { bevel: 0.0015, holes: slots }); pl.translate(sx * 0.03, 0, 0); put(pl, body); }
      for (const sx of [-1, 1]) { const ch = boxGeo(0.014, 0.006, hl, 0, 0, -(hz0 + hl / 2), 0.0015); ch.rotateZ(sx * Math.PI / 4); ch.translate(sx * 0.025, 0.098, 0); put(ch, body); const cb = boxGeo(0.014, 0.006, hl, 0, 0, -(hz0 + hl / 2), 0.0015); cb.rotateZ(-sx * Math.PI / 4); cb.translate(sx * 0.025, 0.031, 0); put(cb, body); }
      put(boxGeo(0.04, 0.006, hl, 0, 0.028, -(hz0 + hl / 2), 0.0015), body);
      put(tubeGeo(0.036, 0.012, 0, 0.065, -hgEnd + 0.004, 8), accent);
      // canon (visible dans les fentes), bloc d'emprunt de gaz, cache-flamme
      put(tubeGeo(0.0115, hgEnd - 0.28, 0, by, -(0.28 + (hgEnd - 0.28) / 2), 16), M.steel);
      put(tubeGeo(0.0135, Math.abs(muzzleZ) - hgEnd - 0.05, 0, by, -(hgEnd + (Math.abs(muzzleZ) - hgEnd - 0.05) / 2), 16), M.steel);
      put(boxGeo(0.026, 0.026, 0.024, 0, by + 0.004, -0.56, 0.004), M.steel);
      birdcage(put, M, muzzleZ, by, 0.016, 0.055);
      // organes de visée rabattables
      put(boxGeo(0.034, 0.012, 0.03, 0, 0.12, 0.07, 0.003), M.steel); put(boxGeo(0.03, 0.01, 0.026, 0, 0.12, -(hgEnd - 0.04), 0.003), M.steel);
      // chargeur : 30 coups courbe (fusil) ou 20 coups droit (précision), nervures, semelle
      if (dmr) {
        put(profGeo([[0.09, -0.015], [0.162, -0.015], [0.166, -0.165], [0.094, -0.165]], 0.036, { bevel: 0.003 }), M.alu);
        put(profGeo([[0.1, -0.03], [0.152, -0.03], [0.155, -0.155], [0.103, -0.155]], 0.04, { bevel: 0.0015 }), M.alu);
        put(boxGeo(0.044, 0.012, 0.08, 0, -0.17, -0.128, 0.003), M.polySmooth);
      } else {
        const mp = [[0.1, -0.015], [0.165, -0.015], [0.235, -0.215, 0.19, -0.12], [0.17, -0.228], [0.098, -0.03, 0.125, -0.13]];
        put(profGeo(mp, 0.036, { bevel: 0.003 }), M.alu);
        put(profGeo([[0.112, -0.035], [0.155, -0.035], [0.215, -0.2, 0.178, -0.125], [0.178, -0.207], [0.11, -0.045, 0.135, -0.125]], 0.04, { bevel: 0.0015 }), M.alu);
        const fp = boxGeo(0.044, 0.012, 0.072, 0, 0, 0, 0.003); fp.rotateX(0.42); fp.translate(0, -0.226, -0.2); put(fp, M.polySmooth);
        const st = boxGeo(0.046, 0.004, 0.05, 0, 0, 0, 0.001); st.rotateX(0.42); st.translate(0, -0.218, -0.198); put(st, accent);
      }
      // tube de crosse, écrou crénelé, crosse réglable (passant de sangle découpé), levier de réglage, plaque de couche en caoutchouc
      put(tubeGeo(0.0165, 0.26, 0, by, 0.23, 18), M.alu); put(tubeGeo(0.02, 0.012, 0, by, 0.106, 10), M.steel);
      if (dmr) {
        put(profGeo([[-0.12, 0.09], [-0.46, 0.1], [-0.47, -0.07], [-0.42, -0.075], [-0.3, -0.02], [-0.12, 0.0]], 0.05, { bevel: 0.006, holes: [[[-0.4, -0.04], [-0.38, -0.04], [-0.38, 0.0], [-0.4, 0.0]]] }), body);
        put(boxGeo(0.05, 0.026, 0.13, 0, 0.114, 0.32, 0.008), M.polySmooth); put(rodYGeo(0.004, 0.02, 0, 0.097, 0.3, 8), M.bright); put(rodYGeo(0.004, 0.02, 0, 0.097, 0.36, 8), M.bright);
        put(boxGeo(0.054, 0.18, 0.022, 0, 0.012, 0.465, 0.006), M.rubber);
      } else {
        put(profGeo([[-0.2, 0.096], [-0.4, 0.098], [-0.43, 0.08], [-0.44, -0.06], [-0.415, -0.065], [-0.3, 0.02], [-0.23, 0.035], [-0.2, 0.046]], 0.05, { bevel: 0.006, holes: [[[-0.405, -0.035], [-0.388, -0.035], [-0.388, 0.03], [-0.405, 0.03]]] }), body);
        put(boxGeo(0.014, 0.008, 0.05, 0, by - 0.038, 0.27, 0.002), M.polySmooth);
        put(boxGeo(0.054, 0.165, 0.022, 0, 0.02, 0.442, 0.006), M.rubber);
      }
      screw(put, M, 0.033, 0.064, -0.36); screw(put, M, -0.033, 0.064, -0.36);
      out = { muzzle: new THREE.Vector3(0, by, muzzleZ - 0.005), sight: dmr ? ['acog', 0.108, -0.1] : ['holo', 0.123, -0.1],
        hands: { R: { p: [0, -0.078, 0.054], tilt: 0.26, a: 0.021, b: 0.03 }, L: { p: [0, 0.064, -0.4], roll: -0.95, a: 0.036, b: 0.034 } } };
      break;
    }
    case 'pistol': { // pistolet polymère : culasse chanfreinée et striée, fenêtre d'éjection, rail, organes de visée à 3 points
      put(profGeo([[-0.05, 0.036], [0.205, 0.036], [0.212, 0.044], [0.212, 0.082], [0.205, 0.089], [-0.044, 0.089], [-0.05, 0.083]], 0.046, { bevel: 0.005 }), body);
      for (let i = 0; i < 8; i++) for (const sx of [-1, 1]) { put(boxGeo(0.0016, 0.034, 0.0026, sx * 0.0233, 0.061, 0.034 - i * 0.0062, 0.0007), M.groove); }
      for (let i = 0; i < 5; i++) for (const sx of [-1, 1]) put(boxGeo(0.0016, 0.03, 0.0026, sx * 0.0233, 0.06, -0.165 - i * 0.0062, 0.0007), M.groove);
      put(boxGeo(0.026, 0.003, 0.055, 0.006, 0.0895, -0.06, 0.001), M.bore); put(boxGeo(0.022, 0.006, 0.05, 0.006, 0.0865, -0.06, 0.0015), M.steel);
      put(boxGeo(0.003, 0.006, 0.026, 0.0245, 0.075, -0.045, 0.001), M.steel);
      put(profGeo([[-0.045, 0.0], [0.19, 0.0], [0.19, 0.036], [-0.045, 0.036]], 0.042, { bevel: 0.004 }), M.polySmooth);
      for (let i = 0; i < 3; i++) put(boxGeo(0.044, 0.006, 0.008, 0, -0.003, -0.12 - i * 0.02, 0.0015), M.polySmooth);
      guard(put, M.polySmooth, M.steel, -0.03, 0.002, 0.07);
      pistolGrip(put, M.poly, -0.012, 0.004, 0.04, 0.13);
      put(boxGeo(0.042, 0.012, 0.06, 0, -0.13, 0.03, 0.004), accent);
      put(boxGeo(0.004, 0.006, 0.028, -0.023, 0.033, -0.03, 0.0015), M.steel); for (const sx of [-1, 1]) put(boxGeo(0.003, 0.005, 0.012, sx * 0.023, 0.03, -0.072, 0.001), M.steel);
      put(boxGeo(0.03, 0.01, 0.012, 0, 0.095, 0.035, 0.002), M.steel); for (const sx of [-1, 1]) put(rodXGeo(0.0018, 0.001, sx * 0.007, 0.097, 0.0285, 8), M.white);
      put(boxGeo(0.006, 0.01, 0.008, 0, 0.095, -0.195, 0.0015), M.steel); put(rodXGeo(0.0016, 0.001, 0, 0.097, -0.199, 8), M.white);
      put(tubeGeo(0.0095, 0.012, 0, 0.062, -0.208, 14), M.steel); put(tubeGeo(0.0045, 0.002, 0, 0.062, -0.2145, 10), M.bore); put(tubeGeo(0.004, 0.008, 0, 0.045, -0.208, 8), M.steel);
      out = { muzzle: new THREE.Vector3(0, 0.062, -0.22), hands: { R: { p: [0, -0.058, 0.032], tilt: 0.3, a: 0.02, b: 0.028 }, L: { p: [-0.003, -0.07, 0.034], tilt: 0.3, a: 0.037, b: 0.04, cup: true } } };
      break;
    }
    case 'heavypistol': { // revolver : carcasse, barillet cannelé, tige d'éjection, canon à bande ventilée, chien, crosse en bois
      put(profGeo([[-0.05, 0.0], [0.12, 0.0], [0.12, 0.03], [0.15, 0.03], [0.15, 0.1], [-0.02, 0.108], [-0.05, 0.092]], 0.048, { bevel: 0.005, holes: [[[-0.005, 0.04], [0.105, 0.04], [0.105, 0.088], [-0.005, 0.088]]] }), body);
      { // barillet cannelé : section ronde creusée de 6 cannelures (vraie forme extrudée)
        const sh = new THREE.Shape(), N = 96;
        for (let i = 0; i <= N; i++) { const a = i / N * Math.PI * 2, k = Math.cos((a - Math.PI / 6) * 6), r = 0.033 - Math.max(0, k - 0.55) / 0.45 * 0.0055; const x = Math.cos(a) * r, y = Math.sin(a) * r; i ? sh.lineTo(x, y) : sh.moveTo(x, y); }
        const cy = new THREE.ExtrudeGeometry(sh, { depth: 0.068, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.0025, bevelSegments: 2, curveSegments: 4 }); cy.translate(0, 0.064, -0.084); put(cy, M.steel);
      }
      for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; put(tubeGeo(0.0065, 0.002, Math.cos(a) * 0.02, 0.064 + Math.sin(a) * 0.02, -0.088, 10), M.bright); }
      put(tubeGeo(0.0175, 0.19, 0, 0.065, -0.245, 18), body); put(boxGeo(0.024, 0.016, 0.19, 0, 0.09, -0.245, 0.004), body); put(boxGeo(0.028, 0.026, 0.17, 0, 0.042, -0.235, 0.006), body);
      for (let i = 0; i < 5; i++) put(boxGeo(0.026, 0.004, 0.014, 0, 0.099, -0.17 - i * 0.032, 0.0015), M.bore);
      put(tubeGeo(0.0065, 0.15, 0, 0.042, -0.23, 10), M.bright); put(tubeGeo(0.009, 0.004, 0, 0.065, -0.34, 14), M.bore);
      put(boxGeo(0.008, 0.014, 0.012, 0, 0.104, -0.325, 0.002), accent); put(boxGeo(0.02, 0.01, 0.016, 0, 0.11, 0.0, 0.002), M.steel);
      put(profGeo([[0.03, 0.09], [0.05, 0.09], [0.06, 0.125, 0.06, 0.105], [0.046, 0.128], [0.035, 0.1]], 0.016, { bevel: 0.002 }), M.knurl);
      guard(put, body, M.steel, -0.03, 0.0, 0.06);
      put(profGeo([[-0.05, 0.005], [0.012, 0.005], [0.002, -0.06, 0.016, -0.03], [0.004, -0.125], [-0.06, -0.132, -0.03, -0.138], [-0.078, -0.11, -0.08, -0.13], [-0.055, -0.01, -0.07, -0.06]], 0.048, { bevel: 0.008, uv: 2 }), M.wood);
      for (const sx of [-1, 1]) put(rodXGeo(0.009, 0.002, sx * 0.025, -0.055, 0.0, 16), accent);
      out = { muzzle: new THREE.Vector3(0, 0.065, -0.34), hands: { R: { p: [0, -0.058, 0.03], tilt: 0.36, a: 0.023, b: 0.03 }, L: { p: [-0.003, -0.07, 0.032], tilt: 0.36, a: 0.04, b: 0.042, cup: true } } };
      break;
    }
    case 'smg': { // pistolet-mitrailleur compact : boîtier, tube d'armement, garde-main strié, guidon annulaire, chargeur courbe, crosse rétractable
      put(profGeo([[-0.07, 0.0], [0.28, 0.0], [0.28, 0.0975], [-0.05, 0.0975], [-0.07, 0.08]], 0.064, { bevel: 0.009 }), body);
      rail(put, body, 0.04, -0.14, 0.098, 0.046);
      put(tubeGeo(0.012, 0.2, -0.026, 0.09, -0.2, 14), M.steel); put(boxGeo(0.03, 0.008, 0.012, -0.044, 0.09, -0.24, 0.003), M.knurl);
      put(boxGeo(0.003, 0.022, 0.05, 0.0325, 0.06, -0.03, 0.001), M.bore);
      put(profGeo([[0.28, 0.012], [0.4, 0.016], [0.4, 0.08], [0.28, 0.084]], 0.06, { bevel: 0.01 }), M.poly);
      for (let i = 0; i < 6; i++) put(boxGeo(0.062, 0.004, 0.006, 0, 0.026, -0.3 - i * 0.017, 0.0015), M.polySmooth);
      put(tubeGeo(0.012, 0.06, 0, 0.05, -0.42, 14), M.steel); put(tubeGeo(0.017, 0.016, 0, 0.05, -0.445, 14), M.steel); put(tubeGeo(0.006, 0.002, 0, 0.05, -0.4535, 10), M.bore);
      const ring = new THREE.TorusGeometry(0.016, 0.004, 8, 20); ring.translate(0, 0.118, -0.41); put(ring, M.steel); put(boxGeo(0.006, 0.026, 0.01, 0, 0.1, -0.41, 0.002), M.steel);
      put(profGeo([[0.06, 0.004], [0.11, 0.004], [0.15, -0.2, 0.125, -0.1], [0.1, -0.21], [0.058, 0.0, 0.08, -0.1]], 0.034, { bevel: 0.003 }), M.steel);
      put(profGeo([[0.07, -0.01], [0.1, -0.01], [0.135, -0.19, 0.115, -0.1], [0.11, -0.195], [0.068, -0.012, 0.088, -0.1]], 0.038, { bevel: 0.0015 }), M.steel);
      guard(put, M.polySmooth, M.steel, -0.04, 0.004, 0.07);
      pistolGrip(put, M.poly, -0.02, 0.004, 0.044, 0.125);
      for (const sx of [-1, 1]) for (const y of [0.07, 0.022]) put(tubeGeo(0.006, 0.27, sx * 0.022, y, 0.2, 10), M.steel);
      put(boxGeo(0.054, 0.12, 0.02, 0, 0.035, 0.335, 0.006), M.rubber); put(boxGeo(0.064, 0.008, 0.18, 0, 0.055, -0.08, 0.0025), accent);
      out = { muzzle: new THREE.Vector3(0, 0.05, -0.455), sight: ['reddot', 0.112, -0.05], hands: { R: { p: [0, -0.058, 0.042], tilt: 0.26, a: 0.022, b: 0.03 }, L: { p: [0, 0.048, -0.34], roll: -0.95, a: 0.038, b: 0.034 } } };
      break;
    }
    case 'rifle': { // fusil d'assaut type SCAR : boîtier supérieur monobloc en aluminium à rail continu, boîtier inférieur polymère,
      // levier d'armement à gauche, crosse pliante squelettée. Teinte terre (FDE) sur le modèle standard.
      const std = skin === 'default', up = std ? finish('fde') : body, low = std ? finish('fdeLow') : body, by = 0.07, muzzleZ = -0.74;
      put(profGeo([[-0.11, 0.034], [0.47, 0.034], [0.5, 0.048], [0.5, 0.094], [0.47, 0.102], [-0.11, 0.102]], 0.062, { bevel: 0.004 }), up);
      rail(put, up, 0.1, -0.462, 0.104, 0.05);
      for (const sx of [-1, 1]) sideRail(put, up, sx, sx * 0.031, 0.066, -0.33, -0.468);
      railDown(put, up, -0.33, -0.468, 0.034);
      put(boxGeo(0.003, 0.009, 0.3, -0.0315, 0.08, -0.15, 0.001), M.groove); // glissière du levier d'armement
      put(boxGeo(0.026, 0.012, 0.014, -0.044, 0.08, -0.27, 0.003), M.steel); put(rodXGeo(0.0075, 0.014, -0.062, 0.08, -0.27, 14), M.poly);
      put(boxGeo(0.003, 0.024, 0.07, 0.0315, 0.066, -0.03, 0.001), M.bore); put(boxGeo(0.012, 0.022, 0.016, 0.035, 0.068, 0.022, 0.004), up); // fenêtre d'éjection + déflecteur
      put(profGeo([[-0.11, -0.004], [0.075, -0.004], [0.084, -0.036], [0.19, -0.036], [0.205, 0.0], [0.205, 0.035], [-0.11, 0.035]], 0.058, { bevel: 0.004 }), low);
      put(profGeo([[0.078, -0.03], [0.196, -0.03], [0.2, -0.043], [0.074, -0.043]], 0.063, { bevel: 0.003 }), low); // puits de chargeur évasé
      for (const sx of [-1, 1]) { put(rodXGeo(0.0075, 0.004, sx * 0.0305, 0.012, 0.0, 14), M.steel); put(boxGeo(0.004, 0.006, 0.026, sx * 0.0335, 0.017, 0.01, 0.0015), M.steel); }
      put(boxGeo(0.0045, 0.022, 0.012, -0.0315, 0.0, -0.07, 0.002), M.steel); put(rodXGeo(0.006, 0.005, 0.031, -0.012, -0.075, 12), M.steel);
      for (const z of [0.07, -0.19]) for (const sx of [-1, 1]) put(rodXGeo(0.0045, 0.004, sx * 0.0295, 0.018, z, 10), M.bright);
      guard(put, low, M.steel, -0.04, -0.004);
      pistolGrip(put, M.poly, -0.032, -0.004);
      put(profGeo([[0.1, -0.01], [0.165, -0.01], [0.235, -0.21, 0.19, -0.115], [0.17, -0.223], [0.098, -0.025, 0.125, -0.125]], 0.036, { bevel: 0.003 }), M.poly);
      for (let i = 0; i < 4; i++) { const r = boxGeo(0.038, 0.004, 0.05, 0, 0, 0, 0.0015); r.rotateX(0.42); r.translate(0, -0.165 - i * 0.011, -0.172 - i * 0.005); put(r, M.polySmooth); }
      const fp = boxGeo(0.044, 0.012, 0.072, 0, 0, 0, 0.003); fp.rotateX(0.42); fp.translate(0, -0.222, -0.2); put(fp, M.polySmooth);
      put(tubeGeo(0.0125, 0.2, 0, by, -0.6, 16), M.steel); // canon, bloc d'emprunt de gaz + régulateur, cache-flamme
      put(boxGeo(0.03, 0.036, 0.032, 0, by - 0.004, -0.518, 0.006), M.steel); put(rodXGeo(0.009, 0.014, -0.02, by - 0.008, -0.518, 14), M.knurl);
      birdcage(put, M, muzzleZ, by, 0.016, 0.055);
      put(boxGeo(0.03, 0.012, 0.028, 0, 0.116, -0.452, 0.003), M.steel); for (const sx of [-1, 1]) put(boxGeo(0.005, 0.022, 0.012, sx * 0.011, 0.13, -0.456, 0.0015), M.steel);
      put(boxGeo(0.003, 0.016, 0.004, 0, 0.128, -0.456, 0.001), M.steel); put(boxGeo(0.032, 0.012, 0.03, 0, 0.116, 0.075, 0.003), M.steel);
      put(boxGeo(0.052, 0.07, 0.032, 0, 0.066, 0.126, 0.006), low); // charnière, crosse squelettée, appui-joue, plaque de couche
      put(profGeo([[-0.14, 0.1], [-0.405, 0.1], [-0.42, 0.085], [-0.42, -0.06], [-0.4, -0.075], [-0.36, -0.06], [-0.16, 0.025], [-0.14, 0.032]], 0.046, { bevel: 0.006, holes: [[[-0.2, 0.074], [-0.36, 0.074], [-0.36, -0.03], [-0.33, -0.032], [-0.21, 0.034]]] }), low);
      put(boxGeo(0.05, 0.016, 0.13, 0, 0.11, 0.3, 0.006), M.polySmooth);
      put(boxGeo(0.054, 0.176, 0.022, 0, 0.0125, 0.431, 0.006), M.rubber);
      for (const sx of [-1, 1]) { screw(put, M, sx * 0.032, 0.05, -0.12); screw(put, M, sx * 0.027, 0.066, 0.126); }
      out = { muzzle: new THREE.Vector3(0, by, muzzleZ - 0.005), sight: ['holo', 0.123, -0.1],
        hands: { R: { p: [0, -0.07, 0.052], tilt: 0.26, a: 0.021, b: 0.03 }, L: { p: [0, 0.068, -0.37], roll: -0.95, a: 0.036, b: 0.038 } } };
      break;
    }
    case 'shotgun': { // fusil à pompe tactique : boîtier en aluminium noir, bouclier thermique ajouré sur le canon, tube magasin à collier,
      // pompe nervurée, poignée-pistolet et crosse squelettée. Garnitures vert armée (OD) sur le modèle standard.
      const std = skin === 'default', rec = std ? M.alu : body, furn = std ? finish('od') : body, pump = std ? finish('od') : accent;
      put(profGeo([[-0.07, 0.0], [0.24, 0.0], [0.24, 0.088], [0.225, 0.097], [-0.045, 0.097], [-0.07, 0.08]], 0.066, { bevel: 0.005 }), rec);
      rail(put, rec, 0.05, -0.22, 0.097, 0.042);
      put(boxGeo(0.003, 0.03, 0.09, 0.0335, 0.058, -0.11, 0.001), M.bore); put(boxGeo(0.004, 0.024, 0.08, 0.032, 0.058, -0.11, 0.0015), M.steel);
      put(boxGeo(0.046, 0.003, 0.11, 0, 0.0, -0.12, 0.001), M.bore);
      put(rodXGeo(0.007, 0.004, -0.034, 0.04, -0.01, 12), M.steel); for (const sx of [-1, 1]) { screw(put, M, sx * 0.034, 0.075, 0.03); screw(put, M, sx * 0.034, 0.02, -0.2); }
      put(tubeGeo(0.019, 0.54, 0, 0.075, -0.51, 20), M.steel); put(tubeGeo(0.0205, 0.028, 0, 0.075, -0.766, 20), M.knurl); put(tubeGeo(0.0125, 0.002, 0, 0.075, -0.7805, 14), M.bore);
      put(boxGeo(0.005, 0.014, 0.018, 0, 0.1, -0.742, 0.0015), M.steel); put(tubeGeo(0.0018, 0.002, 0, 0.104, -0.732, 8), M.tritium);
      const hs = new THREE.CylinderGeometry(0.0255, 0.0255, 0.34, 28, 1, true, Math.PI / 2 - 0.35, Math.PI + 0.7); hs.rotateX(Math.PI / 2); hs.translate(0, 0.075, -0.44); put(hs, heatShield());
      for (const z of [-0.272, -0.608]) { const band = new THREE.CylinderGeometry(0.027, 0.027, 0.012, 28, 1, true, Math.PI / 2 - 0.4, Math.PI + 0.8); band.rotateX(Math.PI / 2); band.translate(0, 0.075, z); put(band, M.steel); }
      put(tubeGeo(0.018, 0.45, 0, 0.032, -0.465, 18), M.steel); put(tubeGeo(0.02, 0.028, 0, 0.032, -0.704, 18), M.knurl);
      put(boxGeo(0.028, 0.066, 0.02, 0, 0.053, -0.655, 0.008), M.steel);
      put(profGeo([[0.3, 0.004], [0.52, 0.004], [0.532, 0.016], [0.532, 0.05], [0.52, 0.06], [0.3, 0.06], [0.288, 0.048], [0.288, 0.016]], 0.066, { bevel: 0.012 }), pump);
      for (let i = 0; i < 8; i++) put(boxGeo(0.072, 0.04, 0.0075, 0, 0.032, -0.33 - i * 0.022, 0.003), pump);
      guard(put, rec, M.steel, -0.04, 0.0, 0.075);
      pistolGrip(put, M.poly, -0.034, 0.0);
      put(profGeo([[-0.07, 0.088], [-0.44, 0.08], [-0.455, 0.065], [-0.455, -0.07], [-0.43, -0.08], [-0.13, 0.0], [-0.085, 0.01], [-0.07, 0.02]], 0.048, { bevel: 0.007, holes: [[[-0.17, 0.06], [-0.37, 0.058], [-0.37, -0.03], [-0.17, 0.02]]] }), furn);
      put(boxGeo(0.052, 0.16, 0.026, 0, 0.0, 0.468, 0.007), M.rubber);
      out = { muzzle: new THREE.Vector3(0, 0.075, -0.78), sight: ['reddot', 0.112, -0.16],
        hands: { R: { p: [0, -0.065, 0.056], tilt: 0.26, a: 0.021, b: 0.03 }, L: { p: [0, 0.032, -0.42], roll: -0.9, a: 0.03, b: 0.038 } } };
      break;
    }
    case 'sniper': { // fusil de précision lourd type Barrett : boîtier supérieur ajouré, canon lourd cannelé, frein de bouche à double chambre,
      // bipied replié sous le canon, chargeur 10 coups, crosse squelettée avec monopode. Teinte vert armée (OD) sur le modèle standard.
      const std = skin === 'default', up = std ? finish('od') : body, low = std ? finish('odLow') : body, by = 0.068;
      const holes = []; for (let f = 0.17; f < 0.5; f += 0.046) holes.push(circ(f, 0.072, 0.0115));
      put(profGeo([[-0.16, 0.03], [0.5, 0.03], [0.565, 0.046], [0.565, 0.094], [0.5, 0.112], [-0.16, 0.112]], 0.07, { bevel: 0.005, holes }), up);
      rail(put, up, 0.14, -0.42, 0.112, 0.052);
      put(profGeo([[-0.16, -0.005], [0.058, -0.005], [0.062, -0.022], [0.168, -0.022], [0.175, 0.03], [-0.16, 0.03]], 0.064, { bevel: 0.004 }), low);
      put(boxGeo(0.03, 0.014, 0.018, 0.048, 0.085, -0.02, 0.004), M.steel); put(new THREE.SphereGeometry(0.009, 12, 10).translate(0.066, 0.085, -0.02), M.knurl);
      put(boxGeo(0.003, 0.03, 0.08, 0.0355, 0.07, 0.04, 0.001), M.bore);
      for (const sx of [-1, 1]) for (const z of [0.1, -0.08]) screw(put, M, sx * 0.0355, 0.045, z);
      put(tubeGeo(0.02, 0.52, 0, by, -0.3, 20), M.steel); // canon (visible au travers des ajours), partie libre cannelée
      put(tubeGeo(0.023, 0.42, 0, by, -0.75, 24), M.steel);
      for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; put(boxGeo(0.0045, 0.0045, 0.3, Math.cos(a) * 0.0215, by + Math.sin(a) * 0.0215, -0.76, 0.0012), M.groove); }
      for (const z of [-0.962, -0.996]) put(boxGeo(0.064, 0.044, 0.012, 0, by, z, 0.004), M.steel); // frein de bouche : chicanes, flasques, nez
      put(boxGeo(0.066, 0.046, 0.016, 0, by, -1.027, 0.007), M.steel);
      for (const sy of [-1, 1]) put(boxGeo(0.064, 0.006, 0.078, 0, by + sy * 0.019, -0.995, 0.002), M.steel);
      put(tubeGeo(0.009, 0.002, 0, by, -1.0355, 12), M.bore);
      put(boxGeo(0.056, 0.022, 0.034, 0, 0.026, -0.575, 0.005), M.steel); // bipied replié
      for (const sx of [-1, 1]) { put(tubeGeo(0.0075, 0.24, sx * 0.02, 0.02, -0.71, 12), M.alu); put(tubeGeo(0.0055, 0.06, sx * 0.02, 0.02, -0.855, 10), M.bright); put(boxGeo(0.018, 0.014, 0.03, sx * 0.02, 0.02, -0.893, 0.004), M.rubber); }
      put(profGeo([[0.07, -0.015], [0.158, -0.015], [0.162, -0.105], [0.074, -0.105]], 0.05, { bevel: 0.003 }), M.alu); put(boxGeo(0.054, 0.01, 0.094, 0, -0.11, -0.118, 0.003), M.polySmooth);
      guard(put, low, M.steel, -0.045, -0.005, 0.075);
      pistolGrip(put, M.poly, -0.035, -0.005);
      put(profGeo([[-0.16, 0.1], [-0.5, 0.1], [-0.52, 0.08], [-0.52, -0.07], [-0.49, -0.08], [-0.42, -0.06], [-0.3, -0.02], [-0.16, -0.005]], 0.058, { bevel: 0.006, holes: [[[-0.22, 0.066], [-0.42, 0.066], [-0.42, -0.03], [-0.3, 0.004], [-0.22, 0.02]]] }), low);
      put(boxGeo(0.06, 0.022, 0.16, 0, 0.111, 0.33, 0.008), M.polySmooth); for (const z of [0.29, 0.37]) put(rodYGeo(0.004, 0.02, 0, 0.096, z, 8), M.bright);
      put(boxGeo(0.066, 0.19, 0.034, 0, 0.01, 0.537, 0.01), M.rubber);
      put(rodYGeo(0.008, 0.06, 0, -0.1, 0.45, 12), M.alu); put(rodYGeo(0.012, 0.016, 0, -0.078, 0.45, 16), M.knurl); put(boxGeo(0.028, 0.01, 0.034, 0, -0.133, 0.45, 0.003), M.rubber);
      // lunette : anneaux vissés, tube, cloche d'objectif, oculaire, tourelles crantées, molette de parallaxe, verre traité
      for (const z of [-0.2, -0.04]) { put(boxGeo(0.034, 0.05, 0.022, 0, 0.13, z, 0.004), M.steel); for (const sx of [-1, 1]) screw(put, M, sx * 0.018, 0.15, z); }
      put(tubeGeo(0.022, 0.34, 0, 0.16, -0.12, 24), M.steel); put(tubeGeo(0.022, 0.07, 0, 0.16, -0.325, 24, 0.041), M.steel); put(tubeGeo(0.0425, 0.02, 0, 0.16, -0.37, 24), M.knurl);
      put(tubeGeo(0.022, 0.05, 0, 0.16, 0.075, 24, 0.031), M.steel); put(tubeGeo(0.0325, 0.03, 0, 0.16, 0.112, 24), M.knurl);
      put(rodYGeo(0.015, 0.03, 0, 0.196, -0.11, 20), M.knurl); put(rodYGeo(0.017, 0.004, 0, 0.184, -0.11, 20), accent);
      put(rodXGeo(0.015, 0.03, 0.036, 0.16, -0.11, 20), M.knurl); put(rodXGeo(0.012, 0.022, -0.033, 0.16, -0.11, 20), M.knurl);
      const lens = new THREE.CircleGeometry(0.037, 28); lens.rotateY(Math.PI); lens.translate(0, 0.16, -0.381); put(lens, M.glass);
      const eye = new THREE.CircleGeometry(0.027, 24); eye.translate(0, 0.16, 0.128); put(eye, M.glass);
      out = { muzzle: new THREE.Vector3(0, by, -1.035),
        hands: { R: { p: [0, -0.07, 0.057], tilt: 0.26, a: 0.021, b: 0.03 }, L: { p: [0, 0.07, -0.3], roll: -0.95, a: 0.043, b: 0.038 } } };
      break;
    }
  }
  K.done();
  return out;
}
