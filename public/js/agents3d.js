// 1.90 : personnages sculptés (modèles de public/models/*.agt, fabriqués par scripts/sculpt/build.mjs) : lecture, matière peinte,
// squelette souple, prise d'arme à deux mains (cinématique inverse), marche, course, accroupi, glissade et poses du salon.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { AGENTS, OUTFITS } from '/shared/data.js';

const V3 = THREE.Vector3, Q4 = THREE.Quaternion;
const TH = 40 * Math.PI / 180, SY = 0.495, UP = 0.275, FO = 0.25, HIP = 0.9, KNEE = 0.495, ANK = 0.1, HEAD = 0.735; // repère du buste : la taille est à 0,9 m
const NAMES = ['pelvis', 'upper', 'head', 'armL', 'foreL', 'handL', 'armR', 'foreR', 'handR', 'legL', 'kneeL', 'footL', 'legR', 'kneeR', 'footR', 'cape1', 'cape2'];
const SLOTS = ['cl', 'cl2', 'acc', 'neu', 'drk', 'met', 'rub', 'glo', 'team', 'vis', 'lea', 'skn', 'hai', 'acd', 'eye', 'iri', 'pup', 'lip', 'bro', 'ha2'];
//             rugosité, métal, lumière
const SURF = { cl: [0.92, 0, 0], cl2: [0.9, 0, 0], acc: [0.58, 0.04, 0], neu: [0.6, 0.02, 0], drk: [0.55, 0.15, 0], met: [0.32, 0.8, 0], rub: [0.78, 0, 0], glo: [0.4, 0, 1], team: [0.4, 0, 0.75], vis: [0.08, 0.55, 0], lea: [0.72, 0, 0], skn: [0.56, 0, 0], hai: [0.58, 0, 0], acd: [0.6, 0.05, 0], eye: [0.18, 0, 0], iri: [0.12, 0, 0.12], pup: [0.08, 0, 0], lip: [0.42, 0, 0], bro: [0.7, 0, 0], ha2: [0.55, 0, 0] };
const HELM = { nyx: 1, orion: 1, spectre: 2, borea: 2 }; // casque intégral, capuche

// ---------- chargement ----------
const packs = new Map(); let base = (typeof document !== 'undefined' && document.querySelector('meta[name="eclipse-models"]')?.content) || new URL('../models/', import.meta.url).href; // 1.93 : adresse qui ne change que si les modèles changent : une mise à jour du jeu ne les fait plus retélécharger
export function setModelBase(b) { base = b; }
export function loadAgent(id) {
  if (!AGENTS[id] && !id.startsWith('tenue_')) id = 'ignis';
  let p = packs.get(id); if (p) return p;
  p = { data: null, ready: null }; packs.set(id, p);
  p.ready = (async () => {
    for (let i = 0; ; i++) {
      try {
        const r = await fetch(base + id + '.agt'); if (!r.ok) throw new Error('modèle ' + id + ' : ' + r.status);
        let b = await r.arrayBuffer(); const u = new Uint8Array(b, 0, 2);
        if (u[0] === 0x1f && u[1] === 0x8b) b = await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
        return (p.data = decode(b));
      } catch (e) { if (i >= 3) { packs.delete(id); throw e; } await new Promise(k => setTimeout(k, 600 * (i + 1))); }
    }
  })(); p.ready.catch(() => {}); return p;
}
// 1.93 : au calme dans le menu, met les personnages en cache pour que les parties démarrent sans attendre (jamais en économie de données)
export async function cacheAgents(busy) {
  const n = navigator.connection; if (n && (n.saveData || n.type === 'cellular' || (n.effectiveType && n.effectiveType !== '4g'))) return;
  for (const id of Object.keys(AGENTS)) { if (packs.has(id)) continue; if (busy()) return; try { const r = await fetch(base + id + '.agt', { priority: 'low' }); await r.arrayBuffer(); } catch { return; } }
}
export function preloadAgents(ids) { return Promise.allSettled(ids.map(i => loadAgent(i).ready)); }
function decode(buf) {
  const n = new DataView(buf).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), { nv, ni, mn, mx } = H; let o = 4 + n;
  const u16 = len => { const b = new Uint8Array(buf, o, len * 2), a = new Uint16Array(len); for (let i = 0; i < len; i++) a[i] = b[i] | b[len + i] << 8; o += len * 2; return a; };
  const p = u16(nv * 3), ix = u16(ni), nn = new Int8Array(buf, o, nv * 3); o += nv * 3; const ex = new Uint8Array(buf, o, nv * 6);
  const pos = new Float32Array(nv * 3), nor = new Int8Array(nv * 4), si = new Uint8Array(nv * 4), sw = new Uint8Array(nv * 4);
  for (let k = 0; k < 3; k++) { let c = 0; const s = (mx[k] - mn[k]) / 65535; for (let i = 0; i < nv; i++) { c = (c + p[k * nv + i]) & 65535; pos[i * 3 + k] = mn[k] + c * s; nor[i * 4 + k] = nn[k * nv + i]; } }
  for (let i = 0; i < nv; i++) { si[i * 4] = ex[3 * nv + i]; si[i * 4 + 1] = ex[4 * nv + i]; const w = ex[5 * nv + i]; sw[i * 4] = w; sw[i * 4 + 1] = 255 - w; }
  { let c = 0; for (let i = 0; i < ni; i++) ix[i] = c = (c + ix[i]) & 65535; }
  return { ...H, pos, nor, si, sw, ix, mat: ex.subarray(0, nv), ao: ex.subarray(nv, nv * 2), cv: ex.subarray(nv * 2, nv * 3), geos: new Map() };
}

// ---------- couleurs : palette de l'agent (ou de la tenue), ombrage peint dans les sommets ----------
const REAL = { asphalte: 'tenue_asphalte', urbain: 'tenue_urbain', commando: 'tenue_commando' };
function palette(D, agent, of, body) {
  const P = {}, c = h => new THREE.Color(h), acc = c(agent.color); for (const k in D.pal) P[k] = c(D.pal[k]);
  if (body) { for (const k in body.pal) if (!/^(skn|hai|ha2|eye|iri|lip|bro|vis)$/.test(k)) P[k] = c(body.pal[k]); of = null; }
  P.acc = acc.clone(); { const h = {}; acc.getHSL(h); P.acc.setHSL(h.h, Math.min(1, h.s * 0.92), Math.min(0.6, h.l * 0.92)); }
  P.glo = acc.clone().lerp(c('#ffffff'), 0.25); P.pup = c('#050507');
  if (of) { const a = c(of.armor), s = c(of.suit); P.cl = s.clone(); P.cl2 = s.clone().multiplyScalar(0.7); P.acc = a.clone(); P.neu = a.clone().lerp(c('#ffffff'), 0.16); P.drk = s.clone().lerp(a, 0.25); P.lea = s.clone().lerp(a, 0.4); if (of.glow) P.glo = c(of.glow); }
  if (!of && !body) for (const [k, f] of [['cl', 2.1], ['cl2', 1.9], ['drk', 1.7], ['rub', 1.5], ['lea', 1.25]]) P[k].multiplyScalar(f); // tissus sombres éclaircis : silhouettes lisibles
  P.acd = P.acc.clone().multiplyScalar(0.42); P.team = c('#808080'); return SLOTS.map(k => P[k] || c('#888888'));
}
// groups : parties à garder parmi main (corps), head (tête), pack (dos), crest (dessus de tête)
function geometryFor(D, agent, ofId, hat, groups, DA = null, body = null) {
  const key = [agent.id, ofId || '', hat ? 1 : 0, groups.join('')].join('|'); let G = D.geos.get(key); if (G) return G;
  const of = ofId ? OUTFITS[ofId] : null, P = palette(DA || D, agent, of, body), { nv, mat, ao, cv } = D, col = new Float32Array(nv * 3), pbr = new Uint8Array(nv * 4); let pos = D.pos;
  const cool = [0.3, 0.3, 0.44], S = SLOTS.map(k => SURF[k]);
  for (let i = 0; i < nv; i++) {
    const m = mat[i], c = P[m], s = S[m], a = Math.pow(ao[i] / 255, 1.15), e = (cv[i] / 255 - 0.5) * 2, y = D.pos[i * 3 + 1], hard = m === 2 || m === 3 || m === 4 || m === 5 || m === 13, g = s[2] ? 1 : 0.86 + 0.16 * Math.min(1, y / 1.5); // dégradé peint : plus sombre vers les pieds
    let k = g * (e > 0 ? 1 + e * (hard ? 0.55 : 0.22) : 1 + e * 0.4); const r = m === 11 ? [0.52, 0.27, 0.25] : cool; if (s[2]) k = 1;
    for (let j = 0; j < 3; j++) { const v = j === 0 ? c.r : j === 1 ? c.g : c.b; col[i * 3 + j] = Math.min(1.4, v * k * (s[2] ? 1 : r[j] + (1 - r[j]) * a)); }
    pbr[i * 4] = s[0] * 255; pbr[i * 4 + 1] = (of && hard ? Math.max(s[1], 0.45) : s[1]) * 255; pbr[i * 4 + 2] = s[2] * 255; pbr[i * 4 + 3] = m === 8 ? 255 : 0;
  }
  if (hat && !HELM[D.id]) { pos = D.pos.slice(); for (let i = 0; i < nv; i++) if (mat[i] === 12 || mat[i] === 19) { const x = pos[i * 3], y = pos[i * 3 + 1] - HIP - HEAD, z = pos[i * 3 + 2]; if (y < 0.03) continue; const q = Math.hypot(x / 0.084, (y - 0.03) / 0.086, (z - 0.012) / 0.105); if (q > 1) { const t = Math.min(1, (y - 0.03) / 0.03), f = 1 + (1 / q - 1) * t; pos[i * 3] = x * f; pos[i * 3 + 1] = HIP + HEAD + 0.03 + (y - 0.03) * f; pos[i * 3 + 2] = 0.012 + (z - 0.012) * f; } } }
  const at = { position: new THREE.BufferAttribute(pos, 3), normal: new THREE.BufferAttribute(D.nor, 4, true), color: new THREE.BufferAttribute(col, 3), aPbr: new THREE.BufferAttribute(pbr, 4, true), skinIndex: new THREE.BufferAttribute(D.si, 4), skinWeight: new THREE.BufferAttribute(D.sw, 4, true) };
  G = D.lods.map(L => { const g = new THREE.BufferGeometry(); for (const k in at) g.setAttribute(k, at[k]); const parts = groups.map(k => L[k]), n = parts.reduce((s, p) => s + p[1], 0), ix = new Uint16Array(n); let o = 0; for (const [s, c] of parts) { ix.set(D.ix.subarray(s, s + c), o); o += c; } g.setIndex(new THREE.BufferAttribute(ix, 1)); g.boundingSphere = new THREE.Sphere(new V3(0, 0.95, 0), 1.3); return g; });
  D.geos.set(key, G); return G;
}

// ---------- matière : une seule par personnage (un appel de dessin), rugosité / métal / lumière / équipe par sommet, liseré de lumière ----------
export const agentLook = { fill: { value: 0.1 }, rim: { value: 0.55 }, rimColor: { value: new THREE.Color('#bcd4ff') } };
function agentMaterial(team) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1 }); m.envMapIntensity = 0.9;
  m.onBeforeCompile = s => {
    s.uniforms.uTeam = team; s.uniforms.uFill = agentLook.fill; s.uniforms.uRim = agentLook.rim; s.uniforms.uRimC = agentLook.rimColor;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aPbr; varying vec4 vPbr;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPbr = aPbr;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vPbr; uniform vec3 uTeam; uniform vec3 uRimC; uniform float uRim, uFill;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, uTeam, vPbr.a);')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vPbr.r;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vPbr.g;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vPbr.b * 1.35;')
      .replace('#include <opaque_fragment>', '{ float fr = 1.0 - saturate(dot(normal, normalize(vViewPosition))); fr = fr * fr * fr; float up = saturate(0.55 + 0.6 * (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).y * normal.y + 0.2 * normal.x); outgoingLight += (diffuseColor.rgb * 0.75 + 0.1) * uRimC * fr * up * uRim * (1.0 - vPbr.b); outgoingLight += (diffuseColor.rgb + 0.012) * uFill; if (!(outgoingLight.x + outgoingLight.y + outgoingLight.z < 1000.0)) outgoingLight = diffuseColor.rgb * 0.5; }\n#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => 'agent190b'; return m;
}

// ---------- assemblage ----------
export function createAgent(agentId, teamColor, { outfit = null, hat = null, back = null, addHat, addBack } = {}) {
  const agent = AGENTS[agentId] || AGENTS.ignis, id = agent.id, ofId = outfit && outfit !== 'base' && OUTFITS[outfit] ? outfit : null;
  const root = new THREE.Group(), lower = new THREE.Group(), b = {}, bone = (n, p, x, y, z) => { const o = b[n] = new THREE.Bone(); o.position.set(x, y, z); p.add(o); return o; };
  root.add(lower); const team = new THREE.Color(teamColor), mat = agentMaterial({ value: team }), all = [mat];
  const upper = bone('upper', root, 0, HIP, 0); bone('pelvis', lower, 0, HIP, 0); bone('head', upper, 0, HEAD, 0); bone('cape1', upper, 0, 0.5, 0.1); bone('cape2', b.cape1, 0, -0.42, 0.05);
  const ch = { v2: true, id, root, upper, lower, head: b.head, b, mats: all, teamMat: { color: team, emissive: new THREE.Color() }, weapon: null, weaponId: null, chest: upper, hold: 'rifle', lodK: -1, meshes: null, sx: 0.178, hx: 0.092, state: { phase: Math.random() * 6, crouch: 0, lean: 0, run: 0, kick: 0, mx: 0, mz: 1 } };
  for (const s of ['L', 'R']) { bone('arm' + s, upper, s === 'L' ? -ch.sx : ch.sx, SY, 0); bone('fore' + s, b['arm' + s], 0, -UP, 0); bone('hand' + s, b['fore' + s], 0, -FO, 0); bone('leg' + s, b.pelvis, s === 'L' ? -ch.hx : ch.hx, 0, 0); bone('knee' + s, b['leg' + s], 0, KNEE - HIP, 0); bone('foot' + s, b['knee' + s], 0, ANK - KNEE, 0); }
  ch.arms = [b.armL, b.armR]; ch.legs = [b.legL, b.legR]; ch.elbows = [b.foreL, b.foreR]; ch.knees = [b.kneeL, b.kneeR];
  const hand = ch.hand = new THREE.Group(); upper.add(hand);
  const hatHolder = new THREE.Group(); { const h = HELM[id]; hatHolder.scale.set(...(h === 1 ? [0.69, 0.88, 0.82] : h === 2 ? [0.74, 0.9, 0.86] : [0.6, 0.79, 0.71])); hatHolder.position.y = h ? 0.0 : 0.012; } b.head.add(hatHolder);
  if (hat && addHat) addHat(hat, hatHolder, all); if (back && addBack) addBack(back, upper, all);
  const xmat = ch.xmat = new THREE.MeshBasicMaterial({ color: '#ff3355', transparent: true, opacity: 0.55, depthTest: false }), xray = ch.xray = new THREE.Group(); xray.visible = false; root.add(xray);
  ch.lod = null;
  const attach = ([D, O]) => { // D : modèle de l'agent, O : corps de la tenue (facultatif)
    if (ch.dead) return; const K = O || D; ch.sx = K.sx; ch.hx = K.hx; b.armL.position.x = -K.sx; b.armR.position.x = K.sx; b.legL.position.x = -K.hx; b.legR.position.x = K.hx;
    const top = hat && !HELM[id] ? ['head'] : ['head', 'crest'], sk = new THREE.Skeleton(NAMES.map(n => b[n]), bindInverses(K));
    const sets = O ? [geometryFor(O, agent, ofId, false, back ? ['main'] : ['main', 'pack'], D, O), geometryFor(D, agent, ofId, !!hat, top, D, O)] : [geometryFor(D, agent, ofId, !!hat, ['main', ...(back ? [] : ['pack']), ...top])];
    const mk = (g, m) => { const x = new THREE.SkinnedMesh(g, m); x.boundingSphere = g.boundingSphere; x.bind(sk, new THREE.Matrix4()); x.userData.shared = true; return x; };
    ch.meshes = [0, 1, 2].map(i => sets.map(G => { const m = mk(G[i], mat); m.castShadow = m.receiveShadow = true; m.visible = false; root.add(m); return m; }));
    for (const G of sets) { const xm = mk(G[2], xmat); xm.renderOrder = 999; xray.add(xm); }
    if (ch.ghostMat) for (const m of ch.meshes.flat()) m.material = ch.ghostMat; const k = Math.max(0, ch.lodK); ch.lodK = -1; ch.setLod(k); ch.onReady?.();
  };
  ch.setLod = k => { k = Math.max(k, ch.lodMin || 0); if (k === ch.lodK) return; ch.lodK = k; if (ch.meshes) ch.meshes.forEach((l, i) => { for (const m of l) m.visible = i === k; }); };
  const ps = [loadAgent(id), ...(REAL[ofId] ? [loadAgent(REAL[ofId])] : [])]; if (ps.every(p => p.data)) { attach(ps.map(p => p.data)); ch.ready = Promise.resolve(); } else { ch.ready = Promise.all(ps.map(p => p.ready)).then(attach); ch.ready.catch(() => {}); }
  poseHold(ch, 0, 0); stand(ch, 0, 0); return ch;
}
const invCache = new Map();
function bindInverses(D) {
  let r = invCache.get(D.id); if (r) return r; const W = {}, M = (x, y, z, rz = 0) => new THREE.Matrix4().makeRotationZ(rz).setPosition(x, y, z), s = Math.sin(TH), c = Math.cos(TH);
  W.pelvis = M(0, HIP, 0); W.upper = M(0, HIP, 0); W.head = M(0, HIP + HEAD, 0); W.cape1 = M(0, HIP + 0.5, 0.1); W.cape2 = M(0, HIP + 0.08, 0.15);
  for (const k of ['L', 'R']) { const g = k === 'L' ? -1 : 1, x = g * D.sx, y = HIP + SY; W['arm' + k] = M(x, y, 0, g * TH); W['fore' + k] = M(x + g * s * UP, y - c * UP, 0, g * TH); W['hand' + k] = M(x + g * s * (UP + FO), y - c * (UP + FO), 0, g * TH); W['leg' + k] = M(g * D.hx, HIP, 0); W['knee' + k] = M(g * D.hx, KNEE, 0); W['foot' + k] = M(g * D.hx, ANK, 0); }
  r = NAMES.map(n => W[n].clone().invert()); invCache.set(D.id, r); return r;
}

// ---------- cinématique inverse à deux os (l'os part vers -Y ; l'avant est -Z) ----------
const _a = new V3(), _b = new V3(), _c = new V3(), _d = new V3(), _e = new V3(), _m = new THREE.Matrix4(), _q = new Q4(), _q2 = new Q4(), _q3 = new Q4();
function aim(q, dir, hint) { _c.copy(dir).negate().normalize(); _d.copy(hint).addScaledVector(_c, -hint.dot(_c)); if (_d.lengthSq() < 1e-6) _d.set(0, 0, 1); _d.normalize(); _e.crossVectors(_c, _d); _m.makeBasis(_e, _c, _d); return q.setFromRotationMatrix(_m); } // -Y → dir, +Z ≈ hint
function solve(A, B, S, T, pole, la, lb, hint) { // hint : direction du dos de l'os ; sans précision, le coude (dos du bras) regarde vers `pole`
  _a.subVectors(T, S); let d = _a.length(); const mx = (la + lb) * 0.998; if (d > mx) d = mx; if (d < 0.08) d = 0.08; _a.normalize();
  const x = (la * la - lb * lb + d * d) / (2 * d), h = Math.sqrt(Math.max(0, la * la - x * x)); _b.copy(pole).addScaledVector(_a, -pole.dot(_a)).normalize();
  const E = new V3().copy(S).addScaledVector(_a, x).addScaledVector(_b, h), W = new V3().copy(S).addScaledVector(_a, d);
  const h1 = hint || _b.clone(); aim(A.quaternion, new V3().subVectors(E, S), h1); aim(_q, new V3().subVectors(W, E), h1); B.quaternion.copy(A.quaternion).invert().multiply(_q); return { W, q: _q.clone() };
}
const HOLDS = { // position de l'arme (repère du buste, déjà tourné), lacet du buste, prises en main (repère de l'arme)
  rifle: { p: [0.085, 0.43, -0.3], twist: -0.5, R: [0, -0.072, 0.052], L: [0, 0.0, -0.33] }, dmr: { p: [0.085, 0.43, -0.3], twist: -0.5, R: [0, -0.07, 0.05], L: [0, 0.0, -0.33] }, sniper: { p: [0.085, 0.43, -0.3], twist: -0.52, R: [0, -0.07, 0.07], L: [0, -0.01, -0.33] }, shotgun: { p: [0.085, 0.42, -0.31], twist: -0.5, R: [0, -0.05, 0.08], L: [0, 0.0, -0.34] },
  smg: { p: [0.075, 0.42, -0.34], twist: -0.42, R: [0, -0.062, 0.045], L: [0, 0.0, -0.24] }, pistol: { p: [0.02, 0.46, -0.44], twist: -0.12, R: [0, -0.062, 0.034], L: [-0.012, -0.075, 0.03], two: true }, heavypistol: { p: [0.02, 0.46, -0.44], twist: -0.12, R: [0, -0.062, 0.034], L: [-0.012, -0.075, 0.03], two: true }, knife: { p: [0.17, 0.27, -0.34], twist: -0.35, R: [0, 0.02, 0.06], L: null },
};
const LOW = { p: [0.085, 0.2, -0.232], e: [-0.62, 0.72, 0.12] }; // arme basse en travers du torse (salon, vitrines)
const _S = new V3(), _T = new V3(), _P = new V3(), _off = new V3(), _hq = new Q4(), _gq = new Q4();
function reach(ch, i, grip, hq, pole) { // place la main i sur le point `grip` avec l'orientation hq (repère du buste)
  const g = i ? 1 : -1, A = ch.arms[i], B = ch.elbows[i], H = ch.b[i ? 'handR' : 'handL']; _off.set(-g * 0.022, -0.074, 0).applyQuaternion(hq); _T.copy(grip).sub(_off); _S.copy(A.position); const r = solve(A, B, _S, _T, pole, UP, FO); H.quaternion.copy(r.q).invert().multiply(hq);
}
function gripQuat(q, down, back) { return aim(q, down, back); }
export function poseHold(ch, pitch = 0, kick = 0, low = 0, sway = 0) {
  if (ch.props) hideProps(ch);
  const h = HOLDS[ch.hold] || HOLDS.rifle, H = ch.hand; H.visible = true; const tw = h.twist * (1 - low * 0.75); ch.twist = tw;
  const px = h.p[0], py = h.p[1], pz = h.p[2] + kick * 0.035; _P.set(px, py, pz); _gq.setFromEuler(new THREE.Euler(pitch * 0.92 + kick * 0.05, 0, 0, 'YXZ'));
  _off.set(0, py - SY - 0.02, pz); _off.applyQuaternion(_gq); _P.set(px, SY + 0.02 + _off.y, _off.z); // l'arme tourne autour des épaules
  if (low && h.L && !h.two) { _P.lerp(_a.set(...LOW.p), low); _gq.slerp(_q2.setFromEuler(new THREE.Euler(...LOW.e, 'YXZ')), low); } else if (low) { _P.lerp(_a.set(0.16, 0.12, -0.24), low); _gq.slerp(_q2.setFromEuler(new THREE.Euler(-0.8, 0.3, 0, 'YXZ')), low); }
  _q3.setFromAxisAngle(_a.set(0, 1, 0), -tw); _P.applyQuaternion(_q3); _gq.premultiply(_q3); _P.y += sway; H.position.copy(_P); H.quaternion.copy(_gq);
  const s = ch.gunScale || 0.94, at = (v, o) => o.set(v[0] * s, v[1] * s, v[2] * s).applyQuaternion(_gq).add(_P);
  // main droite : la poignée est verticale, le dos de la main à droite
  const dir = (x, y, z) => new V3(x, y, z).normalize().applyQuaternion(_gq);
  gripQuat(_hq, ch.hold === 'knife' ? dir(-0.15, -0.55, -0.8) : dir(-0.1, -0.12, -1), ch.hold === 'knife' ? dir(0, 0.3, 1) : dir(0, -1, 0.26)); reach(ch, 1, at(h.R, new V3()), _hq, _d2.set(0.75, -0.75, 0.25));
  if (h.L) { if (h.two) gripQuat(_hq, dir(0.42, -0.1, -1), dir(0, -1, 0.2)); else gripQuat(_hq, dir(0.8, 0.42, -0.62), dir(0.35, 0.2, 1)); reach(ch, 0, at(h.L, new V3()), _hq, _d2.set(-0.55, -0.85, 0.1)); }
  else { _S.copy(ch.arms[0].position); solve(ch.arms[0], ch.elbows[0], _S, _T.set(-0.2, 0.2, -0.27), _d2.set(-0.7, -0.6, 0.3), UP, FO); ch.b.handL.quaternion.identity(); }
}
const _d2 = new V3();

// ---------- jambes ----------
const LA = HIP - KNEE, LB = KNEE - ANK;
function foot(ch, i, x, y, z, yaw, pitch, poleX = 0) { // pose le pied i (repère du personnage) ; y : hauteur de la semelle
  const P = ch.b.pelvis, g = i ? 1 : -1; _S.set(g * ch.hx, 0, 0).applyQuaternion(P.quaternion).add(P.position); _T.set(x, y + ANK, z); const f = _d2.set(-Math.sin(yaw) + poleX, 0.12, -Math.cos(yaw)), hint = new V3(Math.sin(yaw), 0, Math.cos(yaw));
  const iq = P.quaternion.clone().invert(), S = _S.clone(), T = _T.clone(), A = ch.legs[i], B = ch.knees[i], r = solve(A, B, S, T, f, LA, LB, hint); A.quaternion.premultiply(iq);
  _q2.setFromEuler(new THREE.Euler(pitch, yaw, 0, 'YXZ')); ch.b[i ? 'footR' : 'footL'].quaternion.copy(r.q).invert().multiply(_q2);
}
function stand(ch, crouch, t, relax = 0) { // debout ou accroupi, à l'arrêt
  const drop = 0.018 + crouch * 0.382 + Math.sin(t * 1.7) * 0.003; ch.b.pelvis.position.set(relax * 0.022, HIP - drop, crouch * 0.03); ch.b.pelvis.quaternion.setFromEuler(new THREE.Euler(0, relax ? 0.06 : -0.22, relax * -0.045));
  const k = 1 - relax; foot(ch, 0, -0.115 - crouch * 0.03 - relax * 0.035, 0, -0.1 * k - crouch * 0.16 - relax * 0.055, 0.12 + relax * 0.16, 0); foot(ch, 1, 0.125 + crouch * 0.03 - relax * 0.005, crouch * 0.03, 0.13 * k + crouch * 0.13 + relax * 0.02, -0.42 + relax * 0.12, crouch * -0.55);
}
const TAU = Math.PI * 2, sm = x => x * x * (3 - 2 * x);
function stride(ch, ph, speed, mx, mz, crouch) { // marche et course : un pied au sol pendant que l'autre passe devant, dans la direction du déplacement
  const run = Math.min(1, Math.max(0, (speed - 2.6) / 2.6)), len = Math.min(0.62, 0.2 + speed * 0.075), lift = 0.07 + run * 0.17, duty = 0.6 - run * 0.2, bob = Math.sin(ph * 2) * (0.012 + run * 0.022);
  const drop = 0.035 + run * 0.03 + crouch * 0.36 - bob; ch.b.pelvis.position.set(Math.cos(ph) * 0.012, HIP - drop, 0); ch.b.pelvis.quaternion.setFromEuler(new THREE.Euler(-run * 0.1, Math.sin(ph) * 0.12 - 0.08, 0));
  for (let i = 0; i < 2; i++) { let u = ((ph / TAU + (i ? 0.5 : 0)) % 1 + 1) % 1, f, y = 0, p = 0; if (u < duty) { f = 0.5 - u / duty; p = u / duty > 0.75 ? -(u / duty - 0.75) * 2.2 * (0.4 + run) : 0; y = p < 0 ? -p * 0.07 : 0; } else { const v = (u - duty) / (1 - duty), e = sm(v); f = -0.5 + e; y = Math.sin(v * Math.PI) * lift * (1 - 0.25 * v) + (1 - v) * 0.02; p = -Math.sin(Math.min(1, v * 1.35) * Math.PI) * (0.4 + run * 0.75) + (v > 0.75 ? (v - 0.75) * 1.1 : 0); }
    const g = i ? 1 : -1, x = g * (0.085 - run * 0.025), kz = mz, back = mz < -0.3 ? 0.75 : 1; foot(ch, i, x + mx * f * len * 0.8, y, -kz * f * len * back - 0.02, -mx * 0.35 * (Math.abs(mz) < 0.5 ? 1 : 0.4), p * (mz < -0.3 ? 0.5 : 1)); }
}

// ---------- pose complète d'un joueur en partie ----------
// s : { dt, t, pitch, twist (lacet restant du buste), head (lacet de la tête), speed, mx, mz (direction du déplacement, repère du corps), crouch, slide, air, fire }
export function poseAgent(ch, s) {
  const S = ch.state, dt = s.dt, k = Math.min(1, dt * 12), ch0 = ch.b; S.crouch += ((s.crouch ? 1 : 0) - S.crouch) * k; S.slide = (S.slide || 0) + ((s.slide ? 1 : 0) - (S.slide || 0)) * Math.min(1, dt * 14); S.air = (S.air || 0) + ((s.air ? 1 : 0) - (S.air || 0)) * Math.min(1, dt * 10); S.run += (s.speed - S.run) * Math.min(1, dt * 10); S.mx += (s.mx - S.mx) * k; S.mz += (s.mz - S.mz) * k; S.kick = s.fire ? 1 : S.kick * Math.exp(-dt * 14);
  const mv = S.run > 0.45 && !s.slide, run = Math.min(1, Math.max(0, (S.run - 2.6) / 2.6)); if (mv) S.phase = (S.phase + dt * TAU * (0.75 + S.run * 0.235)) % (TAU * 64);
  ch.lower.scale.y = 1;
  if (S.slide > 0.05) { const q = S.slide; ch0.pelvis.position.set(0, HIP - 0.55 * q, 0.05); ch0.pelvis.quaternion.setFromEuler(new THREE.Euler(0.35 * q, -0.3, 0)); foot(ch, 0, -0.1, 0.04, -0.72 * q, 0.05, 0.5 * q); foot(ch, 1, 0.16, 0.0, -0.3 * q + 0.1, -0.5, -0.2); }
  else if (S.air > 0.3) { ch0.pelvis.position.set(0, HIP - 0.02, 0); ch0.pelvis.quaternion.setFromEuler(new THREE.Euler(-0.08, -0.15, 0)); foot(ch, 0, -0.1, 0.2 * S.air, -0.12, 0.05, -0.45 * S.air); foot(ch, 1, 0.12, 0.08 * S.air, 0.2, -0.2, -0.8 * S.air); }
  else if (mv) stride(ch, S.phase, S.run, S.mx, S.mz, S.crouch); else stand(ch, S.crouch, s.t);
  const U = ch.upper; U.position.set(ch0.pelvis.position.x * 0.6, ch0.pelvis.position.y + 0.006 * Math.sin(s.t * 1.7), ch0.pelvis.position.z);
  poseHold(ch, s.pitch, S.kick, 0, mv ? Math.sin(S.phase * 2) * 0.006 * (1 + run) : Math.sin(s.t * 1.7) * 0.003);
  const leanF = -(0.05 + run * 0.17 * Math.max(0, S.mz) + S.crouch * 0.18) + S.slide * 0.45; U.rotation.set(leanF - s.pitch * -0.1, s.twist + ch.twist, -S.mx * run * 0.07 + (mv ? Math.cos(S.phase) * 0.02 : 0), 'YXZ');
  ch.head.rotation.set(s.pitch * 0.62 - leanF * 0.85, s.head - ch.twist * 0.92, 0.07 * (ch.hold === 'knife' ? 0 : 1), 'YXZ');
  sway(ch, s.t, S.run, S.mz);
}
function sway(ch, t, speed, mz = 1) { const w = Math.min(1, speed / 6), a = Math.sin(t * (2 + w * 7)) * (0.03 + w * 0.07); ch.b.cape1.rotation.set(0.03 + w * 0.28 * Math.max(0.2, mz) + a * 0.5, 0, Math.sin(t * 1.3) * 0.02); ch.b.cape2.rotation.set(w * 0.3 * Math.max(0.2, mz) + a, 0, Math.sin(t * 1.3 + 1) * 0.03); }
// pose de vitrine et de salon : appui sur une jambe, arme basse, respiration
export function poseIdle(ch, t, low = 1, look = 0) {
  stand(ch, 0, t, low); const U = ch.upper, br = Math.sin(t * 1.6), P = ch.b.pelvis; U.position.set(P.position.x * 0.9, P.position.y + br * 0.0025, 0); poseHold(ch, 0, 0, low, br * 0.0035);
  U.rotation.set(-0.015 + br * 0.008, ch.twist * (1 - low) + 0.05 * low, low * 0.035, 'YXZ'); ch.head.rotation.set(-0.02 + br * 0.006, look - ch.twist * (1 - low) - 0.06 * low, -0.03 * low, 'YXZ'); sway(ch, t, 0.4);
}
// 1.94 : émotes. Une pose = où sont les mains (repère du buste : x à droite, y vers le haut depuis la taille, z négatif devant), où sont
// les pieds (repère du personnage) et comment se tient le corps ; coudes et genoux se plient tout seuls (cinématique inverse).
// e : { l, r : [x, y, z] mains ; lp, rp : direction des coudes ; lh, rh : [x, y, z] rotation de la main ; fl, fr : [x, y, z, lacet, tangage] pieds ;
//       hip : [x, y (baisse), z] ; pelvis, up, head : [x, y, z] rotations }
const REST_L = [-0.235, 0.0, -0.05], REST_R = [0.235, 0.0, -0.05], P_L = new V3(), P_R = new V3(), E1 = new THREE.Euler();
export function emotePose(ch, e, t) {
  const b = ch.b, P = b.pelvis, hip = e.hip || [0, 0.02, 0], pv = e.pelvis || [0, 0, 0], up = e.up || [0, 0, 0], hd = e.head || [0, 0, 0]; ch.hand.visible = false; ch.lower.scale.y = 1;
  P.position.set(hip[0], HIP - hip[1], hip[2]); P.quaternion.setFromEuler(E1.set(pv[0], pv[1], pv[2], 'YXZ')); ch.upper.position.copy(P.position); ch.upper.rotation.set(up[0], up[1], up[2], 'YXZ'); ch.head.rotation.set(hd[0], hd[1], hd[2], 'YXZ');
  const f = [e.fl || [-0.12, 0, -0.02, 0.15, 0], e.fr || [0.12, 0, 0.02, -0.15, 0]]; for (const i of [0, 1]) foot(ch, i, f[i][0], f[i][1], f[i][2], f[i][3] || 0, f[i][4] || 0, f[i][5] || 0);
  const M = [e.l || REST_L, e.r || REST_R], po = [e.lp || [-0.7, -0.6, 0.45], e.rp || [0.7, -0.6, 0.45]], hr = [e.lh, e.rh];
  for (const i of [0, 1]) { _S.copy(ch.arms[i].position); (i ? P_R : P_L).set(po[i][0], po[i][1], po[i][2]); solve(ch.arms[i], ch.elbows[i], _S, _T.set(M[i][0], M[i][1], M[i][2]), i ? P_R : P_L, UP, FO); const H = b[i ? 'handR' : 'handL']; if (hr[i]) H.quaternion.setFromEuler(E1.set(hr[i][0], hr[i][1], hr[i][2], 'XYZ')); else H.quaternion.identity(); }
  sway(ch, t, 2); showProp(ch, e.prop, t);
}
// accessoires tenus pendant une émote (guitare, micro, trophée…) : formes simples, une matière, créées une fois puis partagées
const PROPS = {}; let propMat = null;
const pc = (g, c) => { if (g.index) g = g.toNonIndexed(); g.deleteAttribute('uv'); const k = new THREE.Color(c), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([k.r, k.g, k.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
const bx = (w, h, d, x, y, z, c, rz = 0) => pc(new THREE.BoxGeometry(w, h, d).rotateZ(rz).translate(x, y, z), c), cy = (a, b, h, x, y, z, c, rx = 0, rz = 0, n = 14) => pc(new THREE.CylinderGeometry(a, b, h, n).rotateX(rx).rotateZ(rz).translate(x, y, z), c), sp = (r, x, y, z, c, sx = 1, sy = 1, sz = 1) => pc(new THREE.SphereGeometry(r, 14, 10).scale(sx, sy, sz).translate(x, y, z), c), HP = Math.PI / 2;
const PROP = {
  guitar: () => [sp(0.15, 0.14, -0.03, 0, '#d8431f', 1.1, 1, 0.3), sp(0.115, -0.03, 0.02, 0, '#d8431f', 1.1, 1, 0.38), cy(0.045, 0.045, 0.012, 0.03, 0.01, -0.046, '#1b1512', HP), bx(0.52, 0.045, 0.03, -0.35, 0.1, -0.01, '#5b3a22', -0.22), bx(0.12, 0.075, 0.03, -0.63, 0.165, -0.01, '#1b1512', -0.22), bx(0.05, 0.08, 0.02, 0.17, -0.03, -0.045, '#f4e7c8')],
  mic: () => [cy(0.017, 0.013, 0.15, 0, 0, 0, '#22262f'), sp(0.034, 0, 0.09, 0, '#c9d2dc'), cy(0.03, 0.03, 0.012, 0, 0.068, 0, '#19e3c4')],
  trophy: () => [cy(0.085, 0.045, 0.14, 0, 0.13, 0, '#ffc93c', 0, 0, 18), cy(0.018, 0.018, 0.07, 0, 0.04, 0, '#ffc93c'), cy(0.06, 0.07, 0.04, 0, -0.01, 0, '#3a2a1e'), pc(new THREE.TorusGeometry(0.045, 0.011, 8, 16).translate(-0.095, 0.14, 0), '#ffdf7a'), pc(new THREE.TorusGeometry(0.045, 0.011, 8, 16).translate(0.095, 0.14, 0), '#ffdf7a')],
  barbell: () => [cy(0.016, 0.016, 1.25, 0, 0, 0, '#b9c2cc', 0, HP), ...[-1, 1].flatMap(g => [cy(0.17, 0.17, 0.05, g * 0.5, 0, 0, '#d8431f', 0, HP, 20), cy(0.13, 0.13, 0.045, g * 0.555, 0, 0, '#22262f', 0, HP, 20)])],
  violin: () => [sp(0.09, 0, 0, 0, '#a8501e', 1, 0.32, 1.1), sp(0.07, 0, 0, -0.12, '#a8501e', 1, 0.36, 1.1), bx(0.026, 0.026, 0.22, 0, 0.015, -0.27, '#2a1a10'), sp(0.02, 0, 0.02, -0.39, '#2a1a10')],
  bow: () => [cy(0.007, 0.007, 0.6, 0, 0, 0, '#5b3a22', HP), bx(0.004, 0.012, 0.56, 0, -0.018, 0, '#f3ead8')],
  trumpet: () => [cy(0.012, 0.012, 0.42, 0, 0, -0.1, '#ffc93c', HP), cy(0.014, 0.075, 0.14, 0, 0, -0.36, '#ffc93c', HP, 0, 18), bx(0.02, 0.09, 0.16, 0, -0.05, -0.08, '#e0a82a'), ...[0, 1, 2].map(i => cy(0.01, 0.01, 0.05, 0, 0.03, -0.03 - i * 0.04, '#fff3c8'))],
  drum: () => [cy(0.15, 0.1, 0.34, 0, 0, 0, '#a8501e', 0, 0, 20), cy(0.152, 0.152, 0.03, 0, 0.17, 0, '#f3ead8', 0, 0, 20), cy(0.156, 0.15, 0.03, 0, 0.13, 0, '#d8431f', 0, 0, 20)],
  stick: () => [cy(0.009, 0.007, 0.34, 0, 0.1, 0, '#e8cf9a'), sp(0.014, 0, 0.27, 0, '#e8cf9a')],
  phone: () => [bx(0.075, 0.15, 0.01, 0, 0.05, 0, '#1b1f29'), bx(0.066, 0.135, 0.004, 0, 0.05, 0.007, '#7fe4ff'), cy(0.009, 0.009, 0.005, 0.02, 0.105, -0.007, '#c9d2dc', HP)],
  broom: () => [cy(0.014, 0.014, 1.1, 0, 0.1, 0, '#c9905a'), bx(0.26, 0.05, 0.05, 0, -0.45, 0, '#d8431f'), pc(new THREE.CylinderGeometry(0.1, 0.17, 0.2, 4).rotateY(Math.PI / 4).scale(1.15, 1, 0.45).translate(0, -0.56, 0), '#e8c56a')],
  pan: () => [cy(0.12, 0.095, 0.035, 0, 0, -0.24, '#2b2f38', 0, 0, 20), bx(0.03, 0.022, 0.2, 0, 0.005, -0.05, '#1b1512'), cy(0.07, 0.07, 0.012, 0, 0.022, -0.24, '#fff7e8', 0, 0, 16), sp(0.026, 0.01, 0.03, -0.24, '#ffb92e', 1, 0.6, 1)],
  ball: () => [sp(0.11, 0, 0, 0, '#ffffff'), ...[[0, 1, 0], [0, -1, 0], [0.89, 0.45, 0], [-0.89, 0.45, 0], [0, 0.45, 0.89], [0, 0.45, -0.89], [0.6, -0.5, 0.6], [-0.6, -0.5, -0.6]].map(v => sp(0.036, v[0] * 0.084, v[1] * 0.084, v[2] * 0.084, '#22262f'))],
  basket: () => [sp(0.13, 0, 0, 0, '#e8742a'), pc(new THREE.TorusGeometry(0.131, 0.005, 6, 24), '#22160e'), pc(new THREE.TorusGeometry(0.131, 0.005, 6, 24).rotateY(HP), '#22160e'), pc(new THREE.TorusGeometry(0.131, 0.005, 6, 24).rotateX(HP), '#22160e')],
  bowl: () => [sp(0.12, 0, 0, 0, '#5a3cff'), ...[[-0.02, 0.03], [0.02, 0.03], [0, -0.01]].map(v => sp(0.014, v[0], 0.104 + v[1] * 0.2, v[1], '#120c2a'))],
  paddle: () => [cy(0.085, 0.085, 0.016, 0, 0.14, 0, '#e8323f', HP, 0, 20), bx(0.03, 0.1, 0.022, 0, 0.03, 0, '#c9905a')],
  club: () => [cy(0.009, 0.009, 0.95, 0, -0.4, 0, '#c9d2dc'), bx(0.13, 0.055, 0.045, 0.04, -0.87, 0, '#3a4252'), cy(0.014, 0.014, 0.2, 0, 0.02, 0, '#1b1512')],
  crown: () => [cy(0.1, 0.09, 0.05, 0, 0, 0, '#ffc93c', 0, 0, 20), ...[0, 1, 2, 3, 4, 5].map(i => pc(new THREE.ConeGeometry(0.026, 0.08, 4).translate(0.09, 0.06, 0).rotateY(i * Math.PI / 3), '#ffc93c')), ...[0, 1, 2].map(i => pc(new THREE.OctahedronGeometry(0.014).translate(0.1, 0, 0).rotateY(i * Math.PI * 2 / 3 + HP), '#e8323f'))],
  balloon: () => [sp(0.17, 0, 0.62, 0, '#ff4f6d', 1, 1.18, 1), pc(new THREE.ConeGeometry(0.025, 0.04, 8).translate(0, 0.41, 0), '#ff4f6d'), cy(0.003, 0.003, 0.44, 0, 0.19, 0, '#ffffff')],
  cake: () => [cy(0.13, 0.13, 0.08, 0, 0.04, 0, '#ffd9e6', 0, 0, 22), cy(0.133, 0.133, 0.02, 0, 0.085, 0, '#ff7aa8', 0, 0, 22), ...[0, 1, 2, 3, 4].map(i => cy(0.007, 0.007, 0.07, Math.cos(i * 1.257) * 0.07, 0.13, Math.sin(i * 1.257) * 0.07, '#7fe4ff')), ...[0, 1, 2, 3, 4].map(i => sp(0.011, Math.cos(i * 1.257) * 0.07, 0.178, Math.sin(i * 1.257) * 0.07, '#ffb92e', 1, 1.5, 1))],
  wand: () => [cy(0.009, 0.013, 0.34, 0, 0.12, 0, '#3a2416'), sp(0.028, 0, 0.31, 0, '#c58bff')],
  heart: () => [sp(0.055, -0.04, 0.02, 0, '#ff3a5e', 1, 1, 0.6), sp(0.055, 0.04, 0.02, 0, '#ff3a5e', 1, 1, 0.6), pc(new THREE.ConeGeometry(0.088, 0.12, 14).rotateX(Math.PI).scale(1, 1, 0.55).translate(0, -0.05, 0), '#ff3a5e')],
  poles: () => [cy(0.008, 0.008, 0.85, 0, -0.3, 0, '#c9d2dc'), cy(0.035, 0.035, 0.008, 0, -0.68, 0, '#d8431f'), cy(0.016, 0.016, 0.12, 0, 0.05, 0, '#1b1512')],
  board: () => [pc(new THREE.SphereGeometry(0.5, 20, 8).scale(0.36, 0.05, 1.35), '#ffb92e'), pc(new THREE.SphereGeometry(0.5, 20, 8).scale(0.09, 0.056, 1.33), '#e8323f')],
  keys: () => [bx(0.86, 0.05, 0.2, 0, 0, 0, '#1b1f29'), ...Array.from({ length: 14 }, (_, i) => bx(0.052, 0.02, 0.12, -0.377 + i * 0.058, 0.03, 0.03, '#f7f4ec')), ...[0, 1, 3, 4, 5, 7, 8, 10, 11, 12].map(i => bx(0.028, 0.02, 0.07, -0.348 + i * 0.058, 0.046, 0.005, '#0d0f14'))],
  decks: () => [bx(0.8, 0.07, 0.36, 0, 0, 0, '#1b1f29'), ...[-1, 1].flatMap(g => [cy(0.13, 0.13, 0.015, g * 0.23, 0.045, 0, '#3a4252', 0, 0, 22), cy(0.045, 0.045, 0.02, g * 0.23, 0.05, 0, '#19e3c4', 0, 0, 14)]), bx(0.05, 0.02, 0.2, 0, 0.045, 0, '#ff4f6d')],
  kit: () => [cy(0.17, 0.15, 0.16, -0.2, 0, 0, '#d8431f', 0, 0, 22), cy(0.172, 0.172, 0.015, -0.2, 0.085, 0, '#f3ead8', 0, 0, 22), cy(0.17, 0.15, 0.16, 0.2, 0, 0, '#d8431f', 0, 0, 22), cy(0.172, 0.172, 0.015, 0.2, 0.085, 0, '#f3ead8', 0, 0, 22), pc(new THREE.CylinderGeometry(0.02, 0.18, 0.02, 22).translate(0.46, 0.28, -0.05), '#ffc93c'), cy(0.008, 0.008, 1, 0.46, -0.24, -0.05, '#c9d2dc')],
  oars: () => [cy(0.014, 0.014, 1.1, 0, 0, 0, '#c9905a', 0, HP), bx(0.24, 0.12, 0.02, -0.62, 0, 0, '#e8323f'), bx(0.24, 0.12, 0.02, 0.62, 0, 0, '#e8323f')],
};
function showProp(ch, list, t) { // list : [[accessoire, os ('L', 'R', 'U' buste, 'H' tête, 'W' personnage), [x, y, z], [rx, ry, rz], échelle], …]
  const C = ch.props ||= {}; for (const k in C) C[k].visible = false; if (!list) return;
  propMat ||= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.12 });
  list.forEach(([n, bone, p, r, s], i) => { const k = n + bone + i; let m = C[k]; if (!m) { const g = PROPS[n] ||= mergeGeometries(PROP[n]()); m = C[k] = new THREE.Mesh(g, propMat); m.castShadow = true; m.userData.shared = true; (bone === 'L' ? ch.b.handL : bone === 'R' ? ch.b.handR : bone === 'H' ? ch.b.head : bone === 'W' ? ch.root : ch.upper).add(m); } m.visible = true; m.position.set(p[0], p[1], p[2]); m.rotation.set(r?.[0] || 0, r?.[1] || 0, r?.[2] || 0); m.scale.setScalar(s || 1); });
}
export function hideProps(ch) { if (ch.props) for (const k in ch.props) ch.props[k].visible = false; }
// chute : les genoux cèdent, les bras s'ouvrent, le corps s'étale (k : 0 → 1) ; le corps entier est couché par le jeu
export function poseDead(ch, k) {
  const e = sm(Math.min(1, k)), P = ch.b.pelvis, r = (o, x, y, z) => { _q2.setFromEuler(new THREE.Euler(x, y, z)); o.quaternion.slerp(_q2, Math.min(1, 0.12 + e * 0.5)); }; ch.hand.visible = false;
  P.position.set(0, HIP, 0); P.quaternion.identity(); ch.upper.position.set(0, HIP, 0); if (ch.props) hideProps(ch); r(ch.upper, -0.05, 0.18, 0.05); r(ch.head, 0.1, 0.7, 0.1); const s = Math.sin(e * Math.PI);
  r(ch.arms[0], 0.35 + s, 0, -1.35); r(ch.elbows[0], 0.7, 0, 0); r(ch.arms[1], 0.2 + s * 0.8, 0, 0.75); r(ch.elbows[1], 0.95, 0, 0); r(ch.b.handL, 0, 0, 0); r(ch.b.handR, 0, 0, 0);
  r(ch.legs[0], 0.12 + s * 0.5, 0, -0.16); r(ch.knees[0], -0.15 - s, 0, 0); r(ch.legs[1], 0.35 + s * 0.4, 0, 0.3); r(ch.knees[1], -0.85 - s * 0.4, 0, 0); r(ch.b.footL, -0.7, 0, 0); r(ch.b.footR, -0.6, 0, 0);
}
export function poseChute(ch, t) { // suspendu aux sangles du parachute
  cheer(ch, t * 0.12, 1); foot(ch, 0, -0.11, 0.1 + Math.sin(t * 1.3) * 0.02, 0.02, 0.1, -0.7); foot(ch, 1, 0.12, 0.14 + Math.sin(t * 1.3 + 1) * 0.02, 0.1, -0.1, -0.8); sway(ch, t, 5);
}
export function cheer(ch, t, k) { // bras levés quand on se met PRÊT
  for (const i of [0, 1]) { const g = i ? 1 : -1; _q2.setFromEuler(new THREE.Euler(2.75 + Math.sin(t * 12 + i) * 0.2, 0, g * 0.32)); ch.arms[i].quaternion.slerp(_q2, k); _q2.setFromEuler(new THREE.Euler(0.35, 0, 0)); ch.elbows[i].quaternion.slerp(_q2, k); ch.b[i ? 'handR' : 'handL'].quaternion.slerp(_q2.identity(), k); } ch.hand.visible = k < 0.4;
}
