// 1.90 : architecture des cartes. À partir du plan (murs de 9 m, caisses), dessine de vraies façades : bâtiments de couleurs
// différentes, portes et fenêtres, volets, corniches, toits, caisses détaillées, sol, ciel peint et reliefs au loin.
// AUCUNE collision ajoutée : sous 4,4 m, rien ne dépasse des murs de plus de 9 cm ; plus haut, auvents et balcons sont libres.
import * as THREE from 'three';
import { CELL, WALL_H } from '/shared/maps.js';
import { TREES, plant, buildSurroundings, arenaSurroundings, overhead } from './scenery.js';
import { Builder, K, paintMaterial, occlusionMap } from './paint.js';

// ---------- ambiances ----------
// pal : [mur, soubassement, encadrements, volets et portes] par bâtiment
const LOOK = {
  dune: { style: 'medina', floor: K.PAVE, ground: '#dfc6a0', dust: '#e6c48f', dust2: '#d8ae74', grout: '#a88660', shade: [0.46, 0.38, 0.5], lit: '#1f8f96', out: '#e2bd86',
    zen: '#2f86d6', mid: '#86c3ee', hor: '#fbe6c6', cloud: ['#ffffff', '#c9cfe6'], cover: 0.5, sun: '#ffe0b0', sunI: 3.3, sky: '#a9cdff', gnd: '#d9a878', hemi: 1.25, fog: '#f1dcc0', far: 'mesa', farC: ['#d99a68', '#c98463', '#b98a8a'],
    pal: [['#f4e8d4', '#2f9a9a', '#fffaf0', '#1f7f86'], ['#eec9a0', '#c9603c', '#fff1dc', '#8a4a2c'], ['#e08e68', '#f1e2c8', '#fbeedb', '#2a6f95'], ['#fbf4e8', '#3f74b0', '#f0dcb8', '#2f62a0'], ['#e3bd86', '#8a4f36', '#fff3df', '#1f7f86'], ['#f2d9c0', '#d9774a', '#fffaf0', '#6a4632']] },
  temple: { style: 'ruin', floor: K.RUIN, ground: '#dccfa6', dust: '#7f9c3c', dust2: '#adc05a', grout: '#8d7c58', shade: [0.44, 0.42, 0.5], lit: '#19b8a6', out: '#8aa556',
    zen: '#2f86cc', mid: '#92cdea', hor: '#fdf0d2', cloud: ['#ffffff', '#c9cfe0'], cover: 0.54, sun: '#ffe3ac', sunI: 3.3, sky: '#cddcec', gnd: '#cdb884', hemi: 1.25, fog: '#f0ead0', far: 'jungle', farC: ['#5f9a4c', '#7aae6c', '#a4c79c'],
    pal: [['#ead7ab', '#cdb583', '#f7ecce', '#1fa596'], ['#dfc692', '#bfa572', '#f2e2ba', '#c9702e'], ['#f0e2c2', '#cfbd94', '#fff6e0', '#1b8f9a'], ['#d9cba6', '#b7a67e', '#efe4c6', '#b8452e']] },
  glacier: { style: 'station', floor: K.ICEFLOOR, ground: '#e2ebf5', dust: '#eef5fc', dust2: '#d6e4f3', grout: '#a9bdd0', shade: [0.5, 0.58, 0.8], lit: '#8fe6ff', out: '#eaf3fb',
    zen: '#3f8fd8', mid: '#a6d2f2', hor: '#fdeee6', cloud: ['#ffffff', '#c4d6ec'], cover: 0.5, sun: '#ffe6c8', sunI: 2.35, sky: '#a9ccff', gnd: '#b9c9e0', hemi: 0.95, fog: '#dbe8f6', far: 'peaks', farC: ['#8fb0d0', '#a8c4de', '#c0d6ea'],
    pal: [['#f1f5f8', '#4f7596', '#ff7a2e', '#4a6a88'], ['#dfe7ee', '#ff7a2e', '#4a6a88', '#4a6a88'], ['#6f9cc4', '#f2b52e', '#f4f8fb', '#f4f8fb'], ['#f6f8fa', '#2a8fc0', '#4a6a88', '#ff7a2e'], ['#e0694a', '#4a5f78', '#f4f7fa', '#f4f7fa']] },
  neon: { style: 'city', floor: K.ROAD, ground: '#8a8694', dust: '#4a4860', dust2: '#5a5874', dustK: 0.25, grout: '#1c1d30', shade: [0.42, 0.36, 0.6], lit: '#52e0ff', wet: 1, out: '#14122a',
    zen: '#0b0a28', mid: '#2a1c5c', hor: '#a2407e', cloud: ['#7a4aa0', '#2c1d58'], cover: 0.44, sun: '#b4bcff', sunI: 2.2, sky: '#c0b8f0', gnd: '#c08aa8', hemi: 2.4, fog: '#3a2260', far: 'towers', farC: ['#2a2450', '#3a2a62', '#54326e'],
    pal: [['#56597e', '#2e3050', '#8f95c0', '#ff5fb0'], ['#6b4a7a', '#33254a', '#b48fc4', '#3fe0ff'], ['#3f6478', '#22384a', '#8fc0cc', '#ffb347'], ['#74546a', '#3a2a3c', '#c9a0b0', '#6fffb0'], ['#4a4f86', '#26284c', '#8a90d0', '#ff7a4a']] },
};
LOOK.temple.nat = { flowers: ['#ff7ab0', '#ffffff', '#ffd23f'], flowerK: 0.42 };
LOOK.fosse = { ...LOOK.temple, far: 'jungle' }; LOOK.igloo = LOOK.glacier; LOOK.cube = { ...LOOK.neon, zen: '#0a0820', mid: '#241650', hor: '#7a2f86' };
// 1.91 : chaque grande carte a sa saison, ses arbres, ses fleurs et ses toits
const town = { ...LOOK.dune, style: 'rampart', far: ['hills', 'hills', 'hills'], floor: K.LAWN, grout: '#8a7a62', shade: [0.34, 0.4, 0.52] };
// Val-Fleuri : plein printemps, cerisiers en fleurs, prairies multicolores
LOOK.valfleuri = { ...town, ground: '#79ad55', dust: '#c2a676', dust2: '#9fcb68', path: '#dbbd8a', road: '#d8c8ac', sun: '#fff0cc', sky: '#a8d4ff', gnd: '#9cbf78', zen: '#2b86de', mid: '#86c8f4', hor: '#eef8ee', fog: '#dcefe6', farC: ['#79b862', '#8cc48a', '#a9d2b6'], out: '#7fb557', nat: { tree: 'blossom', grass: ['#6a9f49', '#a9d56c'], flowers: ['#ff6f91', '#ffffff', '#ffd23f', '#b07cf0', '#ff8a4a'], flowerK: 2.1, wall: '#ead9bb', band: '#e0607e', village: 26 } };
// La Vallée : fin d'été, blés dorés, moulins et tournesols
LOOK.vallee = { ...town, ground: '#8fa650', dust: '#c9a868', dust2: '#c4c262', path: '#d9b07a', road: '#cdb692', sun: '#ffe2a6', sky: '#b4d4f4', gnd: '#c4b468', zen: '#3a8cd6', mid: '#9bcdec', hor: '#fff0cc', fog: '#f0ead0', farC: ['#c0b850', '#a4b468', '#a8c098'], out: '#c2b456', nat: { tree: 'golden', grass: ['#849a48', '#d2ca68'], flowers: ['#ffc928', '#e8542e', '#ffe88a', '#ffffff'], flowerK: 1.5, wall: '#d6c096', band: '#c8622e', village: 12, walls: ['#b8503c', '#efe0c0', '#c86a4a', '#f3e6cc'], roofs: ['#5f4a44', '#8a5a3a', '#6a4a40', '#b8863c'] } };
// Les Sapins : montagne, conifères et sommets enneigés
LOOK.sapins = { ...town, far: ['hills', 'hills', 'peaks'], ground: '#5c9560', dust: '#a89274', dust2: '#83b56c', path: '#b99a74', road: '#b4b0a8', sun: '#fff0d4', sky: '#9cc8f8', gnd: '#7fa87c', zen: '#1f74cc', mid: '#7cbcf0', hor: '#e2f2f8', fog: '#cfe4ea', farC: ['#4a8560', '#6a9f86', '#8fb0d0'], out: '#578f5a', nat: { tree: 'pine', grass: ['#4f8654', '#8fbf74'], flowers: ['#8a7af0', '#ffffff', '#62a8ff', '#ffd65a'], flowerK: 1.1, wall: '#b8b4ac', band: '#2f7f8a', village: 16, walls: ['#a8703f', '#8a5a38', '#efe0c8', '#b8804a'], roofs: ['#2f5f58', '#7a3f36', '#3f4f62', '#5a4038'] } };
// Bellevue : colline du sud, cyprès, lavande et château
LOOK.bellevue = { ...town, ground: '#93aa62', dust: '#cdb48c', dust2: '#b8c078', path: '#e2c79c', road: '#e2d2b4', sun: '#ffdca4', sky: '#b0ccff', gnd: '#d0b888', zen: '#3a86d8', mid: '#98c8f0', hor: '#ffe4c4', fog: '#f6e2cc', farC: ['#a0ac68', '#9cb088', '#b0b8c0'], out: '#aeb068', nat: { tree: 'cypress', mix: 'round', grass: ['#939c55', '#d0cb84'], flowers: ['#9a78ea', '#b69af6', '#8464d8', '#ffffff'], flowerK: 2, wall: '#e6d3ae', band: '#6f5ac0', village: 30, walls: ['#fbf1dc', '#f5d6a8', '#f0b890', '#fff7ea'], roofs: ['#cc6a42', '#d87e4c', '#b8563a', '#d0744a'] } };
// La Ville : automne au soleil couchant, feuilles rousses et grande roue
LOOK.ville = { ...town, ground: '#8c9c5a', dust: '#cdb48c', dust2: '#b4ae64', path: '#d8b88e', road: '#cfc0ac', shade: [0.42, 0.36, 0.52], sun: '#ffc987', sky: '#c0c4f4', gnd: '#d8a880', zen: '#4a78c8', mid: '#a8bce4', hor: '#ffc896', cloud: ['#fff0e0', '#d8b4c4'], fog: '#f6d2b0', farC: ['#c08a4a', '#b48a68', '#b09aa4'], out: '#b49a58', nat: { tree: 'autumn', grass: ['#7f9050', '#c0b868'], flowers: ['#ff9a4a', '#ffd65a', '#d8483a'], flowerK: 0.6, leaves: ['#e2743a', '#f0a03a', '#c04a2e', '#f6cc55', '#b8683a'], wall: '#dcc4a4', band: '#b8442e', village: 34, walls: ['#f3d2a8', '#ecb491', '#f7ecd6', '#d8a07c'], roofs: ['#8a4a50', '#5a5f7a', '#a84a3a', '#6a4a58'] } };
// 1.94 : Azur, village blanc et bleu ; Braise, basalte et lave au crépuscule ; Patio, jardin andalou au soleil couchant ; Haute-Neige, station de montagne
LOOK.azur = { ...LOOK.dune, ground: '#e6dcc8', dust: '#efe4cc', dust2: '#cfc4ae', grout: '#a89c88', shade: [0.44, 0.5, 0.7], lit: '#2a7fd0', out: '#cdbf98', zen: '#1f78d4', mid: '#74bff2', hor: '#eaf6fb', sun: '#fff0d0', sunI: 3.2, sky: '#a4d0ff', gnd: '#d8cbb0', fog: '#dcedf4', far: ['hills', 'hills', 'peaks'], farC: ['#6fa5a0', '#7fb2cc', '#a4c8e4'],
  pal: [['#fbfaf5', '#2a6fc0', '#ffffff', '#1f62b4'], ['#f6f1e6', '#e8b53a', '#ffffff', '#2a7fd0'], ['#ffffff', '#3f9fd8', '#eef4f8', '#1f5aa0'], ['#f8e6d4', '#2a6fc0', '#ffffff', '#3f9fd8'], ['#f4f6f6', '#d8708a', '#ffffff', '#1f62b4']] };
LOOK.braise = { ...LOOK.temple, nat: undefined, ground: '#a3979a', dust: '#a8806c', dust2: '#7c7076', grout: '#5a4c52', shade: [0.5, 0.44, 0.6], lit: '#ff7a2a', out: '#6a5650', zen: '#4a4a8a', mid: '#b87a94', hor: '#ffc08a', cloud: ['#ffe0c4', '#a8708a'], cover: 0.5, sun: '#ffdcb4', sunI: 3.1, sky: '#c8c4ec', gnd: '#c89a84', hemi: 1.7, fog: '#d09a90', far: 'crag', farC: ['#7a525c', '#966a72', '#b48488'],
  mon: ['#8a7a80', '#75676e', '#62555c', '#ff7a2a', '#4c4248', '#5a4a50'], pal: [['#b3a4a8', '#6a5c64', '#e8d0bc', '#c8402a'], ['#988a92', '#584c56', '#d8b8a4', '#e0762a'], ['#c4b0ae', '#75646c', '#f0d8c4', '#a8322a'], ['#a89a9c', '#62545c', '#dcc0ac', '#d8952e']] };
LOOK.patio = { ...LOOK.dune, ground: '#d99a74', dust: '#e4b088', dust2: '#c47e5c', grout: '#f0dcc0', lit: '#2f9a8a', zen: '#5a86d0', mid: '#eab0a8', hor: '#ffd8a8', cloud: ['#fff0e4', '#e0a8b0'], sun: '#ffd09a', sky: '#c8c0f0', gnd: '#e09a78', fog: '#f6cfb0', farC: ['#c87a5a', '#b87a78', '#a8809a'],
  pal: [['#e88a7a', '#2f8a92', '#fff3e0', '#1f7a72'], ['#f6d9a8', '#c8503c', '#fffaf0', '#2f6fa0'], ['#f0a890', '#3f74b0', '#fff3e0', '#7a3f5a'], ['#fbeedd', '#e0a03c', '#ffffff', '#1f7a72']] };
LOOK.hauteneige = { ...town, far: ['hills', 'peaks', 'peaks'], ground: '#e9f1fa', dust: '#d3e0ee', dust2: '#f8fbff', path: '#c8d2de', road: '#b8c4d2', grout: '#a4b4c6', shade: [0.5, 0.58, 0.82], sun: '#ffe8c8', sunI: 2.5, sky: '#a8ccff', gnd: '#c4d4e8', hemi: 1.0, zen: '#3a86d4', mid: '#98caf0', hor: '#fdeee4', fog: '#dce9f5', farC: ['#c4d6e8', '#8fb0d0', '#a8c4de'], out: '#e6eff8',
  nat: { tree: 'snowpine', snow: 1, wall: '#c4ccd6', band: '#3a78b8', village: 20, walls: ['#a8703f', '#efe4d4', '#8a5a38', '#c86a4a'], roofs: ['#f2f7fc', '#e6eef7', '#f8fbff', '#dfe9f4'] } };
export const lookOf = m => LOOK[m.id] || (m.theme.night ? LOOK.neon : m.theme.wall === 'ice' ? LOOK.glacier : m.theme.wall === 'temple' ? LOOK.temple : m.structures ? LOOK.valfleuri : LOOK.dune);

const h2 = (a, b, s = 0) => { let h = (a * 374761393 + b * 668265263 + s * 2147483647) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const mixHex = (a, b, t) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString();
const dim = (a, k) => '#' + new THREE.Color(a).multiplyScalar(k).getHexString();

// ---------- façade : repère local (u le long du mur, y, d vers l'allée) ----------
class Face {
  constructor(B, x, z, nx, nz) { this.B = B; this.x = x; this.z = z; this.nx = nx; this.nz = nz; this.tx = nz; this.tz = -nx; this.n = [nx, 0, nz]; this.ry = Math.atan2(nx, nz); }
  p(u, y, d = 0) { return [this.x + this.tx * u + this.nx * d, y, this.z + this.tz * u + this.nz * d]; }
  rect(u0, u1, y0, y1, d, o) { this.B.quad([this.p(u0, y0, d), this.p(u1, y0, d), this.p(u1, y1, d), this.p(u0, y1, d)], this.n, { ...o, uv: o.local ? [[0, 0], [u1 - u0, 0], [u1 - u0, y1 - y0], [0, y1 - y0]] : [[u0, y0], [u1, y0], [u1, y1], [u0, y1]], dim: o.local ? [u1 - u0, y1 - y0] : [0, 0] }); }
  box(u0, u1, y0, y1, d, o, d0 = 0) { const [x, , z] = this.p((u0 + u1) / 2, 0, (d0 + d) / 2); this.B.box(x, (y0 + y1) / 2, z, u1 - u0, y1 - y0, d - d0, o, this.ry, d0 > 0.02 || y0 > 1.7 ? 'xXZYy' : 'xXZY'); }
  shade(u0, u1, y0, y1, d) { if (!this.B.sh) return; const [x, , z] = this.p((u0 + u1) / 2, 0, d / 2); this.B.sh.box(x, (y0 + y1) / 2, z, u1 - u0, y1 - y0, d, { c: '#ffffff' }, this.ry, 'xXZzYy'); } // volume qui ne sert qu'à projeter une ombre
  // panneau à sommet arrondi (rise : flèche de l'arc ; 0,5 = plein cintre)
  arch(uc, y0, w, h, d, o, rise = 0.5, seg = 10) { const r = w / 2, hs = h - w * rise, P = [this.p(uc - r, y0, d), this.p(uc + r, y0, d)], uv = [[0, 0], [w, 0]], ao = [1, 1]; for (let k = 0; k <= seg; k++) { const a = k / seg * Math.PI, u = Math.cos(a) * r, v = hs + Math.sin(a) * w * rise; P.push(this.p(uc + u, y0 + v, d)); uv.push([r + u, v]); ao.push(o.top ?? 1); } this.B.quad(P, this.n, { ...o, uv, dim: [w, h], ao: o.top ? ao : o.ao }); }
  archFrame(uc, y0, w, h, t, d, o, rise = 0.5, seg = 9, sill = false) { const r = w / 2, hs = h - w * rise; this.box(uc - r - t, uc - r, y0, y0 + hs, d, o); this.box(uc + r, uc + r + t, y0, y0 + hs, d, o); const E = (a, k) => [Math.cos(a) * (r + k), hs + Math.sin(a) * (w * rise + k)];
    for (let k = 0; k < seg; k++) { const A = k / seg * Math.PI, C = (k + 1) / seg * Math.PI, [a0, b0] = E(A, 0), [a1, b1] = E(A, t), [c1, e1] = E(C, t), [c0, e0] = E(C, 0), L = t, q = (u, v, dd) => this.p(uc + u, y0 + v, dd), nm = a => { const c = Math.cos(a), s = Math.sin(a); return [this.tx * c, s, this.tz * c]; };
      this.B.quad([q(a0, b0, d), q(a1, b1, d), q(c1, e1, d), q(c0, e0, d)], this.n, { ...o, uv: [[0, 0], [L, 0], [L, 0.3], [0, 0.3]], dim: [L, 0.3], ao: k % 2 ? 0.93 : 1 }); this.B.quad([q(a1, b1, 0), q(c1, e1, 0), q(c1, e1, d), q(a1, b1, d)].reverse(), nm((A + C) / 2), { ...o, uv: [[0, 0], [0.1, 0], [0.1, 0.1], [0, 0.1]] }); this.B.quad([q(a0, b0, 0), q(a0, b0, d), q(c0, e0, d), q(c0, e0, 0)].reverse(), nm((A + C) / 2).map(v => -v), { ...o, ao: 0.6, uv: [[0, 0], [0.1, 0], [0.1, 0.1], [0, 0.1]] }); }
    if (sill) this.box(uc - r - t - 0.06, uc + r + t + 0.06, y0 - 0.1, y0, d + 0.02, o); }
}

// ---------- styles de façade : (F, u0, u1, i : numéro de travée, p : palette, R : tirage, c : contexte) ----------
const DK = '#241c20';
const STYLES = {
  // médina : enduits colorés, arcs, volets, faïence, poutres
  medina: {
    top: b => 0.35 + Math.floor(b * 4) * 0.42,
    base(F, u0, u1, p, c) { const o = { c: p[0], k: K.PLASTER, r: 0.93 }; F.rect(u0, u1, 0, 1.12, 0, { ...o, c: p[1] }); F.rect(u0, u1, 1.12, WALL_H + c.top, 0, o); F.box(u0, u1, 1.1, 1.17, 0.025, { c: p[2] }); F.box(u0, u1, 4.35, 4.55, 0.07, { c: p[2], k: K.STONE }); F.box(u0, u1, WALL_H + c.top - 0.24, WALL_H + c.top + 0.04, 0.16, { c: p[2] }); F.box(u0, u1, WALL_H + c.top - 0.4, WALL_H + c.top - 0.24, 0.09, { c: p[2] });
      if (c.b > 0.5) for (let u = u0 + 0.5; u < u1 - 0.3; u += 1) { F.box(u - 0.3, u + 0.3, WALL_H + c.top, WALL_H + c.top + 0.45, 0.1, { c: p[0], k: K.PLASTER }, -0.25); } },
    corner(F, u, s, p, c) { for (let y = 0.02, k = 0; y < WALL_H + c.top - 0.5; y += 0.5, k++) { const w = k % 2 ? 0.34 : 0.55; F.box(s > 0 ? u : u - w, s > 0 ? u + w : u, y, y + 0.46, 0.05, { c: p[2], k: K.PAINT, ao: 0.97 }); } },
    bay(F, u0, u1, i, p, R, c) {
      const m = (u0 + u1) / 2, r = R(1), big = r < 0.16, fr = { c: p[2] };
      if (big) { // grande porte cochère en arc
        F.arch(m, 0, 2.7, 3.7, 0.02, { c: dim(p[3], 0.9), k: K.WOOD, top: 0.55 }); F.archFrame(m, 0, 2.7, 3.7, 0.28, 0.085, { ...fr, k: K.PAINT }); F.box(m - 0.03, m + 0.03, 0, 3.6, 0.045, { c: dim(p[3], 0.5) }); for (const s of [-1, 1]) for (let y = 0.5; y < 2.6; y += 0.5) for (const q of [0.35, 0.95]) F.box(m + s * q - 0.035, m + s * q + 0.035, y, y + 0.07, 0.05, { c: '#c9a24a', m: 0.8, r: 0.35 }); F.box(m - 1.75, m + 1.75, 0, 0.12, 0.08, { c: p[2], k: K.STONE });
      } else if (r < 0.36) { // porte étroite et panneau de faïence
        F.arch(m - 0.7, 0, 1.25, 2.75, 0.02, { c: p[3], k: K.WOOD, top: 0.6 }); F.archFrame(m - 0.7, 0, 1.25, 2.75, 0.2, 0.08, fr); F.box(m - 0.28, m - 0.22, 1.05, 1.17, 0.07, { c: '#d9b55a', m: 0.9, r: 0.3 }); F.rect(m + 0.45, m + 1.45, 1.35, 2.85, 0.03, { c: p[3], k: K.MOSAIC, r: 0.3, local: true }); F.box(m + 0.37, m + 1.53, 1.27, 1.35, 0.05, fr); F.box(m + 0.37, m + 1.53, 2.85, 2.93, 0.05, fr); F.box(m + 0.37, m + 0.45, 1.35, 2.85, 0.05, fr); F.box(m + 1.45, m + 1.53, 1.35, 2.85, 0.05, fr);
      } else if (r < 0.62) { // fenêtre grillagée
        F.arch(m, 1.5, 1.15, 1.75, 0.012, { c: '#2c3a4a', k: K.GLASS, top: 0.5 }); F.archFrame(m, 1.5, 1.15, 1.75, 0.16, 0.08, fr, 0.5, 9, true); for (let k = -2; k <= 2; k++) F.box(m + k * 0.2 - 0.014, m + k * 0.2 + 0.014, 1.5, 3.2 - Math.abs(k) * 0.1, 0.04, { c: '#2b2a2e', m: 0.6, r: 0.5 }); for (const y of [1.85, 2.3]) F.box(m - 0.57, m + 0.57, y, y + 0.03, 0.045, { c: '#2b2a2e', m: 0.6, r: 0.5 });
      } else if (r < 0.78) { // niche décorée
        F.arch(m, 0.0, 1.9, 3.2, 0.012, { c: dim(p[0], 0.72), k: K.PLASTER, top: 0.55 }); F.archFrame(m, 0, 1.9, 3.2, 0.2, 0.08, fr); F.rect(m - 0.95, m + 0.95, 0, 1.15, 0.03, { c: p[1], k: K.MOSAIC, r: 0.3, local: true }); F.box(m - 0.95, m + 0.95, 1.15, 1.23, 0.06, fr);
      } else { F.box(m - 1.6, m + 1.6, 3.35, 3.47, 0.05, fr); }
      // étage : fenêtres à volets, balcon ou poutres
      const q = R(2);
      if (q < 0.55) for (const s of (q < 0.25 ? [0] : [-0.95, 0.95])) { const w = q < 0.25 ? 1.3 : 0.9; F.arch(m + s, 5.4, w, 1.9, 0.012, { c: '#33485c', k: K.GLASS, top: 0.5 }); F.archFrame(m + s, 5.4, w, 1.9, 0.13, 0.09, fr, 0.5, 8, true); for (const t of [-1, 1]) { const a = m + s + t * (w / 2 + 0.13), b = a + t * w * 0.46; F.box(Math.min(a, b), Math.max(a, b), 5.42, 6.95, 0.07, { c: p[3], k: K.PAINT }); for (let y = 5.55; y < 6.85; y += 0.15) F.box(Math.min(a, b) + 0.05, Math.max(a, b) - 0.05, y, y + 0.045, 0.1, { c: dim(p[3], 0.8) }); } }
      else if (q < 0.75) { F.arch(m, 4.75, 1.5, 2.6, 0.012, { c: '#2c3a4a', k: K.GLASS, top: 0.5 }); F.archFrame(m, 4.75, 1.5, 2.6, 0.16, 0.09, fr); F.box(m - 1.35, m + 1.35, 4.6, 4.75, 0.85, { c: p[2], k: K.PAINT }); for (const s of [-1.1, 1.1]) F.box(m + s - 0.08, m + s + 0.08, 4.35, 4.6, 0.6, { c: p[2] }); F.box(m - 1.35, m + 1.35, 5.62, 5.7, 0.85, { c: p[3], k: K.WOOD }, 0.77); for (let k = 0; k <= 13; k++) F.box(m - 1.32 + k * 0.2, m - 1.29 + k * 0.2, 4.75, 5.62, 0.82, { c: '#2b2a2e', m: 0.5, r: 0.5 }, 0.79); if (c.hi) for (const s of [-0.9, 0.7]) { const [x, , z] = F.p(m + s, 0, 0.62); F.B.blob(x, 4.98, z, 0.24, { c: '#5fa04a' }, 0.8, s * 7 + i, 6); F.B.box(x, 4.82, z, 0.4, 0.16, 0.26, { c: '#c96a3c' }, F.ry); } }
      else { for (let k = 0; k < 6; k++) F.box(m - 1.62 + k * 0.62, m - 1.48 + k * 0.62, 7.6, 7.74, 0.5, { c: '#7a4a2c', k: K.WOOD }); for (const s of [-0.8, 0.8]) { F.rect(m + s - 0.28, m + s + 0.28, 5.7, 6.7, 0.012, { c: '#2c3a4a', k: K.GLASS, local: true }); F.box(m + s - 0.4, m + s + 0.4, 6.7, 6.82, 0.1, fr); F.box(m + s - 0.4, m + s + 0.4, 5.58, 5.7, 0.1, fr); F.box(m + s - 0.4, m + s - 0.28, 5.7, 6.7, 0.07, fr); F.box(m + s + 0.28, m + s + 0.4, 5.7, 6.7, 0.07, fr); } }
      if (q >= 0.55 && q < 0.75) F.shade(m - 1.35, m + 1.35, 4.6, 4.75, 0.85);
      if (R(3) < 0.34) { F.shade(m - 1.5, m + 1.5, 4.5, 4.62, 1.25); // auvent de toile au-dessus des têtes
        const w = 1.5, st = [p[3], '#f7efe0'], y = 4.95; for (let k = 0; k < 6; k++) { const a = m - w + k * w / 3, b = a + w / 3, q0 = F.p(a, y, 0.02), q1 = F.p(b, y, 0.02), q2 = F.p(b, y - 0.45, 1.25), q3 = F.p(a, y - 0.45, 1.25), n = [F.nx * 0.34, 0.94, F.nz * 0.34], o = { c: st[k % 2], k: K.CLOTH, r: 0.95, uv: [[0, 0], [0.5, 0], [0.5, 1.3], [0, 1.3]] }; F.B.quad([q3, q2, q1, q0], n, o); F.B.quad([q0, q1, q2, q3], n.map(v => -v), { ...o, ao: 0.6 }); F.B.quad([F.p(a, y - 0.68, 1.25), F.p(b, y - 0.68, 1.25), q2, q3], F.n, { ...o, ao: 0.95 }); } for (const s of [-w, w]) F.box(m + s - 0.02, m + s + 0.02, y - 0.06, y - 0.02, 1.2, { c: '#3a2c28' }); }
      if (R(4) < 0.4) lantern(F, m + (R(5) < 0.5 ? -1.7 : 1.7), 3.55, '#ffc46a', c);
    },
  },
  // temple : grands blocs, frise dorée, pilastres, lianes
  ruin: {
    top: b => 0.1 + Math.floor(b * 3) * 0.5,
    base(F, u0, u1, p, c) { F.rect(u0, u1, 0, 1.3, 0, { c: p[1], k: K.STONE }); F.rect(u0, u1, 1.3, WALL_H + c.top, 0, { c: p[0], k: K.STONE }); F.box(u0, u1, 1.24, 1.38, 0.06, { c: p[2] }); F.box(u0, u1, 3.72, 3.8, 0.06, { c: p[2] }); F.box(u0, u1, 4.28, 4.42, 0.08, { c: p[2] }); F.rect(u0, u1, 3.8, 4.28, 0.012, { c: p[3], k: K.PLASTER }); for (let u = u0 + 0.25; u < u1 - 0.1; u += 0.5) { F.box(u - 0.17, u + 0.17, 3.86, 3.93, 0.05, { c: '#e0b04a', m: 0.6, r: 0.4 }); F.box(u - 0.17, u - 0.1, 3.93, 4.22, 0.05, { c: '#e0b04a', m: 0.6, r: 0.4 }); F.box(u - 0.03, u + 0.17, 4.12, 4.19, 0.05, { c: '#e0b04a', m: 0.6, r: 0.4 }); F.box(u + 0.1, u + 0.17, 4.0, 4.12, 0.05, { c: '#e0b04a', m: 0.6, r: 0.4 }); }
      F.box(u0, u1, WALL_H + c.top - 0.5, WALL_H + c.top - 0.2, 0.18, { c: p[2] }); F.box(u0, u1, WALL_H + c.top - 0.2, WALL_H + c.top + 0.06, 0.34, { c: p[2] }); },
    corner(F, u, s, p, c) { F.box(s > 0 ? u : u - 0.7, s > 0 ? u + 0.7 : u, 0, WALL_H + c.top - 0.5, 0.06, { c: p[2], k: K.STONE }); },
    bay(F, u0, u1, i, p, R, c) {
      const m = (u0 + u1) / 2, r = R(1), fr = { c: p[2], k: K.PAINT };
      for (const s of [u0 + 0.02]) { F.box(s, s + 0.62, 0, 0.5, 0.09, fr); F.box(s + 0.06, s + 0.56, 0.5, 3.4, 0.07, { c: p[2], k: K.STONE }); for (let k = 0; k < 3; k++) F.box(s + 0.13 + k * 0.14, s + 0.2 + k * 0.14, 0.6, 3.3, 0.09, { c: dim(p[2], 0.92) }); F.box(s, s + 0.62, 3.4, 3.72, 0.09, fr); }
      if (r < 0.3) { // porte trapézoïdale scellée, disque d'éclipse
        F.rect(m - 0.95, m + 1.15, 0, 3.0, 0.012, { c: dim(p[1], 0.62), k: K.STONE }); F.box(m - 1.2, m - 0.92, 0, 3.0, 0.09, fr); F.box(m + 1.12, m + 1.4, 0, 3.0, 0.09, fr); F.box(m - 1.3, m + 1.5, 3.0, 3.36, 0.09, fr); disc(F, m + 0.1, 1.75, 0.62, '#e0b04a', 0.06, { m: 0.7, r: 0.35 }); disc(F, m + 0.1, 1.75, 0.5, dim(p[1], 0.5), 0.066, {}); disc(F, m + 0.1, 1.75, 0.4, p[3], 0.072, { e: 0.5 }); disc(F, m + 0.1, 1.75, 0.27, dim(p[1], 0.4), 0.078, {});
      } else if (r < 0.62) { // bas-relief
        F.rect(m - 0.9, m + 1.1, 1.65, 3.3, 0.02, { c: dim(p[0], 0.86), k: K.PLASTER }); for (const [a, b, y0, y1] of [[-1.0, 1.2, 1.55, 1.68], [-1.0, 1.2, 3.27, 3.4], [-1.0, -0.87, 1.68, 3.27], [1.07, 1.2, 1.68, 3.27]]) F.box(m + a, m + b, y0, y1, 0.07, fr); const g = R(6) < 0.5 ? p[3] : '#d9a844'; for (let k = 0; k < 4; k++) { F.box(m - 0.6 + k * 0.12, m + 0.8 - k * 0.12, 1.85 + k * 0.3, 1.99 + k * 0.3, 0.06, { c: k % 2 ? g : p[2] }); } disc(F, m + 0.1, 2.98, 0.13, g, 0.06, {});
      } else if (r < 0.8) { F.arch(m + 0.1, 0.0, 1.7, 3.1, 0.012, { c: dim(p[1], 0.55), k: K.STONE, top: 0.45 }, 0.32); F.archFrame(m + 0.1, 0, 1.7, 3.1, 0.24, 0.09, fr, 0.32); }
      const q = R(2); if (q < 0.5) { F.rect(m - 0.45, m + 0.65, 5.4, 7.2, 0.012, { c: '#2a3634', k: K.PLASTER, ao: [0.9, 0.9, 0.5, 0.5] }); F.box(m - 0.65, m - 0.45, 5.4, 7.2, 0.12, fr); F.box(m + 0.65, m + 0.85, 5.4, 7.2, 0.12, fr); F.box(m - 0.75, m + 0.95, 7.2, 7.5, 0.2, fr); F.box(m - 0.75, m + 0.95, 5.2, 5.4, 0.2, fr); }
      if (R(5) < 0.3) torch(F, m + 1.62, 2.7, c);
      // lianes et mousse
      const n = c.hi ? 3 : 1; for (let k = 0; k < n; k++) if (R(7 + k) < 0.6) { const u = u0 + 0.4 + R(10 + k) * 3.2, L = 1.4 + R(13 + k) * (R(16 + k) < 0.35 ? 5.4 : 2.6), y1 = WALL_H + c.top + 0.1; for (let y = y1; y > y1 - L; y -= 0.34) { const [x, , z] = F.p(u + Math.sin(y * 2.1 + k) * 0.13, 0, y > 4.5 ? 0.12 : 0.03), sr = (0.15 + R(20 + k) * 0.13) * (1 - 0.45 * (y1 - y) / L); F.B.blob(x, y, z, sr, { c: ['#5c9c3e', '#72b04a', '#498a3c'][k % 3] }, 1.15, y * 3 + u, 5); } }
      if (R(4) < 0.3) { const [x, , z] = F.p(m + 1.4, 0, 0.12); for (let k = 0; k < 3; k++) F.B.blob(x + (k - 1) * 0.28 * F.tx, WALL_H + c.top + 0.25 + (k % 2) * 0.2, z + (k - 1) * 0.28 * F.tz, 0.42, { c: ['#4f8f3a', '#6aa844'][k % 2] }, 0.8, k + i, 6); }
    },
  },
  // station polaire : modules blancs et orange, nervures, hublots éclairés, tuyaux, neige
  station: {
    top: b => 0.2 + Math.floor(b * 3) * 0.7,
    base(F, u0, u1, p, c) { const o = { c: p[0], k: K.METAL, r: 0.74, m: 0 }; F.rect(u0, u1, 0, 1.0, 0, { ...o, c: p[1] }); F.rect(u0, u1, 1.0, WALL_H + c.top, 0, o); F.box(u0, u1, 0, 0.3, 0.08, { c: '#54708a', k: K.METAL, r: 0.6 }); F.box(u0, u1, 0.98, 1.06, 0.04, { c: '#54708a', k: K.METAL }); F.rect(u0, u1, 3.9, 4.3, 0.012, { c: p[2], k: K.METAL, r: 0.5 }); F.box(u0, u1, 4.36, 4.5, 0.09, { c: '#54708a', k: K.METAL }); for (const y of [4.75, 4.98]) F.box(u0, u1, y, y + 0.13, 0.28, { c: y < 4.8 ? '#c9d3dc' : p[2], k: K.METAL, r: 0.35, m: 0.4 }, 0.14); F.box(u0, u1, WALL_H + c.top - 0.35, WALL_H + c.top, 0.14, { c: '#54708a', k: K.METAL }); F.box(u0, u1, WALL_H + c.top, WALL_H + c.top + 0.26, 0.3, { c: '#f8fcff', k: K.SNOW, r: 0.7 }, -0.4); },
    corner(F, u, s, p, c) { F.box(s > 0 ? u : u - 0.34, s > 0 ? u + 0.34 : u, 0, WALL_H + c.top - 0.35, 0.08, { c: '#5d7b96', k: K.METAL, r: 0.55, m: 0.2 }); },
    bay(F, u0, u1, i, p, R, c) {
      const m = (u0 + u1) / 2, r = R(1), dk = { c: '#54708a', k: K.METAL, r: 0.55, m: 0.25 };
      F.box(u0 - 0.13, u0 + 0.13, 0.3, WALL_H + c.top - 0.35, 0.08, dk); F.rect(u0 + 0.13, u0 + 0.17, 1.06, 3.9, 0.01, { c: '#9fb0be', k: K.PAINT }); F.box(u0 + 0.13, u1 - 0.13, 2.44, 2.48, 0.012, { c: '#9fb0be' });
      if (r < 0.24) { // sas
        F.rect(m - 0.85, m + 0.85, 0.05, 2.75, 0.03, { c: p[3], k: K.METAL, r: 0.45, m: 0.1, local: true }); F.box(m - 0.02, m + 0.02, 0.05, 2.75, 0.045, dk); for (const [a, b, y0, y1] of [[-1.05, -0.85, 0, 2.95], [0.85, 1.05, 0, 2.95], [-1.05, 1.05, 2.75, 2.95]]) F.box(m + a, m + b, y0, y1, 0.09, dk); for (const s of [-1, 1]) { F.rect(m + s * 0.43 - 0.2, m + s * 0.43 + 0.2, 1.5, 2.2, 0.045, { c: '#9fe8ff', k: K.GLASS, e: 0.7, local: true }); for (let k = 0; k < 3; k++) F.box(m + s * 0.43 - 0.3, m + s * 0.43 + 0.3, 0.3 + k * 0.22, 0.4 + k * 0.22, 0.045, { c: k % 2 ? '#1f2730' : '#f2b52e' }); } F.box(m - 0.35, m + 0.35, 3.05, 3.22, 0.09, { c: '#8fe6ff', e: 2.2 });
      } else if (r < 0.58) { // baie vitrée allumée
        F.rect(m - 1.2, m + 1.2, 1.5, 2.75, 0.02, { c: R(3) < 0.6 ? '#ffdca0' : '#9fe0ff', k: K.GLASS, e: 0.75, local: true }); for (const [a, b, y0, y1] of [[-1.35, 1.35, 1.36, 1.5], [-1.35, 1.35, 2.75, 2.89], [-1.35, -1.2, 1.5, 2.75], [1.2, 1.35, 1.5, 2.75], [-0.44, -0.36, 1.5, 2.75], [0.36, 0.44, 1.5, 2.75]]) F.box(m + a, m + b, y0, y1, 0.08, dk);
      } else if (r < 0.8) { // grille de ventilation et armoire
        F.box(m - 0.95, m + 0.15, 1.3, 2.6, 0.06, { c: '#c4d0da', k: K.METAL, r: 0.45 }); for (let y = 1.42; y < 2.5; y += 0.13) F.box(m - 0.85, m + 0.05, y, y + 0.05, 0.085, dk); F.box(m + 0.45, m + 1.25, 0.6, 2.4, 0.08, { c: p[2], k: K.METAL, r: 0.5 }); F.box(m + 0.55, m + 0.85, 1.9, 2.2, 0.09, { c: '#8fe6ff', e: 1.3 }); for (let k = 0; k < 4; k++) F.box(m + 0.55 + k * 0.16, m + 0.63 + k * 0.16, 0.7, 0.9, 0.09, { c: k % 2 ? '#1f2730' : '#f2b52e' });
      } else emblem(F, m, 2.35, 0.9, p[2], p[0], 0.02, { r: 0.5 });
      const q = R(2); if (q < 0.45) for (const s of [-1, 0, 1]) { F.box(m + s * 1.05 - 0.4, m + s * 1.05 + 0.4, 5.9, 7.2, 0.07, dk); F.rect(m + s * 1.05 - 0.3, m + s * 1.05 + 0.3, 6.0, 7.1, 0.078, { c: h2(i, s + 5, 3) < 0.6 ? '#ffd890' : '#4a6880', k: K.GLASS, e: h2(i, s + 5, 3) < 0.6 ? 0.8 : 0, local: true }); }
      else if (q < 0.7) { F.box(m - 1.3, m + 1.3, 5.7, 7.6, 0.35, { c: p[0], k: K.METAL, r: 0.5 }); F.rect(m - 1.05, m + 1.05, 6.1, 7.2, 0.36, { c: '#ffd890', k: K.GLASS, e: 0.8, local: true }); F.box(m - 1.35, m + 1.35, 7.6, 7.85, 0.42, { c: '#f8fcff', k: K.SNOW }); F.box(m - 1.35, m + 1.35, 5.6, 5.72, 0.4, dk); }
      if (c.hi) for (let k = 0; k < 5; k++) { const u = u0 + 0.3 + R(20 + k) * 3.5, L = 0.3 + R(30 + k) * 0.75, [x, , z] = F.p(u, 0, 0.2); F.B.lathe(x, z, [[0.001, WALL_H + c.top - L], [0.055, WALL_H + c.top]], 5, { c: '#cfeaff', r: 0.15, k: K.GLASS }); }
      if (R(4) < 0.35) { F.box(m + 1.55, m + 1.8, 3.4, 3.7, 0.09, { c: '#ffc27a', e: 2.4 }); c.lamps.push([...F.p(m + 1.67, 3.5, 0.12), '#ffc27a', F.nx, F.nz, 'lamp']); }
    },
  },
  // ville de nuit : boutiques éclairées, enseignes, climatiseurs, fenêtres
  city: {
    top: b => 0.3 + Math.floor(b * 4) * 0.8,
    base(F, u0, u1, p, c) { F.rect(u0, u1, 0, 4.1, 0, { c: p[1], k: K.METAL, r: 0.55 }); F.rect(u0, u1, 4.1, WALL_H + c.top, 0, { c: p[0], k: c.b < 0.5 ? K.BRICK : K.PLASTER }); F.box(u0, u1, 0, 0.22, 0.08, { c: dim(p[1], 0.6), k: K.STONE }); F.box(u0, u1, 3.95, 4.3, 0.09, { c: p[2], k: K.METAL, r: 0.5 }); F.box(u0, u1, 4.12, 4.17, 0.1, { c: p[3], e: 2.6 }); F.box(u0, u1, WALL_H + c.top - 0.3, WALL_H + c.top, 0.16, { c: p[2], k: K.METAL }); },
    corner(F, u, s, p, c) { F.box(s > 0 ? u : u - 0.3, s > 0 ? u + 0.3 : u, 0, WALL_H + c.top - 0.3, 0.07, { c: p[2], k: K.METAL, r: 0.5 }); F.box(s > 0 ? u + 0.13 : u - 0.17, s > 0 ? u + 0.17 : u - 0.13, 0.4, 3.8, 0.08, { c: p[3], e: 2.2 }); },
    bay(F, u0, u1, i, p, R, c) {
      const m = (u0 + u1) / 2, r = R(1), dk = { c: '#1d1e30', k: K.METAL, r: 0.5, m: 0.3 }, WARM = ['#ffc070', '#ff8fc0', '#7fe6ff', '#a0ffd0', '#ffd98a'][Math.floor(R(5) * 5)];
      F.box(u0 - 0.16, u0 + 0.16, 0.22, 3.95, 0.08, { c: p[2], k: K.METAL, r: 0.5 });
      if (r < 0.55) { // vitrine
        F.rect(m - 1.45, m + (r < 0.28 ? 0.5 : 1.45), 0.55, 2.9, 0.02, { c: WARM, k: K.SHOP, local: true }); F.box(m - 1.55, m + (r < 0.28 ? 0.6 : 1.55), 0.22, 0.55, 0.08, dk); for (const a of r < 0.28 ? [-1.55, 0.5] : [-1.55, -0.05, 1.45]) F.box(m + a, m + a + 0.1, 0.55, 2.9, 0.08, dk); F.box(m - 1.55, m + 1.55, 2.9, 3.6, 0.09, { c: dim(p[3], 0.42), k: K.METAL, r: 0.4 }); F.box(m - 1.45, m + 1.45, 2.95, 3.0, 0.1, { c: p[3], e: 3 }); for (let k = 0; k < 7; k++) if (h2(i, k, 9) < 0.8) F.box(m - 1.2 + k * 0.36, m - 0.98 + k * 0.36, 3.12, 3.12 + 0.16 + h2(i, k, 4) * 0.18, 0.1, { c: '#ffffff', e: 1.8 });
        if (r < 0.28) { F.rect(m + 0.65, m + 1.5, 0.05, 2.7, 0.02, { c: WARM, k: K.GLASS, e: 0.6, local: true }); F.box(m + 0.58, m + 0.66, 0, 2.8, 0.09, dk); F.box(m + 1.48, m + 1.56, 0, 2.8, 0.09, dk); F.box(m + 0.74, m + 0.79, 1.0, 1.6, 0.07, { c: '#e8e8f0', m: 0.9, r: 0.25 }); }
        if (R(8) < 0.6) c.lamps.push([...F.p(m, 2.2, 0.12), WARM, F.nx, F.nz, 'lamp']);
      } else if (r < 0.75) { // rideau métallique
        F.rect(m - 1.3, m + 1.3, 0.2, 2.9, 0.012, { c: p[2], k: K.METAL, r: 0.45, local: true }); for (let y = 0.3; y < 2.9; y += 0.16) F.box(m - 1.28, m + 1.28, y, y + 0.05, 0.05, { c: dim(p[2], 0.7), k: K.METAL }); F.box(m - 1.42, m + 1.42, 2.9, 3.25, 0.09, dk); emblem(F, m, 1.6, 0.6, p[3], dim(p[2], 0.8), 0.056, { r: 0.6 });
      } else { // panneau lumineux
        F.box(m - 0.75, m + 0.75, 0.9, 3.2, 0.07, dk); F.rect(m - 0.65, m + 0.65, 1.0, 3.1, 0.078, { c: p[3], k: K.PAINT, e: 0.9, ao: 1 }); emblem(F, m, 2.3, 0.42, '#ffffff', p[3], 0.082, { e: 1.4 }); for (let k = 0; k < 3; k++) F.box(m - 0.45, m + 0.45 - k * 0.2, 1.2 + k * 0.17, 1.27 + k * 0.17, 0.086, { c: '#ffffff', e: 1.2 });
      }
      for (const y of [5.0, 7.0]) for (const s of [-1, 1]) { const on = h2(i * 3 + y, s + 2, 5); F.box(m + s * 0.95 - 0.55, m + s * 0.95 + 0.55, y, y + 1.4, 0.08, { c: p[2], k: K.METAL, r: 0.5 }); F.rect(m + s * 0.95 - 0.45, m + s * 0.95 + 0.45, y + 0.1, y + 1.3, 0.088, { c: on < 0.3 ? '#ffc884' : on < 0.45 ? '#8fd8ff' : on < 0.55 ? '#ff9fd0' : '#2c3352', k: K.GLASS, e: on < 0.55 ? 1.1 : 0, local: true }); }
      if (R(2) < 0.35) { F.box(m - 0.45, m + 0.45, 6.45, 6.95, 0.42, { c: '#c4c8dc', k: K.METAL, r: 0.5 }); disc(F, m, 6.7, 0.19, '#2a2c40', 0.43, {}); }
      if (R(3) < 0.4) { const u = u0 + 0.35, y0 = 4.6, y1 = 4.6 + 1.6 + R(6) * 2.2; F.box(u - 0.05, u + 0.05, y0, y1, 1.15, dk, 0.0); F.box(u - 0.09, u + 0.09, y0 + 0.08, y1 - 0.08, 1.08, { c: p[3], e: 1.5 }, 0.2); for (let y = y0 + 0.3; y < y1 - 0.4; y += 0.5) F.box(u - 0.1, u + 0.1, y, y + 0.3, 0.9, { c: '#ffffff', e: 1.6 }, 0.38); }
    },
  },
  // enceinte des grandes cartes : mur de pierre, portes à tourelles, bannières, niches et arbres derrière
  rampart: {
    top: () => -5.2,
    base(F, u0, u1, p, c) { const H = 3.8, w = c.L.nat?.wall || '#d8c8aa'; F.rect(u0, u1, 0, H, 0, { c: w, k: K.STONE }); F.box(u0, u1, 0, 0.45, 0.07, { c: dim(w, 0.82), k: K.STONE }); F.box(u0, u1, H - 0.42, H - 0.3, 0.05, { c: mixHex(w, '#ffffff', 0.35) }); F.box(u0, u1, H, H + 0.22, 0.12, { c: mixHex(w, '#ffffff', 0.45) }, -0.5); },
    corner() {},
    bay(F, u0, u1, i, p, R, c) {
      const N = c.L.nat || {}, w = N.wall || '#d8c8aa', lt = mixHex(w, '#ffffff', 0.45), m = (u0 + u1) / 2, band = N.band || '#b8523a', dk = '#5a3a28';
      if (i === Math.floor(c.n / 2)) { // porte de la ville : le chemin y mène
        for (const s of [-1, 1]) { const [x, , z] = F.p(m + s * 2.9, 0, -1.25); F.B.lathe(x, z, [[1.3, 0], [1.3, 6.2], [1.55, 6.5], [1.55, 7.2]], c.hi ? 14 : 8, { c: w, k: K.STONE }); F.B.lathe(x, z, [[1.85, 7.2], [1.0, 9.3], [0.04, 11]], c.hi ? 14 : 8, { c: band, k: K.TILES }); F.B.box(x, 11.6, z, 0.07, 1.6, 0.07, { c: dk }); }
        F.box(m - 1.75, m + 1.75, 4, 6.1, 0.05, { c: w, k: K.STONE }, -1.4); for (let k = 0; k < 4; k++) F.box(m - 1.6 + k * 0.9, m - 1.1 + k * 0.9, 6.1, 6.6, 0.05, { c: lt }, -0.4);
        F.arch(m, 0, 2.7, 3.35, 0.03, { c: '#8a5a38', k: K.WOOD }, 0.5, 12); F.archFrame(m, 0, 2.7, 3.35, 0.24, 0.085, { c: lt, k: K.STONE }, 0.5, 11); for (const y of [0.7, 2.0]) F.box(m - 1.28, m + 1.28, y, y + 0.13, 0.06, { c: '#3a3f4a', k: K.METAL }); F.box(m - 0.03, m + 0.03, 0, 3.1, 0.055, { c: dk }); emblem(F, m, 5.0, 0.62, band, lt, 0.07); return; }
      F.box(u0 - 0.3, u0 + 0.3, 0, 4.2, 0.08, { c: lt, k: K.STONE }); F.box(u0 - 0.36, u0 + 0.36, 4.2, 4.4, 0.12, { c: lt }, -0.4);
      const near = Math.abs(i - c.n / 2) < 1.6, G = (TREES[N.mix || N.tree] || TREES.round).flat(), v = R(11);
      if (v < 0.24) { F.box(m - 0.75, m + 0.75, 3.24, 3.32, 0.09, { c: dk, k: K.WOOD }, 0.01); F.rect(m - 0.6, m + 0.6, 1.3, 3.26, 0.05, { c: band, k: K.CLOTH, local: 1 }); F.rect(m - 0.6, m + 0.6, 1.42, 1.54, 0.056, { c: '#f6d98a', k: K.CLOTH }); disc(F, m, 2.42, 0.36, '#fbf0d8', 0.06, {}, 14); disc(F, m + 0.09, 2.47, 0.27, band, 0.066, {}, 14); } // bannière à l'éclipse
      else if (v < 0.42) { F.arch(m, 0.62, 1.5, 2.3, 0.012, { c: dim(w, 0.62), k: K.STONE }); F.archFrame(m, 0.62, 1.5, 2.3, 0.16, 0.08, { c: lt, k: K.STONE }, 0.5, 9, true); lantern(F, m, 2.1, '#ffd27a', c); }
      else if (v < 0.72) for (let k = 0; k < (c.hi ? 9 : 4); k++) { const a = R(20 + k), y = 0.3 + (k / 9) * 3.5; const [x, , z] = F.p(m + (a - 0.5) * (2.6 - y * 0.3), 0, -0.2); F.B.blob(x, y, z, 0.27 + R(30 + k) * 0.02, { c: k % 4 === 3 ? band : G[k % 2] }, 1, k + i, 6); } // lierre plaqué
      if (N.tree !== 'pine') for (let k = 0; k < (c.hi ? 3 : 2); k++) { const [x, , z] = F.p(u0 + 0.7 + k * (c.hi ? 1.35 : 2), 0, -1.1 - R(k) * 0.8); if (!near) F.B.blob(x, 4.2 + R(3 + k) * 0.5, z, 1.15 + R(6 + k) * 0.4, { c: G[(i + k) % G.length] }, 0.95, i * 3 + k, c.hi ? 7 : 5); }
      if (i % (c.hi ? 2 : 5) === 0 && !near) { const [x, , z] = F.p(m + R(9) * 1.5, 0, -3 - R(8) * 1.5); plant(F.B, x, z, i * 7 + Math.round(u0) + F.nx * 3 + F.nz * 5 + 40, N.tree || 'round', false, 1.15 + R(10) * 0.35); }
    },
  },
};
function disc(F, u, y, r, c, d, o, seg = 18) { const P = [], uv = []; for (let k = 0; k < seg; k++) { const a = k / seg * Math.PI * 2; P.push(F.p(u + Math.cos(a) * r, y + Math.sin(a) * r, d)); uv.push([Math.cos(a) * r, Math.sin(a) * r]); } F.B.quad(P, F.n, { c, k: K.PAINT, ...o, uv }); }
// emblème : couronne d'éclipse et éclat en haut à droite
function emblem(F, u, y, r, c, bg, d, o = {}) { disc(F, u, y, r, c, d, o); disc(F, u, y, r * 0.7, bg, d + 0.005, {}); disc(F, u + r * 0.6, y + r * 0.6, r * 0.24, c, d + 0.009, o, 8); }
function lantern(F, u, y, c, ctx) { const dk = { c: '#2b2226', m: 0.6, r: 0.5 }; F.box(u - 0.03, u + 0.03, y - 0.1, y + 0.34, 0.04, dk); F.box(u - 0.09, u + 0.09, y - 0.12, y + 0.14, 0.09, { c, e: 2.4 }); F.box(u - 0.12, u + 0.12, y + 0.14, y + 0.2, 0.09, dk); F.box(u - 0.11, u + 0.11, y - 0.17, y - 0.12, 0.09, dk); ctx.lamps.push([...F.p(u, y, 0.12), c, F.nx, F.nz, 'lamp']); }
function torch(F, u, y, ctx) { const dk = { c: '#4a3a30', k: K.WOOD }; F.box(u - 0.05, u + 0.05, y - 0.5, y - 0.05, 0.08, dk); F.box(u - 0.1, u + 0.1, y - 0.12, y + 0.02, 0.09, { c: '#d9a844', m: 0.7, r: 0.35 }); ctx.lamps.push([...F.p(u, y, 0.1), '#ff9a3c', F.nx, F.nz, 'torch']); }

// ---------- caisses : le volume visible remplit exactement la boîte de collision ----------
function crate(B, b, L, style, n, hi) {
  const [x0, y0, z0] = b.min, [x1, y1, z1] = b.max, w = x1 - x0, h = y1 - y0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, tall = h > 1.8;
  const V = { medina: tall ? [['#2f8f96', '#f2e6cc', K.METAL], ['#c9643c', '#f2e6cc', K.METAL]] : [['#b98352', '#7c5232', K.WOOD], ['#a8703f', '#2f7f86', K.WOOD]], ruin: [['#cfc5a6', '#efe7cf', K.STONE], ['#bdb594', '#e2d9bd', K.STONE]], station: tall ? [['#ff7a2e', '#2f3f50', K.METAL], ['#2a86b8', '#eef4f8', K.METAL]] : [['#e6edf3', '#2f3f50', K.METAL], ['#f2b52e', '#2f3f50', K.METAL]], city: [['#4b5080', '#a0a6d8', K.METAL], ['#7a3f6a', '#e09fc4', K.METAL]] }[style] || [['#b98352', '#7c5232', K.WOOD]], [body, frame, k] = V[n % V.length];
  const metal = k === K.METAL, e = 0.05, t = metal ? 0.13 : 0.17, o = { c: body, k, r: metal ? 0.5 : 0.85, m: metal ? 0.12 : 0, lo: 0.82 }, f = { c: frame, k: k === K.STONE ? K.STONE : metal ? K.METAL : K.WOOD, r: metal ? 0.5 : 0.8, m: metal ? 0.2 : 0 };
  B.box(cx, y0 + h / 2 - 0.02, cz, w - e * 2, h - 0.04, d - e * 2, o, 0, 'xXzZY');
  // cadre
  for (const y of [y0 + t / 2, y1 - t / 2]) { B.box(cx, y, z0 + t / 2, w, t, t, f, 0, 'xXzZYy'); B.box(cx, y, z1 - t / 2, w, t, t, f, 0, 'xXzZYy'); B.box(x0 + t / 2, y, cz, t, t, d - 2 * t, f, 0, 'xXYy'); B.box(x1 - t / 2, y, cz, t, t, d - 2 * t, f, 0, 'xXYy'); }
  for (const x of [x0 + t / 2, x1 - t / 2]) for (const z of [z0 + t / 2, z1 - t / 2]) B.box(x, y0 + h / 2, z, t, h - 2 * t, t, f);
  if (!hi) return;
  const sides = [[0, 1, cx, z1, w], [Math.PI, -1, cx, z0, w], [Math.PI / 2, 1, x1, cz, d], [-Math.PI / 2, -1, x0, cz, d]];
  for (const [ry, , sx, sz, L0] of sides) { const nx = Math.sin(ry), nz = Math.cos(ry), F = new Face(B, sx - nz * L0 / 2, sz + nx * L0 / 2, nx, nz); // côté : u de 0 à L0
    if (metal) { const nr = Math.max(3, Math.round(L0 / 0.42)); for (let q = 1; q < nr; q++) { const u = q * L0 / nr; if (tall && Math.abs(u - L0 / 2) < 0.75) continue; F.box(u - 0.05, u + 0.05, y0 + t, y1 - t, -0.005, { c: dim(body, 0.84), k, r: 0.5 }, -0.05); }
      if (tall) { F.box(L0 / 2 - 0.68, L0 / 2 + 0.68, y0 + h * 0.3, y0 + h * 0.8, -0.008, { c: frame, k, r: 0.5 }, -0.05); const yc = y0 + h * 0.55; emblem(F, L0 / 2, yc, 0.42, body, frame, -0.006, { r: 0.5 }); } else F.box(t, L0 - t, y0 + h * 0.62, y0 + h * 0.74, -0.006, { c: frame, k, r: 0.5 }, -0.05);
      if (style === 'city') F.box(t, L0 - t, y1 - t - 0.07, y1 - t - 0.03, -0.004, { c: '#52e0ff', e: 2.4 }, -0.05);
    } else if (k === K.STONE) { F.rect(t + 0.12, L0 - t - 0.12, y0 + t + 0.1, y1 - t - 0.1, -0.03, { c: dim(body, 0.88), k: K.PLASTER }); const s = Math.min(0.5, h * 0.24), yc = y0 + h / 2; for (const q of tall ? [0.5] : [0.25, 0.5, 0.75]) { disc(F, L0 * q, yc, s, '#d9a844', -0.022, { m: 0.6, r: 0.4 }); disc(F, L0 * q, yc, s * 0.76, '#1fa596', -0.016, {}); disc(F, L0 * q, yc, s * 0.5, dim(body, 0.8), -0.01, {}); } }
    else { const a = Math.atan2(h - 2 * t, L0 / 2 - 1.5 * t), len = Math.hypot(h - 2 * t, L0 / 2 - 1.5 * t); F.box(L0 / 2 - t / 2, L0 / 2 + t / 2, y0 + t, y1 - t, 0, f, -0.05); for (const s of [0, 1]) { const uc = s ? L0 * 0.75 - t * 0.25 : L0 * 0.25 + t * 0.25, yc = y0 + h / 2, dir = s ? -1 : 1, ca = Math.cos(a) * dir, sa = Math.sin(a), hw = t * 0.38; const P = [[-len / 2, -hw], [len / 2, -hw], [len / 2, hw], [-len / 2, hw]].map(([p, q]) => [uc + p * ca - q * sa * dir * dir, yc + p * sa + q * Math.abs(ca)]); const Q = P.map(([u, y]) => F.p(u, y, -0.012)); if (dir < 0) Q.reverse(); B.quad(Q, F.n, { ...f, uv: [[0, 0], [len, 0], [len, 0.15], [0, 0.15]], dim: [len, 0.15] }); } } }
  // dessus : couvercle, bâche ou filets
  if (!metal && k === K.WOOD) { B.box(cx, y1 - 0.005, cz, w - 2 * t - 0.1, 0.03, 0.2, f); B.box(cx, y1 - 0.005, cz, 0.2, 0.03, d - 2 * t - 0.1, f); }
}

// ---------- carte entière ----------
export function buildArch(S, m, { q = 2, shadows = true, lite = q === 0 } = {}) {
  const L = lookOf(m), st = STYLES[L.style], [W, H] = m.size, hi = q > 0, occ = occlusionMap(m, m.structures ? 2 : 4), paint = low => paintMaterial({ ...L, size: [W, H], occ, low }), mat = paint(lite), B = new Builder(m.structures ? 48 : 32), C0 = new Builder(1e6), lamps = []; B.sh = shadows ? C0 : null;
  const grid = m.grid, wall = (i, j) => i < 0 || j < 0 || i >= m.w || j >= m.h || grid[j][i] === '#' || grid[j][i] === ' ', seed = m.id.length * 31 + m.id.charCodeAt(0), blk = m.structures ? 6 : 3;
  // un bâtiment = un pâté de cases : même couleur et même hauteur sur toutes ses faces
  const bOf = (i, j) => [Math.floor((i + 1) / blk), Math.floor((j + 1 + (Math.floor((i + 1) / blk) % 2)) / blk)], palOf = (a, b) => L.pal[Math.floor(h2(a, b, seed) * L.pal.length)], ctxOf = (a, b) => { const v = h2(a, b, seed + 5); return { b: v, top: st.top(v), hi, lamps, L }; };
  for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const outer = di ? m.w : m.h, len = di ? m.h : m.w, tx = dj, tz = -di; // sens de parcours de la façade
    for (let a = 0; a < outer; a++) { let run = null; const end = () => { if (run) facade(run); run = null; };
      for (let s = 0; s < len; s++) { const t = (di ? tz : tx) > 0 ? s : len - 1 - s, i = di ? a : t, j = di ? t : a; if (wall(i, j) && !wall(i + di, j + dj)) (run ||= []).push([i, j]); else end(); } end(); }
    function facade(C) { const n = C.length, [i0, j0] = C[0], F = new Face(B, (i0 + 0.5 + di * 0.5 - tx * 0.5) * CELL, (j0 + 0.5 + dj * 0.5 - tz * 0.5) * CELL, di, dj);
      for (let s = 0; s < n;) { const id = bOf(...C[s]); let e = s + 1; while (e < n && bOf(...C[e]).join() === id.join()) e++; const p = palOf(...id), c = Object.assign(ctxOf(...id), { n }), u0 = s * CELL, u1 = e * CELL; st.base(F, u0, u1, p, c);
        for (let k = s; k < e; k++) { const [i, j] = C[k]; st.bay(F, k * CELL, k * CELL + CELL, k, p, x => h2(i * 7 + di * 3 + x * 13, j * 5 + dj * 11 + x * 29, seed + x), c); }
        const cv = (q0, sg) => { const [i, j] = C[q0]; return !wall(i + tx * sg, j + tz * sg); }; if (s > 0 || cv(0, -1)) st.corner(F, u0, 1, p, c); if (e < n || cv(n - 1, 1)) st.corner(F, u1, -1, p, c); s = e; } }
  }
  // toits : dalles au niveau des corniches, étages en retrait, coupoles, réservoirs
  if (L.style === 'rampart') for (const b of m.boxes) if (b.kind === 'wall') B.sh?.box((b.min[0] + b.max[0]) / 2, 2, (b.min[2] + b.max[2]) / 2, b.max[0] - b.min[0], 4, b.max[2] - b.min[2], { c: '#ffffff' });
  if (L.style !== 'rampart') for (let j = 0; j < m.h; j++) for (let i = 0; i < m.w; i++) { if (!wall(i, j)) continue; const id = bOf(i, j), p = palOf(...id), c = ctxOf(...id), x = (i + 0.5) * CELL, z = (j + 0.5) * CELL, y = WALL_H + c.top; B.sh?.box(x, y / 2, z, CELL, y, CELL, { c: '#ffffff' }, 0, 'xXzZY'); B.box(x, y - 0.15, z, CELL, 0.3, CELL, { c: L.style === 'station' ? '#f4f9fd' : mixHex(p[0], '#8a7f78', 0.35), k: L.style === 'station' ? K.SNOW : K.PLASTER }, 0, 'xXzZY');
    const deep = wall(i - 1, j) && wall(i + 1, j) && wall(i, j - 1) && wall(i, j + 1), r = h2(i, j, seed + 9), edge = i === 0 || j === 0 || i === m.w - 1 || j === m.h - 1; if (!deep && !edge || r > (edge ? 0.5 : 0.42)) continue;
    const r2 = h2(i, j, seed + 17), hh = 2 + r2 * (L.style === 'city' ? 12 : 3.4), w = 3.2 + r2 * 0.7; B.sh?.box(x, y + hh / 2, z, w, hh, w, { c: '#ffffff' }, 0, 'xXzZY');
    if (L.style === 'city') { B.box(x, y + hh / 2, z, w, hh, w, { c: dim(p[0], 0.9), k: K.TOWER, r: 0.7 }); B.box(x, y + hh + 0.1, z, w + 0.2, 0.2, w + 0.2, { c: p[2], k: K.METAL }); if (r2 > 0.6) B.box(x, y + hh + 1.5, z, 0.08, 3, 0.08, { c: '#c0c4d8', k: K.METAL }); }
    else if (L.style === 'medina') { const q = palOf(id[0] + i, id[1] + j); B.box(x, y + hh / 2, z, w, hh, w, { c: q[0], k: K.PLASTER }); B.box(x, y + hh, z, w + 0.24, 0.22, w + 0.24, { c: q[2] }); for (const ry of [0, 1, 2, 3]) { const a = ry * Math.PI / 2, F = new Face(B, x + Math.sin(a) * w / 2 - Math.cos(a) * w / 2, z + Math.cos(a) * w / 2 + Math.sin(a) * w / 2, Math.sin(a), Math.cos(a)); F.arch(w / 2, y + 0.7, 0.8, Math.min(1.5, hh - 1), 0.02, { c: '#33485c', k: K.GLASS, top: 0.5 }); F.archFrame(w / 2, y + 0.7, 0.8, Math.min(1.5, hh - 1), 0.12, 0.07, { c: q[2] }, 0.5, 6); } if (r2 > 0.55) { const R = w * 0.4, pr = []; for (let k = 0; k <= 8; k++) { const a = k / 8 * Math.PI / 2; pr.push([Math.cos(a) * R * (1 + 0.1 * Math.sin(a * 2)), y + hh + 0.1 + Math.sin(a) * R * 1.12]); } B.lathe(x, z, pr, 16, { c: q[3], k: K.PAINT, r: 0.45 }); B.lathe(x, z, [[0.05, y + hh + R * 1.1], [0.09, y + hh + R * 1.25], [0.01, y + hh + R * 1.65]], 6, { c: '#e0b04a', m: 0.8, r: 0.3 }); } }
    else if (L.style === 'ruin') { for (let k = 0; k < 3; k++) { const s = w * (1 - k * 0.24), h = 0.9 + r2 * 0.5; B.box(x, y + h * (k + 0.5), z, s, h, s, { c: k % 2 ? p[2] : p[0], k: K.STONE }); } if (r2 > 0.5) for (let k = 0; k < 4; k++) B.blob(x + (h2(i, k, 3) - 0.5) * 3, y + 0.5 + h2(j, k, 4) * 2, z + (h2(i + j, k, 5) - 0.5) * 3, 0.9 + h2(k, i, 6) * 0.6, { c: ['#4f8f3a', '#6aa844', '#3f7f3f'][k % 3] }, 0.85, k + i, hi ? 7 : 5); }
    else if (L.style === 'station') { if (r2 < 0.5) { B.box(x, y + 0.9, z, w, 1.8, w * 0.7, { c: p[2], k: K.METAL, r: 0.5 }); B.box(x, y + 1.95, z, w + 0.2, 0.3, w * 0.7 + 0.2, { c: '#f8fcff', k: K.SNOW }); } else { B.lathe(x, z, [[0.9, y], [0.9, y + 2.4], [0.7, y + 2.9], [0.05, y + 3.1]], 14, { c: '#e6edf3', k: K.METAL, r: 0.45 }); B.lathe(x, z, [[0.93, y + 1.2], [0.93, y + 1.6]], 14, { c: p[2], k: K.METAL }); B.box(x + 1.2, y + 2.4, z + 1.2, 0.08, 4.8, 0.08, { c: '#5a6b7c', k: K.METAL }); B.box(x + 1.2, y + 4.8, z + 1.2, 0.2, 0.2, 0.2, { c: '#ff3a2e', e: 3 }); } } }
  // caisses
  let n = 0; for (const b of m.boxes) if (b.vis === undefined && b.kind !== 'wall') { crate(B, b, L, L.style, n++ + seed, hi); B.sh?.box((b.min[0] + b.max[0]) / 2, (b.min[1] + b.max[1]) / 2, (b.min[2] + b.max[2]) / 2, b.max[0] - b.min[0] - 0.04, b.max[1] - b.min[1] - 0.02, b.max[2] - b.min[2] - 0.04, { c: '#ffffff' }); }
  if (hi && !m.structures) { overhead(B, m, L); arenaSurroundings(S, m, L); }
  const parts = B.build(S, mat, { cast: false, receive: true });
  if (shadows) { const sm = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }); for (const o of C0.build(S, sm, { cast: true, receive: false })) { o.userData.noAO = true; o.frustumCulled = false; } }
  // sol
  const G = new Builder(1e6), gy = 0; G.quad([[0, gy, H], [W, gy, H], [W, gy, 0], [0, gy, 0]], [0, 1, 0], { c: L.ground, k: L.floor, r: 0.9, uv: [[0, 0], [W, 0], [W, H], [0, H]] }); const [floor] = G.build(S, mat, { cast: false, receive: true }); floor.renderOrder = 4; // 1.93 : le sol puis le ciel en dernier : on ne calcule plus ce que les murs cachent
  const out = new THREE.Mesh(new THREE.RingGeometry(0.1, 520, 48), new THREE.MeshStandardMaterial({ color: L.out, roughness: 1 })); out.rotation.x = -Math.PI / 2; out.position.set(W / 2, -0.06, H / 2); out.renderOrder = 5; S.add(out);
  const far = farScenery(S, m, L, hi), update = m.structures ? buildSurroundings(S, m, L, hi) : null;
  return { look: L, mat, parts, floor, lamps, far, paint, update };
}

// ---------- reliefs au loin ----------
function farScenery(S, m, L, hi) {
  const [W, H] = m.size, cx = W / 2, cz = H / 2, R0 = Math.hypot(W, H) / 2 + 22, N = hi ? 120 : 64, out = [];
  if (L.far === 'towers') { const B = new Builder(1e6), occ = new THREE.DataTexture(new Uint8Array(4), 1, 1); occ.needsUpdate = true; const mat = paintMaterial({ ...L, size: [1e6, 1e6], occ, dustK: 0 }); for (let r = 0; r < 3; r++) for (let k = 0; k < 26 - r * 2; k++) { const a = (k + h2(k, r, 3) * 0.7) / (26 - r * 2) * Math.PI * 2, d = R0 + 6 + r * 34 + h2(k, r, 4) * 16, h = 20 + h2(k, r, 5) * (34 + r * 22), w = 8 + h2(k, r, 6) * 9; B.box(cx + Math.cos(a) * d, h / 2, cz + Math.sin(a) * d, w, h, w, { c: L.farC[r], k: K.TOWER, r: 0.7 }, a); if (h2(k, r, 7) < 0.5) B.box(cx + Math.cos(a) * d, h + 0.3, cz + Math.sin(a) * d, w * 0.9, 0.5, w * 0.9, { c: ['#ff5fb0', '#52e0ff', '#ffb347'][k % 3], e: 2.2 }, a); } out.push(...B.build(S, mat, { cast: false, receive: false })); return out; }
  const KIND = { mesa: { h: [16, 26, 36], sharp: 0, step: 1 }, peaks: { h: [26, 46, 66], sharp: 1 }, crag: { h: [22, 40, 60], sharp: 1 }, jungle: { h: [15, 24, 36], sharp: 0.2, round: 1 }, hills: { h: [15, 28, 44], sharp: 0, round: 1 } };
  const nz = (a, r, P) => { let v = 0, k = 1, f = 3 + r; for (let o = 0; o < 5; o++) { v += k * (P.sharp > 0.5 ? 1 - Math.abs(Math.sin(a * f + r * 7 + o * 2.3)) * 1.1 : 0.5 + 0.5 * Math.sin(a * f + r * 5 + o * 1.9)); k *= 0.52; f = Math.round(f * 2.1) + 1; } return v / 1.95; };
  for (let r = 0; r < 3; r++) { const far = Array.isArray(L.far) ? L.far[r] : L.far, P = KIND[far] || { h: [12, 20, 30], sharp: 0 }, pos = [], col = [], idx = [], rows = 5, d0 = R0 + r * 38, C = new THREE.Color(L.farC[r]), sn = new THREE.Color('#fbfdff'), dk = C.clone().multiplyScalar(0.7);
    for (let i = 0; i <= N; i++) { const a = i / N * Math.PI * 2; let h = nz(a, r, P); if (P.step) h = h > 0.52 ? 0.75 + (h - 0.52) * 0.35 : h * 0.75; h = P.h[r] * (0.25 + 0.85 * h); for (let k = 0; k <= rows; k++) { const t = k / rows, prof = P.step ? Math.min(1, t * 1.5) : Math.pow(t, P.round ? 0.62 : 1), jit = (h2(i % N, k, r) - 0.5) * (P.sharp > 0.5 ? 9 : 5) * (k && k < rows ? 1 : 0.3), d = d0 + t * (P.step ? 12 : 26) + jit; pos.push(cx + Math.cos(a) * d, h * prof - 1.5, cz + Math.sin(a) * d); const y = h * prof, c = far === 'peaks' ? C.clone().lerp(sn, Math.max(0, Math.min(1, (y / P.h[r] - 0.28 + (h2(i, k, 9) - 0.5) * 0.3) * 3.2))) : dk.clone().lerp(C, 0.3 + 0.7 * t).multiplyScalar(P.step && k % 2 ? 0.92 : 1).multiplyScalar(0.94 + h2(i, k, 2) * 0.12); col.push(c.r, c.g, c.b); } }
    for (let i = 0; i < N; i++) for (let k = 0; k < rows; k++) { const a = i * (rows + 1) + k, b = a + rows + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
    let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); if (!P.round) g = g.toNonIndexed(); g.computeVertexNormals(); const M = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide })); M.matrixAutoUpdate = false; S.add(M); out.push(M); }
  return out;
}

// ---------- ciel peint : dégradé, lueur du soleil, nuages à bords nets et ombre colorée ----------
export function buildSky(S, m, sunDir, q = 2) {
  const L = lookOf(m), W = q > 0 ? 1024 : 512, H = W / 4, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d'), im = g.createImageData(W, H), d = im.data, C = h => { const c = parseInt(h.slice(1), 16); return [c >> 16 & 255, c >> 8 & 255, c & 255]; }, Z = C(L.zen), M = C(L.mid), O = C(L.hor), CL = C(L.cloud[0]), CS = C(L.cloud[1]), SU = C(L.sun), night = m.theme.night;
  const P = new Uint8Array(512), sd = m.id.charCodeAt(0) + m.id.length * 7; { const a = Array.from({ length: 256 }, (_, i) => i); let s = 77 + sd * 131; for (let i = 255; i > 0; i--) { s = (s * 16807) % 2147483647; const j = s % (i + 1); [a[i], a[j]] = [a[j], a[i]]; } for (let i = 0; i < 512; i++) P[i] = a[i & 255]; }
  const vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, h = y - j, u = f * f * (3 - 2 * f), v = h * h * (3 - 2 * h), a = P[P[i & 255] + (j & 255)], b = P[P[i + 1 & 255] + (j & 255)], c = P[P[i & 255] + (j + 1 & 255)], e = P[P[i + 1 & 255] + (j + 1 & 255)]; return (a + (b - a) * u + (c - a) * v + (a - b - c + e) * u * v) / 255; };
  const fb = (x, y) => vn(x, y) * 0.52 + vn(x * 2.1 + 7, y * 2.1) * 0.26 + vn(x * 4.3, y * 4.3 + 3) * 0.14 + vn(x * 8.7 + 1, y * 8.7) * 0.08, ss = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  for (let y = 0; y < H; y++) { const el = (1 - (y + 0.5) / H) * Math.PI / 2, sy = Math.sin(el), cy = Math.cos(el); for (let x = 0; x < W; x++) { const a = x / W * Math.PI * 2, dx = Math.cos(a) * cy, dz = Math.sin(a) * cy; const t = Math.pow(sy, 0.62), h = ss(0, 0.42, t), z = ss(0.3, 1, t), sun = Math.max(0, dx * sunDir.x + sy * sunDir.y + dz * sunDir.z); const i = (y * W + x) * 4; let r = [0, 1, 2].map(k => { let v = O[k] + (M[k] - O[k]) * h; v += (Z[k] - v) * z; return v; });
      const gl = Math.pow(sun, 6) * 0.35 + Math.pow(sun, 60) * 0.6; if (!night) r = r.map((v, k) => v + (SU[k] - v) * Math.min(1, gl)); else r = r.map((v, k) => v + (150 + k * 20) * Math.pow(sun, 40) * 0.35);
      const px = dx / (sy + 0.22) * 1.5 + sd, pz = dz / (sy + 0.22) * 1.5, n = fb(px, pz), w = vn(px * 0.45 + 9, pz * 0.45) * 0.16, den = ss(L.cover + 0.05 - w, L.cover + 0.14 - w, n) * ss(0.02, 0.16, sy); if (den > 0) { const lit = Math.max(0, Math.min(1, 0.5 + (n - fb(px + sunDir.x * 0.22, pz + sunDir.z * 0.22)) * 5.5)), l = Math.round(lit * 5) / 5 * 0.6 + lit * 0.4; r = r.map((v, k) => v + (CS[k] + (CL[k] - CS[k]) * l - v) * den * (night ? 0.55 : 0.92)); }
      d[i] = r[0]; d[i + 1] = r[1]; d[i + 2] = r[2]; d[i + 3] = 255; } }
  g.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 4; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter;
  const N = 48, R = 340, pos = [], uv = [], idx = []; for (let j = 0; j <= 12; j++) { const el = j === 0 ? -0.35 : (j - 1) / 11 * Math.PI / 2; for (let i = 0; i <= N; i++) { const a = i / N * Math.PI * 2; pos.push(Math.cos(a) * Math.cos(el) * R, Math.sin(el) * R, Math.sin(a) * Math.cos(el) * R); uv.push(i / N, j === 0 ? 0.002 : Math.max(0.002, (j - 1) / 11)); } } for (let j = 0; j < 12; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i, b = a + N + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); const dome = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: t, side: THREE.DoubleSide, fog: false, depthWrite: false })); dome.frustumCulled = false; dome.renderOrder = 6; dome.material.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\ngl_Position.z = gl_Position.w * 0.999999;'); }; // au fond de l'image, derrière tout
  dome.userData.noAO = true; dome.onBeforeRender = (_r, _s, cam) => { dome.position.setFromMatrixPosition(cam.matrixWorld); dome.updateMatrixWorld(); }; S.add(dome); return { dome, tex: t };
}
