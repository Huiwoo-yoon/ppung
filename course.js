// 코스 설계도. 거북이 그래픽처럼 구간을 이어 붙여 강의 중심선을 만든다.
// len 길이, turn 도는 각도(+오른쪽), dy 높이 변화, hw 강 반너비, open 'l'|'r'|'lr' 벽이 없는 쪽(낭떠러지)
// coin [u, d0, d1]: u를 가운데로 코인 다섯 개를 d0에서 d1까지 늘어놓는다
// 장애물 위치: u = 구간 안의 비율(0~1), d = 강 반너비에 대한 비율(-1 왼쪽 ~ 1 오른쪽)
export const RAFT_R = 2.2;

const RIVER = [
  { stage: '졸졸 개울', len: 34, hw: 8 },
  { len: 45, turn: 40, hw: 8, potato: [[0.6, -0.3]], coin: [[0.3, 0, 0]] },
  { len: 50, turn: -55, hw: 7.5, potato: [[0.7, 0.4]], coin: [[0.35, -0.4, 0.4]] },

  { stage: '기둥 숲', len: 18, turn: 10, hw: 9 },
  { len: 56, turn: 0, dy: -2, hw: 9.5, post: [[0.1, -0.45], [0.3, 0.4], [0.55, -0.1], [0.8, 0.6], [0.8, -0.65]], potato: [[0.55, 0.6]], coin: [[0.3, -0.35, -0.35]] },
  { len: 50, turn: 45, hw: 9.5, post: [[0.2, 0.05], [0.5, -0.6], [0.55, 0.55], [0.85, 0]], coin: [[0.53, 0, 0]] },

  { stage: '낭떠러지 길', len: 16, turn: 0, hw: 8 },
  { len: 46, turn: -50, hw: 6.5, open: 'r', coin: [[0.5, -0.2, -0.2]] },
  { len: 46, turn: 55, hw: 6.5, open: 'l', potato: [[0.5, 0.3]] },
  { len: 34, turn: -20, dy: -2, hw: 6.5, open: 'lr', coin: [[0.5, 0, 0]] },

  { stage: '가시 해안', len: 18, turn: 0, hw: 9 },
  { len: 52, turn: -40, hw: 9.5, spike: [[0.1, 0.6], [0.35, -0.5], [0.62, 0.35], [0.9, -0.6]], potato: [[0.35, 0.45]], coin: [[0.62, -0.4, -0.4]] },
  { len: 52, turn: 45, hw: 9.5, spike: [[0.12, 0], [0.42, 0.7], [0.42, -0.7], [0.75, 0.1]], coin: [[0.42, 0, 0]] },

  { stage: '빙글빙글 막대', len: 18, turn: 0, hw: 9 },
  { len: 48, turn: -25, hw: 9.5, rotor: [[0.3, 0, 1], [0.85, 0, -1]], coin: [[0.57, -0.3, 0.3]] },
  { len: 56, turn: 30, dy: -2, hw: 9, open: 'lr', rotor: [[0.3, -0.3, -0.8], [0.8, 0.3, 0.8]], potato: [[0.55, 0]] },

  { stage: '점프! 점프!', len: 22, turn: 0, hw: 7 },
  { len: 10, hw: 7, boost: true },
  { len: 9, dy: 2.8, hw: 7, ramp: true },
  { len: 11, dy: -5, hw: 7, gap: true },
  { len: 44, turn: -35, hw: 8, potato: [[0.6, 0]], coin: [[0.3, 0.3, 0]] },
  { len: 14, hw: 7 },
  { len: 10, hw: 7, boost: true },
  { len: 9, dy: 2.8, hw: 7, ramp: true, open: 'lr' },
  { len: 14, dy: -5, hw: 7, gap: true, open: 'lr' },
  { len: 30, hw: 8.5, coin: [[0.6, -0.3, 0.3]] },

  { stage: '데굴데굴 공', len: 20, turn: 10, hw: 10 },
  { len: 110, turn: 35, dy: 6, hw: 10.5, balls: { n: 4, speed: 8, r: 2.6 }, potato: [[0.25, -0.6], [0.65, 0.6]], coin: [[0.12, 0.5, 0.5], [0.45, -0.5, -0.5], [0.85, 0, 0]] },

  { stage: '마지막 협곡', len: 18, turn: 0, hw: 8 },
  { len: 48, turn: -45, hw: 7.5, open: 'lr', slider: [[0.35, 1.1], [0.8, -1.1]] },
  { len: 46, turn: 40, hw: 8, spike: [[0.3, 0.55], [0.65, -0.55]], potato: [[0.3, -0.4]], coin: [[0.65, 0.35, 0.35]] },
  { len: 20, hw: 7 },
  { len: 10, hw: 7, boost: true },
  { len: 9, dy: 2.8, hw: 7, ramp: true },
  { len: 14, dy: -5, hw: 7, gap: true },
  { len: 24, hw: 10, finish: true },
  { len: 14, hw: 10 },
];

// 두 번째 맵: 눈썰매. 내리막이라 가만히 있어도 미끄러져 내려간다.
// waddle 뒤뚱뒤뚱 길을 건너는 펭귄 [u, 빠르기, 엇박자], throw 벽 위에서 눈덩이를 던지는 펭귄 [u, 쪽(-1|1), 엇박자], belly 배로 미끄러지는 펭귄들
const SNOW = [
  { stage: '살살 눈언덕', len: 34, dy: -4, hw: 9, coin: [[0.75, 0, 0]] },
  { len: 48, turn: 35, dy: -8, hw: 9, coin: [[0.5, 0.5, -0.3]] },
  { len: 50, turn: -45, dy: -8, hw: 9, post: [[0.35, 0.5], [0.75, -0.45]], coin: [[0.72, 0.4, 0.4]], potato: [[0.35, -0.3]] },

  { stage: '소나무 숲', len: 18, turn: 0, dy: -2, hw: 10 },
  { len: 60, turn: 10, dy: -9, hw: 10.5, post: [[0.1, -0.5], [0.28, 0.35], [0.5, -0.1], [0.5, 0.8], [0.75, -0.65], [0.78, 0.45]], coin: [[0.28, -0.35, -0.35], [0.76, -0.1, -0.1]] },
  { len: 56, turn: 40, dy: -8, hw: 10, post: [[0.15, 0], [0.4, 0.6], [0.45, -0.6], [0.75, 0.05]], coin: [[0.43, 0, 0]], potato: [[0.75, 0.6]] },

  { stage: '펭귄 건널목', len: 18, turn: 0, dy: -2, hw: 10 },
  { len: 60, turn: -40, dy: -8, hw: 10, waddle: [[0.15, 0.8, 0], [0.5, 0.9, 2], [0.5, 0.9, 3.6], [0.85, 0.8, 4], [0.85, 0.8, 5.6]], coin: [[0.33, -0.5, 0.5], [0.68, 0.5, -0.5]] },
  { len: 52, turn: 25, dy: -7, hw: 10, waddle: [[0.3, 0.9, 0], [0.3, 0.9, 3.14], [0.8, 1, 1], [0.8, 1, 2.6]], coin: [[0.55, 0, 0]] },

  { stage: '얼음 절벽길', len: 16, turn: 0, dy: -1, hw: 8.5 },
  { len: 46, turn: 45, dy: -4, hw: 7.5, open: 'l', coin: [[0.5, 0.2, 0.2]] },
  { len: 46, turn: -50, dy: -4, hw: 7.5, open: 'r', waddle: [[0.5, 0.6, 0]] },
  { len: 34, turn: 15, dy: -3, hw: 7, open: 'lr', coin: [[0.5, 0, 0]] },

  { stage: '눈싸움 언덕', len: 18, turn: 0, dy: -2, hw: 10 },
  { len: 58, turn: -25, dy: -8, hw: 10, throw: [[0.15, -1, 0], [0.38, 1, 0.4], [0.6, -1, 0.7], [0.85, 1, 0.2]], coin: [[0.35, 0.4, 0.4], [0.65, -0.4, -0.4]] },
  { len: 58, turn: 35, dy: -8, hw: 10, throw: [[0.15, 1, 0.2], [0.4, -1, 0], [0.62, 1, 0.6], [0.88, -1, 0.3]], post: [[0.38, 0], [0.72, 0.5]], coin: [[0.72, -0.3, -0.3]], potato: [[0.38, 0.55]] },

  { stage: '쌩쌩 점프대', len: 22, turn: 0, dy: -2, hw: 8 },
  { len: 10, hw: 8, boost: true },
  { len: 9, dy: 2.8, hw: 8, ramp: true },
  { len: 16, dy: -8, hw: 8, gap: true },
  { len: 48, turn: -30, dy: -7, hw: 9, waddle: [[0.65, 0.6, 0]], coin: [[0.35, 0, 0]] },
  { len: 14, hw: 8 },
  { len: 10, hw: 8, boost: true },
  { len: 9, dy: 2.8, hw: 8, ramp: true, open: 'lr' },
  { len: 18, dy: -9, hw: 8, gap: true, open: 'lr' },
  { len: 34, dy: -4, hw: 9.5, coin: [[0.6, -0.3, 0.3]] },

  { stage: '배치기 펭귄', len: 20, turn: 0, dy: -2, hw: 10.5 },
  { len: 120, turn: 35, dy: -20, hw: 11, belly: { n: 11, speed: 4 }, coin: [[0.2, -0.5, 0], [0.5, 0.5, 0], [0.8, -0.5, 0]], potato: [[0.35, 0]] },

  { stage: '펭귄 대행진', len: 18, turn: 0, dy: -2, hw: 10 },
  { len: 56, turn: -45, dy: -8, hw: 10.5, waddle: [[0.3, 0.6, 0], [0.3, 0.6, 0.45], [0.3, 0.6, 0.9], [0.3, 0.6, 1.35], [0.8, 0.7, 2], [0.8, 0.7, 2.45], [0.8, 0.7, 2.9], [0.8, 0.7, 3.35]], coin: [[0.55, 0.4, -0.4]] },
  { len: 50, turn: 40, dy: -7, hw: 10, throw: [[0.25, -1, 0], [0.65, 1, 0.4]], spike: [[0.45, 0.55], [0.85, -0.5]], coin: [[0.45, -0.3, -0.3]], potato: [[0.85, 0.4]] },
  { len: 20, dy: -1, hw: 8 },
  { len: 10, hw: 8, boost: true },
  { len: 9, dy: 2.8, hw: 8, ramp: true },
  { len: 20, dy: -11, hw: 8, gap: true },
  { len: 24, dy: -1, hw: 11, finish: true },
  { len: 14, hw: 11 },
];

function blur(arr, r, skip) {
  return arr.map((v, i) => {
    if (skip && skip[i]) return v;
    let sum = 0, n = 0;
    for (let k = -r; k <= r; k++) {
      const j = i + k;
      if (j < 0 || j >= arr.length || (skip && skip[j])) continue;
      sum += arr[j]; n++;
    }
    return sum / n;
  });
}

// pull 내리막에서 끌리는 힘
function build(segs, theme) {
  const x = [], z = [], h = [], y = [], hw = [], wl = [], wr = [], gap = [], raw = [], boost = [];
  const stages = [], obstacles = [], potatoes = [], coins = [], marks = [];
  let cx = 0, cz = 0, ch = 0, cy = 0, finish = 0;
  for (const g of segs) {
    const s0 = x.length;
    if (g.stage) stages.push({ name: g.stage, s: s0 + 7 });
    if (g.finish) finish = s0 + 12;
    for (let i = 0; i < g.len; i++) {
      x.push(cx); z.push(cz); h.push(ch); y.push(cy);
      hw.push(g.hw); gap.push(!!g.gap); raw.push(!!(g.ramp || g.gap)); boost.push(!!g.boost);
      wl.push(!(g.open || '').includes('l')); wr.push(!(g.open || '').includes('r'));
      ch += ((g.turn || 0) * Math.PI / 180) / g.len;
      cx += Math.cos(ch); cz += Math.sin(ch);
      cy += (g.dy || 0) / g.len;
    }
    const at = (u) => s0 + u * (g.len - 1);
    for (const [u, d] of g.post || []) marks.push({ type: 'post', s: at(u), k: d, r: 1.1 });
    for (const [u, d] of g.spike || []) marks.push({ type: 'spike', s: at(u), k: d, r: 1.5 });
    for (const [u, d, w] of g.rotor || []) marks.push({ type: 'rotor', s: at(u), k: d, w, r: 0.9, arm: 5 });
    for (const [u, w] of g.slider || []) marks.push({ type: 'slider', s: at(u), k: 0, w, r: 1.3 });
    for (const [u, w, ph] of g.waddle || []) marks.push({ type: 'waddle', s: at(u), k: 0, w, ph, r: 1.2 });
    for (const [u, side, ph] of g.throw || []) marks.push({ type: 'throw', s: at(u), k: 0, side, ph, r: 1.1 });
    if (g.belly) for (let i = 0; i < g.belly.n; i++) marks.push({ type: 'belly', s0, s1: s0 + g.len - 2, i, r: 1.3, ...g.belly });
    if (g.balls) for (let i = 0; i < g.balls.n; i++) marks.push({ type: 'ball', s0, s1: s0 + g.len - 2, i, ...g.balls });
    for (const [u, d] of g.potato || []) potatoes.push({ s: at(u), k: d });
    for (const [u, d0, d1] of g.coin || []) for (let i = 0; i < 5; i++) coins.push({ s: at(u) + (i - 2) * 2.4, k: d0 + ((d1 - d0) * i) / 4 });
  }
  const c = {
    n: x.length, x, z, h, y: blur(y, 5, raw), hw: blur(hw, 6), wl, wr, gap, boost, ramp: raw,
    stages, finish, obstacles, potatoes, coins, ...theme,
  };
  // s(중심선 위 거리), d(오른쪽으로 얼마) → 월드 좌표
  c.at = (s, d = 0) => {
    const i = Math.max(0, Math.min(c.n - 2, Math.floor(s))), f = s - i, a = h[i];
    return { x: x[i] + Math.cos(a) * f - Math.sin(a) * d, z: z[i] + Math.sin(a) * f + Math.cos(a) * d, y: c.y[i] + (c.y[i + 1] - c.y[i]) * Math.min(f, 1), h: a, hw: c.hw[i] };
  };
  // 월드 좌표 → 가장 가까운 중심선 위치. hint 근처만 찾는다.
  c.locate = (px, pz, hint) => {
    let best = 1e9, bi = 0;
    const lo = Math.max(0, Math.floor(hint) - 8), hi = Math.min(c.n - 1, Math.floor(hint) + 8);
    for (let i = lo; i <= hi; i++) {
      const q = (px - x[i]) ** 2 + (pz - z[i]) ** 2;
      if (q < best) { best = q; bi = i; }
    }
    const a = h[bi], dx = px - x[bi], dz = pz - z[bi];
    return { i: bi, s: bi + dx * Math.cos(a) + dz * Math.sin(a), d: -dx * Math.sin(a) + dz * Math.cos(a) };
  };
  for (const m of marks) {
    if (m.s0 !== undefined) { obstacles.push(m); continue; }
    m.d = m.k * hwAt(c, m.s);
    Object.assign(m, pick(c.at(m.s, m.d)));
    obstacles.push(m);
  }
  for (const p of [...potatoes, ...coins]) { p.d = p.k * hwAt(c, p.s); Object.assign(p, pick(c.at(p.s, p.d))); }
  return c;
}
const pick = ({ x, y, z, h }) => ({ x, y, z, h });
const hwAt = (c, s) => c.hw[Math.floor(s)];

export const courses = [
  build(RIVER, { name: '뿡뿡 강', icon: '🏞️', snow: false, pull: 8 }),
  build(SNOW, { name: '펭귄 눈썰매', icon: '🐧', snow: true, pull: 32 }),
];

const hash = (n) => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };

// 시각 t에 장애물이 있는 곳. 시간만으로 정해져서 온라인에서도 두 화면이 똑같다.
export function obstacleAt(course, o, t) {
  if (o.type === 'slider') {
    const d = Math.sin(t * o.w) * (hwAt(course, o.s) - 1.5);
    return { ...course.at(o.s, d), s: o.s, d };
  }
  if (o.type === 'ball') {
    const span = o.s1 - o.s0, run = t * o.speed + (o.i * span) / o.n;
    const lap = Math.floor(run / span), s = o.s1 - (run - lap * span);
    const d = (hash(o.i * 7 + lap * 13) * 2 - 1) * (hwAt(course, s) - o.r - 0.5);
    return { ...course.at(s, d), s, d };
  }
  if (o.type === 'waddle') {
    const d = Math.sin(t * o.w + o.ph) * (hwAt(course, o.s) - 1.4);
    return { ...course.at(o.s, d), s: o.s, d, dir: Math.sign(Math.cos(t * o.w + o.ph)) };
  }
  if (o.type === 'belly') {
    const span = o.s1 - o.s0, s = o.s0 + ((t * o.speed + (o.i * span) / o.n) % span);
    const d = Math.sin(s * 0.12 + o.i * 2.1) * (hwAt(course, s) - 2.5);
    return { ...course.at(s, d), s, d };
  }
  if (o.type === 'throw') {
    const f = (t / 2.4 + o.ph) % 1 / 0.6; // 앞의 60%는 날아가고 나머지는 다음 눈덩이를 준비
    if (f >= 1) return { ...course.at(o.s, 99), s: o.s, d: 99, off: true, f };
    const d = o.side * (hwAt(course, o.s) + 1.5) * (1 - 2 * f);
    return { ...course.at(o.s, d), s: o.s, d, f };
  }
  return o;
}
