import { Maze, LEVELS, DX, DZ, COIN, GIFT, newSeed, turnTo, autopilot } from './maze.js';
import { CHARS, IDS } from './chars.js';
import { View } from './view.js';
import { sfx, unlock, setMuted, muted } from './sound.js';
import { openRoom, newCode } from './net.js';
import { Wallet, ITEMS, COIN_MONEY, WIN_BONUS, won } from './economy.js';
import { initShop } from './shop.js';
import { Farm } from './farm.js';
import { initBank } from '../bank.js';

const $ = (id) => document.getElementById(id);
const fmt = (s) => `${Math.floor(s / 60)}:${(Math.floor(s * 10) / 10 % 60).toFixed(1).padStart(4, '0')}`;
const store = { get: (k) => localStorage.getItem('mirror.' + k), set: (k, v) => localStorage.setItem('mirror.' + k, v) };
const SPEED = 1.7, TURN = 2.4, GLASSES = 10, MAP = 6;

const wallet = new Wallet(localStorage);
let myChar = CHARS[store.get('char')] ? store.get('char') : 'bear';
const opened = () => { const n = +store.get('open') || 0; return Math.min(LEVELS.length - 1, n === 4 && store.get('best4') ? 5 : n); }; // 깨면 다음 미로가 열린다. 5단계가 끝이던 때 다 깬 사람은 6단계부터
let level = Math.min(opened(), +store.get('level') || 0);
let view, maze, me, mode = 'menu'; // menu | count | run | done
let others = [], startAt = 0, clock = 0, used = [], earned = 0, stickers = 0, glasses = 0, mapT = 0, touching = -1, stepAt = 0, dirty = true;

// ---------- 메뉴 ----------
for (const id of IDS) {
  const b = document.createElement('button'); b.innerHTML = `${CHARS[id].emoji}<small>${CHARS[id].name}</small>`;
  b.onclick = () => { myChar = id; store.set('char', id); showPicks(); if (role === 'none') demo(); }; $('chars').append(b);
}
LEVELS.forEach((L, i) => {
  const b = document.createElement('button'); b.onclick = () => { level = i; store.set('level', i); showPicks(); demo(); }; $('levels').append(b);
});
function showPicks() {
  [...$('chars').children].forEach((b, i) => b.setAttribute('aria-pressed', IDS[i] === myChar));
  [...$('levels').children].forEach((b, i) => {
    const L = LEVELS[i]; b.disabled = i > opened(); b.setAttribute('aria-pressed', i === level);
    b.innerHTML = `${b.disabled ? '🔒' : L.icon}<small>${i + 1}단계</small>`; b.title = L.name;
  });
  const t = store.get('best' + level); $('prize').textContent = `${level + 1}단계 ${LEVELS[level].name} · 탈출하면 💰 ${won(LEVELS[level].reward)}`; $('best').textContent = `${LEVELS[level].n}×${LEVELS[level].n}칸` + (t ? ` · 최고 기록 ${fmt(+t)}` : '');
  $('mute').textContent = muted ? '소리 켜기' : '소리 끄기';
}
// 메뉴 뒤에서는 캐릭터가 혼자 미로를 걷는다
function demo() { load(level, newSeed()); others = []; }
function load(lv, seed) { maze = new Maze(lv, seed); me = maze.spawn(); me.char = myChar; view.setLevel(lv); dirty = true; glasses = mapT = 0; }
function show(id) { for (const k of ['menu', 'end', 'shop', 'hud']) $(k).hidden = k !== id; }
function menu(err = '') {
  leaveRoom(); mode = 'menu'; level = Math.min(level, opened()); unlockMouse();
  show('menu'); $('home').hidden = $('chars').hidden = false; $('wait').hidden = true; $('big').textContent = ''; $('err').textContent = err;
  showPicks(); demo();
}
$('mute').onclick = () => { setMuted(!muted); showPicks(); };
$('solo').onclick = () => { unlock(); start(level, newSeed()); };
$('quit').onclick = $('toMenu').onclick = $('cancel').onclick = () => { room?.send({ k: 'bye', id: ID }); menu(); };
$('again').onclick = () => (role === 'host' ? startRace(level) : start(level, newSeed()));
$('next').onclick = () => (role === 'host' ? startRace(level + 1) : start(level + 1, newSeed()));

// players: 온라인이면 [{id, char}]
function start(lv, seed, players = []) {
  level = lv; load(lv, seed);
  if (role === 'none') store.set('level', lv);
  others = players.filter((p) => p.id !== ID).map((p) => ({ ...maze.spawn(), ...p, tx: me.x, tz: me.z, ta: me.a, time: 0, seen: performance.now() }));
  const mine = players.find((p) => p.id === ID); if (mine) me.char = mine.char;
  mode = 'count'; startAt = performance.now() + 3000; clock = earned = stickers = 0; used = ITEMS.map(() => 0); lastCount = 9; touching = -1; me.time = 0;
  show('hud'); $('where').innerHTML = `${LEVELS[lv].icon} <i>${LEVELS[lv].name}</i>`; showBag(); showRanks();
}

// ---------- 온라인 경주 ----------
// 방장이 미로 씨앗을 나눠 주면 모두 같은 미로가 만들어진다. 그다음은 각자 위치만 보낸다.
const ID = Math.random().toString(36).slice(2, 10);
let room = null, role = 'none', members = [], round = 0, joinTimer = 0, sendAt = 0, connecting = 0, hostId = ''; // role: none | host | guest
function leaveRoom() { clearInterval(joinTimer); connecting++; room?.close(); room = null; role = 'none'; members = []; round = 0; }
async function connect(code, r) {
  leaveRoom(); const mine = connecting;
  try {
    const ch = await openRoom(code, (m) => { if (room === ch && m && typeof m === 'object') onMsg(m); });
    if (mine !== connecting || mode !== 'menu') { ch.close(); return false; }
    room = ch; role = r; return true;
  } catch (e) { console.error(e); if (mine === connecting) menu('인터넷 연결이 안 돼요. 잠시 뒤 다시 해 주세요.'); return false; }
}
function lobby(msg) {
  $('home').hidden = $('chars').hidden = true; $('wait').hidden = false; $('err').textContent = ''; $('waitMsg').textContent = msg;
  $('members').textContent = members.map((m) => CHARS[m.char].emoji).join('');
  $('copy').hidden = $('begin').hidden = role !== 'host'; $('begin').disabled = members.length < 2;
}
$('host').onclick = async () => {
  unlock(); const code = newCode(); $('roomCode').textContent = code; lobby('방을 만드는 중…');
  if (!(await connect(code, 'host'))) return;
  members = [{ id: ID, char: myChar }]; $('copy').textContent = '초대 링크 복사'; lobby('친구에게 방 코드를 알려 주세요');
};
$('copy').onclick = async () => {
  const link = `${location.origin}${location.pathname}?room=${$('roomCode').textContent}`;
  try { await navigator.clipboard.writeText(link); $('copy').textContent = '복사했어요'; } catch { prompt('이 링크를 복사하세요', link); }
};
$('joinForm').onsubmit = async (e) => {
  e.preventDefault(); unlock(); const code = $('code').value.trim().toUpperCase();
  if (code.length !== 5) { $('err').textContent = '방 코드 다섯 글자를 넣어 주세요.'; return; }
  $('err').textContent = '들어가는 중…'; if (!(await connect(code, 'guest'))) return;
  $('roomCode').textContent = code; let tries = 0;
  const hello = () => { if (members.length) return clearInterval(joinTimer); if (++tries > 5) return menu('방을 찾지 못했어요. 코드를 확인해 주세요.'); room.send({ k: 'hello', id: ID, char: myChar }); };
  hello(); joinTimer = setInterval(hello, 1200);
};
$('begin').onclick = () => startRace(level);
function startRace(lv) {
  const msg = { k: 'start', level: lv, seed: newSeed(), round: ++round, list: members };
  for (const t of [0, 700, 1500]) setTimeout(() => { if (round === msg.round) room?.send(msg); }, t); // 놓칠 수 있으니 세 번
  start(lv, msg.seed, members);
}
function onMsg(m) {
  if (role === 'host' && m.k === 'hello' && typeof m.id === 'string') {
    if (!members.some((p) => p.id === m.id)) {
      if (members.length >= 4) return room.send({ k: 'full', to: m.id });
      // 거울 속 나와 헷갈리지 않게 모두 다른 캐릭터로
      const free = IDS.filter((id) => !members.some((p) => p.char === id)); members.push({ id: m.id, char: free.includes(m.char) ? m.char : free[0] });
      if (mode === 'menu') lobby('친구에게 방 코드를 알려 주세요');
    }
    return room.send({ k: 'lobby', list: members });
  }
  if (role === 'guest') {
    if (m.k === 'full' && m.to === ID) return menu('방이 꽉 찼어요 (4명까지).');
    if (m.k === 'lobby' || m.k === 'start') {
      const list = Array.isArray(m.list) ? m.list.filter((p) => p && CHARS[p.char]).slice(0, 4) : []; if (!list.some((p) => p.id === ID)) return;
      members = list; hostId = list[0].id;
      if (m.k === 'lobby') { if (mode === 'menu') lobby('방장이 출발하기를 기다려요'); return; }
      if (LEVELS[m.level] && Number.isInteger(m.seed) && m.round > round) { round = m.round; start(m.level, m.seed, members); }
      return;
    }
  }
  if (m.k === 'bye') {
    if (role === 'guest' && m.id === hostId && (mode === 'menu' || mode === 'done')) return menu('방장이 나갔어요.');
    members = members.filter((p) => p.id !== m.id); const o = others.find((p) => p.id === m.id);
    if (o) { others = others.filter((p) => p !== o); toast(`${CHARS[o.char].emoji} 친구가 나갔어요`); showRanks(); if (mode === 'done') showResult(); }
    if (mode === 'menu' && members.length) lobby($('waitMsg').textContent);
    return;
  }
  if (mode === 'menu' || m.round !== round) return;
  const o = others.find((p) => p.id === m.id); if (!o) return;
  if (m.k === 'pos' && [m.x, m.z, m.a, m.t].every(Number.isFinite)) {
    o.tx = m.x; o.tz = m.z; o.ta = m.a; o.seen = performance.now();
    if (m.t > 0 && !o.time) { o.time = m.t; toast(`${CHARS[o.char].emoji} 탈출! ${fmt(m.t)}`); showRanks(); if (mode === 'done') showResult(); }
  }
  const spot = Number.isInteger(m.c) && m.c >= 0 && m.c < maze.n ** 2 && [0, 1, 2, 3].includes(m.s);
  if (m.k === 'stick' && spot && maze.wall(m.c, m.s)) { maze.marks[m.c * 4 + m.s] = mark(o.char, m.n); dirty = true; }
  if (m.k === 'break' && spot) smash(m.c, m.s);
}
const tell = (m) => room?.send({ ...m, id: ID, round });
const mark = (char, n) => (IDS.indexOf(char) << 5) | ((n - 1) % 31 + 1);

// ---------- 아이템 ----------
ITEMS.forEach((t, i) => {
  const b = document.createElement('button'); b.innerHTML = `<i>${t.icon}</i><b></b><kbd>${i + 1}</kbd>`; b.setAttribute('aria-label', t.name); b.title = `${t.name}: ${t.desc}`;
  b.onclick = () => { useItem(i); b.blur(); }; $('bag').append(b);
});
const left = (i) => Math.min(wallet.read().items[i], ITEMS[i].max - used[i]);
function showBag() { [...$('bag').children].forEach((b, i) => { const n = left(i); b.children[1].textContent = n; b.classList.toggle('none', !n); }); }
function useItem(i) {
  if (mode !== 'run') return;
  const no = (s) => { sfx.no(); toast(s); };
  if (!wallet.read().items[i]) return no(`${ITEMS[i].icon} 다 썼어요. 상점에서 사요!`);
  if (used[i] >= ITEMS[i].max) return no(`한 판에 ${ITEMS[i].max}번까지만 쓸 수 있어요`);
  const act = {
    sticker() {
      const f = maze.facing(me); if (f.dist > 2) return '거울에 더 가까이 가요';
      if (f.c === maze.exit && f.side === maze.exitSide) return '여기는 출구예요!';
      maze.marks[f.c * 4 + f.side] = mark(me.char, ++stickers); tell({ k: 'stick', c: f.c, s: f.side, n: stickers });
    },
    compass() {
      const c = maze.cell(me.x, me.z); if (maze.arrows[c]) return '이미 화살표가 있어요';
      if (maze.ways(c) < 3) return '갈림길에서 쓸 수 있어요';
      // 발밑은 잘 안 보이니 바로 다음 칸에도 그린다
      const s = maze.way(c), q = maze.next(c, s); maze.arrows[c] = s + 1; if (q >= 0) maze.arrows[q] = maze.way(q) + 1; toast('바닥의 화살표를 따라가요!');
    },
    hammer() {
      const f = maze.facing(me); if (f.dist > 1.2) return '거울에 더 가까이 가요';
      if (maze.next(f.c, f.side) < 0) return '바깥 벽은 못 부숴요';
      smash(f.c, f.side); tell({ k: 'break', c: f.c, s: f.side });
    },
    glasses() { glasses = GLASSES; toast('파란 벽이 거울이에요!'); },
    map() { mapT = MAP; },
  };
  const why = act[ITEMS[i].id](); if (why) return no(why);
  wallet.useItem(i); used[i]++; if (ITEMS[i].id !== 'hammer') sfx[ITEMS[i].id](); dirty = true; showBag();
}
function smash(c, s) {
  if (!maze.open(c, s)) return;
  const x = c % maze.n, z = Math.floor(c / maze.n); view.breakAt = [x + 0.5 + DX[s] / 2, z + 0.5 + DZ[s] / 2, 0]; dirty = true; sfx.hammer();
}
function drawMap() {
  const g = $('mini').getContext('2d'), W = 480, P = 24, k = (W - P * 2) / maze.n, at = (v) => P + v * k;
  g.fillStyle = '#251a4a'; g.fillRect(0, 0, W, W); g.lineCap = 'round';
  g.fillStyle = '#6fe08a'; g.fillRect(at(maze.exit % maze.n) + 3, at(Math.floor(maze.exit / maze.n)) + 3, k - 6, k - 6);
  g.strokeStyle = '#d8f3ff'; g.lineWidth = 4; g.beginPath();
  for (let c = 0; c < maze.n ** 2; c++) for (let s = 0; s < 4; s++) if (maze.wall(c, s) && !(c === maze.exit && s === maze.exitSide)) {
    const x = c % maze.n + 0.5 + DX[s] / 2, z = Math.floor(c / maze.n) + 0.5 + DZ[s] / 2, a = DZ[s] / 2, b = DX[s] / 2;
    g.moveTo(at(x - a), at(z - b)); g.lineTo(at(x + a), at(z + b));
  }
  g.stroke(); g.save(); g.translate(at(me.x), at(me.z)); g.rotate(me.a); g.fillStyle = '#ffe14d'; g.beginPath(); g.moveTo(k * 0.36, 0); g.lineTo(-k * 0.26, k * 0.25); g.lineTo(-k * 0.26, -k * 0.25); g.fill(); g.restore();
}

// ---------- 조작 ----------
const KEYS = { KeyW: 'f', ArrowUp: 'f', KeyS: 'b', ArrowDown: 'b', KeyA: 'l', KeyD: 'r', ArrowLeft: 'tl', ArrowRight: 'tr' };
const held = new Set(), stick = { id: -1, x: 0, y: 0, dx: 0, dy: 0 }; let drag = -1, dragX = 0, dragY = 0;
const playing = () => mode === 'run' || mode === 'count';
const unlockMouse = () => { if (document.pointerLockElement) document.exitPointerLock(); };
addEventListener('keydown', (e) => {
  if (!playing()) return;
  if (KEYS[e.code]) { e.preventDefault(); held.add(e.code); }
  const n = /^Digit([1-5])$/.exec(e.code); if (n && !e.repeat) useItem(n[1] - 1);
});
addEventListener('keyup', (e) => held.delete(e.code));
addEventListener('blur', () => held.clear());
function look(dx, dy, k) { me.a += dx * k; me.p = Math.max(-0.7, Math.min(0.7, me.p - dy * k)); }
const C = $('c');
C.onpointerdown = (e) => {
  if (!playing()) return;
  if (e.pointerType === 'mouse') C.requestPointerLock?.()?.catch?.(() => {}); // 안 되면 끌어서 둘러본다
  else if (e.clientX < innerWidth * 0.45 && stick.id < 0) {
    Object.assign(stick, { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 }); C.setPointerCapture(e.pointerId);
    $('stick').hidden = false; $('stick').style.left = e.clientX + 'px'; $('stick').style.top = e.clientY + 'px'; $('stick').firstElementChild.style.transform = ''; return;
  }
  if (drag < 0) { drag = e.pointerId; dragX = e.clientX; dragY = e.clientY; try { C.setPointerCapture(e.pointerId); } catch { /* 마우스가 이미 잡힌 때 */ } }
};
C.onpointermove = (e) => {
  if (!playing()) return;
  if (document.pointerLockElement === C) return look(e.movementX, e.movementY, 0.0024);
  if (e.pointerId === stick.id) {
    const x = e.clientX - stick.x, y = e.clientY - stick.y, k = Math.min(1, 50 / (Math.hypot(x, y) || 1));
    stick.dx = (x * k) / 50; stick.dy = (y * k) / 50; $('stick').firstElementChild.style.transform = `translate(${x * k}px, ${y * k}px)`;
  } else if (e.pointerId === drag) { look(e.clientX - dragX, e.clientY - dragY, 0.0055); dragX = e.clientX; dragY = e.clientY; }
};
C.onpointerup = C.onpointercancel = (e) => {
  if (e.pointerId === stick.id) { stick.id = -1; stick.dx = stick.dy = 0; $('stick').hidden = true; }
  if (e.pointerId === drag) drag = -1;
};
C.oncontextmenu = (e) => e.preventDefault();

// ---------- 한 판 ----------
let toastT = 0, lastCount = 9;
function toast(s) { $('toast').textContent = s; $('toast').classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => $('toast').classList.remove('show'), 2200); }
function pay(n) { wallet.earn(n); earned += n; showMoney(); }

function walk(dt) {
  const on = (k) => [...held].some((c) => KEYS[c] === k);
  me.a += (on('tr') - on('tl')) * TURN * dt;
  if (on('tl') || on('tr')) me.p *= Math.exp(-dt * 5);
  if (mode !== 'run') return;
  let f = on('f') - on('b') - stick.dy, r = on('r') - on('l') + stick.dx; const len = Math.hypot(f, r);
  if (len < 0.12) { touching = -1; return; }
  if (len > 1) { f /= len; r /= len; }
  const v = SPEED * dt, ox = me.x, oz = me.z, vx = f * Math.cos(me.a) - r * Math.sin(me.a), vz = f * Math.sin(me.a) + r * Math.cos(me.a);
  const hit = maze.move(me, vx * v, vz * v), c = maze.cell(me.x, me.z); me.walk += Math.hypot(me.x - ox, me.z - oz);
  if (hit >= 0 && c === maze.exit && hit === maze.exitSide) return finish();
  if (hit >= 0 && hit !== touching && vx * DX[hit] + vz * DZ[hit] > 0.6) { sfx.bump(); $('c').animate([{ transform: 'scale(1.03)' }, { transform: 'none' }], 160); } // 쿵!
  touching = hit;
  if (me.walk - stepAt > 0.45 || me.walk < stepAt) { stepAt = me.walk; sfx.step(); }
  const th = maze.things[c];
  if (th && Math.hypot(me.x - (c % maze.n) - 0.5, me.z - Math.floor(c / maze.n) - 0.5) < 0.38) {
    maze.things[c] = 0; dirty = true;
    if (th === COIN) { sfx.coin(); pay(COIN_MONEY); }
    if (th === GIFT) { const i = Math.floor(Math.random() * ITEMS.length); wallet.giveItem(i); sfx.gift(); toast(`🎁 ${ITEMS[i].icon} ${ITEMS[i].name}!`); showBag(); }
  }
}
function finish() {
  mode = 'done'; me.time = clock; held.clear(); mapT = glasses = 0; unlockMouse(); sfx.done(); sendAt = 0;
  me.first = others.length > 0 && !others.some((o) => o.time && o.time < clock);
  pay(LEVELS[level].reward + (me.first ? WIN_BONUS : 0)); globalThis.HOST?.award('maze', level + 1);
  const best = +store.get('best' + level) || Infinity; me.record = clock < best; if (me.record) store.set('best' + level, clock);
  if (level === opened() && level < LEVELS.length - 1) store.set('open', level + 1);
  showRanks(); showResult(); show('end');
}
const standing = () => [me, ...others].sort((a, b) => (a.time || 1e9) - (b.time || 1e9));
function showRanks() {
  $('ranks').replaceChildren(...(others.length ? standing() : []).map((p) => { const s = document.createElement('span'); s.textContent = `${CHARS[p.char].emoji} ${p.time ? fmt(p.time) : '미로 속'}`; return s; }));
}
function showResult() {
  const L = [];
  if (others.length || role !== 'none') L.push(...standing().map((p, i) => `${p.time ? ['🥇', '🥈', '🥉', '4️⃣'][i] : '⏳'} ${CHARS[p.char].emoji} ${p === me ? '나' : '친구'} ${p.time ? fmt(p.time) : '아직 미로 속'}`), '');
  L.push(`걸린 시간 ${fmt(me.time)}`, me.record ? '새로운 최고 기록!' : `최고 기록 ${fmt(+store.get('best' + level))}`, `이번 판에 번 돈 💰 ${won(earned)}`);
  $('result').innerHTML = L.join('<br>');
  const guest = role === 'guest', last = level === LEVELS.length - 1;
  $('next').hidden = guest || last; $('again').hidden = guest; $('again').className = last ? 'go' : 'go alt';
  if (!last) $('next').textContent = `다음 미로: ${LEVELS[level + 1].name} ${LEVELS[level + 1].icon}`;
  if (guest) $('result').innerHTML += members.some((p) => p.id === hostId) ? '<br><br>방장이 다음 판을 고르고 있어요' : '<br><br>방장이 나갔어요';
}
function hud() {
  $('time').textContent = fmt(clock);
  $('keys').style.opacity = $('keysTouch').style.opacity = clock > 12 ? 0 : 1; // 조작 안내는 처음에만
  const c = maze.cell(me.x, me.z); $('bag').children[1].classList.toggle('hot', mode === 'run' && left(1) > 0 && maze.ways(c) >= 3 && !maze.arrows[c]);
  $('mini').hidden = mapT <= 0; if (mapT > 0) drawMap();
  const n = Math.ceil((startAt - performance.now()) / 1000);
  if (mode === 'count') { if (n !== lastCount && n > 0) { lastCount = n; sfx.tick(); } $('big').textContent = n > 0 ? n : ''; }
  else $('big').textContent = mode === 'run' && clock < 0.9 ? '출발!' : '';
}
function network(now, dt) {
  if (now > sendAt) { sendAt = now + 100; tell({ k: 'pos', x: +me.x.toFixed(3), z: +me.z.toFixed(3), a: +me.a.toFixed(2), t: me.time }); }
  for (const o of others) {
    const k = 1 - Math.exp(-dt * 12), x = (o.tx - o.x) * k, z = (o.tz - o.z) * k; o.x += x; o.z += z; o.walk += Math.hypot(x, z); o.a += turnTo(o.a, o.ta) * k;
  }
}

let prev = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - prev) / 1000); prev = now;
  if (mode === 'menu') { if (autopilot(maze, me, dt, 0.7)) demo(); }
  if (mode === 'count' && now >= startAt) { mode = 'run'; sfx.go(); }
  if (mode === 'run') { clock = Math.max(0, (now - startAt) / 1000); glasses = Math.max(0, glasses - dt); mapT = Math.max(0, mapT - dt); }
  if (playing()) walk(dt);
  if (room && mode !== 'menu') network(now, dt);
  if (dirty) { view.setCells(maze); dirty = false; }
  // 탈출했거나 연결이 끊긴 친구는 그리지 않는다
  view.draw([me, ...others.filter((o) => !o.time && now - o.seen < 6000)], dt, (now / 1000) % 1000, Math.min(1, glasses));
  if (playing()) hud();
  farm.draw(dt);
}

// 스티커 번호를 그릴 글자를 먼저 받아 둔다
await document.fonts.load('40px Jua', '출구0123456789').catch(() => {});
let farm, showMoney;
try {
  view = new View($('c')); farm = new Farm($('farm')); showMoney = initShop(wallet, farm); initBank(wallet.purse, sfx);
  menu(); if (location.hash === '#shop') $('openShop').click();
  const invited = new URLSearchParams(location.search).get('room'); if (invited) $('code').value = invited.toUpperCase().slice(0, 5);
  requestAnimationFrame(frame);
} catch (e) { console.error(e); $('err').textContent = '이 기기에서는 3D 화면을 켤 수 없어요. 브라우저를 새로 고쳐 보세요.'; }
