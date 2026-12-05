// 1.85 : mains gantées réalistes pour la vue à la première personne (remplacent les blocs des bras).
// Chaque main est construite autour d'une prise (poignée, garde-main, pompe) assimilée à un cylindre elliptique : la paume épouse
// la prise, les doigts s'enroulent phalange par phalange, le pouce passe de l'autre côté, l'index droit va sur la détente.
// Repère local de construction (main droite) : axe de la prise = +Y, paume côté +X, les doigts passent devant (-Z) vers -X.
// La main gauche est la même main en miroir. Gant synthétique avec coques de protection des phalanges, manchette, manche de l'agent.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mats as gunMats } from './guns-hd.js';

const UP = new THREE.Vector3(0, 1, 0);
const nonIdx = g => (g.index ? g.toNonIndexed() : g);
function seg(a, b, r) { // phalange : capsule entre deux articulations
  const d = new THREE.Vector3().subVectors(b, a), L = d.length();
  const g = new THREE.CapsuleGeometry(r, Math.max(0.001, L), 4, 10);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.normalize()));
  const m = a.clone().add(b).multiplyScalar(0.5); g.translate(m.x, m.y, m.z); return g;
}
function taper(a, b, r0, r1, seg = 14) { // tronc de cône entre deux points (manchette, avant-bras)
  const d = new THREE.Vector3().subVectors(b, a), L = d.length();
  const g = new THREE.CylinderGeometry(r1, r0, L, seg, 1, false);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.normalize()));
  const m = a.clone().add(b).multiplyScalar(0.5); g.translate(m.x, m.y, m.z); return g;
}

let HM = null;
function handMats() {
  if (HM) return HM;
  const G = gunMats();
  HM = {
    glove: new THREE.MeshStandardMaterial({ color: '#41444a', roughness: 0.8, metalness: 0.02, normalMap: G.poly.normalMap, normalScale: new THREE.Vector2(0.35, 0.35) }),
    palm: new THREE.MeshStandardMaterial({ color: '#5a4f42', roughness: 0.68, metalness: 0.0, normalMap: G.poly.normalMap, normalScale: new THREE.Vector2(0.6, 0.6) }),
    shell: new THREE.MeshStandardMaterial({ color: '#202226', roughness: 0.42, metalness: 0.1 }),
    cuff: new THREE.MeshStandardMaterial({ color: '#26282c', roughness: 0.9, metalness: 0, normalMap: G.rubber.normalMap, normalScale: new THREE.Vector2(0.5, 0.5) }),
  };
  return HM;
}

// construit une main droite autour d'une prise elliptique (demi-axes a sur X, b sur Z) ; renvoie la géométrie par matériau et le poignet
function buildHand({ a, b, trigger = false, cup = false }) {
  const parts = { glove: [], palm: [], shell: [] };
  const P = (phi, off, y) => new THREE.Vector3((a + off) * Math.cos(phi), y, (b + off) * Math.sin(phi));
  const wrap = (phi0, y, lens, radii, dir = -1, dy = 0) => { // chaîne de phalanges qui s'enroule autour de la prise
    let phi = phi0, p = P(phi, 0.012, y);
    for (let k = 0; k < lens.length; k++) {
      const off = radii[k] + 0.0006; let q = p;
      for (let s = 0; s < 600; s++) { phi += dir * 0.008; q = P(phi, off, y + dy * (k + 1)); if (q.distanceTo(p) >= lens[k]) break; }
      parts.glove.push(seg(p, q, radii[k])); p = q;
    }
  };
  // doigts : majeur, annulaire, auriculaire (plus court, plus bas, moins enroulé) ; index enroulé ou posé sur la détente
  wrap(-0.78, 0.011, [0.048, 0.03, 0.023], [0.0089, 0.0083, 0.0077], -1, -0.001);
  wrap(-0.74, -0.008, [0.045, 0.028, 0.022], [0.0086, 0.008, 0.0075], -1, -0.001);
  wrap(-0.66, -0.026, [0.036, 0.022, 0.019], [0.0076, 0.0071, 0.0066], -1, -0.0015);
  if (trigger) {
    const k = P(-0.8, 0.012, 0.03), p1 = k.clone().add(new THREE.Vector3(-0.006, 0.004, -0.042)), p2 = p1.clone().add(new THREE.Vector3(-0.019, -0.003, -0.013)), p3 = p2.clone().add(new THREE.Vector3(-0.013, -0.009, 0.004));
    parts.glove.push(seg(k, p1, 0.0089), seg(p1, p2, 0.0083), seg(p2, p3, 0.0077));
  } else wrap(-0.82, 0.03, [0.046, 0.027, 0.022], [0.0089, 0.0083, 0.0077], -1, 0.0005);
  // paume : secteur courbe qui épouse la prise (extrudé le long de l'axe), bords arrondis
  const sh = new THREE.Shape(), A0 = -0.88, A1 = 1.2, N = 18;
  for (let i = 0; i <= N; i++) { const t = A0 + (A1 - A0) * i / N, q = P(t, 0.022, 0); i ? sh.lineTo(q.x, -q.z) : sh.moveTo(q.x, -q.z); }
  for (let i = N; i >= 0; i--) { const t = A0 + (A1 - A0) * i / N, q = P(t, 0.003, 0); sh.lineTo(q.x, -q.z); }
  const palm = new THREE.ExtrudeGeometry(sh, { depth: 0.066, bevelEnabled: true, bevelThickness: 0.007, bevelSize: 0.005, bevelSegments: 3, curveSegments: 4 });
  palm.rotateX(-Math.PI / 2); palm.translate(0, -0.033, 0); parts.glove.push(palm);
  // coque de protection des phalanges (dos de la main) et renfort de paume
  for (let i = 0; i < 4; i++) { const y = 0.03 - i * 0.0185, q = P(-0.62, 0.026, y), s = new THREE.BoxGeometry(0.007, 0.016, 0.02); s.rotateY(0.62); s.translate(q.x, q.y, q.z); parts.shell.push(s); }
  { const q = P(-0.2, 0.027, 0.0), s = new THREE.BoxGeometry(0.006, 0.07, 0.03); s.rotateY(0.2); s.translate(q.x, q.y, q.z); parts.shell.push(s); }
  // éminences (base du pouce, talon de la main), pouce
  const bump = (phi, off, y, sx, sy, sz, mat = 'palm') => { const g = new THREE.SphereGeometry(1, 12, 10); g.scale(sx, sy, sz); const q = P(phi, off, y); g.translate(q.x, q.y, q.z); parts[mat].push(g); };
  bump(0.95, 0.012, 0.016, 0.02, 0.03, 0.019); bump(0.55, 0.012, -0.024, 0.016, 0.022, 0.016);
  if (cup) { // main d'appui d'un pistolet : pouce vers l'avant, le long du flanc
    const t0 = P(0.25, 0.012, 0.036), t1 = t0.clone().add(new THREE.Vector3(-0.004, 0.004, -0.04)), t2 = t1.clone().add(new THREE.Vector3(-0.004, 0.002, -0.03));
    parts.glove.push(seg(t0, t1, 0.0098), seg(t1, t2, 0.0092));
  } else wrap(1.22, 0.036, [0.042, 0.033], [0.0098, 0.0092], 1, 0.005);
  const wrist = P(0.62, 0.03, -0.03);
  return { parts, wrist };
}

// ajoute les deux mains et les avant-bras au modèle vue 1re personne. spec = { R, L } fourni par l'arme (guns-hd.js)
export function addHands(parent, spec, sleeveColor) {
  const M = handMats();
  const sleeve = new THREE.MeshStandardMaterial({ color: new THREE.Color(sleeveColor).multiplyScalar(0.62), roughness: 0.92, metalness: 0, normalMap: gunMats().poly.normalMap, normalScale: new THREE.Vector2(0.18, 0.18) }); // tissu
  const geo = { glove: [], palm: [], shell: [], cuff: [], sleeve: [] };
  const place = (h, side) => {
    const { parts, wrist } = buildHand({ a: h.a, b: h.b, trigger: side === 'R', cup: !!h.cup });
    const m = new THREE.Matrix4();
    if (side === 'R' || h.cup) { // prise verticale inclinée vers l'arrière (poignée-pistolet)
      m.makeRotationX(-(h.tilt || 0));
      if (side === 'L') m.multiply(new THREE.Matrix4().makeScale(-1, 1, 1));
    } else { // garde-main ou pompe : axe de la prise le long du canon, paume dessous-gauche, pouce sur le flanc gauche
      const B = new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, -1), new THREE.Vector3(-1, 0, 0));
      m.makeRotationZ(h.roll || 0).multiply(B).multiply(new THREE.Matrix4().makeScale(-1, 1, 1));
    }
    m.premultiply(new THREE.Matrix4().makeTranslation(h.p[0], h.p[1], h.p[2]));
    const mirrored = m.determinant() < 0;
    for (const k in parts) for (const g of parts[k]) { const x = nonIdx(g); x.applyMatrix4(m); if (mirrored) flip(x); geo[k].push(x); }
    // avant-bras : manchette du gant puis manche, vers un coude hors de l'écran
    const W = wrist.clone().applyMatrix4(m);
    const E = W.clone().add(new THREE.Vector3(...(side === 'R' ? (h.cup ? [0.05, -0.22, 0.3] : [0.06, -0.21, 0.32]) : (h.cup ? [-0.12, -0.2, 0.3] : [-0.17, -0.19, 0.26]))));
    const dir = E.clone().sub(W).normalize(), c1 = W.clone().addScaledVector(dir, 0.055), c2 = W.clone().addScaledVector(dir, 0.08);
    geo.glove.push(nonIdx(taper(W.clone().addScaledVector(dir, -0.012), c1, 0.024, 0.028)));
    geo.cuff.push(nonIdx(taper(c1.clone().addScaledVector(dir, -0.004), c2, 0.031, 0.032)));
    geo.sleeve.push(nonIdx(taper(c2.clone().addScaledVector(dir, -0.006), c2.clone().addScaledVector(dir, 0.02), 0.038, 0.039)));
    geo.sleeve.push(nonIdx(taper(c2, E, 0.034, 0.047)));
  };
  if (spec.R) place(spec.R, 'R');
  if (spec.L) place(spec.L, 'L');
  const group = new THREE.Group(); group.name = 'hands';
  const matOf = { glove: M.glove, palm: M.palm, shell: M.shell, cuff: M.cuff, sleeve };
  for (const k in geo) if (geo[k].length) { const mesh = new THREE.Mesh(mergeGeometries(geo[k]), matOf[k]); mesh.frustumCulled = false; group.add(mesh); }
  parent.add(group);
  return group;
}
// une géométrie passée par un miroir a ses faces retournées : on remet l'ordre des sommets à l'endroit
function flip(g) {
  const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i += 3) for (const at of [p, n, uv]) { if (!at) continue; const s = at.itemSize; for (let c = 0; c < s; c++) { const t = at.array[(i + 1) * s + c]; at.array[(i + 1) * s + c] = at.array[(i + 2) * s + c]; at.array[(i + 2) * s + c] = t; } }
  p.needsUpdate = true;
}
