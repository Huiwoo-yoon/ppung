// three.js 화면: 강과 눈길, 절벽, 장애물, 펭귄, 튜브, 캐릭터, 방귀 구름
import * as THREE from 'three';
import { courses, obstacleAt } from './course.js';
import { PARTS, cleanLook } from './look.js';

let course = courses[0]; // 지금 그려 둔 맵

export const CHARS = {
  bear: { name: '곰', skin: 0xb9783f, shirt: 0xe5484d, puff: 0x9bdc4a, css: '#e5484d', emoji: '🐻' },
  cat: { name: '고양이', skin: 0xffb84d, shirt: 0x3f7bea, puff: 0xffd84a, css: '#3f7bea', emoji: '🐱' },
  bunny: { name: '토끼', skin: 0xf6f1f4, shirt: 0xa35be0, puff: 0xff9ad5, css: '#a35be0', emoji: '🐰' },
  frog: { name: '개구리', skin: 0x5fc24a, shirt: 0xff8a1f, puff: 0x6fe3c1, css: '#ff8a1f', emoji: '🐸' },
};

export const lam = (color, opt) => new THREE.MeshLambertMaterial({ color, ...opt });
export const mesh = (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; return m; };
export const box = (w, h, d, c, x, y, z) => mesh(new THREE.BoxGeometry(w, h, d), lam(c), x, y, z);
const plastic = (color, opt) => new THREE.MeshPhongMaterial({ color, specular: 0x3a3a3a, shininess: 40, ...opt });
// 로블록스 블록: 윗면에 동그란 돌기가 줄지어 있다. unit은 돌기 사이 거리
export function brickGeo(w, h, d, unit = 1) {
  const nx = Math.max(1, Math.round(w / unit)), nz = Math.max(1, Math.round(d / unit)), r = Math.min(w / nx, d / nz) * 0.31, all = [new THREE.BoxGeometry(w, h, d).toNonIndexed()];
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const g = new THREE.CylinderGeometry(r, r, r * 0.55, 12).toNonIndexed(); g.translate(((i + 0.5) / nx - 0.5) * w, h / 2 + r * 0.27, ((j + 0.5) / nz - 0.5) * d); all.push(g); }
  const out = new THREE.BufferGeometry();
  for (const [k, n] of [['position', 3], ['normal', 3], ['uv', 2]]) out.setAttribute(k, new THREE.Float32BufferAttribute(all.flatMap((g) => [...g.attributes[k].array]), n));
  return out;
}
export const brick = (w, h, d, c, x, y, z, unit) => mesh(brickGeo(w, h, d, unit), plastic(c), x, y, z);

function canvasTex(size, draw, rx = 1, ry = 1) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
const UP = new THREE.Vector3(0, 1, 0);
const hwOf = (s) => course.hw[Math.floor(s)], wallH = (s, side) => Math.round((2.6 + Math.sin(Math.floor(s / 6) * 0.78 + side) * 1.3) / 0.8) * 0.8; // 블록을 쌓은 듯 계단으로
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
// 눈길: 썰매 자국과 반짝이
const snowTex = () => canvasTex(512, (g, n) => {
  g.fillStyle = '#d3e8f8'; g.fillRect(0, 0, n, n);
  for (let i = 0; i < 26; i++) { // 길 방향(가로)으로 난 자국
    const y = rnd() * n, x = rnd() * n, l = 90 + rnd() * 220;
    g.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,.8)' : 'rgba(142,190,228,.6)';
    for (const ox of [-n, 0]) g.fillRect(x + ox, y, l, 3 + rnd() * 5);
  }
  g.fillStyle = '#fff';
  for (let i = 0; i < 90; i++) { g.beginPath(); g.arc(rnd() * n, rnd() * n, 1 + rnd() * 2.5, 0, 7); g.fill(); }
});
// 벽과 땅: 로블록스 돌기 무늬. 한 장이 돌기 4×4개짜리 블록 하나
const studTex = () => canvasTex(256, (g, n) => {
  g.fillStyle = '#f1f1f1'; g.fillRect(0, 0, n, n);
  for (let x = 32; x < n; x += 64) for (let y = 32; y < n; y += 64) {
    const dot = (c, dx, dy, r) => { g.fillStyle = c; g.beginPath(); g.arc(x + dx, y + dy, r, 0, 7); g.fill(); };
    dot('rgba(0,0,0,.26)', 3, 4, 20); dot('#fff', -1, -1, 19); dot('#e6e6e6', 0, 0, 17);
  }
  g.strokeStyle = 'rgba(0,0,0,.3)'; g.lineWidth = 4; g.strokeRect(0, 0, n, n);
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

// 웃는 얼굴 그림. 둥근 머리 앞에 붙인다
function faceTex(id) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.fillStyle = g.strokeStyle = '#1b1b1b'; g.lineCap = 'round'; g.lineWidth = 11;
  for (const x of [84, 172]) { g.beginPath(); g.ellipse(x, 96, 14, 24, 0, 0, 7); g.fill(); }
  g.beginPath(); g.arc(128, 128, 58, 0.45, 2.69); g.stroke();
  if (id === 'bear') { g.beginPath(); g.ellipse(128, 134, 19, 13, 0, 0, 7); g.fill(); }
  if (id === 'cat') { g.lineWidth = 6; for (const s of [-1, 1]) for (const k of [-10, 12]) { g.beginPath(); g.moveTo(128 + s * 72, 140 + k * 0.4); g.lineTo(128 + s * 122, 138 + k * 1.6); g.stroke(); } g.fillStyle = '#ff7f9c'; g.beginPath(); g.moveTo(114, 128); g.lineTo(142, 128); g.lineTo(128, 144); g.fill(); }
  if (id === 'bunny') { g.fillStyle = '#fff'; g.lineWidth = 5; g.fillRect(110, 184, 36, 30); g.strokeRect(110, 184, 18, 30); g.strokeRect(128, 184, 18, 30); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
// 모자와 안경. 머리 가운데가 (0, 0, 0)이고 앞이 +x, 정수리가 y 0.44
const cylAt = (a, b, h, col, x, y, z) => mesh(new THREE.CylinderGeometry(a, b, h, 24), plastic(col), x, y, z), blob = (r, col, x, y, z) => mesh(new THREE.SphereGeometry(r, 16, 12), plastic(col), x, y, z);
const HATS = [
  () => [],
  () => { const dome = mesh(new THREE.SphereGeometry(0.56, 24, 10, 0, 6.2832, 0, Math.PI / 2), plastic(0x2f6fe0, { side: THREE.DoubleSide }), 0, 0.26, 0), brim = cylAt(0.4, 0.4, 0.07, 0x1f4fae, 0.5, 0.29, 0); dome.scale.y = 0.85; return [dome, brim, blob(0.07, 0xffffff, 0, 0.75, 0)]; },
  () => [mesh(new THREE.CylinderGeometry(0.43, 0.38, 0.26, 20, 1, true), plastic(0xffc21a, { side: THREE.DoubleSide }), 0, 0.55, 0), ...Array.from({ length: 6 }, (_, i) => { const a = (i / 6) * 6.2832, x = Math.cos(a) * 0.42, z = Math.sin(a) * 0.42, p = mesh(new THREE.ConeGeometry(0.13, 0.3, 4), plastic(0xffc21a), x, 0.8, z); return [p, blob(0.06, i % 2 ? 0x2f6fe0 : 0xe5383b, x * 1.02, 0.55, z * 1.02), blob(0.05, 0xffffff, x, 0.96, z)]; }).flat()],
  () => [cylAt(0.68, 0.68, 0.07, 0x22242b, 0, 0.47, 0), cylAt(0.44, 0.4, 0.72, 0x22242b, 0, 0.84, 0), cylAt(0.42, 0.42, 0.15, 0xd6307f, 0, 0.58, 0)],
  () => [...[-1, 1].map((s) => { const m = mesh(new THREE.ConeGeometry(0.26, 0.46, 18), plastic(0xff5fa8), 0.12, 0.62, s * 0.24); m.rotation.x = -s * Math.PI / 2; m.scale.x = 0.55; return m; }), blob(0.13, 0xd6307f, 0.14, 0.62, 0)],
  () => [mesh(new THREE.ConeGeometry(0.38, 0.95, 24), plastic(0x3f7bea), 0, 0.88, 0), ...[[0.3, 0.6], [0.2, 0.86], [0.11, 1.1]].flatMap(([r, y], k) => [0, 1, 2, 3, 4].map((i) => blob(0.055, [0xffd84a, 0xffffff, 0xff7fb6][k], Math.cos(i * 1.257 + k) * r, y, Math.sin(i * 1.257 + k) * r))), blob(0.14, 0xffd84a, 0, 1.38, 0)],
  () => [...Array.from({ length: 6 }, (_, i) => { const m = blob(0.13, 0xffffff, 0.3 + 0.04, 0.5 + Math.cos(i * 1.047) * 0.19, 0.3 + Math.sin(i * 1.047) * 0.19); m.scale.x = 0.5; return m; }), blob(0.12, 0xffc21a, 0.39, 0.5, 0.3)],
  () => { const h = mesh(new THREE.TorusGeometry(0.42, 0.06, 10, 32), new THREE.MeshBasicMaterial({ color: 0xffe14d }), 0, 1.4, 0); h.rotation.x = Math.PI / 2; return [h]; },
];
function glasses(kind) {
  if (!kind) return [];
  const col = [0, 0x222222, 0x15171c, 0x1f8fe0][kind], out = [], side = new THREE.TorusGeometry(0.56, 0.035, 6, 24, Math.PI);
  for (const z of [-0.2, 0.2]) {
    const lens = mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.05, 20), kind === 2 ? plastic(0x15171c) : new THREE.MeshPhongMaterial({ color: kind === 3 ? 0x8fe6ff : 0xffffff, transparent: true, opacity: kind === 3 ? 0.5 : 0.2 }), 0.55, 0.11, z), ring = mesh(new THREE.TorusGeometry(0.175, kind === 3 ? 0.06 : 0.035, 8, 24), plastic(col), 0.56, 0.11, z);
    lens.rotation.z = Math.PI / 2; ring.rotation.y = Math.PI / 2; out.push(lens, ring);
  }
  const band = mesh(side, plastic(col), 0, 0.11, 0); band.rotation.set(Math.PI / 2, 0, Math.PI / 2); out.push(band, mesh(new THREE.BoxGeometry(0.05, 0.05, 0.1), plastic(col), 0.57, 0.13, 0));
  return out;
}
// 로블록스 캐릭터처럼 네모난 몸, 팔, 다리에 둥근 머리. look은 꾸미기에서 고른 차림
export function character(id, look) {
  const [hat, eye, top, bottom] = cleanLook(look), shirt = PARTS[2].items[top].color ?? CHARS[id].shirt, pants = PARTS[3].items[bottom].color ?? 0x33507a;
  const c = CHARS[id], g = new THREE.Group(), skin = c.skin, part = (w, h, d, col, x, y, z) => mesh(new THREE.BoxGeometry(w, h, d), plastic(col), x, y, z);
  // 얼굴이 +x(튜브 안쪽)를 보고, 엉덩이가 -x
  g.add(part(0.58, 1, 1.06, shirt, 0, 0.8, 0));
  const head = new THREE.Group(); head.position.set(0.02, 1.76, 0); g.add(head);
  const R = 0.52, H = 0.44, q = 0.15, side = []; for (const [cy, a0] of [[-H + q, -Math.PI / 2], [H - q, 0]]) for (let i = 0; i <= 5; i++) { const a = a0 + (i / 5) * (Math.PI / 2); side.push(new THREE.Vector2(R - q + Math.cos(a) * q, cy + Math.sin(a) * q)); }
  head.add(mesh(new THREE.LatheGeometry([new THREE.Vector2(0, -H), ...side, new THREE.Vector2(0, H)], 28), plastic(skin)));
  const face = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.008, R + 0.008, 0.84, 16, 1, true, Math.PI / 2 - 0.85, 1.7), new THREE.MeshBasicMaterial({ map: faceTex(id), transparent: true })); head.add(face);
  if (id === 'bear') for (const z of [-0.36, 0.36]) { const e = mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.2, 16), plastic(skin), 0, 0.5, z); e.rotation.z = Math.PI / 2; head.add(e); }
  if (id === 'cat') for (const z of [-0.3, 0.3]) { const e = mesh(new THREE.ConeGeometry(0.24, 0.42, 4), plastic(skin), 0, 0.6, z); e.rotation.y = Math.PI / 4; head.add(e); }
  if (id === 'bunny') for (const z of [-0.22, 0.22]) head.add(part(0.16, 0.85, 0.24, skin, 0, 0.82, z), part(0.05, 0.58, 0.12, 0xff9ab8, 0.08, 0.82, z));
  if (id === 'frog') for (const z of [-0.27, 0.27]) head.add(mesh(new THREE.SphereGeometry(0.22, 14, 10), plastic(0xffffff), 0.1, 0.5, z), mesh(new THREE.SphereGeometry(0.11, 10, 8), plastic(0x222222), 0.27, 0.53, z));
  for (const z of [-0.74, 0.74]) { const a = new THREE.Group(); a.position.set(0, 1.08, z); a.rotation.z = -0.15; a.add(part(0.42, 0.42, 0.4, shirt, 0.02, 0, 0), part(0.66, 0.4, 0.38, skin, 0.55, 0, 0)); g.add(a); }
  const legs = [-0.27, 0.27].map((z) => { const l = new THREE.Group(); l.position.set(-0.15, 0.35, z); l.add(part(0.86, 0.46, 0.5, pants, -0.4, 0, 0), part(0.2, 0.48, 0.52, 0x26282e, -0.9, 0, 0)); g.add(l); return l; });
  for (const m of [...HATS[hat](), ...glasses(eye)]) head.add(m);
  const butt = part(0.62, 0.62, 1.02, pants, -0.36, 0.55, 0); g.add(butt);
  g.userData = { legs, butt, head };
  return g;
}

export function makeRaft(tube) {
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

export function palm() {
  const g = new THREE.Group(); let x = 0;
  for (let i = 0; i < 5; i++) { x += i * 0.09; g.add(brick(0.72, 1.1, 0.72, i % 2 ? 0x8a5730 : 0x9f6a3a, x, 0.5 + i, 0)); }
  for (let i = 0; i < 6; i++) { const l = brick(2.7, 0.24, 0.9, i % 2 ? 0x3fae3f : 0x54c552, 1.25, 0, 0, 0.9), h = new THREE.Group(); l.rotation.z = -0.3; h.position.set(x, 5.2, 0); h.rotation.y = (i / 6) * 6.28; h.add(l); g.add(h); }
  return g;
}
function pine() {
  const g = new THREE.Group(); g.add(brick(0.9, 1.7, 0.9, 0x8a5a33, 0, 0.6, 0));
  for (const [y, w] of [[1.9, 3.2], [3, 2.4], [4.1, 1.6], [5.1, 0.8]]) g.add(box(w, 0.75, w, 0x23854a, 0, y, 0), brick(w, 0.3, w, 0xffffff, 0, y + 0.5, 0, 0.8));
  return g;
}
function snowman(r) {
  const g = new THREE.Group(), w = lam(0xffffff), k = lam(0x222222);
  g.add(mesh(new THREE.SphereGeometry(r * 1.05, 16, 12), w, 0, 0.8, 0), mesh(new THREE.SphereGeometry(r * 0.72, 16, 12), w, 0, 2.2, 0));
  g.add(box(1.1, 0.12, 1.1, 0x222222, 0, 2.85, 0), box(0.75, 0.6, 0.75, 0x222222, 0, 3.2, 0));
  const scarf = mesh(new THREE.TorusGeometry(r * 0.6, 0.17, 8, 18), lam(0xe5484d), 0, 1.7, 0); scarf.rotation.x = Math.PI / 2; g.add(scarf);
  for (const z of [-0.25, 0.25]) g.add(mesh(new THREE.SphereGeometry(0.1, 8, 6), k, -0.72, 2.35, z)); // 내려오는 쪽을 본다
  const nose = mesh(new THREE.ConeGeometry(0.13, 0.7, 8), lam(0xff8a1f), -1.05, 2.15, 0); nose.rotation.z = Math.PI / 2; g.add(nose);
  return g;
}
// 얼굴이 +x를 본다
function penguin(scarf) {
  const g = new THREE.Group(), body = new THREE.Group(), navy = lam(0x2f4678), white = lam(0xffffff), orange = lam(0xff9a1f); g.add(body);
  const part = (r, m, x, y, z, sx, sy, sz) => { const o = mesh(new THREE.SphereGeometry(r, 16, 12), m, x, y, z); o.scale.set(sx, sy, sz); body.add(o); return o; };
  part(1, navy, 0, 1.25, 0, 0.95, 1.2, 1); part(0.9, white, 0.22, 1.15, 0, 0.92, 1.1, 0.85);
  part(0.72, navy, 0.05, 2.65, 0, 1, 0.95, 1); part(0.5, white, 0.34, 2.55, 0, 0.8, 0.85, 1.05);
  for (const z of [-0.24, 0.24]) part(0.11, lam(0x111111), 0.7, 2.75, z, 0.7, 1, 1);
  const beak = mesh(new THREE.ConeGeometry(0.2, 0.55, 8), orange, 0.95, 2.48, 0); beak.rotation.z = -Math.PI / 2; body.add(beak);
  const ring = mesh(new THREE.TorusGeometry(0.62, 0.17, 8, 20), lam(scarf), 0.05, 2.08, 0); ring.rotation.x = Math.PI / 2; body.add(ring);
  const wings = [-1, 1].map((s) => { const h = new THREE.Group(); h.position.set(0, 1.9, s * 0.88); const w = mesh(new THREE.SphereGeometry(0.5, 10, 8), navy, 0, -0.55, 0); w.scale.set(0.55, 1.3, 0.25); h.add(w); h.rotation.x = -s * 0.35; body.add(h); return h; });
  for (const z of [-0.42, 0.42]) { const f = mesh(new THREE.SphereGeometry(0.34, 10, 8), orange, 0.3, 0.1, z); f.scale.set(1.3, 0.4, 0.9); body.add(f); }
  g.userData = { body, wings };
  return g;
}
const SCARVES = [0xe5484d, 0xffc21a, 0x3fae5a, 0xa35be0, 0xff7fb6];
function icicles(r) {
  const g = new THREE.Group(), m = lam(0x3c6fe0, { flatShading: true }), geo = new THREE.ConeGeometry(0.55, 2.9, 5);
  for (let i = 0; i < 7; i++) { const a = i * 1.05, q = i ? r * 0.62 : 0, c = mesh(geo, m, Math.cos(a) * q, i ? 0.7 : 1.1, Math.sin(a) * q); c.rotation.set(Math.sin(a) * 0.45 * !!i, 0, -Math.cos(a) * 0.45 * !!i); g.add(c); }
  return g;
}
// 튜브 밑에 붙는 나무 썰매. 앞이 +x
function makeSled() {
  const g = new THREE.Group();
  for (const z of [-1.75, 1.75]) {
    g.add(box(6.2, 0.2, 0.26, 0xd6303a, 0, 0, z));
    const curl = mesh(new THREE.TorusGeometry(0.75, 0.13, 8, 16, Math.PI * 1.1), lam(0xd6303a), 3.1, 0.75, z); curl.rotation.z = -Math.PI / 2; g.add(curl);
  }
  for (let i = 0; i < 7; i++) g.add(box(0.62, 0.14, 4, i % 2 ? 0xd99a55 : 0xb87538, i * 0.92 - 2.75, 0.2, 0));
  return g;
}

export class View {
  constructor(canvas) {
    this.r = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.r.setPixelRatio(Math.min(devicePixelRatio, 1.75));
    this.r.shadowMap.enabled = true; this.r.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(); this.scene.fog = new THREE.Fog(0, 70, 190);
    this.cam = new THREE.PerspectiveCamera(55, 1, 0.1, 260);
    this.sky = new THREE.HemisphereLight(0xffffff, 0x9fc6d8, 2.1); this.scene.add(this.sky);
    this.sun = new THREE.DirectionalLight(0xfff2d6, 2.2);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(1536, 1536);
    Object.assign(this.sun.shadow.camera, { left: -34, right: 34, top: 34, bottom: -34, near: 1, far: 120 }); this.sun.shadow.bias = -0.0008; this.sun.shadow.normalBias = 0.05;
    this.scene.add(this.sun, this.sun.target);
    this.puffs(); this.snowfall();
    this.boat = new THREE.Group(); this.scene.add(this.boat);
    this.sled = makeSled(); this.boat.add(this.sled); this.tilt = new THREE.Vector3(0, 1, 0);
    this.people = []; this.camH = 0; this.fresh = true; this.shake = 0;
    this.arrow = this.makeArrow(); this.scene.add(this.arrow);
    addEventListener('resize', () => this.resize()); this.resize();
  }
  setMap(id) {
    if (this.map === id) return;
    this.map = id; course = courses[id];
    if (this.stage) {
      this.scene.remove(this.stage);
      this.stage.traverse((o) => { o.geometry?.dispose(); if (o.material) { o.material.map?.dispose(); o.material.dispose(); } o.dispose?.(); });
    }
    this.stage = new THREE.Group(); this.scene.add(this.stage); this.signs = []; this.hops = {}; this.fresh = true;
    const sky = course.snow ? 0xa9d3f5 : 0x8fdcff; this.scene.background.set(sky); this.scene.fog.color.set(sky);
    this.sky.intensity = course.snow ? 1.7 : 2.1; // 흰 눈이 하얗게 날아가지 않게
    this.sled.visible = this.flakes.visible = course.snow;
    this.world(); this.obstacles();
  }
  resize() {
    this.r.setSize(innerWidth, innerHeight, false);
    this.cam.aspect = innerWidth / innerHeight;
    this.cam.fov = innerWidth < innerHeight ? 72 : 55;
    this.cam.updateProjectionMatrix();
  }

  world() {
    const c = course, S = this.stage, side = THREE.DoubleSide, stud = studTex(), M = (color) => lam(color, { map: stud, side, flatShading: true });
    this.water = c.snow ? snowTex() : waterTex();
    const waterMat = new THREE.MeshLambertMaterial({ map: this.water, side });
    const [cliff, grass, rim, rock, ramp] = (c.snow ? [0x7fb2de, 0xf4faff, 0x3f8fd6, 0x6f93b8, 0xffc93c] : [0xc9793b, 0x57b947, 0xe8632c, 0xa9562c, 0xffc93c]).map(M);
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
        const w = (i) => c.hw[i], H = (i) => wallH(i, sg);
        S.add(strip(a, b, (i) => [[sg * w(i), -0.3], [sg * w(i), 0.9], [sg * (w(i) + 0.5), 1]], rim, 0.25));
        S.add(strip(a, b, (i) => [[sg * (w(i) + 0.5), 1], [sg * (w(i) + 0.7), H(i)]], cliff, 0.25));
        S.add(strip(a, b, (i) => [[sg * (w(i) + 0.4), H(i)], [sg * (w(i) + 0.4), H(i) + 0.7], [sg * (w(i) + 5.5), H(i) + 0.7], [sg * (w(i) + 6), -30]], grass, 0.25));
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
    for (let i = 6; i < c.n - 6; i += 9) {
      const sg = rnd() < 0.5 ? -1 : 1, wall = sg < 0 ? c.wl : c.wr;
      if (!wall[i] || !wall[i - 3] || !wall[i + 3] || c.gap[i] || c.stages.some((q) => Math.abs(q.s - i) < 14) || rnd() < 0.3) continue; // 표지판은 가리지 않게
      const p = c.at(i, sg * (c.hw[i] + 2.8)), t = c.snow ? pine() : palm(); t.position.set(p.x, c.y[i] + wallH(i, sg) + 0.6, p.z); t.rotation.y = rnd() * 6; t.scale.setScalar(0.75 + rnd() * 0.45); S.add(t);
    }
    const cm = lam(0xffffff, { fog: true }), cg = new THREE.BoxGeometry(1.7, 1.7, 1.7);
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
    for (const z of [-w, w]) for (let i = 0; i < 5; i++) g.add(brick(1.1, 1.4, 1.1, i % 2 ? 0xffffff : color, 0, 0.4 + i * 1.4, z, 1.1));
    const c = document.createElement('canvas'); c.width = 1024; c.height = 160; const x = c.getContext('2d');
    x.fillStyle = '#' + color.toString(16).padStart(6, '0'); x.fillRect(0, 0, 1024, 160); x.fillStyle = '#fff'; x.font = '100px Jua, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    x.fillText(text, 512, 84);
    const b = new THREE.Mesh(new THREE.PlaneGeometry(w * 2 + 0.8, (w * 2 + 0.8) * 0.156), new THREE.MeshBasicMaterial({ map: t, side: THREE.DoubleSide })); b.position.y = 7; b.rotation.y = -Math.PI / 2; b.castShadow = true;
    g.add(b); g.position.set(p.x, p.y, p.z); g.rotation.y = -p.h; this.stage.add(g); this.signs.push({ s, b });
  }

  obstacles() {
    this.obs = course.obstacles.map((o, i) => {
      let g = new THREE.Group();
      if (o.type === 'waddle' || o.type === 'belly') g = penguin(SCARVES[i % 5]);
      else if (o.type === 'throw') {
        g = mesh(new THREE.IcosahedronGeometry(o.r, 2), lam(0xffffff));
        // 던지는 펭귄은 벽 위에 서 있다
        const p = penguin(SCARVES[i % 5]), q = course.at(o.s, o.side * (hwOf(o.s) + 2.2));
        p.position.set(q.x, q.y + wallH(o.s, o.side) + 0.8, q.z); p.rotation.y = -q.h + o.side * Math.PI / 2; this.stage.add(p); g.userData.who = p;
      } else if (course.snow && o.type === 'post') g = i % 2 ? pine() : snowman(o.r);
      else if (course.snow && o.type === 'spike') g = icicles(o.r);
      else if (o.type === 'post' || o.type === 'slider') {
        const col = o.type === 'post' ? 0xffc21a : 0xa35be0;
        for (let k = 0; k < 4; k++) g.add(brick(o.r * 1.85, 1.5, o.r * 1.85, k % 2 ? 0xffffff : col, 0, -0.2 + k * 1.5, 0, o.r * 0.92));
      } else if (o.type === 'spike') g = spikes(o.r, 26);
      else if (o.type === 'ball') g = spikes(o.r, 34);
      else if (o.type === 'rotor') {
        g.add(brick(o.r * 1.8, 3.4, o.r * 1.8, 0x3f7bea, 0, 0.8, 0, o.r * 0.9));
        const arm = new THREE.Group();
        for (let i = -5; i < 5; i++) arm.add(brick(1, 0.95, 0.95, i % 2 ? 0xffffff : 0xe5484d, i + 0.5, 1, 0));
        g.add(arm); g.userData.arm = arm;
      }
      this.stage.add(g); return g;
    });
    this.potatoes = course.potatoes.map((p) => {
      const g = new THREE.Group(), body = mesh(new THREE.SphereGeometry(0.75, 14, 10), lam(0xb0427a)); body.scale.set(1.6, 0.85, 0.85); body.rotation.z = 0.4; g.add(body);
      const cut = mesh(new THREE.SphereGeometry(0.5, 12, 8), lam(0xffd84a)); cut.position.set(0.85, 0.38, 0); g.add(cut);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.12, 8, 28), new THREE.MeshBasicMaterial({ color: 0xfff27a })); ring.rotation.x = Math.PI / 2; ring.position.y = -1; g.add(ring);
      g.position.set(p.x, p.y + 1.3, p.z); this.stage.add(g); return g;
    });
    const disc = new THREE.CylinderGeometry(0.62, 0.62, 0.16, 20); disc.rotateX(Math.PI / 2);
    this.coins = new THREE.InstancedMesh(disc, lam(0xffc400, { emissive: 0x9a6200 }), course.coins.length);
    this.coins.castShadow = true; this.coins.frustumCulled = false; this.stage.add(this.coins);
  }

  puffs() {
    this.N = 170; this.pi = 0; this.parts = Array.from({ length: this.N }, () => ({ life: 0 }));
    this.pm = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.5, 1), new THREE.MeshLambertMaterial({ transparent: true, opacity: 0.72 }), this.N);
    this.pm.frustumCulled = false; this.scene.add(this.pm);
    const c = new THREE.Color(1, 1, 1), z = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < this.N; i++) { this.pm.setColorAt(i, c); this.pm.setMatrixAt(i, z); }
  }
  snowfall() {
    const n = 420, a = new Float32Array(n * 3); this.flakeAt = Array.from({ length: n }, () => [rnd() * 60, rnd() * 34, rnd() * 60, 2 + rnd() * 3]);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3));
    this.flakes = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: 0.24, transparent: true, opacity: 0.9 })); this.flakes.frustumCulled = false; this.scene.add(this.flakes);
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

  // 내리막에서는 카메라가 앞쪽 비탈을 내려다본다
  dip(sim) { return course.snow ? Math.max(-2.5, course.at(Math.min(course.n - 3, sim.s + 9)).y - course.at(sim.s).y) * 0.6 : 0; }

  setTube(tube) {
    if (this.tube === tube) return;
    if (this.raft) this.boat.remove(this.raft);
    this.tube = tube; this.raft = makeRaft(tube); this.boat.add(this.raft);
  }

  setPeople(ids, looks = []) {
    this.people.forEach((p) => this.boat.remove(p));
    this.ids = ids; this.people = ids.map((id, i) => { const p = character(id, looks[i]); this.boat.add(p); return p; });
    this.fresh = true;
  }

  draw(sim, me, dt) {
    const t = sim.t, bob = sim.air || sim.mode === 'fall' ? 0 : Math.sin(t * 2.6) * 0.09;
    const b = this.boat, yaw = (v) => new THREE.Quaternion().setFromAxisAngle(UP, v);
    const i0 = Math.max(0, Math.min(course.n - 2, Math.floor(sim.s))), slope = course.snow && !course.gap[i0] && sim.mode !== 'fall' ? course.y[i0 + 1] - course.y[i0] : 0;
    if (!sim.air) this.tilt.lerp(new THREE.Vector3(-slope * Math.cos(course.h[i0]), 1, -slope * Math.sin(course.h[i0])).normalize(), Math.min(1, dt * 8)).normalize();
    const lean = new THREE.Quaternion().setFromUnitVectors(UP, this.tilt); // 눈썰매는 비탈을 따라 기운다
    b.position.set(sim.x, sim.y + (course.snow ? 0.1 : bob), sim.z); b.quaternion.copy(lean).multiply(yaw(-sim.th));
    this.sled.rotation.y = sim.th - this.camH; // 튜브는 돌아도 썰매는 앞을 본다
    if (course.snow && sim.mode === 'run' && !sim.air && dt && Math.random() < Math.hypot(sim.vx, sim.vz) * dt * 3) {
      const sd = Math.random() < 0.5 ? -1.4 : 1.4, hx = Math.cos(this.camH), hz = Math.sin(this.camH);
      this.puff(sim.x - hx * 2 - hz * sd, sim.y + 0.3, sim.z - hz * 2 + hx * sd, sim.vx * 0.4 - hz * sd * 2, 1.5 + Math.random() * 2, sim.vz * 0.4 + hx * sd * 2, 0xffffff, 0.4 + Math.random() * 0.4, 0.4);
    }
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
    this.arrow.position.set(sim.x + Math.cos(aw) * 3, sim.y + 0.25, sim.z + Math.sin(aw) * 3); this.arrow.position.y += Math.max(0, slope * Math.cos(aw - course.h[i0]) * 3); this.arrow.quaternion.copy(lean).multiply(yaw(-aw)); this.arrow.scale.setScalar(mine.fart ? 1.25 : 0.9);

    course.obstacles.forEach((o, i) => {
      const g = this.obs[i], p = obstacleAt(course, o, t); g.visible = Math.abs(p.s - sim.s) < 130 && !p.off;
      if (o.type === 'throw') { const u = g.userData.who.userData; u.wings[0].rotation.x = 0.35 + (p.off ? 2.4 * (p.f - 1) / 0.67 : Math.max(0, 2.4 - p.f * 9)); u.body.position.y = p.off ? Math.abs(Math.sin(t * 9)) * 0.25 : 0; }
      if (!g.visible) return;
      g.position.set(p.x, p.y + (o.type === 'ball' ? o.r * 0.75 : o.type === 'spike' ? 0.4 : 0), p.z);
      if (o.type === 'throw') { g.position.y += 0.9 + 3.6 * (1 - p.f) ** 4; g.rotation.set(t * 5, 0, t * 4); }
      if (o.type === 'waddle' || o.type === 'belly') {
        const hop = this.hops[i] = Math.max(0, (this.hops[i] || 0) - dt), u = g.userData; g.position.y += Math.sin((hop / 0.5) * Math.PI) * 1.6;
        if (o.type === 'waddle') { // 진행 방향을 보고 뒤뚱뒤뚱
          g.rotation.y = -p.h - p.dir * Math.PI / 2; u.body.rotation.x = Math.sin(t * 9 + i) * 0.17; u.wings.forEach((w, j) => (w.rotation.x = (j ? -1 : 1) * (0.55 + Math.sin(t * 18 + i) * 0.25)));
        } else { // 배를 깔고 미끄러진다
          g.rotation.set(0, -p.h - Math.cos(p.s * 0.12 + o.i * 2.1) * 0.7, 0); u.body.rotation.z = -1.5; u.body.position.set(-1.3, 0.95, 0); u.wings.forEach((w, j) => (w.rotation.x = (j ? -1 : 1) * 1.1));
          const edge = Math.min(p.s - o.s0, o.s1 - p.s); g.scale.setScalar(Math.min(1, 0.01 + edge / 4)); // 구간 끝에서 톡 튀어 보이지 않게
        }
      }
      if (o.type === 'rotor') g.userData.arm.rotation.y = -t * o.w;
      if (o.type === 'ball') { g.rotation.set(0, -p.h, 0); g.rotateZ((t * o.speed) / o.r); }
    });
    this.potatoes.forEach((g, i) => { g.visible = !sim.taken[i]; g.rotation.y = t * 1.6; });
    for (const q of this.signs) q.b.visible = sim.s < q.s - 3; // 지나갈 때 화면을 가리지 않게
    if (!course.snow) this.water.offset.x = -t * 0.05;
    this.chev.offset.x = -t * 1.2;

    const M4 = new THREE.Matrix4();
    course.coins.forEach((q, i) => {
      if (sim.coins[i]) M4.makeScale(0, 0, 0); else M4.makeRotationY(t * 3 - q.s * 0.25);
      M4.setPosition(q.x, q.y + 1.1, q.z); this.coins.setMatrixAt(i, M4);
    });
    this.coins.instanceMatrix.needsUpdate = true;
    if (course.snow) {
      const a = this.flakes.geometry.attributes.position, C = this.cam.position, m = (v, n) => ((v % n) + n) % n;
      this.flakeAt.forEach(([x, y, z, v], i) => a.setXYZ(i, C.x - 30 + m(x + Math.sin(t + i) * 0.6 - C.x, 60), C.y - 22 + m(y - t * v - C.y, 34), C.z - 30 + m(z - C.z, 60)));
      a.needsUpdate = true;
    }
    M4.identity();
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
    const want = new THREE.Vector3(sim.x - cs * dist, fy + up, sim.z - sn * dist), look = new THREE.Vector3(sim.x + cs * 5, fy + 0.5 + this.dip(sim), sim.z + sn * 5);
    if (sim.mode === 'fall') { want.copy(this.cam.position); look.set(sim.x, sim.y, sim.z); }
    if (this.fresh || !this.look) { this.cam.position.copy(want); this.look = look.clone(); this.fresh = false; }
    const f = 1 - Math.exp(-dt * 7); this.cam.position.lerp(want, f); if (sim.mode !== 'fall') this.look.lerp(look, f);
    this.cam.lookAt(sim.mode === 'fall' ? look : this.look);
    if (this.shake > 0) { this.shake -= dt; this.cam.position.x += (Math.random() - 0.5) * this.shake; this.cam.position.y += (Math.random() - 0.5) * this.shake; }
    this.sun.position.set(sim.x - 22, fy + 48, sim.z + 16); this.sun.target.position.set(sim.x, fy, sim.z);
    this.r.render(this.scene, this.cam);
  }
}
