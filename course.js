// 코스 설계도. 거북이 그래픽처럼 구간을 이어 붙여 강의 중심선을 만든다.
// len 길이, turn 도는 각도(+오른쪽), dy 높이 변화, hw 강 반너비, open 'l'|'r'|'lr' 벽이 없는 쪽(낭떠러지)
// 장애물 위치: u = 구간 안의 비율(0~1), d = 강 반너비에 대한 비율(-1 왼쪽 ~ 1 오른쪽)
export const RAFT_R = 2.2;

const SEGS = [
  { stage: '졸졸 개울', len: 34, hw: 8 },
  { len: 45, turn: 40, hw: 8, potato: [[0.6, -0.3]] },
  { len: 50, turn: -55, hw: 7.5, potato: [[0.7, 0.4]] },

  { stage: '기둥 숲', len: 18, turn: 10, hw: 9 },
  { len: 56, turn: 0, dy: -2, hw: 9.5, post: [[0.1, -0.45], [0.3, 0.4], [0.55, -0.1], [0.8, 0.6], [0.8, -0.65]], potato: [[0.55, 0.6]] },
  { len: 50, turn: 45, hw: 9.5, post: [[0.2, 0.05], [0.5, -0.6], [0.55, 0.55], [0.85, 0]] },

  { stage: '낭떠러지 길', len: 16, turn: 0, hw: 8 },
  { len: 46, turn: -50, hw: 6.5, open: 'r' },
  { len: 46, turn: 55, hw: 6.5, open: 'l', potato: [[0.5, 0.3]] },
  { len: 34, turn: -20, dy: -2, hw: 6.5, open: 'lr' },

  { stage: '가시 해안', len: 18, turn: 0, hw: 9 },
  { len: 52, turn: -40, hw: 9.5, spike: [[0.1, 0.6], [0.35, -0.5], [0.62, 0.35], [0.9, -0.6]], potato: [[0.35, 0.45]] },
  { len: 52, turn: 45, hw: 9.5, spike: [[0.12, 0], [0.42, 0.7], [0.42, -0.7], [0.75, 0.1]] },

  { stage: '빙글빙글 막대', len: 18, turn: 0, hw: 9 },
  { len: 48, turn: -25, hw: 9.5, rotor: [[0.3, 0, 1], [0.85, 0, -1]] },
  { len: 56, turn: 30, dy: -2, hw: 9, open: 'lr', rotor: [[0.3, -0.3, -0.8], [0.8, 0.3, 0.8]], potato: [[0.55, 0]] },

  { stage: '점프! 점프!', len: 22, turn: 0, hw: 7 },
  { len: 10, hw: 7, boost: true },
  { len: 9, dy: 2.8, hw: 7, ramp: true },
  { len: 11, dy: -5, hw: 7, gap: true },
  { len: 44, turn: -35, hw: 8, potato: [[0.6, 0]] },
  { len: 14, hw: 7 },
  { len: 10, hw: 7, boost: true },
  { len: 9, dy: 2.8, hw: 7, ramp: true, open: 'lr' },
  { len: 14, dy: -5, hw: 7, gap: true, open: 'lr' },
  { len: 30, hw: 8.5 },

  { stage: '데굴데굴 공', len: 20, turn: 10, hw: 10 },
  { len: 110, turn: 35, dy: 6, hw: 10.5, balls: { n: 4, speed: 8, r: 2.6 }, potato: [[0.25, -0.6], [0.65, 0.6]] },

  { stage: '마지막 협곡', len: 18, turn: 0, hw: 8 },
  { len: 48, turn: -45, hw: 7.5, open: 'lr', slider: [[0.35, 1.1], [0.8, -1.1]] },
  { len: 46, turn: 40, hw: 8, spike: [[0.3, 0.55], [0.65, -0.55]], potato: [[0.3, -0.4]] },
  { len: 20, hw: 7 },
  { len: 10, hw: 7, boost: true },
  { len: 9, dy: 2.8, hw: 7, ramp: true },
  { len: 14, dy: -5, hw: 7, gap: true },
  { len: 24, hw: 10, finish: true },
  { len: 14, hw: 10 },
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

function build() {
  const x = [], z = [], h = [], y = [], hw = [], wl = [], wr = [], gap = [], raw = [], boost = [];
  const stages = [], obstacles = [], potatoes = [], marks = [];
  let cx = 0, cz = 0, ch = 0, cy = 0, finish = 0;
  for (const g of SEGS) {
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
    if (g.balls) for (let i = 0; i < g.balls.n; i++) marks.push({ type: 'ball', s0, s1: s0 + g.len - 2, i, ...g.balls });
    for (const [u, d] of g.potato || []) potatoes.push({ s: at(u), k: d });
  }
  const c = {
    n: x.length, x, z, h, y: blur(y, 5, raw), hw: blur(hw, 6), wl, wr, gap, boost, ramp: raw,
    stages, finish, obstacles, potatoes,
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
    if (m.type === 'ball') { obstacles.push(m); continue; }
    m.d = m.k * hwAt(c, m.s);
    Object.assign(m, pick(c.at(m.s, m.d)));
    obstacles.push(m);
  }
  for (const p of potatoes) { p.d = p.k * hwAt(c, p.s); Object.assign(p, pick(c.at(p.s, p.d))); }
  return c;
}
const pick = ({ x, y, z, h }) => ({ x, y, z, h });
const hwAt = (c, s) => c.hw[Math.floor(s)];

export const course = build();

const hash = (n) => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };

// 시각 t에 장애물이 있는 곳. 시간만으로 정해져서 온라인에서도 두 화면이 똑같다.
export function obstacleAt(o, t) {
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
  return o;
}
