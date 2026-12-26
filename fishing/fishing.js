// 낚시터 규칙. 화면과 무관해서 node로도 돌릴 수 있다 (test.mjs).
// 찌를 던지고 → 물면 당기고 → 거대한 생선이 튀어 오르면 시간 안에 때려서 잡는다
export const DT = 1 / 60, CAST = 9, WALK = 6;
// gifts: 나오는 무기 수, food: 나오는 어묵 수, price: 팔 때 받는 돈
export const FISH = [
  { name: '어린 고등어', hp: 8, time: 6, gifts: 1, food: 1, price: 100, body: 0x4f7fb0, belly: 0xe6eef5 },
  { name: '성난 연어', hp: 12, time: 6.5, gifts: 1, food: 2, price: 200, body: 0xc94a3a, belly: 0x5f8a6a },
  { name: '얼룩 농어', hp: 15, time: 7, gifts: 2, food: 2, price: 400, body: 0x6b7a3c, belly: 0xe2d9a8 },
  { name: '벽돌 돌돔', hp: 20, time: 8, gifts: 2, food: 3, price: 1000, body: 0x9a5a44, belly: 0x5d3329 },
  { name: '황금 잉어', hp: 24, time: 8.5, gifts: 3, food: 3, price: 5000, body: 0xffc21a, belly: 0xfff2b0 },
];
const ODDS = [0.34, 0.28, 0.2, 0.12, 0.06];
// 땅: 풀밭(x < 0), 부두 길, 부두 끝의 넓은 자리. m만큼 가장자리에서 떨어진 곳만
export const SHORE = 16, SIDE = 26, PIER = { w: 2.2, x0: 18, x1: 27, z: 9 };
export const land = (x, z, m = 0) => (x > -SHORE + m && x < -m && Math.abs(z) < SIDE - m) || (x > -1 && x < PIER.x1 - m && Math.abs(z) < PIER.w - m) || (x > PIER.x0 + m && x < PIER.x1 - m && Math.abs(z) < PIER.z - m);

export class Lake {
  constructor() { this.t = 0; this.events = []; this.me = { x: 25, z: 0, a: 0, p: -0.12, v: 0, ctl: { x: 0, z: 0 }, fish: null }; }
  emit(type, d) { this.events.push({ type, ...d }); }
  step(dt = DT) {
    this.t += dt; const p = this.me, c = p.ctl, len = Math.max(1, Math.hypot(c.x, c.z)), go = p.fish?.st === 'fight' ? 0 : WALK, x = p.x + (c.x / len) * go * dt, z = p.z + (c.z / len) * go * dt, ox = p.x, oz = p.z;
    if (land(x, p.z, 0.6)) p.x = x; if (land(p.x, z, 0.6)) p.z = z; p.v = Math.hypot(p.x - ox, p.z - oz) / dt;
    const f = p.fish; if (!f) return;
    f.t -= dt; f.shake = Math.max(0, (f.shake || 0) - dt * 5);
    if (f.st !== 'fight' && Math.hypot(p.x - f.x, p.z - f.z) > 16) { p.fish = null; this.emit('reel'); return; }
    if (f.t > 0) return;
    if (f.st === 'wait') { f.st = 'bite'; f.t = 1.8; this.emit('bite'); }
    else if (f.st === 'bite') { f.st = 'wait'; f.t = 1 + Math.random() * 2; }
    else { p.fish = null; this.emit('escape'); }
  }
  // 왼쪽 클릭 하나로 던지고, 당기고, 때린다. 한 일을 돌려준다
  rod() {
    const p = this.me, f = p.fish;
    if (!f) {
      const x = p.x + Math.cos(p.a) * CAST, z = p.z + Math.sin(p.a) * CAST; if (land(x, z, -0.6) || x < 1) return 'far';
      p.fish = { st: 'wait', t: 1.6 + Math.random() * 2.6, x, z }; this.emit('cast', { x, z }); return 'cast';
    }
    if (f.st === 'wait') { p.fish = null; this.emit('reel'); return 'reel'; }
    if (f.st === 'bite') {
      let r = Math.random(), k = 0; while (r > ODDS[k] && k < ODDS.length - 1) r -= ODDS[k++];
      Object.assign(f, { st: 'fight', kind: k, hp: FISH[k].hp, t: FISH[k].time, shake: 0 }); this.emit('leap', { x: f.x, z: f.z }); return 'leap';
    }
    f.hp--; f.shake = 1; this.emit('punch'); if (f.hp > 0) return 'punch';
    const F = FISH[f.kind]; p.fish = null; this.emit('catch', { kind: f.kind, food: F.food, got: Array.from({ length: F.gifts }, () => 1 + Math.floor(Math.random() * 10)) }); return 'catch'; // got: sea.js ITEMS의 1~10번
  }
}
