// 상점 화면: 환전, 환생, 튜브, 물약, 무기, 알바
import { TUBES, ALBA, POTION, albaCost, albaRate, won, GEMS, REBIRTH, cut, saleOf } from './economy.js';
import { ARMS } from './sea/arms.js';
import { sfx } from './sound.js';

const $ = (id) => document.getElementById(id);

export function initShop(wallet, onTube, farm) {
  const row = (icon, name, desc, label, price, act) => {
    const el = document.createElement('div'); el.className = 'item';
    el.innerHTML = `<span class="ic">${icon}</span><div><b>${name}</b><small>${desc}</small></div>`;
    const b = document.createElement('button'); b.textContent = label; b.dataset.price = price; b.setAttribute('aria-label', `${name} ${label}`);
    b.onclick = () => {
      if (act()) { sfx.coin(); $('shopMsg').textContent = ''; } else { sfx.bounce(); $('shopMsg').textContent = '돈이 모자라요!'; }
      render();
    };
    el.append(b); return el;
  };
  // 환전소와 환생. 한 번 만들어 두고 숫자만 바꾼다
  const act = (fn, no) => () => { if (fn()) { sfx.coin(); $('shopMsg').textContent = ''; } else { sfx.bounce(); $('shopMsg').textContent = no; } render(); };
  const button = (text, label, fn, no) => { const b = document.createElement('button'); b.textContent = text; b.setAttribute('aria-label', label); b.onclick = act(fn, no); return b; };
  const gems = GEMS.map((g, i) => {
    const el = document.createElement('div'), no = `${g.from}${g.from === '금 주괴' || g.from === '다이아몬드' ? '가' : '이'} 모자라요!`; el.className = 'item gem';
    el.innerHTML = `<span class="ic"><i class="gold ${g.id}"></i></span><div><b>${g.name} <em></em></b><small>${g.from} ${g.need}${i ? '개' : ''} → 1개</small></div>`;
    el.append(button('1개', `${g.name} 1개로 바꾸기`, () => wallet.exchange(i, 1), no), button('모두', `${g.name} 모두 바꾸기`, () => wallet.exchange(i), no)); return el;
  });
  $('gems').append(...gems); $('allUp').onclick = act(() => wallet.exchangeAll(), '바꿀 만큼 없어요!'); $('allDown').onclick = act(() => wallet.cashOut(), '돈으로 되돌릴 것이 없어요!');
  const reborn = document.createElement('div'); reborn.className = 'item gem'; reborn.innerHTML = '<span class="ic">🌟</span><div><b>환생 <em></em></b><small></small></div>';
  reborn.append(button('환생하기', '환생하기', () => { const ok = wallet.reborn(); if (ok) sfx.done(); return ok; }, '다이아몬드 블록이 모자라요!')); $('reborn').append(reborn);
  function vault(d) {
    gems.forEach((el, i) => { el.querySelector('em').textContent = `${won(d.gems[i])}개`; for (const b of el.querySelectorAll('button')) b.classList.toggle('poor', (i ? d.gems[i - 1] : d.coins) < GEMS[i].need); });
    reborn.querySelector('em').textContent = `${d.rebirth}번`; reborn.querySelector('small').textContent = `다이아몬드 블록 ${won(d.gems[4])} / ${won(REBIRTH)}개`; reborn.querySelector('button').classList.toggle('poor', d.gems[4] < REBIRTH);
    $('sale').textContent = d.rebirth ? `지금 상점이 ${saleOf(d.rebirth)}% 싸요` : '할 때마다 상점이 20%씩 싸져요';
  }
  function render() {
    const d = wallet.read(), sale = (v) => cut(v, d.rebirth), focus = document.activeElement?.getAttribute('aria-label')?.split(' 💰')[0];
    $('tubes').replaceChildren(...TUBES.map((t) => {
      const own = d.owned.includes(t.id), on = d.tube === t.id;
      const el = row(t.icon, t.name, t.desc, on ? '타는 중' : own ? '타기' : `💰 ${won(sale(t.price))}`, own ? 0 : sale(t.price), () => { const ok = wallet.pickTube(t.id); if (ok) onTube(); return ok; });
      el.classList.toggle('on', on); return el;
    }));
    $('potions').replaceChildren(row('🧪', `하트 물약 <em>${d.potions}개</em>`, '게임 중에 마시면 하트가 한 칸 늘어요', `💰 ${won(sale(POTION))}`, sale(POTION), () => wallet.buyPotion()));
    $('arms').replaceChildren(...ARMS.map((a) => {
      const own = d.arms[a.id] || 0;
      return row(a.icon, `${a.name} <em>${own ? `${won(own * a.n)}개` : ''}</em>`, `${a.desc} · 살 때마다 +${a.n}개`, `💰 ${won(sale(a.price))}`, sale(a.price), () => wallet.buyArm(a));
    }));
    $('alba').replaceChildren(...ALBA.map((a, i) => { const c = sale(albaCost(i, d.alba[i])); return row(a.icon, `${a.name} <em>Lv.${d.alba[i]}</em>`, a.desc, `💰 ${won(c)}`, c, () => wallet.buyAlba(i)); }));
    if (focus) for (const b of document.querySelectorAll('#shop .item button')) if (b.getAttribute('aria-label').startsWith(focus)) { b.focus(); break; }
    money();
  }
  function money() {
    const d = wallet.read(), r = albaRate(d.alba);
    farm.set(d.alba); document.body.classList.toggle('hired', d.alba[0] > 0);
    for (const e of document.querySelectorAll('.coins')) e.textContent = `💰 ${won(d.coins)}`;
    vault(d);
    $('rate').textContent = r ? `1초에 💰 ${r < 100 ? +r.toFixed(1) : won(r)}` : '먼저 알바생을 뽑으세요';
    for (const b of document.querySelectorAll('#shop .item:not(.gem) button')) b.classList.toggle('poor', +b.dataset.price > d.coins);
  }
  $('openShop').onclick = () => { $('menu').hidden = true; $('shop').hidden = false; $('shopMsg').textContent = ''; $('workShop').append($('farm')); render(); };
  // #shop은 바다 싸움터에서 온 것. 닫으면 그리로 돌아간다
  $('closeShop').onclick = () => { if (location.hash === '#shop') return location.assign('sea/'); $('shop').hidden = true; $('menu').hidden = false; $('work').append($('farm')); };
  setInterval(() => { wallet.tick(); money(); }, 1000);
  wallet.tick(); money();
  return money;
}
