// Tests d'attaque de l'anti-triche (1.88), lancés par « npm test ».
// On pilote directement le moteur de partie du serveur (sans réseau ni bots) et on lui envoie des entrées impossibles :
// chaque attaque doit être refusée, et un joueur honnête (course, lag, parachute, bonus de vitesse, tirs irréguliers)
// ne doit jamais être pénalisé.
// AC_MATCH=chemin/vers/match.js permet de lancer les mêmes attaques contre une autre version du moteur.
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { WEAPONS, MOVE, BR } from '../shared/data.js';
import { raycastBoxes, overlaps, groundHeight } from '../shared/physics.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { Match } = await import(pathToFileURL(process.env.AC_MATCH ? path.resolve(process.env.AC_MATCH) : path.join(ROOT, 'server/match.js')).href);

let ok = 0, ko = 0;
const t = (c, l, x = '') => { c ? ok++ : ko++; console.log((c ? '✔ ' : '✘ ') + l + (x ? ' — ' + x : '')); };
const events = [];

function newMatch(mapId) {
  const room = { id: 'r', name: 'test', mode: 'ffa', mapId, target: 25, difficulty: 'easy', opts: {}, members: new Map() };
  const io = { send() {}, sendRaw() {}, onEvent: (type, d) => events.push({ type, ...d }), anticheat: () => ({ on: true, strikes: 5 }) };
  const m = new Match(room, io);
  m.phase = 'live'; m.phaseEnd = 1e9; // partie en cours, sans limite de temps pendant le test
  return m;
}
function human(m, id) {
  const p = m.addPlayer({ id, name: id, team: 'alpha', agent: 'ignis', skins: {} });
  p.alive = true; p.tpGrace = 0; p.protEnd = 0;
  return p;
}
// place le joueur directement (comme s'il y était arrivé normalement)
function placeAt(m, p, pos) { p.pos = pos.slice(); p.lastValid = { pos: pos.slice(), t: m.time }; p.tpGrace = 0; p.moveBudget = undefined; p.moveBudgetT = undefined; }
const same = (a, b) => Math.abs(a[0] - b[0]) < 1e-6 && Math.abs(a[1] - b[1]) < 1e-6 && Math.abs(a[2] - b[2]) < 1e-6;
const input = (m, p, pos) => { m.handleInput(p, { p: pos.map(v => Math.round(v * 100) / 100), y: 0, pt: 0, c: 0, s: p.slot }); return same(p.pos, pos.map(v => Math.round(v * 100) / 100)); };

// une direction dégagée sur len mètres depuis pos (aux deux hauteurs du joueur)
function clearDir(m, pos, len) {
  const [mw, mh] = m.map.size;
  for (let k = 0; k < 16; k++) {
    const a = k * Math.PI / 8, d = [Math.sin(a), 0, Math.cos(a)];
    const e = [pos[0] + d[0] * len, pos[1], pos[2] + d[2] * len];
    if (e[0] < 1 || e[2] < 1 || e[0] > mw - 1 || e[2] > mh - 1) continue;
    if ([0.4, 1, 1.7].every(h => raycastBoxes([pos[0], pos[1] + h, pos[2]], d, len + 0.5, m.allBoxes()).t >= len + 0.5)) return d;
  }
  return null;
}
// un mur haut posé au sol, avec une place libre de chaque côté : départ et arrivée de part et d'autre
function findWall(m, maxThick) {
  const boxes = m.allBoxes(), [mw, mh] = m.map.size;
  for (const b of m.map.boxes) {
    if (b.max[1] - b.min[1] < 2.5 || b.min[1] > 0.1) continue;
    for (const ax of [0, 2]) {
      const ot = 2 - ax, thick = b.max[ax] - b.min[ax];
      if (thick > maxThick || b.max[ot] - b.min[ot] < 2) continue;
      const y = b.min[1], mid = (b.min[ot] + b.max[ot]) / 2;
      const s = [0, y, 0], e = [0, y, 0];
      s[ax] = b.min[ax] - 0.6; e[ax] = b.max[ax] + 0.6; s[ot] = e[ot] = mid;
      if ([s, e].some(q => q[0] < 1 || q[2] < 1 || q[0] > mw - 1 || q[2] > mh - 1)) continue;
      if ([s, e].some(q => boxes.some(o => overlaps(q, 0.4, 1.8, o)) || Math.abs(groundHeight(q[0], q[2], y + 0.5, boxes) - y) > 0.05)) continue;
      const len = Math.hypot(e[0] - s[0], e[2] - s[2]), dir = [(e[0] - s[0]) / len, 0, (e[2] - s[2]) / len];
      if (raycastBoxes([s[0], y + 1, s[2]], dir, len, boxes).box !== b) continue;
      const side = s.slice(); side[ot] += 0.3; // petit pas le long du mur (contrôle)
      if (boxes.some(o => overlaps(side, 0.4, 1.8, o))) continue;
      return { s, e, side, thick };
    }
  }
  return null;
}

try {
  // ---------- déplacements ----------
  const m = newMatch('dune'), p = human(m, 'honnete');
  const start = p.pos.slice(), dir = clearDir(m, start, 2.4);
  t(!!dir, 'Préparation : une direction dégagée près du point d\'apparition', JSON.stringify(start));
  const at = k => [start[0] + dir[0] * k, start[1], start[2] + dir[2] * k];
  // aller-retour sur 2 m à la vitesse de course, 30 messages par seconde (comme le vrai client)
  const step = MOVE.run / 30;
  let x = 0, sgn = 1, refused = 0;
  placeAt(m, p, at(0));
  for (let i = 0; i < 90; i++) { m.time += 1 / 30; x += sgn * step; if (x > 2 || x < 0) { sgn = -sgn; x += 2 * sgn * step; } if (!input(m, p, at(x))) refused++; }
  t(refused === 0 && !p.cheatStrikes, 'Joueur honnête : 3 s de course, aucun refus', `refus ${refused}, alertes ${p.cheatStrikes || 0}`);
  // lag de 1,5 s : le client a continué de courir, ses 45 messages arrivent d'un coup
  m.time += 1.5;
  for (let i = 0; i < 45; i++) { x += sgn * step; if (x > 2 || x < 0) { sgn = -sgn; x += 2 * sgn * step; } if (!input(m, p, at(x))) refused++; }
  t(refused === 0 && !p.cheatStrikes, 'Joueur honnête : lag de 1,5 s puis rafale de messages, aucun refus', `refus ${refused}, alertes ${p.cheatStrikes || 0}`);
  // bonus de vitesse d'une capacité (élan ×1,35) pendant 3 s
  p.speedMul = 1.35;
  const fast = MOVE.run * 1.35 / 30;
  for (let i = 0; i < 90; i++) { m.time += 1 / 30; x += sgn * fast; if (x > 2 || x < 0) { sgn = -sgn; x += 2 * sgn * fast; } if (!input(m, p, at(x))) refused++; }
  p.speedMul = 1;
  t(refused === 0 && !p.cheatStrikes, 'Joueur honnête : bonus de vitesse ×1,35, aucun refus', `refus ${refused}, alertes ${p.cheatStrikes || 0}`);

  // ATTAQUE 1 : vitesse — 90 messages par seconde de 1,5 m chacun (135 m/s)
  const c = human(m, 'vitesse'); placeAt(m, c, at(0));
  let moved = 0; // distance réellement parcourue (un renvoi en arrière n'en fait pas partie)
  for (let i = 0; i < 60; i++) { m.time += 1 / 90; const prev = c.pos.slice(); if (input(m, c, at(i % 2 ? 1.5 : 0))) moved += Math.hypot(c.pos[0] - prev[0], c.pos[2] - prev[2]); }
  const maxMoved = (MOVE.run * 1.3 + 0.5) * (2 + 60 / 90) + 1.5; // réserve pleine + remplissage pendant l'attaque
  t(moved <= maxMoved && c.cheatStrikes >= 5, 'Attaque vitesse (135 m/s en multipliant les messages) : bloquée', `${moved.toFixed(0)} m parcourus au lieu de 90 m en 0,67 s (au plus ${maxMoved.toFixed(0)} m permis), ${c.cheatStrikes || 0} alertes`);
  t(events.some(e => e.type === 'cheat' && e.name === 'vitesse' && /vitesse/.test(e.reason)), 'Attaque vitesse : alerte envoyée à l\'équipe', events.find(e => e.name === 'vitesse')?.reason || '');

  // ATTAQUE 2 : téléportation de 25 m d'un coup
  const tp = human(m, 'teleport'); placeAt(m, tp, at(0)); m.time += 0.05;
  const far = [start[0] + (start[0] < m.map.size[0] / 2 ? 25 : -25), start[1], start[2]]; // vers le centre : toujours 25 m
  t(!input(m, tp, far) && tp.cheatStrikes === 1, 'Attaque téléportation (25 m) : refusée et renvoyé en arrière');

  // ATTAQUE 3 : vol
  const fl = human(m, 'vol'); placeAt(m, fl, at(0)); m.time += 0.05;
  t(!input(m, fl, [start[0], 20, start[2]]) && fl.cheatStrikes === 1, 'Attaque vol (20 m d\'altitude) : refusée');

  // ATTAQUE 4 : traverser un mur (mur épais d'arène, puis mur fin de maison en Battle Royale)
  for (const [mapId, maxThick, label] of [['dune', 8, 'mur d\'arène'], ['ville', 0.6, 'mur de maison']]) {
    const mm = newMatch(mapId), w = findWall(mm, maxThick);
    if (!w) { t(false, `Préparation : un ${label} sur ${mapId}`); continue; }
    const q = human(mm, 'murs');
    placeAt(mm, q, w.s); mm.time += 0.4;
    const passed = input(mm, q, w.e);
    t(!passed && same(q.pos, w.s) && q.cheatStrikes === 1, `Attaque traversée d'un ${label} (${w.thick.toFixed(2)} m d'épaisseur) : refusée`, passed ? 'le joueur est passé de l\'autre côté' : '');
    placeAt(mm, q, w.s); q.cheatStrikes = 0; mm.time += 0.4;
    t(input(mm, q, w.side) && !q.cheatStrikes, `Joueur honnête : pas le long du ${label}, accepté`);
  }

  // parachute en Battle Royale : 8 s de glisse à la vitesse maximale de la voile
  const pm = newMatch('dune'), pc = human(pm, 'parachute');
  const ps = pc.pos.slice(), pd = clearDir(pm, ps, 2.4);
  placeAt(pm, pc, ps); pc.chuteEnd = pm.time + 60;
  let px = 0, psg = 1, pref = 0; const pstep = BR.drop.speed / 30;
  for (let i = 0; i < 240; i++) { pm.time += 1 / 30; px += psg * pstep; if (px > 2 || px < 0) { psg = -psg; px += 2 * psg * pstep; } if (!input(pm, pc, [ps[0] + pd[0] * px, ps[1] + 3, ps[2] + pd[2] * px])) pref++; }
  t(pref === 0 && !pc.cheatStrikes, 'Joueur honnête : 8 s de parachute à pleine vitesse, aucun refus', `refus ${pref}`);

  // ---------- tirs ----------
  const fm = newMatch('dune'), sh = human(fm, 'tireur');
  const shoot = (gap) => { fm.time += gap; const w = sh.weapons[sh.slot]; w.mag = 99; sh.reloadEnd = 0; const n = sh.shots; fm.handleShoot(sh, { d: [[0, 0, -1]] }); return sh.shots > n; };
  const wd = WEAPONS[sh.weapons[sh.slot].id], iv = 1 / wd.rate;
  let okShots = 0;
  for (let i = 0; i < 40; i++) if (shoot(iv)) okShots++;
  t(okShots === 40, `Joueur honnête : tirs à la cadence exacte (${sh.weapons[sh.slot].id}), tous acceptés`, `${okShots}/40`);
  fm.time += 5; okShots = 0;
  for (let i = 0; i < 40; i++) if (shoot(iv * (i % 2 ? 1.25 : 0.75))) okShots++;
  t(okShots === 40, 'Joueur honnête : tirs irréguliers (gigue réseau ±25 %), tous acceptés', `${okShots}/40`);
  // ATTAQUE 5 : tir rapide — chaque tir 28 % en avance (juste au-dessus de l'ancienne tolérance par tir)
  fm.time += 5; okShots = 0;
  const N = 50;
  for (let i = 0; i < N; i++) if (shoot(iv * 0.72)) okShots++;
  const allowed = Math.ceil((N - 1) * 0.72) + 2;
  t(okShots <= allowed, 'Attaque tir rapide (+39 % de cadence) : limitée à la cadence de l\'arme', `${okShots}/${N} tirs acceptés (au plus ${allowed} à la vraie cadence)`);

  // ---------- statistiques ----------
  const st = human(fm, 'stats'); st.kills = 12; st.hsKills = 11;
  fm.statCheck(st); fm.statCheck(st);
  t(events.filter(e => e.name === 'stats' && e.stat).length === 1, 'Statistiques suspectes : une seule alerte par partie');
  const st2 = human(fm, 'stats2'); st2.kills = 13; st2.hsKills = 12; // sous l'objectif de la partie : elle continue
  fm.statT = -100; fm.tick(1 / 30);
  t(fm.phase === 'live' && events.some(e => e.name === 'stats2' && e.stat), 'Statistiques suspectes : vérifiées pendant la partie (pas seulement à la fin)', 'phase ' + fm.phase);
} catch (e) { t(false, 'Erreur inattendue', e.stack?.split('\n').slice(0, 3).join(' | ')); }

console.log(`\nanti-triche : ${ok} réussis, ${ko} échoués`);
process.exit(ko ? 1 : 0);
