// 바다 싸움터 화면 (three.js). 튜브와 캐릭터는 뿡뿡 튜브 것을 그대로 쓴다.
import * as THREE from 'three';
import { character, makeRaft, mesh, box, lam, CHARS } from '../view.js';
import { TUBES } from '../economy.js';
import { TRAPS, SPOTS, ITEMS, FISH, ISLE, SEA, SPOT_R, parts, logAngle, dist } from './sea.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), cyl = (a, b, h, c, x, y, z, n = 14) => mesh(new THREE.CylinderGeometry(a, b, h, n), lam(c), x, y, z), ball = (r, c, x, y, z) => mesh(new THREE.SphereGeometry(r, 16, 12), lam(c), x, y, z);
function tex(size, draw, rep = 1) {
  const c = document.createElement('canvas'); c.width = c.height = size; draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const emoji = (s) => tex(128, (g) => { g.font = '100px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, 64, 72); });
const label = (s, bg, w = 512) => { const c = document.createElement('canvas'); c.width = w; c.height = 96; const g = c.getContext('2d'); g.fillStyle = bg; g.beginPath(); g.roundRect(0, 0, w, 96, 26); g.fill(); g.fillStyle = '#fff'; g.font = '56px Jua, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, w / 2, 51); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: t })); m.scale.set((w / 96) * 1.5, 1.5, 1); return m; };
const wave = tex(512, (g, n) => {
  g.fillStyle = '#1487cf'; g.fillRect(0, 0, n, n); g.lineCap = 'round';
  for (let i = 0; i < 46; i++) { const x = Math.random() * n, y = Math.random() * n, l = 20 + Math.random() * 50; g.strokeStyle = i % 3 ? 'rgba(90,190,240,.5)' : 'rgba(255,255,255,.5)'; g.lineWidth = 2 + Math.random() * 3; for (const ox of [-n, 0, n]) for (const oy of [-n, 0, n]) { g.beginPath(); g.moveTo(x + ox, y + oy); g.quadraticCurveTo(x + ox + l / 2, y + oy - 14, x + ox + l, y + oy); g.stroke(); } }
}, 52);

// 마인크래프트처럼 네모난 거대한 생선. 머리가 +x
export function bigFish(k) {
  const F = FISH[k], g = new THREE.Group(), body = new THREE.Color(F.body), belly = new THREE.Color(F.belly);
  const cube = (w, h, d, c, x, y, z) => { const m = box(w, h, d, 0xffffff, x, y, z); m.material.color.copy(c); g.add(m); return m; };
  const tall = [0.5, 0.9, 1.4, 1.8, 2, 2, 1.7, 1.2];
  tall.forEach((h, i) => { for (let j = -2; j < 2; j++) cube(0.6, h / 2, 0.45 + h * 0.3, (j < 0 ? belly : body).clone().multiplyScalar(0.78 + 0.3 * (((i * 7 + j * 5 + 40) * 13) % 10) / 10), i * 0.6 - 2.1, (j + 0.5) * (h / 2), 0); });
  const fin = body.clone().multiplyScalar(0.6), tail = new THREE.Group(); g.add(tail); tail.position.x = -2.4;
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const m = cube(0.5, 0.5, 0.2, fin, -0.25 - i * 0.4, s * (0.3 + i * 0.4), 0); tail.add(m); }
  for (let i = 0; i < 4; i++) cube(0.6, 0.55, 0.16, fin, i * 0.6 - 0.9, 2.1 - Math.abs(i - 1.5) * 0.15, 0);
  for (const z of [-1, 1]) { cube(0.42, 0.42, 0.1, new THREE.Color(0xffffff), 1.6, 0.45, z * 0.5); cube(0.24, 0.24, 0.12, new THREE.Color(0x111111), 1.68, 0.45, z * 0.54); cube(0.7, 0.4, 0.12, fin, 0.1, -0.5, z * 0.62).rotation.z = 0.5; }
  cube(0.3, 0.3, 0.6, fin, 2.4, -0.15, 0); g.userData.tail = tail; return g;
}
function shark() { const g = new THREE.Group(), c = 0x6d7f8f; const b = ball(1, c, 0, -0.1, 0); b.scale.set(2.4, 0.8, 0.9); g.add(b); const f = mesh(new THREE.ConeGeometry(0.6, 1.7, 4), lam(c), -0.2, 1.1, 0); f.scale.z = 0.3; f.rotation.z = 0.35; g.add(f); const t = mesh(new THREE.ConeGeometry(0.6, 1.4, 4), lam(c), -2.4, 0.4, 0); t.scale.z = 0.25; g.add(t, box(0.7, 0.3, 1, 0xffffff, 1.7, -0.1, 0)); for (const z of [-0.6, 0.6]) g.add(ball(0.14, 0x111111, 1.5, 0.35, z)); return g; }
function palm() { const g = new THREE.Group(); let x = 0; for (let i = 0; i < 5; i++) { x += i * 0.09; g.add(box(0.5, 1.1, 0.5, 0x9a6234, x, 0.5 + i, 0)); } for (let i = 0; i < 6; i++) { const l = box(2.6, 0.16, 0.8, i % 2 ? 0x3fae3f : 0x54c552, 1.2, 0, 0), h = new THREE.Group(); l.rotation.z = -0.35; h.position.set(x, 5.2, 0); h.rotation.y = (i / 6) * 6.28; h.add(l); g.add(h); } return g; }
// 함정마다 모양. 움직이는 조각은 parts()의 순서와 같다
const disc = (r, color, opacity) => { const m = new THREE.Mesh(new THREE.CircleGeometry(r, 48), new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.y = 0.06; return m; };
function trapModel(o) {
  const g = new THREE.Group(), P = [], add = (f, n) => { for (let i = 0; i < n; i++) { const m = f(i); m.visible = true; g.add(m); P.push(m); } }, spots = (n, f) => { for (let i = 0; i < n; i++) { const a = i * 2.4, r = o.r * Math.sqrt((i + 0.5) / n); const m = f(i); m.position.x += Math.cos(a) * r; m.position.z += Math.sin(a) * r; g.add(m); } };
  let spin = null; const group = (...m) => { const q = new THREE.Group(); q.add(...m); return q; };
  switch (o.id) {
    case 'whirl': { const t = tex(512, (c, n) => { c.translate(n / 2, n / 2); for (let k = 0; k < 5; k++) { c.rotate(1.2566); c.beginPath(); for (let i = 0; i < 90; i++) { const a = i * 0.075, r = 8 + i * 2.7; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.strokeStyle = k % 2 ? '#bfeaff' : '#0a4f8a'; c.lineWidth = 24; c.stroke(); } }); spin = disc(o.r, 0xffffff, 0.85); spin.material.map = t; g.add(spin, (() => { const d = disc(2.4, 0x04223f, 1); d.position.y = 0.08; return d; })()); break; }
    case 'mine': add(() => { const q = group(ball(1, 0x2b2f38, 0, 0.3, 0)); for (let i = 0; i < 8; i++) { const a = i * 0.785; q.add(cyl(0.12, 0.12, 0.5, 0xe5484d, Math.cos(a) * 0.9, 0.6 + (i % 2) * 0.5, Math.sin(a) * 0.9, 6)); } return q; }, 7); break;
    case 'shark': add(shark, 3); break;
    case 'jelly': spots(16, (i) => group(mesh(new THREE.SphereGeometry(0.9, 14, 8, 0, 6.3, 0, 1.6), lam([0xff9ae0, 0xc79bff][i % 2], { transparent: true, opacity: 0.85 }), 0, 0.1, 0))); break;
    case 'geyser': add(() => group(cyl(1.2, 1.9, 9, 0xdff5ff, 0, 4.5, 0), ball(2.2, 0xffffff, 0, 9, 0)), 5); break;
    case 'urchin': add(() => { const q = group(ball(0.85, 0x3a2350, 0, 0.3, 0)), geo = new THREE.ConeGeometry(0.14, 1.1, 5), m = lam(0x7b4fa8); for (let i = 0; i < 20; i++) { const y = 1 - (i + 0.5) / 12, r = Math.sqrt(Math.max(0, 1 - y * y)), d = V(Math.cos(i * 2.4) * r, y, Math.sin(i * 2.4) * r), s = mesh(geo, m); s.position.copy(d).multiplyScalar(1.15); s.position.y += 0.3; s.quaternion.setFromUnitVectors(V(0, 1, 0), d); q.add(s); } return q; }, 8); break;
    case 'storm': for (const [x, z, r] of [[0, 0, 4], [4, 1, 3], [-4, -1, 3.2], [1, 4, 3], [-1, -4, 3]]) { const b = ball(r, 0x4a5260, x, 15, z); b.scale.y = 0.5; g.add(b); } add(() => { const q = new THREE.Group(), m = new THREE.MeshBasicMaterial({ color: 0xfff27a }); for (let i = 0; i < 6; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.5, 2.8, 0.5), m); b.position.set(i % 2 ? 0.7 : -0.7, 1.2 + i * 2.4, 0); b.rotation.z = i % 2 ? 0.55 : -0.55; q.add(b); } return q; }, 4); break;
    case 'berg': add((i) => group(mesh(new THREE.DodecahedronGeometry(3.2), lam(0xe6f7ff, { flatShading: true }), 0, 0.8, 0), mesh(new THREE.ConeGeometry(2, 4.5, 6), lam(0xbfe6fa, { flatShading: true }), i ? 0.6 : -0.6, 4, 0)), 2); break;
    case 'tentacle': add(() => { const q = new THREE.Group(); let y = 0; for (let i = 0; i < 7; i++) { q.add(ball(1.05 - i * 0.12, i % 2 ? 0xc0447a : 0xd85a92, 0, y, 0)); y += 1.05; } return q; }, 5); break;
    case 'weed': g.add(disc(o.r, 0x1f6b3a, 0.55)); spots(34, (i) => { const q = box(0.3, 1.2 + (i % 3) * 0.5, 0.3, i % 2 ? 0x2f9e55 : 0x1d7a40, 0, 0.5, 0); q.rotation.z = Math.sin(i) * 0.3; return q; }); break;
    case 'oil': g.add(disc(o.r, 0x14101c, 0.85)); spots(9, (i) => { const d = disc(1.6, [0x5a3f8a, 0x2f6f8f, 0x8a4f6a][i % 3], 0.55); d.position.y = 0.09; return d; }); g.add((() => { const b = cyl(0.8, 0.8, 2, 0xe5484d, 2, 0.5, 1); b.rotation.z = 1.3; return b; })()); break;
    case 'pirate': { g.add(box(8, 2, 3.6, 0x6b4226, 0, 0.9, 0), box(2, 1.6, 3.4, 0x7d5030, -3, 2.6, 0), cyl(0.2, 0.2, 9, 0x4a2d18, 0.5, 6, 0), box(0.15, 4, 4.6, 0x22252c, 0.6, 7, 0)); const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: emoji('🏴‍☠️') })); s.scale.setScalar(3); s.position.set(0.5, 11.5, 0); g.add(s); add(() => ball(0.95, 0x1d1f24, 0, 0, 0), 2); break; }
    case 'log': { spin = new THREE.Group(); const l = cyl(0.8, 0.8, 17, 0x8a5a33, 0, 0.8, 0); l.rotation.z = Math.PI / 2; spin.add(l); for (const x of [-7, -3.5, 3.5, 7]) { const b = cyl(0.86, 0.86, 0.5, 0xe5484d, x, 0.8, 0); b.rotation.z = Math.PI / 2; spin.add(b); } g.add(spin, cyl(1, 1.3, 2, 0x5f6b78, 0, 0.6, 0)); break; }
    case 'volcano': g.add(mesh(new THREE.ConeGeometry(7, 9, 10), lam(0x4b3a36, { flatShading: true }), 0, 3, 0), cyl(1.4, 1.9, 1, 0xff6a1f, 0, 7.1, 0)); add(() => mesh(new THREE.DodecahedronGeometry(1.2), lam(0xff5a1f, { emissive: 0x9a2500 })), 4); break;
    case 'current': g.add(disc(o.r, 0x7fd8ff, 0.4)); spots(12, () => { const s = new THREE.Shape(); s.moveTo(-1, -0.5); s.lineTo(0.6, -0.5); s.lineTo(0.6, -1); s.lineTo(1.8, 0); s.lineTo(0.6, 1); s.lineTo(0.6, 0.5); s.lineTo(-1, 0.5); const m = new THREE.Mesh(new THREE.ShapeGeometry(s), new THREE.MeshBasicMaterial({ color: 0xffffff })), q = group(m); m.rotation.set(-Math.PI / 2, 0, -Math.atan2(9, 17)); q.position.y = 0.12; return q; }); break;
    case 'whale': add(() => { const b = ball(1, 0x2f5f96, 0, 0, 0), w = ball(1, 0xe6eef5, 0, 0, 0), q = group(b, w); b.scale.set(3, 5.5, 3); w.scale.set(2.5, 5, 2.5); w.position.x = 0.8; for (const z of [-2.2, 2.2]) q.add(ball(0.3, 0x111111, 2, 2.2, z)); return q; }, 2); break;
    case 'fog': g.add(disc(o.r, 0x5fbf3a, 0.45)); spots(20, (i) => mesh(new THREE.IcosahedronGeometry(2 + (i % 3) * 0.7, 1), lam(0x8fdc4a, { transparent: true, opacity: 0.32, depthWrite: false }), 0, 1.4 + (i % 4) * 0.6, 0)); g.traverse((m) => (m.castShadow = false)); break;
    case 'eel': add(() => { const d = disc(o.r, 0xffe14d, 0.5), q = group(d); q.userData.d = d; return q; }, 1); spots(7, (i) => { const e = mesh(new THREE.TorusGeometry(1.1, 0.24, 8, 16, 4), lam(0xf2c81f), 0, 0.1, 0); e.rotation.set(Math.PI / 2, 0, i); return group(e); }); break;
    case 'clam': { const lower = ball(4, 0xe8a0c0, 0, -0.6, 0), upper = new THREE.Group(), top = mesh(new THREE.SphereGeometry(4, 20, 8, 0, 6.3, 0, 1.5), lam(0xd9779f, { side: THREE.DoubleSide }), 4, 0, 0); lower.scale.y = 0.25; upper.position.set(-4, 0.2, 0); upper.add(top); g.add(lower, upper, ball(0.8, 0xffffff, 0, 0.9, 0)); g.userData.lid = upper; break; }
    case 'freeze': g.add(disc(o.r, 0xe2f8ff, 0.75)); spots(14, (i) => { const m = mesh(new THREE.ConeGeometry(0.5, 1.6 + (i % 3) * 0.6, 5), lam(0xbdeaff, { flatShading: true }), 0, 0.6, 0); m.rotation.z = Math.sin(i * 3) * 0.3; return m; }); break;
  }
  const s = label(`${o.icon} ${o.name}`, '#b3202c'); s.position.y = o.id === 'volcano' ? 11 : o.id === 'pirate' ? 14.5 : o.id === 'storm' ? 19 : 7.5; g.add(s); g.position.set(o.x, 0, o.z); g.userData.P = P; g.userData.spin = spin; return g;
}

export class View {
  constructor(canvas) {
    this.r = new THREE.WebGLRenderer({ canvas, antialias: true }); this.r.setPixelRatio(Math.min(devicePixelRatio, 1.75)); this.r.shadowMap.enabled = true; this.r.shadowMap.type = THREE.PCFSoftShadowMap;
    const S = (this.scene = new THREE.Scene()); S.background = new THREE.Color(0x9fdcff); S.fog = new THREE.Fog(0x9fdcff, 70, 210);
    this.cam = new THREE.PerspectiveCamera(60, 1, 0.1, 320); S.add(new THREE.HemisphereLight(0xffffff, 0x7fb8d8, 2)); this.sun = new THREE.DirectionalLight(0xfff2d6, 2.2);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(1536, 1536); Object.assign(this.sun.shadow.camera, { left: -38, right: 38, top: 38, bottom: -38, near: 1, far: 130 }); this.sun.shadow.normalBias = 0.05; S.add(this.sun, this.sun.target);
    const sea = new THREE.Mesh(new THREE.CircleGeometry(420, 64), new THREE.MeshLambertMaterial({ map: wave })); sea.geometry.attributes.uv.needsUpdate = true; sea.rotation.x = -Math.PI / 2; sea.receiveShadow = true; S.add(sea);
    this.traps = TRAPS.map((o) => { const g = trapModel(o); S.add(g); return g; });
    for (const s of SPOTS) S.add(this.spot(s));
    const buoy = new THREE.InstancedMesh(new THREE.SphereGeometry(1.1, 10, 8), lam(0xff8a1f), 110), M = new THREE.Matrix4(); for (let i = 0; i < 110; i++) { const a = (i / 110) * 6.2832; M.setPosition(Math.cos(a) * (SEA + 2.5), 0.3, Math.sin(a) * (SEA + 2.5)); buoy.setMatrixAt(i, M); } S.add(buoy); buoy.frustumCulled = false;
    this.ice = new THREE.InstancedMesh(new THREE.BoxGeometry(1.5, 1.1, 1.5), lam(0xd9f6ff, { emissive: 0x1f5f80 }), 90); this.ice.castShadow = true; this.ice.frustumCulled = false; S.add(this.ice);
    // 위험한 자리를 미리 알려 주는 빨간 동그라미
    this.rings = Array.from({ length: 24 }, () => { const g = new THREE.Group(), a = disc(1, 0xff2f3f, 0.35), b = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 40), new THREE.MeshBasicMaterial({ color: 0xff2f3f })); b.rotation.x = -Math.PI / 2; b.position.y = 0.12; g.add(a, b); g.userData.a = a; g.visible = false; S.add(g); return g; });
    this.sprites = ITEMS.map((t) => new THREE.SpriteMaterial({ map: emoji(t.icon) })); this.shots = new Map(); this.people = []; this.look = V(0, 0, 0); this.shake = 0;
    this.N = 220; this.pi = 0; this.parts = Array.from({ length: this.N }, () => ({ life: 0 })); this.pm = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.5, 1), new THREE.MeshLambertMaterial({ transparent: true, opacity: 0.8 }), this.N); this.pm.frustumCulled = false; S.add(this.pm);
    const c = new THREE.Color(1, 1, 1), z = new THREE.Matrix4().makeScale(0, 0, 0); for (let i = 0; i < this.N; i++) { this.pm.setColorAt(i, c); this.pm.setMatrixAt(i, z); }
    addEventListener('resize', () => this.resize()); this.resize();
  }
  resize() { this.r.setSize(innerWidth, innerHeight, false); this.cam.aspect = innerWidth / innerHeight; this.cam.fov = innerWidth < innerHeight ? 76 : 60; this.cam.updateProjectionMatrix(); }
  spot(s) {
    const g = new THREE.Group(); g.add(cyl(ISLE - 0.4, ISLE + 0.6, 1.6, 0xf2dca0, 0, 0.1, 0, 28)); const p = palm(); p.position.set(-1.5, 0.8, 1); g.add(p);
    for (let i = 0; i < 4; i++) { const a = i * 1.571, d = new THREE.Group(); for (let k = 0; k < 4; k++) d.add(box(0.9, 0.2, 2.2, k % 2 ? 0xb87538 : 0xc98a4b, 4.2 + k * 0.95, 0.75, 0)); d.rotation.y = a; g.add(d); }
    const ring = new THREE.Mesh(new THREE.RingGeometry(SPOT_R - 0.5, SPOT_R, 64), new THREE.MeshBasicMaterial({ color: 0xfff27a, transparent: true, opacity: 0.8 })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.07; const l = label('🎣 낚시터', '#0f7a4a', 384); l.position.y = 9; g.add(ring, l); g.position.set(s.x, 0, s.z); return g;
  }
  setPeople(list) {
    for (const p of this.people) this.scene.remove(p.g); for (const [, m] of this.shots) this.scene.remove(m); this.shots.clear();
    this.people = list.map((q, i) => {
      const g = new THREE.Group(), body = new THREE.Group(), raft = makeRaft(TUBES[i % TUBES.length]), man = character(q.char); raft.scale.setScalar(0.85); man.position.set(-0.1, 0.35, 0); body.add(raft, man);
      const rod = new THREE.Group(), stick = cyl(0.05, 0.09, 4, 0x8a5a33, 0, 2, 0, 6); rod.add(stick); rod.position.set(0.9, 1.1, 0.7); rod.rotation.z = -0.9; body.add(rod);
      const bob = new THREE.Group(); bob.add(ball(0.3, 0xe5484d, 0, 0.1, 0), ball(0.24, 0xffffff, 0, 0.32, 0)); const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([V(0, 0, 0), V(0, 0, 0)]), new THREE.LineBasicMaterial({ color: 0x222222 })); line.frustumCulled = false;
      const cube = mesh(new THREE.BoxGeometry(3.4, 3.6, 3.4), lam(0xbdeaff, { transparent: true, opacity: 0.55 }), 0, 1.4, 0); g.add(body, cube);
      const name = label(q.local && !q.bot ? '나' : q.name, CHARS[q.char].css, 256); name.position.y = 4.4; name.visible = !(q.local && !q.bot); g.add(name);
      const root = new THREE.Group(); root.add(g, bob, line); this.scene.add(root); return { g: root, at: g, body, man, rod, bob, line, cube, fish: null, id: q.id };
    });
  }
  puff(x, y, z, vx, vy, vz, color, size, life) { const i = (this.pi = (this.pi + 1) % this.N); this.parts[i] = { x, y, z, vx, vy, vz, size, life, max: life }; this.pm.setColorAt(i, new THREE.Color(color)); this.pm.instanceColor.needsUpdate = true; }
  burst(x, y, z, color, n = 14, v = 6) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, q = v * (0.5 + Math.random() * 0.6); this.puff(x, y, z, Math.cos(a) * q, 2 + Math.random() * v, Math.sin(a) * q, color, 0.5 + Math.random() * 0.6, 0.45 + Math.random() * 0.4); } }
  // 화면 가운데가 가리키는 곳. 상대가 가까이 있으면 그 상대를 겨눈다
  aimPoint(sea, me, item, wide) {
    const d = this.cam.getWorldDirection(V()), o = this.cam.position; let best = null, ba = wide;
    for (const q of sea.players) { if (q === me || q.dead) continue; const to = V(q.x, q.y + 1.2, q.z).sub(o), l = to.length(), a = to.angleTo(d); if (l < 70 && a < ba + 1.4 / l) { ba = a; best = q; } }
    if (best) { const t = dist(best, me) / ITEMS[item].v; return { x: best.x + best.vx * t * 0.8, y: best.y + 1, z: best.z + best.vz * t * 0.8 }; }
    const s = Math.max(16, Math.min(55, d.y < -0.01 ? o.y / -d.y : 55)); return { x: o.x + d.x * s, y: Math.max(0, o.y + d.y * s), z: o.z + d.z * s };
  }
  draw(sea, me, dt) {
    const t = sea.t; wave.offset.set(t * 0.012, t * 0.008);
    // 캐릭터
    sea.players.forEach((p, i) => {
      const q = this.people[i]; if (!q) return; q.g.visible = !p.dead; if (p.dead) return;
      const speed = Math.hypot(p.vx, p.vz); q.at.position.set(p.x, p.y + Math.sin(t * 2.4 + i) * 0.1, p.z); q.body.rotation.y = -p.a; q.body.rotation.x = p.y > 0.5 ? Math.sin(t * 9) * 0.4 : 0; q.body.visible = !(p.guard > 0 && Math.floor(t * 9) % 2); q.cube.visible = p.frozen > 0;
      if (p.stun > 0 && Math.random() < dt * 14) this.puff(p.x, p.y + 3, p.z, Math.random() * 4 - 2, 1, Math.random() * 4 - 2, 0xfff27a, 0.3, 0.3);
      const u = q.man.userData; u.legs.forEach((l, j) => (l.rotation.z = Math.sin(t * (p.fart ? 30 : 7) + j * 3.1) * (p.fart ? 0.35 : 0.1 + speed * 0.01)));
      if (p.fart && dt) for (let n = 0; n < 2; n++) { const a = Math.atan2(p.vz, p.vx); this.puff(p.x - Math.cos(a) * 2, p.y + 0.7, p.z - Math.sin(a) * 2, -Math.cos(a) * 6 + Math.random() * 3 - 1.5, Math.random() * 2, -Math.sin(a) * 6 + Math.random() * 3 - 1.5, CHARS[p.char].puff, 0.8, 0.6); }
      else if (speed > 4 && Math.random() < dt * 20) this.puff(p.x - p.vx * 0.2, 0.1, p.z - p.vz * 0.2, 0, 1, 0, 0xffffff, 0.5, 0.5);
      // 낚싯대, 찌, 거대한 생선
      const f = p.fish; q.rod.visible = !!f || (p === me && !!sea.spotOf(p)); q.bob.visible = q.line.visible = !!f && f.st !== 'fight';
      if (q.bob.visible) {
        const dip = f.st === 'bite' ? -0.35 + Math.sin(t * 26) * 0.25 : Math.sin(t * 3) * 0.08; q.bob.position.set(f.x, dip, f.z); if (f.st === 'bite' && Math.random() < dt * 20) this.puff(f.x, 0.2, f.z, Math.random() * 4 - 2, 3, Math.random() * 4 - 2, 0xffffff, 0.4, 0.4);
        const tip = q.rod.localToWorld(V(0, 4, 0)), a = q.line.geometry.attributes.position; a.setXYZ(0, tip.x, tip.y, tip.z); a.setXYZ(1, f.x, dip + 0.3, f.z); a.needsUpdate = true;
      }
      if (f?.st === 'fight') {
        if (!q.fish || q.fish.userData.kind !== f.kind) { if (q.fish) q.g.remove(q.fish); q.fish = bigFish(f.kind); q.fish.userData.kind = f.kind; q.fish.userData.t = 0; q.g.add(q.fish); }
        const F = q.fish, k = Math.min(1, (F.userData.t += dt) / 0.45), hit = f.shake || 0; let ax = Math.cos(p.a), az = Math.sin(p.a), x, y, z, s = 1.5;
        if (p === me) { const d = this.cam.getWorldDirection(V()), h = V(d.x, 0, d.z).normalize(); ax = h.x; az = h.z; const c = this.cam.position.clone().addScaledVector(d, 8.5); x = c.x; y = c.y + 0.2; z = c.z; } else { x = p.x + ax * 5; y = 3.5; z = p.z + az * 5; } // 내 것은 눈앞에 크게
        F.position.set(x + (Math.random() - 0.5) * hit * 0.5, -3 + (y + 3) * k + Math.sin(k * 3.14) * 2 + Math.sin(t * 5) * 0.25, z + (Math.random() - 0.5) * hit * 0.5);
        F.rotation.set(0, -Math.atan2(az, ax) - Math.PI / 2 + Math.sin(t * 2.2) * 0.2, 0.35 + Math.sin(t * 7) * 0.12 + hit * 0.25); F.scale.setScalar(s * (1 - hit * 0.08)); F.userData.tail.rotation.y = Math.sin(t * 16) * 0.6;
      } else if (q.fish) { q.g.remove(q.fish); q.fish = null; }
    });
    // 함정
    let ring = 0;
    TRAPS.forEach((o, i) => {
      const g = this.traps[i], P = g.userData.P; g.visible = dist(o, me) < 190; if (!g.visible) return;
      if (g.userData.spin) g.userData.spin.rotation[o.id === 'whirl' ? 'z' : 'y'] = o.id === 'whirl' ? -t * 1.6 : -logAngle(t);
      if (g.userData.lid) { const c = sea.gone.clam || 0, open = t >= c ? 1 : t > c - 3 ? 0 : 0; g.userData.lid.rotation.z += ((open ? 1.1 : 0.05) - g.userData.lid.rotation.z) * Math.min(1, dt * (open ? 2 : 14)); }
      if (o.id === 'jelly' || o.id === 'current') g.children.forEach((m, k) => { if (m.isGroup) m.position.y = (o.id === 'jelly' ? 0 : 0.12) + Math.sin(t * 2 + k) * 0.12; });
      parts(o, t).forEach((q, k) => {
        const m = P[k]; m.position.x = q.x - o.x; m.position.z = q.z - o.z;
        if (o.id === 'mine') { m.visible = t >= (sea.gone['m' + k] || 0); m.position.y = Math.sin(t * 2 + k) * 0.15; }
        if (o.id === 'shark') m.rotation.y = -q.a;
        if (o.id === 'geyser') { m.visible = q.hot; m.scale.set(1, 0.3 + Math.sin(q.f * 3.14) * 0.9, 1); }
        if (o.id === 'storm') m.visible = q.hot;
        if (o.id === 'berg') m.rotation.z = Math.sin(t * 1.3 + k) * 0.06;
        if (o.id === 'tentacle') { const up = q.warn; m.position.y = -6 + 6.5 * Math.min(1, up * 2) - (q.hot ? q.f * 3 : 0); m.rotation.z = Math.sin(t * 6 + k) * 0.12 + (q.hot ? 1.2 * Math.sin(q.f * 3.14) : 0); m.visible = up > 0; }
        if (o.id === 'pirate') m.position.y = 2.6 + Math.sin(q.f * 3.14) * 2 - q.f * 2;
        if (o.id === 'volcano') { m.visible = q.warn > 0; m.position.y = 26 * (1 - q.warn); m.rotation.x = t * 4; }
        if (o.id === 'whale') { m.visible = q.hot; m.position.y = -6 + Math.sin(q.f * 3.14) * 9; m.rotation.z = q.f * 1.4 - 0.4; }
        if (o.id === 'eel') m.userData.d.material.opacity = q.hot ? 0.55 + Math.sin(t * 50) * 0.3 : 0.12 + q.warn * 0.2;
        if (q.warn > 0 && ring < this.rings.length && dist(o, me) < 90) { const c = this.rings[ring++]; c.visible = true; c.position.set(q.x, 0.05, q.z); c.scale.set(q.r, 1, q.r); c.userData.a.scale.setScalar(q.warn); }
      });
    });
    while (ring < this.rings.length) this.rings[ring++].visible = false;
    const M = new THREE.Matrix4(), E = new THREE.Euler(), Q = new THREE.Quaternion(), one = V(1, 1, 1), none = V(0, 0, 0);
    sea.ice.forEach((q, i) => { E.set(Math.sin(t + i) * 0.12, i, Math.cos(t * 0.8 + i) * 0.12); M.compose(V(q.x, 0.35 + Math.sin(t * 1.8 + i) * 0.12, q.z), Q.setFromEuler(E), t >= q.back ? one : none); this.ice.setMatrixAt(i, M); }); this.ice.instanceMatrix.needsUpdate = true;
    // 날아가는 것
    const live = new Set(); for (const s of sea.shots) { live.add(s.n); let m = this.shots.get(s.n); if (!m) { m = s.i ? new THREE.Sprite(this.sprites[s.i]) : box(1, 1, 1, 0xd9f6ff, 0, 0, 0); m.scale.setScalar(s.i === 5 ? 3 : s.i ? 2 : 1); this.scene.add(m); this.shots.set(s.n, m); } m.position.set(s.x, s.y, s.z); if (!s.i) m.rotation.set(s.t * 8, s.t * 6, 0); if (s.i === 9 || s.i === 1) this.puff(s.x, s.y, s.z, 0, 0.5, 0, s.i === 9 ? 0xffa040 : 0xffffff, 0.4, 0.35); }
    for (const [n, m] of this.shots) if (!live.has(n)) { this.scene.remove(m); this.shots.delete(n); }
    this.parts.forEach((p, i) => { if (p.life <= 0) return; p.life -= dt; p.vy -= 9 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; const k = Math.max(0, p.life / p.max), s = p.size * (1.5 - k * 0.7) * Math.min(1, k * 3); M.makeScale(s, s, s); M.setPosition(p.x, p.y, p.z); this.pm.setMatrixAt(i, M); }); this.pm.instanceMatrix.needsUpdate = true;
    this.camera(me, dt);
    this.r.render(this.scene, this.cam);
  }
  camera(me, dt) {
    const tall = innerWidth < innerHeight, D = tall ? 11 : 9, ca = Math.cos(me.a), sa = Math.sin(me.a), cp = Math.cos(me.p), sp = Math.sin(me.p), side = tall ? 0 : 1.6; // 조금 오른쪽 어깨너머로
    const f = V(ca * cp, sp, sa * cp), base = V(me.x - sa * side, me.y + 3.8, me.z + ca * side); this.cam.position.copy(base).addScaledVector(f, -D); this.cam.position.y = Math.max(0.8, this.cam.position.y);
    if (this.shake > 0) { this.shake -= dt; this.cam.position.x += (Math.random() - 0.5) * this.shake; this.cam.position.y += (Math.random() - 0.5) * this.shake; }
    this.cam.lookAt(this.cam.position.clone().add(f)); this.sun.position.set(me.x - 24, 50, me.z + 18); this.sun.target.position.set(me.x, 0, me.z);
  }
}
