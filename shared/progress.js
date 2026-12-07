// Progression partagée client/serveur : niveaux, déblocages, quêtes, succès, titres, rangs Elo, messages radio.
import { SKINS } from './data.js';

export const MAX_LEVEL = 100;
// XP nécessaire pour passer du niveau L au niveau L+1
export const xpToNext = level => 300 + level * 100;
export function levelInfo(xp) {
  let level = 1, rest = Math.max(0, Math.floor(xp || 0));
  while (level < MAX_LEVEL && rest >= xpToNext(level)) { rest -= xpToNext(level); level++; }
  return { level, cur: rest, need: level >= MAX_LEVEL ? 0 : xpToNext(level) };
}
export const levelOf = xp => levelInfo(xp).level;
// ---------- prestige (1.21) ----------
// Au niveau 100, le joueur peut repartir au niveau 1 en échange d'un rang de prestige (1 à 10) : badge ★, titre et Éclats.
// Les armes, bannières et autres déblocages liés au niveau restent acquis.
export const PRESTIGE_MAX = 10;
export const PRESTIGE_REWARD = 2500;
export const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
export const unlockLevel = u => ((u?.prestige || 0) > 0 ? MAX_LEVEL : levelOf(u?.xp || 0));
export function xpForLevel(level) { let t = 0; for (let l = 1; l < level; l++) t += xpToNext(l); return t; }
// Éclats offerts à chaque passage de niveau
export const levelReward = level => 50 + level * 10;

// Armes débloquées par niveau (le niveau 1 a déjà les pistolets)
// (Assaut et Duel uniquement : en Mêlée, tout le monde reçoit l'équipement complet)
export const WEAPON_UNLOCK = { spark: 1, hornet: 1, viper: 2, brute: 2, tempest: 3, lancer: 3, longbow: 5 };
// Skins exclusifs de niveau (définis dans SKINS avec un champ level)
export const LEVEL_SKINS = { 5: 'recrue', 10: 'veteran', 20: 'elite', 30: 'legende', 40: 'maitre', 50: 'eclipse' };
// bannières de profil : débloquées en montant de niveau
export const BANNERS = {
  nuit: { name: 'Nuit', level: 1, css: 'linear-gradient(135deg,#141a2e,#0b0f1b)' },
  aube: { name: 'Aube', level: 3, css: 'linear-gradient(135deg,#ff8a5c,#8b5cff)' },
  ocean: { name: 'Océan', level: 5, css: 'linear-gradient(135deg,#0f5e8c,#19e3c4)' },
  braise: { name: 'Braise', level: 8, css: 'linear-gradient(135deg,#5a0f0f,#ff6a1f)' },
  foret: { name: 'Forêt', level: 12, css: 'linear-gradient(135deg,#0d3b23,#7dff6b)' },
  glace: { name: 'Glace', level: 16, css: 'linear-gradient(135deg,#bfefff,#3d8bff)' },
  neon: { name: 'Néon', level: 20, css: 'linear-gradient(135deg,#ff2f9d,#3d00ff)' },
  or: { name: 'Or', level: 30, css: 'linear-gradient(135deg,#7a5a00,#ffd23f)' },
  eclipse: { name: 'Éclipse', level: 40, css: 'radial-gradient(circle at 30% 40%,#ffd23f 0 12%,#1a1030 13% 100%)' },
};
export const ENDORSE = { fairplay: 'Fair-play', leader: 'Meneur', equipier: 'Bon coéquipier' };
export const CHAT_EMOJI = { ':gg:': '👍', ':lol:': '😂', ':feu:': '🔥', ':rip:': '💀', ':ok:': '👌', ':coeur:': '❤️', ':cool:': '😎', ':oups:': '😮', ':gg2:': '🏆', ':non:': '❌' };

// XP gagnée en partie
export const XP = { match: 100, kill: 20, assist: 8, roundWin: 15, win: 150, plant: 25, defuse: 35, mvp: 75 };

// ---------- quêtes ----------
// stat : clé du résultat de partie qui fait avancer la quête
// collections de skins (1.19)
export const SKIN_SETS = [...new Set(SKINS.filter(s => s.set).map(s => s.set))];
export const setKey = set => set.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
export const QUESTS = {
  d_play3:   { kind: 'daily', label: 'Jouer 3 parties', stat: 'matches', goal: 3 },
  d_win1:    { kind: 'daily', label: 'Gagner une partie', stat: 'wins', goal: 1 },
  d_kills15: { kind: 'daily', label: 'Réaliser 15 éliminations', stat: 'kills', goal: 15 },
  d_hs5:     { kind: 'daily', label: '5 éliminations à la tête', stat: 'hsKills', goal: 5 },
  d_knife1:  { kind: 'daily', label: 'Une élimination au couteau', stat: 'knifeKills', goal: 1 },
  d_duel1:   { kind: 'daily', label: 'Gagner un duel', stat: 'duelWins', goal: 1 },
  d_plant2:  { kind: 'daily', label: 'Poser le Noyau 2 fois', stat: 'plants', goal: 2 },
  d_abil10:  { kind: 'daily', label: 'Utiliser 10 capacités', stat: 'abilities', goal: 10 },
  d_dmg2000: { kind: 'daily', label: 'Infliger 2 000 dégâts', stat: 'dmg', goal: 2000 },
  d_ffa20:   { kind: 'daily', label: '20 éliminations en Mêlée', stat: 'ffaKills', goal: 20 },
  d_assist5: { kind: 'daily', label: '5 assistances', stat: 'assists', goal: 5 },
  w_win10:    { kind: 'weekly', label: 'Gagner 10 parties', stat: 'wins', goal: 10 },
  w_kills150: { kind: 'weekly', label: 'Réaliser 150 éliminations', stat: 'kills', goal: 150 },
  w_hs40:     { kind: 'weekly', label: '40 éliminations à la tête', stat: 'hsKills', goal: 40 },
  w_knife5:   { kind: 'weekly', label: '5 éliminations au couteau', stat: 'knifeKills', goal: 5 },
  w_duel5:    { kind: 'weekly', label: 'Gagner 5 duels', stat: 'duelWins', goal: 5 },
  w_defuse5:  { kind: 'weekly', label: 'Désamorcer le Noyau 5 fois', stat: 'defuses', goal: 5 },
  w_play25:   { kind: 'weekly', label: 'Jouer 25 parties', stat: 'matches', goal: 25 },
  w_dmg20k:   { kind: 'weekly', label: 'Infliger 20 000 dégâts', stat: 'dmg', goal: 20000 },
  w_ult15:    { kind: 'weekly', label: 'Utiliser 15 ultimes', stat: 'ults', goal: 15 },
  w_multi5:   { kind: 'weekly', label: '5 manches à 3 éliminations ou plus', stat: 'multi3', goal: 5 },
  // 1.19 : nouvelles quêtes
  d_slide8:   { kind: 'daily', label: 'Glisser 8 fois', stat: 'slides', goal: 8 },
  d_ads40:    { kind: 'daily', label: 'Tirer 40 fois en visant au viseur', stat: 'adsShots', goal: 40 },
  d_defuse1:  { kind: 'daily', label: 'Désamorcer le Noyau une fois', stat: 'defuses', goal: 1 },
  d_ult2:     { kind: 'daily', label: 'Utiliser 2 ultimes', stat: 'ults', goal: 2 },
  d_multi1:   { kind: 'daily', label: 'Faire une manche à 3 éliminations ou plus', stat: 'multi3', goal: 1 },
  d_mvp1:     { kind: 'daily', label: 'Être MVP d\'une partie', stat: 'mvp', goal: 1 },
  d_kills30:  { kind: 'daily', label: 'Réaliser 30 éliminations', stat: 'kills', goal: 30 },
  d_win2:     { kind: 'daily', label: 'Gagner 2 parties', stat: 'wins', goal: 2 },
  w_slide60:  { kind: 'weekly', label: 'Glisser 60 fois', stat: 'slides', goal: 60 },
  w_ads300:   { kind: 'weekly', label: 'Tirer 300 fois au viseur', stat: 'adsShots', goal: 300 },
  w_abil80:   { kind: 'weekly', label: 'Utiliser 80 capacités', stat: 'abilities', goal: 80 },
  w_ffa150:   { kind: 'weekly', label: '150 éliminations en Mêlée', stat: 'ffaKills', goal: 150 },
  w_assist40: { kind: 'weekly', label: '40 assistances', stat: 'assists', goal: 40 },
  w_plant10:  { kind: 'weekly', label: 'Poser le Noyau 10 fois', stat: 'plants', goal: 10 },
  w_mvp5:     { kind: 'weekly', label: 'Être MVP de 5 parties', stat: 'mvp', goal: 5 },
  w_knife10:  { kind: 'weekly', label: '10 éliminations au couteau', stat: 'knifeKills', goal: 10 },
};
export const QUEST_REWARD = { daily: { eclats: 120, xp: 250 }, weekly: { eclats: 500, xp: 1200 } };
export const QUESTS_PER = { daily: 3, weekly: 3 };

// ---------- succès ----------
// check(u) : u est le compte (stats, niveau, Elo, etc.)
export const ACHIEVEMENTS = [
  { id: 'first_win', label: 'Premier sang', desc: 'Gagner une partie', reward: 100, check: u => u.stats.wins >= 1 },
  { id: 'wins_50', label: 'Habitué de la victoire', desc: 'Gagner 50 parties', reward: 500, check: u => u.stats.wins >= 50 },
  { id: 'matches_100', label: 'Centurion', desc: 'Jouer 100 parties', reward: 500, check: u => u.stats.matches >= 100 },
  { id: 'kills_100', label: 'Chasseur', desc: '100 éliminations', reward: 150, check: u => u.stats.kills >= 100 },
  { id: 'kills_1000', label: 'Prédateur', desc: '1 000 éliminations', reward: 800, check: u => u.stats.kills >= 1000 },
  { id: 'hs_100', label: 'Tireur d\'élite', desc: '100 éliminations à la tête', reward: 400, title: 'tireur', check: u => (u.stats.hsKills || 0) >= 100 },
  { id: 'knife_25', label: 'Lame silencieuse', desc: '25 éliminations au couteau', reward: 400, title: 'lame', check: u => (u.stats.knifeKills || 0) >= 25 },
  { id: 'duel_10', label: 'Duelliste', desc: 'Gagner 10 duels', reward: 300, title: 'duelliste', check: u => u.stats.duelWins >= 10 },
  { id: 'ace_1', label: 'As', desc: 'Éliminer 5 ennemis dans une même manche', reward: 500, title: 'as', check: u => (u.stats.aces || 0) >= 1 },
  { id: 'multi_10', label: 'Carnage', desc: '10 manches à 3 éliminations ou plus', reward: 300, check: u => (u.stats.multi3 || 0) >= 10 },
  { id: 'plant_50', label: 'Démolisseur', desc: 'Poser le Noyau 50 fois', reward: 400, title: 'demolisseur', check: u => (u.stats.plants || 0) >= 50 },
  { id: 'defuse_25', label: 'Démineur', desc: 'Désamorcer le Noyau 25 fois', reward: 400, title: 'demineur', check: u => (u.stats.defuses || 0) >= 25 },
  { id: 'mvp_10', label: 'Joueur décisif', desc: 'Être MVP de 10 parties', reward: 500, title: 'mvp', check: u => (u.stats.mvps || 0) >= 10 },
  { id: 'dmg_100k', label: 'Artilleur', desc: 'Infliger 100 000 dégâts', reward: 600, check: u => (u.stats.dmg || 0) >= 100000 },
  { id: 'level_10', label: 'Confirmé', desc: 'Atteindre le niveau 10', reward: 300, check: u => levelOf(u.xp) >= 10 },
  { id: 'level_25', label: 'Vétéran', desc: 'Atteindre le niveau 25', reward: 800, title: 'veteran', check: u => levelOf(u.xp) >= 25 },
  { id: 'level_50', label: 'Légende vivante', desc: 'Atteindre le niveau 50', reward: 2000, title: 'legende', check: u => levelOf(u.xp) >= 50 },
  { id: 'streak_7', label: 'Fidèle', desc: '7 jours de connexion d\'affilée', reward: 300, title: 'fidele', check: u => (u.daily?.best || 0) >= 7 },
  { id: 'agents_all', label: 'Polyvalent', desc: 'Jouer une partie avec chaque agent', reward: 300, title: 'polyvalent', check: (u, ctx) => Object.keys(u.agentStats || {}).length >= ctx.agentCount },
  { id: 'maps_all', label: 'Explorateur', desc: 'Jouer sur toutes les cartes', reward: 300, title: 'explorateur', check: (u, ctx) => Object.keys(u.mapStats || {}).length >= ctx.mapCount },
  { id: 'elo_1200', label: 'Classé Or', desc: 'Atteindre 1 200 d\'Elo en duel', reward: 400, check: u => (u.eloPeak || 0) >= 1200 },
  { id: 'elo_1700', label: 'Éclipse', desc: 'Atteindre 1 700 d\'Elo en duel', reward: 1500, title: 'eclipse', check: u => (u.eloPeak || 0) >= 1700 },
  { id: 'friends_5', label: 'Bien entouré', desc: 'Avoir 5 amis', reward: 150, check: u => (u.friends || []).length >= 5 },
  { id: 'quests_50', label: 'Aventurier', desc: 'Terminer 50 quêtes', reward: 600, check: u => (u.stats.questsDone || 0) >= 50 },
  // 1.19 : collections de skins complètes (bonus d'Éclats et titre)
  ...SKIN_SETS.map(set => ({ id: 'set_' + setKey(set), label: `Collection ${set}`, desc: `Posséder les 10 skins de la collection ${set}`, reward: 800, title: 'set_' + setKey(set),
    check: u => SKINS.filter(s => s.set === set).every(s => (u.owned || []).includes(s.id)) })),
  // 1.87 : casier
  { id: 'cos_10', label: 'Styliste', desc: 'Posséder 10 objets du casier achetés ou gagnés', reward: 400, title: 'styliste', check: u => (u.cos?.owned || []).length >= 10 },
  { id: 'cos_30', label: 'Icône de mode', desc: 'Posséder 30 objets du casier achetés ou gagnés', reward: 1200, title: 'icone', check: u => (u.cos?.owned || []).length >= 30 },
  { id: 'album_5', label: 'Archiviste', desc: 'Récupérer 5 récompenses de l\'album de collection', reward: 800, title: 'archiviste', check: u => (u.cos?.album || []).length >= 5 },
  { id: 'sets_all', label: 'Grand collectionneur', desc: `Compléter les ${SKIN_SETS.length} collections de skins`, reward: 3000, title: 'collectionneur', check: u => SKINS.filter(s => s.set).every(s => (u.owned || []).includes(s.id)) },
];

// ---------- titres ----------
export const TITLES = {
  recrue: 'Recrue', tireur: 'Tireur d\'élite', lame: 'Lame silencieuse', duelliste: 'Duelliste', as: 'As',
  demolisseur: 'Démolisseur', demineur: 'Démineur', mvp: 'Joueur décisif', veteran: 'Vétéran', legende: 'Légende',
  fidele: 'Fidèle', polyvalent: 'Polyvalent', explorateur: 'Explorateur', eclipse: 'Éclipse', vengeur: 'Vengeur', faucon: 'Œil de faucon', remontada: 'Roi de la remontada',
  prestige1: 'Prestige I', prestige2: 'Prestige II', prestige3: 'Prestige III', prestige4: 'Prestige IV', prestige5: 'Prestige V', prestige6: 'Prestige VI', prestige7: 'Prestige VII', prestige8: 'Prestige VIII', prestige9: 'Prestige IX', prestige10: 'Prestige ultime',
  fondateur: 'Fondateur', champion: 'Champion', testeur: 'Testeur', collectionneur: 'Grand collectionneur', styliste: 'Styliste', icone: 'Icône de mode', archiviste: 'Archiviste',
  set_ocean: 'Seigneur des océans', set_volcan: 'Cœur de lave', set_foret: 'Gardien de la forêt', set_arctique: 'Roi des glaces', set_cyber: 'Cyber-légende',
  set_desert: 'Nomade des sables', set_royal: 'Altesse', set_sauvage: 'Bête sauvage', set_retro: 'Icône rétro', set_cosmos: 'Voyageur cosmique',
  // 1.28
  set_tempete: 'Maître de l\'orage', set_jardinzen: 'Sage du jardin', set_mecanique: 'Ingénieur en chef', set_confiserie: 'Roi des bonbons', set_mythes: 'Héros des légendes', set_gothique: 'Seigneur de la nuit', set_tropical: 'Roi des îles', set_cristaux: 'Joaillier', set_militaire: 'Commandant', set_aube: 'Gardien de l\'aube',
  // 1.29
  set_pirates: 'Capitaine des mers', set_samourai: 'Ronin', set_egypte: 'Pharaon', set_vikings: 'Jarl', set_steampunk: 'Inventeur', set_bonbonsacides: 'Roi acide', set_abysses: 'Seigneur des profondeurs', set_desertdesel: 'Errant du sel', set_neonretro: 'Icône néon', set_fantasy: 'Archimage', set_espaceprofond: 'Explorateur stellaire', set_junglesauvage: 'Prédateur', set_glaceeternelle: 'Souverain du froid', set_urbain: 'Roi de la rue', set_fruits: 'Gourmet', set_heraldique: 'Chevalier', set_rouages: 'Horloger', set_volcanssousmarins: 'Forgeron des abysses', set_opera: 'Maestro', set_electrique: 'Maître des volts',
  // 1.82 : titres des collections (anciennes sans titre + 50 nouvelles)
  set_hologramme: "Être de lumière", set_lavevivante: "Cœur de magma", set_aurores: "Danseur boréal", set_arcade: "Roi de l'arcade", set_tempeteelectrique: "Seigneur de la foudre",
  set_abysseslumineux: "Lueur des profondeurs", set_nebuleuse: "Enfant des étoiles", set_cyberpunk: "Mercenaire du futur", set_espritglace: "Âme de glace", set_jardinenchante: "Fée des jardins",
  set_dragon: "Dompteur de dragons", set_ombre: "Maître des ombres", set_orliquide: "Midas", set_synthwave: "Pilote de la nuit", set_toxique: "Irradié",
  set_cosmique: "Entité cosmique", set_prisme: "Prismatique", set_esprits: "Chuchoteur d'esprits", set_mecha: "Pilote de mécha", set_royaumeceleste: "Séraphin céleste",
  set_feuxdartifice: "Artificier", set_forge: "Maître forgeron", set_pixel8bits: "Héros 8 bits", set_perlesnacre: "Perle rare", set_codesource: "Hacker légendaire",
  set_plumage: "Paon royal", set_runesanciennes: "Gardien des runes", set_mosaique: "Mosaïste", set_curs: "Bourreau des cœurs", set_ebeneerable: "Ébéniste",
  set_sucredorge: "Lutin gourmand", set_biolab: "Biologiste fou", set_rayonsdesoleil: "Enfant du soleil", set_nuitdhalloween: "Roi des citrouilles", set_cieldereve: "Rêveur des nuages",
  set_lowpoly: "Polygone d'or", set_recifcorallien: "Gardien du récif", set_sousboisluminescent: "Druide", set_papillons: "Charmeur de papillons", set_reptiles: "Charmeur de serpents",
  set_graffiti: "Artiste de rue", set_rocknroll: "Rock star", set_disco: "Roi de la piste", set_echiquier: "Grand maître", set_artdeco: "Magnat",
  set_templedejade: "Gardien de jade", set_ruche: "Reine des abeilles", set_eclipsetotale: "Porteur d'éclipse", set_averse: "Danseur sous la pluie", set_joyauxdelacouronne: "Collectionneur de gemmes",
  set_stationorbitale: "Commandant de bord", set_savanedoree: "Roi de la savane", set_cafe: "Barista", set_origami: "Plieur de papier", set_vitrail: "Maître verrier",
  set_encredechine: "Calligraphe", set_fluo: "Roi de la rave", set_trounoir: "Dévoreur d'étoiles", set_pulldenoel: "Roi du pull moche", set_fetedeslanternes: "Porteur de lumière",
  set_lasers: "As du laser", set_forcesspeciales: "Opérateur d'élite", set_palaisdemarbre: "Mécène", set_toutmignon: "Trop mignon", set_popart: "Icône pop",
  set_terresdesolees: "Survivant", set_carnaval: "Arlequin", set_phenix: "Phénix renaissant", set_porcelaine: "Porcelaine fine", set_grandprix: "Pilote de légende",
};
// titres attribuables uniquement par l'équipe
export const STAFF_TITLES = ['fondateur', 'champion', 'testeur'];

// ---------- rangs Elo (duel) ----------
export const ELO_START = 1000;
export const RANKS = [
  { id: 'fer', name: 'Fer', min: 0, color: '#8a8f99', reward: 0 },
  { id: 'bronze', name: 'Bronze', min: 900, color: '#c98a4b', reward: 100 },
  { id: 'argent', name: 'Argent', min: 1050, color: '#c9d1dd', reward: 200 },
  { id: 'or', name: 'Or', min: 1200, color: '#ffcf5a', reward: 400 },
  { id: 'platine', name: 'Platine', min: 1350, color: '#5fe3d0', reward: 700 },
  { id: 'diamant', name: 'Diamant', min: 1500, color: '#7fb2ff', reward: 1000 },
  { id: 'eclipse', name: 'Éclipse', min: 1700, color: '#b98cff', reward: 1500 },
];
export const rankOf = elo => { let r = RANKS[0]; for (const k of RANKS) if ((elo ?? ELO_START) >= k.min) r = k; return r; };

// Bonus de connexion quotidien (jour 1 à 7 de la série)
export const DAILY_BONUS = [50, 75, 100, 125, 150, 200, 400];

// Messages radio rapides (envoyés à l'équipe)
export const RADIO = ['Besoin d\'aide !', 'On attaque le site A', 'On attaque le site B', 'Ennemi repéré ici !', 'Attendez, je regroupe', 'Bien joué !', 'Je couvre', 'Noyau posé, défendez-le !'];

export const REPORT_REASONS = { cheat: 'Triche', behavior: 'Comportement toxique', chat: 'Insultes / chat', grief: 'Antijeu', name: 'Pseudo inapproprié', other: 'Autre' };

// maîtrise d'un agent (1.15) : niveau 1 à 10 selon les parties, victoires et éliminations jouées avec lui
const MASTERY_STEPS = [0, 20, 50, 100, 170, 260, 380, 530, 720, 950];
export function masteryOf(a) {
  const pts = Math.round((a?.kills || 0) + (a?.matches || 0) * 4 + (a?.wins || 0) * 6);
  let level = 1; while (level < 10 && pts >= MASTERY_STEPS[level]) level++;
  return { level, pts, next: level < 10 ? MASTERY_STEPS[level] : null, prev: MASTERY_STEPS[level - 1] };
}
