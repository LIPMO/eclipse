// Menu de paramètres complet (utilisé dans le lobby et en jeu depuis le menu pause).
import { profile, save, DEFAULT_SETTINGS, DEFAULT_KEYS } from './store.js';
import * as SFX from './audio.js';
import { TIERS, PRESET_TIER, applyTier, prepareQuality, isAuto, menuTier, pixelRatio, device, mem, testDevice, touchScreen } from './quality.js';

// ---------- sons importés (MP3) : rangés dans le navigateur (IndexedDB), jamais envoyés au serveur (1.29) ----------
const SND_MAX = 1.5 * 1024 * 1024;
function sndDb() {
  return new Promise((ok, ko) => { try { const r = indexedDB.open('eclipse_sounds', 1); r.onupgradeneeded = () => r.result.createObjectStore('s'); r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); } catch (e) { ko(e); } });
}
async function sndTx(mode, fn) { const db = await sndDb(); return new Promise((ok, ko) => { const tx = db.transaction('s', mode); const st = tx.objectStore('s'); const r = fn(st); tx.oncomplete = () => ok(r?.result); tx.onerror = () => ko(tx.error); }); }
export async function loadCustomSounds() {
  for (const slot of ['hit', 'kill']) { try { const b = await sndTx('readonly', st => st.get(slot)); if (b) SFX.setCustomSound(slot, b); } catch { /* stockage indisponible */ } }
}
async function saveCustomSound(slot, buf) { await sndTx('readwrite', st => (buf ? st.put(buf, slot) : st.delete(slot))); SFX.setCustomSound(slot, buf); }

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const S = () => profile.settings;

// ---------- noms des touches ----------
let layoutMap = null;
if (navigator.keyboard && navigator.keyboard.getLayoutMap) navigator.keyboard.getLayoutMap().then(m => { layoutMap = m; }).catch(() => {});
// 1.89 : Firefox et Safari ne donnent pas la disposition du clavier : AZERTY supposé pour un navigateur en français de France
// ou de Belgique, puis corrigé dès la première frappe (la lettre réellement tapée fait foi)
const learned = new Map();
if (/^fr(-(FR|BE|LU|MC))?$/i.test(navigator.language || '')) for (const [c, k] of [['KeyW', 'Z'], ['KeyZ', 'W'], ['KeyA', 'Q'], ['KeyQ', 'A'], ['Semicolon', 'M'], ['KeyM', ',']]) learned.set(c, k);
window.addEventListener('keydown', e => { if (!layoutMap && /^(Key|Semicolon|Comma)/.test(e.code) && e.key?.length === 1 && !e.altKey && !e.ctrlKey && !e.metaKey) learned.set(e.code, e.key.toUpperCase()); }, true);
const SPECIAL = {
  Space: 'Espace', ShiftLeft: 'Maj G', ShiftRight: 'Maj D', ControlLeft: 'Ctrl G', ControlRight: 'Ctrl D', AltLeft: 'Alt', AltRight: 'Alt Gr',
  Tab: 'Tab', Enter: 'Entrée', Backspace: 'Retour', CapsLock: 'Verr. Maj', Escape: 'Échap', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→',
  Mouse0: 'Clic gauche', Mouse1: 'Clic molette', Mouse2: 'Clic droit', Mouse3: 'Souris 4', Mouse4: 'Souris 5', Backquote: '²',
};
export function keyName(code) {
  if (!code) return '—';
  if (SPECIAL[code]) return SPECIAL[code];
  if (/^Digit\d$/.test(code)) return code.slice(5); // « 1 » plutôt que « & » sur un clavier AZERTY
  const ch = layoutMap ? layoutMap.get(code) : learned.get(code);
  if (ch) return ch.toUpperCase();
  return code.replace(/^Key/, '').replace(/^Digit/, '').replace(/^Numpad/, 'Pavé ');
}

export const ACTIONS = [
  ['forward', 'Avancer'], ['back', 'Reculer'], ['left', 'Gauche'], ['right', 'Droite'],
  ['jump', 'Sauter'], ['crouch', 'S\'accroupir'], ['walk', 'Marcher (silencieux)'],
  ['fire', 'Tirer'], ['scope', 'Viseur / lunette'], ['reload', 'Recharger'],
  ['slot1', 'Arme principale'], ['slot2', 'Arme secondaire'], ['slot3', 'Couteau'], ['bag1', 'Sac à dos : emplacement 1 (Battle Royale)'], ['bag2', 'Sac à dos : emplacement 2'], ['bag3', 'Sac à dos : emplacement 3'], ['potHeal', 'Potion de soin (Battle Royale)'], ['potShield', 'Potion de bouclier (Battle Royale)'], ['nade', 'Grenade (Battle Royale)'],
  ['abilityQ', 'Capacité 1'], ['abilityE', 'Capacité 2'], ['ult', 'Ultime'],
  ['interact', 'Poser / désamorcer'], ['buy', 'Menu d\'achat'], ['scoreboard', 'Tableau des scores'], ['chat', 'Chat (tous)'],
  ['teamChat', 'Chat d\'équipe'], ['radio', 'Messages radio'], ['mark', 'Marquer une position (ping)'], ['emote', 'Émotes'], ['inspect', 'Inspecter l\'arme'], ['react', 'Féliciter un coéquipier (👏)'],
  ['drop', 'Lâcher l\'arme en main'], ['lastWeapon', 'Arme précédente'], ['bigMap', 'Grande carte (maintenir)'], ['ready', 'Prêt (phase d\'achat) / défi de visée'], ['rebuy', 'Racheter l\'équipement précédent'], ['melee', 'Coup de crosse (attaque rapide au corps à corps)'], ['spray', 'Graffiti (casier)'], ['muteAll', 'Couper / remettre tout le son']
];

// ---------- viseur ----------
export function applyCrosshair(el, s = S(), extraGap = 0) {
  const [t, b, l, r, d] = ['.c-t', '.c-b', '.c-l', '.c-r', '.c-d'].map(q => el.querySelector(q));
  const len = Math.round(s.chLen), th = Math.max(1, Math.round(s.chThick));
  const gap = Math.round(s.chGap); // réticule fixe (1.27.3) : il ne bouge plus jamais
  const half = Math.floor(th / 2);
  const shadow = s.chOutline ? `0 0 0 ${s.chOutlineW}px rgba(0,0,0,${s.chOutlineOp})` : 'none';
  const show = s.chInner && len > 0;
  const common = (e, vis) => { e.style.background = s.chColor; e.style.opacity = s.chOp; e.style.boxShadow = shadow; e.style.display = vis ? 'block' : 'none'; };
  for (const e of [t, b]) { common(e, show); e.style.width = th + 'px'; e.style.height = len + 'px'; e.style.left = -half + 'px'; e.style.top = e.style.bottom = ''; }
  t.style.top = -(gap + len) + 'px';
  b.style.top = gap + 'px';
  if (s.chT) t.style.display = 'none';
  for (const e of [l, r]) { common(e, show); e.style.height = th + 'px'; e.style.width = len + 'px'; e.style.top = -half + 'px'; e.style.left = e.style.right = ''; }
  l.style.left = -(gap + len) + 'px';
  r.style.left = gap + 'px';
  const ds = Math.max(1, Math.round(s.chDotSize));
  common(d, s.chDot);
  d.style.width = d.style.height = ds + 'px';
  d.style.left = d.style.top = -Math.floor(ds / 2) + 'px';
}

const CH_KEYS = ['chColor', 'chOp', 'chOutline', 'chOutlineOp', 'chOutlineW', 'chDot', 'chDotSize', 'chInner', 'chLen', 'chThick', 'chGap', 'chT', 'chDynamic'];
const PRESETS = {
  'Par défaut': {},
  'Point': { chInner: false, chDot: true, chDotSize: 4, chColor: '#ffffff' },
  'Croix fine': { chLen: 5, chThick: 1, chGap: 3, chColor: '#00ff66', chOutline: false },
  'Grande croix': { chLen: 12, chThick: 3, chGap: 6, chColor: '#ffe500' },
  'Style T': { chT: true, chLen: 8, chGap: 3, chColor: '#ff4fd8', chDot: true, chDotSize: 2 },
  'Collé': { chLen: 4, chThick: 2, chGap: 0, chColor: '#00e5ff', chDynamic: false },
};
function crosshairCode() {
  const o = {}; for (const k of CH_KEYS) o[k] = S()[k];
  return 'ECL1-' + btoa(JSON.stringify(o));
}
function importCode(code) {
  try {
    const o = JSON.parse(atob(String(code).trim().replace(/^ECL1-/, '')));
    for (const k of CH_KEYS) if (k in o && typeof o[k] === typeof DEFAULT_SETTINGS[k]) S()[k] = o[k];
    return true;
  } catch { return false; }
}

// ---------- description des sections ----------
const SECTIONS = [
  { id: 'lang', title: 'Langue', items: [
    { k: 'lang', t: 'select', label: 'Langue du jeu', opts: [['fr', 'Français'], ['en', 'English']], hint: 'Menus, partie, messages du serveur. Change aussitôt, sans recharger.' },
  ] },
  { id: 'mouse', title: 'Souris', items: [
    { k: 'sens', t: 'range', label: 'Sensibilité', min: 0.05, max: 5, step: 0.01, num: true },
    { k: 'rawInput', t: 'toggle', label: 'Entrée souris brute', hint: 'Mouvements de la souris sans l\'accélération de Windows : visée plus précise et un peu moins de latence (prend effet au prochain clic dans le jeu)' },
    { k: 'sensY', t: 'range', label: 'Multiplicateur vertical', min: 0.3, max: 2, step: 0.05, num: true, hint: '1 = même vitesse à la verticale qu\'à l\'horizontale' },
    { k: 'scopeSens', t: 'range', label: 'Multiplicateur au viseur et en lunette', min: 0.2, max: 2, step: 0.05, num: true, hint: '1 = même vitesse de visée qu\'en vue normale (corrigée du zoom)' },
    { k: 'invertY', t: 'toggle', label: 'Inverser l\'axe vertical' },
    { k: 'crouchToggle', t: 'toggle', label: 'Accroupi en mode bascule', hint: 'Un appui pour s\'accroupir, un autre pour se relever' },
    { k: 'slideTilt', t: 'toggle', label: 'Inclinaison de la caméra pendant la glissade' },
    { k: 'adsZoomMul', t: 'range', label: 'Zoom du viseur', min: 0, max: 2, step: 0.1, num: true, hint: '0 = pas de zoom, 1 = normal, 2 = double' },
    { k: 'slide', t: 'toggle', label: 'Glissade (s\'accroupir en courant)', hint: 'En courant, la touche s\'accroupir lance une glissade : plus petit et plus rapide, mais moins précis. Saute pendant la glissade pour garder l\'élan.' },
    { k: 'walkToggle', t: 'toggle', label: 'Marche silencieuse en mode bascule' },
    { k: 'scopeHold', t: 'toggle', label: 'Viseur et lunette : maintenir le bouton', hint: 'Désactivé : un clic pour viser, un autre pour arrêter' },
    { k: 'medalClips', t: 'toggle', label: 'Clips automatiques Medal (launcher)', hint: 'Dans le launcher : chaque moment fort est envoyé à Medal s\'il est installé (clé à mettre dans les paramètres du launcher)' },
    { k: 'wallJump', t: 'toggle', label: 'Saut mural', hint: 'En l\'air contre un mur, appuie sur Espace pour rebondir (2 fois au plus avant de toucher le sol)' },
    { k: 'autoReload', t: 'toggle', label: 'Rechargement automatique quand le chargeur est vide' },
  ] },
  { id: 'pad', title: 'Manette', custom: 'pad', items: [
    { k: 'gpSens', t: 'range', label: 'Sensibilité de la visée', min: 0.2, max: 3, step: 0.05, num: true },
    { k: 'gpSensY', t: 'range', label: 'Multiplicateur vertical', min: 0.3, max: 2, step: 0.05, num: true },
    { k: 'gpInvert', t: 'toggle', label: 'Inverser l\'axe vertical' },
    { k: 'gpDeadzone', t: 'range', label: 'Zone morte des sticks', min: 0.05, max: 0.4, step: 0.01, pct: true, hint: 'Augmente-la si la visée bouge toute seule' },
    { k: 'gpAimAssist', t: 'toggle', label: 'Aide à la visée légère', hint: 'Ralentit un peu la visée quand le viseur passe sur un ennemi visible' },
    { k: 'gpVibration', t: 'toggle', label: 'Vibrations', hint: 'Quand tu tires, touches ou reçois des dégâts (si la manette le permet)' },
  ] },
  { id: 'keys', title: 'Touches', custom: 'keys' },
  { id: 'crosshair', title: 'Viseur', custom: 'crosshair', items: [
    { k: 'chColor', t: 'color', label: 'Couleur' },
    { k: 'chOp', t: 'range', label: 'Opacité', min: 0.1, max: 1, step: 0.05, pct: true },
    { k: 'chInner', t: 'toggle', label: 'Afficher les traits' },
    { k: 'chLen', t: 'range', label: 'Longueur des traits', min: 1, max: 20, step: 1, unit: ' px' },
    { k: 'chThick', t: 'range', label: 'Épaisseur', min: 1, max: 8, step: 1, unit: ' px' },
    { k: 'chGap', t: 'range', label: 'Écart au centre', min: 0, max: 20, step: 1, unit: ' px' },
    { k: 'chT', t: 'toggle', label: 'Style T (sans trait du haut)' },
    { k: 'chDot', t: 'toggle', label: 'Point central' },
    { k: 'chDotSize', t: 'range', label: 'Taille du point', min: 1, max: 8, step: 1, unit: ' px' },
    { k: 'chOutline', t: 'toggle', label: 'Contour' },
    { k: 'chOutlineW', t: 'range', label: 'Épaisseur du contour', min: 1, max: 3, step: 1, unit: ' px' },
    { k: 'chOutlineOp', t: 'range', label: 'Opacité du contour', min: 0.1, max: 1, step: 0.05, pct: true },
  ] },
  { id: 'video', title: 'Vidéo', items: [
    { k: 'gfxPreset', t: 'select', label: 'Préréglage graphique', opts: [['auto', '✨ Automatique (recommandé)'], ['low', 'Bas (le plus fluide)'], ['medium', 'Moyen'], ['high', 'Haut'], ['ultra', 'Ultra'], ['extreme', 'Extrême (PC puissant)'], ['custom', 'Personnalisé']], hint: 'Automatique : le jeu teste ton appareil, puis ajuste l\'image pendant la partie pour rester fluide' },
    { k: 'gfxGoal', t: 'select', label: 'Priorité', only: 'auto', opts: [['fluid', 'Fluidité'], ['balanced', 'Équilibré'], ['beauty', 'Beauté']], hint: 'Ce que le mode automatique favorise' },
    { t: 'device' },
    { k: 'fpsCap', t: 'select', label: 'Verrouiller les images par seconde', opts: [['auto', 'Écran (recommandé)'], ['30', '30 FPS'], ['60', '60 FPS'], ['75', '75 FPS'], ['90', '90 FPS'], ['120', '120 FPS'], ['144', '144 FPS'], ['165', '165 FPS'], ['240', '240 FPS'], ['0', 'Illimitée (déconseillé)']], hint: 'Trop d\'images par seconde saturent la carte graphique et font saccader le jeu. « Écran » suit la fréquence de ton écran (144 au maximum si la synchro est coupée). Bloque à 60 si ton ordinateur chauffe ou rame.' },
        { k: 'fov', t: 'range', label: 'Champ de vision horizontal', min: 80, max: 120, step: 1, unit: '°', num: true },
    { k: 'vmFov', t: 'range', label: 'Champ de vision de l\'arme', min: 45, max: 85, step: 1, unit: '°' },
    { t: 'group', label: 'Réglages avancés', hint: 'En changer un passe en « Personnalisé » : le jeu n\'ajuste plus rien tout seul.' },
    { k: 'renderScale', t: 'range', label: 'Résolution de rendu', min: 0.5, max: 2, step: 0.05, pct: true, hint: 'Baisse-la pour gagner des FPS. Au-dessus de 100 % : suréchantillonnage, image ultra nette (très gourmand)' },
    { k: 'ultraTex', t: 'toggle', label: 'Textures ultra détaillées', hint: 'Textures des cartes 2 fois plus fines (inclus dans Extrême). Appliqué à la prochaine partie' },
    { k: 'dynRes', t: 'toggle', label: 'Résolution dynamique', hint: 'Baisse un peu la définition seulement quand ça rame (grosses fusillades, fumées), pour garder les FPS visés. Remonte toute seule ensuite.' },
    { k: 'dynResTarget', t: 'select', label: 'FPS visés (résolution dynamique)', opts: [['60', '60'], ['90', '90'], ['120', '120'], ['144', '144'], ['165', '165'], ['240', '240']] },
    { k: 'brightness', t: 'range', label: 'Luminosité', min: 0.6, max: 1.6, step: 0.05, pct: true },
    { k: 'quality', t: 'select', label: 'Détail des décors et des personnages', opts: [['high', 'Haut'], ['medium', 'Moyen'], ['low', 'Bas']], hint: 'Appliqué à la prochaine partie' },
    { k: 'shadows', t: 'select', label: 'Ombres', opts: [['live', 'En direct (gourmand)'], ['fixed', 'Fixes (rapide)'], ['off', 'Aucune']], hint: 'Fixes : les ombres des bâtiments sont calculées une seule fois, les joueurs ont une ombre simple. Appliqué à la prochaine partie' },
    { k: 'surf', t: 'select', label: 'Matières', opts: [['full', 'Complètes (reflets, relief)'], ['lite', 'Simples (rapide)']], hint: 'Appliqué à la prochaine partie' },
    { k: 'ao', t: 'toggle', label: 'Occlusion ambiante (GTAO)', hint: 'Ombres de contact réalistes dans les coins, sous les objets et contre les murs (une partie de ce qu\'apporte le ray tracing). Gourmand : carte graphique récente conseillée.' },
    { k: 'eventFx', t: 'toggle', label: 'Décor des événements (Noël, Halloween…)', hint: 'Neige, confettis, chapeaux des personnages, sapins et citrouilles sur les cartes pendant les événements. Appliqué à la prochaine partie.' },
    { k: 'introAuto', t: 'toggle', label: 'Intro des nouvelles saisons', hint: 'Petite vidéo de présentation à l\'arrivée d\'une nouvelle saison (une seule fois). Elle se revoit depuis le bandeau du menu JOUER.' },
    { k: 'grass', t: 'toggle', label: 'Herbe et cailloux au sol', hint: 'Herbe qui bouge au vent sur les cartes vertes, cailloux sur le sable (ne cache jamais les joueurs). Appliqué à la prochaine partie' },
    { k: 'sunRays', t: 'toggle', label: 'Rayons de soleil', hint: 'La lumière du soleil diffuse entre les murs et les bâtiments (cartes de jour).' },
    { k: 'superRes', t: 'select', label: 'Super résolution', opts: [['off', 'Désactivée'], ['quality', 'Qualité (77 %)'], ['balanced', 'Équilibrée (67 %)'], ['perf', 'Performance (50 %)']], hint: 'L\'image est calculée en plus petit puis agrandie avec un filtre de netteté (même principe que le FSR 1 d\'AMD) : beaucoup plus de FPS, presque la même netteté. L\'arme reste en pleine résolution.' },
    { k: 'sharpness', t: 'range', label: 'Netteté de la super résolution', min: 0, max: 1, step: 0.05, pct: true },
    { k: 'bloom', t: 'toggle', label: 'Halo lumineux (bloom) et vignettage', hint: 'Les lumières, néons et tirs rayonnent. Gourmand sur téléphone et tablette' },
    { k: 'grading', t: 'toggle', label: 'Étalonnage cinéma', hint: 'Couleurs plus riches et contrastées, teinte propre à chaque carte (avec le halo lumineux)' },
    { k: 'fxaa', t: 'toggle', label: 'Anticrénelage FXAA', hint: 'Lisse les bords en escalier (avec le halo lumineux), quasiment sans perte de fluidité' },
    { k: 'relief', t: 'toggle', label: 'Relief des surfaces', hint: 'Briques, dalles et caisses en relief, ombre au pied des murs. Appliqué à la prochaine partie' },
    { k: 'particles', t: 'toggle', label: 'Particules d\'ambiance', hint: 'Poussière dans l\'air de jour, lucioles la nuit' },
  ] },
  { id: 'hud', title: 'Interface', items: [
    { k: 'minimap', t: 'toggle', label: 'Afficher la mini-carte' },
    { k: 'hitmarker', t: 'toggle', label: 'Marqueur de touche' },
    { k: 'killcam', t: 'toggle', label: 'Killcam (revoir les 3 dernières secondes avant ta mort)' },
    { k: 'fps', t: 'toggle', label: 'Afficher les FPS' },
    { k: 'bob', t: 'toggle', label: 'Balancement de l\'arme en marchant' },
    { k: 'dynMove', t: 'select', label: 'Mouvements dynamiques', opts: [['off', 'Désactivés'], ['light', 'Légers'], ['normal', 'Normaux'], ['strong', 'Forts']], hint: 'L\'arme suit tes virages et penche quand tu te déplaces de côté, la caméra s\'incline légèrement ; les autres joueurs tournent la tête et le buste avant les jambes' },
    { k: 'leftHand', t: 'toggle', label: 'Arme à gauche' },
    { k: 'enemyColor', t: 'select', label: 'Couleur des ennemis', opts: [['#ff4f6d', 'Rouge'], ['#ffd400', 'Jaune (daltonisme)'], ['#c04dff', 'Violet (daltonisme)']] },
    { k: 'allyColor', t: 'select', label: 'Couleur des alliés', opts: [['#19e3c4', 'Turquoise'], ['#3d8bff', 'Bleu'], ['#7dff6b', 'Vert'], ['#ffffff', 'Blanc']], hint: 'Appliquée à la prochaine partie' },
    { k: 'hudScale', t: 'range', label: 'Taille de l\'interface en partie', min: 0.7, max: 1.3, step: 0.05, pct: true },
    { k: 'damageNumbers', t: 'toggle', label: 'Afficher les dégâts infligés (chiffres)' },
    { k: 'dmgNumPos', t: 'select', label: 'Position des chiffres de dégâts', opts: [['target', 'Au-dessus de la cible'], ['crosshair', 'Près du viseur']] },
    { k: 'netGraph', t: 'toggle', label: 'Graphique réseau (ping et FPS)' },
    { k: 'confirmQuit', t: 'toggle', label: 'Demander confirmation avant de quitter une partie' },
    { k: 'minimapRotate', t: 'toggle', label: 'Mini-carte qui tourne avec toi' },
    { k: 'minimapZoom', t: 'range', label: 'Zoom de la mini-carte', min: 1, max: 2.5, step: 0.1, pct: true },
    { k: 'heardOnMap', t: 'toggle', label: 'Ennemis entendus sur la mini-carte', hint: 'Les pas ennemis proches apparaissent en cercles pâles' },
    { k: 'allyTags', t: 'toggle', label: 'Nom et PV des coéquipiers', hint: 'Affiche le nom et la barre de vie (et l\'armure en bleu) au-dessus de la tête de tes coéquipiers' },
    { k: 'chEnemy', t: 'toggle', label: 'Viseur rouge sur un ennemi', hint: 'Le viseur change de couleur quand il passe sur un ennemi visible' },
    { k: 'lowAmmoWarn', t: 'toggle', label: 'Alerte de munitions faibles' },
    { k: 'roundBeeps', t: 'toggle', label: 'Bips des 10 dernières secondes de la manche' },
    { k: 'dmgReport', t: 'toggle', label: 'Rapport des dégâts de la manche', hint: 'Dégâts donnés et reçus par adversaire, à ta mort et en fin de manche' },
    { k: 'sightColor', t: 'select', label: 'Couleur du point du viseur', opts: [['red', 'Rouge'], ['green', 'Vert'], ['blue', 'Bleu'], ['yellow', 'Jaune'], ['pink', 'Rose'], ['white', 'Blanc']] },
    { k: 'showSpeed', t: 'toggle', label: 'Compteur de vitesse (m/s)' },
    { k: 'showClock', t: 'toggle', label: 'Horloge (heure réelle)' },
    { k: 'hideEmotes', t: 'toggle', label: 'Masquer les émotes des autres joueurs' },
  ] },
  { id: 'chat', title: 'Chat', items: [
    { k: 'chatMode', t: 'select', label: 'Messages affichés en partie', opts: [['all', 'Tous'], ['team', 'Mon équipe uniquement'], ['off', 'Aucun (chat masqué)']], hint: 'Les messages du système et de la modération restent affichés' },
    { k: 'chatSize', t: 'range', label: 'Taille du texte du chat', min: 0.8, max: 1.5, step: 0.05, pct: true },
  ] },
  { id: 'access', title: 'Accessibilité', items: [
    { k: 'colorblind', t: 'select', label: 'Filtre daltonien', opts: [['none', 'Aucun'], ['protan', 'Protanopie (rouge)'], ['deutan', 'Deutéranopie (vert)'], ['tritan', 'Tritanopie (bleu)']], hint: 'Corrige les couleurs du jeu pour mieux distinguer alliés et ennemis' },
    { k: 'reduceMotion', t: 'toggle', label: 'Réduire les mouvements', hint: 'Sans secousses de caméra, sans balancement de l\'arme et avec moins d\'animations' },
    { k: 'uiFont', t: 'range', label: 'Taille du texte des menus', min: 0.85, max: 1.4, step: 0.05, pct: true, hint: 'Agrandit tous les textes et boutons du menu principal' },
    { k: 'readableFont', t: 'toggle', label: 'Lecture simple', hint: 'Police plus lisible, lettres et lignes plus espacées (aide à la lecture, dyslexie)' },
    { k: 'menuTheme', t: 'select', label: 'Thème du menu', opts: [['dark', 'Sombre'], ['light', 'Clair']], hint: 'Le jeu lui-même reste sombre' },
    { k: 'highContrast', t: 'toggle', label: 'Contraste élevé', hint: 'Textes plus clairs, bordures plus visibles et image de jeu plus contrastée' },
    { k: 'soundRing', t: 'toggle', label: 'Visualisation des sons', hint: 'Un arc autour du viseur montre d\'où viennent les pas (blanc), les tirs (rouge), les capacités (violet) et les marqueurs (jaune)' },
    { k: 'subtitles', t: 'toggle', label: 'Sous-titres des sons importants', hint: 'Affiche « Pas ennemis → », « Tir ennemi ← », explosions, capacités… avec leur direction' },
    { k: 'shakeAmount', t: 'range', label: 'Intensité des secousses de caméra', min: 0, max: 1, step: 0.05, pct: true, hint: '0 % = aucune secousse' },
    { k: 'noFlash', t: 'toggle', label: 'Atténuer les flashs lumineux', hint: 'Les aveuglements deviennent un voile sombre au lieu d\'un écran blanc' },
    { k: 'streamer', t: 'toggle', label: 'Mode streamer', hint: 'Masque les pseudos des autres joueurs et les codes de salon' },
  ] },
  { id: 'notifs', title: 'Notifications', items: [
    { k: 'notifFriends', t: 'toggle', label: 'Amis (demandes et messages privés)' },
    { k: 'notifFriendOnline', t: 'toggle', label: 'Quand un ami se connecte' },
    { k: 'notifInvite', t: 'toggle', label: 'Invitations dans un salon' },
    { k: 'notifClan', t: 'toggle', label: 'Clan (invitations)' },
    { k: 'notifTour', t: 'toggle', label: 'Nouveaux tournois', hint: 'L\'avis « ton match est prêt » reste toujours affiché' },
    { k: 'notifSound', t: 'toggle', label: 'Son des notifications' },
  ] },
  { id: 'audio', title: 'Audio', items: [
    { k: 'vol', t: 'range', label: 'Volume général', min: 0, max: 1, step: 0.05, pct: true },
    { k: 'hitSound', t: 'toggle', label: 'Son de touche' },
    { k: 'fxSounds', t: 'toggle', label: 'Sons de touche et d\'élimination au choix', hint: 'Désactivé : les sons classiques du jeu' },
    { k: 'hitPreset', t: 'select', label: 'Son de touche choisi', opts: [...SFX.HIT_PRESETS, ['custom', '🎵 Mon son (MP3)']], hint: 'À chaque balle qui touche (plus aigu à la tête)' },
    { k: 'killSound', t: 'select', label: 'Son d\'élimination choisi', opts: [['classic', 'Classique'], ...SFX.KILL_PRESETS, ['custom', '🎵 Mon son (MP3)'], ['off', 'Aucun']] },
    { k: '_sndHit', t: 'sound', slot: 'hit', label: 'Mon son de touche (MP3)', hint: 'Importe un fichier audio (1,5 Mo au plus, 3 s jouées au plus), puis choisis « Mon son » ci-dessus' },
    { k: '_sndKill', t: 'sound', slot: 'kill', label: 'Mon son d\'élimination (MP3)' },
    { k: 'volWeapons', t: 'range', label: 'Volume : armes et dégâts', min: 0, max: 1.5, step: 0.05, pct: true },
    { k: 'volSteps', t: 'range', label: 'Volume : pas et déplacements', min: 0, max: 1.5, step: 0.05, pct: true },
    { k: 'volAbilities', t: 'range', label: 'Volume : capacités et explosions', min: 0, max: 1.5, step: 0.05, pct: true },
    { k: 'volUi', t: 'range', label: 'Volume : interface (manches, séries, niveaux)', min: 0, max: 1.5, step: 0.05, pct: true },
    { k: 'volNotif', t: 'range', label: 'Volume : notifications et marqueurs', min: 0, max: 1.5, step: 0.05, pct: true },
  ] },
  { id: 'touch', title: 'Tactile', items: [
    { k: 'touchSens', t: 'range', label: 'Sensibilité de la visée au doigt', min: 0.2, max: 3, step: 0.05, num: true, hint: 'Téléphone et tablette' },
    { k: 'touchSize', t: 'range', label: 'Taille des boutons', min: 0.7, max: 1.4, step: 0.05, pct: true },
    { k: 'touchOpacity', t: 'range', label: 'Opacité des boutons', min: 0.2, max: 1, step: 0.05, pct: true },
    { k: 'touchLeft', t: 'toggle', label: 'Mode gaucher (joystick à droite, boutons à gauche)' },
  ] },
  ...(typeof window !== 'undefined' && window.eclipseLauncher?.launcherSettings ? [{ id: 'launcher', title: 'Launcher', custom: 'launcher', items: [] }] : []),
  { id: 'profiles', title: 'Profils', custom: 'profiles', items: [
    { k: 'syncAccount', t: 'toggle', label: 'Sauvegarder mes paramètres sur mon compte', hint: 'Tu les retrouves sur n\'importe quel appareil en te connectant' },
  ] },
];
// 1.90 : « auto » laisse le pilote (quality.js) choisir et ajuster ; les autres fixent un niveau
export function applyPreset(name) {
  if (name === 'auto') { S().gfxMode = 'auto'; prepareQuality(); } else if (name in PRESET_TIER) { S().gfxMode = 'manual'; applyTier(PRESET_TIER[name]); S().gfxPreset = name; } else return;
  save(); document.dispatchEvent(new CustomEvent('settings-changed', { detail: { key: '*' } }));
}
// export / import de tous les réglages (code texte)
function settingsCode() { const o = { ...S() }; return 'ECLS1-' + btoa(unescape(encodeURIComponent(JSON.stringify(o)))); }
export function sanitizeSettings(o) {
  const out = {};
  if (!o || typeof o !== 'object') return out;
  for (const [k, v] of Object.entries(o)) {
    if (k === 'keys' && v && typeof v === 'object') { out.keys = {}; for (const [a, c] of Object.entries(v)) if (a in DEFAULT_KEYS && typeof c === 'string' && c.length <= 24) out.keys[a] = c; continue; }
    if (!(k in DEFAULT_SETTINGS) || k === 'keys') continue;
    if (typeof v !== typeof DEFAULT_SETTINGS[k]) continue;
    if (typeof v === 'string' && v.length > 40) continue;
    if (typeof v === 'number' && !Number.isFinite(v)) continue;
    out[k] = v;
  }
  return out;
}
function importSettings(code) {
  try {
    const o = JSON.parse(decodeURIComponent(escape(atob(String(code).trim().replace(/^ECLS1-/, '')))));
    const clean = sanitizeSettings(o);
    if (!Object.keys(clean).length) return false;
    const keys = clean.keys; delete clean.keys;
    Object.assign(S(), clean); if (keys) Object.assign(S().keys, keys);
    return true;
  } catch { return false; }
}
function slots() { profile.settingsSlots ||= [null, null, null]; return profile.settingsSlots; }

function changed(key) {
  save();
  document.dispatchEvent(new CustomEvent('settings-changed', { detail: { key } }));
}

function fmt(it, v) {
  if (it.pct) return Math.round(v * 100) + ' %';
  return (it.step < 1 ? Number(v).toFixed(it.step < 0.1 ? 2 : 1) : v) + (it.unit || '');
}

function deviceHTML() {
  const d = device(), t = menuTier(), T = TIERS[t], w = innerWidth, h = innerHeight, r = pixelRatio(w, h), g = mem.gpu || S().gpuName;
  return `<div class="set-device"><div class="sd-ic">${{ Tablette: '▭', Téléphone: '▯' }[d.kind] || '🖥'}</div><div><b>${esc(d.kind)}</b>${g ? `<small>${esc(g)}</small>` : ''}</div>
    <div><b>${isAuto() ? esc(T.name) : 'Manuel'}</b><small>${isAuto() ? 'Niveau actuel' : 'Réglé par toi'}</small><i class="sd-bar">${TIERS.map((_, i) => `<u class="${i <= t ? 'on' : ''}"></u>`).join('')}</i></div>
    <div><b>${Math.round(w * r)} × ${Math.round(h * r)}</b><small>Définition de l\'image</small></div>
    <button class="btn ghost small" data-gfxtest>REFAIRE LE TEST</button></div>`;
}
function itemHTML(it) {
  if (it.t === 'group') return `<div class="set-group"><b>${esc(it.label)}</b><small>${esc(it.hint)}</small></div>`;
  if (it.t === 'device') return deviceHTML();
  if (it.only === 'auto' && !isAuto()) return '';
  const v = it.k === 'gfxPreset' && isAuto() ? 'auto' : S()[it.k];
  const hint = it.hint ? `<small>${esc(it.hint)}</small>` : '';
  let ctrl = '';
  if (it.t === 'range') ctrl = `<input type="range" data-k="${it.k}" min="${it.min}" max="${it.max}" step="${it.step}" value="${v}">` +
    (it.num ? `<input type="number" class="num" data-num="${it.k}" min="${it.min}" max="${it.max}" step="${it.step}" value="${v}">` : `<span class="val" data-val="${it.k}">${fmt(it, v)}</span>`);
  else if (it.t === 'toggle') ctrl = `<label class="switch"><input type="checkbox" data-k="${it.k}" ${v ? 'checked' : ''}><i></i></label>`;
  else if (it.t === 'color') ctrl = `<input type="color" data-k="${it.k}" value="${v}"><span class="val">${v}</span>`;
  else if (it.t === 'sound') ctrl = `<button class="btn small" data-sndtest="${it.slot}">▶ TESTER</button><button class="btn small" data-sndpick="${it.slot}">${SFX.hasCustomSound(it.slot) ? 'REMPLACER' : 'IMPORTER UN MP3'}</button>${SFX.hasCustomSound(it.slot) ? `<button class="btn small ghost" data-snddel="${it.slot}">RETIRER</button>` : ''}<input type="file" accept="audio/*,.mp3,.ogg,.wav,.m4a" data-sndfile="${it.slot}" hidden>`;
  else if (it.t === 'select') ctrl = `<select data-k="${it.k}">${it.opts.map(([o, l]) => `<option value="${o}" ${String(o) === String(v) ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
  return `<div class="set-row"><div class="set-label">${esc(it.label)}${hint}</div><div class="set-ctrl">${ctrl}</div></div>`;
}

// ---------- montage ----------
let root = null, current = touchScreen() ? 'video' : 'mouse', rebinding = null, search = '';

export function mountSettings(container) {
  if (!root) {
    root = document.createElement('div');
    root.className = 'settings';
    root.addEventListener('input', onInput);
    root.addEventListener('change', onInput);
  root.addEventListener('change', e => { const el = e.target.closest?.('[data-lset]'); const api = window.eclipseLauncher?.launcherSettings; if (!el || !api) return; const k = el.dataset.lset; api.set({ [k]: el.type === 'checkbox' ? el.checked : el.value }).then(v => { if (v) { LSET = v; render(); } }); });
  root.addEventListener('click', e => { if (!e.target.closest?.('[data-lrestart]')) return; if (confirm('Redémarrer le launcher maintenant ? La partie en cours sera quittée.')) window.eclipseLauncher?.launcherSettings?.restart(); });
    root.addEventListener('click', onClick);
  }
  container.appendChild(root);
  render();
}
export function isRebinding() { return !!rebinding; }
// raccourcis : « / » ou Ctrl+F place le curseur dans la recherche, Échap l'efface
document.addEventListener('keydown', e => {
  if (!root || !root.isConnected || rebinding || !root.offsetParent) return;
  const inField = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || '');
  if ((e.key === '/' && !inField) || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f')) {
    e.preventDefault(); const si = root.querySelector('#set-search'); si?.focus(); si?.select(); return;
  }
  if (e.key === 'Escape' && document.activeElement?.id === 'set-search' && search) { e.preventDefault(); e.stopPropagation(); search = ''; render(); }
}, true);

function render() {
  const sec = SECTIONS.find(s => s.id === current);
  let body = '';
  if (search) body = searchHTML();
  else if (sec.custom === 'keys') body = keysHTML();
  else if (sec.custom === 'profiles') body = profilesHTML(sec);
  else if (sec.custom === 'crosshair') body = crosshairHTML(sec);
  else if (sec.custom === 'pad') body = padHTML(sec);
  else if (sec.custom === 'launcher') body = launcherHTML();
  else body = sec.items.map(itemHTML).join('');
  root.innerHTML = `<nav class="set-nav"><input class="set-search" id="set-search" placeholder="🔍 Rechercher… (touche /)" title="Raccourci : / ou Ctrl+F pour chercher, Échap pour effacer" value="${esc(search)}" maxlength="30">${SECTIONS.map(s => `<button data-sec="${s.id}" class="${s.id === current && !search ? 'active' : ''}">${s.title.toUpperCase()}</button>`).join('')}</nav>
    <div class="set-body"><div class="set-head"><h2>${search ? 'RÉSULTATS' : sec.title.toUpperCase()}</h2>${search ? '' : `<button class="btn ghost small" data-reset="${sec.id}">RÉINITIALISER</button>`}</div>${body}</div>`;
  if (search) { const si = root.querySelector('#set-search'); si.focus(); si.setSelectionRange(si.value.length, si.value.length); }
  const prev = root.querySelector('#ch-preview .xhair');
  if (prev) applyCrosshair(prev);
}

// 1.67 : réglages du launcher ECLIPSE, modifiables depuis le jeu
let LSET = null, LGPU = null;
const LB = [['d3d11', 'Direct3D 11 (recommandé)'], ['d3d12', 'Direct3D 12 (expérimental)'], ['vulkan', 'Vulkan (expérimental)'], ['gl', 'OpenGL']];
function launcherHTML() {
  const api = window.eclipseLauncher?.launcherSettings;
  if (!api) return '<p class="muted">Disponible seulement dans le launcher ECLIPSE.</p>';
  if (!LSET) { api.get().then(v => { LSET = v || {}; if (current === 'launcher') render(); }).catch(() => {}); api.gpu().then(g => { LGPU = g; if (current === 'launcher') render(); }).catch(() => {}); return '<p class="muted">Chargement…</p>'; }
  const tog = (k, label, hint) => `<div class="set-row"><div class="set-label">${esc(label)}${hint ? `<div class="set-hint">${esc(hint)}</div>` : ''}</div><label class="tgl"><input type="checkbox" data-lset="${k}" ${LSET[k] ? 'checked' : ''}><span></span></label></div>`;
  const gpu = LGPU?.ok ? `${esc(LGPU.renderer || 'inconnue')}${LGPU.soft ? ' <span style="color:#ffb347">⚠ rendu logiciel</span>' : LGPU.integrated && LGPU.count > 1 ? ' <span style="color:#ffb347">⚠ puce intégrée</span>' : ''}` : '…';
  return `<div class="set-row"><div class="set-label">Launcher<div class="set-hint">Version ${esc(LSET.version || '?')}</div></div></div>
    <div class="set-row"><div class="set-label">Carte graphique utilisée<div class="set-hint">${gpu}</div></div></div>
    <div class="set-row"><div class="set-label">Moteur graphique<div class="set-hint">Direct3D 11 est le plus fiable. Si un moteur fait planter ta carte graphique, le launcher repasse tout seul en Direct3D 11.</div></div><select data-lset="gfxBackend">${LB.map(([v, l]) => `<option value="${v}" ${LSET.gfxBackend === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
    ${tog('highPerfGpu', 'Carte graphique la plus puissante', 'Sur les portables : force la carte dédiée au lieu de la puce intégrée')}
    ${tog('fpsUnlock', 'Images par seconde illimitées', 'Coupe la synchronisation verticale (écrans 120-240 Hz)')}
    ${tog('perfMode', 'Mode performance', 'Priorité haute, pas de ralentissement en arrière-plan')}
    ${LSET.restart ? `<div class="set-row"><div class="set-label" style="color:#ffb347">Redémarre le launcher pour appliquer ces changements.</div><button class="btn primary small" data-lrestart="1">REDÉMARRER LE LAUNCHER</button></div>` : ''}`;
}
function searchHTML() {
  const q = search.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const norm = t => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const hits = SECTIONS.flatMap(s => (s.items || []).filter(i => i.label && i.k && norm(i.label + ' ' + (i.hint || '') + ' ' + s.title).includes(q)).map(i => ({ ...i, sec: s.title })));
  const keyHits = ACTIONS.filter(([, l]) => norm(l).includes(q));
  return (hits.map(i => itemHTML(i).replace('<div class="set-label">', `<div class="set-label"><span class="set-sec">${esc(i.sec)} ›</span> `)).join('') || '')
    + (keyHits.length ? `<p class="set-note">Touches correspondantes (clique pour changer) :</p>${keyHits.map(([a, l]) => `<div class="set-row"><div class="set-label"><span class="set-sec">Touches ›</span> ${esc(l)}</div><div class="set-ctrl"><button class="keybtn ${rebinding === a ? 'wait' : ''}" data-bind="${a}">${rebinding === a ? 'Appuie sur une touche…' : esc(keyName(S().keys[a]))}</button></div></div>`).join('')}` : '')
    || '<p class="set-note">Aucun réglage ne correspond.</p>';
}
function profilesHTML(sec) {
  const sl = slots();
  return `<p class="set-note">Enregistre jusqu'à 3 profils (par exemple « Compétitif », « Détente », « Portable ») et passe de l'un à l'autre en un clic.</p>
    <div class="prof-slots">${sl.map((p, i) => `<div class="prof-slot"><b>${p ? esc(p.name) : `Emplacement ${i + 1}`}</b><span class="muted small">${p ? 'enregistré le ' + new Date(p.t).toLocaleDateString('fr-FR') : 'vide'}</span>
      <div class="prof-acts"><button class="btn small" data-slot-save="${i}">ENREGISTRER ICI</button>${p ? `<button class="btn small primary" data-slot-load="${i}">CHARGER</button><button class="btn small ghost" data-slot-del="${i}">✕</button>` : ''}</div></div>`).join('')}</div>
    <div class="set-label" style="margin-top:18px">Code de tous mes réglages</div>
    <div class="ch-code"><input id="set-code" value="${settingsCode()}" spellcheck="false"><button class="btn small" data-scopy>COPIER</button><button class="btn small" data-simport>IMPORTER</button></div>
    <p class="set-note">Partage ce code ou colle celui d'un ami pour reprendre ses réglages (touches, viseur, sensibilité, graphismes…).</p>
    ${sec.items.map(itemHTML).join('')}`;
}

export const PAD_LAYOUT = [
  ['Stick gauche', 'Se déplacer (pousser à fond pour courir)'], ['Stick droit', 'Viser'], ['Gâchette droite (RT / R2)', 'Tirer'], ['Gâchette gauche (LT / L2)', 'Viseur / lunette'],
  ['A / Croix', 'Sauter'], ['B / Rond', 'S\'accroupir'], ['X / Carré', 'Recharger'], ['Y / Triangle', 'Arme suivante'],
  ['LB / L1', 'Capacité 1'], ['RB / R1', 'Capacité 2'], ['Croix haut', 'Ultime'], ['Croix bas (maintenir)', 'Poser / désamorcer le Noyau'],
  ['Croix gauche', 'Lâcher l\'arme'], ['Croix droite', 'Menu d\'achat'], ['Clic stick gauche', 'Marcher (silencieux)'], ['Clic stick droit', 'Marquer une position'],
  ['Vue / Select (maintenir)', 'Tableau des scores'], ['Menu / Start', 'Pause'],
];
function padHTML(sec) {
  const pads = [...(navigator.getGamepads?.() || [])].filter(Boolean);
  return `<p class="set-note">${pads.length ? `🎮 Manette détectée : <b>${esc(pads[0].id.replace(/\(.*\)/, '').trim() || 'manette')}</b>` : '🎮 Aucune manette détectée : branche-la (ou connecte-la en Bluetooth) puis appuie sur un bouton.'}</p>
    <p class="set-note">Dans les menus : croix directionnelle ou stick gauche pour choisir, A pour valider, B pour revenir. Dans le menu d'achat, X revend l'objet choisi.</p>
    <div class="pad-grid">${PAD_LAYOUT.map(([b, a]) => `<div class="set-row"><div class="set-label">${esc(b)}</div><div class="set-ctrl"><span class="val">${esc(a)}</span></div></div>`).join('')}</div>
    ${sec.items.map(itemHTML).join('')}`;
}

function keysHTML() {
  const k = S().keys;
  return `<p class="set-note">Clique sur une commande puis appuie sur une touche ou un bouton de souris (Échap pour annuler). Si la touche est déjà utilisée, les deux commandes sont échangées.</p>
    <div class="keys-grid">${ACTIONS.map(([a, label]) => `<div class="set-row"><div class="set-label">${label}</div><div class="set-ctrl"><button class="keybtn ${rebinding === a ? 'wait' : ''}" data-bind="${a}">${rebinding === a ? 'Appuie sur une touche…' : esc(keyName(k[a]))}</button></div></div>`).join('')}</div>
    <p class="set-note warn">Attention : dans un navigateur, Ctrl + W ferme l'onglet. Évite Ctrl pour s'accroupir si tu avances avec W.</p>`;
}

function crosshairHTML(sec) {
  return `<div class="ch-top">
      <div id="ch-preview" class="ch-preview bg-0"><div class="xhair"><i class="c-t"></i><i class="c-b"></i><i class="c-l"></i><i class="c-r"></i><i class="c-d"></i></div>
        <div class="ch-bgs"><button data-bg="0" title="Fond sombre"></button><button data-bg="1" title="Fond clair"></button><button data-bg="2" title="Fond désert"></button><button data-bg="3" title="Fond néon"></button></div></div>
      <div class="ch-side">
        <div class="set-label">Modèles</div>
        <div class="ch-presets">${Object.keys(PRESETS).map(n => `<button class="btn ghost small" data-preset="${esc(n)}">${esc(n)}</button>`).join('')}</div>
        <div class="set-label">Code du viseur</div>
        <div class="ch-code"><input id="ch-code" value="${crosshairCode()}" spellcheck="false"><button class="btn small" data-copy>COPIER</button><button class="btn small" data-import>IMPORTER</button></div>
      </div>
    </div>${sec.items.map(itemHTML).join('')}`;
}

function onInput(e) {
  const el = e.target;
  if (el.dataset?.sndfile && e.type === 'change') { importSound(el.dataset.sndfile, el.files?.[0], el); return; }
  if (el.id === 'set-search') { search = el.value.trim(); render(); return; }
  const k = el.dataset.k || el.dataset.num;
  if (!k) return;
  const it = SECTIONS.flatMap(s => s.items || []).find(i => i.k === k);
  let v;
  if (el.type === 'checkbox') v = el.checked;
  else if (el.type === 'range' || el.type === 'number') { v = parseFloat(el.value); if (!Number.isFinite(v)) return; v = Math.min(it.max, Math.max(it.min, v)); }
  else v = el.value;
  if (k === 'fpsCap') v = v === 'auto' ? 'auto' : Number(v) || 0;
  if (k === 'gfxPreset') { if (v !== 'custom') applyPreset(v); else { S().gfxPreset = 'custom'; S().gfxMode = 'manual'; changed(k); } render(); return; }
  if (k === 'gfxGoal') { S().gfxGoal = v; applyPreset('auto'); render(); return; }
  const wasAuto = isAuto(), adv = ['quality', 'shadows', 'surf', 'renderScale', 'bloom', 'relief', 'particles', 'ao', 'superRes', 'sunRays', 'ultraTex', 'grass', 'fxaa', 'dynRes'].includes(k); if (adv) { S().gfxPreset = 'custom'; S().gfxMode = 'manual'; }
  S()[k] = v;
  if (el.dataset.num) { const r = root.querySelector(`input[type=range][data-k="${k}"]`); if (r) r.value = v; }
  else if (it?.num) { const n = root.querySelector(`[data-num="${k}"]`); if (n && document.activeElement !== n) n.value = v; }
  const val = root.querySelector(`[data-val="${k}"]`); if (val) val.textContent = fmt(it, v);
  if (el.type === 'color') el.nextElementSibling.textContent = v;
  if (k.startsWith('ch')) { applyCrosshair(root.querySelector('#ch-preview .xhair')); const c = root.querySelector('#ch-code'); if (c) c.value = crosshairCode(); }
  changed(k); if (adv && wasAuto) render();
}

async function importSound(slot, file, el) {
  if (!file) return;
  const row = el.closest('.set-row');
  const say = m => { let n = row.querySelector('.snd-msg'); if (!n) { n = document.createElement('small'); n.className = 'snd-msg'; row.querySelector('.set-label').appendChild(n); } n.textContent = m; };
  if (file.size > SND_MAX) { say('Fichier trop lourd (1,5 Mo au plus).'); return; }
  try {
    const buf = await file.arrayBuffer();
    SFX.initAudio();
    await new Promise((ok, ko) => { try { new (window.AudioContext || window.webkitAudioContext)().decodeAudioData(buf.slice(0), ok, ko); } catch (err) { ko(err); } }); // fichier lisible ?
    await saveCustomSound(slot, buf);
    if (slot === 'hit') S().hitPreset = 'custom'; else S().killSound = 'custom';
    save(); render(); changed(slot === 'hit' ? 'hitPreset' : 'killSound');
    setTimeout(() => (slot === 'hit' ? SFX.playHitPreset('custom', false) : SFX.playKill('custom')), 150);
  } catch { say('Ce fichier n\'est pas un son lisible.'); }
}
function onClick(e) {
  if (e.target.closest?.('[data-gfxtest]')) { testDevice(); applyPreset('auto'); render(); return; }
  const t = e.target.closest('button');
  if (!t) return;
  if (t.dataset.sndtest) { SFX.initAudio(); const s = S(); if (t.dataset.sndtest === 'hit') SFX.playHitPreset(s.fxSounds === false ? 'classic' : s.hitPreset, false); else { const k = s.fxSounds === false ? 'classic' : s.killSound; if (k === 'classic') SFX.playHit(false, true); else if (k !== 'off') SFX.playKill(k); } return; }
  if (t.dataset.sndpick) { t.parentElement.querySelector(`[data-sndfile="${t.dataset.sndpick}"]`).click(); return; }
  if (t.dataset.snddel) { const slot = t.dataset.snddel; saveCustomSound(slot, null).catch(() => {}); if (slot === 'hit' && S().hitPreset === 'custom') S().hitPreset = 'pop'; if (slot === 'kill' && S().killSound === 'custom') S().killSound = 'ding'; save(); render(); return; }
  if (t.dataset.sec) { current = t.dataset.sec; search = ''; rebinding = null; render(); return; }
  if (t.dataset.slotSave !== undefined) {
    const i = +t.dataset.slotSave, sl = slots();
    const name = (prompt('Nom du profil :', sl[i]?.name || `Profil ${i + 1}`) || '').replace(/[<>]/g, '').trim().slice(0, 24);
    if (!name) return;
    sl[i] = { name, t: Date.now(), data: structuredClone(S()) }; save(); render(); return;
  }
  if (t.dataset.slotLoad !== undefined) {
    const p = slots()[+t.dataset.slotLoad]; if (!p) return;
    const clean = sanitizeSettings(p.data); const keys = clean.keys; delete clean.keys;
    Object.assign(S(), clean); if (keys) Object.assign(S().keys, keys);
    render(); changed('*'); return;
  }
  if (t.dataset.slotDel !== undefined) { slots()[+t.dataset.slotDel] = null; save(); render(); return; }
  if (t.dataset.scopy !== undefined) { const inp = root.querySelector('#set-code'); inp.select(); (navigator.clipboard?.writeText(inp.value) || Promise.reject()).then(() => { t.textContent = 'COPIÉ ✓'; }).catch(() => { document.execCommand('copy'); t.textContent = 'COPIÉ ✓'; }); setTimeout(() => { t.textContent = 'COPIER'; }, 1500); return; }
  if (t.dataset.simport !== undefined) {
    if (importSettings(root.querySelector('#set-code').value)) { render(); changed('*'); }
    else { t.textContent = 'CODE INVALIDE'; setTimeout(() => { t.textContent = 'IMPORTER'; }, 1500); }
    return;
  }
  if (t.dataset.reset) {
    const sec = SECTIONS.find(s => s.id === t.dataset.reset);
    if (sec.id === 'keys') S().keys = { ...DEFAULT_KEYS };
    for (const it of sec.items || []) if (it.k) S()[it.k] = DEFAULT_SETTINGS[it.k];
    if (sec.id === 'video') { S().px = 0; applyPreset('auto'); }
    render(); changed('*'); return;
  }
  if (t.dataset.preset) {
    for (const k of CH_KEYS) S()[k] = DEFAULT_SETTINGS[k];
    Object.assign(S(), PRESETS[t.dataset.preset]);
    render(); changed('chColor'); return;
  }
  if (t.dataset.bg !== undefined) { root.querySelector('#ch-preview').className = 'ch-preview bg-' + t.dataset.bg; return; }
  if (t.dataset.copy !== undefined) {
    const inp = root.querySelector('#ch-code');
    inp.select();
    (navigator.clipboard?.writeText(inp.value) || Promise.reject()).then(() => { t.textContent = 'COPIÉ ✓'; }).catch(() => { document.execCommand('copy'); t.textContent = 'COPIÉ ✓'; });
    setTimeout(() => { t.textContent = 'COPIER'; }, 1500);
    return;
  }
  if (t.dataset.import !== undefined) {
    const ok = importCode(root.querySelector('#ch-code').value);
    if (ok) { render(); changed('chColor'); } else { t.textContent = 'CODE INVALIDE'; setTimeout(() => { t.textContent = 'IMPORTER'; }, 1500); }
    return;
  }
  if (t.dataset.bind) startRebind(t.dataset.bind);
}

function startRebind(action) {
  rebinding = action;
  render();
  const finish = code => {
    window.removeEventListener('keydown', onKey, true);
    window.removeEventListener('mousedown', onMouse, true);
    if (code) {
      const keys = S().keys;
      const other = Object.keys(keys).find(a => a !== action && keys[a] === code);
      if (other) keys[other] = keys[action];
      keys[action] = code;
      changed('keys');
    }
    rebinding = null;
    render();
  };
  const onKey = e => {
    e.preventDefault(); e.stopImmediatePropagation();
    finish(e.code === 'Escape' ? null : e.code);
  };
  const onMouse = e => {
    e.preventDefault(); e.stopImmediatePropagation();
    finish('Mouse' + e.button);
  };
  // le clic qui a lancé la réassignation est déjà terminé : on écoute tout de suite
  window.addEventListener('keydown', onKey, true);
  window.addEventListener('mousedown', onMouse, true);
}
