// node test.mjs — 코스를 끝까지 갈 수 있는지, 규칙이 맞는지 화면 없이 확인
import assert from 'node:assert';
import { Sim, DT, wrap } from './sim.js';
import { Buddy } from './ai.js';
import { course } from './course.js';

function play(name, setup, limit = 900) {
  const sim = new Sim(), brains = setup(sim), ev = {}, where = {};
  while (sim.mode !== 'done' && sim.t < limit) {
    for (const b of brains) b(sim);
    sim.step();
    for (const e of sim.events) { ev[e.type] = (ev[e.type] || 0) + 1; if (e.type === 'fall' || e.type === 'hurt') { const k = course.stages[sim.cp].name; where[k] = (where[k] || 0) + 1; } }
    sim.events.length = 0;
    assert(Number.isFinite(sim.x + sim.y + sim.z), 'NaN');
  }
  console.log(name, sim.mode, sim.clock.toFixed(0) + '초', course.stages[sim.cp].name, 's=' + sim.s.toFixed(0) + '/' + course.finish, JSON.stringify(ev), JSON.stringify(where));
  return sim;
}
const buddy = (i, lead) => { const b = new Buddy(i, lead); return (s) => b.think(s, DT); };
// 서툰 사람: 반응이 느리고(0.35초마다 판단) 방향도 자주 틀린다
let seed = 1; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const clumsy = (i) => { const b = new Buddy(i, true); let left = 0, k = [0, false]; return (s) => { if ((left -= DT) <= 0) { b.think(s, 0.35); left = 0.25 + rnd() * 0.25; k = [s.players[i].dir, s.players[i].want]; if (rnd() < 0.2) k = [Math.sign(rnd() - 0.5), rnd() < 0.7]; } s.input(i, ...k); }; };

{ const s = play('AI+AI', () => [buddy(0, true), buddy(1, true)]); assert.equal(s.mode, 'done'); }
for (let i = 0; i < 6; i++) { const s = play('서툰 사람+AI', () => [clumsy(0), buddy(1)]); assert.equal(s.mode, 'done'); }

// 아무것도 안 누르면 AI 혼자 끝내 주지 않는다
{ const s = play('가만히 있기', () => [buddy(1)], 60); assert(s.s < 120); }

// 추진 방향: 뒤에서 뀌면 앞으로, 오른쪽으로 옮기면 왼쪽으로 밀린다
{ const s = new Sim(); s.mode = 'run'; s.players[0].phi = Math.PI; s.players[1].phi = 0;
  s.input(0, 0, true); for (let i = 0; i < 60; i++) s.step(); assert(s.vx > 3 && Math.abs(s.vz) < 0.5);
  s.input(0, 1, true); for (let i = 0; i < 30; i++) s.step(); assert(s.vz < -0.5); assert(wrap(s.players[0].phi - Math.PI) < 0); }

// 하트 3개를 잃으면 한 구간 뒤로
{ const s = new Sim(); s.mode = 'run'; s.cp = 2; s.place(); for (let i = 0; i < 3; i++) { s.inv = 0; s.hurt(); }
  assert.equal(s.mode, 'over'); for (let i = 0; i < 200; i++) s.step(); assert.equal(s.cp, 1); assert.equal(s.hearts, 3); }

// 온라인: 손님 쪽 계산이 방장과 0.1초 늦은 신호로도 붙어 있는지
{ const host = new Sim(), guest = new Sim(false), q = [], b0 = new Buddy(0, true), b1 = new Buddy(1, true); let worst = 0, sum = 0, n = 0;
  for (let i = 0; i < 60 * 60; i++) {
    b0.think(host, DT); b1.think(host, DT); host.step(); host.events.length = 0;
    guest.input(1, host.players[1].dir, host.players[1].want); guest.step();
    if (i % 5 === 0) q.push([i + 6, JSON.stringify(host.pack())]);
    while (q.length && q[0][0] <= i) guest.unpack(JSON.parse(q.shift()[1]), 1);
    if (host.mode === 'run' && guest.mode === 'run') { const e = Math.hypot(host.x - guest.x, host.z - guest.z); worst = Math.max(worst, e); sum += e; n++; }
  }
  console.log('온라인 오차 평균', (sum / n).toFixed(2), '최대', worst.toFixed(2)); assert(sum / n < 0.8); }
console.log('모두 통과, 코스 길이', course.finish);
