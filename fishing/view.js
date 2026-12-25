// 낚시터 화면 (three.js). 산으로 둘러싸인 호수와 나무 부두
import * as THREE from 'three';
import { character, mesh, box, brick, lam } from '../view.js';
import { V, label, wave } from '../sea/view.js';
import { FISH, SHORE, SIDE, PIER } from './fishing.js';

const GROUND = 1, FEET = 0.65; // 땅 높이, 선 캐릭터의 발까지
const cyl = (a, b, h, c, x, y, z, n = 8) => mesh(new THREE.CylinderGeometry(a, b, h, n), lam(c), x, y, z), ball = (r, c, x, y, z) => mesh(new THREE.SphereGeometry(r, 12, 8), lam(c), x, y, z);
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
function tree(x, z, s) { const g = new THREE.Group(); g.add(cyl(0.4, 0.5, 2, 0x7a4d2b, 0, 1, 0)); for (let i = 0; i < 4; i++) g.add(box(3.6 - i * 0.85, 1.2, 3.6 - i * 0.85, i % 2 ? 0x2f8f4e : 0x26793f, 0, 2.3 + i * 1.15, 0)); g.position.set(x, 0.9, z); g.scale.setScalar(s); return g; }
function mountain(x, z, s) { const g = new THREE.Group(); for (let i = 0; i < 6; i++) g.add(box(30 - i * 5, 6, 30 - i * 5, i > 3 ? 0xf4f8ff : i % 2 ? 0x6f8f7a : 0x5f7f6c, 0, 2 + i * 6, 0)); g.traverse((m) => (m.castShadow = false)); g.position.set(x, 0, z); g.rotation.y = x; g.scale.setScalar(s); return g; }

export class View {
  constructor(canvas) {
    this.r = new THREE.WebGLRenderer({ canvas, antialias: true }); this.r.setPixelRatio(Math.min(devicePixelRatio, 1.75)); this.r.shadowMap.enabled = true; this.r.shadowMap.type = THREE.PCFSoftShadowMap;
    const S = (this.scene = new THREE.Scene()); S.background = new THREE.Color(0xffe0bd); S.fog = new THREE.Fog(0xffe0bd, 70, 230); this.cam = new THREE.PerspectiveCamera(60, 1, 0.1, 320);
    S.add(new THREE.HemisphereLight(0xfff4e6, 0x7fa890, 2)); const sun = new THREE.DirectionalLight(0xffdcae, 2.4); sun.position.set(30, 38, -26); sun.target.position.set(10, 0, 0); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -40, right: 40, top: 40, bottom: -40, near: 1, far: 130 }); sun.shadow.normalBias = 0.05; S.add(sun, sun.target);
    const water = new THREE.Mesh(new THREE.CircleGeometry(420, 64), new THREE.MeshLambertMaterial({ map: wave, color: 0xa9e6cf })); water.rotation.x = -Math.PI / 2; water.receiveShadow = true; S.add(water);
    // 풀밭과 나무, 오두막
    S.add(box(SHORE + 60, 2, SIDE * 2 + 60, 0x63b553, -(SHORE + 60) / 2, 0, 0), box(1.6, 1.6, SIDE * 2 + 60, 0xe8d29a, 0.6, 0, 0));
    for (let i = 0; i < 26; i++) { const row = i % 2, z = (i - 12.5) * 3.6; S.add(tree(-SHORE - 3 - row * 5, z, 1 + ((i * 7) % 5) * 0.14)); } for (const s of [-1, 1]) for (let i = 0; i < 4; i++) S.add(tree(-3 - i * 4, s * (SIDE + 3 + (i % 2) * 3), 1.1));
    const hut = new THREE.Group(); hut.add(brick(6, 4, 6, 0xb87538, 0, 2, 0), box(1.8, 2.8, 0.2, 0x5a3520, 0, 1.4, 3.1)); for (let i = 0; i < 4; i++) hut.add(box(7.4 - i * 1.9, 0.8, 7, 0xd6455a, 0, 4.3 + i * 0.8, 0)); hut.position.set(-9.5, GROUND, -21); hut.rotation.y = 0.5; S.add(hut);
    const sign = label('🎣 낚시터', '#1f7a50', 384); sign.position.set(-1.5, 6, 0); S.add(sign);
    // 부두
    const plank = (x, z, w, d, i) => S.add(box(w, 0.3, d, i % 2 ? 0xb87f4a : 0xc98f58, x, GROUND - 0.15, z)); for (let i = 0; i < 18; i++) plank(i + 0.5, 0, 0.94, PIER.w * 2, i); for (let i = 0; i < 9; i++) plank(PIER.x0 + i + 0.5, 0, 0.94, PIER.z * 2, i);
    for (const x of [3, 9, 15]) for (const s of [-1, 1]) S.add(cyl(0.25, 0.25, 3, 0x7a4d2b, x, 0.5, s * PIER.w)); for (const x of [PIER.x0 + 0.3, PIER.x1 - 0.3]) for (const z of [-PIER.z, -3, 3, PIER.z]) S.add(cyl(0.28, 0.28, 3.4, 0x7a4d2b, x, 0.6, z)); S.add(box(1, 0.9, 1, 0x3f8fd6, 20, GROUND + 0.45, 7.6), cyl(0.5, 0.4, 0.9, 0xe5484d, 20, GROUND + 0.45, -7.6, 12));
    for (const [x, z, s] of [[120, -50, 1.5], [150, 10, 2], [115, 62, 1.4], [55, 125, 1.6], [50, -125, 1.7], [-10, -140, 1.4], [-10, 140, 1.4], [-95, -60, 1.6], [-110, 10, 1.9], [-95, 70, 1.5]]) S.add(mountain(x, z, s));
    this.shadows = Array.from({ length: 9 }, (_, i) => { const m = new THREE.Mesh(new THREE.CircleGeometry(1, 20), new THREE.MeshBasicMaterial({ color: 0x0b4a5a, transparent: true, opacity: 0.35, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.scale.set(1.5 + (i % 3) * 0.5, 0.5 + (i % 3) * 0.15, 1); const g = new THREE.Group(); g.add(m); S.add(g); return g; }); // 물속의 생선 그림자
    // 낚싯대, 찌, 줄
    this.man = new THREE.Group(); this.rod = new THREE.Group(); this.rod.add(cyl(0.05, 0.09, 4, 0x8a5a33, 0, 2, 0, 6)); this.rod.position.set(0.8, 1.1, 0.74); this.rod.rotation.z = -0.9; S.add(this.man);
    this.bob = new THREE.Group(); this.bob.add(ball(0.3, 0xe5484d, 0, 0.1, 0), ball(0.24, 0xffffff, 0, 0.32, 0)); this.line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([V(0, 0, 0), V(0, 0, 0)]), new THREE.LineBasicMaterial({ color: 0x222222 })); this.line.frustumCulled = false; S.add(this.bob, this.line); this.fish = null; this.shake = 0;
    this.drops = Array.from({ length: 90 }, () => { const m = box(0.3, 0.3, 0.3, 0xffffff, 0, 0, 0); m.castShadow = false; m.visible = false; S.add(m); return { m, life: 0 }; }); this.di = 0;
    addEventListener('resize', () => this.resize()); this.resize();
  }
  resize() { this.r.setSize(innerWidth, innerHeight, false); this.cam.aspect = innerWidth / innerHeight; this.cam.fov = innerWidth < innerHeight ? 76 : 60; this.cam.updateProjectionMatrix(); }
  setMan(id, look) { this.man.clear(); this.body = character(id, look); this.man.add(this.body, this.rod); }
  burst(x, y, z, color, n = 14, v = 6) { for (let i = 0; i < n; i++) { const d = this.drops[(this.di = (this.di + 1) % this.drops.length)], a = Math.random() * 6.28, q = v * (0.4 + Math.random() * 0.6); Object.assign(d, { life: 0.5 + Math.random() * 0.4, vx: Math.cos(a) * q, vy: 2 + Math.random() * v, vz: Math.sin(a) * q }); d.m.position.set(x, y, z); d.m.material.color.setHex(color); } }
  draw(lake, dt) {
    const p = lake.me, t = lake.t, f = p.fish; wave.offset.set(t * 0.006, t * 0.004);
    this.man.position.set(p.x, GROUND + FEET, p.z); this.man.rotation.y = -p.a; this.body.userData.legs.forEach((l, i) => (l.rotation.z = Math.PI / 2 + (p.v > 0.5 ? Math.sin(t * 11 + i * Math.PI) * 0.6 : 0)));
    this.shadows.forEach((g, i) => { const a = t * (0.12 + i * 0.013) * (i % 2 ? 1 : -1) + i * 2.1, r = 13 + (i % 4) * 5; g.position.set(27 + Math.cos(a) * r, 0.05, Math.sin(a) * r); g.rotation.y = -a - Math.PI / 2; g.visible = g.position.x > 28 || Math.abs(g.position.z) > 11; });
    this.cam.position.set(0, 0, 0); const tall = innerWidth < innerHeight, D = tall ? 10 : 8, d = V(Math.cos(p.a) * Math.cos(p.p), Math.sin(p.p), Math.sin(p.a) * Math.cos(p.p)), side = 2.2; // 찌가 몸에 가리지 않게 오른쪽 어깨너머로
    this.cam.position.set(p.x - Math.sin(p.a) * side, GROUND + 3.9, p.z + Math.cos(p.a) * side).addScaledVector(d, -D); this.cam.position.y = Math.max(1.6, this.cam.position.y);
    if (this.shake > 0) { this.shake -= dt; this.cam.position.x += (Math.random() - 0.5) * this.shake; this.cam.position.y += (Math.random() - 0.5) * this.shake; } this.cam.lookAt(this.cam.position.clone().add(d));
    this.bob.visible = this.line.visible = !!f && f.st !== 'fight';
    if (this.bob.visible) {
      const bite = f.st === 'bite', dip = bite ? -0.35 + Math.sin(t * 26) * 0.25 : Math.sin(t * 3) * 0.08; this.bob.position.set(f.x, dip, f.z); if (bite && Math.random() < dt * 14) this.burst(f.x, 0.2, f.z, 0xffffff, 2, 2);
      this.man.updateMatrixWorld(true); const tip = this.rod.localToWorld(V(0, 4, 0)), a = this.line.geometry.attributes.position; a.setXYZ(0, tip.x, tip.y, tip.z); a.setXYZ(1, f.x, dip + 0.3, f.z); a.needsUpdate = true;
    }
    if (f?.st === 'fight') { // 거대한 생선은 눈앞에 크게
      if (!this.fish) { this.fish = bigFish(f.kind); this.fish.userData.t = 0; this.scene.add(this.fish); }
      const F = this.fish, k = Math.min(1, (F.userData.t += dt) / 0.45), hit = f.shake, c = this.cam.position.clone().addScaledVector(d, 8.5);
      F.position.set(c.x + (Math.random() - 0.5) * hit * 0.5, -3 + (c.y + 3.2) * k + Math.sin(k * 3.14) * 2 + Math.sin(t * 5) * 0.25, c.z + (Math.random() - 0.5) * hit * 0.5);
      F.rotation.set(0, -p.a - Math.PI / 2 + Math.sin(t * 2.2) * 0.2, 0.35 + Math.sin(t * 7) * 0.12 + hit * 0.25); F.scale.setScalar(1.5 * (1 - hit * 0.08)); F.userData.tail.rotation.y = Math.sin(t * 16) * 0.6;
    } else if (this.fish) { this.scene.remove(this.fish); this.fish = null; }
    for (const q of this.drops) { q.m.visible = (q.life -= dt) > 0; if (!q.m.visible) continue; q.vy -= 14 * dt; q.m.position.x += q.vx * dt; q.m.position.y += q.vy * dt; q.m.position.z += q.vz * dt; }
    this.r.render(this.scene, this.cam);
  }
}
