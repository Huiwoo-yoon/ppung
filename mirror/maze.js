// 미로 만들기, 길 찾기, 부딪힘. 화면과 무관해서 node로도 돌릴 수 있다.
// 칸 하나가 1×1. 방향(side)은 0:+x 1:+z 2:-x 3:-z, 바라보는 각도 a=0이 +x.
export const DX = [1, 0, -1, 0], DZ = [0, 1, 0, -1];
export const RADIUS = 0.24;
export const COIN = 1, GIFT = 2;

export const LEVELS = [
  { name: '네온 놀이터', icon: '🎡', n: 5, gifts: 1, floorA: 0x2b1c5e, floorB: 0x4a2f94, frame: 0xff5fc8, fog: 0x1a1040, top: 0x2a1a5c },
  { name: '얼음 궁전', icon: '🧊', n: 7, gifts: 2, floorA: 0x8fcdf0, floorB: 0xe2f5ff, frame: 0x3f9be8, fog: 0xbfe6fa, top: 0xd8f1ff },
  { name: '사탕 나라', icon: '🍭', n: 9, gifts: 2, floorA: 0xff9cc4, floorB: 0xfff0d9, frame: 0xe8437f, fog: 0xffd3e4, top: 0xffe3ef },
  { name: '우주 정거장', icon: '🚀', n: 11, gifts: 3, floorA: 0x101a33, floorB: 0x24365f, frame: 0x35e0ff, fog: 0x070c1c, top: 0x0c1430 },
  { name: '황금 궁전', icon: '👑', n: 13, gifts: 4, floorA: 0x7a3b12, floorB: 0xd99a3a, frame: 0xffcf4a, fog: 0x55290f, top: 0x8a4c1c },
  { name: '솜사탕 구름', icon: '☁️', n: 14, gifts: 4, floorA: 0x9fd0ff, floorB: 0xffffff, frame: 0x6fa8f5, fog: 0xd9ecff, top: 0xeaf5ff },
  { name: '깊은 바다', icon: '🐠', n: 14, gifts: 4, floorA: 0x0b3a66, floorB: 0x1668a0, frame: 0x2fe0c8, fog: 0x052440, top: 0x0a3558 },
  { name: '호박 농장', icon: '🎃', n: 15, gifts: 4, floorA: 0x4a2208, floorB: 0x8a4514, frame: 0xff8a1f, fog: 0x241004, top: 0x4d230a },
  { name: '벚꽃 정원', icon: '🌸', n: 15, gifts: 5, floorA: 0xf7b6cf, floorB: 0xfdeef4, frame: 0xd6457f, fog: 0xfbd9e6, top: 0xfff0f6 },
  { name: '정글 사원', icon: '🐯', n: 16, gifts: 5, floorA: 0x1c4a26, floorB: 0x3b7a3a, frame: 0xffc93c, fog: 0x0e2a16, top: 0x1d4a28 },
  { name: '화산 동굴', icon: '🌋', n: 16, gifts: 5, floorA: 0x2a0d0a, floorB: 0x6b1d10, frame: 0xff5a1f, fog: 0x1c0705, top: 0x3a120c },
  { name: '달나라 기지', icon: '🌙', n: 17, gifts: 5, floorA: 0x3a3f52, floorB: 0x71788f, frame: 0xfff0a8, fog: 0x14172a, top: 0x262b45 },
  { name: '초콜릿 공장', icon: '🍫', n: 17, gifts: 5, floorA: 0x3b1f12, floorB: 0x7a4528, frame: 0xffd9a0, fog: 0x26130a, top: 0x4a2917 },
  { name: '공룡 섬', icon: '🦖', n: 18, gifts: 6, floorA: 0x3f6b2a, floorB: 0xb9c763, frame: 0xe2542f, fog: 0xcfe0a0, top: 0xe4efc4 },
  { name: '유령의 집', icon: '👻', n: 18, gifts: 6, floorA: 0x1d1430, floorB: 0x3c2a5e, frame: 0x9cff6b, fog: 0x0d0818, top: 0x1c1230 },
  { name: '로봇 도시', icon: '🤖', n: 19, gifts: 6, floorA: 0x2b333d, floorB: 0x55616f, frame: 0xff4d4d, fog: 0x151a20, top: 0x2a323c },
  { name: '무지개 성', icon: '🌈', n: 19, gifts: 6, floorA: 0x7a4fe0, floorB: 0xffd84a, frame: 0xff5fa8, fog: 0xe6dcff, top: 0xf6f0ff },
  { name: '용의 둥지', icon: '🐉', n: 20, gifts: 6, floorA: 0x14352f, floorB: 0x2c6e5c, frame: 0xffb020, fog: 0x081a17, top: 0x12352e },
  { name: '은하수 길', icon: '🌌', n: 20, gifts: 7, floorA: 0x120a33, floorB: 0x3a1f7a, frame: 0xb48cff, fog: 0x060314, top: 0x140b38 },
  { name: '거울 왕국', icon: '🪞', n: 21, gifts: 8, floorA: 0x5a6b80, floorB: 0xf4fbff, frame: 0xffcf4a, fog: 0xc4d6e6, top: 0xe6f2fb },
];
// 탈출 상금: 1단계 1만부터 마지막 단계 1억까지 단계마다 같은 배율로 커진다 (앞 두 자리만 남긴다)
LEVELS.forEach((L, i) => { const v = 1e4 * 1e4 ** (i / (LEVELS.length - 1)), u = 10 ** (Math.floor(Math.log10(v) + 1e-9) - 1); L.reward = Math.round(v / u) * u; });

export function rng(seed) { let s = seed % 2147483647 || 1; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
export const newSeed = () => 1 + Math.floor(Math.random() * 2147483000);

export class Maze {
  constructor(level, seed, size) {
    const L = LEVELS[level], n = (this.n = size || L.n), N = n * n, rnd = rng(seed);
    for (let i = 0; i < 5; i++) rnd();
    const pick = (a) => a[Math.floor(rnd() * a.length)];
    this.walls = new Uint8Array(N).fill(15); // 방향마다 1비트
    this.things = new Uint8Array(N); this.arrows = new Uint8Array(N); this.marks = new Uint8Array(N * 4);
    this.start = 0;
    // 한 줄로 파고들다 막히면 되돌아오기
    const seen = new Uint8Array(N), stack = [0]; seen[0] = 1;
    while (stack.length) {
      const c = stack.at(-1), go = [0, 1, 2, 3].filter((s) => { const q = this.next(c, s); return q >= 0 && !seen[q]; });
      if (!go.length) { stack.pop(); continue; }
      const s = pick(go), q = this.next(c, s); this.open(c, s); seen[q] = 1; stack.push(q);
    }
    // 벽 몇 개를 더 터서 빙 돌아오는 길을 만든다
    for (let k = 0; k < Math.round(n * 0.5); k++) this.open(Math.floor(rnd() * N), Math.floor(rnd() * 4));
    // 출구: 가장자리 칸 중 제일 먼 곳
    const d = this.distances(0); let far = -1;
    for (let c = 0; c < N; c++) if ([0, 1, 2, 3].some((s) => this.next(c, s) < 0) && (far < 0 || d[c] > d[far])) far = c;
    this.exit = far; this.exitSide = pick([0, 1, 2, 3].filter((s) => this.next(far, s) < 0));
    this.toExit = this.distances(far);
    // 선물은 막다른 길부터, 코인은 나머지 칸 셋 중 하나쯤
    const free = Array.from({ length: N }, (_, c) => c).filter((c) => c !== this.start && c !== far).sort((a, b) => this.ways(a) - this.ways(b) || a - b);
    const dead = free.filter((c) => this.ways(c) === 1);
    for (let k = 0; k < L.gifts; k++) this.things[pick(dead.filter((c) => !this.things[c])) ?? pick(free)] = GIFT;
    for (const c of free) if (!this.things[c] && rnd() < 0.35) this.things[c] = COIN;
  }
  next(c, s) { const x = (c % this.n) + DX[s], z = Math.floor(c / this.n) + DZ[s]; return x < 0 || z < 0 || x >= this.n || z >= this.n ? -1 : z * this.n + x; }
  wall(c, s) { return (this.walls[c] >> s) & 1; }
  ways(c) { return 4 - [0, 1, 2, 3].filter((s) => this.wall(c, s)).length; }
  // 벽을 튼다. 바깥 벽이거나 이미 뚫렸으면 false
  open(c, s) {
    const q = this.next(c, s); if (q < 0 || !this.wall(c, s)) return false;
    this.walls[c] &= ~(1 << s); this.walls[q] &= ~(1 << ((s + 2) % 4));
    this.marks && (this.marks[c * 4 + s] = this.marks[q * 4 + ((s + 2) % 4)] = 0);
    if (this.toExit) this.toExit = this.distances(this.exit);
    return true;
  }
  distances(from) {
    const d = new Int32Array(this.n * this.n).fill(-1), q = [from]; d[from] = 0;
    for (const c of q) for (let s = 0; s < 4; s++) if (!this.wall(c, s)) { const e = this.next(c, s); if (d[e] < 0) { d[e] = d[c] + 1; q.push(e); } }
    return d;
  }
  // 이 칸에서 출구로 가는 방향
  way(c) {
    if (c === this.exit) return this.exitSide;
    return [0, 1, 2, 3].find((s) => !this.wall(c, s) && this.toExit[this.next(c, s)] === this.toExit[c] - 1);
  }
  cell(x, z) { const f = (v) => Math.min(this.n - 1, Math.max(0, Math.floor(v))); return f(z) * this.n + f(x); }

  // p={x,z}를 옮긴다. 부딪힌 벽 방향을 돌려준다 (없으면 -1)
  move(p, dx, dz) {
    const steps = Math.ceil(Math.hypot(dx, dz) / 0.1); let hit = -1;
    for (let i = 0; i < steps; i++) { p.x += dx / steps; p.z += dz / steps; const h = this.push(p); if (h >= 0) hit = h; }
    return hit;
  }
  push(p) {
    const R = RADIUS, clamp = () => {
      let h = -1; const c = this.cell(p.x, p.z), cx = c % this.n, cz = Math.floor(c / this.n);
      if (this.wall(c, 0) && p.x > cx + 1 - R) { p.x = cx + 1 - R; h = 0; } if (this.wall(c, 2) && p.x < cx + R) { p.x = cx + R; h = 2; }
      if (this.wall(c, 1) && p.z > cz + 1 - R) { p.z = cz + 1 - R; h = 1; } if (this.wall(c, 3) && p.z < cz + R) { p.z = cz + R; h = 3; }
      return h;
    };
    const h = clamp(), gx = Math.round(p.x), gz = Math.round(p.z), d = Math.hypot(p.x - gx, p.z - gz);
    if (d < R && d > 1e-6) { p.x = gx + ((p.x - gx) * R) / d; p.z = gz + ((p.z - gz) * R) / d; clamp(); } // 기둥
    return h;
  }
  // 바라보는 쪽의 첫 벽
  facing(p) {
    const vx = Math.cos(p.a), vz = Math.sin(p.a); let c = this.cell(p.x, p.z);
    for (;;) {
      const cx = c % this.n, cz = Math.floor(c / this.n);
      const tx = Math.abs(vx) < 1e-6 ? 1e9 : (cx + (vx > 0) - p.x) / vx, tz = Math.abs(vz) < 1e-6 ? 1e9 : (cz + (vz > 0) - p.z) / vz;
      const side = tx < tz ? (vx > 0 ? 0 : 2) : vz > 0 ? 1 : 3;
      if (this.wall(c, side)) return { c, side, dist: Math.min(tx, tz) };
      c = this.next(c, side);
    }
  }
  spawn() {
    const s = [0, 1, 2, 3].find((k) => !this.wall(this.start, k));
    return { x: (this.start % this.n) + 0.5, z: Math.floor(this.start / this.n) + 0.5, a: (s * Math.PI) / 2, p: 0, walk: 0 };
  }
  // 셰이더가 읽는 표: R=벽|문|물건|화살표, G·B=면마다 붙은 스티커, A=바닥 그림(라이벌의 함정과 안전지대)
  encode() {
    const N = this.n * this.n, o = new Uint16Array(N * 4), m = this.marks;
    for (let c = 0; c < N; c++) {
      o[c * 4] = this.walls[c] | (c === this.exit ? 16 << this.exitSide : 0) | (this.things[c] << 8) | (this.arrows[c] << 12);
      o[c * 4 + 1] = m[c * 4] | (m[c * 4 + 1] << 8); o[c * 4 + 2] = m[c * 4 + 2] | (m[c * 4 + 3] << 8); o[c * 4 + 3] = this.tiles?.[c] || 0;
    }
    return o;
  }
}

export const turnTo = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
// 저절로 출구까지 걷기 (메뉴 뒤 배경과 테스트에서 쓴다). 문에 닿으면 true
export function autopilot(maze, p, dt, speed) {
  const c = maze.cell(p.x, p.z), s = maze.way(c), k = c === maze.exit ? 0.5 : 1;
  const tx = (c % maze.n) + 0.5 + DX[s] * k - p.x, tz = Math.floor(c / maze.n) + 0.5 + DZ[s] * k - p.z, diff = turnTo(p.a, Math.atan2(tz, tx));
  p.a += Math.sign(diff) * Math.min(Math.abs(diff), dt * speed * 1.6);
  if (Math.abs(diff) > 0.35) return false;
  p.walk += dt * speed;
  return maze.move(p, Math.cos(p.a) * speed * dt, Math.sin(p.a) * speed * dt) === maze.exitSide && c === maze.exit;
}
