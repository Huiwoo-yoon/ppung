// AI 친구. 앞의 장애물을 보고 갈 길을 고른 뒤, 상대가 있는 자리에 맞춰 균형을 잡아 민다.
import { obstacleAt, RAFT_R } from './course.js';
import { wrap, hurts } from './sim.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function wanted(sim) {
  const c = sim.course, i = clamp(Math.floor(sim.s), 0, c.n - 1), v = Math.hypot(sim.vx, sim.vz);
  let rampAhead = false, open = false;
  for (let k = i; k < Math.min(c.n, i + 22); k++) { if (c.gap[k] || c.boost[k]) rampAhead = true; if (!c.gap[k] && !(c.wl[k] && c.wr[k]) && k < i + 12) open = true; }
  const look = 6 + v * 0.45, cruise = rampAhead ? 15 : open ? 7.5 : c.snow ? 12 : 10;
  let best = 1e9, lane = 0;
  for (let k = -4; k <= 4; k++) {
    const d = (k / 4) * Math.max(0, c.hw[Math.min(c.n - 1, i + 8)] - RAFT_R - (open || rampAhead ? 1.6 : 0.4));
    let cost = Math.abs(d) * (open || rampAhead ? 0.6 : 0.12) + Math.abs(d - sim.d) * 0.25;
    // 위험하지 않으면 코인 쪽으로 조금 간다
    c.coins.forEach((q, j) => { if (!sim.coins[j] && q.s > sim.s + 3 && q.s < sim.s + 16 && Math.abs(q.d - d) < 2) cost -= 0.25; });
    for (const o of c.obstacles) {
      const s = o.s ?? obstacleAt(c, o, sim.t).s, ds = s - sim.s;
      if (ds < -2 || ds > (o.type === 'ball' ? 34 : 20)) continue;
      const close = o.type === 'ball' ? v + o.speed : o.type === 'belly' ? Math.max(v - o.speed, 2) : Math.max(v, 4);
      const p = obstacleAt(c, o, sim.t + Math.max(0, ds) / close);
      const room = Math.abs(p.d - d) - (o.r + RAFT_R + 0.8);
      if (room < 0) cost += (3 - room) * (hurts(o) ? 3 : 1.5) * (1.2 - ds / 40);
    }
    if (cost < best) { best = cost; lane = d; }
  }
  const p = c.at(sim.s + look, lane), dx = p.x - sim.x, dz = p.z - sim.z, l = Math.hypot(dx, dz) || 1;
  const gx = (dx / l) * cruise, gz = (dz / l) * cruise;
  // 눈썰매는 내리막이 끌어 주는 만큼 덜 민다
  const pull = c.snow ? Math.max(0, c.y[i] - c.y[Math.min(c.n - 1, i + 1)]) * c.pull : 0;
  return { x: (gx - sim.vx) * 2 + gx * 0.8 - Math.cos(c.h[i]) * pull, z: (gz - sim.vz) * 2 + gz * 0.8 - Math.sin(c.h[i]) * pull };
}

export class Buddy {
  // lead=true면 혼자서도 계속 밀고, 아니면 상대가 최근에 뀌었을 때만 같이 민다.
  constructor(me, lead = false) { this.me = me; this.lead = lead; this.idle = 0; this.rest = false; }
  think(sim, dt) {
    const p = sim.players[this.me], q = sim.players[1 - this.me];
    this.idle = q.want ? 0 : this.idle + dt;
    const n = wanted(sim), behind = Math.atan2(-n.z, -n.x), mag = Math.hypot(n.x, n.z);
    const mine = wrap(sim.th + p.phi - behind), other = wrap(sim.th + q.phi - behind);
    const side = Math.sign(wrap(p.phi - q.phi)) || 1;
    // 상대가 치우친 만큼 반대로 서서 균형을 맞춘다
    let goal = Math.abs(other) < 1.3 ? clamp(-other, -1, 1) : 0;
    if (Math.abs(wrap(goal - other)) < 0.8) goal = other + side * 0.8;
    const err = wrap(goal - mine);
    const dir = Math.abs(err) > 0.12 ? -Math.sign(err) : 0;
    if (p.gas < 0.08) this.rest = true; else if (p.gas > 0.45) this.rest = false;
    const go = !this.rest && mag > 4 && Math.cos(mine) > 0.55 && (this.lead || this.idle < 2.5);
    sim.input(this.me, dir, go);
  }
}
