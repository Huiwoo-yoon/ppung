// 모든 소리는 파일 없이 만들어 낸다. 주인공은 방귀.
let ac, out, noise;
export let muted = localStorage.getItem('ppung.mute') === '1';
export function setMuted(v) { muted = v; localStorage.setItem('ppung.mute', v ? '1' : '0'); if (out) out.gain.value = v ? 0 : 0.5; }

export function unlock() {
  if (ac) { ac.resume(); return; }
  ac = new (window.AudioContext || window.webkitAudioContext)();
  out = ac.createGain(); out.gain.value = muted ? 0 : 0.5; out.connect(ac.destination);
  noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
  const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
}

const farts = [null, null];
export function fart(i, on, turbo) {
  if (!ac) return;
  if (on && !farts[i]) {
    const t = ac.currentTime, base = (i ? 78 : 104) * (0.85 + Math.random() * 0.35) * (turbo ? 1.5 : 1);
    const osc = ac.createOscillator(), lfo = ac.createOscillator(), lg = ac.createGain(), flap = ac.createOscillator(), fg = ac.createGain(), filt = ac.createBiquadFilter(), g = ac.createGain(), am = ac.createGain();
    osc.type = 'sawtooth'; osc.frequency.setValueAtTime(base * 1.7, t); osc.frequency.exponentialRampToValueAtTime(base, t + 0.12); osc.frequency.linearRampToValueAtTime(base * 0.75, t + 2.5);
    lfo.frequency.value = 5 + Math.random() * 6; lg.gain.value = base * 0.14; lfo.connect(lg).connect(osc.frequency);
    flap.type = 'square'; flap.frequency.value = 22 + Math.random() * 16; fg.gain.value = 0.4; flap.connect(fg).connect(am.gain); am.gain.value = 0.6; // 푸드득
    const ns = ac.createBufferSource(), nf = ac.createBiquadFilter(), ng = ac.createGain(); ns.buffer = noise; ns.loop = true; nf.type = 'bandpass'; nf.frequency.value = 500; ng.gain.value = 0.25; ns.connect(nf).connect(ng).connect(am);
    filt.type = 'lowpass'; filt.frequency.value = 750; filt.Q.value = 5;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.4, t + 0.02);
    osc.connect(filt).connect(am).connect(g).connect(out);
    const nodes = [osc, lfo, flap, ns]; nodes.forEach((n) => n.start());
    farts[i] = { osc, g, nodes };
  } else if (!on && farts[i]) {
    const { osc, g, nodes } = farts[i], t = ac.currentTime; farts[i] = null;
    osc.frequency.cancelScheduledValues(t); osc.frequency.setTargetAtTime(190, t, 0.05); // 끝을 "뿍" 올린다
    g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t + 0.03, 0.03);
    nodes.forEach((n) => n.stop(t + 0.25));
  }
}

function tone(f0, f1, dur, type = 'sine', vol = 0.3, when = 0) {
  if (!ac) return;
  const t = ac.currentTime + when, o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(out); o.start(t); o.stop(t + dur);
}
function splash(vol = 0.4) {
  if (!ac) return;
  const t = ac.currentTime, n = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  n.buffer = noise; f.type = 'lowpass'; f.frequency.setValueAtTime(2500, t); f.frequency.exponentialRampToValueAtTime(300, t + 0.5);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.5); n.connect(f).connect(g).connect(out); n.start(t); n.stop(t + 0.5);
}
const song = (notes, gap, type) => notes.forEach((f, i) => tone(f, f, 0.22, type, 0.22, i * gap));
export const sfx = {
  tick: () => tone(520, 520, 0.12, 'square', 0.12), go: () => tone(1040, 1040, 0.35, 'square', 0.14),
  bounce: () => tone(160, 340, 0.16, 'sine', 0.4), hurt: () => { tone(420, 90, 0.3, 'square', 0.22); splash(0.25); },
  fall: () => tone(900, 110, 1.1, 'triangle', 0.3), over: () => song([392, 330, 262, 196], 0.17, 'triangle'),
  cp: () => song([523, 659, 784], 0.09, 'square'), potato: () => song([659, 880, 1175], 0.06, 'triangle'),
  coin: () => song([988, 1319], 0.07, 'square'), potion: () => song([440, 554, 659, 880], 0.07, 'sine'),
  penguin: () => { tone(620, 330, 0.12, 'sawtooth', 0.16); tone(700, 300, 0.18, 'sawtooth', 0.16, 0.13); }, // 꽥꽥
  boost: () => tone(200, 1200, 0.5, 'sawtooth', 0.12), land: () => splash(0.6), respawn: () => tone(300, 700, 0.2, 'sine', 0.25),
  // 바다 싸움터
  throw: () => tone(320, 760, 0.13, 'sine', 0.25), smack: () => { tone(260, 90, 0.13, 'square', 0.25); splash(0.15); }, plop: () => splash(0.12), boom: () => { tone(120, 35, 0.6, 'sawtooth', 0.4); splash(0.8); },
  bite: () => { tone(900, 1300, 0.09, 'square', 0.2); tone(900, 1300, 0.09, 'square', 0.2, 0.13); }, leap: () => { splash(0.7); tone(180, 620, 0.4, 'sawtooth', 0.18); }, punch: () => tone(190 + Math.random() * 60, 80, 0.09, 'square', 0.32),
  eat: () => { for (let i = 0; i < 3; i++) tone(300, 180, 0.07, 'square', 0.18, i * 0.11); }, no: () => tone(220, 160, 0.18, 'square', 0.12), zap: () => tone(1500, 200, 0.3, 'sawtooth', 0.14),
  done: () => song([523, 523, 659, 784, 659, 784, 1047], 0.13, 'square'),
};
