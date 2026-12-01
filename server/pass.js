// Pass de combat (1.77), côté serveur : XP de pass gagnée en partie, récompenses données automatiquement,
// voie premium achetée avec des Éclats (aucun paiement réel). Remis à zéro à chaque nouvelle saison.
import { PASS, passRewards, passTier } from '../shared/pass.js';
import { SKINS } from '../shared/data.js';

export function ensurePass(u, seasonId) {
  if (!u.pass || u.pass.id !== seasonId) u.pass = { id: seasonId, xp: 0, premium: false, got: { f: [], p: [] }, bonus: 0 };
  u.pass.got ||= { f: [], p: [] }; return u.pass;
}
function give(u, r) {
  if (r.type === 'eclats') { u.eclats += r.amount; return { ...r }; }
  if (r.type === 'skin') {
    const s = SKINS.find(x => x.id === r.id);
    if (!s) return null;
    if (u.owned.includes(r.id)) { u.eclats += PASS.dupeEclats; return { type: 'skin', id: r.id, name: s.name, dupe: PASS.dupeEclats }; }
    u.owned.push(r.id); return { type: 'skin', id: r.id, name: s.name };
  }
  return null;
}
// donne tout ce qui a été atteint et pas encore reçu ; renvoie la liste des nouveautés
export function grantPass(u, seasonId) {
  const p = ensurePass(u, seasonId), tier = passTier(p.xp), list = passRewards(seasonId), got = [];
  for (const row of list) {
    if (row.tier > tier) break;
    if (!p.got.f.includes(row.tier)) { const g = give(u, row.free); p.got.f.push(row.tier); if (g) got.push({ tier: row.tier, track: 'free', ...g }); }
    if (p.premium && !p.got.p.includes(row.tier)) { const g = give(u, row.prem); p.got.p.push(row.tier); if (g) got.push({ tier: row.tier, track: 'prem', ...g }); }
  }
  // au-delà du dernier palier : des Éclats tous les 800 XP
  if (tier >= PASS.tiers) {
    const extra = Math.floor((p.xp - PASS.tiers * PASS.xpPerTier) / PASS.xpPerTier);
    while ((p.bonus || 0) < extra) { p.bonus = (p.bonus || 0) + 1; u.eclats += PASS.bonusEclats; got.push({ tier: PASS.tiers + p.bonus, track: 'bonus', type: 'eclats', amount: PASS.bonusEclats }); }
  }
  return got;
}
export function addPassXp(u, seasonId, xp) {
  const p = ensurePass(u, seasonId), before = passTier(p.xp);
  p.xp += Math.max(0, Math.round(xp || 0));
  return { got: grantPass(u, seasonId), before, after: passTier(p.xp) };
}
export function buyPremium(u, seasonId) {
  const p = ensurePass(u, seasonId);
  if (p.premium) return { error: 'Tu as déjà le pass premium.' };
  if ((u.eclats || 0) < PASS.premiumCost) return { error: `Il te faut ${PASS.premiumCost} Éclats (tu en as ${u.eclats || 0}).` };
  u.eclats -= PASS.premiumCost; p.premium = true;
  return { got: grantPass(u, seasonId) };
}
export function passView(u, seasonId) {
  const p = ensurePass(u, seasonId), tier = passTier(p.xp);
  return { id: seasonId, xp: p.xp, tier, inTier: tier >= PASS.tiers ? PASS.xpPerTier : p.xp - tier * PASS.xpPerTier, premium: p.premium, got: p.got, ...PASS, rewards: passRewards(seasonId) };
}
