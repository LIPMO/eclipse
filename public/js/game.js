// Client de jeu : rendu, prédiction du mouvement local, tir, capacités, HUD.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { parseMap, CELL, MAP_INFO } from '/shared/maps.js';
const MAP_NAMES = Object.fromEntries(Object.entries(MAP_INFO).map(([id, i]) => [id, i.name]));
import { FINISHERS, SKINS, OUTFITS, WEAPONS, AGENTS, MOVE, PLAYER, ARMOR, ROUND, isFfa, isLastStand, BR, GUN_LADDER, KIT, WEAPON_RULES, customSummary, lossBonus, knifePower, recoilX, RECOIL_PATTERNS, INTERP_DELAY, reloadTime, partialShells, BASH, SCOPE_LEVELS } from '/shared/data.js';
import { tr } from './i18n.js';
import { indexBoxes, collideMove, overlaps, depenetrate, raycastBoxes, rayAABB, raySphere, hitboxes, dirFromAngles, norm, groundHeight } from '/shared/physics.js';
import { buildEventDeco } from './eventdeco.js';
import { passEndPanel } from './pass.js';
import { currentEvent } from './seasonal.js';
import { mergeByMaterial, setTextureQuality, setRealCharacters, envTexture, normalMapFor, buildWeapon, buildCharacter, setCharacterOpacity, animateSkins, agentIconHTML, drawMapPreview } from './models.js';
import { poseAgent, poseDead, poseChute, emoteJoints, preloadAgents, agentLook } from './agents3d.js';
import { addCharm, swingCharm, buildChute, TrailFx, makeSprayDecal } from './cosmetics3d.js';
import * as SFX from './audio.js';
import { Fx, themeOf } from './fx.js';
import { buildStructures } from './buildings.js';
import { buildDecor, buildGround } from './decor.js';
import { buildArch, buildSky, lookOf } from './arch.js';
import { addHands, knifeHands } from './hands.js';
import { skinTone } from './human.js';
import { TouchControls, isTouchDevice } from './touch.js';
import { Governor, isAuto, pixelRatio, menuTier } from './quality.js';
import { Coach, coachSeen } from './coach.js';
import { pad } from './gamepad.js';
import { emojify, isFriendName, openFeedback } from './hub.js';
import { profile, save, addGuestGame, goRegister } from './store.js';
import { mountSettings, isRebinding, applyCrosshair, keyName } from './settings.js';
import { WEAPON_UNLOCK, RADIO, REPORT_REASONS } from '/shared/progress.js';

const $ = id => document.getElementById(id);
let ALLY = '#19e3c4';
const ENEMY = '#ff4f6d';
const TROLL_NAMES = { upside: 'écran à l\'envers', spin: 'vertige', drunk: 'caméra ivre', invert: 'commandes inversées', pixel: 'écran pixelisé', rainbow: 'arc-en-ciel', bighead: 'grosse tête', tiny: 'minuscule', duck: 'tirs « coin-coin »', fakeban: 'faux bannissement', fakedc: 'fausse déconnexion', confetti: 'confettis', dance: 'danse', flash: 'flash', freeze: 'gel sur place', mirror: 'écran en miroir', fisheye: 'vision fish-eye', tunnel: 'vision tunnel', grayscale: 'noir et blanc', shake: 'tremblement de terre', blur: 'vision floue', emojis: 'pluie d\'emojis', slowmouse: 'souris au ralenti', giant: 'géant', spinner: 'toupie', sepia: 'film d\'époque', negative: 'négatif photo', tilt: 'écran penché', zoomwave: 'zoom qui respire', hudwobble: 'interface qui danse', snowstorm: 'tempête de neige', fakeupdate: 'fausse mise à jour', honk: 'tirs « pouet pouet »', bouncy: 'ressort', flat: 'crêpe' };
const SIGHT_COLORS = { red: '#ff2a2a', green: '#3dff6a', blue: '#3da8ff', yellow: '#ffe14d', pink: '#ff4fd8', white: '#ffffff' };
const EMOTES = ['👍 GG', '😂 Mdr', '🔥 En feu !', '😮 Oups', '👏 Bien joué', '😎 Trop facile', '🙏 Désolé', '💀 RIP'];
// émotes animées (1.45, 90 émotes en 1.46) : chacune combine des bras, des jambes, un mouvement du corps et un tempo
const EMO = [["🕺 Disco", 5, 1, 2, 8], ["👋 Salut", 1, 0, 0, 10], ["👏 Bravo", 3, 0, 3, 12], ["🤣 Fou rire", 14, 0, 4, 14], ["💪 Muscles", 4, 0, 2, 3], ["🌀 Toupie", 15, 0, 1, 9], ["🪑 Pause", 9, 4, 0, 1], ["🤖 Robot", 6, 0, 0, 3], ["🎸 Air guitare", 12, 6, 6, 10], ["🥁 Batteur", 17, 0, 3, 12], ["🎧 DJ", 18, 0, 3, 8], ["🙏 Prière", 19, 0, 4, 2], ["🫡 Garde-à-vous", 13, 0, 0, 1], ["🤷 Bof", 14, 0, 0, 4], ["🤗 Câlin", 15, 0, 2, 3], ["🦅 Aigle", 7, 0, 3, 6], ["🥊 Boxe", 8, 1, 3, 10], ["🦵 Karaté", 8, 2, 0, 7], ["🧘 Méditation", 19, 4, 0, 1], ["🚣 Rameur", 16, 4, 4, 5], ["🙆 Étirement", 2, 0, 5, 2], ["🤸 Grand écart", 15, 7, 0, 2], ["🐔 Poulet", 7, 1, 6, 12], ["🦆 Canard", 7, 5, 5, 8], ["🎉 Fête", 2, 5, 3, 9], ["🙌 Victoire", 2, 0, 3, 7], ["😤 Rage", 10, 1, 6, 14], ["🤯 Explosion", 10, 5, 1, 6], ["😴 Dodo", 9, 4, 4, 1], ["🧊 Glaçon", 13, 0, 0, 0], ["🌊 La vague", 15, 0, 7, 4], ["🎵 Groove", 5, 1, 2, 6], ["💃 Salsa", 15, 1, 2, 8], ["🪩 Boule à facettes", 5, 5, 1, 7], ["🔥 En feu", 2, 3, 6, 11], ["😎 Trop stylé", 9, 1, 2, 4], ["🫶 Cœur", 19, 0, 2, 3], ["👑 Roi", 13, 1, 4, 2], ["🏋️ Haltères", 4, 3, 0, 5], ["🏃 Sur place", 16, 1, 3, 12], ["🐸 Grenouille", 0, 3, 3, 6], ["🦘 Kangourou", 9, 5, 3, 7], ["🐍 Serpent", 7, 0, 7, 5], ["🦩 Flamant rose", 15, 6, 0, 2], ["🐧 Pingouin", 0, 1, 5, 6], ["🦍 Gorille", 17, 3, 3, 8], ["🐒 Singe", 10, 5, 2, 9], ["🦀 Crabe", 8, 1, 5, 9], ["🎯 Visée", 13, 0, 4, 2], ["🧙 Sorcier", 11, 0, 1, 3], ["⚡ Électrique", 6, 5, 6, 16], ["🌪️ Tornade", 11, 5, 1, 12], ["🛸 Ovni", 15, 0, 1, 4], ["🚀 Décollage", 2, 3, 3, 10], ["🎈 Ballon", 15, 5, 5, 3], ["🌈 Arc-en-ciel", 11, 0, 7, 3], ["🥳 Anniversaire", 3, 5, 2, 9], ["🤡 Clown", 10, 2, 5, 9], ["👻 Fantôme", 15, 0, 7, 2], ["🧟 Zombie", 13, 1, 5, 3], ["🧛 Vampire", 9, 0, 4, 2], ["🦸 Héros", 2, 0, 4, 1], ["🕵️ Espion", 9, 1, 5, 4], ["🥷 Ninja", 8, 2, 1, 8], ["🏄 Surf", 15, 3, 5, 3], ["⛷️ Ski", 16, 3, 2, 6], ["🏌️ Golf", 12, 0, 1, 2], ["⚽ Jongle", 0, 2, 3, 9], ["🏀 Dunk", 2, 5, 3, 7], ["🎳 Bowling", 16, 3, 4, 4], ["🏓 Ping-pong", 8, 1, 2, 12], ["🥇 Champion", 2, 0, 1, 2], ["😂 Mort de rire", 14, 3, 4, 16], ["😭 Chagrin", 10, 4, 4, 6], ["😡 Colère", 8, 1, 6, 14], ["🥶 Gelé", 9, 3, 6, 18], ["🥵 Chaud", 7, 1, 5, 10], ["🤢 Malade", 10, 3, 5, 3], ["🫠 Fondu", 14, 3, 4, 1], ["😇 Ange", 19, 0, 3, 2], ["🎤 Chanteur", 12, 1, 2, 5], ["🎻 Violon", 12, 0, 5, 3], ["🎺 Trompette", 18, 1, 4, 6], ["🪘 Djembé", 17, 4, 3, 10], ["🎹 Pianiste", 17, 0, 2, 9], ["📸 Selfie", 1, 0, 5, 2], ["💸 Pluie de billets", 11, 1, 3, 10], ["🏆 Trophée", 2, 5, 1, 4], ["🧹 Balai", 16, 1, 2, 5], ["🍳 Cuisinier", 18, 0, 2, 7]];
export const ANIMS = EMO.map(e => e[0]);
export function animateEmote(ch, a, t) {
  const A = ch.arms, Lg = ch.legs, s = Math.sin, e = EMO[a] || EMO[0], w = e[4] || 6, q = s(t * w), aq = Math.abs(q);
  A[0].rotation.set(0, 0, 0); A[1].rotation.set(0, 0, 0); ch.head.rotation.set(0, 0, 0); ch.upper.rotation.set(0, 0, 0);
  let y = 0, ry = 0, rz = 0, lx = 0, rx = 0, lz = 0, rzl = 0;
  switch (e[1]) { // bras
    case 1: A[0].rotation.x = -2.9; A[0].rotation.z = 0.4 + q * 0.45; break;
    case 2: A[0].rotation.x = A[1].rotation.x = -2.7 - aq * 0.35; A[0].rotation.z = 0.25; A[1].rotation.z = -0.25; break;
    case 3: A[0].rotation.x = A[1].rotation.x = -1.4; A[0].rotation.z = 0.35 + aq * 0.5; A[1].rotation.z = -0.35 - aq * 0.5; break;
    case 4: A[0].rotation.x = A[1].rotation.x = -1.6; A[0].rotation.z = 1.2 + q * 0.15; A[1].rotation.z = -1.2 - q * 0.15; break;
    case 5: A[0].rotation.x = -2.8 + q * 0.4; A[1].rotation.x = -0.4 - q * 0.4; A[0].rotation.z = 0.3; break;
    case 6: { const k = Math.floor(t * w / 2) % 4; A[0].rotation.x = k % 2 ? -1.57 : -0.2; A[1].rotation.x = k % 2 ? -0.2 : -1.57; ch.head.rotation.y = [0.5, 0, -0.5, 0][k]; break; }
    case 7: A[0].rotation.z = 1.2 + q * 0.6; A[1].rotation.z = -1.2 - q * 0.6; break;
    case 8: A[0].rotation.x = -1.57 + Math.max(0, q) * -0.2; A[1].rotation.x = -1.57 + Math.max(0, -q) * -0.2; A[0].rotation.z = Math.max(0, q) * -0.3; A[1].rotation.z = Math.max(0, -q) * 0.3; break;
    case 9: A[0].rotation.x = A[1].rotation.x = -1.3; A[0].rotation.z = -0.9; A[1].rotation.z = 0.9; break;
    case 10: A[0].rotation.x = A[1].rotation.x = -2.6; A[0].rotation.z = -0.6; A[1].rotation.z = 0.6; ch.head.rotation.z = q * 0.15; break;
    case 11: A[0].rotation.x = t * w; A[1].rotation.x = t * w + Math.PI; break;
    case 12: A[0].rotation.x = -1.0; A[0].rotation.z = -0.6; A[1].rotation.x = -0.6 + q * 0.4; A[1].rotation.z = 0.2; break;
    case 13: A[0].rotation.x = -2.4; A[0].rotation.z = -0.9; break;
    case 14: A[0].rotation.x = A[1].rotation.x = -0.9; A[0].rotation.z = 0.6 + aq * 0.3; A[1].rotation.z = -0.6 - aq * 0.3; ch.head.rotation.z = q * 0.2; break;
    case 15: A[0].rotation.z = 1.5; A[1].rotation.z = -1.5; A[0].rotation.x = A[1].rotation.x = q * 0.2; break;
    case 16: A[0].rotation.x = A[1].rotation.x = -1.2 + q * 0.7; break;
    case 17: A[0].rotation.x = -1.2 + Math.max(0, q) * -0.6; A[1].rotation.x = -1.2 + Math.max(0, -q) * -0.6; break;
    case 18: A[0].rotation.x = -1.3; A[0].rotation.z = -0.4 + q * 0.2; A[1].rotation.x = -2.5 + aq * 0.3; ch.head.rotation.x = aq * 0.25; break;
    case 19: A[0].rotation.x = A[1].rotation.x = -1.5; A[0].rotation.z = -0.55; A[1].rotation.z = 0.55; break;
  }
  switch (e[2]) { // jambes
    case 1: lx = q * 0.45; rx = -lx; break;
    case 2: lx = Math.max(0, q) * -1.3; rx = Math.max(0, -q) * -1.3; break;
    case 3: y = -aq * 0.3; lx = rx = -aq * 0.6; break;
    case 4: y = -0.45; lx = rx = -1.4; break;
    case 5: y = aq * 0.22; lx = rx = -aq * 0.3; break;
    case 6: lx = -1.2; y = aq * 0.08; break;
    case 7: y = -0.55; lz = 1.3; rzl = -1.3; break;
  }
  switch (e[3]) { // corps
    case 1: ry = t * w; break;
    case 2: ry = q * 0.45; break;
    case 3: y += aq * 0.12; break;
    case 4: ch.upper.rotation.x = q * 0.3; break;
    case 5: rz = q * 0.15; break;
    case 6: ch.head.rotation.x = aq * 0.5 - 0.1; break;
    case 7: ch.upper.rotation.z = q * 0.2; ch.upper.rotation.y = s(t * w * 0.5) * 0.3; break;
  }
  A[0].rotation.x = -A[0].rotation.x; A[1].rotation.x = -A[1].rotation.x; // bras vers l'avant (l'avant du personnage est vers -Z)
  emoteJoints(ch, e[1], e[2], lx, rx, lz, rzl, y); // 1.90 : coudes et genoux
  ch.root.rotation.z = rz;
  return { y, ry };
}
const ULTS = new Set(['overdrive', 'megasmoke', 'hunt', 'fortress', 'phantom', 'firestorm', 'blizzard']);
const TIPS = [
  'Clic molette : marque une position pour ton équipe. Vise un ennemi pour une alerte rouge.',
  'Marcher (Maj) rend tes pas silencieux : les ennemis ne t\'entendent plus.',
  'Accroupi, ta précision augmente de 25 %.',
  'En courant, appuie sur S\'ACCROUPIR pour glisser : tu deviens petit et rapide, mais tu tires moins précisément.',
  'Saute pendant une glissade pour garder ton élan.',
  'Le Longbow tue en un tir à la tête… mais il faut viser avec la lunette.',
  'Clic droit avec le Viper, le Brute, le Tempest ou le Lancer : tu vises au viseur, plus précis mais plus lent.',
  'Après ta mort, la killcam te montre d\'où venait le tir.',
  'Tes capacités se rechargent en Mêlée : utilise-les souvent !',
  'En Assaut, garde de l\'argent pour la manche suivante si tu perds.',
  'Une série de 5 éliminations est annoncée à tout le serveur.',
  'En Mêlée, abattre le meneur 👑 rapporte 150 points de bonus.',
  'Touche V : émotes rapides. Touche G : inspecter ton arme.',
  'Rejoins un clan pour faire grimper son classement à chaque partie.',
  'Le champ de tir (Entraînement → Champ de tir) est parfait pour t\'échauffer.',
];
const ICONS = { smoke: '◍', molotov: '✹', flash: '✦', dash: '➤', heal: '✚', recon: '◎', wall: '▦', shield: '⛉', blink: '⇢', invis: '◌', overdrive: 'ϟ', megasmoke: '☁', hunt: '◉', fortress: '⛨', phantom: '☾', firestorm: '⚡', haste: '»', cryo: '❄', blizzard: '❅' };
const REASONS = { elim: 'ÉQUIPE ADVERSE ÉLIMINÉE', time: 'TEMPS ÉCOULÉ', explode: 'NOYAU DÉTONÉ', defuse: 'NOYAU DÉSAMORCÉ', hp: 'TEMPS ÉCOULÉ — AVANTAGE PV', draw: 'TEMPS ÉCOULÉ — PV IDENTIQUES', admin: 'MANCHE ANNULÉE PAR L\'ÉQUIPE' };
// 1.90 : ombres légères : 4 lectures avec mélange au lieu de 17 (bords doux, quatre fois moins de travail pour une tablette)
{ const C = THREE.ShaderChunk, a = 'shadow = texture2DCompare( shadowMap, shadowCoord.xy, shadowCoord.z );';
  if (C.shadowmap_pars_fragment.includes(a)) C.shadowmap_pars_fragment = C.shadowmap_pars_fragment.replace(a, `vec2 sT = 1.0 / shadowMapSize, sP = shadowCoord.xy * shadowMapSize - 0.5, sF = fract( sP ); sP = ( floor( sP ) + 0.5 ) * sT;
			shadow = mix( mix( texture2DCompare( shadowMap, sP, shadowCoord.z ), texture2DCompare( shadowMap, sP + vec2( sT.x, 0.0 ), shadowCoord.z ), sF.x ), mix( texture2DCompare( shadowMap, sP + vec2( 0.0, sT.y ), shadowCoord.z ), texture2DCompare( shadowMap, sP + sT, shadowCoord.z ), sF.x ), sF.y );`); }
const VM_OFFSET = {
  knife: [0.27, -0.25, -0.48], pistol: [0.22, -0.22, -0.52], heavypistol: [0.22, -0.22, -0.52], smg: [0.23, -0.24, -0.52],
  shotgun: [0.23, -0.25, -0.48], dmr: [0.23, -0.25, -0.46], rifle: [0.23, -0.25, -0.46], sniper: [0.23, -0.26, -0.42],
};
const lerpAngle = (a, b, t) => { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return a + d * t; };
const fmtTime = s => { s = Math.max(0, Math.ceil(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const ST = () => profile.settings;
const KB = a => keyName(profile.settings.keys[a]);

export class Game {
  // 1.60 : un objet qui ne bouge jamais n'a pas besoin de recalculer sa matrice à chaque image
  static freeze(root, ...keep) {
    root.traverse(o => { o.updateMatrix(); if (!keep.includes(o)) o.matrixAutoUpdate = false; });
  }
  constructor(net, start, onExit) {
    this.net = net;
    // triche de test : le serveur ne l'active que pour un compte autorisé, seul contre des bots
    if (start.dev === true) window.__eclipseGame = this;
    this.onExit = onExit;
    this.myId = start.you;
    ALLY = ST().allyColor || '#19e3c4';
    this.mode = start.mode;
    this.isGuest = !!start.guest;
    this.target = start.target;
    this.level = start.level || 1;
    this.unlocks = !!start.unlocks;
    this.chatTeam = false; this.radioOpen = false; this.reportOpen = false;
    this.map = parseMap(start.mapId);
    this.roster = new Map();
    this.others = new Map();
    this.snap = null;
    this.me = null;
    this.self = null;
    this.offset = null;
    this.held = new Set();
    this.codeMap = {};
    this.chExtra = -1;
    this.local = {
      pos: [this.map.size[0] / 2, 0, this.map.size[1] / 2], vel: [0, 0, 0], yaw: 0, pitch: 0, onGround: true, crouch: false,
      eyeH: PLAYER.eye, slot: 2, mag: 12, reserve: 36, reloadEnd: 0, nextFire: 0, recoil: 0, burst: 0, lastShot: -10,
      dashT: 0, alive: false, stepT: 0, triggerHeld: false, switchT: 0, abilityCd: 0, flashUntil: 0, flashDur: 1, hurtT: 0,
    };
    this.syncSlot = true;
    this.scoped = false;
    this.ads = false; this.adsK = 0; // visée au viseur (armes avec ads, voir shared/data.js)
    this.trolls = {}; this.trollFx = new Map(); // blagues de l'administrateur (1.15) : les miennes, et celles visibles sur les autres
    this.bigHeadEvent = !!start.fx?.bigHead; // événement serveur « grosses têtes »
    this.boxes = this.map.boxes;
    this.wallMeshes = new Map(); this.smokeMeshes = new Map(); this.fireMeshes = new Map(); this.projMeshes = new Map();
    this.tracers = []; this.particles = [];
    this.lastInput = 0;
    this.specIdx = 0;
    this.visibleEnemies = new Set(); this.lastVis = 0; this.shotSeen = new Map();
    this.coreBeepT = 0;
    this.lastMini = 0;
    this.fpsAcc = 0; this.fpsN = 0;
    this.chatOpen = false; this.buyOpen = false; this.paused = false; this.expectUnlock = false;
    this.unsubs = [];
    this.alive = true;
    this.killedBy = null;
    // spectateur staff : vue du joueur observé, aucune entrée envoyée au serveur
    this.opts = start.opts || {};
    this.brTeam = start.brTeam || 1; // duos / escouades (1.54)
    this.isHost = !!start.host;
    this.roundHistory = [];
    this.bubbles = [];
    this.spec = start.spectate ? { xray: false, third: false, buf: [], info: null, ghost: null, friend: !!start.friendSpec, delay: start.delay || 0, name: start.watchName || '' } : null;
    this.range = start.diff === 'cible'; // champ de tir (défi de visée)
    this.slideOn = start.slide !== false; // glissade autorisée sur ce serveur (désactivable dans l'administration)
    this.muted = new Set(); this.dropMeshes = new Map(); this.allyDeaths = []; this.prevSlot = null; this.lastLoadout = null; this.bought = {}; this.readyN = null;

    this.initRenderer();
    setTextureQuality(ST().gfxPreset !== 'low' && ST().quality !== 'low', ST().gfxPreset === 'extreme' || !!ST().ultraTex);
    setRealCharacters(ST().gfxPreset !== 'low' && ST().quality !== 'low'); // 1.86 : personnages réalistes
    this.buildMap();
    this.fx = new Fx(this); this.fx.build(); // effets visuels (1.34)
    try { this.decor = buildDecor(this.scene, this.map, { quality: ST().gfxPreset === 'low' || ST().quality === 'low' ? 'low' : 'high', softTex: this.softTex }); } catch (e) { console.warn('décor', e); } // 1.64
    try { if (ST().gfxPreset !== 'low' && ST().quality !== 'low' && ST().grass !== false) this.ground = buildGround(this.scene, this.map, { density: ST().gfxPreset === 'extreme' ? 1.6 : ['ultra'].includes(ST().gfxPreset) ? 1.2 : ST().gfxPreset === 'medium' ? 0.5 : 1 }); } catch (e) { console.warn('herbe', e); } // 1.70
    try { const ev = currentEvent(); if (ev) this.evDeco = buildEventDeco(this.scene, this.map, ev, { low: ST().gfxPreset === 'low' || ST().quality === 'low' }); } catch (e) { console.warn('décor de l\'événement', e); } // 1.77
    this.setupBloom();
    this.setShadows(this.shadowMode); this.extrasOn = true;
    this.pilot();
    this.initViewmodel();
    this.initHUD();
    this.bindInput();
    this.bindNet();
    if (isTouchDevice() && !this.spec) this.touch = new TouchControls(this);
    // 1.89 : consignes pas à pas pendant les toutes premières parties
    this.wantCoach = !this.spec && !this.range && this.mode !== 'br' && (start.played ?? 99) < 2 && !coachSeen();
    if (this.wantCoach) { clearTimeout(this.tipT); $('tip').classList.remove('show'); }
    if (this.spec) this.initSpectator();
    // événements serveur (1.15) annoncés au début de la partie
    { const ev = [start.fx?.turbo && 'TURBO (VITESSE ×1,3)', start.fx?.bigHead && !start.custom?.bigHead && 'GROSSES TÊTES', this.opts.lowGrav && !start.custom?.lowGrav && 'GRAVITÉ BASSE'].filter(Boolean); if (ev.length) setTimeout(() => { if (!this.destroyed) this.centerMsg('ÉVÉNEMENT : ' + ev.join(' · '), 4); }, 1800);
      // partie perso (1.16) : rappel des règles au début
      const rules = customSummary(start.custom || {}, this.mode); if (rules.length) setTimeout(() => { if (!this.destroyed) this.centerMsg('PARTIE PERSO : ' + rules.join(' · '), 5); }, ev.length ? 6200 : 1800); }
    pad.attach(this);
    try { preloadAgents([...new Set((start.players || []).map(p => p.agent).filter(Boolean))]); } catch (e) { console.warn('modèles', e); } // 1.90
    this.applyRoster(start.players);
    if (this.wantCoach) this.coach = new Coach(this, KB);
    this.warmShaders();
    $('game').classList.add('active');
    this.onResize();
    this.last = performance.now();
    this.raf = requestAnimationFrame(t => this.frame(t));
    window.onbeforeunload = e => { e.preventDefault(); e.returnValue = ''; };
  }

  // ======================= RENDU =======================
  initRenderer() {
    const canvas = $('game-canvas');
    // 1.76 : préréglage « Bas » sans anticrénelage matériel (coûteux sur les puces Intel HD)
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: ST().gfxPreset !== 'low', powerPreference: 'high-performance' });
    this.renderer.autoClear = false;
    this.renderer.toneMapping = THREE.NeutralToneMapping; // 1.90 : garde les couleurs franches (ACES les brunissait)
    this.renderer.toneMappingExposure = ST().brightness;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    // 1.90 : ombres en direct, ou fixes (calculées une seule fois : presque gratuites), ou aucune
    this.shadowMode = ST().shadows || 'live'; this.renderer.shadowMap.enabled = this.shadowMode !== 'off';
    this.renderer.shadowMap.type = this.shadowMode === 'fixed' || isTouchDevice() ? THREE.BasicShadowMap : THREE.PCFSoftShadowMap; // Basic : filtré en 4 lectures, voir SHADOW4
    if (this.shadowMode === 'fixed') this.renderer.shadowMap.autoUpdate = false;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(75, 1, 0.05, 400);
    this.camera.rotation.order = 'YXZ';
    this.vmScene = new THREE.Scene();
    this.vmCam = new THREE.PerspectiveCamera(ST().vmFov, 1, 0.01, 10);
    this.vmScene.add(new THREE.HemisphereLight('#ffffff', '#445566', 1.6));
    const vl = new THREE.DirectionalLight('#ffffff', 2.2); vl.position.set(1, 2, 1); this.vmScene.add(vl);
    // 1.37 : reflets sur l'arme en main : environnement de studio (plafonnier + bandes lumineuses) précalculé une fois
    try {
      const env = new THREE.Scene(), pm = new THREE.PMREMGenerator(this.renderer);
      env.add(new THREE.Mesh(new THREE.SphereGeometry(10, 16, 8), new THREE.MeshBasicMaterial({ color: '#2a2838', side: THREE.BackSide })));
      for (const [x, y, z, w, h, c] of [[0, 6, 0, 8, 8, '#ffffff'], [6, 1, -2, 1.2, 6, '#dfe8ff'], [-6, 1.5, 2, 1.2, 5, '#ffe6d0'], [0, -6, 0, 10, 10, '#15131c']]) {
        const pl = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide })); pl.position.set(x, y, z); pl.lookAt(0, 0, 0); env.add(pl);
      }
      this.vmScene.environment = pm.fromScene(env, 0.04).texture; this.vmScene.environmentIntensity = 0.75; pm.dispose();
    } catch (e) { console.warn('Reflets indisponibles', e); }
    this.muzzleLight = new THREE.PointLight('#ffcc88', 0, 8, 2);
    this.scene.add(this.muzzleLight);
    this.trails = new TrailFx(this.scene); // 1.87 : traînées du casier
    this._onResize = () => this.onResize();
    window.addEventListener('resize', this._onResize);
  }

  // ---------- 1.90 : réglages changés en direct par le pilote de qualité ----------
  pilot() {
    if (isAuto() && !this.gov) this.gov = new Governor({ scale: k => { this.dynScale = k; this.onResize(); }, effects: on => { this.fxOff = !on; this.setupBloom(); }, shadows: m => this.setShadows(m), lite: on => this.setLite(on), extras: on => this.setExtras(on) });
    else if (!isAuto() && this.gov) { this.gov.end(); this.gov = null; this.dynScale = 1; this.fxOff = false; this.setExtras(true); this.setLite(ST().surf === 'lite'); if (this.shadowMode !== 'off' && ST().shadows !== 'off') this.setShadows(ST().shadows || 'live'); }
  }
  setShadows(mode) {
    this.shadowMode = mode; const R = this.renderer.shadowMap; if (!this.miniEvery) this.miniEvery = menuTier() <= 2 ? 0.1 : 0.05;
    R.autoUpdate = mode === 'live'; if (mode === 'live') R.needsUpdate = true; else if (mode === 'fixed') this.bakeAt = performance.now() / 1000 + 0.05;
    if (mode !== 'live' && !this.blobs) { // ombre simple sous chaque joueur (un seul appel de dessin pour tous)
      const g = new THREE.PlaneGeometry(1.15, 1.15); g.rotateX(-Math.PI / 2);
      this.blobs = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ map: this.softTex, color: '#10131f', transparent: true, opacity: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), 40); this.blobs.frustumCulled = false; this.blobs.count = 0; this.scene.add(this.blobs);
    }
    if (this.blobs) this.blobs.visible = mode !== 'live';
  }
  updateBlobs() {
    if (!this.blobs.visible) return; const M = this._bm ||= new THREE.Matrix4(); let n = 0;
    for (const o of this.others.values()) {
      const r = o.ch?.root; if (!r?.visible || n >= 40) continue; const y = r.position.y;
      if (Math.abs(y - (o.blobY ?? 1e9)) < 0.004) o.groundY = y; o.blobY = y; const g = o.groundY ?? y, h = y - g; if (h > 3 || h < -0.4) continue; // au sol : dernière hauteur stable
      this.blobs.setMatrixAt(n++, M.makeScale(1 - h * 0.2, 1, 1 - h * 0.2).setPosition(r.position.x, g + 0.03, r.position.z));
    }
    this.blobs.count = n; this.blobs.instanceMatrix.needsUpdate = true;
  }
  // ombres des bâtiments calculées une fois, sans ce qui bouge (joueurs, armes au sol, projectiles…)
  bakeShadows() {
    const first = !this.baked; this.bakeAt = first ? performance.now() / 1000 + 2 : 0; this.baked = true; if (this.shadowMode !== 'fixed') return;
    const hide = [...[...this.others.values()].map(o => o.ch?.root), ...this.dropMeshes.values(), ...this.projMeshes.values(), this.busMesh, this.kc?.ghost?.root].filter(o => o?.isObject3D && o.visible); for (const o of hide) o.visible = false;
    const R = this.renderer, w = innerWidth, h = innerHeight; R.shadowMap.needsUpdate = true; R.setViewport(0, 0, 1, 1); R.setScissor(0, 0, 1, 1); R.setScissorTest(true); try { R.render(this.scene, this.camera); } finally { R.setScissorTest(false); R.setViewport(0, 0, w, h); for (const o of hide) o.visible = true; }
  }
  setLite(on) { // matières simples ou complètes, sans recharger la carte
    const A = this.arch; if (!A?.paint) return; A.alt ||= {}; A.alt[A.mat.isMeshLambertMaterial ? 'lite' : 'full'] = A.mat; const k = on ? 'lite' : 'full', m = A.alt[k] ||= A.paint(on), old = A.mat; if (m === old) return;
    this.scene.traverse(o => { if (o.material === old) { o.material = m; } }); A.mat = m;
  }
  setExtras(on) { this.extrasOn = on; if (this.ground) for (const o of this.ground.meshes) o.visible = on; if (this.dust) this.dust.visible = on && ST().particles !== false && ST().gfxPreset !== 'low'; this.miniEvery = on ? (menuTier() <= 2 ? 0.1 : 0.05) : 0.12; }

  // ---------- halo lumineux (bloom) + vignettage : modules chargés seulement quand l'option est active ----------
  wantBloom() { return ST().bloom !== false && ST().gfxPreset !== 'low' && !this.fxOff; }
  // 1.67 : le rendu par passes sert aussi à l'occlusion ambiante et à la super résolution
  superResFactor() { return { quality: 0.77, balanced: 0.67, perf: 0.5 }[ST().superRes] || 1; }
  wantComposer() { return !this.fxOff && ST().gfxPreset !== 'low' && (this.wantBloom() || (!!ST().ao && !isTouchDevice()) || !!ST().sunRays || this.superResFactor() < 1); }
  async setupBloom() {
    if (!this.wantComposer()) { this.composer?.dispose?.(); this.composer = null; this.onResize(); return; }
    if (this.composer || this.bloomLoading) return;
    this.bloomLoading = true;
    try {
      const [{ EffectComposer }, { RenderPass }, { UnrealBloomPass }, { ShaderPass }, { OutputPass }] = await Promise.all([
        import('three/addons/postprocessing/EffectComposer.js'), import('three/addons/postprocessing/RenderPass.js'), import('three/addons/postprocessing/UnrealBloomPass.js'),
        import('three/addons/postprocessing/ShaderPass.js'), import('three/addons/postprocessing/OutputPass.js')]);
      if (this.destroyed || !this.wantComposer()) return;
      const night = !!this.map?.theme?.night;
      const c = new EffectComposer(this.renderer);
      c.addPass(new RenderPass(this.scene, this.camera));
      // occlusion ambiante (GTAO) : ombres de contact dans les coins et sous les objets
      this.aoPass = null;
      if (ST().ao && !isTouchDevice()) {
        try {
          const { GTAOPass } = await import('three/addons/postprocessing/GTAOPass.js');
          if (this.destroyed) return;
          const ao = new GTAOPass(this.scene, this.camera, innerWidth, innerHeight);
          ao.output = GTAOPass.OUTPUT.Default; ao.blendIntensity = 0.85;
          ao.updateGtaoMaterial({ radius: 0.9, distanceExponent: 1.2, thickness: 1.2, scale: 1, samples: 8, distanceFallOff: 1, screenSpaceRadius: false }); // 1.68 : 8 échantillons (avant 12) : ~30 % plus rapide
          ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 5, rings: 2, samples: 8 });
          // 1.70.1 : sans ça, GTAO dessine les objets transparents (étincelles, poussière, trous de balle, traçantes,
          // nuages) comme s'ils étaient opaques → carrés noirs à chaque tir. Ils sont exclus, ainsi que l'herbe
          // (elle ondule au vent dans un shader que la passe ne connaît pas).
          ao.overrideVisibility = function () {
            const cache = this._visibilityCache;
            this.scene.traverse(o => {
              cache.set(o, o.visible);
              const m = o.material;
              if (o.isPoints || o.isLine || o.isSprite || o.userData.noAO || (m && (Array.isArray(m) ? m.some(x => x.transparent) : m.transparent))) o.visible = false;
            });
          };
          c.addPass(ao); this.aoPass = ao;
        } catch (e) { console.warn('Occlusion ambiante indisponible', e); }
      }
      // 1.68 : rayons de soleil (diffusion lumineuse radiale depuis le soleil, en HDR avant la conversion de couleurs)
      this.raysPass = null;
      if (ST().sunRays && !this.map?.theme?.night && !isTouchDevice()) {
        this.raysPass = new ShaderPass({
          uniforms: { tDiffuse: { value: null }, sun: { value: new THREE.Vector2(0.5, 0.8) }, vis: { value: 0 }, col: { value: new THREE.Color(this.map?.theme?.sun || '#fff1d0') }, power: { value: 0.32 } },
          vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
          fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 sun; uniform float vis, power; uniform vec3 col; varying vec2 vUv;
            void main(){ vec4 base = texture2D(tDiffuse, vUv); if (vis <= 0.001) { gl_FragColor = base; return; }
              vec2 d = (sun - vUv) / 28.0; vec2 p = vUv; float acc = 0.0, w = 1.0;
              for (int i = 0; i < 28; i++) { p += d; vec3 c = texture2D(tDiffuse, clamp(p, 0.0, 1.0)).rgb; float l = max(0.0, dot(c, vec3(0.2126, 0.7152, 0.0722)) - 0.85); acc += l * w; w *= 0.95; }
              float fall = 1.0 - smoothstep(0.0, 0.75, distance(vUv, sun));
              gl_FragColor = vec4(base.rgb + col * acc * (power / 28.0) * vis * (0.35 + fall), base.a); }`,
        });
        c.addPass(this.raysPass);
      }
      this.bloomPass = null;
      if (this.wantBloom()) { this.bloomPass = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), night ? 0.34 : 0.16, night ? 0.55 : 0.4, night ? 0.95 : 1.25); c.addPass(this.bloomPass); }
      c.addPass(new OutputPass());
      // 1.37 : étalonnage façon cinéma (après conversion sRGB) : contraste en S, saturation, teinte propre à chaque carte,
      // ombres légèrement teintées, vignettage. Réglage « Étalonnage cinéma ».
      const GR = { sand: [[1.02, 1.0, 0.97], 1.08, 1.03, [0.0, 0.0, 0.012]], neon: [[1.0, 0.98, 1.03], 1.12, 1.05, [0.008, 0.0, 0.02]],
        ice: [[0.99, 1.0, 1.02], 1.08, 1.04, [0.0, 0.0, 0.012]], temple: [[1.01, 1.01, 0.98], 1.08, 1.04, [0.0, 0.004, 0.01]] }[this.map?.theme?.wall] || [[1, 1, 1], 1.06, 1.03, [0, 0, 0]];
      this.gradePass = new ShaderPass({
        uniforms: { tDiffuse: { value: null }, vig: { value: night ? 0.24 : 0.14 }, tint: { value: new THREE.Vector3(...GR[0]) }, sat: { value: GR[1] }, con: { value: GR[2] }, lift: { value: new THREE.Vector3(...GR[3]) }, on: { value: ST().grading !== false ? 1 : 0 } },
        vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: `uniform sampler2D tDiffuse; uniform float vig, sat, con, on; uniform vec3 tint, lift; varying vec2 vUv;
          void main(){ vec4 c = texture2D(tDiffuse, vUv); vec3 col = c.rgb;
            if (on > 0.5) {
              float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
              col = mix(vec3(l), col, sat) * tint;
              col = clamp((col - 0.5) * con + 0.5, 0.0, 1.0);
              col = col * col * (3.0 - 2.0 * col) * 0.15 + col * 0.85; // courbe en S douce
              col += lift * (1.0 - l);
            }
            vec2 d = vUv - 0.5; col *= 1.0 - vig * smoothstep(0.25, 0.85, length(d) * 1.35);
            gl_FragColor = vec4(col, c.a); }`,
      });
      c.addPass(this.gradePass);
      // 1.37 : anticrénelage FXAA (le rendu par passes perd l'anticrénelage matériel)
      if (ST().fxaa !== false) {
        try {
          const { FXAAShader } = await import('three/addons/shaders/FXAAShader.js');
          this.fxaaPass = new ShaderPass(FXAAShader); c.addPass(this.fxaaPass);
        } catch (e) { console.warn('FXAA indisponible', e); this.fxaaPass = null; }
      } else this.fxaaPass = null;
      // super résolution : dernière passe, image calculée en petit puis agrandie avec une netteté adaptative (principe du FSR 1 / CAS)
      this.casPass = null;
      if (this.superResFactor() < 1) {
        this.casPass = new ShaderPass({
          uniforms: { tDiffuse: { value: null }, texel: { value: new THREE.Vector2(1 / 1280, 1 / 720) }, sharp: { value: ST().sharpness ?? 0.5 } },
          vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
          fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 texel; uniform float sharp; varying vec2 vUv;
            void main(){
              vec3 b = texture2D(tDiffuse, vUv + vec2(0.0, -texel.y)).rgb, d = texture2D(tDiffuse, vUv + vec2(-texel.x, 0.0)).rgb, e = texture2D(tDiffuse, vUv).rgb;
              vec3 f = texture2D(tDiffuse, vUv + vec2(texel.x, 0.0)).rgb, h = texture2D(tDiffuse, vUv + vec2(0.0, texel.y)).rgb;
              vec3 mn = min(min(min(d, e), min(f, b)), h), mx = max(max(max(d, e), max(f, b)), h);
              vec3 amp = sqrt(clamp(min(mn, 2.0 - mx) / max(mx, vec3(1e-4)), 0.0, 1.0));
              vec3 w = amp * (-1.0 / mix(8.0, 4.5, sharp));
              gl_FragColor = vec4(clamp((b * w + d * w + f * w + h * w + e) / (1.0 + 4.0 * w), 0.0, 1.0), 1.0); }`,
        });
        c.addPass(this.casPass);
      }
      this.composer = c;
      this.onResize();
    } catch (e) { console.warn('Halo lumineux indisponible', e); this.composer = null; }
    finally { this.bloomLoading = false; }
  }
  updateDust(dt) {
    const p = this.camera.position, g = this.dust.geometry.attributes.position, a = g.array, t = performance.now() / 1000;
    this.dust.position.set(0, 0, 0);
    for (let i = 0; i < a.length; i += 3) {
      const ds = this.dustStyle || { wind: [0, 0, 0], vy: -0.02 };
      a[i] += (Math.sin(t * 0.3 + i) * 0.12 + ds.wind[0]) * dt; a[i + 1] += (Math.cos(t * 0.21 + i * 0.7) * 0.08 + ds.vy) * dt; a[i + 2] += (Math.cos(t * 0.25 + i) * 0.12 + ds.wind[2]) * dt;
      // les particules restent dans un cube de 50 m autour du joueur
      if (a[i] - p.x > 25) a[i] -= 50; else if (a[i] - p.x < -25) a[i] += 50;
      if (a[i + 2] - p.z > 25) a[i + 2] -= 50; else if (a[i + 2] - p.z < -25) a[i + 2] += 50;
      if (a[i + 1] < 0) a[i + 1] += 9; else if (a[i + 1] > 9) a[i + 1] -= 9;
    }
    g.needsUpdate = true;
  }

  onResize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setPixelRatio(pixelRatio(w, h, this.gov || ST().dynRes ? this.dynScale || 1 : 1) * (this.trollOn?.('pixel') ? 0.12 : 1));
    this.renderer.setSize(w, h, false);
    const cpr = this.renderer.getPixelRatio() * (this.composer && this.casPass ? this.superResFactor() : 1); // super résolution : passes calculées en plus petit
    if (this.composer) { this.composer.setPixelRatio(cpr); this.composer.setSize(w, h); }
    if (this.fxaaPass) this.fxaaPass.material.uniforms.resolution.value.set(1 / (w * cpr), 1 / (h * cpr));
    if (this.casPass) { this.casPass.material.uniforms.texel.value.set(1 / Math.max(1, Math.round(w * cpr)), 1 / Math.max(1, Math.round(h * cpr))); this.casPass.material.uniforms.sharp.value = ST().sharpness ?? 0.5; }
    if (this.aoPass) this.aoPass.setSize(Math.round(w * cpr), Math.round(h * cpr));
    this.aspect = w / h;
    this.camera.aspect = this.aspect;
    this.vmCam.aspect = this.aspect;
    this.vmCam.updateProjectionMatrix();
    this.updateFov();
  }

  updateFov() {
    const hfov = profile.settings.fov * Math.PI / 180;
    let v = 2 * Math.atan(Math.tan(hfov / 2) / (this.aspect || 1.7)) * 180 / Math.PI;
    if (this.scoped) v /= 1 + (this.scopeZoom() - 1) * (this.scopeK ?? 1);
    else v *= this.fovKick || 1; // léger élargissement du champ de vision pendant une glissade
    if (this.adsK > 0) v /= 1 + (this.adsZoom() - 1) * this.adsK; // zoom du viseur
    v = Math.min(170, v * (this.trollFov || 1)); // blagues fish-eye / tunnel
    this.camera.fov = v;
    this.camera.updateProjectionMatrix();
  }

  buildMap() {
    const m = this.map, th = m.theme, S = this.scene;
    const [W, H] = m.size;
    // 1.90 : direction artistique peinte (arch.js) : ciel, soleil chaud, ombres bleutées, façades, caisses, sol et reliefs au loin
    const L = lookOf(m), low = ST().gfxPreset === 'low' || ST().quality === 'low', aq = low ? 0 : ST().quality === 'high' ? 2 : 1;
    this.sunDir = new THREE.Vector3(-50, 78, -38).normalize();
    agentLook.rim.value = th.night ? 1.7 : 0.75; agentLook.fill.value = th.night ? 0.55 : 0.16; agentLook.rimColor.value.set(th.night ? '#b8a8ff' : '#cfe0ff'); // personnages lisibles, même à l'ombre
    const sky = buildSky(S, m, this.sunDir, aq);
    S.background = new THREE.Color(L.hor);
    S.fog = new THREE.Fog(L.fog, Math.max(th.fogNear, m.structures ? 90 : 60), m.structures ? 420 : 380);
    S.add(new THREE.HemisphereLight(L.sky, L.gnd, L.hemi));
    const sun = new THREE.DirectionalLight(L.sun, L.sunI);
    sun.position.set(W / 2, 0, H / 2).addScaledVector(this.sunDir, 130);
    sun.target.position.set(W / 2, 0, H / 2);
    sun.castShadow = true;
    const sc = sun.shadow.camera, R = Math.hypot(W, H) * 0.5 + 4;
    sc.left = -R; sc.right = R; sc.top = R; sc.bottom = -R; sc.near = 5; sc.far = 300;
    { const big = ['ultra', 'extreme'].includes(ST().gfxPreset), huge = ST().gfxPreset === 'extreme' && this.renderer.capabilities.maxTextureSize >= 16384; const n = huge ? 8192 : isTouchDevice() ? 2048 : big || (m.structures && aq) || this.shadowMode === 'fixed' ? 4096 : 2048; sun.shadow.mapSize.set(n, n); } // 1.69 : 8192 en Extrême
    sun.shadow.bias = -0.0002; sun.shadow.normalBias = 0.05;
    S.add(sun, sun.target); this.sun = sun;
    // reflets de l'environnement : le ciel peint lui-même, plus un soleil très lumineux (précalculés une seule fois)
    if (ST().quality === 'high' && ST().gfxPreset !== 'low') try {
      const env = new THREE.Scene(), pm = new THREE.PMREMGenerator(this.renderer), dm = new THREE.Mesh(sky.dome.geometry, new THREE.MeshBasicMaterial({ map: sky.tex, side: THREE.DoubleSide })); dm.scale.setScalar(0.15); env.add(dm);
      const gd = new THREE.Mesh(new THREE.CircleGeometry(48, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color(L.gnd).multiplyScalar(0.7) })); gd.rotation.x = -Math.PI / 2; gd.position.y = -2; env.add(gd);
      const sunM = new THREE.Mesh(new THREE.SphereGeometry(th.night ? 2 : 3.4, 16, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(L.sun).multiplyScalar(th.night ? 2 : 12) })); sunM.position.copy(this.sunDir).multiplyScalar(40); env.add(sunM);
      this.scene.environment = pm.fromScene(env, 0.02).texture; this.scene.environmentIntensity = th.night ? 0.6 : 0.4; pm.dispose();
    } catch (e) { console.warn('Reflets de l\'environnement indisponibles', e); }
    this.arch = buildArch(S, m, { q: aq, shadows: this.shadowMode !== 'off', lite: aq === 0 || ST().surf === 'lite' });
    if (m.structures) buildStructures(S, m, { mat: this.arch.mat, q: aq });
    // zones de pose
    for (const k of ['A', 'B']) {
      const site = m.sites[k];
      if (!site.cells.length) continue;
      const geos = site.cells.map(([i, j]) => { const g = new THREE.PlaneGeometry(CELL, CELL); g.rotateX(-Math.PI / 2); g.translate((i + 0.5) * CELL, 0.02, (j + 0.5) * CELL); return g; });
      const zone = new THREE.Mesh(mergeGeometries(geos), new THREE.MeshBasicMaterial({ color: k === 'A' ? '#ff7a59' : '#59a6ff', transparent: true, opacity: 0.1, depthWrite: false }));
      S.add(zone);
      const c = document.createElement('canvas'); c.width = c.height = 256;
      const g = c.getContext('2d');
      g.font = 'bold 200px Chakra Petch, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 8; g.strokeText(k, 128, 140);
      const t = new THREE.CanvasTexture(c);
      const letter = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, opacity: 0.8 }));
      letter.rotation.x = -Math.PI / 2; letter.position.set(site.center[0], 0.03, site.center[1]);
      S.add(letter);
    }
    // barrières de spawn (phase d'achat)
    this.barriers = new THREE.Group();
    const barMat = { T: new THREE.MeshBasicMaterial({ color: '#19e3c4', transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false }),
      D: new THREE.MeshBasicMaterial({ color: '#ff4f6d', transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false }) };
    for (let j = 0; j < m.h; j++) for (let i = 0; i < m.w; i++) {
      const c = m.grid[j][i];
      if (c !== 'T' && c !== 'D') continue;
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const n = m.grid[j + dj]?.[i + di];
        if (!n || n === c || n === '#' || n === ' ') continue;
        const pl = new THREE.Mesh(new THREE.PlaneGeometry(CELL, 3.5), barMat[c]);
        pl.position.set((i + 0.5 + di * 0.5) * CELL, 1.75, (j + 0.5 + dj * 0.5) * CELL);
        if (di) pl.rotation.y = Math.PI / 2;
        this.barriers.add(pl);
      }
    }
    S.add(this.barriers);
    // Battle Royale (1.42) : coffres et mur de la zone
    this.chestMeshes = [];
    if (this.mode === 'br') {
      const wood = new THREE.MeshStandardMaterial({ color: '#7a4a24', roughness: 0.8 }), band = new THREE.MeshStandardMaterial({ color: '#ffcf5a', emissive: '#ffb11f', emissiveIntensity: 0.9, metalness: 0.6, roughness: 0.3 });
      for (const [x, z] of m.chests) {
        const c = new THREE.Group(); c.position.set(x, 0, z);
        const body = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.55, 0.7), wood); body.position.y = 0.28; c.add(body);
        const lid = new THREE.Group(); lid.position.set(0, 0.55, -0.35); c.add(lid);
        const top = new THREE.Mesh(new THREE.BoxGeometry(1.14, 0.22, 0.74), wood); top.position.set(0, 0.11, 0.35); lid.add(top);
        const b1 = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.06, 0.76), band); b1.position.set(0, 0.04, 0.35); lid.add(b1);
        const lock = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.18, 0.05), band); lock.position.set(0, 0.42, 0.37); c.add(lock);
        // halo lumineux (sprite additif) : pas de vraie lumière, 32 lumières faisaient chuter les FPS
        if (!this.chestGlowTex) { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const gx = cv.getContext('2d'), gr = gx.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,214,110,0.9)'); gr.addColorStop(1, 'rgba(255,180,40,0)'); gx.fillStyle = gr; gx.fillRect(0, 0, 64, 64); this.chestGlowTex = new THREE.CanvasTexture(cv); }
        const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.chestGlowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); glow.scale.set(2.6, 2.6, 1); glow.position.y = 0.7; c.add(glow);
        c.userData = { lid, glow, band: b1, open: false };
        S.add(c); this.chestMeshes.push(c);
        Game.freeze(c, lid); // 1.60 : immobile (seul le couvercle tourne)
      }
      // distributeurs de soin (1.48) : borne blanche avec une croix verte lumineuse
      this.dispMeshes = [];
      const body = new THREE.MeshStandardMaterial({ color: '#e8edf2', roughness: 0.4, metalness: 0.3 }), cross = new THREE.MeshBasicMaterial({ color: '#3dffa8', toneMapped: false });
      for (const [ci, cj] of (m.disp || BR.dispensers)) {
        let b = null, bd = 1e9; for (const [fi, fj] of m.floor) { if (m.grid[fj][fi] !== '.') continue; const d = Math.hypot(fi - ci, fj - cj); if (d < bd) { bd = d; b = [fi, fj]; } }
        const g = new THREE.Group(); g.position.set((b[0] + 0.5) * CELL, 0, (b[1] + 0.5) * CELL);
        const k = new THREE.Mesh(new THREE.BoxGeometry(0.8, 2, 0.6), body); k.position.y = 1; g.add(k);
        for (const [w, h] of [[0.42, 0.12], [0.12, 0.42]]) for (const z of [0.31, -0.31]) { const c = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.02), cross); c.position.set(0, 1.35, z); g.add(c); }
        if (!this.dispGlowTex) { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const gx = cv.getContext('2d'), gr = gx.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(61,255,168,0.8)'); gr.addColorStop(1, 'rgba(61,255,168,0)'); gx.fillStyle = gr; gx.fillRect(0, 0, 64, 64); this.dispGlowTex = new THREE.CanvasTexture(cv); }
        const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.dispGlowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); glow.scale.set(3, 3, 1); glow.position.y = 1.4; g.add(glow);
        g.userData = { glow, cross: g.children.filter(x => x.material === cross) };
        S.add(g); this.dispMeshes.push(g); Game.freeze(g);
      }
      // dirigeable de départ (1.52)
      { const g = new THREE.Group(), env = new THREE.MeshStandardMaterial({ color: '#7b4dff', roughness: 0.5, metalness: 0.2, emissive: '#2a1066', emissiveIntensity: 0.4 }), cab = new THREE.MeshStandardMaterial({ color: '#e8edf2', roughness: 0.5 }), glow = new THREE.MeshBasicMaterial({ color: '#ffcf5a', toneMapped: false });
        const bal = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), env); bal.scale.set(3.2, 3.2, 9); bal.position.y = 3.4; g.add(bal);
        const c = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.6, 5), cab); c.position.y = -0.6; g.add(c);
        for (const x of [-1.31, 1.31]) for (let k = 0; k < 4; k++) { const w = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.5, 0.7), glow); w.position.set(x, -0.4, -1.8 + k * 1.2); g.add(w); }
        for (const [x, y] of [[0, 6.6], [3.2, 3.4], [-3.2, 3.4]]) { const f = new THREE.Mesh(new THREE.BoxGeometry(x ? 0.15 : 2.4, x ? 2.4 : 0.15, 2), env); f.position.set(x, y, -8.4); g.add(f); } // ailerons à l'arrière (l'avant du dirigeable est vers +Z)
        g.visible = false; S.add(g); this.busMesh = g; }
      const zm = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 60, 96, 1, true), new THREE.MeshBasicMaterial({ color: '#b26bff', transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false }));
      zm.position.y = 30; zm.renderOrder = 3; S.add(zm); this.zoneMesh = zm;
      const nz = new THREE.Mesh(new THREE.RingGeometry(0.985, 1, 128), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }));
      nz.rotation.x = -Math.PI / 2; nz.position.y = 0.06; S.add(nz); this.nextZoneMesh = nz;
    }
    // noyau
    const coreG = new THREE.Group();
    const coreMat = new THREE.MeshStandardMaterial({ color: '#2a0f2f', emissive: '#ff2f6d', emissiveIntensity: 1.6, metalness: 0.6, roughness: 0.3 });
    const oct = new THREE.Mesh(new THREE.OctahedronGeometry(0.35), coreMat); oct.position.y = 0.45; coreG.add(oct);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.5, 0.15, 12), new THREE.MeshStandardMaterial({ color: '#222', metalness: 0.7, roughness: 0.4 })); base.position.y = 0.07; coreG.add(base);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.03, 8, 32), new THREE.MeshBasicMaterial({ color: '#ff2f6d' })); ring.rotation.x = Math.PI / 2; ring.position.y = 0.1; coreG.add(ring);
    coreG.visible = false;
    this.coreMesh = coreG; this.coreOct = oct; this.coreRing = ring;
    S.add(coreG);
    // textures de particules
    const pc = document.createElement('canvas'); pc.width = pc.height = 64;
    const pg = pc.getContext('2d');
    const rg = pg.createRadialGradient(32, 32, 0, 32, 32, 32);
    rg.addColorStop(0, 'rgba(255,255,255,1)'); rg.addColorStop(0.4, 'rgba(255,255,255,.5)'); rg.addColorStop(1, 'rgba(255,255,255,0)');
    pg.fillStyle = rg; pg.fillRect(0, 0, 64, 64);
    this.softTex = new THREE.CanvasTexture(pc);
    // particules d'ambiance : poussière de jour, lucioles colorées la nuit (suivent la caméra)
    {
      // 1.34 : sable qui vole (désert), neige qui tombe (glace), braises qui montent (temple), lucioles colorées (néon)
      const ds = themeOf(th).dust; this.dustStyle = ds;
      const N = ds.n, pos = new Float32Array(N * 3);
      for (let i = 0; i < N; i++) { pos[i * 3] = (Math.random() - 0.5) * 50; pos[i * 3 + 1] = Math.random() * 9; pos[i * 3 + 2] = (Math.random() - 0.5) * 50; }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const mat = new THREE.PointsMaterial({ map: this.softTex, size: ds.size, color: ds.color || th.accent, transparent: true, opacity: ds.opacity, depthWrite: false, blending: ds.add ? THREE.AdditiveBlending : THREE.NormalBlending, sizeAttenuation: true });
      this.dust = new THREE.Points(geo, mat); this.dust.frustumCulled = false; this.dust.renderOrder = 2;
      this.dust.visible = ST().particles !== false && ST().gfxPreset !== 'low';
      S.add(this.dust);
    }
    // mini-carte de base
    this.miniBase = document.createElement('canvas'); this.miniBase.width = this.miniBase.height = 220;
    this.miniXf = drawMapPreview(this.miniBase, m);
  }

  // ======================= MODÈLE VUE 1RE PERSONNE =======================
  initViewmodel() {
    this.vm = new THREE.Group();
    this.vmScene.add(this.vm);
    this.vmFlash = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.softTex, color: '#ffd28a', blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    this.vmFlash.scale.set(0.25, 0.25, 0.25);
    this.vmFlash.visible = false;
    this.vmKick = 0; this.vmSwayX = 0; this.vmSwayY = 0; this.vmBob = 0;
    this.vmWeaponId = null;
  }

  // 1.86 : apparence des mains en vue 1re personne (peau de l'agent, manches de la tenue, couleur d'équipe)
  handLook(id) {
    const r = this.roster.get(id), agentId = r?.agent || this.pendingAgent || 'ignis', ag = AGENTS[agentId] || AGENTS.ignis;
    const of = r?.of && r.of !== 'base' ? OUTFITS[r.of] : null;
    return { style: of?.real || 'agent', tone: skinTone(agentId), suit: of?.suit || '#4b5366', armor: of?.armor || '#' + new THREE.Color(ag.color).multiplyScalar(0.85).getHexString(), glow: of?.glow || ag.color, team: ALLY, key: '|' + agentId + '|' + (r?.of || '') + '|' + ALLY };
  }

  setViewmodel(wid, skinOverride = null, who = null) {
    const skin = skinOverride || profile.equipped[wid] || 'default';
    const kv = wid === 'knife' ? (ST().knifeModel || 'tactique') : null;
    const look = this.handLook(who || this.myId), hd = ST().gfxPreset !== 'low' && ST().quality !== 'low';
    const charm = this.charmOf(who, wid);
    const key = wid + skin + (kv || '') + look.key + '|' + charm;
    if (this.vmKey === key) return;
    this.vmKey = key;
    this.vmWeaponId = wid;
    while (this.vm.children.length) this.vm.remove(this.vm.children[0]);
    const def = WEAPONS[wid];
    const w = buildWeapon(def.model, skin, kv, { hd }); // 1.85 : arme réaliste en main
    this.vm.add(w); this.vmKnife = kv ? w : null;
    this.vmCharm = charm ? addCharm(w, charm, { scale: 1.5, out: 0.75 }) : null; // 1.87 : breloque du casier accrochée à l'arme (un peu plus grande en vue 1re personne)
    const agent = AGENTS[this.roster.get(this.myId)?.agent || 'ignis'];
    const glove = new THREE.MeshStandardMaterial({ color: '#23262e', roughness: 0.8 });
    const sleeve = new THREE.MeshStandardMaterial({ color: new THREE.Color(agent.color).multiplyScalar(0.7), roughness: 0.6 });
    const arm = (x, y, z, rx, ry) => {
      const g = new THREE.Group();
      const hand = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.08, 0.1), glove); g.add(hand);
      const fore = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.085, 0.4), sleeve); fore.position.z = 0.24; g.add(fore);
      g.position.set(x, y, z); g.rotation.set(rx, ry, 0);
      return g;
    };
    if (def.model === 'knife') { // 1.86 : vraie main fermée sur le manche ; le couteau garde cette pose au repos (les gestes partent de là)
      w.rotation.set(0.2, -0.25, -0.5); w.userData.baseRot = w.rotation.clone();
      if (hd) addHands(this.vm, knifeHands(kv, w.rotation), look); else this.vm.add(arm(0, 0.0, 0.07, 0.25, 0));
    }
    else if (w.userData.hands) addHands(this.vm, w.userData.hands, look); // 1.86 : vraies mains (peau, ongles, articulations) et manches de la tenue
    else {
      this.vm.add(arm(0, -0.03, 0.04, 0.5, 0.05));
      const front = def.model.includes('pistol') ? [-0.03, -0.04, 0.0] : [-0.02, 0.0, -0.3];
      this.vm.add(arm(front[0], front[1], front[2], 0.35, 0.5));
    }
    this.vmFlash.position.copy(w.userData.muzzle);
    this.vm.add(this.vmFlash);
    this.vmBase = VM_OFFSET[def.model] || VM_OFFSET.rifle;
    this.vmSight = w.userData.sight || null; // centre de la fenêtre du viseur (visée)
    const sc = SIGHT_COLORS[ST().sightColor] || SIGHT_COLORS.red;
    w.traverse(o => { if (o.userData?.sightDot) { o.material = o.material.clone(); o.material.color.set(sc); } });
    this.local.switchT = 0.35;
  }

  // 1.87 : breloque du joueur regardé (spectateur) ou la sienne ; jamais sur le couteau
  charmOf(who, wid) {
    if (wid === 'knife') return '';
    const r = this.roster.get(who || this.myId);
    const id = r?.skins ? r.skins.charm : (who && who !== this.myId ? '' : profile.equipped?.charm);
    return typeof id === 'string' ? id : '';
  }

  // ======================= PERSONNAGES DISTANTS =======================
  applyRoster(players) {
    const ids = new Set();
    // d'abord toute la liste (dont soi-même) : sinon un coéquipier créé avant notre propre entrée était pris pour un ennemi
    // (pas de nom au-dessus de la tête, mauvaise couleur) — 1.28
    const prevs = new Map();
    for (const p of players) { prevs.set(p.id, this.roster.get(p.id)); this.roster.set(p.id, p); }
    for (const p of players) {
      ids.add(p.id);
      const prev = prevs.get(p.id);
      const cosDiff = k => (prev?.skins?.[k] || '') !== (p.skins?.[k] || '');
      if (p.id === this.myId) {
        if (prev && (prev.agent !== p.agent || prev.of !== p.of || cosDiff('charm')) && this.vmWeaponId && !this.vmKey?.endsWith('spec')) this.setViewmodel(this.vmWeaponId); // mains de la nouvelle tenue, breloque
        if (prev && this.selfCh && (prev.agent !== p.agent || prev.of !== p.of || cosDiff('hat') || cosDiff('back'))) { this.scene.remove(this.selfCh.root); this.selfCh = null; }
        if (prev && this.selfChute && cosDiff('chute')) { this.scene.remove(this.selfChute); this.selfChute = null; }
        continue;
      }
      let o = this.others.get(p.id);
      const needRebuild = !o || prev?.agent !== p.agent || prev?.team !== p.team || prev?.of !== p.of || o.enemy !== this.isEnemyId(p.id) || cosDiff('hat') || cosDiff('back');
      if (needRebuild) {
        if (o) this.scene.remove(o.ch.root);
        o = this.createOther(p, o);
        this.others.set(p.id, o);
      } else if (JSON.stringify(prev.skins) !== JSON.stringify(p.skins)) {
        o.ch.weaponKey = null;
        if (o.chute && cosDiff('chute')) { o.ch.root.remove(o.chute); o.chute = null; } // nouveau parachute : recréé au prochain vol
      }
    }
    for (const [id, o] of this.others) if (!ids.has(id)) { this.scene.remove(o.ch.root); this.others.delete(id); }
    for (const id of [...this.roster.keys()]) if (!ids.has(id)) this.roster.delete(id);
    this.buildTeamIcons();
  }

  // sous-titres des sons importants, avec la direction de la source (option d'accessibilité)
  // matière sous les pieds : caisses en bois, sinon le sol de la carte (sable, neige, mousse, métal)
  surfaceAt(pos) {
    if (pos && pos[1] > 0.3) {
      const b = this.map.boxes.find(x => pos[0] > x.min[0] - 0.1 && pos[0] < x.max[0] + 0.1 && pos[2] > x.min[2] - 0.1 && pos[2] < x.max[2] + 0.1 && Math.abs(x.max[1] - pos[1]) < 0.4);
      if (b && (b.kind === 'crate' || b.kind === 'crateHigh')) return 'wood';
      if (b) return 'stone';
    }
    return { sandfloor: 'sand', snow: 'snow', moss: 'moss', neonfloor: 'metal' }[this.map.theme?.floor] || 'stone';
  }
  // visualisation des sons (accessibilité) : un arc autour du viseur dans la direction du son
  soundRing(pos, key, maxDist) {
    const L = this.local; if (!L || !pos) return;
    const dx = pos[0] - L.pos[0], dz = pos[2] - L.pos[2], d = Math.hypot(dx, dz);
    if (d < 1.5 || (maxDist && d > maxDist * 1.2)) return;
    const now = performance.now() / 1000; this.ringLast ||= {};
    if (now - (this.ringLast[key] || 0) < 0.35) return; this.ringLast[key] = now;
    const f = -dx * Math.sin(L.yaw) - dz * Math.cos(L.yaw), r = dx * Math.cos(L.yaw) - dz * Math.sin(L.yaw);
    const ang = Math.atan2(r, f);
    const kind = /shot|boom|flash/.test(key) ? 'shot' : /ab/.test(key) ? 'ab' : /ping/.test(key) ? 'ping' : 'step';
    const el = document.createElement('div');
    el.className = 'snd-arc ' + kind;
    el.style.transform = `translate(-50%, -50%) rotate(${ang}rad) translateY(-86px)`;
    el.style.setProperty('--o', String(Math.max(0.35, 1 - d / 45)));
    $('snd-ring').appendChild(el);
    setTimeout(() => el.remove(), 1100);
  }
  caption(text, pos, key, maxDist = 0, every = 1.6) {
    if (ST().soundRing && pos) this.soundRing(pos, key, maxDist);
    if (!ST().subtitles || !this.local) return;
    const now = performance.now() / 1000;
    this.capLast ||= {};
    if (now - (this.capLast[key] || 0) < every) return;
    let arrow = '';
    if (pos) {
      const L = this.local, dx = pos[0] - L.pos[0], dz = pos[2] - L.pos[2], d = Math.hypot(dx, dz);
      if (maxDist && d > maxDist) return;
      if (d > 1.5) {
        const f = -dx * Math.sin(L.yaw) - dz * Math.cos(L.yaw), r = dx * Math.cos(L.yaw) - dz * Math.sin(L.yaw);
        const a = Math.atan2(r, f) * 180 / Math.PI;
        arrow = Math.abs(a) < 35 ? ' ↑' : Math.abs(a) > 145 ? ' ↓' : a > 0 ? ' →' : ' ←';
      }
    }
    this.capLast[key] = now;
    let box = document.getElementById('captions');
    if (!box) { box = document.createElement('div'); box.id = 'captions'; document.getElementById('hud').appendChild(box); }
    const el = document.createElement('div'); el.className = 'cap'; el.textContent = text + arrow;
    box.appendChild(el);
    while (box.children.length > 4) box.firstChild.remove();
    setTimeout(() => el.remove(), 2200);
  }

  isEnemyId(id) {
    if (id === this.myId) return false;
    if (isFfa(this.mode) && !(this.brTeam > 1)) return true;
    const a = this.roster.get(id), me = this.roster.get(this.myId);
    return !a || !me || a.team !== me.team;
  }

  createOther(p, old) {
    const enemy = this.isEnemyId(p.id);
    const ch = buildCharacter(p.agent, enemy ? ST().enemyColor : ALLY, p.of, p.skins?.hat || null, p.skins?.back || null); // 1.87 : couvre-chef et dos du casier
    if (enemy) ch.xmat.color.set(ST().enemyColor);
    this.scene.add(ch.root);
    ch.root.visible = false;
    return { id: p.id, ch, enemy, buf: old ? old.buf : [], cur: null, walkPhase: 0, stepT: 0, deadT: 0, lastPos: null, opacity: 1, fireT: 0 };
  }

  // nom + barre de vie au-dessus des coéquipiers (1.28) : recréé si besoin, redessiné quand le nom ou les PV changent
  updateAllyTag(o, st) {
    const want = !o.enemy && !!st && st.al && ST().allyTags !== false;
    if (!want) { if (o.tag) o.tag.visible = false; return; }
    if (!o.tag) {
      const c = document.createElement('canvas'); c.width = 256; c.height = 64;
      const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
      o.tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, sizeAttenuation: false, transparent: true }));
      o.tag.scale.set(0.24, 0.06, 1); o.tag.position.y = 2.1; o.tag.renderOrder = 1000;
      o.tag.userData = { c, tex, key: '' };
      o.ch.root.add(o.tag);
    }
    o.tag.visible = true;
    const name = this.nameOf(o.id) || '?';
    const hp = st.hp == null ? null : Math.max(0, Math.min(100, Math.ceil(st.hp)));
    const ar = Math.max(0, Math.ceil(st.ar || 0));
    const key = name + '|' + hp + '|' + (ar > 0 ? 1 : 0);
    if (o.tag.userData.key === key) return;
    o.tag.userData.key = key;
    const { c, tex } = o.tag.userData, g = c.getContext('2d');
    g.clearRect(0, 0, 256, 64);
    let fs = 28; g.font = `bold ${fs}px Rajdhani, sans-serif`;
    while (g.measureText(name).width > 240 && fs > 16) { fs -= 2; g.font = `bold ${fs}px Rajdhani, sans-serif`; } // nom long : police réduite
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineWidth = 5; g.strokeStyle = 'rgba(0,0,0,.85)'; g.strokeText(name, 128, 20);
    g.fillStyle = ALLY; g.fillText(name, 128, 20);
    if (hp != null) {
      const w = 150, x = 128 - w / 2, y = 42, h = 10;
      g.fillStyle = 'rgba(0,0,0,.7)'; g.fillRect(x - 2, y - 2, w + 4, h + 4);
      g.fillStyle = hp > 60 ? '#3dff8a' : hp > 30 ? '#ffd24d' : '#ff4f6d'; g.fillRect(x, y, w * hp / 100, h);
      if (ar > 0) { g.fillStyle = '#6fb8ff'; g.fillRect(x, y + h - 3, w * Math.min(1, ar / 50), 3); } // armure : liseré bleu
      g.font = 'bold 16px Rajdhani, sans-serif'; g.lineWidth = 3; g.strokeText(String(hp), x + w + 18, y + h / 2 + 1); g.fillStyle = '#fff'; g.fillText(String(hp), x + w + 18, y + h / 2 + 1);
    }
    tex.needsUpdate = true;
  }

  setOtherWeapon(o, wid) {
    const skin = this.roster.get(o.id)?.skins?.[wid] || 'default';
    const key = wid + skin;
    if (o.ch.weaponKey === key) return;
    o.ch.weaponKey = key;
    if (o.ch.weapon) { o.ch.hand.remove(o.ch.weapon); o.ch.weapon.traverse(x => x.geometry?.dispose()); }
    const w = buildWeapon(WEAPONS[wid]?.model || 'rifle', skin);
    mergeByMaterial(w); // 1.76 : arme des autres joueurs en 2-3 morceaux au lieu d'une dizaine
    w.scale.setScalar(o.ch.gunScale || 0.94); o.ch.hold = WEAPONS[wid]?.model || 'rifle';
    o.ch.hand.add(w);
    o.ch.weapon = w;
    o.opacity = -1;
  }

  // ======================= HUD =======================
  initHUD() {
    applyCrosshair($('crosshair'));
    $('abilities').style.display = this.opts.noAbilities ? 'none' : '';
    for (const id of ['streak', 'leader', 'ult-warn', 'combat']) $(id).textContent = '';
    $('end-vote').innerHTML = '';
    document.querySelectorAll('.end-endorse').forEach(x => x.remove());
    $('p-tacpause').style.display = this.isHost ? '' : 'none';
    $('p-tacpause').onclick = () => { this.net.send('tacPause'); $('p-tacpause').style.display = 'none'; this.lock(); };
    if (!this.spec) { const tip = $('tip'); tip.textContent = '💡 ' + (this.range ? `Champ de tir : appuie sur ${KB('ready')} pour lancer le défi de visée de 60 secondes.` : TIPS[(Math.random() * TIPS.length) | 0]); tip.classList.add('show'); clearTimeout(this.tipT); this.tipT = setTimeout(() => tip.classList.remove('show'), 9000); }
    $('netgraph').style.display = ST().netGraph ? 'block' : 'none';
    $('fps').style.display = ST().fps ? 'block' : 'none';
    $('minimap').style.display = ST().minimap ? 'block' : 'none';
    $('killfeed').innerHTML = '';
    $('game-chat').querySelector('.log').innerHTML = '';
    $('end-screen').classList.remove('show');
    $('scoreboard').classList.remove('show');
    $('buy-menu').classList.remove('show');
    $('pause-menu').classList.remove('show');
    $('death-info').innerHTML = '';
    $('banner').className = '';
    $('credits').style.display = isFfa(this.mode) ? 'none' : 'flex';
    $('click-to-play').style.display = isTouchDevice() ? 'none' : 'block';
    $('buy-x').onclick = () => this.toggleBuy(false);
    this.buildAbilityHUD();
    this.buildBuyMenu();
  }

  buildAbilityHUD() {
    const agent = AGENTS[this.roster.get(this.myId)?.agent || this.pendingAgent || 'ignis'];
    this.hudAgent = agent.id;
    const el = $('abilities');
    el.innerHTML = ['q', 'e', 'x'].map(k => {
      const ab = agent.abilities[k];
      return `<div class="ability ${k === 'x' ? 'ult' : ''}" data-k="${k}" style="--c:${agent.color}" title="${esc(ab.name)} — ${esc(ab.desc)}">
        <div class="ic">${ICONS[ab.type] || '•'}</div><div class="k">${esc(KB(k === 'q' ? 'abilityQ' : k === 'e' ? 'abilityE' : 'ult'))}</div>
        ${k === 'x' ? `<div class="pips">${'<i></i>'.repeat(ab.cost)}</div>` : '<div class="ch"></div>'}</div>`;
    }).join('');
  }

  // dessin du motif de recul : où partiraient les balles d'une rafale si on ne compense pas
  recoilSvg(id) {
    const w = WEAPONS[id], n = Math.min(w.mag || 20, RECOIL_PATTERNS[id].length + 5);
    let x = 0, y = 0; const pts = [];
    for (let i = 0; i < n; i++) { pts.push([x, y]); x += recoilX(id, i) * 2.2; y += (i < 3 ? 0.6 : 1); }
    const maxY = Math.max(...pts.map(p => p[1])) || 1, maxX = Math.max(1, ...pts.map(p => Math.abs(p[0])));
    const sx = 16 / maxX, sy = 38 / maxY;
    return `<svg class="buy-pat" viewBox="-22 -44 44 48" title="Motif de recul : toujours le même, apprends à le compenser">${pts.map(([px, py], i) => `<circle cx="${(px * sx).toFixed(1)}" cy="${(-py * sy).toFixed(1)}" r="${i === 0 ? 2.4 : 1.6}" fill="${i === 0 ? '#ffcf5a' : '#e9ecf5'}" opacity="${(1 - i / n * 0.6).toFixed(2)}"/>`).join('')}</svg>`;
  }
  buildBuyMenu() {
    const cols = [
      ['PISTOLETS', ['spark', 'hornet']],
      ['PM & POMPE', ['viper', 'brute']],
      ['FUSILS', ['tempest', 'lancer']],
      ['PRÉCISION', ['longbow']],
      ['PROTECTION', ['light', 'heavy', 'kit']],
    ];
    // partie perso : seules les armes autorisées sont proposées
    const rule = WEAPON_RULES[this.opts?.weapons];
    if (rule) for (const c of cols) c[1] = c[1].filter(id => !WEAPONS[id] || rule.allow.includes(id));
    $('buy-cols').innerHTML = cols.filter(([, items]) => items.length).map(([title, items]) => `<div class="buy-col"><h4>${title}</h4>${items.map(id => {
      const w = WEAPONS[id], a = ARMOR[id] || (id === KIT.id ? KIT : null);
      const name = w ? w.name : a.name;
      const cost = w ? w.cost : a.cost;
      const stat = w ? `${w.damage}${w.pellets > 1 ? '×' + w.pellets : ''} dég · ${w.mag} balles · ${w.auto ? 'auto' : 'semi'}${w.ads ? ' · viseur' : w.scope ? ' · lunette' : ''}${w.aim ? ` · visée ${w.aim < 0.16 ? 'rapide' : w.aim < 0.25 ? 'moyenne' : 'lente'}` : ''}` : id === KIT.id ? `désamorçage en ${KIT.defuseTime} s (défense)` : `+${a.value} armure`;
      const lock = w && this.unlocks && (WEAPON_UNLOCK[id] || 1) > this.level;
      const pat = w && RECOIL_PATTERNS[id] ? this.recoilSvg(id) : '';
      return `<div class="buy-item ${lock ? 'locked' : ''}" data-item="${id}">${pat}<div class="bn">${name}${lock ? ` <span class="lock">🔒 NIV. ${WEAPON_UNLOCK[id]}</span>` : ''}</div><div class="bp">${cost ? cost : 'GRATUIT'}</div><div class="bs">${stat}</div></div>`;
    }).join('')}</div>`).join('');
    $('buy-cols').onclick = e => {
      const it = e.target.closest('.buy-item');
      if (!it || it.classList.contains('locked')) return;
      if (this.buyFor && WEAPONS[it.dataset.item]) { this.net.send('buy', { item: it.dataset.item, for: this.buyFor }); this.buyFor = null; this.buyCache = {}; SFX.playUI('buy'); return; }
      this.net.send('buy', { item: it.dataset.item });
      SFX.playUI('buy');
    };
    // clic droit sur un objet possédé : revente
    $('buy-cols').oncontextmenu = e => { const it = e.target.closest('.buy-item'); if (it?.classList.contains('owned')) this.sellItem(it.dataset.item); };
    let extra = $('buy-extra');
    if (!extra) { extra = document.createElement('div'); extra.id = 'buy-extra'; $('buy-cols').after(extra); }
    const roundMode = !isFfa(this.mode);
    extra.innerHTML = `<div class="buy-row">
        <div class="buy-gear">${roundMode ? '<h4>TON ÉQUIPEMENT <span class="muted">(clic droit sur un objet pour le revendre)</span></h4><div id="buy-gear"></div>' : ''}</div>
        <div class="buy-acts">
          <button class="btn small" data-bact="rebuy" title="Rachète l'équipement de la manche précédente">⟲ RACHETER <kbd>${esc(KB('rebuy'))}</kbd></button>
          <span class="buy-favs">${[0, 1, 2].map(i => `<span class="bfav"><button class="btn small ghost" data-fav="${i}"></button><button class="btn small ghost" data-favsave="${i}" title="Enregistrer l'équipement actuel dans ce favori">💾</button></span>`).join('')}</span>
          ${roundMode && this.mode !== 'duel' ? '<button class="btn small" data-bact="request">🙋 DEMANDER UNE ARME</button>' : ''}
          ${this.mode === 'assault' ? '<button class="btn small" data-bact="timeout" title="Prolonge la phase d\'achat de 30 s pour tout le monde (une fois par mi-temps et par équipe)">⏸ TEMPS MORT</button>' : ''}
          ${roundMode ? `<button class="btn small primary" data-bact="ready">✔ PRÊT <kbd>${esc(KB('ready'))}</kbd></button>` : ''}
        </div>
      </div>
      <div class="buy-row"><div class="buy-eco muted" id="buy-eco"></div><div class="buy-team" id="buy-team"></div></div>`;
    // sélection d'un coéquipier dès l'appui (la liste est redessinée quand l'argent des autres change)
    extra.onpointerdown = e => {
      const row = e.target.closest('.bt-row[data-bfor]');
      if (row && !e.target.closest('button') && e.button === 0) { this.buyFor = this.buyFor === row.dataset.bfor ? null : row.dataset.bfor; this.buyCache = {}; if (this.snap && this.me) this.updateBuyExtra(this.snap, this.me); }
    };
    extra.onclick = e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.bact === 'rebuy') this.rebuy();
      else if (b.dataset.bact === 'request') this.requestWeapon();
      else if (b.dataset.bact === 'timeout') this.net.send('timeout');
      else if (b.dataset.bact === 'ready') this.sendReady();
      else if (b.dataset.sell) this.sellItem(b.dataset.sell);
      else if (b.dataset.bfor !== undefined) { this.buyFor = b.dataset.bfor || null; this.buyCache = {}; }
      else if (b.dataset.fav !== undefined) { const l = this.favs()[+b.dataset.fav]; if (l) this.buyLoadout(l); else this.centerMsg('FAVORI VIDE : CLIQUE SUR 💾 POUR L\'ENREGISTRER', 2); }
      else if (b.dataset.favsave !== undefined) { const l = this.currentLoadout(); if (!l) { this.centerMsg('ACHÈTE D\'ABORD UNE ARME OU UN GILET', 2); return; } this.favs()[+b.dataset.favsave] = l; save(); if (!this.isGuest) this.net.send('saveLoadouts', { loadouts: this.favs() }); this.renderFavs(); this.centerMsg(`FAVORI ${+b.dataset.favsave + 1} ENREGISTRÉ`, 1.5); }
    };
    this.renderFavs();
    this.buyCache = {};
  }

  // ---------- équipements : revente, rachat, favoris ----------
  favs() { if (!Array.isArray(profile.loadouts) || profile.loadouts.length !== 3) profile.loadouts = [null, null, null]; return profile.loadouts; }
  loadoutLabel(l) { return [l.w1, l.w2, l.armor].filter(Boolean).map(id => WEAPONS[id]?.name || ARMOR[id]?.name || id).join(' + '); }
  renderFavs() {
    document.querySelectorAll('#buy-extra [data-fav]').forEach(b => { const l = this.favs()[+b.dataset.fav]; b.textContent = `★${+b.dataset.fav + 1} ${l ? this.loadoutLabel(l) : '(vide)'}`; b.classList.toggle('empty', !l); });
  }
  currentLoadout() {
    const me = this.me; if (!me) return null;
    const l = { w1: me.wp[1]?.[0] || null, w2: me.wp[2] && me.wp[2][0] !== 'spark' ? me.wp[2][0] : null, armor: me.ar >= 50 ? 'heavy' : me.ar >= 25 ? 'light' : null };
    return l.w1 || l.w2 || l.armor ? l : null;
  }
  buyLoadout(l) {
    const me = this.me; if (!me?.al) return;
    if (!isFfa(this.mode) && this.snap?.ph !== 'buy') { this.centerMsg('ACHAT POSSIBLE SEULEMENT PENDANT LA PHASE D\'ACHAT', 2); return; }
    let n = 0;
    for (const id of [l.w1, l.w2]) if (id && WEAPONS[id] && me.wp[WEAPONS[id].slot]?.[0] !== id) { this.net.send('buy', { item: id }); n++; }
    if (l.armor && ARMOR[l.armor] && me.ar < ARMOR[l.armor].value) { this.net.send('buy', { item: l.armor }); n++; }
    if (n) SFX.playUI('buy'); else this.centerMsg('TU AS DÉJÀ CET ÉQUIPEMENT', 1.5);
  }
  rebuy() { if (this.lastLoadout) this.buyLoadout(this.lastLoadout); else this.centerMsg('RIEN À RACHETER POUR L\'INSTANT', 1.5); }
  sellValue(item) {
    if (ARMOR[item]) return this.bought.armor === item ? ARMOR[item].cost : 0;
    const d = WEAPONS[item]; if (!d) return 0;
    return this.bought['s' + d.slot] === item ? d.cost : Math.floor(d.cost / 2 / 50) * 50;
  }
  sellItem(item) {
    if (ARMOR[item] || item === 'armor') { this.net.send('sell', { item: 'armor' }); return; }
    const d = WEAPONS[item]; if (!d || d.slot === 3) return;
    this.net.send('sell', { slot: d.slot });
  }
  requestWeapon() {
    const now = performance.now() / 1000; if (now - (this.reqT || 0) < 5) return; this.reqT = now;
    this.net.send('chat', { text: `🙋 J'ai besoin d'une arme ! (${this.me?.$ ?? 0} crédits)`, teamOnly: true });
    this.centerMsg('DEMANDE ENVOYÉE À TON ÉQUIPE', 1.5);
  }
  sendReady() {
    if (this.range) { this.startChallenge(); return; }
    if (isFfa(this.mode) || this.snap?.ph !== 'buy') return;
    this.net.send('ready');
  }
  // contenu dynamique du menu d'achat (équipement, équipe, prévision des crédits)
  updateBuyExtra(s, me) {
    const set = (id, html) => { if (this.buyCache[id] !== html) { this.buyCache[id] = html; const el = $(id); if (el) el.innerHTML = html; } };
    if (!isFfa(this.mode)) {
      const rows = [];
      for (const sl of [1, 2]) { const w = me.wp[sl]; if (w && !(sl === 2 && w[0] === 'spark')) rows.push(`<div class="bg-row"><span>${esc(WEAPONS[w[0]].name)}</span><button class="btn small ghost" data-sell="${w[0]}" ${s.ph === 'buy' ? '' : 'disabled'}>VENDRE +${this.sellValue(w[0])}</button></div>`); }
      if (me.ar > 0) { const it = this.bought.armor; rows.push(`<div class="bg-row"><span>Gilet (${me.ar})</span>${it ? `<button class="btn small ghost" data-sell="${it}" ${s.ph === 'buy' ? '' : 'disabled'}>VENDRE +${ARMOR[it].cost}</button>` : '<span class="muted small">gardé de la manche précédente</span>'}</div>`); }
      set('buy-gear', rows.join('') || '<span class="muted small">Rien à revendre : le pistolet Spark et le couteau sont gratuits.</span>');
    }
    if (this.mode === 'assault') {
      const myTeam = this.roster.get(this.myId)?.team;
      const streak = this.lossStreak?.[myTeam] || 0, lb = lossBonus(streak + 1);
      const loss = Math.min(ROUND.maxMoney, me.$ + lb), win = Math.min(ROUND.maxMoney, me.$ + ROUND.winMoney);
      set('buy-eco', `Manche suivante, si tu gardes tes crédits : <b>${loss}</b> en cas de défaite (bonus de défaite <b>+${lb}</b>${streak ? `, ${streak} défaite(s) d'affilée` : ''}) · <b>${win}</b> en cas de victoire <span class="muted">(+${ROUND.killMoney} par élimination)</span>`);
      const mates = s.players.filter(p => p.i !== this.myId && this.roster.get(p.i)?.team === myTeam);
      if (this.buyFor && !mates.some(p => p.i === this.buyFor && p.al)) this.buyFor = null;
      set('buy-team', mates.length ? `<h4>TON ÉQUIPE <span class="muted">(clique sur un coéquipier pour lui acheter une arme)</span></h4>${this.buyFor ? `<div class="bt-for">🎁 Tu achètes pour <b>${esc(this.nameOf(this.buyFor))}</b> : choisis une arme · <button class="btn small ghost" data-bfor="">ANNULER</button></div>` : ''}${mates.map(p => `<div class="bt-row ${p.al ? '' : 'dead'} ${this.buyFor === p.i ? 'sel' : ''}" ${p.al && s.ph === 'buy' ? `data-bfor="${esc(p.i)}" title="Acheter une arme pour ${esc(this.nameOf(p.i))}"` : ''}><span>${esc(this.nameOf(p.i))}${p.rd ? ' <b class="ok">✔</b>' : ''}</span><span class="gold">${p.$ ?? '—'}</span><span>${esc(WEAPONS[p.pw]?.name || '—')}</span><span class="muted">${p.ar ? '⛉ ' + p.ar : ''}</span></div>`).join('')}` : '');
    }
    const tb = document.querySelector('#buy-extra [data-bact="timeout"]');
    if (tb) { tb.disabled = s.ph !== 'buy' || !!this.timeoutUsedHalf || !!this.knifeRound; tb.textContent = this.timeoutUsedHalf ? '⏸ TEMPS MORT UTILISÉ' : '⏸ TEMPS MORT'; }
    const rb = document.querySelector('#buy-extra [data-bact="ready"]');
    if (rb) { rb.disabled = s.ph !== 'buy' || !!this.self?.rd; rb.innerHTML = `✔ PRÊT${this.readyN ? ` ${this.readyN.n}/${this.readyN.total}` : ''} <kbd>${esc(KB('ready'))}</kbd>`; }
  }

  buildTeamIcons() {
    if (isFfa(this.mode)) { $('icons-left').innerHTML = ''; $('icons-right').innerHTML = ''; return; }
    const me = this.roster.get(this.myId);
    const allies = [], enemies = [];
    for (const p of this.roster.values()) (me && p.team === me.team ? allies : enemies).push(p);
    const html = (list, ally) => list.map(p => `<div data-id="${p.id}">${agentIconHTML(p.agent)}${ally && p.id !== this.myId ? '<i class="hpb"><b></b></i>' : ''}</div>`).join('');
    $('icons-left').innerHTML = html(allies, true);
    $('icons-right').innerHTML = html(enemies, false);
    if (this.hudAgent !== me?.agent) this.buildAbilityHUD();
  }

  // ---------- réactions rapides (👏 à un coéquipier qui vient d'éliminer quelqu'un) ----------
  offerReaction(id) {
    this.reactTarget = { id, until: performance.now() / 1000 + 5 };
    let h = $('react-hint');
    if (!h) { h = document.createElement('div'); h.id = 'react-hint'; $('hud').appendChild(h); }
    h.classList.remove('sent');
    h.innerHTML = `<kbd>${esc(keyName(ST().keys.react))}</kbd> 👏 Bravo à <b>${esc(this.nameOf(id))}</b>`;
    h.classList.add('show');
    clearTimeout(this.reactHT); this.reactHT = setTimeout(() => h.classList.remove('show'), 5000);
  }
  sendReaction() {
    const t = this.reactTarget;
    if (!t || performance.now() / 1000 > t.until) return;
    this.reactTarget = null;
    this.net.send('react', { id: t.id, e: 0 });
  }
  showReaction(m) {
    let box = $('react-recv');
    if (!box) { box = document.createElement('div'); box.id = 'react-recv'; $('hud').appendChild(box); }
    const el = document.createElement('div'); el.className = 'rr';
    el.innerHTML = `<span class="re">${['👏', '🔥', '😮', 'GG'][m.e] || '👏'}</span> <b>${esc(this.nameOf(m.from) === '???' ? m.name : this.nameOf(m.from))}</b> te félicite !`;
    box.appendChild(el); while (box.children.length > 3) box.firstChild.remove();
    SFX.playNotify?.();
    setTimeout(() => el.remove(), 3500);
  }
  // ---------- résumé de fin de manche ----------
  roundSummary(m, win) {
    if (isFfa(this.mode)) return;
    let el = $('round-sum');
    if (!el) { el = document.createElement('div'); el.id = 'round-sum'; $('hud').appendChild(el); }
    const myTeam = this.roster.get(this.myId)?.team;
    const sc = m.score || this.snap?.sc || {};
    const mine = sc[myTeam] ?? 0, theirs = sc[myTeam === 'alpha' ? 'beta' : 'alpha'] ?? 0;
    el.className = 'show ' + (m.winner ? (win ? 'win' : 'lose') : '');
    el.innerHTML = `<div class="rs-score"><span class="ally">${mine}</span><i>–</i><span class="enemy">${theirs}</span></div>
      <div class="rs-me"><div><b>${this.roundKills || 0}</b><span>élimination${(this.roundKills || 0) > 1 ? 's' : ''}</span></div><div><b>${Math.round(this.roundDmg || 0)}</b><span>dégâts</span></div><div><b>${this.self?.$ ?? '—'}</b><span>crédits</span></div></div>
      <div class="rs-goal muted">Objectif : ${this.target} manches${mine === this.target - 1 ? ' · <b class="gold">balle de match !</b>' : ''}</div>`;
    clearTimeout(this.rsT); this.rsT = setTimeout(() => { el.className = ''; }, 4200);
  }
  // ---------- barre de progression du match (sous le chrono) ----------
  updateProgress(s, myTeam) {
    let el = $('match-prog');
    if (!el) { el = document.createElement('div'); el.id = 'match-prog'; el.innerHTML = '<i class="mp-a"></i><i class="mp-b"></i>'; document.querySelector('#hud .mid')?.appendChild(el); }
    if (!el.isConnected) return;
    let a = 0, b = 0;
    if (this.mode === 'gungame') { a = ((this.self?.gl || 0)) / (GUN_LADDER.length - 1); b = Math.max(0, ...s.players.filter(p => p.i !== this.myId).map(p => p.gl || 0)) / (GUN_LADDER.length - 1); }
    else if (isLastStand(this.mode)) { el.style.display = 'none'; return; }
    else if (isFfa(this.mode)) { a = (this.self?.k ?? 0) / this.target; b = Math.max(0, ...s.players.filter(p => p.i !== this.myId).map(p => p.k)) / this.target; }
    else { a = (s.sc[myTeam] ?? 0) / this.target; b = (s.sc[myTeam === 'alpha' ? 'beta' : 'alpha'] ?? 0) / this.target; }
    el.style.display = '';
    el.firstChild.style.width = Math.min(100, a * 100) + '%';
    el.lastChild.style.width = Math.min(100, b * 100) + '%';
    el.title = isFfa(this.mode) ? 'Toi (à gauche) et le meilleur adversaire (à droite)' : 'Progression vers l\'objectif : ton équipe à gauche, l\'adversaire à droite';
  }

  banner(title, sub = '', cls = '', dur = 2.5) {
    const b = $('banner');
    b.querySelector('.b-title').textContent = title;
    b.querySelector('.b-sub').textContent = sub;
    b.className = 'show ' + cls;
    clearTimeout(this.bannerT);
    this.bannerT = setTimeout(() => { b.className = ''; }, dur * 1000);
  }

  centerMsg(text, dur = 2) {
    $('center-msg').textContent = text;
    clearTimeout(this.cmT);
    this.cmT = setTimeout(() => { $('center-msg').textContent = ''; }, dur * 1000);
  }

  nameOf(id) {
    const r = this.roster.get(id);
    if (!r) return '???';
    // mode streamer : les pseudos des autres joueurs sont remplacés
    if (ST().streamer && id !== this.myId && !r.bot) return 'Joueur ' + ([...this.roster.keys()].filter(k => !this.roster.get(k).bot).indexOf(id) + 1);
    return r.name;
  }

  addKillfeed(m) {
    const kf = $('killfeed');
    const cls = id => id === this.myId ? 'ally' : this.isEnemyId(id) ? 'enemy' : 'ally';
    const wname = WEAPONS[m.w]?.name || { fire: 'Feu', shock: 'Électricité', frost: 'Givre', trap: 'Piège', core: 'Noyau', admin: 'Admin', fall: 'Chute', bash: 'Coup de crosse', zone: 'Zone', nade: 'Grenade', bleed: 'À terre' }[m.w] || m.w;
    const div = document.createElement('div');
    div.className = 'kf' + (m.k === this.myId || m.v === this.myId ? ' mine' : '');
    div.innerHTML = (m.k ? `<span class="${cls(m.k)}">${esc(this.nameOf(m.k))}</span>` : '') +
      `<span class="w">${esc(wname).toUpperCase()}${m.h ? ' ◎' : ''}</span><span class="${cls(m.v)}">${esc(this.nameOf(m.v))}</span>`;
    kf.prepend(div);
    while (kf.children.length > 6) kf.lastChild.remove();
    setTimeout(() => div.remove(), 7000);
  }

  // ---- clips Medal (1.50) : dans le launcher, chaque moment fort est transmis à Medal (s'il est installé) ----
  medalClip(id) { try { if (ST().medalClips !== false) window.eclipseLauncher?.medal?.(id); } catch { /* */ } }
  // ---- blagues de l'administrateur (1.15) ----
  trollOn(k) { return (this.trolls[k] || 0) > performance.now() / 1000; }
  fxOn(id, k) { return (this.trollFx.get(id)?.[k] || 0) > performance.now() / 1000; }
  onTroll(m) {
    const now = performance.now() / 1000;
    if (m.kind === 'stop') { this.trolls = {}; document.querySelectorAll('.troll-ov, #troll-snow').forEach(e => e.remove()); $('hud')?.classList.remove('troll-wobble'); this.hudWob = false; const cv = this.renderer.domElement; cv.style.filter = ''; cv.style.transform = ''; this.trollFov = 1; this.updateFov(); this.onResize(); return; }
    this.trolls[m.kind] = now + m.s; this.trollBy = m.by || 'l\'admin';
    if (m.kind === 'fakeban' || m.kind === 'fakedc' || m.kind === 'fakeupdate') this.trollOverlay(m.kind, m.s, this.trollBy);
    if (m.kind === 'flash') { this.local.flashUntil = now + m.s; this.local.flashDur = m.s; }
    if (m.kind === 'confetti') this.domConfetti();
    if (m.kind === 'pixel') this.onResize();
  }
  trollOverlay(kind, s, by) {
    const el = document.createElement('div'); el.className = 'troll-ov ' + kind;
    el.innerHTML = kind === 'fakeban'
      ? '<div class="to-box ban"><h2>⛔ TU AS ÉTÉ BANNI</h2><p>Raison : comportement suspect · durée : définitive</p></div>'
      : kind === 'fakeupdate' ? '<div class="to-box upd"><h2>⬇ MISE À JOUR OBLIGATOIRE</h2><p>Installation de la version 99.0 — ne quitte pas le jeu</p><div class="to-bar"><i></i></div><p class="to-pct">0 %</p></div>'
      : '<div class="to-box"><div class="to-spin"></div><h2>Connexion perdue…</h2><p>Reconnexion au serveur en cours</p></div>';
    if (kind === 'fakeupdate') { const t0 = performance.now(), dur = Math.max(1500, Math.min(4, s - 1.5) * 1000), tick = () => { const k = Math.min(0.99, (performance.now() - t0) / dur), bar = el.querySelector('.to-bar i'), pc = el.querySelector('.to-pct'); if (!bar) return; bar.style.width = `${k * 100}%`; pc.textContent = `${Math.floor(k * 100)} %${k >= 0.99 ? ' — bloqué…' : ''}`; requestAnimationFrame(tick); }; requestAnimationFrame(tick); }
    document.body.appendChild(el);
    setTimeout(() => { el.innerHTML = `<div class="to-box joke"><h2>😜 C'EST UNE BLAGUE !</h2><p>${esc(by)} t'a bien eu.</p></div>`; }, Math.max(1500, Math.min(4, s - 1.5) * 1000));
    setTimeout(() => el.remove(), s * 1000);
  }
  domConfetti(emoji = false) {
    const box = document.createElement('div'); box.className = 'confetti';
    if (emoji) { const E = ['😂', '🤡', '💩', '🐔', '🦆', '🍌', '👀', '🔥', '😜', '🥴'];
      box.innerHTML = Array.from({ length: 24 }, () => `<i class="emo" style="left:${Math.random() * 100}%;animation-delay:${(Math.random() * 0.6).toFixed(2)}s;animation-duration:${(2 + Math.random() * 1.5).toFixed(2)}s">${E[(Math.random() * E.length) | 0]}</i>`).join('');
      document.body.appendChild(box); setTimeout(() => box.remove(), 4000); return; }
    const cols = ['#ff4f6d', '#19e3c4', '#ffcf5a', '#8b5cff', '#3d9bff', '#ffffff'];
    box.innerHTML = Array.from({ length: 70 }, () => `<i style="left:${Math.random() * 100}%;background:${cols[(Math.random() * cols.length) | 0]};animation-delay:${(Math.random() * 0.8).toFixed(2)}s;animation-duration:${(1.8 + Math.random() * 1.4).toFixed(2)}s"></i>`).join('');
    document.body.appendChild(box); setTimeout(() => box.remove(), 4000);
  }
  confettiAt(id) {
    const o = this.others.get(id); const p = o?.cur?.p; if (!p) return;
    const cols = ['#ff4f6d', '#19e3c4', '#ffcf5a', '#8b5cff', '#3d9bff'];
    for (let i = 0; i < 14; i++) this.addImpact([p[0] + (Math.random() - 0.5) * 1.6, p[1] + 1.4 + Math.random() * 1.2, p[2] + (Math.random() - 0.5) * 1.6], cols[i % cols.length], 0.35, 0.9);
  }
  // pastille « blague en cours » (le joueur sait que c'est une blague)
  updateTrollBadge() {
    const now = performance.now() / 1000;
    const act = Object.entries(this.trolls).filter(([, t]) => t > now).map(([k]) => TROLL_NAMES[k] || k);
    let el = $('troll-badge');
    if (!act.length) { if (el) el.remove(); return; }
    if (!el) { el = document.createElement('div'); el.id = 'troll-badge'; $('hud').appendChild(el); }
    const txt = `😜 Blague de ${this.trollBy || 'l\'admin'} : ${act.map(n => tr(n)).join(', ')}`;
    if (el.textContent !== txt) el.textContent = txt;
  }


  addChat(m) {
    const log = $('game-chat').querySelector('.log');
    const d = document.createElement('div');
    const myTeam = this.roster.get(this.myId)?.team;
    const sys = m.from === 'SYSTÈME' || m.system;
    if (!sys && this.muted.has(m.from)) return;
    if (!sys && ST().chatMode === 'off') return;
    if (!sys && ST().chatMode === 'team' && !m.teamOnly && !m.radio) return;
    if (!sys && ST().streamer) m = { ...m, from: [...this.roster.values()].find(r => r.name === m.from && r.id !== this.myId) ? this.nameOf([...this.roster.values()].find(r => r.name === m.from).id) : m.from };
    const color = m.from === 'SYSTÈME' ? '#ffcf5a' : isFfa(this.mode) ? '#c4b0ff' : m.team === myTeam ? ALLY : ENEMY;
    const tag = m.party ? '<span class="tag party">GROUPE</span>' : m.radio ? '<span class="tag radio">RADIO</span>' : m.teamOnly ? '<span class="tag team">ÉQUIPE</span>' : '';
    d.className = m.radio ? 'radio' : m.teamOnly ? 'team' : '';
    d.innerHTML = m.me ? `<i style="color:#c4b0ff">${esc(m.text)}</i>` : `${tag}<b style="color:${color}">${esc(m.from)}</b> : ${esc(emojify(m.text))}`;
    log.appendChild(d);
    while (log.children.length > 8) log.firstChild.remove();
  }
  addWhisper(m) {
    const log = $('game-chat').querySelector('.log');
    const d = document.createElement('div'); d.className = 'whisper';
    d.innerHTML = m.to ? `<span class="tag mp">MP</span>à <b>${esc(m.to)}</b> : ${esc(m.text)}` : `<span class="tag mp">MP</span>de <b>${esc(m.from)}</b> : ${esc(m.text)}`;
    log.appendChild(d);
    while (log.children.length > 8) log.firstChild.remove();
  }

  addClanChat(m) {
    const log = $('game-chat').querySelector('.log');
    const d = document.createElement('div'); d.className = 'whisper';
    d.innerHTML = `<span class="tag clan">${esc(m.tag)}</span>${m.from ? `<b>${esc(m.from)}</b> : ` : ''}${esc(emojify(m.text))}`;
    log.appendChild(d);
    while (log.children.length > 8) log.firstChild.remove();
  }

  // ---------- messages radio ----------
  toggleRadio(v = !this.radioOpen) {
    if (isFfa(this.mode)) return;
    this.radioOpen = v;
    const el = $('radio-menu');
    if (v) el.innerHTML = `<h4>RADIO <span class="muted">(chiffre pour envoyer, ${esc(KB('radio'))} pour fermer)</span></h4>` + RADIO.map((t, i) => `<div><b>${i + 1}</b> ${esc(t)}</div>`).join('');
    el.classList.toggle('show', v);
  }

  toggleEmote(v = !this.emoteOpen) {
    const was = this.emoteOpen;
    this.emoteOpen = v;
    // 1.46 : souris libérée pour cliquer dans la grille des émotes (comme le menu d'achat), puis reprise à la fermeture
    const cv = this.renderer?.domElement;
    if (v && !was && document.pointerLockElement === cv && !isTouchDevice()) { this.expectUnlock = true; document.exitPointerLock?.(); }
    if (!v && was && cv && !this.ended && document.pointerLockElement !== cv && !isTouchDevice()) { try { const r = cv.requestPointerLock({ unadjustedMovement: !!ST().rawInput }); r?.catch?.(() => cv.requestPointerLock()); } catch { /* */ } }
    const el = $('emote-menu');
    if (v) el.innerHTML = `<h4>ÉMOTES · ${ANIMS.length} <span class="muted">(clic · 1 à 8 pour les premières · Maj + chiffre : message)</span></h4><div class="emo-grid">` + ANIMS.map((t, i) => `<div data-emote="${i + 8}">${i < 8 ? `<b>${i + 1}</b> ` : ''}${esc(t)}</div>`).join('') + `</div><h4 style="margin-top:8px">MESSAGES</h4><div class="emo-msgs">` + EMOTES.map((t, i) => `<div data-emote="${i}"><b>⇧${i + 1}</b> ${esc(t)}</div>`).join('') + '</div>';
    el.classList.toggle('show', v);
    el.onclick = e => { const d = e.target.closest('[data-emote]'); if (d) { this.sendEmote(+d.dataset.emote); this.toggleEmote(false); } };
  }
  sendEmote(e) {
    if (e >= 8 && !this.me?.al) return;
    this.net.send('emote', { e });
  }

  // ---------- signalement en partie ----------
  openReport() {
    this.reportOpen = true;
    $('report-inner').onclick = null;
    this.unlock(); // libère la souris pour pouvoir cliquer dans la fenêtre
    this.showPause(false);
    const list = [...this.roster.values()].filter(r => !r.bot && r.id !== this.myId);
    $('report-inner').innerHTML = `<h2>SIGNALER UN JOUEUR</h2>
      ${list.length ? `<label>Joueur<select id="rp-who">${list.map(r => `<option value="${esc(r.id)}">${esc(r.name)}</option>`).join('')}</select></label>
      <label>Motif<select id="rp-why">${Object.entries(REPORT_REASONS).map(([k, l]) => `<option value="${k}">${esc(l)}</option>`).join('')}</select></label>
      <label>Détails (facultatif)<input id="rp-text" maxlength="200" placeholder="Ex. : vise à travers les murs"></label>
      <button class="btn primary wide" id="rp-send">ENVOYER LE SIGNALEMENT</button>` : '<p class="muted">Aucun autre joueur humain dans la partie.</p>'}
      <button class="btn ghost wide" id="rp-close">ANNULER</button>`;
    $('report-overlay').classList.add('show');
    const close = () => { this.reportOpen = false; $('report-overlay').classList.remove('show'); this.showPause(true); };
    $('rp-close').onclick = close;
    if ($('rp-send')) $('rp-send').onclick = () => { this.net.send('report', { id: $('rp-who').value, reason: $('rp-why').value, text: $('rp-text').value }); close(); };
  }

  // ======================= ENTRÉES =======================
  buildKeyMap() {
    this.codeMap = {};
    for (const [action, code] of Object.entries(ST().keys)) if (code) this.codeMap[code] = action;
  }

  press(code) { this.pressAction(this.codeMap[code]); }
  pressAction(a) {
    if (!a) return;
    // accroupi / marche en mode bascule : chaque appui inverse l'état
    if ((a === 'crouch' && ST().crouchToggle) || (a === 'walk' && ST().walkToggle)) {
      if (this.held.has(a + '_k')) return;
      this.held.add(a + '_k');
      if (this.held.has(a)) this.held.delete(a); else this.held.add(a);
      return;
    }
    if (this.held.has(a)) return;
    this.held.add(a);
    if (this.kc && (a === 'jump' || a === 'fire')) { this.endKillcam(); return; }
    if (a === 'jump' && this.me?.ib) { if ((this.busInfo?.go ?? 0) <= 0) { this.net.send('busJump'); SFX.playJump(); } return; }
    switch (a) {
      case 'buy': if (this.mode === 'br') { this.toggleBrShop(); break; } this.toggleBuy(); break;
      case 'chat': this.openChat(false); break;
      case 'teamChat': this.openChat(true); break;
      case 'radio': this.toggleRadio(); break;
      case 'reload': this.reload(); break;
      case 'slot1': this.switchSlot(1); break;
      case 'slot2': this.switchSlot(2); break;
      case 'slot3': this.switchSlot(3); break;
      case 'bag1': case 'bag2': case 'bag3': this.bagSwap(+a.slice(3) - 1); break;
      case 'potHeal': case 'potShield': {
        const po = this.me?.po; if (this.mode !== 'br' || !this.me?.al || !po || this.me.dk) break;
        let k = null;
        if (a === 'potHeal') k = (this.me.hp < 60 || !po[2] || this.me.hp >= BR.items.bandage.cap) && po[0] ? 'heal' : po[2] && this.me.hp < BR.items.bandage.cap ? 'bandage' : po[0] ? 'heal' : null;
        else k = ((this.me.ar || 0) < 25 || !po[3] || (this.me.ar || 0) >= BR.items.mini.cap) && po[1] ? 'shield' : po[3] && (this.me.ar || 0) < BR.items.mini.cap ? 'mini' : po[1] ? 'shield' : null;
        if (k) { this.net.send('potion', { k }); SFX.playUI?.('click'); }
        break;
      }
      case 'nade': if (this.mode === 'br' && this.me?.al && this.me.po?.[4]) { this.net.send('nade', { d: this.aimDir() }); SFX.playUI?.('click'); } break;
      case 'abilityQ': this.useAbility('q'); break;
      case 'abilityE': this.useAbility('e'); break;
      case 'ult': this.useAbility('x'); break;
      case 'interact': { const ci = this.nearChest(); if (ci >= 0) { this.net.send('chest', { i: ci }); break; } const di = this.nearDispenser(); if (di >= 0) { this.net.send('dispense', { i: di }); break; } this.net.send('interact', { on: true }); this.interacting = true; break; }
      case 'scoreboard': this.showScoreboard(true); break;
      case 'scope': if (!this.me?.al) { this.specIdx--; break; } if (this.curWeaponId() === 'knife') { this.chargeKnife(); break; } ST().scopeHold ? this.toggleScope(true) : this.toggleScope(); break;
      case 'drop': if (this.me?.al && !this.ended) this.net.send('drop'); break;
      case 'lastWeapon': if (this.prevSlot && this.me?.wp?.[this.prevSlot]) this.switchSlot(this.prevSlot); break;
      case 'bigMap': $('minimap').classList.add('big'); break;
      case 'ready': this.sendReady(); break;
      case 'melee': if (!this.me?.ib) this.quickMelee(); break;
      case 'rebuy': this.rebuy(); break;
      case 'mark': if (this.me?.al && !this.ended) this.net.send('mark', { d: this.aimDir() }); break;
      case 'emote': this.toggleEmote(); break;
      case 'spray': if (this.me?.al && !this.me?.ib && !this.ended && !this.spec) {
        // 1.87 : un graffiti toutes les 10 s, sur une surface à 4,5 m au plus (le serveur vérifie aussi)
        const left = 10 - (performance.now() - (this.sprayAt ?? -1e9)) / 1000;
        if (left > 0) { this.centerMsg(`GRAFFITI DANS ${Math.ceil(left)} S`, 1); break; }
        const d = this.aimDir();
        if (!(raycastBoxes(this.eyePos(), d, 4.5, this.boxes).t < 4.5)) { this.centerMsg('APPROCHE-TOI D\'UN MUR POUR TAGUER', 1.2); break; }
        this.net.send('spray', { d });
      } break;
      case 'inspect': if (this.me?.al) this.inspectT = 1.8; break;
      case 'react': this.sendReaction(); break;
      case 'fire': if (!this.me?.al) this.specIdx++; break;
    }
  }

  release(code) { this.releaseAction(this.codeMap[code]); }
  releaseAction(a) {
    if (!a) return;
    if ((a === 'crouch' && ST().crouchToggle) || (a === 'walk' && ST().walkToggle)) { this.held.delete(a + '_k'); return; }
    this.held.delete(a);
    if (a === 'scope' && this.knifeChargeT0) { this.throwKnife(); return; }
    if (a === 'scope' && ST().scopeHold) this.toggleScope(false);
    if (a === 'bigMap') $('minimap').classList.remove('big');
    if (a === 'fire') this.local.triggerHeld = false;
    if (a === 'scoreboard') this.showScoreboard(false);
    if (a === 'interact' && this.interacting) { this.net.send('interact', { on: false }); this.interacting = false; }
  }

  releaseAll() {
    for (const a of [...this.held]) this.releaseAction(a);
    this.held.clear();
    this.touch?.reset();
  }

  bindInput() {
    const canvas = $('game-canvas');
    const L = this.local;
    this.buildKeyMap();
    this._kd = e => {
      if (this.settingsOpen) { if (e.code === 'Escape' && !isRebinding()) this.closeSettings(); return; }
      if (this.reportOpen) { if (e.code === 'Escape') $('rp-close')?.click(); return; }
      if (this.chatOpen) {
        if (e.code === 'Enter') { const inp = $('game-chat').querySelector('input'); const t = inp.value.trim(); if (t) this.net.send('chat', { text: t, teamOnly: this.chatTeam }); this.closeChat(); }
        else if (e.code === 'Escape') this.closeChat();
        return;
      }
      // menu radio ouvert : un chiffre envoie le message correspondant
      if (this.radioOpen && /^(Digit|Numpad)[1-8]$/.test(e.code)) {
        e.preventDefault();
        this.net.send('radio', { id: +e.code.slice(-1) - 1 });
        this.toggleRadio(false);
        return;
      }
      if (this.radioOpen && e.code === 'Escape') { this.toggleRadio(false); return; }
      if (this.brShopOpen && (e.code === 'Digit1' || e.code === 'Numpad1')) { e.preventDefault(); this.net.send('buy', { item: 'brHeal' }); return; }
      if (this.brShopOpen && e.code === 'Escape') { this.toggleBrShop(false); return; }
      if (this.emoteOpen && /^(Digit|Numpad)[1-8]$/.test(e.code)) { e.preventDefault(); { const k = +e.code.slice(-1) - 1, fav = (ST().favEmotes || []).filter(i => ANIMS[i]); this.sendEmote(e.shiftKey ? k : (fav[k] ?? k) + 8); } this.toggleEmote(false); return; }
      if (this.emoteOpen && e.code === 'Escape') { this.toggleEmote(false); return; }
      if (this.codeMap[e.code] || e.code === 'Tab' || e.code === 'Space') e.preventDefault();
      if (this.spec) { this.specKey(e); return; }
      if (e.code === 'Escape' && this.buyOpen) { this.toggleBuy(false); return; }
      if (e.repeat || this.paused) return;
      this.press(e.code);
    };
    this._ku = e => { if (this.codeMap[e.code] || e.code === 'Tab') e.preventDefault(); this.release(e.code); };
    this._mm = e => {
      if (document.pointerLockElement !== canvas) return;
      const s = ST().sens * 0.0022 * this.aimSensK() * (this.trollOn('slowmouse') ? 0.2 : 1);
      L.yaw -= e.movementX * s * (this.trollOn('invert') ? -1 : 1);
      L.pitch = Math.max(-1.55, Math.min(1.55, L.pitch - e.movementY * s * (ST().sensY || 1) * (ST().invertY ? -1 : 1)));
      this.vmSwayX += e.movementX * 0.00025; this.vmSwayY += e.movementY * 0.00025;
    };
    this._md = e => {
      if (document.pointerLockElement !== canvas) {
        if (e.target === canvas || e.target.id === 'click-to-play') this.lock();
        return;
      }
      this.press('Mouse' + e.button);
    };
    this._mu = e => this.release('Mouse' + e.button);
    this._wheel = e => {
      if (document.pointerLockElement !== canvas) return;
      if (this.scoped) { this.changeScopeZoom(e.deltaY > 0 ? -1 : 1); return; } // molette vers l'avant : zoom plus fort
      this.cycleWeapon(e.deltaY > 0 ? 1 : -1);
    };
    this._plc = () => {
      const locked = document.pointerLockElement === canvas;
      $('click-to-play').style.display = locked || this.emoteOpen || this.buyOpen || this.chatOpen || this.settingsOpen || this.reportOpen || this.ended ? 'none' : 'block';
      if (!locked) {
        if (!this.buyOpen) this.releaseAll();
        if (!this.expectUnlock && !this.ended && !this.settingsOpen) this.showPause(true);
        this.expectUnlock = false;
      } else this.showPause(false);
    };
    this._ctx = e => e.preventDefault();
    this._sc = e => this.applySettings(e.detail?.key);
    window.addEventListener('keydown', this._kd);
    window.addEventListener('keyup', this._ku);
    window.addEventListener('mousemove', this._mm);
    window.addEventListener('mousedown', this._md);
    window.addEventListener('mouseup', this._mu);
    window.addEventListener('wheel', this._wheel, { passive: true });
    window.addEventListener('contextmenu', this._ctx);
    document.addEventListener('pointerlockchange', this._plc);
    document.addEventListener('settings-changed', this._sc);
    // menu pause
    $('p-resume').onclick = () => this.lock();
    $('p-settings').onclick = () => this.openSettings();
    $('sf-close').onclick = () => this.closeSettings();
    $('p-leave').onclick = () => { if (ST().confirmQuit && !this.ended && !this.spec && !confirm('Quitter la partie en cours ?')) return; this.leave(); };
    $('p-report').onclick = () => this.openReport();
    $('p-mute').onclick = () => this.openMute();
    $('p-feedback').onclick = () => openFeedback(`${this.mode} · ${this.map?.id || ''}`);
    $('p-surrender').style.display = this.mode === 'assault' && !this.spec ? '' : 'none';
    $('p-surrender').onclick = () => { if (confirm('Proposer à ton équipe d\'abandonner la partie ? (vote, à partir de la manche 4)')) { this.net.send('chat', { text: '/ff' }); this.showPause(false); } };
    $('p-challenge').style.display = this.range ? '' : 'none';
    $('p-challenge').onclick = () => { this.lock(); this.startChallenge(); };
  }

  openSettings() {
    this.settingsOpen = true;
    this.showPause(false);
    mountSettings($('settings-slot'));
    $('settings-overlay').classList.add('show');
    document.body.classList.add('settings-open'); // les marqueurs du jeu ne passent plus par-dessus la fenêtre
    $('click-to-play').style.display = 'none';
  }

  closeSettings() {
    this.settingsOpen = false;
    $('settings-overlay').classList.remove('show');
    document.body.classList.remove('settings-open');
    this.showPause(true);
  }

  // Applique en direct un paramètre modifié (depuis le menu)
  applySettings(key) {
    const all = key === '*' || !key;
    if (all || key === 'gfxPreset') this.pilot();
    if (all || key === 'fov') this.updateFov();
    if (all || key === 'touchSize' || key === 'touchOpacity') this.touch?.applyScale();
    if (all || key === 'vmFov') { this.vmCam.fov = ST().vmFov; this.vmCam.updateProjectionMatrix(); }
    if ((all || key === 'sightColor') && this.vmWeaponId) { this.vmKey = null; this.setViewmodel(this.vmWeaponId); }
    if (all || key === 'adsZoomMul') this.updateFov();
    if (all || key === 'renderScale' || key === 'quality') this.onResize();
    if (all || key === 'brightness') this.renderer.toneMappingExposure = ST().brightness;
    if (key === 'grading' && this.gradePass) this.gradePass.uniforms.on.value = ST().grading !== false ? 1 : 0;
    if ((all || ['fxaa', 'ao', 'superRes', 'bloom', 'gfxPreset', 'sunRays'].includes(key)) && this.composer && !this.bloomLoading) { this.composer.dispose?.(); this.composer = null; this.aoPass = this.casPass = null; }
    if (all || ['bloom', 'gfxPreset', 'fxaa', 'ao', 'superRes', 'sunRays'].includes(key)) this.setupBloom();
    if (key === 'sharpness' && this.casPass) this.casPass.material.uniforms.sharp.value = ST().sharpness ?? 0.5;
    if ((all || key === 'particles') && this.dust) this.dust.visible = ST().particles !== false && ST().gfxPreset !== 'low';
    if (all || key.startsWith('ch')) { this.chExtra = -1; applyCrosshair($('crosshair')); }
    if (all || key === 'fps') $('fps').style.display = ST().fps ? 'block' : 'none';
    if (all || key === 'minimap') $('minimap').style.display = ST().minimap ? 'block' : 'none';
    if (all || key === 'vol') SFX.setVolume(ST().vol);
    for (const [k, c] of [['volWeapons', 'weapons'], ['volSteps', 'steps'], ['volAbilities', 'abilities'], ['volUi', 'ui'], ['volNotif', 'notif']]) if (all || key === k) SFX.setCategoryVolume(c, ST()[k] ?? 1);
    if (all || key === 'netGraph') $('netgraph').style.display = ST().netGraph ? 'block' : 'none';
    if (all || key === 'keys') { this.buildKeyMap(); this.buildAbilityHUD(); }
    if (all || key === 'enemyColor') {
      for (const o of this.others.values()) if (this.isEnemyId(o.id)) {
        o.ch.teamMat.color.set(ST().enemyColor); o.ch.teamMat.emissive.set(ST().enemyColor); o.ch.xmat.color.set(ST().enemyColor);
      }
    }
  }

  cycleWeapon(dir = 1) {
    const order = [1, 2, 3].filter(s => this.me?.wp?.[s]);
    const i = order.indexOf(this.local.slot);
    if (i < 0 || !order.length) return;
    this.switchSlot(order[(i + (dir > 0 ? 1 : order.length - 1)) % order.length]);
  }

  // visée au doigt (commandes tactiles)
  touchLook(mx, my) {
    if (!this.canAct() && !(this.me && !this.me.al)) return;
    const L = this.local;
    const s = (ST().touchSens || 1) * 0.0048 * this.aimSensK();
    L.yaw -= mx * s;
    L.pitch = Math.max(-1.55, Math.min(1.55, L.pitch - my * s * (ST().sensY || 1) * (ST().invertY ? -1 : 1)));
    this.vmSwayX += mx * 0.0003; this.vmSwayY += my * 0.0003;
  }

  // visée à la manette (angles déjà calculés par gamepad.js)
  padLook(dx, dy) {
    if (!this.canAct() && !(this.me && !this.me.al)) return;
    const L = this.local;
    const k = this.aimSensK();
    L.yaw -= dx * k;
    L.pitch = Math.max(-1.55, Math.min(1.55, L.pitch - dy * k));
    this.vmSwayX += dx * 0.05; this.vmSwayY += dy * 0.05;
  }
  // un ennemi visible est-il sous le viseur ? (viseur rouge, aide à la visée de la manette)
  enemyUnderCrosshair() {
    if (!this.me?.al) return false;
    const now = performance.now();
    if (this.ecT && now - this.ecT < 30) return this.ecV;
    this.ecT = now;
    const o = this.eyePos(), d = this.aimDir(), r = raycastBoxes(o, d, 200, this.boxes);
    let on = false;
    for (const ot of this.others.values()) {
      if (!ot.cur?.al || !ot.ch.root.visible || !this.isEnemyId(ot.id) || ot.opacity < 0.3) continue;
      for (const hb of hitboxes(ot.cur.p, ot.cur.c)) if (rayAABB(o, d, hb.min, hb.max) < r.t) { on = true; break; }
      if (on) break;
    }
    this.ecV = on;
    return on;
  }

  lock() {
    SFX.initAudio();
    if (this.padActive) { this.showPause(false); $('click-to-play').style.display = 'none'; }
    if (this.touch) {
      // pas de verrouillage du pointeur sur mobile : plein écran et paysage si possible
      this.showPause(false);
      $('click-to-play').style.display = 'none';
      try { const el = document.documentElement; if (!document.fullscreenElement && el.requestFullscreen) el.requestFullscreen({ navigationUI: 'hide' }).then(() => screen.orientation?.lock?.('landscape').catch(() => {})).catch(() => {}); } catch { /* non pris en charge */ }
      return;
    }
    const c = $('game-canvas');
    // entrée souris brute (1.28) : sans l'accélération du système, moins de latence ; repli si le navigateur ne la gère pas
    const plain = () => { try { const r = c.requestPointerLock(); if (r && r.catch) r.catch(() => {}); } catch { /* ignoré */ } };
    if (ST().rawInput === false) return plain();
    try { const r = c.requestPointerLock({ unadjustedMovement: true }); if (r && r.catch) r.catch(() => plain()); else if (!r) { /* ancien navigateur : déjà demandé sans option */ } } catch { plain(); }
  }
  unlock() { if (this.touch) return; if (document.pointerLockElement) { this.expectUnlock = true; document.exitPointerLock(); } }

  showPause(v) { this.paused = v; $('pause-menu').classList.toggle('show', v); }

  toggleBuy(force) {
    if (this.spec) return;
    const open = this.mode === 'gungame' ? false : (force ?? !this.buyOpen);
    if (open === this.buyOpen) return;
    this.buyOpen = open;
    $('buy-menu').classList.toggle('show', open);
    $('buy-close-hint').textContent = this.padActive ? 'Ⓑ fermer · Ⓐ acheter · Ⓧ revendre · Ⓨ racheter' : `${KB('buy')} pour fermer · clic droit pour revendre`;
    if (open) this.unlock(); else this.lock();
  }

  openChat(team = false) {
    this.chatOpen = true;
    this.chatTeam = team && !isFfa(this.mode);
    this.unlock();
    $('game-chat').classList.add('open');
    $('game-chat').classList.toggle('team', this.chatTeam);
    const inp = $('game-chat').querySelector('input');
    inp.placeholder = this.chatTeam ? 'Message à ton ÉQUIPE (Entrée pour envoyer, Échap pour annuler)' : 'Message à TOUS (Entrée pour envoyer, Échap pour annuler)';
    inp.value = '';
    setTimeout(() => inp.focus(), 0);
  }
  closeChat() {
    this.chatOpen = false;
    $('game-chat').classList.remove('open');
    $('game-chat').querySelector('input').blur();
    this.lock();
  }

  showScoreboard(v) {
    this.sbOpen = v;
    $('scoreboard').classList.toggle('show', v);
    if (v) this.renderScoreboard();
  }

  renderScoreboard() {
    if (!this.snap) return;
    const gun = this.mode === 'gungame', lives = isLastStand(this.mode);
    const players = this.snap.players.slice().sort((a, b) => gun ? (b.gl || 0) - (a.gl || 0) || b.k - a.k : lives ? (b.lv || 0) - (a.lv || 0) || b.k - a.k : b.sc - a.sc);
    const me = this.roster.get(this.myId);
    const row = p => {
      const r = this.roster.get(p.i) || {};
      const ag = AGENTS[r.agent] || AGENTS.ignis;
      const ally = !isFfa(this.mode) && r.team === me?.team;
      const lvl = r.level ? `<span class="sb-lvl">${r.prestige ? `<span class="pres">★${['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'][r.prestige]}</span>` : ''}${r.level}</span>` : '';
      return `<div class="sb-row ${p.i === this.myId ? 'me' : ''} ${p.al ? '' : 'dead'}" style="--c:${ag.color}">${agentIconHTML(r.agent, 'sm')}<span>${lvl}${r.clan && !ST().streamer ? `<span class="clan-tag">[${esc(r.clan)}]</span> ` : ''}${p.i === this.leaderId && isFfa(this.mode) ? '👑 ' : ''}${esc(this.nameOf(p.i))}${r.bot ? ' <span class="muted">(bot)</span>' : ''}${r.title ? ` <span class="sb-title">${esc(r.title)}</span>` : ''}${!r.bot && p.i !== this.myId && isFriendName(r.name) ? ' <span title="Ami">🤝</span>' : ''}</span><span>${gun ? `${(p.gl || 0) + 1}/${GUN_LADDER.length}` : lives ? (p.lv > 0 ? '❤'.repeat(Math.min(p.lv, 5)) : 'éliminé') : p.sc}</span><span>${p.k}</span><span>${p.d}</span><span>${p.a}</span><span>${p.dm ?? ''}</span><span class="muted">${p.ac != null ? p.ac + ' %' : '—'}</span><span class="muted">${p.hs != null ? p.hs + ' %' : '—'}</span><span>${ally || p.i === this.myId ? (p.$ ?? '') : ''}</span><span class="muted">${r.bot ? 'BOT' : p.pg ? p.pg + ' ms' : '—'}</span></div>`;
    };
    const head = `<div class="sb-row head"><span></span><span>JOUEUR</span><span>${gun ? 'ARME' : lives ? 'VIES' : 'SCORE'}</span><span>É</span><span>M</span><span>A</span><span>DÉG.</span><span title="Précision : balles qui touchent">PRÉC.</span><span title="Part des éliminations à la tête">TÊTE</span><span>CRÉDITS</span><span>PING</span></div>`;
    let html;
    if (this.mode === 'duel') html = `<h2>DUEL 1v1 — premier à ${this.target} manches</h2><br>${head}${players.map(row).join('')}`;
    else if (gun) html = `<h2>GUN GAME — chaque élimination donne l'arme suivante, le couteau pour finir</h2><br>${head}${players.map(row).join('')}`;
    else if (lives) html = `<h2>${this.mode === 'br' ? 'BATTLE ROYALE — une seule vie, reste dans la zone, le dernier survivant gagne' : `DERNIER DEBOUT — ${this.target} vie(s) par joueur, le dernier en jeu gagne`}</h2><br>${head}${players.map(row).join('')}`;
    else if (isFfa(this.mode)) html = `<h2>MÊLÉE — premier à ${this.target} éliminations</h2><br>${head}${players.map(row).join('')}`;
    else {
      const ally = players.filter(p => this.roster.get(p.i)?.team === me?.team);
      const enemy = players.filter(p => this.roster.get(p.i)?.team !== me?.team);
      const sc = this.snap.sc;
      const myS = sc[me?.team] ?? 0, enS = sc[me?.team === 'alpha' ? 'beta' : 'alpha'] ?? 0;
      // historique des manches : une pastille par manche (gagnée / perdue)
      const hist = this.roundHistory.length ? `<div class="sb-hist">${this.roundHistory.map((w, i) => `<i class="${!w ? 'draw' : w === me?.team ? 'won' : 'lost'}" title="Manche ${i + 1}">${i + 1}</i>`).join('')}</div>` : '';
      html = hist + `<div class="sb-team"><h3 class="t-alpha">VOTRE ÉQUIPE — ${myS}</h3>${head}${ally.map(row).join('')}</div>
        <div class="sb-team"><h3 class="t-beta">ADVERSAIRES — ${enS}</h3>${head}${enemy.map(row).join('')}</div>`;
    }
    $('sb-inner').innerHTML = html;
  }

  // ======================= ACTIONS =======================
  curWeaponId() {
    const w = this.me?.wp?.[this.local.slot];
    return w ? w[0] : (this.me?.wp?.[2]?.[0] || 'knife');
  }

  // sac à dos (Battle Royale) : échange l'arme rangée avec celle en main du même type
  bagSwap(k) {
    const it = this.me?.bg?.[k]; if (this.mode !== 'br' || !this.me?.al || !it) return;
    const slot = WEAPONS[it[0]]?.slot; if (!slot || slot === 3) return;
    this.net.send('bagSwap', { k });
    SFX.playSwitch();
    if (this.local.slot !== slot) this.pendingSwitch = slot; else this.syncSlot = true;
  }
  switchSlot(s) {
    const L = this.local;
    if (!this.me?.wp?.[s] || L.slot === s) return;
    if (L.slot && this.me.wp[L.slot]) this.prevSlot = L.slot;
    L.slot = s;
    this.cancelKnifeCharge?.();
    SFX.playSwitch();
    L.reloadEnd = 0;
    const w = this.me.wp[s];
    L.mag = w[1]; L.reserve = w[2];
    L.nextFire = performance.now() / 1000 + 0.3;
    L.burst = 0;
    if (this.scoped || this.ads) this.toggleScope(false);
    this.setViewmodel(w[0]);
  }

  // fin de recharge (prédiction côté joueur) : remplit le chargeur une seule fois
  finishReload(now) {
    const L = this.local;
    if (!L.reloadEnd || now < L.reloadEnd) return;
    const def = WEAPONS[this.curWeaponId()];
    if (this.reloadSlot === L.slot && def?.mag) { const take = Math.min(def.mag - L.mag, L.reserve); L.mag += take; L.reserve -= take; }
    L.reloadEnd = 0;
    L.reloadDoneAt = now; // le serveur peut encore annoncer « en recharge » quelques instants : on ne le croit pas
    L.lastShot = now - 0.2;
  }

  reload() {
    const L = this.local, now = performance.now() / 1000;
    this.finishReload(now); // une recharge terminée mais pas encore traitée est d'abord appliquée
    const def = WEAPONS[this.curWeaponId()];
    if (!def.mag || L.reloadEnd > now || L.mag >= def.mag || L.reserve <= 0 || !this.me?.al) return;
    L.reloadDur = reloadTime(def, L.mag); L.reloadStart = now; L.reloadMag0 = L.mag; // plus rapide s'il reste des balles
    L.reloadEnd = now + L.reloadDur;
    this.reloadSlot = L.slot;
    if (this.scoped || this.ads) this.toggleScope(false);
    this.net.send('reload');
    SFX.playReload();
  }

  // mouvements dynamiques (1.30) : vitesse de rotation (lissée) et pas de côté, pour l'arme et la caméra
  updateDynMove(dt) {
    const L = this.local, D = this.dyn ||= { turn: 0, pitchV: 0, strafe: 0, camRoll: 0, k: 0, py: L.yaw, pp: L.pitch };
    const lvl = ST().reduceMotion ? 'off' : (ST().dynMove || 'normal');
    D.k = { off: 0, light: 0.5, normal: 1, strong: 1.6 }[lvl] ?? 1;
    let dy = L.yaw - D.py; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); // écart d'angle entre -π et π
    const dp = L.pitch - D.pp; D.py = L.yaw; D.pp = L.pitch;
    const s = Math.max(dt, 1 / 240), a = Math.min(1, dt * 14);
    D.turn += (Math.max(-15, Math.min(15, dy / s)) - D.turn) * a;
    D.pitchV += (Math.max(-15, Math.min(15, dp / s)) - D.pitchV) * a;
    // vitesse latérale par rapport au regard (droite = +)
    const rx = Math.cos(L.yaw), rz = -Math.sin(L.yaw);
    const lat = this.me?.al && L.onGround !== false ? (L.vel[0] * rx + L.vel[2] * rz) / MOVE.run : 0;
    D.strafe += (Math.max(-1, Math.min(1, lat)) - D.strafe) * Math.min(1, dt * 8);
    D.camRoll = -D.strafe * 0.016 * D.k * (1 - (this.adsK || 0) * 0.7) - Math.max(-1, Math.min(1, D.turn / 10)) * 0.006 * D.k;
  }
  // coup de crosse (1.28) : attaque rapide au corps à corps, le serveur vérifie la touche
  quickMelee() {
    const now = performance.now() / 1000, L = this.local;
    if (!this.canAct() || ['buy', 'warmup', 'over', 'sidechoice'].includes(this.snap?.ph) || now < (this.bashNext || 0)) return;
    this.bashNext = now + BASH.cooldown;
    if (this.scoped || this.ads) this.toggleScope(false);
    this.net.send('bash', { d: this.aimDir() });
    this.bashT = 0.32; L.nextFire = Math.max(L.nextFire || 0, now + 0.32);
    SFX.playShot('melee', null);
  }
  // couteau lancé (1.25) : clic droit avec le couteau en main ; il se ramasse en passant dessus
  // clic droit maintenu : la barre de force se remplit ; au relâchement, le couteau part
  chargeKnife() {
    if (!this.canAct() || this.me?.ko || ['buy', 'warmup', 'over'].includes(this.snap?.ph)) { if (this.me?.ko) this.centerMsg('VA RAMASSER TON COUTEAU', 1.2); return; }
    const now = performance.now() / 1000; if (now < (this.knifeNext || 0)) return;
    this.knifeChargeT0 = now;
    this.net.send('knifeCharge');
    $('knife-charge').classList.add('on');
  }
  cancelKnifeCharge() { this.knifeChargeT0 = 0; $('knife-charge')?.classList.remove('on', 'full'); }
  knifeChargePower() { return this.knifeChargeT0 ? knifePower(performance.now() / 1000 - this.knifeChargeT0) : 0; }
  throwKnife() {
    if (!this.knifeChargeT0) return;
    const power = this.knifeChargePower();
    this.cancelKnifeCharge();
    if (!this.canAct() || this.me?.ko || this.curWeaponId() !== 'knife') return;
    const now = performance.now() / 1000; this.knifeNext = now + 1;
    this.net.send('throwKnife', { d: this.aimDir().map(v => Math.round(v * 10000) / 10000) });
    SFX.playWhoosh?.(); this.vmKick = 0.6 + power * 0.6;
  }
  toggleScope(force) {
    const def = WEAPONS[this.curWeaponId()];
    if (force === false) this.ads = false;
    if (def.ads && !def.scope) {
      // viseur : pas de cache noir, l'arme se centre et le champ de vision se resserre un peu
      this.ads = !!(force ?? !this.ads) && !!this.me?.al && !(this.local.slideT > 0);
      return;
    }
    this.ads = false;
    const v = force ?? (!this.scoped && !!def.scope && this.me?.al);
    if (v === this.scoped) return;
    this.scoped = !!v;
    $('scope-overlay').style.display = this.scoped ? 'block' : 'none';
    $('crosshair').style.display = this.scoped ? 'none' : 'block';
    this.updateFov();
  }

  // zoom de la lunette (1.28) : réglable à la molette, gardé d'une visée à l'autre
  scopeZoom() { return SCOPE_LEVELS[this.scopeLvl ?? SCOPE_LEVELS.indexOf(WEAPONS.longbow.scope)] || WEAPONS.longbow.scope; }
  changeScopeZoom(dir) {
    const cur = this.scopeLvl ?? SCOPE_LEVELS.indexOf(WEAPONS.longbow.scope);
    const nx = Math.max(0, Math.min(SCOPE_LEVELS.length - 1, cur + dir));
    if (nx === cur) return;
    this.scopeLvl = nx; this.updateFov(); SFX.playClick();
    this.centerMsg(`ZOOM ×${String(SCOPE_LEVELS[nx]).replace('.', ',')}`, 0.6);
  }
  // sensibilité de visée : lunette, ou viseur (progressif pendant la mise en joue)
  aimSensK() {
    if (this.scoped) return ST().scopeSens / this.scopeZoom();
    const k = this.adsK || 0; if (k < 0.01) return 1;
    const z = 1 + (this.adsZoom() - 1) * k;
    return (1 + ((ST().scopeSens ?? 1) - 1) * k) / z;
  }
  // zoom du viseur de l'arme en main, × réglage du joueur (0 = aucun zoom)
  adsZoom() { const z = WEAPONS[this.curWeaponId()]?.ads?.zoom || 1; return 1 + (z - 1) * (ST().adsZoomMul ?? 1); }
  aimDir() { return dirFromAngles(this.local.yaw, this.local.pitch + this.local.recoil); }
  eyePos() { const L = this.local; return [L.pos[0], L.pos[1] + L.eyeH, L.pos[2]]; }

  canAct() {
    return !this.spec && this.me?.al && !this.chatOpen && !this.buyOpen && !this.paused && (!!this.touch || this.padActive || document.pointerLockElement === $('game-canvas'));
  }

  tryFire(now) {
    const L = this.local;
    if (!this.canAct()) return;
    const ph = this.snap?.ph;
    if (ph === 'buy' || ph === 'warmup' || ph === 'over') return;
    if (now < L.nextFire || L.switchT > 0) return;
    const wid = this.curWeaponId();
    const def = WEAPONS[wid];
    if (!def.auto && L.triggerHeld) return;
    if (def.type === 'melee' && this.me?.ko) { if (now - (this.koMsgT || 0) > 1.5) { this.koMsgT = now; this.centerMsg('VA RAMASSER TON COUTEAU', 1.2); } return; }
    if (def.type !== 'melee') {
      // tirer pendant une recharge l'interrompt s'il reste des balles (pompe : cartouches déjà glissées gardées)
      if (L.reloadEnd > now) {
        const extra = partialShells(def, L.reloadMag0 ?? L.mag, now - (L.reloadStart ?? now), L.reloadDur || def.reload, L.reserve);
        if (L.mag + extra <= 0) return;
        L.mag += extra; L.reserve -= extra; L.reloadEnd = 0; L.reloadDoneAt = now;
      }
      if (L.mag <= 0) { SFX.playEmpty(); L.nextFire = now + 0.3; L.triggerHeld = true; this.reload(); return; }
    }
    L.triggerHeld = true;
    L.nextFire = now + 1 / (def.rate * (this.me.rm || 1));
    const hs = Math.hypot(L.vel[0], L.vel[2]);
    // lunette pas encore en place : précision intermédiaire entre la hanche et la lunette
    let spread = def.type === 'sniper' ? (this.scoped ? def.scopedSpread + (def.spread - def.scopedSpread) * (1 - (this.scopeK ?? 1)) ** 2 : def.spread) : (def.spread || 0);
    // viseur : dispersion de base et rafale réduites (pas les pénalités de mouvement ni de saut)
    const adsM = def.ads ? 1 - (1 - def.ads.spread) * (this.adsK || 0) : 1;
    if (def.type !== 'melee') {
      spread *= adsM;
      if (hs > 2.2) spread += def.moveSpread * Math.min(1, hs / 6);
      if (!L.onGround) spread += def.airSpread;
      if (L.crouch && !(L.slideT > 0)) spread *= 0.75; // la glissade ne donne pas le bonus de précision accroupi
      if (def.auto) spread += Math.min(L.burst, 14) * def.recoil * 0.3 * adsM;
    }
    const dirs = [];
    const n = def.pellets || 1;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * spread;
      dirs.push(dirFromAngles(L.yaw + Math.cos(a) * r, L.pitch + L.recoil + Math.sin(a) * r));
    }
    this.net.send('shoot', { d: dirs.map(d => d.map(v => Math.round(v * 10000) / 10000)), ...(this.scoped ? { z: 1 } : {}), ...(this.adsK > 0.6 ? { a: 1 } : {}) });
    if (this.chal && def.type !== 'melee') this.chal.shots++;
    this.pad?.rumble(def.type === 'sniper' || def.type === 'shotgun' ? 0.5 : 0.18, 60);
    L.lastShot = now;
    if (def.type !== 'melee') {
      if (!this.opts.infAmmo) L.mag--;
      const rec = def.recoil * (L.burst < 3 ? 0.6 : 1) * (1 - 0.25 * (this.adsK || 0));
      L.recoil = Math.min(0.32, L.recoil + rec);
      // motif fixe propre à l'arme (apprenable) + très légère variation
      L.yaw -= recoilX(wid, L.burst) * def.recoil * 0.9 * (1 - 0.25 * (this.adsK || 0)) + (Math.random() - 0.5) * def.recoil * 0.06;
      L.burst++;
    }
    // effets locaux
    const type = def.type === 'pistol' ? 'pistol' : def.type;
    if (this.trollOn('duck') && def.type !== 'melee') SFX.playQuack(null); else if (this.trollOn('honk') && def.type !== 'melee') SFX.playHonk(null); else SFX.playShot(type, null);
    this.vmKick = def.type === 'melee' ? 1 : Math.min(1, 0.35 + def.recoil * 12);
    if (def.type !== 'melee') {
      this.vmFlash.visible = true; this.vmFlash.material.rotation = Math.random() * 6;
      this.flashT = 0.045;
      this.muzzleLight.intensity = 6; this.muzzleLight.position.set(...this.eyePos());
      const eye = this.eyePos();
      for (const d of dirs.slice(0, 4)) {
        const end = this.localHitPoint(eye, d);
        const vmMuzzle = new THREE.Vector3(...eye).add(new THREE.Vector3(...d).multiplyScalar(0.8)).add(new THREE.Vector3(0, -0.12, 0));
        this.addTracer(vmMuzzle, new THREE.Vector3(...end.p));
        this.addImpact(end.p, end.player ? '#ff3355' : '#ffe0a0');
        this.fx?.impact(eye, end.p, end.player);
      }
      this.fx?.casing(def);
    }
  }

  localHitPoint(o, d) {
    const r = raycastBoxes(o, d, 300, this.boxes);
    let best = r.t, player = false;
    for (const ot of this.others.values()) {
      if (!ot.cur || !ot.cur.al || !this.isEnemyId(ot.id)) continue;
      for (const hb of hitboxes(ot.cur.p, ot.cur.c)) { const t = rayAABB(o, d, hb.min, hb.max); if (t < best) { best = t; player = true; } }
    }
    return { p: [o[0] + d[0] * best, o[1] + d[1] * best, o[2] + d[2] * best], player };
  }

  useAbility(k) {
    const L = this.local, now = performance.now() / 1000;
    if (this.opts.noAbilities) { this.centerMsg('CAPACITÉS DÉSACTIVÉES DANS CE SALON', 1.5); return; }
    if (!this.canAct() || now < L.abilityCd || this.snap?.ph === 'over') return;
    const agent = AGENTS[this.roster.get(this.myId)?.agent];
    if (!agent) return;
    const ab = agent.abilities[k];
    if (k === 'x') { if ((this.me.ult || 0) < ab.cost) { SFX.playClick(); return; } }
    else if ((this.me.ab?.[k] || 0) <= 0) { SFX.playClick(); return; }
    L.abilityCd = now + 0.35;
    const dir = this.aimDir();
    if (ab.type === 'dash') {
      const H = this.held, f = (H.has('forward') ? 1 : 0) - (H.has('back') ? 1 : 0), s = (H.has('right') ? 1 : 0) - (H.has('left') ? 1 : 0);
      let dx = -Math.sin(L.yaw) * f + Math.cos(L.yaw) * s, dz = -Math.cos(L.yaw) * f - Math.sin(L.yaw) * s;
      if (!f && !s) { dx = -Math.sin(L.yaw); dz = -Math.cos(L.yaw); }
      const l = Math.hypot(dx, dz) || 1;
      L.vel[0] = dx / l * MOVE.dashSpeed; L.vel[2] = dz / l * MOVE.dashSpeed; L.vel[1] = Math.max(L.vel[1], 1.5);
      L.dashT = MOVE.dashTime;
    } else if (ab.type === 'grapple') {
      // grappin : on vise un point (mur, caisse, sol) jusqu'à 22 m et on y est propulsé
      const o = [L.pos[0], L.pos[1] + (L.crouch ? PLAYER.eyeCrouch : PLAYER.eye), L.pos[2]];
      const r = raycastBoxes(o, dir, 22, this.boxes);
      const t = Math.min(22, r.t);
      const tgt = [o[0] + dir[0] * (t - 0.8), Math.min(4.2, o[1] + dir[1] * (t - 0.8)), o[2] + dir[2] * (t - 0.8)];
      const v = [tgt[0] - L.pos[0], tgt[1] - L.pos[1] + 0.6, tgt[2] - L.pos[2]], dl = Math.hypot(...v) || 1;
      L.vel[0] = v[0] / dl * 24; L.vel[2] = v[2] / dl * 24; L.vel[1] = Math.max(4, v[1] / dl * 24 + 3);
      L.dashT = Math.min(0.9, dl / 24);
      this.addImpact?.(tgt, '#c95cff', 0.25, 0.4);
    } else if (ab.type === 'blink') {
      const fl = norm([-Math.sin(L.yaw), 0, -Math.cos(L.yaw)]);
      const o = [L.pos[0], L.pos[1] + 1, L.pos[2]];
      const r = raycastBoxes(o, fl, MOVE.blinkDist, this.boxes);
      const t = Math.max(0, Math.min(MOVE.blinkDist, r.t - 0.7));
      L.pos[0] += fl[0] * t; L.pos[2] += fl[2] * t;
      depenetrate(L.pos, this.boxes);
      this.local.flashUntil = now + 0.15; this.local.flashDur = 0.15;
    }
    if (k === 'x') this.me.ult = 0; else this.me.ab[k]--;
    this.net.send('ability', { k, d: dir });
    SFX.playAbility(ab.type, null);
  }

  // ======================= RÉSEAU =======================
  bindNet() {
    const on = (t, fn) => this.unsubs.push(this.net.on(t, fn));
    on('snap', m => this.onSnap(m));
    on('roster', m => this.applyRoster(m.players));
    on('teleport', m => {
      const L = this.local;
      L.slideT = 0; // réapparition / téléportation : la glissade s'arrête
      if ($('spec-loadout')) $('spec-loadout').style.display = 'none'; this.vmKey = null;
      L.pos = m.p.slice(); L.vel = [0, 0, 0]; L.yaw = m.y; L.pitch = 0; L.recoil = 0; L.burst = 0; L.reloadEnd = 0; L.dashT = 0;
      this.syncSlot = true;
      this.killedBy = null;
      $('death-info').innerHTML = '';
    });
    on('shot', m => this.onRemoteShot(m));
    on('hit', m => {
      if (m.d > 0) this.roundDmg = (this.roundDmg || 0) + m.d;
      if (this.chal) this.chal.hits++;
      if (ST().damageNumbers && m.d > 0) this.damageNumber(m.d, m.h, m.k, m.t);
      if (ST().hitmarker) {
        const hm = $('hitmarker');
        hm.className = m.k ? 'kill' : m.h ? 'head' : '';
        hm.style.opacity = 1;
        this.hitT = 0.18;
      }
      // son d'élimination au choix (1.15)
      // 1.29 : sons de touche et d'élimination au choix (désactivables : sons classiques)
      const fx = ST().fxSounds !== false, ks = fx ? (ST().killSound || 'classic') : 'classic';
      const hitFx = () => (fx ? SFX.playHitPreset(ST().hitPreset || 'pop', m.h) : SFX.playHit(m.h, false));
      if (m.k && ks !== 'classic') { if (ST().hitSound) hitFx(); if (ks !== 'off') SFX.playKill(ks); }
      else if (m.k) SFX.playHit(m.h, true);
      else if (ST().hitSound) hitFx();
    });
    on('hurt', m => { this.local.hurtT = 0.4; SFX.playHurt(); if (m.from) this.showDamageDir(m.from); this.pad?.rumble(Math.min(1, 0.3 + (m.d || 0) / 100), 180); });
    on('kill', m => {
      this.addKillfeed(m);
      if (m.k === this.myId && m.v !== this.myId) { this.roundKills = (this.roundKills || 0) + 1; if (this.chal) { this.chal.kills++; if (m.h) this.chal.hs++; }
        // clips Medal : élimination, tir à la tête, couteau, multi-éliminations (en 4 s), ACE (toute l'équipe adverse en une manche)
        const tn = performance.now() / 1000; this.medalChain = tn - (this.medalChainT || 0) < 4 ? (this.medalChain || 1) + 1 : 1; this.medalChainT = tn;
        const foes = this.mode === 'assault' ? [...this.roster.values()].filter(r => r.team && r.team !== this.roster.get(this.myId)?.team).length : 0;
        const id = foes >= 3 && this.roundKills >= foes ? 'ace' : this.medalChain >= 4 ? 'quadra' : this.medalChain === 3 ? 'triple' : this.medalChain === 2 ? 'double' : m.w === 'knife' ? 'knife' : m.h ? 'headshot' : 'kill';
        this.medalClip(id); }
      if (m.v !== this.myId && !isFfa(this.mode) && !this.isEnemyId(m.v)) { const p = this.others.get(m.v)?.cur?.p; if (p) this.allyDeaths.push({ p: p.slice(), t: performance.now() / 1000, n: this.nameOf(m.v) }); }
      const kr = m.k && m.k !== this.myId && m.v !== this.myId && this.roster.get(m.k);
      if (kr && !kr.bot && !this.isEnemyId(m.k)) this.offerReaction(m.k);
      if (m.k === this.myId && m.v !== this.myId) {
        const now = performance.now() / 1000;
        this.streak = now - (this.streakT || 0) < 4 ? (this.streak || 0) + 1 : 1;
        this.streakT = now;
        if (this.streak >= 2) { const sm = ['', '', 'DOUBLE ÉLIMINATION', 'TRIPLE ÉLIMINATION', 'QUADRUPLE !', 'QUINTUPLE !'][Math.min(5, this.streak)]; SFX.playStreak(this.streak); this.centerMsg(sm, 1.4); }
      }
      if (m.v === this.myId) {
        this.killedBy = m.k;
        this.deathMark = { p: this.local.pos.slice(), t: performance.now() / 1000 };
        $('combat').innerHTML = '';
        if (this.scoped || this.ads) this.toggleScope(false);
        $('death-info').innerHTML = m.k && m.k !== this.myId ? `ÉLIMINÉ PAR <b>${esc(this.nameOf(m.k))}</b>` : 'ÉLIMINÉ';
      }
      const o = this.others.get(m.v);
      if (o) { o.deadT = 0.001; const fid = m.k && m.k !== m.v ? this.roster.get(m.k)?.skins?.fin : null; o.fin = fid && FINISHERS[fid] && FINISHERS[fid].fx !== 'fall' && ST().finishers !== false ? { id: fid, t: 0, fired: false } : null; }
    });
    on('roundStart', m => {
      if (m.loss) this.lossStreak = m.loss;
      this.buyFor = null;
      this.knifeRound = !!m.knife; this.timeoutUsedHalf = m.half !== this.lastHalf ? false : this.timeoutUsedHalf; this.lastHalf = m.half;
      if (m.knife) this.banner('MANCHE AU COUTEAU', 'Couteaux uniquement · le gagnant choisit son côté', '', 3.5);
      else this.banner(`MANCHE ${m.round}`, m.half ? 'SECONDE MI-TEMPS · PHASE D\'ACHAT' : `PHASE D'ACHAT — ${KB('buy')} POUR ACHETER`, '', 3);
      SFX.playUI('roundStart');
      for (const o of this.others.values()) { o.deadT = 0; o.ch.root.rotation.x = 0; }
      for (const t of this.tracers) this.scene.remove(t.mesh);
      this.tracers = [];
      this.roundKills = 0; this.roundDmg = 0; this.bought = {}; this.readyN = null; this.allyDeaths = []; this.lastBeep = 0;
    });
    on('reaction', m => this.showReaction(m));
    on('reactSent', m => { const h = $('react-hint'); if (h) { h.textContent = `${['👏', '🔥', '😮', 'GG'][m.e]} envoyé à ${m.to}`; h.classList.add('show', 'sent'); clearTimeout(this.reactHT); this.reactHT = setTimeout(() => h.classList.remove('show', 'sent'), 1500); } });
    on('phase', m => { if (m.phase === 'live') { this.centerMsg('ENGAGEZ !', 1.5); SFX.playUI('roundStart'); this.toggleBuy(false); const l = this.currentLoadout(); if (l) this.lastLoadout = l; } });
    on('roundEnd', m => {
      const me = this.roster.get(this.myId);
      const win = me && m.winner === me.team;
      if (win) this.medalClip('roundWin');
      if (m.history) this.roundHistory = m.history;
      if (m.loss) this.lossStreak = m.loss;
      const mvpTxt = m.mvp ? ` · MVP de la manche : ${this.nameOf(m.mvp.id)} (${m.mvp.kills} élim., ${m.mvp.dmg} dégâts)` : '';
      this.roundSummary(m, win);
      if (!m.winner) { this.banner('ÉGALITÉ', (REASONS[m.reason] || '') + mvpTxt, '', 4); return; }
      const lossTxt = !win && me && m.bonus?.[me.team] && this.mode === 'assault' ? ` · Bonus de défaite : +${m.bonus[me.team]}${(m.loss?.[me.team] || 0) > 1 ? ` (${m.loss[me.team]} défaites d'affilée)` : ''}` : '';
      this.banner(win ? 'MANCHE GAGNÉE' : 'MANCHE PERDUE', (REASONS[m.reason] || '') + lossTxt + mvpTxt, win ? 'win' : 'lose', 4);
      SFX.playUI(win ? 'win' : 'lose');
      if (win) { this.roundWins = (this.roundWins || 0) + 1; }
    });
    on('planted', m => { this.centerMsg(`NOYAU POSÉ SUR LE SITE ${m.site}`, 3); SFX.playUI('plant'); this.caption(`Noyau posé (site ${m.site})`, null, 'plant'); });
    on('defused', () => { this.centerMsg('NOYAU DÉSAMORCÉ', 3); this.caption('Noyau désamorcé', null, 'defuse'); });
    on('explode', m => {
      SFX.playExplosion(m.p); this.caption('Explosion', m.p, 'boom');
      const d = Math.hypot(m.p[0] - this.local.pos[0], m.p[2] - this.local.pos[2]);
      this.local.flashUntil = performance.now() / 1000 + (m.small ? (d < 6 ? 0.25 : 0) : d < 30 ? 1.2 : 0.4);
      this.local.flashDur = 1.2;
      this.shake = 1;
      this.addImpact(m.p, '#ff2f6d', 12, 1.2);
      this.fx?.shockwave(m.p, '#ff5a3a', 14);
    });
    on('flash', m => { const now = performance.now() / 1000; this.local.flashUntil = now + m.d; this.local.flashDur = m.d; });
    on('flashBang', m => { SFX.playFlashBang(m.p); this.addImpact(m.p, '#ffffff', 5, 0.3); this.fx?.shockwave(m.p, '#ffffff', 7); this.caption('Flash', m.p, 'flash'); });
    on('ability', m => {
      if (m.i !== this.myId) SFX.playAbility(m.k, m.p);
      if (m.i !== this.myId && m.p) this.caption(this.isEnemyId(m.i) ? 'Capacité ennemie' : 'Capacité alliée', m.p, 'ab' + (this.isEnemyId(m.i) ? 'e' : 'a'), 45);
      // avertissement d'ultime ennemie
      if (ULTS.has(m.k) && this.isEnemyId(m.i)) { const w = $('ult-warn'); w.textContent = `⚠ ULTIME ENNEMIE : ${this.nameOf(m.i)}`; clearTimeout(this.ultT); this.ultT = setTimeout(() => { w.textContent = ''; }, 2500); }
    });
    on('notice', m => this.centerMsg(m.text, 2.5));
    on('troll', m => this.onTroll(m));
    on('devOff', () => { if (window.__eclipseGame === this) delete window.__eclipseGame; });
    on('trollFx', m => { if (m.kind === 'stop') { this.trollFx.delete(m.i); return; } const e = this.trollFx.get(m.i) || {}; e[m.kind] = performance.now() / 1000 + m.s; this.trollFx.set(m.i, e); if (m.kind === 'confetti') this.confettiAt(m.i); });
    on('knifeThrow', m => { if (m.i !== this.myId) { const o = this.others.get(m.i); if (o) SFX.playWhoosh?.(); } });
    on('knifeBack', m => { this.centerMsg(m.auto ? 'TON COUTEAU EST REVENU' : 'COUTEAU RAMASSÉ', 1); SFX.playSwitch(); });
    on('gift', m => { const n = WEAPONS[m.item]?.name || ''; this.centerMsg(`${m.from.toUpperCase()} T'OFFRE : ${n.toUpperCase()}`, 2.5); this.pendingSwitch = m.slot; SFX.playUI('buy'); });
    on('teamGift', m => this.addChat({ from: 'SYSTÈME', system: true, text: `🎁 ${m.from} offre ${WEAPONS[m.item]?.name || ''} à ${m.to}` }));
    on('timeout', m => {
      const mine = this.roster.get(this.myId)?.team === m.team;
      if (mine) this.timeoutUsedHalf = true;
      this.banner('TEMPS MORT TACTIQUE', `${m.by} (${mine ? 'ton équipe' : 'équipe adverse'}) · phase d'achat prolongée : ${m.until} s`, '', 3.5);
      SFX.playUI('roundStart'); this.buyCache = {};
    });
    on('sideChoice', m => {
      const mine = this.roster.get(this.myId)?.team === m.team;
      const box = $('side-choice');
      box.innerHTML = mine ? `<h3>VOUS AVEZ GAGNÉ LA MANCHE AU COUTEAU</h3><p>Choisis le côté de départ de ton équipe (${m.until} s) :</p><div class="sc-btns"><button class="btn primary" data-side="atk">⚔ ATTAQUE</button><button class="btn primary" data-side="def">🛡 DÉFENSE</button></div><p class="muted small">Sans choix, les côtés restent ${m.current === 'atk' ? 'attaque' : 'défense'} pour ton équipe.</p>`
        : `<h3>MANCHE AU COUTEAU PERDUE</h3><p>L'équipe adverse choisit son côté de départ…</p>`;
      box.classList.add('show');
      box.onclick = e => { const b = e.target.closest('[data-side]'); if (!b) return; this.net.send('chooseSide', { side: b.dataset.side }); box.querySelectorAll('button').forEach(x => { x.disabled = true; }); };
      if (mine) this.unlock();
    });
    on('sideChosen', m => {
      $('side-choice').classList.remove('show');
      const mine = this.roster.get(this.myId)?.team === m.team;
      const mySide = mine ? m.side : (m.side === 'atk' ? 'def' : 'atk');
      this.banner(mySide === 'atk' ? 'TU COMMENCES EN ATTAQUE' : 'TU COMMENCES EN DÉFENSE', m.by ? `Choix de ${m.by}` : 'Côtés choisis', '', 3.5);
    });
    on('bought', m => { if (m.slot) { this.pendingSwitch = m.slot; this.bought['s' + m.slot] = m.item; } else if (ARMOR[m.item]) this.bought.armor = m.item; });
    on('sold', m => { const n = WEAPONS[m.item]?.name || ARMOR[m.item]?.name || ''; this.centerMsg(`${n.toUpperCase()} REVENDU · +${m.refund}`, 1.5); SFX.playUI('buy'); if (m.slot) delete this.bought['s' + m.slot]; else delete this.bought.armor; this.buyCache = {}; });
    on('dropped', m => { this.centerMsg(`${(WEAPONS[m.item]?.name || '').toUpperCase()} LÂCHÉ`, 1.2); SFX.playSwitch(); });
    on('picked', m => { this.centerMsg(`ARME RAMASSÉE : ${(WEAPONS[m.item]?.name || '').toUpperCase()}`, 1.5); SFX.playReload(); });
    on('readyState', m => { this.readyN = m; if (m.name !== this.roster.get(this.myId)?.name) this.caption(`${m.name} est prêt (${m.n}/${m.total})`, null, 'ready', 0, 0.2); });
    on('dmgReport', m => this.showDmgReport(m.rows));
    on('wallBreak', () => SFX.playAbility('wall', null));
    on('bash', m => { if (m.i !== this.myId) SFX.playShot('melee', m.o); });
    on('bounce', m => SFX.playBounce(m.p));
    on('fall', m => { this.centerMsg(`CHUTE DE ${Math.round(m.d * 10) / 10} M`, 1); SFX.playLand(true); });
    on('mark', m => this.addMark(m));
    // pièges de Kora (1.19) : visibles seulement par son équipe
    on('trap', m => {
      this.trapMeshes ||= new Map();
      const g = new THREE.Group();
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.5, 0.06, 20), new THREE.MeshStandardMaterial({ color: '#2a2410', emissive: '#ffd166', emissiveIntensity: 0.6 }));
      disc.position.y = 0.04; g.add(disc);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.03, 6, 24), new THREE.MeshBasicMaterial({ color: '#ffd166' }));
      ring.rotation.x = Math.PI / 2; ring.position.y = 0.08; g.add(ring);
      g.position.set(m.p[0], m.p[1], m.p[2]); this.scene.add(g); this.trapMeshes.set(m.id, g);
    });
    on('trapGone', m => { const g = this.trapMeshes?.get(m.id); if (g) { this.scene.remove(g); this.trapMeshes.delete(m.id); } });
    on('killcam', m => this.startKillcam(m));
    on('emote', m => this.showEmote(m));
    on('spray', m => this.placeSpray(m));
    on('emoteStop', m => { if (m.i === this.myId) this.selfEmote = null; else { const o = this.others.get(m.i); if (o) o.emote = null; } });
    on('leader', m => { this.leaderId = m.id; $('leader').textContent = m.id && isFfa(this.mode) ? `👑 MENEUR : ${this.nameOf(m.id)}${m.id === this.myId ? ' (toi !)' : ''}` : ''; });
    on('combat', m => { $('combat').innerHTML = `<b>${esc(this.nameOf([...this.roster.values()].find(r => r.name === m.killer)?.id) || m.killer)}</b> à ${m.dist} m · tu lui as infligé <b>${m.dealt}</b> dégâts · il lui restait <b>${m.hp}</b> PV${m.armor ? ` et ${m.armor} d'armure` : ''} · tu as reçu <b>${m.recv}</b> dégâts`; });
    on('voteOpen', m => this.renderVote(m.options));
    on('voteState', m => this.renderVote(this.voteOptions, m));
    on('gun', m => {
      const id = GUN_LADDER[Math.min(m.lvl, GUN_LADDER.length - 1)];
      const name = (WEAPONS[id]?.name || '').toUpperCase();
      if (m.down) { this.centerMsg(`RÉTROGRADÉ PAR ${String(m.by || '').toUpperCase()} · ${name}`, 2); SFX.playUI('lose'); }
      else { this.centerMsg(m.lvl >= GUN_LADDER.length - 1 ? 'DERNIÈRE ARME : LE COUTEAU !' : `ARME ${m.lvl + 1}/${GUN_LADDER.length} · ${name}`, 1.6); SFX.playPromote(); }
    });
    on('chat', m => this.addChat(m));
    on('whisper', m => this.addWhisper(m));
    on('matchSummary', m => this.onSummary(m));
    on('pass', m => { if (m.afterMatch) { this.passMsg = m; if (this.lastSummary) this.onSummary(this.lastSummary); } else if (m.claimed) { const b = document.querySelector('#end-pass .pe-claim'); if (b) { b.textContent = '✓ RÉCLAMÉ'; b.disabled = true; } } }); // progression du pass à l'écran de fin
    on('matchEnd', m => this.onMatchEnd(m));
    on('downed', m => { if (m.i === this.myId) this.centerMsg('TU ES À TERRE', 1.5); else if (m.by === this.myId) this.centerMsg('ENNEMI À TERRE', 1.2); });
    on('revived', m => { if (m.i === this.myId) this.centerMsg('TU AS ÉTÉ RELEVÉ', 1.5); else if (m.by === this.myId) this.centerMsg(`${this.nameOf(m.i).toUpperCase()} RELEVÉ`, 1.2); });
    on('brWin', m => {
      if (m.i === this.myId || (m.team && this.roster.get(this.myId)?.team === m.team)) { this.medalClip('brWin'); this.banner('VICTOIRE ROYALE !', `Tu es le dernier survivant · ${KB('emote')} pour faire une petite danse`, 'win', 5); SFX.playPromote?.(); }
      else this.banner(`${this.nameOf(m.i).toUpperCase()}`, 'REMPORTE LA VICTOIRE ROYALE', '', 5);
    });
    on('brBought', m => { this.centerMsg(m.full ? 'SOIN COMPLET !' : `+${m.hp} PV`, 1.2); SFX.playPromote?.(); });
    on('dispUsed', m => { const d = this.dispMeshes?.[m.i]; if (d) d.userData.cd = BR.dispenserCooldown; });
    on('potionDone', m => { this.centerMsg(m.k === 'heal' ? '+40 PV' : '+50 ARMURE', 1.2); SFX.playPromote?.(); });
    on('killHeal', m => { this.centerMsg(`+${m.n} PV (ÉLIMINATION)`, 1.4); });
    on('chestOpen', m => { const c = this.chestMeshes?.[m.i]; if (c && !c.userData.open) { this.openChestMesh(c); SFX.playUI?.('click'); } });
    on('chestLoot', m => {
      const RAR = { common: ['COMMUN', '#9aa3ad'], rare: ['RARE', '#3d9bff'], epic: ['ÉPIQUE', '#b05cff'], legendary: ['LÉGENDAIRE', '#ffb11f'] }[m.rar] || ['', '#fff'];
      this.banner(`${WEAPONS[m.w]?.name?.toUpperCase() || m.w}`, `${RAR[0]}${m.inSlot ? '' : m.inBag ? ' · rangée dans le sac (touches 4, 5, 6)' : ' · posée au sol (emplacement et sac pleins)'}${{ heal: ' · + potion de soin', shield: ' · + potion de bouclier', bandage: ' · + 2 bandages', mini: ' · + 2 mini-boucliers', nade: ' · + 2 grenades' }[m.pot] || ''}`, '', 2.2);
      SFX.playPromote?.();
      if (m.inSlot && this.local.slot === 3) setTimeout(() => { if (this.me?.wp?.[WEAPONS[m.w].slot]) this.switchSlot(WEAPONS[m.w].slot); }, 150); // prend l'arme trouvée en main
    });
  }

  onSnap(s) {
    // 1.28 : les statistiques n'arrivent que 2 fois par seconde ; entre deux, on reprend les dernières connues
    this.statCache ||= new Map();
    for (const p of s.players || []) {
      if ('k' in p) this.statCache.set(p.i, { gl: p.gl, lv: p.lv, st: p.st, k: p.k, d: p.d, a: p.a, sc: p.sc, pg: p.pg, dm: p.dm, ac: p.ac, hs: p.hs });
      else { const c = this.statCache.get(p.i); if (c) Object.assign(p, c); }
    }
    // 1.69 : horloge haute précision et temps de simulation du serveur (régulier), au lieu de l'heure d'envoi (irrégulière)
    const ts = s.st ?? s.t, off = ts - performance.now();
    // lissage doux (2 % par message) + recalage net au-delà de 150 ms : choisi par simulation (serveur régulier, serveur qui dérive,
    // Wi-Fi instable) : 2,5 fois plus régulier qu'avant, jamais pire
    if (this.offset === null || this.offsetSrc !== (s.st != null) || Math.abs(off - this.offset) > 150) this.offset = off;
    else this.offset += (off - this.offset) * 0.02;
    this.offsetSrc = s.st != null; s.ts = ts;
    const prevPhase = this.snap?.ph;
    this.snap = s;
    const me = s.me;
    this.me = me;
    const L = this.local;
    const tnow = performance.now() / 1000;
    // vie / mort
    if (me.al && !L.alive) { L.alive = true; this.syncSlot = true; }
    if (!me.al && L.alive) { L.alive = false; this.toggleBuy(false); }
    if (this.spec) {
      // le spectateur suit l'arme réellement tenue par le joueur observé
      const wid = me.wp[me.sl]?.[0];
      L.slot = me.sl; if (me.wp[me.sl]) { L.mag = me.wp[me.sl][1]; L.reserve = me.wp[me.sl][2]; }
      if (wid && this.vmWeaponId !== wid) this.setViewmodel(wid);
      if (this.spec.friend && !this.spec.started) { this.spec.started = true; $('sp-wait')?.remove(); }
      const selfP = s.players.find(p => p.i === this.myId);
      if (selfP && selfP.p) { this.spec.buf.push({ t: s.ts, p: selfP.p, y: selfP.y, pt: selfP.pt, c: selfP.c, al: selfP.al, sd: selfP.sd }); if (this.spec.buf.length > 30) this.spec.buf.shift(); }
    }
    if (this.syncSlot && me.wp[me.sl]) {
      this.syncSlot = false;
      L.slot = me.sl;
      L.mag = me.wp[me.sl][1]; L.reserve = me.wp[me.sl][2];
      this.setViewmodel(me.wp[me.sl][0]);
    }
    if (this.pendingSwitch && me.wp[this.pendingSwitch]) {
      const s2 = this.pendingSwitch; this.pendingSwitch = null;
      L.slot = 0; this.switchSlot(s2);
    }
    if (!me.wp[L.slot]) { L.slot = [1, 2, 3].find(k => me.wp[k]) || 3; if (me.wp[L.slot]) this.setViewmodel(me.wp[L.slot][0]); }
    const w = me.wp[L.slot];
    if (w && this.vmWeaponId !== w[0]) { this.setViewmodel(w[0]); L.mag = w[1]; L.reserve = w[2]; L.reloadEnd = 0; }
    // juste après une recharge terminée côté joueur, le serveur peut encore envoyer l'ancien chargeur (vide) : on garde le nôtre
    const justReloaded = tnow - (L.reloadDoneAt || -9) < 1.0;
    if (w && !justReloaded && tnow - L.lastShot > 0.4 && L.reloadEnd <= tnow) { L.mag = w[1]; L.reserve = w[2]; }
    if (w && !justReloaded && me.rl > 0 && L.reloadEnd <= tnow) { const d0 = WEAPONS[w[0]]; L.reloadDur = d0?.mag ? reloadTime(d0, L.mag) : me.rl; L.reloadEnd = tnow + me.rl; L.reloadStart = L.reloadEnd - L.reloadDur; L.reloadMag0 = L.mag; }

    for (const p of s.players) {
      if (p.i === this.myId) { this.self = p; continue; }
      const o = this.others.get(p.i);
      if (!o) continue;
      // ennemi hors de vue : le serveur ne transmet plus sa position (anti-wallhack)
      if (p.h) { o.buf.length = 0; o.hiddenSnap = true; continue; }
      const lastB = o.buf[o.buf.length - 1];
      // 1.35 : passage « entendu » ↔ « visible » : on repart d'un tampon propre (les entrées « entendu » n'ont ni orientation ni arme,
      // les interpoler avec une entrée complète donnait une rotation NaN et rendait l'ennemi invisible jusqu'à la fin de la partie)
      if (o.hiddenSnap || (lastB && (s.ts - lastB.t > 400 || s.ts < lastB.t || !!lastB.au !== !!p.au))) { o.buf.length = 0; o.lastPos = null; }
      o.hiddenSnap = false;
      o.buf.push({ t: s.ts, ...p });
      if (o.buf.length > 30) o.buf.shift();
      if (p.al && o.deadT) { o.deadT = 0; o.ch.root.rotation.x = 0; }
      if (!p.al && !o.deadT) o.deadT = 0.001;
    }
    this.syncDynamic(s);
    if (prevPhase !== s.ph) this.barriers.visible = s.ph === 'buy';
    // 1.28 : snapshots à 30 Hz, mais l'interface (DOM, coûteuse) n'est redessinée qu'à 15 Hz au plus
    const hn = performance.now();
    if (prevPhase !== s.ph || hn - (this.lastHudT || 0) >= 60) {
      this.lastHudT = hn;
      this.updateHUD();
      if (this.sbOpen) this.renderScoreboard();
    }
  }

  syncDynamic(s) {
    if (this.busMesh) {
      this.busMesh.visible = !!s.bus;
      if (s.bus) { const dir = Math.atan2(s.bus.b[0] - s.bus.a[0], s.bus.b[1] - s.bus.a[1]); this.busMesh.rotation.y = dir; this.busTarget = [s.bus.p[0], 62, s.bus.p[1]]; if (!this.busPosS) this.busPosS = this.busTarget.slice(); this.busInfo = s.bus; }
    }
    if (s.zone && this.zoneMesh) {
      this.zone = s.zone;
      this.zoneMesh.scale.set(Math.max(0.1, s.zone.r), 1, Math.max(0.1, s.zone.r)); this.zoneMesh.position.x = s.zone.c[0]; this.zoneMesh.position.z = s.zone.c[1];
      this.nextZoneMesh.visible = s.zone.nr > 0 && s.zone.nr < s.zone.r - 0.5;
      this.nextZoneMesh.scale.set(Math.max(0.1, s.zone.nr), Math.max(0.1, s.zone.nr), 1); this.nextZoneMesh.position.x = s.zone.nc[0]; this.nextZoneMesh.position.z = s.zone.nc[1];
    }
    if (s.dsp && this.dispMeshes?.length) s.dsp.forEach((t, i) => { const d = this.dispMeshes[i]; if (!d) return; d.userData.cd = t; d.userData.glow.visible = !t; for (const c of d.userData.cross) c.visible = !t || Math.floor(performance.now() / 400) % 2 === 0; });
    if (s.cho && this.chestMeshes?.length) for (const i of s.cho) { const c = this.chestMeshes[i]; if (c && !c.userData.open) this.openChestMesh(c); }
    // murs de glace
    const wallIds = new Set(s.walls.map(w => w.i));
    let wallsChanged = false;
    for (const w of s.walls) if (!this.wallMeshes.has(w.i)) {
      const sx = w.max[0] - w.min[0], sy = w.max[1] - w.min[1], sz = w.max[2] - w.min[2];
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), new THREE.MeshStandardMaterial({ color: '#a8f0ff', emissive: '#2bb8ff', emissiveIntensity: 0.35, transparent: true, opacity: 0.82, roughness: 0.1, metalness: 0.2 }));
      mesh.position.set((w.min[0] + w.max[0]) / 2, (w.min[1] + w.max[1]) / 2, (w.min[2] + w.max[2]) / 2);
      mesh.castShadow = true; mesh.scale.y = 0.01; mesh.userData.box = { min: w.min, max: w.max };
      this.scene.add(mesh); this.wallMeshes.set(w.i, mesh); wallsChanged = true;
      SFX.playAbility('wall', mesh.position.toArray());
    }
    for (const [id, mesh] of this.wallMeshes) if (!wallIds.has(id)) { this.scene.remove(mesh); this.wallMeshes.delete(id); wallsChanged = true; }
    if (wallsChanged) {
      if (this.shadowMode === 'fixed') this.bakeAt = performance.now() / 1000 + 0.5;
      this.boxes = indexBoxes(this.map.boxes.concat([...this.wallMeshes.values()].map(m => m.userData.box)));
      if (this.me?.al) depenetrate(this.local.pos, [...this.wallMeshes.values()].map(m => m.userData.box));
    }
    // fumées
    const smokeIds = new Set(s.smokes.map(x => x.i));
    for (const sm of s.smokes) {
      let g = this.smokeMeshes.get(sm.i);
      if (!g) {
        g = new THREE.Group();
        const mat = new THREE.MeshStandardMaterial({ color: '#b7bdd8', roughness: 1, transparent: true, opacity: 0.0, depthWrite: false });
        for (let k = 0; k < 6; k++) {
          const s2 = new THREE.Mesh(new THREE.IcosahedronGeometry(sm.r * (0.55 + Math.random() * 0.3), 2), mat);
          s2.position.set((Math.random() - 0.5) * sm.r * 0.7, (Math.random() - 0.3) * sm.r * 0.4, (Math.random() - 0.5) * sm.r * 0.7);
          g.add(s2);
        }
        const core = new THREE.Mesh(new THREE.SphereGeometry(sm.r * 0.92, 20, 14), mat); g.add(core);
        g.position.set(...sm.p); g.userData = { mat, r: sm.r, born: performance.now() / 1000, p: sm.p };
        g.scale.setScalar(0.2);
        this.fx?.decorateSmoke(g, sm);
        this.scene.add(g); this.smokeMeshes.set(sm.i, g);
        SFX.playSmoke(sm.p);
      }
      g.userData.remain = sm.u;
    }
    for (const [id, g] of this.smokeMeshes) if (!smokeIds.has(id)) { this.scene.remove(g); this.smokeMeshes.delete(id); }
    // zones de feu / électricité
    const fireIds = new Set(s.fires.map(x => x.i));
    for (const f of s.fires) {
      let g = this.fireMeshes.get(f.i);
      if (!g) {
        g = new THREE.Group();
        const col = f.k === 'shock' ? '#3fd0ff' : f.k === 'frost' ? '#9ee7ff' : '#ff6a1f';
        const disc = new THREE.Mesh(new THREE.CircleGeometry(f.r, 32), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending }));
        disc.rotation.x = -Math.PI / 2; disc.position.y = 0.05; g.add(disc);
        const flames = [];
        for (let k = 0; k < Math.round(f.r * 7); k++) {
          const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.softTex, color: col, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
          const a = Math.random() * 6.28, r = Math.sqrt(Math.random()) * f.r;
          sp.position.set(Math.cos(a) * r, Math.random(), Math.sin(a) * r);
          sp.userData.ph = Math.random();
          g.add(sp); flames.push(sp);
        }
        g.position.set(...f.p); g.userData = { flames, disc, kind: f.k };
        this.fx?.decorateFire(g, f);
        this.scene.add(g); this.fireMeshes.set(f.i, g);
        if (f.k === 'frost') SFX.playFrost?.(f.p); else SFX.playFire(f.p);
      }
    }
    for (const [id, g] of this.fireMeshes) if (!fireIds.has(id)) { this.scene.remove(g); this.fireMeshes.delete(id); }
    // projectiles
    const projIds = new Set(s.proj.map(x => x.i));
    for (const pr of s.proj) {
      let m = this.projMeshes.get(pr.i);
      if (!m) {
        if (pr.k === 'knife') {
          // couteau lancé : le modèle du couteau (avec le skin de son propriétaire), qui tourne en vol
          m = new THREE.Group();
          const owner = this.roster.get(pr.o), w = buildWeapon('knife', pr.o === this.myId ? profile.equipped.knife || 'default' : owner?.skins?.knife || 'default');
          // m regarde dans la direction du vol ; pivot tourne autour de son axe latéral (rotation dans le plan du vol)
          const pivot = new THREE.Group(); w.scale.setScalar(1.6); w.rotation.y = Math.PI; pivot.add(w); m.add(pivot);
          m.userData.knife = true; m.userData.pivot = pivot;
          if (pr.d) { const p0 = new THREE.Vector3(...pr.p); m.position.copy(p0); m.lookAt(p0.clone().add(new THREE.Vector3(...pr.d))); }
          const ring = new THREE.Mesh(new THREE.RingGeometry(0.35, 0.45, 24), new THREE.MeshBasicMaterial({ color: pr.o === this.myId ? '#19e3c4' : '#ff4f6d', transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }));
          ring.rotation.x = -Math.PI / 2; ring.visible = false; this.scene.add(ring); m.userData.ring = ring;
        } else {
          const col = pr.k === 'frag' ? '#4a6b3a' : pr.k === 'smoke' ? '#c9d0ff' : pr.k === 'flash' ? '#ffffff' : pr.k === 'cryo' ? '#9ee7ff' : '#ff8a3d';
          Game.nadeGeo = Game.nadeGeo || new THREE.SphereGeometry(0.11, 10, 8);
          m = new THREE.Mesh(Game.nadeGeo, new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 1.2 }));
        }
        m.position.set(...pr.p);
        this.scene.add(m); this.projMeshes.set(pr.i, m);
      }
      m.userData.target = pr.p; m.userData.stopped = !!pr.s;
      if (m.userData.ring) { m.userData.ring.visible = !!pr.s; if (pr.s) m.userData.ring.position.set(pr.p[0], groundHeight(pr.p[0], pr.p[2], pr.p[1] + 0.1, this.map.boxes) + 0.04, pr.p[2]); }
    }
    for (const [id, m] of this.projMeshes) if (!projIds.has(id)) { this.scene.remove(m); if (m.userData.ring) { this.scene.remove(m.userData.ring); m.userData.ring.geometry.dispose(); } if (m.userData.knife) m.traverse(o => o.geometry?.dispose()); this.projMeshes.delete(id); } // 1.60 : géométries libérées (les matériaux, eux, gardent leur shader compilé)
    // armes au sol
    const dropIds = new Set((s.drops || []).map(d => d.i));
    for (const d of s.drops || []) {
      if (this.dropMeshes.has(d.i) || !WEAPONS[d.w]) continue;
      const g = new THREE.Group();
      const w = buildWeapon(WEAPONS[d.w].model, 'default'); w.scale.setScalar(1.5); w.rotation.set(0, 0, Math.PI / 2.2); w.position.y = 0.32; g.add(w);
      if (d.r && BR.rarity[d.r]) { const ring = new THREE.Mesh(new THREE.RingGeometry(0.45, 0.6, 24), new THREE.MeshBasicMaterial({ color: BR.rarity[d.r].color, transparent: true, opacity: 0.75, side: THREE.DoubleSide, depthWrite: false })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.03; g.add(ring); const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.2, 6, 1, true), new THREE.MeshBasicMaterial({ color: BR.rarity[d.r].color, transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending })); beam.position.y = 1.1; g.add(beam); } // rareté (Battle Royale)
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.55, 24), new THREE.MeshBasicMaterial({ color: '#ffd84a', transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }));
      ring.rotation.x = -Math.PI / 2; ring.position.y = 0.04; g.add(ring);
      g.position.set(...d.p); g.userData = { w: d.w, ring, wm: w };
      this.scene.add(g); this.dropMeshes.set(d.i, g);
    }
    for (const [id, g] of this.dropMeshes) if (!dropIds.has(id)) { this.scene.remove(g); g.traverse(o => o.geometry?.dispose()); this.dropMeshes.delete(id); }
    // noyau
    const c = s.core;
    this.coreMesh.visible = !!c.p && (c.s === 'dropped' || c.s === 'planted' || c.s === 'defused');
    if (c.p) this.coreMesh.position.set(...c.p);
  }

  onRemoteShot(m) {
    if (m.i === this.myId && this.spec) { const d = WEAPONS[m.w]; SFX.playShot(d ? (d.type === 'pistol' ? 'pistol' : d.type) : 'rifle', null); this.vmKick = 1; if (d && d.type !== 'melee') for (const e of m.e || []) { this.addTracer(this.camera.position.clone().add(new THREE.Vector3(0, -0.12, 0)), new THREE.Vector3(...e)); this.addImpact(e, '#ffe0a0'); } return; }
    if (m.i === this.myId) return;
    if (m.i === this.specTarget && !this.me?.al) { const d = WEAPONS[m.w]; this.vmKick = d?.type === 'melee' ? 1 : Math.min(1, 0.35 + (d?.recoil || 0.02) * 12); if (d && d.type !== 'melee') { this.vmFlash.visible = true; this.vmFlash.material.rotation = Math.random() * 6; this.flashT = 0.045; } }
    const o = this.others.get(m.i);
    const def = WEAPONS[m.w];
    const type = def ? def.type : 'rifle';
    if (this.fxOn(m.i, 'duck') && type !== 'melee') SFX.playQuack(m.o); else if (this.fxOn(m.i, 'honk') && type !== 'melee') SFX.playHonk(m.o); else SFX.playShot(type === 'pistol' ? 'pistol' : type, m.o);
    if (this.isEnemyId(m.i)) this.caption(type === 'melee' ? 'Couteau ennemi' : 'Tir ennemi', m.o, 'shot');
    let start = new THREE.Vector3(...m.o);
    if (o && o.ch.weapon && o.ch.root.visible) {
      o.ch.root.updateMatrixWorld(true);
      start = o.ch.weapon.localToWorld(o.ch.weapon.userData.muzzle.clone());
      o.fireT = 0.06;
    }
    if (type !== 'melee') for (const e of m.e) { this.addTracer(start, new THREE.Vector3(...e)); this.addImpact(e, '#ffe0a0'); if (m.o) this.fx?.impact(m.o, e, false); }
    this.shotSeen.set(m.i, performance.now() / 1000);
  }

  // indicateur de la direction d'où viennent les dégâts
  showDamageDir(from) {
    const L = this.local;
    const vx = from[0] - L.pos[0], vz = from[2] - L.pos[2];
    if (Math.hypot(vx, vz) < 0.5) return;
    let rel = Math.atan2(-vx, -vz) - L.yaw;
    while (rel > Math.PI) rel -= 2 * Math.PI;
    while (rel < -Math.PI) rel += 2 * Math.PI;
    const el = document.createElement('i');
    el.style.transform = `rotate(${(-rel * 180 / Math.PI).toFixed(1)}deg)`;
    $('dmg-dir').appendChild(el);
    setTimeout(() => el.remove(), 1300);
  }

  // ======================= EFFETS =======================
  addTracer(a, b) {
    const len = a.distanceTo(b);
    if (len < 0.5) return;
    Game.tracerGeo = Game.tracerGeo || new THREE.BoxGeometry(0.018, 0.018, 1); // 1.60 : géométrie partagée (avant : une par balle)
    const mesh = new THREE.Mesh(Game.tracerGeo, new THREE.MeshBasicMaterial({ color: '#fff2c0', transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
    mesh.scale.z = len;
    mesh.position.copy(a).lerp(b, 0.5);
    mesh.lookAt(b);
    this.scene.add(mesh);
    this.tracers.push({ mesh, t: 0.07 });
  }

  addImpact(p, color, size = 0.5, life = 0.25) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.softTex, color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    sp.position.set(p[0], p[1], p[2]);
    sp.scale.setScalar(size);
    this.scene.add(sp);
    this.particles.push({ sp, t: life, life, size });
  }

  // limite d'images par seconde réellement appliquée (0 = aucune)
  fpsLimit(t) {
    const v = ST().fpsCap;
    if (v !== 'auto' && v !== undefined) return Number(v) || 0;
    if (this.gov && isTouchDevice() && ST().gfxGoal !== 'fluid') return 60; // tablette à 120 Hz : 60 images par seconde régulières, sans chauffer
    // mesure de la fréquence de l'écran sur les 90 premiers appels (avant toute limitation)
    const m = this.rafMeasure ||= { last: 0, iv: [] };
    if (m.hz == null) {
      if (m.last) m.iv.push(t - m.last);
      m.last = t;
      if (m.iv.length < 90) return 0;
      const s = m.iv.slice(10).sort((a, b) => a - b), med = s[s.length >> 1] || 16.7;
      const raw = 1000 / med;
      // synchro verticale coupée (centaines d'images par seconde) : 144 ; sinon la fréquence de l'écran la plus proche
      m.hz = raw > 260 ? 144 : [30, 50, 60, 75, 90, 100, 120, 144, 165, 180, 200, 240].reduce((a, b) => Math.abs(b - raw) < Math.abs(a - raw) ? b : a, 60);
      m.vsyncOff = raw > 260;
    }
    return m.vsyncOff ? m.hz : 0; // avec la synchro, le navigateur suit déjà l'écran : rien à limiter
  }

  // ======================= BOUCLE =======================
  frame(t) {
    if (this.destroyed) return;
    this.raf = requestAnimationFrame(tt => this.frame(tt));
    // limiteur d'images par seconde (1.28.1) : « auto » = fréquence de l'écran ; sans synchro verticale (launcher
    // « FPS illimités »), le navigateur dessine des centaines d'images inutiles qui saturent la carte graphique → 144
    const cap = this.fpsLimit(t);
    if (cap) {
      const iv = 1000 / cap;
      if (t < (this.nextFrameAt || 0) - 1) return;
      // cadence régulière : l'image suivante est prévue un intervalle après la précédente (sans dériver)
      this.nextFrameAt = Math.max((this.nextFrameAt || t) + iv, t + iv * 0.5);
    }
    this.gov?.tick((t - this.last) / 1000);
    const dt = Math.min(0.05, (t - this.last) / 1000);
    this.last = t;
    const now = t / 1000;
    this.fpsAcc += dt; this.fpsN++;
    if (this.fpsAcc > 0.5) {
      const fpsNow = Math.round(this.fpsN / this.fpsAcc);
      $('fps').textContent = fpsNow + ' FPS'; this.fpsAcc = 0; this.fpsN = 0;
      // 1.65 : résolution dynamique (par paliers, avec un temps de stabilisation pour ne pas « pomper »)
      if (this.gov) { /* mode automatique : voir quality.js */ } else if (ST().dynRes) {
        const target = Number(ST().dynResTarget) || 120, cap = this.fpsLimit(t), want = cap ? Math.min(target, cap) : target, s0 = this.dynScale || 1;
        this.dynLow = fpsNow < want - 4 ? (this.dynLow || 0) + 1 : 0; this.dynHigh = fpsNow > want + 12 ? (this.dynHigh || 0) + 1 : 0;
        if (this.dynLow >= 2 && s0 > 0.55) { this.dynScale = Math.max(0.55, s0 - 0.1); this.dynLow = 0; this.onResize(); }
        else if (this.dynHigh >= 6 && s0 < 1) { this.dynScale = Math.min(1, s0 + 0.05); this.dynHigh = 0; this.onResize(); }
      } else if (this.dynScale && this.dynScale !== 1) { this.dynScale = 1; this.onResize(); }
      // conseil « PC faible » si le jeu rame longtemps
      if (!this.gov && ST().lowFpsTip && ST().gfxPreset !== 'low' && !this.lowTipDone && fpsNow > 0) {
        this.lowFps = fpsNow < 28 ? (this.lowFps || 0) + 1 : 0;
        if (this.lowFps >= 30) { this.lowTipDone = true; this.onLowFps?.(); }
      }
      if (ST().netGraph) this.drawNetGraph(fpsNow);
      const rtt = Math.round(this.net.rtt || 0);
      $('ping').textContent = rtt ? `${rtt} ms` : '';
      $('ping').className = rtt > 150 ? 'bad' : rtt > 80 ? 'mid' : '';
    }

    this.updateLocal(dt, now);
    this.updateOthers(dt, now);
    if (this.blobs) this.updateBlobs();
    this.updateEffects(dt, now);
    this.updateCamera(dt, now);
    this.updateTrails(dt);
    if (this.kc) this.updateKillcam(now);
    animateSkins(now);

    if (this.dust?.visible) this.updateDust(dt);
    if (this.raysPass && this.sunDir) { // position du soleil à l'écran
      const sp = this.camera.position.clone().addScaledVector(this.sunDir, 200).project(this.camera), u = this.raysPass.material.uniforms;
      const front = sp.z < 1 && sp.z > -1; u.sun.value.set(sp.x * 0.5 + 0.5, sp.y * 0.5 + 0.5);
      const edge = Math.max(Math.abs(sp.x), Math.abs(sp.y)); u.vis.value = front ? Math.max(0, Math.min(1, (1.6 - edge) / 0.6)) : 0;
    }
    // 1.76 : personnages au-delà du brouillard (invisibles de toute façon) : pas dessinés, le temps du rendu seulement
    // et modèle simplifié au-delà d'une distance qui dépend du préréglage (Bas 25 m, Moyen 40 m, Haut 80 m, Ultra/Extrême : jamais)
    const fogFar = this.scene.fog?.far, hidden = [], P = ST().gfxPreset;
    const lodD = P === 'low' ? 25 : P === 'medium' ? 40 : P === 'high' ? 80 : P === 'custom' ? (ST().quality === 'low' ? 40 : 80) : 0, lod2 = lodD * lodD * (this.scoped ? 9 : 1);
    { const cp = this.camera.position, lim = fogFar ? (fogFar + 4) ** 2 : Infinity;
      for (const o of this.others.values()) {
        const ch = o.ch, r = ch?.root; if (!r) continue;
        const d2 = r.position.distanceToSquared(cp);
        if (r.visible && !ch.xray?.visible && d2 > lim) { r.visible = false; hidden.push(r); continue; }
        const near = P === 'ultra' || P === 'extreme' ? 22 : P === 'medium' ? 8 : 13, z = this.scoped ? 3 : 1, d = Math.sqrt(d2) / z; // 1.90 : trois niveaux de détail, une seule matière par personnage
        ch.setLod(this.extrasOn === false ? (d < 12 ? 1 : 2) : d < near ? 0 : d < Math.max(26, lodD || 90) ? 1 : 2);
      } }
    if (this.bakeAt && now >= this.bakeAt) this.bakeShadows();
    if (this.composer) this.composer.render(dt);
    else { this.renderer.clear(); this.renderer.render(this.scene, this.camera); }
    for (const r of hidden) r.visible = true;
    if (((this.me?.al && !this.selfEmote && !this.me?.ib) || (!this.me?.al && this.specTarget && !this.kc)) && !this.scoped && !this.kc && !this.spec?.third) {
      this.renderer.clearDepth();
      this.renderer.render(this.vmScene, this.vmCam);
    }
    this.updateFrameHUD(dt, now);
    if (this.touch) this.touch.update({ alive: !!this.me?.al, canBuy: this.mode !== 'gungame' && (isFfa(this.mode) || this.snap?.ph === 'buy'), assault: this.mode === 'assault', scope: WEAPONS[this.curWeaponId()]?.scope || WEAPONS[this.curWeaponId()]?.ads });
  }

  updateLocal(dt, now) {
    if (this.spec) { this.updateSpectator(dt, now); return; }
    const L = this.local, H = this.held;
    // filet de sécurité : une valeur invalide (NaN) figeait la caméra jusqu'à la partie suivante
    if (!Number.isFinite(L.yaw)) L.yaw = this.lastGoodYaw || 0; else this.lastGoodYaw = L.yaw;
    if (!Number.isFinite(L.pitch)) L.pitch = 0;
    if (!Number.isFinite(L.recoil)) L.recoil = 0;
    if (!Number.isFinite(L.burst)) L.burst = 0;
    if (!L.pos.every(Number.isFinite)) { L.pos = (this.lastGoodPos || [0, 0, 0]).slice(); L.vel = [0, 0, 0]; } else this.lastGoodPos = L.pos.slice();
    const alive = !!this.me?.al;
    if (!alive) return;
    const ph = this.snap?.ph;
    const def = WEAPONS[this.curWeaponId()];
    const frozen = ph === 'warmup' || ph === 'over' || !!this.me?.ib || (this.interacting && this.me?.pr) || this.chatOpen || this.trollOn('freeze');
    L.crouch = H.has('crouch') && !frozen;
    let f = 0, s = 0;
    if (!frozen) { f = (H.has('forward') ? 1 : 0) - (H.has('back') ? 1 : 0); s = (H.has('right') ? 1 : 0) - (H.has('left') ? 1 : 0); }
    // joystick tactile : petite inclinaison = marche silencieuse
    const tm = this.touch?.move || (this.padActive ? this.padMove : null);
    let stickMag = 0;
    if (tm && !frozen && !this.paused) { stickMag = Math.min(1, Math.hypot(tm.x, tm.y)); if (stickMag > 0.15) { f = -tm.y; s = tm.x; } }
    if (this.trollOn('invert')) s = -s; // blague : gauche et droite inversées
    let wx = -Math.sin(L.yaw) * f + Math.cos(L.yaw) * s, wz = -Math.cos(L.yaw) * f - Math.sin(L.yaw) * s;
    const wl = Math.hypot(wx, wz);
    if (wl > 0) { wx /= wl; wz /= wl; }
    const walking = H.has('walk') || (stickMag > 0.15 && stickMag < 0.55);
    let speed = MOVE.run * (def.speed || 1) * (this.me.sm || 1) * (this.me.dn ? BR.down.crawl : 1);
    // glissade : s'accroupir en courant (au sol, ni en marche lente, ni en visée à la lunette)
    const runSpeed = speed;
    if (L.crouch && !L.crouchPrev && !(L.slideT > 0) && !(L.dashT > 0) && this.slideOn && ST().slide !== false && L.onGround && !walking && !this.scoped
      && Math.hypot(L.vel[0], L.vel[2]) >= runSpeed * MOVE.slideStart && now >= (L.slideReady || 0)) this.startSlide(now, runSpeed);
    L.crouchPrev = L.crouch;
    if (walking) speed *= MOVE.walkMul;
    if (L.crouch) speed *= MOVE.crouchMul;
    if (this.scoped) speed *= 0.5; // fusil de précision lourd : on avance lentement à la lunette
    if (def.ads && this.adsK > 0) speed *= 1 - (1 - def.ads.move) * this.adsK;
    if (L.dashT > 0) L.dashT -= dt;
    else if (L.slideT > 0) {
      // la vitesse de la glissade diminue avec le frottement ; on peut légèrement l'orienter
      L.slideT -= dt;
      const hv = Math.hypot(L.vel[0], L.vel[2]);
      const nv = hv * Math.exp(-MOVE.slideFriction * dt);
      let dx = hv > 0.01 ? L.vel[0] / hv : 0, dz = hv > 0.01 ? L.vel[2] / hv : 0;
      if (wl > 0 && hv > 0.01) { const k = Math.min(1, MOVE.slideSteer * dt); dx += (wx - dx) * k; dz += (wz - dz) * k; const dl = Math.hypot(dx, dz) || 1; dx /= dl; dz /= dl; }
      L.vel[0] = dx * nv; L.vel[2] = dz * nv;
      // fin : durée écoulée, trop lent (mur, frottement), accroupi relâché ou en l'air
      if (L.slideT <= 0 || nv < runSpeed * MOVE.crouchMul || !L.crouch || !L.onGround || frozen) L.slideT = 0;
    } else {
      const rate = L.onGround ? 15 : 2.2;
      const k = Math.min(1, rate * dt);
      L.vel[0] += (wx * speed - L.vel[0]) * k;
      L.vel[2] += (wz * speed - L.vel[2]) * k;
    }
    // saut mural (1.41) : en l'air contre un mur, un nouvel appui sur Espace fait rebondir (2 fois au plus avant de retoucher le sol)
    { const jp = H.has('jump') && !L.jumpWasDown; L.jumpWasDown = H.has('jump');
      if (L.onGround) { L.wallJumps = 0; L.airT = 0; } else L.airT = (L.airT || 0) + dt;
      if (jp && !L.onGround && !frozen && this.opts.wallJump !== false && ST().wallJump !== false && (L.wallJumps || 0) < 2 && L.airT > 0.1) {
        const n = this.wallNormal(L.pos);
        if (n) {
          const along = L.vel[0] * -n[2] + L.vel[2] * n[0]; // vitesse le long du mur, en partie gardée
          L.vel[0] = n[0] * MOVE.run * 1.05 + -n[2] * along * 0.6; L.vel[2] = n[2] * MOVE.run * 1.05 + n[0] * along * 0.6;
          L.vel[1] = MOVE.jump * 0.92; L.wallJumps = (L.wallJumps || 0) + 1; L.airT = 0;
          const right = [Math.cos(L.yaw), -Math.sin(L.yaw)]; L.wjRoll = (n[0] * right[0] + n[2] * right[1]) > 0 ? -0.09 : 0.09;
          SFX.playJump(); this.net.send('wallJump');
        }
      } }
    if (H.has('jump') && L.onGround && !frozen) {
      // saut pendant une glissade : on garde une bonne partie de l'élan
      if (L.slideT > 0) { L.slideT = 0; const hv = Math.hypot(L.vel[0], L.vel[2]), cap = MOVE.slideSpeed * MOVE.slideJumpKeep * (def.speed || 1) * (this.me.sm || 1); if (hv > cap) { L.vel[0] *= cap / hv; L.vel[2] *= cap / hv; } }
      L.vel[1] = MOVE.jump; L.onGround = false; SFX.playJump();
    }
    L.vel[1] -= MOVE.gravity * (this.opts.lowGrav ? 0.45 : 1) * dt;
    // Battle Royale (1.44) : saut en parachute au départ, on se dirige avec les touches de déplacement, accroupi pour descendre plus vite
    if (this.mode === 'br' && !L.onGround && (L.chute || (this.me?.ch && L.pos[1] > 8))) {
      if (!L.chute) { L.chute = true; SFX.playJump(); }
      L.vel[1] = Math.max(L.vel[1], -(H.has('crouch') ? BR.drop.fastFall : BR.drop.fall));
      const kk = Math.min(1, 3 * dt); L.vel[0] += (wx * BR.drop.speed - L.vel[0]) * kk; L.vel[2] += (wz * BR.drop.speed - L.vel[2]) * kk;
    }
    const prev = L.pos.slice();
    const wasGround = L.onGround, fallV = L.vel[1];
    L.onGround = collideMove(L.pos, L.vel, dt, this.boxes);
    if (L.chute && L.onGround) {
      L.chute = false; SFX.playLand(false);
      // posé sur le haut d'un mur : on redescend sur la case de sol la plus proche
      if (L.pos[1] > 3) { let b = null, bd = 1e9; for (const [i, j] of this.map.floor) { const x = (i + 0.5) * CELL, z = (j + 0.5) * CELL, d = Math.hypot(x - L.pos[0], z - L.pos[2]); if (d < bd) { bd = d; b = [x, z]; } } if (b) L.pos = [b[0], 0, b[1]]; }
    }
    if (L.onGround && !wasGround && fallV < -3) SFX.playLand(fallV < -11);
    if (ph === 'buy' && !isFfa(this.mode)) {
      const allowed = this.me.side === 'atk' ? 'T' : 'D';
      if (this.map.cellAt(L.pos[0], L.pos[2]) !== allowed) { L.pos[0] = prev[0]; L.pos[2] = prev[2]; L.vel[0] = L.vel[2] = 0; }
    }
    L.eyeH += ((this.me?.dn ? 0.45 : L.crouch ? PLAYER.eyeCrouch : PLAYER.eye) - L.eyeH) * Math.min(1, dt * 14);
    // pas
    const hs = Math.hypot(L.vel[0], L.vel[2]);
    if (L.onGround && hs > 4 && !walking && !L.crouch) {
      L.stepT -= dt;
      if (L.stepT <= 0) { SFX.playStep(null, true, this.surfaceAt(L.pos)); L.stepT = 0.36; }
    }
    // fin de rechargement : traitée AVANT le tir et la recharge automatique, sinon celle-ci voyait
    // « chargeur vide, pas de recharge en cours » et relançait une recharge qui effaçait la précédente (boucle)
    this.finishReload(now);
    // tir
    if (H.has('fire') && !this.me?.dk && !this.me?.dn && !this.me?.ib) this.tryFire(now);
    else L.triggerHeld = false;
    // rechargement automatique quand le chargeur est vide
    if (ST().autoReload && def.mag && L.mag <= 0 && L.reserve > 0 && !(L.reloadEnd > now) && now - L.lastShot > 0.12 && this.snap?.ph !== 'buy') this.reload();
    // recul : récupération
    if (now - L.lastShot > 1 / (def.rate || 5) * 1.3) {
      L.recoil *= Math.exp(-dt * 9);
      L.burst = Math.max(0, L.burst - dt * 20);
    }
    if (L.switchT > 0) L.switchT -= dt;
    // envoi des entrées (30 Hz)
    if (now - this.lastInput > 1 / 30) {
      this.lastInput = now;
      this.net.send('input', { p: L.pos.map(v => Math.round(v * 100) / 100), y: Math.round(L.yaw * 1000) / 1000, pt: Math.round((L.pitch + L.recoil) * 1000) / 1000, c: L.crouch ? 1 : 0, s: L.slot, ...(L.slideT > 0 ? { sl: 1 } : {}) });
    }
    SFX.setListener(this.eyePos(), L.yaw, L.pitch);
  }

  // glissade : élan vers l'avant dans la direction du déplacement
  startSlide(now, runSpeed) {
    const L = this.local;
    const hv = Math.hypot(L.vel[0], L.vel[2]) || 1;
    const v0 = Math.max(hv, MOVE.slideSpeed * (runSpeed / MOVE.run));
    L.vel[0] *= v0 / hv; L.vel[2] *= v0 / hv;
    L.slideT = MOVE.slideTime;
    L.slideReady = now + MOVE.slideCooldown;
    this.ads = false;
    this.toggleBuy(false);
    SFX.playSlide();
    this.net.send('slide');
  }

  // 1.60 : compile à l'avance les shaders qui n'apparaissent qu'en cours de partie (parachute, armes ramassées, grenades,
  // anneaux de rareté, impacts…). Sinon chaque premier affichage provoque un gel de 50 à 100 ms.
  warmShaders() {
    try {
      const geo = new THREE.BoxGeometry(0.05, 0.05, 0.05), tex = this.softTex || null, add = THREE.AdditiveBlending, DS = THREE.DoubleSide;
      const mats = [
        new THREE.MeshStandardMaterial({ side: DS, roughness: 0.7 }),
        new THREE.MeshStandardMaterial({ color: '#fff', emissive: '#fff', emissiveIntensity: 1.2 }),
        new THREE.MeshStandardMaterial({ color: '#fff', emissive: '#fff', emissiveIntensity: 0.35, transparent: true, opacity: 0.8 }),
        new THREE.MeshBasicMaterial({ color: '#fff' }),
        new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.5, side: DS, depthWrite: false }),
        new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.5, side: DS, depthWrite: false, blending: add }),
        new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.5, depthWrite: false, blending: add }),
      ];
      if (tex) mats.push(new THREE.MeshStandardMaterial({ map: tex }), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, blending: add }));
      const world = new THREE.Group(), vm = new THREE.Group(); world.position.set(0, -200, 0); vm.position.set(0, -200, 0);
      for (const m of mats) world.add(new THREE.Mesh(geo, m));
      if (tex) world.add(new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, blending: add })));
      const built = [];
      for (const model of new Set(Object.values(WEAPONS).map(w => w.model).filter(Boolean))) {
        const skin = profile.equipped?.[Object.keys(WEAPONS).find(k => WEAPONS[k].model === model)] || 'default';
        for (const grp of [world, vm]) { try { const w = buildWeapon(model, skin); grp.add(w); built.push(w); } catch { /* modèle inconnu */ } }
      }
      // variantes de skins : motif simple, motif lumineux, animé (les bots et les autres joueurs en ont de toutes sortes)
      const firstModel = Object.values(WEAPONS).find(w => w.model)?.model;
      const pick = f => SKINS.find(f)?.id;
      for (const sk of [pick(k => k.pattern && !k.glow), pick(k => k.pattern && k.glow), pick(k => k.glow && !k.pattern), pick(k => k.animated)].filter(Boolean))
        for (const grp of [world, vm]) { try { const w = buildWeapon(firstModel, sk); grp.add(w); built.push(w); } catch { /* */ } }
      this.scene.add(world); this.vmScene?.add(vm);
      const done = () => { this.scene.remove(world); this.vmScene?.remove(vm); geo.dispose(); for (const w of built) w.traverse(o => o.geometry?.dispose()); };
      const jobs = [this.renderer.compileAsync(this.scene, this.camera)];
      if (this.vmScene && this.vmCam) jobs.push(this.renderer.compileAsync(this.vmScene, this.vmCam));
      Promise.all(jobs).then(done, done);
    } catch (e) { console.warn('warmShaders', e); }
  }
  // 1.61 : animation d'élimination. Phase 1 (0,9 s) : la victime fait l'émote du finisher du tueur.
  // Phase 2 (0,7 s) : effet (explosion, ascension, gel, braise, bug, vortex, feu d'artifice, fantôme). Puis elle disparaît.
  stepFinisher(o, ch, st, dt) {
    const F = FINISHERS[o.fin.id]; if (!F) { o.fin = null; return; }
    const t = (o.fin.t += dt), P = st.p, col = F.color, E1 = 0.9, E2 = 0.7;
    ch.root.rotation.x = 0; ch.root.position.y = P[1];
    if (t < E1) {
      const a = Math.max(0, ANIMS.indexOf(F.emote));
      const r = animateEmote(ch, a, t); ch.root.position.y += r.y; ch.root.rotation.y += r.ry;
      if (F.fx === 'pixel' && t > 0.5) ch.root.position.x = P[0] + (Math.random() - 0.5) * 0.25;
      if (F.fx === 'freeze') ch.root.scale.setScalar(1 + 0.04 * Math.sin(t * 60) * (t / E1));
      return;
    }
    const u = Math.min(1, (t - E1) / E2), c = [P[0], P[1] + 0.9, P[2]];
    if (!o.fin.fired) {
      o.fin.fired = true; SFX.playWhoosh?.();
      const burst = (n, o2) => this.finBurst(c, n, { color: col, ...o2 });
      if (F.fx === 'shatter') { burst(46, { speed: 7, size: 0.16, grav: 12 }); SFX.playExplosion?.(c); }
      if (F.fx === 'freeze') { burst(34, { speed: 4, size: 0.22, grav: 14, colors: ['#9ae8ff', '#ffffff', '#5ac8ff'] }); SFX.playFrost?.(c); }
      if (F.fx === 'burn') burst(40, { speed: 1.4, up: 3.5, size: 0.08, grav: -1, life: 1.2, colors: ['#ff7a1f', '#ffd23f', '#ff3d1f'] });
      if (F.fx === 'pixel') burst(60, { speed: 1.2, up: 2.5, size: 0.12, grav: -2, life: 0.9, colors: ['#33f0ff', '#ff3fd8', '#ffffff'] });
      if (F.fx === 'vortex') burst(36, { speed: 3, size: 0.07, grav: 0, life: 0.7, suck: true, colors: ['#b07cff', '#ffffff', '#5a2bd8'] });
      if (F.fx === 'firework') { o.fin.fw = true; }
      if (F.fx === 'ascend') burst(28, { speed: 0.6, up: 3, size: 0.06, grav: -3, life: 1.3, colors: [col, '#ffffff'] });
      if (F.fx === 'ghost') { burst(55, { speed: 0.5, up: 2.2, size: 0.13, grav: -2.5, life: 1.8, colors: ['#ffffff', '#c8f6ff', '#9affff'] }); burst(20, { speed: 2.5, size: 0.05, grav: 0, life: 0.6, colors: ['#ffffff'] }); }
    }
    if (F.fx === 'firework' && o.fin.fw && u > 0.35) { o.fin.fw = false; const c2 = [P[0], P[1] + 3.6, P[2]]; this.finBurst(c2, 70, { speed: 8, size: 0.1, grav: 5, life: 1.1, colors: ['#ffd84a', '#ff2f6d', '#19e3c4', '#b07cff', '#ffffff'] }); SFX.playExplosion?.(c2); }
    // corps pendant l'effet
    if (F.fx === 'shatter' || F.fx === 'freeze' || F.fx === 'pixel') { ch.root.visible = false; return; }
    if (F.fx === 'burn') { ch.root.scale.set(1, Math.max(0.01, 1 - u), 1); if (u >= 1) ch.root.visible = false; return; }
    if (F.fx === 'vortex') { ch.root.scale.setScalar(Math.max(0.01, 1 - u)); ch.root.rotation.y += u * 40; ch.root.position.y = P[1] + u * 1.2; if (u >= 1) ch.root.visible = false; return; }
    if (F.fx === 'firework') { ch.root.position.y = P[1] + Math.min(1, u / 0.35) * 2.8; ch.root.rotation.y += u * 20; if (u > 0.35) ch.root.visible = false; return; }
    if (F.fx === 'ascend') { ch.root.position.y = P[1] + u * u * 4; ch.root.rotation.y += u * 12; if (o.opacity !== 1 - u) { setCharacterOpacity(ch, Math.max(0, 1 - u)); o.opacity = 1 - u; } if (u >= 1) ch.root.visible = false; return; }
    if (F.fx === 'ghost') { const k = Math.min(1, (t - E1) / 0.25); ch.root.rotation.x = -k * Math.PI / 2; ch.root.position.y = P[1] + 0.18 * k; return; }
  }
  finBurst(c, n, { color = '#fff', colors = null, speed = 4, up = 0, size = 0.1, grav = 9, life = 0.8, suck = false } = {}) {
    Game.finGeo = Game.finGeo || new THREE.BoxGeometry(1, 1, 1); Game.finMats = Game.finMats || {};
    this.finParts = this.finParts || [];
    if (this.finParts.length > 400) return;
    for (let i = 0; i < n; i++) {
      const cc = colors ? colors[i % colors.length] : color;
      const mat = Game.finMats[cc] || (Game.finMats[cc] = new THREE.MeshBasicMaterial({ color: cc, toneMapped: false, transparent: true }));
      const m = new THREE.Mesh(Game.finGeo, mat);
      const th = Math.random() * Math.PI * 2, ph = Math.acos(2 * Math.random() - 1), sp = speed * (0.4 + Math.random() * 0.8);
      const d = [Math.sin(ph) * Math.cos(th), Math.cos(ph), Math.sin(ph) * Math.sin(th)];
      const p0 = suck ? [c[0] + d[0] * 1.6, c[1] + d[1] * 1.2, c[2] + d[2] * 1.6] : [c[0] + d[0] * 0.3, c[1] + d[1] * 0.6, c[2] + d[2] * 0.3];
      m.position.set(...p0); m.scale.setScalar(size * (0.6 + Math.random() * 0.8)); m.rotation.set(Math.random() * 3, Math.random() * 3, 0);
      this.scene.add(m);
      this.finParts.push({ m, v: suck ? [-d[0] * sp, -d[1] * sp, -d[2] * sp] : [d[0] * sp, d[1] * sp + up, d[2] * sp], g: grav, t: 0, life: life * (0.7 + Math.random() * 0.6), s0: m.scale.x, c: suck ? c : null });
    }
  }
  stepFinParts(dt) {
    if (!this.finParts?.length) return;
    this.finParts = this.finParts.filter(p => {
      p.t += dt; if (p.t >= p.life) { this.scene.remove(p.m); return false; }
      p.v[1] -= p.g * dt; p.m.position.x += p.v[0] * dt; p.m.position.y += p.v[1] * dt; p.m.position.z += p.v[2] * dt;
      if (p.m.position.y < 0.03 && p.g > 0) { p.m.position.y = 0.03; p.v[1] *= -0.35; p.v[0] *= 0.7; p.v[2] *= 0.7; }
      p.m.rotation.x += dt * 6; p.m.rotation.y += dt * 4;
      p.m.scale.setScalar(p.s0 * (1 - Math.pow(p.t / p.life, 2)));
      return true;
    });
  }
  openChestMesh(c) {
    c.userData.open = true; c.userData.lid.rotation.x = -1.9; c.userData.lid.updateMatrix(); c.userData.glow.visible = false;
    c.userData.band.material = c.userData.band.material.clone(); c.userData.band.material.emissiveIntensity = 0.05;
  }
  // petite boutique du Battle Royale (1.48) : seulement du soin, payé avec l'argent des coffres et des éliminations
  toggleBrShop(v = !this.brShopOpen) {
    this.brShopOpen = v && !!this.me?.al;
    let el = $('br-shop'); if (!el) { el = document.createElement('div'); el.id = 'br-shop'; $('hud').appendChild(el); }
    el.classList.toggle('show', this.brShopOpen);
    this.renderBrShop();
  }
  renderBrShop() {
    const el = $('br-shop'); if (!el || !this.brShopOpen) return;
    const it = BR.shop.heal, money = this.me?.$ ?? 0, ok = money >= it.price && (this.me?.hp ?? 100) < 100;
    el.innerHTML = `<h4>BOUTIQUE · <span class="gold">💰 ${money}</span></h4><div class="brs-item ${ok ? '' : 'off'}"><b>1</b> ✚ +${it.hp} PV <span class="gold">${it.price}</span></div><div class="muted small">Coffre : +${BR.money.chest} · Élimination : +${BR.money.kill} · ${KB('buy')} pour fermer</div>`;
  }
  nearDispenser() {
    if (this.mode !== 'br' || !this.dispMeshes?.length || !this.me?.al) return -1;
    let best = -1, bd = BR.chestRange;
    this.dispMeshes.forEach((d, i) => { const dd = Math.hypot(d.position.x - this.local.pos[0], d.position.z - this.local.pos[2]); if (dd < bd) { bd = dd; best = i; } });
    return best;
  }
  nearChest() {
    if (this.mode !== 'br' || !this.chestMeshes?.length || !this.me?.al) return -1;
    let best = -1, bd = BR.chestRange;
    this.chestMeshes.forEach((c, i) => { if (c.userData.open) return; const d = Math.hypot(c.position.x - this.local.pos[0], c.position.z - this.local.pos[2]); if (d < bd) { bd = d; best = i; } });
    return best;
  }

  // normale du mur touché (le joueur est en l'air, à moins de 0,25 m d'une paroi), ou null
  wallNormal(pos) {
    const hw = PLAYER.hw + 0.25;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const pr = [pos[0] + dx * 0.25, pos[1] + 0.3, pos[2] + dz * 0.25];
      for (const b of this.boxes) if (overlaps(pr, PLAYER.hw, PLAYER.h - 0.6, b) && b.max[1] > pos[1] + 0.8) return [-dx, 0, -dz];
    }
    return null;
  }

  interpState(o, renderT) {
    const b = o.buf;
    if (!b.length) return null;
    if (renderT <= b[0].t) return b[0];
    for (let i = b.length - 1; i >= 0; i--) {
      if (b[i].t <= renderT) {
        const a = b[i], c = b[i + 1];
        if (!c) { // 1.69 : message en retard : on prolonge le mouvement (100 ms au plus) au lieu de figer puis faire sauter le joueur
          const z = b[i - 1];
          if (!z || a.au || z.au || !a.al || renderT - a.t > 100 || a.t - z.t < 10 || a.t - z.t > 200) return a;
          const k = (renderT - a.t) / (a.t - z.t);
          return { ...a, p: [a.p[0] + (a.p[0] - z.p[0]) * k, a.p[1] + Math.max(0, (a.p[1] - z.p[1]) * k), a.p[2] + (a.p[2] - z.p[2]) * k] };
        }
        if (a.au || c.au || !Number.isFinite(a.y) || !Number.isFinite(c.y)) return renderT - a.t < c.t - renderT ? a : c;
        const k = (renderT - a.t) / Math.max(1, c.t - a.t);
        return {
          ...c, p: [a.p[0] + (c.p[0] - a.p[0]) * k, a.p[1] + (c.p[1] - a.p[1]) * k, a.p[2] + (c.p[2] - a.p[2]) * k],
          y: lerpAngle(a.y, c.y, k), pt: a.pt + (c.pt - a.pt) * k,
        };
      }
    }
    return b[b.length - 1];
  }

  updateOthers(dt, now) {
    const renderT = performance.now() + (this.offset || 0) - INTERP_DELAY;
    const tnow = performance.now() / 1000;
    if (tnow - this.lastVis > 0.1) { this.lastVis = tnow; this.computeVisibility(); }
    for (const o of this.others.values()) {
      const st = this.interpState(o, renderT);
      o.cur = st;
      const ch = o.ch;
      if (!st) { ch.root.visible = false; continue; }
      this.updateAllyTag(o, st);
      if (st.au) { // seulement entendu : pas de modèle affiché, mais les pas restent audibles
        ch.root.visible = false;
        const sp = o.lastPos ? Math.hypot(st.p[0] - o.lastPos[0], st.p[2] - o.lastPos[2]) / Math.max(dt, 1e-3) : 0;
        o.lastPos = st.p.slice(); o.speedS = (o.speedS || 0) * 0.85 + sp * 0.15;
        if (o.speedS > 4.3) { o.stepT -= dt; if (o.stepT <= 0) { SFX.playStep(st.p, false, this.surfaceAt(st.p)); o.stepT = 0.36; if (this.isEnemyId(o.id)) this.caption('Pas ennemis', st.p, 'step', 22); } }
        continue;
      }
      // 1.35 : garde-fou : une valeur invalide (NaN) ne doit jamais rendre un joueur invisible
      if (!st.p || !st.p.every(Number.isFinite)) { ch.root.visible = false; continue; }
      if (!Number.isFinite(st.y)) st.y = Number.isFinite(o.bodyYaw) ? o.bodyYaw : 0;
      if (!Number.isFinite(st.pt)) st.pt = 0;
      if (!Number.isFinite(o.bodyYaw)) o.bodyYaw = null;
      ch.root.visible = true;
      this.setOtherWeapon(o, st.w);
      if (this.mode === 'br') {
        const flying = st.p[1] > 3 && st.al;
        if (flying && !o.chute) { // 1.87 : voile du casier, avec un liseré aux couleurs de l'équipe
          const g = buildChute(this.roster.get(o.id)?.skins?.chute || 'p_equipe', this.isEnemyId(o.id) ? ST().enemyColor : ALLY);
          ch.root.add(g); o.chute = g;
        }
        if (o.chute) o.chute.visible = flying; o.flying = flying;
      }
      ch.root.position.set(st.p[0], st.p[1], st.p[2]);
      // 1.30 : la tête et le buste tournent d'abord vers le regard, le bas du corps rattrape (plus vite en marchant)
      if (ST().dynMove !== 'off') {
        if (o.bodyYaw == null) o.bodyYaw = st.y;
        let df = Math.atan2(Math.sin(st.y - o.bodyYaw), Math.cos(st.y - o.bodyYaw));
        const moving = (o.speedS || 0) > 0.8;
        o.bodyYaw += df * Math.min(1, dt * (moving ? 12 : 2.5));
        if (Math.abs(df) > 1.0) o.bodyYaw = st.y - Math.sign(df) * 1.0; // pas plus de 57° de torsion
        df = Math.atan2(Math.sin(st.y - o.bodyYaw), Math.cos(st.y - o.bodyYaw));
        ch.root.rotation.y = o.bodyYaw;
        ch.upper.rotation.y = df * 0.7;
        ch.head.rotation.y = df * 0.3;
      } else { ch.root.rotation.y = st.y; ch.upper.rotation.y = 0; ch.head.rotation.y = 0; }
      const slid = st.sd && st.al ? 1 : 0;
      if (slid && !o.slid) { SFX.playSlide(st.p); if (this.isEnemyId(o.id)) this.caption('Glissade ennemie', st.p, 'slide', 30); }
      o.slid = slid;
      // 1.90 : pose complète (jambes, buste, prise d'arme à deux mains) calculée par agents3d.js
      if (st.al && !o.emote) {
        const lp = o.lastPos || st.p, idt = 1 / Math.max(dt, 1e-3), vx = (st.p[0] - lp[0]) * idt, vz = (st.p[2] - lp[2]) * idt, vy = (st.p[1] - lp[1]) * idt, ry = ch.root.rotation.y, c = Math.cos(ry), sn = Math.sin(ry), sp = Math.hypot(vx, vz);
        if (sp > 0.6) { const q = Math.min(1, dt * 10); o.dirX = (o.dirX || 0) + ((vx * c - vz * sn) / sp - (o.dirX || 0)) * q; o.dirZ = (o.dirZ ?? 1) + ((-vx * sn - vz * c) / sp - (o.dirZ ?? 1)) * q; }
        o.vyS = (o.vyS || 0) * 0.7 + vy * 0.3;
        poseAgent(ch, { dt, t: tnow + (o.id % 7 || 0), pitch: st.pt, twist: ch.upper.rotation.y, head: ch.head.rotation.y, speed: o.speedS || 0, mx: o.dirX || 0, mz: o.dirZ ?? 1, crouch: st.c, slide: slid, air: Math.abs(o.vyS) > 1.6 && !slid, fire: o.fireT > 0 });
        if (o.flying) poseChute(ch, tnow);
      }
      // émote animée (1.45) : s'arrête dès que le joueur bouge ou tire
      if (o.emote) {
        const tn = performance.now() / 1000;
        if (tn > o.emote.until || (o.speedS || 0) > 0.8 || o.fireT > 0 || !st.al) o.emote = null;
        else { const r = animateEmote(ch, o.emote.a, tn - o.emote.t0); ch.root.position.y += r.y; ch.root.rotation.y += r.ry; o.emoting = true; }
      }
      if (!o.emote && o.emoting) { o.emoting = false; ch.root.rotation.z = 0; }
      // blagues visibles par tous : grosse tête (ou événement serveur), minuscule, danse
      { const hs = this.bigHeadEvent || this.fxOn(o.id, 'bighead') ? 2.3 : 1; ch.head.scale.setScalar(ch.head.scale.x + (hs - ch.head.scale.x) * Math.min(1, dt * 8));
        const rs = this.fxOn(o.id, 'tiny') ? 0.45 : this.fxOn(o.id, 'giant') ? 1.9 : 1;
        if (this.fxOn(o.id, 'spinner')) ch.root.rotation.y = st.y + performance.now() / 1000 * 14; ch.root.scale.setScalar(ch.root.scale.x + (rs - ch.root.scale.x) * Math.min(1, dt * 8));
        ch.flatK = (ch.flatK ?? 1) + ((this.fxOn(o.id, 'flat') ? 0.25 : 1) - (ch.flatK ?? 1)) * Math.min(1, dt * 8); if (ch.flatK < 0.995) { ch.root.scale.y *= ch.flatK; ch.root.scale.x *= 1 + (1 - ch.flatK) * 0.6; ch.root.scale.z = ch.root.scale.x; }
        if (this.fxOn(o.id, 'bouncy')) ch.root.position.y += Math.abs(Math.sin(performance.now() / 1000 * 7)) * 0.55;
        if (this.fxOn(o.id, 'dance')) { const tn = performance.now() / 1000; ch.root.rotation.y = st.y + tn * 5; ch.arms[0].rotation.x = 2.9 + Math.sin(tn * 9) * 0.4; ch.arms[1].rotation.x = 2.9 - Math.sin(tn * 9) * 0.4; ch.root.position.y += Math.abs(Math.sin(tn * 9)) * 0.12; } }
      if (o.fireT > 0) o.fireT -= dt;
      // marche
      let speed = 0;
      if (o.lastPos) speed = Math.hypot(st.p[0] - o.lastPos[0], st.p[2] - o.lastPos[2]) / Math.max(dt, 1e-3);
      o.lastPos = st.p.slice();
      o.speedS = (o.speedS || 0) * 0.85 + speed * 0.15;
      if (st.al && !slid && o.speedS > 4.3 && Math.abs(st.p[1] - (o.prevY ?? st.p[1])) < 0.02) {
        o.stepT -= dt;
        if (o.stepT <= 0) { SFX.playStep(st.p, false, this.surfaceAt(st.p)); o.stepT = 0.36; if (this.isEnemyId(o.id)) this.caption('Pas ennemis', st.p, 'step', 22); }
      }
      o.prevY = st.p[1];
      // mort
      if (!st.al) {
        if (!o.deadT) o.deadT = 0.001;
        o.deadT += dt;
        poseDead(ch, o.deadT / 0.45);
        if (o.fin) o.finOn = true;
        else {
          const k = Math.min(1, o.deadT / 0.45), q = k * k * (1.6 - 0.6 * k); ch.root.rotation.x = q * Math.PI / 2; // tombe à la renverse
          ch.root.position.y = st.p[1] + 0.13 * q;
        }
        ch.xray.visible = false;
      } else {
        if (o.finOn) { o.finOn = false; ch.root.scale.setScalar(1); o.opacity = null; } o.fin = null;
        ch.root.rotation.x = 0;
        const enemy = this.isEnemyId(o.id);
        ch.xray.visible = !!((enemy && st.rv) || (this.spec?.xray && enemy));
      }
      if (st.dn && st.al) { ch.root.rotation.x = -1.35; ch.root.position.y = st.p[1] + 0.28; } // à terre (duos, escouades)
      // invisibilité
      const enemy = this.isEnemyId(o.id);
      const op = st.iv && st.al ? (enemy ? 0.05 : 0.35) : st.sp && st.al ? (Math.sin(now * 14) > 0 ? 0.35 : 0.75) : 1;
      if (!o.finOn && op !== o.opacity) { setCharacterOpacity(ch, op); o.opacity = op; }
      // spectateur : cacher la cible suivie
      if (this.specTarget === o.id && !this.me?.al) ch.root.visible = false;
      if (o.finOn && o.fin) this.stepFinisher(o, ch, st, dt);
    }
  }

  computeVisibility() {
    this.visibleEnemies.clear();
    if (!this.me) return;
    const eye = this.me.al ? this.eyePos() : null;
    for (const o of this.others.values()) {
      const st = o.cur;
      if (!st || !st.al || !this.isEnemyId(o.id)) continue;
      if (st.rv) { this.visibleEnemies.add(o.id); continue; }
      if (!eye || st.iv) continue;
      const tp = [st.p[0], st.p[1] + 1.3, st.p[2]];
      const to = [tp[0] - eye[0], tp[1] - eye[1], tp[2] - eye[2]];
      const dist = Math.hypot(...to);
      const d = norm(to);
      const look = dirFromAngles(this.local.yaw, 0);
      if (d[0] * look[0] + d[2] * look[2] < 0.2 && dist > 4) continue;
      if (raycastBoxes(eye, d, dist, this.boxes).t < dist - 0.3) continue;
      let blocked = false;
      for (const g of this.smokeMeshes.values()) if (raySphere(eye, d, g.userData.p, g.userData.r * 0.9) < dist) { blocked = true; break; }
      if (!blocked) this.visibleEnemies.add(o.id);
    }
  }

  updateEffects(dt, now) {
    this.stepFinParts(dt);
    for (const t of this.tracers) { t.t -= dt; t.mesh.material.opacity = Math.max(0, t.t / 0.07); }
    this.tracers = this.tracers.filter(t => { if (t.t <= 0) { this.scene.remove(t.mesh); return false; } return true; });
    for (const p of this.particles) { p.t -= dt; const k = p.t / p.life; p.sp.material.opacity = k; p.sp.scale.setScalar(p.size * (1.5 - k * 0.5)); }
    this.particles = this.particles.filter(p => { if (p.t <= 0) { this.scene.remove(p.sp); return false; } return true; });
    if (this.flashT > 0) { this.flashT -= dt; if (this.flashT <= 0) { this.vmFlash.visible = false; } }
    this.muzzleLight.intensity *= Math.exp(-dt * 40);
    for (const m of this.wallMeshes.values()) m.scale.y = Math.min(1, m.scale.y + dt * 4);
    for (const g of this.smokeMeshes.values()) {
      const age = now - g.userData.born;
      g.scale.setScalar(Math.min(1, 0.2 + age * 1.6));
      const fade = g.userData.remain < 1.2 ? g.userData.remain / 1.2 : 1;
      g.userData.mat.opacity = 0.72 * Math.min(1, age * 2) * fade;
      g.rotation.y += dt * 0.05;
    }
    for (const g of this.fireMeshes.values()) {
      for (const sp of g.userData.flames) {
        const kd = g.userData.kind;
        sp.userData.ph = (sp.userData.ph + dt * (kd === 'shock' ? 2.5 : kd === 'frost' ? 0.5 : 1.2)) % 1;
        const ph = sp.userData.ph;
        sp.position.y = kd === 'frost' ? (1 - ph) * 2.4 : ph * (kd === 'shock' ? 0.8 : 1.6); // le givre tombe
        const sc = kd === 'frost' ? 0.35 + (1 - ph) * 0.25 : (1 - ph) * (kd === 'shock' ? 0.6 : 1.1) + 0.2;
        sp.scale.setScalar(sc);
        sp.material.opacity = (1 - ph) * 0.8;
      }
      g.userData.disc.material.opacity = 0.25 + Math.sin(now * 12) * 0.06;
    }
    for (const g of this.dropMeshes.values()) { g.userData.wm.rotation.y += dt * 1.2; g.userData.ring.material.opacity = 0.35 + Math.sin(now * 4) * 0.2; }
    this.fx?.update(dt, now);
    this.decor?.update(now, this);
    this.ground?.update(now);
    this.evDeco?.update(dt, this.camera.position);
    for (const m of this.projMeshes.values()) {
      const tg = m.userData.target;
      if (!m.userData.knife && this.fx && (m.userData.trailT = (m.userData.trailT || 0) - dt) <= 0) { m.userData.trailT = 0.04; const lp = m.userData.lastTrail; if (!lp || m.position.distanceTo(lp) > 0.08) { this.fx.trail(m.position.toArray(), '#ffd9a0'); m.userData.lastTrail = m.position.clone(); } }
      if (tg) m.position.lerp(new THREE.Vector3(...tg), Math.min(1, dt * 15));
      if (m.userData.knife) {
        const pv = m.userData.pivot;
        if (!m.userData.stopped) pv.rotation.x += dt * 24; // tourne bout par-dessus bout, dans l'axe du lancer
        else if (!m.userData.landed) {
          m.userData.landed = true;
          pv.rotation.x = 0; // pointe vers l'avant : planté dans le mur ou posé
          if (m.position.y < 0.6) { m.rotation.set(0, m.rotation.y, 0); pv.rotation.x = Math.PI / 2; } // au sol : à plat
        }
        if (m.userData.stopped) { m.userData.ring.material.opacity = 0.35 + Math.sin(now * 5) * 0.2; }
      }
    }
    if (this.coreMesh.visible) {
      this.coreOct.rotation.y += dt * 2;
      const planted = this.snap?.core.s === 'planted';
      const pulse = planted ? (Math.sin(now * (this.snap.core.f < 10 ? 18 : 8)) * 0.5 + 0.5) : 0.5;
      this.coreOct.material.emissiveIntensity = 0.8 + pulse * 2;
      this.coreRing.scale.setScalar(1 + pulse * 0.3);
      if (planted) {
        const f = this.snap.core.f;
        const iv = f > 20 ? 1 : f > 10 ? 0.5 : f > 5 ? 0.25 : 0.12;
        this.coreBeepT -= dt;
        if (this.coreBeepT <= 0) { this.coreBeepT = iv; SFX.playBeep(f < 10 ? 1.3 : 1); if (f < 10) this.caption('Bips rapides du noyau', null, 'beep', 0, 4); }
      }
    }
  }

  updateCamera(dt, now) {
    if (this.busMesh && this.busPosS && !this.me?.ib && this.busMesh.visible) { const k = Math.min(1, dt * 6); for (let i = 0; i < 3; i++) this.busPosS[i] += (this.busTarget[i] - this.busPosS[i]) * k; this.busMesh.position.set(...this.busPosS); }
    document.body.classList.toggle('emoting', !!((this.selfEmote || this.me?.ib) && this.me?.al));
    const L = this.local;
    const cam = this.camera;
    let shake = 0;
    if (this.shake > 0) { this.shake -= dt; shake = ST().reduceMotion ? 0 : this.shake * 0.08 * (ST().shakeAmount ?? 1); }
    // mise en joue au viseur (≈ 0,15 s) : zoom progressif, réticule normal masqué ; retombe à 0 à la mort
    // mise en joue (1.25) : durée propre à chaque arme (WEAPONS[…].aim) ; on baisse l'arme un peu plus vite qu'on ne vise
    const aimDef = WEAPONS[this.curWeaponId()] || {};
    const aimOn = this.ads && this.me?.al && !this.spec;
    this.adsK = aimOn ? Math.min(1, this.adsK + dt / (aimDef.aim || 0.15)) : Math.max(0, this.adsK - dt / ((aimDef.aim || 0.15) * 0.6));
    if (this.adsK < 0.002) this.adsK = 0;
    // lunette : le zoom et la précision arrivent progressivement (tirer trop tôt est moins précis)
    const scTarget = this.scoped && this.me?.al ? 1 : 0;
    const prevSc = this.scopeK || 0;
    this.scopeK = scTarget ? Math.min(1, prevSc + dt / (aimDef.aim || 0.3)) : 0;
    if (Math.abs(this.scopeK - prevSc) > 0.001) { this.updateFov(); const so = $('scope-overlay'); if (so) so.style.opacity = String(0.35 + 0.65 * this.scopeK); }
    if (Math.abs(this.adsK - (this.adsFovK || 0)) > 0.002 || (this.adsK === 0 && this.adsFovK)) { this.adsFovK = this.adsK; this.updateFov(); }
    $('crosshair').classList.toggle('ads', this.adsK > 0.6);
    // blagues : arc-en-ciel, écran pixelisé, pastille
    { const cv = this.renderer.domElement; const tn = performance.now() / 1000;
      { const f = [this.trollOn('rainbow') ? `hue-rotate(${(tn * 200) % 360}deg) saturate(1.8)` : '', this.trollOn('grayscale') ? 'grayscale(1)' : '', this.trollOn('blur') ? 'blur(4px)' : '', this.trollOn('sepia') ? 'sepia(1) contrast(1.15) brightness(.95)' : '', this.trollOn('negative') ? 'invert(1) hue-rotate(180deg)' : ''].filter(Boolean).join(' ');
        if (cv.style.filter !== f) cv.style.filter = f;
        const tr = [this.trollOn('mirror') ? 'scaleX(-1)' : '', this.trollOn('shake') ? `translate(${(Math.random() - 0.5) * 14}px, ${(Math.random() - 0.5) * 14}px)` : ''].filter(Boolean).join(' ');
        if (cv.style.transform !== tr) cv.style.transform = tr;
        const fv = this.trollOn('fisheye') ? 1.8 : this.trollOn('tunnel') ? 0.45 : this.trollOn('zoomwave') ? 1 + Math.sin(tn * 2.2) * 0.35 : 1; if (fv !== (this.trollFov || 1)) { this.trollFov = fv; this.updateFov(); }
        { const hw = this.trollOn('hudwobble'); if (hw !== !!this.hudWob) { this.hudWob = hw; $('hud')?.classList.toggle('troll-wobble', hw); } }
        { const sn = this.trollOn('snowstorm'), el = document.getElementById('troll-snow'); if (sn && !el) { const d = document.createElement('div'); d.id = 'troll-snow'; d.className = 'troll-snow'; d.innerHTML = Array.from({ length: 90 }, () => `<i style="left:${Math.random() * 100}%;width:${(3 + Math.random() * 6).toFixed(1)}px;animation-duration:${(2.5 + Math.random() * 3).toFixed(2)}s;animation-delay:-${(Math.random() * 5).toFixed(2)}s"></i>`).join(''); document.body.appendChild(d); } else if (!sn && el) el.remove(); }
        if (this.trollOn('emojis') && tn - (this.emojiT || 0) > 1.2) { this.emojiT = tn; this.domConfetti(true); } }
      const px = this.trollOn('pixel'); if (px !== !!this.pixelOn) { this.pixelOn = px; cv.style.imageRendering = px ? 'pixelated' : ''; this.onResize(); }
      this.updateTrollBadge(); }
    if (this.spec) {
      const e = this.eyePos();
      if (this.spec.third) {
        const back = 3.2, cp = Math.cos(L.pitch);
        cam.position.set(e[0] + Math.sin(L.yaw) * cp * back, e[1] + 0.6 - Math.sin(L.pitch) * back * 0.5, e[2] + Math.cos(L.yaw) * cp * back);
      } else cam.position.set(e[0], e[1], e[2]);
      // le joueur observé glisse : même inclinaison de caméra que lui
      L.slideRoll = (L.slideRoll || 0) + ((L.specSlide && !this.spec.third && !ST().reduceMotion ? 0.075 : 0) - (L.slideRoll || 0)) * Math.min(1, dt * 10);
      cam.rotation.set(L.pitch, L.yaw, L.slideRoll);
      $('death-info').innerHTML = this.me && !this.me.al ? `${esc(this.nameOf(this.myId))} est mort${this.me.rs ? ` · réapparition dans ${Math.ceil(this.me.rs)} s` : ''}` : '';
    } else if (this.me?.ib && this.busMesh && this.busPosS) {
      const k = Math.min(1, dt * 6); for (let i = 0; i < 3; i++) this.busPosS[i] += (this.busTarget[i] - this.busPosS[i]) * k;
      this.busMesh.position.set(...this.busPosS);
      const d = 26, b = this.busPosS;
      cam.position.set(b[0] + Math.sin(L.yaw) * d * Math.cos(L.pitch * 0.6), b[1] + 7 - L.pitch * 10, b[2] + Math.cos(L.yaw) * d * Math.cos(L.pitch * 0.6));
      cam.lookAt(b[0], b[1] + 1, b[2]);
      this.specTarget = null;
    } else if (this.selfEmote && this.me?.al) {
      const E = this.selfEmote, tn = performance.now() / 1000, H = this.held;
      if (!this.selfCh) { const r = this.roster.get(this.myId); this.selfCh = buildCharacter(r?.agent || 'ignis', ALLY, r?.of, r?.skins?.hat || null, r?.skins?.back || null); this.scene.add(this.selfCh.root); }
      const ch = this.selfCh; ch.root.visible = true;
      ch.root.position.set(L.pos[0], L.pos[1], L.pos[2]); ch.root.rotation.set(0, L.yaw, 0);
      const r = animateEmote(ch, E.a, tn - E.t0); ch.root.position.y += r.y; ch.root.rotation.y += r.ry;
      // caméra derrière et au-dessus, on peut tourner autour avec la souris
      const d = 3.4, cy = L.pos[1] + 1.9, px = L.pos[0] + Math.sin(L.yaw) * d * Math.cos(L.pitch * 0.5), pz = L.pos[2] + Math.cos(L.yaw) * d * Math.cos(L.pitch * 0.5);
      const hit = raycastBoxes([L.pos[0], cy, L.pos[2]], norm([px - L.pos[0], 0, pz - L.pos[2]]), d, this.boxes).t;
      const k = Math.min(1, (hit - 0.3) / d);
      cam.position.set(L.pos[0] + (px - L.pos[0]) * k, cy - L.pitch * 1.2, L.pos[2] + (pz - L.pos[2]) * k);
      cam.lookAt(L.pos[0], L.pos[1] + 1.2, L.pos[2]);
      if (tn > E.until || ['forward', 'back', 'left', 'right', 'jump', 'fire', 'crouch'].some(a => H.has(a)) || Math.hypot(L.vel[0], L.vel[2]) > 0.8) { this.selfEmote = null; this.net.send('emoteStop'); }
      this.specTarget = null;
    } else if (this.me?.al || !this.me) {
      if (this.selfCh) this.selfCh.root.visible = false;
      const e = this.eyePos();
      cam.position.set(e[0], e[1], e[2]);
      if (this.mode === 'br') this.updateSelfChute(L);
      const sliding = L.slideT > 0 && !ST().reduceMotion && ST().slideTilt !== false;
      L.slideRoll = (L.slideRoll || 0) + ((sliding ? 0.075 : 0) - (L.slideRoll || 0)) * Math.min(1, dt * 10);
      const kick = sliding && !this.scoped ? 1.07 : 1;
      if (Math.abs((this.fovKick || 1) - kick) > 0.002) { this.fovKick = (this.fovKick || 1) + (kick - (this.fovKick || 1)) * Math.min(1, dt * 8); this.updateFov(); }
      const tn = performance.now() / 1000;
      this.updateDynMove(dt);
      L.wjRoll = (L.wjRoll || 0) * Math.exp(-dt * 6);
      let roll = L.slideRoll + this.dyn.camRoll + L.wjRoll, tp = 0;
      if (this.trollOn('upside')) roll += Math.PI;
      if (this.trollOn('spin')) roll += (tn * 2.4) % (Math.PI * 2);
      if (this.trollOn('drunk')) { roll += Math.sin(tn * 1.3) * 0.22; tp = Math.sin(tn * 0.9) * 0.06; }
      if (this.trollOn('tilt')) roll += 0.42;
      cam.rotation.set(L.pitch + L.recoil + tp + (Math.random() - 0.5) * shake, L.yaw + (Math.random() - 0.5) * shake, roll);
      if (this.specTarget || this.vmKey?.endsWith('spec')) { this.vmKey = null; this.lastSpecObj = null; this.specIdx = 0; this.specSent = undefined; }
      this.specTarget = null;
      if (this.me?.al) { const sl = $('spec-loadout'); if (sl && sl.style.display !== 'none') sl.style.display = 'none'; if ($('death-info').innerHTML) $('death-info').innerHTML = ''; }
    } else {
      // mode spectateur (1.43) : coéquipiers en vie d'abord ; s'il n'en reste aucun (ou en chacun pour soi), tous les joueurs en vie,
      // en commençant par celui qui t'a éliminé. Clic gauche : suivant, clic droit : précédent.
      let target = null;
      const me = this.roster.get(this.myId);
      const alive = [...this.others.values()].filter(o => o.cur?.al && !o.cur.au && o.cur.p);
      const allies = isFfa(this.mode) ? [] : alive.filter(o => this.roster.get(o.id)?.team === me?.team);
      let pool = allies;
      if (!pool.length) {
        // tous les joueurs encore en vie (même ceux que la cible actuelle ne voit pas) : le serveur bascule la vue dès qu'on en choisit un
        const ids = (this.snap?.players || []).filter(p => p.i !== this.myId && p.al && (!isLastStand(this.mode) || (p.lv ?? 1) > 0)).map(p => p.i)
          .sort((a, b) => (b === this.killedBy) - (a === this.killedBy) || String(a).localeCompare(String(b)));
        pool = ids.map(id => this.others.get(id)).filter(Boolean);
      }
      if (pool.length) target = pool[((this.specIdx % pool.length) + pool.length) % pool.length];
      // cible pas encore visible (le serveur n'a pas encore basculé) : on garde la vue précédente un instant
      if (target && !(target.cur?.al && target.cur.p && !target.cur.au)) { this.specPendingT ||= performance.now(); if (performance.now() - this.specPendingT > 1500) this.specIdx++; target = this.lastSpecObj && this.lastSpecObj.cur?.al ? this.lastSpecObj : null; if (target) target.pendingNext = true; } else { this.specPendingT = 0; }
      if (target) this.lastSpecObj = target;
      const wantId = (pool.length ? pool[((this.specIdx % pool.length) + pool.length) % pool.length]?.id : null) || null;
      if (wantId !== this.specSent && (!this.specSentT || performance.now() - this.specSentT > 250)) { this.specSent = wantId; this.specSentT = performance.now(); this.specWant = wantId; this.net.send('spec', { id: wantId }); }
      if (target) {
        const st = target.cur;
        // 1.56 : on voit l'arme du joueur suivi, en main, avec son skin
        const tw = st.w || 'knife', tskin = this.roster.get(target.id)?.skins?.[tw] || 'default';
        if (this.vmKey !== tw + tskin + target.id + 'spec') { this.vmKey = null; this.setViewmodel(tw, tskin, target.id); this.vmKey = tw + tskin + target.id + 'spec'; this.vmWeaponId = tw; }
        cam.position.set(st.p[0], st.p[1] + (st.c ? PLAYER.eyeCrouch : PLAYER.eye), st.p[2]);
        cam.rotation.set(st.pt, st.y, 0);
        this.specTarget = target.id;
        const tp = this.snap?.players.find(p => p.i === target.id);
        const info = tp && tp.hp !== undefined ? ` · <span class="spec-hp">✚ ${tp.hp}</span>${tp.ar ? ` <span class="muted">⛉ ${tp.ar}</span>` : ''} · ${esc(WEAPONS[tp.w]?.name || '')}${tp.$ !== undefined ? ` · <span class="gold">${tp.$}</span>` : ''}` : '';
        const isAlly = allies.includes(target), left = isLastStand(this.mode) ? (this.snap?.alive ?? this.snap?.players.filter(p => p.al && (p.lv ?? 1) > 0).length ?? 0) : 0;
        const respawn = isFfa(this.mode) && !isLastStand(this.mode) && this.me?.rs ? ` · RÉAPPARITION DANS ${Math.ceil(this.me.rs)} s` : '';
        { let sb = $('spec-loadout'); if (!sb) { sb = document.createElement('div'); sb.id = 'spec-loadout'; $('hud').appendChild(sb); }
          const sp = this.snap?.players.find(p => p.i === target.id);
          sb.innerHTML = sp ? `<div class="sl-hp"><b>✚ ${sp.hp ?? '?'}</b>${sp.ar ? ` <span>⛉ ${sp.ar}</span>` : ''}</div><div class="sl-w">${esc(WEAPONS[sp.w]?.name || '')}</div>${sp.pw && sp.pw !== sp.w ? `<div class="sl-w2">+ ${esc(WEAPONS[sp.pw]?.name || '')}</div>` : ''}` : '';
          sb.style.display = sp ? '' : 'none'; }
        $('death-info').innerHTML = `SPECTATEUR : <b style="color:${isAlly ? ALLY : ST().enemyColor}">${esc(this.nameOf(target.id))}</b>${target.id === this.killedBy ? ' <span class="muted">(t\'a éliminé)</span>' : ''}${info}${left ? ` · ${left} EN VIE` : ''}${respawn} <span class="muted">(clic gauche / droit : changer)</span>`;
      } else {
        this.specTarget = null; if ($('spec-loadout')) $('spec-loadout').style.display = 'none';
        const e = this.eyePos();
        cam.position.set(e[0], e[1] + 1.5, e[2]);
        cam.rotation.set(L.pitch, L.yaw, 0);
        if (isFfa(this.mode) && this.me) $('death-info').innerHTML = (this.killedBy && this.killedBy !== this.myId ? `ÉLIMINÉ PAR <b>${esc(this.nameOf(this.killedBy))}</b> · ` : '') + `RÉAPPARITION DANS ${Math.ceil(this.me.rs)} s`;
      }
    }
    // modèle d'arme
    const hs = Math.hypot(L.vel[0], L.vel[2]);
    if (L.onGround && hs > 0.5) this.vmBob += dt * hs * 1.5;
    const bobA = ST().bob && !ST().reduceMotion ? Math.min(1, hs / 6) * (L.onGround ? 1 : 0.3) : 0;
    this.vmSwayX *= Math.exp(-dt * 10); this.vmSwayY *= Math.exp(-dt * 10);
    this.vmKick *= Math.exp(-dt * 14);
    const base = this.vmBase || VM_OFFSET.rifle;
    const reloadK = L.reloadEnd > now ? Math.sin(Math.max(0, Math.min(1, 1 - (L.reloadEnd - now) / (L.reloadDur || WEAPONS[this.curWeaponId()].reload || 1))) * Math.PI) : 0;
    const sw = Math.max(0, L.switchT) / 0.35;
    const melee = WEAPONS[this.curWeaponId()].type === 'melee';
    // viseur : l'arme glisse au centre, la fenêtre du viseur devant l'œil (balancement réduit)
    const ak = this.vmSight ? (this.adsK || 0) : 0, hipK = 1 - ak * 0.85;
    const hip = [base[0] * (ST().leftHand ? -1 : 1), base[1], base[2]];
    const aim = this.vmSight ? [0, -this.vmSight.y, -(this.vmSight.dist || 0.25) - this.vmSight.z] : hip;
    this.vm.position.set(
      hip[0] + (aim[0] - hip[0]) * ak + (Math.cos(this.vmBob) * 0.012 * bobA - this.vmSwayX) * hipK,
      hip[1] + (aim[1] - hip[1]) * ak + (Math.abs(Math.sin(this.vmBob)) * 0.014 * bobA + this.vmSwayY) * hipK - reloadK * 0.12 - sw * 0.25 - (L.crouch ? 0.01 : 0) * hipK - (L.slideRoll || 0) * 0.5,
      hip[2] + (aim[2] - hip[2]) * ak + this.vmKick * (melee ? -0.15 : 0.06));
    let insp = 0;
    if (this.inspectT > 0) { this.inspectT -= dt; if (this.local.lastShot > now - 0.2 || L.reloadEnd > now) this.inspectT = 0; insp = Math.sin(Math.min(1, (1.8 - this.inspectT) / 1.8) * Math.PI); }
    this.vm.visible = !(melee && this.me?.ko);
    // couteaux (1.49) : karambit qui tourne autour du doigt, papillon qui s'ouvre, les autres font un lancer-rattraper
    if (this.vmKnife) {
      const u = this.vmKnife.userData, pk = this.inspectT > 0 ? Math.min(1, (1.8 - this.inspectT) / 1.8) : 0, e = pk ? Math.sin(pk * Math.PI) : 0;
      if (u.spin) u.spin.rotation.x = pk ? -pk * Math.PI * 6 : 0;
      const b0 = u.baseRot || { x: 0, z: 0 };
      if (u.h1) { const o = pk ? Math.abs(Math.sin(pk * Math.PI * 4)) * Math.PI : 0; u.h1.rotation.z = -o * 0.0; u.h1.rotation.x = o; u.h2.rotation.x = -o; this.vmKnife.rotation.z = b0.z + (pk ? pk * Math.PI * 4 : 0); }
      if (!u.spin && !u.h1) { this.vmKnife.rotation.x = b0.x + (pk ? -pk * Math.PI * 2 : 0); this.vmKnife.position.y = e * 0.08; }
      if (pk) insp *= 0.35; // le geste du couteau remplace l'inspection classique
    }
    if (this.knifeChargeT0) {
      if (!this.me?.al || this.curWeaponId() !== 'knife') this.cancelKnifeCharge();
      else { const pw = this.knifeChargePower(), kc = $('knife-charge'); kc.querySelector('i').style.width = Math.round(pw * 100) + '%'; kc.classList.toggle('full', pw >= 1); this.vm.position.z += pw * 0.12; this.vm.rotation.x -= pw * 0.5; }
    }
    this.updateDmgNums(dt); // couteau lancé : la main est vide
    this.vm.rotation.set(this.vmKick * (melee ? -0.6 : 0.12) - reloadK * 0.6 + sw * 0.6 + insp * 0.35, this.vmSwayX * 2 + (melee ? this.vmKick * 0.8 : 0) + insp * 1.1, reloadK * 0.4 + insp * 0.5 + (L.slideRoll || 0) * 2.5);
    // coup de crosse : l'arme part en avant en pivotant
    // mouvements dynamiques (1.30) : l'arme traîne derrière la souris et penche dans le sens du virage et du pas de côté
    if (this.dyn && this.dyn.k > 0) {
      const D = this.dyn, hk = 1 - (this.adsK || 0) * 0.8, k = D.k * hk;
      const tv = Math.max(-1, Math.min(1, D.turn / 6)), pv = Math.max(-1, Math.min(1, D.pitchV / 6));
      this.vm.position.x += (-tv * 0.035 - D.strafe * 0.014) * k;
      this.vm.position.y += (pv * 0.018 - Math.abs(D.strafe) * 0.006) * k;
      this.vm.rotation.z += (tv * 0.16 - D.strafe * 0.11) * k;
      this.vm.rotation.y += tv * 0.07 * k;
      this.vm.rotation.x += -pv * 0.05 * k;
    }
    if (this.bashT > 0) { this.bashT -= dt; const bk = Math.sin(Math.max(0, Math.min(1, 1 - this.bashT / 0.32)) * Math.PI); this.vm.position.z -= bk * 0.22; this.vm.position.x -= bk * 0.08; this.vm.rotation.z += bk * 0.9; this.vm.rotation.y += bk * 0.5; }
    // 1.87 : la breloque pend vers le bas du monde (on tient compte du regard vers le haut ou le bas)
    if (this.vmCharm) { (this._charmDown ||= new THREE.Vector3()).set(0, -Math.cos(L.pitch || 0), Math.sin(L.pitch || 0)); swingCharm(this.vmCharm, dt, this._charmDown); }
  }

  // 1.87 : sa propre voile, visible en levant la tête pendant la descente
  updateSelfChute(L) {
    const on = !!L.chute && !!this.me?.al;
    if (on && !this.selfChute) { this.selfChute = buildChute(this.roster.get(this.myId)?.skins?.chute || profile.equipped?.chute || 'p_equipe', ALLY); this.scene.add(this.selfChute); }
    if (!this.selfChute) return;
    this.selfChute.visible = on;
    if (on) { this.selfChute.position.set(L.pos[0], L.pos[1], L.pos[2]); this.selfChute.rotation.y = L.yaw; }
  }

  // 1.87 : traînées du casier (parachute et glissade), pour soi et pour les autres ; graffitis effacés au bout de 2 minutes
  updateTrails(dt) {
    const T = this.trails; if (!T) return;
    const L = this.local, cp = this.camera.position;
    if (L && this.me?.al && !this.spec) {
      const id = this.roster.get(this.myId)?.skins?.trail;
      if (id && (L.chute || L.slideT > 0)) { // un peu derrière soi : la traînée ne bouche pas la vue
        const bx = L.pos[0] + Math.sin(L.yaw) * 0.7, bz = L.pos[2] + Math.cos(L.yaw) * 0.7;
        T.emit(id, bx, L.pos[1] + (L.chute ? 0.9 : 0.3), bz, dt, L.chute ? 36 : 30, 0.25);
      }
    }
    for (const o of this.others.values()) {
      const st = o.cur; if (!st || !st.al || st.au || !o.ch.root.visible || !st.p) continue;
      const id = this.roster.get(o.id)?.skins?.trail; if (!id) continue;
      const flying = this.mode === 'br' && st.p[1] > 3, slid = !!st.sd;
      if (!flying && !slid) continue;
      if ((st.p[0] - cp.x) ** 2 + (st.p[2] - cp.z) ** 2 > 90 * 90) continue;
      T.emit(id, st.p[0], st.p[1] + (flying ? 0.9 : 0.3), st.p[2], dt, flying ? 36 : 30, 0.25);
    }
    T.update(dt, this.camera, this.renderer.domElement.height);
    if (this.sprays?.size) { const tn = performance.now(); for (const [k, s] of this.sprays) if (tn - s.t > 120000) this.removeSpray(k); }
  }
  // 1.87 : graffiti du casier : un seul par joueur, le nouveau remplace l'ancien
  placeSpray(m) {
    if (!m || !Array.isArray(m.p) || !Array.isArray(m.n) || m.p.length !== 3 || m.n.length !== 3 || ![...m.p, ...m.n].every(Number.isFinite)) return;
    this.sprays ||= new Map();
    this.removeSpray(m.i);
    if (m.i === this.myId) this.sprayAt = performance.now(); // le délai démarre quand le serveur a accepté
    const yaw = m.i === this.myId ? (this.local?.yaw || 0) : (this.others.get(m.i)?.cur?.y || 0);
    const mesh = makeSprayDecal(typeof m.s === 'string' ? m.s : 'g_gg', m.p, m.n, yaw);
    this.scene.add(mesh); this.sprays.set(m.i, { mesh, t: performance.now() });
    SFX.playSpray?.(m.p);
  }
  removeSpray(k) {
    const s = this.sprays?.get(k); if (!s) return;
    this.scene.remove(s.mesh); s.mesh.geometry.dispose(); s.mesh.material.dispose();
    this.sprays.delete(k);
  }

  // ======================= HUD (mise à jour) =======================
  updateHUD() {
    const s = this.snap, me = s.me;
    this.coach?.update(performance.now() / 1000);
    const myTeam = this.roster.get(this.myId)?.team;
    // score + minuteur
    if (this.mode === 'gungame') {
      const myG = this.self?.gl ?? 0;
      const best = Math.max(0, ...s.players.filter(p => p.i !== this.myId).map(p => p.gl || 0));
      $('score-left').textContent = myG + 1;
      $('score-right').textContent = best + 1;
      const next = GUN_LADDER[myG];
      $('round-label').textContent = `GUN GAME · ARME ${myG + 1}/${GUN_LADDER.length} · ${(WEAPONS[next]?.name || '').toUpperCase()}`;
    } else if (isFfa(this.mode)) {
      const myK = this.self?.k ?? 0;
      const best = Math.max(0, ...s.players.filter(p => p.i !== this.myId).map(p => p.k));
      // classement en direct : position du joueur
      const pos = 1 + s.players.filter(p => p.i !== this.myId && p.k > myK).length;
      if (this.mode === 'br') {
        const inGame = s.alive ?? s.players.filter(p => (p.lv ?? 1) > 0).length;
        $('score-left').textContent = this.self?.k ?? 0;
        $('score-right').textContent = inGame;
        $('round-label').textContent = `${inGame} EN VIE · ${this.self?.k ?? 0} ÉLIM.`;
      } else if (this.mode === 'lives') {
        const inGame = s.players.filter(p => (p.lv ?? 1) > 0).length;
        $('score-left').textContent = this.self?.lv ?? 0;
        $('score-right').textContent = inGame;
        $('round-label').textContent = `${this.self?.lv ?? 0} ❤ · ${inGame} EN JEU`;
      } else {
        $('score-left').textContent = myK;
        $('score-right').textContent = best;
        $('round-label').textContent = `OBJECTIF ${this.target} · ${pos}${pos === 1 ? 'ER' : 'E'} / ${s.players.length}`;
      }
    } else {
      $('score-left').textContent = s.sc[myTeam] ?? 0;
      $('score-right').textContent = s.sc[myTeam === 'alpha' ? 'beta' : 'alpha'] ?? 0;
      $('round-label').textContent = s.ph === 'buy' ? 'PHASE D\'ACHAT' : this.mode === 'duel' ? `DUEL · MANCHE ${s.rd} · OBJ. ${this.target}` : `MANCHE ${s.rd} · ${me.side === 'atk' ? 'ATTAQUE' : 'DÉFENSE'}`;
    }
    this.updateProgress(s, myTeam);
    const timer = $('timer');
    if (s.ph === 'planted') { timer.textContent = '◆ ' + fmtTime(s.core.f); timer.classList.add('planted'); }
    else { timer.textContent = fmtTime(s.tm); timer.classList.remove('planted'); }
    // icônes vivants/morts
    for (const p of s.players) {
      const el = document.querySelector(`.team-icons [data-id="${p.i}"] .agent-icon`);
      if (el) el.classList.toggle('dead', !p.al);
      const hb = p.hp !== undefined && document.querySelector(`#icons-left [data-id="${p.i}"] .hpb b`);
      if (hb) { hb.style.width = (p.al ? Math.max(0, Math.min(100, p.hp)) : 0) + '%'; hb.parentElement.classList.toggle('low', p.hp <= 30); }
    }
    // joueurs encore en vie : « 4 contre 3 »
    let ac = $('alive-count');
    if (!ac) { ac = document.createElement('div'); ac.id = 'alive-count'; document.querySelector('#hud .score-box .mid')?.appendChild(ac); }
    if (!isFfa(this.mode)) {
      const mine = s.players.filter(p => p.al && this.roster.get(p.i)?.team === myTeam).length, foes = s.players.filter(p => p.al && this.roster.get(p.i) && this.roster.get(p.i).team !== myTeam).length;
      ac.innerHTML = `<span class="ally">${mine}</span> contre <span class="enemy">${foes}</span>`; ac.style.display = '';
    } else ac.style.display = 'none';
    // bips des 10 dernières secondes de la manche
    if (ST().roundBeeps && !isFfa(this.mode) && s.ph === 'live' && s.tm > 0 && s.tm <= 10) {
      const sec = Math.ceil(s.tm);
      if (sec !== this.lastBeep) { this.lastBeep = sec; SFX.playTick(sec <= 3); if (sec === 10) this.caption('Fin de la manche dans 10 secondes', null, 'rbeep', 0, 5); }
    }
    this.renderBuffs(me.bt || {});
    // vie
    $('hp-val').textContent = me.hp;
    $('armor-val').textContent = me.ar;
    // 1.65.1 : barres toujours entre 0 et 100 % (le bouclier monte à 100 en Battle Royale, 50 ailleurs : la barre faisait 200 % de large)
    const arMax = this.mode === 'br' ? 100 : 50;
    $('hp-fill').style.width = Math.max(0, Math.min(100, me.hp)) + '%';
    $('armor-fill').style.width = Math.max(0, Math.min(100, me.ar / arMax * 100)) + '%';
    document.querySelector('.vitals').classList.toggle('low', me.hp <= 30);
    // battements de cœur quand la vie est basse
    if (me.al && me.hp > 0 && me.hp <= 25) { const nowS = performance.now() / 1000; if (nowS > (this.heartT || 0)) { this.heartT = nowS + 0.9; SFX.playHeartbeat(); this.caption('Battements de cœur (points de vie bas)', null, 'heart', 0, 6); } }
    $('money').textContent = me.$;
    $('buy-money').textContent = isFfa(this.mode) ? '∞' : me.$;
    // capacités
    const agent = AGENTS[this.roster.get(this.myId)?.agent];
    if (agent) for (const el of document.querySelectorAll('#abilities .ability')) {
      const k = el.dataset.k;
      if (k === 'x') {
        const cost = agent.abilities.x.cost;
        el.querySelectorAll('.pips i').forEach((p, i) => p.classList.toggle('on', i < me.ult));
        el.classList.toggle('ready', me.ult >= cost);
        el.classList.toggle('empty', me.ult < cost);
      } else {
        const n = me.ab?.[k] || 0;
        el.querySelector('.ch').textContent = n > 1 ? n : (n === 0 && me.rc?.[k] ? Math.ceil(me.rc[k]) + 's' : '');
        el.classList.toggle('empty', n <= 0);
        el.classList.toggle('ready', n > 0);
      }
    }
    // emplacements
    $('slots').innerHTML = [1, 2, 3].filter(i => me.wp[i]).map(i => `<span class="${i === this.local.slot ? 'on' : ''}" ${me.wp[i][3] ? `style="border-color:${BR.rarity[me.wp[i][3]]?.color};color:${BR.rarity[me.wp[i][3]]?.color}"` : ''}>${i}·${WEAPONS[me.wp[i][0]].name}</span>`).join('')
      + (me.po ? `<span class="pot ${me.po[0] || me.po[2] ? '' : 'empty'}" title="Soin : potion (+40 PV) ou bandage (+15 PV, jusqu'à 75)">${KB('potHeal')}·🧪${me.po[0]} 🩹${me.po[2] || 0}</span><span class="pot sh ${me.po[1] || me.po[3] ? '' : 'empty'}" title="Bouclier : potion (+50) ou mini-bouclier (+25, jusqu'à 50)">${KB('potShield')}·🛡${me.po[1]} 🔹${me.po[3] || 0}</span><span class="pot nd ${me.po[4] ? '' : 'empty'}" title="Grenade">${KB('nade')}·💣${me.po[4] || 0}</span>` : '')
      + (me.bg ? [0, 1, 2].map(k => `<span class="bag ${me.bg[k] ? '' : 'empty'}" title="Sac à dos" ${me.bg[k] ? `style="color:${BR.rarity[me.bg[k][3]]?.color || ''}"` : ''}>${4 + k}·${me.bg[k] ? WEAPONS[me.bg[k][0]].name : '—'}</span>`).join('') : '');
    // menu d'achat
    if (this.buyOpen) {
      const canBuy = isFfa(this.mode) || s.ph === 'buy';
      for (const it of document.querySelectorAll('.buy-item')) {
        const id = it.dataset.item, w = WEAPONS[id], a = ARMOR[id];
        if (id === KIT.id) { it.style.display = this.mode === 'assault' && me.side === 'def' ? '' : 'none'; }
        const cost = w ? w.cost : a ? a.cost : KIT.cost;
        const owned = w ? me.wp[w.slot]?.[0] === id : a ? me.ar >= a.value : !!me.kt;
        it.classList.toggle('owned', owned);
        it.classList.toggle('poor', !canBuy || (!isFfa(this.mode) && cost > me.$ && !owned));
      }
      this.updateBuyExtra(s, me);
    }
    // indice noyau
    let hint = '';
    if (this.mode === 'assault' && me.al) {
      const cell = this.map.cellAt(this.local.pos[0], this.local.pos[2]);
      if (this.self?.cr) hint = (cell === 'A' || cell === 'B') && s.ph === 'live' ? `MAINTENEZ ${KB('interact')} POUR POSER LE NOYAU` : 'VOUS PORTEZ LE NOYAU — POSEZ-LE SUR UN SITE (A / B)';
      else if (me.side === 'def' && s.ph === 'planted' && s.core.f < ROUND.defuseTime) hint = '⚠ PLUS ASSEZ DE TEMPS POUR DÉSAMORCER : METS-TOI À L\'ABRI !';
      else if (me.side === 'def' && s.ph === 'planted' && s.core.p && Math.hypot(s.core.p[0] - this.local.pos[0], s.core.p[2] - this.local.pos[2]) < 2.3) hint = `MAINTENEZ ${KB('interact')} POUR DÉSAMORCER`;
      else if (s.ph === 'buy') hint = `${KB('buy')} — MENU D'ACHAT`;
    }
    if (this.mode === 'br' && me.al) {
      const downMate = this.brTeam > 1 && !me.dn ? [...this.others.values()].find(o => o.cur?.dn && o.cur.al && !this.isEnemyId(o.id) && Math.hypot(o.cur.p[0] - this.local.pos[0], o.cur.p[2] - this.local.pos[2]) < BR.down.range) : null;
      if (me.dn) hint = `⚠ À TERRE · RAMPE VERS UN ABRI, UN COÉQUIPIER PEUT TE RELEVER · ${Math.ceil(me.hp)} PV`;
      else if (downMate) hint = `MAINTIENS ${KB('interact')} POUR RELEVER ${this.nameOf(downMate.id).toUpperCase()}`;
      else if (this.me?.ib) { const b = this.busInfo; hint = b && b.go > 0 ? `LES PORTES S'OUVRENT DANS ${Math.ceil(b.go)} s` : `${KB('jump')} POUR SAUTER · SAUT AUTOMATIQUE DANS ${Math.max(0, Math.ceil(b?.left ?? 0))} s`; }
      else if (this.me?.dk) hint = `🧪 SOIN EN COURS… ${this.me.dk.toFixed(1)} s`;
      else if (this.local.chute) hint = `PARACHUTE · ${KB('forward')}${KB('left')}${KB('back')}${KB('right')} POUR TE DIRIGER · ${KB('crouch')} POUR DESCENDRE PLUS VITE · ${Math.round(this.local.pos[1])} m`;
      else if (this.nearChest() >= 0) hint = `${KB('interact')} — OUVRIR LE COFFRE`;
      else if (this.nearDispenser() >= 0) { const cd = this.dispMeshes[this.nearDispenser()].userData.cd; hint = cd ? `DISTRIBUTEUR EN RECHARGE · ${cd} s` : me.hp >= 100 ? 'DISTRIBUTEUR : TU AS DÉJÀ TOUS TES PV' : `${KB('interact')} — DISTRIBUTEUR : SOIN COMPLET`; }
      const z = s.zone;
      if (z) {
        const out = Math.hypot(this.local.pos[0] - z.c[0], this.local.pos[2] - z.c[1]) > z.r;
        if (out && !hint) hint = '⚠ HORS DE LA ZONE : RETOURNE DANS LE CERCLE !';
        document.body.classList.toggle('br-out', out);
      }
    } else document.body.classList.remove('br-out');
    if (!(this.mode === 'br' && s.zone)) $('br-zone')?.remove();
    if (this.mode === 'br' && s.zone) {
      let zb = $('br-zone'); if (!zb) { zb = document.createElement('div'); zb.id = 'br-zone'; $('hud').appendChild(zb); }
      const z = s.zone, mm = Math.floor(z.t / 60), ss = String(Math.floor(z.t % 60)).padStart(2, '0');
      zb.innerHTML = `<b>ZONE ${z.st + 1}/${BR.stages.length}</b> · ${z.sh ? `SE RESSERRE <span class="warn">${mm}:${ss}</span>` : z.t > 9999 ? 'DERNIÈRE ZONE' : `RESSERREMENT DANS ${mm}:${ss}`} · <b>${s.alive ?? '?'}</b> EN VIE · <span class="gold">💰 ${this.me?.$ ?? 0}</span>`;
      if (this.brShopOpen) this.renderBrShop();
    }
    $('core-hint').textContent = hint;
    $('core-hint').classList.toggle('warn', hint.startsWith('⚠'));
    const pr = $('progress');
    if (me.pr) {
      pr.style.display = 'block';
      pr.querySelector('.p-label').textContent = me.pr[0] === 'revive' ? 'RÉANIMATION' : me.pr[0] === 'plant' ? 'POSE DU NOYAU' : 'DÉSAMORÇAGE';
      pr.querySelector('i').style.width = Math.min(100, me.pr[1] * 100) + '%';
    } else pr.style.display = 'none';
  }

  updateFrameHUD(dt, now) {
    const L = this.local;
    const me = this.me;
    if (!me) return;
    // 1.15 : compteur de vitesse, jauge de glissade, horloge
    { const sp = $('speedo'); const on = ST().showSpeed && me.al && !this.spec; sp.style.display = on ? '' : 'none'; if (on) sp.textContent = `${Math.hypot(L.vel[0], L.vel[2]).toFixed(1)} m/s`;
      const g = $('slide-gauge'); const left = (L.slideReady || 0) - now; const show = this.slideOn && ST().slide !== false && me.al && left > 0 && !this.spec;
      g.style.display = show ? '' : 'none'; if (show) g.firstChild.style.width = `${Math.round((1 - left / MOVE.slideCooldown) * 100)}%`;
      const ck = $('hud-clock'); ck.style.display = ST().showClock ? '' : 'none';
      if (ST().showClock && (!this.clockT || now - this.clockT > 1)) { this.clockT = now; const d = new Date(); ck.textContent = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; } }
    // série en cours
    const st = this.self?.st || 0;
    $('streak').textContent = me.al && st >= 2 ? `SÉRIE ×${st}` : '';
    $('combat').style.display = !me.al && !this.spec && $('combat').textContent ? 'block' : 'none';
    // alerte de grenade proche
    let nade = null, nd = 7;
    for (const m of this.projMeshes.values()) { if (m.userData.knife) continue; const d = Math.hypot(m.position.x - L.pos[0], m.position.z - L.pos[2]); if (d < nd) { nd = d; nade = m; } }
    const nw = $('nade-warn');
    if (nade && me.al) { const ang = Math.atan2(nade.position.x - L.pos[0], -(nade.position.z - L.pos[2])) + L.yaw; nw.style.display = 'block'; nw.style.transform = `translate(-50%, -50%) rotate(${ang}rad) translateY(-90px) rotate(${-ang}rad)`; }
    else nw.style.display = 'none';
    this.updateObjective();
    // munitions
    const wid = this.curWeaponId();
    const def = WEAPONS[wid];
    $('weapon-name').textContent = def.name.toUpperCase() + (L.reloadEnd > now ? ' · RECHARGEMENT' : '');
    $('mag').textContent = def.mag ? L.mag : '—';
    $('reserve').textContent = def.mag ? '/ ' + L.reserve : '';
    // alerte de munitions faibles
    let aw = $('ammo-warn');
    if (!aw) { aw = document.createElement('div'); aw.id = 'ammo-warn'; $('hud').appendChild(aw); }
    const awT = !ST().lowAmmoWarn || !me.al || !def.mag || L.reloadEnd > now || this.ended ? '' : L.mag <= 0 && L.reserve <= 0 ? 'PLUS DE MUNITIONS' : L.mag <= Math.ceil(def.mag * 0.25) && L.reserve > 0 ? `${KB('reload')} — RECHARGE` : '';
    if (aw.textContent !== awT) aw.textContent = awT;
    // viseur rouge sur un ennemi visible
    if (ST().chEnemy && me.al && !this.scoped) $('crosshair').classList.toggle('on-enemy', this.enemyUnderCrosshair());
    else $('crosshair').classList.remove('on-enemy');
    if (this.chal) this.updateChallenge(now);
    // viseur dynamique
    const hs = Math.hypot(L.vel[0], L.vel[2]);
    // réticule fixe (1.27.3) : il ne s'écarte plus, ni en marchant, ni en sautant, ni en rafale
    // marqueur de touche
    if (this.hitT > 0) { this.hitT -= dt; $('hitmarker').style.opacity = Math.max(0, this.hitT / 0.18); }
    // aveuglement
    const fl = L.flashUntil - now;
    $('frost-overlay').classList.toggle('on', !!(this.me && this.me.al && this.me.sm < (this.opts?.speed || 1) - 0.01));
    $('flash-overlay').style.opacity = fl > 0 ? Math.min(1, fl / Math.min(0.9, L.flashDur * 0.6)) * (ST().noFlash ? 0.85 : 1) : 0;
    if (L.hurtT > 0) L.hurtT -= dt;
    $('damage-overlay').style.opacity = Math.max(0, L.hurtT / 0.4) * 0.9 + (me.al && me.hp < 30 ? 0.25 : 0);
    // dans une fumée ?
    let inSmoke = 0;
    const cp = this.camera.position;
    for (const g of this.smokeMeshes.values()) {
      const d = cp.distanceTo(g.position);
      if (d < g.userData.r) inSmoke = Math.max(inSmoke, Math.min(1, (g.userData.r - d) / 1.2) * g.userData.mat.opacity / 0.72);
    }
    $('smoke-overlay').style.opacity = inSmoke * 0.92;
    this.updateMarks(now);
    this.updateBubbles(now);
    if (ST().minimap && now - this.lastMini > this.miniEvery) { this.lastMini = now; this.drawMinimap(); }
  }

  // ---- objectif (Noyau au sol ou posé) ----
  updateObjective() {
    const el = $('obj-tag'), c = this.snap?.core;
    if (!c || !c.p || this.mode !== 'assault' || !(c.s === 'dropped' || c.s === 'planted') || this.kc) { el.style.display = 'none'; return; }
    const v = new THREE.Vector3(c.p[0], c.p[1] + 1, c.p[2]).project(this.camera);
    const w = innerWidth, h = innerHeight;
    let x = (v.x * 0.5 + 0.5) * w, y = (-v.y * 0.5 + 0.5) * h;
    if (v.z > 1) { x = w - x; y = h - 60; }
    x = Math.max(40, Math.min(w - 40, x)); y = Math.max(60, Math.min(h - 60, y));
    el.style.display = 'flex';
    el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`;
    el.classList.toggle('planted', c.s === 'planted');
    const e = this.camera.position;
    el.querySelector('.md').textContent = `${c.s === 'planted' ? 'NOYAU POSÉ' : 'NOYAU'} · ${Math.round(Math.hypot(c.p[0] - e.x, c.p[2] - e.z))} m`;
  }
  // ---- émotes ----
  showEmote(m) {
    if (m.e >= 8) { // animation
      const a = m.e - 8; if (!EMO[a]) return; const until = performance.now() / 1000 + 20;
      if (m.i === this.myId) { this.selfEmote = { a, t0: performance.now() / 1000, until }; if (this.scoped || this.ads) this.toggleScope(false); }
      else { const o = this.others.get(m.i); if (o) o.emote = { a, t0: performance.now() / 1000, until }; }
      return;
    }
    const text = EMOTES[m.e]; if (!text) return;
    if (ST().hideEmotes && m.i !== this.myId) return;
    if (this.muted.has(this.roster.get(m.i)?.name)) return;
    this.addChat({ from: this.nameOf(m.i), text, team: this.roster.get(m.i)?.team, emote: true });
    if (m.i === this.myId) return;
    const el = document.createElement('div'); el.className = 'emote-bubble'; el.textContent = text;
    $('hud').appendChild(el);
    this.bubbles.push({ id: m.i, el, end: performance.now() / 1000 + 2.6 });
  }
  updateBubbles(now) {
    if (!this.bubbles.length) return;
    const w = innerWidth, h = innerHeight, v = new THREE.Vector3();
    for (let i = this.bubbles.length - 1; i >= 0; i--) {
      const b = this.bubbles[i], o = this.others.get(b.id);
      if (now > b.end || !o?.cur || !o.ch.root.visible) { if (now > b.end || !o) { b.el.remove(); this.bubbles.splice(i, 1); } else b.el.style.display = 'none'; continue; }
      v.set(o.cur.p[0], o.cur.p[1] + 2.35, o.cur.p[2]).project(this.camera);
      if (v.z > 1) { b.el.style.display = 'none'; continue; }
      b.el.style.display = 'block';
      b.el.style.transform = `translate(${(v.x * 0.5 + 0.5) * w}px, ${(-v.y * 0.5 + 0.5) * h}px) translate(-50%, -100%)`;
    }
  }
  // ---- vote de fin de partie ----
  renderVote(options, st = null) {
    if (!options) return;
    this.voteOptions = options;
    const tally = st?.tally || {};
    $('end-vote').innerHTML = `<div class="ev-title">PROCHAINE CARTE</div><div class="ev-maps">${options.map(id => `<button class="btn ${this.myVote === id ? 'primary' : ''}" data-vote="${esc(id)}">${esc(MAP_NAMES[id] || id)}${tally[id] ? ` <b>${tally[id]}</b>` : ''}</button>`).join('')}</div>
      <button class="btn ${this.myRematch ? 'primary' : 'ghost'}" data-rematch>⟲ REVANCHE${st ? ` (${st.rematch}/${st.humans})` : ''}</button>`;
    $('end-vote').onclick = e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.vote) { this.myVote = b.dataset.vote; this.net.send('mapVote', { map: b.dataset.vote }); }
      if (b.dataset.rematch !== undefined) { this.myRematch = true; this.net.send('rematch'); }
      this.renderVote(this.voteOptions, st);
    };
  }

  // ---- temps restant des effets (sous les capacités) ----
  renderBuffs(bt) {
    let el = $('buffs');
    if (!el) { el = document.createElement('div'); el.id = 'buffs'; $('hud').appendChild(el); }
    const L = { od: ['ϟ', 'Surchauffe'], ph: ['☾', 'Fantôme'], hs: ['»', 'Élan'], iv: ['◌', 'Invisible'], sl: ['❄', 'Ralenti'], hl: ['✚', 'Soin'], pr: ['⛨', 'Protégé'], rv: ['◉', 'Repéré !'] };
    const html = Object.entries(bt).filter(([k]) => L[k]).map(([k, v]) => `<span class="buff b-${k}">${L[k][0]} ${L[k][1]}${v > 0 && k !== 'sl' ? ` <b>${Math.ceil(v)} s</b>` : ''}</span>`).join('');
    if (this.buffHtml !== html) { this.buffHtml = html; el.innerHTML = html; }
  }
  // ---- rapport des dégâts de la manche ----
  showDmgReport(rows) {
    if (!ST().dmgReport || !rows?.length || this.spec) return;
    let el = $('dmg-report');
    if (!el) { el = document.createElement('div'); el.id = 'dmg-report'; $('hud').appendChild(el); }
    el.innerHTML = `<h4>DÉGÂTS DE LA MANCHE</h4>${rows.map(r => `<div class="dr-row ${r.dead ? 'dead' : ''}"><span>${esc(this.nameOf(r.i) === '???' ? r.n : this.nameOf(r.i))}${r.dead ? ' ✝' : ''}</span><span class="dr-out" title="Dégâts infligés">→ ${r.dealt}${r.hd ? ` <small>(${r.hd} touche${r.hd > 1 ? 's' : ''}${r.hh ? `, ${r.hh} tête${r.hh > 1 ? 's' : ''}` : ''})</small>` : ''}</span><span class="dr-in" title="Dégâts reçus">← ${r.recv}${r.hr ? ` <small>(${r.hr}${r.hrh ? `, ${r.hrh} tête${r.hrh > 1 ? 's' : ''}` : ''})</small>` : ''}</span></div>`).join('')}`;
    el.classList.add('show');
    clearTimeout(this.drT); this.drT = setTimeout(() => el.classList.remove('show'), 6500);
  }
  // ---- défi de visée de 60 s (champ de tir) ----
  startChallenge() {
    if (!this.range || this.chal) return;
    const now = performance.now() / 1000;
    let drill = null; try { drill = localStorage.getItem('eclipse_drill'); } catch { /* */ }
    this.chal = { end: now + 63, start: now + 3, shots: 0, hits: 0, kills: 0, hs: 0, cd: 3, mode: drill === 'hs' ? 'hs' : 'aim' };
    this.centerMsg('DÉFI DE VISÉE : 3…', 1);
    SFX.playTick();
  }
  updateChallenge(now) {
    const c = this.chal;
    let el = $('chal');
    if (!el) { el = document.createElement('div'); el.id = 'chal'; $('hud').appendChild(el); }
    if (now < c.start) { const n = Math.ceil(c.start - now); if (n !== c.cd) { c.cd = n; this.centerMsg(`DÉFI DE VISÉE : ${n}…`, 1); SFX.playTick(); } c.shots = c.hits = c.kills = c.hs = 0; el.innerHTML = ''; return; }
    if (c.cd) { c.cd = 0; this.centerMsg('PARTEZ !', 1); SFX.playTick(true); }
    const left = c.end - now;
    if (left <= 0) { this.endChallenge(); return; }
    const acc = c.shots ? Math.round(c.hits / c.shots * 100) : 0;
    el.innerHTML = `<div class="ch-t">${Math.ceil(left)} s${c.mode === 'hs' ? ' · TÊTES UNIQUEMENT' : ''}</div><div><b>${c.kills}</b> cibles · <b>${c.hs}</b> à la tête · <b>${acc} %</b> de précision</div>`;
  }
  endChallenge() {
    const c = this.chal; this.chal = null;
    const acc = c.shots ? c.hits / c.shots : 0;
    // « têtes uniquement » : seules les éliminations à la tête rapportent
    const score = c.mode === 'hs' ? c.hs * 150 + Math.round(acc * 300) : c.kills * 100 + c.hs * 50 + Math.round(acc * 300);
    if (c.mode === 'hs') { try { localStorage.removeItem('eclipse_drill'); } catch { /* */ } }
    let best = profile.progress?.aimBest || 0; try { best = Math.max(best, +localStorage.getItem('eclipse_aim_best') || 0); } catch { /* stockage indisponible */ }
    const rec = score > best;
    if (rec) { try { localStorage.setItem('eclipse_aim_best', String(score)); } catch { /* stockage indisponible */ } if (!this.isGuest) { this.net.send('aimRecord', { score }); if (profile.progress) profile.progress.aimBest = score; } }
    $('chal').innerHTML = `<div class="ch-t">${rec ? '🏆 NOUVEAU RECORD !' : 'DÉFI TERMINÉ'}</div><div>Score <b>${score}</b> · ${c.kills} cibles · ${c.hs} à la tête · ${Math.round(acc * 100)} % de précision</div><div class="muted">Record : ${Math.max(score, best)} · ${esc(KB('ready'))} pour recommencer</div>`;
    this.banner(rec ? 'NOUVEAU RECORD' : 'DÉFI TERMINÉ', `Score : ${score}`, rec ? 'win' : '', 3);
    SFX.playUI(rec ? 'win' : 'roundStart');
    clearTimeout(this.chalT); this.chalT = setTimeout(() => { if (!this.chal && $('chal')) $('chal').innerHTML = ''; }, 12000);
  }
  // ---- couper le chat d'un joueur pendant la partie ----
  openMute() {
    this.reportOpen = true;
    this.unlock();
    this.showPause(false);
    const list = [...this.roster.values()].filter(r => !r.bot && r.id !== this.myId);
    const draw = () => {
      $('report-inner').innerHTML = `<h2>COUPER LE CHAT</h2><p class="muted">Les messages et émotes des joueurs coupés ne s'affichent plus pour toi pendant cette partie.</p>
        ${list.length ? list.map(r => `<div class="mute-row"><b>${esc(this.nameOf(r.id))}</b><button class="btn small ${this.muted.has(r.name) ? 'primary' : 'ghost'}" data-mute="${esc(r.name)}">${this.muted.has(r.name) ? '🔇 COUPÉ' : '🔊 AFFICHÉ'}</button></div>`).join('') : '<p class="muted">Aucun autre joueur humain dans la partie.</p>'}
        <button class="btn ghost wide" id="rp-close">RETOUR</button>`;
      $('rp-close').onclick = () => { this.reportOpen = false; $('report-overlay').classList.remove('show'); this.showPause(true); };
    };
    draw();
    $('report-inner').onclick = e => { const b = e.target.closest('[data-mute]'); if (!b) return; const n = b.dataset.mute; if (this.muted.has(n)) this.muted.delete(n); else this.muted.add(n); draw(); };
    $('report-overlay').classList.add('show');
  }

  // ---- chiffres de dégâts ----
  damageNumber(d, head, kill, targetId) {
    // au-dessus de la cible (1.25) : les touches rapprochées sur le même joueur s'additionnent
    const o = targetId && ST().dmgNumPos !== 'crosshair' ? this.others.get(targetId) : null;
    if (o?.ch?.root) {
      this.dmgNums ||= [];
      const now = performance.now() / 1000;
      let n = this.dmgNums.find(x => x.id === targetId && now - x.t < 0.9 && !x.kill);
      if (!n) { n = { id: targetId, sum: 0, el: document.createElement('div') }; n.el.className = 'dmg-num3d'; $('hud').appendChild(n.el); this.dmgNums.push(n); }
      n.sum += d; n.t = now; n.head = n.head || head; n.kill = kill;
      n.el.textContent = Math.round(n.sum);
      n.el.className = 'dmg-num3d' + (n.head ? ' head' : '') + (kill ? ' kill' : '');
      n.el.style.transform = 'translate(-50%, -50%) scale(1.25)'; n.pop = 0.12;
      return;
    }
    const el = document.createElement('div');
    el.className = 'dmg-num' + (head ? ' head' : '') + (kill ? ' kill' : '');
    el.textContent = Math.round(d);
    el.style.left = `calc(50% + ${Math.round((Math.random() - 0.5) * 60)}px)`;
    $('hud').appendChild(el);
    setTimeout(() => el.remove(), 800);
  }
  updateDmgNums(dt) {
    if (!this.dmgNums?.length) return;
    const now = performance.now() / 1000, v = new THREE.Vector3(), W = innerWidth, H = innerHeight;
    this.dmgNums = this.dmgNums.filter(n => {
      const age = now - n.t, o = this.others.get(n.id);
      if (age > 1 || !o?.ch?.root) { n.el.remove(); return false; }
      v.copy(o.ch.root.position); v.y += 2.15 + age * 0.6;
      v.project(this.camera);
      if (v.z > 1) { n.el.style.display = 'none'; return true; }
      n.el.style.display = 'block';
      n.el.style.left = ((v.x + 1) / 2 * W) + 'px'; n.el.style.top = ((1 - v.y) / 2 * H) + 'px';
      n.el.style.opacity = String(age < 0.6 ? 1 : 1 - (age - 0.6) / 0.4);
      if (n.pop > 0) { n.pop -= dt; if (n.pop <= 0) n.el.style.transform = 'translate(-50%, -50%) scale(1)'; }
      return true;
    });
  }
  // ---- graphique réseau ----
  drawNetGraph(fps) {
    const c = $('netgraph'); if (!c) return;
    (this.ng ||= []).push([Math.round(this.net.rtt || 0), fps]);
    if (this.ng.length > 60) this.ng.shift();
    const g = c.getContext('2d'), W = c.width, H = c.height;
    g.clearRect(0, 0, W, H); g.fillStyle = 'rgba(8,10,18,.6)'; g.fillRect(0, 0, W, H);
    const line = (i, max, col) => { g.strokeStyle = col; g.lineWidth = 1.5; g.beginPath(); this.ng.forEach((v, x) => { const y = H - 4 - Math.min(1, v[i] / max) * (H - 18); x === 0 ? g.moveTo(x * W / 60, y) : g.lineTo(x * W / 60, y); }); g.stroke(); };
    line(0, 300, '#ffcf5a'); line(1, 160, '#19e3c4');
    const last = this.ng[this.ng.length - 1];
    g.fillStyle = '#ffcf5a'; g.font = '11px sans-serif'; g.fillText(`ping ${last[0]} ms`, 4, 11);
    g.fillStyle = '#19e3c4'; g.fillText(`${last[1]} FPS`, W - 50, 11);
  }

  // ---- spectateur staff ----
  initSpectator() {
    $('click-to-play').style.display = 'none';
    document.body.classList.add('spectating');
    const el = document.createElement('div');
    el.id = 'spec-panel';
    // ami spectateur : panneau simple, retransmission en différé, pas de rayons X ni d'outils de modération
    if (this.spec.friend) {
      el.classList.add('friend');
      el.innerHTML = `<div class="sp-head"><span class="sp-tag">👁 SPECTATEUR</span><span class="muted small">différé de ${this.spec.delay} s</span></div>
        <div class="sp-name">Tu regardes <b>${esc(this.spec.name)}</b></div>
        <div id="sp-wait" class="muted small">La retransmission commence dans ${this.spec.delay} secondes…</div>
        <div class="sp-row"><button class="btn small" data-sp="third" id="sp-third">Vue : 1re personne</button><button class="btn small ghost" data-sp="quit">Quitter</button></div>
        <p class="muted small">V : changer de vue · Tab : scores · Échap : quitter</p>`;
      $('hud').appendChild(el);
      el.onclick = e => { const b = e.target.closest('[data-sp]'); if (b) this.specAction(b.dataset.sp); };
      return;
    }
    el.innerHTML = `<div class="sp-head"><span class="sp-tag">👁 OBSERVATION</span><span class="muted small">invisible pour les joueurs</span></div>
      <div id="sp-body">Chargement…</div>
      <div class="sp-row"><select id="sp-target"></select><button class="btn small" data-sp="prev">◀</button><button class="btn small" data-sp="next">▶</button></div>
      <div class="sp-row"><button class="btn small" data-sp="xray" id="sp-xray">Rayons X : non</button><button class="btn small" data-sp="third" id="sp-third">Vue : 1re personne</button></div>
      <div class="sp-row sp-mod"><input id="sp-reason" maxlength="200" placeholder="Raison (facultatif)"></div>
      <div class="sp-row sp-mod"><button class="btn small" data-sp="warn">Avertir</button><button class="btn small" data-sp="mute">Silence 10 min</button><button class="btn small danger" data-sp="kick">Expulser</button><button class="btn small danger" data-sp="ban">Bannir 24 h</button></div>
      <div class="sp-row sp-mod"><select id="sp-troll">${Object.entries(TROLL_NAMES).map(([k, n]) => `<option value="${k}">😜 ${esc(n)}</option>`).join('')}</select><button class="btn small" data-sp="troll">Blague (10 s)</button><button class="btn small ghost" data-sp="trollstop">Stop</button></div>
      <div id="sp-notice" class="muted small"></div>
      <div class="sp-row"><button class="btn small ghost wide" data-sp="quit">Quitter l'observation</button></div>
      <p class="muted small">Touches : ← → changer de joueur · X rayons X · V vue · Échap quitter</p>`;
    $('hud').appendChild(el);
    el.onclick = e => { const b = e.target.closest('[data-sp]'); if (b) this.specAction(b.dataset.sp); };
    el.querySelector('#sp-target').onchange = e => this.net.send('spectateSwitch', { id: e.target.value });
    el.querySelector('#sp-reason').addEventListener('keydown', e => e.stopPropagation()); // taper la raison ne déclenche pas les raccourcis
    const on = (t, fn) => this.unsubs.push(this.net.on(t, fn));
    on('specInfo', m => this.renderSpecInfo(m));
    on('specTarget', m => this.setSpecTarget(m.you));
    on('specNotice', m => { $('sp-notice').textContent = m.text; });
  }
  setSpecTarget(id) {
    this.myId = id; this.spec.buf = []; this.others.forEach(o => { o.ch.root.visible = false; });
    // le joueur observé n'est plus un « autre » : on reconstruit la liste des modèles
    for (const [oid, o] of this.others) { this.scene.remove(o.ch.root); this.others.delete(oid); }
    if (this.spec.ghost) { this.scene.remove(this.spec.ghost.root); this.spec.ghost = null; }
    this.applyRoster([...this.roster.values()].map(r => ({ ...r, id: r.id })));
  }
  specKey(e) {
    if (e.repeat) return;
    if (this.spec.friend) {
      if (e.code === 'KeyV') this.specAction('third');
      else if (e.code === 'Escape') this.specAction('quit');
      else if (e.code === 'Tab') this.showScoreboard(!$('scoreboard').classList.contains('show'));
      return;
    }
    if (e.code === 'ArrowRight') this.specAction('next');
    else if (e.code === 'ArrowLeft') this.specAction('prev');
    else if (e.code === 'KeyX') this.specAction('xray');
    else if (e.code === 'KeyV') this.specAction('third');
    else if (e.code === 'Escape') this.specAction('quit');
    else if (e.code === 'Tab') this.showScoreboard(!$('scoreboard').classList.contains('show'));
  }
  specAction(a) {
    const sp = this.spec;
    if (sp.friend && !['third', 'quit'].includes(a)) return;
    const list = sp.info?.players || [];
    if (a === 'next' || a === 'prev') {
      if (!list.length) return;
      const i = list.findIndex(p => p.id === this.myId);
      const n = list[(i + (a === 'next' ? 1 : list.length - 1) + list.length) % list.length];
      if (n) this.net.send('spectateSwitch', { id: n.id });
    } else if (a === 'xray') { sp.xray = !sp.xray; $('sp-xray').textContent = `Rayons X : ${sp.xray ? 'oui' : 'non'}`; }
    else if (a === 'third') { sp.third = !sp.third; $('sp-third').textContent = `Vue : ${sp.third ? '3e personne' : '1re personne'}`; }
    else if (a === 'quit') { this.net.send('spectateStop'); this.destroy(); this.onExit && this.onExit('spec'); }
    else if (a === 'troll') this.net.send('staffTroll', { id: this.myId, kind: $('sp-troll').value, seconds: 10 });
    else if (a === 'trollstop') this.net.send('staffTroll', { id: this.myId, kind: 'stop' });
    else if (['warn', 'mute', 'kick', 'ban'].includes(a)) {
      const name = sp.info?.p?.name || '?';
      const label = { warn: 'avertir', mute: 'rendre muet 10 min', kick: 'expulser', ban: 'bannir 24 h' }[a];
      if (!confirm(`Confirmer : ${label} ${name} ?`)) return;
      this.net.send('staffAction', { action: a, id: this.myId, reason: $('sp-reason').value });
    }
  }
  renderSpecInfo(m) {
    this.spec.info = m;
    const p = m.p; if (!p) return;
    if (p.id !== this.myId) this.setSpecTarget(p.id);
    const pct = (a, b) => b ? Math.round(a / b * 100) + ' %' : '—';
    const ag = AGENTS[p.agent];
    const wn = id => WEAPONS[id]?.name || id;
    const warn = (v, lim) => v >= lim ? ' class="bad"' : '';
    $('sp-body').innerHTML = `<div class="sp-name">${p.clan ? `<span class="clan-tag">[${esc(p.clan)}]</span> ` : ''}<b>${esc(p.name)}</b> ${p.bot ? '<span class="muted">(bot)</span>' : p.account ? '' : '<span class="muted">(invité)</span>'}</div>
      <div class="sp-grid">
        <span>Niveau</span><b>${p.level ?? '—'}</b><span>Agent</span><b style="color:${ag?.color || '#fff'}">${esc(ag?.name || p.agent)}</b>
        <span>Arme en main</span><b>${p.weapon ? esc(wn(p.weapon)) : '—'}${p.mag != null && WEAPONS[p.weapon]?.mag ? ` (${p.mag}/${p.reserve})` : ''}</b><span>Équipement</span><b>${p.weapons.map(w => esc(wn(w))).join(', ')}</b>
        <span>PV / armure</span><b>${p.alive ? `${p.hp} / ${p.armor}` : 'mort'}</b><span>Crédits</span><b>${p.money}</b>
        <span>É / M / A</span><b>${p.kills} / ${p.deaths} / ${p.assists}</b><span>Dégâts</span><b>${p.dmg}</b>
        <span>Tirs à la tête</span><b${warn(p.kills >= 8 && p.hs / p.kills, 0.75)}>${pct(p.hs, p.kills)}</b><span>Précision</span><b${warn(p.shots >= 40 && p.hits / p.shots, 0.7)}>${pct(p.hits, p.shots)} <span class="muted">(${p.hits}/${p.shots})</span></b>
        <span>Capacités / ultimes</span><b>${p.abilities} / ${p.ults}</b><span>Vitesse</span><b>${p.speed} m/s</b>
        <span>Alertes anti-triche</span><b${warn(p.strikes, 5)}>${p.strikes}</b><span>Ping</span><b>${p.ping ? p.ping + ' ms' : '—'}</b>
        ${p.gun !== undefined ? `<span>Gun Game</span><b>arme ${p.gun + 1}</b>` : ''}
      </div>
      <div class="muted small">${esc(m.mode)} · ${esc(m.map)} · ${m.ac ? 'anti-triche actif' : '<span class="bad">anti-triche désactivé</span>'}</div>`;
    const sel = $('sp-target');
    sel.innerHTML = m.players.map(q => `<option value="${esc(q.id)}" ${q.id === p.id ? 'selected' : ''}>${esc(q.name)}${q.bot ? ' (bot)' : ''} · ${q.k}/${q.d}${q.alive ? '' : ' · mort'}</option>`).join('');
    document.querySelectorAll('#spec-panel .sp-mod').forEach(x => { x.style.display = p.bot ? 'none' : ''; });
  }
  updateSpectator(dt, now) {
    const sp = this.spec, L = this.local;
    const renderT = performance.now() + (this.offset || 0) - INTERP_DELAY;
    const st = this.interpState({ buf: sp.buf }, renderT);
    if (st) {
      L.pos = st.p.slice(); L.yaw = st.y; L.pitch = st.pt; L.crouch = !!st.c; L.specSlide = !!st.sd;
      L.eyeH += ((L.crouch ? PLAYER.eyeCrouch : PLAYER.eye) - L.eyeH) * Math.min(1, dt * 14);
      // vue à la 3e personne : modèle du joueur observé et caméra derrière lui
      if (sp.third) {
        if (!sp.ghost) { const r = this.roster.get(this.myId); sp.ghost = buildCharacter(r?.agent || 'ignis', ALLY); this.scene.add(sp.ghost.root); }
        sp.ghost.root.visible = !!this.me?.al;
        sp.ghost.root.position.set(L.pos[0], L.pos[1], L.pos[2]); sp.ghost.root.rotation.y = L.yaw; this.poseGhost(sp.ghost, dt, L.pos, L.yaw, L.pitch, L.crouch);
      } else if (sp.ghost) sp.ghost.root.visible = false;
    }
    SFX.setListener(this.eyePos(), L.yaw, L.pitch);
  }

  poseGhost(ch, dt, p, yaw, pitch, crouch) { // 1.90 : même démarche que les autres joueurs (vue à la 3e personne, ralenti)
    const lp = ch.lastP || p, idt = 1 / Math.max(dt, 1e-3), vx = (p[0] - lp[0]) * idt, vz = (p[2] - lp[2]) * idt, sp = Math.hypot(vx, vz), c = Math.cos(yaw), s = Math.sin(yaw); ch.lastP = [...p]; ch.spS = (ch.spS || 0) * 0.85 + Math.min(12, sp) * 0.15;
    poseAgent(ch, { dt, t: performance.now() / 1000, pitch: pitch || 0, twist: 0, head: 0, speed: ch.spS, mx: sp > 0.6 ? (vx * c - vz * s) / sp : 0, mz: sp > 0.6 ? (-vx * s - vz * c) / sp : 1, crouch });
  }

  // ---- killcam : revoir les 3 dernières secondes avant sa mort, du point de vue du tueur ----
  startKillcam(m) {
    if (!ST().killcam || this.ended || !Array.isArray(m.frames) || m.frames.length < 3) return;
    this.endKillcam();
    const t0 = m.frames[0].t, t1 = m.frames[m.frames.length - 1].t;
    if (!(t1 > t0)) return;
    const r = this.roster.get(this.myId);
    const ghost = buildCharacter(r?.agent || 'ignis', ALLY);
    this.scene.add(ghost.root);
    this.kc = { m, t0, dur: t1 - t0, start: performance.now() / 1000 + 0.35, ghost, shotIdx: 0 };
    const wn = WEAPONS[m.w]?.name || { fire: 'Feu', shock: 'Électricité', frost: 'Givre', trap: 'Piège', fall: 'Chute', bash: 'Coup de crosse', zone: 'Zone', nade: 'Grenade', bleed: 'À terre' }[m.w] || '';
    $('kc-who').innerHTML = `Éliminé par <b style="color:${ENEMY}">${esc(m.kn || '?')}</b>${wn ? ` · ${esc(wn)}` : ''}${m.h ? ' · <b>tête</b>' : ''} <span class="muted">(${m.hp} PV restants)</span>`;
    $('kc-skip').textContent = `${KB('jump')} ou clic pour passer`;
    $('killcam').classList.add('on');
    document.body.classList.add('killcam-on');
    SFX.playWhoosh();
  }
  endKillcam() {
    if (!this.kc) return;
    this.scene.remove(this.kc.ghost.root);
    this.kc.ghost.root.traverse(o => { if (!o.userData.shared) o.geometry?.dispose(); }); // 1.90 : les modèles sculptés sont partagés entre joueurs
    this.kc = null;
    $('killcam').classList.remove('on');
    document.body.classList.remove('killcam-on');
  }
  updateKillcam(now) {
    const kc = this.kc, F = kc.m.frames;
    // le joueur a réapparu, ou la manche a recommencé : on arrête
    if (this.ended || (this.me?.al && now > kc.start + 0.5)) { this.endKillcam(); return; }
    const el = Math.max(0, now - kc.start), dt = Math.min(0.1, Math.max(0.001, now - (kc.lastT ?? now - 0.016))); kc.lastT = now;
    if (el > kc.dur + 1) { this.endKillcam(); return; }
    const t = kc.t0 + Math.min(el, kc.dur);
    let i = 0; while (i < F.length - 2 && F[i + 1].t < t) i++;
    const a = F[i], b = F[i + 1] || a;
    const k = b.t > a.t ? Math.min(1, Math.max(0, (t - a.t) / (b.t - a.t))) : 1;
    const L3 = (x, y) => x + (y - x) * k;
    const ka = a.k, kb = b.k;
    const eyeH = (ka[5] ? PLAYER.eyeCrouch : PLAYER.eye);
    this.camera.position.set(L3(ka[0], kb[0]), L3(ka[1], kb[1]) + eyeH, L3(ka[2], kb[2]));
    this.camera.rotation.set(L3(ka[4], kb[4]), lerpAngle(ka[3], kb[3], k), 0);
    // les autres joueurs (positions actuelles) sont masqués ; seule la victime est rejouée
    for (const o of this.others.values()) o.ch.root.visible = false;
    const va = a.v, vb = b.v || a.v, g = kc.ghost.root;
    if (va) {
      g.visible = true;
      g.position.set(L3(va[0], vb[0]), L3(va[1], vb[1]), L3(va[2], vb[2]));
      g.rotation.y = lerpAngle(va[3], vb[3], k);
      const dead = el >= kc.dur, kd = dead ? Math.min(1, (el - kc.dur) / 0.45) : 0;
      if (dead) poseDead(kc.ghost, kd); else this.poseGhost(kc.ghost, dt, [g.position.x, g.position.y, g.position.z], g.rotation.y, 0, false);
      g.rotation.x = kd * kd * (1.6 - 0.6 * kd) * Math.PI / 2;
    } else g.visible = false;
    // tirs du tueur pendant la séquence
    const shots = kc.m.shots || [];
    while (kc.shotIdx < shots.length && shots[kc.shotIdx][0] <= t) {
      const [, w, end] = shots[kc.shotIdx++];
      const def = WEAPONS[w];
      if (def && def.type !== 'melee' && Array.isArray(end)) {
        const from = this.camera.position.clone().add(new THREE.Vector3(0, -0.15, 0));
        this.addTracer(from, new THREE.Vector3(...end));
        this.addImpact(end, '#ffe0a0');
      }
      SFX.playShot(def ? (def.type === 'pistol' ? 'pistol' : def.type) : 'rifle', null);
    }
    $('kc-prog').style.width = Math.min(100, el / kc.dur * 100) + '%';
  }

  // ---- marqueurs de position (clic molette) ----
  addMark(m) {
    if (!Array.isArray(m.p) || m.p.length !== 3) return;
    this.marks = this.marks || [];
    const old = this.marks.findIndex(k => k.i === m.i); // un seul marqueur par joueur
    if (old >= 0) this.removeMark(old);
    if (this.marks.length >= 8) this.removeMark(0);
    const col = m.d ? '#ff4f6d' : (m.i === this.myId ? '#ffe14d' : ALLY);
    const g = new THREE.Group();
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 30, 6, 1, true), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.45, depthWrite: false, blending: THREE.AdditiveBlending }));
    beam.position.y = 15; g.add(beam);
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.35, 0.55, 24), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.06; g.add(ring);
    g.position.set(m.p[0], m.p[1], m.p[2]);
    this.scene.add(g);
    const el = document.createElement('div');
    el.className = 'mark-tag' + (m.d ? ' danger' : '');
    el.style.setProperty('--mc', col);
    el.innerHTML = `<div class="mi">${m.d ? '⚠' : '◆'}</div><div class="mn">${esc(m.i === this.myId ? '' : m.n || '')}</div><div class="md"></div>`;
    $('hud').appendChild(el);
    const t0 = performance.now() / 1000;
    this.marks.push({ i: m.i, p: m.p, d: m.d, t0, end: t0 + (m.d ? 5 : 8), g, ring, el });
    SFX.playPing(m.i === this.myId ? null : m.p, !!m.d);
    if (m.i !== this.myId) this.caption(m.d ? 'Danger signalé' : 'Position signalée', m.p, 'ping', 0, 1);
  }
  removeMark(idx) {
    const k = this.marks[idx];
    if (!k) return;
    this.scene.remove(k.g); k.g.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); });
    k.el.remove();
    this.marks.splice(idx, 1);
  }
  updateMarks(now) {
    if (!this.marks?.length) return;
    const w = innerWidth, h = innerHeight, v = new THREE.Vector3();
    const eye = this.camera.position;
    for (let i = this.marks.length - 1; i >= 0; i--) {
      const k = this.marks[i];
      if (now > k.end || this.ended) { this.removeMark(i); continue; }
      const age = now - k.t0;
      k.ring.scale.setScalar(1 + (age * 1.5 % 1) * 1.6);
      k.ring.material.opacity = 0.8 * (1 - (age * 1.5 % 1));
      v.set(k.p[0], k.p[1] + 0.6, k.p[2]).project(this.camera);
      const behind = v.z > 1;
      let x = (v.x * 0.5 + 0.5) * w, y = (-v.y * 0.5 + 0.5) * h;
      if (behind) { x = w - x; y = h - 40; }
      const off = behind || x < 30 || x > w - 30 || y < 30 || y > h - 30;
      x = Math.max(30, Math.min(w - 30, x)); y = Math.max(30, Math.min(h - 30, y));
      k.el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`;
      k.el.classList.toggle('edge', off);
      k.el.style.opacity = now > k.end - 0.6 ? Math.max(0, (k.end - now) / 0.6) : 1;
      k.el.querySelector('.md').textContent = Math.round(Math.hypot(k.p[0] - eye.x, k.p[1] - eye.y, k.p[2] - eye.z)) + ' m';
    }
  }

  drawMinimap() {
    const c = $('minimap'), g = c.getContext('2d');
    const { s, ox, oy } = this.miniXf;
    const P = (x, z) => [ox + (x / CELL) * s, oy + (z / CELL) * s];
    g.clearRect(0, 0, 220, 220);
    // mini-carte tournante et zoomée autour du joueur (la grande carte montre toujours tout)
    const big = c.classList.contains('big'), Lp = this.local.pos;
    const rot = !big && ST().minimapRotate && this.me?.al, zoom = big ? 1 : (ST().minimapZoom || 1);
    g.save();
    if (rot || zoom > 1.01) { const [px, py] = P(Lp[0], Lp[2]); g.translate(110, 110); if (rot) g.rotate(this.local.yaw); g.scale(zoom, zoom); g.translate(-px, -py); }
    g.drawImage(this.miniBase, 0, 0);
    const snap = this.snap;
    if (!snap) { g.restore(); return; }
    // coéquipiers éliminés pendant la manche (15 s)
    const tn = performance.now() / 1000;
    this.allyDeaths = this.allyDeaths.filter(d => tn - d.t < 15);
    for (const d of this.allyDeaths) { const [x, y] = P(d.p[0], d.p[2]); g.strokeStyle = ALLY; g.globalAlpha = 0.9 - (tn - d.t) / 25; g.lineWidth = 2; g.beginPath(); g.moveTo(x - 4, y - 4); g.lineTo(x + 4, y + 4); g.moveTo(x + 4, y - 4); g.lineTo(x - 4, y + 4); g.stroke(); g.globalAlpha = 1; }
    // Battle Royale : coffres fermés, zone actuelle et prochaine
    if (this.mode === 'br') {
      if (snap.bus) { const [ax, ay] = P(snap.bus.a[0], snap.bus.a[1]), [bx, by] = P(snap.bus.b[0], snap.bus.b[1]), [px, py] = P(snap.bus.p[0], snap.bus.p[1]); g.setLineDash([5, 4]); g.strokeStyle = 'rgba(255,207,90,.8)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke(); g.setLineDash([]); g.fillStyle = '#ffcf5a'; g.beginPath(); g.arc(px, py, 4, 0, 7); g.fill(); }
      for (const d of this.dispMeshes || []) { const [x, y] = P(d.position.x, d.position.z); g.fillStyle = d.userData.cd ? '#ff6b7d' : '#3dffa8'; g.fillRect(x - 1, y - 4, 2, 8); g.fillRect(x - 4, y - 1, 8, 2); }
      for (const c of this.chestMeshes) if (!c.userData.open) { const [x, y] = P(c.position.x, c.position.z); g.fillStyle = '#ffcf5a'; g.fillRect(x - 2.5, y - 2.5, 5, 5); }
      const z = snap.zone;
      if (z) {
        const [cx, cy] = P(z.c[0], z.c[1]), R = (z.r / CELL) * s;
        g.save(); g.fillStyle = 'rgba(120,40,200,.35)'; g.beginPath(); g.rect(-2000, -2000, 4400, 4400); g.arc(cx, cy, Math.max(0.5, R), 0, Math.PI * 2, true); g.fill('evenodd'); g.restore();
        g.strokeStyle = '#c58bff'; g.lineWidth = 2; g.beginPath(); g.arc(cx, cy, Math.max(0.5, R), 0, 7); g.stroke();
        if (z.nr > 0 && z.nr < z.r - 0.5) { const [nx, ny] = P(z.nc[0], z.nc[1]); g.setLineDash([4, 3]); g.strokeStyle = '#ffffff'; g.lineWidth = 1.5; g.beginPath(); g.arc(nx, ny, (z.nr / CELL) * s, 0, 7); g.stroke(); g.setLineDash([]); }
      }
    }
    // armes au sol
    for (const d of this.dropMeshes.values()) { const [x, y] = P(d.position.x, d.position.z); g.fillStyle = '#ffd84a'; g.fillRect(x - 2, y - 2, 4, 4); }
    for (const sm of this.smokeMeshes.values()) { const [x, y] = P(sm.position.x, sm.position.z); g.fillStyle = 'rgba(200,205,230,.75)'; g.beginPath(); g.arc(x, y, (sm.userData.r / CELL) * s, 0, 7); g.fill(); }
    for (const f of this.fireMeshes.values()) { const [x, y] = P(f.position.x, f.position.z); g.fillStyle = f.userData.kind === 'shock' ? 'rgba(63,208,255,.5)' : f.userData.kind === 'frost' ? 'rgba(158,231,255,.45)' : 'rgba(255,110,40,.5)'; g.beginPath(); g.arc(x, y, (f.userData.disc.geometry.parameters.radius / CELL) * s, 0, 7); g.fill(); }
    for (const w of this.wallMeshes.values()) { const b = w.userData.box; const [x1, y1] = P(b.min[0], b.min[2]); const [x2, y2] = P(b.max[0], b.max[2]); g.fillStyle = '#9ef0ff'; g.fillRect(x1, y1, Math.max(2, x2 - x1), Math.max(2, y2 - y1)); }
    if (snap.ph === 'planted' && snap.core.p) {
      // zone de danger du Noyau : cercle de l'explosion, l'anneau intérieur se resserre jusqu'à l'explosion
      const [x, y] = P(snap.core.p[0], snap.core.p[2]), R = (ROUND.explosionRadius / CELL) * s;
      const left = Math.max(0, Math.min(1, snap.core.f / (ROUND.fuseTime || 40)));
      const pulse = 0.5 + 0.5 * Math.sin(performance.now() / (snap.core.f < 10 ? 80 : 200));
      g.fillStyle = `rgba(255,47,109,${0.10 + 0.08 * pulse})`; g.beginPath(); g.arc(x, y, R, 0, 7); g.fill();
      g.strokeStyle = 'rgba(255,47,109,.85)'; g.lineWidth = 1.5; g.beginPath(); g.arc(x, y, R, 0, 7); g.stroke();
      g.strokeStyle = '#ffcf5a'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, Math.max(3, R * left), 0, 7); g.stroke();
    }
    for (const pm of this.projMeshes.values()) { const [x, y] = P(pm.position.x, pm.position.z); g.fillStyle = '#ff9a3d'; g.beginPath(); g.arc(x, y, 3, 0, 7); g.fill(); g.strokeStyle = 'rgba(255,154,61,.5)'; g.lineWidth = 1; g.beginPath(); g.arc(x, y, 7, 0, 7); g.stroke(); }
    if (snap.core.p) { const [x, y] = P(snap.core.p[0], snap.core.p[2]); g.fillStyle = '#ff2f6d'; g.save(); g.translate(x, y); g.rotate(Math.PI / 4); g.fillRect(-4, -4, 8, 8); g.restore(); }
    const tnow = performance.now() / 1000;
    const me = this.roster.get(this.myId);
    if (this.deathMark && tnow - this.deathMark.t < 20) { const [x, y] = P(this.deathMark.p[0], this.deathMark.p[2]); g.strokeStyle = '#ff4f6d'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(x - 5, y - 5); g.lineTo(x + 5, y + 5); g.moveTo(x + 5, y - 5); g.lineTo(x - 5, y + 5); g.stroke(); }
    for (const k of this.marks || []) { const [x, y] = P(k.p[0], k.p[2]); g.strokeStyle = k.d ? '#ff4f6d' : '#ffe14d'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y - 6); g.lineTo(x + 5, y); g.lineTo(x, y + 6); g.lineTo(x - 5, y); g.closePath(); g.stroke(); }
    for (const o of this.others.values()) {
      const st = o.cur;
      if (!st || !st.al) continue;
      const enemy = this.isEnemyId(o.id);
      // ennemi seulement entendu (pas) : cercle pâle
      if (st.au) { if (enemy && ST().heardOnMap) { const [x, y] = P(st.p[0], st.p[2]); g.strokeStyle = ST().enemyColor; g.globalAlpha = 0.55; g.lineWidth = 1.5; g.beginPath(); g.arc(x, y, 6 + Math.sin(tn * 6) * 1.5, 0, 7); g.stroke(); g.globalAlpha = 1; } continue; }
      if (enemy && !this.visibleEnemies.has(o.id) && !(tnow - (this.shotSeen.get(o.id) || -9) < 0.8)) continue;
      const [x, y] = P(st.p[0], st.p[2]);
      g.fillStyle = enemy ? ST().enemyColor : ALLY;
      g.beginPath(); g.arc(x, y, 4, 0, 7); g.fill();
      if (!enemy && st.cr) { g.strokeStyle = '#ff2f6d'; g.lineWidth = 2; g.stroke(); }
    }
    if (this.me?.al) {
      const L = this.local;
      const [x, y] = P(L.pos[0], L.pos[2]);
      g.save(); g.translate(x, y); g.rotate(-L.yaw);
      g.fillStyle = 'rgba(255,255,255,.12)';
      g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 28, -Math.PI / 2 - 0.55, -Math.PI / 2 + 0.55); g.closePath(); g.fill();
      g.fillStyle = '#fff'; g.beginPath(); g.moveTo(0, -7); g.lineTo(5, 5); g.lineTo(-5, 5); g.closePath(); g.fill();
      if (this.self?.cr) { g.strokeStyle = '#ff2f6d'; g.lineWidth = 2; g.stroke(); }
      g.restore();
    }
    g.restore();
    void me;
  }

  // conseil d'entraînement selon tes chiffres de la partie (1.26)
  drillAdvice() {
    const me = this.snap?.players?.find(p => p.i === this.myId);
    if (!me || this.range) return null;
    if (me.ac != null && me.ac < 25) return { drill: 'aim', text: `Ta précision n'était que de <b>${me.ac} %</b>. Entraîne-toi sur des cibles fixes : vise avant de tirer, en rafales courtes.` };
    if ((me.k || 0) >= 3 && me.hs != null && me.hs < 20) return { drill: 'hs', text: `Seulement <b>${me.hs} %</b> de tes éliminations à la tête. Exercice « têtes uniquement » : garde ton viseur à hauteur de tête.` };
    if ((me.d || 0) >= 6 && (me.d || 0) > (me.k || 0) * 1.6) return { drill: 'aim', text: `Tu perds beaucoup de duels (<b>${me.k}</b> éliminations pour <b>${me.d}</b> morts). Quelques minutes de défi de visée pour gagner en vitesse.` };
    return null;
  }
  onMatchEnd(m) {
    this.ended = true;
    { const adv = this.drillAdvice(), box = $('end-drill');
      if (box) { box.innerHTML = adv ? `<div class="ev-title">CONSEIL D'ENTRAÎNEMENT</div><p>${adv.text}</p><button class="btn small primary" data-drill="${adv.drill}">🎯 M'ENTRAÎNER APRÈS LA PARTIE</button>` : '';
        box.onclick = e => { const b = e.target.closest('[data-drill]'); if (!b) return; try { localStorage.setItem('eclipse_drill', b.dataset.drill); localStorage.setItem('eclipse_go_range', '1'); } catch { /* */ } b.disabled = true; b.textContent = '✔ CHAMP DE TIR AU RETOUR AU MENU'; }; } }
    $('click-to-play').style.display = 'none';
    this.unlock();
    this.toggleBuy(false);
    this.showScoreboard(false);
    const meR = this.roster.get(this.myId);
    const mine = m.stats.find(s => s.id === this.myId) || { kills: 0, deaths: 0, assists: 0 };
    const win = isFfa(m.mode) ? m.winner === this.myId : m.winner === meR?.team;
    const reward = m.rewards?.[this.myId] ?? 0;
    if (m.mode === 'br') { if ((mine.place || 99) <= 3 && (mine.place || 99) > 1) this.medalClip('brTop3'); } else if (win) this.medalClip('matchWin');
    if (this.isGuest) { profile.eclats += reward; save(); addGuestGame(); }
    this.coach?.destroy();
    void mine;
    $('end-title').textContent = win ? 'VICTOIRE' : 'DÉFAITE';
    $('end-title').className = 'end-title ' + (win ? 'win' : 'lose');
    if (m.mode === 'br') { const pl = mine.place || 1; $('end-title').textContent = pl === 1 ? 'VICTOIRE ROYALE' : `TOP ${pl}`; $('end-score').textContent = `${pl === 1 ? 'Dernier survivant' : `Vainqueur : ${this.nameOf(m.winner)}`} · ${mine.kills} élimination(s)`; }
    else if (isFfa(m.mode)) $('end-score').textContent = `Vainqueur : ${this.nameOf(m.winner)}`;
    else { const a = m.score[meR?.team] ?? 0, b = m.score[meR?.team === 'alpha' ? 'beta' : 'alpha'] ?? 0; $('end-score').textContent = `${a} — ${b}`; }
    $('end-reward').innerHTML = `<span class="gem"></span> +${reward} Éclats`;
    const mvp = m.stats.find(s => s.id === m.mvp);
    $('end-mvp').innerHTML = mvp ? `<span class="mvp-badge">MVP</span> ${agentIconHTML(mvp.agent, 'sm')} <b>${esc(mvp.name)}</b> <span class="muted">${mvp.score} pts · ${mvp.kills}/${mvp.deaths}/${mvp.assists} · ${mvp.dmg} dégâts</span>` : '';
    $('end-progress').innerHTML = this.isGuest ? '<div class="end-acc"><p>Crée un compte gratuit pour gagner de l\'XP, monter de niveau et garder tes statistiques.</p><button class="btn primary" id="end-account" type="button">CRÉER MON COMPTE</button></div>' : '<div class="muted">Calcul de la progression…</div>';
    if ($('end-account')) $('end-account').onclick = () => { window.onbeforeunload = null; goRegister(); };
    const pct = (a, b) => b ? Math.round(a / b * 100) + ' %' : '—';
    const wn = id => WEAPONS[id]?.name || { fire: 'Feu', shock: 'Électricité', frost: 'Givre', trap: 'Piège', fall: 'Chute', bash: 'Coup de crosse', zone: 'Zone', nade: 'Grenade', bleed: 'À terre' }[id] || '—';
    const rows = m.stats.slice().sort((a, b) => b.score - a.score).map(s => `<div class="sb-row end-row ${s.id === this.myId ? 'me' : ''}" style="--c:${AGENTS[s.agent]?.color}">${agentIconHTML(s.agent, 'sm')}<span>${esc(this.nameOf(s.id) === '???' ? s.name : this.nameOf(s.id))}${s.id === m.mvp ? ' <span class="mvp-badge small">MVP</span>' : ''}</span><span>${s.score}</span><span>${s.kills}/${s.deaths}/${s.assists}</span><span>${s.dmg ?? ''}</span><span>${pct(s.hs || 0, s.kills)}</span><span>${pct(s.hits || 0, s.shots)}</span><span>${s.best || 0}</span><span class="small">${esc(wn(s.fav))}</span></div>`).join('');
    $('end-stats').innerHTML = `<div class="sb-row end-row head"><span></span><span>JOUEUR</span><span>SCORE</span><span>É/M/A</span><span>DÉG.</span><span>TÊTE</span><span>PRÉCISION</span><span>SÉRIE</span><span>ARME FAVORITE</span></div>${rows}`;
    this.myVote = null; this.myRematch = false;
    // recommander un joueur de la partie (comptes uniquement)
    if (!this.isGuest) {
      const others = m.stats.filter(x => x.id !== this.myId && !x.bot);
      if (others.length) {
        const box = document.createElement('div'); box.className = 'end-endorse';
        box.innerHTML = `<div class="ev-title">RECOMMANDER UN JOUEUR</div>${others.map(x => `<div class="ee-row"><b>${esc(this.nameOf(x.id) === '???' ? x.name : this.nameOf(x.id))}</b>${[['fairplay', '🤝 Fair-play'], ['leader', '🎖 Meneur'], ['equipier', '💪 Coéquipier']].map(([k, l]) => `<button class="btn small ghost" data-end="${k}" data-n="${esc(x.name)}">${l}</button>`).join('')}</div>`).join('')}`;
        box.onclick = e => { const b = e.target.closest('[data-end]'); if (!b) return; this.net.send('endorse', { name: b.dataset.n, kind: b.dataset.end }); b.parentElement.querySelectorAll('button').forEach(x => { x.disabled = true; }); b.classList.add('primary'); };
        $('end-stats').after(box);
      }
    }
    $('end-screen').classList.add('show');
    document.dispatchEvent(new CustomEvent('eclats-changed'));
  }

  // progression de fin de partie (XP, niveau, quêtes, succès, Elo)
  onSummary(m) {
    if (!m.summary) return;
    this.lastSummary = m;
    const s = m.summary;
    const parts = [`<div class="ep-row"><b class="xp">+${s.xp + s.questXp} XP</b>${s.questXp ? ` <span class="muted">(dont ${s.questXp} de quêtes)</span>` : ''}${s.acc != null ? ` · précision ${s.acc} %` : ''}${s.eloDelta != null ? ` · Elo <b class="${s.eloDelta >= 0 ? 'up' : 'down'}">${s.eloDelta >= 0 ? '+' : ''}${s.eloDelta}</b> (${s.elo})` : ''}</div>`];
    if (s.streakBonus) parts.push(`<div class="ep-row">🔥 Série de ${s.winStreak} victoires : +${Math.round(s.streakBonus * 100)} % d'XP</div>`);
    if (s.level > s.levelBefore) parts.push(`<div class="ep-row lvlup">NIVEAU ${s.level} ATTEINT ! <span class="gem small"></span> +${s.levelEclats}${s.skins.length ? ` · skin débloqué : ${s.skins.map(esc).join(', ')}` : ''}</div>`);
    for (const q of s.questsDone) parts.push(`<div class="ep-row quest">✔ Quête terminée : ${esc(q.label)} <span class="gem small"></span> +${q.eclats} · +${q.xp} XP</div>`);
    for (const a of s.achievements) parts.push(`<div class="ep-row ach">🏆 Succès : ${esc(a.label)} <span class="gem small"></span> +${a.reward}${a.title ? ` · titre « ${esc(a.title)} »` : ''}</div>`);
    $('end-progress').innerHTML = parts.join('') + '<div id="end-pass"></div>';
    // 1.79 : le pass de combat se remplit (barre, paliers débloqués, bouton « Réclamer »)
    const pm = this.passMsg;
    if (pm?.afterMatch && pm.pass) passEndPanel($('end-pass'), pm, { cue: k => { try { SFX.playCue?.(k); } catch { /* */ } }, onClaim: () => this.net.send('passClaimAll'), onOpen: () => window.dispatchEvent(new CustomEvent('eclipse:openpass')) });
    $('end-reward').innerHTML = `<span class="gem"></span> +${s.eclatsTotal} Éclats au total`;
    if (s.level > s.levelBefore) SFX.playLevelUp();
  }

  leave() {
    this.net.send('leaveMatch');
    this.destroy();
    this.onExit && this.onExit('left');
  }

  destroy() {
    if (window.__eclipseGame === this) delete window.__eclipseGame;
    document.body.classList.remove("settings-open");
    if (this.destroyed) return;
    this.destroyed = true;
    cancelAnimationFrame(this.raf);
    try { this.gov?.end(); } catch { /* */ }
    try { this.evDeco?.dispose(); } catch { /* */ }
    window.onbeforeunload = null;
    window.removeEventListener('keydown', this._kd);
    window.removeEventListener('keyup', this._ku);
    window.removeEventListener('mousemove', this._mm);
    window.removeEventListener('mousedown', this._md);
    window.removeEventListener('mouseup', this._mu);
    window.removeEventListener('wheel', this._wheel);
    window.removeEventListener('contextmenu', this._ctx);
    window.removeEventListener('resize', this._onResize);
    document.removeEventListener('pointerlockchange', this._plc);
    document.removeEventListener('settings-changed', this._sc);
    for (const u of this.unsubs) u();
    this.touch?.destroy(); this.coach?.destroy();
    if (pad.game === this) pad.attach(null);
    while (this.marks?.length) this.removeMark(0);
    this.composer?.dispose?.(); this.composer = null;
    this.endKillcam();
    // 1.61.1 : tout ce que la partie a ajouté à l'écran disparaît avec elle (avant : la zone et le panneau spectateur restaient dans les parties suivantes)
    for (const id of ['chal', 'dmg-report', 'buffs', 'ammo-warn', 'alive-count', 'br-zone', 'br-shop', 'spec-loadout', 'round-sum', 'match-prog', 'react-hint', 'react-recv', 'troll-badge', 'buy-extra']) $(id)?.remove();
    $('death-info').innerHTML = ''; $('core-hint').textContent = ''; $('core-hint').classList.remove('warn');
    document.body.classList.remove('br-out', 'spectating', 'dead', 'br-shop-open');
    $('minimap').classList.remove('big'); $('crosshair').classList.remove('on-enemy');
    if (this.spec) { this.spec.ghost && this.scene.remove(this.spec.ghost.root); document.body.classList.remove('spectating'); $('spec-panel')?.remove(); }
    if (document.pointerLockElement) { this.expectUnlock = true; document.exitPointerLock(); }
    try { this.trails?.dispose(); } catch { /* */ }
    for (const k of [...(this.sprays?.keys() || [])]) this.removeSpray(k);
    this.scene.traverse(o => { if (o.geometry) o.geometry.dispose(); });
    this.renderer.dispose();
    $('game').classList.remove('active');
    for (const id of ['end-screen', 'scoreboard', 'buy-menu', 'pause-menu', 'settings-overlay', 'report-overlay', 'radio-menu']) $(id).classList.remove('show');
    $('scope-overlay').style.display = 'none';
    $('crosshair').style.display = 'block';
  }
}
