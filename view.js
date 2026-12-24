// three.js 화면: 강, 절벽, 장애물, 튜브, 캐릭터, 방귀 구름
import * as THREE from 'three';
import { course, obstacleAt } from './course.js';

export const CHARS = {
  bear: { name: '곰', skin: 0xb9783f, shirt: 0xe5484d, puff: 0x9bdc4a, css: '#e5484d', emoji: '🐻' },
  cat: { name: '고양이', skin: 0xffb84d, shirt: 0x3f7bea, puff: 0xffd84a, css: '#3f7bea', emoji: '🐱' },
  bunny: { name: '토끼', skin: 0xf6f1f4, shirt: 0xa35be0, puff: 0xff9ad5, css: '#a35be0', emoji: '🐰' },
  frog: { name: '개구리', skin: 0x5fc24a, shirt: 0xff8a1f, puff: 0x6fe3c1, css: '#ff8a1f', emoji: '🐸' },
};

export const lam = (color, opt) => new THREE.MeshLambertMaterial({ color, ...opt });
export const mesh = (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; return m; };
export const box = (w, h, d, c, x, y, z) => mesh(new THREE.BoxGeometry(w, h, d), lam(c), x, y, z);

function canvasTex(size, draw, rx = 1, ry = 1) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

// 물: 하얀 물결 무늬 (가장자리에서 이어지도록 아홉 번 겹쳐 그림)
const waterTex = () => canvasTex(512, (g, n) => {
  g.fillStyle = '#12b4f0'; g.fillRect(0, 0, n, n);
  g.lineCap = 'round';
  for (let i = 0; i < 34; i++) {
    const x = rnd() * n, y = rnd() * n, a = rnd() * 6.3, l = 30 + rnd() * 60, b = rnd() * 50 - 25;
    g.strokeStyle = rnd() < 0.5 ? 'rgba(255,255,255,.55)' : 'rgba(150,232,255,.55)'; g.lineWidth = 2 + rnd() * 4;
    for (const ox of [-n, 0, n]) for (const oy of [-n, 0, n]) {
      g.beginPath(); g.moveTo(x + ox, y + oy);
      g.quadraticCurveTo(x + ox + Math.cos(a) * l / 2 - Math.sin(a) * b, y + oy + Math.sin(a) * l / 2 + Math.cos(a) * b, x + ox + Math.cos(a) * l, y + oy + Math.sin(a) * l); g.stroke();
    }
  }
});
// 벽: 블록 장난감 같은 올록볼록 무늬
const studTex = () => canvasTex(128, (g, n) => {
  g.fillStyle = '#fff'; g.fillRect(0, 0, n, n);
  g.strokeStyle = 'rgba(0,0,0,.16)'; g.lineWidth = 3; g.strokeRect(0, 0, n, n);
  for (const x of [32, 96]) for (const y of [32, 96]) {
    g.fillStyle = 'rgba(0,0,0,.18)'; g.beginPath(); g.arc(x + 2, y + 4, 15, 0, 7); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, 14, 0, 7); g.fill();
  }
});

// 중심선을 따라 단면(profile: [d, y] 목록)을 밀어 만든 띠
function strip(from, to, profile, mat, uScale = 0.1) {
  const pos = [], uv = [], idx = [], m = profile(from).length;
  for (let i = from; i <= to; i++) {
    const pr = profile(i); let v = 0;
    pr.forEach(([d, y], j) => {
      const a = course.h[i];
      pos.push(course.x[i] - Math.sin(a) * d, course.y[i] + y, course.z[i] + Math.cos(a) * d);
      if (j) v += Math.hypot(d - pr[j - 1][0], y - pr[j - 1][1]);
      uv.push(i * uScale, v * uScale);
      if (i > from && j) { const a1 = (i - from) * m + j, b1 = a1 - m; idx.push(b1 - 1, b1, a1 - 1, b1, a1, a1 - 1); }
    });
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  const o = new THREE.Mesh(g, mat); o.receiveShadow = true;
  return o;
}
// 조건이 참인 연속 구간들
function runs(test) {
  const out = []; let a = -1;
  for (let i = 0; i <= course.n; i++) {
    const ok = i < course.n && test(i);
    if (ok && a < 0) a = i;
    if (!ok && a >= 0) { if (i - 1 > a) out.push([a, Math.min(course.n - 1, i)]); a = -1; }
  }
  return out;
}

export function character(id) {
  const c = CHARS[id], g = new THREE.Group(), skin = c.skin, dark = 0x222222;
  // 얼굴이 +x(튜브 안쪽)를 보고, 엉덩이가 -x
  g.add(box(0.7, 0.85, 0.95, c.shirt, 0, 0.75, 0));
  const head = new THREE.Group(); head.position.set(0.08, 1.65, 0); g.add(head);
  head.add(box(0.95, 0.9, 1.05, skin, 0, 0, 0));
  for (const z of [-0.23, 0.23]) head.add(box(0.05, 0.2, 0.13, dark, 0.49, 0.08, z));
  head.add(box(0.12, 0.2, 0.36, 0xffffff, 0.48, -0.2, 0), box(0.05, 0.09, 0.14, dark, 0.56, -0.14, 0));
  if (id === 'bear') for (const z of [-0.42, 0.42]) head.add(mesh(new THREE.SphereGeometry(0.24, 10, 8), lam(skin), 0, 0.5, z));
  if (id === 'cat') for (const z of [-0.33, 0.33]) head.add(mesh(new THREE.ConeGeometry(0.22, 0.45, 4), lam(skin), 0, 0.62, z));
  if (id === 'bunny') for (const z of [-0.25, 0.25]) head.add(box(0.16, 0.9, 0.24, skin, 0, 0.85, z), box(0.05, 0.6, 0.12, 0xff9ab8, 0.08, 0.85, z));
  if (id === 'frog') for (const z of [-0.3, 0.3]) head.add(mesh(new THREE.SphereGeometry(0.23, 10, 8), lam(0xffffff), 0.12, 0.52, z), mesh(new THREE.SphereGeometry(0.11, 8, 6), lam(dark), 0.31, 0.55, z));
  for (const z of [-0.6, 0.6]) { const a = box(0.95, 0.28, 0.28, skin, 0.55, 0.85, z); a.rotation.z = -0.15; g.add(a); }
  const legs = [-0.25, 0.25].map((z) => { const l = new THREE.Group(); l.position.set(-0.15, 0.35, z); const m = box(0.95, 0.34, 0.36, 0x33507a, -0.45, 0, 0); l.add(m); g.add(l); return l; });
  const butt = mesh(new THREE.SphereGeometry(0.42, 12, 10), lam(0x33507a), -0.38, 0.5, 0); g.add(butt);
  g.userData = { legs, butt, head };
  return g;
}

function makeRaft(tube) {
  const g = new THREE.Group();
  const base = mesh(new THREE.TorusGeometry(1.5, 0.72, 14, 36), lam(tube.base), 0, 0.45, 0); base.rotation.x = Math.PI / 2; g.add(base);
  const ice = mesh(new THREE.TorusGeometry(1.5, 0.66, 14, 36), lam(tube.top), 0, 0.62, 0); ice.rotation.x = Math.PI / 2; g.add(ice);
  const cols = tube.dots;
  for (let i = 0; i < 34; i++) {
    const a = rnd() * 6.28, r = 1.15 + rnd() * 0.7, s = box(0.3, 0.1, 0.1, cols[i % cols.length], Math.cos(a) * r, 0.62 + Math.sqrt(Math.max(0, 0.44 - (r - 1.5) ** 2)), Math.sin(a) * r);
    s.rotation.y = rnd() * 6; s.castShadow = false; g.add(s);
  }
  return g;
}

function spikes(r, n) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.SphereGeometry(r, 18, 14), lam(0xd92b3a)));
  const geo = new THREE.ConeGeometry(0.28, 0.85, 7), mat = lam(0xe9edf5), up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < n; i++) {
    const y = 1 - (2 * (i + 0.5)) / n, q = Math.sqrt(1 - y * y), a = i * 2.4;
    const dir = new THREE.Vector3(Math.cos(a) * q, y, Math.sin(a) * q);
    const m = mesh(geo, mat); m.position.copy(dir).multiplyScalar(r + 0.25); m.quaternion.setFromUnitVectors(up, dir); g.add(m);
  }
  return g;
}

export class View {
  constructor(canvas) {
    this.r = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.r.setPixelRatio(Math.min(devicePixelRatio, 1.75));
    this.r.shadowMap.enabled = true; this.r.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x8fdcff); this.scene.fog = new THREE.Fog(0x8fdcff, 70, 190);
    this.cam = new THREE.PerspectiveCamera(55, 1, 0.1, 260);
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0x9fc6d8, 2.1));
    this.sun = new THREE.DirectionalLight(0xfff2d6, 2.2);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(1536, 1536);
    Object.assign(this.sun.shadow.camera, { left: -34, right: 34, top: 34, bottom: -34, near: 1, far: 120 }); this.sun.shadow.bias = -0.0008; this.sun.shadow.normalBias = 0.05;
    this.scene.add(this.sun, this.sun.target);
    this.world(); this.obstacles(); this.puffs();
    this.boat = new THREE.Group(); this.scene.add(this.boat);
    this.people = []; this.camH = 0; this.fresh = true; this.shake = 0;
    this.arrow = this.makeArrow(); this.scene.add(this.arrow);
    addEventListener('resize', () => this.resize()); this.resize();
  }
  resize() {
    this.r.setSize(innerWidth, innerHeight, false);
    this.cam.aspect = innerWidth / innerHeight;
    this.cam.fov = innerWidth < innerHeight ? 72 : 55;
    this.cam.updateProjectionMatrix();
  }

  world() {
    const c = course, S = this.scene, side = THREE.DoubleSide, stud = studTex(), M = (color) => lam(color, { map: stud, side });
    this.water = waterTex();
    const waterMat = new THREE.MeshLambertMaterial({ map: this.water, side });
    const cliff = M(0xc9793b), grass = M(0x57b947), rim = M(0xe8632c), rock = M(0xa9562c), ramp = M(0xffc93c);
    for (const [a, b] of runs((i) => !c.gap[i])) {
      const end = Math.min(b, c.n - 1), last = c.gap[end] ? end - 1 : end;
      S.add(strip(a, last, (i) => [[-c.hw[i], 0], [0, 0], [c.hw[i], 0]], waterMat, 0.07));
      // 강 밑의 절벽
      S.add(strip(a, last, (i) => [[-c.hw[i], 0], [-c.hw[i] - 0.4, -30]], rock, 0.25), strip(a, last, (i) => [[c.hw[i], 0], [c.hw[i] + 0.4, -30]], rock, 0.25));
      for (const e of [a, last]) {
        const p = c.at(e, 0), m = new THREE.Mesh(new THREE.PlaneGeometry(c.hw[e] * 2, 30), rock); m.position.set(p.x, c.y[e] - 15.02, p.z); m.rotation.y = Math.PI / 2 - p.h; S.add(m);
      }
    }
    for (const [wall, sg] of [[c.wl, -1], [c.wr, 1]]) {
      for (const [a, b] of runs((i) => wall[i] && !c.gap[i])) {
        const w = (i) => c.hw[i], H = (i) => 2.6 + Math.sin(i * 0.13 + sg) * 1.1;
        S.add(strip(a, b, (i) => [[sg * w(i), -0.3], [sg * w(i), 0.9], [sg * (w(i) + 0.5), 1]], rim, 0.25));
        S.add(strip(a, b, (i) => [[sg * (w(i) + 0.5), 1], [sg * (w(i) + 0.7), H(i)]], cliff, 0.25));
        S.add(strip(a, b, (i) => [[sg * (w(i) + 0.4), H(i)], [sg * (w(i) + 0.4), H(i) + 0.7], [sg * (w(i) + 5.5), H(i) + 0.9], [sg * (w(i) + 6), -30]], grass, 0.2));
      }
      // 낭떠러지 쪽은 얇은 테두리만
      for (const [a, b] of runs((i) => !wall[i] && !c.gap[i])) S.add(strip(a, b, (i) => [[sg * (c.hw[i] - 0.25), 0.02], [sg * (c.hw[i] - 0.2), 0.3], [sg * (c.hw[i] + 0.15), 0.3], [sg * (c.hw[i] + 0.2), -1]], rim, 0.25));
    }
    for (const [a, b] of runs((i) => c.ramp[i] && !c.gap[i])) S.add(strip(a, c.gap[b] ? b - 1 : b, (i) => [[-c.hw[i] + 0.3, 0.05], [c.hw[i] - 0.3, 0.05]], ramp, 0.25));
    // 부스터 바닥 화살표
    const chev = canvasTex(128, (g, n) => { g.fillStyle = '#ff5fa8'; g.fillRect(0, 0, n, n); g.strokeStyle = '#fff'; g.lineWidth = 20; g.beginPath(); g.moveTo(34, 14); g.lineTo(88, 64); g.lineTo(34, 114); g.stroke(); });
    this.chev = chev;
    for (const [a, b] of runs((i) => c.boost[i])) S.add(strip(a, b, (i) => [[-c.hw[i] + 0.4, 0.06], [c.hw[i] - 0.4, 0.06]], new THREE.MeshLambertMaterial({ map: chev, side }), 0.3));

    // 나무, 구름
    const palm = () => {
      const g = new THREE.Group(); let x = 0;
      for (let i = 0; i < 5; i++) { x += i * 0.09; g.add(box(0.5, 1.1, 0.5, 0x9a6234, x, 0.5 + i, 0)); }
      for (let i = 0; i < 6; i++) { const l = box(2.6, 0.16, 0.8, i % 2 ? 0x3fae3f : 0x54c552, 0, 0, 0), h = new THREE.Group(); l.position.x = 1.2; l.rotation.z = -0.35; h.position.set(x, 5.2, 0); h.rotation.y = (i / 6) * 6.28; h.add(l); g.add(h); }
      return g;
    };
    for (let i = 6; i < c.n - 6; i += 9) {
      const sg = rnd() < 0.5 ? -1 : 1, wall = sg < 0 ? c.wl : c.wr;
      if (!wall[i] || !wall[i - 3] || !wall[i + 3] || c.gap[i] || c.stages.some((q) => Math.abs(q.s - i) < 14) || rnd() < 0.3) continue; // 표지판은 가리지 않게
      const p = c.at(i, sg * (c.hw[i] + 2.8)), t = palm(); t.position.set(p.x, c.y[i] + 2.6 + Math.sin(i * 0.13 + sg) * 1.1 + 0.6, p.z); t.rotation.y = rnd() * 6; t.scale.setScalar(0.75 + rnd() * 0.45); S.add(t);
    }
    const cm = lam(0xffffff, { fog: true }), cg = new THREE.IcosahedronGeometry(1, 1);
    const clouds = new THREE.InstancedMesh(cg, cm, 260), M4 = new THREE.Matrix4();
    for (let i = 0; i < 260; i++) {
      const k = Math.floor(rnd() * (c.n - 1)), p = c.at(k, (rnd() * 2 - 1) * 70), r = 3 + rnd() * 6;
      M4.makeScale(r * 1.6, r * 0.7, r); M4.setPosition(p.x, c.y[k] - 24 + rnd() * 5, p.z); clouds.setMatrixAt(i, M4);
    }
    clouds.frustumCulled = false; S.add(clouds);

    // 체크포인트와 결승 아치
    c.stages.forEach((st, i) => { if (i) this.arch(st.s, 0x3f7bea, `${i + 1}. ${st.name}`); });
    this.arch(c.finish, 0xe5484d, '🏁 결승!');
  }
  arch(s, color, text) {
    const p = course.at(s), w = p.hw, g = new THREE.Group();
    for (const z of [-w, w]) g.add(mesh(new THREE.CylinderGeometry(0.45, 0.45, 7, 10), lam(color), 0, 3.2, z));
    const c = document.createElement('canvas'); c.width = 1024; c.height = 160; const x = c.getContext('2d');
    x.fillStyle = '#' + color.toString(16).padStart(6, '0'); x.fillRect(0, 0, 1024, 160); x.fillStyle = '#fff'; x.font = '100px Jua, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    x.fillText(text, 512, 84);
    const b = new THREE.Mesh(new THREE.PlaneGeometry(w * 2 + 0.8, (w * 2 + 0.8) * 0.156), new THREE.MeshBasicMaterial({ map: t, side: THREE.DoubleSide })); b.position.y = 7; b.rotation.y = -Math.PI / 2; b.castShadow = true;
    g.add(b); g.position.set(p.x, p.y, p.z); g.rotation.y = -p.h; this.scene.add(g); (this.signs ||= []).push({ s, b });
  }

  obstacles() {
    this.obs = course.obstacles.map((o) => {
      let g = new THREE.Group();
      if (o.type === 'post' || o.type === 'slider') {
        const col = o.type === 'post' ? 0xffc21a : 0xa35be0;
        g.add(mesh(new THREE.CylinderGeometry(o.r, o.r * 1.1, 6, 16), lam(col), 0, 2, 0), mesh(new THREE.CylinderGeometry(o.r * 1.15, o.r * 1.15, 0.5, 16), lam(0xffffff), 0, 5, 0), mesh(new THREE.CylinderGeometry(o.r * 1.12, o.r * 1.12, 0.5, 16), lam(0xffffff), 0, 1.6, 0));
      } else if (o.type === 'spike') g = spikes(o.r, 26);
      else if (o.type === 'ball') g = spikes(o.r, 34);
      else if (o.type === 'rotor') {
        g.add(mesh(new THREE.CylinderGeometry(o.r, o.r, 3.4, 16), lam(0x3f7bea), 0, 0.8, 0));
        const arm = new THREE.Group();
        for (let i = -5; i < 5; i++) arm.add(box(1, 0.95, 0.95, i % 2 ? 0xffffff : 0xe5484d, i + 0.5, 1, 0));
        g.add(arm); g.userData.arm = arm;
      }
      this.scene.add(g); return g;
    });
    this.potatoes = course.potatoes.map((p) => {
      const g = new THREE.Group(), body = mesh(new THREE.SphereGeometry(0.75, 14, 10), lam(0xb0427a)); body.scale.set(1.6, 0.85, 0.85); body.rotation.z = 0.4; g.add(body);
      const cut = mesh(new THREE.SphereGeometry(0.5, 12, 8), lam(0xffd84a)); cut.position.set(0.85, 0.38, 0); g.add(cut);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.12, 8, 28), new THREE.MeshBasicMaterial({ color: 0xfff27a })); ring.rotation.x = Math.PI / 2; ring.position.y = -1; g.add(ring);
      g.position.set(p.x, p.y + 1.3, p.z); this.scene.add(g); return g;
    });
  }

  puffs() {
    this.N = 170; this.pi = 0; this.parts = Array.from({ length: this.N }, () => ({ life: 0 }));
    this.pm = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.5, 1), new THREE.MeshLambertMaterial({ transparent: true, opacity: 0.72 }), this.N);
    this.pm.frustumCulled = false; this.scene.add(this.pm);
    const c = new THREE.Color(1, 1, 1), z = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < this.N; i++) { this.pm.setColorAt(i, c); this.pm.setMatrixAt(i, z); }
  }
  puff(x, y, z, vx, vy, vz, color, size, life) {
    const i = (this.pi = (this.pi + 1) % this.N);
    this.parts[i] = { x, y, z, vx, vy, vz, size, life, max: life };
    this.pm.setColorAt(i, new THREE.Color(color)); this.pm.instanceColor.needsUpdate = true;
  }
  burst(x, y, z, color, n = 16) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, v = 3 + Math.random() * 4; this.puff(x, y + 0.4, z, Math.cos(a) * v, 2 + Math.random() * 4, Math.sin(a) * v, color, 0.5 + Math.random() * 0.5, 0.5 + Math.random() * 0.4); } }

  makeArrow() {
    const s = new THREE.Shape(); s.moveTo(0, -0.28); s.lineTo(1.6, -0.28); s.lineTo(1.6, -0.75); s.lineTo(2.7, 0); s.lineTo(1.6, 0.75); s.lineTo(1.6, 0.28); s.lineTo(0, 0.28);
    const m = new THREE.Mesh(new THREE.ShapeGeometry(s), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; const g = new THREE.Group(); g.add(m); return g;
  }

  setTube(tube) {
    if (this.tube === tube) return;
    if (this.raft) this.boat.remove(this.raft);
    this.tube = tube; this.raft = makeRaft(tube); this.boat.add(this.raft);
  }

  setPeople(ids) {
    this.people.forEach((p) => this.boat.remove(p));
    this.ids = ids; this.people = ids.map((id) => { const p = character(id); this.boat.add(p); return p; });
    this.fresh = true;
  }

  draw(sim, me, dt) {
    const t = sim.t, bob = sim.air || sim.mode === 'fall' ? 0 : Math.sin(t * 2.6) * 0.09;
    const b = this.boat; b.position.set(sim.x, sim.y + bob, sim.z); b.rotation.set(0, -sim.th, 0);
    b.visible = !(sim.inv > 0 && sim.mode === 'run' && Math.floor(sim.inv * 9) % 2);
    sim.players.forEach((p, i) => {
      const g = this.people[i]; if (!g) return;
      const a = p.phi; g.position.set(Math.cos(a) * 2.45, -0.15, Math.sin(a) * 2.45); g.rotation.set(0, Math.PI - a, 0);
      const u = g.userData, k = p.fart ? 1 : 0;
      u.legs.forEach((l, j) => (l.rotation.z = Math.sin(t * (k ? 30 : 9) + j * 3.1) * (k ? 0.3 : 0.18)));
      u.butt.scale.setScalar(1 + k * (0.25 + Math.sin(t * 45) * 0.12)); u.head.rotation.z = k * 0.2;
      if (p.fart && dt) {
        const w = sim.th + a, cs = Math.cos(w), sn = Math.sin(w), R = 3.2;
        for (let n = 0; n < (sim.turbo > 0 ? 2 : 1); n++) this.puff(sim.x + cs * R, sim.y + 0.55, sim.z + sn * R, sim.vx * 0.3 + cs * (5 + Math.random() * 4) + (Math.random() - 0.5) * 3, Math.random() * 1.8, sim.vz * 0.3 + sn * (5 + Math.random() * 4) + (Math.random() - 0.5) * 3, sim.turbo > 0 ? [0xffd84a, 0xff8a1f, 0xff5fa8][(Math.random() * 3) | 0] : CHARS[this.ids[i]].puff, 0.7 + Math.random() * 0.6, 0.55 + Math.random() * 0.35);
      }
    });
    const mine = sim.players[me], aw = sim.th + mine.phi + Math.PI;
    this.arrow.visible = sim.mode === 'run' || sim.mode === 'count';
    this.arrow.position.set(sim.x + Math.cos(aw) * 3, sim.y + 0.25, sim.z + Math.sin(aw) * 3); this.arrow.rotation.y = -aw; this.arrow.scale.setScalar(mine.fart ? 1.25 : 0.9);

    course.obstacles.forEach((o, i) => {
      const g = this.obs[i], p = obstacleAt(o, t); g.visible = Math.abs(p.s - sim.s) < 130; if (!g.visible) return;
      g.position.set(p.x, p.y + (o.type === 'ball' ? o.r * 0.75 : o.type === 'spike' ? 0.4 : 0), p.z);
      if (o.type === 'rotor') g.userData.arm.rotation.y = -t * o.w;
      if (o.type === 'ball') { g.rotation.set(0, -p.h, 0); g.rotateZ((t * o.speed) / o.r); }
    });
    this.potatoes.forEach((g, i) => { g.visible = !sim.taken[i]; g.rotation.y = t * 1.6; });
    for (const q of this.signs) q.b.visible = sim.s < q.s - 3; // 지나갈 때 화면을 가리지 않게
    this.water.offset.x = -t * 0.05; this.chev.offset.x = -t * 1.2;

    const M4 = new THREE.Matrix4();
    this.parts.forEach((p, i) => {
      if (p.life <= 0) return;
      p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vx *= 1 - 2 * dt; p.vz *= 1 - 2 * dt;
      const k = Math.max(0, p.life / p.max), s = p.size * (1.6 - k * 0.9) * Math.min(1, k * 3);
      M4.makeScale(s, s, s); M4.setPosition(p.x, p.y, p.z); this.pm.setMatrixAt(i, M4);
    });
    this.pm.instanceMatrix.needsUpdate = true;

    // 카메라: 강이 흐르는 방향 뒤쪽에서 따라간다
    const ahead = course.at(Math.min(course.n - 3, sim.s + 9)).h;
    const tall = innerWidth < innerHeight, dist = tall ? 15 : 12.5, up = tall ? 12 : 9;
    if (this.fresh) this.camH = ahead; else this.camH += Math.atan2(Math.sin(ahead - this.camH), Math.cos(ahead - this.camH)) * Math.min(1, dt * 2.5);
    const cs = Math.cos(this.camH), sn = Math.sin(this.camH), fy = sim.mode === 'fall' ? this.look.y : sim.y;
    const want = new THREE.Vector3(sim.x - cs * dist, fy + up, sim.z - sn * dist), look = new THREE.Vector3(sim.x + cs * 5, fy + 0.5, sim.z + sn * 5);
    if (sim.mode === 'fall') { want.copy(this.cam.position); look.set(sim.x, sim.y, sim.z); }
    if (this.fresh || !this.look) { this.cam.position.copy(want); this.look = look.clone(); this.fresh = false; }
    const f = 1 - Math.exp(-dt * 7); this.cam.position.lerp(want, f); if (sim.mode !== 'fall') this.look.lerp(look, f);
    this.cam.lookAt(sim.mode === 'fall' ? look : this.look);
    if (this.shake > 0) { this.shake -= dt; this.cam.position.x += (Math.random() - 0.5) * this.shake; this.cam.position.y += (Math.random() - 0.5) * this.shake; }
    this.sun.position.set(sim.x - 22, fy + 48, sim.z + 16); this.sun.target.position.set(sim.x, fy, sim.z);
    this.r.render(this.scene, this.cam);
  }
}
