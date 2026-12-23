// Effets visuels (1.34) : éclairage des cartes, ombres de contact, ciel animé, particules d'ambiance,
// impacts de balles, douilles, effets de capacités. Tout est réglé selon le préréglage graphique :
// « PC faible » garde l'essentiel (pas de lumières dynamiques, moins de particules).
import * as THREE from 'three';
import { CELL } from '/shared/maps.js';
import { raycastBoxes } from '/shared/physics.js';
import { profile } from './store.js';
import { Vfx } from './vfx.js';

const ST = () => profile.settings;
const tier = () => (ST().gfxPreset === 'low' || ST().quality === 'low' ? 0 : ST().quality === 'high' || ['ultra', 'extreme'].includes(ST().gfxPreset) ? 2 : 1);

function gradTex(draw, w = 64, h = 64) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
// normale de la face d'une boîte la plus proche d'un point
function boxNormal(pt, b) {
  if (!b || !b.min) return [0, 1, 0];
  const d = [[pt[0] - b.min[0], [-1, 0, 0]], [b.max[0] - pt[0], [1, 0, 0]], [pt[1] - b.min[1], [0, -1, 0]], [b.max[1] - pt[1], [0, 1, 0]], [pt[2] - b.min[2], [0, 0, -1]], [b.max[2] - pt[2], [0, 0, 1]]];
  let best = d[0]; for (const x of d) if (Math.abs(x[0]) < Math.abs(best[0])) best = x;
  return best[1];
}

// style d'éclairage et d'ambiance de chaque thème de carte
const THEMES = {
  sand:   { lamp: 'lantern', colors: ['#ffb35c', '#ffcf7a'], pool: 0.22, dust: { color: '#e8cfa0', size: 0.06, opacity: 0.5, add: false, wind: [0.9, 0.05, 0.3], vy: -0.02, n: 420 }, clouds: 0.55 },
  neon:   { lamp: 'tube', colors: null, pool: 0.38, dust: { color: null, size: 0.14, opacity: 0.8, add: true, wind: [0.1, 0, 0.1], vy: 0.05, n: 360 }, clouds: 0, stars: true, rain: true },
  ice:    { lamp: 'crystal', colors: ['#9fe8ff', '#cfe9ff'], pool: 0.25, dust: { color: '#ffffff', size: 0.1, opacity: 0.85, add: false, wind: [0.35, 0, 0.15], vy: -0.9, n: 700 }, clouds: 0.8 },
  temple: { lamp: 'torch', colors: ['#ff8a2a', '#ffb347'], pool: 0.3, dust: { color: '#ff9a3c', size: 0.07, opacity: 0.9, add: true, wind: [0.1, 0, 0.1], vy: 0.35, n: 260 }, clouds: 0.45, fireflies: true },
};
export const themeOf = th => THEMES[th.wall] || THEMES.sand;

export class Fx {
  constructor(game) {
    this.g = game; this.S = game.scene; this.th = game.map.theme; this.style = themeOf(this.th);
    this.fixtures = []; this.lights = []; this.casings = []; this.flick = [];
    this.t = 0;
  }
  build() {
    const lvl = tier();
    this.buildFixtures(lvl);
    this.buildSky(lvl);
    // textures partagées
    this.holeTex = gradTex((g, w) => { const r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); r.addColorStop(0, 'rgba(0,0,0,.95)'); r.addColorStop(0.35, 'rgba(10,8,6,.85)'); r.addColorStop(0.6, 'rgba(30,25,20,.35)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); });
    this.holeMat = new THREE.MeshBasicMaterial({ map: this.holeTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 });
    this.holeGeo = new THREE.PlaneGeometry(0.24, 0.24);
    this.casingMat = { brass: new THREE.MeshStandardMaterial({ color: '#d4a64a', metalness: 0.9, roughness: 0.3 }), red: new THREE.MeshStandardMaterial({ color: '#b3262e', metalness: 0.2, roughness: 0.5 }) };
    this.casingGeo = { small: new THREE.CylinderGeometry(0.006, 0.006, 0.024, 6), rifle: new THREE.CylinderGeometry(0.007, 0.007, 0.04, 6), big: new THREE.CylinderGeometry(0.009, 0.009, 0.06, 6), shell: new THREE.CylinderGeometry(0.012, 0.012, 0.045, 8) };
    // 1.94 : trous de balle dessinés ensemble (un seul appel), étincelles et poussière dans le nuage commun
    this.maxHoles = lvl ? 90 : 30; this.holes = new THREE.InstancedMesh(this.holeGeo, this.holeMat, this.maxHoles); this.holes.count = 0; this.holes.frustumCulled = false; this.holes.userData.noAO = true; this.holeT = new Float32Array(this.maxHoles).fill(99); this.holeB = Array.from({ length: this.maxHoles }, () => new THREE.Matrix4()); this.holeI = 0; this.S.add(this.holes);
    this.vfx = new Vfx(this.g, lvl);
  }

  // ---------- 1 : lampes, néons et torches, avec halo au sol et sur le mur ----------
  buildFixtures(lvl) {
    // 1.90 : les lampes font partie des façades (arch.js) ; ici, seulement leur halo, la flamme des torches et les lumières
    const st = this.style, cand = (this.g.arch?.lamps || []).map((l, k) => ({ x: l[0], y: l[1], z: l[2], col: l[3], nx: l[4], nz: l[5], kind: l[6], h: (k * 2654435761) >>> 0 })).sort((a, b) => a.h - b.h), out = [];
    for (const c of cand) { if (out.length >= (lvl ? 26 : 12)) break; if (out.every(o => Math.hypot(o.x - c.x, o.z - c.z) >= 8)) out.push(c); }
    const poolTex = gradTex((g, w) => { const r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.35, 'rgba(255,255,255,.42)'); r.addColorStop(0.7, 'rgba(255,255,255,.1)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); });
    const flameTex = gradTex((g, w, h) => { const r = g.createRadialGradient(w / 2, h * 0.7, 0, w / 2, h * 0.6, w / 2); r.addColorStop(0, 'rgba(255,255,220,1)'); r.addColorStop(0.3, 'rgba(255,190,80,.9)'); r.addColorStop(0.7, 'rgba(255,90,20,.5)'); r.addColorStop(1, 'rgba(255,40,0,0)'); g.fillStyle = r; g.fillRect(0, 0, w, h); }, 64, 96);
    for (const c of out) {
      const grp = new THREE.Group(); grp.position.set(c.x, 0, c.z); grp.rotation.y = Math.atan2(c.nx, c.nz);
      if (c.kind === 'torch') { const fl = new THREE.Sprite(new THREE.SpriteMaterial({ map: flameTex, color: '#ffffff', blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); fl.position.set(0, c.y + 0.22, 0); fl.scale.set(0.42, 0.66, 1); grp.add(fl); this.flick.push({ sp: fl, ph: Math.random() * 10 }); }
      const mk = (o) => new THREE.MeshBasicMaterial({ map: poolTex, color: c.col, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false });
      const wall = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 3.8), mk(st.pool * 0.55)); wall.position.set(0, c.y, -0.08); grp.add(wall);
      const pool = new THREE.Mesh(new THREE.PlaneGeometry(5.5, 5.5), mk(st.pool * (this.th.night ? 0.8 : 0.45))); pool.rotation.x = -Math.PI / 2; pool.position.set(0, 0.03, 1.5); grp.add(pool);
      this.S.add(grp); this.fixtures.push({ x: c.x + c.nx * 0.5, y: c.y, z: c.z + c.nz * 0.5, col: new THREE.Color(c.col), torch: c.kind === 'torch', pool });
    }
    // lumières dynamiques : nombre fixe (pas de recompilation), placées sur les lampes les plus proches du joueur
    const nLights = lvl >= 2 ? 6 : lvl === 1 ? 3 : 0;
    for (let i = 0; i < nLights; i++) { const l = new THREE.PointLight('#ffffff', 0, 13, 2); this.S.add(l); this.lights.push(l); }
    this.lightT = 0;
  }
  placeLights() {
    if (!this.lights.length) return;
    const cp = this.g.camera.position;
    const near = this.fixtures.map(f => ({ f, d: (f.x - cp.x) ** 2 + (f.z - cp.z) ** 2 })).sort((a, b) => a.d - b.d);
    this.lights.forEach((l, i) => {
      if (l.userData.lent) return;
      const f = near[i]?.f;
      if (!f) { l.intensity = 0; return; }
      l.position.set(f.x, f.y, f.z); l.color.copy(f.col); l.userData.f = f;
      l.userData.base = this.th.night ? 7 : 5;
    });
  }

  // ---------- 6 : ciel animé (nuages, soleil et halo ; étoiles et lune la nuit) ----------
  buildSky(lvl) {
    const th = this.th, st = this.style, cx = this.g.map.size[0] / 2, cz = this.g.map.size[1] / 2;
    this.sky = new THREE.Group(); this.sky.position.set(cx, 0, cz); this.S.add(this.sky);
    const sunDir = this.g.sunDir;
    if (!th.night) {
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.g.softTex, color: th.sun || '#fff4d6', blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false, opacity: 0.85 }));
      halo.position.copy(sunDir.clone().multiplyScalar(320)); halo.scale.setScalar(80); halo.material.opacity = 0.5; this.sky.add(halo);
      const core = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.g.softTex, color: '#ffffff', blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false }));
      core.position.copy(halo.position); core.scale.setScalar(28); this.sky.add(core);
      this.sunHalo = halo;
    } else {
      const N = lvl ? 900 : 400, p = new Float32Array(N * 3);
      for (let i = 0; i < N; i++) { const u = Math.random() * Math.PI * 2, v = Math.random() * 0.45 + 0.08; p[i * 3] = Math.cos(u) * Math.cos(v) * 330; p[i * 3 + 1] = Math.sin(v) * 330; p[i * 3 + 2] = Math.sin(u) * Math.cos(v) * 330; }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
      this.stars = new THREE.Points(g, new THREE.PointsMaterial({ color: '#ffffff', size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0.85, fog: false, depthWrite: false }));
      this.sky.add(this.stars);
// l'éclipse du jeu : disque noir et couronne lumineuse
      const mt = gradTex((g, w) => { const c = w / 2; g.clearRect(0, 0, w, w); let r = g.createRadialGradient(c, c, c * 0.3, c, c, c); r.addColorStop(0, 'rgba(255,214,240,1)'); r.addColorStop(0.12, 'rgba(255,170,220,.7)'); r.addColorStop(0.4, 'rgba(190,120,255,.22)'); r.addColorStop(1, 'rgba(120,80,255,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); g.fillStyle = '#0a0620'; g.beginPath(); g.arc(c, c, c * 0.335, 0, 7); g.fill(); r = g.createRadialGradient(c - c * 0.22, c - c * 0.22, 0, c - c * 0.22, c - c * 0.22, c * 0.22); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(1, 'rgba(255,220,250,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); }, 256, 256);
      const moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: mt, depthWrite: false, transparent: true, fog: false })); moon.position.copy(sunDir.clone().multiplyScalar(320)); moon.scale.setScalar(110); this.sky.add(moon);
    }
  }

  // ---------- 5 : réglage des particules d'ambiance de la carte ----------
  dustStyle() { const d = this.style.dust; return { ...d, color: d.color || this.th.accent }; }

  // ---------- 3 : impacts de balles ----------
  impact(origin, end, hitPlayer) {
    if (hitPlayer) return;
    const lvl = tier();
    const d = [end[0] - origin[0], end[1] - origin[1], end[2] - origin[2]], len = Math.hypot(...d) || 1;
    const dir = d.map(v => v / len);
    const r = raycastBoxes(origin, dir, len + 0.3, this.g.boxes);
    if (!r.box || Math.abs(r.t - len) > 0.25) return; // la balle s'est arrêtée sur un joueur, pas sur un mur
    const n = end[1] < 0.03 || r.box?.kind === 'floor' ? [0, 1, 0] : boxNormal(end, r.box);
    const V = this.vfx, q = [end[0] + n[0] * 0.05, end[1] + n[1] * 0.05, end[2] + n[2] * 0.05], nSp = lvl ? 7 : 3, dust = V.c(this.style.dust.color && !this.style.dust.add ? this.style.dust.color : '#c8c0b0'), gold = V.c('#ffcf7a'), R = () => Math.random() - 0.5;
    for (let k = 0; k < nSp; k++) { const s = 2 + Math.random() * 3.5; V.add.put(q[0], q[1], q[2], (n[0] + R() * 1.4) * s, (n[1] + Math.random() * 0.9) * s, (n[2] + R() * 1.4) * s, 0.25 + Math.random() * 0.25, 0.075, 0.02, gold, 1, 0, 9.8, 0, 0, 0.02); }
    for (let k = 0; k < (lvl ? 2 : 1); k++) V.mat.put(q[0], q[1], q[2], n[0] * 0.8 + R() * 0.4, n[1] * 0.8 + 0.2, n[2] * 0.8 + R() * 0.4, 0.5 + Math.random() * 0.2, 0.14, 0.55, dust, 0.5, 1, 0, 1.5, R() * 2);
    // trou de balle (reste 10 s, rétrécit avant de disparaître)
    const h = this.holeO ||= new THREE.Object3D(), i = this.holeI; this.holeI = (i + 1) % this.maxHoles;
    h.position.set(end[0] + n[0] * 0.012, end[1] + n[1] * 0.012, end[2] + n[2] * 0.012); h.lookAt(h.position.x + n[0], h.position.y + n[1], h.position.z + n[2]); h.rotateZ(Math.random() * 6.28); h.scale.setScalar(0.7 + Math.random() * 0.5); h.updateMatrix();
    this.holeB[i].copy(h.matrix); this.holes.setMatrixAt(i, h.matrix); this.holeT[i] = 0; this.holes.count = Math.max(this.holes.count, i + 1); this.holes.instanceMatrix.needsUpdate = true;
  }

  // ---------- 4 : douilles éjectées (vue à la première personne) ----------
  casing(def) {
    if (!def || def.type === 'melee') return;
    const kind = def.type === 'shotgun' ? 'shell' : def.type === 'sniper' ? 'big' : def.type === 'pistol' ? 'small' : 'rifle';
    const m = new THREE.Mesh(this.casingGeo[kind], kind === 'shell' ? this.casingMat.red : this.casingMat.brass);
    const vm = this.g.vm;
    m.position.set(vm.position.x + 0.05, vm.position.y + 0.04, vm.position.z - 0.12);
    m.rotation.set(Math.random(), Math.random(), Math.PI / 2);
    this.g.vmScene.add(m);
    this.casings.push({ m, t: 0, v: [1.1 + Math.random() * 0.6, 1.3 + Math.random() * 0.6, 0.25 + Math.random() * 0.3], w: [8 + Math.random() * 8, 5 + Math.random() * 6] });
    if (this.casings.length > 14) { const o = this.casings.shift(); this.g.vmScene.remove(o.m); }
  }

  shockwave(p, color = '#ffffff', size = 6) { this.vfx.wave(p, color, size); }

  // les explosions et les feux éclairent le décor avec une des lampes déjà présentes (jamais de lumière en plus)
  lendLights() {
    const A = this.lights.length ? this.vfx.lights() : [], max = this.lights.length > 3 ? 2 : 1, N = this.lights.length;
    for (let k = 0; k < max && k < N; k++) {
      const l = this.lights[N - 1 - k], e = A[k];
      if (e) { l.userData.lent = true; l.userData.f = null; l.position.set(e.p[0], e.p[1], e.p[2]); l.color.copy(e.c); l.intensity = e.i; l.distance = 22; }
      else if (l.userData.lent) { l.userData.lent = false; l.distance = 13; l.intensity = 0; this.lightT = 0; }
    }
  }

  // ---------- mise à jour à chaque image ----------
  update(dt, now) {
    this.t += dt;
    // lumières des lampes (et vacillement des torches)
    if ((this.lightT -= dt) <= 0) { this.lightT = 0.5; this.placeLights(); }
    this.vfx.step(dt); this.lendLights();
    for (const l of this.lights) { const f = l.userData.f; if (!f) continue; l.intensity = l.userData.base * (f.torch ? 0.85 + Math.sin(now * 13 + f.x) * 0.1 + Math.sin(now * 7.3 + f.z) * 0.08 : 1); }
    for (const fl of this.flick) { const k = 1 + Math.sin(now * 14 + fl.ph) * 0.12 + Math.sin(now * 23 + fl.ph * 2) * 0.06; fl.sp.scale.set(0.35 * k, 0.55 * (2 - k), 1); }
    // ciel
    if (this.cloudTex) { this.cloudTex.offset.x += dt * 0.004; this.cloudTex.offset.y += dt * 0.0015; }
    if (this.stars) this.stars.material.opacity = 0.75 + Math.sin(now * 0.7) * 0.1;
    if (this.sky) { this.sky.position.x = this.g.camera.position.x; this.sky.position.z = this.g.camera.position.z; }
    // trous de balle : rétrécissent sur la dernière seconde
    { let ch = false; const M = this.holeM ||= new THREE.Matrix4(); for (let i = 0; i < this.holes.count; i++) { const t = this.holeT[i]; if (t > 10) continue; this.holeT[i] = t + dt; if (t > 9) { this.holeS ||= new THREE.Vector3(); const k = Math.max(0, 10 - this.holeT[i]); this.holes.setMatrixAt(i, M.copy(this.holeB[i]).scale(this.holeS.set(k, k, k))); ch = true; } } if (ch) this.holes.instanceMatrix.needsUpdate = true; }
    // douilles
    for (const c of this.casings) {
      c.t += dt; c.v[1] -= 9 * dt;
      c.m.position.x += c.v[0] * dt * 0.25; c.m.position.y += c.v[1] * dt * 0.25; c.m.position.z += c.v[2] * dt * 0.25;
      c.m.rotation.x += c.w[0] * dt; c.m.rotation.y += c.w[1] * dt;
    }
    this.casings = this.casings.filter(c => { if (c.t < 0.7) return true; this.g.vmScene.remove(c.m); return false; });
  }
}
