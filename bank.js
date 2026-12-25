// 환전소와 환생 화면. class="bankBtn" 단추로 열고, 게임마다 같은 것을 쓴다
import { GEMS, REBIRTH, saleOf, won } from './economy.js';

export function initBank(wallet, sfx) {
  const $ = (id) => document.getElementById(id), el = document.createElement('div'); el.id = 'bank'; el.hidden = true;
  el.innerHTML = `<section class="card"><header><h1>환전</h1><span class="cash"></span></header><p class="msg" role="status"></p><div class="gems"></div>
    <div class="swap"><button class="up">끝까지 바꾸기</button><button class="down">모두 돈으로 되돌리기</button></div>
    <h2>환생 <small></small></h2><div class="reborn"></div><button class="go">돌아가기</button></section>`;
  document.body.append(el); const q = (s) => el.querySelector(s); let from = 'menu';
  const act = (fn, no) => () => { const ok = fn(); (ok ? sfx.coin : sfx.no || sfx.bounce)(); q('.msg').textContent = ok ? '' : no; show(); };
  const button = (text, label, fn, no) => { const b = document.createElement('button'); b.textContent = text; b.setAttribute('aria-label', label); b.onclick = act(fn, no); return b; };
  const row = (icon, name, desc) => { const d = document.createElement('div'); d.className = 'item gem'; d.innerHTML = `<span class="ic">${icon}</span><div><b>${name} <em></em></b><small>${desc}</small></div>`; return d; };
  const gems = GEMS.map((g, i) => {
    const d = row(`<i class="gold ${g.id}"></i>`, g.name, `${g.from} ${g.need}${i ? '개' : ''} → 1개`), no = `${g.from}${g.from === '금 주괴' || g.from === '다이아몬드' ? '가' : '이'} 모자라요!`;
    d.append(button('1개', `${g.name} 1개로 바꾸기`, () => wallet.exchange(i, 1), no), button('모두', `${g.name} 모두 바꾸기`, () => wallet.exchange(i), no)); return d;
  });
  q('.gems').append(...gems); q('.up').onclick = act(() => wallet.exchangeAll(), '바꿀 만큼 없어요!'); q('.down').onclick = act(() => wallet.cashOut(), '돈으로 되돌릴 것이 없어요!');
  const again = row('🌟', '환생', ''); again.append(button('환생하기', '환생하기', () => { const ok = wallet.reborn(); if (ok) sfx.done(); return ok; }, '다이아몬드 블록이 모자라요!')); q('.reborn').append(again);
  function show() {
    const d = wallet.read(); q('.cash').textContent = `💰 ${won(d.coins)}`;
    gems.forEach((e, i) => { e.querySelector('em').textContent = `${won(d.gems[i])}개`; for (const b of e.querySelectorAll('button')) b.classList.toggle('poor', (i ? d.gems[i - 1] : d.coins) < GEMS[i].need); });
    again.querySelector('em').textContent = `${d.rebirth}번`; again.querySelector('small').textContent = `다이아몬드 블록 ${won(d.gems[4])} / ${won(REBIRTH)}개 · 돈이 모두 없어져요`; again.querySelector('button').classList.toggle('poor', d.gems[4] < REBIRTH);
    q('h2 small').textContent = d.rebirth ? `지금 상점이 ${saleOf(d.rebirth)}% 싸요` : '할 때마다 상점이 20%씩 싸져요';
  }
  for (const b of document.querySelectorAll('.bankBtn')) b.onclick = () => { from = $('shop') && !$('shop').hidden ? 'shop' : 'menu'; $(from).hidden = true; el.hidden = false; q('.msg').textContent = ''; show(); };
  q('.go').onclick = () => { el.hidden = true; if (from === 'shop') $('openShop').click(); else $('menu').hidden = false; }; // 상점은 값이 바뀌었을 수 있어 다시 연다
  setInterval(() => { if (!el.hidden) show(); }, 1000);
}
