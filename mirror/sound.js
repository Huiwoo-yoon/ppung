// 모든 소리는 파일 없이 만들어 낸다.
let ac, out, noise;
export let muted = localStorage.getItem('mirror.mute') === '1';
export function setMuted(v) { muted = v; localStorage.setItem('mirror.mute', v ? '1' : '0'); if (out) out.gain.value = v ? 0 : 0.5; }
export function unlock() {
  if (ac) { ac.resume(); return; }
  ac = new (window.AudioContext || window.webkitAudioContext)();
  out = ac.createGain(); out.gain.value = muted ? 0 : 0.5; out.connect(ac.destination);
  noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
  const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
}
function tone(f0, f1, dur, type = 'sine', vol = 0.3, when = 0) {
  if (!ac) return;
  const t = ac.currentTime + when, o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(out); o.start(t); o.stop(t + dur);
}
function hiss(type, freq, dur, vol) {
  if (!ac) return;
  const t = ac.currentTime, n = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  n.buffer = noise; f.type = type; f.frequency.value = freq;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur); n.connect(f).connect(g).connect(out); n.start(t); n.stop(t + dur);
}
const song = (notes, gap, type) => notes.forEach((f, i) => tone(f, f, 0.22, type, 0.2, i * gap));
export const sfx = {
  tick: () => tone(520, 520, 0.12, 'square', 0.12), go: () => tone(1040, 1040, 0.35, 'square', 0.14),
  step: () => hiss('lowpass', 500, 0.07, 0.12),
  bump: () => { tone(190, 90, 0.14, 'sine', 0.5); tone(2100, 1900, 0.35, 'sine', 0.06); }, // 유리에 콩
  coin: () => song([988, 1319], 0.07, 'square'), gift: () => song([659, 880, 1175, 1568], 0.07, 'triangle'),
  no: () => tone(220, 160, 0.18, 'square', 0.12),
  sticker: () => { tone(500, 900, 0.08, 'square', 0.12); hiss('highpass', 2500, 0.08, 0.2); }, compass: () => song([784, 988, 1175], 0.1, 'sine'),
  hammer: () => { tone(140, 60, 0.2, 'square', 0.4); hiss('highpass', 3500, 0.7, 0.6); for (let i = 0; i < 9; i++) tone(2200 + Math.random() * 3800, 1800, 0.25, 'sine', 0.09, 0.05 + Math.random() * 0.45); }, // 와장창
  glasses: () => tone(300, 1200, 0.35, 'sine', 0.25), map: () => song([523, 659, 523, 784], 0.07, 'triangle'),
  // 라이벌
  pew: () => tone(900, 260, 0.1, 'square', 0.12), beam: () => tone(1900, 500, 0.16, 'sawtooth', 0.12), splash: () => hiss('bandpass', 1400, 0.07, 0.25), bang: () => { hiss('lowpass', 1400, 0.16, 0.6); tone(200, 70, 0.14, 'sine', 0.4); },
  boom: () => { hiss('lowpass', 700, 0.5, 0.9); tone(110, 35, 0.45, 'sine', 0.6); }, plink: () => tone(2400, 2100, 0.1, 'sine', 0.05), hit: () => tone(1300, 1700, 0.07, 'square', 0.14), hurt: () => tone(260, 130, 0.16, 'square', 0.2),
  reload: () => { tone(320, 320, 0.05, 'square', 0.12); tone(520, 520, 0.06, 'square', 0.12, 0.12); }, ko: () => song([784, 1047, 1319], 0.08, 'square'), lose: () => song([392, 330, 262], 0.14, 'triangle'), trap: () => tone(700, 180, 0.25, 'sawtooth', 0.14),
  done: () => song([523, 523, 659, 784, 659, 784, 1047], 0.13, 'square'),
};
