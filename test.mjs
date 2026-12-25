// node test.mjs — 코스를 끝까지 갈 수 있는지, 규칙이 맞는지 화면 없이 확인
import assert from 'node:assert';
import { Sim, DT, wrap } from './sim.js';
import { Buddy } from './ai.js';
import { courses, obstacleAt } from './course.js';
import { Wallet, TUBES, ALBA, albaCost, albaRate, betterTube, won, GEMS, REBIRTH, cut } from './economy.js';

function play(name, setup, limit = 900, map = 0) {
  const sim = new Sim(true, 0, map), course = sim.course, brains = setup(sim), ev = {}, where = {};
  while (sim.mode !== 'done' && sim.t < limit) {
    for (const b of brains) b(sim);
    sim.step();
    for (const e of sim.events) { ev[e.type] = (ev[e.type] || 0) + 1; if (e.type === 'fall' || e.type === 'hurt') { const k = course.stages[sim.cp].name; where[k] = (where[k] || 0) + 1; } }
    sim.events.length = 0;
    assert(Number.isFinite(sim.x + sim.y + sim.z), 'NaN');
  }
  console.log(name, sim.mode, sim.clock.toFixed(0) + '초', course.stages[sim.cp].name, 's=' + sim.s.toFixed(0) + '/' + course.finish, `코인 ${sim.coins.filter(Boolean).length}/${course.coins.length}`, JSON.stringify(ev), JSON.stringify(where));
  return sim;
}
const buddy = (i, lead) => { const b = new Buddy(i, lead); return (s) => b.think(s, DT); };
// 서툰 사람: 반응이 느리고(0.35초마다 판단) 방향도 자주 틀린다
let seed = 1; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const clumsy = (i) => { const b = new Buddy(i, true); let left = 0, k = [0, false]; return (s) => { if ((left -= DT) <= 0) { b.think(s, 0.35); left = 0.25 + rnd() * 0.25; k = [s.players[i].dir, s.players[i].want]; if (rnd() < 0.2) k = [Math.sign(rnd() - 0.5), rnd() < 0.7]; } s.input(i, ...k); }; };

for (const map of [0, 1]) {
  console.log('---', courses[map].name);
  { const s = play('AI+AI', () => [buddy(0, true), buddy(1, true)], 900, map); assert.equal(s.mode, 'done'); }
  for (let i = 0; i < 6; i++) { const s = play('서툰 사람+AI', () => [clumsy(0), buddy(1)], 900, map); assert.equal(s.mode, 'done'); assert(s.coins.some(Boolean)); }
}

// 아무것도 안 누르면 AI 혼자 끝내 주지 않는다
{ const s = play('가만히 있기', () => [buddy(1)], 60); assert(s.s < 120); }
// 눈썰매는 저절로 내려가지만 아무것도 안 하면 끝까지는 못 간다
{ const s = play('눈썰매에서 가만히 있기', () => [buddy(1)], 300, 1); assert.notEqual(s.mode, 'done'); }

// 코인: 길 안에 있고, 구덩이나 움직이지 않는 장애물과 겹치지 않고, 되살아나도 다시 생기지 않는다
for (const c of courses) for (const q of c.coins) {
  assert(!c.gap[Math.floor(q.s)] && Math.abs(q.d) < c.hw[Math.floor(q.s)] - 1.5);
  for (const o of c.obstacles) if (['post', 'spike', 'rotor'].includes(o.type)) assert(Math.hypot(o.x - q.x, o.z - q.z) > o.r + 1, `${c.name} 코인 s=${q.s}`);
}
{ const s = new Sim(true, 0, 1); s.mode = 'run'; const q = s.course.coins[0]; Object.assign(s, { x: q.x, y: q.y, z: q.z, s: q.s }); s.step();
  assert(s.coins[0]); assert.equal(s.events.filter((e) => e.type === 'coin' && e.i === 0).length, 1); s.place(); assert(s.coins[0]); }

// 펭귄: 부딪히면 밀려나지만 하트는 그대로, 눈덩이는 하트를 깎는다
for (const [type, lost] of [['waddle', 0], ['belly', 0], ['throw', 1]]) { const s = new Sim(true, 0, 1), o = s.course.obstacles.find((v) => v.type === type); s.mode = 'run'; s.cp = 7; s.inv = 0; s.t = 0.7;
  const p = obstacleAt(s.course, o, s.t); Object.assign(s, { x: p.x + 1, y: p.y, z: p.z, s: p.s }); s.step(); assert.equal(s.hearts, 3 - lost, type); assert(Math.hypot(s.vx, s.vz) > 5); }

// 추진 방향: 뒤에서 뀌면 앞으로, 오른쪽으로 옮기면 왼쪽으로 밀린다
{ const s = new Sim(); s.mode = 'run'; s.players[0].phi = Math.PI; s.players[1].phi = 0;
  s.input(0, 0, true); for (let i = 0; i < 60; i++) s.step(); assert(s.vx > 3 && Math.abs(s.vz) < 0.5);
  s.input(0, 1, true); for (let i = 0; i < 30; i++) s.step(); assert(s.vz < -0.5); assert(wrap(s.players[0].phi - Math.PI) < 0); }

// 하트 3개를 잃으면 한 구간 뒤로
{ const s = new Sim(); s.mode = 'run'; s.cp = 2; s.place(); for (let i = 0; i < 3; i++) { s.inv = 0; s.hurt(); }
  assert.equal(s.mode, 'over'); for (let i = 0; i < 200; i++) s.step(); assert.equal(s.cp, 1); assert.equal(s.hearts, 3); }

// 덜 미끄러운 튜브: 옆으로 밀려난 뒤 비싼 튜브일수록 덜 흘러간다. 완주도 된다
{ const slide = TUBES.map((t) => { const s = new Sim(true, t.grip); s.mode = 'run'; s.vz = 6; for (let i = 0; i < 40; i++) s.step(); return s.d; });
  console.log('옆으로 미끄러진 거리', slide.map((v) => v.toFixed(2)).join(' > ')); assert(slide.every((v, i) => !i || v < slide[i - 1] - 0.1));
  for (const t of TUBES.slice(1)) assert.equal(play(t.name, (s) => { s.grip = t.grip; return [clumsy(0), buddy(1)]; }).mode, 'done'); }

// 하트 물약: 한 칸 늘고, 체크포인트와 부활 뒤에도 늘어난 만큼 찬다. 10칸까지
{ const s = new Sim(); s.drink(); assert.equal(s.maxHearts, 3); s.mode = 'run'; s.drink(); assert.equal(s.hearts, 4);
  for (let i = 0; i < 4; i++) s.hurt(); assert.equal(s.mode, 'over'); for (let i = 0; i < 200; i++) s.step(); assert.equal(s.hearts, 4);
  for (let i = 0; i < 20; i++) s.drink(); assert.equal(s.maxHearts, 10);
  const g = new Sim(false); g.unpack(JSON.parse(JSON.stringify(s.pack())), 1); assert.equal(g.maxHearts, 10); }

// 돈과 알바
{ const mem = {}, st = { getItem: (k) => mem[k] ?? null, setItem: (k, v) => { mem[k] = v; } }; let now = 1e6; const w = new Wallet(st, () => now);
  assert(!w.buyPotion() && !w.buyAlba(0) && !w.pickTube('melon')); assert.equal(w.read().coins, 0);
  w.earn(2770); assert(w.pickTube('melon')); assert(w.buyPotion()); assert(w.buyAlba(0)); assert.equal(w.read().coins, 0);
  assert(w.pickTube('donut') && w.pickTube('melon')); assert.deepEqual(w.read().owned, ['donut', 'melon']);
  now += 10e3; w.tick(); assert.equal(w.read().coins, 20); now += 1e9; w.tick(); assert.equal(w.read().coins, 7220); // 오래 비워도 1시간어치
  now -= 5e6; w.tick(); assert.equal(w.read().coins, 7220);
  assert(w.usePotion() && !w.usePotion());
  w.earn(1e30); for (let i = 0; i < 4; i++) for (let n = 0; n < 100; n++) assert(w.buyAlba(i)); // 단계 제한 없음
  assert.deepEqual(w.read().alba, [101, 100, 100, 100]);
  for (let i = 0; i < 4; i++) { const a = [1, 1, 1, 1], b = [...a]; b[i]++; assert(albaRate(b) > albaRate(a)); assert(albaCost(i, 1) > albaCost(i, 0)); }
  assert.equal(albaRate([1, 0, 0, 0]), 2); assert.equal(albaRate([3, 2, 0, 0]), 36); // 시급 한 단계에 한 명당 +5
  // 환전: 돈 10 → 조각, 9 → 주괴, 10 → 금 블록, 10 → 다이아몬드, 10 → 다이아몬드 블록 (= 돈 90,000)
  { const m = {}, v = new Wallet({ getItem: (k) => m[k] ?? null, setItem: (k, x) => { m[k] = x; } }, () => 5); assert.deepEqual(GEMS.map((g) => g.need), [10, 9, 10, 10, 10]);
    v.earn(9); assert(!v.exchange(0) && !v.exchangeAll() && !v.cashOut()); v.earn(90000 + 9000 + 900 + 90 + 10); assert(v.exchange(0, 1)); assert.deepEqual(v.read().gems, [1, 0, 0, 0, 0]); assert(v.exchangeAll()); assert.deepEqual(v.read().gems, [1, 1, 1, 1, 1]); assert.equal(v.read().coins, 9); assert(!v.exchange(3));
    { const old = JSON.parse(m['ppung.save']); m['ppung.save'] = JSON.stringify({ coins: old.coins }); v.tick(); assert.deepEqual(v.read().gems, [1, 1, 1, 1, 1]); } // 옛 탭이 덮어써도 남는다
    assert(v.cashOut()); assert.equal(v.read().coins, 100009); assert(!v.reborn());
    v.earn(REBIRTH * 90000 - 100009); assert(v.exchangeAll()); assert.deepEqual(v.read().gems, [0, 0, 0, 0, REBIRTH]); v.earn(777); assert(v.reborn() && !v.reborn()); /* 돈도 0이 된다 */ assert.deepEqual([v.read().gems[4], v.read().rebirth, v.read().coins], [0, 1, 0]);
    v.earn(1600); assert(v.pickTube('melon')); assert.equal(v.read().coins, 0); assert.equal(cut(2000, 0), 2000); assert.equal(cut(500, 2), 320); assert.equal(cut(500, 999), 1); } // 환생하면 20%씩 싸다
  mem['ppung.save'] = '{broken'; assert.equal(w.read().coins, 0); assert.equal(betterTube('donut', 'tire'), 'tire'); assert.equal(betterTube('melon', 'x'), 'melon');
  assert.equal(won(9999.9), '9,999'); assert.equal(won(12345), '1.23만'); assert.equal(won(1e8), '1억'); assert.equal(ALBA.length, 4); }

// 온라인: 손님 쪽 계산이 방장과 0.1초 늦은 신호로도 붙어 있는지
for (const map of [0, 1]) { const host = new Sim(true, 0, map), guest = new Sim(false, 0, map), q = [], b0 = new Buddy(0, true), b1 = new Buddy(1, true); let worst = 0, sum = 0, n = 0;
  for (let i = 0; i < 60 * 60; i++) {
    b0.think(host, DT); b1.think(host, DT); host.step(); host.events.length = 0;
    guest.input(1, host.players[1].dir, host.players[1].want); guest.step();
    if (i % 5 === 0) q.push([i + 6, JSON.stringify(host.pack())]);
    while (q.length && q[0][0] <= i) guest.unpack(JSON.parse(q.shift()[1]), 1);
    if (host.mode === 'run' && guest.mode === 'run') { const e = Math.hypot(host.x - guest.x, host.z - guest.z); worst = Math.max(worst, e); sum += e; n++; }
  }
  console.log('온라인 오차 평균', (sum / n).toFixed(2), '최대', worst.toFixed(2)); assert(sum / n < 0.8); }
console.log('모두 통과, 코스 길이', courses.map((c) => c.finish).join(', '));
