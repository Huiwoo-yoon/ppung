// 거울 라이벌 무기. 0번은 처음부터 있고, 나머지 20가지는 거울 미로 상점에서만 산다. 살 때마다 총알이 mag발씩 는다.
// dmg 아픈 정도(체력은 100), cool 쏘는 간격(초), rel 장전(초), v 빠르기(없으면 곧장 닿는 빛줄기), b 거울에 튕기는 횟수, c 색
// n 한 번에 나가는 수, fan 퍼지는 각도, r 총알 크기, blast 터지는 넓이, near 주먹이 닿는 거리, ghost 벽 통과, home 쫓아가기
// 맞은 사람에게: slow 느려짐, burn 불, bubble 못 쏨, stun 못 움직임, push 밀기(음수면 끌기)
export const GUNS = [
  { id: 'sponge', icon: '🔫', name: '스펀지 총', desc: '처음부터 있어요', price: 0, dmg: 12, cool: 0.32, mag: 12, rel: 1.2, v: 12, b: 1, c: 0xff5fa2 },
  { id: 'sling', icon: '🎯', name: '새총', desc: '거울에 한 번 튕겨요', price: 3000, dmg: 20, cool: 0.5, mag: 10, rel: 1.3, v: 14, b: 1, c: 0xe5383b },
  { id: 'water', icon: '💦', name: '물총', desc: '쉬지 않고 쏴요', price: 6000, dmg: 5, cool: 0.09, mag: 45, rel: 1.5, v: 11, b: 0, c: 0x4fc3ff },
  { id: 'bow', icon: '🏹', name: '활', desc: '느리지만 아파요', price: 10000, dmg: 38, cool: 0.9, mag: 8, rel: 1.4, v: 20, b: 0, c: 0xc98a4b },
  { id: 'disc', icon: '🥏', name: '원반', desc: '거울에 여섯 번 튕겨요', price: 15000, dmg: 20, cool: 0.5, mag: 8, rel: 1.3, v: 10, b: 6, r: 0.09, c: 0x35e0ff },
  { id: 'popcorn', icon: '🍿', name: '팝콘 총', desc: '여섯 알이 퍼져요', price: 25000, dmg: 8, cool: 0.8, mag: 6, rel: 1.6, v: 13, b: 0, n: 6, fan: 0.07, c: 0xfff2b8 },
  { id: 'snow', icon: '❄️', name: '눈꽃 총', desc: '맞으면 느려져요', price: 40000, dmg: 12, cool: 0.35, mag: 14, rel: 1.4, v: 12, b: 1, slow: 2, c: 0xdff6ff },
  { id: 'laser', icon: '🔦', name: '레이저', desc: '빛이라서 바로 닿고 다섯 번 튕겨요', price: 60000, dmg: 16, cool: 0.4, mag: 12, rel: 1.5, b: 5, c: 0xff3b5c },
  { id: 'cracker', icon: '🧨', name: '폭죽 발사기', desc: '펑 터져요', price: 90000, dmg: 34, cool: 1, mag: 4, rel: 1.8, v: 9, b: 1, r: 0.08, blast: 1.2, c: 0xff5a1f },
  { id: 'punch', icon: '🥊', name: '용수철 주먹', desc: '가까이에서 멀리 날려요', price: 130000, dmg: 45, cool: 0.7, mag: 20, rel: 1, near: 1.5, b: 0, push: 9, c: 0xe5383b },
  { id: 'bubble', icon: '🫧', name: '비눗방울 총', desc: '갇히면 못 쏴요', price: 200000, dmg: 12, cool: 0.6, mag: 8, rel: 1.4, v: 8, b: 2, r: 0.12, bubble: 2, c: 0xbfe9ff },
  { id: 'pepper', icon: '🌶️', name: '고추 총', desc: '몸에 불이 붙어요', price: 300000, dmg: 10, cool: 0.45, mag: 10, rel: 1.4, v: 13, b: 1, burn: 3, c: 0xff2f1f },
  { id: 'bees', icon: '🐝', name: '벌집 총', desc: '벌 두 마리가 쫓아가요', price: 500000, dmg: 14, cool: 0.8, mag: 6, rel: 1.7, v: 6.5, b: 2, n: 2, fan: 0.3, home: 3.5, c: 0xffcf2e },
  { id: 'zap', icon: '⚡', name: '번개 총', desc: '찌릿! 잠깐 못 움직여요', price: 800000, dmg: 24, cool: 0.9, mag: 8, rel: 1.6, b: 2, stun: 0.5, c: 0xfff14d },
  { id: 'mirror', icon: '🪞', name: '거울 총', desc: '거울에 열두 번 튕겨요', price: 1200000, dmg: 32, cool: 0.8, mag: 8, rel: 1.6, b: 12, c: 0xe8f7ff },
  { id: 'guitar', icon: '🎸', name: '기타 소리포', desc: '거울 벽을 뚫고 가요', price: 1800000, dmg: 24, cool: 0.8, mag: 8, rel: 1.6, v: 8, b: 0, r: 0.16, ghost: true, c: 0xd06bff },
  { id: 'magnet', icon: '🧲', name: '자석 총', desc: '내 쪽으로 끌고 와요', price: 2800000, dmg: 26, cool: 0.7, mag: 8, rel: 1.5, v: 14, b: 1, push: -7, c: 0xff4d4d },
  { id: 'scope', icon: '🔭', name: '망원경 총', desc: '한 방이 아주 아파요', price: 4000000, dmg: 80, cool: 1.6, mag: 3, rel: 2.2, b: 1, c: 0xaaffcc },
  { id: 'robot', icon: '🤖', name: '로봇 연발총', desc: '다다다다 쏟아져요', price: 6000000, dmg: 8, cool: 0.07, mag: 80, rel: 2, v: 18, b: 1, c: 0x9fb4c7 },
  { id: 'dragon', icon: '🐉', name: '용의 불', desc: '불길이 넓게 퍼져요', price: 10000000, dmg: 9, cool: 0.35, mag: 20, rel: 1.8, v: 10, b: 0, n: 5, fan: 0.11, burn: 2, c: 0xff8a1f },
  { id: 'meteor', icon: '☄️', name: '별똥별 대포', desc: '크게 터지는 제일 센 무기', price: 20000000, dmg: 75, cool: 1.6, mag: 2, rel: 2.2, v: 11, b: 3, r: 0.13, blast: 1.9, c: 0xff6bd0 },
];
