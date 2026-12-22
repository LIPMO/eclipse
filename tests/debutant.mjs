// Premières parties (1.89) : bots plus doux avec un débutant, réapparition hors de vue, partie de découverte immédiate.
import { Match } from '../server/match.js';
import { BotBrain } from '../server/bot.js';
import { raycastBoxes } from '../shared/physics.js';
import { cleanCustomOpts } from '../shared/data.js';

let ok = 0, ko = 0;
const t = (c, l, x = '') => { c ? ok++ : ko++; console.log((c ? '✔ ' : '✘ ') + l + (x ? ' — ' + x : '')); };
const mk = ({ played = 0, diff = 'normal', opts = {}, mapId = 'igloo', bots = 5 } = {}) => {
  const m = new Match({ id: 'r', name: 't', mode: 'ffa', mapId, target: 9999, difficulty: diff, opts, members: new Map() }, { send() {}, sendRaw() {}, onEvent() {}, anticheat: () => ({ on: false }) });
  m.start([{ id: 'h', name: 'H', team: 'ffa', agent: 'ignis', skins: {}, played }, ...Array.from({ length: bots }, (_, i) => ({ id: 'b' + i, name: 'B' + i, team: 'ffa', agent: 'ignis', isBot: true, skins: {} }))]);
  return m;
};
try {
  const v = [0, 1, 2, 3, 4, 5, 50].map(n => { const m = mk({ played: n }); return m.mercy(m.players.get('h')); });
  t(v[0] > 0.8 && v.every((x, i) => !i || x <= v[i - 1]) && v[5] === 0 && v[6] === 0, 'Indulgence dégressive sur les 5 premières parties', v.join(' > '));
  { const m = mk({ played: 50 }), h = m.players.get('h'); h.dry = 4; const a = m.mercy(h); h.dry = 0; h.streak = 3; t(a > 0.5 && m.mercy(h) === 0, 'Un joueur en difficulté est aidé, un joueur en réussite non', String(a)); }
  { const m = mk({ opts: { noHelp: true } }); t(m.mercy(m.players.get('h')) === 0 && cleanCustomOpts({ noHelp: 1 }).noHelp === true, 'Règle « sans indulgence » des parties perso'); }
  { const m = mk(), b = m.players.get('b0'), h = m.players.get('h'); t(m.mercy(b) === 0 && new BotBrain(m, b, 'easy').mercyFor(h) > 0.8 && new BotBrain(m, b, 'hard').mercyFor(h) === 0 && new BotBrain(m, b, 'expert').mercyFor(h) === 0, 'Seuls les bots Facile et Normal sont indulgents, et jamais entre eux'); }
  t(mk({ played: 'x' }).players.get('h').played === 0 && mk({ played: 1e9 }).players.get('h').played === 99, 'Nombre de parties venu du navigateur : borné');
  // réapparition : combien de fois un adversaire voit déjà la case choisie ?
  let seen = 0, near = 0; const N = 240;
  for (const mapId of ['dune', 'neon', 'glacier', 'temple']) {
    const m = mk({ mapId, bots: 7 }), h = m.players.get('h'); for (let i = 0; i < 90; i++) m.tick(1 / 30);
    for (let i = 0; i < N / 4; i++) {
      const c = m.pickSpawn(h);
      for (const o of m.players.values()) { if (o === h || !o.alive) continue;
        const e = m.eye(o), d = [c[0] - e[0], 1.4 - e[1], c[2] - e[2]], l = Math.hypot(...d);
        if (l < 6) near++;
        if (raycastBoxes(e, d.map(x => x / l), l, m.allBoxes()).t >= l - 0.3) { seen++; break; } }
    }
  }
  t(seen / N < 0.1 && near === 0, 'Réapparition hors de vue des adversaires', `${seen}/${N} vues, ${near} trop proches`);
} catch (e) { t(false, 'Erreur inattendue', e.stack); }
console.log(`\n${ok} réussis, ${ko} échoués`);
process.exit(ko ? 1 : 0);
