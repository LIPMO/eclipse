// 1.92 : les intérieurs doivent rester logiques. Vérifie chaque modèle de bâtiment, dans les quatre orientations.
import { Match } from '../server/match.js';
import { collideMove, overlaps } from '../shared/physics.js';
import { MOVE, PLAYER } from '../shared/data.js';
import { BUILDINGS, placeBuilding, parseMap, BR_MAPS, PROP_SIZE } from '../shared/maps.js';
let ok = 0, ko = 0; const t = (c, n, d = '') => { c ? ok++ : ko++; console.log(`${c ? '✔' : '✘'} ${n}${d ? ' — ' + d : ''}`); };
const hit = (a, b, m = 0) => a.min[0] < b.max[0] - m && a.max[0] > b.min[0] + m && a.min[2] < b.max[2] - m && a.max[2] > b.min[2] + m;
const F = [[0, 1], [-1, 0], [0, -1], [1, 0]], bad = { moved: [], lost: [], win: [], face: [], wall: [], chest: [], need: [] };
const foot = p => { const w = p.rot % 2 ? p.d : p.w, d = p.rot % 2 ? p.w : p.d; return { min: [p.x - w / 2, p.y, p.z - d / 2], max: [p.x + w / 2, p.y + p.h, p.z + d / 2] }; };
const BACK = new Set(['sofa', 'wardrobe', 'fridge', 'tv', 'shelf', 'kbase', 'kupper', 'ksink', 'stove', 'washbasin', 'toilet', 'washer', 'dresser', 'fireplace', 'workbench', 'drinks', 'bar', 'desk', 'nightstand']); // l'avant doit être dégagé
for (const k of Object.keys(BUILDINGS)) for (let r = 0; r < 4; r++) {
  const T = BUILDINGS[k], b = placeBuilding(k, 5, 5, r, 3), low = b.walls.filter(w => w.kind === 'hwall' && w.min[1] < 0.5), n = `${k}/${r}`;
  for (const p of b.props) if (p.moved) bad.moved.push(`${n} ${p.type} ${p.moved.toFixed(2)} m`);
  if (b.props.length !== T.furn.length) bad.lost.push(`${n} ${T.furn.length - b.props.length}`);
  for (const p of b.props) { const f = foot(p); if (p.box && low.some(w => hit(f, w, 0.02))) bad.wall.push(`${n} ${p.type}`);
    if (p.box && p.h > 1.05) for (const w of b.wins) if (w.y < 2.4) { const z = { min: w.vert ? [w.x - 1, 0, w.z - 0.8] : [w.x - 0.8, 0, w.z - 1], max: w.vert ? [w.x + 1, 0, w.z + 0.8] : [w.x + 0.8, 0, w.z + 1] }; if (hit(f, z, 0.02)) bad.win.push(`${n} ${p.type}`); }
    if (BACK.has(p.type)) { const [dx, dz] = F[p.rot], q = [p.x + dx * (p.d / 2 + 0.3), p.z + dz * (p.d / 2 + 0.3)]; if (low.some(w => q[0] > w.min[0] && q[0] < w.max[0] && q[1] > w.min[2] && q[1] < w.max[2]) || b.props.some(o => o !== p && o.box && o.type !== 'coffeetable' && o.type !== 'nightstand' && q[0] > o.box.min[0] && q[0] < o.box.max[0] && q[1] > o.box.min[2] && q[1] < o.box.max[2])) bad.face.push(`${n} ${p.type}`); } }
  for (const [x, z, cr] of b.chests) { const w = cr % 2 ? 0.35 : 0.55, d = cr % 2 ? 0.55 : 0.35, f = { min: [x - w, 0, z - d], max: [x + w, 1, z + d] }; if (low.some(q => hit(f, q)) || b.props.some(p => p.box && hit(f, p.box, 0.01))) bad.chest.push(`${n} ${x - 20},${z - 20}`); }
  if (['maison', 'villa', 'bungalow', 'immeuble'].includes(k)) { const flats = k === 'immeuble' ? 2 : 1, c = q => b.props.filter(p => p.type === q).length; for (const q of ['bed', 'toilet', 'washbasin', 'bathtub', 'fridge', 'stove', 'ksink', 'sofa', 'tv', 'wardrobe']) if (c(q) < flats) bad.need.push(`${n} ${q}`);
    for (const s of b.props.filter(p => p.type === 'sofa')) { const [dx, dz] = F[s.rot]; if (!b.props.some(v => v.type === 'tv' && (v.x - s.x) * dx + (v.z - s.z) * dz > 1.5 && Math.abs((v.x - s.x) * dz) + Math.abs((v.z - s.z) * dx) < 0.8 && (v.rot + 2) % 4 === s.rot)) bad.need.push(`${n} canapé sans télé en face`); } }
}
const say = a => [...new Set(a)].slice(0, 12).join(', ');
t(!bad.moved.length && !bad.lost.length, 'Chaque meuble reste à la place prévue', say([...bad.moved, ...bad.lost]));
t(!bad.wall.length, 'Aucun meuble dans un mur', say(bad.wall));
t(!bad.win.length, 'Aucun meuble haut devant une fenêtre', say(bad.win));
t(!bad.face.length, 'Aucun meuble tourné vers un mur ou collé à un autre', say(bad.face));
t(!bad.chest.length, 'Coffres hors des meubles et des murs', say(bad.chest));
t(!bad.need.length, 'Chaque logement a chambre, salle de bain, cuisine et salon', say(bad.need));
{ let n = 0; const ko2 = []; for (const id of BR_MAPS) { const m = parseMap(id); for (const b of m.structures.buildings) { // toutes les cases atteignables à pied depuis l'extérieur
    const i0 = Math.round(b.floor.x0 / 4), j0 = Math.round(b.floor.z0 / 4), i1 = Math.round(b.floor.x1 / 4), j1 = Math.round(b.floor.z1 / 4), seen = new Set(), st = []; const inn = (i, j) => i >= i0 && i < i1 && j >= j0 && j < j1;
    for (let i = i0; i < i1; i++) for (let j = j0; j < j1; j++) for (const [a, c] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!inn(i + a, j + c) && m.passable(i, j, i + a, j + c) && m.walkable(i + a, j + c)) { seen.add(i + ',' + j); st.push([i, j]); }
    while (st.length) { const [i, j] = st.pop(); for (const [a, c] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = i + a, y = j + c, q = x + ',' + y; if (inn(x, y) && !seen.has(q) && m.passable(i, j, x, y)) { seen.add(q); st.push([x, y]); } } }
    n++; if (seen.size < (i1 - i0) * (j1 - j0)) ko2.push(`${id} ${b.k} ${seen.size}/${(i1 - i0) * (j1 - j0)}`); } } t(!ko2.length, 'Toutes les pièces sont accessibles', ko2.length ? say(ko2) : `${n} bâtiments`); }
{ const ko3 = []; for (const id of BR_MAPS) { const m = parseMap(id); for (const [i, j] of m.floor) { const x = i * 4 + 2, z = j * 4 + 2; if (m.boxes.some(b => b.min[1] < 1.7 && b.max[1] > 0.4 && x + 0.4 > b.min[0] && x - 0.4 < b.max[0] && z + 0.4 > b.min[2] && z - 0.4 < b.max[2])) ko3.push(`${id} ${i},${j}`); } }
  t(!ko3.length, 'On ne peut pas arriver dans un objet', say(ko3)); }
{ // passer par une fenêtre ouverte (saut accroupi, vraies collisions du joueur) : possible, et accepté par le contrôle anti-triche
  let tried = 0, through = 0, strikes = 0;
  for (const id of ['valfleuri', 'ville']) { const m = new Match({ id: 'r', name: 't', mode: 'ffa', mapId: id, target: 25, difficulty: 'easy', opts: {}, members: new Map() }, { send() {}, sendRaw() {}, onEvent() {}, anticheat: () => ({ on: true, strikes: 5 }) }); m.phase = 'live'; m.phaseEnd = 1e9;
    const p = m.addPlayer({ id: 'h', name: 'h', team: 'alpha', agent: 'ignis', skins: {} }); p.alive = true; p.tpGrace = 0; const B = m.allBoxes();
    for (const b of m.map.structures.buildings.slice(0, 40)) for (const w of b.wins.filter(w => w.open)) { const f = b.floor, cx = (f.x0 + f.x1) / 2, cz = (f.z0 + f.z1) / 2, s = w.vert ? Math.sign(w.x - cx) : Math.sign(w.z - cz), pos = w.vert ? [w.x + s * 2.2, 0, w.z] : [w.x, 0, w.z + s * 2.2], end = w.vert ? [w.x - s * 1.2, 0, w.z] : [w.x, 0, w.z - s * 1.2];
      if (B.some(q => overlaps(pos, PLAYER.hw, PLAYER.h, q) || (overlaps([end[0], 1, end[2]], PLAYER.hw, 1, q)))) continue; tried++; p.pos = pos.slice(); p.lastValid = { pos: pos.slice(), t: m.time }; p.moveBudget = undefined; p.moveBudgetT = undefined; p.cheatStrikes = 0; const vel = [0, 0, 0]; let g = true, ok1 = false;
      for (let k = 0; k < 150 && !ok1; k++) { const sp = k < 60 ? MOVE.run * 0.6 : MOVE.run * 0.5; vel[w.vert ? 0 : 2] = -s * sp; vel[w.vert ? 2 : 0] = 0; if (g && pos[1] < 0.5 && k > 6) vel[1] = MOVE.jump; vel[1] -= MOVE.gravity / 60; g = collideMove(pos, vel, 1 / 60, B, PLAYER.hw, PLAYER.hCrouch); m.time += 1 / 60; if (k % 2) m.handleInput(p, { p: pos.slice(), y: 0, pt: 0, c: 1, s: p.slot }); ok1 = (w.vert ? w.x - pos[0] : w.z - pos[2]) * s > 0.5; }
      if (ok1) through++; strikes += p.cheatStrikes || 0; } }
  t(tried > 60 && through > tried * 0.9 && !strikes, 'On peut entrer par les fenêtres, sans alerte anti-triche', `${through}/${tried} fenêtres, ${strikes} alertes`); }
console.log(`\nintérieurs : ${ok} réussis, ${ko} échoués`); process.exit(ko ? 1 : 0);
