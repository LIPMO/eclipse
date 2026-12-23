// 1.94 : nouvelles cartes, grenades, pièges, délai compensé et émotes
import { readFileSync } from 'fs';
import { parseMap, MAP_ORDER, LARGE_MAPS, SMALL_MAPS, BR_MAPS, MAP_INFO, mapsForMode, CELL } from '../shared/maps.js';
import { throwState, flyNade, withBoxes, THROW } from '../shared/physics.js';
import { FINISHERS } from '../shared/data.js';
import { Match } from '../server/match.js';
let ok = 0, ko = 0; const t = (c, n, d = '') => { c ? ok++ : ko++; console.log(`${c ? '✓' : '✗'} ${n}${d && !c ? ' — ' + d : ''}`); };
const mk = (mapId, mode = 'ffa') => { const m = new Match({ id: 'r', name: 't', mode, mapId, target: 25, difficulty: 'easy', opts: {}, members: new Map() }, { send() {}, sendRaw() {}, onEvent() {}, anticheat: () => ({ on: true, strikes: 5 }) }); m.phase = 'live'; m.phaseEnd = 1e9; return m; };
// ---------- cartes ----------
{ const bad = [], bal = []; for (const id of [...MAP_ORDER, ...BR_MAPS]) { const m = parseMap(id), cells = c => { const o = []; m.grid.forEach((r, j) => [...r].forEach((x, i) => x === c && o.push([i, j]))); return o; };
    const bfs = st => { const D = new Map(st.map(c => [c.join(), 0])), q = [...st]; for (let n = 0; n < q.length; n++) { const [i, j] = q[n], d = D.get(i + ',' + j); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = (i + a) + ',' + (j + b); if (D.has(k) || !m.walkable(i + a, j + b) || !m.passable(i, j, i + a, j + b)) continue; D.set(k, d + 1); q.push([i + a, j + b]); } } return D; };
    const T = cells('T'), D = cells('D'), dt = bfs(T.length ? T : [m.floor[0].slice(0, 2)]), un = m.floor.filter(f => m.walkable(f[0], f[1]) && !dt.has(f[0] + ',' + f[1])).length; if (un) bad.push(`${id} : ${un} cases isolées`);
    if (LARGE_MAPS.includes(id)) { const dd = bfs(D), mn = (M, c) => Math.min(...cells(c).map(x => M.get(x.join()) ?? 999)); for (const s of 'AB') if (mn(dt, s) > 30 || mn(dd, s) > 30) bal.push(`${id} ${s}`); if (T.length < 10 || D.length < 10) bal.push(id + ' départs'); }
    if (SMALL_MAPS.includes(id) && (!T.length || !D.length)) bal.push(id + ' départs'); if (BR_MAPS.includes(id) && m.chests.length < 40) bal.push(id + ' coffres'); }
  t(!bad.length, 'Toutes les cases de toutes les cartes sont reliées', bad.join(' ; ')); t(!bal.length, 'Zones de pose, départs et coffres corrects', bal.join(' ; ')); }
t(['azur', 'braise'].every(i => mapsForMode('assault').includes(i)) && mapsForMode('duel').includes('patio') && mapsForMode('br4').includes('hauteneige'), 'Nouvelles cartes proposées dans les bons modes');
{ const en = JSON.parse(readFileSync(new URL('../public/i18n/en.json', import.meta.url))).strings, no = ['azur', 'braise', 'patio', 'hauteneige'].filter(i => !en[MAP_INFO[i].subtitle]); t(!no.length, 'Nouvelles cartes traduites en anglais', no.join()); }
// ---------- grenades : même vol chez le joueur et sur le serveur, jamais dans un mur ----------
{ let inside = 0, never = 0, n = 0; for (const id of ['dune', 'azur', 'braise', 'patio', 'hauteneige']) { const m = parseMap(id), B = withBoxes(m.boxes, []); for (let k = 0; k < 60; k++) { const f = m.floor[(k * 37) % m.floor.length], a = k * 0.7, kind = Object.keys(THROW)[k % 5], g = throwState([(f[0] + 0.5) * CELL, 1.6, (f[1] + 0.5) * CELL], [Math.sin(a), 0.2, Math.cos(a)], kind); let land = false; for (let s = 0; s < 400 && !land; s++) land = flyNade(g, 1 / 40, B) === 'land' || g.stopped; n++; const p = g.p || g.pos; if (!p.every(Number.isFinite)) inside++; else if (m.boxes.some(b => [0, 1, 2].every(x => p[x] > b.min[x] + 0.05 && p[x] < b.max[x] - 0.05))) inside++; if (!land) never++; } }
  t(!inside, 'Aucune grenade ne finit dans un mur', `${inside}/${n}`); t(!never, 'Toutes les grenades de zone finissent par se poser', `${never}/${n}`); }
// ---------- une partie avec des bots tourne sur chaque nouvelle carte ----------
for (const [id, mode] of [['azur', 'assault'], ['braise', 'assault'], ['patio', 'ffa'], ['hauteneige', 'ffa']]) { let err = ''; try { const m = mk(id, mode); for (let b = 0; b < 6; b++) m.addPlayer({ id: 'b' + b, name: 'b' + b, team: b % 2 ? 'alpha' : 'bravo', agent: 'ignis', skins: {}, bot: true }); const M = m.map.size; for (let k = 0; k < 400; k++) m.tick?.(1 / 20); for (const p of m.players.values()) if (!p.pos.every(Number.isFinite) || p.pos[0] < 0 || p.pos[2] < 0 || p.pos[0] > M[0] || p.pos[2] > M[1]) err = 'joueur hors de la carte'; } catch (e) { err = e.message; } t(!err, `Partie de 20 s avec des bots sur ${MAP_INFO[id].name}`, err); }
// ---------- délai compensé : on touche l'ennemi là où on le voyait, mais jamais plus de 0,35 s en arrière ----------
{ const m = mk('igloo'), a = m.addPlayer({ id: 'a', name: 'a', team: 'alpha', agent: 'ignis', skins: {} }), f = m.map.floor[20]; a.ping = 60; m.time ??= 0; const now = m.now ?? 0; let bad = '';
  const s0 = m.seenTime(a, undefined); if (s0) bad = 'sans heure envoyée, aucun retour en arrière attendu'; const q = m.addPlayer({ id: 'q', name: 'q', team: 'bravo', agent: 'ignis', skins: {} }); q.pos = [f[0] * 4 + 2, 0, f[1] * 4 + 2]; q.trk = []; const r = m.rewind(q, 1); const pos = Array.isArray(r[0]) ? r[0] : r; if (Math.hypot(pos[0] - q.pos[0], pos[2] - q.pos[2]) > 0.01) bad = 'sans historique, la position actuelle doit servir';
  t(!bad, 'Délai compensé : valeurs sûres sans historique', bad);
  m.time = 10; q.trk = [[9.8, [0, 0, 0], false], [9.9, [1, 0, 0], false], [10, [2, 0, 0], false]]; q.pos = [2, 0, 0]; const h = m.rewind(q, 9.85)[0][0], old = m.seenTime(a, 1000), fut = m.seenTime(a, 99000);
  t(Math.abs(h - 0.5) < 0.01 && old >= 10 - 0.351 && old >= 10 - 0.251 && fut === 0, 'Délai compensé : bonne position, limité par le ping', `${h} ${old} ${fut}`); }
// ---------- émotes : 90, uniques, valeurs finies, mains et pieds atteignables, jamais sous le sol ----------
{ const src = readFileSync(new URL('../public/js/emotes.js', import.meta.url), 'utf8').replace(/^import .*$/m, 'const emotePose = () => {};'), E = await import('data:text/javascript;base64,' + Buffer.from(src).toString('base64')), bad = [];
  const props = readFileSync(new URL('../public/js/agents3d.js', import.meta.url), 'utf8');
  for (const [n, f] of E.EMO) for (let k = 0; k < 200; k++) { const e = f(k * 0.06), all = [...(e.l || []), ...(e.r || []), ...(e.hip || []), ...(e.up || []), ...(e.head || []), ...(e.fl || []), ...(e.fr || []), e.y || 0, e.ry || 0]; if (!all.every(Number.isFinite)) { bad.push(n + ' : valeur invalide'); break; }
      if ((e.y || 0) < -0.05 || (e.fl && e.fl[1] < -0.06) || (e.fr && e.fr[1] < -0.06)) { bad.push(n + ' : sous le sol'); break; } if ((e.hip?.[1] || 0) > 0.8) { bad.push(n + ' : bassin trop bas'); break; }
      const miss = (e.prop || []).find(p => !new RegExp(`\\n  ${p[0]}: \\(\\)`).test(props)); if (miss) { bad.push(n + ' : accessoire ' + miss[0]); break; } }
  t(E.EMO.length === 90 && new Set(E.ANIMS).size === 90, 'Les 90 émotes existent, sans doublon', String(E.EMO.length)); t(!bad.length, 'Toutes les émotes bougent sans défaut', bad.join(' ; '));
  const used = Object.values(FINISHERS).map(f => f.emote ?? f.anim).filter(x => typeof x === 'string' && /\p{Extended_Pictographic}/u.test(x)), lost = used.filter(x => !E.ANIMS.includes(x)); t(!lost.length, 'Les émotes des finishers existent toujours', lost.join()); }
console.log(`\n${ok} réussis, ${ko} échoués`); process.exit(ko ? 1 : 0);
