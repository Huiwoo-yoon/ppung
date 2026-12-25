// node rivals/test.mjs — 거울 라이벌 규칙을 화면 없이 확인
import assert from 'node:assert';
import { Rivals, arena, TRAPS, DT, N, HP, WIN, LONG, block, sees, mid, dist } from './rivals.js';
import { GUNS } from './guns.js';
import { Bot } from './bot.js';
import { Wallet } from '../economy.js';

const uniq = (l, k) => assert.equal(new Set(l.map((o) => o[k])).size, l.length, k);
assert.equal(TRAPS.length, 20); assert.equal(GUNS.length, 21); for (const k of ['id', 'icon', 'name']) { uniq(TRAPS, k); uniq(GUNS, k); }
assert.equal(GUNS.filter((g) => g.price > 0).length, 20); assert(GUNS.every((g, i) => !i || g.price > GUNS[i - 1].price));
for (let seed = 1; seed <= 400; seed++) { // 늘 다 이어져 있고, 함정 20개와 안전지대 5칸이 겹치지 않는다
  const m = arena(seed * 7919); assert(m.distances(0).every((d) => d >= 0)); assert.equal(m.traps.length, 20, 'seed ' + seed); assert.equal(new Set([...m.safe, ...m.traps.map((t) => t.c)]).size, 25);
  for (let c = 0; c < N * N; c++) for (let s = 0; s < 4; s++) if (m.next(c, s) < 0) assert(m.wall(c, s));
}
const all = Object.fromEntries(GUNS.map((g) => [g.id, 1]));
function duel(seed = 5) { // 벽도 함정도 없는 곳에 둘이 마주 선다
  const g = new Rivals([{ id: 'a', local: true, guns: all }, { id: 'b', local: true, guns: all }], seed), [a, b] = g.players;
  for (let c = 0; c < N * N; c++) for (let s = 0; s < 4; s++) g.m.open(c, s); for (const t of g.m.traps) t.c = -9, (t.x = -99); while (g.mode === 'count') g.step();
  Object.assign(a, { x: 3.5, z: 4.5, a: 0, guard: 0, safe: false }); Object.assign(b, { x: 4.8, z: 4.5, a: Math.PI, guard: 0, safe: false }); return { g, a, b };
}
const run = (g, sec) => { for (let i = 0; i < sec * 60; i++) g.step(); };
GUNS.forEach((G, i) => { // 무기마다 맞고, 적힌 효과가 난다
  const { g, a, b } = duel(); a.gun = i; const x0 = b.x; assert(g.shoot(a), G.name); let fx = {}; for (let k = 0; k < 40; k++) { g.step(); for (const e of ['slow', 'burn', 'bubble', 'stun']) if (b[e] > 0) fx[e] = 1; }
  assert(b.hp < HP, G.name + ' 안 맞음'); assert.equal(a.hp, HP); for (const e of ['slow', 'burn', 'bubble', 'stun']) assert.equal(!!fx[e], !!G[e], G.name + e); if (G.push) assert(Math.sign(b.x - x0) === Math.sign(G.push), G.name);
  a.ammo[i] = 0; a.cool = 0; assert(!g.shoot(a)); run(g, G.rel + 0.1); assert.equal(a.ammo[i], G.mag); });
{ // 거울에 튕겨서 맞히기: 바깥 벽에 대고 비스듬히
  for (const [id, hit] of [['laser', true], ['disc', true], ['sling', true], ['bow', false], ['water', false]]) { const { g, a, b } = duel(); a.gun = GUNS.findIndex((w) => w.id === id); Object.assign(a, { x: 3, z: 1 }); Object.assign(b, { x: 5, z: 1 }); a.a = Math.atan2(-1, 1); g.shoot(a); run(g, 1); assert.equal(b.hp < HP, hit, id); }
  const { g, a, b } = duel(); g.m.walls[g.m.cell(3.5, 4.5)] |= 1; g.m.walls[g.m.cell(4.5, 4.5)] |= 4; a.gun = 3; g.shoot(a); run(g, 1); assert.equal(b.hp, HP); assert(!sees(g.m, a, b)); a.gun = GUNS.findIndex((w) => w.ghost); a.cool = 0; g.shoot(a); run(g, 1); assert(b.hp < HP); }
{ // 안전지대: 안 아프고 차오르고 못 쏜다. 8초를 다 쓰거나 60초가 지나면 닫힌다
  const { g, a, b } = duel(); Object.assign(b, mid(g.m.safe[4]), { hp: 50 }); Object.assign(a, { x: b.x - 2, z: b.z, a: 0 }); g.step(); assert(b.safe); g.shoot(a); run(g, 1); assert(b.hp > 55); b.cool = 0; assert(!g.shoot(b));
  run(g, REST_LEFT(b)); assert(!b.safe && b.tired); a.cool = 0; const hp = b.hp; g.shoot(a); run(g, 1); assert(b.hp < hp); const s = duel(); Object.assign(s.b, mid(s.g.m.safe[4])); s.g.t = LONG + 1; s.g.step(); assert(!s.b.safe); run(s.g, 27); assert.equal(s.g.mode, 'rest'); }
function REST_LEFT(p) { return p.rest + 0.2; }
TRAPS.forEach((o, i) => { // 함정마다 밟으면 무슨 일이 난다. 꺼져 있으면 괜찮다
  const g = new Rivals([{ id: 'a', local: true }, { id: 'b', local: true }], 77), p = g.players[0], q = g.m.traps[i]; while (g.mode === 'count') g.step(); run(g, 2);
  while (g.trapState(i) !== 3) g.t += DT; Object.assign(p, { x: q.x, z: q.z, safe: false, guard: 0, a: 0 }); g.events = []; g.step(); assert(g.events.some((e) => e.type === 'trap' && e.i === i && e.id === 'a'), o.name);
  const same = p.hp === HP && Math.hypot(p.x - q.x, p.z - q.z) < 0.01 && ['stun', 'freeze', 'root', 'slow', 'bubble', 'fog', 'ink', 'flip', 'sleep', 'spin', 'slip'].every((k) => !p[k]) && !p.load && !p.kx && !p.kz; assert(!same, o.name + ' 효과 없음');
  if (o.per) { const h = new Rivals([{ id: 'a', local: true }, { id: 'b', local: true }], 77), r = h.players[0]; while (h.mode === 'count') h.step(); while (h.trapState(i) !== 1) h.t += DT; Object.assign(r, { x: q.x, z: q.z, guard: 0 }); h.events = []; h.step(); assert(!h.events.some((e) => e.type === 'trap' && e.i === i), o.name); } });
{ // 상점: 거울 미로 지갑으로만 사고, 계속 살 수 있고, 살 때마다 총알이 는다
  const mem = {}, w = new Wallet({ getItem: (k) => mem[k] ?? null, setItem: (k, v) => { mem[k] = v; } }, () => 5); assert(!w.buyGun(GUNS[1])); w.earn(9000); assert(w.buyGun(GUNS[1]) && w.buyGun(GUNS[1]) && w.buyGun(GUNS[1]) && !w.buyGun(GUNS[1])); assert.deepEqual(w.read().guns, { sling: 3 });
  mem['mirror.save'] = '{}'; w.tick(); assert.deepEqual(w.read().guns, { sling: 3 }); const g = new Rivals([{ id: 'a', local: true, guns: w.read().guns }, { id: 'b' }], 3), p = g.players[0]; assert.equal(p.ammo[1], 30); assert(g.pick(p, 1)); assert(!g.pick(p, 2)); }
// AI끼리: 늘 끝이 나고, 벽을 지나지 않는다
let time = 0, ko = {}, games = 0;
for (let seed = 1; seed <= 12; seed++) { const k = 2 + (seed % 3), g = new Rivals(Array.from({ length: k }, (_, i) => ({ id: 'p' + i, local: true, bot: true, guns: seed % 2 ? all : {} })), seed * 101), bots = g.players.map((p) => new Bot(p.id)); let s = 0, at = g.players.map((p) => [p.x, p.z]);
  while (g.mode !== 'over') { for (const b of bots) b.think(g, DT); g.step(); assert((s += DT) < 2400, '안 끝남'); const jump = g.events.some((e) => e.type === 'round' || (e.type === 'trap' && (TRAPS[e.i].home || TRAPS[e.i].warp)));
    g.players.forEach((p, i) => { if (!jump && !p.dead) assert.equal(block(g.m, ...at[i], p.x, p.z), -1, '벽 통과'); assert(Number.isFinite(p.x + p.z + p.a + p.hp)); at[i] = [p.x, p.z]; }); for (const e of g.events) if (e.type === 'ko') ko[typeof e.why === 'number' ? '무기' : e.why] = (ko[typeof e.why === 'number' ? '무기' : e.why] || 0) + 1; g.events = []; g.out = []; }
  assert.equal(Math.max(...Object.values(g.score)), WIN); time += s; games++; }
console.log(`AI끼리 한 판 평균 ${(time / games).toFixed(0)}초, 쓰러진 까닭`, JSON.stringify(ko));
{ // 온라인 두 대: 0.1초 늦게 주고받아도 점수와 라운드가 같다
  const list = (me) => ['a', 'b'].map((id) => ({ id, local: id === me, bot: true, guns: all })), A = new Rivals(list('a'), 9, true), B = new Rivals(list('b'), 9, false), ba = new Bot('a'), bb = new Bot('b'), q = []; let i = 0, last = [0, 0];
  for (; (A.mode !== 'over' || B.mode !== 'over') && i < 60 * 1500; i++) { ba.think(A, DT); bb.think(B, DT); A.step(); B.step(); A.events = []; B.events = [];
    if (i % 5 === 0) { A.out.push(A.state(A.get('a'))); B.out.push(B.state(B.get('b'))); } for (const m of A.out) q.push([i + 6, B, JSON.stringify(m)]); for (const m of B.out) q.push([i + 6, A, JSON.stringify(m)]); A.out = []; B.out = [];
    while (q.length && q[0][0] <= i) { const [, g, m] = q.shift(); g.recv(JSON.parse(m)); } }
  assert.equal(A.mode, 'over'); assert.equal(B.mode, 'over'); assert.deepEqual(A.score, B.score); assert.equal(A.round, B.round);
  for (const bad of [{}, { k: 'p', id: 'b' }, { k: 's', id: 'b', g: 99 }, { k: 'p', id: 'b', n: A.round, x: 'x' }, { k: 'end', n: 1, w: 'zz' }]) A.recv(bad);
  const C = new Rivals(list('b'), 9, false); C.recv({ k: 'end', n: 3, w: 'a', sc: { a: 2, b: 1 } }); assert.deepEqual([C.round, C.score.a, C.score.b, C.mode], [3, 2, 1, 'rest']); } // 끝 소식을 두 번 놓쳐도 따라잡는다
console.log('라이벌 모두 통과');
