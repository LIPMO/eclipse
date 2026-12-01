// Événements saisonniers et saison en cours (1.77) : thème du menu, particules, bandeau, chapeaux des personnages.
import { profile } from './store.js';
import { SEASON_THEMES } from '/shared/seasons.js';

const S = { info: null };
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const seasonal = S;
export const fxOn = () => profile.settings.eventFx !== false;
export function currentEvent() { return fxOn() ? S.info?.events?.[0] || null : null; }
export function eventHat() { return currentEvent()?.hat || null; }
export function seasonInfo() { return S.info?.season || { chapter: 1, n: 1, name: 'Saison 1', theme: 'eclipse', features: [] }; }
export function seasonTheme() { return SEASON_THEMES[seasonInfo().theme] || SEASON_THEMES.eclipse; }
export const seasonLabel = (s = seasonInfo()) => `Chapitre ${s.chapter || 1} · ${/^saison\s*\d+$/i.test(s.name || '') ? s.name : `Saison ${s.n}${s.name ? ' — ' + s.name : ''}`}`;
const fmtDay = t => new Date(t).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });
const remain = end => { const ms = end - Date.now(), d = Math.floor(ms / 86400000), h = Math.floor(ms / 3600000) % 24; return ms <= 0 ? 'se termine' : d >= 2 ? `encore ${d} jours` : d === 1 ? `encore 1 jour et ${h} h` : `dernières ${Math.max(1, h)} heures !`; };
const mulTxt = v => `×${String(Math.round(v * 100) / 100).replace('.', ',')}`;

export function applySeasonal(info) {
  S.info = info;
  const ev = currentEvent(), th = seasonTheme(), b = document.body;
  for (const c of [...b.classList]) if (c.startsWith('ev-')) b.classList.remove(c);
  if (ev) { b.classList.add('ev-on', 'ev-' + ev.id); b.style.setProperty('--ev1', ev.c1); b.style.setProperty('--ev2', ev.c2); } else b.classList.remove('ev-on');
  b.style.setProperty('--se1', th.c1); b.style.setProperty('--se2', th.c2);
  // badge de saison à côté du logo
  const logo = document.querySelector('#menu .topbar .logo');
  if (logo) { let bd = $('season-badge'); if (!bd) { bd = document.createElement('span'); bd.id = 'season-badge'; bd.className = 'season-badge'; logo.appendChild(bd); } const s = seasonInfo(); bd.textContent = `C${s.chapter || 1} · S${s.n}`; bd.title = seasonLabel(s); }
  renderBanner();
  startParticles(ev?.particles || 'none');
}

function renderBanner() {
  const host = $('tab-play'); if (!host) return;
  let el = $('season-banner');
  // 1.78 : bandeau compact en haut à droite de la scène du salon (ne recouvre plus le titre)
  if (!el) { el = document.createElement('div'); el.id = 'season-banner'; el.className = 'season-banner'; const lob = $('lobby'); if (lob) lob.appendChild(el); else { const ref = $('event-banner'); ref ? ref.after(el) : host.prepend(el); } }
  const ev = currentEvent(), up = S.info?.upcoming?.[0], s = seasonInfo();
  const bonus = ev && (ev.xp > 1 || ev.eclats > 1) ? `<span class="sb-bonus">${ev.xp > 1 ? `XP ${mulTxt(ev.xp)}` : ''}${ev.xp > 1 && ev.eclats > 1 ? ' · ' : ''}${ev.eclats > 1 ? `Éclats ${mulTxt(ev.eclats)}` : ''}</span>` : '';
  el.innerHTML = ev
    ? `<div class="sb-emoji">${esc(ev.emoji)}</div><div class="sb-txt"><b>${esc(ev.name)}</b>${bonus}<div class="sb-sub">${esc(ev.greet)} · ${remain(ev.end)}</div></div><button class="sb-intro" data-intro title="Revoir l'intro : ${esc(seasonLabel(s))}">▶ Intro</button>`
    : `<div class="sb-emoji">✦</div><div class="sb-txt"><b>${esc(seasonLabel(s))}</b>${s.tagline ? `<div class="sb-sub">${esc(s.tagline)}</div>` : ''}${up ? `<div class="sb-sub">Bientôt : ${esc(up.emoji)} ${esc(up.name)} le ${fmtDay(up.start + 3600000)}</div>` : ''}</div><button class="sb-intro" data-intro title="Revoir l'intro de la saison">▶ Intro</button>`;
  el.classList.toggle('ev', !!ev);
  el.querySelector('[data-intro]')?.addEventListener('click', () => window.dispatchEvent(new CustomEvent('eclipse:intro', { detail: { force: true } })));
}

// ---------- particules du menu (neige, confettis, cœurs, chauves-souris…) ----------
const P = { kind: 'none', items: [], raf: 0, last: 0 };
const GLYPH = { hearts: ['❤', '💗', '💖'], bats: ['🦇'], notes: ['♪', '♫', '♬'], fish: ['🐟', '🐠'], petals: ['🌸', '🌼', '🥚'], stars: ['✦', '✧', '★'] };
const CONF = ['#ffd166', '#ef476f', '#06d6a0', '#118ab2', '#a259ff', '#ffffff'];
function startParticles(kind) {
  const menu = $('menu'); if (!menu) return;
  let cv = $('ev-particles');
  if (kind === 'none' || !fxOn() || matchMedia?.('(prefers-reduced-motion: reduce)').matches) { cancelAnimationFrame(P.raf); P.kind = 'none'; if (cv) cv.remove(); return; }
  if (!cv) { cv = document.createElement('canvas'); cv.id = 'ev-particles'; cv.className = 'ev-particles'; cv.setAttribute('aria-hidden', 'true'); menu.appendChild(cv); }
  if (P.kind === kind && P.raf) return;
  P.kind = kind; P.items = []; cancelAnimationFrame(P.raf);
  const n = kind === 'snow' ? 90 : kind === 'confetti' ? 70 : 26;
  for (let i = 0; i < n; i++) P.items.push(spawn(kind, true));
  const loop = t => {
    P.raf = requestAnimationFrame(loop);
    if (t - P.last < 33 || document.hidden || !menu.classList.contains('active')) return; // 30 images/s, rien en partie
    const dt = Math.min(0.1, (t - (P.last || t)) / 1000); P.last = t;
    const W = cv.clientWidth, H = cv.clientHeight; if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    const g = cv.getContext('2d'); g.clearRect(0, 0, W, H);
    for (const p of P.items) {
      p.y += p.vy * dt * H; p.x += (p.vx + Math.sin(t / 1000 * p.w + p.ph) * p.sway) * dt * W; p.r += p.vr * dt;
      if (p.y > 1.05 || p.x < -0.05 || p.x > 1.05) Object.assign(p, spawn(kind, false));
      const x = p.x * W, y = p.y * H;
      g.save(); g.globalAlpha = p.a; g.translate(x, y); g.rotate(p.r);
      if (kind === 'snow') { g.fillStyle = '#fff'; g.beginPath(); g.arc(0, 0, p.s, 0, 6.283); g.fill(); }
      else if (kind === 'confetti') { g.fillStyle = p.c; g.fillRect(-p.s, -p.s * 0.45, p.s * 2, p.s * 0.9); }
      else { g.font = `${p.s * 4}px serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(p.c, 0, 0); }
      g.restore();
    }
  };
  P.raf = requestAnimationFrame(loop);
}
function spawn(kind, init) {
  const up = kind === 'bats';
  return { x: Math.random(), y: init ? Math.random() : (up ? 1.04 : -0.04), vy: (up ? -1 : 1) * (kind === 'snow' ? 0.04 + Math.random() * 0.06 : 0.05 + Math.random() * 0.07), vx: (Math.random() - 0.5) * 0.01,
    sway: kind === 'snow' ? 0.012 : 0.02, w: 0.5 + Math.random(), ph: Math.random() * 6, r: Math.random() * 6, vr: (Math.random() - 0.5) * (kind === 'confetti' ? 6 : 1),
    s: kind === 'snow' ? 1 + Math.random() * 2.6 : kind === 'confetti' ? 3 + Math.random() * 3 : 3 + Math.random() * 3, a: kind === 'snow' ? 0.5 + Math.random() * 0.5 : 0.75,
    c: kind === 'confetti' ? CONF[Math.floor(Math.random() * CONF.length)] : (GLYPH[kind] || ['✦'])[Math.floor(Math.random() * (GLYPH[kind] || ['✦']).length)] };
}
