// 1.90 : décor du salon. Une terrasse au crépuscule, la ville derrière, et l'éclipse dans le ciel.
import * as THREE from 'three';

const rnd = s => { let h = Math.imul(s ^ 0x9e3779b9, 1274126177); h ^= h >>> 15; h = Math.imul(h, 2246822519); return ((h ^ (h >>> 13)) >>> 0) / 4294967296; };
const canvas = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
export const ECLIPSE_POS = [0, 8.4, -34];

function sky() {
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false,
    uniforms: { uT: { value: 0 }, uE: { value: new THREE.Vector3(...ECLIPSE_POS).sub(new THREE.Vector3(0, 1.5, 7)).normalize() } },
    vertexShader: 'varying vec3 vD; void main() { vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `precision highp float; varying vec3 vD; uniform float uT; uniform vec3 uE;
float h(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
float fb(vec2 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++) { s += a * n(p); p = p * 2.1 + 7.3; a *= 0.5; } return s; }
void main() { vec3 d = normalize(vD); float y = d.y;
  vec3 c = mix(vec3(0.95, 0.52, 0.33), vec3(0.62, 0.25, 0.43), smoothstep(-0.02, 0.09, y));
  c = mix(c, vec3(0.24, 0.13, 0.40), smoothstep(0.06, 0.2, y)); c = mix(c, vec3(0.075, 0.065, 0.2), smoothstep(0.17, 0.42, y)); c = mix(c, vec3(0.03, 0.03, 0.11), smoothstep(0.45, 0.9, y));
  float az = atan(d.x, -d.z);
  float cl = fb(vec2(az * 3.2 + uT * 0.006, y * 15.0)); float band = smoothstep(0.5, 0.72, cl) * smoothstep(0.0, 0.05, y) * (1.0 - smoothstep(0.2, 0.42, y));
  c = mix(c, mix(vec3(1.0, 0.66, 0.46), vec3(0.42, 0.20, 0.46), smoothstep(0.03, 0.2, y)), band * 0.75);
  vec2 sp = vec2(az * 60.0, y * 60.0), si = floor(sp); float st = step(0.985, h(si)) * smoothstep(0.35, 0.0, length(fract(sp) - 0.5)); c += st * smoothstep(0.2, 0.5, y) * (0.5 + 0.5 * sin(uT * 2.0 + h(si + 3.0) * 40.0));
  float a = acos(clamp(dot(d, uE), -1.0, 1.0)), R = 0.082;
  vec3 e = normalize(d - uE * dot(d, uE)); float an = atan(e.y, e.x); float ray = 0.75 + 0.45 * fb(vec2(an * 3.0 + 9.0, a * 4.0 - uT * 0.05));
  float o = max(a - R, 0.0);
  c += vec3(1.0, 0.62, 0.36) * exp(-o * 9.0) * 0.4 * ray; c += vec3(1.0, 0.78, 0.5) * exp(-o * 55.0) * 0.75 * ray; c += vec3(1.0, 0.95, 0.85) * exp(-o * 260.0) * 1.1;
  float k = smoothstep(R + 0.0016, R - 0.0016, a); c = mix(c, vec3(0.035, 0.025, 0.075), k);
  float dia = exp(-length(vec2(an - 0.75, (a - R) * 6.0)) * 13.0); c += vec3(1.0, 0.95, 0.85) * dia * 1.4;
  gl_FragColor = vec4(min(c, vec3(1.0)), 1.0); }` });
  const s = new THREE.Mesh(new THREE.SphereGeometry(44, 48, 32), m); s.renderOrder = -10; s.frustumCulled = false; return s;
}

// silhouette de ville peinte : tours, coupoles, terrasses, fenêtres allumées
function skyline(seed, base, top, lit, scale) {
  return canvas(2048, 512, (g, W, H) => {
    let x = 0, i = seed * 100; const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, top); gr.addColorStop(1, base);
    while (x < W) {
      const r = rnd(++i), w = (50 + r * 90) * scale, k = rnd(i + 500), h = (110 + rnd(i + 900) * 190) * scale, y = H - h; g.fillStyle = gr;
      g.fillRect(x, y, w + 1, h);
      if (k < 0.24) { g.beginPath(); g.arc(x + w / 2, y, w * 0.4, Math.PI, 0); g.fill(); g.fillRect(x + w / 2 - 1.5, y - w * 0.4 - 24 * scale, 3, 26 * scale); }
      else if (k < 0.42) { const tw = w * 0.42, th = 120 * scale; g.fillRect(x + w * 0.3, y - th, tw, th); g.fillRect(x + w * 0.24, y - th, tw * 1.28, 9 * scale); g.beginPath(); g.moveTo(x + w * 0.27, y - th); g.lineTo(x + w * 0.51, y - th - 52 * scale); g.lineTo(x + w * 0.75, y - th); g.fill(); }
      else if (k < 0.72) for (let q = 0; q < w; q += 16 * scale) g.fillRect(x + q, y - 8 * scale, 9 * scale, 9 * scale);
      else { g.fillRect(x + w * 0.1, y - 26 * scale, w * 0.5, 28 * scale); g.fillRect(x + w * 0.8, y - 46 * scale, 2.5, 48 * scale); }
      for (let q = 0; q < 9; q++) if (rnd(i * 31 + q) < lit) { const wx = x + 8 + rnd(i * 17 + q) * (w - 20), wy = y + 16 + rnd(i * 13 + q) * (h * 0.7); g.fillStyle = ['#ffd48a', '#ffb765', '#ffe6b8'][q % 3]; const ww = 5 * scale, wh = 9 * scale; g.fillRect(wx, wy, ww, wh); g.beginPath(); g.arc(wx + ww / 2, wy, ww / 2, Math.PI, 0); g.fill(); g.fillStyle = gr; }
      x += w;
    }
  });
}

// grandes dalles peintes, avec l'anneau de l'éclipse au centre
function floorTex() {
  return canvas(1024, 1024, (g, W) => {
    g.fillStyle = '#5b4a78'; g.fillRect(0, 0, W, W); let i = 0; const S = 128;
    for (let y = -1; y < 9; y++) for (let x = -1; x < 9; x++) { const o = y % 2 ? S / 2 : 0, v = rnd(++i); g.fillStyle = ['#8d78a4', '#9a83aa', '#84709d', '#a28bab'][(v * 4) | 0]; g.beginPath(); g.roundRect(x * S + o + 3, y * S + 3, S - 6, S - 6, 7); g.fill(); g.strokeStyle = 'rgba(255,225,205,.22)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x * S + o + 9, y * S + 5); g.lineTo(x * S + o + S - 9, y * S + 5); g.stroke(); }
    for (let k = 0; k < 90; k++) { const x = rnd(k + 70) * W, y = rnd(k + 170) * W, r = 20 + rnd(k + 270) * 70, a = g.createRadialGradient(x, y, 0, x, y, r); a.addColorStop(0, k % 2 ? 'rgba(255,190,150,.10)' : 'rgba(40,24,80,.13)'); a.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = a; g.fillRect(x - r, y - r, r * 2, r * 2); }
    const ring = (r, w, c) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.arc(W / 2, W / 2, r, 0, 6.2832); g.stroke(); };
    ring(236, 44, '#3b2c62'); ring(236, 30, '#e2a35c'); ring(236, 20, '#3f2f6a'); ring(180, 6, '#e2a35c'); ring(292, 5, '#e2a35c');
    for (let k = 0; k < 32; k++) { const a = k / 32 * 6.2832, L = k % 4 ? 316 : 344; g.fillStyle = '#e2a35c'; g.beginPath(); g.moveTo(W / 2 + Math.cos(a - 0.035) * 300, W / 2 + Math.sin(a - 0.035) * 300); g.lineTo(W / 2 + Math.cos(a) * L, W / 2 + Math.sin(a) * L); g.lineTo(W / 2 + Math.cos(a + 0.035) * 300, W / 2 + Math.sin(a + 0.035) * 300); g.fill(); }
  });
}
const glowTex = () => canvas(128, 128, g => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.25, 'rgba(255,255,255,.42)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); });

export function lobbyLights(sc) { // lumière chaude de face, contour orange de l'éclipse derrière, ombres violettes
  for (const l of sc.children.filter(o => o.isLight)) sc.remove(l);
  sc.add(new THREE.HemisphereLight('#c9b8ff', '#6d4a63', 1.55));
  const k = new THREE.DirectionalLight('#ffe2c4', 2.5); k.position.set(-3, 4.2, 6); k.castShadow = true; k.shadow.mapSize.set(1024, 1024); const c = k.shadow.camera; c.left = -6; c.right = 6; c.top = 5; c.bottom = -3; c.near = 1; c.far = 18; k.shadow.bias = -0.0004; k.shadow.normalBias = 0.03; sc.add(k);
  const r = new THREE.DirectionalLight('#ff9a5c', 3); r.position.set(1.5, 4, -8); sc.add(r);
  const b = new THREE.DirectionalLight('#7d6bff', 1.1); b.position.set(6, 2, 1); sc.add(b);
}

// appareils modestes : le ciel est dessiné une seule fois dans une image (même vue, presque rien à calculer ensuite)
function freezeSky(dome, renderer) {
  const M = dome.material, rt = new THREE.WebGLRenderTarget(1536, 640, { depthBuffer: false }), sc = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), map = 'float az0 = (vUv.x - 0.5) * 3.4, y0 = vUv.y * 0.86 - 0.12, r0 = sqrt(max(0.0, 1.0 - y0 * y0)); vec3 vD = vec3(sin(az0) * r0, y0, -cos(az0) * r0);';
  const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: M.uniforms, depthTest: false, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: M.fragmentShader.replace('varying vec3 vD;', 'varying vec2 vUv;').replace('void main() { vec3 d = normalize(vD);', 'void main() { ' + map + ' vec3 d = normalize(vD);') }));
  sc.add(q); const old = renderer.getRenderTarget(); renderer.setRenderTarget(rt); renderer.render(sc, cam); renderer.setRenderTarget(old); q.geometry.dispose(); q.material.dispose();
  dome.material = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false, uniforms: { uT: M.uniforms.uT, tS: { value: rt.texture } }, vertexShader: M.vertexShader, fragmentShader: 'precision highp float; varying vec3 vD; uniform sampler2D tS; void main() { vec3 d = normalize(vD); gl_FragColor = vec4(texture2D(tS, vec2(atan(d.x, -d.z) / 3.4 + 0.5, (d.y + 0.12) / 0.86)).rgb, 1.0); }' }); M.dispose();
}
export function buildLobbyScene(sc, { low = false, renderer = null } = {}) {
  const G = new THREE.Group(); sc.fog = new THREE.Fog('#a8566e', 14, 46);
  const dome = sky(); G.add(dome); if (low && renderer) try { freezeSky(dome, renderer); } catch (e) { console.warn('ciel du salon', e); }
  for (const [r, y, h, t] of [[38, -2.2, 9.5, skyline(3, '#c56a62', '#8a4470', 0.12, 0.62)], [31, -2.6, 9, skyline(7, '#8d466c', '#532c62', 0.3, 0.8)], [24, -3.2, 8, skyline(11, '#4f2a5e', '#2a1a48', 0.5, 1)]]) {
    t.wrapS = THREE.RepeatWrapping; t.repeat.set(1.25, 1); const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 48, 1, true, Math.PI - 1.5, 3), new THREE.MeshBasicMaterial({ map: t, transparent: true, side: THREE.BackSide, fog: false, depthWrite: false, toneMapped: false })); m.position.y = y + h / 2; m.renderOrder = -r; G.add(m);
  }
  const ft = floorTex(); const floor = new THREE.Mesh(new THREE.PlaneGeometry(9.6, 9.6), new THREE.MeshStandardMaterial({ map: ft, roughness: 0.62, metalness: 0 })); floor.rotation.x = -Math.PI / 2; floor.position.z = -0.1; floor.receiveShadow = true; G.add(floor);
  const wide = new THREE.Mesh(new THREE.PlaneGeometry(44, 14), new THREE.MeshStandardMaterial({ color: '#86719e', roughness: 0.75 })); wide.rotation.x = -Math.PI / 2; wide.position.set(0, -0.012, 1.7); wide.receiveShadow = true; G.add(wide);
  // balustrade
  const stone = new THREE.MeshStandardMaterial({ color: '#b592a8', roughness: 0.85 }), dark = new THREE.MeshStandardMaterial({ color: '#3a2a55', roughness: 0.7 }), gold = new THREE.MeshStandardMaterial({ color: '#dba05c', roughness: 0.4, metalness: 0.55 });
  const box = (m, x, y, z, a, b, c) => { const o = new THREE.Mesh(new THREE.BoxGeometry(a, b, c), m); o.position.set(x, y, z); o.receiveShadow = true; G.add(o); return o; };
  box(stone, 0, 0.09, -5.1, 34, 0.18, 0.55); box(stone, 0, 0.98, -5.1, 34, 0.14, 0.5);
  const prof = [[0.05, 0], [0.13, 0.03], [0.13, 0.1], [0.06, 0.18], [0.12, 0.34], [0.11, 0.46], [0.05, 0.62], [0.1, 0.7], [0.1, 0.74]].map(p => new THREE.Vector2(...p)), N = 52;
  const bal = new THREE.InstancedMesh(new THREE.LatheGeometry(prof, 10), stone, N), M = new THREE.Matrix4(); for (let i = 0; i < N; i++) bal.setMatrixAt(i, M.makeTranslation((i - (N - 1) / 2) * 0.62, 0.18, -5.1)); G.add(bal);
  const glow = glowTex(), lamps = [];
  for (const x of [-12, -7.6, -3.9, 3.9, 7.6, 12]) {
    box(stone, x, 0.62, -5.1, 0.62, 1.24, 0.66); box(stone, x, 1.28, -5.1, 0.78, 0.12, 0.8);
    box(dark, x, 1.42, -5.1, 0.3, 0.12, 0.3); const l = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.36, 0.24), new THREE.MeshBasicMaterial({ color: '#ffd08a', toneMapped: false })); l.position.set(x, 1.66, -5.1); G.add(l);
    const c = new THREE.Mesh(new THREE.ConeGeometry(0.25, 0.2, 4), dark); c.rotation.y = Math.PI / 4; c.position.set(x, 1.94, -5.1); G.add(c); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) box(dark, x + a * 0.13, 1.66, -5.1 + b * 0.13, 0.03, 0.38, 0.03);
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: '#ffa556', transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); s.scale.setScalar(2.4); s.position.set(x, 1.68, -4.95); G.add(s); lamps.push(s);
  }
  // mâts et étendards
  const cloth = canvas(128, 384, (g, W, H) => { const q = g.createLinearGradient(0, 0, 0, H); q.addColorStop(0, '#6d3fe0'); q.addColorStop(1, '#41209a'); g.fillStyle = q; g.beginPath(); g.moveTo(0, 0); g.lineTo(W, 0); g.lineTo(W, H - 44); g.lineTo(W / 2, H); g.lineTo(0, H - 44); g.fill(); g.strokeStyle = '#e8ad63'; g.lineWidth = 7; g.stroke(); g.beginPath(); g.arc(W / 2, 150, 34, 0, 6.2832); g.lineWidth = 10; g.stroke(); g.fillStyle = '#ffe3b0'; g.beginPath(); g.arc(W / 2 + 24, 126, 9, 0, 6.2832); g.fill(); });
  const flags = []; for (const [x, z] of [[-5.75, -4.4], [5.75, -4.4], [-9.8, -4.4], [9.8, -4.4]]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 5, 10), gold); p.position.set(x, 2.5, z); G.add(p); box(gold, x, 4.75, z, 1.2, 0.06, 0.06); const f = new THREE.Mesh(new THREE.PlaneGeometry(1, 3, 6, 14), new THREE.MeshStandardMaterial({ map: cloth, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.85 })); f.position.set(x, 3.2, z + 0.05); G.add(f); flags.push(f); }
  // jarres et plantes
  const pot = new THREE.LatheGeometry([[0.16, 0], [0.3, 0.1], [0.37, 0.32], [0.3, 0.52], [0.24, 0.58], [0.29, 0.64], [0.24, 0.66]].map(p => new THREE.Vector2(...p)), 18), leaf = new THREE.MeshStandardMaterial({ color: '#4d8a5e', roughness: 0.8, side: THREE.DoubleSide, flatShading: true }), clay = new THREE.MeshStandardMaterial({ color: '#c2694e', roughness: 0.8 });
  const lg = new THREE.BufferGeometry(); { const P = []; for (let i = 0; i < 26; i++) { const a = i * 2.4, r = 0.35 + rnd(i) * 0.4, hh = 0.5 + rnd(i + 40) * 0.6, c = Math.cos(a), s = Math.sin(a), w = 0.09; P.push(-s * w * 0.4, 0, c * w * 0.4, s * w * 0.4, 0, -c * w * 0.4, c * r * 0.6 + s * w, hh, s * r * 0.6 - c * w, -s * w * 0.4, 0, c * w * 0.4, c * r * 0.6 + s * w, hh, s * r * 0.6 - c * w, c * r * 0.6 - s * w, hh, s * r * 0.6 + c * w, c * r * 0.6 - s * w, hh, s * r * 0.6 + c * w, c * r * 0.6 + s * w, hh, s * r * 0.6 - c * w, c * r * 1.25, hh * 0.86, s * r * 1.25); } lg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); lg.computeVertexNormals(); }
  for (const [x, z, s] of [[-5, -3.9, 1.15], [-4.4, -4.25, 0.8], [5, -3.9, 1.15], [4.4, -4.25, 0.8], [-8.6, -4, 1.2], [8.6, -4, 1.2]]) { const p = new THREE.Mesh(pot, clay); p.scale.setScalar(s); p.position.set(x, 0, z); const l = new THREE.Mesh(lg, leaf); l.scale.setScalar(s); l.position.set(x, 0.62 * s, z); p.castShadow = l.castShadow = true; G.add(p, l); }
  // braises qui montent
  const n = low ? 40 : 110, pos = new Float32Array(n * 3); for (let i = 0; i < n; i++) { pos[i * 3] = (rnd(i + 11) - 0.5) * 16; pos[i * 3 + 1] = rnd(i + 211) * 6; pos[i * 3 + 2] = -rnd(i + 411) * 7 + 2; }
  const eg = new THREE.BufferGeometry(); eg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); const dust = new THREE.Points(eg, new THREE.PointsMaterial({ map: glow, color: '#ffbf80', size: 0.07, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); dust.frustumCulled = false; G.add(dust);
  sc.add(G);
  return { group: G, update(t, dt) {
    dome.material.uniforms.uT.value = t; lamps.forEach((s, i) => { s.material.opacity = 0.5 + Math.sin(t * 7 + i * 2) * 0.04 + Math.sin(t * 13 + i) * 0.03; });
    for (const [i, f] of flags.entries()) { const a = f.geometry.attributes.position; for (let k = 0; k < a.count; k++) { const y = 1.5 - a.getY(k); a.setZ(k, Math.sin(t * 1.6 + y * 1.5 + i) * 0.055 * y + Math.sin(t * 2.3 + a.getX(k) * 3) * 0.02 * y); } a.needsUpdate = true; }
    const a = dust.geometry.attributes.position; for (let i = 0; i < n; i++) { let y = a.getY(i) + dt * (0.18 + (i % 5) * 0.04); if (y > 6) y = 0; a.setY(i, y); a.setX(i, a.getX(i) + Math.sin(t + i) * dt * 0.06); } a.needsUpdate = true;
  } };
}
