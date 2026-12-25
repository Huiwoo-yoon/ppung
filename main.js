import { Sim, DT } from './sim.js';
import { courses } from './course.js';
import { Buddy } from './ai.js';
import { View, CHARS } from './view.js';
import { sfx, fart, unlock, setMuted, muted } from './sound.js';
import { openRoom, newCode } from './net.js';
import { Wallet, tubeOf, betterTube, stageReward, FINISH_REWARD, COIN, won, PLACES } from './economy.js';
import { initShop } from './shop.js';
import { Farm } from './farm.js';
import { cleanLook, savedLook } from './look.js';
import { initDress } from './dress.js';
import { initBank } from './bank.js';

const $ = (id) => document.getElementById(id);
const fmt = (s) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`;
const store = { get: (k) => localStorage.getItem('ppung.' + k), set: (k, v) => localStorage.setItem('ppung.' + k, v) };

let myChar = CHARS[store.get('char')] ? store.get('char') : 'bear';
let view, sim, buddy, room = null, role = 'menu'; // menu | solo | host | guest
let me = 0, peer = null, lastMsg = 0, sendAt = 0, outbox = [], sentKey = '', chars = [], looks = []; // looks: 두 사람의 차림
const opened = () => !!store.get('best'); // 강을 한 번 깨면 눈썰매가 열린다
let map = store.get('map') === '1' && opened() ? 1 : 0;
const BEST = ['best', 'best2'];
let tube = 'donut', paid = 0, earned = 0; // 이번 판의 튜브, 돈을 받은 스테이지, 번 돈
const wallet = new Wallet(localStorage);
const keys = { l: false, r: false, f: false };

// ---------- 메뉴 ----------
for (const [id, c] of Object.entries(CHARS)) {
  const b = document.createElement('button');
  b.innerHTML = `${c.emoji}<small>${c.name}</small>`; b.dataset.id = id;
  b.onclick = () => { myChar = id; store.set('char', id); pickChar(); };
  $('chars').append(b);
}
function pickChar() {
  for (const b of $('chars').children) b.setAttribute('aria-pressed', b.dataset.id === myChar);
  view.setPeople([myChar, other(myChar)], [savedLook()]);
  view.setTube(tubeOf(wallet.read().tube));
}
for (const [i, c] of courses.entries()) {
  const b = document.createElement('button'); b.onclick = () => { map = i; store.set('map', i); menu(); }; $('maps').append(b);
}
function showMaps() {
  [...$('maps').children].forEach((b, i) => {
    b.disabled = i > 0 && !opened(); b.setAttribute('aria-pressed', i === map);
    b.innerHTML = `${b.disabled ? '🔒' : courses[i].icon} ${courses[i].name}${b.disabled ? '<small>강을 깨면 열려요</small>' : ''}`;
  });
}
const other = (id) => { const k = Object.keys(CHARS); return k[(k.indexOf(id) + 1) % k.length]; };

// 메뉴 뒤에서는 AI 둘이 시범
function demo() { sim = new Sim(true, 0, map); sim.mode = 'run'; buddy = [new Buddy(0, true), new Buddy(1, true)]; view.fresh = true; }
function menu(err = '') {
  leaveRoom();
  if (!opened()) map = 0; // 친구 방에서 먼저 타 본 경우
  role = 'menu'; me = 0; demo(); view.setMap(map); showMaps();
  pickChar();
  $('menu').hidden = $('openShop').hidden = false; $('hud').hidden = $('end').hidden = $('shop').hidden = true; $('home').hidden = false; $('wait').hidden = true;
  $('err').textContent = err; $('big').textContent = '';
  $('best').textContent = store.get(BEST[map]) ? `최고 기록 ${fmt(+store.get(BEST[map]))}` : '';
  showMute();
}
initDress(() => myChar, () => pickChar()); initBank(wallet, sfx);
const showMute = () => ($('mute').textContent = muted ? '소리 켜기' : '소리 끄기');
$('mute').onclick = () => { setMuted(!muted); showMute(); };
$('solo').onclick = () => { unlock(); start('solo', [myChar, other(myChar)], wallet.read().tube, map, [savedLook()]); };
$('quit').onclick = $('toMenu').onclick = $('cancel').onclick = () => { room?.send({ k: 'bye', id: ID }); menu(); };
const replay = (btn, m) => {
  if (role === 'guest') { room.send({ k: 'again', id: ID, map: m }); btn.textContent = '친구를 기다리는 중…'; } else start(role, chars, tube, m, looks);
};
$('again').onclick = () => replay($('again'), map);
$('next').onclick = () => replay($('next'), 1);

function start(r, ids, tubeId, mapId, wear = []) {
  map = mapId === 1 ? 1 : 0; view.setMap(map); showTicks();
  role = r; chars = ids; looks = wear.map(cleanLook); tube = tubeOf(tubeId).id; paid = earned = 0; me = r === 'guest' ? 1 : 0;
  sim = new Sim(r !== 'guest', tubeOf(tube).grip, map); buddy = r === 'solo' ? [new Buddy(1)] : []; outbox = [];
  view.setPeople(ids, looks); view.setTube(tubeOf(tube)); $('me').textContent = map ? '🛷' : tubeOf(tube).icon;
  $('menu').hidden = $('end').hidden = $('shop').hidden = true; $('hud').hidden = false; $('again').textContent = '한 번 더'; $('next').textContent = `다음 맵: ${courses[1].name} ${courses[1].icon}`;
  $('n0').textContent = CHARS[ids[me]].emoji; $('n1').textContent = CHARS[ids[1 - me]].emoji;
  lastMsg = performance.now(); lastCount = 9; sentKey = '';
  toast(sim.course.stages[0].name);
  if (r === 'host') room.send({ k: 'start', to: peer, chars: ids, tube, map, looks });
}

// ---------- 온라인 ----------
const ID = Math.random().toString(36).slice(2, 10);
let joinTimer = 0;
function leaveRoom() { clearInterval(joinTimer); room?.close(); room = null; peer = null; }

$('host').onclick = async () => {
  unlock(); $('err').textContent = ''; $('home').hidden = $('openShop').hidden = true; $('wait').hidden = false;
  const code = newCode(); $('roomCode').textContent = code; $('waitMsg').textContent = '방을 만드는 중…'; $('copy').textContent = '초대 링크 복사';
  const r = await connect(code, hostMsg); if (!r) return;
  $('waitMsg').textContent = '친구를 기다리는 중…';
};
$('copy').onclick = async () => {
  const link = `${location.origin}${location.pathname}?room=${$('roomCode').textContent}`;
  try { await navigator.clipboard.writeText(link); $('copy').textContent = '복사했어요'; } catch { prompt('이 링크를 복사하세요', link); }
};
$('joinForm').onsubmit = async (e) => {
  e.preventDefault(); unlock();
  const code = $('code').value.trim().toUpperCase();
  if (code.length !== 5) { $('err').textContent = '방 코드 다섯 글자를 넣어 주세요.'; return; }
  $('err').textContent = '들어가는 중…';
  const r = await connect(code, guestMsg); if (!r) return;
  let tries = 0;
  const hello = () => { if (peer) return clearInterval(joinTimer); if (++tries > 5) return menu('방을 찾지 못했어요. 코드를 확인해 주세요.'); room.send({ k: 'hello', id: ID, char: myChar, look: savedLook(), tube: wallet.read().tube }); };
  hello(); joinTimer = setInterval(hello, 1200);
};
let connecting = 0;
async function connect(code, onMsg) {
  leaveRoom(); const mine = ++connecting;
  try {
    const r = await openRoom(code, (m) => { if (room === r) onMsg(m); });
    if (mine !== connecting || role !== 'menu') { r.close(); return null; }
    return (room = r);
  } catch (e) { console.error(e); if (mine === connecting) menu('인터넷 연결이 안 돼요. 잠시 뒤 다시 해 주세요.'); return null; }
}

function hostMsg(m) {
  if (m.k === 'hello') {
    if (peer && peer !== m.id) return room.send({ k: 'full', to: m.id });
    if (peer && role === 'host') return room.send({ k: 'start', to: peer, chars, tube, map, looks }); // 시작 신호를 놓친 경우
    peer = m.id;
    start('host', [myChar, CHARS[m.char] ? (m.char === myChar ? other(myChar) : m.char) : other(myChar)], betterTube(wallet.read().tube, m.tube), map, [savedLook(), m.look]);
    return;
  }
  if (m.id !== peer || role !== 'host') return;
  lastMsg = performance.now();
  if (m.k === 'in') { buddy = []; sim.input(1, Math.sign(m.d) || 0, !!m.f); }
  if (m.k === 'potion') sim.drink();
  if (m.k === 'again' && sim.mode === 'done') start('host', chars, tube, m.map ?? map, looks);
  if (m.k === 'bye') { peer = null; buddy = [new Buddy(1)]; toast('친구가 나가서 AI가 도와줘요'); }
}
function guestMsg(m) {
  if (m.to && m.to !== ID) return;
  if (m.k === 'full') return menu('이미 두 명이 하고 있는 방이에요.');
  if (m.k === 'start') { peer = 'host'; clearInterval(joinTimer); return start('guest', m.chars.filter((c) => CHARS[c]), m.tube, m.map, Array.isArray(m.looks) ? m.looks.slice(0, 2) : []); }
  if (m.k === 'bye' && m.id !== ID) return menu('방장이 나갔어요.');
  if (m.k === 'st' && role === 'guest') { lastMsg = performance.now(); sim.unpack(m.s, 1); m.e.forEach(onEvent); }
}
function network(now) {
  if (role === 'host' && peer && now > sendAt) {
    sendAt = now + 75; room.send({ k: 'st', s: sim.pack(), e: outbox }); outbox = [];
    if (!buddy.length && now - lastMsg > 5000) { buddy = [new Buddy(1)]; toast('친구 연결이 끊겨서 AI가 도와줘요'); }
  }
  if (role === 'guest') {
    const p = sim.players[1], key = `${p.dir}${p.want}`;
    if (key !== sentKey || now > sendAt) { sentKey = key; sendAt = now + 250; room.send({ k: 'in', id: ID, d: p.dir, f: p.want ? 1 : 0 }); }
    if (now - lastMsg > 12000) menu('방장과 연결이 끊겼어요.');
  }
}

// ---------- 조작 ----------
const MAP = { KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r', Space: 'f' };
function drink() {
  if (role === 'menu' || !sim.canDrink || !wallet.usePotion()) return;
  if (role === 'guest') room.send({ k: 'potion', id: ID }); else sim.drink();
}
$('drink').onclick = () => { drink(); $('drink').blur(); };
addEventListener('keydown', (e) => { if (e.code === 'KeyE' && !e.repeat) drink(); });
addEventListener('keydown', (e) => { if (role === 'menu' || !MAP[e.code]) return; e.preventDefault(); keys[MAP[e.code]] = true; });
addEventListener('keyup', (e) => { if (MAP[e.code]) keys[MAP[e.code]] = false; });
addEventListener('blur', () => { keys.l = keys.r = keys.f = false; });
for (const b of document.querySelectorAll('#pad button')) {
  const set = (v) => (e) => { e.preventDefault(); keys[b.dataset.k] = v; b.classList.toggle('on', v); if (v) b.setPointerCapture(e.pointerId); };
  b.onpointerdown = set(true); b.onpointerup = b.onpointercancel = set(false); b.oncontextmenu = (e) => e.preventDefault();
}

// ---------- 화면 표시 ----------
let toastT = 0, lastCount = 9;
function toast(s) { $('toast').textContent = s; $('toast').classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => $('toast').classList.remove('show'), 2200); }

function onEvent(e) {
  if (role !== 'menu') sfx[e.type]?.();
  const { x, y, z } = sim;
  if (e.type === 'hurt') { view.shake = 0.5; view.burst(x, y, z, 0xff4455); }
  if (e.type === 'bounce' && e.v > 5) view.burst(x, y, z, 0xffffff, 6);
  if (e.type === 'land') { view.shake = 0.3; view.burst(x, y, z, 0xbdf0ff, 24); }
  if (e.type === 'potato') view.burst(x, y, z, 0xffd84a, 20);
  if (e.type === 'coin') { const q = sim.course.coins[e.i]; view.burst(q.x, q.y + 0.6, q.z, 0xffd84a, 4); }
  if (e.type === 'penguin') { view.hops[e.i] = 0.5; view.burst(x, y, z, 0xffffff, 10); }
  if (role === 'menu') return;
  if (e.type === 'coin') pay(COIN);
  if (e.type === 'cp') {
    let got = '';
    if (e.n > paid) { paid = e.n; got = `  💰 +${pay(stageReward(e.n))}`; globalThis.HOST?.award('stage'); } // 되돌아갔다 다시 지나면 돈은 없다
    toast(`${e.n + 1}. ${sim.course.stages[e.n].name}${got}`);
  }
  if (e.type === 'potion') { view.burst(x, y, z, 0xff5fa8, 20); toast('하트가 한 칸 늘었어요!'); }
  if (e.type === 'potato') toast('고구마 파워! 가스 무한!');
  if (e.type === 'over') toast('앗! 한 구간 뒤에서 다시!');
  if (e.type === 'done') finish();
}
function pay(n) { wallet.earn(n); earned += n; showMoney(); return won(n); }
function finish() {
  pay(FINISH_REWARD); globalThis.HOST?.award('finish', map); // HOST: 블록 마당 안에서 할 때만 있다 (에메랄드와 트로피)
  const t = sim.clock, best = +store.get(BEST[map]) || Infinity;
  if (t < best) store.set(BEST[map], t);
  $('next').hidden = map > 0; $('again').className = map ? 'go' : 'go alt';
  $('result').innerHTML = `이번 판에 번 돈 💰 ${won(earned)}<br>먹은 코인 ${sim.coins.filter(Boolean).length}/${sim.coins.length}개<br>걸린 시간 ${fmt(t)}<br>떨어진 횟수 ${sim.falls}번<br>${t < best ? '새로운 최고 기록!' : `최고 기록 ${fmt(best)}`}`;
  for (let i = 0; i < 5; i++) view.burst(sim.x, sim.y + 2, sim.z, [0xff5fa8, 0xffd84a, 0x59d0ff][i % 3], 20);
  setTimeout(() => { if (sim.mode === 'done' && role !== 'menu') $('end').hidden = false; }, 1200);
}

const showTicks = () => { const c = courses[map]; $('ticks').innerHTML = c.stages.slice(1).map((s) => `<i style="left:${(s.s / c.finish) * 100}%"></i>`).join(''); };
const hearts = (n, max) => (max > 5 ? `❤️ ${n}/${max}` : '❤️'.repeat(n) + '🤍'.repeat(max - n));
function hud() {
  $('me').style.left = Math.min(100, (sim.s / sim.course.finish) * 100) + '%';
  $('time').textContent = fmt(sim.clock);
  $('hearts').textContent = hearts(Math.max(0, sim.hearts), sim.maxHearts);
  const potions = wallet.read().potions;
  $('drink').hidden = !potions || !sim.canDrink; $('drink').firstElementChild.textContent = potions;
  [sim.players[me], sim.players[1 - me]].forEach((p, i) => { const g = $('g' + i); g.style.transform = `scaleX(${p.gas})`; g.className = sim.turbo > 0 ? 'turbo' : p.dry ? 'dry' : ''; });
  $('keys').hidden = sim.clock > 15; // 조작 안내는 처음에만
  const n = Math.ceil(sim.modeT);
  if (sim.mode === 'count') { if (n !== lastCount && n > 0) { lastCount = n; sfx.tick(); } $('big').textContent = n > 0 ? n : ''; }
  else $('big').textContent = sim.mode === 'run' && sim.clock < 0.9 ? '뿡뿡 출발!' : sim.mode === 'fall' ? '으아아~' : '';
}

// ---------- 반복 ----------
let prev = performance.now(), acc = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - prev) / 1000); prev = now; acc += dt;
  while (acc >= DT) {
    acc -= DT;
    if (role !== 'menu') sim.input(me, (keys.r ? 1 : 0) - (keys.l ? 1 : 0), keys.f);
    for (const b of buddy) b.think(sim, DT);
    sim.step();
    const ev = sim.events; sim.events = [];
    if (role === 'host') outbox.push(...ev);
    ev.forEach(onEvent);
  }
  if (role === 'menu' && sim.mode === 'done') demo(); // 친구를 기다리는 방은 그대로 둔다
  else network(now);
  sim.players.forEach((p, i) => fart(i, role !== 'menu' && p.fart && sim.mode === 'run', sim.turbo > 0));
  view.draw(sim, me, dt); farm.draw(dt);
  if (role !== 'menu') hud();
}

// 표지판에 쓰는 글자를 먼저 받아 둔다
await document.fonts.load('40px Jua', '결승!0123456789. ' + courses.flatMap((c) => c.stages).concat(PLACES).map((s) => s.name).join('')).catch(() => {});
view = new View($('c'));
const farm = new Farm($('farm'));
const showMoney = initShop(wallet, () => view.setTube(tubeOf(wallet.read().tube)), farm);
menu(); if (location.hash === '#shop') $('openShop').click();
const invited = new URLSearchParams(location.search).get('room');
if (invited) $('code').value = invited.toUpperCase().slice(0, 5);
requestAnimationFrame(frame);
