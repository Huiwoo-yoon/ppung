// 온라인 경주: Supabase Realtime broadcast. 미로 씨앗을 나눠 갖고, 각자 자기 위치만 보낸다.
import { SUPABASE_URL, SUPABASE_KEY } from './config.js';
const LIB = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.121.0/+esm';
const ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // 헷갈리는 글자(I, L, O, 0, 1) 제외
let client;

export const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(5)), (v) => ABC[v % ABC.length]).join('');

export async function openRoom(code, onMsg) {
  if (!client) {
    const { createClient } = await import(LIB);
    client = createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: false }, realtime: { params: { eventsPerSecond: 30 } } });
  }
  const ch = client.channel('mirror-' + code, { config: { broadcast: { self: false } } });
  ch.on('broadcast', { event: 'm' }, ({ payload }) => onMsg(payload));
  await new Promise((ok, no) => {
    const timer = setTimeout(() => no(new Error('timeout')), 10000);
    ch.subscribe((st) => { if (st === 'SUBSCRIBED') { clearTimeout(timer); ok(); } else if (st === 'CHANNEL_ERROR' || st === 'TIMED_OUT') { clearTimeout(timer); no(new Error(st)); } });
  });
  return {
    send: (payload) => ch.send({ type: 'broadcast', event: 'm', payload }),
    close: () => client.removeChannel(ch),
  };
}
