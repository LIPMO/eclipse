// 1.90 : fabrique les modèles des personnages. Usage (hors ligne) :
//   npm i --no-save meshoptimizer@1.0.1 && node scripts/sculpt/build.mjs [agent…] [--draft]
// Sortie : public/models/<agent>.agt (binaire compressé en gzip, lu par public/js/agents3d.js)
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib'; import { fileURLToPath, pathToFileURL } from 'node:url'; import { Worker, isMainThread, workerData, parentPort } from 'node:worker_threads'; import os from 'node:os';
import { meshSDF, grad, clamp } from './sdf.mjs';
import { makeBody, bodyWeight, B, CL, CL2, SKN } from './body.mjs';
import { AGENTS3D as AG, OUTFITS3D } from './agents.mjs';
const AGENTS3D = { ...AG, ...OUTFITS3D };
const HERE = path.dirname(fileURLToPath(import.meta.url)), OUT = process.env.SCULPT_OUT || path.join(HERE, '../../public/models');
const args = process.argv.slice(2), draft = args.includes('--draft'), headOnly = args.includes('--head'), ids = args.filter(a => !a.startsWith('--'));

if (isMainThread) {
  fs.mkdirSync(OUT, { recursive: true }); const todo = (ids.length ? ids : Object.keys(AGENTS3D)).slice(), n = Math.min(os.cpus().length, todo.length); let total = 0;
  await Promise.all(Array.from({ length: n }, () => new Promise((ok, ko) => { const w = new Worker(fileURLToPath(import.meta.url), { argv: args }); w.on('message', m => { if (m.log) { console.log(m.log); total += m.size || 0; } if (m.want) { const id = todo.shift(); w.postMessage(id || null); if (!id) ok(); } }); w.on('error', ko); })));
  console.log('total', (total / 1024).toFixed(0), 'Ko');
} else {
  const lib = process.env.MESHOPT || 'meshoptimizer', { MeshoptSimplifier: S } = await import(lib.includes('/') ? pathToFileURL(lib).href : lib); await S.ready;
  parentPort.on('message', id => { if (!id) { parentPort.close(); return; } const t = Date.now(); try { const r = build(id, S); parentPort.postMessage({ log: `${id} ${r.info} ${(r.size / 1024).toFixed(0)} Ko ${((Date.now() - t) / 1000).toFixed(1)} s`, size: r.size }); } catch (e) { parentPort.postMessage({ log: id + ' ERREUR ' + e.stack.split('\n').slice(0, 4).join(' | ') }); } parentPort.postMessage({ want: 1 }); });
  parentPort.postMessage({ want: 1 });
}

function build(id, S) {
  const A = AGENTS3D[id], bd = makeBody(A.body), q = draft ? 1.7 : 1, sw = b => b === B.armR ? B.armL : b === B.foreR ? B.foreL : b === B.handR ? B.handL : b === B.legR ? B.legL : b === B.kneeR ? B.kneeL : b === B.footR ? B.footL : b;
  const W = bd.sx + 0.45, cloth = { f: bd.cloth, min: [-W, 0.08, -0.2], max: [W, 1.6, 0.2], h: 0.0052, under: true, bone: B.upper, keep: 0.8, mat: A.cloth ? (x, y, z) => A.cloth(x, y, z, bd) : (x, y) => y > 0.985 ? CL2 : CL, w: (x, y, z) => bodyWeight(bd, x, y, z), body: true };
  const pieces = [cloth, ...A.make(bd)].filter(p => p && (!headOnly || p.bone === B.head)), inst = [];
  for (const p of pieces) { if (p.mir || p.flip) { if (!p.flip) inst.push({ p, s: 1 }); inst.push({ p, s: -1 }); } else inst.push({ p, s: 1 }); }
  const field = (i, x, y, z) => { const { p, s } = i, X = x * s, m = 0.03, o = Math.max(p.min[0] - X, X - p.max[0], p.min[1] - y, y - p.max[1], p.min[2] - z, z - p.max[2]); return o > m ? 1 : p.f(X, y, z); };
  const V = [], N = [], M = [], BW = [], tri = { main: [], head: [], pack: [], crest: [] }; let full = 0;
  const cache = new Map();
  for (const it of inst) {
    const { p, s } = it; let g = cache.get(p);
    if (!g) {
      g = meshSDF(p.f, p.min, p.max, p.h * q); g = seams(g, p);  cache.set(p, g);
    }
    const n = g.V.length / 3, hid = new Uint8Array(n); full += g.I.length / 3;
    for (let i = 0; i < n; i++) { const x = g.V[i * 3] * s, y = g.V[i * 3 + 1], z = g.V[i * 3 + 2]; for (const o of inst) if (o !== it && !o.p.tag && o.p !== p && (field(o, x, y, z) < -0.0035 || (o.p.cov && p.under && o.p.cov(x, y, z) < -0.002))) { hid[i] = 1; break; } }
    let I = []; for (let t = 0; t < g.I.length; t += 3) { const [a, b, c] = [g.I[t], g.I[t + 1], g.I[t + 2]]; if (!(hid[a] && hid[b] && hid[c])) I.push(a, b, c); }
    if (!I.length) continue;
    // simplification de la pièce : erreur absolue faible, matières et relief préservés
    const P = new Float32Array(g.V), k = p.keep || 1, err = 0.0013 / k * (draft ? 1.5 : 1); I = S.simplifyWithAttributes(new Uint32Array(I), P, 3, new Float32Array(g.N), 3, [0.01 * k, 0.01 * k, 0.01 * k], null, Math.min(I.length, 3 * 40), err, ['ErrorAbsolute'])[0];
    const map = new Map(), T = tri[p.tag || (p.bone === B.head ? 'head' : 'main')]; const id2 = i => { let r = map.get(i); if (r == null) { r = V.length / 3; map.set(i, r); const x = g.V[i * 3], y = g.V[i * 3 + 1], z = g.V[i * 3 + 2]; V.push(x * s, y, z); N.push(g.N[i * 3] * s, g.N[i * 3 + 1], g.N[i * 3 + 2]); M.push(g.m[i]); let w = p.w ? p.w(x, y, z) : [p.bone, p.bone, 1]; if (s < 0) w = [sw(w[0]), sw(w[1]), w[2]]; BW.push(w); it.v = it.v || []; it.v.push(r); } return r; };
    for (let t = 0; t < I.length; t += 3) { const a = id2(I[t]), b = id2(I[t + 1]), c = id2(I[t + 2]); if (s > 0) T.push(a, b, c); else T.push(a, c, b); }
  }
  // ombrage peint : occlusion (creux entre les pièces) et cavités (arêtes claires, joints sombres)
  const n = V.length / 3, AO = new Uint8Array(n), CV = new Uint8Array(n);
  for (const it of inst) for (const i of it.v || []) {
    const x = V[i * 3], y = V[i * 3 + 1], z = V[i * 3 + 2], a = N[i * 3], b = N[i * 3 + 1], c = N[i * 3 + 2]; let o = 0, w = 1; const all = (X, Y, Z) => { let d = 1; for (const j of inst) { if (j.p.tag === 'pack' && it.p.tag !== 'pack') continue; const v = field(j, X, Y, Z); if (v < d) d = v; } return d; };
    for (const h of [0.006, 0.014, 0.03, 0.055]) { o += w * Math.max(0, h - all(x + a * h, y + b * h, z + c * h)) / h; w *= 0.72; } AO[i] = clamp(1 - o * 0.42 * (it.p.noao ?? 1)) * 255;
    const r = 0.0045; let t1 = Math.abs(b) < 0.9 ? [c, 0, -a] : [1, 0, 0]; const l = Math.hypot(...t1); t1 = t1.map(v => v / l); const t2 = [b * t1[2] - c * t1[1], c * t1[0] - a * t1[2], a * t1[1] - b * t1[0]]; let cv = 0; for (const t of [t1, t2]) for (const s of [-r, r]) cv += field(it, x + t[0] * s, y + t[1] * s, z + t[2] * s); CV[i] = clamp(0.5 + cv / (4 * r) * 1.6) * 255;
  }
  // niveaux de détail : mêmes sommets, trois listes de triangles ; puis découpe nette entre matières
  const P = new Float32Array(V), at = new Float32Array(n * 3).map((_, i) => N[i]), L = [tri];
  for (const [target, e] of [[6200, 0.02], [1500, 0.06]]) { const o = {}, tot = tri.main.length + tri.head.length + tri.pack.length + tri.crest.length; for (const k in tri) o[k] = tri[k].length ? [...S.simplifyWithAttributes(new Uint32Array(tri[k]), P, 3, at, 3, [0.25, 0.25, 0.25], null, Math.floor(Math.min(1, target * 3 / tot * (k === 'head' ? 1.5 : 0.92)) * tri[k].length / 3) * 3, e, ['Prune'])[0]] : []; L.push(o); }
  const key = new Map(), order = [], lods = []; const vid = (v, m) => { const k = v * 32 + m; let r = key.get(k); if (r == null) { r = order.length; key.set(k, r); order.push([v, m]); } return r; }; const IDX = [];
  for (const o of L) { const r = {}; for (const k of ['main', 'head', 'pack', 'crest']) { const T = o[k], st = IDX.length; for (let t = 0; t < T.length; t += 3) { for (let j = 0; j < 3; j++) IDX.push(vid(T[t + j], M[T[t + j]])); } r[k] = [st, IDX.length - st]; } lods.push(r); }
  const nv = order.length; if (nv > 65535) throw new Error('trop de sommets ' + nv);
  const mn = [9, 9, 9], mx = [-9, -9, -9]; for (const [v] of order) for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], V[v * 3 + k]); mx[k] = Math.max(mx[k], V[v * 3 + k]); }
  const pos = new Uint16Array(nv * 3), nor = new Int8Array(nv * 3), ex = new Uint8Array(nv * 6); const d16 = (arr, i, v, p) => { arr[i] = (v - p) & 65535; };
  for (let k = 0; k < 3; k++) { let p = 0; order.forEach(([v], i) => { const c = Math.round((V[v * 3 + k] - mn[k]) / (mx[k] - mn[k]) * 65535); d16(pos, k * nv + i, c, p); p = c; }); order.forEach(([v], i) => { nor[k * nv + i] = Math.round(N[v * 3 + k] * 127); }); }
  order.forEach(([v, m], i) => { const w = BW[v]; ex[i] = m; ex[nv + i] = AO[v]; ex[2 * nv + i] = CV[v]; ex[3 * nv + i] = w[0]; ex[4 * nv + i] = w[1]; ex[5 * nv + i] = Math.round(clamp(w[2]) * 255); });
  const idx = new Uint16Array(IDX.length); { let p = 0; IDX.forEach((v, i) => { d16(idx, i, v, p); p = v; }); }
  const head = Buffer.from(JSON.stringify({ v: 1, id, nv, ni: IDX.length, mn, mx, lods, pal: A.pal, sx: +bd.sx.toFixed(4), hx: +bd.hx.toFixed(4) })), pad = Buffer.alloc((4 - head.length % 4) % 4, 32), len = Buffer.alloc(4); len.writeUInt32LE(head.length + pad.length);
  const split = a => { const b = new Uint8Array(a.buffer), h = b.length / 2, o = new Uint8Array(b.length); for (let i = 0; i < h; i++) { o[i] = b[i * 2]; o[h + i] = b[i * 2 + 1]; } return Buffer.from(o); }; // octets faibles puis forts : se compresse mieux
  const raw = Buffer.concat([len, head, pad, split(pos), split(idx), Buffer.from(nor.buffer), Buffer.from(ex.buffer)]), gz = zlib.gzipSync(raw, { level: 9 }); fs.writeFileSync(path.join(OUT, id + '.agt'), gz);
  return { size: gz.length, info: `${nv} sommets, triangles ${lods.map(l => (l.main[1] + l.head[1] + l.pack[1] + l.crest[1]) / 3).join(' / ')} (brut ${full})` };
}

// frontières nettes : un sommet proche d'un changement de matière est glissé dessus, puis chaque triangle prend la matière de son centre
function seams(g, p) {
  const { V, N, I } = g, n = V.length / 3; if (typeof p.mat !== 'function') { g.m = new Uint8Array(n).fill(p.mat); return g; }
  const m = new Uint8Array(n); for (let i = 0; i < n; i++) m[i] = p.mat(V[i * 3], V[i * 3 + 1], V[i * 3 + 2]);
  const ac = new Map(), E = (a, b) => { if (m[a] === m[b]) return; let lo = 0, hi = 1; for (let k = 0; k < 7; k++) { const t = (lo + hi) / 2, v = p.mat(V[a * 3] + (V[b * 3] - V[a * 3]) * t, V[a * 3 + 1] + (V[b * 3 + 1] - V[a * 3 + 1]) * t, V[a * 3 + 2] + (V[b * 3 + 2] - V[a * 3 + 2]) * t); if (v === m[a]) lo = t; else hi = t; } const t = (lo + hi) / 2; for (const [i, d] of [[a, t], [b, 1 - t]]) { if (d > 0.62) continue; const r = ac.get(i) || ac.set(i, [0, 0, 0, 0]).get(i); for (let k = 0; k < 3; k++) r[k] += V[a * 3 + k] + (V[b * 3 + k] - V[a * 3 + k]) * t; r[3]++; } };
  for (let t = 0; t < I.length; t += 3) { E(I[t], I[t + 1]); E(I[t + 1], I[t + 2]); E(I[t + 2], I[t]); }
  for (const [i, r] of ac) { let q = [r[0] / r[3], r[1] / r[3], r[2] / r[3]], G; for (let k = 0; k < 2; k++) { const d = p.f(...q); G = grad(p.f, ...q, 0.001); q = q.map((v, j) => v - G[j] * clamp(d, -0.002, 0.002)); } for (let k = 0; k < 3; k++) { V[i * 3 + k] = q[k]; N[i * 3 + k] = G[k]; } }
  const V2 = [], N2 = [], M2 = [], I2 = [], key = new Map(); for (let t = 0; t < I.length; t += 3) { const [a, b, c] = [I[t], I[t + 1], I[t + 2]], mm = m[a] === m[b] && m[b] === m[c] && !ac.has(a) && !ac.has(b) && !ac.has(c) ? m[a] : p.mat((V[a * 3] + V[b * 3] + V[c * 3]) / 3, (V[a * 3 + 1] + V[b * 3 + 1] + V[c * 3 + 1]) / 3, (V[a * 3 + 2] + V[b * 3 + 2] + V[c * 3 + 2]) / 3); for (const v of [a, b, c]) { const k = v * 32 + mm; let r = key.get(k); if (r == null) { r = M2.length; key.set(k, r); M2.push(mm); V2.push(V[v * 3], V[v * 3 + 1], V[v * 3 + 2]); N2.push(N[v * 3], N[v * 3 + 1], N[v * 3 + 2]); } I2.push(r); } }
  return { V: V2, N: N2, I: I2, m: M2 };
}
