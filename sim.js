// 게임 규칙과 물리. 화면과 무관해서 node로도 돌릴 수 있다 (test.mjs).
import { courses, obstacleAt, RAFT_R } from './course.js';

export const DT = 1 / 60;
const THRUST = 8.5, DRAG = 0.8, CURRENT = 0.9, GRAVITY = 18;
const WALK = 2.6;              // 튜브 둘레를 도는 속도 (rad/s)
const APART = 0.75;            // 두 사람 사이 최소 각도
const GAS_USE = 0.4, GAS_FILL = 0.3;
const COAST = 0.6;             // 안 밀 때 grip이 듣는 정도
const TURBO = 4, BOOST_SPEED = 19;
const HURTS = new Set(['spike', 'ball', 'throw']), PENGUINS = new Set(['waddle', 'belly']);
export const hurts = (o) => HURTS.has(o.type);
export const MAX_HEARTS = 3, HEART_LIMIT = 10; // 물약으로 늘릴 수 있는 한계

export const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export class Sim {
  // authority=false 는 온라인 손님: 움직임만 미리 계산하고, 하트·체크포인트는 방장이 정한다.
  // grip: 튜브가 덜 미끄러운 정도 (0 = 기본)
  // map: 0 강, 1 눈썰매
  constructor(authority = true, grip = 0, map = 0) {
    const course = this.course = courses[map];
    this.authority = authority; this.grip = grip;
    this.t = 0; this.clock = 0;
    this.mode = 'count'; this.modeT = 3;
    this.hearts = this.maxHearts = MAX_HEARTS; this.cp = 0; this.falls = 0;
    this.taken = course.potatoes.map(() => false);
    this.coins = course.coins.map(() => false); // 한 판에 한 번만 먹을 수 있다
    this.events = [];
    this.players = [0, 1].map(() => ({ phi: 0, gas: 1, fart: false, dir: 0, want: false, dry: false }));
    this.place();
  }
  emit(type, data) { if (this.authority) this.events.push({ type, ...data }); }

  place() {
    const course = this.course;
    const p = course.at(course.stages[this.cp].s);
    Object.assign(this, { x: p.x, y: p.y, z: p.z, vx: 0, vy: 0, vz: 0, th: p.h, w: 0, s: course.stages[this.cp].s, d: 0, air: false, inv: 2, turbo: 0, boosted: 0 });
    this.players[0].phi = Math.PI - 0.5; this.players[1].phi = Math.PI + 0.5;
    for (const q of this.players) { q.gas = 1; q.dry = false; }
    course.potatoes.forEach((q, i) => { if (q.s > this.s) this.taken[i] = false; });
  }

  input(i, dir, fart) { this.players[i].dir = dir; this.players[i].want = fart; }

  step() {
    this.t += DT; this.modeT -= DT;
    if (this.mode === 'done') { this.physics(false); return; }
    if (this.mode === 'count') {
      this.walk();
      if (this.modeT <= 0 && this.authority) { this.mode = 'run'; this.emit('go'); }
      return;
    }
    this.clock += DT;
    if (this.mode === 'over') { if (this.modeT <= 0 && this.authority) this.respawn(); return; }
    if (this.mode === 'fall') {
      this.vy -= GRAVITY * DT; this.x += this.vx * DT; this.y += this.vy * DT; this.z += this.vz * DT; this.th += this.w * DT;
      if (this.modeT <= 0 && this.authority && !this.loseHeart()) this.respawn();
      return;
    }
    this.walk();
    this.physics(true);
  }

  walk() {
    const P = this.players;
    for (let i = 0; i < 2; i++) {
      if (!P[i].dir) continue;
      // 오른쪽 = 뒤에 있을 때 화면 오른쪽으로 감
      P[i].phi = wrap(P[i].phi - P[i].dir * WALK * DT);
      const gap = wrap(P[1 - i].phi - P[i].phi);
      if (Math.abs(gap) < APART) P[1 - i].phi = wrap(P[i].phi + (gap < 0 ? -APART : APART)); // 친구를 밀어낸다
    }
  }

  physics(play) {
    const c = this.course, r = this;
    let ax = 0, az = 0;
    for (const p of r.players) {
      if (r.turbo > 0) { p.gas = 1; p.dry = false; }
      p.fart = play && p.want && !p.dry && p.gas > 0;
      if (p.fart) {
        p.gas -= GAS_USE * DT;
        if (p.gas <= 0) { p.gas = 0; p.dry = true; } // 다 쓰면 조금 찰 때까지 못 뀐다
        const a = r.th + p.phi;
        ax -= Math.cos(a) * THRUST; az -= Math.sin(a) * THRUST;
      } else {
        p.gas = Math.min(1, p.gas + GAS_FILL * DT);
        if (p.gas > 0.2) p.dry = false;
      }
    }
    r.turbo = Math.max(0, r.turbo - DT); r.inv = Math.max(0, r.inv - DT); r.boosted = Math.max(0, r.boosted - DT);

    const i0 = Math.max(0, Math.min(c.n - 2, Math.floor(r.s)));
    const hx = Math.cos(c.h[i0]), hz = Math.sin(c.h[i0]);
    if (r.grip && !r.air && !r.boosted) {
      const m = Math.hypot(ax, az);
      if (m > 1) {
        // 옆으로 흐르던 속도를 미는 방향으로 돌린다. 그냥 없애면 장애물을 피하기가 더 어려워진다
        const ux = ax / m, uz = az / m, side = r.vz * ux - r.vx * uz, slip = side * Math.min(1, r.grip * DT);
        r.vx += uz * slip + ux * Math.abs(slip); r.vz += -ux * slip + uz * Math.abs(slip);
      } else {
        // 안 밀 때는 강 옆으로 흘러가는 것만 줄인다
        const slip = (r.vz * hx - r.vx * hz) * r.grip * COAST * DT;
        r.vx += hz * slip; r.vz -= hx * slip;
      }
    }
    if (r.air) { ax *= 0.4; az *= 0.4; }
    else {
      const slope = c.y[i0 + 1] - c.y[i0], push = CURRENT - slope * (slope < 0 ? c.pull : 8); // 물살 + 비탈
      ax += hx * push; az += hz * push;
      if (c.boost[i0] && play) {
        const v = r.vx * hx + r.vz * hz;
        if (v < BOOST_SPEED) { ax += hx * 45; az += hz * 45; }
        if (!r.boosted) r.emit('boost');
        r.boosted = 1;
      }
    }
    const drag = r.air || r.boosted > 0 ? 0.15 : DRAG;
    r.vx += (ax - r.vx * drag) * DT; r.vz += (az - r.vz * drag) * DT;
    r.w *= 1 - 1.5 * DT;
    r.x += r.vx * DT; r.z += r.vz * DT; r.th = wrap(r.th + r.w * DT);

    const L = c.locate(r.x, r.z, r.s);
    r.s = L.s; r.d = L.d;
    this.edges(L, play);
    this.vertical(L.i, play);
    if (this.mode !== 'run') return;
    this.hits();
    this.progress();
  }

  edges(L) {
    const c = this.course, r = this, i = L.i, nx = -Math.sin(c.h[i]), nz = Math.cos(c.h[i]);
    const side = Math.sign(L.d), wall = side > 0 ? c.wr[i] : c.wl[i], lim = c.hw[i] - RAFT_R;
    const over = Math.abs(L.d) - lim;
    if (c.gap[i]) return;
    if (wall && over > 0) {
      const push = Math.min(over, 0.35) * side;
      r.x -= nx * push; r.z -= nz * push; r.d -= push;
      const vn = (r.vx * nx + r.vz * nz) * side;
      if (vn > 0) {
        r.vx -= nx * side * vn * 1.5; r.vz -= nz * side * vn * 1.5;
        r.w -= side * 0.04 * (r.vx * nz - r.vz * nx) * Math.min(vn, 6);
        if (vn > 2) r.emit('bounce', { v: vn });
      }
    }
    if (L.s < 3) { r.x += Math.cos(c.h[0]) * (3 - L.s) * 0.2; r.vx = Math.max(0, r.vx); }
    if (L.s > c.n - 5) { r.vx *= 0.8; r.vz *= 0.8; }
    if (!wall && Math.abs(L.d) > c.hw[i] && !r.air) this.fall();
  }

  vertical(i) {
    const c = this.course, r = this;
    const f = Math.max(0, Math.min(1, r.s - i)), j = Math.min(c.n - 1, i + 1);
    const ground = c.y[i] + (c.y[j] - c.y[i]) * f;
    if (c.gap[i]) {
      if (!r.air) { r.air = true; r.vy = 0.31 * Math.hypot(r.vx, r.vz) * (c.ramp[Math.max(0, i - 3)] ? 1 : 0); }
      r.vy -= GRAVITY * DT; r.y += r.vy * DT;
      if (r.y < c.y[i] - 9) this.fall();
    } else if (r.air) {
      r.vy -= GRAVITY * DT; r.y += r.vy * DT;
      if (r.y < ground - 1.4) { r.vx *= -0.3; r.vz *= -0.3; this.fall(); } // 절벽에 꽝
      else if (r.y <= ground) { r.y = ground; r.air = false; r.vy = 0; r.emit('land'); }
    } else r.y = ground;
  }

  hits() {
    const r = this;
    for (const [i, o] of r.course.obstacles.entries()) {
      if (o.s !== undefined && Math.abs(o.s - r.s) > 14) continue;
      const p = obstacleAt(r.course, o, r.t);
      if (Math.abs(p.s - r.s) > 14 || r.y > p.y + 2.5) continue;
      if (o.type === 'rotor') this.hitArm(o, p);
      const dx = r.x - p.x, dz = r.z - p.z, dist = Math.hypot(dx, dz) || 0.01, min = o.r + RAFT_R;
      if (dist >= min) continue;
      const nx = dx / dist, nz = dz / dist;
      r.x = p.x + nx * min; r.z = p.z + nz * min;
      const vn = r.vx * nx + r.vz * nz, hurt = hurts(o), penguin = PENGUINS.has(o.type);
      const kick = hurt ? 9 : penguin ? 7 : 3;
      if (vn < kick) { r.vx += nx * (kick - vn); r.vz += nz * (kick - vn); }
      r.w += (r.vx * nz - r.vz * nx) * 0.12;
      if (hurt && r.inv <= 0) this.hurt();
      else if (penguin && vn < kick) { r.w += Math.sign(r.w || 1) * 1.5; r.emit('penguin', { i }); } // 부딪히면 빙글
      else r.emit('bounce', { v: Math.abs(vn) + 3 });
    }
  }

  hitArm(o, p) {
    const r = this, a = r.t * o.w, ux = Math.cos(a), uz = Math.sin(a);
    const dx = r.x - p.x, dz = r.z - p.z;
    const along = Math.max(-o.arm, Math.min(o.arm, dx * ux + dz * uz));
    const qx = dx - ux * along, qz = dz - uz * along, dist = Math.hypot(qx, qz) || 0.01, min = 0.5 + RAFT_R;
    if (dist >= min) return;
    const nx = qx / dist, nz = qz / dist;
    r.x += nx * (min - dist); r.z += nz * (min - dist);
    const armV = o.w * along * (-uz * nx + ux * nz) + 2;
    const vn = r.vx * nx + r.vz * nz;
    if (vn < armV) { r.vx += nx * (armV - vn); r.vz += nz * (armV - vn); r.w += o.w * 0.3; if (armV - vn > 3) r.emit('bounce', { v: armV - vn }); }
  }

  progress() {
    const r = this, course = r.course;
    if (!r.authority) return;
    course.coins.forEach((q, i) => {
      if (r.coins[i] || Math.hypot(q.x - r.x, q.z - r.z) > RAFT_R + 0.9 || Math.abs(r.y - q.y) > 3) return;
      r.coins[i] = true; r.emit('coin', { i });
    });
    course.potatoes.forEach((q, i) => {
      if (r.taken[i] || Math.hypot(q.x - r.x, q.z - r.z) > RAFT_R + 1.2) return;
      r.taken[i] = true; r.turbo = TURBO; r.emit('potato', { i });
    });
    const next = course.stages[r.cp + 1];
    if (next && r.s >= next.s && !r.air) { r.cp++; r.hearts = r.maxHearts; r.emit('cp', { n: r.cp }); }
    if (r.s >= course.finish && !r.air) { r.mode = 'done'; r.emit('done'); }
  }

  get canDrink() { return this.mode === 'run' && this.maxHearts < HEART_LIMIT; }
  // 하트 물약: 이번 판 동안 하트 한 칸 추가
  drink() {
    if (!this.authority || !this.canDrink) return;
    this.maxHearts++; this.hearts++; this.emit('potion');
  }

  hurt() {
    if (!this.authority) return;
    this.inv = 1.8;
    this.emit('hurt');
    this.loseHeart();
  }
  fall() {
    if (!this.authority || this.mode !== 'run') return;
    this.mode = 'fall'; this.modeT = 1.3; this.falls++;
    for (const p of this.players) p.fart = false;
    this.emit('fall');
  }
  // 하트가 다 없어지면 true
  loseHeart() {
    if (--this.hearts > 0) return false;
    this.mode = 'over'; this.modeT = 2.5;
    for (const p of this.players) p.fart = false;
    this.emit('over');
    return true;
  }
  respawn() {
    if (this.hearts <= 0) { this.cp = Math.max(0, this.cp - 1); this.hearts = this.maxHearts; } // 한 구간 뒤로
    this.place();
    this.mode = 'run';
    this.emit('respawn');
  }

  // --- 온라인: 방장 → 손님 상태 ---
  pack() {
    const f = (v) => Math.round(v * 1000) / 1000;
    return {
      t: f(this.t), c: f(this.clock), m: this.mode, mt: f(this.modeT), h: this.hearts, mh: this.maxHearts, cp: this.cp, fl: this.falls,
      b: [this.x, this.y, this.z, this.vx, this.vy, this.vz, this.th, this.w, this.s, this.inv, this.turbo, this.boosted].map(f), a: this.air ? 1 : 0,
      p: this.players.map((q) => [f(q.phi), f(q.gas), q.want ? 1 : 0, q.dir, q.dry ? 1 : 0]),
      k: this.taken.map((v) => (v ? 1 : 0)).join(''), n: this.coins.map((v) => (v ? 1 : 0)).join(''),
    };
  }
  // me = 내 자리. 내 입력은 화면에 바로 반영돼 있으므로 되돌리지 않고 살짝만 맞춘다.
  unpack(m, me) {
    const [x, y, z, vx, vy, vz, th, w, s, inv, turbo, boosted] = m.b;
    const lag = Math.max(0, Math.min(0.3, this.t - m.t));
    const ex = x + vx * lag - this.x, ez = z + vz * lag - this.z;
    const snap = m.m !== this.mode || Math.hypot(ex, ez) > 5;
    const k = snap ? 1 : 0.3;
    this.x += ex * k; this.z += ez * k;
    this.vx += (vx - this.vx) * (snap ? 1 : 0.5); this.vz += (vz - this.vz) * (snap ? 1 : 0.5);
    this.th = wrap(this.th + wrap(th - this.th) * k); this.w = w;
    if (snap || m.a !== (this.air ? 1 : 0)) { this.y = y; this.vy = vy; this.air = !!m.a; }
    if (snap) this.s = s;
    const late = m.t + 0.06 - this.t;
    this.t += Math.abs(late) > 0.4 ? late : late * 0.1;
    Object.assign(this, { clock: m.c, mode: m.m, modeT: m.mt, hearts: m.h, maxHearts: m.mh, cp: m.cp, falls: m.fl, inv, turbo, boosted });
    m.p.forEach(([phi, gas, want, dir, dry], i) => {
      const p = this.players[i];
      p.phi = wrap(p.phi + wrap(phi - p.phi) * (snap ? 1 : i === me ? 0.15 : 0.5));
      p.gas = gas; p.dry = !!dry;
      if (i !== me) { p.want = !!want; p.dir = dir; }
    });
    this.taken = [...m.k].map((v) => v === '1'); this.coins = [...m.n].map((v) => v === '1');
  }
}
