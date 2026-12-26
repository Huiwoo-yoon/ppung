// node fishing/test.mjs — 낚시터 규칙을 화면 없이 확인
import assert from 'node:assert';
import { Lake, FISH, DT, land } from './fishing.js';
import { ICE, FOOD, Sea, LUNCH } from '../sea/sea.js';
import { Wallet } from '../economy.js';

const run = (l, sec) => { for (let i = 0; i < sec * 60; i++) l.step(); }, pull = (l) => { while (l.me.fish.st !== 'bite') l.step(); assert.equal(l.rod(), 'leap'); };
{ // 던지고 → 물고 → 때려서 잡는다. 아이템 10가지와 생선이 모두 나온다. 안 때리면 도망간다
  const l = new Lake(), seen = new Set(), kinds = new Set(); let lost = 0, caught = 0;
  for (let n = 0; n < 200; n++) {
    assert.equal(l.rod(), 'cast'); pull(l); kinds.add(l.me.fish.kind);
    if (n % 10 === 0) { run(l, 9); assert.equal(l.me.fish, null); assert(l.events.some((e) => e.type === 'escape')); lost++; }
    else { const hp = l.me.fish.hp; for (let k = 1; k < hp; k++) { assert.equal(l.rod(), 'punch'); run(l, 0.2); } assert.equal(l.rod(), 'catch'); caught++; } // 1초에 5번 때리면 다 잡힌다
    for (const e of l.events) if (e.type === 'catch') e.got.forEach((g) => seen.add(g)); l.events = [];
  }
  assert.equal(seen.size, 10); assert(!seen.has(ICE) && !seen.has(FOOD)); assert.equal(kinds.size, FISH.length); console.log(`낚시 ${caught}마리 잡고 ${lost}마리 놓침`); }
{ // 땅에는 못 던지고, 어디로 걸어도 물에 빠지지 않고, 부두에서 풀밭까지 갈 수 있다
  const l = new Lake(), p = l.me; p.a = Math.PI; assert.equal(l.rod(), 'far'); p.ctl = { x: -1, z: 0 }; run(l, 10); assert(p.x < -10); for (let i = 0; i < 400; i++) { const a = i * 2.4; p.ctl = { x: Math.cos(a), z: Math.sin(a) }; run(l, 0.5); assert(land(p.x, p.z)); }
  const q = new Lake(); q.rod(); q.me.ctl = { x: -1, z: 0 }; run(q, 3); assert.equal(q.me.fish, null); } // 멀어지면 줄이 풀린다
{ // 가방: 저장되고, 99개까지, 싸움터에 가져간다
  const mem = {}, w = new Wallet({ getItem: (k) => mem[k] ?? null, setItem: (k, v) => { mem[k] = v; } }); assert.deepEqual(w.bag(), Array(12).fill(0)); w.addBag(3, 2); w.addBag(FOOD, 200); w.addBag(5, -1); assert.deepEqual([w.bag()[3], w.bag()[5], w.bag()[FOOD]], [2, 0, 99]); mem['ppung.bag'] = '깨짐'; assert.equal(w.bag()[3], 0);
  const s = new Sea([{ id: 'a', char: 'bear', local: true, bag: [9, 0, 0, 2] }, { id: 'b', char: 'cat', local: true }]), p = s.get('a'); assert.deepEqual(p.inv.slice(0, 5), [9, 0, 0, 2, 0]); assert.equal(p.lunch, LUNCH); }
{ // 생선 팔기: 가진 만큼만 팔리고, 값이 비싼 생선일수록 비싸다. 무기 가방은 그대로
  const mem = {}, w = new Wallet({ getItem: (k) => mem[k] ?? null, setItem: (k, v) => { mem[k] = v; } }); w.addBag(3, 2); w.addFish(0, 3); w.addFish(4, 1);
  assert.equal(w.sellFish(0, FISH[0].price, 1), 100); assert.deepEqual(w.fish(), [2, 0, 0, 0, 1]); assert.equal(w.sellFish(0, FISH[0].price), 200); assert.equal(w.sellFish(0, FISH[0].price), 0); assert.equal(w.sellFish(4, FISH[4].price), 5000);
  assert.equal(w.read().coins, 5300); assert.deepEqual(w.fish(), [0, 0, 0, 0, 0]); assert.equal(w.bag()[3], 2); mem['ppung.fish'] = '깨짐'; assert.equal(w.fish()[0], 0); assert.equal(w.fish().length, FISH.length);
  for (let i = 1; i < FISH.length; i++) assert(FISH[i].price > FISH[i - 1].price); }
console.log('낚시터 모두 통과');
