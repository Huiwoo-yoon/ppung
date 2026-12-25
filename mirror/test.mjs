// node test.mjs — 미로를 늘 빠져나갈 수 있는지, 벽을 못 뚫는지, 돈 계산이 맞는지 화면 없이 확인
import assert from 'node:assert';
import { Maze, LEVELS, autopilot, rng, GIFT, COIN } from './maze.js';
import { Wallet as Purse } from '../economy.js';
import { Wallet, ITEMS, ALBA, albaCost, albaRate, won } from './economy.js';

assert.equal(LEVELS.length, 20); assert.equal(LEVELS[0].reward, 1e4); assert.equal(LEVELS[19].reward, 1e8); assert(LEVELS.every((L, i) => !i || (L.reward > LEVELS[i - 1].reward && L.n >= LEVELS[i - 1].n))); console.log('상금', LEVELS.map((L) => won(L.reward)).join(' '));
for (const [lv, L] of LEVELS.entries()) {
  let len = 0, sec = 0, worst = 0; const K = lv < 5 ? 200 : 40;
  for (let seed = 1; seed <= K; seed++) {
    const m = new Maze(lv, seed * 7919), N = m.n * m.n;
    assert(m.toExit.every((d) => d >= 0), '막힌 칸');
    for (let c = 0; c < N; c++) for (let s = 0; s < 4; s++) { const q = m.next(c, s); assert.equal(m.wall(c, s), q < 0 ? 1 : m.wall(q, (s + 2) % 4)); }
    assert.equal(m.things.filter((t) => t === GIFT).length, L.gifts); assert(m.things.includes(COIN) || L.n < 6);
    assert.deepEqual(new Maze(lv, seed * 7919).encode(), m.encode()); // 온라인: 같은 씨앗이면 같은 미로
    const p = m.spawn(); let t = 0; while (!autopilot(m, p, 1 / 60, 1.7)) { t += 1 / 60; assert(t < 400, `못 나감 ${lv} ${seed}`); }
    len += m.toExit[0]; sec += t; worst = Math.max(worst, t);
    // 아무렇게나 걸어도 벽을 지나지 않는다
    const r = rng(seed), q = m.spawn(); let c = 0;
    for (let i = 0; i < 1500; i++) {
      if (i % 25 === 0) q.a = r() * 6.28;
      m.move(q, Math.cos(q.a) * 0.17, Math.sin(q.a) * 0.17); const e = m.cell(q.x, q.z);
      assert(Number.isFinite(q.x + q.z)); if (e !== c) assert(m.distances(c)[e] <= 2, '벽 통과'); c = e;
      const f = m.facing(q); assert(m.wall(f.c, f.side) && f.dist > 0);
    }
  }
  console.log(L.name, `${L.n}×${L.n}`, `최단 ${(len / K).toFixed(1)}칸`, `길을 다 알 때 ${(sec / K).toFixed(0)}초 (최대 ${worst.toFixed(0)}초)`);
}
{ // 망치: 안쪽 벽만, 뚫으면 길 안내도 바뀐다
  const m = new Maze(2, 5); assert.equal(m.open(0, 2), false); const s = [0, 1].find((k) => m.wall(0, k));
  if (s !== undefined) { assert(m.open(0, s)); assert(!m.wall(m.next(0, s), s + 2)); assert.equal(m.toExit[0], m.distances(m.exit)[0]); }
}
{ // 지갑
  const mem = {}; let now = 1e6; const w = new Wallet({ getItem: (k) => mem[k] ?? null, setItem: (k, v) => { mem[k] = v; } }, () => now);
  assert.deepEqual(w.read().items, ITEMS.map((t) => t.free));
  assert.equal(w.buyItem(2), false); w.earn(1000); assert(w.buyItem(2)); assert.equal(w.read().items[2], 2); assert.equal(w.read().coins, 700);
  assert(w.useItem(2) && w.useItem(2) && !w.useItem(2));
  assert(w.buyAlba(0)); assert.equal(w.read().coins, 700 - albaCost(0, 0)); const c = w.read().coins;
  now += 10_000; w.tick(); assert.equal(w.read().coins, c + 10 * albaRate(w.read().alba));
  now += 1e9; w.tick(); assert.equal(w.read().coins, c + 3610); // 꺼 둔 동안은 1시간까지만
  { // 뿡뿡 튜브와 한 지갑: 예전에 따로 모은 돈은 한 번만 합쳐지고, 환생 할인도 같이 받는다
    const m = { 'mirror.save': JSON.stringify({ coins: 500, items: [1, 1, 1, 1, 1] }) }, st = { getItem: (k) => m[k] ?? null, setItem: (k, v) => { m[k] = v; } }, a = new Purse(st, () => 5), b = new Wallet(st, () => 5);
    a.earn(100); assert.equal(b.read().coins, 600); b.tick(); b.tick(); assert.equal(a.read().coins, 600); assert.equal(b.read().coins, 600); b.earn(1e8); assert.equal(a.read().coins, 1e8 + 600); assert(a.exchange(0, 60)); assert.equal(b.read().coins, 1e8);
    m['ppung.vault'] = JSON.stringify({ rebirth: 1 }); assert(b.buyItem(2)); assert.equal(a.read().coins, 1e8 - 240); assert.equal(a.read().rebirth, 1); }
  mem['mirror.save'] = '깨짐'; mem['ppung.save'] = '깨짐'; assert.equal(w.read().coins, 0);
  assert.equal(won(12345), '1.23만'); assert.equal(ALBA.length, 4);
}
console.log('모두 통과');
