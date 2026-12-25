import { Sea, DT, ITEMS, FISH, TRAPS, SPOTS, ICE, FOOD, FULL, GOAL, TIME, SEA } from './sea.js';
import { Bot } from './bot.js';
import { View } from './view.js';
import { CHARS } from '../view.js';
import { sfx, fart, unlock, setMuted, muted } from '../sound.js';
import { openRoom, newCode } from '../net.js';
import { Wallet, won, cut } from '../economy.js';
import { cleanLook, savedLook } from '../look.js';
import { initDress } from '../dress.js';
import { initBank } from '../bank.js';

const $ = (id) => document.getElementById(id), IDS = Object.keys(CHARS), KO_MONEY = 100, WIN_MONEY = 500;
const store = { get: (k) => localStorage.getItem('ppung.' + k), set: (k, v) => localStorage.setItem('ppung.' + k, v) };
const wallet = new Wallet(localStorage); // 뿡뿡 튜브와 같은 지갑
const ID = Math.random().toString(36).slice(2, 10), clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const touch = matchMedia('(pointer: coarse)').matches;
let myChar = CHARS[store.get('char')] ? store.get('char') : 'bear', botN = [1, 2, 3].includes(+store.get('seaBots')) ? +store.get('seaBots') : 2;
let view, sea, me, bots = [], mode = 'menu', earned = 0; // menu | play | end

// ---------- 메뉴 ----------
for (const id of IDS) { const b = document.createElement('button'); b.innerHTML = `${CHARS[id].emoji}<small>${CHARS[id].name}</small>`; b.onclick = () => { myChar = id; store.set('char', id); picks(); demo(); }; $('chars').append(b); }
for (const n of [1, 2, 3]) { const b = document.createElement('button'); b.textContent = `AI ${n}명`; b.onclick = () => { botN = n; store.set('seaBots', n); picks(); }; $('bots').append(b); }
$('itemList').innerHTML = ITEMS.map((t, i) => `<li>${t.icon} ${t.name}<small>${t.desc}${t.id ? ' · 상점' : i && i !== FOOD ? ' · 낚시' : ''}</small></li>`).join('');
$('trapList').innerHTML = TRAPS.map((t) => `<li>${t.icon} ${t.name}<small>${t.tip}</small></li>`).join('');
function picks() {
  [...$('chars').children].forEach((b, i) => b.setAttribute('aria-pressed', IDS[i] === myChar)); [...$('bots').children].forEach((b, i) => b.setAttribute('aria-pressed', i + 1 === botN));
  $('mute').textContent = muted ? '소리 켜기' : '소리 끄기'; document.querySelector('.purse').textContent = `💰 ${won(wallet.read().coins)}`;
}
$('mute').onclick = () => { setMuted(!muted); picks(); };
initDress(() => myChar, () => demo()); initBank(wallet, sfx);
const cast = (n) => { const free = IDS.filter((c) => c !== myChar); return Array.from({ length: n }, (_, i) => ({ id: 'bot' + i, char: free[i], name: `AI ${CHARS[free[i]].name}`, local: true, bot: true })); };
function setup(list, seed) { sea = new Sea(list, seed); me = sea.get(ID) || sea.players[0]; bots = list.filter((p) => p.bot).map((p) => new Bot(p.id)); view.setPeople(sea.players); }
// 메뉴 뒤에서는 AI끼리 논다
function demo() { setup([{ id: 'show', char: myChar, look: savedLook(), name: '', local: true, bot: true }, ...cast(3)], 3); sea.wait = 0; }
const show = (id) => { for (const k of ['menu', 'end', 'hud']) $(k).hidden = k !== id; };
function menu(err = '') { leave(); mode = 'menu'; free(); show('menu'); $('home').hidden = $('chars').hidden = false; $('wait').hidden = true; $('err').textContent = err; $('big').textContent = $('cue').textContent = ''; $('ink').style.opacity = 0; $('veil').className = ''; picks(); demo(); }
$('solo').onclick = () => { unlock(); start([{ id: ID, char: myChar, look: savedLook(), name: '나', local: true, arms: wallet.read().arms }, ...cast(botN)], 1 + Math.floor(Math.random() * 1e6)); };
$('quit').onclick = $('toMenu').onclick = $('cancel').onclick = () => { room?.send({ k: 'bye', id: ID }); menu(); };
$('again').onclick = () => (role === 'host' ? startRoom() : $('solo').onclick());
function start(list, seed) { setup(list, seed); mode = 'play'; earned = 0; last = {}; held.clear(); lastCount = 9; show('hud'); drawBag(); }

// ---------- 온라인 ----------
// 방장은 시작만 알리고, 각자 자기 캐릭터를 계산해 보낸다
let room = null, role = 'none', members = [], round = 0, timer = 0, sendAt = 0, trying = 0, hostId = '';
function leave() { clearInterval(timer); trying++; room?.close(); room = null; role = 'none'; members = []; round = 0; }
async function connect(code, r) {
  leave(); const mine = trying;
  try { const ch = await openRoom('SEA' + code, (m) => { if (room === ch && m && typeof m === 'object') onMsg(m); }); if (mine !== trying || mode !== 'menu') { ch.close(); return false; } room = ch; role = r; return true; } catch (e) { console.error(e); if (mine === trying) menu('인터넷 연결이 안 돼요. 잠시 뒤 다시 해 주세요.'); return false; }
}
function lobby(msg) { $('home').hidden = $('chars').hidden = true; $('wait').hidden = false; $('err').textContent = ''; $('waitMsg').textContent = msg; $('members').textContent = members.map((m) => CHARS[m.char].emoji).join(''); $('copy').hidden = $('begin').hidden = role !== 'host'; $('begin').disabled = members.length < 2; }
$('host').onclick = async () => { unlock(); const code = newCode(); $('roomCode').textContent = code; lobby('방을 만드는 중…'); if (!(await connect(code, 'host'))) return; members = [{ id: ID, char: myChar, look: savedLook() }]; $('copy').textContent = '초대 링크 복사'; lobby('친구에게 방 코드를 알려 주세요'); };
$('copy').onclick = async () => { const link = `${location.origin}${location.pathname}?room=${$('roomCode').textContent}`; try { await navigator.clipboard.writeText(link); $('copy').textContent = '복사했어요'; } catch { prompt('이 링크를 복사하세요', link); } };
$('joinForm').onsubmit = async (e) => {
  e.preventDefault(); unlock(); const code = $('code').value.trim().toUpperCase(); if (code.length !== 5) { $('err').textContent = '방 코드 다섯 글자를 넣어 주세요.'; return; }
  $('err').textContent = '들어가는 중…'; if (!(await connect(code, 'guest'))) return; $('roomCode').textContent = code; let n = 0;
  const hello = () => { if (members.length) return clearInterval(timer); if (++n > 5) return menu('방을 찾지 못했어요. 코드를 확인해 주세요.'); room.send({ k: 'hello', id: ID, char: myChar, look: savedLook() }); }; hello(); timer = setInterval(hello, 1200);
};
$('begin').onclick = () => startRoom();
function startRoom() { if (members.length < 2) return menu('친구가 모두 나갔어요.'); const m = { k: 'start', seed: 1 + Math.floor(Math.random() * 1e6), round: ++round, list: members }; for (const t of [0, 700, 1500]) setTimeout(() => { if (round === m.round) room?.send(m); }, t); online(m.seed); } // 놓칠 수 있으니 세 번
function online(seed) { start(members.map((p) => ({ ...p, name: CHARS[p.char].name, local: p.id === ID, arms: p.id === ID ? wallet.read().arms : {} })), seed); const now = performance.now(); for (const p of sea.players) p.seen = now; }
function onMsg(m) {
  if (role === 'host' && m.k === 'hello' && typeof m.id === 'string') {
    if (!members.some((p) => p.id === m.id)) { if (members.length >= 4 || mode === 'play') return room.send({ k: 'full', to: m.id }); const free = IDS.filter((c) => !members.some((p) => p.char === c)); members.push({ id: m.id, char: free.includes(m.char) ? m.char : free[0], look: cleanLook(m.look) }); if (mode === 'menu') lobby('친구에게 방 코드를 알려 주세요'); }
    return room.send({ k: 'lobby', list: members });
  }
  if (role === 'guest') {
    if (m.k === 'full' && m.to === ID) return menu('방이 꽉 찼거나 이미 싸우는 중이에요.');
    if (m.k === 'lobby' || m.k === 'start') { const list = Array.isArray(m.list) ? m.list.filter((p) => p && typeof p.id === 'string' && CHARS[p.char]).slice(0, 4).map(({ id, char, look }) => ({ id, char, look: cleanLook(look) })) : []; if (!list.some((p) => p.id === ID)) return; members = list; hostId = list[0].id; if (m.k === 'lobby') { if (mode === 'menu') lobby('방장이 시작하기를 기다려요'); } else if (Number.isInteger(m.seed) && m.round > round) { round = m.round; online(m.seed); } return; }
  }
  if (m.k === 'bye') { members = members.filter((p) => p.id !== m.id); if (role === 'guest' && m.id === hostId && mode !== 'play') return menu('방장이 나갔어요.'); if (mode === 'menu' && members.length) lobby($('waitMsg').textContent); if (mode === 'play') gone(sea.get(m.id)); return; }
  if (mode !== 'play' || m.round !== round) return;
  if (m.k === 'p') { const p = sea.get(m.id); if (p && !p.left) p.seen = performance.now(); if (p?.left) return; } sea.recv(m);
}
function gone(p) { if (!p || p.left) return; p.left = true; p.dead = 1; p.fish = null; toast(`${CHARS[p.char].emoji} 친구가 나갔어요`); if (sea.players.filter((q) => !q.left).length < 2) sea.finish(); }
function network(now) { for (const m of sea.out) room.send({ ...m, round }); sea.out.length = 0; if (now > sendAt) { sendAt = now + 90; room.send({ ...sea.state(me), round }); } for (const p of sea.players) if (!p.local && now - p.seen > 9000) gone(p); }

// ---------- 조작 ----------
const KEYS = { KeyW: 'f', ArrowUp: 'f', KeyS: 'b', ArrowDown: 'b', KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r', Space: 'fart' }, held = new Set(), stick = { id: -1, dx: 0, dy: 0 }, C = $('c');
let drag = -1, dx0 = 0, dy0 = 0; const playing = () => mode === 'play' && sea.mode !== 'over', free = () => { if (document.pointerLockElement) document.exitPointerLock(); };
const look = (x, y, k) => { me.a += x * k; me.p = Math.max(-0.9, Math.min(0.6, me.p - y * k)); };
const usable = (i) => i <= FOOD || me.arms?.[ITEMS[i].id];
function pick(i, step = 1) { do i = (i + ITEMS.length) % ITEMS.length; while (!usable(i) && ((i += step), true)); me.sel = i; drawBag(); toast(`${ITEMS[me.sel].icon} ${ITEMS[me.sel].name}: ${ITEMS[me.sel].desc}`, 1200); }
function hurl() {
  const i = me.sel; if (!playing() || me.dead) return;
  if (!me.inv[i]) { sfx.no(); return toast(i === ICE ? '🧊 바다에 떠 있는 얼음을 주워요!' : i === FOOD ? '🍢 생선을 잡으면 어묵이 나와요' : ITEMS[i].id ? `${ITEMS[i].icon} 다시 태어나면 채워져요` : `${ITEMS[i].icon} 낚시터에서 낚아요!`); }
  if (sea.throw(me, i, view.aimPoint(sea, me, i, touch ? 0.22 : 0.05)) && !me.inv[i]) { const k = me.inv.findIndex((n, j) => n && j !== FOOD); if (k >= 0) me.sel = k; }
  drawBag();
}
function rod() { if (!playing()) return; if (sea.rod(me) === 'far') { sfx.no(); toast('🎣 노란 동그라미 낚시터에서 낚시해요!'); } }
function eat() { if (!playing() || sea.eat(me)) return; sfx.no(); toast(me.inv[FOOD] ? '배가 불러요!' : '🍢 어묵이 없어요. 낚시로 얻어요!'); }
addEventListener('keydown', (e) => { if (mode !== 'play') return; if (KEYS[e.code]) { e.preventDefault(); held.add(e.code); } if (e.repeat) return; if (e.code === 'KeyE') eat(); const n = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9', 'Digit0', 'Minus', 'Equal'].indexOf(e.code); if (n >= 0) pick(n); });
addEventListener('keyup', (e) => held.delete(e.code)); addEventListener('blur', () => held.clear()); addEventListener('contextmenu', (e) => { if (mode === 'play') e.preventDefault(); });
addEventListener('wheel', (e) => { if (playing() && e.deltaY && performance.now() - wheelAt > 70) { wheelAt = performance.now(); pick(me.sel + Math.sign(e.deltaY), Math.sign(e.deltaY)); } }); let wheelAt = 0;
let tapAt = -1e4; // 화면을 톡 치면 뒤따라오는 가짜 마우스 클릭은 무시
C.addEventListener('mousedown', (e) => { if (!playing() || performance.now() - tapAt < 1000) return; if (document.pointerLockElement !== C) C.requestPointerLock?.()?.catch?.(() => {}); if (e.button === 2) hurl(); if (e.button === 0) rod(); });
C.onpointerdown = (e) => { if (e.pointerType !== 'mouse') tapAt = performance.now(); if (!playing()) return; if (e.pointerType !== 'mouse' && e.clientX < innerWidth * 0.45 && stick.id < 0) { Object.assign(stick, { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 }); C.setPointerCapture(e.pointerId); $('stick').hidden = false; $('stick').style.left = e.clientX + 'px'; $('stick').style.top = e.clientY + 'px'; $('stick').firstElementChild.style.transform = ''; return; } if (drag < 0) { drag = e.pointerId; dx0 = e.clientX; dy0 = e.clientY; if (e.pointerType !== 'mouse') { C.setPointerCapture(e.pointerId); if (me.fish?.st === 'fight') rod(); } } };
C.onpointermove = (e) => {
  if (!playing()) return; if (document.pointerLockElement === C) return look(e.movementX, e.movementY, 0.0024);
  if (e.pointerId === stick.id) { const x = e.clientX - stick.x, y = e.clientY - stick.y, k = Math.min(1, 50 / (Math.hypot(x, y) || 1)); stick.dx = (x * k) / 50; stick.dy = (y * k) / 50; $('stick').firstElementChild.style.transform = `translate(${x * k}px, ${y * k}px)`; } else if (e.pointerId === drag) { look(e.clientX - dx0, e.clientY - dy0, 0.0055); dx0 = e.clientX; dy0 = e.clientY; }
};
C.onpointerup = C.onpointercancel = (e) => { if (e.pointerType !== 'mouse') tapAt = performance.now(); if (e.pointerId === stick.id) { stick.id = -1; stick.dx = stick.dy = 0; $('stick').hidden = true; } if (e.pointerId === drag) drag = -1; };
for (const b of document.querySelectorAll('#touch button')) { b.oncontextmenu = (e) => e.preventDefault(); b.onpointerdown = (e) => { e.preventDefault(); const k = b.dataset.k; if (k === 'fart') { held.add('Space'); b.setPointerCapture(e.pointerId); } else ({ throw: hurl, rod, eat })[k](); }; b.onpointerup = b.onpointercancel = () => { if (b.dataset.k === 'fart') held.delete('Space'); }; }
function steer() {
  const on = (k) => [...held].some((c) => KEYS[c] === k), f = on('f') - on('b') - stick.dy, r = on('r') - on('l') + stick.dx, fartOnly = on('fart') && !f && !r ? 1 : 0, F = f + fartOnly; // 스페이스만 눌러도 앞으로
  me.ctl = { x: F * Math.cos(me.a) - r * Math.sin(me.a), z: F * Math.sin(me.a) + r * Math.cos(me.a), boost: on('fart') };
}

// ---------- 화면 표시 ----------
let toastT = 0, lastCount = 9, last = {};
function toast(s, ms = 2200) { $('toast').textContent = s; $('toast').classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => $('toast').classList.remove('show'), ms); }
const slots = ITEMS.map((t, i) => { const b = document.createElement('button'); b.innerHTML = `<i>${t.icon}</i><b></b>`; b.title = `${t.name}: ${t.desc}`; b.onclick = () => { if (usable(i)) pick(i); else toast(`🔒 ${t.icon} ${t.name}: 상점에서 ${won(cut(t.price, wallet.read().rebirth))}원에 살 수 있어요`); b.blur(); }; $(t.id ? 'arms' : 'bag').append(b); return b; });
for (const [id, icon] of [['hearts', '❤️'], ['food', '🍗']]) for (let i = 0; i < 10; i++) { const s = document.createElement('span'); s.dataset.i = icon; $(id).append(s); }
function drawBag() { const key = me.inv.join() + '/' + me.sel; if (last.bag === key) return; last.bag = key; slots.forEach((b, i) => { b.classList.toggle('locked', !usable(i)); b.children[1].textContent = me.inv[i] > 999 ? '999+' : me.inv[i] || ''; b.classList.toggle('none', !me.inv[i]); b.setAttribute('aria-pressed', i === me.sel); b.setAttribute('aria-label', usable(i) ? `${ITEMS[i].name} ${me.inv[i]}개` : `${ITEMS[i].name} 아직 안 샀어요`); }); }
function meter(id, v, name) { v = Math.ceil(v); if (last[id] === v) return; last[id] = v; $(id).setAttribute('aria-label', `${name} ${v / 2}칸`); $(id).classList.toggle('low', v <= 6); [...$(id).children].forEach((s, i) => s.style.setProperty('--f', Math.max(0, Math.min(2, v - i * 2)) * 50 + '%')); }
function minimap() {
  const g = $('mini').getContext('2d'), W = 360, k = 172 / SEA, X = (v) => W / 2 + v * k; g.clearRect(0, 0, W, W); g.fillStyle = '#1487cf'; g.beginPath(); g.arc(180, 180, 178, 0, 7); g.fill(); g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const o of TRAPS) { g.fillStyle = 'rgba(200,20,40,.42)'; g.beginPath(); g.arc(X(o.x), X(o.z), Math.min(14, o.r) * k + 3, 0, 7); g.fill(); g.fillStyle = '#000'; g.font = '20px sans-serif'; g.fillText(o.icon, X(o.x), X(o.z) + 1); }
  g.font = '30px sans-serif'; for (const s of SPOTS) { g.fillStyle = '#fff27a'; g.beginPath(); g.arc(X(s.x), X(s.z), 19, 0, 7); g.fill(); g.fillText('🎣', X(s.x), X(s.z) + 2); }
  for (const p of sea.players) { if (p.dead) continue; g.save(); g.translate(X(p.x), X(p.z)); if (p === me) { g.rotate(me.a); g.fillStyle = '#fff'; g.strokeStyle = '#17324d'; g.lineWidth = 4; g.beginPath(); g.moveTo(17, 0); g.lineTo(-11, 11); g.lineTo(-11, -11); g.closePath(); g.stroke(); g.fill(); } else { g.font = '28px sans-serif'; g.fillText(CHARS[p.char].emoji, 0, 0); } g.restore(); }
}
function hud(now) {
  $('time').textContent = clock(Math.max(0, TIME - (sea.mode === 'count' ? 0 : sea.t))); if (last.money !== earned) $('money').textContent = `💰 ${won((last.money = earned))}`; meter('hearts', me.hp, '하트'); meter('food', me.food, '허기'); drawBag();
  const r = sea.ranking().map((p) => `<span class="${p === me ? 'me' : ''}">${CHARS[p.char].emoji} ${p === me ? '나' : p.name} ${sea.score(p.id)}</span>`).join(''); if (r !== last.rank) $('ranks').innerHTML = last.rank = r;
  if (now > (last.map || 0)) { last.map = now + 80; minimap(); }
  $('keys').style.opacity = sea.t > 20 ? 0 : 1; $('ink').style.opacity = me.ink > 0 ? 1 : 0; const veil = now < (last.red || 0) ? 'hurt' : me.frozen > 0 ? 'ice' : me.zone === 'fog' ? 'fog' : ''; if ($('veil').className !== veil) $('veil').className = veil;
  const f = me.fish, fight = f?.st === 'fight'; $('fight').hidden = !fight; $('aim').hidden = fight; if (fight) { const F = FISH[f.kind]; $('fName').textContent = F.name; $('fTime').style.transform = `scaleX(${Math.max(0, f.t / F.time)})`; $('fHp').style.transform = `scaleX(${f.hp / F.hp})`; }
  const cue = me.dead ? '다시 태어나는 중…' : fight ? '생선을 때리세요 ✊' : f?.st === 'bite' ? '물었다! 당겨요!' : f ? '기다려요…' : sea.mode === 'run' && sea.spotOf(me) ? touch ? '🎣 버튼으로 낚시' : '🎣 왼쪽 클릭으로 낚시' : me.stun > 0 ? '찌릿찌릿!' : me.food <= 6 ? '배고파요! 어묵을 먹어요 🍢' : ''; if (cue !== last.cue) $('cue').textContent = last.cue = cue;
  const n = Math.ceil(sea.wait); if (sea.mode === 'count') { if (n !== lastCount && n > 0) { lastCount = n; sfx.tick(); } $('big').textContent = n > 0 ? n : ''; } else $('big').textContent = sea.t < 0.9 ? '싸움 시작!' : '';
  if (me.zone && me.zone !== last.zone) { const o = TRAPS.find((q) => q.id === me.zone); toast(`${o.icon} ${o.name}! ${o.tip}`); } last.zone = me.zone;
}
function onEvent(e) {
  const mine = e.id === me.id, p = e.id ? sea.get(e.id) : null, at = p || e, near = Math.hypot((at.x ?? me.x) - me.x, (at.z ?? me.z) - me.z) < 45, play = mode === 'play', snd = (k) => { if (play && near) sfx[k](); };
  switch (e.type) {
    case 'go': if (play) sfx.go(); break;
    case 'pick': if (mine) { if (!me.inv[me.sel]) me.sel = ICE; snd('coin'); } break;
    case 'throw': snd('throw'); break;
    case 'splash': view.burst(e.x, 0.2, e.z, 0xffffff, e.big ? 20 : 7, e.big ? 8 : 4); if (near) snd('plop'); break;
    case 'boom': view.burst(e.x, 1, e.z, 0xff8a1f, 26, 11); view.burst(e.x, 1, e.z, 0xffffff, 14, 8); if (near) view.shake = 0.4; snd('boom'); break;
    case 'smack': view.burst(e.x, e.y, e.z, e.i === 2 ? 0x1a1024 : e.i ? 0xffd84a : 0xd9f6ff, 12, 5); snd('smack'); if (e.by === me.id && play && e.id) toast(`${ITEMS[e.i].icon} 명중!`, 900); break;
    case 'hurt': if (mine && play) { last.red = performance.now() + 130; view.shake = Math.max(view.shake, e.soft ? 0.1 : 0.35); if (!e.soft) sfx[['eel', 'storm'].includes(e.trap) ? 'zap' : 'hurt'](); } break;
    case 'snap': snd('smack'); break;
    case 'cast': snd('throw'); break; case 'bite': if (mine) snd('bite'); break;
    case 'leap': view.burst(e.x, 0.5, e.z, 0xffffff, 30, 10); if (mine) snd('leap'); break;
    case 'punch': if (mine) { snd('punch'); view.shake = 0.12; } break;
    case 'escape': if (mine) { snd('fall'); if (play) toast('앗! 생선이 도망갔어요'); } break;
    case 'catch': if (mine && play) { sfx.potato(); if (!me.inv[me.sel] || me.sel === ICE) me.sel = e.got[0]; toast(`${FISH[e.kind].name} 잡았다! ${e.got.map((i) => ITEMS[i].icon + ITEMS[i].name).join(', ')} + 🍢×${e.food}`, 3200); } break;
    case 'heal': if (mine && play) { view.burst(me.x, 1.5, me.z, 0xff4d5e, 10, 4); toast('🦇 하트를 빼앗았다!', 900); } break;
    case 'eat': if (mine) snd('eat'); break;
    case 'ko': if (p) view.burst(p.x, p.y + 1, p.z, 0xffffff, 26, 8); if (!play) break; { const b = sea.get(e.by), who = (q) => (q === me ? '나' : `${CHARS[q.char].emoji} ${q.name}`); if (e.by === me.id && !mine) { wallet.earn(KO_MONEY); earned += KO_MONEY; sfx.cp(); toast(`${who(p)} 쓰러뜨렸다! 💰 +${KO_MONEY}`); } else { if (mine) sfx.over(); toast(b ? `${who(b)} → ${who(p)}` : `${who(p)}: ${TRAPS.find((o) => o.id === e.trap)?.name ?? '바다'}에 당했어요`); } } break;
    case 'spawn': if (mine) snd('respawn'); break;
    case 'over': if (play) finish(); break;
  }
}
function finish() {
  if (room) for (const [ms, s] of [0, 300, 900].map((v) => [v, { ...sea.state(me), round }])) setTimeout(() => room?.send(s), ms); // 마지막 점수를 놓치지 않게
  mode = 'end'; free(); held.clear(); const r = sea.ranking(), rivals = r.filter((p) => p !== me), top = sea.score(me.id), best = Math.max(0, ...rivals.map((p) => sea.score(p.id))), win = top > best || (top === best && r[0] === me && top > 0);
  if (win) { wallet.earn(WIN_MONEY); earned += WIN_MONEY; sfx.done(); } else sfx.over();
  const alone = rivals.every((p) => p.left), waiting = role === 'guest' && !sea.get(hostId)?.left; $('endTitle').textContent = alone ? '친구가 나갔어요' : win ? '이겼다!' : '아쉬워요!'; $('result').innerHTML = r.map((p, i) => `${['🥇', '🥈', '🥉', '4️⃣'][i]} ${CHARS[p.char].emoji} ${p === me ? '나' : p.name} ${sea.score(p.id)}번`).join('<br>') + `<br><br>이번 판에 번 돈 💰 ${won(earned)}` + (waiting ? '<br>방장이 다음 판을 고르고 있어요' : '');
  $('again').hidden = role === 'guest' || alone; for (const k of ['ink', 'cue', 'big']) k === 'ink' ? ($('ink').style.opacity = 0) : ($(k).textContent = ''); $('veil').className = ''; setTimeout(() => { if (mode === 'end') show('end'); }, 900);
}

let prev = performance.now(), acc = 0;
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(0.1, (now - prev) / 1000); prev = now; acc += dt;
  while (acc >= DT) { acc -= DT; if (mode === 'play') steer(); for (const b of bots) b.think(sea, DT); sea.step(); const ev = sea.events; sea.events = []; ev.forEach(onEvent); }
  if (mode === 'menu') { me.p = -0.15; if (sea.mode === 'over') demo(); }
  if (room && mode === 'play') network(now); else if (!room) sea.out.length = 0;
  fart(0, mode === 'play' && me.fart, false); view.draw(sea, me, dt); if (mode === 'play') hud(now);
}
await document.fonts.load('56px Jua', '낚시터0123456789AI나 ' + TRAPS.map((o) => o.name).join('') + Object.values(CHARS).map((c) => c.name).join('')).catch(() => {});
view = new View(C); menu(); const invited = new URLSearchParams(location.search).get('room'); if (invited) $('code').value = invited.toUpperCase().slice(0, 5);
requestAnimationFrame(frame);
