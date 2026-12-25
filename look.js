// 캐릭터 꾸미기 고르기 목록. 차림은 [모자, 안경, 옷 색, 바지 색] 번호 네 개로 저장하고 친구에게도 보낸다.
const COLORS = [['빨강', 0xe5383b], ['주황', 0xff8a1f], ['노랑', 0xffd02e], ['초록', 0x3aa655], ['파랑', 0x2f6fe0], ['분홍', 0xff7fb6], ['검정', 0x2b2d33]].map(([name, color]) => ({ name, color }));
export const PARTS = [
  { name: '모자', items: [['🚫', '없음'], ['🧢', '야구 모자'], ['👑', '왕관'], ['🎩', '마술사 모자'], ['🎀', '리본'], ['🎉', '고깔모자'], ['🌼', '꽃'], ['😇', '천사 고리']].map(([icon, name]) => ({ icon, name })) },
  { name: '안경', items: [['🚫', '없음'], ['👓', '안경'], ['🕶️', '선글라스'], ['🥽', '물안경']].map(([icon, name]) => ({ icon, name })) },
  { name: '옷 색', items: [{ icon: '↺', name: '원래 색' }, ...COLORS] },
  { name: '바지 색', items: [{ icon: '↺', name: '원래 색' }, ...COLORS] },
];
// 저장이 깨졌거나 친구가 이상한 값을 보내도 늘 쓸 수 있는 차림으로
export const cleanLook = (v) => PARTS.map((p, i) => (Array.isArray(v) && p.items[v[i]] && Number.isInteger(v[i]) ? v[i] : 0));
export function savedLook() { try { return cleanLook(JSON.parse(localStorage.getItem('ppung.look'))); } catch { return cleanLook(); } }
