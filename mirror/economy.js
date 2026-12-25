import { Wallet as Purse, cut, num } from '../economy.js';
import { GUNS } from './rivals/guns.js';
export { won, cut } from '../economy.js';
// 돈, 아이템, 알바. 화면과 무관해서 node로도 돌릴 수 있다. 저장은 이 브라우저에만 된다.
// max = 한 판에 쓸 수 있는 횟수 (망치로 미로를 다 뚫어 버리지 못하게)
export const ITEMS = [
  { id: 'sticker', icon: '🔢', name: '번호 스티커', desc: '앞 거울에 번호를 붙여요. 숫자가 뒤집혀 보이면 거울 속!', price: 60, pack: 3, max: 30, free: 5 },
  { id: 'compass', icon: '🧭', name: '길잡이 화살표', desc: '갈림길에서 맞는 길을 한 번 알려줘요', price: 150, pack: 1, max: 3, free: 1 },
  { id: 'hammer', icon: '🔨', name: '유리 망치', desc: '앞의 거울 벽을 한 번 부숴요', price: 300, pack: 1, max: 2, free: 1 },
  { id: 'glasses', icon: '🥽', name: '거울 안경', desc: '10초 동안 거울이 파랗게 보여요', price: 250, pack: 1, max: 2, free: 0 },
  { id: 'map', icon: '🗺️', name: '잠깐 지도', desc: '6초 동안 미로 지도를 보여줘요', price: 400, pack: 1, max: 1, free: 0 },
];
// 알바 업그레이드 4가지. 단계 제한이 없고, 살 때마다 값이 rate배가 된다.
export const ALBA = [
  { icon: '🧽', name: '알바생 늘리기', desc: '거울 닦는 알바생 +1명', price: 300, rate: 1.6 },
  { icon: '💵', name: '시급 올리기', desc: '한 명이 버는 돈 +1', price: 200, rate: 1.5 },
  { icon: '⚡', name: '빠른 손', desc: '일하는 속도 +20%', price: 400, rate: 1.55 },
  { icon: '😊', name: '손님 팁', desc: '손님이 주는 팁 +25%', price: 500, rate: 1.55 },
];
const AWAY = 3600; // 게임을 꺼 둔 동안은 최대 1시간어치만
export const COIN_MONEY = 10, WIN_BONUS = 300;
export const albaCost = (i, level) => Math.round(ALBA[i].price * ALBA[i].rate ** level);
export const albaRate = ([men, wage, speed, tip]) => men * (1 + wage) * (1 + 0.2 * speed) * (1 + 0.25 * tip); // 1초에 버는 돈

const KEY = 'mirror.save';
// 돈은 뿡뿡 튜브와 한 지갑(purse)을 쓰고, 아이템과 거울 닦기 알바만 여기에 저장한다
export class Wallet {
  constructor(storage, now = () => Date.now()) { this.storage = storage; this.now = now; this.purse = new Purse(storage, now); }
  // 다른 탭에서 바뀌었을 수 있으니 늘 새로 읽는다. 지갑을 합치기 전에 모은 돈(d.coins)도 함께 센다
  read() {
    let d = {}, guns = {}; const purse = this.purse.read();
    try { d = JSON.parse(this.storage.getItem(KEY)) || {}; } catch { /* 깨진 저장은 새로 시작 */ }
    try { guns = JSON.parse(this.storage.getItem('mirror.guns')) || {}; } catch { /* 위와 같음 */ } // 라이벌 무기를 산 횟수. 옛 버전 탭이 mirror.save를 덮어써도 남게 따로 둔다
    return {
      guns: Object.fromEntries(GUNS.filter((g) => g.price && num(guns[g.id]) >= 1).map((g) => [g.id, Math.floor(guns[g.id])])),
      coins: purse.coins + num(d.coins), rebirth: purse.rebirth, last: num(d.last) || this.now(),
      items: ITEMS.map((t, i) => (d.items ? Math.floor(num(d.items[i])) : t.free)),
      alba: ALBA.map((_, i) => Math.floor(num(d.alba?.[i]))),
    };
  }
  // 알바가 번 돈을 먼저 더하고 나서 바꾼다. fn이 false를 돌려주면 산 것이 없다는 뜻.
  change(fn) {
    const before = this.purse.read().coins, d = this.read(), t = this.now(); let ok;
    this.purse.change((p) => {
      d.coins += p.coins - before + albaRate(d.alba) * Math.min(AWAY, Math.max(0, (t - d.last) / 1000)); d.last = t; // p.coins - before: 방금 뿡뿡 튜브 알바가 번 돈
      ok = fn(d) !== false; p.coins = d.coins;
      this.storage.setItem('mirror.guns', JSON.stringify(d.guns)); this.storage.setItem(KEY, JSON.stringify({ last: d.last, items: d.items, alba: d.alba }));
    });
    return ok;
  }
  tick() { this.change(() => {}); }
  earn(n) { this.change((d) => { d.coins += n; }); }
  pay(base, fn) { return this.change((d) => { const price = cut(base, d.rebirth); if (d.coins < price) return false; d.coins -= price; fn(d); }); }
  buyItem(i) { return this.pay(ITEMS[i].price, (d) => { d.items[i] += ITEMS[i].pack; }); }
  buyGun(g) { return this.pay(g.price, (d) => { d.guns[g.id] = (d.guns[g.id] || 0) + 1; }); }
  giveItem(i) { this.change((d) => { d.items[i]++; }); }
  useItem(i) { return this.change((d) => { if (!d.items[i]) return false; d.items[i]--; }); }
  buyAlba(i) { return this.pay(albaCost(i, this.read().alba[i]), (d) => { d.alba[i]++; }); }
}
