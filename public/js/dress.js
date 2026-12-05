// 1.85 : habillage des grands murs des cartes (ils étaient lisses sur 9 m de haut et 25 à 35 m de long).
// Sur chaque face de mur : plinthe, bandeaux d'étage, pilastres réguliers, appliques lumineuses, et sur les cartes de nuit
// une bande de LED au pied du mur. Tout dépasse de 7 cm au plus (moins que la demi-largeur d'un joueur, 40 cm) :
// aucune collision n'est modifiée. Les pièces sont fusionnées par matériau (4 objets à dessiner par carte).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const P = 0.07; // saillie

export function dressWalls(S, m, { low = false, shadows = true } = {}) {
  const th = m.theme;
  const trim = [], base = [], lamps = [], leds = [];
  const add = (arr, w, h, d, x, y, z) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); arr.push(g); };
  const walls = m.boxes.filter(b => b.kind === 'wall' && b.vis === undefined && b.min[1] < 0.1);
  const [MW, MH] = m.size;
  for (const b of walls) {
    const sy = b.max[1] - b.min[1];
    // les 4 faces verticales : axe le long de la face, position de la face, sens vers l'extérieur
    const faces = [
      { along: 'z', a0: b.min[2], a1: b.max[2], at: b.min[0], dir: -1 }, { along: 'z', a0: b.min[2], a1: b.max[2], at: b.max[0], dir: 1 },
      { along: 'x', a0: b.min[0], a1: b.max[0], at: b.min[2], dir: -1 }, { along: 'x', a0: b.min[0], a1: b.max[0], at: b.max[2], dir: 1 },
    ];
    for (const f of faces) {
      // face tournée vers l'extérieur de la carte : jamais vue, on ne l'habille pas
      if (f.along === 'z' && ((f.dir < 0 && f.at <= 0.5) || (f.dir > 0 && f.at >= MW - 0.5))) continue;
      if (f.along === 'x' && ((f.dir < 0 && f.at <= 0.5) || (f.dir > 0 && f.at >= MH - 0.5))) continue;
      const L = f.a1 - f.a0; if (L < 2) continue;
      const mid = (f.a0 + f.a1) / 2;
      // pièce posée contre la face : u = position le long de la face, y, longueur, hauteur, saillie
      const piece = (arr, u, y, len, h, depth = P) => {
        const off = f.at + f.dir * depth / 2;
        if (f.along === 'z') add(arr, depth, h, len, off, y, u); else add(arr, len, h, depth, u, y, off);
      };
      piece(base, mid, 0.17, L, 0.34);
      if (!low) {
        if (sy > 4) piece(trim, mid, 3.0, L, 0.16, P * 0.75);
        if (sy > 7) piece(trim, mid, 6.1, L, 0.16, P * 0.75);
      }
      if (th.night) piece(leds, mid, 0.37, L, 0.045, P + 0.012);
      // pilastres tous les 4,5 m environ, et une applique dans un intervalle sur deux
      const n = Math.max(1, Math.round(L / 4.5));
      if (L >= 5) for (let k = 1; k < n; k++) piece(trim, f.a0 + k * L / n, sy / 2, 0.55, sy, P);
      if (!low && L >= 5 && sy > 3) for (let k = 0; k < n; k++) if (k % 2 === 0) {
        const u = f.a0 + (k + 0.5) * L / n;
        piece(lamps, u, 3.65, 0.42, 0.14, 0.07);
        piece(trim, u, 3.55, 0.5, 0.06, 0.09); // petite console sous l'applique
      }
    }
  }
  const out = [];
  const mk = (geos, mat, cast) => { if (!geos.length) return; const mesh = new THREE.Mesh(mergeGeometries(geos), mat); mesh.castShadow = cast && shadows; mesh.receiveShadow = true; S.add(mesh); out.push(mesh); };
  const hg = new THREE.Color(th.hemiGround);
  const trimCol = th.wall === 'ice' ? new THREE.Color('#dfe9f5') : th.night ? new THREE.Color('#1c1d2e') : hg.clone().multiplyScalar(1.18);
  mk(trim, new THREE.MeshStandardMaterial({ color: trimCol, roughness: th.wall === 'ice' ? 0.4 : 0.85, metalness: th.night ? 0.4 : 0.05 }), !low);
  mk(base, new THREE.MeshStandardMaterial({ color: trimCol.clone().multiplyScalar(th.night ? 0.8 : 0.62), roughness: 0.9 }), false);
  const lampCol = th.night ? new THREE.Color(th.accent) : new THREE.Color('#ffe0a6');
  mk(lamps, new THREE.MeshStandardMaterial({ color: lampCol, emissive: lampCol, emissiveIntensity: th.night ? 2.2 : 1.4, roughness: 0.4 }), false);
  mk(leds, new THREE.MeshStandardMaterial({ color: th.accent, emissive: th.accent, emissiveIntensity: 2.4 }), false);
  return out;
}
