// Sons synthétisés (WebAudio). Son 3D (1.23) : rendu HRTF (devant/derrière, hauteur, idéal au casque),
// sons étouffés derrière les murs et sons lointains plus sourds. Repli en stéréo simple si désactivé.
let ctx = null, master = null, noiseBuf = null;
let volume = 0.6;
// volumes par catégorie (Paramètres → Audio)
const CATS = ['weapons', 'steps', 'abilities', 'ui', 'notif'];
const catVol = { weapons: 1, steps: 1, abilities: 1, ui: 1, notif: 1 };
const catNode = {};
const C = name => catNode[name] || master;
export function setCategoryVolume(name, v) { catVol[name] = v; if (catNode[name]) catNode[name].gain.value = v; }
const listener = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 };
// son 3D (HRTF + murs) retiré en 1.27.1 : son stéréo gauche/droite seulement
let use3d = false, occlusionFn = null, activeHrtf = 0;
const MAX_HRTF = 24; // au-delà (grosse fusillade), les sons suivants passent en stéréo simple pour ménager le processeur
export function set3D() { use3d = false; }
export const is3D = () => use3d;
// le jeu fournit une fonction pos → true si un mur sépare le joueur du son
export function setOcclusion() { occlusionFn = null; }

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  ctx = new (window.AudioContext || window.webkitAudioContext)();
  master = ctx.createGain(); master.gain.value = muted ? 0 : volume; master.connect(ctx.destination);
  for (const n of CATS) { catNode[n] = ctx.createGain(); catNode[n].gain.value = catVol[n]; catNode[n].connect(master); }
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 1.5, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  setTimeout(() => { for (const s of ['hit', 'kill']) if (customSrc[s]) decodeCustom(s); }, 0); // MP3 importés (1.29)
}
export function setVolume(v) { volume = v; if (master) master.gain.value = muted ? 0 : v; }
// touche « couper tout le son » (1.15) : coupe le volume général sans toucher au réglage
let muted = false;
export function toggleMute() { muted = !muted; if (master) master.gain.value = muted ? 0 : volume; if (muted && typeof speechSynthesis !== 'undefined') try { speechSynthesis.cancel(); } catch { /* */ } return muted; }
export const isMuted = () => muted;
export function setListener(p, yaw, pitch = 0) {
  if (!p || !Number.isFinite(p[0]) || !Number.isFinite(p[1]) || !Number.isFinite(p[2]) || !Number.isFinite(yaw) || !Number.isFinite(pitch)) return;
  listener.x = p[0]; listener.y = p[1]; listener.z = p[2]; listener.yaw = yaw; listener.pitch = pitch;
  const L = ctx?.listener; if (!L) return;
  // regard : yaw 0 = vers -z, droite = +x (même repère que la caméra)
  const cp = Math.cos(pitch), fx = -Math.sin(yaw) * cp, fy = Math.sin(pitch), fz = -Math.cos(yaw) * cp;
  const ux = Math.sin(yaw) * Math.sin(pitch), uy = cp, uz = Math.cos(yaw) * Math.sin(pitch);
  if (L.positionX) {
    L.positionX.value = p[0]; L.positionY.value = p[1]; L.positionZ.value = p[2];
    L.forwardX.value = fx; L.forwardY.value = fy; L.forwardZ.value = fz; L.upX.value = ux; L.upY.value = uy; L.upZ.value = uz;
  } else if (L.setPosition) { L.setPosition(p[0], p[1], p[2]); L.setOrientation(fx, fy, fz, ux, uy, uz); }
}

function out(pos, maxDist = 60, cat = 'weapons') {
  const g = ctx.createGain();
  if (!pos) { g.connect(C(cat)); return g; } // sons du joueur lui-même : non spatialisés
  const dx = pos[0] - listener.x, dy = (pos[1] || 0) - listener.y, dz = pos[2] - listener.z;
  const d = Math.hypot(dx, dz, dy);
  if (!Number.isFinite(d)) { g.connect(C(cat)); return g; }
  let vol = Math.max(0, 1 - d / maxDist) ** 1.6;
  if (vol < 0.002) return g; // trop loin : inaudible, rien à brancher
  let occluded = false;
  try { occluded = !!(occlusionFn && d > 1.5 && occlusionFn(pos)); } catch { /* */ }
  if (occluded) vol *= 0.5;
  g.gain.value = vol;
  // l'air et les murs atténuent surtout les aigus : son lointain plus sourd, son derrière un mur étouffé
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 0.5;
  lp.frequency.value = occluded ? 850 : Math.max(2600, 18000 - (d / maxDist) * 15500);
  g.connect(lp);
  if (use3d && ctx.createPanner && activeHrtf < MAX_HRTF) {
    const p = ctx.createPanner();
    p.panningModel = 'HRTF'; p.distanceModel = 'linear'; p.rolloffFactor = 0; p.refDistance = 1; p.maxDistance = 100000; // le volume selon la distance est déjà géré au-dessus
    if (p.positionX) { p.positionX.value = pos[0]; p.positionY.value = pos[1] || 0; p.positionZ.value = pos[2]; } else p.setPosition(pos[0], pos[1] || 0, pos[2]);
    lp.connect(p); p.connect(C(cat));
    activeHrtf++; setTimeout(() => { activeHrtf--; try { p.disconnect(); } catch { /* */ } }, 2500);
    return g;
  }
  const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
  if (pan) {
    const ang = Math.atan2(dx, -dz) + listener.yaw; // angle relatif
    pan.pan.value = Math.max(-1, Math.min(1, Math.sin(ang) * Math.min(1, d / 3)));
    lp.connect(pan); pan.connect(C(cat));
  } else lp.connect(C(cat));
  return g;
}
function noise(dest, t, dur, freq, q = 1, type = 'bandpass', gain = 1, decay = 4) {
  const src = ctx.createBufferSource(); src.buffer = noiseBuf;
  const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(f); f.connect(g); g.connect(dest);
  src.start(t, Math.random()); src.stop(t + dur + 0.05);
  return f;
}
function tone(dest, t, dur, f0, f1, type = 'sine', gain = 0.5) {
  const o = ctx.createOscillator(); o.type = type;
  o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
  const g = ctx.createGain(); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + 0.02);
}

const SHOT = {
  pistol: { f: 1800, d: 0.18, thump: 140, g: 0.7 },
  smg: { f: 2200, d: 0.12, thump: 160, g: 0.55 },
  shotgun: { f: 900, d: 0.4, thump: 90, g: 1 },
  rifle: { f: 1400, d: 0.22, thump: 110, g: 0.8 },
  sniper: { f: 700, d: 0.7, thump: 60, g: 1.1 },
  melee: { f: 3500, d: 0.08, thump: 0, g: 0.3 },
};
export function playShot(type, pos) {
  if (!ctx) return;
  const s = SHOT[type] || SHOT.rifle;
  const t = ctx.currentTime;
  const o = out(pos, type === 'sniper' ? 140 : 100);
  noise(o, t, s.d, s.f, 0.8, 'bandpass', s.g * 1.4);
  noise(o, t, s.d * 0.4, 5000, 0.5, 'highpass', s.g * 0.5);
  if (s.thump) tone(o, t, s.d * 0.7, s.thump * 2, s.thump * 0.5, 'triangle', s.g * 0.8);
}
// pas (1.26) : le son dépend de la surface (sable, neige, mousse, métal, caisse en bois, pierre)
export function playStep(pos, self = false, surface = 'stone') {
  if (!ctx) return;
  const t = ctx.currentTime;
  const o = out(pos, 32, 'steps');
  const g = self ? 0.18 : 0.6;
  switch (surface) {
    case 'sand': noise(o, t, 0.13, 380, 1, 'lowpass', g * 0.9); noise(o, t, 0.08, 4200, 0.7, 'highpass', g * 0.12); break;
    case 'snow': noise(o, t, 0.11, 1700, 0.9, 'bandpass', g * 0.75); noise(o, t + 0.015, 0.06, 5200, 0.7, 'highpass', g * 0.18); break;
    case 'moss': noise(o, t, 0.1, 300, 1.2, 'lowpass', g * 0.7); break;
    case 'metal': noise(o, t, 0.06, 2600, 6, 'bandpass', g * 0.55); tone(o, t, 0.09, 950, 720, 'triangle', g * 0.06); break;
    case 'wood': noise(o, t, 0.08, 720, 1.4, 'lowpass', g * 0.85); tone(o, t, 0.07, 150, 90, 'sine', g * 0.25); break;
    default: noise(o, t, 0.09, self ? 500 : 650, 1.5, 'lowpass', g);
  }
}
export function playHit(head, kill) {
  if (!ctx) return;
  const t = ctx.currentTime;
  if (kill) { tone(C('ui'), t, 0.25, 900, 1400, 'square', 0.12); tone(C('ui'), t + 0.08, 0.3, 1400, 1800, 'sine', 0.2); }
  else if (head) tone(C('ui'), t, 0.12, 2400, 2000, 'sine', 0.25);
  else noise(C('ui'), t, 0.05, 3000, 2, 'bandpass', 0.35);
}
// son d'élimination au choix (1.15)
export function playKillSound(kind) {
  if (!ctx) return; const t = ctx.currentTime, o = C('ui');
  if (kind === 'ding') { tone(o, t, 0.5, 1760, 1760, 'sine', 0.22); tone(o, t, 0.5, 2637, 2637, 'sine', 0.08); }
  else if (kind === 'coin') { tone(o, t, 0.09, 988, 988, 'square', 0.1); tone(o, t + 0.08, 0.35, 1319, 1319, 'square', 0.1); }
  else if (kind === 'bell') { [1047, 1568, 2093].forEach((f, i) => tone(o, t, 0.9 - i * 0.2, f, f * 0.995, 'sine', 0.12 / (i + 1))); }
  else if (kind === 'laser') { tone(o, t, 0.25, 2400, 300, 'sawtooth', 0.09); }
}
export function playHurt() { if (!ctx) return; noise(C('weapons'), ctx.currentTime, 0.15, 300, 1, 'lowpass', 0.6); }
export function playReload() {
  if (!ctx) return;
  const t = ctx.currentTime;
  noise(C('weapons'), t, 0.05, 2500, 3, 'bandpass', 0.3);
  noise(C('weapons'), t + 0.35, 0.06, 1800, 3, 'bandpass', 0.35);
}
export function playClick() { if (!ctx) return; noise(C('weapons'), ctx.currentTime, 0.03, 4000, 4, 'bandpass', 0.2); }
export function playAbility(kind, pos) {
  if (!ctx) return;
  const t = ctx.currentTime;
  const o = out(pos, 50, 'abilities');
  switch (kind) {
    case 'dash': case 'blink': noise(o, t, 0.3, 800, 0.6, 'bandpass', 0.6); tone(o, t, 0.25, 300, 1200, 'sine', 0.2); break;
    case 'heal': case 'fortress': tone(o, t, 0.5, 500, 900, 'sine', 0.25); tone(o, t + 0.1, 0.5, 750, 1300, 'sine', 0.15); break;
    case 'recon': case 'hunt': for (let i = 0; i < 3; i++) tone(o, t + i * 0.12, 0.2, 1500, 1500, 'sine', 0.25); break;
    case 'wall': noise(o, t, 0.6, 2500, 0.5, 'highpass', 0.5); tone(o, t, 0.4, 200, 80, 'sawtooth', 0.15); break;
    case 'shield': tone(o, t, 0.35, 400, 800, 'triangle', 0.3); break;
    case 'invis': case 'phantom': tone(o, t, 0.6, 900, 200, 'sine', 0.25); break;
    case 'overdrive': tone(o, t, 0.6, 120, 600, 'sawtooth', 0.2); noise(o, t, 0.5, 600, 1, 'bandpass', 0.4); break;
    case 'haste': tone(o, t, 0.35, 250, 1100, 'sawtooth', 0.12); noise(o, t, 0.35, 1800, 0.8, 'bandpass', 0.35); break;
    case 'cryo': case 'blizzard': tone(o, t, 0.5, 2400, 900, 'sine', 0.2); noise(o, t, 0.6, 6000, 0.6, 'highpass', 0.35); break;
    case 'smoke': case 'megasmoke': case 'molotov': case 'flash': case 'firestorm': noise(o, t, 0.12, 2200, 2, 'bandpass', 0.35); tone(o, t, 0.1, 500, 300, 'triangle', 0.15); break;
    default: noise(o, t, 0.2, 1200, 1, 'bandpass', 0.4);
  }
}
export function playFlashBang(pos) { if (!ctx) return; const t = ctx.currentTime; const o = out(pos, 80, 'abilities'); noise(o, t, 0.5, 3000, 0.5, 'highpass', 1); tone(o, t, 0.3, 2000, 1500, 'sine', 0.3); }
export function playSmoke(pos) { if (!ctx) return; noise(out(pos, 50, 'abilities'), ctx.currentTime, 1.2, 900, 0.4, 'lowpass', 0.5); }
export function playFire(pos) { if (!ctx) return; noise(out(pos, 40, 'abilities'), ctx.currentTime, 0.8, 400, 0.4, 'lowpass', 0.6); }
export function playExplosion(pos) {
  if (!ctx) return;
  const t = ctx.currentTime;
  const o = out(pos, 200, 'abilities');
  noise(o, t, 2.2, 300, 0.5, 'lowpass', 1.5);
  tone(o, t, 1.5, 90, 30, 'sine', 1);
}
export function playBeep(pitch = 1) { if (!ctx) return; tone(C('ui'), ctx.currentTime, 0.08, 1800 * pitch, 1800 * pitch, 'square', 0.06); }
export function playUI(kind) {
  if (!ctx) return;
  const t = ctx.currentTime;
  if (kind === 'buy') tone(C('ui'), t, 0.1, 900, 1200, 'triangle', 0.2);
  else if (kind === 'roundStart') { tone(C('ui'), t, 0.25, 440, 440, 'triangle', 0.25); tone(C('ui'), t + 0.25, 0.4, 660, 660, 'triangle', 0.25); }
  else if (kind === 'win') [523, 659, 784].forEach((f, i) => tone(C('ui'), t + i * 0.12, 0.4, f, f, 'triangle', 0.25));
  else if (kind === 'lose') [392, 330, 262].forEach((f, i) => tone(C('ui'), t + i * 0.15, 0.45, f, f, 'triangle', 0.25));
  else if (kind === 'plant') { tone(C('ui'), t, 0.6, 300, 900, 'sawtooth', 0.12); }
  else tone(C('ui'), t, 0.06, 1200, 1200, 'sine', 0.12);
}

// ---- petits effets sonores supplémentaires ----
export function playFrost(pos) { if (!ctx) return; const t = ctx.currentTime; const o = out(pos, 45, 'abilities'); noise(o, t, 1, 7000, 0.5, 'highpass', 0.35); [2100, 2800, 3500].forEach((f, i) => tone(o, t + i * 0.07, 0.25, f, f * 0.9, 'sine', 0.08)); }
// marqueur de position (clic molette)
export function playPing(pos, danger = false) {
  if (!ctx) return; const t = ctx.currentTime; const o = pos ? out(pos, 400, 'notif') : C('notif');
  if (danger) { tone(o, t, 0.12, 1300, 1300, 'square', 0.1); tone(o, t + 0.14, 0.12, 1300, 1300, 'square', 0.1); }
  else { tone(o, t, 0.12, 1050, 1050, 'sine', 0.3); tone(o, t + 0.09, 0.22, 1570, 1570, 'sine', 0.25); }
}
// série d'éliminations : plus aigu à chaque kill
export function playStreak(n) {
  if (!ctx) return; const t = ctx.currentTime;
  const base = [0, 660, 784, 880, 1047, 1319][Math.min(5, n)] || 1319;
  for (let i = 0; i < Math.min(n, 5); i++) tone(C('ui'), t + i * 0.07, 0.18, base * (1 + i * 0.12), base * (1 + i * 0.12), 'triangle', 0.16);
}
// blague « coin-coin » : un tir qui cancane
// blague « pouet pouet » (1.81) : klaxon de clown à deux tons
export function playHonk(pos) {
  if (!ctx) return; const t = ctx.currentTime, o = pos ? out(pos, 60, 'weapons') : C('weapons');
  for (const [d, f0] of [[0, 520], [0.13, 390]]) {
    const osc = ctx.createOscillator(); osc.type = 'square'; osc.frequency.setValueAtTime(f0, t + d); osc.frequency.linearRampToValueAtTime(f0 * 0.94, t + d + 0.11);
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1800;
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t + d); g.gain.exponentialRampToValueAtTime(0.22, t + d + 0.015); g.gain.exponentialRampToValueAtTime(0.001, t + d + 0.12);
    osc.connect(f); f.connect(g); g.connect(o); osc.start(t + d); osc.stop(t + d + 0.13);
  }
}
export function playQuack(pos) {
  if (!ctx) return; const t = ctx.currentTime, o = pos ? out(pos, 60, 'weapons') : C('weapons');
  const osc = ctx.createOscillator(); osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(820, t); osc.frequency.exponentialRampToValueAtTime(420, t + 0.16);
  const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1100; f.Q.value = 3;
  const g = ctx.createGain(); g.gain.setValueAtTime(0.32, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
  osc.connect(f); f.connect(g); g.connect(o); osc.start(t); osc.stop(t + 0.22);
}
export function playEmpty() { if (!ctx) return; const t = ctx.currentTime; noise(C('weapons'), t, 0.025, 5000, 6, 'bandpass', 0.3); noise(C('weapons'), t + 0.05, 0.02, 3500, 6, 'bandpass', 0.2); }
export function playSwitch() { if (!ctx) return; const t = ctx.currentTime; noise(C('weapons'), t, 0.04, 2200, 3, 'bandpass', 0.22); noise(C('weapons'), t + 0.08, 0.05, 1400, 3, 'bandpass', 0.18); }
export function playJump(self = true) { if (!ctx) return; noise(C('steps'), ctx.currentTime, 0.08, 400, 1, 'lowpass', self ? 0.18 : 0.1); }
// glissade : frottement au sol (le sien, ou celui d'un autre joueur à sa position)
export function playSlide(pos = null) {
  if (!ctx) return;
  const t = ctx.currentTime, o = pos ? out(pos, 30, 'steps') : C('steps');
  noise(o, t, 0.55, 700, 0.6, 'bandpass', pos ? 0.35 : 0.3, 2.5);
  noise(o, t, 0.4, 2400, 0.8, 'highpass', pos ? 0.12 : 0.1, 3);
}
export function playLand(hard = false) { if (!ctx) return; const t = ctx.currentTime; noise(C('steps'), t, hard ? 0.18 : 0.1, 260, 1, 'lowpass', hard ? 0.55 : 0.28); }
export function playHeartbeat() { if (!ctx) return; const t = ctx.currentTime; tone(C('ui'), t, 0.12, 60, 40, 'sine', 0.5); tone(C('ui'), t + 0.18, 0.12, 55, 38, 'sine', 0.35); }
export function playLevelUp() { if (!ctx) return; const t = ctx.currentTime; [523, 659, 784, 1047].forEach((f, i) => tone(C('ui'), t + i * 0.09, 0.35, f, f, 'triangle', 0.22)); tone(C('ui'), t + 0.36, 0.6, 1568, 1568, 'sine', 0.12); }
// compte à rebours du salon de groupe (1.15)
export function playCountdown(go) { if (!ctx) return; const t = ctx.currentTime; tone(C('ui'), t, go ? 0.45 : 0.15, go ? 1320 : 880, go ? 1320 : 880, 'square', 0.08); }
export function playNotify() { if (!ctx) return; const t = ctx.currentTime; tone(C('notif'), t, 0.12, 880, 880, 'sine', 0.18); tone(C('notif'), t + 0.1, 0.18, 1320, 1320, 'sine', 0.15); }
export function playPromote() { if (!ctx) return; const t = ctx.currentTime; tone(C('ui'), t, 0.15, 600, 1200, 'square', 0.08); tone(C('ui'), t + 0.12, 0.25, 1200, 1200, 'triangle', 0.18); }
export function playWhoosh() { if (!ctx) return; const t = ctx.currentTime; noise(C('ui'), t, 0.6, 900, 0.7, 'bandpass', 0.5); tone(C('ui'), t, 0.5, 200, 60, 'sine', 0.25); }
export function playTick(last = false) { if (!ctx) return; tone(C('ui'), ctx.currentTime, 0.07, last ? 1400 : 1000, last ? 1400 : 1000, 'sine', 0.15); }
// rebond d'une grenade (1.28)
// 1.87 : graffiti : la bombe qu'on secoue puis le jet
export function playSpray(pos) { if (!ctx) return; const t = ctx.currentTime; const o = out(pos, 25, 'abilities'); noise(o, t, 0.035, 2600, 5, 'bandpass', 0.25); noise(o, t + 0.1, 0.035, 2600, 5, 'bandpass', 0.22); noise(o, t + 0.22, 0.6, 5200, 0.7, 'highpass', 0.3); }
export function playBounce(pos) { if (!ctx) return; const t = ctx.currentTime; const o = out(pos, 30, 'abilities'); noise(o, t, 0.06, 1800, 2, 'bandpass', 0.5); tone(o, t, 0.05, 900, 500, 'triangle', 0.12); }

// ---------- sons de touche et d'élimination au choix (1.29) ----------
// 10 sons de touche (le tir à la tête joue la même chose, plus aigu) et 10 sons d'élimination, synthétisés ici
// (aucun fichier à télécharger) ; chacun peut aussi être remplacé par un MP3 importé dans les paramètres.
export const HIT_PRESETS = [['pop', 'Pop'], ['cristal', 'Cristal'], ['tic', 'Tic'], ['bulle', 'Bulle'], ['metal', 'Métal'], ['goutte', 'Goutte'], ['arcade', 'Arcade'], ['velours', 'Velours'], ['eclat', 'Éclat'], ['basse', 'Basse']];
export const KILL_PRESETS = [['ding', 'Ding'], ['coin', 'Pièce'], ['bell', 'Cloche'], ['laser', 'Laser'], ['fanfare', 'Fanfare'], ['orbe', 'Orbe'], ['gong', 'Gong'], ['glitch', 'Glitch'], ['arpege', 'Arpège'], ['impact', 'Impact']];
export function playHitPreset(kind, head) {
  if (!ctx) return; const t = ctx.currentTime, o = C('ui'), k = head ? 1.5 : 1;
  switch (kind) {
    case 'custom': if (playCustom('hit', head ? 1.15 : 1)) return; break;
    case 'pop': tone(o, t, 0.07, 700 * k, 1300 * k, 'sine', 0.3); return;
    case 'cristal': tone(o, t, 0.18, 2600 * k, 2500 * k, 'sine', 0.16); tone(o, t, 0.12, 3900 * k, 3800 * k, 'sine', 0.06); return;
    case 'tic': noise(o, t, 0.025, 5200 * k, 6, 'bandpass', 0.5); return;
    case 'bulle': tone(o, t, 0.09, 400 * k, 1100 * k, 'sine', 0.28); tone(o, t + 0.04, 0.06, 900 * k, 1600 * k, 'sine', 0.12); return;
    case 'metal': tone(o, t, 0.16, 1250 * k, 1240 * k, 'triangle', 0.14); tone(o, t, 0.12, 3380 * k, 3360 * k, 'sine', 0.06); noise(o, t, 0.02, 6000, 3, 'highpass', 0.15); return;
    case 'goutte': tone(o, t, 0.1, 1800 * k, 600 * k, 'sine', 0.26); return;
    case 'arcade': tone(o, t, 0.05, 880 * k, 880 * k, 'square', 0.08); tone(o, t + 0.045, 0.06, 1320 * k, 1320 * k, 'square', 0.08); return;
    case 'velours': tone(o, t, 0.14, 520 * k, 480 * k, 'sine', 0.3); noise(o, t, 0.05, 900, 1, 'lowpass', 0.2); return;
    case 'eclat': noise(o, t, 0.06, 7000 * k, 1.5, 'highpass', 0.3); tone(o, t, 0.05, 3000 * k, 4200 * k, 'sine', 0.08); return;
    case 'basse': tone(o, t, 0.12, 150 * k, 90 * k, 'sine', 0.5); noise(o, t, 0.03, 2500, 2, 'bandpass', 0.18); return;
  }
  playHit(head, false);
}
// sons d'élimination supplémentaires (les 4 premiers existent depuis la 1.15, dans playKillSound)
function killExtra(kind, t, o) {
  if (kind === 'fanfare') { [523, 659, 784, 1047].forEach((f, i) => tone(o, t + i * 0.07, 0.22, f, f, 'triangle', 0.12)); return true; }
  if (kind === 'orbe') { tone(o, t, 0.6, 600, 1200, 'sine', 0.18); tone(o, t + 0.05, 0.55, 900, 1800, 'sine', 0.08); return true; }
  if (kind === 'gong') { tone(o, t, 1.4, 196, 190, 'sine', 0.3); tone(o, t, 1.0, 523, 515, 'sine', 0.08); noise(o, t, 0.1, 400, 1, 'lowpass', 0.25); return true; }
  if (kind === 'glitch') { for (let i = 0; i < 5; i++) tone(o, t + i * 0.035, 0.03, 400 + Math.random() * 2400, 300, 'square', 0.07); return true; }
  if (kind === 'arpege') { [784, 988, 1175, 1568, 1976].forEach((f, i) => tone(o, t + i * 0.045, 0.16, f, f, 'sine', 0.13)); return true; }
  if (kind === 'impact') { tone(o, t, 0.35, 110, 45, 'sine', 0.55); noise(o, t, 0.25, 1200, 0.8, 'lowpass', 0.4); tone(o, t + 0.02, 0.2, 1800, 1500, 'triangle', 0.06); return true; }
  return false;
}
const _playKillSound = playKillSound;
export function playKill(kind) {
  if (!ctx) return;
  if (kind === 'custom' && playCustom('kill', 1)) return;
  if (!killExtra(kind, ctx.currentTime, C('ui'))) _playKillSound(kind === 'custom' ? 'ding' : kind);
}
// MP3 importés : gardés en mémoire décodés (le fichier lui-même est rangé par le jeu dans le navigateur)
const custom = { hit: null, kill: null }, customSrc = { hit: null, kill: null };
export function setCustomSound(slot, data) { // data : ArrayBuffer ou null
  customSrc[slot] = data; custom[slot] = null;
  if (data && ctx) decodeCustom(slot);
}
function decodeCustom(slot) {
  const src = customSrc[slot]; if (!src || !ctx) return;
  ctx.decodeAudioData(src.slice(0)).then(b => { custom[slot] = b; }).catch(() => { custom[slot] = null; });
}
export function hasCustomSound(slot) { return !!customSrc[slot]; }
function playCustom(slot, rate = 1) {
  if (!ctx) return false;
  if (!custom[slot]) { decodeCustom(slot); return false; }
  const s = ctx.createBufferSource(); s.buffer = custom[slot]; s.playbackRate.value = rate;
  const g = ctx.createGain(); g.gain.value = 0.8; s.connect(g); g.connect(C('ui'));
  s.start(); s.stop(ctx.currentTime + Math.min(3, custom[slot].duration / rate)); // 3 s au plus
  return true;
}
// 1.77 : sons de l'intro de saison (synthétisés, aucun fichier)
export function playCue(kind) {
  if (!ctx) return; const t = ctx.currentTime, o = master;
  if (kind === 'boom') { tone(o, t, 1.4, 72, 36, 'sine', 0.8); noise(o, t, 0.7, 160, 0.7, 'lowpass', 0.45); }
  else if (kind === 'whoosh') noise(o, t, 0.5, 1300, 0.8, 'bandpass', 0.3, 2);
  else if (kind === 'hit') { tone(o, t, 0.4, 220, 110, 'triangle', 0.35); noise(o, t, 0.18, 2600, 1, 'highpass', 0.2); }
  else if (kind === 'chime') [880, 1320, 1760].forEach((f, i) => tone(o, t + i * 0.09, 0.7, f, f, 'sine', 0.15));
  else if (kind === 'rise') tone(o, t, 1.5, 160, 880, 'sawtooth', 0.08);
}
