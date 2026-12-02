// Pass de combat (1.77) : 50 paliers par saison, voie gratuite et voie premium (débloquée avec des Éclats gagnés en jeu).
// Les récompenses changent à chaque saison : elles sont tirées d'après l'identifiant de la saison (« c1s2 »).
import { SKINS, rarityOf } from './data.js';

export const PASS = { tiers: 50, xpPerTier: 800, premiumCost: 950, bonusEclats: 50, dupeEclats: 200 };

function seeded(str) { let h = 2166136261; for (const c of String(str)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => ((h = Math.imul(h ^ (h >>> 15), 2246822507) ^ Math.imul(h ^ (h >>> 13), 3266489909)) >>> 0) / 4294967296; }
function pick(pool, n, rnd, taken) { const l = pool.filter(s => !taken.has(s.id)); const out = []; while (out.length < n && l.length) { const s = l.splice(Math.floor(rnd() * l.length), 1)[0]; taken.add(s.id); out.push(s.id); } return out; }

const cache = {};
export function passRewards(seasonId) {
  if (cache[seasonId]) return cache[seasonId];
  const rnd = seeded('pass:' + seasonId), taken = new Set();
  // les skins de la 1.82 n'entrent dans le pass qu'à partir de la saison 3 : les récompenses des saisons 1 et 2 ne changent pas
  const legacy = /^c1s[12](g\d+)?$/.test(String(seasonId));
  const buyable = SKINS.filter(s => s.id !== 'default' && !s.level && !(legacy && s.v >= 182));
  const by = r => buyable.filter(s => rarityOf(s) === r);
  const freeSkins = pick([...by('rare'), ...by('common')], 10, rnd, taken);
  const epic = pick(by('epic'), 6, rnd, taken), legend = pick(by('legendary'), 5, rnd, taken);
  const premSkins = [epic[0], epic[1], legend[0], epic[2], legend[1], epic[3], legend[2], epic[4], legend[3], epic[5], legend[4]].filter(Boolean);
  const out = [];
  for (let t = 1; t <= PASS.tiers; t++) {
    const free = t === PASS.tiers ? { type: 'eclats', amount: 300 } : t % 5 === 0 ? { type: 'skin', id: freeSkins[t / 5 - 1] } : { type: 'eclats', amount: 25 };
    const prem = t === 1 ? { type: 'skin', id: premSkins[0] } : t % 5 === 0 ? { type: 'skin', id: premSkins[t / 5] } : { type: 'eclats', amount: t % 2 ? 40 : 30 };
    out.push({ tier: t, free: free.type === 'skin' && !free.id ? { type: 'eclats', amount: 100 } : free, prem: prem.type === 'skin' && !prem.id ? { type: 'eclats', amount: 150 } : prem });
  }
  return (cache[seasonId] = out);
}
export const passTier = xp => Math.min(PASS.tiers, Math.floor((xp || 0) / PASS.xpPerTier));
