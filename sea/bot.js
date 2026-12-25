// AI 상대: 얼음을 줍고, 가끔 낚시하고, 가까운 사람에게 던진다. 함정은 피해 다닌다.
import { TRAPS, SPOTS, SPOT_R, ITEMS, ICE, FOOD, dist } from './sea.js';

export class Bot {
  constructor(id) { this.id = id; this.plan = 0; this.fishy = false; this.shoot = 1; this.click = 0; this.turn = Math.random() < 0.5 ? 1 : -1; }
  think(sea, dt) {
    const p = sea.get(this.id); if (p.dead || sea.mode !== 'run') { p.ctl = { x: 0, z: 0, boost: false }; return; }
    if (p.food < 13 && p.inv[FOOD]) sea.eat(p);
    const special = p.inv.slice(1, 11).reduce((a, b) => a + b, 0), ammo = p.inv[ICE] + special;
    if ((this.plan -= dt) <= 0) { this.plan = 9 + Math.random() * 8; this.turn *= -1; this.fishy = special < 2 && Math.random() < 0.45; }
    if (p.food < 9 && !p.inv[FOOD]) this.fishy = true;
    const foe = sea.players.filter((q) => q !== p && !q.dead).sort((a, b) => dist(a, p) - dist(b, p))[0], near = foe ? dist(foe, p) : 1e9;
    // 낚시
    if (p.fish) {
      p.ctl = { x: 0, z: 0, boost: false };
      if ((this.click -= dt) <= 0 && p.fish.st !== 'wait') { this.click = p.fish.st === 'bite' ? 0.5 : 0.24 + Math.random() * 0.12; sea.rod(p); }
      return;
    }
    let goal = null, boost = false, stop = 0;
    if (this.fishy && near > 14) {
      const s = SPOTS.reduce((a, b) => (dist(a, p) < dist(b, p) ? a : b)); goal = s; stop = SPOT_R - 5;
      if (dist(s, p) < SPOT_R - 3 && Math.hypot(p.vx, p.vz) < 3) { p.a = Math.atan2(p.z - s.z, p.x - s.x); sea.rod(p); if (special >= 2) this.fishy = false; }
    } else if (ammo && foe && (ammo > 2 || near < 26)) {
      goal = foe; stop = 13; boost = near > 40 && p.food > 13;
    } else { let best = 1e9; for (const q of sea.ice) if (sea.t >= q.back) { const d = dist(q, p) + (TRAPS.some((o) => dist(o, q) < o.r + 3) ? 60 : 0); if (d < best) { best = d; goal = q; } } }
    let x = 0, z = 0;
    if (goal) { const d = dist(goal, p) || 1, k = d > stop + 2 ? 1 : d < stop - 2 ? -0.7 : 0, ux = (goal.x - p.x) / d, uz = (goal.z - p.z) / d; x = ux * k; z = uz * k; if (goal === foe && d < 22) { x += -uz * this.turn * 0.8; z += ux * this.turn * 0.8; } }
    for (const o of TRAPS) { const d = dist(o, p), r = (o.id === 'pirate' ? 14 : o.r) + 6; if (d < r) { const k = 2.4 * (1 - d / r) + 0.3, dx = (p.x - o.x) / d, dz = (p.z - o.z) / d; x += dx * k - dz * this.turn * k * 0.7; z += dz * k + dx * this.turn * k * 0.7; } } // 돌아서 피한다
    for (const s of SPOTS) if (goal !== s && dist(s, p) < 9) { x += (p.x - s.x) / 6; z += (p.z - s.z) / 6; }
    p.ctl = { x, z, boost };
    if (foe) p.a += Math.atan2(Math.sin(Math.atan2(foe.z - p.z, foe.x - p.x) - p.a), Math.cos(Math.atan2(foe.z - p.z, foe.x - p.x) - p.a)) * Math.min(1, dt * 4);
    if ((this.shoot -= dt) <= 0 && ammo && near < 30) {
      const have = ITEMS.map((_, i) => i).filter((i) => i !== FOOD && p.inv[i]), i = have[Math.floor(Math.random() * have.length)], t = near / ITEMS[i].v, miss = 0.6 + near * 0.07;
      p.sel = i; sea.throw(p, i, { x: foe.x + foe.vx * t + (Math.random() - 0.5) * 2 * miss, y: foe.y + 1, z: foe.z + foe.vz * t + (Math.random() - 0.5) * 2 * miss }); this.shoot = 1.1 + Math.random() * 1.5;
    }
  }
}
