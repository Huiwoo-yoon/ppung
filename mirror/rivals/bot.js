// AI 라이벌: 가까운 상대를 찾아가 보이면 쏜다. 함정은 돌아가고, 아프면 안전지대로 간다.
import { turnTo } from '../maze.js';
import { GUNS } from './guns.js';
import { TRAPS, dist, sees, mid, HP } from './rivals.js';

export class Bot {
  constructor(id) { this.id = id; this.plan = 0; this.way = null; this.see = 0; this.gap = 0; this.side = 1; this.miss = 0; this.swap = 0; this.heal = false; }
  think(g, dt) {
    const p = g.get(this.id); p.ctl = { f: 0, r: 0, fire: false }; if (!p || p.dead || g.mode !== 'run') return;
    const foe = g.players.filter((q) => q !== p && !q.dead).sort((a, b) => dist(a, p) - dist(b, p))[0]; if (!foe) return;
    const d = dist(foe, p), eye = d < 8 && !foe.safe && sees(g.m, p, foe), here = g.m.cell(p.x, p.z);
    if (p.hp < 35 && p.rest > 3 && !p.tired && !g.sudden) this.heal = true; if (p.hp > HP * 0.8 || p.tired || g.sudden) this.heal = false;
    if ((this.swap -= dt) <= 0) { this.swap = 4 + Math.random() * 4; const have = GUNS.map((_, i) => i).filter((i) => g.owns(p, i) && !GUNS[i].near); g.pick(p, have[Math.floor(Math.random() * have.length)]); }
    if ((this.plan -= dt) <= 0) {
      this.plan = 0.25; if (Math.random() < 0.15) this.side *= -1;
      const goal = this.heal ? g.m.safe.reduce((a, b) => (dist(mid(a), p) < dist(mid(b), p) ? a : b)) : foe.safe ? this.wander(g, here) : g.m.cell(foe.x, foe.z);
      this.way = this.route(g, here, goal, true) ?? this.route(g, here, goal, false) ?? here;
    }
    let x = 0, z = 0;
    if (!(this.heal && g.m.safe.includes(here))) {
      if (eye && d < 3 && !this.heal) { const a = Math.atan2(foe.z - p.z, foe.x - p.x) + (Math.PI / 2) * this.side, q = { x: p.x + Math.cos(a) * 0.6, z: p.z + Math.sin(a) * 0.6 }; if (g.m.trapAt[g.m.cell(q.x, q.z)] < 0) { x = Math.cos(a) * 0.7; z = Math.sin(a) * 0.7; } } // 옆걸음
      else { const q = mid(this.way), l = dist(q, p); if (l > 0.08) { x = (q.x - p.x) / l; z = (q.z - p.z) / l; } }
    }
    const want = eye ? Math.atan2(foe.z - p.z, foe.x - p.x) + this.miss : Math.hypot(x, z) > 0.1 ? Math.atan2(z, x) : p.a, turn = turnTo(p.a, want); p.a += Math.sign(turn) * Math.min(Math.abs(turn), dt * 4);
    p.ctl.f = x * Math.cos(p.a) + z * Math.sin(p.a); p.ctl.r = -x * Math.sin(p.a) + z * Math.cos(p.a);
    this.see = eye ? this.see + dt : 0; this.gap -= dt;
    if (this.see > 0.45 && this.gap <= 0 && Math.abs(turn) < 0.3) { p.ctl.fire = true; if (g.canFire(p)) { this.miss = (Math.random() - 0.5) * 0.3; if (Math.random() < 0.3) this.gap = 0.3 + Math.random() * 0.7; } }
  }
  // 상대가 안전지대에 있으면 나올 때까지 아무 데나 돌아다닌다
  wander(g, here) { if (this.spot == null || this.spot === here || Math.random() < 0.05) do this.spot = Math.floor(Math.random() * g.m.n ** 2); while (g.m.trapAt[this.spot] >= 0 || g.m.safe.includes(this.spot)); return this.spot; }
  // 목표로 가는 다음 칸. shy면 함정 칸을 피한다
  route(g, from, goal, shy) {
    if (from === goal) return goal;
    const m = g.m, d = new Map([[goal, 0]]), q = [goal];
    for (const c of q) for (let s = 0; s < 4; s++) if (!m.wall(c, s)) {
      const e = m.next(c, s), t = m.trapAt[e]; if (d.has(e)) continue; if (e === from) return c;
      if (shy && t >= 0 && (!TRAPS[t].per || g.trapState(t) > 1)) continue; d.set(e, d.get(c) + 1); q.push(e);
    }
    return null;
  }
}
