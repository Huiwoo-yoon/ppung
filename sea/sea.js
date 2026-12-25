// 바다 싸움터 규칙. 화면과 무관해서 node로도 돌릴 수 있다 (test.mjs).
// 온라인에서는 각자 자기 캐릭터만 계산한다(local). 던진 것은 모두가 똑같이 그리고, 맞았는지는 맞은 쪽이 정한다.
import { ARMS } from './arms.js';
export const DT = 1 / 60, SEA = 150, GOAL = 5, TIME = 300, RIDE = 1.7;
const ACC = 14, DRAG = 1.5, BOOST = 1.9, GRAV = 20;
export const FULL = 20; // 하트 10칸, 허기 10칸 (반 칸이 1)

// ---------- 던지는 것 ----------
// 0번 얼음은 바다에서 줍고, 1~10번은 낚시로만 얻는다. 11번 어묵은 생선을 잡으면 나오는 먹을 것.
// 12번부터는 상점에서 산 무기
export const ITEMS = [
  { icon: '🧊', name: '얼음덩이', desc: '바다에서 주워요', dmg: 2, v: 28, g: 14 },
  { icon: '🐡', name: '복어 폭탄', desc: '펑! 넓게 터져요', dmg: 5, v: 26, g: 16, blast: 5 },
  { icon: '🦑', name: '먹물 오징어', desc: '화면이 까매져요', dmg: 2, v: 28, g: 14, ink: 4 },
  { icon: '⚡', name: '전기뱀장어', desc: '찌릿! 못 움직여요', dmg: 3, v: 30, g: 10, stun: 1.6 },
  { icon: '🦀', name: '집게 꽃게', desc: '달라붙어 계속 꼬집어요', dmg: 1, v: 28, g: 14, pinch: 4 },
  { icon: '🐟', name: '냉동 참치', desc: '무겁고 아주 아파요', dmg: 7, v: 23, g: 18, knock: 20 },
  { icon: '🐚', name: '조개 부메랑', desc: '던지면 돌아와요', dmg: 3, v: 26, g: 0, back: true },
  { icon: '🪼', name: '독 해파리', desc: '느려져요', dmg: 2, v: 26, g: 14, slow: 5 },
  { icon: '⭐', name: '불가사리 표창', desc: '세 개가 한꺼번에', dmg: 2, v: 32, g: 8, fan: 3 },
  { icon: '🚀', name: '정어리 로켓', desc: '상대를 쫓아가요', dmg: 4, v: 19, g: 0, home: true },
  { icon: '⚓', name: '녹슨 닻', desc: '맞으면 끌려와요', dmg: 4, v: 27, g: 14, pull: true },
  { icon: '🍢', name: '어묵', desc: '먹으면 배가 불러요', dmg: 1, v: 28, g: 14 },
  ...ARMS,
];
export const ICE = 0, FOOD = 11, MAX_STACK = 16;

// ---------- 낚시 ----------
// 찌를 던지고 → 물면 당기고 → 거대한 생선이 튀어 오르면 시간 안에 때려서 잡는다
export const FISH = [
  { name: '어린 고등어', hp: 8, time: 6, gifts: 1, food: 1, body: 0x4f7fb0, belly: 0xe6eef5 },
  { name: '성난 연어', hp: 12, time: 6.5, gifts: 1, food: 2, body: 0xc94a3a, belly: 0x5f8a6a },
  { name: '얼룩 농어', hp: 15, time: 7, gifts: 2, food: 2, body: 0x6b7a3c, belly: 0xe2d9a8 },
  { name: '벽돌 돌돔', hp: 20, time: 8, gifts: 2, food: 3, body: 0x9a5a44, belly: 0x5d3329 },
  { name: '황금 잉어', hp: 24, time: 8.5, gifts: 3, food: 3, body: 0xffc21a, belly: 0xfff2b0 },
];
const ODDS = [0.34, 0.28, 0.2, 0.12, 0.06];
export const SPOT_R = 15, ISLE = 5;
const polar = (r, deg) => ({ x: r * Math.cos((deg * Math.PI) / 180), z: r * Math.sin((deg * Math.PI) / 180) });
export const SPOTS = [45, 135, 225, 315].map((d) => polar(62, d));
export const STARTS = [0, 180, 90, 270].map((d) => polar(100, d));

// ---------- 함정 20가지 ----------
const T = (id, icon, name, tip, r, pos, more) => ({ id, icon, name, tip, r, ...pos, ...more });
export const TRAPS = [
  T('whirl', '🌀', '소용돌이', '가운데로 빨려 들어가요', 17, { x: 0, z: 0 }),
  T('mine', '💣', '기뢰 밭', '건드리면 터져요', 10, polar(37, 0), { dmg: 5, vy: 8, knock: 14 }),
  T('shark', '🦈', '상어 떼', '빙글빙글 돌며 물어요', 12, polar(37, 60), { dmg: 4, knock: 10 }),
  T('jelly', '🎐', '해파리 떼', '따갑고 느려져요', 9, polar(37, 120)),
  T('geyser', '⛲', '물기둥', '솟구쳐서 날려 버려요', 10, polar(37, 180), { dmg: 2, vy: 14 }),
  T('urchin', '🦔', '가시 성게', '닿으면 찔려요', 9, polar(37, 240), { dmg: 2, knock: 12 }),
  T('storm', '⛈️', '번개 구름', '빨간 동그라미에 번개가 쳐요', 12, polar(37, 300), { dmg: 5, stun: 0.5 }),
  T('berg', '🏔️', '박치기 빙산', '두 빙산이 쾅 부딪혀요', 11, polar(82, 22), { dmg: 4, knock: 12 }),
  T('tentacle', '🐙', '문어 다리', '내리쳐요', 11, polar(82, 68), { dmg: 4, knock: 10 }),
  T('weed', '🌿', '엉킨 해초', '아주 느려져요', 10, polar(82, 112)),
  T('oil', '🛢️', '기름 바다', '미끄러워서 못 멈춰요', 11, polar(82, 158)),
  T('pirate', '🏴‍☠️', '해적선', '대포를 쏴요', 26, polar(82, 202), { dmg: 4, knock: 12, solid: 4.2 }),
  T('log', '🪵', '회전 통나무', '빙빙 돌며 쳐요', 10, polar(82, 248), { dmg: 2, knock: 20 }),
  T('volcano', '🌋', '화산섬', '불돌이 떨어져요', 18, polar(82, 292), { dmg: 4, knock: 6, solid: 6 }),
  T('current', '💨', '거센 물살', '한쪽으로 떠밀려요', 13, polar(82, 338)),
  T('whale', '🐋', '고래', '그림자가 보이면 도망쳐요', 13, polar(125, 45), { dmg: 3, vy: 16 }),
  T('fog', '☠️', '독 안개', '숨 쉴 때마다 아파요', 12, polar(125, 90)),
  T('eel', '🔌', '전기 바다', '번쩍일 때 찌릿해요', 11, polar(125, 135), { dmg: 3, stun: 0.8 }),
  T('clam', '🦪', '왕조개', '들어가면 덥석 물어요', 4, polar(125, 225)),
  T('freeze', '❄️', '꽁꽁 바다', '오래 있으면 얼어요', 10, polar(125, 315)),
];
const hash = (n) => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
const at = (o, r, a) => ({ x: o.x + Math.cos(a) * r, z: o.z + Math.sin(a) * r });
// 때때로 터지는 동그라미: warn 0→1 예고, hot이면 지금 맞는다
const pulse = (t, period, phase, warn, hot) => { const u = (((t / period + phase) % 1) + 1) % 1 * period, w = period - hot - warn; return { u, lap: Math.floor(t / period + phase), warn: u < w ? 0 : Math.min(1, (u - w) / warn), hot: u >= period - hot, f: Math.max(0, (u - period + hot) / hot) }; };
// 시각 t에 함정의 움직이는 부분이 있는 곳. 시간만으로 정해져서 모두에게 똑같다. 화면도 이것을 그린다.
export function parts(o, t) {
  const many = (n, f) => Array.from({ length: n }, (_, i) => f(i));
  switch (o.id) {
    case 'mine': return many(7, (i) => ({ ...at(o, i ? 7 : 0, i * 1.047), r: 1.1, hot: true }));
    case 'shark': return many(3, (i) => { const a = t * 0.8 + i * 2.09, r = i === 2 ? 5 : 10; return { ...at(o, r, a), r: 1.4, hot: true, a: a + Math.PI / 2 }; });
    case 'geyser': return many(5, (i) => ({ ...at(o, i ? 7 : 0, i * 1.571), r: 2, ...pulse(t, 4, i * 0.23, 1, 0.7) }));
    case 'urchin': return many(8, (i) => ({ ...at(o, i < 3 ? 3 : 7.5, i * 2.1), r: 1.1, hot: true }));
    case 'storm': return many(4, (i) => { const p = pulse(t, 2.8, i * 0.25, 1.1, 0.25); return { ...at(o, 9.5 * Math.sqrt(hash(p.lap * 3 + i)), 6.28 * hash(p.lap * 7 + i)), r: 3, ...p }; });
    case 'berg': { const g = 3 + 5 * Math.abs(Math.cos(t * 0.9)); return [-1, 1].map((s) => ({ x: o.x + s * g, z: o.z, r: 2.8, hot: g < 4.6, s })); }
    case 'tentacle': return many(5, (i) => ({ ...at(o, 7, i * 1.257), r: 2.4, ...pulse(t, 3.6, i * 0.37, 0.9, 0.35) }));
    case 'pirate': return many(2, (i) => { const k = Math.floor(t / 2.2 + i * 0.5), f = t / 2.2 + i * 0.5 - k; return { ...at(o, 5 + f * 21, k * 2.4 + i), r: 1, hot: true, f }; });
    case 'volcano': return many(4, (i) => { const p = pulse(t, 3, i * 0.25, 1.4, 0.3); return { ...at(o, 8 + 8 * hash(p.lap * 5 + i), 6.28 * hash(p.lap * 9 + i)), r: 2, ...p }; });
    case 'whale': return many(2, (i) => { const p = pulse(t, 7, i * 0.5, 2.4, 0.9); return { ...at(o, 8 * hash(p.lap + i * 31), 6.28 * hash(p.lap + 50 + i * 17)), r: 4.5, ...p }; });
    case 'eel': return [{ x: o.x, z: o.z, r: o.r - 1, ...pulse(t, 4, 0, 1, 1) }];
    default: return [];
  }
}
export const logAngle = (t) => t * 1.1;

// from에서 speed로 던져 to에 닿는 속도 (g: 떨어지는 힘)
export function aim(from, to, v, g) {
  const dx = to.x - from.x, dz = to.z - from.z, d = Math.hypot(dx, dz) || 0.01, dy = to.y - from.y;
  let up = dy / d;
  if (g) { const q = v ** 4 - g * (g * d * d + 2 * dy * v * v); up = q < 0 ? 0.8 : (v * v - Math.sqrt(q)) / (g * d); }
  const c = 1 / Math.hypot(1, up); return { x: (dx / d) * v * c, y: v * up * c, z: (dz / d) * v * c };
}

export class Sea {
  // list: [{id, char, name, local, bot}]
  constructor(list, seed = 1) {
    this.t = 0; this.mode = 'count'; this.wait = 3; this.events = []; this.out = []; this.shots = []; this.nextShot = 0; this.seed = seed;
    this.players = list.map((p, i) => ({ ...p, home: STARTS[i], inv: ITEMS.map(() => 0), sel: 0, deaths: {}, ctl: { x: 0, z: 0, boost: false }, a: 0, p: -0.12, vy: 0, y: 0 }));
    for (const p of this.players) this.spawn(p);
    this.ice = Array.from({ length: 90 }, (_, i) => { let q, k = 0; do q = polar(12 + 130 * Math.sqrt(hash(seed + i * 3 + k * 991)), 360 * hash(seed + i * 7 + 1 + k++ * 773)); while (SPOTS.some((s) => dist(s, q) < ISLE + 2) || TRAPS.some((o) => o.solid && dist(o, q) < o.solid + 2)); return { ...q, back: 0 }; });
    this.gone = {}; // 터진 기뢰, 닫힌 조개가 돌아오는 시각
  }
  emit(type, d) { this.events.push({ type, ...d }); }
  get(id) { return this.players.find((p) => p.id === id); }
  score(id) { return this.players.reduce((s, p) => s + (p.deaths[id] || 0), 0); }
  spawn(p) {
    Object.assign(p, { x: p.home.x, z: p.home.z, vx: 0, vz: 0, y: 0, vy: 0, hp: FULL, food: FULL, dead: 0, guard: 2.5, safe: 0, stun: 0, slow: 0, slip: 0, ink: 0, pinch: 0, pinchT: 0, cold: 0, frozen: 0, regen: 0, tick: 0, cool: 0, fish: null, by: null, byT: 0, fart: false, zone: null });
    p.a = Math.atan2(-p.home.z, -p.home.x);
    ITEMS.forEach((t, i) => { if (t.id) p.inv[i] = t.n * (p.arms?.[t.id] || 0); }); // 산 무기는 태어날 때마다 채운다
  }

  step(dt = DT) {
    this.t += dt;
    if (this.mode === 'count') { if ((this.wait -= dt) > 0) return; this.mode = 'run'; this.t = 0; this.emit('go'); }
    if (this.mode === 'over') return;
    for (const p of this.players) if (p.local) this.live(p, dt); else this.follow(p, dt);
    this.fly(dt);
    for (const [i, q] of this.ice.entries()) if (this.t >= q.back) for (const p of this.players) {
      if (!p.local || p.dead || p.y > 1.5 || p.inv[ICE] >= MAX_STACK || dist(p, q) > 2.8) continue;
      p.inv[ICE]++; q.back = this.t + 14; this.emit('pick', { id: p.id }); this.out.push({ k: 'ice', i }); break;
    }
    if (this.t >= TIME || this.players.some((p) => this.score(p.id) >= GOAL)) this.finish();
  }
  finish() { if (this.mode === 'over') return; this.mode = 'over'; this.emit('over'); }
  ranking() { const sum = (p) => Object.values(p.deaths).reduce((a, b) => a + b, 0); return [...this.players].sort((a, b) => this.score(b.id) - this.score(a.id) || sum(a) - sum(b)); }

  // ---------- 내 캐릭터 ----------
  live(p, dt) {
    if (p.dead > 0) { if ((p.dead -= dt) <= 0) { this.spawn(p); this.emit('spawn', { id: p.id }); } return; }
    for (const k of ['guard', 'safe', 'stun', 'slow', 'slip', 'ink', 'frozen', 'cool', 'byT']) p[k] = Math.max(0, p[k] - dt);
    if (p.pinch > 0 && (p.pinchT -= dt) <= 0) { p.pinch--; p.pinchT = 1; this.hurt(p, 1, { by: p.pinchBy, soft: true }); if (p.dead) return; }
    this.hunger(p, dt);
    const fighting = p.fish?.st === 'fight', still = p.stun > 0 || p.frozen > 0 || fighting, z = (p.zone = this.zoneOf(p));
    const c = p.ctl, len = Math.max(1, Math.hypot(c.x, c.z)), moving = Math.hypot(c.x, c.z) > 0.1;
    p.fart = !still && c.boost && moving && p.food > 6;
    if (p.fart) p.food = Math.max(0, p.food - dt / 2.4);
    let acc = still ? 0 : ACC * (p.fart ? BOOST : 1), drag = DRAG;
    if (p.slow > 0) acc *= 0.5;
    if (z === 'weed') acc *= 0.35;
    if (z === 'oil' || p.slip > 0) { acc *= 0.25; drag = 0.12; }
    if (p.y > 0) acc *= 0.3;
    p.vx += ((c.x / len) * acc - p.vx * drag) * dt; p.vz += ((c.z / len) * acc - p.vz * drag) * dt;
    if (fighting) { p.vx *= 1 - 4 * dt; p.vz *= 1 - 4 * dt; }
    p.x += p.vx * dt; p.z += p.vz * dt;
    if (p.y > 0 || p.vy > 0) { p.vy -= GRAV * dt; p.y += p.vy * dt; if (p.y <= 0) { p.y = p.vy = 0; this.emit('splash', { x: p.x, z: p.z, big: true }); } }
    const far = Math.hypot(p.x, p.z); if (far > SEA) { p.x *= SEA / far; p.z *= SEA / far; const vn = (p.vx * p.x + p.vz * p.z) / SEA; if (vn > 0) { p.vx -= (p.x / SEA) * vn * 1.5; p.vz -= (p.z / SEA) * vn * 1.5; } }
    for (const s of SPOTS) this.solid(p, s, ISLE);
    for (const o of this.players) if (o !== p && !o.dead) this.solid(p, o, RIDE);
    if (p.y < 1.2) this.traps(p, dt); 
    if (!p.dead) this.fishing(p, dt);
  }
  solid(p, o, r) {
    const dx = p.x - o.x, dz = p.z - o.z, d = Math.hypot(dx, dz) || 0.01, min = r + RIDE; if (d >= min || p.y > 3) return false;
    p.x = o.x + (dx / d) * min; p.z = o.z + (dz / d) * min; const vn = (p.vx * dx + p.vz * dz) / d; if (vn < 0) { p.vx -= (dx / d) * vn * 1.6; p.vz -= (dz / d) * vn * 1.6; } return true;
  }
  // 마인크래프트처럼: 배부르면 하트가 차고, 배고프면 방귀를 못 뀌고, 다 떨어지면 하트가 준다
  hunger(p, dt) {
    p.food = Math.max(0, p.food - dt / 13);
    if (p.food >= 16 && p.hp < FULL) { if ((p.regen += dt) > 2.5) { p.regen = 0; p.hp++; p.food -= 0.6; } }
    else if (p.food <= 0) { if ((p.regen += dt) > 4) { p.regen = 0; if (p.hp > 1) this.hurt(p, 1, { soft: true, starve: true }); } }
    else p.regen = 0;
  }
  eat(p) {
    if (p.dead || this.mode !== 'run' || !p.inv[FOOD] || p.food > FULL - 1) return false;
    p.inv[FOOD]--; p.food = Math.min(FULL, p.food + 6); this.emit('eat', { id: p.id }); return true;
  }
  hurt(p, dmg, o = {}) {
    if (p.dead || p.guard > 0 || this.mode !== 'run') return false;
    if (o.trap) { if (p.safe > 0) return false; p.safe = 0.9; }
    p.hp -= dmg; if (o.by && o.by !== p.id) { p.by = o.by; p.byT = 7; }
    if (!o.soft) {
      if (p.fish) this.lose(p);
      if (o.knock) { const d = Math.hypot(o.dx, o.dz) || 1; p.vx = (o.dx / d) * o.knock; p.vz = (o.dz / d) * o.knock; }
      if (o.vy) { p.vy = o.vy; p.y = Math.max(p.y, 0.01); }
      if (o.stun) p.stun = Math.max(p.stun, o.stun);
    }
    this.emit('hurt', { id: p.id, dmg, soft: o.soft, trap: o.trap });
    if (p.hp <= 0) { // 함정에 쓰러져도 방금 때린 사람이 있으면 그 사람 점수
      const by = p.byT > 0 ? p.by : 'sea'; p.hp = 0; p.dead = 3.5; p.fish = null; p.deaths[by] = (p.deaths[by] || 0) + 1; this.emit('ko', { id: p.id, by, trap: o.trap });
    }
    return true;
  }

  // ---------- 함정 ----------
  zoneOf(p) { return p.y > 1.2 ? null : TRAPS.find((o) => dist(o, p) < o.r)?.id ?? null; }
  traps(p, dt) {
    const o = TRAPS.find((q) => dist(q, p) < q.r + 5); if (!o) { p.cold = 0; return; }
    const dx = p.x - o.x, dz = p.z - o.z, d = Math.hypot(dx, dz) || 0.01, inside = d < o.r, sting = (dmg, every) => { if ((p.tick += dt) > every) { p.tick = 0; this.hurt(p, dmg, { trap: o.id, soft: true }); } };
    if (o.solid) this.solid(p, o, o.solid);
    if (o.id !== 'freeze' || !inside) p.cold = Math.max(0, p.cold - dt);
    if (inside) switch (o.id) {
      case 'whirl': { const k = 1 - d / o.r; p.vx += (-dx / d * 15 * k - dz / d * 13 * k) * dt; p.vz += (-dz / d * 15 * k + dx / d * 13 * k) * dt; if (d < 2.6) this.hurt(p, 4, { trap: o.id, dx: p.vx, dz: p.vz, knock: 20, vy: 11 }); break; }
      case 'jelly': p.slow = Math.max(p.slow, 0.3); sting(1, 1.1); break;
      case 'fog': sting(1, 1.3); break;
      case 'current': p.vx += 17 * dt; p.vz += 9 * dt; break;
      case 'freeze': if (!p.frozen && (p.cold += dt) > 1.6) { p.cold = 0; if (this.hurt(p, 1, { trap: o.id })) p.frozen = 1.8; } break;
      case 'clam': if (d < 3 && this.t >= (this.gone.clam || 0)) { this.gone.clam = this.t + 5; this.out.push({ k: 'gone', n: 'clam' }); this.emit('snap', { x: o.x, z: o.z }); this.hurt(p, 3, { trap: o.id, stun: 1.8 }); } break;
      case 'log': { const a = logAngle(this.t), ux = Math.cos(a), uz = Math.sin(a), al = Math.max(-8.5, Math.min(8.5, dx * ux + dz * uz)), qx = dx - ux * al, qz = dz - uz * al; if (Math.hypot(qx, qz) < RIDE + 0.5) this.hurt(p, o.dmg, { trap: o.id, dx: qx, dz: qz, knock: o.knock }); break; }
    }
    if (o.id === 'berg') for (const q of parts(o, this.t)) if (this.solid(p, q, q.r) && q.hot) this.hurt(p, o.dmg, { trap: o.id, dx: 0.2, dz: dz || 1, knock: o.knock });
    if (o.dmg && !['berg', 'log'].includes(o.id)) for (const [i, q] of parts(o, this.t).entries()) {
      if (!q.hot || Math.hypot(p.x - q.x, p.z - q.z) > q.r + RIDE * 0.7) continue;
      if (o.id === 'mine') { if (this.t < (this.gone['m' + i] || 0)) continue; this.blow('m' + i, q); this.out.push({ k: 'gone', n: 'm' + i }); }
      this.hurt(p, o.dmg, { trap: o.id, dx: p.x - q.x, dz: p.z - q.z, knock: o.knock, vy: o.vy, stun: o.stun });
    }
  }
  blow(n, q) { this.gone[n] = this.t + 9; this.emit('boom', { x: q.x, z: q.z, r: 3 }); }

  // ---------- 던지기 ----------
  // to: 겨눈 곳 {x,y,z}
  throw(p, i, to) {
    const it = ITEMS[i]; if (this.mode !== 'run' || p.dead || p.cool > 0 || p.stun > 0 || p.frozen > 0 || p.fish?.st === 'fight' || !p.inv[i]) return false;
    p.inv[i]--; p.cool = 0.38; p.guard = 0; if (p.fish) p.fish = null;
    const from = it.sky ? { x: to.x, y: 30, z: to.z } : { x: p.x, y: p.y + 1.8, z: p.z }, v = it.sky ? { x: 0, y: -it.v, z: 0 } : aim(from, to, it.v, it.g), n = it.fan || 1;
    for (let k = 0; k < n; k++) {
      const a = (k - (n - 1) / 2) * 0.13, m = { k: 'shot', n: `${p.id}:${this.nextShot++}`, i, by: p.id, x: from.x, y: from.y, z: from.z, vx: v.x * Math.cos(a) - v.z * Math.sin(a), vy: v.y, vz: v.x * Math.sin(a) + v.z * Math.cos(a) };
      this.shots.push({ ...m, t: 0, hit: {} }); this.out.push(m);
    }
    this.emit('throw', { id: p.id, i }); return true;
  }
  fly(dt) {
    for (const s of this.shots) {
      const it = ITEMS[s.i], own = this.get(s.by); s.t += dt;
      if (it.home) {
        const q = this.players.filter((p) => p.id !== s.by && !p.dead).sort((a, b) => dist(a, s) - dist(b, s))[0], sp = it.v;
        if (q && dist(q, s) < 60) { const d = Math.hypot(q.x - s.x, q.y + 1 - s.y, q.z - s.z) || 1, k = 2.4 * dt; s.vx += ((q.x - s.x) / d * sp - s.vx) * k; s.vy += ((q.y + 1 - s.y) / d * sp - s.vy) * k; s.vz += ((q.z - s.z) / d * sp - s.vz) * k; }
        if (s.t > 4) s.end = true;
      }
      if (it.back) {
        s.y = Math.max(1, s.y);
        if (s.t > 0.95 && own) { s.home = true; const d = Math.hypot(own.x - s.x, own.z - s.z) || 1; s.vx = (own.x - s.x) / d * it.v; s.vz = (own.z - s.z) / d * it.v; s.vy = (own.y + 1.2 - s.y) * 3; if (d < 2) { s.end = true; if (own.local && !own.dead) { own.inv[s.i] = it.id ? own.inv[s.i] + 1 : Math.min(MAX_STACK, own.inv[s.i] + 1); this.emit('pick', { id: own.id }); } } }
        if (s.t > 6) s.end = true;
      }
      s.vy -= it.g * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt;
      for (const p of this.players) {
        const key = p.id + (s.home ? 'b' : ''); if (!p.local || p.id === s.by || p.dead || s.end || s.hit[key]) continue;
        if (Math.hypot(p.x - s.x, p.z - s.z) < 1.9 && s.y > p.y - 0.6 && s.y < p.y + 3) { s.hit[key] = 1; this.struck(p, s, it); if (!it.back) s.end = true; this.out.push({ k: 'hit', n: s.n, id: p.id }); this.landed(s, it, p.id); }
      }
      if (s.y < 0 && !s.end) { s.end = true; this.landed(s, it); }
      for (const c of SPOTS) if (dist(c, s) < 2.5 && s.y < 4 && !it.back) s.end = true;
    }
    this.shots = this.shots.filter((s) => !s.end);
  }
  // 떨어지거나 맞은 자리의 효과. 폭탄은 둘레 사람도 다친다
  landed(s, it, except) {
    const own = this.get(s.by); if (it.drain && except && own?.local && !own.dead && !this.get(except)?.guard) { own.hp = Math.min(FULL, own.hp + it.drain); this.emit('heal', { id: own.id }); }
    if (!it.blast) return this.emit(except ? 'smack' : 'splash', { x: s.x, z: s.z, y: s.y, i: s.i, by: s.by, id: except });
    this.emit('boom', { x: s.x, z: s.z, r: it.blast });
    for (const p of this.players) if (p.local && p.id !== s.by && p.id !== except && Math.hypot(p.x - s.x, p.z - s.z) < it.blast) this.struck(p, s, { ...it, dmg: it.splash || 3 });
  }
  struck(p, s, it) {
    const own = this.get(s.by), far = own && it.pull ? { dx: own.x - p.x, dz: own.z - p.z, knock: Math.min(26, dist(own, p) * 1.4) } : { dx: s.vx, dz: s.vz, knock: it.knock || 7 };
    if (!this.hurt(p, it.dmg, { by: s.by, stun: it.stun, vy: it.vy, ...far }) || p.dead) return;
    if (it.ink) p.ink = it.ink; if (it.slow) p.slow = it.slow; if (it.slip) p.slip = it.slip; if (it.freeze) p.frozen = it.freeze; if (it.hungry) p.food = Math.max(0, p.food - it.hungry); if (it.pinch) { p.pinch = it.pinch; p.pinchT = 1; p.pinchBy = s.by; }
  }

  // ---------- 낚시 ----------
  spotOf(p) { return SPOTS.find((s) => dist(s, p) < SPOT_R); }
  // 왼쪽 클릭 하나로 던지고, 당기고, 때린다. 한 일을 돌려준다
  rod(p) {
    if (this.mode !== 'run' || p.dead || p.stun > 0 || p.frozen > 0) return null;
    const f = p.fish;
    if (!f) {
      if (!this.spotOf(p)) return 'far';
      const q = { x: p.x + Math.cos(p.a) * 7, z: p.z + Math.sin(p.a) * 7 }; p.fish = { st: 'wait', t: 1.6 + Math.random() * 2.6, ...q }; this.emit('cast', { id: p.id, ...q }); return 'cast';
    }
    if (f.st === 'wait') { p.fish = null; this.emit('reel', { id: p.id }); return 'reel'; }
    if (f.st === 'bite') {
      let r = Math.random(), k = 0; while (r > ODDS[k] && k < ODDS.length - 1) r -= ODDS[k++];
      Object.assign(f, { st: 'fight', kind: k, hp: FISH[k].hp, t: FISH[k].time, shake: 0 }); this.emit('leap', { id: p.id, kind: k, x: f.x, z: f.z }); return 'leap';
    }
    f.hp--; f.shake = 1; this.emit('punch', { id: p.id });
    if (f.hp <= 0) {
      const F = FISH[f.kind], got = []; p.fish = null;
      for (let i = 0; i < F.gifts; i++) { const g = 1 + Math.floor(Math.random() * 10); got.push(g); p.inv[g] = Math.min(MAX_STACK, p.inv[g] + 1); }
      p.inv[FOOD] = Math.min(MAX_STACK, p.inv[FOOD] + F.food); this.emit('catch', { id: p.id, kind: f.kind, got, food: F.food }); return 'catch';
    }
    return 'punch';
  }
  fishing(p, dt) {
    const f = p.fish; if (!f) return;
    f.t -= dt; f.shake = Math.max(0, (f.shake || 0) - dt * 5);
    if (f.st !== 'fight' && dist(p, f) > 16) { p.fish = null; this.emit('reel', { id: p.id }); return; }
    if (f.t > 0) return;
    if (f.st === 'wait') { f.st = 'bite'; f.t = 1.8; this.emit('bite', { id: p.id, x: f.x, z: f.z }); }
    else if (f.st === 'bite') { f.st = 'wait'; f.t = 1 + Math.random() * 2; }
    else this.lose(p);
  }
  lose(p) { const on = p.fish.st === 'fight'; p.fish = null; if (on) this.emit('escape', { id: p.id }); }

  // ---------- 온라인 ----------
  state(p) { const f = (v) => Math.round(v * 100) / 100; return { k: 'p', id: p.id, x: f(p.x), y: f(p.y), z: f(p.z), vx: f(p.vx), vz: f(p.vz), a: f(p.a), hp: p.hp, dead: p.dead > 0 ? 1 : 0, g: p.guard > 0 ? 1 : 0, b: p.fart ? 1 : 0, zz: p.stun > 0 ? 1 : p.frozen > 0 ? 2 : 0, f: p.fish ? [p.fish.st, f(p.fish.x), f(p.fish.z), p.fish.kind ?? 0] : 0, d: p.deaths, s: p.sel }; }
  recv(m) {
    if (m.k === 'p') {
      const p = this.get(m.id); if (!p || p.local || ![m.x, m.y, m.z, m.vx, m.vz, m.a].every(Number.isFinite)) return;
      const was = p.dead; Object.assign(p, { tx: m.x, tz: m.z, y: m.y, vx: m.vx, vz: m.vz, ta: m.a, hp: m.hp, dead: m.dead, guard: m.g, fart: !!m.b, stun: m.zz === 1 ? 1 : 0, frozen: m.zz === 2 ? 1 : 0, sel: m.s });
      p.fish = Array.isArray(m.f) && FISH[m.f[3]] ? { st: m.f[0], x: +m.f[1], z: +m.f[2], kind: m.f[3] } : null;
      const before = p.deaths, total = (d) => Object.values(d).reduce((a, b) => a + b, 0); if (m.d && typeof m.d === 'object') p.deaths = m.d;
      if (total(p.deaths) > total(before)) this.emit('ko', { id: p.id, by: Object.keys(p.deaths).find((k) => p.deaths[k] > (before[k] || 0)) });
      if (was && !m.dead) { p.x = m.x; p.z = m.z; }
    }
    if (m.k === 'shot' && ITEMS[m.i] && this.get(m.by) && [m.x, m.y, m.z, m.vx, m.vy, m.vz].every(Number.isFinite)) { this.shots.push({ ...m, t: 0, hit: {} }); this.emit('throw', { id: m.by, i: m.i }); }
    if (m.k === 'hit') { const s = this.shots.find((q) => q.n === m.n); if (s) { if (!ITEMS[s.i].back) s.end = true; this.landed(s, ITEMS[s.i], m.id); } }
    if (m.k === 'ice' && this.ice[m.i]) this.ice[m.i].back = this.t + 14;
    if (m.k === 'gone') { if (m.n === 'clam') { this.gone.clam = this.t + 5; } else { const q = parts(TRAPS[1], this.t)[+String(m.n).slice(1)]; if (q) this.blow(m.n, q); } }
  }
  follow(p, dt) {
    if (p.tx === undefined) return;
    p.tx += p.vx * dt; p.tz += p.vz * dt; const k = 1 - Math.exp(-dt * 10), jump = Math.hypot(p.tx - p.x, p.tz - p.z) > 12 ? 1 : k;
    p.x += (p.tx - p.x) * jump; p.z += (p.tz - p.z) * jump; p.a += Math.atan2(Math.sin(p.ta - p.a), Math.cos(p.ta - p.a)) * k;
  }
}
export const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
