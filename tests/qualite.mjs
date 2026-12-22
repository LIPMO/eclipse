// Tests du pilote de qualité (public/js/quality.js) avec des appareils simulés : le temps d'une image dépend des pixels et des effets affichés.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
// les modules du navigateur importent « /shared/… » : on les retrouve dans le dépôt
registerHooks({ resolve: (s, c, next) => next(s.startsWith('/shared/') ? new URL('..' + s, import.meta.url).href : s, c) });
const ls = new Map(); let touch = true;
const W = 1180, H = 820; Object.assign(globalThis, { localStorage: { getItem: k => ls.get(k) ?? null, setItem: (k, v) => ls.set(k, String(v)), removeItem: k => ls.delete(k) }, screen: { width: W, height: H }, matchMedia: q => ({ matches: /coarse/.test(q) ? touch : !touch }), addEventListener() {}, removeEventListener() {} });
globalThis.window = globalThis; globalThis.devicePixelRatio = 2; globalThis.document = { hidden: false, addEventListener() {}, removeEventListener() {}, createElement: () => ({ getContext: () => null }), body: { classList: { toggle() {} } } };
if (!globalThis.navigator) globalThis.navigator = { maxTouchPoints: 5, languages: ['fr'] };
const { profile, DEVICE_KEYS, DEFAULT_SETTINGS } = await import('../public/js/store.js'); const Q = await import('../public/js/quality.js');
let ok = 0; const test = (n, f) => { f(); ok++; console.log('  ✓', n); };
const device = (tier, goal = 'balanced') => { for (const k of Object.keys(Q.mem)) delete Q.mem[k]; Object.assign(Q.mem, { tier, start: tier, score: 100, gpu: 'essai', fail: {} }); profile.settings.gfxMode = 'auto'; profile.settings.gfxGoal = goal; profile.settings.fpsCap = 'auto'; Q.prepareQuality(); };
// une partie : speed = millions de pixels « pleins » par seconde ; cpu = ms fixes par image ; cap = plafond de l'écran ou du système
function match({ speed, cpu = 3, cap = 60, seconds = 240, heat = null }) {
  const st = { k: 1, fx: true, sh: profile.settings.shadows, lite: profile.settings.surf === 'lite', ex: true, log: [] }; let changes = 0;
  const g = new Q.Governor({ scale: k => { st.k = k; changes++; }, effects: v => { st.fx = v; changes++; }, shadows: v => { st.sh = v; changes++; }, lite: v => { st.lite = v; changes++; }, extras: v => { st.ex = v; changes++; } });
  let t = 0, n60 = 0, late = 0; const fps = []; while (t < seconds) {
    const r = Q.pixelRatio(W, H, st.k), mp = W * H * r * r / 1e6, cost = 0.35 + (st.lite ? 0.35 : 0.65) + (st.sh === 'live' ? 0.4 : 0.08) + (st.fx && profile.settings.bloom ? 0.5 : 0) + (st.ex ? 0.07 : 0), sp = heat && t > heat[0] ? speed * heat[1] : speed;
    let ms = Math.max(cpu, mp * cost / sp * 1000); const v = 1000 / cap; ms = Math.ceil(ms / v - 0.02) * v; ms *= 1 + ((t * 7919) % 1 - 0.5) * 0.02; g.tick(ms / 1000); t += ms / 1000; if (t > seconds * 0.6) { late++; if (ms < v * 1.4) n60++; }
  }
  g.end(); return { st, g, changes, smooth: n60 / late };
}
console.log('Qualité automatique');
test('tablette correcte : fluide sans rien baisser, et un niveau de plus à la partie suivante', () => { device(2); const r = match({ speed: 140 }); assert.equal(r.g.lvl, 0); assert.ok(r.smooth > 0.98); assert.equal(Q.mem.tier, 3); });
test('tablette lente : le jeu s\'allège jusqu\'à redevenir fluide', () => { device(3); const r = match({ speed: 45 }); assert.ok(r.g.lvl > 0); assert.ok(r.smooth > 0.9, 'fluide ' + r.smooth); });
test('tablette très lente : niveau plus bas retenu pour la suite', () => { device(3); match({ speed: 24 }); assert.ok(Q.mem.tier < 3); });
test('le niveau se stabilise en quelques parties sans osciller', () => { device(4); for (let i = 0; i < 8; i++) { Q.prepareQuality(); match({ speed: 60 }); } const a = Q.mem.tier; let lo = a, hi = a, last; for (let i = 0; i < 6; i++) { Q.prepareQuality(); last = match({ speed: 60 }); lo = Math.min(lo, Q.mem.tier); hi = Math.max(hi, Q.mem.tier); } assert.ok(hi - lo <= 1, `${lo}-${hi}`); assert.ok(last.smooth > 0.85, 'fluide ' + last.smooth); });
test('mode économie d\'énergie (30 images/s imposées) : l\'image n\'est pas dégradée pour rien', () => { device(2); const r = match({ speed: 200, cap: 30 }); assert.equal(r.g.lvl, 0); assert.ok(r.st.k === 1); assert.equal(Q.mem.tier, 2); });
test('appareil qui chauffe en cours de partie : allégé à ce moment-là', () => { device(2); const r = match({ speed: 120, heat: [90, 0.4] }); assert.ok(r.g.lvl > 0); assert.ok(r.smooth > 0.9, 'fluide ' + r.smooth); });
test('peu de changements visibles pendant une partie', () => { device(3); const r = match({ speed: 60, seconds: 600 }); assert.ok(r.changes < 30, 'changements ' + r.changes); });
test('partie coupée net (mémoire pleine) : un niveau de moins au retour', () => { device(3); Q.mem.run = 3; Q.mem.runAt = Date.now(); Q.prepareQuality(); assert.equal(Q.mem.tier, 2); });
test('« Automatique » re-choisi pendant une partie : pas pris pour un plantage', () => { device(3); const n = () => {}, g = new Q.Governor({ scale: n, effects: n, shadows: n, lite: n, extras: n }); Q.prepareQuality(); assert.equal(Q.mem.tier, 3); g.end(); Q.prepareQuality(); assert.equal(Q.mem.tier, 3); });
test('priorité Fluidité / Beauté : un niveau de moins / de plus', () => { device(2, 'fluid'); assert.equal(Q.autoTier(), 1); device(2, 'beauty'); assert.equal(Q.autoTier(), 3); });
test('jamais plus de pixels que prévu, même sur un écran très dense', () => { for (let t = 0; t <= 5; t++) { device(t); const r = Q.pixelRatio(W, H); assert.ok(W * H * r * r / 1e6 <= Q.TIERS[t].px[0] + 0.01); } });
test('choix du niveau : nom de la carte sur PC, test de la puce sur tablette', () => { assert.equal(Q.pickTier('NVIDIA GeForce RTX 4070', 9000, false), 6); assert.equal(Q.pickTier('Intel(R) UHD Graphics 620', 150, false), 1); assert.equal(Q.pickTier('Apple GPU', 15, true), 0); assert.equal(Q.pickTier('Apple GPU', 90, true), 2); assert.equal(Q.pickTier('Apple GPU', 900, true), 4); });
test('les réglages graphiques restent sur l\'appareil (jamais envoyés au compte)', () => { for (const k of ['gfxPreset', 'quality', 'shadows', 'px', 'renderScale', 'gfxMode']) assert.ok(DEVICE_KEYS.includes(k)); for (const k of DEVICE_KEYS) assert.ok(k in DEFAULT_SETTINGS, k); });
console.log(`${ok} tests de qualité réussis`);
