// Profil local (pseudo, Éclats, skins possédés/équipés, paramètres)
import { SKINNABLE } from '/shared/data.js';
const KEY = 'eclipse_profile_v1';
export const DEFAULT_KEYS = {
  forward: 'KeyW', back: 'KeyS', left: 'KeyA', right: 'KeyD', jump: 'Space', crouch: 'KeyC', walk: 'ShiftLeft',
  fire: 'Mouse0', scope: 'Mouse2', reload: 'KeyR', slot1: 'Digit1', slot2: 'Digit2', slot3: 'Digit3', bag1: 'Digit4', bag2: 'Digit5', bag3: 'Digit6', potHeal: 'Digit7', potShield: 'Digit8', nade: 'Digit9',
  abilityQ: 'KeyQ', abilityE: 'KeyE', ult: 'KeyX', interact: 'KeyF', buy: 'KeyB', scoreboard: 'Tab', chat: 'Enter',
  teamChat: 'KeyY', radio: 'KeyT', mark: 'Mouse1', emote: 'KeyV', inspect: 'KeyG', react: 'KeyH',
  drop: 'KeyJ', lastWeapon: 'KeyZ', bigMap: 'KeyM', ready: 'KeyP', rebuy: 'KeyN', muteAll: 'F8', melee: 'KeyK', spray: 'KeyL',
};
export const DEFAULT_SETTINGS = {
  // souris
  sens: 1, sensY: 1, scopeSens: 1, invertY: false, touchSens: 1, touchSize: 1, touchOpacity: 0.55, touchLeft: false,
  // vidéo
  fov: 100, vmFov: 62, renderScale: 1, dynRes: false, dynResTarget: '120', ao: false, superRes: 'off', sharpness: 0.5, sunRays: false, ultraTex: false, grass: true, eventFx: true, introAuto: true, gfxSuggested: false, perfLowDone: false, gpuName: '', brightness: 1.05, quality: 'high', gfxPreset: 'custom', gfxMode: 'auto', gfxGoal: 'balanced', shadows: 'live', surf: 'full', px: 0, fpsCap: 'auto', lowFpsTip: true, bloom: true, relief: true, particles: true,
  // interface
  fps: false, minimap: true, hitmarker: true, killcam: true, bob: true, leftHand: false, enemyColor: '#ff4f6d', allyColor: '#19e3c4',
  netGraph: false, damageNumbers: true, dmgNumPos: 'target', chatMode: 'all', chatSize: 1, hudScale: 1, confirmQuit: true,
  minimapRotate: false, minimapZoom: 1, heardOnMap: true, allyTags: true, rawInput: true, chEnemy: true, lowAmmoWarn: true, roundBeeps: true, dmgReport: true,
  // commandes
  crouchToggle: false, walkToggle: false, scopeHold: false, autoReload: true, wallJump: true, grading: true, fxaa: true, slide: true,
  // 1.15
  killSound: 'classic', fxSounds: true, hitPreset: 'pop', dynMove: 'normal', sightColor: 'red', adsZoomMul: 1, showSpeed: false, slideTilt: true, showClock: false, hideEmotes: false,
  // manette
  gpSens: 1, gpSensY: 1, gpInvert: false, gpDeadzone: 0.15, gpAimAssist: true, gpVibration: true,
  // langue
  lang: 'fr',
  // accessibilité et confidentialité
  colorblind: 'none', reduceMotion: false, streamer: false, readableFont: false, menuTheme: 'dark', uiFont: 1, highContrast: false, soundRing: false, subtitles: false, shakeAmount: 1, noFlash: false,
  // notifications
  notifFriends: true, notifClan: true, notifTour: true, notifInvite: true, notifSound: true, notifFriendOnline: true,
  syncAccount: true,
  // audio
  vol: 0.6, hitSound: true, volWeapons: 1, volSteps: 1, volAbilities: 1, volUi: 1, volNotif: 1,
  // viseur
  chColor: '#6dfff0', chOp: 1, chOutline: true, chOutlineOp: 0.6, chOutlineW: 1, chDot: false, chDotSize: 2,
  chInner: true, chLen: 7, chThick: 2, chGap: 4, chT: false, chDynamic: false,
  keys: { ...DEFAULT_KEYS },
};
// 1.90 : réglages propres à chaque appareil : ni envoyés au compte, ni repris d'un autre appareil (un PC ne règle plus la tablette)
export const DEVICE_KEYS = ['gfxMode', 'gfxGoal', 'gfxPreset', 'quality', 'shadows', 'surf', 'px', 'renderScale', 'ultraTex', 'dynRes', 'dynResTarget', 'fpsCap', 'ao', 'sunRays', 'superRes', 'sharpness', 'grass', 'bloom', 'fxaa', 'relief', 'particles', 'gfxSuggested', 'perfLowDone', 'gpuName', 'lowFpsTip'];
const defaults = () => ({
  name: '', eclats: 600, owned: ['default'], equipped: Object.fromEntries(SKINNABLE.map(w => [w, 'default'])),
  agent: 'ignis',
  settings: structuredClone(DEFAULT_SETTINGS),
});
// 1.89 : première visite avec un navigateur qui n'est pas en français : le jeu s'affiche en anglais (changeable à l'accueil et dans les paramètres)
const firstVisit = (() => { try { return !localStorage.getItem(KEY); } catch { return false; } })();
let data;
try { data = { ...defaults(), ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { data = defaults(); }
const savedSettings = data.settings || {};
if (savedSettings.cross && !savedSettings.chColor) savedSettings.chColor = savedSettings.cross; // ancienne version
data.settings = { ...structuredClone(DEFAULT_SETTINGS), ...savedSettings, keys: { ...DEFAULT_KEYS, ...(savedSettings.keys || {}) } };
delete data.settings.cross;
if (firstVisit) { try { const l = navigator.languages?.length ? navigator.languages : [navigator.language || 'fr']; if (!l.some(x => /^fr/i.test(x))) data.settings.lang = 'en'; } catch { /* */ } }
// 1.27.1 : le viseur rouge sur un ennemi devient actif par défaut (une seule fois ; on peut le couper ensuite)
if (!data.settings.chEnemyOn) { data.settings.chEnemy = true; data.settings.chEnemyOn = 1; }
// 1.28.1 : l'ancienne valeur par défaut « illimitée » passe à « écran » (une seule fois ; on peut la remettre)
// 1.46 : retour aux touches d'origine (émotes sur V, boutique sur B) pour ceux qui avaient reçu l'échange de la 1.45
if (!data.settings.emoteKeyV3) { const k = data.settings.keys; if (data.settings.emoteKeyV2 && k && k.buy === 'KeyV' && k.emote === 'KeyB') { k.buy = 'KeyB'; k.emote = 'KeyV'; } data.settings.emoteKeyV3 = 1; }
if (!data.settings.fpsCapV2) { if (!data.settings.fpsCap) data.settings.fpsCap = 'auto'; data.settings.fpsCapV2 = 1; }
// 1.90 : qualité automatique pour les écrans tactiles et pour ceux qui n'ont jamais touché aux graphismes ; un choix fait à la main sur PC est gardé
if (!data.settings.gfxV2) {
  const s = data.settings, d = DEFAULT_SETTINGS; let touch = false; try { touch = matchMedia('(pointer: coarse)').matches; } catch { /* */ }
  const same = s.gfxPreset === 'custom' && ['quality', 'renderScale', 'bloom', 'relief', 'particles', 'ao', 'superRes', 'sunRays'].every(k => s[k] === d[k]);
  s.gfxMode = touch || same ? 'auto' : 'manual'; if (s.gfxPreset === 'medium') Object.assign(s, { quality: 'medium', shadows: 'fixed', surf: 'lite' }); if (s.quality === 'low') Object.assign(s, { shadows: 'off', surf: 'lite' }); s.gfxV2 = 1;
}
delete data.settings.noiseMeter;
data.equipped = { ...defaults().equipped, ...(data.equipped || {}) };
export const profile = data;
// Session de compte (jeton). Les données du compte viennent du serveur.
export const session = { token: null, account: false };
try { session.token = localStorage.getItem('eclipse_token'); } catch { /* indisponible */ }
export function setToken(t) { session.token = t; try { if (t) localStorage.setItem('eclipse_token', t); else localStorage.removeItem('eclipse_token'); } catch { /* indisponible */ } }
export function applyServerProfile(p) {
  data.name = p.name; data.eclats = p.eclats; data.owned = p.owned.slice(); data.equipped = { ...data.equipped, ...p.equipped }; data.agent = p.agent || data.agent; data.stats = p.stats; data.progress = p.progress || null;
  // favoris de la boutique : ceux du compte font foi
  if (Array.isArray(p.progress?.loadouts) && p.progress.loadouts.length === 3) data.loadouts = p.progress.loadouts.slice();
  // 1.87 : casier (objets possédés, album, préréglages) ; les objets portés du compte font foi (vide = rien de porté)
  if (p.cos) { data.cos = p.cos; for (const k of ['hat', 'back', 'chute', 'trail', 'charm', 'spray']) data.equipped[k] = p.equipped?.[k] || ''; }
}
// un invité qui veut un compte : la page se recharge directement sur l'inscription (1.89)
export function goRegister() { try { sessionStorage.setItem('eclipse_inscription', '1'); } catch { /* indisponible */ } location.reload(); }
// parties jouées en invité dans ce navigateur (1.89) : première partie guidée, bots plus doux au début
// (un navigateur déjà utilisé avant la 1.89 n'est pas un débutant)
try { if (localStorage.getItem('eclipse_parties') === null) localStorage.setItem('eclipse_parties', firstVisit ? '0' : '10'); } catch { /* indisponible */ }
export function guestGames() { try { return Math.max(0, Math.min(99, parseInt(localStorage.getItem('eclipse_parties'), 10) || 0)); } catch { return 0; } }
export function addGuestGame() { try { localStorage.setItem('eclipse_parties', String(guestGames() + 1)); } catch { /* indisponible */ } }
export function save() { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { /* stockage indisponible */ } }
