// 상점에서 사는 무기 15가지. 몇 번이든 살 수 있고, 바다 싸움터에서 태어날 때마다 산 횟수 × n개씩 채워진다.
export const ARMS = [
  { id: 'marble', icon: '🎯', name: '새총 구슬', desc: '아주 빨리 날아가요', price: 500, n: 10, dmg: 1, v: 48, g: 5 },
  { id: 'balloon', icon: '💧', name: '물풍선', desc: '멀리 밀어내요', price: 700, n: 5, dmg: 1, v: 30, g: 14, knock: 26 },
  { id: 'banana', icon: '🍌', name: '바나나 껍질', desc: '미끄러워서 못 멈춰요', price: 900, n: 4, dmg: 2, v: 28, g: 14, slip: 4 },
  { id: 'pepper', icon: '🌶️', name: '매운 고추', desc: '배가 꺼져요', price: 1200, n: 4, dmg: 2, v: 30, g: 12, hungry: 6 },
  { id: 'cracker', icon: '🧨', name: '폭죽 묶음', desc: '다섯 발이 한꺼번에', price: 1500, n: 4, dmg: 2, v: 32, g: 8, fan: 5 },
  { id: 'goldang', icon: '🪃', name: '황금 부메랑', desc: '아프고, 던지면 돌아와요', price: 2500, n: 2, dmg: 5, v: 28, g: 0, back: true },
  { id: 'icebomb', icon: '❄️', name: '얼음 폭탄', desc: '둘레를 꽁꽁 얼려요', price: 3000, n: 3, dmg: 2, v: 27, g: 15, blast: 5, freeze: 2 },
  { id: 'magnet', icon: '🧲', name: '자석 로켓', desc: '쫓아가서 끌고 와요', price: 3500, n: 3, dmg: 3, v: 20, g: 0, home: true, pull: true },
  { id: 'tornado', icon: '🌪️', name: '회오리', desc: '하늘로 날려 버려요', price: 4000, n: 3, dmg: 3, v: 25, g: 6, vy: 15, knock: 8 },
  { id: 'bat', icon: '🦇', name: '흡혈 박쥐', desc: '하트를 빼앗아 와요', price: 5000, n: 3, dmg: 3, v: 20, g: 0, home: true, drain: 3 },
  { id: 'hammer', icon: '🔨', name: '뿅망치', desc: '오래 못 움직여요', price: 6000, n: 3, dmg: 4, v: 27, g: 15, stun: 2.2 },
  { id: 'bees', icon: '🐝', name: '벌떼', desc: '쫓아가서 계속 쏘아요', price: 7000, n: 3, dmg: 1, v: 21, g: 0, home: true, pinch: 7 },
  { id: 'trident', icon: '🔱', name: '삼지창', desc: '아픈 창이 세 갈래로', price: 9000, n: 3, dmg: 4, v: 36, g: 7, fan: 3 },
  { id: 'meteor', icon: '☄️', name: '별똥별', desc: '하늘에서 쾅 떨어져요', price: 12000, n: 2, dmg: 8, v: 40, g: 0, sky: true, blast: 7, splash: 5 },
  { id: 'cannon', icon: '💣', name: '왕대포알', desc: '제일 아파요', price: 20000, n: 2, dmg: 10, v: 30, g: 14, blast: 5, splash: 5, knock: 24 },
];
