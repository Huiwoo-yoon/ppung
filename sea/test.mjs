// node sea/test.mjs — 바다 싸움터 규칙을 화면 없이 확인
import assert from 'node:assert';
import { Sea, DT, TRAPS, SPOTS, ITEMS, FISH, ICE, FOOD, STARTS, GOAL, TIME, SEA, dist, parts } from './sea.js';
import { ARMS } from './arms.js';
import { cleanLook, PARTS } from '../look.js';
for (const v of [undefined, null, 'x', {}, [99, -1, 1.5, '1'], ['__proto__', 'length']]) assert.deepEqual(cleanLook(v), [0, 0, 0, 0]); assert.deepEqual(cleanLook([7, 3, 7, 7, 9]), [7, 3, 7, 7]); assert.equal(PARTS.length, 4); // 친구가 이상한 차림을 보내도 괜찮다
import { Wallet } from '../economy.js';
import { Bot } from './bot.js';

const duo = (more = {}) => { const s = new Sea([{ id: 'a', char: 'bear', local: true, ...more }, { id: 'b', char: 'cat', local: true }], 5); s.mode = 'run'; s.t = 0; for (const p of s.players) p.guard = 0; return s; };
const run = (s, sec, f) => { for (let i = 0; i < sec * 60; i++) { f?.(s, i); s.step(); } };

// 함정 20가지: 서로 다르고, 겹치지 않고, 하나하나 들어가면 정말 무슨 일이 생긴다
assert.equal(TRAPS.length, 20); assert.equal(new Set(TRAPS.map((o) => o.id)).size, 20); assert.equal(new Set(TRAPS.map((o) => o.name)).size, 20);
for (const [i, o] of TRAPS.entries()) { assert(Math.hypot(o.x, o.z) + o.r <= SEA); for (const q of TRAPS.slice(i + 1)) assert(dist(o, q) > o.r + q.r - 6, o.id + q.id); for (const s of [...SPOTS, ...STARTS]) assert(dist(o, s) > o.r + 5, o.id); }
for (const o of TRAPS) {
  const s = duo(), p = s.get('a'); let hurt = 0, slow = 1e9, drift = 0;
  for (let k = 0; k < 12; k++) { // 여러 자리에서 4초씩 있어 본다
    const a = k * 2.4, r = (o.solid || 0) + 2 + ((o.r - (o.solid || 0) - 3) * k) / 12; Object.assign(p, { x: o.x + Math.cos(a) * r, z: o.z + Math.sin(a) * r, y: 0, vy: 0, vx: 0, vz: 0, hp: 20, food: 15, dead: 0, stun: 0, frozen: 0, slow: 0 });
    run(s, 4, () => { p.ctl = { x: 0, z: 0 }; drift = Math.max(drift, Math.hypot(p.vx, p.vz)); });
    for (const e of s.events) if (e.type === 'hurt' && e.trap === o.id) hurt++; s.events.length = 0;
  }
  Object.assign(p, { x: o.x + 5, z: o.z, y: 0, vx: 0, vz: 0, hp: 20, dead: 0, stun: 0, frozen: 0, slow: 0 }); p.ctl = { x: 0, z: 1 }; s.step(); run(s, 0.5); slow = Math.hypot(p.vx, p.vz);
  if (o.id === 'weed') assert(slow < 3, 'weed'); else if (o.id === 'oil') assert(slow < 2.5, 'oil'); else if (o.id === 'current') assert(drift > 6, 'current'); else assert(hurt > 0, o.id + ' 아무 일도 없음');
}
{ // 바다 위 어디서든 숫자가 깨지지 않는다
  for (let t = 0; t < 60; t += 0.7) for (const o of TRAPS) for (const q of parts(o, t)) assert(Number.isFinite(q.x + q.z + q.r)); }

{ // 얼음은 주워야 생긴다. 낚시 아이템은 낚시로만
  const s = duo(), p = s.get('a'); assert(p.inv.every((n) => n === 0)); assert(!s.throw(p, ICE, { x: 0, y: 0, z: 0 }));
  const q = s.ice.find((v) => TRAPS.every((o) => dist(o, v) > o.r + 6)); Object.assign(p, { x: q.x, z: q.z }); s.step(); assert.equal(p.inv[ICE], 1); run(s, 1); assert.equal(p.inv[ICE], 1); assert(p.inv.slice(1).every((n) => !n)); }

// 던지면 맞고, 아이템마다 제 효과가 있다
const effect = [(b) => b.hp === 18, (b) => b.hp === 15, (b) => b.ink > 0, (b) => b.stun > 0, (b) => b.pinch > 0, (b) => b.hp === 13, (b) => b.hp <= 17, (b) => b.slow > 0, (b) => b.hp < 20, (b) => b.hp === 16, (b) => b.vx < -3, (b) => b.hp === 19,
  // 상점 무기
  (b) => b.hp === 19, (b) => b.vx > 18, (b) => b.slip > 0, (b) => b.food < 5, (b) => b.hp < 20, (b) => b.hp === 15, (b) => b.frozen > 0, (b) => b.hp === 17 && b.vx < -3, (b) => b.y > 2, (b, a) => b.hp === 17 && a.hp === 13, (b) => b.stun > 1.7, (b) => b.pinch > 0 && b.hp < 19, (b) => b.hp <= 16, (b) => b.hp === 12, (b) => b.hp === 10 && b.vx > 18];
assert.equal(effect.length, ITEMS.length); assert.equal(ARMS.length, 15); for (const k of ['id', 'name', 'icon']) assert.equal(new Set(ITEMS.map((t, i) => t[k] ?? i)).size, ITEMS.length, k);
for (const [i, it] of ITEMS.entries()) {
  const s = duo(), a = s.get('a'), b = s.get('b'); Object.assign(a, { x: 100, z: 0 }); Object.assign(b, { x: 112, z: 0, food: 10 }); a.inv[i] = 1; a.hp = 10; a.food = 10; assert(s.throw(a, i, { x: 112, y: 1, z: 0 })); assert.equal(a.inv[i], 0);
  let ok = false; run(s, 1.5, () => { ok ||= effect[i](b, a); }); assert(ok, `${it.name} hp=${b.hp}`);
  if (it.back) { run(s, 3); assert.equal(a.inv[i], 1, '부메랑이 돌아오지 않음'); }
}

{ // 낚시: 낚시터에서만, 던지고 → 물고 → 때려서 잡는다. 아이템 10가지가 모두 나온다
  const s = duo(), p = s.get('a'); assert.equal(s.rod(p), 'far'); Object.assign(p, { x: SPOTS[0].x + 9, z: SPOTS[0].z }); const seen = new Set(), kinds = new Set(); let lost = 0, caught = 0;
  for (let n = 0; n < 150; n++) {
    s.t = 1; assert.equal(s.rod(p), 'cast'); while (p.fish.st !== 'bite') s.step(); assert.equal(s.rod(p), 'leap'); kinds.add(p.fish.kind);
    if (n % 10 === 0) { run(s, 9); assert.equal(p.fish, null); assert(s.events.some((e) => e.type === 'escape')); lost++; } // 안 때리면 도망간다
    else { const hp = p.fish.hp; for (let k = 1; k < hp; k++) { assert.equal(s.rod(p), 'punch'); for (let j = 0; j < 12; j++) s.step(); } assert.equal(s.rod(p), 'catch'); caught++; } // 1초에 5번 때리면 다 잡힌다
    for (const e of s.events) if (e.type === 'catch') e.got.forEach((g) => seen.add(g)); s.events.length = 0; p.food = 15; p.hp = 20;
  }
  assert.equal(seen.size, 10); assert(!seen.has(ICE) && !seen.has(FOOD)); assert.equal(kinds.size, FISH.length); console.log(`낚시 ${caught}마리 잡고 ${lost}마리 놓침`); }

{ // 상점 무기: 돈이 있어야 한 번 사고, 산 것만 태어날 때마다 채워진다. 줍기나 낚시로는 안 나온다
  const mem = {}, w = new Wallet({ getItem: (k) => mem[k] ?? null, setItem: (k, v) => { mem[k] = v; } }); assert(!w.buyArm(ARMS[0])); w.earn(500 + 700); assert(w.buyArm(ARMS[0])); assert(!w.buyArm(ARMS[2])); assert(w.buyArm(ARMS[1])); assert(w.read().coins < 1); assert.deepEqual(w.read().arms, { marble: 1, balloon: 1 }); w.earn(500 * 40); for (let i = 0; i < 40; i++) assert(w.buyArm(ARMS[0])); // 계속 살 수 있다
  assert.deepEqual(w.read().arms, { marble: 41, balloon: 1 }); { const x = JSON.stringify({ arms: ['marble', 'bat'] }), v = new Wallet({ getItem: (k) => (k === 'ppung.save' ? x : null), setItem() {} }); assert.deepEqual(v.read().arms, { marble: 1, bat: 1 }); } // 옛 저장
  { const old = JSON.parse(mem['ppung.save']); delete old.arms; mem['ppung.save'] = JSON.stringify(old); w.tick(); assert.deepEqual(w.read().arms, { marble: 41, balloon: 1 }); } // 옛 버전 탭이 저장을 덮어써도 무기는 남는다
  const s = duo({ arms: w.read().arms }), p = s.get('a'); assert.deepEqual(p.inv.slice(12), [410, 5, ...Array(13).fill(0)]); assert(s.get('b').inv.slice(12).every((n) => !n)); p.inv[12] = 0; p.inv[3] = 2; s.spawn(p); assert.equal(p.inv[12], 410); assert.equal(p.inv[3], 2); }

{ // 허기: 배부르면 하트가 차고, 방귀는 배를 꺼뜨리고, 굶으면 하트가 준다. 어묵을 먹으면 찬다
  const s = duo(), p = s.get('a'); p.hp = 10; run(s, 6); assert(p.hp > 10); p.food = 7; p.ctl = { x: 1, z: 0, boost: true }; run(s, 4); assert(!p.fart && p.food <= 6); p.ctl = { x: 0, z: 0 };
  p.food = 0; p.hp = 5; Object.assign(p, { x: 100, z: 0, vx: 0, vz: 0 }); run(s, 30); assert.equal(p.hp, 1); assert(!s.eat(p)); p.inv[FOOD] = 1; assert(s.eat(p)); assert.equal(Math.round(p.food), 6); }

{ // 쓰러지면 점수, 다시 태어나고, 방금 맞은 뒤 함정에 쓰러져도 때린 사람 점수
  const s = duo(), a = s.get('a'), b = s.get('b'); b.hp = 1; s.hurt(b, 2, { by: 'a', soft: true }); assert.equal(s.score('a'), 1); run(s, 4); assert.equal(b.hp, 20); b.guard = 0; s.hurt(b, 1, { by: 'a', soft: true }); b.hp = 1; s.hurt(b, 4, { trap: 'mine' }); assert.equal(s.score('a'), 2);
  a.hp = 1; s.hurt(a, 4, { trap: 'mine' }); assert.equal(s.score('b'), 0); b.deaths.a = GOAL; s.step(); assert.equal(s.mode, 'over'); assert.equal(s.ranking()[0].id, 'a'); }

{ // 온라인: 두 컴퓨터가 신호로만 이어져도 맞은 것과 점수가 같다
  const mk = (me) => { const s = new Sea([{ id: 'a', char: 'bear', local: me === 'a' }, { id: 'b', char: 'cat', local: me === 'b' }], 9); s.mode = 'run'; s.t = 0; return s; }, A = mk('a'), B = mk('b'), late = [];
  Object.assign(A.get('a'), { x: 100, z: 0, guard: 0 }); Object.assign(B.get('b'), { x: 113, z: 0, guard: 0, hp: 4 }); A.get('a').inv[ICE] = 9;
  for (let i = 0; i < 600; i++) {
    A.step(); B.step(); A.get('a').cool = Math.max(0, A.get('a').cool); if (i % 60 === 30 && !A.get('b').dead) A.throw(A.get('a'), ICE, { x: A.get('b').x, y: 1, z: A.get('b').z });
    if (i % 6 === 0) { late.push([i + 6, B, A.state(A.get('a'))], [i + 6, A, B.state(B.get('b'))]); }
    for (const [x, y] of [[A, B], [B, A]]) { for (const m of x.out) late.push([i + 6, y, m]); x.out.length = 0; }
    while (late.length && late[0][0] <= i) { const [, to, m] = late.shift(); to.recv(JSON.parse(JSON.stringify(m))); }
  }
  assert(B.score('a') >= 1); assert.equal(A.score('a'), B.score('a')); assert(Math.hypot(A.get('b').x - B.get('b').x, A.get('b').z - B.get('b').z) < 1.5); }

// AI끼리 한 판: 끝나고, 서로 쓰러뜨리고, 낚시도 한다
for (const n of [2, 3, 4]) { const s = new Sea(Array.from({ length: n }, (_, i) => ({ id: 'p' + i, char: 'bear', local: true, bot: true })), n), bots = s.players.map((p) => new Bot(p.id)), c = {};
  while (s.mode !== 'over') { bots.forEach((b) => b.think(s, DT)); s.step(); for (const e of s.events) { const k = e.type === 'ko' ? (e.by === 'sea' ? 'ko함정' : 'ko사람') : e.type; c[k] = (c[k] || 0) + 1; } s.events.length = s.out.length = 0; assert(s.players.every((p) => Number.isFinite(p.x + p.z + p.hp))); }
  console.log(`AI ${n}명 ${s.t.toFixed(0)}초`, s.ranking().map((p) => s.score(p.id)).join(':'), JSON.stringify(c)); assert(c['ko사람'] >= 1 && c.catch >= 1); assert(s.t <= TIME + 1); }
console.log('바다 싸움터 모두 통과');
