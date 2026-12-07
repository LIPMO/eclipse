// 1.86 : personnages réalistes. Corps humain lissé (pectoraux, abdominaux, deltoïdes, biceps, avant-bras, mollets), visage
// (yeux, paupières, iris, nez, lèvres, oreilles, sourcils), cheveux (tresses, coupe courte), peau texturée (pores, rougeurs,
// barbe naissante, tatouages originaux), vêtements en tissu texturé (sergé, jean, molleton, camouflage, ripstop).
// Même squelette que l'ancien modèle (bassin, haut du corps, jambes, bras, tête, main de l'arme) : animations, émotes,
// accessoires d'agent, chapeaux d'événement et zones de tir sont inchangés. Repère : l'avant est vers -Z, la droite vers +X.
import * as THREE from 'three';

const TAU = Math.PI * 2;
const sm = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
const gs = (d, s) => Math.exp(-(d * d) / (2 * s * s));
const keys = k => y => { if (y <= k[0][0]) return k[0][1]; for (let i = 1; i < k.length; i++) if (y <= k[i][0]) return k[i - 1][1] + (k[i][1] - k[i - 1][1]) * sm((y - k[i - 1][0]) / (k[i][0] - k[i - 1][0])); return k[k.length - 1][1]; };
const rng = seed => { let s = (seed >>> 0) % 2147483646 + 1; return () => (s = (s * 16807) % 2147483647) / 2147483647; };
const hash = str => { let h = 7; for (const c of String(str)) h = (h * 31 + c.charCodeAt(0)) % 1000003; return h; };

// ---------- teintes ----------
const TONES = ['#8a5636', '#c4865f', '#5e3823', '#e1ad8a', '#a46a44', '#71442b', '#d29a73', '#f0c7a6'];
const HAIR = ['#17110d', '#2a1b12', '#0f0c0a', '#3d2716', '#1c1512'];
const IRIS = ['#3b2414', '#24160d', '#5a4022', '#3f5a6b', '#2f4a2e'];
export const skinTone = id => TONES[hash(id) % TONES.length];
const hairTone = id => HAIR[(hash(id) >> 3) % HAIR.length];
const irisTone = id => IRIS[(hash(id) >> 5) % IRIS.length];

// ---------- textures procédurales (créées une fois, partagées entre personnages) ----------
const TX = {};
function cnv(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function toTex(c, srgb = true, rep = [1, 1]) { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); t.anisotropy = 4; return t; }
function normalOf(hc, k = 2, rep = [1, 1]) { // canevas de hauteur (niveaux de gris) → carte de normales
  const w = hc.width, h = hc.height, src = hc.getContext('2d').getImageData(0, 0, w, h).data;
  const out = cnv(w, h), g = out.getContext('2d'), img = g.createImageData(w, h);
  const H = (x, y) => src[(((y + h) % h) * w + ((x + w) % w)) * 4] / 255;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let nx = (H(x - 1, y) - H(x + 1, y)) * k, ny = (H(x, y + 1) - H(x, y - 1)) * k, nz = 1; const l = Math.hypot(nx, ny, nz);
    const i = (y * w + x) * 4; img.data[i] = (nx / l * 0.5 + 0.5) * 255; img.data[i + 1] = (ny / l * 0.5 + 0.5) * 255; img.data[i + 2] = (nz / l * 0.5 + 0.5) * 255; img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0); return toTex(out, false, rep);
}
function grain(g, w, h, R, amp) { const img = g.getImageData(0, 0, w, h); for (let i = 0; i < img.data.length; i += 4) { const n = (R() - 0.5) * amp; img.data[i] += n; img.data[i + 1] += n; img.data[i + 2] += n; } g.putImageData(img, 0, 0); }
export function poresNormal() {
  return TX.pores ||= (() => { const c = cnv(256, 256), g = c.getContext('2d'), R = rng(11); g.fillStyle = '#808080'; g.fillRect(0, 0, 256, 256); grain(g, 256, 256, R, 40); for (let i = 0; i < 1600; i++) { g.fillStyle = `rgba(0,0,0,${0.15 + R() * 0.2})`; g.fillRect(R() * 256, R() * 256, 1.4, 1.4); } return normalOf(c, 1.1, [6, 6]); })();
}
// tissus : carte de couleur (souvent gris clair, teintée par la matière) + relief du tissage
export function fabric(kind) {
  if (TX['f' + kind]) return TX['f' + kind];
  const S = 256, c = cnv(S, S), h = cnv(S, S), g = c.getContext('2d'), gh = h.getContext('2d'), R = rng(hash(kind));
  gh.fillStyle = '#808080'; gh.fillRect(0, 0, S, S); let rep = [4, 4], k = 1.6;
  const lines = (ctx, col, step, wdt, ang) => { ctx.save(); ctx.strokeStyle = col; ctx.lineWidth = wdt; ctx.translate(S / 2, S / 2); ctx.rotate(ang); for (let x = -S; x < S; x += step) { ctx.beginPath(); ctx.moveTo(x, -S); ctx.lineTo(x, S); ctx.stroke(); } ctx.restore(); };
  if (kind === 'denim') {
    g.fillStyle = '#3a5680'; g.fillRect(0, 0, S, S); lines(g, 'rgba(210,225,245,0.22)', 4, 1.2, 0.5); for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(230,240,255,${R() * 0.07})`; g.fillRect(R() * S, 0, 2 + R() * 10, S); }
    lines(gh, '#b0b0b0', 4, 1.6, 0.5); rep = [3, 3];
  } else if (kind === 'camo') { // camouflage multicolore original (taches arrondies sur fond sable)
    g.fillStyle = '#a3916c'; g.fillRect(0, 0, S, S);
    for (const [col, n, r] of [['#7b6a48', 26, 26], ['#5d6a45', 22, 22], ['#4b3f2c', 18, 14], ['#c2b48f', 14, 10]]) { g.fillStyle = col; for (let i = 0; i < n; i++) { const x = R() * S, y = R() * S, rr = r * (0.6 + R()); for (const [dx, dy] of [[0, 0], [S, 0], [-S, 0], [0, S], [0, -S]]) { g.beginPath(); g.ellipse(x + dx, y + dy, rr * (1 + R()), rr, R() * 3, 0, TAU); g.fill(); } } }
    lines(gh, '#a0a0a0', 8, 1, 0); lines(gh, '#a0a0a0', 8, 1, Math.PI / 2); rep = [2.5, 2.5];
  } else {
    g.fillStyle = '#e8e8e8'; g.fillRect(0, 0, S, S);
    if (kind === 'ripstop') { lines(g, 'rgba(0,0,0,0.12)', 16, 1.4, 0); lines(g, 'rgba(0,0,0,0.12)', 16, 1.4, Math.PI / 2); lines(gh, '#b4b4b4', 16, 2, 0); lines(gh, '#b4b4b4', 16, 2, Math.PI / 2); rep = [5, 5]; }
    else if (kind === 'twill') { lines(g, 'rgba(0,0,0,0.1)', 5, 1.5, 0.75); lines(gh, '#b0b0b0', 5, 2, 0.75); rep = [5, 5]; }
    else if (kind === 'cordura') { lines(g, 'rgba(0,0,0,0.08)', 3, 1, 0); lines(g, 'rgba(0,0,0,0.08)', 3, 1, Math.PI / 2); lines(gh, '#a0a0a0', 3, 1, 0); lines(gh, '#a0a0a0', 3, 1, Math.PI / 2); rep = [6, 6]; k = 1.2; }
    else if (kind === 'rib') { lines(g, 'rgba(0,0,0,0.12)', 6, 2.5, 0); lines(gh, '#c8c8c8', 6, 3, 0); rep = [8, 1]; k = 2.4; }
    else { for (let i = 0; i < 2500; i++) { g.fillStyle = `rgba(0,0,0,${R() * 0.06})`; g.beginPath(); g.arc(R() * S, R() * S, 1 + R() * 2, 0, TAU); g.fill(); } rep = [3, 3]; k = 0.8; } // molleton
  }
  grain(g, S, S, R, 10); grain(gh, S, S, R, 30);
  return (TX['f' + kind] = { map: toTex(c, true, rep), normalMap: normalOf(h, k, rep) });
}
function hairTex(kind) { // relief des cheveux : mèches fines (crâne) ou torsade (tresses)
  return TX['h' + kind] ||= (() => {
    const S = 128, c = cnv(S, S), g = c.getContext('2d'), R = rng(5); g.fillStyle = '#808080'; g.fillRect(0, 0, S, S);
    if (kind === 'braid') { for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const v = 128 + 110 * Math.sin(((x + y * 0.8) / S) * TAU * 2); g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x, y, 1, 1); } return normalOf(c, 2.6, [10, 1]); }
    for (let i = 0; i < 900; i++) { g.strokeStyle = `rgba(${R() < 0.5 ? '0,0,0' : '255,255,255'},0.35)`; g.lineWidth = 1; const x = R() * S, y = R() * S; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (R() - 0.5) * 4, y + 10 + R() * 14); g.stroke(); }
    return normalOf(c, 1.8, [4, 4]);
  })();
}
// peau (couleur) : teinte, rougeurs, taches légères, grain
function skinBase(tone, w, h, seed) {
  const c = cnv(w, h), g = c.getContext('2d'), R = rng(seed); g.fillStyle = tone; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 220; i++) { g.fillStyle = R() < 0.55 ? 'rgba(170,60,50,0.035)' : 'rgba(40,20,10,0.03)'; g.beginPath(); g.arc(R() * w, R() * h, 4 + R() * 24, 0, TAU); g.fill(); }
  grain(g, w, h, R, 9); return { c, g, R };
}
const INK = 'rgba(28,34,48,0.86)';
function star(g, x, y, r, n = 5) { g.beginPath(); for (let i = 0; i <= n * 2; i++) { const a = -Math.PI / 2 + i * Math.PI / n, rr = i % 2 ? r * 0.42 : r; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.closePath(); }
function eclipseMark(g, x, y, r, tone) { // motif « éclipse » : disque, croissant de lumière, rayons
  g.strokeStyle = INK; g.fillStyle = INK; g.lineWidth = Math.max(1.5, r * 0.08);
  for (let i = 0; i < 24; i++) { const a = i / 24 * TAU, r1 = r * 1.25, r2 = r * (i % 2 ? 1.5 : 1.85); g.beginPath(); g.moveTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1); g.lineTo(x + Math.cos(a) * r2, y + Math.sin(a) * r2); g.stroke(); }
  g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); g.fillStyle = tone; g.beginPath(); g.arc(x + r * 0.32, y - r * 0.18, r * 0.84, 0, TAU); g.fill();
  g.beginPath(); g.arc(x, y, r * 1.1, 0, TAU); g.stroke();
}
// torse nu tatoué (tenue Asphalte) : couleur + relief musculaire (pectoraux, abdominaux, clavicules, nombril)
const TY0 = -0.08, TY1 = 0.64, Tt = y => (y - TY0) / (TY1 - TY0);
function torsoSkin(tone) {
  return TX['ts' + tone] ||= (() => {
    const W = 1024, H = 512, { c, g, R } = skinBase(tone, W, H, 31), U = u => u * W, V = y => (1 - Tt(y)) * H;
    // ombres des muscles (douces)
    g.save(); g.filter = 'blur(6px)'; g.strokeStyle = 'rgba(70,35,20,0.16)'; g.lineWidth = 7;
    g.beginPath(); g.moveTo(U(0.5), V(0.31)); g.lineTo(U(0.5), V(0.03)); g.stroke();
    for (const y of [0.24, 0.165, 0.095]) for (const s of [-1, 1]) { g.beginPath(); g.moveTo(U(0.5 + s * 0.012), V(y)); g.lineTo(U(0.5 + s * 0.06), V(y + 0.008)); g.stroke(); }
    for (const s of [-1, 1]) { g.beginPath(); g.ellipse(U(0.5 + s * 0.072), V(0.33), 70, 26, 0, 0.1, Math.PI - 0.1); g.stroke(); g.beginPath(); g.moveTo(U(0.5 + s * 0.1), V(0.27)); g.lineTo(U(0.5 + s * 0.085), V(0.03)); g.stroke(); }
    g.restore(); g.fillStyle = 'rgba(40,18,10,0.55)'; g.beginPath(); g.ellipse(U(0.5), V(0.035), 7, 10, 0, 0, TAU); g.fill();
    // tatouages originaux : éclipse sur le sternum, lettrage, étoiles, bandes géométriques, grand motif dans le dos
    eclipseMark(g, U(0.5), V(0.4), 24, tone);
    g.fillStyle = INK; g.font = 'italic 700 40px Georgia, "Times New Roman", serif'; g.textAlign = 'center'; g.fillText('Éclipse', U(0.5), V(0.47));
    g.font = 'italic 600 26px Georgia, serif'; g.save(); g.translate(U(0.39), V(0.2)); g.rotate(-Math.PI / 2); g.fillText('sans limite', 0, 0); g.restore();
    for (let i = 0; i < 9; i++) { star(g, U(0.565 + (R() - 0.5) * 0.05), V(0.06 + i * 0.026), 6 + R() * 6); g.fill(); }
    g.strokeStyle = INK; g.lineWidth = 3; for (let i = 0; i < 14; i++) { const x = U(0.42) + i * 14; g.beginPath(); g.moveTo(x, V(0.0)); g.lineTo(x + 7, V(0.0) - 12); g.lineTo(x + 14, V(0.0)); g.stroke(); }
    for (const s of [-1, 1]) for (let k = 0; k < 3; k++) { g.beginPath(); g.arc(U(0.5 + s * 0.078), V(0.36), 30 + k * 9, 0, TAU); g.setLineDash([3, 6]); g.stroke(); } g.setLineDash([]);
    for (const u of [0, 1]) { eclipseMark(g, U(u), V(0.36), 46, tone); g.lineWidth = 4; for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(U(u) - 150, V(0.2) - i * 18); g.quadraticCurveTo(U(u), V(0.12) - i * 18, U(u) + 150, V(0.2) - i * 18); g.stroke(); } }
    return toTex(c);
  })();
}
function torsoRelief() {
  return TX.tr ||= (() => {
    const W = 512, H = 256, c = cnv(W, H), g = c.getContext('2d'), U = u => u * W, V = y => (1 - Tt(y)) * H;
    g.fillStyle = '#808080'; g.fillRect(0, 0, W, H); g.filter = 'blur(4px)';
    const blob = (x, y, rx, ry, v) => { const gr = g.createRadialGradient(x, y, 0, x, y, Math.max(rx, ry)); gr.addColorStop(0, `rgba(${v},${v},${v},0.9)`); gr.addColorStop(1, `rgba(${v},${v},${v},0)`); g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, TAU); g.fill(); };
    for (const s of [-1, 1]) { blob(U(0.5 + s * 0.072), V(0.37), 46, 22, 230); for (const y of [0.27, 0.2, 0.13, 0.065]) blob(U(0.5 + s * 0.033), V(y), 16, 11, 205); blob(U(0.5 + s * 0.11), V(0.2), 14, 30, 170); }
    g.strokeStyle = 'rgba(30,30,30,0.9)'; g.lineWidth = 3; g.beginPath(); g.moveTo(U(0.5), V(0.33)); g.lineTo(U(0.5), V(0.03)); g.stroke();
    g.strokeStyle = 'rgba(220,220,220,0.8)'; g.lineWidth = 5; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(U(0.5 + s * 0.02), V(0.52)); g.lineTo(U(0.5 + s * 0.15), V(0.5)); g.stroke(); }
    g.fillStyle = 'rgba(0,0,0,0.9)'; g.beginPath(); g.ellipse(U(0.5), V(0.035), 4, 6, 0, 0, TAU); g.fill();
    return normalOf(c, 3.2);
  })();
}
// bras tatoués (manches de tatouages) : u = tour du bras, v = le long du bras
export function armSkin(tone, part) {
  return TX['as' + part + tone] ||= (() => {
    const W = 512, H = 256, { c, g, R } = skinBase(tone, W, H, part === 'fore' ? 41 : 43);
    g.strokeStyle = g.fillStyle = INK; g.lineCap = 'round';
    if (part === 'fore') {
      g.lineWidth = 7; for (const y of [26, 40]) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); } // bracelets d'encre près du poignet
      g.lineWidth = 3.5; for (let k = 0; k < 4; k++) { g.beginPath(); for (let x = 0; x <= W; x += 8) g.lineTo(x, 80 + k * 22 + Math.sin(x / W * TAU * 4 + k) * 9); g.stroke(); } // vagues
      eclipseMark(g, W * 0.75, 190, 22, tone); for (let i = 0; i < 26; i++) { g.beginPath(); g.arc(R() * W, 150 + R() * 90, 1.5 + R() * 2.5, 0, TAU); g.fill(); }
      g.font = 'italic 700 30px Georgia, serif'; g.textAlign = 'center'; g.fillText('fidèle', W * 0.28, 205);
    } else {
      g.lineWidth = 4; for (let i = 0; i < 18; i++) { const x = i / 18 * W; g.beginPath(); g.moveTo(x, 40); g.lineTo(x + W / 36, 12); g.lineTo(x + W / 18, 40); g.stroke(); } // bande de triangles à l'épaule
      for (let i = 0; i < 5; i++) { star(g, W * (0.15 + i * 0.18), 120 + (i % 2) * 40, 14); g.fill(); }
      g.lineWidth = 3; g.beginPath(); g.arc(W * 0.75, 190, 34, 0, TAU); g.stroke(); g.beginPath(); g.arc(W * 0.75, 190, 22, 0, TAU); g.stroke(); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; g.beginPath(); g.moveTo(W * 0.75 + Math.cos(a) * 22, 190 + Math.sin(a) * 22); g.lineTo(W * 0.75 + Math.cos(a) * 34, 190 + Math.sin(a) * 34); g.stroke(); }
    }
    return toTex(c);
  })();
}
export function plainSkin(tone) { return TX['ps' + tone] ||= toTex(skinBase(tone, 256, 128, 7).c); }
function faceSkin(tone, beard, hair) { // visage peint aux positions réelles des traits (projection sur la sphère de la tête : avant à u = 0,75)
  return TX['fs' + tone + beard + hair] ||= (() => {
    const W = 1024, H = 512, { c, g, R } = skinBase(tone, W, H, 51);
    const FP = (X, Y) => { const yu = Math.max(-0.999, Math.min(0.999, Y / 0.112)), th = Math.acos(yu), st = Math.sin(th), xu = Math.max(-0.999, Math.min(0.999, X / HW(yu) / st)); return [(0.75 - Math.asin(xu) / TAU) * W, th / Math.PI * H]; };
    const hc = a => hair.replace('rgb', 'rgba').replace(')', `,${a})`);
    const blob = (X, Y, rx, ry, col) => { const [x, y] = FP(X, Y), [x2] = FP(X + rx, Y), [, y2] = FP(X, Y + ry); g.fillStyle = col; g.beginPath(); g.ellipse(x, y, Math.max(1, Math.abs(x2 - x)), Math.max(1, Math.abs(y2 - y)), 0, 0, TAU); g.fill(); };
    g.save(); g.filter = 'blur(9px)';
    for (const s of [-1, 1]) {
      blob(s * 0.042, -0.018, 0.016, 0.012, 'rgba(190,70,60,0.13)'); // pommettes
      blob(s * 0.031, 0.002, 0.014, 0.005, 'rgba(70,35,40,0.16)'); // cernes
      blob(s * 0.031, 0.022, 0.016, 0.006, 'rgba(80,45,40,0.18)'); // pli de la paupière
      for (let k = 0; k < 6; k++) blob(s * (0.019 + k * 0.0026), -0.036 - k * 0.0045, 0.003, 0.004, 'rgba(90,45,35,0.12)'); // sillon naso-génien
      blob(s * 0.026, -0.056, 0.004, 0.003, 'rgba(70,30,30,0.3)'); // coins de la bouche
    }
    blob(0, -0.055, 0.025, 0.008, 'rgba(160,70,62,0.22)'); // halo des lèvres
    blob(0, -0.047, 0.006, 0.004, 'rgba(110,55,45,0.14)'); // philtrum
    g.restore();
    // sourcils : poils courts le long d'un arc, plus denses vers l'intérieur
    for (const s of [-1, 1]) for (let i = 0; i < 420; i++) {
      const t = R(), X = s * (0.012 + t * 0.041), Y = 0.0275 + 0.0062 * Math.sin(Math.min(1, t * 1.6) * Math.PI * 0.62) - 0.003 * Math.max(0, t - 0.65) * 3 + (R() - 0.5) * 0.0055 * (1 - t * 0.6);
      const [x, y] = FP(X, Y); g.strokeStyle = hc(0.35 + R() * 0.4); g.lineWidth = 0.9 + R() * 0.6; g.beginPath(); g.moveTo(x, y); g.lineTo(x - s * (2 + R() * 3), y - 1 - R() * 2); g.stroke();
    }
    if (beard) { // barbe de quelques jours : moustache, menton, mâchoire, pattes ; s'estompe vers les joues
      for (let i = 0; i < 26000; i++) {
        const X = (R() - 0.5) * 0.16, Y = -0.112 + R() * 0.115, ax = Math.abs(X); let d = 0;
        const cheek = -0.05 + (ax - 0.028) / 0.045 * 0.052; // limite haute de la barbe sur la joue
        if (Y < cheek) d = Math.min(1, (cheek - Y) / 0.012) * 0.75;
        if (ax < 0.03 && Y > -0.051 && Y < -0.042) d = 0.9; // moustache
        if (ax < 0.028 && Y < -0.064) d = Math.max(d, 0.95); // menton
        if (ax > 0.064 && Y > -0.03 && Y < 0.012) d = Math.max(d, 0.7); // pattes
        if (ax < 0.024 && Y > -0.061 && Y < -0.05) d = 0; // lèvres
        if (ax < 0.014 && Y > -0.043) d = 0; // sous le nez
        if (d <= 0 || R() > d) continue;
        const [x, y] = FP(X, Y); g.fillStyle = hc(0.25 + R() * 0.45); g.fillRect(x, y, 1.3, 1.3 + R());
      }
    }
    return toTex(c);
  })();
}
const rgbOf = hex => { const c = new THREE.Color(hex); return `rgb(${Math.round(c.r * 255)},${Math.round(c.g * 255)},${Math.round(c.b * 255)})`; };

// ---------- géométrie ----------
// surface de révolution le long de Y (y0 < y1), rayon r(y) (+ off), section elliptique sx(y)/sz(y), secteur optionnel
// (phi = 0 vers +Z = l'arrière, phi = π vers -Z = l'avant), déformation libre ; coutures lissées sur les surfaces fermées
function surf({ r, y0, y1, n = 14, seg = 18, sx = () => 1, sz = () => 1, off = 0, phi0 = 0, phiL = TAU, deform = null }) {
  const pts = []; for (let j = 0; j <= n; j++) { const y = y0 + (y1 - y0) * j / n; pts.push(new THREE.Vector2(Math.max(0.0008, r(y) + off), y)); }
  const g = new THREE.LatheGeometry(pts, seg, phi0, phiL), p = g.attributes.position, N = n + 1, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { const j = i % N, k = Math.floor(i / N); v.fromBufferAttribute(p, i); v.x *= sx(v.y); v.z *= sz(v.y); if (deform) deform(v, phi0 + phiL * k / seg, j / n); p.setXYZ(i, v.x, v.y, v.z); }
  g.computeVertexNormals();
  if (phiL >= TAU - 1e-6) { const nm = g.attributes.normal; for (let j = 0; j < N; j++) { const a = j, b = seg * N + j, x = nm.getX(a) + nm.getX(b), y = nm.getY(a) + nm.getY(b), z = nm.getZ(a) + nm.getZ(b), l = Math.hypot(x, y, z) || 1; nm.setXYZ(a, x / l, y / l, z / l); nm.setXYZ(b, x / l, y / l, z / l); } }
  return g;
}
function rrect(w, h, r) { const s = new THREE.Shape(), x = -w / 2, y = -h / 2; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h); s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s; }
function rbox(w, h, d, r = 0.01) { const b = Math.min(r, d * 0.4), g = new THREE.ExtrudeGeometry(rrect(w - b * 2, h - b * 2, Math.min(r, (w - b * 2) / 2.2, (h - b * 2) / 2.2)), { depth: Math.max(0.001, d - b * 2), bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 2, curveSegments: 3 }); g.translate(0, 0, -(d - b * 2) / 2); return g; }
function sideExtrude(pts, width, bevel) { // profil latéral [avant, haut] extrudé en largeur (X), l'avant vers -Z
  const s = new THREE.Shape(); pts.forEach((p, i) => i ? s.lineTo(p[0], p[1]) : s.moveTo(p[0], p[1]));
  const d = Math.max(0.001, width - bevel * 2), g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel * 0.8, bevelSegments: 3, curveSegments: 4 });
  g.translate(0, 0, -d / 2); g.rotateY(Math.PI / 2); return g;
}
const ell = (rx, ry, rz, x, y, z, seg = 14) => { const g = new THREE.SphereGeometry(1, seg, Math.max(6, seg * 0.7 | 0)); g.scale(rx, ry, rz); g.translate(x, y, z); return g; };
const cap = (r, len, x, y, z, seg = 8) => { const g = new THREE.CapsuleGeometry(r, len, 3, seg); g.translate(x, y, z); return g; };

// proportions du corps (repère du haut du corps : taille à y = 0, épaules à 0,45, base du cou à 0,56)
const torsoR = keys([[-0.08, 0.13], [0.0, 0.134], [0.08, 0.13], [0.16, 0.132], [0.26, 0.14], [0.34, 0.142], [0.42, 0.134], [0.48, 0.118], [0.53, 0.088], [0.57, 0.056], [0.64, 0.05]]);
const torsoSX = keys([[0.0, 1.1], [0.12, 1.06], [0.3, 1.18], [0.46, 1.46], [0.52, 1.36], [0.57, 1.05], [0.6, 1.0]]);
const torsoSZ = keys([[0.0, 0.8], [0.15, 0.78], [0.32, 0.84], [0.46, 0.64], [0.55, 0.85], [0.6, 1.0]]);
const pecDeform = k => v => { if (v.z < 0) v.z -= k * gs(v.y - 0.355, 0.045) * (gs(v.x - 0.075, 0.045) + gs(v.x + 0.075, 0.045)); if (v.z > 0) v.z -= 0.006 * gs(v.x, 0.014) * sm((v.y + 0.05) / 0.2); };
const frontZ = (y, off = 0) => -(torsoR(y) + off) * torsoSZ(y);
const upArmR = keys([[-0.29, 0.037], [-0.24, 0.041], [-0.17, 0.046], [-0.1, 0.05], [-0.04, 0.054], [0.0, 0.05]]);
const foreR = keys([[-0.26, 0.026], [-0.22, 0.028], [-0.15, 0.036], [-0.08, 0.043], [-0.03, 0.044], [0.0, 0.04]]);
const legR = keys([[-0.84, 0.064], [-0.8, 0.059], [-0.72, 0.061], [-0.6, 0.066], [-0.5, 0.068], [-0.44, 0.07], [-0.34, 0.08], [-0.2, 0.092], [-0.06, 0.1], [0.06, 0.098]]);
const pelvisR = keys([[-0.2, 0.03], [-0.17, 0.11], [-0.12, 0.148], [-0.05, 0.158], [0.02, 0.15], [0.07, 0.14]]);

function headGeo() { // crâne et visage : sphère sculptée (mâchoire, menton carré, pommettes, arcades, orbites, museau, sillon du menton)
  const g = new THREE.SphereGeometry(1, 56, 42), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    let w = HW(y, z);
    const X = x * w, Y = y * 0.112; let Z;
    if (z >= 0) Z = z * 0.1 + 0.008 * z * gs(y - 0.2, 0.38);
    else {
      const f = -z; Z = -0.093 * Math.pow(f, 0.72);
      if (y < -0.55) Z -= 0.007 * sm((-y - 0.55) / 0.3) * f; // menton
      if (y > 0.12 && y < 0.4) Z -= 0.0045 * gs(y - 0.25, 0.06) * f; // arcades
      Z -= 0.0045 * gs(Y + 0.055, 0.016) * gs(X, 0.026) * f; // museau (bouche)
      Z += 0.0022 * gs(Y + 0.074, 0.005) * gs(X, 0.018) * f; // sillon sous la lèvre
      for (const s of [-1, 1]) { Z += 0.0075 * f * Math.exp(-(((X - s * 0.031) / 0.016) ** 2 + ((Y - 0.012) / 0.011) ** 2)); Z += 0.0012 * f * Math.exp(-(((X - s * 0.026) / 0.004) ** 2 + ((Y + 0.03 + Math.abs(X - s * 0.026) * 0.8) / 0.016) ** 2)); } // orbites, sillons naso-géniens
    }
    p.setXYZ(i, X, Y, Z);
  }
  g.computeVertexNormals(); return g;
}
// demi-largeur de la tête selon la hauteur (unité de la sphère) : mâchoire large, menton carré, pommettes
function HW(y, z = -1) {
  let w = 0.077; if (y < -0.1) w *= 1 - 0.17 * sm((-y - 0.1) / 0.9); if (y > 0.55) w *= 1 - 0.1 * sm((y - 0.55) / 0.45);
  if (y < -0.72) w *= 1 + 0.4 * sm((-y - 0.72) / 0.28); // menton carré
  if (y < 0.1 && y > -0.45 && z < 0) w *= 1 + 0.05 * gs(y + 0.15, 0.15); // pommettes
  if (z > -0.5 && y < -0.3) w *= 1 + 0.04 * gs(y + 0.62, 0.16); // angle de la mâchoire
  return w;
}
// nez : arête fine, pointe arrondie, base qui rejoint la lèvre (sphère déformée, l'arrière rentre dans le visage)
function noseGeo() {
  const g = new THREE.SphereGeometry(1, 22, 20), p = g.attributes.position;
  const wd = keys([[0, 0.006], [0.1, 0.0115], [0.24, 0.0105], [0.45, 0.0074], [0.75, 0.0062], [1, 0.0068]]), dp = keys([[0, 0.004], [0.1, 0.0155], [0.2, 0.0205], [0.36, 0.0172], [0.65, 0.0105], [0.9, 0.006], [1, 0.004]]);
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), t = (y + 1) / 2, Y = -0.047 + t * 0.078, zf = -0.0875 - 0.004 * sm((t - 0.6) / 0.4); p.setXYZ(i, x * wd(t), Y, z < 0 ? zf + z * dp(t) : zf + z * 0.008); }
  g.computeVertexNormals(); return g;
}
// lèvres : épousent la courbure du visage, arc de Cupidon sur la lèvre supérieure, coins fins
function lipGeo(upper) {
  const g = new THREE.SphereGeometry(1, 26, 10), p = g.attributes.position, hw = upper ? 0.0245 : 0.0225, th = upper ? 0.0042 : 0.0056;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 - 0.8 * x * x;
    let Y = y * th * k; if (upper && y > 0) Y += 0.0011 * (gs(x - 0.22, 0.13) + gs(x + 0.22, 0.13)) - 0.0008 * gs(x, 0.08);
    if (!upper && y > 0) Y *= 0.55; if (upper && y < 0) Y *= 0.5;
    p.setXYZ(i, x * hw, Y, z * 0.0052 * k + 0.012 * x * x);
  }
  g.computeVertexNormals(); return g;
}

// ---------- assemblage ----------
export function buildHuman({ agentId, of, mats, all, noPack = false }) {
  const style = of?.real || 'agent';
  const tone = skinTone(agentId), hairC = hairTone(agentId);
  const M = (o) => { const m = new THREE.MeshStandardMaterial({ roughness: 0.8, metalness: 0, ...o }); all.push(m); return m; };
  const F = (kind, color, o = {}) => { const f = fabric(kind); return M({ map: f.map, normalMap: f.normalMap, normalScale: new THREE.Vector2(0.6, 0.6), color, roughness: 0.92, ...o }); };
  const pores = poresNormal();
  const skin = M({ map: plainSkin(tone), normalMap: pores, normalScale: new THREE.Vector2(0.35, 0.35), roughness: 0.55 });
  const face = M({ map: faceSkin(tone, style === 'street' || style === 'commando' ? 1 : 0, rgbOf(hairC)), normalMap: pores, normalScale: new THREE.Vector2(0.3, 0.3), roughness: 0.5 });
  const lip = M({ color: new THREE.Color(tone).lerp(new THREE.Color('#9a4a44'), 0.42), roughness: 0.4, normalMap: pores, normalScale: new THREE.Vector2(0.2, 0.2) });
  const hairM = M({ color: hairC, roughness: 0.62, normalMap: hairTex('scalp') });
  const eyeW = M({ color: '#e2d9cc', roughness: 0.12 }), iris = M({ color: irisTone(agentId), roughness: 0.2 }), pupil = M({ color: '#050505', roughness: 0.1 });
  const sole = M({ color: '#1b1c1f', roughness: 0.85 }), metal = M({ color: '#d5d8dd', metalness: 1, roughness: 0.22 });
  const W = { lower: new THREE.Group(), upper: new THREE.Group() };
  W.upper.position.y = 0.9;
  const add = (parent, geo, mat, cast = true) => { const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = true; parent.add(m); return m; };

  // tenue : matières des vêtements
  let top = null, sleeves = null, pants, shoesUp, glove = null, torsoMat = null, armMatU = null, armMatF = null;
  if (style === 'street') {
    torsoMat = M({ map: torsoSkin(tone), normalMap: torsoRelief(), normalScale: new THREE.Vector2(0.9, 0.9), roughness: 0.52 });
    armMatU = M({ map: armSkin(tone, 'up'), normalMap: pores, normalScale: new THREE.Vector2(0.35, 0.35), roughness: 0.55 });
    armMatF = M({ map: armSkin(tone, 'fore'), normalMap: pores, normalScale: new THREE.Vector2(0.35, 0.35), roughness: 0.55 });
    pants = F('twill', '#77724f'); shoesUp = M({ color: '#d9d6cf', roughness: 0.7 });
  } else if (style === 'commando') {
    top = F('camo', '#ffffff'); sleeves = top; pants = F('camo', '#f2f2f2'); shoesUp = F('cordura', '#6b5a40'); glove = F('cordura', '#3d372d');
  } else if (style === 'urban') {
    top = F('fleece', '#4a4e57'); sleeves = top; pants = F('denim', '#ffffff'); shoesUp = M({ color: '#ecebe6', roughness: 0.6 });
  } else {
    top = F('ripstop', mats.suit.color); sleeves = top; pants = top; shoesUp = M({ color: mats.armor.color.clone().multiplyScalar(0.55), roughness: 0.5, metalness: 0.3 }); glove = F('cordura', '#25272c');
  }

  // ----- jambes (pivot à la hanche) -----
  const legs = [-0.1, 0.1].map(x => {
    const sx = Math.sign(x), pivot = new THREE.Group(); pivot.position.set(x, 0.88, 0); W.lower.add(pivot);
    const loose = style === 'street' ? 0.01 : style === 'urban' ? -0.004 : 0.004;
    add(pivot, surf({ r: legR, y0: -0.84, y1: 0.06, n: 18, seg: 18, off: loose, sz: () => 1.06, deform: (v, phi) => { if (v.z > 0) v.z += 0.008 * gs(v.y + 0.58, 0.07); if (v.z < 0) v.z -= 0.006 * gs(v.y + 0.45, 0.04); if (v.y < -0.7) { const k = Math.sin(v.y * 95 + phi * 2) * 0.0025; v.x *= 1 + k * 10; v.z *= 1 + k * 10; } } }), pants);
    const boot = style === 'commando' || style === 'agent';
    const up = boot ? [[-0.06, 0.02], [0.17, 0.02], [0.205, 0.035], [0.2, 0.065], [0.12, 0.085], [0.06, 0.15], [-0.045, 0.16], [-0.065, 0.1]] : [[-0.058, 0.02], [0.175, 0.02], [0.208, 0.035], [0.196, 0.06], [0.12, 0.08], [0.05, 0.115], [-0.045, 0.12], [-0.066, 0.075]];
    const sg = sideExtrude(up, 0.096, 0.014); sg.translate(0, -0.88, 0.0); add(pivot, sg, shoesUp);
    const so = sideExtrude([[-0.068, 0], [0.212, 0], [0.216, 0.028], [-0.068, 0.028]], 0.106, 0.006); so.translate(0, -0.88, 0); add(pivot, so, style === 'urban' || style === 'street' ? M({ color: '#f1f0ea', roughness: 0.7 }) : sole);
    if (!boot) for (let i = 0; i < 4; i++) { const l = new THREE.BoxGeometry(0.05, 0.005, 0.008); l.rotateX(-0.5); l.translate(0, -0.88 + 0.075 + i * 0.011, -0.08 + i * 0.022); add(pivot, l, M({ color: style === 'street' ? '#ffffff' : '#d0d0d0', roughness: 0.8 })); }
    if (style === 'street' || style === 'commando' || style === 'agent') { // genouillères + sangles
      const kp = style === 'agent' ? mats.armor : M({ color: style === 'street' ? '#2a2b2d' : '#1f2023', roughness: 0.5 });
      add(pivot, surf({ r: legR, y0: -0.52, y1: -0.37, n: 6, seg: 10, off: loose + 0.014, sz: () => 1.06, phi0: Math.PI - 0.95, phiL: 1.9 }), kp);
      for (const y of [-0.5, -0.39]) add(pivot, surf({ r: legR, y0: y - 0.007, y1: y + 0.007, n: 1, seg: 18, off: loose + 0.006, sz: () => 1.06 }), M({ color: '#18191b', roughness: 0.7 }));
    }
    if (style === 'street' || style === 'commando') { // poches cargo sur la cuisse
      const pk = rbox(0.11, 0.13, 0.03, 0.01); pk.rotateY(Math.PI / 2); pk.translate(sx * (0.098 + loose), -0.27, 0.005); add(pivot, pk, pants);
      const fl = rbox(0.116, 0.035, 0.034, 0.008); fl.rotateY(Math.PI / 2); fl.translate(sx * (0.1 + loose), -0.2, 0.005); add(pivot, fl, pants);
    }
    if (style === 'agent') add(pivot, surf({ r: legR, y0: -0.3, y1: -0.1, n: 6, seg: 10, off: 0.016, sz: () => 1.06, phi0: Math.PI - 0.8, phiL: 1.6 }), mats.armor);
    return pivot;
  });

  // ----- bassin, ceinture, torse, cou -----
  add(W.upper, surf({ r: pelvisR, y0: -0.2, y1: 0.07, n: 10, seg: 22, sx: () => 1.12, sz: () => 0.8, off: style === 'street' ? 0.008 : 0.002 }), pants);
  add(W.upper, surf({ r: () => 0.156, y0: 0.026, y1: 0.072, n: 1, seg: 24, sx: () => 1.12, sz: () => 0.84 }), M({ color: '#1e1a17', roughness: 0.55 }));
  { const b = rbox(0.05, 0.036, 0.012, 0.004); b.translate(0, 0.049, -0.134); add(W.upper, b, metal); }
  if (style === 'street') {
    add(W.upper, surf({ r: torsoR, y0: -0.02, y1: 0.64, n: 26, seg: 30, sx: torsoSX, sz: torsoSZ, deform: pecDeform(0.013) }), torsoMat);
    add(W.upper, surf({ r: torsoR, y0: 0.062, y1: 0.092, n: 2, seg: 30, sx: torsoSX, sz: torsoSZ, off: 0.005 }), M({ color: '#f3f2ee', roughness: 0.85 })); // élastique du caleçon
    // chaîne en argent : maillons le long d'une courbe autour du cou, médaillon « éclipse » à la couleur de l'agent
    const pts = []; for (let i = 0; i < 40; i++) { const a = i / 40 * TAU, fr = Math.max(0, -Math.cos(a)), y = 0.565 - fr * fr * 0.13 + (1 - fr) * 0.01, rr = torsoR(y) + 0.006; pts.push(new THREE.Vector3(Math.sin(a) * rr * torsoSX(y), y, Math.cos(a) * rr * torsoSZ(y) - fr * 0.004)); }
    const curve = new THREE.CatmullRomCurve3(pts, true);
    for (let i = 0; i < 64; i++) { const t = i / 64, p = curve.getPointAt(t), tg = curve.getTangentAt(t), l = new THREE.TorusGeometry(0.0055, 0.0017, 5, 8); const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), tg); l.applyQuaternion(q); if (i % 2) l.applyQuaternion(new THREE.Quaternion().setFromAxisAngle(tg, Math.PI / 2)); l.translate(p.x, p.y, p.z); add(W.upper, l, metal, false); }
    const pd = new THREE.CylinderGeometry(0.022, 0.022, 0.006, 20); pd.rotateX(Math.PI / 2); pd.translate(0, 0.42, frontZ(0.42) - 0.01); add(W.upper, pd, metal);
    const pr = new THREE.TorusGeometry(0.017, 0.003, 6, 20); pr.translate(0, 0.42, frontZ(0.42) - 0.014); add(W.upper, pr, mats.glow, false);
  } else if (style === 'urban') { // sweat à capuche : corps ample, capuche baissée, cordons, poche ventrale, bord-côte
    add(W.upper, surf({ r: torsoR, y0: -0.12, y1: 0.6, n: 24, seg: 28, sx: torsoSX, sz: torsoSZ, off: 0.022 }), top);
    add(W.upper, surf({ r: torsoR, y0: -0.13, y1: -0.08, n: 2, seg: 28, sx: torsoSX, sz: torsoSZ, off: 0.026 }), F('rib', '#40444c'));
    const hood = new THREE.TorusGeometry(0.1, 0.04, 10, 20, Math.PI * 1.25); hood.rotateX(Math.PI / 2); hood.rotateY(Math.PI * 0.125); hood.scale(1.1, 1, 0.95); hood.translate(0, 0.58, 0.03); add(W.upper, hood, top);
    for (const s of [-1, 1]) { add(W.upper, cap(0.004, 0.11, s * 0.035, 0.49, frontZ(0.5, 0.03)), M({ color: '#d8d8d8', roughness: 0.7 })); }
    const pk = rbox(0.22, 0.11, 0.02, 0.02); pk.translate(0, 0.09, frontZ(0.09, 0.03)); add(W.upper, pk, top);
  } else {
    add(W.upper, surf({ r: torsoR, y0: -0.04, y1: 0.6, n: 24, seg: 28, sx: torsoSX, sz: torsoSZ, off: 0.007, deform: pecDeform(0.006) }), top);
    if (style === 'commando') { // porte-plaques : plaques avant/arrière, ceinture abdominale, bretelles, porte-chargeurs, écusson d'équipe
      const pc = F('cordura', '#6e6049');
      const fp = rbox(0.29, 0.31, 0.045, 0.03); fp.translate(0, 0.29, frontZ(0.3, 0.03)); add(W.upper, fp, pc);
      const bp = rbox(0.3, 0.32, 0.045, 0.03); bp.translate(0, 0.3, 0.125); add(W.upper, bp, pc);
      add(W.upper, surf({ r: torsoR, y0: 0.12, y1: 0.25, n: 4, seg: 28, sx: torsoSX, sz: torsoSZ, off: 0.024 }), pc);
      for (const s of [-1, 1]) { const st = rbox(0.05, 0.03, 0.26, 0.008); st.translate(s * 0.1, 0.5, 0.0); add(W.upper, st, pc); }
      for (const x of [-0.085, 0, 0.085]) { const p = rbox(0.075, 0.12, 0.035, 0.01); p.translate(x, 0.2, frontZ(0.2, 0.07)); add(W.upper, p, pc); const fl = rbox(0.079, 0.03, 0.04, 0.008); fl.translate(x, 0.262, frontZ(0.26, 0.072)); add(W.upper, fl, pc); }
    } else { // agents : plastron, plaques abdominales et dorsales, liseré lumineux, bande d'équipe, sac
      add(W.upper, surf({ r: torsoR, y0: 0.2, y1: 0.46, n: 8, seg: 16, sx: torsoSX, sz: torsoSZ, off: 0.022, phi0: Math.PI - 1.05, phiL: 2.1 }), mats.armor);
      add(W.upper, surf({ r: torsoR, y0: 0.44, y1: 0.452, n: 1, seg: 16, sx: torsoSX, sz: torsoSZ, off: 0.025, phi0: Math.PI - 1.0, phiL: 2.0 }), mats.glow, false);
      for (const y of [0.05, 0.12]) add(W.upper, surf({ r: torsoR, y0: y, y1: y + 0.055, n: 2, seg: 12, sx: torsoSX, sz: torsoSZ, off: 0.016, phi0: Math.PI - 0.75, phiL: 1.5 }), mats.armor);
      add(W.upper, surf({ r: torsoR, y0: 0.18, y1: 0.46, n: 8, seg: 16, sx: torsoSX, sz: torsoSZ, off: 0.02, phi0: -1.0, phiL: 2.0 }), mats.armor);
      const ts = new THREE.BoxGeometry(0.22, 0.03, 0.008); ts.translate(0, 0.37, frontZ(0.37, 0.03)); add(W.upper, ts, mats.team, false);
      if (!noPack) { // sac (remplacé par l'objet de dos du casier, 1.87)
        const pack = rbox(0.28, 0.3, 0.12, 0.03); pack.translate(0, 0.3, 0.2); add(W.upper, pack, top);
        const gl = new THREE.BoxGeometry(0.05, 0.18, 0.01); gl.translate(0.08, 0.3, 0.262); add(W.upper, gl, mats.glow, false);
      }
    }
  }
  add(W.upper, surf({ r: keys([[0.54, 0.057], [0.6, 0.05], [0.66, 0.047], [0.72, 0.045]]), y0: 0.54, y1: 0.72, n: 6, seg: 16, sz: () => 1.05, deform: v => { v.z += 0.012; } }), skin);
  const chest = W.upper.children[W.upper.children.length - 1];

  // ----- tête -----
  const head = new THREE.Group(); head.position.set(0, 0.735, 0); W.upper.add(head);
  add(head, headGeo(), face);
  add(head, noseGeo(), skin);
  const lashM = M({ color: '#120d0b', roughness: 0.6 });
  const nostril = M({ color: new THREE.Color(tone).multiplyScalar(0.28), roughness: 0.9 });
  for (const s of [-1, 1]) {
    add(head, ell(0.0118, 0.0118, 0.0118, s * 0.031, 0.012, -0.0755, 14), eyeW, false);
    const ir = new THREE.CircleGeometry(0.0061, 18); ir.rotateY(Math.PI); ir.translate(s * 0.031, 0.0115, -0.0875); add(head, ir, iris, false);
    const pu = new THREE.CircleGeometry(0.0026, 12); pu.rotateY(Math.PI); pu.translate(s * 0.031, 0.0115, -0.0877); add(head, pu, pupil, false);
    const lid = new THREE.SphereGeometry(0.0128, 14, 6, 0, TAU, 0, 1.22); lid.rotateX(-0.28); lid.translate(s * 0.031, 0.012, -0.0755); add(head, lid, skin, false); // paupière supérieure
    const lash = new THREE.TorusGeometry(0.0121, 0.0008, 4, 16, Math.PI * 0.72); lash.rotateZ(Math.PI * 0.14); lash.rotateX(Math.PI / 2); lash.rotateY(Math.PI); lash.translate(0, 0.0128 * Math.cos(1.22), 0); lash.rotateX(-0.28); lash.translate(s * 0.031, 0.012, -0.0755); add(head, lash, lashM, false);
    const lo = new THREE.SphereGeometry(0.0125, 14, 5, 0, TAU, Math.PI - 0.95, 0.95); lo.rotateX(0.2); lo.translate(s * 0.031, 0.012, -0.0755); add(head, lo, skin, false); // paupière inférieure
    const ear = ell(0.008, 0.028, 0.018, s * 0.079, -0.002, 0.008, 10); add(head, ear, skin);
    add(head, ell(0.0052, 0.0054, 0.0064, s * 0.0102, -0.0365, -0.0902, 12), skin, false); // ailes du nez
    add(head, ell(0.0026, 0.0014, 0.0042, s * 0.0058, -0.0438, -0.0975, 8), nostril, false); // narines
  }
  { const ul = lipGeo(true); ul.translate(0, -0.0525, -0.0898); add(head, ul, lip, false); const ll = lipGeo(false); ll.translate(0, -0.0573, -0.0892); add(head, ll, lip, false); }
  // cheveux / couvre-chef selon la tenue
  const scalp = (thetaFront, thetaBack, scale) => { // calotte de cheveux : dessus complet + arrière et côtés jusqu'à la nuque
    const top = new THREE.SphereGeometry(1, 28, 10, 0, TAU, 0, thetaFront); top.scale(0.079 * scale, 0.114 * scale, 0.1 * scale); top.translate(0, 0.004, 0.003); add(head, top, hairM);
    const back = new THREE.SphereGeometry(1, 22, 10, Math.PI * 1.5 + 1.0, TAU - 2.0, thetaFront, thetaBack - thetaFront); back.scale(0.08 * scale, 0.114 * scale, 0.102 * scale); back.translate(0, 0.004, 0.003); add(head, back, hairM);
  };
  let hd = head, hatHolder = new THREE.Group(), skipAcc = style !== 'agent';
  // 1.87 : les couvre-chefs sont dessinés pour une tête ronde de rayon 0,16 ; la vraie tête est plus étroite que haute
  if (style === 'agent') hatHolder.scale.set(0.66, 0.84, 0.76); else hatHolder.scale.set(0.58, 0.78, 0.7);
  hatHolder.position.y = style === 'agent' ? 0.0 : -0.005; head.add(hatHolder);
  if (style === 'street') { // tresses : calotte + mèches tressées qui tombent jusqu'aux épaules
    scalp(0.95, 1.85, 1.04);
    const bm = M({ color: hairC, roughness: 0.55, normalMap: hairTex('braid'), normalScale: new THREE.Vector2(1, 1) }); const R = rng(hash(agentId) + 3), geos = [];
    for (let i = 0; i < 26; i++) {
      const a = (i / 25 - 0.5) * 3.8 + (R() - 0.5) * 0.1, el = 0.55 + R() * 0.45, out = new THREE.Vector3(Math.sin(a), 0, Math.cos(a));
      const s0 = new THREE.Vector3(Math.sin(a) * 0.082 * Math.cos(el - 0.55), 0.04 + 0.06 * (el - 0.55) / 0.45, Math.cos(a) * 0.104 * Math.cos(el - 0.55));
      const p1 = s0.clone().addScaledVector(out, 0.022).add(new THREE.Vector3(0, -0.035, 0)), p2 = p1.clone().addScaledVector(out, 0.012).add(new THREE.Vector3((R() - 0.5) * 0.01, -0.07, 0)), p3 = p2.clone().add(new THREE.Vector3((R() - 0.5) * 0.015, -0.06 - R() * 0.03, 0.01));
      geos.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([s0, p1, p2, p3]), 10, 0.0062, 5));
    }
    for (const g of geos) add(head, g, bm, false);
  } else if (style === 'urban') { // coupe courte + casquette (logo à la couleur de l'agent)
    scalp(1.0, 1.7, 1.02);
    const capM = M({ color: '#1c1d22', roughness: 0.75, map: fabric('twill').map });
    const crown = new THREE.SphereGeometry(1, 26, 10, 0, TAU, 0, 1.25); crown.scale(0.086, 0.118, 0.106); crown.translate(0, 0.01, 0.004); add(head, crown, capM);
    const brim = new THREE.CircleGeometry(0.075, 20, Math.PI / 2 - 1.1, 2.2); brim.rotateX(-Math.PI / 2 + 0.12); brim.scale(1, 1, 0.9); brim.translate(0, 0.05, -0.065); const bmm = M({ color: '#1c1d22', roughness: 0.75, side: THREE.DoubleSide }); add(head, brim, bmm);
    const logo = new THREE.CircleGeometry(0.0075, 16); logo.rotateY(Math.PI); logo.translate(0, 0.072, -0.0915); add(head, logo, mats.glow, false);
    hatHolder.visible = false;
  } else if (style === 'commando') { // casque à rails, support de vision nocturne, casque antibruit, voyant d'équipe
    scalp(0.9, 1.5, 1.01);
    const hm = F('cordura', '#5f5442', { roughness: 0.7 });
    const dome = new THREE.SphereGeometry(1, 28, 12, 0, TAU, 0, 1.32); dome.scale(0.096, 0.126, 0.114); dome.translate(0, 0.012, 0.006); add(head, dome, hm);
    for (const s of [-1, 1]) { const rl = rbox(0.012, 0.03, 0.09, 0.004); rl.translate(s * 0.093, 0.03, 0.01); add(head, rl, M({ color: '#2b2924', roughness: 0.6 })); const cup = new THREE.CylinderGeometry(0.032, 0.032, 0.026, 18); cup.rotateZ(Math.PI / 2); cup.translate(s * 0.089, -0.008, 0.006); add(head, cup, M({ color: '#262624', roughness: 0.6 })); }
    const nv = rbox(0.04, 0.03, 0.018, 0.005); nv.translate(0, 0.095, -0.098); add(head, nv, M({ color: '#2b2924', roughness: 0.5, metalness: 0.4 }));
    const strobe = rbox(0.022, 0.012, 0.02, 0.003); strobe.translate(0, 0.128, 0.03); add(head, strobe, mats.team, false);
    hatHolder.position.y = 0.02;
  } else { // agents : casque intégral ouvert sous la visière, visière lumineuse, bande d'équipe
    const dome = new THREE.SphereGeometry(1, 28, 12, 0, TAU, 0, 1.35); dome.scale(0.1, 0.13, 0.116); dome.translate(0, 0.008, 0.006); add(head, dome, mats.armor);
    const back = new THREE.SphereGeometry(1, 22, 8, Math.PI * 1.5 + 0.95, TAU - 1.9, 1.35, 0.75); back.scale(0.1, 0.13, 0.116); back.translate(0, 0.008, 0.006); add(head, back, mats.armor);
    const vis = new THREE.CylinderGeometry(0.1, 0.098, 0.034, 24, 1, true, Math.PI - 1.15, 2.3); vis.scale(0.98, 1, 1.0); vis.translate(0, 0.014, -0.006); add(head, vis, mats.glow, false);
    for (const s of [-1, 1]) { const st = new THREE.BoxGeometry(0.006, 0.012, 0.07); st.translate(s * 0.1, 0.055, 0.02); add(head, st, mats.team, false); }
    hd = new THREE.Group(); hd.scale.setScalar(0.8); head.add(hd);
  }

  // ----- bras (pivot à l'épaule ; coude légèrement fléchi ; main fermée sur l'arme) -----
  const arms = [-0.185, 0.185].map(x => {
    const sx = Math.sign(x), pivot = new THREE.Group(); pivot.position.set(x, 0.45, 0); W.upper.add(pivot);
    const inner = new THREE.Group(); inner.rotation.z = sx < 0 ? 0.42 : -0.1; pivot.add(inner);
    const bare = style === 'street', slv = bare ? 0 : style === 'urban' ? 0.016 : 0.008;
    add(inner, ell(0.062 + slv, 0.068 + slv, 0.064 + slv, sx * 0.008, -0.02, 0, 16), bare ? armMatU : sleeves);
    add(inner, surf({ r: upArmR, y0: -0.29, y1: 0.0, n: 10, seg: 16, sx: () => 0.95, off: slv, deform: v => { if (v.z < 0) v.z -= 0.008 * gs(v.y + 0.14, 0.05); else v.z += 0.005 * gs(v.y + 0.1, 0.06); } }), bare ? armMatU : sleeves);
    if (style === 'agent') add(inner, surf({ r: upArmR, y0: -0.11, y1: 0.02, n: 4, seg: 12, sx: () => 0.95, off: 0.03, phi0: sx > 0 ? Math.PI / 2 - 1.3 : -Math.PI / 2 - 1.3, phiL: 2.6 }), mats.armor);
    if (style === 'commando' && sx < 0) { const pt = rbox(0.004, 0.05, 0.05, 0.002); pt.translate(sx * 0.06, -0.08, 0); add(inner, pt, mats.team, false); }
    const elbow = new THREE.Group(); elbow.position.y = -0.29; elbow.rotation.x = 0.35; inner.add(elbow);
    add(elbow, ell(0.038 + slv, 0.038 + slv, 0.038 + slv, 0, 0, 0.004, 12), bare ? armMatF : sleeves);
    add(elbow, surf({ r: foreR, y0: -0.26, y1: 0.0, n: 10, seg: 16, sx: () => 1.12, sz: () => 0.92, off: slv }), bare ? armMatF : sleeves);
    if (style === 'urban') add(elbow, surf({ r: foreR, y0: -0.26, y1: -0.22, n: 1, seg: 16, sx: () => 1.12, sz: () => 0.92, off: 0.018 }), F('rib', '#40444c'));
    if (style === 'agent') add(elbow, surf({ r: foreR, y0: -0.22, y1: -0.04, n: 5, seg: 12, sx: () => 1.12, sz: () => 0.92, off: 0.014, phi0: sx > 0 ? Math.PI / 2 - 1.2 : -Math.PI / 2 - 1.2, phiL: 2.4 }), mats.armor);
    if (style === 'street') add(elbow, surf({ r: () => 0.029, y0: -0.245, y1: -0.228, n: 1, seg: 16, sx: () => 1.12, sz: () => 0.92 }), sx < 0 ? mats.team : metal, false);
    if (style === 'urban') add(elbow, surf({ r: () => 0.03, y0: -0.25, y1: -0.236, n: 1, seg: 16, sx: () => 1.12, sz: () => 0.92 }), mats.team, false);
    const hm = glove || skin;
    add(elbow, ell(0.024, 0.046, 0.04, 0, -0.3, -0.004, 12), hm);
    const fist = new THREE.TorusGeometry(0.019, 0.0115, 8, 14); fist.translate(0, -0.33, -0.012); add(elbow, fist, hm);
    add(elbow, cap(0.0095, 0.03, -sx * 0.016, -0.3, -0.03), hm);
    return pivot;
  });
  arms[0].rotation.x = 1.2; arms[1].rotation.x = 1.35;
  return { lower: W.lower, upper: W.upper, legs, arms, head, hd, hatHolder, chest, skipAcc };
}
