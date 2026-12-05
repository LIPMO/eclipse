// 1.64 : décor des cartes compétitives. Purement visuel : AUCUNE collision ajoutée, plan et lignes de vue inchangés.
// Dans la zone de jeu, le décor est soit plaqué au sol, soit plaqué aux murs (quelques cm), soit au-dessus de 4,5 m ;
// tout ce qui est volumineux est hors de l'arène ou sur le sommet des murs (9 m).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CELL, WALL_H, findPath } from '/shared/maps.js';

let seed = 11; const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const pick = a => a[Math.floor(R() * a.length)];
const col = (geo, c) => { const n = geo.attributes.position.count, a = new Float32Array(n * 3), C = new THREE.Color(c); for (let i = 0; i < n; i++) { a[i * 3] = C.r; a[i * 3 + 1] = C.g; a[i * 3 + 2] = C.b; } geo.setAttribute('color', new THREE.BufferAttribute(a, 3)); return geo.index ? geo.toNonIndexed() : geo; };
const box = (w, h, d, x, y, z, c) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); return col(g, c); };
const canvasTex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };

export function buildDecor(S, m, { quality = 'medium', softTex = null } = {}) {
  if (m.structures) return null; // cartes Battle Royale : bâtiments déjà détaillés
  seed = 11 + m.id.length * 7;
  const hi = quality !== 'low', [W, H] = m.size, th = m.theme;
  const isWall = (i, j) => i < 0 || j < 0 || i >= m.w || j >= m.h || !(m.walkable(i, j) || 'cC'.includes(m.grid[j][i]));
  const floor = (i, j) => !isWall(i, j);
  const B = { solid: [], glow: [], add: [] }, anim = [];
  const flush = (geos, mat, opts = {}) => { if (!geos.length) return null; const mesh = new THREE.Mesh(mergeGeometries(geos), mat); mesh.castShadow = !!opts.cast; mesh.receiveShadow = !!opts.recv; if (opts.order) mesh.renderOrder = opts.order; S.add(mesh); return mesh; };
  // faces de murs qui donnent sur le sol : [x, z, nx, nz] (point au pied du mur, normale vers l'allée)
  const faces = [];
  for (let j = 0; j < m.h; j++) for (let i = 0; i < m.w; i++) if (floor(i, j)) for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (isWall(i + di, j + dj) && i + di > 0 && j + dj > 0 && i + di < m.w - 1 && j + dj < m.h - 1 || isWall(i + di, j + dj))
    faces.push({ x: (i + 0.5 + di * 0.5) * CELL, z: (j + 0.5 + dj * 0.5) * CELL, nx: -di, nz: -dj, i, j });
  // allées d'une case entre deux murs (pour tendre des toiles, câbles, lianes au-dessus)
  const lanes = [];
  for (let j = 1; j < m.h - 1; j++) for (let i = 1; i < m.w - 1; i++) if (floor(i, j)) {
    if (isWall(i - 1, j) && isWall(i + 1, j)) lanes.push({ x: (i + 0.5) * CELL, z: (j + 0.5) * CELL, ax: 'x' });
    else if (isWall(i, j - 1) && isWall(i, j + 1)) lanes.push({ x: (i + 0.5) * CELL, z: (j + 0.5) * CELL, ax: 'z' });
  }
  const wallTops = []; for (let j = 0; j < m.h; j++) for (let i = 0; i < m.w; i++) if (isWall(i, j)) wallTops.push({ x: (i + 0.5) * CELL, z: (j + 0.5) * CELL, i, j, edge: i === 0 || j === 0 || i === m.w - 1 || j === m.h - 1 });
  // objet orienté le long d'un mur (u : décalage le long du mur, v : hauteur, off : distance au mur)
  const onFace = (f, w, h, d, u, v, off, c) => { const g = new THREE.BoxGeometry(f.nx ? d : w, h, f.nx ? w : d); g.translate(f.x + f.nx * off + (f.nx ? 0 : u), v, f.z + f.nz * off + (f.nx ? u : 0)); return col(g, c); };
  const ring = (n, r0, r1) => Array.from({ length: n }, (_, k) => { const a = k / n * Math.PI * 2 + R() * 0.3, r = r0 + R() * (r1 - r0); return [W / 2 + Math.cos(a) * r, H / 2 + Math.sin(a) * r]; });
  const R0 = Math.hypot(W, H) / 2 + 6;

  // ===== commun : murs moins plats (plinthe + piliers d'angle, 6 à 12 cm) =====
  const dark = new THREE.Color(th.hemiGround).lerp(new THREE.Color('#000'), 0.25).getStyle();
  for (const b of m.boxes) if (b.kind === 'wall') {
    const sx = b.max[0] - b.min[0], sz = b.max[2] - b.min[2], cx = (b.min[0] + b.max[0]) / 2, cz = (b.min[2] + b.max[2]) / 2;
    B.solid.push(box(sx + 0.12, 0.55, sz + 0.12, cx, 0.275, cz, dark));
    for (const [x, z] of [[b.min[0], b.min[2]], [b.max[0], b.min[2]], [b.min[0], b.max[2]], [b.max[0], b.max[2]]]) B.solid.push(box(0.36, WALL_H, 0.36, x + (x === b.min[0] ? 0.12 : -0.12), WALL_H / 2, z + (z === b.min[2] ? 0.12 : -0.12), dark));
    if (sx > 9 || sz > 9) B.solid.push(box(sx + 0.08, 0.3, sz + 0.08, cx, 3.2, cz, dark)); // corniche
  }
  // ===== commun : sites A/B mieux marqués (contour au sol + flèches peintes depuis les départs) =====
  const arrowTex = canvasTex(256, 256, (g) => { g.fillStyle = 'rgba(255,255,255,.9)'; g.beginPath(); g.moveTo(128, 20); g.lineTo(220, 130); g.lineTo(160, 130); g.lineTo(160, 236); g.lineTo(96, 236); g.lineTo(96, 130); g.lineTo(36, 130); g.closePath(); g.fill(); });
  const siteCol = { A: '#ff7a59', B: '#59a6ff' }, decals = [];
  for (const k of ['A', 'B']) {
    const site = m.sites?.[k]; if (!site?.cells?.length) continue;
    const set = new Set(site.cells.map(c => c.join()));
    for (const [i, j] of site.cells) for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!set.has([i + di, j + dj].join())) {
      const x = (i + 0.5 + di * 0.5) * CELL - di * 0.15, z = (j + 0.5 + dj * 0.5) * CELL - dj * 0.15;
      B.glow.push(box(di ? 0.18 : CELL, 0.02, di ? CELL : 0.18, x, 0.03, z, siteCol[k]));
    }
    // flèches au sol des deux départs vers le site
    for (const sp of [m.spawns?.atk?.[0], m.spawns?.def?.[0]]) {
      if (!sp || !site.center) continue;
      const path = findPath(m, sp, site.center); if (!path) continue;
      let acc = 0;
      for (let n = 1; n < path.length; n++) {
        const [ax, az] = path[n - 1], [bx, bz] = path[n], L = Math.hypot(bx - ax, bz - az); acc += L;
        if (acc < 14 || n > path.length - 3) continue; acc = 0;
        if (decals.some(d => Math.hypot(d[0] - ax, d[1] - az) < 6)) continue;
        decals.push([ax, az]);
        const yaw = Math.atan2(bx - ax, bz - az);
        const g = new THREE.PlaneGeometry(1.6, 1.6); g.rotateX(-Math.PI / 2); g.rotateY(yaw + Math.PI); g.translate(ax, 0.025, az);
        const mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: arrowTex, color: siteCol[k], transparent: true, opacity: 0.55, depthWrite: false })); S.add(mesh);
        const lt = canvasTex(128, 128, (c) => { c.font = 'bold 100px Chakra Petch, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#fff'; c.fillText(k, 64, 70); });
        const lg = new THREE.PlaneGeometry(1.1, 1.1); lg.rotateX(-Math.PI / 2); lg.rotateY(yaw + Math.PI); lg.translate(ax - Math.sin(yaw) * 1.4, 0.026, az - Math.cos(yaw) * 1.4);
        S.add(new THREE.Mesh(lg, new THREE.MeshBasicMaterial({ map: lt, color: siteCol[k], transparent: true, opacity: 0.6, depthWrite: false })));
      }
    }
  }

  // ===== carte par carte =====
  const id = m.id;
  if (id === 'dune') {
    // toiles tendues au-dessus des allées étroites (ombre), palmiers et dunes autour, antenne radio
    const cloths = ['#d9b98a', '#c96a3a', '#e8dcc0', '#8a5a3a'];
    lanes.filter((_, k) => k % 2 === 0).slice(0, 14).forEach(l => { const g = new THREE.PlaneGeometry(l.ax === 'x' ? CELL : CELL * 1.6, l.ax === 'x' ? CELL * 1.6 : CELL, 4, 4); const p = g.attributes.position; for (let k = 0; k < p.count; k++) p.setZ(k, -Math.abs(Math.sin(p.getX(k) / CELL * Math.PI)) * 0.3); g.rotateX(-Math.PI / 2); g.translate(l.x, 5.8, l.z); const mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: pick(cloths), side: THREE.DoubleSide, roughness: 0.9 })); mesh.castShadow = true; S.add(mesh); });
    faces.filter((_, k) => k % 5 === 1).forEach((f, k) => {
      const c = pick(cloths), u = (R() - 0.5) * 1.6;
      if (k % 3 === 0) { // auvent (au-dessus de 4,5 m)
        const g = new THREE.PlaneGeometry(2.6, 1.8); g.rotateX(-Math.PI / 2 + 0.45); g.rotateY(Math.atan2(f.nx, f.nz)); g.translate(f.x + f.nx * 0.85 + (f.nx ? 0 : u), 4.9, f.z + f.nz * 0.85 + (f.nx ? u : 0)); const ms = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: c, side: THREE.DoubleSide, roughness: 0.9 })); ms.castShadow = true; S.add(ms);
      } else if (k % 3 === 1) { B.solid.push(onFace(f, 1.3, 2.0, 0.03, u, 2.3, 0.03, c), onFace(f, 1.1, 0.12, 0.04, u, 2.3, 0.05, pick(['#e8dcc0', '#2a4a7a', '#c9a22a'])), onFace(f, 1.5, 0.08, 0.08, u, 3.35, 0.06, '#5a3a20')); }
      else { B.solid.push(onFace(f, 1.0, 1.2, 0.04, u, 3.0, 0.03, '#5a3a20'), onFace(f, 0.44, 1.1, 0.05, u - 0.25, 3.0, 0.05, '#2f6a8a'), onFace(f, 0.44, 1.1, 0.05, u + 0.25, 3.0, 0.05, '#2f6a8a')); }
    });
    for (const [x, z] of ring(hi ? 26 : 12, R0, R0 + 30)) { const h = 11 + R() * 5, lean = (R() - 0.5) * 0.5; for (let k = 0; k < 6; k++) B.solid.push(box(0.55 - k * 0.04, h / 6, 0.55 - k * 0.04, x + lean * k, h / 12 + k * h / 6, z, '#7a5a3a')); for (let k = 0; k < 7; k++) { const a = k / 7 * Math.PI * 2, g = new THREE.BoxGeometry(4.2, 0.12, 0.9); g.translate(2, 0, 0); g.rotateZ(-0.35); g.rotateY(a); g.translate(x + lean * 6, h + 0.3, z); B.solid.push(col(g, '#3f7a2f')); } }
    for (const [x, z] of ring(14, R0 + 25, R0 + 80)) { const g = new THREE.SphereGeometry(22 + R() * 18, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2); g.scale(1.6, 0.35 + R() * 0.2, 1); g.translate(x, -1, z); B.solid.push(col(g, '#e2b47a')); }
    const t = wallTops.find(w => w.edge && w.i === Math.floor(m.w / 2)) || wallTops[0];
    for (let k = 0; k < 8; k++) { const s = 1.4 - k * 0.15; for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) B.solid.push(box(0.1, 1.6, 0.1, t.x + dx * s / 2, WALL_H + 0.8 + k * 1.6, t.z + dz * s / 2, '#b8b8b0')); }
    const light = new THREE.Mesh(new THREE.SphereGeometry(0.35, 8, 6), new THREE.MeshBasicMaterial({ color: '#ff2020', toneMapped: false })); light.position.set(t.x, WALL_H + 13.2, t.z); S.add(light); anim.push(T => { light.visible = Math.floor(T * 1.2) % 2 === 0; });
  }
  if (id === 'neon' || id === 'cube') {
    const NEON = ['#ff2fd0', '#19e3ff', '#fff200', '#ff6a3d', '#7cff6b', '#b26bff'];
    if (id === 'neon') {
      // enseignes lumineuses inventées, qui clignotent ; écrans géants animés ; câbles ; flaques
      const words = ['KAIJU BAR', 'NEXUS', 'ラーメン', 'HOTEL 24H', 'CYBER', 'NOODLES', 'PIXEL', 'ARCADE', 'カフェ', 'OPEN'];
      faces.filter((_, k) => k % 4 === 1).slice(0, 34).forEach((f, k) => {
        const c = NEON[k % NEON.length], txt = words[k % words.length];
        const tex = canvasTex(512, 128, (g, w, h) => { g.clearRect(0, 0, w, h); g.font = 'bold 84px Chakra Petch, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.shadowColor = c; g.shadowBlur = 24; g.strokeStyle = c; g.lineWidth = 6; g.strokeText(txt, w / 2, h / 2 + 4); g.fillStyle = '#ffffff'; g.fillText(txt, w / 2, h / 2 + 4); });
        const geo = new THREE.PlaneGeometry(3.4, 0.85); geo.rotateY(Math.atan2(f.nx, f.nz)); geo.translate(f.x + f.nx * 0.05, 2.7 + (k % 4) * 1.15, f.z + f.nz * 0.05);
        const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false, depthWrite: false }); S.add(new THREE.Mesh(geo, mat));
        const ph = R() * 10; if (k % 3 === 0) anim.push(T => { mat.opacity = Math.sin(T * 7 + ph) * Math.sin(T * 2.3 + ph) > 0.82 ? 0.15 : 1; });
      });
      const scr = canvasTex(256, 512, (g, w, h) => { for (let y = 0; y < h; y += 64) { g.fillStyle = NEON[(y / 64) % NEON.length]; g.fillRect(0, y, w, 64); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, y + 40, w, 24); g.fillStyle = '#fff'; g.font = 'bold 30px Chakra Petch'; g.fillText(['BUY', 'EAT', 'PLAY', 'NOW', 'NEO', 'GO', 'WIN', '2099'][(y / 64) % 8], 20, y + 34); } });
      scr.wrapT = THREE.RepeatWrapping; scr.repeat.set(1, 0.4);
      faces.filter(f => f.i % 5 === 0 && f.j % 3 === 1).slice(0, 6).forEach(f => { const geo = new THREE.PlaneGeometry(3.2, 2.8); geo.rotateY(Math.atan2(f.nx, f.nz)); geo.translate(f.x + f.nx * 0.06, 7.1, f.z + f.nz * 0.06); S.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: scr, toneMapped: false }))); });
      anim.push(T => { scr.offset.y = (T * 0.06) % 1; });
      for (const l of lanes.slice(0, 22)) for (let k = 0; k < 3; k++) { const y = 6.3 + k * 0.7 + R() * 0.3, pts = []; for (let s = 0; s <= 10; s++) { const u = s / 10 - 0.5, sag = (1 - (2 * u) ** 2) * 0.45; pts.push(new THREE.Vector3(l.x + (l.ax === 'x' ? u * CELL : (k - 1) * 0.5), y - sag, l.z + (l.ax === 'z' ? u * CELL : (k - 1) * 0.5))); } S.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: '#0c0c12' }))); }
      for (let k = 0; k < (hi ? 26 : 10); k++) { const fl = m.floor[Math.floor(R() * m.floor.length)]; const g = new THREE.CircleGeometry(0.7 + R() * 1.1, 18); g.scale(1, 0.6 + R() * 0.5, 1); g.rotateX(-Math.PI / 2); g.translate((fl[0] + 0.2 + R() * 0.6) * CELL, 0.012, (fl[1] + 0.2 + R() * 0.6) * CELL); B.add.push(col(g, pick(NEON))); }
    } else {
      // CUBE : sol lumineux qui pulse, bordures néon, écran géant du score
      const fl = new THREE.Mesh(new THREE.PlaneGeometry(W, H, 1, 1), new THREE.MeshBasicMaterial({ map: canvasTex(64, 64, (g) => { g.clearRect(0, 0, 64, 64); g.strokeStyle = '#ffffff'; g.lineWidth = 2; g.strokeRect(1, 1, 62, 62); }), color: th.accent || '#19e3ff', transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false }));
      fl.material.map.wrapS = fl.material.map.wrapT = THREE.RepeatWrapping; fl.material.map.repeat.set(W / 2, H / 2); fl.rotation.x = -Math.PI / 2; fl.position.set(W / 2, 0.02, H / 2); S.add(fl);
      anim.push(T => { fl.material.opacity = 0.12 + 0.22 * Math.pow(0.5 + 0.5 * Math.sin(T * 3.2), 3); });
      for (const f of faces) { B.glow.push(onFace(f, CELL, 0.08, 0.04, 0, 0.12, 0.02, NEON[(f.i + f.j) % 2 ? 0 : 1])); B.glow.push(onFace(f, CELL, 0.08, 0.04, 0, WALL_H - 0.3, 0.02, NEON[(f.i + f.j) % 2 ? 1 : 0])); }
      const sc = document.createElement('canvas'); sc.width = 512; sc.height = 256; const st = new THREE.CanvasTexture(sc); st.colorSpace = THREE.SRGBColorSpace;
      const scr = new THREE.Mesh(new THREE.PlaneGeometry(14, 7), new THREE.MeshBasicMaterial({ map: st, toneMapped: false, side: THREE.DoubleSide })); scr.position.set(W / 2, WALL_H + 6, -3); S.add(scr);
      B.solid.push(box(14.6, 7.6, 0.4, W / 2, WALL_H + 6, -3.3, '#15121f'), box(0.6, 6, 0.6, W / 2 - 4, WALL_H + 0.5, -3.3, '#15121f'), box(0.6, 6, 0.6, W / 2 + 4, WALL_H + 0.5, -3.3, '#15121f'));
      let last = '';
      anim.push((T, game) => { const sc0 = game?.snap?.sc, txt = sc0 ? `${sc0.atk ?? sc0[0] ?? 0}  —  ${sc0.def ?? sc0[1] ?? 0}` : 'ECLIPSE'; const key = txt + Math.floor(T * 2); if (key === last) return; last = key; const g = sc.getContext('2d'); g.fillStyle = '#07050f'; g.fillRect(0, 0, 512, 256); g.strokeStyle = NEON[Math.floor(T * 2) % 2]; g.lineWidth = 8; g.strokeRect(8, 8, 496, 240); g.font = 'bold 110px Chakra Petch, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ffffff'; g.shadowColor = '#19e3ff'; g.shadowBlur = 30; g.fillText(txt, 256, 120); g.shadowBlur = 0; g.font = 'bold 30px Chakra Petch'; g.fillStyle = '#ff2fd0'; g.fillText('CUBE · DUEL', 256, 210); st.needsUpdate = true; });
    }
  }
  if (id === 'glacier' || id === 'igloo') {
    // stalactites au bord des murs, neige au loin, aurore boréale
    for (const w of wallTops) for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (floor(w.i + di, w.j + dj) && R() < 0.75) for (let k = 0; k < 3; k++) { const L = 0.6 + R() * 1.6, g = new THREE.ConeGeometry(0.12 + R() * 0.1, L, 5); g.rotateX(Math.PI); const u = (k - 1) * 1.2 + (R() - 0.5) * 0.6; g.translate(w.x + di * (CELL / 2 + 0.05) + (di ? 0 : u), WALL_H - L / 2, w.z + dj * (CELL / 2 + 0.05) + (dj ? 0 : u)); B.solid.push(col(g, '#cfefff')); }
    for (const [x, z] of ring(16, R0 + 20, R0 + 70)) { const h = 25 + R() * 35, g = new THREE.ConeGeometry(14 + R() * 12, h, 6); g.translate(x, h / 2 - 1, z); B.solid.push(col(g, '#f2f8ff')); }
    if (hi) {
      const tex = canvasTex(512, 128, (g, w, h) => { const gr = g.createLinearGradient(0, h, 0, 0); gr.addColorStop(0, 'rgba(60,255,170,.0)'); gr.addColorStop(0.25, 'rgba(60,255,170,.55)'); gr.addColorStop(0.7, 'rgba(120,120,255,.25)'); gr.addColorStop(1, 'rgba(180,90,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
      for (let k = 0; k < 3; k++) { const g = new THREE.PlaneGeometry(260, 40, 40, 1), mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false, opacity: 0.8 }); const mesh = new THREE.Mesh(g, mat); mesh.position.set(W / 2 + (k - 1) * 30, 85 + k * 8, H / 2 - 120 - k * 25); mesh.rotation.x = -0.25; S.add(mesh); const base = g.attributes.position.array.slice(); anim.push(T => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, base[i * 3 + 2] + Math.sin(base[i * 3] * 0.03 + T * 0.4 + k) * 9); p.needsUpdate = true; }); }
    }
    if (id === 'glacier') {
      const signs = ['MODULE 3', 'DANGER', 'LABO', 'GÉNÉRATEUR', 'SECTEUR B', 'SORTIE'];
      faces.filter((_, k) => k % 6 === 1).slice(0, 26).forEach((f, k) => {
        for (let s2 = 0; s2 < 5; s2++) B.solid.push(onFace(f, 0.8, 0.28, 0.03, -1.6 + s2 * 0.8, 0.75, 0.03, s2 % 2 ? '#1b1d24' : '#f2b705'));
        if (k % 2 === 0) { const txt = signs[k % signs.length], tex = canvasTex(256, 96, (g, w, h) => { g.fillStyle = '#e8eef2'; g.fillRect(0, 0, w, h); g.fillStyle = '#d94a3a'; g.fillRect(0, 0, w, 18); g.fillStyle = '#1b1d24'; g.font = 'bold 40px Chakra Petch, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, w / 2, 58); });
          const geo = new THREE.PlaneGeometry(1.8, 0.68); geo.rotateY(Math.atan2(f.nx, f.nz)); geo.translate(f.x + f.nx * 0.05, 2.5, f.z + f.nz * 0.05); S.add(new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6 }))); }
      });
      // station polaire : modules, parabole et antennes sur le sommet des murs
      wallTops.filter(w => w.edge).filter((_, k) => k % 11 === 2).slice(0, 7).forEach((w, k) => {
        if (k % 2) { B.solid.push(box(3.4, 2.4, 2.2, w.x, WALL_H + 1.2, w.z, '#d94a3a'), box(3.5, 0.2, 2.3, w.x, WALL_H + 2.5, w.z, '#e8eef2'), box(0.5, 0.6, 0.05, w.x + 0.8, WALL_H + 1.4, w.z + 1.11, '#9fd8ff')); }
        else { const g = new THREE.SphereGeometry(1.6, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2.6); g.rotateX(-0.9); g.translate(w.x, WALL_H + 2.6, w.z); B.solid.push(col(g, '#e8eef2'), box(0.18, 2.2, 0.18, w.x, WALL_H + 1.1, w.z, '#9aa0a8'), box(0.06, 5, 0.06, w.x + 1.6, WALL_H + 2.5, w.z, '#9aa0a8')); }
      });
    } else {
      // banquise : icebergs, eau glacée, pingouins sur les murs
      for (const [x, z] of ring(12, R0 + 6, R0 + 30)) { const g = new THREE.IcosahedronGeometry(6 + R() * 6, 0); g.scale(1, 1.3 + R(), 1); g.translate(x, 3, z); B.solid.push(col(g, R() < 0.5 ? '#e8f6ff' : '#bfe4f7')); }
      const water = new THREE.Mesh(new THREE.PlaneGeometry(W * 8, H * 8), new THREE.MeshStandardMaterial({ color: '#2a6f95', roughness: 0.15, metalness: 0.4 })); water.rotation.x = -Math.PI / 2; water.position.set(W / 2, -0.04, H / 2); S.add(water);
      wallTops.filter(w => w.edge).filter((_, k) => k % 5 === 1).slice(0, 10).forEach(w => { const x = w.x + (R() - 0.5) * 2, z = w.z + (R() - 0.5) * 2; B.solid.push(box(0.8, 1.2, 0.68, x, WALL_H + 0.6, z, '#1b1d24'), box(0.58, 0.88, 0.1, x, WALL_H + 0.66, z + 0.33, '#f4f4f4'), box(0.55, 0.48, 0.55, x, WALL_H + 1.44, z, '#1b1d24'), box(0.2, 0.1, 0.22, x, WALL_H + 1.4, z + 0.36, '#f2a520'), box(0.12, 0.6, 0.4, x - 0.45, WALL_H + 0.7, z, '#1b1d24'), box(0.12, 0.6, 0.4, x + 0.45, WALL_H + 0.7, z, '#1b1d24'));
        if (R() < 0.4) { const g = new THREE.SphereGeometry(1.1, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2); g.translate(w.x, WALL_H, w.z); B.solid.push(col(g, '#f2f8ff')); } });
    }
  }
  if (id === 'temple' || id === 'fosse') {
    // lianes sur les murs, statues brisées au sommet des murs, colonnes tombées et jungle autour
    faces.filter((_, k) => k % 4 === 2).forEach(f => { const u = (R() - 0.5) * 2; B.solid.push(onFace(f, 1.0, 1.0, 0.03, u, 2.6, 0.03, '#c9a22a'), onFace(f, 0.6, 0.6, 0.04, u, 2.6, 0.05, '#7a5a1a'), onFace(f, 0.2, 0.2, 0.05, u, 2.6, 0.07, '#ffe27a')); });
    faces.filter(() => R() < 0.3).forEach(f => B.solid.push(onFace(f, 1.6 + R() * 1.6, 0.7 + R() * 0.8, 0.03, (R() - 0.5) * 1.6, 0.6, 0.02, pick(['#4f8f3a', '#5fa548']))));
    faces.filter(() => R() < 0.55).forEach(f => { const L = 3 + R() * 5.5, u = (R() - 0.5) * 2.6; B.solid.push(onFace(f, 0.45 + R() * 0.5, L, 0.04, u, WALL_H - L / 2, 0.03, pick(['#5fa548', '#6fbf4a', '#4f9a3f']))); if (R() < 0.5) B.solid.push(onFace(f, 0.7, 0.5, 0.06, u, WALL_H - L, 0.05, '#4f9a3f')); });
    wallTops.filter((_, k) => k % 9 === 4).slice(0, 8).forEach(w => { B.solid.push(box(1.6, 0.5, 1.6, w.x, WALL_H + 0.25, w.z, '#8a8574'), box(0.9, 1.8, 0.7, w.x, WALL_H + 1.4, w.z, '#9a9584')); if (R() < 0.6) B.solid.push(box(0.8, 0.8, 0.8, w.x + 0.1, WALL_H + 2.7, w.z, '#9a9584'), box(0.3, 0.12, 0.05, w.x + 0.1, WALL_H + 2.8, w.z + 0.42, '#3a3a30')); });
    for (const [x, z] of ring(hi ? 40 : 16, R0, R0 + 40)) { const h = 14 + R() * 10; B.solid.push(box(0.8, h, 0.8, x, h / 2, z, '#5a4030')); const g = new THREE.IcosahedronGeometry(5 + R() * 3, 0); g.translate(x, h, z); B.solid.push(col(g, pick(['#2f6a2a', '#3f7a2f', '#24552d']))); }
    for (const [x, z] of ring(8, R0 - 2, R0 + 10)) { const g = new THREE.CylinderGeometry(1, 1.1, 9, 10); g.rotateZ(Math.PI / 2); g.rotateY(R() * 3); g.translate(x, 1, z); B.solid.push(col(g, '#9a9584')); }
    if (id === 'temple' && hi) { // brume au sol (très basse, ne cache pas les joueurs)
      const tex = softTex; const mats = [];
      for (let k = 0; k < 14; k++) { const fl = m.floor[Math.floor(R() * m.floor.length)]; const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: '#dff0d8', transparent: true, opacity: 0.18, depthWrite: false })); sp.scale.set(10, 1.2, 1); sp.position.set((fl[0] + 0.5) * CELL, 0.35, (fl[1] + 0.5) * CELL); S.add(sp); mats.push([sp, sp.position.x, R() * 6]); }
      anim.push(T => { for (const [sp, x0, ph] of mats) sp.position.x = x0 + Math.sin(T * 0.15 + ph) * 3; });
    }
    if (id === 'fosse') {
      // gradins autour de l'arène (au-dessus des murs) et bannières
      for (let r = 0; r < 6; r++) { const y = WALL_H + r * 1.2, off = r * 1.8 + 1.2; for (const [x0, z0, x1, z1] of [[-off, -off, W + off, -off + 1.8], [-off, H + off - 1.8, W + off, H + off], [-off, -off, -off + 1.8, H + off], [W + off - 1.8, -off, W + off, H + off]]) B.solid.push(box(x1 - x0, 1.2, z1 - z0, (x0 + x1) / 2, y + 0.6, (z0 + z1) / 2, r % 2 ? '#8a8574' : '#9a9584')); }
      for (let k = 0; k < 40; k++) { const side = k % 4, t = R(), r = Math.floor(R() * 6), off = r * 1.8 + 2.1, x = side < 2 ? -off + t * (W + 2 * off) : side === 2 ? -off : W + off, z = side < 2 ? (side === 0 ? -off : H + off) : -off + t * (H + 2 * off); B.solid.push(box(0.45, 0.9, 0.35, x, WALL_H + r * 1.2 + 1.65, z, pick(['#c94f4f', '#4f7fc9', '#d9b54a', '#5aa37a', '#e8e8e8']))); }
      faces.filter((_, k) => k % 6 === 2).slice(0, 10).forEach((f, k) => { B.solid.push(onFace(f, 1.4, 3.2, 0.03, 0, 6.2, 0.04, k % 2 ? '#8a2a2a' : '#c9a22a'), onFace(f, 1.6, 0.12, 0.08, 0, 7.85, 0.06, '#5a3a20')); });
    }
  }
  flush(B.solid, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }), { cast: true, recv: true });
  flush(B.glow, new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }));
  flush(B.add, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }), { order: 2 });
  for (const f of anim) try { f(0, null); } catch { /* */ } // premier dessin (même en qualité basse)
  return { update(T, game) { if (!hi) return; for (const f of anim) f(T, game); } };
}

// 1.70 : herbe qui bouge au vent (cartes vertes), cailloux et touffes sèches (cartes de sable). Un seul objet 3D par carte
// (instanciation), 25 cm de haut au plus : ne cache jamais un joueur, aucune collision.
export function buildGround(S, m, { density = 1 } = {}) {
  const kind = m.theme.floor === 'moss' ? 'grass' : m.theme.floor === 'sandfloor' ? 'sand' : null;
  if (!kind || density <= 0) return null;
  let sd = 5 + m.id.length; const R = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  const blocked = (x, z) => (m.structures?.buildings || []).some(b => x > b.floor.x0 - 0.3 && x < b.floor.x1 + 0.3 && z > b.floor.z0 - 0.3 && z < b.floor.z1 + 0.3);
  // touffe : 3 brins croisés, plus clairs en haut
  const g = new THREE.BufferGeometry(), pos = [], col = [], hgt = [];
  const base = kind === 'grass' ? new THREE.Color(m.theme.hemiGround).multiplyScalar(0.8) : new THREE.Color('#8a6a40'), tip = kind === 'grass' ? new THREE.Color('#9fd06a') : new THREE.Color('#d9b878');
  // 1.85 : 6 brins fins, effilés et légèrement courbés vers l'extérieur (au lieu de 3 triangles qui ressemblaient à des piques)
  const nb = kind === 'grass' ? 6 : 4;
  for (let k = 0; k < nb; k++) {
    const a = (k / nb) * Math.PI * 2 + (k % 2) * 0.4, ca = Math.cos(a), sa = Math.sin(a), r0 = 0.025 + (k % 3) * 0.012;
    const h = (kind === 'grass' ? 0.2 : 0.13) * (0.75 + ((k * 37) % 10) / 20), lean = 0.06 + (k % 3) * 0.025, w = kind === 'grass' ? 0.016 : 0.012;
    const px = -sa * w, pz = ca * w; // largeur perpendiculaire au brin
    const bx = ca * r0, bz = sa * r0, mx = ca * (r0 + lean * 0.45), mz = sa * (r0 + lean * 0.45), tx = ca * (r0 + lean), tz = sa * (r0 + lean);
    const v = [[bx - px, 0, bz - pz, 0], [bx + px, 0, bz + pz, 0], [mx + px * 0.6, h * 0.55, mz + pz * 0.6, 0.55], [mx - px * 0.6, h * 0.55, mz - pz * 0.6, 0.55], [tx, h, tz, 1]];
    for (const tri of [[0, 1, 2], [0, 2, 3], [3, 2, 4]]) for (const t of tri) { const q = v[t]; pos.push(q[0], q[1], q[2]); const cc = base.clone().lerp(tip, q[3]); col.push(cc.r, cc.g, cc.b); hgt.push(q[3]); }
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('hgt', new THREE.Float32BufferAttribute(hgt, 1)); g.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 1 });
  const uT = { value: 0 };
  mat.onBeforeCompile = sh => { sh.uniforms.uT = uT; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float hgt; uniform float uT;').replace('#include <begin_vertex>', `#include <begin_vertex>
      vec4 wp0 = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0); float sw = sin(uT * 1.7 + wp0.x * 0.35 + wp0.z * 0.27) * 0.06 + sin(uT * 3.1 + wp0.x * 0.9) * 0.02; transformed.x += sw * hgt; transformed.z += sw * 0.6 * hgt;`); };
  const pts = [];
  const per = (kind === 'grass' ? 0.95 : 0.4) * density; // 1.85 : touffes plus fournies, donc un peu moins nombreuses
  for (const [i, j] of m.floor) { const n = Math.floor(per * 16 * (0.6 + R() * 0.8)); for (let k = 0; k < n; k++) { const x = (i + R()) * 4, z = (j + R()) * 4; if (!blocked(x, z)) pts.push([x, z]); } }
  const N = Math.min(pts.length, 30000), mesh = new THREE.InstancedMesh(g, mat, N), M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), SC = new THREE.Vector3();
  for (let k = 0; k < N; k++) { const [x, z] = pts[k]; Q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), R() * 6.28); const s = 0.7 + R() * 0.8; SC.set(s, s * (0.7 + R() * 0.6), s); M4.compose(V.set(x, 0, z), Q, SC); mesh.setMatrixAt(k, M4); }
  mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.userData.noAO = true; S.add(mesh);
  // cailloux sur le sable
  let pebbles = null;
  if (kind === 'sand') { const pg = new THREE.IcosahedronGeometry(0.08, 0), pm = new THREE.MeshStandardMaterial({ color: '#9a8a70', roughness: 0.9 }), P = Math.min(8000, Math.floor(pts.length * 0.4));
    pebbles = new THREE.InstancedMesh(pg, pm, P); for (let k = 0; k < P; k++) { const [x, z] = pts[(k * 7) % pts.length]; const s = 0.6 + R() * 1.6; SC.set(s, s * 0.5, s * (0.7 + R() * 0.6)); Q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), R() * 6.28); M4.compose(V.set(x + (R() - 0.5) * 2, 0.02, z + (R() - 0.5) * 2), Q, SC); pebbles.setMatrixAt(k, M4); }
    pebbles.receiveShadow = true; pebbles.frustumCulled = false; S.add(pebbles); }
  return { update(T) { uT.value = T; }, count: N };
}
