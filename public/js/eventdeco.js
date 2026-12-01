// Décor des événements saisonniers en partie (1.77) : particules autour du joueur, feux d'artifice, objets contre les murs.
// Les objets sont décoratifs (aucune collision) et fusionnés par matière : quelques appels de dessin seulement.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CELL } from '/shared/maps.js';

const glyphTex = (txt, color = null) => {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  g.textAlign = 'center'; g.textBaseline = 'middle';
  if (txt === 'dot') { const r = g.createRadialGradient(32, 32, 0, 32, 32, 30); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.5, 'rgba(255,255,255,.8)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); }
  else if (txt === 'square') { g.fillStyle = '#fff'; g.fillRect(16, 24, 32, 16); }
  else { g.font = '48px serif'; if (color) g.fillStyle = color; g.fillText(txt, 32, 36); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
};
const PART = {
  snow: { tex: 'dot', size: 0.16, vy: -1.6, sway: 0.6, color: '#ffffff' },
  confetti: { tex: 'square', size: 0.22, vy: -2.2, sway: 1.2, colors: ['#ffd166', '#ef476f', '#06d6a0', '#118ab2', '#a259ff', '#ffffff'] },
  hearts: { tex: '❤', size: 0.45, vy: 0.5, sway: 0.5, color: '#ff4d6d' },
  bats: { tex: '🦇', size: 0.7, vy: 0.9, sway: 2.2 },
  notes: { tex: '♪', size: 0.5, vy: 0.6, sway: 0.7, color: '#b388ff' },
  petals: { tex: '🌸', size: 0.35, vy: -0.9, sway: 1 },
  stars: { tex: '✦', size: 0.35, vy: -0.4, sway: 0.4, color: '#ffe08a' },
  fish: { tex: '🐟', size: 0.55, vy: 0.3, sway: 1.5 },
};

export function buildEventDeco(S, map, ev, { low = false } = {}) {
  const root = new THREE.Group(); root.name = 'event-deco'; S.add(root);
  const parts = [], disposers = [];
  // ---------- particules autour de la caméra ----------
  const pdef = PART[ev.particles];
  let cloud = null;
  if (pdef) {
    const N = low ? 260 : 700, R = 26, Hh = 16;
    const pos = new Float32Array(N * 3), col = new Float32Array(N * 3), ph = new Float32Array(N);
    const c = new THREE.Color();
    for (let i = 0; i < N; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 2 * R; pos[i * 3 + 1] = Math.random() * Hh; pos[i * 3 + 2] = (Math.random() - 0.5) * 2 * R; ph[i] = Math.random() * 6.28;
      c.set(pdef.colors ? pdef.colors[i % pdef.colors.length] : pdef.color || '#ffffff'); col.set([c.r, c.g, c.b], i * 3);
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const tex = glyphTex(pdef.tex, pdef.tex.length === 1 && pdef.color ? pdef.color : null);
    const mat = new THREE.PointsMaterial({ size: pdef.size, map: tex, vertexColors: !!pdef.colors || pdef.tex === 'dot', transparent: true, depthWrite: false, alphaTest: 0.05, fog: true });
    cloud = new THREE.Points(geo, mat); cloud.frustumCulled = false; cloud.renderOrder = 2; root.add(cloud);
    cloud.userData = { N, R, Hh, ph, def: pdef };
    disposers.push(() => { geo.dispose(); mat.dispose(); tex.dispose(); });
  }
  // ---------- feux d'artifice ----------
  const fw = { list: [], next: 1.5, on: !!ev.fireworks, tex: ev.fireworks ? glyphTex('dot') : null };
  if (fw.tex) disposers.push(() => fw.tex.dispose());
  const [W, D] = map.size || [map.w * CELL, map.h * CELL];
  function burst() {
    const n = low ? 70 : 140, pos = new Float32Array(n * 3), vel = new Float32Array(n * 3);
    const x = W * (0.2 + Math.random() * 0.6), z = D * (0.2 + Math.random() * 0.6), y = 38 + Math.random() * 22, sp = 9 + Math.random() * 6;
    for (let i = 0; i < n; i++) { const u = Math.random() * 2 - 1, a = Math.random() * 6.283, r = Math.sqrt(1 - u * u); vel.set([r * Math.cos(a) * sp, u * sp, r * Math.sin(a) * sp], i * 3); pos.set([x, y, z], i * 3); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({ size: 1.6, map: fw.tex, color: new THREE.Color().setHSL(Math.random(), 1, 0.6), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
    const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; root.add(pts);
    fw.list.push({ pts, vel, t: 0, life: 2.2 });
  }
  // ---------- objets décoratifs contre les murs ----------
  if (ev.deco) {
    const spots = [], seen = new Set(), grid = map.grid || [];
    const rnd = (() => { let s = 1234567 + (map.id || '').length * 99; return () => ((s = (s * 16807) % 2147483647) / 2147483647); })();
    for (let j = 1; j < map.h - 1; j++) for (let i = 1; i < map.w - 1; i++) {
      if (!map.walkable?.(i, j)) continue;
      const wallN = [[1, 0], [-1, 0], [0, 1], [0, -1]].find(([dx, dz]) => grid[j + dz]?.[i + dx] === '#');
      if (wallN) spots.push([i, j, wallN]);
    }
    const want = Math.min(low ? 10 : 22, Math.max(6, Math.round(spots.length / 18)));
    const chosen = [];
    for (let k = 0; k < spots.length * 3 && chosen.length < want; k++) {
      const s = spots[Math.floor(rnd() * spots.length)]; if (!s) break;
      if (chosen.some(c => Math.abs(c[0] - s[0]) + Math.abs(c[1] - s[1]) < 5) || seen.has(s[0] + ',' + s[1])) continue;
      seen.add(s[0] + ',' + s[1]); chosen.push(s);
    }
    const bins = new Map(); // matière → géométries
    const mats = {};
    const mat = (k, color, o = {}) => mats[k] ||= new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...o });
    const add = (m, geo, x, y, z, rx = 0, ry = 0, rz = 0, sc = null) => { const g = geo.index ? geo.toNonIndexed() : geo; const o = new THREE.Object3D(); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); if (sc) o.scale.set(...sc); o.updateMatrix(); g.applyMatrix4(o.matrix); (bins.get(m) || bins.set(m, []).get(m)).push(g); };
    const lights = ['#ff3b3b', '#ffd166', '#4cc9f0', '#80ed99', '#ff70a6'];
    for (const [i, j, [dx, dz]] of chosen) {
      // contre le mur : on recule d'un demi-mètre vers le mur
      const x = (i + 0.5) * CELL + dx * (CELL / 2 - 0.9), z = (j + 0.5) * CELL + dz * (CELL / 2 - 0.9), y = map.cellAt?.(i, j)?.y || 0;
      if (ev.deco === 'noel') {
        const green = mat('g', '#1b6b3a', { roughness: 0.9 }), trunk = mat('t', '#6b4226');
        add(trunk, new THREE.CylinderGeometry(0.12, 0.15, 0.5, 8), x, y + 0.25, z);
        [[0.9, 1.0, 0.75], [0.7, 0.9, 1.45], [0.5, 0.8, 2.05]].forEach(([r, h, yy]) => add(green, new THREE.ConeGeometry(r, h, 10), x, y + yy, z));
        add(mat('star', '#ffd166', { emissive: '#ffd166', emissiveIntensity: 1.4 }), new THREE.OctahedronGeometry(0.16), x, y + 2.55, z);
        for (let b = 0; b < 9; b++) { const a = b * 2.4, hh = 0.6 + (b % 3) * 0.55, rr = 0.8 - (b % 3) * 0.22; const L = lights[b % lights.length]; add(mat('l' + L, L, { emissive: L, emissiveIntensity: 1.6 }), new THREE.SphereGeometry(0.075, 8, 6), x + Math.cos(a) * rr, y + hh, z + Math.sin(a) * rr); }
        for (let p = 0; p < 3; p++) { const c = ['#e63946', '#2a9d8f', '#f4a261'][p]; const px = x + (p - 1) * 0.55 - dz * 0.6, pz = z + (p - 1) * 0.35 * dz - dx * 0.6; add(mat('p' + c, c), new THREE.BoxGeometry(0.45, 0.35, 0.45), px, y + 0.18, pz, 0, p * 0.6); add(mat('r', '#fff4e0', { emissive: '#ffeccc', emissiveIntensity: 0.2 }), new THREE.BoxGeometry(0.47, 0.37, 0.08), px, y + 0.18, pz, 0, p * 0.6); }
      } else if (ev.deco === 'pumpkins') {
        const or = mat('o', '#ff7b00', { roughness: 0.7, emissive: '#ff5400', emissiveIntensity: 0.25 }), st = mat('s', '#3a5a40'), glow = mat('e', '#ffd166', { emissive: '#ffb703', emissiveIntensity: 2.2 });
        for (let p = 0; p < 2; p++) {
          const px = x - dz * (p ? 0.7 : 0), pz = z - dx * (p ? 0.7 : 0), s = p ? 0.32 : 0.45;
          add(or, new THREE.SphereGeometry(s, 14, 10), px, y + s * 0.8, pz, 0, 0, 0, [1.15, 0.85, 1.15]); add(st, new THREE.CylinderGeometry(0.04, 0.05, 0.14), px, y + s * 1.55, pz);
          const fx = -dx, fz = -dz; [-1, 1].forEach(e => add(glow, new THREE.ConeGeometry(s * 0.16, s * 0.2, 3), px + fx * s * 1.1 + (fz ? e * s * 0.32 : 0), y + s * 0.95, pz + fz * s * 1.1 + (fx ? e * s * 0.32 : 0), Math.PI / 2 * (fz || 0), 0, -Math.PI / 2 * (fx || 0)));
        }
        add(mat('c', '#f8f4e3'), new THREE.CylinderGeometry(0.05, 0.05, 0.25, 8), x + dz * 0.6, y + 0.12, z + dx * 0.6); add(glow, new THREE.SphereGeometry(0.05, 6, 4), x + dz * 0.6, y + 0.3, z + dx * 0.6);
      } else if (ev.deco === 'eggs') {
        for (let p = 0; p < 4; p++) { const c = ['#ffafcc', '#a2d2ff', '#caffbf', '#fdffb6'][p]; add(mat('egg' + c, c, { emissive: c, emissiveIntensity: 0.25 }), new THREE.SphereGeometry(0.14, 12, 10), x + (p % 2 - 0.5) * 0.5 - dz * 0.2 * p, y + 0.17, z + (p > 1 ? 0.3 : -0.1) - dx * 0.2 * p, 0.2 * p, 0, 0, [1, 1.3, 1]); }
      } else if (ev.deco === 'hearts') {
        const r = mat('h', '#ff4d6d', { emissive: '#ff4d6d', emissiveIntensity: 1 });
        const hx = x, hy = y + 1.9, hz = z; add(r, new THREE.SphereGeometry(0.22, 10, 8), hx - 0.14 * Math.abs(dz), hy, hz - 0.14 * Math.abs(dx)); add(r, new THREE.SphereGeometry(0.22, 10, 8), hx + 0.14 * Math.abs(dz), hy, hz + 0.14 * Math.abs(dx)); add(r, new THREE.ConeGeometry(0.3, 0.38, 10), hx, hy - 0.28, hz, Math.PI);
      } else if (ev.deco === 'lanterns') {
        const pole = mat('pole', '#3d405b', { metalness: 0.5 });
        add(pole, new THREE.CylinderGeometry(0.04, 0.05, 2.6, 6), x, y + 1.3, z);
        for (let p = 0; p < 3; p++) { const c = lights[(i + j + p) % lights.length]; add(mat('lan' + c, c, { emissive: c, emissiveIntensity: 1.3, transparent: true, opacity: 0.92 }), new THREE.SphereGeometry(0.18, 10, 8), x + (p - 1) * 0.35 * Math.abs(dz), y + 2.2 - p * 0.15, z + (p - 1) * 0.35 * Math.abs(dx), 0, 0, 0, [1, 1.25, 1]); }
      }
    }
    for (const [m, geos] of bins) { const g = mergeGeometries(geos); geos.forEach(x => x.dispose()); if (!g) continue; const mesh = new THREE.Mesh(g, m); mesh.castShadow = !low; mesh.receiveShadow = true; root.add(mesh); disposers.push(() => g.dispose()); }
    disposers.push(() => Object.values(mats).forEach(m => m.dispose()));
  }
  let tinted = !ev.spooky;

  return {
    root,
    update(dt, cam) {
      // Halloween : ambiance un peu plus sombre et violette (sans gêner la visibilité)
      if (!tinted && S.fog) { tinted = true; S.fog.color.lerp(new THREE.Color('#3c1a5b'), 0.25); if (S.background?.isColor) S.background.lerp(new THREE.Color('#2b123f'), 0.25); }
      if (cloud && cam) {
        const u = cloud.userData, a = cloud.geometry.attributes.position.array, t = performance.now() / 1000;
        cloud.position.set(cam.x, cam.y - 6, cam.z);
        for (let i = 0; i < u.N; i++) {
          let y = a[i * 3 + 1] + u.def.vy * dt;
          if (y < 0) y += u.Hh; else if (y > u.Hh) y -= u.Hh;
          a[i * 3 + 1] = y; a[i * 3] += Math.sin(t * 0.8 + u.ph[i]) * u.def.sway * dt;
          if (a[i * 3] > u.R) a[i * 3] -= 2 * u.R; else if (a[i * 3] < -u.R) a[i * 3] += 2 * u.R;
        }
        cloud.geometry.attributes.position.needsUpdate = true;
      }
      if (fw.on) {
        fw.next -= dt; if (fw.next <= 0 && fw.list.length < (low ? 2 : 4)) { burst(); fw.next = 0.8 + Math.random() * 2; }
        for (let k = fw.list.length - 1; k >= 0; k--) {
          const f = fw.list[k]; f.t += dt; const p = f.pts.geometry.attributes.position.array;
          for (let i = 0; i < p.length; i += 3) { f.vel[i + 1] -= 6 * dt; f.vel[i] *= 0.985; f.vel[i + 2] *= 0.985; p[i] += f.vel[i] * dt; p[i + 1] += f.vel[i + 1] * dt; p[i + 2] += f.vel[i + 2] * dt; }
          f.pts.geometry.attributes.position.needsUpdate = true; f.pts.material.opacity = Math.max(0, 1 - f.t / f.life);
          if (f.t >= f.life) { root.remove(f.pts); f.pts.geometry.dispose(); f.pts.material.dispose(); fw.list.splice(k, 1); }
        }
      }
    },
    dispose() { S.remove(root); for (const f of fw.list) { f.pts.geometry.dispose(); f.pts.material.dispose(); } disposers.forEach(d => d()); },
  };
}
