// Pass de combat (1.77, réclamation 1.79), côté serveur : l'XP de pass est gagnée en partie, les paliers atteints
// débloquent des récompenses que le joueur RÉCLAME (une par une ou toutes d'un coup), comme dans les grands jeux.
// Voie premium achetée avec des Éclats (aucun paiement réel). Remis à zéro à chaque nouvelle saison.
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
// récompenses atteintes et pas encore réclamées
export function claimable(u, seasonId) {
  const p = ensurePass(u, seasonId), tier = passTier(p.xp), out = [];
  for (const row of passRewards(seasonId)) {
    if (row.tier > tier) break;
    if (!p.got.f.includes(row.tier)) out.push({ tier: row.tier, track: 'free' });
    if (p.premium && !p.got.p.includes(row.tier)) out.push({ tier: row.tier, track: 'prem' });
  }
  return out;
}
export function claim(u, seasonId, tier, track) {
  const p = ensurePass(u, seasonId), row = passRewards(seasonId).find(r => r.tier === Number(tier));
  if (!row) return { error: 'Niveau inconnu.' };
  if (row.tier > passTier(p.xp)) return { error: `Atteins d'abord le niveau ${row.tier} du pass.` };
  if (track === 'prem' && !p.premium) return { error: 'Cette récompense est dans le pass premium.' };
  const list = track === 'prem' ? p.got.p : p.got.f;
  if (list.includes(row.tier)) return { error: 'Déjà réclamée.' };
  list.push(row.tier);
  const g = give(u, track === 'prem' ? row.prem : row.free);
  return { got: g ? [{ tier: row.tier, track, ...g }] : [] };
}
export function claimAll(u, seasonId) {
  const got = [];
  for (const c of claimable(u, seasonId)) { const r = claim(u, seasonId, c.tier, c.track); if (r.got) got.push(...r.got); }
  return { got };
}
// au-delà du dernier palier : des Éclats tous les 800 XP (donnés directement)
function bonus(u, seasonId) {
  const p = ensurePass(u, seasonId), got = [];
  if (passTier(p.xp) >= PASS.tiers) {
    const extra = Math.floor((p.xp - PASS.tiers * PASS.xpPerTier) / PASS.xpPerTier);
    while ((p.bonus || 0) < extra) { p.bonus = (p.bonus || 0) + 1; u.eclats += PASS.bonusEclats; got.push({ tier: PASS.tiers + p.bonus, track: 'bonus', type: 'eclats', amount: PASS.bonusEclats }); }
  }
  return got;
}
export function addPassXp(u, seasonId, xp) {
  const p = ensurePass(u, seasonId), before = passTier(p.xp), xpBefore = p.xp;
  p.xp += Math.max(0, Math.round(xp || 0));
  const after = passTier(p.xp), newTiers = []; for (let t = before + 1; t <= after; t++) newTiers.push(t);
  return { got: bonus(u, seasonId), before, after, xpBefore, newTiers };
}
export function buyPremium(u, seasonId) {
  const p = ensurePass(u, seasonId);
  if (p.premium) return { error: 'Tu as déjà le pass premium.' };
  if ((u.eclats || 0) < PASS.premiumCost) return { error: `Il te faut ${PASS.premiumCost} Éclats (tu en as ${u.eclats || 0}).` };
  u.eclats -= PASS.premiumCost; p.premium = true;
  return { got: [] }; // les récompenses premium des paliers déjà atteints deviennent réclamables
}
export function passView(u, seasonId) {
  const p = ensurePass(u, seasonId), tier = passTier(p.xp);
  return { id: seasonId, xp: p.xp, tier, inTier: tier >= PASS.tiers ? PASS.xpPerTier : p.xp - tier * PASS.xpPerTier, premium: p.premium, got: p.got, claimable: claimable(u, seasonId).length, ...PASS, rewards: passRewards(seasonId) };
}
