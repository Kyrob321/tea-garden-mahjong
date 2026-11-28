// Soft, short sounds made on the fly (no audio files to download).
let ctx = null;
let volume = 0.6;
let enabled = true;

export function setSound(on, vol) { enabled = on; volume = vol; }

function ac() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; }
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, start, dur, type = 'sine', gain = 0.25) {
  const c = ac(); if (!c) return;
  const o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.value = freq;
  const t = c.currentTime + start;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(gain * volume, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(c.destination);
  o.start(t); o.stop(t + dur + 0.05);
}

export const sfx = {
  tap() { if (enabled) tone(880, 0, 0.08, 'triangle', 0.18); },
  match() { if (enabled) { tone(660, 0, 0.18, 'sine', 0.22); tone(990, 0.07, 0.25, 'sine', 0.2); } },
  nope() { if (enabled) tone(196, 0, 0.12, 'triangle', 0.15); },
  shuffle() { if (enabled) for (let i = 0; i < 6; i++) tone(400 + Math.random() * 400, i * 0.04, 0.06, 'triangle', 0.08); },
  hint() { if (enabled) { tone(1046, 0, 0.12, 'sine', 0.15); tone(1318, 0.1, 0.18, 'sine', 0.13); } },
  win() { if (enabled) [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, i * 0.11, 0.5, 'sine', 0.2)); },
  unlock() { if (enabled) [784, 988, 1175, 1568].forEach((f, i) => tone(f, i * 0.09, 0.6, 'sine', 0.16)); },
};

export function buzz(ms = 12) { try { navigator.vibrate && navigator.vibrate(ms); } catch { } }
