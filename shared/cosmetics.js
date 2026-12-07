// Casier (1.87) : objets cosmétiques en plus des skins d'armes.
// Ils ne changent rien au jeu : ils se voient sur ton personnage, ton arme, ton parachute ou sur les murs.
// Tout s'obtient en jouant (Éclats gagnés en partie, niveaux, collections, album) : jamais d'argent réel.
import { SKINS } from './data.js';
import { SKIN_SETS, setKey } from './progress.js';

export const COS_SLOTS = {
  hat:   { name: 'Couvre-chef', icon: '🧢', desc: 'Sur la tête de ton personnage. Tout le monde le voit.' },
  back:  { name: 'Dos', icon: '🎒', desc: 'Accroché dans ton dos, à la place du sac. Tout le monde le voit.' },
  chute: { name: 'Parachute', icon: '🪂', desc: 'Ta voile pendant le saut en Battle Royale. Tout le monde la voit.' },
  trail: { name: 'Traînée', icon: '✨', desc: 'Laisse une trace pendant le saut en Battle Royale et pendant les glissades.' },
  charm: { name: 'Breloque', icon: '🔑', desc: 'Pend à ton arme et se balance quand tu bouges (vue à la première personne).' },
  spray: { name: 'Graffiti', icon: '🎨', desc: 'Tague un mur en partie (touche L par défaut). Tout le monde le voit.' },
};
export const COS_ORDER = Object.keys(COS_SLOTS);
// prix en Éclats selon la rareté (comparables aux skins d'armes)
export const COS_PRICE = { common: 300, rare: 600, epic: 1000, legendary: 1600 };

// slot, nom, rareté ; puis comment l'obtenir : free (offert), price (boutique du casier), level (niveau), album (palier), set (collection)
const I = (slot, name, rar, o = {}) => ({ slot, name, rar, ...o });
export const COSMETICS = {
  // ----- couvre-chefs (rendus sur la tête, l'avant est vers -Z) -----
  h_bandeau:    I('hat', 'Bandeau de sport', 'common', { free: true, c: ['#e63946', '#ffffff'], desc: 'Le classique de l\'échauffement.' }),
  h_casquette:  I('hat', 'Casquette', 'common', { level: 5, c: ['#1d3557', '#f1faee'], desc: 'Visière bien droite, logo brodé.' }),
  h_bob:        I('hat', 'Bob', 'common', { price: true, c: ['#e9c46a', '#264653'], desc: 'Pour les journées ensoleillées sur la carte.' }),
  h_straw:      I('hat', 'Chapeau de paille', 'common', { price: true, desc: 'Tressé à la main, ruban rouge.' }),
  h_bandana:    I('hat', 'Bandana', 'rare', { album: 0, c: ['#9d0208', '#ffba08'], desc: 'Noué derrière la tête.' }),
  h_beret:      I('hat', 'Béret', 'rare', { price: true, c: ['#3a0ca3', '#f72585'], desc: 'Un air d\'artiste.' }),
  h_chapka:     I('hat', 'Chapka', 'rare', { price: true, c: ['#6f4e37', '#efe3d3'], desc: 'Fourrure synthétique et rabats sur les oreilles.' }),
  h_toque:      I('hat', 'Toque de chef', 'rare', { price: true, c: ['#ffffff', '#d9d9d9'], desc: 'Pour servir des éliminations bien cuites.' }),
  h_antennes:   I('hat', 'Antennes', 'rare', { price: true, c: ['#2b2d42', '#80ffdb'], desc: 'Deux petites boules lumineuses.' }),
  h_beanie:     I('hat', 'Bonnet de laine', 'rare', { level: 15, desc: 'Avec un gros pompon.' }),
  h_headphones: I('hat', 'Casque audio', 'epic', { price: true, desc: 'Basses profondes, liseré néon.' }),
  h_haut_forme: I('hat', 'Haut-de-forme', 'epic', { price: true, c: ['#111118', '#c1121f'], desc: 'Élégant en toutes circonstances.' }),
  h_ranch:      I('hat', 'Chapeau de ranch', 'epic', { price: true, c: ['#8a5a32', '#3d2817'], desc: 'Large bord, cordon tressé.' }),
  h_aviateur:   I('hat', 'Bonnet d\'aviateur', 'epic', { album: 2, c: ['#5e3b20', '#9be7ff'], desc: 'Cuir et lunettes de vol.' }),
  h_oreilles:   I('hat', 'Oreilles néon', 'epic', { price: true, c: ['#151520', '#ff4fd8'], desc: 'Serre-tête à oreilles lumineuses.' }),
  h_champignon: I('hat', 'Chapeau champignon', 'epic', { price: true, c: ['#d62828', '#fff1e6'], desc: 'Rouge à pois blancs. Ne pas manger.' }),
  h_aureole:    I('hat', 'Auréole', 'legendary', { price: true, c: ['#fff3b0', '#ffd60a'], desc: 'Un anneau de lumière qui flotte au-dessus de la tête.' }),
  h_cornes:     I('hat', 'Cornes de braise', 'legendary', { price: true, c: ['#1a0b0b', '#ff5400'], desc: 'Des cornes qui rougeoient.' }),
  h_visiere:    I('hat', 'Visière holographique', 'legendary', { level: 35, c: ['#0b132b', '#5bc0be'], desc: 'Un bandeau de lumière devant les yeux.' }),
  h_tiare:      I('hat', 'Diadème de cristal', 'legendary', { album: 6, c: ['#e0fbfc', '#b388ff'], desc: 'Taillé dans un éclat d\'éclipse.' }),
  h_crown:      I('hat', 'Couronne', 'legendary', { level: 50, desc: 'Réservée à ceux qui atteignent le niveau 50.' }),

  // ----- dos (accroché au milieu du dos) -----
  b_rando:      I('back', 'Sac de randonnée', 'common', { free: true, c: ['#386641', '#bc6c25'], desc: 'Avec son tapis de sol roulé.' }),
  b_urbain:     I('back', 'Sac roll-top', 'common', { price: true, c: ['#22223b', '#f2e9e4'], desc: 'Fermeture roulée, sangles réfléchissantes.' }),
  b_bonbonnes:  I('back', 'Bonbonnes de plongée', 'rare', { price: true, c: ['#ffb703', '#023047'], desc: 'Deux bouteilles et leurs détendeurs.' }),
  b_radio:      I('back', 'Radio de terrain', 'rare', { price: true, c: ['#4a5240', '#ff3b30'], desc: 'Antenne souple et voyant qui clignote.' }),
  b_bouclier:   I('back', 'Bouclier rond', 'rare', { price: true, c: ['#8d5524', '#c9a227'], desc: 'Bois cerclé de métal.' }),
  b_planche:    I('back', 'Planche à roulettes', 'rare', { level: 10, c: ['#ef476f', '#06d6a0'], desc: 'Toujours prête pour une glissade.' }),
  b_lanterne:   I('back', 'Lanterne', 'rare', { price: true, c: ['#3d2b1f', '#ffbe0b'], desc: 'Une petite flamme qui éclaire tes pas.' }),
  b_guitare:    I('back', 'Étui à guitare', 'epic', { price: true, c: ['#1b1b1e', '#e5383b'], desc: 'Couvert d\'autocollants.' }),
  b_boombox:    I('back', 'Boombox', 'epic', { price: true, c: ['#2b2d42', '#ff006e'], desc: 'Deux haut-parleurs qui vibrent.' }),
  b_lame:       I('back', 'Lame au fourreau', 'epic', { price: true, c: ['#14110f', '#c9ced6'], desc: 'Portée en diagonale, poignée tressée.' }),
  b_cape:       I('back', 'Cape courte', 'epic', { price: true, c: ['#6a040f', '#ffba08'], desc: 'Elle tombe des épaules jusqu\'aux reins.' }),
  b_cristal:    I('back', 'Éclat flottant', 'epic', { album: 3, c: ['#80ffdb', '#5390d9'], desc: 'Un cristal qui flotte derrière toi.' }),
  b_reacteur:   I('back', 'Réacteur dorsal', 'legendary', { price: true, c: ['#adb5bd', '#ff7b00'], desc: 'Deux tuyères incandescentes (décoratives).' }),
  b_ailes:      I('back', 'Ailes de néon', 'legendary', { price: true, c: ['#10002b', '#e0aaff'], desc: 'Des lames de lumière déployées.' }),
  b_anneau:     I('back', 'Anneau orbital', 'legendary', { album: 8, c: ['#0b090a', '#ffd60a'], desc: 'Un anneau et trois orbes en orbite.' }),
  b_drone:      I('back', 'Mini-drone', 'legendary', { level: 40, c: ['#e9ecef', '#00f5d4'], desc: 'Il plane au-dessus de ton épaule.' }),

  // ----- parachutes (motif de la voile) -----
  p_equipe:     I('chute', 'Voile d\'équipe', 'common', { free: true, style: 'team', desc: 'Aux couleurs de ton équipe.' }),
  p_rayures:    I('chute', 'Rayures', 'common', { level: 3, style: 'stripes', c: ['#ffffff', '#e63946'], desc: 'Comme une montgolfière.' }),
  p_damier:     I('chute', 'Damier', 'common', { price: true, style: 'checker', c: ['#141414', '#f1f1f1'], desc: 'Drapeau d\'arrivée.' }),
  p_pois:       I('chute', 'Pois', 'common', { price: true, style: 'dots', c: ['#ff8fab', '#ffffff'], desc: 'Tout en douceur.' }),
  p_chevrons:   I('chute', 'Chevrons', 'rare', { price: true, style: 'chevrons', c: ['#ffb703', '#023047'], desc: 'Bandes de signalisation.' }),
  p_camo:       I('chute', 'Camouflage', 'rare', { price: true, style: 'camo', c: ['#4b5320', '#8f9779', '#2f3a1f', '#c2b280'], desc: 'Pour atterrir discrètement.' }),
  p_couchant:   I('chute', 'Coucher de soleil', 'rare', { price: true, style: 'gradient', c: ['#ff006e', '#ffbe0b'], desc: 'Du rose à l\'or.' }),
  p_flammes:    I('chute', 'Flammes', 'epic', { price: true, style: 'flames', c: ['#1a0b0b', '#ff5400', '#ffbd00'], desc: 'Une descente brûlante.' }),
  p_circuit:    I('chute', 'Circuit imprimé', 'epic', { price: true, style: 'circuit', c: ['#03120e', '#00f5d4'], desc: 'Des pistes lumineuses.' }),
  p_etoiles:    I('chute', 'Nuit étoilée', 'epic', { price: true, style: 'stars', c: ['#0b132b', '#ffd60a'], desc: 'Un ciel de nuit sur ta voile.' }),
  p_arc:        I('chute', 'Arc-en-ciel', 'legendary', { price: true, style: 'rainbow', desc: 'Toutes les couleurs à la fois.' }),
  p_galaxie:    I('chute', 'Galaxie', 'legendary', { album: 4, style: 'galaxy', c: ['#10002b', '#9d4edd', '#4cc9f0'], desc: 'Une nébuleuse en tissu.' }),

  // ----- traînées (particules pendant le saut en BR et les glissades) -----
  t_etincelles: I('trail', 'Étincelles', 'common', { free: true, style: 'spark', c: ['#ffd166', '#ff9f1c'], desc: 'Quelques étincelles dorées.' }),
  t_fumee:      I('trail', 'Fumée colorée', 'common', { level: 8, style: 'smoke', c: ['#9d4edd', '#4cc9f0'], desc: 'Un nuage violet et bleu.' }),
  t_bulles:     I('trail', 'Bulles', 'rare', { price: true, style: 'bubble', c: ['#a9def9', '#ffffff'], desc: 'Des bulles de savon.' }),
  t_coeurs:     I('trail', 'Cœurs', 'rare', { price: true, style: 'heart', c: ['#ff4d6d', '#ffb3c1'], desc: 'Avec amour.' }),
  t_notes:      I('trail', 'Notes de musique', 'rare', { price: true, style: 'note', c: ['#00bbf9', '#9b5de5'], desc: 'Ta descente a du rythme.' }),
  t_feuilles:   I('trail', 'Feuilles d\'automne', 'rare', { price: true, style: 'leaf', c: ['#e76f51', '#f4a261'], desc: 'Elles tourbillonnent derrière toi.' }),
  t_flocons:    I('trail', 'Flocons', 'rare', { price: true, style: 'snow', c: ['#ffffff', '#bde0fe'], desc: 'Un petit hiver portatif.' }),
  t_pixels:     I('trail', 'Pixels', 'epic', { price: true, style: 'pixel', c: ['#06d6a0', '#ef476f', '#ffd166'], desc: 'Des carrés comme dans un vieux jeu.' }),
  t_etoiles:    I('trail', 'Poussière d\'étoiles', 'epic', { price: true, style: 'star', c: ['#fff3b0', '#ffd60a'], desc: 'Des étoiles qui scintillent.' }),
  t_feu:        I('trail', 'Traînée de feu', 'epic', { price: true, style: 'fire', c: ['#ff5400', '#ffbd00'], desc: 'Ça chauffe.' }),
  t_eclairs:    I('trail', 'Éclairs', 'legendary', { album: 5, style: 'bolt', c: ['#caf0f8', '#4cc9f0'], desc: 'De petites décharges électriques.' }),
  t_arc:        I('trail', 'Arc-en-ciel', 'legendary', { price: true, style: 'rainbow', desc: 'Un ruban de toutes les couleurs.' }),

  // ----- breloques (pendent sur le côté de l'arme) -----
  c_de:         I('charm', 'Dé', 'common', { free: true, c: ['#f8f9fa', '#e63946'], desc: 'Six faces, aucune triche.' }),
  c_cle:        I('charm', 'Clé ancienne', 'common', { level: 12, c: ['#c9a227', '#7a5c00'], desc: 'Elle n\'ouvre rien, mais elle brille.' }),
  c_etoile:     I('charm', 'Étoile', 'common', { price: true, c: ['#ffd60a', '#ff9f1c'], desc: 'Une petite étoile dorée.' }),
  c_coeur:      I('charm', 'Cœur', 'common', { price: true, c: ['#ff4d6d', '#c9184a'], desc: 'Pour celles et ceux qui jouent avec le cœur.' }),
  c_trefle:     I('charm', 'Trèfle', 'rare', { price: true, c: ['#2d6a4f', '#95d5b2'], desc: 'Quatre feuilles, beaucoup de chance.' }),
  c_lune:       I('charm', 'Croissant de lune', 'rare', { price: true, c: ['#f1faee', '#a8dadc'], desc: 'Une lune qui luit dans le noir.' }),
  c_canard:     I('charm', 'Canard en plastique', 'rare', { price: true, c: ['#ffd60a', '#ff8800'], desc: 'Il couine (dans ta tête).' }),
  c_crane:      I('charm', 'Petit crâne', 'rare', { price: true, c: ['#f1f1e6', '#1b1b1b'], desc: 'Un porte-bonheur un peu sombre.' }),
  c_piece:      I('charm', 'Pièce d\'or', 'rare', { album: 1, c: ['#ffd23f', '#a67c00'], desc: 'Frappée du symbole d\'ECLIPSE.' }),
  c_cactus:     I('charm', 'Cactus', 'rare', { price: true, c: ['#52b788', '#e76f51'], desc: 'Il ne pique pas.' }),
  c_fusee:      I('charm', 'Mini-fusée', 'epic', { price: true, c: ['#e9ecef', '#ef233c'], desc: 'Avec sa petite flamme.' }),
  c_fantome:    I('charm', 'Fantôme', 'epic', { price: true, c: ['#f8f9fa', '#9d4edd'], desc: 'Bouh.' }),
  c_cristal:    I('charm', 'Cristal', 'epic', { price: true, c: ['#9bf6ff', '#4361ee'], desc: 'Il capte la lumière.' }),
  c_orbe:       I('charm', 'Orbe néon', 'legendary', { album: 7, c: ['#f72585', '#4cc9f0'], desc: 'Une sphère d\'énergie qui pulse.' }),
  c_eclipse:    I('charm', 'Mini-éclipse', 'legendary', { album: 9, c: ['#0b0b12', '#ffd23f'], desc: 'Le soleil caché derrière la lune.' }),

  // ----- graffitis (posés sur un mur en partie) -----
  g_gg:         I('spray', 'GG', 'common', { free: true, style: 'text', text: 'GG', c: ['#19e3c4', '#0b3d36'], desc: 'Bien joué.' }),
  g_pouce:      I('spray', 'Pouce levé', 'common', { level: 2, style: 'thumb', c: ['#ffd166', '#7a4a00'], desc: 'Tout va bien.' }),
  g_coeur:      I('spray', 'Cœur', 'common', { price: true, style: 'heart', c: ['#ff4d6d', '#590d22'], desc: 'Un cœur à la bombe.' }),
  g_eclair:     I('spray', 'Éclair', 'common', { price: true, style: 'bolt', c: ['#ffe66d', '#3a3000'], desc: 'Rapide comme l\'éclair.' }),
  g_sourire:    I('spray', 'Sourire', 'common', { price: true, style: 'smile', c: ['#ffd60a', '#3d2c00'], desc: 'Un grand sourire.' }),
  g_oups:       I('spray', 'OUPS !', 'rare', { price: true, style: 'text', text: 'OUPS !', c: ['#ff9f1c', '#3d1f00'], desc: 'Pour les petites erreurs.' }),
  g_zzz:        I('spray', 'ZZZ', 'rare', { price: true, style: 'text', text: 'ZZZ', c: ['#a0c4ff', '#14213d'], desc: 'Réveille-toi !' }),
  g_crane:      I('spray', 'Crâne', 'rare', { price: true, style: 'skull', c: ['#f1f1e6', '#2b2b2b'], desc: 'Avertissement aux visiteurs.' }),
  g_couronne:   I('spray', 'Couronne', 'rare', { price: true, style: 'crown', c: ['#ffd23f', '#5c4300'], desc: 'Le roi de la carte.' }),
  g_cible:      I('spray', 'Cible', 'rare', { price: true, style: 'target', c: ['#ef233c', '#ffffff'], desc: 'En plein dans le mille.' }),
  g_boum:       I('spray', 'BOUM', 'epic', { price: true, style: 'burst', text: 'BOUM', c: ['#ffbe0b', '#d00000'], desc: 'Explosif.' }),
  g_flamme:     I('spray', 'Flamme', 'epic', { price: true, style: 'flame', c: ['#ff5400', '#ffbd00'], desc: 'Ça brûle.' }),
  g_eclipse:    I('spray', 'Éclipse', 'legendary', { price: true, style: 'eclipse', c: ['#ffd23f', '#0b0b12'], desc: 'Le symbole du jeu.' }),
};

// ----- graffitis de collection : un par collection de skins, débloqué en la complétant -----
export const SET_SKINS = new Map(); // collection → ids des skins
for (const s of SKINS) if (s.set) (SET_SKINS.get(s.set) || SET_SKINS.set(s.set, []).get(s.set)).push(s.id);
export const SET_SPRAY = {}; // collection → id du graffiti
for (const set of SKIN_SETS) {
  const sk = SKINS.filter(s => s.set === set), a = sk[0] || {}, b = sk[Math.min(sk.length - 1, 5)] || a;
  const id = 'g_set_' + setKey(set);
  SET_SPRAY[set] = id;
  COSMETICS[id] = I('spray', `Graffiti ${set}`, 'epic', { set, style: 'set', text: set, c: [a.body || '#333', a.accent || '#8b5cff', b.accent || '#19e3c4'], desc: `Termine la collection ${set} pour l'obtenir.` });
}

// ----- album de collection : paliers selon le nombre de skins d'armes possédés -----
export const ALBUM = [
  { n: 10, eclats: 150, item: 'h_bandana' },
  { n: 25, eclats: 250, item: 'c_piece' },
  { n: 50, eclats: 400, item: 'h_aviateur' },
  { n: 100, eclats: 600, item: 'b_cristal' },
  { n: 175, eclats: 800, item: 'p_galaxie' },
  { n: 250, eclats: 1000, item: 't_eclairs' },
  { n: 400, eclats: 1500, item: 'h_tiare' },
  { n: 600, eclats: 2000, item: 'c_orbe' },
  { n: 800, eclats: 2500, item: 'b_anneau' },
  { n: 1000, eclats: 4000, item: 'c_eclipse' },
];
const SKIN_IDS = new Set(SKINS.filter(s => s.id !== 'default').map(s => s.id));
export const skinCount = owned => (owned || []).reduce((n, id) => n + (SKIN_IDS.has(id) ? 1 : 0), 0);

// ----- boutique du casier : 4 objets par jour à -25 % (même liste pour tout le monde) -----
export const DAILY_COS_OFF = 25;
const hashStr = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
const BUYABLE = Object.keys(COSMETICS).filter(id => COSMETICS[id].price);
export function dailyCos(day) {
  const pool = BUYABLE.slice(), out = [];
  let h = hashStr('casier|' + day);
  // une légendaire ou une épique en vedette, puis trois autres objets d'emplacements variés
  while (out.length < 4 && pool.length) {
    h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0;
    const i = h % pool.length, id = pool[i];
    pool.splice(i, 1);
    if (out.length === 0 && !['epic', 'legendary'].includes(COSMETICS[id].rar)) continue;
    if (out.some(x => COSMETICS[x].slot === COSMETICS[id].slot) && pool.some(p => !out.some(x => COSMETICS[x].slot === COSMETICS[p].slot))) continue;
    out.push(id);
  }
  return out;
}
const round10 = v => Math.max(10, Math.round(v / 10) * 10);
// prix d'achat (0 = ne s'achète pas), réduit si l'objet est dans la boutique du jour
export function cosPrice(id, day) {
  const it = COSMETICS[id];
  if (!it || !it.price) return 0;
  const base = COS_PRICE[it.rar] || 600;
  return day && dailyCos(day).includes(id) ? round10(base * (100 - DAILY_COS_OFF) / 100) : base;
}
// comment l'obtenir (texte affiché sur un objet verrouillé)
export function cosHow(id) {
  const it = COSMETICS[id]; if (!it) return '';
  if (it.free) return 'Offert à tout le monde.';
  if (it.level) return `Se débloque au niveau ${it.level}.`;
  if (it.album !== undefined) return `Récompense de l'album : posséder ${ALBUM[it.album].n} skins d'armes.`;
  if (it.set) return `Termine la collection ${it.set} (10 skins).`;
  if (it.price) return `${COS_PRICE[it.rar]} Éclats dans le casier.`;
  return '';
}
