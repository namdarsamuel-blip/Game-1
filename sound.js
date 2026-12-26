/* Little sounds made in code. Phones only allow sound after the first tap. */
let ac = null, on = true, last = {};
export const setSound = v => { on = v; if (bus) bus.gain.value = v ? 1 : 0; };
export function wake() { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state !== 'running') ac.resume(); } catch {} }
function tone(f, to, len, type = 'sine', vol = 0.12, at = 0) { const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + len); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + len + 0.02); }
function noise(len, freq, vol) { const n = Math.floor(ac.sampleRate * len), b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2; const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); f.type = 'lowpass'; f.frequency.value = freq; g.gain.value = vol; s.buffer = b; s.connect(f).connect(g).connect(ac.destination); s.start(); }
const S = {
  pop: () => { tone(500 + Math.random() * 500, 140, 0.07, 'triangle', 0.13); noise(0.04, 5000, 0.08); },
  boom: () => { tone(130, 40, 0.22, 'sine', 0.2); noise(0.18, 900, 0.16); },
  zap: () => tone(1300, 180, 0.11, 'sawtooth', 0.045), ice: () => tone(1700, 2500, 0.08, 'sine', 0.035),
  laser: () => tone(900, 500, 0.09, 'sawtooth', 0.03), snipe: () => { tone(700, 90, 0.1, 'square', 0.06); noise(0.09, 3000, 0.12); }, tick: () => noise(0.05, 4200, 0.07), glub: () => tone(180, 360, 0.12, 'sine', 0.08), whoosh: () => noise(0.3, 1200, 0.1),
  build: () => { tone(200, 90, 0.12, 'square', 0.07); noise(0.08, 1600, 0.12); }, up: () => [523, 659, 784].forEach((f, i) => tone(f, f, 0.14, 'triangle', 0.11, i * 0.07)),
  send: () => tone(260, 620, 0.2, 'triangle', 0.12), coin: () => { tone(990, 990, 0.07, 'square', 0.045); tone(1320, 1320, 0.14, 'square', 0.045, 0.07); },
  ouch: () => { tone(320, 70, 0.35, 'sawtooth', 0.12); noise(0.2, 700, 0.18); }, alarm: () => { tone(440, 440, 0.12, 'square', 0.06); tone(330, 330, 0.18, 'square', 0.06, 0.14); }, no: () => tone(170, 130, 0.12, 'square', 0.06),
  win: () => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, f, 0.22, 'triangle', 0.13, i * 0.12)), lose: () => [392, 349, 311, 262].forEach((f, i) => tone(f, f * 0.97, 0.3, 'triangle', 0.12, i * 0.2)),
};
const GAP = { pop: 45, boom: 90, zap: 90, ice: 120, laser: 110, snipe: 120, tick: 110, glub: 130, whoosh: 250, ouch: 200 };
export function play(k) { if (!on || !ac || ac.state !== 'running' || document.hidden) return; const n = performance.now(); if (n - (last[k] || 0) < (GAP[k] || 0)) return; last[k] = n; try { S[k](); } catch {} }

/* background tune, written as code: soft bells and bass in the menus, drums join in battle */
let bus = null, mood = 0, beat = 0, at = 0; export const setMood = m => { mood = m; };
const CH = [[60, 64, 67, 71], [57, 60, 64, 67], [65, 69, 72, 76], [55, 59, 62, 67], [60, 64, 67, 72], [64, 67, 71, 74], [65, 69, 72, 77], [67, 71, 74, 79]], hz = n => 440 * 2 ** ((n - 69) / 12);
const TUNE = [0, 2, 3, 2, 1, 3, 2, 1, 0, 2, 3, 2, 3, 1, 2, 0];
function voice(f, t, len, type, vol) { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(g).connect(bus); o.start(t); o.stop(t + len + 0.02); }
let hiss = null; function hat(t, vol, len = 0.04) { if (!hiss) { hiss = ac.createBuffer(1, ac.sampleRate / 5, ac.sampleRate); const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = hiss; f.type = 'highpass'; f.frequency.value = 6500; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len); s.connect(f).connect(g).connect(bus); s.start(t); s.stop(t + len); }
setInterval(() => {
  if (!ac || ac.state !== 'running' || !on || document.hidden) { at = 0; return; }
  if (!bus) { bus = ac.createGain(); bus.connect(ac.destination); } if (at < ac.currentTime) at = ac.currentTime + 0.06;
  while (at < ac.currentTime + 0.3) {
    const s = beat % 16, c = CH[Math.floor(beat / 16) % CH.length], bar = Math.floor(beat / 16);
    if (mood || s % 2 === 0) voice(hz(c[TUNE[(s + bar * 5) % 16]] + 12), at, 0.42, 'triangle', 0.028); if (s % 8 === 0) voice(hz(c[3] + 12), at, 1.1, 'sine', 0.022);
    if (s === 0 || s === 6 || s === 10) voice(hz(c[0] - 24), at, 0.36, 'triangle', 0.07);
    if (mood) { if (s % 8 === 0) { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(130, at); o.frequency.exponentialRampToValueAtTime(42, at + 0.12); g.gain.setValueAtTime(0.1, at); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.16); o.connect(g).connect(bus); o.start(at); o.stop(at + 0.18); } if (s % 8 === 4) hat(at, 0.035, 0.1); if (s % 2) hat(at, 0.012); }
    at += mood ? 0.125 : 0.16; beat++;
  }
}, 90);
