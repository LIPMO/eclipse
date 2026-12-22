// 1.90 : qualité graphique selon l'appareil. Trois étapes :
//  1. au premier lancement, un test de la puce graphique (~0,3 s) choisit un niveau de départ ;
//  2. en partie, Governor mesure les images par seconde et allège (ou embellit) en direct ;
//  3. le niveau qui a bien tourné est retenu pour la partie suivante, sur cet appareil seulement.
import { profile, save } from './store.js';

const S = () => profile.settings;
export const touchScreen = () => { try { return matchMedia('(pointer: coarse)').matches || (navigator.maxTouchPoints > 0 && !matchMedia('(pointer: fine)').matches); } catch { return false; } };
export function device() {
  const touch = touchScreen(), m = Math.min(screen.width || 0, screen.height || 0);
  return { touch, kind: !touch ? 'Ordinateur' : m >= 600 ? 'Tablette' : 'Téléphone' };
}

// px : millions de pixels dessinés [écran tactile, ordinateur]. surf : matières simples (lite) ou complètes. shadows : aucune, fixes (calculées une fois), en direct.
const base = { ao: false, sunRays: false, superRes: 'off', renderScale: 1, relief: true, fxaa: true, particles: true, bloom: false, ultraTex: false };
export const TIERS = [
  { name: 'Très léger', px: [0.5, 0.65], s: { ...base, gfxPreset: 'low', quality: 'low', surf: 'lite', shadows: 'off', grass: false, particles: false, relief: false } },
  { name: 'Léger', px: [0.8, 1.05], s: { ...base, gfxPreset: 'low', quality: 'low', surf: 'lite', shadows: 'fixed', grass: false, particles: false, relief: false } },
  { name: 'Moyen', px: [1.1, 1.6], s: { ...base, gfxPreset: 'medium', quality: 'medium', surf: 'lite', shadows: 'fixed', grass: false } },
  { name: 'Bon', px: [1.5, 2.1], s: { ...base, gfxPreset: 'medium', quality: 'medium', surf: 'full', shadows: 'fixed', grass: true } },
  { name: 'Haut', px: [2, 2.6], s: { ...base, gfxPreset: 'high', quality: 'high', surf: 'full', shadows: 'live', grass: true, bloom: [false, true] } },
  { name: 'Ultra', px: [3, 4.2], s: { ...base, gfxPreset: 'ultra', quality: 'high', surf: 'full', shadows: 'live', grass: true, bloom: true } },
  { name: 'Extrême', px: [4, 8.3], s: { ...base, gfxPreset: 'extreme', quality: 'high', surf: 'full', shadows: 'live', grass: true, bloom: true, ao: true, sunRays: true } },
];
export const PRESET_TIER = { low: 1, medium: 2, high: 4, ultra: 5, extreme: 6 };
const clampT = (t, touch = touchScreen()) => Math.max(0, Math.min(touch ? 5 : 6, t));
export function applyTier(t) {
  const T = TIERS[t], i = touchScreen() ? 0 : 1, o = {}; for (const [k, v] of Object.entries(T.s)) o[k] = Array.isArray(v) ? v[i] : v;
  Object.assign(S(), o, { px: T.px[i] });
}

// ---------- mémoire de l'appareil (jamais envoyée au compte) ----------
const KEY = 'eclipse_gfx_v1';
export const mem = (() => { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { return {}; } })();
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch { /* stockage indisponible */ } };

// ---------- test de la puce graphique ----------
export function gpuName() {
  let name = '';
  try { const gl = document.createElement('canvas').getContext('webgl2') || document.createElement('canvas').getContext('webgl'); const ext = gl?.getExtension('WEBGL_debug_renderer_info'); name = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl?.getParameter(gl.RENDERER) || ''); gl?.getExtension('WEBGL_lose_context')?.loseContext(); } catch { /* */ }
  return name;
}
// calcul par pixel connu d'avance (1 024 opérations), répété jusqu'à durer assez longtemps pour être mesuré : résultat en milliards d'opérations par seconde
export function bench(maxMs = 320) {
  let gl; try {
    const c = document.createElement('canvas'), N = c.width = c.height = 512; gl = c.getContext('webgl2', { antialias: false, depth: false, alpha: false, powerPreference: 'high-performance' }) || c.getContext('webgl', { antialias: false, depth: false, alpha: false }); if (!gl) return 0;
    const sh = (t, src) => { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); return s; }, p = gl.createProgram();
    gl.attachShader(p, sh(gl.VERTEX_SHADER, 'attribute vec2 p; void main() { gl_Position = vec4(p, 0.0, 1.0); }'));
    gl.attachShader(p, sh(gl.FRAGMENT_SHADER, 'precision highp float; uniform float u; void main() { vec4 a = fract(gl_FragCoord.xyxy * 0.0137 + u), b = a.yzwx * 0.7 + 0.1; for (int i = 0; i < 64; i++) { a = a * b + 0.31; b = b * a.wxyz - 0.17; } gl_FragColor = fract(a + b); }'));
    gl.linkProgram(p); gl.useProgram(p); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.bindAttribLocation(p, 0, 'p'); gl.vertexAttribPointer(gl.getAttribLocation(p, 'p'), 2, gl.FLOAT, false, 0, 0);
    const u = gl.getUniformLocation(p, 'u'), px = new Uint8Array(4), run = n => { const t = performance.now(); for (let i = 0; i < n; i++) { gl.uniform1f(u, i * 0.013 + t % 1); gl.drawArrays(gl.TRIANGLES, 0, 3); } gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return performance.now() - t; };
    const t0 = performance.now(); run(1); let n = 1, best = 0; // le premier passage compile
    while (performance.now() - t0 < maxMs) { const d = run(n); if (d >= 12) best = Math.max(best, n * N * N * 1024 / d / 1e6); if (d < 30) n = Math.min(4096, Math.ceil(n * (d < 4 ? 6 : 2))); }
    return Math.round(best);
  } catch { return 0; } finally { try { gl?.getExtension('WEBGL_lose_context')?.loseContext(); } catch { /* */ } }
}
const fromName = t => /SWIFTSHADER|LLVMPIPE|SOFTWARE|BASIC RENDER/.test(t) ? 0
  : /RTX\s*(30|40|50)\d\d|RX\s*(6[6-9]|7\d|9\d)\d\d|ARC\s*B\d|APPLE M\d (PRO|MAX|ULTRA)/.test(t) ? 6
    : /RTX\s*20\d\d|GTX\s*16\d\d|GTX\s*10[78]0|RX\s*(5[67]|6[0-5])\d\d|ARC\s*A[57]|APPLE M\d/.test(t) ? 5
      : /GTX|RX\s*\d|RADEON PRO|QUADRO|NVIDIA|ARC/.test(t) ? 4
        : /IRIS XE|RADEON\(TM\) (680|780|890)|RADEON 7\d0M|RADEON GRAPHICS/.test(t) ? 3
          : /UHD|HD GRAPHICS|INTEL|VEGA \d+ GRAPHICS/.test(t) ? 1 : null;
const fromScore = (g, touch) => { if (!g) return 2; const L = touch ? [20, 55, 130, 330] : [20, 70, 180, 420, 1500]; let t = 0; while (t < L.length && g >= L[t]) t++; return t; };
export function pickTier(name, score, touch) {
  const n = touch ? null : fromName(name.toUpperCase()), s = fromScore(score, touch);
  return n == null ? s : score ? Math.min(n, s + 2) : n; // carte connue : son nom fait foi, sauf si le test est très en dessous (portable bridé)
}
export function testDevice() {
  const d = device(), name = gpuName(), score = bench();
  Object.assign(mem, { score, gpu: name.replace(/ANGLE \(|\)$|Direct3D.*|vs_.*|OpenGL.*/g, '').replace(/,\s*$/, '').trim().slice(0, 60), start: clampT(pickTier(name, score, d.touch), d.touch), fail: {}, cap: 0 }); mem.tier = mem.start; keep();
  return mem;
}
const GOAL = { fluid: -1, balanced: 0, beauty: 1 };
export const autoTier = () => clampT((mem.tier ?? 2) + (GOAL[S().gfxGoal] || 0));
export const isAuto = () => S().gfxMode !== 'manual';
// à appeler avant de créer le rendu (ouverture du site, début de partie)
let live = 0; // parties en cours dans cette page : sans elles, un « run » resté en mémoire veut dire que la partie s'est coupée net
export function prepareQuality() {
  if (!isAuto()) return;
  if (mem.tier == null) testDevice();
  if (!live && mem.run != null && Date.now() - (mem.runAt || 0) < 6 * 3600e3) { mem.tier = clampT(Math.min(mem.tier, mem.run - 1)); mem.fail = { ...mem.fail, [mem.run]: Date.now() }; } // la partie précédente s'est arrêtée net (mémoire pleine) : un niveau de moins
  if (!live) delete mem.run; keep(); applyTier(autoTier()); S().gpuName = mem.gpu || ''; save(); document.body?.classList.toggle('perf-low', autoTier() <= 2);
}
export const menuTier = () => (isAuto() ? autoTier() : PRESET_TIER[S().gfxPreset] ?? (touchScreen() ? 2 : 4));
export const fpsGoal = () => (S().gfxGoal === 'fluid' ? 120 : S().gfxGoal === 'beauty' && touchScreen() ? 45 : 60);

// définition : nombre de pixels voulu, quel que soit l'écran
export function pixelRatio(w, h, k = 1) {
  const s = S(), dpr = window.devicePixelRatio || 1, budget = s.px || (touchScreen() ? 2.6 : 0);
  const old = Math.min(dpr, ['ultra', 'extreme'].includes(s.gfxPreset) ? 2 : s.quality === 'high' ? 1.5 : 1);
  const r = budget ? Math.min(dpr, 2, Math.sqrt(budget * 1e6 / Math.max(1, w * h))) : old;
  return Math.max(Math.min(r, Math.sqrt(0.3e6 / Math.max(1, w * h))), r * (s.renderScale || 1) * k);
}
export const menuRatio = (w, h) => Math.min(window.devicePixelRatio || 1, 2, Math.sqrt([0.55, 0.8, 1.1, 1.6, 2.4, 3.6, 5][menuTier()] * 1e6 / Math.max(1, w * h)));

// ---------- pilote pendant la partie ----------
// hooks : { scale(k), effects(on), shadows('live' | 'fixed'), lite(on), extras(on) }
export class Governor {
  constructor(hooks, hz = 0) {
    this.h = hooks; this.hz = hz; this.t = []; this.acc = 0; this.wait = 5; this.good = 0; this.need = 12; this.lvl = 0; this.play = 0; this.deep = 0; this.stuck = 0; this.tier = isAuto() ? autoTier() : -1;
    const s = S(), L = [{ k: 1, fx: true, sh: s.shadows, lite: s.surf === 'lite', ex: true }], add = o => L.push({ ...L.at(-1), ...o });
    add({ k: 0.88 }); add({ k: 0.78 }); if (s.bloom || s.ao || s.sunRays) add({ fx: false }); if (s.shadows === 'live') add({ sh: 'fixed' }); add({ k: 0.68 }); this.probe = L.length - 1; if (s.surf !== 'lite') add({ lite: true }); add({ ex: false }); add({ k: 0.58 }); add({ k: 0.5 });
    live++; this.L = L; mem.run = this.tier >= 0 ? this.tier : undefined; mem.runAt = Date.now(); keep();
    this.vis = () => { this.wait = 3; this.t.length = 0; this.acc = 0; if (document.hidden) { delete mem.run; } else if (this.tier >= 0) mem.run = this.tier; keep(); }; document.addEventListener('visibilitychange', this.vis); addEventListener('pagehide', this.bye = () => { delete mem.run; keep(); });
  }
  target() { const cap = Number(S().fpsCap) || 0; return Math.min(fpsGoal(), this.hz || 999, cap || 999, this.ceil || 999); }
  go(l) {
    const a = this.L[this.lvl], b = this.L[l]; this.lvl = l; this.wait = 1.6; this.t.length = 0; this.acc = 0; this.good = 0;
    if (a.fx !== b.fx) this.h.effects(b.fx); if (a.sh !== b.sh) this.h.shadows(b.sh); if (a.lite !== b.lite) this.h.lite(b.lite); if (a.ex !== b.ex) this.h.extras(b.ex); if (a.k !== b.k) this.h.scale(b.k);
  }
  // dt réel (secondes) entre deux images
  tick(dt) {
    if (this.tier < 0 || dt > 2) return; if (this.wait > 0) { this.wait -= dt; return; }
    this.t.push(dt); this.acc += dt; if (this.acc < 1.5) return;
    const a = this.t.sort((x, y) => x - y), n = a.length, fps = n / this.acc, slow = a[Math.floor(n * 0.9)] || 0.016, T = this.target(); this.play += this.acc; if (this.lvl >= this.probe) this.deep += this.acc; this.t = []; this.acc = 0; this.fps = fps;
    if (!this.hz && fps > 55 && a[n >> 1]) { const raw = 1 / a[n >> 1]; this.hzN = (this.hzN || 0) + 1; if (this.hzN >= 3) this.hz = [60, 75, 90, 120, 144, 165, 240].reduce((p, q) => (Math.abs(q - raw) < Math.abs(p - raw) ? q : p), 60); }
    if (this.stuck > 0) this.stuck--;
    if (fps < T * 0.92) {
      this.good = 0; this.bad = (this.bad || 0) + 1; if (this.up) { this.need = Math.min(150, this.need * 2.2); this.up = false; this.bad = 9; } // remontée trop tôt : on attend plus longtemps la prochaine fois
      if (this.bad < 2 && fps > T * 0.6 || this.stuck > 0 || this.lvl >= this.L.length - 1) return;
      if (this.from == null) { this.from = this.lvl; this.fps0 = fps; }
      if (this.lvl === this.probe && this.from < this.probe - 1 && fps < this.fps0 * 1.08) { // moins de pixels n'y change rien : l'appareil plafonne (économie d'énergie) ou c'est le processeur
        this.ceil = Math.max(30, Math.round(fps)); this.go(this.from); this.h.extras(false); this.from = null; this.stuck = 40; return;
      }
      this.bad = 0; this.go(this.lvl + (fps < T * 0.6 && this.lvl < this.probe - 1 ? 2 : 1));
    } else {
      this.bad = 0; if (this.up && this.good > 4) this.up = false; this.from = null; this.good += 1.5; if (slow > 1.7 / T) this.good = Math.max(0, this.good - 3);
      if (this.lvl > 0 && this.good >= this.need) { this.up = true; this.go(this.lvl - 1); }
    }
  }
  // fin de partie : ce qui a été appris sert à la suivante
  end() {
    if (this.done) return; this.done = true;
    document.removeEventListener('visibilitychange', this.vis); removeEventListener('pagehide', this.bye); live = Math.max(0, live - 1); delete mem.run;
    if (this.tier >= 0 && this.play > 25) {
      const fail = mem.fail ||= {}, T = this.tier, old = fail[T + 1] && Date.now() - fail[T + 1] < 5 * 864e5;
      if (this.deep > Math.max(15, this.play * 0.3) && !this.stuck) { fail[T] = Date.now(); mem.tier = clampT((mem.tier ?? 2) - 1); }
      else if (this.play > 90 && this.lvl === 0 && this.deep === 0 && this.need === 12 && !this.ceil && !old && (mem.tier ?? 2) < Math.min(5, (mem.start ?? 2) + 2)) mem.tier = clampT(mem.tier + 1);
    }
    keep();
  }
}
