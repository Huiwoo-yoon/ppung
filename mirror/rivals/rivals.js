// 거울 라이벌 규칙. 화면과 무관해서 node로도 돌릴 수 있다.
// 온라인에서는 각자 자기 캐릭터(local)만 계산하고, 맞았는지는 맞는 쪽이 정한다. 라운드의 끝은 방장(boss)이 정한다.
import { Maze, LEVELS, DX, DZ, RADIUS, rng, turnTo } from '../maze.js';
import { GUNS } from './guns.js';

const num = (v) => (Number.isInteger(v) && v >= 0 ? v : 0);
export const DT = 1 / 60, N = 13, HP = 100, WIN = 5, LONG = 60, SPEED = 2.5, REST = 8;
// 함정 20가지. per 도는 시간(초), on 켜져 있는 시간. per가 없으면 늘 있고, 한 번 밟으면 again초 쉰다
// area: 그 칸만이 아니라 둘레 area칸까지 (벽에 막히지 않은 곳만)
export const TRAPS = [
  { id: 'fire', icon: '🔥', name: '불기둥', tip: '불이 꺼졌을 때 지나가요', per: 5, on: 1.8, dmg: 9, again: 0.4, c: 0xff6a1f },
  { id: 'shock', icon: '⚡', name: '전기 바닥', tip: '찌릿! 못 움직여요', per: 6, on: 1.5, dmg: 10, again: 1.2, stun: 0.6, c: 0xfff14d },
  { id: 'ice', icon: '🧊', name: '얼음 덫', tip: '꽁꽁 얼어요', again: 6, dmg: 5, freeze: 1.5, c: 0xbfeaff },
  { id: 'hole', icon: '🕳️', name: '구멍', tip: '빠지면 처음 자리로 가요', per: 7, on: 2, again: 1, dmg: 15, home: true, c: 0x222222 },
  { id: 'warp', icon: '🌀', name: '소용돌이 문', tip: '아무 데로나 가요', again: 4, warp: true, c: 0x9a6bff },
  { id: 'banana', icon: '🍌', name: '바나나 껍질', tip: '쭉 미끄러져요', again: 4, slip: 0.9, dmg: 3, c: 0xffe14d },
  { id: 'fart', icon: '💨', name: '방귀 구름', tip: '앞이 안 보여요', per: 6, on: 3, again: 0.5, fog: 2.5, area: 1, c: 0x9bdc4a },
  { id: 'ink', icon: '🦑', name: '먹물 오징어', tip: '화면이 까매져요', again: 7, ink: 3.5, dmg: 3, c: 0x1a1024 },
  { id: 'mine', icon: '💣', name: '지뢰', tip: '밟으면 펑!', again: 9, dmg: 30, push: 7, c: 0xff5a1f },
  { id: 'web', icon: '🕸️', name: '거미줄', tip: '끈적끈적 느려져요', again: 0.3, slow: 0.6, c: 0xffffff },
  { id: 'snap', icon: '🪤', name: '쥐덫', tip: '발이 묶여요. 쏠 수는 있어요', again: 6, dmg: 10, root: 1.6, c: 0xc98a4b },
  { id: 'twist', icon: '🌪️', name: '회오리', tip: '빙글빙글 돌아요', per: 7, on: 3, again: 1, spin: 1, c: 0xcfe6ff },
  { id: 'spike', icon: '🦔', name: '고슴도치 가시', tip: '가시가 쑥 올라와요', per: 3, on: 0.9, again: 0.8, dmg: 16, c: 0x8a6a4a },
  { id: 'pull', icon: '🧲', name: '자석 바닥', tip: '끌려가요', per: 6, on: 2.5, again: 0.1, dmg: 0.6, area: 2, suck: 1.6, c: 0xff4d4d },
  { id: 'spring', icon: '🦘', name: '점프대', tip: '뒤로 튕겨 나가요', again: 1.5, dmg: 4, push: 11, c: 0x4fe08a },
  { id: 'flip', icon: '🙃', name: '거꾸로 바닥', tip: '왼쪽 오른쪽이 바뀌어요', again: 6, flip: 4, c: 0xff9ad5 },
  { id: 'sleep', icon: '💤', name: '졸음 가루', tip: '꾸벅꾸벅 느려져요', per: 8, on: 3, again: 4, sleep: 2.5, c: 0x9fb4ff },
  { id: 'soap', icon: '🫧', name: '비눗방울', tip: '갇혀서 못 쏴요', again: 6, bubble: 2.5, c: 0xbfe9ff },
  { id: 'cross', icon: '🎆', name: '십자 폭죽', tip: '네 방향으로 터져요', per: 6, on: 0.6, again: 1, dmg: 20, area: 2, c: 0xff5fc8 },
  { id: 'ghost', icon: '👻', name: '총알 도둑', tip: '총알을 다 가져가요', again: 8, dmg: 2, steal: true, c: 0xe8e0ff },
];
const FX = ['stun', 'freeze', 'root', 'slow', 'bubble', 'burn', 'fog', 'ink', 'flip', 'sleep', 'spin', 'slip'];

// 벽을 많이 튼 미로 + 안전지대 다섯 칸(네 귀퉁이와 가운데) + 함정 스무 칸
export function arena(seed) {
  const r = rng(seed); for (let i = 0; i < 7; i++) r();
  const theme = Math.floor(r() * LEVELS.length), m = new Maze(theme, seed, N), C = N * N;
  m.theme = theme; m.toExit = null; m.exit = -1; m.things.fill(0);
  for (let k = 0; k < C * 0.6; k++) m.open(Math.floor(r() * C), Math.floor(r() * 4));
  m.safe = [0, C - 1, N - 1, C - N, (C - 1) / 2]; m.traps = []; m.tiles = new Uint8Array(C); m.trapAt = new Int8Array(C).fill(-1);
  const near = (a, b) => Math.abs((a % N) - (b % N)) + Math.abs(Math.floor(a / N) - Math.floor(b / N)) < 2, order = Array.from({ length: C }, (_, c) => c);
  for (let i = C - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  for (const c of order) { // 서로 붙지 않게, 안전지대 바로 옆도 비워 둔다
    if (m.traps.length === TRAPS.length) break;
    if (![...m.safe, ...m.traps.map((t) => t.c)].some((q) => near(q, c))) { m.trapAt[c] = m.traps.length; m.traps.push({ c, x: (c % N) + 0.5, z: Math.floor(c / N) + 0.5, off: r() * 8 }); }
  }
  return m;
}
export const mid = (c) => ({ x: (c % N) + 0.5, z: Math.floor(c / N) + 0.5 });
export const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
// 곧게 갈 때 막는 벽의 방향. 없으면 -1 (한 번에 한 칸보다 짧게 움직일 것)
export function block(m, x, z, nx, nz) {
  const c = m.cell(x, z), cx = Math.floor(x), cz = Math.floor(z), qx = Math.floor(nx), qz = Math.floor(nz);
  if (qx !== cx) { const s = nx > x ? 0 : 2; if (m.wall(c, s)) return s; }
  if (qz !== cz) { const s = nz > z ? 1 : 3; if (m.wall(qx !== cx ? m.cell(nx, z) : c, s)) return s; }
  return -1;
}
export function sees(m, a, b) {
  const d = dist(a, b), k = Math.ceil(d / 0.1) || 1, dx = (b.x - a.x) / k, dz = (b.z - a.z) / k;
  for (let i = 0; i < k; i++) if (block(m, a.x + dx * i, a.z + dz * i, a.x + dx * (i + 1), a.z + dz * (i + 1)) >= 0) return false;
  return true;
}

export class Rivals {
  // list: [{id, char, name, local, bot, guns: {무기 id: 산 횟수}}]
  constructor(list, seed, boss = true) {
    this.m = arena(seed); this.boss = boss; this.shots = []; this.events = []; this.out = []; this.score = {}; this.round = 0; this.sid = 0;
    this.players = list.map((p, i) => ({ ...p, home: this.m.safe[i], gun: 0, walk: 0, p: 0, ctl: { f: 0, r: 0, fire: false } })); for (const p of list) this.score[p.id] = 0;
    this.next();
  }
  get(id) { return this.players.find((p) => p.id === id); }
  emit(type, o = {}) { this.events.push({ type, ...o }); }
  owns(p, i) { return !i || p.guns?.[GUNS[i].id] > 0; }
  mag(p, i) { return GUNS[i].mag * (i ? p.guns?.[GUNS[i].id] || 0 : 1); }
  state(p) { return { k: 'p', id: p.id, n: this.round, x: +p.x.toFixed(3), z: +p.z.toFixed(3), a: +p.a.toFixed(2), hp: Math.ceil(p.hp), g: p.gun, d: p.dead ? 1 : 0, s: p.safe ? 1 : 0 }; }
  next() {
    this.round++; this.mode = 'count'; this.wait = 3; this.t = 0; this.shots = []; this.quiet = 0;
    for (const p of this.players) {
      Object.assign(p, mid(p.home), { hp: HP, dead: !!p.left, a: ([0, 1, 2, 3].find((s) => !this.m.wall(p.home, s)) * Math.PI) / 2, // 길이 난 쪽을 보고 시작
        kx: 0, kz: 0, cool: 0, load: 0, rest: REST, tired: false, safe: true, guard: 1.5, ammo: GUNS.map((_, i) => this.mag(p, i)), trapCool: TRAPS.map(() => 0), burnBy: null });
      for (const k of FX) p[k] = 0; p.tx = p.x; p.tz = p.z; p.ta = p.a;
    }
    this.emit('round');
  }
  get sudden() { return this.t > LONG; } // 60초가 지나면 안전지대가 닫히고 모두 조금씩 아프다
  // 0 없음, 1 쉬는 중, 2 곧 켜짐, 3 켜짐
  trapState(i) {
    const o = TRAPS[i]; if (!o.per) return 3; if (this.mode !== 'run') return 1;
    const f = (this.t + this.m.traps[i].off) % o.per; return f > o.per - o.on ? 3 : f > o.per - o.on - 1 ? 2 : 1;
  }
  tiles() { const T = this.m.tiles; T.fill(0); if (!this.sudden) for (const c of this.m.safe) T[c] = 32; this.m.traps.forEach((q, i) => { T[q.c] = (i + 1) | ((TRAPS[i].per ? this.trapState(i) : 1) << 5); }); return T; }

  hurt(p, n, by, why, soft) {
    if (!p.local || p.dead || this.mode !== 'run' || p.safe || p.guard > 0) return false;
    p.hp -= n; if (n) this.emit('hurt', { id: p.id, by, why, n, soft });
    if (n && !soft && by && by !== p.id) this.out.push({ k: 'hit', id: p.id, by, n });
    if (p.hp <= 0) { p.hp = 0; p.dead = true; this.emit('ko', { id: p.id, by, why }); this.out.push({ k: 'ko', id: p.id, by, why, n: this.round }); }
    return true;
  }
  // 무기나 함정 o가 주는 나쁜 효과. (dx, dz)는 밀리는 방향
  curse(p, o, by, dx, dz) {
    for (const k of FX) if (o[k]) p[k] = Math.max(p[k], o[k]);
    if (o.burn) p.burnBy = by;
    if (o.push) { const d = Math.hypot(dx, dz) || 1; p.kx = (dx / d) * o.push; p.kz = (dz / d) * o.push; }
  }
  canFire(p) { return this.mode === 'run' && !p.dead && !(p.safe && !this.sudden) && p.cool <= 0 && p.load <= 0 && p.bubble <= 0 && p.freeze <= 0 && p.stun <= 0; }
  reload(p) { if (p.load > 0 || p.dead || p.ammo[p.gun] >= this.mag(p, p.gun)) return; p.load = GUNS[p.gun].rel; this.emit('reload', { id: p.id }); }
  pick(p, i) { if (i === p.gun || !GUNS[i] || !this.owns(p, i)) return false; p.gun = i; p.load = 0; p.cool = Math.max(p.cool, 0.2); return true; }
  shoot(p) {
    if (!this.canFire(p)) return false;
    if (p.ammo[p.gun] < 1) { this.reload(p); return false; }
    const G = GUNS[p.gun]; p.ammo[p.gun]--; p.cool = G.cool; p.guard = 0;
    const s = { k: 's', id: p.id, g: p.gun, x: +p.x.toFixed(3), z: +p.z.toFixed(3), a: +p.a.toFixed(4), n: this.round }; this.out.push(s); this.launch(s);
    if (p.ammo[p.gun] < 1) this.reload(p);
    return true;
  }
  launch({ id, g, x, z, a }) {
    const G = GUNS[g]; this.emit('shoot', { id, g, x, z });
    if (G.near) { // 주먹
      for (const q of this.players) { const d = Math.hypot(q.x - x, q.z - z); if (q.id !== id && !q.dead && d < G.near && Math.abs(turnTo(a, Math.atan2(q.z - z, q.x - x))) < 0.8 && sees(this.m, { x, z }, q)) this.strike(q, G, id, Math.cos(a), Math.sin(a), g); }
      return;
    }
    if (!G.v) return this.beam(id, g, x, z, a);
    const k = G.n || 1; for (let i = 0; i < k; i++) { const b = a + (i - (k - 1) / 2) * (G.fan || 0); this.shots.push({ sid: ++this.sid, id, g, x, z, vx: Math.cos(b) * G.v, vz: Math.sin(b) * G.v, b: G.b, life: 3, r: G.r || 0.05 }); }
  }
  // 바로 닿는 빛줄기. 지나간 자리를 점으로 알려 준다
  beam(id, g, x, z, a) {
    const G = GUNS[g], h = 0.08, path = []; let vx = Math.cos(a) * h, vz = Math.sin(a) * h, b = G.b;
    for (let i = 0; i < 700; i++) {
      const s = block(this.m, x, z, x + vx, z + vz);
      if (s >= 0) { if (b-- <= 0) break; if (DX[s]) vx = -vx; if (DZ[s]) vz = -vz; continue; }
      x += vx; z += vz; if (i % 3 === 2) path.push([x, z]);
      const q = this.players.find((o) => o.id !== id && !o.dead && Math.hypot(o.x - x, o.z - z) < 0.27);
      if (q) { this.strike(q, G, id, vx, vz, g); break; }
    }
    this.emit('beam', { id, g, path });
  }
  strike(q, G, by, dx, dz, g, k = 1) { this.emit('smack', { x: q.x, z: q.z, g }); if (this.hurt(q, Math.round(G.dmg * k), by, g) && !q.dead) this.curse(q, G, by, dx, dz); }
  boom(s, G) {
    this.emit('boom', { x: s.x, z: s.z, c: G.c });
    for (const q of this.players) { const d = dist(q, s); if (q.id !== s.id && !q.dead && d < G.blast && (d < 0.4 || sees(this.m, s, q))) this.strike(q, G, s.id, q.x - s.x, q.z - s.z, s.g, 1 - 0.6 * (d / G.blast)); }
  }
  fly(s) {
    const G = GUNS[s.g]; s.life -= DT;
    if (G.home) {
      const q = this.players.filter((o) => o.id !== s.id && !o.dead && sees(this.m, s, o)).sort((a, b) => dist(a, s) - dist(b, s))[0];
      if (q) { const a = Math.atan2(s.vz, s.vx), b = a + Math.max(-G.home * DT, Math.min(G.home * DT, turnTo(a, Math.atan2(q.z - s.z, q.x - s.x)))); s.vx = Math.cos(b) * G.v; s.vz = Math.sin(b) * G.v; }
    }
    const k = Math.ceil((G.v * DT) / 0.1);
    for (let i = 0; i < k; i++) {
      const nx = s.x + (s.vx * DT) / k, nz = s.z + (s.vz * DT) / k;
      if (G.ghost) { if (nx < 0 || nz < 0 || nx > N || nz > N) return true; } else {
        const w = block(this.m, s.x, s.z, nx, nz);
        if (w >= 0) { if (s.b-- <= 0) { if (G.blast) this.boom(s, G); else this.emit('plink', { x: s.x, z: s.z, c: G.c }); return true; } if (DX[w]) s.vx = -s.vx; if (DZ[w]) s.vz = -s.vz; this.emit('bounce', { x: s.x, z: s.z }); continue; }
      }
      s.x = nx; s.z = nz;
      const q = this.players.find((o) => o.id !== s.id && !o.dead && dist(o, s) < 0.27 + s.r);
      if (q) { if (G.blast) this.boom(s, G); else this.strike(q, G, s.id, s.vx, s.vz, s.g); return true; }
    }
    return s.life <= 0;
  }

  trap(p, i) {
    const o = TRAPS[i], q = this.m.traps[i], d = dist(p, q), c = this.m.cell(p.x, p.z), here = c === q.c;
    if (this.trapState(i) !== 3 || (!here && !(o.area && d < o.area + 0.5 && sees(this.m, q, p)))) return;
    if (o.id === 'cross' && !here && Math.abs(p.x - q.x) > 0.5 && Math.abs(p.z - q.z) > 0.5) return;
    if (o.suck && d > 0.1) { const k = (o.suck * DT) / d; this.m.move(p, (q.x - p.x) * k, (q.z - p.z) * k); if (!here) return; }
    if (p.trapCool[i] > 0 || p.guard > 0) return;
    p.trapCool[i] = o.again; this.emit('trap', { id: p.id, i });
    if (o.dmg) this.hurt(p, o.dmg, null, o.id, o.dmg < 1); if (p.dead) return;
    this.curse(p, o, null, o.id === 'spring' ? -Math.cos(p.a) : p.x - q.x, o.id === 'spring' ? -Math.sin(p.a) : p.z - q.z);
    if (o.steal) { p.ammo[p.gun] = 0; this.reload(p); }
    if (o.slip) { const v = Math.hypot(p.mx, p.mz) > 0.1 ? Math.atan2(p.mz, p.mx) : p.a; p.sx = Math.cos(v) * 4.2; p.sz = Math.sin(v) * 4.2; }
    if (o.home) Object.assign(p, mid(p.home));
    if (o.warp) { let k; do k = Math.floor(Math.random() * N * N); while (this.m.trapAt[k] >= 0 || this.m.safe.includes(k)); Object.assign(p, mid(k)); }
  }
  walk(p) {
    for (const k of FX) p[k] = Math.max(0, p[k] - DT);
    for (let i = 0; i < p.trapCool.length; i++) p.trapCool[i] = Math.max(0, p.trapCool[i] - DT);
    p.cool = Math.max(0, p.cool - DT); p.guard = Math.max(0, p.guard - DT);
    if (p.load > 0 && (p.load -= DT) <= 0) { p.load = 0; p.ammo[p.gun] = this.mag(p, p.gun); }
    // 안전지대: 안 아프고 하트가 찬다. 대신 쏠 수 없고, 8초를 다 쓰면 밖에서 쉬어야 다시 열린다
    const inside = this.m.safe.includes(this.m.cell(p.x, p.z)) && !this.sudden;
    p.safe = inside && !p.tired; p.rest = Math.max(0, Math.min(REST, p.rest + (p.safe ? -DT : inside ? 0 : DT))); if (p.rest <= 0) p.tired = true; if (p.rest >= 5) p.tired = false;
    if (p.safe) p.hp = Math.min(HP, p.hp + 9 * DT);
    if (p.burn > 0) this.hurt(p, 6 * DT, p.burnBy, 'burn', true); if (this.sudden) this.hurt(p, 4 * DT, null, 'time', true); if (p.dead) return;
    if (p.spin > 0) p.a += 6 * DT;
    let { f, r } = p.ctl; if (p.flip > 0) { f = -f; r = -r; } const len = Math.hypot(f, r); if (len > 1) { f /= len; r /= len; }
    const stop = p.stun > 0 || p.freeze > 0 || p.root > 0, v = stop ? 0 : SPEED * (p.slow > 0 ? 0.45 : 1) * (p.sleep > 0 ? 0.5 : 1), ox = p.x, oz = p.z;
    p.mx = (f * Math.cos(p.a) - r * Math.sin(p.a)) * v; p.mz = (f * Math.sin(p.a) + r * Math.cos(p.a)) * v;
    const vx = (p.slip > 0 ? p.sx : p.mx) + p.kx, vz = (p.slip > 0 ? p.sz : p.mz) + p.kz; if (vx || vz) this.m.move(p, vx * DT, vz * DT);
    p.kx *= 0.9; p.kz *= 0.9; if (Math.hypot(p.kx, p.kz) < 0.05) p.kx = p.kz = 0;
    p.walk += Math.hypot(p.x - ox, p.z - oz);
    for (let i = 0; i < TRAPS.length && !p.dead; i++) this.trap(p, i);
    if (p.ctl.fire && !p.dead) this.shoot(p);
  }
  step() {
    if (this.mode === 'over') return;
    if (this.mode === 'count') { if ((this.wait -= DT) <= 0) { this.mode = 'run'; this.emit('go'); } return; }
    if (this.mode === 'rest') { if ((this.wait -= DT) <= 0) this.next(); return; }
    this.t += DT;
    for (const p of this.players) if (!p.dead) { if (p.local) this.walk(p); else { const k = 1 - Math.exp(-DT * 14), x = (p.tx - p.x) * k, z = (p.tz - p.z) * k; p.x += x; p.z += z; p.walk += Math.hypot(x, z); p.a += turnTo(p.a, p.ta) * k; } }
    this.shots = this.shots.filter((s) => !this.fly(s));
    if (this.boss) { // 마지막 한 명만 남으면 0.5초 뒤에 라운드 끝. 그사이 같이 쓰러지면 비김
      const up = this.players.filter((p) => !p.dead); this.quiet = up.length < 2 ? this.quiet + DT : 0;
      if (this.quiet > 0.5) { const m = { k: 'end', n: this.round, w: up[0]?.id || '' }; this.finish(m); this.out.push({ ...m, sc: { ...this.score } }); }
    }
  }
  finish({ n, w, sc }) {
    if (n !== this.round || this.mode === 'rest' || this.mode === 'over') return;
    if (sc) for (const p of this.players) this.score[p.id] = num(sc[p.id]); else if (w in this.score) this.score[w]++; // 방장이 보낸 점수가 맞는 점수
    this.mode = Object.values(this.score).some((s) => s >= WIN) ? 'over' : 'rest'; this.wait = 3; this.shots = []; this.emit('end', { w }); if (this.mode === 'over') this.emit('over');
  }
  ranking() { return [...this.players].sort((a, b) => this.score[b.id] - this.score[a.id]); }
  // 친구가 보낸 것. 이상한 값은 버린다
  recv(m) {
    const p = this.get(m.id); if (m.k === 'end') { if (!this.boss && Number.isInteger(m.n) && m.n < 100 && this.mode !== 'over') { while (m.n > this.round) this.next(); this.finish(m); } return; } // 앞 라운드의 끝을 놓쳤어도 따라잡는다
    if (!p || p.local) return;
    if (m.k === 'hit') { this.emit('landed', { id: p.id, by: m.by, n: +m.n || 0 }); return; }
    if (m.n !== this.round) return;
    if (m.k === 'p' && [m.x, m.z, m.a, m.hp].every(Number.isFinite)) {
      const in01 = (v) => Math.max(RADIUS, Math.min(N - RADIUS, v)); p.tx = in01(m.x); p.tz = in01(m.z); p.ta = m.a; if (Math.hypot(p.tx - p.x, p.tz - p.z) > 2) { p.x = p.tx; p.z = p.tz; }
      p.hp = Math.max(0, Math.min(HP, m.hp)); if (GUNS[m.g]) p.gun = m.g; p.safe = !!m.s; if (m.d) p.dead = true;
    }
    if (m.k === 's' && GUNS[m.g] && [m.x, m.z, m.a].every(Number.isFinite) && m.x > 0 && m.z > 0 && m.x < N && m.z < N && this.mode === 'run') this.launch(m);
    if (m.k === 'ko' && !p.dead) { p.dead = true; p.hp = 0; this.emit('ko', { id: p.id, by: m.by, why: m.why }); }
  }
}
