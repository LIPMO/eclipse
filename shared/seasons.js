// Événements saisonniers et thèmes de saison (1.77) — partagé serveur / navigateur.
// Chaque événement a des dates par défaut (MM-JJ), modifiables par l'administration, un décor (particules, chapeaux,
// objets sur les cartes, feux d'artifice) et des bonus d'XP / d'Éclats.

export const EVENTS = {
  noel:      { name: 'Noël', emoji: '🎄', start: '12-12', end: '12-27', c1: '#e63946', c2: '#2a9d8f', c3: '#fff4e0', particles: 'snow', hat: 'santa', deco: 'noel', xp: 1.25, eclats: 1.25, greet: 'Joyeux Noël ! Des sapins illuminés et des cadeaux sont cachés sur toutes les cartes.' },
  nouvelan:  { name: 'Nouvel An', emoji: '🎆', start: '12-28', end: '01-02', c1: '#ffd166', c2: '#7b2cbf', c3: '#fff8e1', particles: 'confetti', hat: 'party', deco: 'lanterns', fireworks: true, xp: 1.25, eclats: 1.25, greet: 'Bonne année ! Feux d\'artifice dans le ciel de toutes les cartes.' },
  epiphanie: { name: 'Épiphanie', emoji: '👑', start: '01-04', end: '01-08', c1: '#f4c430', c2: '#8d5524', c3: '#fff5d6', particles: 'stars', hat: 'crown', deco: null, xp: 1.1, eclats: 1.1, greet: 'Tire les rois : tout le monde porte la couronne cette semaine.' },
  hiver:     { name: 'Grand froid', emoji: '❄️', start: '01-20', end: '02-05', c1: '#8ecae6', c2: '#219ebc', c3: '#f0fbff', particles: 'snow', hat: 'beanie', deco: null, xp: 1.1, eclats: 1, greet: 'La neige tombe sur toutes les cartes. Couvre-toi bien !' },
  valentin:  { name: 'Saint-Valentin', emoji: '💘', start: '02-10', end: '02-15', c1: '#ff4d6d', c2: '#c9184a', c3: '#fff0f3', particles: 'hearts', hat: 'hearts', deco: 'hearts', xp: 1.15, eclats: 1.15, greet: 'Des cœurs flottent partout : joue avec ton duo !' },
  carnaval:  { name: 'Carnaval', emoji: '🎭', easter: [-52, -46], c1: '#ff9f1c', c2: '#2ec4b6', c3: '#fdfffc', particles: 'confetti', hat: 'mask', deco: 'lanterns', xp: 1.1, eclats: 1.1, greet: 'C\'est le carnaval : masques et confettis pour tout le monde.' },
  poisson:   { name: 'Poisson d\'avril', emoji: '🐟', start: '04-01', end: '04-01', c1: '#ff8c42', c2: '#3a86ff', c3: '#f1f7ff', particles: 'fish', hat: 'fish', deco: null, xp: 1.1, eclats: 1.1, greet: 'Regarde bien dans ton dos…' },
  paques:    { name: 'Pâques', emoji: '🐣', easter: [-3, 1], c1: '#b5e48c', c2: '#ffafcc', c3: '#fffdf2', particles: 'petals', hat: 'bunny', deco: 'eggs', xp: 1.15, eclats: 1.15, greet: 'Des œufs colorés sont cachés sur toutes les cartes. Ouvre l\'œil !' },
  musique:   { name: 'Fête de la musique', emoji: '🎵', start: '06-20', end: '06-22', c1: '#9b5de5', c2: '#00bbf9', c3: '#f5f0ff', particles: 'notes', hat: 'headphones', deco: 'lanterns', xp: 1.1, eclats: 1.1, greet: 'Monte le son : casques pour tout le monde !' },
  ete:       { name: 'Vacances d\'été', emoji: '🏖️', start: '07-04', end: '08-25', c1: '#ffbe0b', c2: '#00b4d8', c3: '#fffbea', particles: 'none', hat: 'straw', deco: null, xp: 1.1, eclats: 1, greet: 'C\'est l\'été : chapeaux de paille et soleil sur toutes les cartes.' },
  juillet:   { name: '14 Juillet', emoji: '🎇', start: '07-13', end: '07-14', c1: '#3a5ba0', c2: '#e63946', c3: '#ffffff', particles: 'confetti', hat: 'party', deco: null, fireworks: true, xp: 1.2, eclats: 1.2, greet: 'Feux d\'artifice tous les soirs dans le ciel !' },
  halloween: { name: 'Halloween', emoji: '🎃', start: '10-24', end: '11-02', c1: '#ff7b00', c2: '#5a189a', c3: '#fff3e6', particles: 'bats', hat: 'witch', deco: 'pumpkins', spooky: true, xp: 1.25, eclats: 1.25, greet: 'Des citrouilles et des chauves-souris envahissent les cartes… Bouh !' },
  perso:     { name: 'Événement spécial', emoji: '⭐', start: '01-01', end: '01-01', c1: '#a259ff', c2: '#19e3c4', c3: '#f6f0ff', particles: 'stars', hat: 'party', deco: 'lanterns', fireworks: true, xp: 1.2, eclats: 1.2, greet: 'Un événement spécial a lieu sur ECLIPSE !', custom: true },
};
export const EVENT_ORDER = ['noel', 'nouvelan', 'epiphanie', 'hiver', 'valentin', 'carnaval', 'poisson', 'paques', 'musique', 'ete', 'juillet', 'halloween', 'perso'];

// thèmes visuels des saisons (écrans de chargement, intro, menu)
export const SEASON_THEMES = {
  eclipse:  { name: 'Éclipse', c1: '#a259ff', c2: '#19e3c4', bg: '#0b0820', pattern: 'stars' },
  aube:     { name: 'Aube dorée', c1: '#ffb347', c2: '#ff5e62', bg: '#1a0b10', pattern: 'rays' },
  givre:    { name: 'Givre', c1: '#8ecae6', c2: '#ffffff', bg: '#06141f', pattern: 'snow' },
  neon:     { name: 'Néon', c1: '#ff2bd6', c2: '#00f0ff', bg: '#07041a', pattern: 'grid' },
  braise:   { name: 'Braise', c1: '#ff6b1a', c2: '#ffd166', bg: '#170703', pattern: 'embers' },
  abysses:  { name: 'Abysses', c1: '#00b4d8', c2: '#90e0ef', bg: '#020c1b', pattern: 'bubbles' },
  jungle:   { name: 'Jungle', c1: '#70e000', c2: '#ffd60a', bg: '#06140a', pattern: 'leaves' },
  tempete:  { name: 'Tempête', c1: '#bdb2ff', c2: '#ffd6a5', bg: '#0d0d1a', pattern: 'rain' },
};

// dimanche de Pâques (calendrier grégorien, algorithme de Meeus)
export function easterDate(y) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(Date.UTC(y, month - 1, day));
}
const md = s => { const [m, d] = String(s || '').split('-').map(Number); return (m >= 1 && m <= 12 && d >= 1 && d <= 31) ? [m, d] : null; };
const DAY = 86400000;

// période [début, fin[ en millisecondes (heure de Paris approximée par UTC+1) qui contient la date, ou la prochaine
export function eventWindow(def, over, now = Date.now()) {
  const y = new Date(now).getUTCFullYear(), tz = 3600000;
  const spans = [];
  for (const yy of [y - 1, y, y + 1]) {
    if (def.easter && !over?.start) {
      const e = easterDate(yy).getTime();
      spans.push([e + def.easter[0] * DAY - tz, e + (def.easter[1] + 1) * DAY - tz]);
    } else {
      const s = md(over?.start || def.start), f = md(over?.end || def.end); if (!s || !f) continue;
      const a = Date.UTC(yy, s[0] - 1, s[1]) - tz;
      let b = Date.UTC(yy, f[0] - 1, f[1]) + DAY - tz;
      if (b <= a) b = Date.UTC(yy + 1, f[0] - 1, f[1]) + DAY - tz; // 28 déc → 2 janv
      spans.push([a, b]);
    }
  }
  return spans.find(([a, b]) => now >= a && now < b) || spans.filter(([a]) => a > now).sort((p, q) => p[0] - q[0])[0] || null;
}

// événements en cours (le plus court d'abord : le 14 juillet passe devant les vacances d'été)
export function activeEvents(overrides = {}, now = Date.now(), force = '') {
  const out = [];
  for (const id of EVENT_ORDER) {
    const def = EVENTS[id], o = overrides[id] || {};
    const on = o.on ?? !def.custom;
    if (!on && force !== id) continue;
    const w = force === id ? [now - DAY, now + DAY] : eventWindow(def, o, now);
    if (!w || now < w[0] || now >= w[1]) continue;
    out.push({ id, name: (def.custom && o.name) || def.name, emoji: (def.custom && o.emoji) || def.emoji, c1: def.c1, c2: def.c2, c3: def.c3, particles: def.particles, hat: def.hat, deco: def.deco, fireworks: !!def.fireworks, spooky: !!def.spooky,
      greet: (def.custom && o.greet) || def.greet, xp: Number(o.xp ?? def.xp) || 1, eclats: Number(o.eclats ?? def.eclats) || 1, start: w[0], end: w[1], forced: force === id });
  }
  return out.sort((a, b) => (b.forced - a.forced) || (a.end - a.start) - (b.end - b.start));
}
// prochains événements (pour l'affichage « bientôt »)
export function upcomingEvents(overrides = {}, now = Date.now(), n = 3) {
  return EVENT_ORDER.map(id => { const def = EVENTS[id], o = overrides[id] || {}; if (!(o.on ?? !def.custom)) return null; const w = eventWindow(def, o, now); return w && w[0] > now ? { id, name: (def.custom && o.name) || def.name, emoji: def.emoji, start: w[0] } : null; })
    .filter(Boolean).sort((a, b) => a.start - b.start).slice(0, n);
}
