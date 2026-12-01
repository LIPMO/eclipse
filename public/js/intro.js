// Intro de saison (1.77) : courte « vidéo » animée jouée à l'arrivée d'une nouvelle saison ou mise à jour.
// Tout est calculé à partir du temps t (render(t)) : on peut la jouer en direct ou l'enregistrer image par image en MP4.
import { SEASON_THEMES } from '/shared/seasons.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const ease = x => 1 - Math.pow(1 - clamp(x), 3);
const win = (t, a, b, fi = 0.4, fo = 0.4) => clamp((t - a) / fi) * clamp((b - t) / fo); // apparition / disparition

// ---------- fonds animés des thèmes de saison (partagés avec l'écran de chargement) ----------
const seeded = n => { let s = n * 9301 + 49297; return () => ((s = (s * 9301 + 49297) % 233280) / 233280); };
const CACHE = {};
function points(kind, n) { const k = kind + n; if (CACHE[k]) return CACHE[k]; const r = seeded(kind.length * 31 + n); return (CACHE[k] = Array.from({ length: n }, () => [r(), r(), r(), r()])); }
export function paintThemeBg(g, W, H, t, themeId, ev = null) {
  const th = SEASON_THEMES[themeId] || SEASON_THEMES.eclipse, c1 = ev?.c1 || th.c1, c2 = ev?.c2 || th.c2;
  const bg = g.createRadialGradient(W * 0.5, H * 0.45, 0, W * 0.5, H * 0.5, Math.max(W, H) * 0.75);
  bg.addColorStop(0, mix(th.bg, c1, 0.28)); bg.addColorStop(0.55, th.bg); bg.addColorStop(1, '#000000'); g.fillStyle = bg; g.fillRect(0, 0, W, H);
  // halo tournant
  g.save(); g.translate(W / 2, H * 0.46); g.rotate(t * 0.08); g.globalAlpha = 0.18;
  for (let i = 0; i < 12; i++) { g.rotate(Math.PI / 6); const gr = g.createLinearGradient(0, 0, Math.max(W, H), 0); gr.addColorStop(0, i % 2 ? c1 : c2); gr.addColorStop(1, 'transparent'); g.fillStyle = gr; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.max(W, H), -40); g.lineTo(Math.max(W, H), 40); g.fill(); }
  g.restore();
  const pat = ev ? ({ snow: 'snow', confetti: 'confetti', hearts: 'hearts', bats: 'bats', stars: 'stars', notes: 'stars', petals: 'leaves', fish: 'bubbles' }[ev.particles] || th.pattern) : th.pattern, s = Math.min(W, H) / 900;
  g.save();
  if (pat === 'grid') { g.strokeStyle = c1; g.globalAlpha = 0.22; g.lineWidth = 1.5 * s; const hz = H * 0.62, off = (t * 60 * s) % (40 * s); for (let i = -20; i <= 20; i++) { g.beginPath(); g.moveTo(W / 2 + i * 20 * s, hz); g.lineTo(W / 2 + i * 160 * s, H); g.stroke(); } for (let y = hz + off; y < H; y += 40 * s * (1 + (y - hz) / H * 3)) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); } }
  else if (pat === 'rays') { g.globalAlpha = 0.25; for (let i = 0; i < 9; i++) { const a = -Math.PI / 2 + (i - 4) * 0.22 + Math.sin(t * 0.5 + i) * 0.03, gr = g.createLinearGradient(W / 2, H, W / 2 + Math.cos(a) * H, H + Math.sin(a) * H); gr.addColorStop(0, c1); gr.addColorStop(1, 'transparent'); g.fillStyle = gr; g.beginPath(); g.moveTo(W / 2, H); g.lineTo(W / 2 + Math.cos(a - 0.05) * H * 1.4, H + Math.sin(a - 0.05) * H * 1.4); g.lineTo(W / 2 + Math.cos(a + 0.05) * H * 1.4, H + Math.sin(a + 0.05) * H * 1.4); g.fill(); } }
  else if (pat === 'rain') { g.strokeStyle = c1; g.globalAlpha = 0.3; g.lineWidth = 1.2 * s; for (const [x, y, z] of points('rain', 140)) { const yy = ((y + t * (0.8 + z)) % 1) * H, xx = x * W; g.beginPath(); g.moveTo(xx, yy); g.lineTo(xx - 6 * s, yy + 26 * s); g.stroke(); } }
  else {
    const n = pat === 'snow' ? 160 : pat === 'confetti' ? 120 : 70, P = points(pat, n), conf = ['#ffd166', '#ef476f', '#06d6a0', '#118ab2', '#a259ff', '#fff'];
    for (let i = 0; i < n; i++) {
      const [x, y, z, w] = P[i], up = pat === 'embers' || pat === 'bubbles' || pat === 'bats' || pat === 'hearts';
      const sp = 0.03 + z * 0.06, yy = (((up ? -1 : 1) * t * sp + y) % 1 + 1) % 1, xx = (x + Math.sin(t * (0.3 + w) + i) * 0.015) * W, Y = yy * H, sz = (1 + z * 3) * s;
      g.globalAlpha = 0.35 + z * 0.55;
      if (pat === 'stars') { g.fillStyle = i % 3 ? '#ffffff' : c2; g.globalAlpha *= 0.5 + 0.5 * Math.sin(t * 2 + i); g.beginPath(); g.arc(xx, y * H, sz * 0.9, 0, 6.283); g.fill(); continue; }
      if (pat === 'snow') { g.fillStyle = '#fff'; g.beginPath(); g.arc(xx, Y, sz * 1.2, 0, 6.283); g.fill(); }
      else if (pat === 'embers') { g.fillStyle = i % 2 ? c1 : c2; g.beginPath(); g.arc(xx, Y, sz, 0, 6.283); g.fill(); }
      else if (pat === 'bubbles') { g.strokeStyle = c2; g.lineWidth = s; g.beginPath(); g.arc(xx, Y, sz * 3, 0, 6.283); g.stroke(); }
      else if (pat === 'confetti') { g.fillStyle = conf[i % conf.length]; g.save(); g.translate(xx, Y); g.rotate(t * 3 + i); g.fillRect(-sz * 2.5, -sz, sz * 5, sz * 2); g.restore(); }
      else { g.font = `${Math.round(sz * 9)}px serif`; g.textAlign = 'center'; g.fillText(pat === 'hearts' ? '❤' : pat === 'bats' ? '🦇' : '🍃', xx, Y); }
    }
  }
  g.restore();
  // vignette
  const v = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.max(W, H) * 0.7); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.6)'); g.fillStyle = v; g.fillRect(0, 0, W, H);
}
function mix(a, b, k) { const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)); const x = p(a), y = p(b); return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * k)).join(',')})`; }

// ---------- l'intro ----------
const ICONS = ['🗺️', '⚔️', '🎁', '✨', '🏆', '🎯'];
export function createIntro(info, { features = [], onEnd = null, cue = null, capture = false } = {}) {
  const s = info?.season || { chapter: 1, n: 1, name: 'Saison 1', theme: 'eclipse' }, ev = info?.events?.[0] || null;
  const th = SEASON_THEMES[s.theme] || SEASON_THEMES.eclipse;
  const feats = (s.features?.length ? s.features : features).filter(Boolean).slice(0, 4);
  const tFeat = 5.2, per = 1.7, tEv = tFeat + Math.max(1, feats.length) * per, tEnd = tEv + (ev ? 3 : 0), D = tEnd + 2.6;
  const el = document.createElement('div'); el.id = 'season-intro'; el.className = 'season-intro'; el.style.setProperty('--c1', ev?.c1 || th.c1); el.style.setProperty('--c2', ev?.c2 || th.c2);
  const seasonTitle = /^saison\s*\d+$/i.test(s.name || '') ? '' : s.name;
  el.innerHTML = `<canvas class="si-bg"></canvas><div class="si-flash"></div>
    <div class="si-logo"><span class="si-dot"></span>ECLIPSE</div>
    <div class="si-season"><div class="si-ch">CHAPITRE ${s.chapter || 1}</div><div class="si-sn">SAISON ${s.n}</div>${seasonTitle ? `<div class="si-name">${esc(seasonTitle)}</div>` : ''}${s.tagline ? `<div class="si-tag">${esc(s.tagline)}</div>` : ''}</div>
    <div class="si-feats"><div class="si-fh">NOUVEAUTÉS</div>${(feats.length ? feats : ['De nouvelles surprises t\'attendent en jeu']).map((f, i) => `<div class="si-feat"><span class="si-fi">${ICONS[i % ICONS.length]}</span><span>${esc(f)}</span></div>`).join('')}</div>
    ${ev ? `<div class="si-ev"><div class="si-ee">${esc(ev.emoji)}</div><div class="si-et">ÉVÉNEMENT ${esc(ev.name.toUpperCase())}</div><div class="si-eg">${esc(ev.greet)}</div>${ev.xp > 1 ? `<div class="si-eb">XP ×${String(ev.xp).replace('.', ',')}${ev.eclats > 1 ? ` · ÉCLATS ×${String(ev.eclats).replace('.', ',')}` : ''}</div>` : ''}</div>` : ''}
    <div class="si-end"><div class="si-logo2"><span class="si-dot"></span>ECLIPSE</div><div class="si-play">JOUER</div><div class="si-url">eclipseee.online</div></div>
    ${capture ? '' : '<button class="si-skip">Passer ›</button>'}`;
  document.body.appendChild(el);
  const q = c => el.querySelector(c), cv = q('.si-bg'), g = cv.getContext('2d');
  const featEls = [...el.querySelectorAll('.si-feat')];
  const fired = new Set(); const at = (k, t, when) => { if (t >= when && !fired.has(k)) { fired.add(k); cue?.(k.split(':')[0]); } };
  function render(t) {
    const W = el.clientWidth, H = el.clientHeight, dpr = capture ? 1 : Math.min(2, devicePixelRatio || 1);
    if (cv.width !== Math.round(W * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    paintThemeBg(g, W, H, t, s.theme, t > tEv && t < tEnd ? ev : null);
    g.fillStyle = `rgba(0,0,0,${1 - ease(t / 1.4)})`; g.fillRect(0, 0, W, H);
    // logo
    const lg = q('.si-logo'), lk = ease((t - 0.3) / 1.2); lg.style.opacity = win(t, 0.3, 2.4, 0.6, 0.4); lg.style.transform = `translate(-50%,-50%) scale(${0.6 + lk * 0.4 + Math.max(0, t - 1.5) * 0.08})`; lg.style.letterSpacing = `${0.6 - lk * 0.4}em`;
    q('.si-flash').style.opacity = clamp(1 - Math.abs(t - 2.3) / 0.25) * 0.9;
    // saison
    const se = q('.si-season'), sk = ease((t - 2.3) / 0.7); se.style.opacity = win(t, 2.3, tFeat - 0.1, 0.35, 0.4); se.style.transform = `translate(-50%,-50%) scale(${1.4 - sk * 0.4})`;
    // nouveautés
    const fe = q('.si-feats'); fe.style.opacity = win(t, tFeat - 0.2, tEv, 0.3, 0.35);
    featEls.forEach((f, i) => { const a = tFeat + i * per, k = ease((t - a) / 0.45); f.style.opacity = clamp((t - a) / 0.3); f.style.transform = `translateX(${(1 - k) * (i % 2 ? 60 : -60)}px)`; at('whoosh:' + i, t, a); });
    // événement
    const ee = q('.si-ev'); if (ee) { const k = ease((t - tEv) / 0.6); ee.style.opacity = win(t, tEv, tEnd, 0.3, 0.35); ee.style.transform = `translate(-50%,-50%) scale(${0.8 + k * 0.2})`; at('chime:ev', t, tEv); }
    // fin
    const en = q('.si-end'), k2 = ease((t - tEnd) / 0.6); en.style.opacity = clamp((t - tEnd) / 0.4) * clamp((D - t) / 0.3 + (capture ? 1 : 0)); en.style.transform = `translate(-50%,-50%) scale(${0.9 + k2 * 0.1})`;
    at('boom:0', t, 0.3); at('rise:0', t, 1.0); at('hit:1', t, 2.3); at('hit:2', t, tEnd);
  }
  let raf = 0, t0 = 0, done = false;
  const close = () => { if (done) return; done = true; cancelAnimationFrame(raf); el.classList.add('out'); removeEventListener('keydown', onKey); setTimeout(() => el.remove(), 400); onEnd?.(); };
  const onKey = e => { if (e.key === 'Escape' || e.key === ' ' || e.key === 'Enter') { e.preventDefault(); close(); } };
  if (!capture) {
    q('.si-skip').onclick = close; el.addEventListener('click', e => { if (e.target.closest('.si-skip')) return; if (performance.now() - t0 > (tEnd + 0.5) * 1000) close(); });
    addEventListener('keydown', onKey);
    const loop = now => { if (!t0) t0 = now; const t = (now - t0) / 1000; render(t); if (t >= D) return close(); raf = requestAnimationFrame(loop); };
    raf = requestAnimationFrame(loop);
  }
  return { el, render, duration: D, close };
}
