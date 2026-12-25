// 상점 화면: 아이템, 알바
import { ITEMS, ALBA, albaCost, albaRate, won, cut } from './economy.js';
import { GUNS } from './rivals/guns.js';
import { sfx } from './sound.js';

const $ = (id) => document.getElementById(id);

export function initShop(wallet, farm) {
  const row = (icon, name, extra, desc, price, act) => {
    const el = document.createElement('div'); el.className = 'item'; price = cut(price, wallet.read().rebirth);
    el.innerHTML = `<span class="ic">${icon}</span><div><b>${name} <em>${extra}</em></b><small>${desc}</small></div>`;
    const b = document.createElement('button'); b.textContent = `💰 ${won(price)}`; b.dataset.price = price; b.dataset.name = name; b.setAttribute('aria-label', `${name} 사기, ${won(price)}원`);
    b.onclick = () => {
      if (act()) { sfx.coin(); $('shopMsg').textContent = ''; } else { sfx.no(); $('shopMsg').textContent = '돈이 모자라요!'; }
      render();
    };
    el.append(b); return el;
  };
  function render() {
    const d = wallet.read(), focus = document.activeElement?.dataset?.name;
    $('goods').replaceChildren(...ITEMS.map((t, i) => row(t.icon, t.name + (t.pack > 1 ? ` ×${t.pack}` : ''), `${d.items[i]}개 있음`, `${t.desc} (한 판에 ${t.max}번)`, t.price, () => wallet.buyItem(i))));
    $('guns').replaceChildren(...GUNS.filter((g) => g.price).map((g) => { const n = d.guns[g.id] || 0; return row(g.icon, g.name, n ? `${won(n * g.mag)}발` : '', `${g.desc} · 살 때마다 +${g.mag}발`, g.price, () => wallet.buyGun(g)); }));
    $('alba').replaceChildren(...ALBA.map((a, i) => row(a.icon, a.name, `Lv.${d.alba[i]}`, a.desc, albaCost(i, d.alba[i]), () => wallet.buyAlba(i))));
    if (focus) document.querySelector(`#shop [data-name="${focus}"]`)?.focus();
    money();
  }
  function money() {
    const d = wallet.read(), r = albaRate(d.alba);
    farm.set(d.alba); document.body.classList.toggle('hired', d.alba[0] > 0);
    for (const e of document.querySelectorAll('.coins')) e.textContent = `💰 ${won(d.coins)}`;
    $('rate').textContent = r ? `1초에 💰 ${r < 100 ? +r.toFixed(1) : won(r)}` : '먼저 알바생을 뽑으세요';
    for (const b of document.querySelectorAll('#shop .item button')) b.classList.toggle('poor', +b.dataset.price > d.coins);
  }
  $('openShop').onclick = () => { $('menu').hidden = true; $('shop').hidden = false; $('shopMsg').textContent = ''; $('workShop').append($('farm')); render(); };
  // #shop은 라이벌에서 온 것. 닫으면 그리로 돌아간다
  $('closeShop').onclick = () => { if (location.hash === '#shop') return location.assign('rivals/'); $('shop').hidden = true; $('menu').hidden = false; $('work').append($('farm')); };
  setInterval(() => { wallet.tick(); money(); }, 1000);
  wallet.tick(); money();
  return money;
}
