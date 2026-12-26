import { Lake, FISH, DT } from './fishing.js';
import { View } from './view.js';
import { ITEMS, FOOD } from '../sea/sea.js';
import { CHARS } from '../view.js';
import { sfx, unlock, setMuted, muted } from '../sound.js';
import { Wallet, won } from '../economy.js';
import { savedLook } from '../look.js';
import { initDress } from '../dress.js';

const $ = (id) => document.getElementById(id), IDS = Object.keys(CHARS), wallet = new Wallet(localStorage), touch = matchMedia('(pointer: coarse)').matches;
let myChar = CHARS[localStorage.getItem('ppung.char')] ? localStorage.getItem('ppung.char') : 'bear', view, lake = new Lake(), playing = false, caught = 0, last = {};

// ---------- 메뉴 ----------
for (const id of IDS) { const b = document.createElement('button'); b.innerHTML = `${CHARS[id].emoji}<small>${CHARS[id].name}</small>`; b.onclick = () => { myChar = id; localStorage.setItem('ppung.char', id); picks(); }; $('chars').append(b); }
const slots = ITEMS.slice(1, FOOD + 1).map((t) => { const s = document.createElement('span'); s.setAttribute('role', 'listitem'); s.innerHTML = `<i>${t.icon}</i><b></b>`; s.title = `${t.name}: ${t.desc}`; $('bag').append(s); return s; });
$('itemList').innerHTML = ITEMS.slice(1, FOOD + 1).map((t) => `<li>${t.icon} ${t.name}<small>${t.desc}</small></li>`).join('');
function picks() { [...$('chars').children].forEach((b, i) => b.setAttribute('aria-pressed', IDS[i] === myChar)); $('mute').textContent = muted ? '소리 켜기' : '소리 끄기'; view.setMan(myChar, savedLook()); }
function drawBag() { const b = wallet.bag(); slots.forEach((s, i) => { const n = b[i + 1]; s.children[1].textContent = n || ''; s.classList.toggle('none', !n); s.setAttribute('aria-label', `${ITEMS[i + 1].name} ${n}개`); }); $('count').textContent = `🐟 ${caught}마리`; }
// 생선 가게: 잡은 생선을 돈으로
function drawMarket() {
  const has = wallet.fish(), sum = has.reduce((s, n, i) => s + n * FISH[i].price, 0); $('money').textContent = `💰 ${won(wallet.read().coins)}`; $('sellAll').hidden = !sum; $('total').textContent = `+💰${won(sum)}`;
  $('fishList').innerHTML = FISH.map((F, i) => (has[i] ? `<div class="item"><i style="background:#${F.body.toString(16).padStart(6, '0')}"></i><div><b>${F.name} ${has[i]}마리</b><small>한 마리 💰${won(F.price)}</small></div><button data-i="${i}" aria-label="${F.name} 1마리 팔기">1마리 팔기</button></div>` : '')).join('') || '<p>아직 팔 생선이 없어요. 낚시해서 잡아 오세요!</p>';
}
function sell(kinds, most) { unlock(); const got = kinds.reduce((s, i) => s + wallet.sellFish(i, FISH[i].price, most), 0); if (got) { sfx.coin(); toast(`+💰${won(got)}`, 1200); } drawMarket(); }
$('fishList').onclick = (e) => { const i = e.target.dataset.i; if (i) { sell([+i], 1); $('fishList').querySelector(`[data-i="${i}"]`)?.focus(); } };
$('sellAll').onclick = () => sell(FISH.map((_, i) => i));
$('mute').onclick = () => { setMuted(!muted); picks(); };
initDress(() => myChar, () => picks());
$('start').onclick = () => { unlock(); lake = new Lake(); caught = 0; last = {}; held.clear(); playing = true; $('menu').hidden = true; $('hud').hidden = false; drawBag(); };
$('quit').onclick = () => { playing = false; lake.me.fish = null; lake.me.ctl = { x: 0, z: 0 }; if (document.pointerLockElement) document.exitPointerLock(); $('menu').hidden = false; $('hud').hidden = true; drawMarket(); };

// ---------- 조작 ----------
const KEYS = { KeyW: 'f', ArrowUp: 'f', KeyS: 'b', ArrowDown: 'b', KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r' }, held = new Set(), stick = { id: -1, dx: 0, dy: 0 }, C = $('c'); let drag = -1, dx0 = 0, dy0 = 0;
const look = (x, y, k) => { lake.me.a += x * k; lake.me.p = Math.max(-0.7, Math.min(0.5, lake.me.p - y * k)); };
function rod() { if (playing && lake.rod() === 'far') { sfx.bounce(); toast('🌊 물을 보고 던져요!'); } }
addEventListener('keydown', (e) => { if (!playing) return; if (KEYS[e.code]) { e.preventDefault(); held.add(e.code); } if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) rod(); } });
addEventListener('keyup', (e) => held.delete(e.code)); addEventListener('blur', () => held.clear()); addEventListener('contextmenu', (e) => { if (playing) e.preventDefault(); });
C.onpointerdown = (e) => {
  if (!playing) return;
  if (e.pointerType === 'mouse') { if (document.pointerLockElement !== C) C.requestPointerLock?.()?.catch?.(() => {}); if (e.button === 0) rod(); }
  else if (lake.me.fish?.st === 'fight') { rod(); return; } // 때릴 때는 화면 아무 데나
  else if (e.clientX < innerWidth * 0.45 && stick.id < 0) { Object.assign(stick, { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 }); C.setPointerCapture(e.pointerId); $('stick').hidden = false; $('stick').style.left = e.clientX + 'px'; $('stick').style.top = e.clientY + 'px'; $('stick').firstElementChild.style.transform = ''; return; }
  if (drag < 0) { drag = e.pointerId; dx0 = e.clientX; dy0 = e.clientY; try { C.setPointerCapture(e.pointerId); } catch { /* 마우스가 이미 잡힌 때 */ } }
};
C.onpointermove = (e) => {
  if (!playing) return; if (document.pointerLockElement === C) return look(e.movementX, e.movementY, 0.0024);
  if (e.pointerId === stick.id) { const x = e.clientX - stick.x, y = e.clientY - stick.y, k = Math.min(1, 50 / (Math.hypot(x, y) || 1)); stick.dx = (x * k) / 50; stick.dy = (y * k) / 50; $('stick').firstElementChild.style.transform = `translate(${x * k}px, ${y * k}px)`; } else if (e.pointerId === drag) { look(e.clientX - dx0, e.clientY - dy0, 0.0055); dx0 = e.clientX; dy0 = e.clientY; }
};
C.onpointerup = C.onpointercancel = (e) => { if (e.pointerId === stick.id) { stick.id = -1; stick.dx = stick.dy = 0; $('stick').hidden = true; } if (e.pointerId === drag) drag = -1; };
$('rodBtn').onpointerdown = (e) => { e.preventDefault(); rod(); };
function steer() { const me = lake.me, on = (k) => [...held].some((c) => KEYS[c] === k), f = on('f') - on('b') - stick.dy, r = on('r') - on('l') + stick.dx; me.ctl = { x: f * Math.cos(me.a) - r * Math.sin(me.a), z: f * Math.sin(me.a) + r * Math.cos(me.a) }; }

// ---------- 화면 표시 ----------
let toastT = 0;
function toast(s, ms = 2200) { $('toast').textContent = s; $('toast').classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => $('toast').classList.remove('show'), ms); }
function onEvent(e) {
  switch (e.type) {
    case 'cast': sfx.throw(); view.burst(e.x, 0.2, e.z, 0xffffff, 5, 3); break;
    case 'bite': sfx.bite(); break;
    case 'leap': sfx.leap(); view.burst(e.x, 0.5, e.z, 0xffffff, 30, 10); break;
    case 'punch': sfx.punch(); view.shake = 0.12; break;
    case 'escape': sfx.fall(); toast('앗! 생선이 도망갔어요'); break;
    case 'catch': for (const i of e.got) wallet.addBag(i, 1); wallet.addBag(FOOD, e.food); wallet.addFish(e.kind, 1); caught++; globalThis.HOST?.award('fish', e.kind); sfx.potato(); drawBag(); toast(`${FISH[e.kind].name} 잡았다! ${e.got.map((i) => ITEMS[i].icon + ITEMS[i].name).join(', ')} + 🍢×${e.food} · 팔면 💰${won(FISH[e.kind].price)}`, 3200); break;
  }
}
function hud() {
  const f = lake.me.fish, fight = f?.st === 'fight'; $('fight').hidden = !fight; $('aim').hidden = fight; $('keys').style.opacity = lake.t > 15 ? 0 : 1;
  if (fight) { const F = FISH[f.kind]; $('fName').textContent = F.name; $('fTime').style.transform = `scaleX(${Math.max(0, f.t / F.time)})`; $('fHp').style.transform = `scaleX(${f.hp / F.hp})`; }
  const cue = fight ? '생선을 때리세요 ✊' : f?.st === 'bite' ? '물었다! 당겨요!' : f ? '기다려요…' : touch ? '🎣 버튼으로 낚시' : '🎣 왼쪽 클릭으로 낚시'; if (cue !== last.cue) $('cue').textContent = last.cue = cue;
}
let prev = performance.now(), acc = 0;
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(0.1, (now - prev) / 1000); prev = now; acc += dt;
  while (acc >= DT) { acc -= DT; if (playing) steer(); lake.step(); const ev = lake.events; lake.events = []; if (playing) ev.forEach(onEvent); }
  view.draw(lake, dt); if (playing) hud();
}
await document.fonts.load('56px Jua', '낚시터').catch(() => {});
view = new View(C); picks(); drawMarket(); requestAnimationFrame(frame);
