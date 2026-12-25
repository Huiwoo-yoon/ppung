// 알바생들이 네 군데 일터에서 물건을 가져다 가게로 나르는 작은 장면. 게임 화면과 따로 그린다.
import * as THREE from 'three';
import { CHARS, character, mesh, box, brick, lam } from './view.js';
import { PLACES } from './economy.js';

const SHOWN = 8; // 화면에 보이는 알바생 수 한계, 한 곳에 둘씩 (버는 돈은 전부 계산된다)
const H = 4.7;   // 칸 하나의 세로에 담는 높이
const FAR = 60;  // 일터끼리 떨어진 거리. 한 장면에 나란히 두고 카메라만 옮겨 가며 그린다

const potato = (s) => { const m = mesh(new THREE.SphereGeometry(s, 10, 8), lam(0xb0427a)); m.scale.set(1.6, 0.9, 0.9); return m; };
const fish = (s) => { const g = new THREE.Group(); g.add(box(s * 2.4, s * 1.3, s * 0.9, 0x4f8fd0, 0, 0, 0), box(s * 0.8, s * 1.7, s * 0.4, 0x2f6aa8, -s * 1.5, 0, 0), box(s * 0.3, s * 0.3, s, 0x111111, s * 0.8, s * 0.25, 0)); return g; };
const donut = (s) => { const g = new THREE.Group(), a = mesh(new THREE.TorusGeometry(s, s * 0.5, 8, 18), lam(0xe9b36c)), b = mesh(new THREE.TorusGeometry(s, s * 0.46, 8, 18), lam(0xff7fb6), 0, 0, s * 0.14); g.add(a, b); g.rotation.x = -Math.PI / 2; return g; };
const ice = (s) => brick(s * 1.9, s * 1.4, s * 1.9, 0xc9f0ff, 0, 0, 0, s);

// ---------- 고구마밭 ----------
// 심기 → 싹 → 물 주며 키우기 → 캐기 → 팔기. 보여 주기만 하는 것이라 버는 돈과는 상관없다
const GROW = 40; // 한 번 심어서 팔 때까지 걸리는 초 (빠른 손을 올리면 짧아진다)
const PLANTED = 0.09, RIPE = 0.72, DUG = 0.9; // 한 바퀴 중 심기, 키우기, 캐기가 끝나는 때
const clamp = (v) => Math.max(0, Math.min(1, v)), ease = (v) => { v = clamp(v); return v * v * (3 - 2 * v); };
function fuse(list) { // 여러 모양을 하나로 합쳐 가볍게 그린다
  const out = new THREE.BufferGeometry(), all = list.map((g) => (g.index ? g.toNonIndexed() : g));
  for (const k of ['position', 'normal']) out.setAttribute(k, new THREE.Float32BufferAttribute(all.flatMap((g) => [...g.attributes[k].array]), 3));
  return out;
}
const heart = new THREE.Shape(); heart.moveTo(0, 0); heart.bezierCurveTo(-0.16, 0.2, 0.05, 0.36, 0.24, 0.24); heart.quadraticCurveTo(0.42, 0.14, 0.52, 0); heart.quadraticCurveTo(0.42, -0.14, 0.24, -0.24); heart.bezierCurveTo(0.05, -0.36, -0.16, -0.2, 0, 0);
const tube = (a, b, r) => new THREE.TubeGeometry(new THREE.LineCurve3(a, b), 1, r, 5), V = (x, y, z) => new THREE.Vector3(x, y, z);
// 잎 한 층: 줄기 끝마다 하트 모양 고구마 잎
const leaves = (n, r, y, size, turn) => fuse(Array.from({ length: n }, (_, i) => {
  const a = turn + (i / n) * 6.283, x = Math.cos(a) * r, z = Math.sin(a) * r, leaf = new THREE.ShapeGeometry(heart, 5);
  leaf.rotateX(-Math.PI / 2); leaf.scale(size, 1, size); leaf.rotateZ(i % 2 ? 0.3 : 0.05); leaf.rotateY(-a); leaf.translate(x, y, z);
  return [tube(V(0, 0, 0), V(x, y, z), 0.022), leaf];
}).flat());
const TIERS = [leaves(3, 0.08, 0.28, 0.5, 0.4), leaves(5, 0.24, 0.42, 0.75, 1), leaves(7, 0.46, 0.3, 0.8, 0.2)];
const BLOOM = fuse([[0.2, 0.55, 0.12], [-0.22, 0.5, 0.2]].flatMap(([x, y, z]) => { const c = new THREE.ConeGeometry(0.12, 0.16, 7, 1, true); c.rotateX(Math.PI); c.translate(x, y, z); return [tube(V(0, 0.2, 0), V(x, y - 0.06, z), 0.018), c]; }));
const TUBERS = fuse([[0.1, 0.24, 0.5], [-0.2, 0.2, -0.6], [0.24, 0.12, 2.2]].map(([x, y, a], i) => { const s = new THREE.SphereGeometry(0.17 - i * 0.02, 9, 7); s.scale(1.7, 0.85, 0.85); s.rotateY(a); s.translate(x, y, i ? -0.16 : 0.2); return s; }));
const DRY = new THREE.Color(0x8a5a34), WET = new THREE.Color(0x4a2c17), YOUNG = new THREE.Color(0x9be05a), GREEN = new THREE.Color(0x2f9140), OLD = new THREE.Color(0xb9b13c);
function plant(col, row) {
  const g = new THREE.Group(), side = THREE.DoubleSide, soil = mesh(new THREE.SphereGeometry(0.42, 10, 7), lam(0x8a5a34)); soil.scale.set(1.05, 0.5, 1.1);
  const leaf = lam(0x3fae3f, { side }), top = new THREE.Group(), tiers = TIERS.map((q) => mesh(q, leaf)), bloom = mesh(BLOOM, lam(0xe3b3f2, { side })), tubers = mesh(TUBERS, lam(0xa63a6e));
  top.position.y = 0.16; top.rotation.y = col * 2 + row * 1.3; top.add(...tiers, bloom); g.add(soil, top, tubers); g.position.set((col - 1) * 0.92, 0.05, row - 2);
  return { g, col, row, soil, leaf, top, tiers, bloom, tubers, wet: 0 };
}

// PLACES와 같은 순서. from: 물건이 나오는 곳을 꾸민다
const LOOK = [
  { sky: 0xbfeaff, ground: 0x6cc65a, awning: 0xe5484d, load: potato, from(g) {
    g.add(box(2.9, 0.12, 4.3, 0x7a4d2a, 0, 0.03, -0.45));
    g.userData.plants = Array.from({ length: 12 }, (_, i) => plant(i % 3, Math.floor(i / 3))); g.add(...g.userData.plants.map((p) => p.g));
  } },
  { sky: 0xd6f3ff, ground: 0xf2dca0, awning: 0x1271bd, load: fish, rod: true, from(g) {
    g.add(box(7, 0.14, 30, 0x1b9be0, -3, 0.02, -5)); for (let i = 0; i < 4; i++) g.add(brick(2, 0.22, 0.85, i % 2 ? 0xb87538 : 0xc98a4b, 0.2, 0.2, -1.6 + i * 0.87, 0.8));
  } },
  { sky: 0xffe3ee, ground: 0xf3c9a0, awning: 0xff7fb6, load: donut, from(g) {
    g.add(brick(1.7, 2.6, 3.4, 0xb5533c, -0.6, 1.3, -0.4), box(0.1, 1, 2, 0xffa53c, 0.3, 1, -0.4), box(0.14, 0.12, 2.3, 0x4a2d22, 0.32, 1.6, -0.4), brick(0.7, 1.4, 0.7, 0x8f3f2d, -0.7, 3.2, -1));
  } },
  { sky: 0xcfe6fb, ground: 0xf4faff, awning: 0x3fb7c9, load: ice, from(g) {
    for (const [x, y, z, c] of [[-0.5, 0.6, -1.4, 0xb4e6fb], [-0.5, 0.6, 0.1, 0xd4f4ff], [-0.6, 1.8, -0.7, 0xc3edfd], [0.3, 0.45, 1.1, 0xd4f4ff]]) g.add(brick(1.5, y > 1 ? 1.1 : 1.2, 1.4, c, x, y, z, 0.7));
  } },
];
function sign(text) {
  const c = document.createElement('canvas'); c.width = 384; c.height = 72; const g = c.getContext('2d');
  g.fillStyle = 'rgba(23,50,77,.85)'; g.beginPath(); g.roundRect(0, 0, 384, 72, 20); g.fill(); g.fillStyle = '#fff'; g.font = '46px Jua, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 192, 39);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false })); s.scale.set(2.8, 0.525, 1); return s;
}

export class Farm {
  constructor(canvas) {
    this.canvas = canvas; this.t = 0; this.work = 0; this.speed = 1; this.men = []; this.odd = false; this.size = '';
    this.r = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.r.setPixelRatio(Math.min(devicePixelRatio, 1.5)); this.r.setScissorTest(true);
    const S = (this.scene = new THREE.Scene());
    this.cam = new THREE.PerspectiveCamera(25, 1, 0.1, 80);
    S.add(new THREE.HemisphereLight(0xffffff, 0xa9c58f, 2.2));
    const sun = new THREE.DirectionalLight(0xfff2d6, 2); sun.position.set(-4, 9, 7); S.add(sun);
    this.zones = LOOK.map((k, i) => {
      const g = new THREE.Group(), from = new THREE.Group(), stall = new THREE.Group(), name = sign(`${PLACES[i].icon} ${PLACES[i].name}`); g.position.x = i * FAR; S.add(g);
      g.add(box(40, 1, 30, k.ground, 0, -0.5, -6), from, stall, name); k.from(from);
      stall.add(brick(1.2, 1.1, 3, 0xc9793b, 0, 0.55, -0.6), brick(1.4, 0.15, 3.2, 0xe9b36c, 0, 1.15, -0.6));
      for (const z of [-2, 0.8]) stall.add(box(0.16, 2.6, 0.16, 0x9a6234, 0.4, 1.3, z));
      for (let j = 0; j < 5; j++) { const b = brick(1.8, 0.18, 0.7, j % 2 ? 0xffffff : k.awning, 0.1, 2.65, -2 + j * 0.7, 0.7); b.rotation.z = 0.2; stall.add(b); }
      for (let j = 0; j < 5; j++) { const p = k.load(0.22); p.position.set((j % 2) * 0.4 - 0.2, 1.42, -1.7 + j * 0.5); stall.add(p); }
      return { g, from, stall, name };
    });
    this.plants = this.zones[0].from.userData.plants;
  }

  // alba = [알바생, 시급, 빠른 손, 팁] 단계. 알바생은 네 일터에 차례로 들어간다
  set(alba) {
    this.speed = Math.min(3, 1 + 0.2 * alba[2]);
    const n = Math.min(SHOWN, alba[0]);
    while (this.men.length > n) { const m = this.men.pop(); this.zones[m.zone].g.remove(m.g); }
    while (this.men.length < n) {
      const i = this.men.length, zone = i % 4, row = Math.floor(i / 4), ids = Object.keys(CHARS), id = ids[(i + row) % 4], g = character(id), k = LOOK[zone];
      const load = k.load(0.34); load.position.set(1, 1.1, 0);
      const coin = mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.1, 16), lam(0xffc21a, { emissive: 0x7a5200 })); coin.rotation.x = Math.PI / 2; coin.position.set(0.9, 2.6, 0);
      const puff = mesh(new THREE.IcosahedronGeometry(0.4, 1), new THREE.MeshLambertMaterial({ color: CHARS[id].puff, transparent: true, opacity: 0.8 })); puff.position.set(-1, 0.5, 0);
      const rod = k.rod ? box(0.08, 2.6, 0.08, 0x6b4226, 1.5, 1.9, 0) : new THREE.Group(); rod.rotation.z = -0.8;
      if (!zone) { // 고구마밭 도구: 물뿌리개와 괭이
        const can = new THREE.Group(), spout = box(0.6, 0.1, 0.1, 0x2f80c9, 0.45, 0.02, 0); spout.rotation.z = 0.5; can.add(box(0.42, 0.42, 0.36, 0x3f9be5, 0, 0, 0), spout); can.position.set(1.05, 1.15, 0);
        const drops = Array.from({ length: 7 }, () => { const d = mesh(new THREE.SphereGeometry(0.05, 6, 5), lam(0x8fdcff, { emissive: 0x2a6f9a })); g.add(d); return d; });
        const hoe = new THREE.Group(); hoe.add(box(0.08, 1.7, 0.08, 0x8a5a33, 0, 0.2, 0), box(0.42, 0.08, 0.3, 0x9aa5b1, 0.2, -0.65, 0)); hoe.position.set(0.95, 0.95, 0); hoe.rotation.z = 0.35;
        load.scale.multiplyScalar(1.35); g.add(can, hoe); g.userData.farm = { can, drops, hoe };
      }
      g.add(load, coin, puff, rod); this.zones[zone].g.add(g);
      this.men.push({ g, load, coin, puff, rod, zone, z: 0.8 - row * 1.3, at: (i * 0.618) % 1 });
    }
  }

  // 고구마밭 알바생 한 명과 그 사람이 맡은 두 줄
  tend(m, row, alone, to) {
    const p = (this.work / GROW + 0.3 + row * 0.5) % 1, u = m.g.userData, { can, drops, hoe } = u.farm, fx = this.zones[0].from.position.x, stand = (c) => fx + (c - 1) * 0.92 + 1, beat = Math.sin(this.t * 7 * this.speed);
    let x, face = Math.PI, walk = false, dig = false, water = false, sell = 0;
    // 한 칸씩 옮겨 다니며 일한다. n번 들르고, 들를 때마다 앞쪽 move만큼은 걷는다
    const visit = (s, n, move) => { const v = Math.min(n - 1, Math.floor(s * n)), f = s * n - v, c = v % 3, old = v ? (v - 1) % 3 : 0; x = stand(old) + (stand(c) - stand(old)) * ease(f / move); walk = f < move && old !== c; if (walk) face = c > old ? 0 : Math.PI; return [c, f]; };
    let done = -1, part = 0; // 이미 캔 칸, 지금 칸을 캔 정도
    if (p < PLANTED) { visit(p / PLANTED, 3, 0.3); dig = !walk; }
    else if (p < RIPE) { const [c, f] = visit((p - PLANTED) / (RIPE - PLANTED), 9, 0.2); water = f > 0.28 && f < 0.68; if (water) for (const q of this.plants) if (q.col === c && (alone || q.row >> 1 === 1 - row)) q.wet = 1; }
    else if (p < DUG) { const [c, f] = visit((p - RIPE) / (DUG - RIPE), 3, 0.2); dig = !walk; done = c - 1; part = clamp((f - 0.55) / 0.3); }
    else { done = 2; sell = (p - DUG) / (1 - DUG); const go = sell < 0.45 ? ease(sell / 0.45) : sell < 0.6 ? 1 : 1 - ease((sell - 0.6) / 0.4), a = sell < 0.45 ? stand(2) : stand(0); x = a + (to - a) * go; walk = sell < 0.45 || sell > 0.6; face = sell < 0.6 ? 0 : Math.PI; }
    const step = Math.sin(this.t * 10);
    m.g.position.set(x, 0.62 + (walk ? Math.abs(step) * 0.1 : 0), row ? -2.5 : -0.5) /* 고구마 뒤에 서서 밭이 잘 보이게 */;
    m.g.rotation.set(0, face, dig ? -0.2 - Math.max(0, beat) * 0.35 : water ? -0.1 : 0);
    u.legs.forEach((l, j) => (l.rotation.z = Math.PI / 2 + (walk ? step * (j ? 0.6 : -0.6) : 0)));
    hoe.visible = dig; hoe.rotation.z = 0.35 - Math.min(0, beat) * 0.9; can.visible = p >= PLANTED && p < RIPE; can.rotation.z = water ? -0.75 : 0;
    drops.forEach((d, i) => { const f = (this.t * 1.7 + i / 7) % 1; d.visible = water; d.position.set(1.4 + f * 0.25 + (i % 3) * 0.05, 0.95 - f * 0.95, ((i * 5) % 7) * 0.07 - 0.21); });
    m.load.visible = p >= DUG && sell < 0.5; m.rod.visible = false;
    const c = (sell - 0.46) / 0.16; m.coin.visible = c > 0 && c < 1; m.coin.position.y = 2.3 + c * 0.8; m.coin.rotation.z = this.t * 6;
    const f = part > 0 && part < 1 ? part : 0; m.puff.visible = f > 0; m.puff.scale.setScalar(0.4 + f * 1.1); m.puff.position.x = -0.8 - f * 0.9; u.butt.scale.setScalar(f ? 1.35 : 1); // 힘껏 캐다가 뿡!
    // 자라는 모습
    for (const q of this.plants) {
      if (!alone && q.row >> 1 !== 1 - row) continue;
      const late = (q.col * 0.35 + ((q.row * 7 + q.col * 3) % 5) * 0.012) * 0.1, g = clamp((p - PLANTED - late) / (RIPE - PLANTED - 0.06)), out = p < PLANTED || q.col <= done ? 1 : q.col === done + 1 ? part : 0; // 포기마다 조금씩 다르게
      q.wet = Math.max(0, q.wet - 0.004 * this.speed); q.soil.material.color.lerpColors(DRY, WET, q.wet); q.soil.scale.y = 0.42 + 0.22 * g * (1 - out);
      q.tiers.forEach((l, k) => l.scale.setScalar(Math.max(0.001, ease((g - [0.02, 0.2, 0.45][k]) / [0.3, 0.4, 0.5][k])))); q.bloom.scale.setScalar(Math.max(0.001, ease((g - 0.72) / 0.12) * (1 - ease((g - 0.94) / 0.06))));
      if (g < 0.8) q.leaf.color.lerpColors(YOUNG, GREEN, clamp(g * 1.6)); else q.leaf.color.lerpColors(GREEN, OLD, clamp((g - 0.86) / 0.14) * 0.6); // 다 익으면 잎이 누렇게 된다
      q.top.visible = out < 1 && g > 0.01; q.top.position.y = 0.16 + out * 0.7; q.top.scale.setScalar(1 - out * 0.6); q.top.rotation.x = Math.sin(this.t * 1.5 + q.col + q.row) * 0.05; // 바람에 살랑
      q.tubers.visible = p > RIPE && out > 0 && p < DUG; q.tubers.position.y = -0.3 * (1 - ease(out));
    }
  }

  draw(dt) {
    this.t += dt; this.work += dt * this.speed;
    if ((this.odd = !this.odd) || !this.men.length) return; // 두 번에 한 번만 그려서 가볍게
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight; if (!w || !h) return;
    const cw = (w - 3) / 2, ch = (h - 3) / 2;
    if (this.size !== w + 'x' + h) {
      this.size = w + 'x' + h; this.r.setSize(w, h, false);
      this.cam.aspect = cw / ch; this.cam.updateProjectionMatrix();
      this.half = Math.min(7, (H * cw) / ch / 2 - 1.1); // 일터와 가게는 칸의 양 끝에
      const tag = Math.max(0.6, (19 * H) / ch); // 이름표는 작은 화면에서도 19px 높이로 읽히게
      for (const z of this.zones) { z.from.position.x = -this.half; z.stall.position.x = this.half; z.name.scale.set(tag * 5.33, tag, 1); z.name.position.set(0, 4 - tag / 2, 0); }
      this.zones[0].from.position.x += 0.7; // 밭은 넓어서 안쪽으로
    }
    const from = -this.half + 0.9, to = this.half - 1.8, farmers = this.men.filter((m) => !m.zone);
    farmers.forEach((m, i) => this.tend(m, i, farmers.length < 2, to));
    for (const m of this.men) {
      if (!m.zone) continue;
      const p = (this.work * 0.16 + m.at) % 1, u = m.g.userData;
      const go = p < 0.25 ? 0 : p < 0.55 ? (p - 0.25) / 0.3 : p < 0.7 ? 1 : 1 - (p - 0.7) / 0.3;
      const digging = p < 0.25, walking = (p >= 0.25 && p < 0.55) || p >= 0.7, back = p >= 0.7;
      const step = Math.sin(this.t * 11 * this.speed);
      m.g.position.set(from + (to - from) * go, 0.57 + (walking ? Math.abs(step) * 0.12 : 0), m.z);
      m.g.rotation.set(0, back || digging ? Math.PI : 0, digging ? (LOOK[m.zone].rod ? Math.abs(step) * 0.1 : -0.35 - Math.abs(step) * 0.3) : 0);
      u.legs.forEach((l, j) => (l.rotation.z = Math.PI / 2 + (walking ? step * (j ? 0.6 : -0.6) : 0)));
      m.load.visible = p >= 0.25 && p < 0.58; m.rod.visible = digging;
      const c = (p - 0.58) / 0.14; m.coin.visible = c > 0 && c < 1; m.coin.position.y = 2.3 + c * 0.8; m.coin.rotation.z = this.t * 6;
      // 일하다가 힘주면 우리처럼 뿡!
      const f = (p - 0.12) / 0.12; m.puff.visible = f > 0 && f < 1; m.puff.scale.setScalar(0.4 + f * 1.1); m.puff.position.x = -0.8 - f * 0.9; u.butt.scale.setScalar(m.puff.visible ? 1.35 : 1);
    }
    const d = H / 2 / Math.tan((12.5 * Math.PI) / 180);
    LOOK.forEach((k, i) => {
      const x = (i % 2) * (cw + 3), y = i < 2 ? ch + 3 : 0; this.r.setViewport(x, y, cw, ch); this.r.setScissor(x, y, cw, ch); this.r.setClearColor(k.sky);
      this.cam.position.set(i * FAR, 3.9, d); this.cam.lookAt(i * FAR, 1.65, 0); this.r.render(this.scene, this.cam);
    });
  }
}
