// Casier (1.87) : objets cosmétiques possédés, achats, équipement, préréglages et album de collection.
// Les objets équipés sont rangés avec les skins d'armes (u.equipped.hat, .back…) : ils voyagent donc avec eux
// jusqu'aux salons et aux parties, et chaque joueur voit ceux des autres.
import { SKINNABLE } from '../shared/data.js';
import { levelOf } from '../shared/progress.js';
import { COSMETICS, COS_ORDER, ALBUM, SET_SKINS, cosPrice, cosHow, skinCount } from '../shared/cosmetics.js';

const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const ID_RE = /^[a-z0-9_]{1,40}$/;
export const MAX_PRESETS = 6;

export function ensureCos(u) {
  if (!u.cos || typeof u.cos !== 'object' || Array.isArray(u.cos)) u.cos = {};
  const c = u.cos;
  if (!Array.isArray(c.owned)) c.owned = [];
  if (!Array.isArray(c.album)) c.album = [];
  if (!Array.isArray(c.presets)) c.presets = [];
  return c;
}

// possédé : offert, acheté ou gagné, niveau atteint (ou prestige), collection complète
export function ownsCos(u, id, ownedSet = null) {
  if (typeof id !== 'string' || !has(COSMETICS, id)) return false;
  const it = COSMETICS[id];
  if (it.free) return true;
  if (!u) return false;
  if (ensureCos(u).owned.includes(id)) return true;
  if (it.level && (levelOf(u.xp || 0) >= it.level || (u.prestige || 0) > 0)) return true;
  if (it.set) {
    const ids = SET_SKINS.get(it.set); if (!ids) return false;
    const os = ownedSet || new Set(u.owned || []);
    return ids.every(s => os.has(s));
  }
  return false;
}
export function ownedCos(u) {
  const os = new Set(u.owned || []);
  return Object.keys(COSMETICS).filter(id => ownsCos(u, id, os));
}
// vue envoyée au joueur (avec son profil)
export function cosView(u) {
  const c = ensureCos(u);
  return { owned: ownedCos(u), album: c.album.slice(), presets: c.presets, skins: skinCount(u.owned) };
}

export function buyCos(u, id, day) {
  if (typeof id !== 'string' || !has(COSMETICS, id)) return { error: 'Objet inconnu.' };
  if (ownsCos(u, id)) return { error: 'Tu possèdes déjà cet objet.' };
  const price = cosPrice(id, day);
  if (!price) return { error: cosHow(id) || 'Cet objet ne s\'achète pas.' };
  if ((u.eclats || 0) < price) return { error: 'Pas assez d\'Éclats.' };
  u.eclats -= price; ensureCos(u).owned.push(id);
  return { price, item: COSMETICS[id] };
}

// id vide : on retire l'objet (chaîne vide plutôt que suppression, pour que le client l'oublie aussi)
export function equipCos(u, slot, id) {
  if (!COS_ORDER.includes(slot)) return 'Emplacement inconnu.';
  u.equipped ||= {};
  if (!id) { u.equipped[slot] = ''; return null; }
  if (typeof id !== 'string' || !has(COSMETICS, id) || COSMETICS[id].slot !== slot) return 'Objet inconnu.';
  if (!ownsCos(u, id)) return `${COSMETICS[id].name} : ${cosHow(id) || 'objet non possédé.'}`;
  u.equipped[slot] = id;
  return null;
}

export function claimAlbum(u, idx) {
  idx = Math.round(Number(idx));
  const m = Number.isInteger(idx) ? ALBUM[idx] : null;
  if (!m) return { error: 'Palier inconnu.' };
  const c = ensureCos(u);
  if (c.album.includes(idx)) return { error: 'Récompense déjà récupérée.' };
  if (skinCount(u.owned) < m.n) return { error: `Il faut ${m.n} skins d'armes pour ce palier.` };
  c.album.push(idx);
  u.eclats = (u.eclats || 0) + m.eclats;
  if (m.item && !c.owned.includes(m.item)) c.owned.push(m.item);
  return { eclats: m.eclats, item: m.item };
}

// objets du casier valides pour un joueur (compte : possédés ; invité : seulement les objets offerts)
export function cleanCos(sk, u = null) {
  const out = {};
  if (!sk || typeof sk !== 'object') return out;
  for (const slot of COS_ORDER) {
    const id = sk[slot];
    if (typeof id !== 'string' || !has(COSMETICS, id) || COSMETICS[id].slot !== slot) continue;
    if (u ? ownsCos(u, id) : COSMETICS[id].free) out[slot] = id;
  }
  return out;
}

// préréglages : nom, agent, tenue, objets du casier, animation d'élimination, modèle de couteau, skins d'armes.
// Rien n'est équipé ici : l'application d'un préréglage repasse par les vérifications habituelles.
const idOr = v => (typeof v === 'string' && (v === '' || ID_RE.test(v)) ? v : undefined);
export function cleanPresets(list) {
  if (!Array.isArray(list)) return [];
  const out = [];
  for (const p of list.slice(0, MAX_PRESETS)) {
    if (!p || typeof p !== 'object' || Array.isArray(p)) { out.push(null); continue; }
    const q = { n: String(p.n || '').replace(/[<>"'`]/g, '').replace(/\s+/g, ' ').trim().slice(0, 20) || `Préréglage ${out.length + 1}` };
    for (const k of ['a', 'o', 'fin', 'k', ...COS_ORDER]) { const v = idOr(p[k]); if (v !== undefined) q[k] = v; }
    if (p.w && typeof p.w === 'object' && !Array.isArray(p.w)) {
      q.w = {};
      for (const w of SKINNABLE) { const v = idOr(p.w[w]); if (v) q.w[w] = v; }
    }
    q.t = Number.isFinite(p.t) ? Math.round(p.t) : Date.now();
    out.push(q);
  }
  while (out.length && out[out.length - 1] === null) out.pop();
  return out;
}
