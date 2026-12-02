// Pass de combat (1.77 ; réclamation 1.79 ; niveaux du compte 1.80), côté serveur.
// Chaque NIVEAU gagné par le joueur (celui affiché au-dessus de sa tête au salon) fait avancer le pass d'un niveau.
// Le pass repart de zéro à chaque saison : on retient le niveau du joueur au début de la saison.
// Les récompenses des niveaux atteints se RÉCLAMENT. Voie premium achetée avec des Éclats (aucun paiement réel).
import { PASS, passRewards } from '../shared/pass.js';
import { SKINS } from '../shared/data.js';
import { levelInfo, MAX_LEVEL } from '../shared/progress.js';
import { XMAS, XMAS_GIFTS, XMAS_LEVEL_GIFTS } from '../shared/xmas.js';

export const absLevel = u => (u.prestige || 0) * MAX_LEVEL + levelInfo(u.xp || 0).level; // niveau « total » (prestige compris)
export function ensurePass(u, seasonId) {
  if (!u.pass || u.pass.id !== seasonId) u.pass = { id: seasonId, start: absLevel(u), premium: false, got: { f: [], p: [] }, bonus: 0 };
  const p = u.pass; p.got ||= { f: [], p: [] };
  // pass d'avant la 1.80 (XP de pass) : on garde les niveaux déjà atteints
  if (p.start == null) { p.start = absLevel(u) - Math.min(PASS.tiers, Math.floor((p.xp || 0) / PASS.xpPerTier)); delete p.xp; }
  return p;
}
export const passLevels = u => Math.max(0, absLevel(u) - (u.pass?.start ?? absLevel(u)));
export const passTierOf = (u, seasonId) => { ensurePass(u, seasonId); return Math.min(PASS.tiers, passLevels(u)); };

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
export function claimable(u, seasonId) {
  const p = ensurePass(u, seasonId), tier = passTierOf(u, seasonId), out = [];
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
  if (row.tier > passTierOf(u, seasonId)) return { error: `Atteins d'abord le niveau ${row.tier} du pass.` };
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
// après une partie : niveaux de pass gagnés (= niveaux du compte gagnés), Éclats bonus au-delà du niveau 50
export function passAfterMatch(u, seasonId, gainedXp) {
  const p = ensurePass(u, seasonId);
  const xpBefore = Math.max(0, (u.xp || 0) - Math.max(0, gainedXp || 0)), liB = levelInfo(xpBefore), liA = levelInfo(u.xp || 0);
  const levelsBefore = Math.max(0, (u.prestige || 0) * MAX_LEVEL + liB.level - p.start), after = Math.min(PASS.tiers, passLevels(u)), before = Math.min(PASS.tiers, levelsBefore);
  const newTiers = []; for (let t = before + 1; t <= after; t++) newTiers.push(t);
  const got = [];
  const extra = Math.max(0, passLevels(u) - PASS.tiers);
  while ((p.bonus || 0) < extra) { p.bonus = (p.bonus || 0) + 1; u.eclats += PASS.bonusEclats; got.push({ tier: PASS.tiers + p.bonus, track: 'bonus', type: 'eclats', amount: PASS.bonusEclats }); }
  return { got, before, after, newTiers, frac0: liB.need ? liB.cur / liB.need : 1, frac1: liA.need ? liA.cur / liA.need : 1 };
}
export function buyPremium(u, seasonId) {
  const p = ensurePass(u, seasonId);
  if (p.premium) return { error: 'Tu as déjà le pass premium.' };
  if ((u.eclats || 0) < PASS.premiumCost) return { error: `Il te faut ${PASS.premiumCost} Éclats (tu en as ${u.eclats || 0}).` };
  u.eclats -= PASS.premiumCost; p.premium = true;
  return { got: [] }; // les récompenses premium des niveaux déjà atteints deviennent réclamables
}
export function passView(u, seasonId) {
  const p = ensurePass(u, seasonId), tier = passTierOf(u, seasonId), li = levelInfo(u.xp || 0);
  return { id: seasonId, tier, levels: passLevels(u), startLevel: p.start, level: absLevel(u), inTier: li.need ? li.cur : 1, xpPerTier: li.need || 1, premium: p.premium, got: p.got,
    claimable: claimable(u, seasonId).length, tiers: PASS.tiers, premiumCost: PASS.premiumCost, bonusEclats: PASS.bonusEclats, dupeEclats: PASS.dupeEclats, rewards: passRewards(seasonId) };
}

// ======================= Pass de Noël (chalet) =======================
// ev : l'événement Noël en cours (fenêtre start/end) ou null
function xmasState(u, ev) {
  const key = new Date(ev.start + 7 * 86400000).getUTCFullYear(); // l'année de Noël
  if (!u.xmas || u.xmas.year !== key) u.xmas = { year: key, opened: [], lvl: [], start: absLevel(u) };
  return u.xmas;
}
export function xmasView(u, ev) {
  if (!ev) return null;
  const x = xmasState(u, ev), day = Math.min(XMAS.days, Math.floor((Date.now() - ev.start) / 86400000) + 1);
  const gained = Math.max(0, absLevel(u) - x.start);
  return { year: x.year, day, days: XMAS.days, start: ev.start, end: ev.forced ? ev.start + XMAS.days * 86400000 : ev.end /* forcé (test) : 14 jours */, opened: x.opened, gifts: XMAS_GIFTS.slice(0, XMAS.days),
    levelGifts: XMAS.levelGifts.map((n, i) => ({ need: n, reward: XMAS_LEVEL_GIFTS[i], ok: gained >= n, opened: x.lvl.includes(i) })), gained,
    available: XMAS_GIFTS.slice(0, day).filter((_, i) => !x.opened.includes(i + 1)).length + XMAS.levelGifts.filter((n, i) => gained >= n && !x.lvl.includes(i)).length };
}
export function xmasOpen(u, ev, kind, idx) {
  if (!ev) return { error: 'Le chalet de Noël est fermé pour le moment.' };
  const x = xmasState(u, ev), day = Math.min(XMAS.days, Math.floor((Date.now() - ev.start) / 86400000) + 1);
  if (kind === 'level') {
    const i = Number(idx), need = XMAS.levelGifts[i]; if (need == null) return { error: 'Cadeau inconnu.' };
    if (absLevel(u) - x.start < need) return { error: `Gagne ${need} niveaux pendant Noël pour ouvrir ce cadeau.` };
    if (x.lvl.includes(i)) return { error: 'Déjà ouvert.' };
    x.lvl.push(i); const g = give(u, XMAS_LEVEL_GIFTS[i]); return { got: g ? [{ tier: `+${need} niv.`, track: 'xmas', ...g }] : [] };
  }
  const d = Number(idx);
  if (!(d >= 1 && d <= XMAS.days)) return { error: 'Cadeau inconnu.' };
  if (d > day) return { error: `Ce cadeau s'ouvre dans ${d - day} jour${d - day > 1 ? 's' : ''}.` };
  if (x.opened.includes(d)) return { error: 'Déjà ouvert.' };
  x.opened.push(d); const g = give(u, XMAS_GIFTS[d - 1]); return { got: g ? [{ tier: `Jour ${d}`, track: 'xmas', ...g }] : [] };
}
