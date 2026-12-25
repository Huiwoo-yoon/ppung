import { Rivals, DT, N, HP, WIN, LONG, TRAPS, mid } from './rivals.js';
import { GUNS } from './guns.js';
import { Bot } from './bot.js';
import { DX, DZ } from '../maze.js';
import { CHARS, IDS } from '../chars.js';
import { View } from '../view.js';
import { sfx, unlock, setMuted, muted } from '../sound.js';
import { openRoom, newCode } from '../net.js';
import { Wallet, won } from '../economy.js';
import { initBank } from '../../bank.js';

const $ = (id) => document.getElementById(id), KO_MONEY = 100, WIN_MONEY = 1000;
const store = { get: (k) => localStorage.getItem('mirror.' + k), set: (k, v) => localStorage.setItem('mirror.' + k, v) };
const wallet = new Wallet(localStorage), ID = Math.random().toString(36).slice(2, 10); // 거울 미로와 같은 지갑
let myChar = CHARS[store.get('char')] ? store.get('char') : 'bear', botN = [1, 2, 3].includes(+store.get('rivalBots')) ? +store.get('rivalBots') : 1;
let view, game, me, bots = [], mode = 'menu', earned = 0, balls = [], last = {}, cells = ''; // mode: menu | play | end

// ---------- 메뉴 ----------
for (const id of IDS) { const b = document.createElement('button'); b.innerHTML = `${CHARS[id].emoji}<small>${CHARS[id].name}</small>`; b.onclick = () => { myChar = id; store.set('char', id); picks(); demo(); }; $('chars').append(b); }
for (const n of [1, 2, 3]) { const b = document.createElement('button'); b.textContent = `AI ${n}명`; b.onclick = () => { botN = n; store.set('rivalBots', n); picks(); }; $('bots').append(b); }
$('trapList').innerHTML = TRAPS.map((t) => `<li>${t.icon} ${t.name}<small>${t.tip}</small></li>`).join('');
function picks() {
  [...$('chars').children].forEach((b, i) => b.setAttribute('aria-pressed', IDS[i] === myChar)); [...$('bots').children].forEach((b, i) => b.setAttribute('aria-pressed', i + 1 === botN));
  const d = wallet.read(); $('mute').textContent = muted ? '소리 켜기' : '소리 끄기'; document.querySelector('.purse').textContent = `💰 ${won(d.coins)}`;
  $('gunList').innerHTML = GUNS.map((g) => `<li>${!g.price || d.guns[g.id] ? '' : '🔒'}${g.icon} ${g.name}<small>${g.desc}</small></li>`).join('');
}
$('mute').onclick = () => { setMuted(!muted); picks(); };
initBank(wallet.purse, sfx);
// AI는 내가 가진 가장 비싼 무기보다 비싼 것은 들지 않는다 (싼 무기 몇 가지는 늘 쓴다)
function cast(n) {
  const mine = wallet.read().guns, top = Math.max(40000, ...GUNS.filter((g) => mine[g.id]).map((g) => g.price)), can = GUNS.filter((g) => g.price && g.price <= top), free = IDS.filter((c) => c !== myChar);
  return Array.from({ length: n }, (_, i) => ({ id: 'bot' + i, char: free[i], name: `AI ${CHARS[free[i]].name}`, local: true, bot: true, guns: Object.fromEntries([1, 2, 3].map(() => [can[Math.floor(Math.random() * can.length)].id, 1])) }));
}
const newSeed = () => 1 + Math.floor(Math.random() * 1e6);
function setup(list, seed, boss = true) { game = new Rivals(list, seed, boss); me = game.get(ID) || game.players[0]; bots = list.filter((p) => p.bot).map((p) => new Bot(p.id)); balls = []; cells = ''; view.setLevel(game.m.theme); }
function demo() { setup([{ id: 'show', char: myChar, name: '', local: true, bot: true }, ...cast(3)], newSeed()); game.wait = 0; } // 메뉴 뒤에서는 AI끼리 논다
const show = (id) => { for (const k of ['menu', 'end', 'hud']) $(k).hidden = k !== id; };
function clean() { $('ink').style.opacity = 0; $('veil').className = ''; $('big').textContent = $('cue').textContent = ''; }
function menu(err = '') { leave(); mode = 'menu'; free(); show('menu'); $('home').hidden = $('chars').hidden = false; $('wait').hidden = true; $('err').textContent = err; clean(); picks(); demo(); }
$('solo').onclick = () => { unlock(); start([{ id: ID, char: myChar, name: '나', local: true, guns: wallet.read().guns }, ...cast(botN)], newSeed()); };
$('quit').onclick = $('toMenu').onclick = $('cancel').onclick = () => { room?.send({ k: 'bye', id: ID }); menu(); };
$('again').onclick = () => (role === 'host' ? startRoom() : $('solo').onclick());
function start(list, seed, boss) { setup(list, seed, boss); mode = 'play'; earned = 0; last = {}; held.clear(); firing = false; clean(); show('hud'); gunBar(); }

// ---------- 온라인 ----------
// 방장이 미로 씨앗을 나눠 주고, 각자 자기 캐릭터를 계산해 보낸다. 라운드의 끝과 점수는 방장이 정한다
let room = null, role = 'none', members = [], match = 0, timer = 0, sendAt = 0, trying = 0, hostId = '';
function leave() { clearInterval(timer); trying++; room?.close(); room = null; role = 'none'; members = []; match = 0; }
async function connect(code, r) {
  leave(); const mine = trying;
  try { const ch = await openRoom('RIV' + code, (m) => { if (room === ch && m && typeof m === 'object') onMsg(m); }); if (mine !== trying || mode !== 'menu') { ch.close(); return false; } room = ch; role = r; return true; } catch (e) { console.error(e); if (mine === trying) menu('인터넷 연결이 안 돼요. 잠시 뒤 다시 해 주세요.'); return false; }
}
function lobby(msg) { $('home').hidden = $('chars').hidden = true; $('wait').hidden = false; $('err').textContent = ''; $('waitMsg').textContent = msg; $('members').textContent = members.map((m) => CHARS[m.char].emoji).join(''); $('copy').hidden = $('begin').hidden = role !== 'host'; $('begin').disabled = members.length < 2; }
$('host').onclick = async () => { unlock(); const code = newCode(); $('roomCode').textContent = code; lobby('방을 만드는 중…'); if (!(await connect(code, 'host'))) return; members = [{ id: ID, char: myChar }]; $('copy').textContent = '초대 링크 복사'; lobby('친구에게 방 코드를 알려 주세요'); };
$('copy').onclick = async () => { const link = `${location.origin}${location.pathname}?room=${$('roomCode').textContent}`; try { await navigator.clipboard.writeText(link); $('copy').textContent = '복사했어요'; } catch { prompt('이 링크를 복사하세요', link); } };
$('joinForm').onsubmit = async (e) => {
  e.preventDefault(); unlock(); const code = $('code').value.trim().toUpperCase(); if (code.length !== 5) { $('err').textContent = '방 코드 다섯 글자를 넣어 주세요.'; return; }
  $('err').textContent = '들어가는 중…'; if (!(await connect(code, 'guest'))) return; $('roomCode').textContent = code; let n = 0;
  const hello = () => { if (members.length) return clearInterval(timer); if (++n > 5) return menu('방을 찾지 못했어요. 코드를 확인해 주세요.'); room.send({ k: 'hello', id: ID, char: myChar }); }; hello(); timer = setInterval(hello, 1200);
};
$('begin').onclick = () => startRoom();
const thrice = (m, ok) => { for (const t of [0, 700, 1500]) setTimeout(() => { if (ok()) room?.send(m); }, t); }; // 놓칠 수 있으니 세 번
function startRoom() { if (members.length < 2) return menu('친구가 모두 나갔어요.'); const m = { k: 'start', seed: newSeed(), match: ++match, list: members }; thrice(m, () => match === m.match); online(m.seed); }
function online(seed) { start(members.map((p) => ({ ...p, name: CHARS[p.char].name, local: p.id === ID, guns: p.id === ID ? wallet.read().guns : {} })), seed, role === 'host'); for (const p of game.players) p.seen = performance.now(); }
function onMsg(m) {
  if (role === 'host' && m.k === 'hello' && typeof m.id === 'string') {
    if (!members.some((p) => p.id === m.id)) { if (members.length >= 4 || mode === 'play') return room.send({ k: 'full', to: m.id }); const free = IDS.filter((c) => !members.some((p) => p.char === c)); members.push({ id: m.id, char: free.includes(m.char) ? m.char : free[0] }); if (mode === 'menu') lobby('친구에게 방 코드를 알려 주세요'); }
    return room.send({ k: 'lobby', list: members });
  }
  if (role === 'guest') {
    if (m.k === 'full' && m.to === ID) return menu('방이 꽉 찼거나 이미 대결하는 중이에요.');
    if (m.k === 'lobby' || m.k === 'start') { const list = Array.isArray(m.list) ? m.list.filter((p) => p && typeof p.id === 'string' && CHARS[p.char]).slice(0, 4).map(({ id, char }) => ({ id, char })) : []; if (!list.some((p) => p.id === ID)) return; members = list; hostId = list[0].id; if (m.k === 'lobby') { if (mode === 'menu') lobby('방장이 시작하기를 기다려요'); } else if (Number.isInteger(m.seed) && m.match > match) { match = m.match; online(m.seed); } return; }
  }
  if (m.k === 'bye') { members = members.filter((p) => p.id !== m.id); if (role === 'guest' && m.id === hostId && mode !== 'play') return menu('방장이 나갔어요.'); if (mode === 'menu' && members.length) lobby($('waitMsg').textContent); if (mode === 'play') gone(game.get(m.id)); return; }
  if (mode !== 'play' || m.match !== match) return;
  const p = game.get(m.id); if (p?.left) return; if (p && m.k === 'p') p.seen = performance.now(); game.recv(m);
}
function gone(p) {
  if (!p || p.left) return; p.left = p.dead = true; toast(`${CHARS[p.char].emoji} 친구가 나갔어요`); const on = game.players.filter((q) => !q.left);
  if (on.length < 2) return finish(); if (on[0].local) game.boss = true; // 방장이 나가면 다음 사람이 심판을 본다
}
function network(now) {
  for (const m of game.out) { const msg = { ...m, match }; if (m.k === 'end') thrice(msg, () => match === msg.match); else room.send(msg); } game.out.length = 0;
  if (now > sendAt) { sendAt = now + 80; room.send({ ...game.state(me), match }); } for (const p of game.players) if (!p.local && now - p.seen > 9000) gone(p);
}

// ---------- 조작 ----------
const KEYS = { KeyW: 'f', ArrowUp: 'f', KeyS: 'b', ArrowDown: 'b', KeyA: 'l', KeyD: 'r', ArrowLeft: 'tl', ArrowRight: 'tr' }, held = new Set(), stick = { id: -1, dx: 0, dy: 0 }, C = $('c');
let drag = -1, dx0 = 0, dy0 = 0, firing = false, wheelAt = 0; const playing = () => mode === 'play', free = () => { if (document.pointerLockElement) document.exitPointerLock(); };
const look = (x, y, k) => { me.a += x * k; me.p = Math.max(-0.6, Math.min(0.6, me.p - y * k)); }, mine = () => GUNS.map((_, i) => i).filter((i) => game.owns(me, i));
function pick(i) { if (!playing() || me.dead || !game.pick(me, i)) return; toast(`${GUNS[i].icon} ${GUNS[i].name}: ${GUNS[i].desc}`, 1300); sfx.tick(); }
const fire = (on) => { firing = on; if (on && playing() && me.safe && !game.sudden && game.mode === 'run') { sfx.no(); toast('🛡️ 안전지대에서는 쏠 수 없어요', 1200); } };
addEventListener('keydown', (e) => { if (!playing()) return; if (KEYS[e.code]) { e.preventDefault(); held.add(e.code); } if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) fire(true); } if (e.repeat) return; if (e.code === 'KeyR') game.reload(me); const n = /^Digit(\d)$/.exec(e.code); if (n) pick(mine()[(+n[1] + 9) % 10]); });
addEventListener('keyup', (e) => { held.delete(e.code); if (e.code === 'Space') fire(false); }); addEventListener('blur', () => { held.clear(); firing = false; }); addEventListener('contextmenu', (e) => { if (playing()) e.preventDefault(); });
addEventListener('wheel', (e) => { if (!playing() || !e.deltaY || performance.now() - wheelAt < 70) return; wheelAt = performance.now(); const l = mine(); pick(l[(l.indexOf(me.gun) + Math.sign(e.deltaY) + l.length) % l.length]); });
C.onpointerdown = (e) => {
  if (!playing()) return;
  if (e.pointerType === 'mouse') { if (document.pointerLockElement !== C) C.requestPointerLock?.()?.catch?.(() => {}); fire(true); }
  else if (e.clientX < innerWidth * 0.45 && stick.id < 0) { Object.assign(stick, { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 }); C.setPointerCapture(e.pointerId); $('stick').hidden = false; $('stick').style.left = e.clientX + 'px'; $('stick').style.top = e.clientY + 'px'; $('stick').firstElementChild.style.transform = ''; return; }
  if (drag < 0) { drag = e.pointerId; dx0 = e.clientX; dy0 = e.clientY; try { C.setPointerCapture(e.pointerId); } catch { /* 마우스가 이미 잡힌 때 */ } }
};
C.onpointermove = (e) => {
  if (!playing()) return; if (document.pointerLockElement === C) return look(e.movementX, e.movementY, 0.0024);
  if (e.pointerId === stick.id) { const x = e.clientX - stick.x, y = e.clientY - stick.y, k = Math.min(1, 50 / (Math.hypot(x, y) || 1)); stick.dx = (x * k) / 50; stick.dy = (y * k) / 50; $('stick').firstElementChild.style.transform = `translate(${x * k}px, ${y * k}px)`; } else if (e.pointerId === drag) { look(e.clientX - dx0, e.clientY - dy0, 0.0055); dx0 = e.clientX; dy0 = e.clientY; }
};
C.onpointerup = C.onpointercancel = (e) => { if (e.pointerType === 'mouse') fire(false); if (e.pointerId === stick.id) { stick.id = -1; stick.dx = stick.dy = 0; $('stick').hidden = true; } if (e.pointerId === drag) drag = -1; };
// 쏘기 단추를 누른 채 밀면 조준도 된다
let fx = 0, fy = 0; $('fire').onpointerdown = (e) => { e.preventDefault(); $('fire').setPointerCapture(e.pointerId); fx = e.clientX; fy = e.clientY; fire(true); }; $('fire').onpointermove = (e) => { if (firing && playing()) { look(e.clientX - fx, e.clientY - fy, 0.0055); fx = e.clientX; fy = e.clientY; } }; $('fire').onpointerup = $('fire').onpointercancel = () => fire(false); $('load').onclick = () => game.reload(me);
function steer(dt) {
  const on = (k) => [...held].some((c) => KEYS[c] === k); me.a += (on('tr') - on('tl')) * 2.6 * dt;
  me.ctl = { f: on('f') - on('b') - stick.dy, r: on('r') - on('l') + stick.dx, fire: firing };
}

// ---------- 화면 표시 ----------
let toastT = 0, slots = [];
function toast(s, ms = 2200) { $('toast').textContent = s; $('toast').classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => $('toast').classList.remove('show'), ms); }
function gunBar() { slots = mine().map((i) => { const b = document.createElement('button'); b.innerHTML = `<i>${GUNS[i].icon}</i><b></b>`; b.title = `${GUNS[i].name}: ${GUNS[i].desc}`; b.onclick = () => { pick(i); b.blur(); }; return [i, b]; }); $('guns').replaceChildren(...slots.map((s) => s[1])); }
const put = (k, v, fn) => { if (last[k] !== v) { last[k] = v; fn(v); } }; // 바뀐 것만 고친다
const who = (p) => (p === me && mode !== 'menu' ? '나' : `${CHARS[p.char].emoji} ${p.name}`);
function minimap(now) {
  const g = $('mini').getContext('2d'), k = 390 / N, m = game.m; g.fillStyle = '#251a4a'; g.fillRect(0, 0, 390, 390); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '21px sans-serif';
  if (!game.sudden) { g.fillStyle = '#2fbf6b'; for (const c of m.safe) g.fillRect((mid(c).x - 0.5) * k, (mid(c).z - 0.5) * k, k, k); }
  m.traps.forEach((q, i) => { g.fillStyle = TRAPS[i].per && game.trapState(i) === 3 ? '#d32f2f' : '#5b2148'; g.fillRect((q.x - 0.5) * k, (q.z - 0.5) * k, k, k); g.fillStyle = '#fff'; g.fillText(TRAPS[i].icon, q.x * k, q.z * k + 1); });
  g.strokeStyle = '#cdeeff'; g.lineWidth = 3; g.beginPath(); for (let c = 0; c < N * N; c++) for (let s = 0; s < 4; s++) if (m.wall(c, s)) { const { x, z } = mid(c), a = DZ[s] / 2, b = DX[s] / 2, X = x + DX[s] / 2, Z = z + DZ[s] / 2; g.moveTo((X - a) * k, (Z - b) * k); g.lineTo((X + a) * k, (Z + b) * k); } g.stroke();
  g.font = '34px sans-serif'; for (const p of game.players) if (p !== me && !p.dead && now < (p.loud || 0)) g.fillText(CHARS[p.char].emoji, p.x * k, p.z * k); // 쏜 사람은 잠깐 지도에 보인다
  if (!me.dead) { g.save(); g.translate(me.x * k, me.z * k); g.rotate(me.a); g.fillStyle = '#ffe14d'; g.strokeStyle = '#251a4a'; g.lineWidth = 4; g.beginPath(); g.moveTo(18, 0); g.lineTo(-12, 12); g.lineTo(-12, -12); g.closePath(); g.stroke(); g.fill(); g.restore(); }
}
function hud(now) {
  put('round', `${game.round}라운드`, (v) => { $('round').textContent = v; }); put('time', game.sudden ? '안전지대 닫힘!' : `${Math.ceil(LONG - game.t)}초`, (v) => { $('time').textContent = v; });
  put('rank', game.ranking().map((p) => `<span class="${p === me ? 'me' : ''} ${p.dead ? 'out' : ''}">${p.dead ? '💫' : CHARS[p.char].emoji} ${p === me ? '나' : p.name} ${'⭐'.repeat(game.score[p.id]) || '0'}</span>`).join(''), (v) => { $('ranks').innerHTML = v; });
  const hp = Math.ceil(me.hp), G = GUNS[me.gun], mag = game.mag(me, me.gun), n = me.ammo[me.gun];
  put('hp', hp, () => { $('hp').children[0].style.transform = `scaleX(${hp / HP})`; $('hp').children[1].textContent = `❤️ ${hp}`; $('hp').setAttribute('aria-label', `체력 ${hp}`); $('hp').classList.toggle('low', hp <= 35); });
  put('ammo', me.load > 0 ? 'L' + Math.round(20 * (1 - me.load / G.rel)) : n + '/' + mag, () => { const l = me.load > 0; $('ammo').classList.toggle('load', l); $('ammo').children[0].style.transform = `scaleX(${l ? 1 - me.load / G.rel : n / mag})`; $('ammo').children[1].textContent = l ? '장전 중' : `${G.icon} ${won(n)} / ${won(mag)}`; });
  put('guns', me.gun + ':' + me.ammo.join(), () => { for (const [i, b] of slots) { b.setAttribute('aria-pressed', i === me.gun); if (i === me.gun) $('guns').scrollLeft = b.offsetLeft - ($('guns').clientWidth - b.offsetWidth) / 2; b.classList.toggle('none', !me.ammo[i]); b.children[1].textContent = me.ammo[i] > 999 ? '999+' : me.ammo[i]; b.setAttribute('aria-label', `${GUNS[i].name} ${me.ammo[i]}발`); } });
  put('gun', G.icon, (v) => { $('gun').textContent = v; }); $('gun').classList.toggle('load', me.load > 0); $('gun').hidden = $('aim').hidden = me.dead; $('aim').classList.toggle('hit', now < (last.hitAt || 0));
  if (now > (last.map || 0)) { last.map = now + 90; minimap(now); }
  $('keys').style.opacity = game.round > 1 || game.t > 12 ? 0 : 1; $('ink').style.opacity = me.ink > 0 && !me.dead ? 1 : 0;
  put('veil', me.dead ? '' : now < (last.red || 0) ? 'hurt' : me.freeze > 0 ? 'ice' : me.fog > 0 ? 'fog' : me.sleep > 0 ? 'sleep' : me.bubble > 0 ? 'bubble' : me.burn > 0 ? 'fire' : me.safe && game.mode === 'run' ? 'safe' : '', (v) => { $('veil').className = v; });
  const run = game.mode === 'run', at = game.m.safe.includes(game.m.cell(me.x, me.z)) && !game.sudden, eyes = watch();
  const cue = !run ? '' : me.dead ? `${eyes === me ? '' : who(eyes) + '의 눈으로 보는 중'}` : me.safe ? `🛡️ 안전지대 ${Math.ceil(me.rest)}초` : at ? '안전지대가 쉬는 중! 밖으로 나가요' : me.freeze > 0 ? '꽁꽁!' : me.stun > 0 ? '찌릿찌릿!' : me.root > 0 ? '발이 묶였어요!' : me.bubble > 0 ? '비눗방울에 갇혀 못 쏴요!' : me.flip > 0 ? '왼쪽 오른쪽이 거꾸로!' : ''; put('cue', cue, (v) => { $('cue').textContent = v; }); $('cue').classList.toggle('safe', me.safe);
  const w = Math.ceil(game.wait); if (game.mode === 'count') { put('count', w, () => { if (w > 0) sfx.tick(); }); put('big', w > 0 ? w : '', (v) => { $('big').textContent = v; }); } else if (run) put('big', game.t < 0.9 ? '대결 시작!' : '', (v) => { $('big').textContent = v; });
}
const burst = (x, z, c, n, v = 2, y = 0.5) => { for (let i = 0; i < n; i++) { const a = Math.random() * 7, s = v * (0.3 + Math.random()); balls.push({ x, y, z, vx: Math.cos(a) * s, vy: Math.random() * v, vz: Math.sin(a) * s, r: 0.02 + Math.random() * 0.03, c, life: 0.35 + Math.random() * 0.25 }); } };
function onEvent(e) {
  const now = performance.now(), play = mode === 'play', p = e.id && game.get(e.id), at = e.x != null ? e : p, near = !at || Math.hypot(at.x - me.x, at.z - me.z) < 6, snd = (k) => { if (play && near) sfx[k](); }, isMe = play && p === me;
  switch (e.type) {
    case 'go': if (play) sfx.go(); break;
    case 'round': last.big = null; break;
    case 'shoot': { if (p) p.loud = now + 1500; const G = GUNS[e.g]; snd(G.near || G.n > 2 || G.blast ? 'bang' : !G.v ? 'beam' : G.id === 'water' ? 'splash' : 'pew'); if (isMe) $('gun').animate([{ transform: 'translate(12%, 10%) rotate(12deg)' }, { transform: 'none' }], 130); break; }
    case 'beam': e.path.forEach(([x, z], i) => { if (i || p !== me) balls.push({ x, y: 0.5, z, r: 0.035, c: GUNS[e.g].c, life: 0.16 }); }); break;
    case 'bounce': snd('plink'); break; case 'plink': burst(e.x, e.z, e.c, 3, 1); snd('plink'); break;
    case 'boom': burst(e.x, e.z, e.c, 14, 4); burst(e.x, e.z, 0xffffff, 6, 3); snd('boom'); break;
    case 'smack': burst(e.x, e.z, GUNS[e.g].c, 6, 2); break;
    case 'hurt': if (isMe && !e.soft) { last.red = now + 130; sfx.hurt(); } if (play && e.by === me.id && !isMe) { last.hitAt = now + 120; if (!e.soft) sfx.hit(); } break;
    case 'landed': if (play && e.by === me.id) { last.hitAt = now + 120; sfx.hit(); } break;
    case 'trap': { const o = TRAPS[e.i]; if (p && o.again >= 0.4) burst(p.x, p.z, o.c, 8, 2, 0.2); if (isMe && last['trap' + e.i] !== game.round) { last['trap' + e.i] = game.round; toast(`${o.icon} ${o.name}! ${o.tip}`); } if (isMe && o.again >= 0.4) sfx.trap(); break; }
    case 'reload': if (isMe) sfx.reload(); break;
    case 'ko': {
      if (p) burst(p.x, p.z, 0xffffff, 16, 3); if (!play || !p) break; const b = e.by && game.get(e.by);
      if (b === me && p !== me) { wallet.earn(KO_MONEY); earned += KO_MONEY; globalThis.HOST?.award('ko'); sfx.ko(); toast(`${who(p)} 쓰러뜨렸다! 💰 +${KO_MONEY}`); } else { if (p === me) sfx.lose(); toast(b ? `${who(b)} → ${who(p)}` : `${who(p)}: ${e.why === 'time' ? '시간이 너무 지났어요' : (TRAPS.find((o) => o.id === e.why)?.name ?? '함정') + '에 당했어요'}`); }
      break;
    }
    case 'end': if (play && game.mode === 'rest') { const w = game.get(e.w); $('big').textContent = last.big = w ? `${w === me ? '내가' : who(w)} 이겼다!` : '비겼다!'; if (w === me) sfx.gift(); } break;
    case 'over': if (play) finish(); break;
  }
}
function finish() {
  if (room && game.out.length) network(performance.now()); // 마지막 라운드의 끝을 알리고 나서
  mode = 'end'; free(); held.clear(); firing = false; clean(); const r = game.ranking(), rivals = r.filter((p) => p !== me), alone = rivals.every((p) => p.left), win = game.score[me.id] >= WIN;
  if (win) { wallet.earn(WIN_MONEY); earned += WIN_MONEY; globalThis.HOST?.award('rivals'); sfx.done(); } else sfx.lose();
  const waiting = role === 'guest' && !game.get(hostId)?.left; $('endTitle').textContent = win ? '승리!' : alone ? '친구가 나갔어요' : '아쉬워요!';
  $('result').innerHTML = r.map((p, i) => `${['🥇', '🥈', '🥉', '4️⃣'][i]} ${CHARS[p.char].emoji} ${p === me ? '나' : p.name} ${game.score[p.id]}승`).join('<br>') + `<br><br>이번 판에 번 돈 💰 ${won(earned)}` + (waiting ? '<br>방장이 다음 판을 고르고 있어요' : '');
  $('again').hidden = role === 'guest' || (role === 'host' && alone); setTimeout(() => { if (mode === 'end') show('end'); }, 900);
}

// 쓰러지면 남은 사람의 눈으로 본다
const watch = () => (me.dead ? game.players.find((p) => !p.dead) || me : me);
let prev = performance.now(), acc = 0, T = 0;
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(0.1, (now - prev) / 1000); prev = now; acc += dt; T += dt;
  if (mode === 'play') steer(dt);
  while (acc >= DT) { acc -= DT; for (const b of bots) b.think(game, DT); game.step(); const ev = game.events; game.events = []; ev.forEach(onEvent); }
  if (mode === 'menu' && game.mode === 'over') demo();
  if (room && mode === 'play') network(now); else if (!room) game.out.length = 0;
  for (const b of balls) { b.life -= dt; if (b.vx != null) { b.vy -= 7 * dt; b.x += b.vx * dt; b.y = Math.max(0.03, b.y + b.vy * dt); b.z += b.vz * dt; } } balls = balls.filter((b) => b.life > 0);
  const key = game.tiles().join(); if (key !== cells) { cells = key; view.setCells(game.m); }
  const eye = watch(); view.balls = [...game.shots.map((s) => ({ x: s.x, y: 0.5, z: s.z, r: s.r * Math.min(1, 0.15 + Math.hypot(s.x - eye.x, s.z - eye.z) * 0.8), c: GUNS[s.g].c })), ...balls]; // 눈앞에서는 작게 그려 앞을 가리지 않게
  view.draw([eye, ...game.players.filter((p) => p !== eye && !p.dead)].map((p) => ({ x: p.x, z: p.z, a: p.a, p: p === me ? p.p : 0, char: p.char, walk: p.walk, held: GUNS[p.gun].c })), dt, T, 0);
  if (mode === 'play') hud(now);
}
await document.fonts.load('58px Jua', '출구0123456789').catch(() => {});
try { view = new View(C); view.icons(['🛡️', ...TRAPS.map((t) => t.icon)]); menu(); const invited = new URLSearchParams(location.search).get('room'); if (invited) $('code').value = invited.toUpperCase().slice(0, 5); requestAnimationFrame(frame); } catch (e) { console.error(e); $('err').textContent = '이 기기에서는 화면을 그릴 수 없어요. 다른 브라우저로 열어 주세요.'; }
