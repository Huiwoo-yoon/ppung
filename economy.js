// 돈, 상점 물건, 알바. 화면과 무관해서 node로도 돌릴 수 있다. 저장은 이 브라우저에만 된다.
export const TUBES = [
  { id: 'donut', icon: '🍩', name: '도넛 튜브', price: 0, grip: 0, desc: '많이 미끄러워요', base: 0xe9b36c, top: 0xff7fb6, dots: [0xffffff, 0xffe14d, 0x59d0ff, 0x8be36b] },
  { id: 'melon', icon: '🍉', name: '수박 튜브', price: 2000, grip: 0.7, desc: '조금 덜 미끄러워요', base: 0x2f9e44, top: 0xff5a5f, dots: [0x222222] },
  { id: 'tire', icon: '🛞', name: '타이어 튜브', price: 8000, grip: 1.4, desc: '꽤 덜 미끄러워요', base: 0x23272e, top: 0x4a515c, dots: [0xffd84a] },
  { id: 'octo', icon: '🐙', name: '문어 빨판 튜브', price: 25000, grip: 2.2, desc: '제일 덜 미끄러워요', base: 0x7b3fc4, top: 0xb06be8, dots: [0xffd9ec] },
];
export const tubeOf = (id) => TUBES.find((t) => t.id === id) || TUBES[0];
// 온라인에서는 둘 중 덜 미끄러운 튜브를 함께 탄다
export const betterTube = (a, b) => (tubeOf(a).grip >= tubeOf(b).grip ? tubeOf(a) : tubeOf(b)).id;

export const POTION = 500;
// 알바 업그레이드 4가지. 단계 제한이 없고, 살 때마다 값이 rate배가 된다.
export const ALBA = [
  { icon: '🧑‍🌾', name: '알바생 늘리기', desc: '고구마를 파는 알바생 +1명', price: 270, rate: 1.6 },
  { icon: '💵', name: '시급 올리기', desc: '한 명이 버는 돈 +1', price: 180, rate: 1.5 },
  { icon: '⚡', name: '빠른 손', desc: '일하는 속도 +20%', price: 360, rate: 1.55 },
  { icon: '😊', name: '손님 팁', desc: '손님이 주는 팁 +25%', price: 450, rate: 1.55 },
];
const AWAY = 3600; // 게임을 꺼 둔 동안은 최대 1시간어치만

export const stageReward = (n) => 100 * n; // n번째 스테이지
export const FINISH_REWARD = 1000, COIN = 10;
export const albaCost = (i, level) => Math.round(ALBA[i].price * ALBA[i].rate ** level);
export const albaRate = ([men, wage, speed, tip]) => men * (1 + wage) * (1 + 0.2 * speed) * (1 + 0.25 * tip); // 1초에 버는 돈

const num = (v) => (Number.isFinite(v) && v > 0 ? v : 0);
export class Wallet {
  constructor(storage, now = () => Date.now()) { this.storage = storage; this.now = now; }
  // 다른 탭에서 바뀌었을 수 있으니 늘 새로 읽는다
  read() {
    let d = {};
    try { d = JSON.parse(this.storage.getItem('ppung.save')) || {}; } catch { /* 깨진 저장은 새로 시작 */ }
    return {
      coins: num(d.coins), potions: Math.floor(num(d.potions)), last: num(d.last) || this.now(),
      owned: ['donut', ...(Array.isArray(d.owned) ? d.owned : []).filter((id) => id !== 'donut' && tubeOf(id).id === id)],
      tube: tubeOf(d.tube).id, arms: (Array.isArray(d.arms) ? d.arms : []).filter((id) => typeof id === 'string'), alba: ALBA.map((_, i) => Math.floor(num(d.alba?.[i]))),
    };
  }
  // 알바가 번 돈을 먼저 더하고 나서 바꾼다. fn이 false를 돌려주면 산 것이 없다는 뜻.
  change(fn) {
    const d = this.read(), t = this.now();
    d.coins += albaRate(d.alba) * Math.min(AWAY, Math.max(0, (t - d.last) / 1000)); d.last = t;
    const ok = fn(d) !== false;
    this.storage.setItem('ppung.save', JSON.stringify(d));
    return ok;
  }
  tick() { this.change(() => {}); }
  earn(n) { this.change((d) => { d.coins += n; }); }
  pay(price, fn) { return this.change((d) => { if (d.coins < price) return false; d.coins -= price; fn(d); }); }
  buyPotion() { return this.pay(POTION, (d) => { d.potions++; }); }
  usePotion() { return this.change((d) => { if (!d.potions) return false; d.potions--; }); }
  buyArm(a) { return !this.read().arms.includes(a.id) && this.pay(a.price, (d) => { d.arms.push(a.id); }); }
  buyAlba(i) { return this.pay(albaCost(i, this.read().alba[i]), (d) => { d.alba[i]++; }); }
  // 이미 가진 튜브면 갈아타고, 아니면 산다
  pickTube(id) {
    if (this.read().owned.includes(id)) return this.change((d) => { d.tube = id; });
    return this.pay(tubeOf(id).price, (d) => { d.owned.push(id); d.tube = id; });
  }
}

const UNITS = ['', '만', '억', '조', '경', '해', '자', '양'];
export function won(v) {
  if (v < 10000) return Math.floor(v).toLocaleString('ko-KR');
  const u = Math.floor(Math.log10(v) / 4 + 1e-9);
  if (u >= UNITS.length) return v.toExponential(2);
  return (Math.floor((v / 10000 ** u) * 100 + 1e-9) / 100).toLocaleString('ko-KR') + UNITS[u];
}
