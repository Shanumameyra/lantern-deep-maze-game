// Lantern Deep — tiny WebAudio synth. No audio files: every sound is a
// few oscillators, started only after the player's first input.

let ctx = null;
let muted = false;

export function unlockAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
  } catch (e) {
    ctx = null;
  }
}

export function toggleMute() {
  muted = !muted;
  return muted;
}
export function isMuted() { return muted; }

function tone(freq, dur, type, gain, slideTo, delay) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + (delay || 0);
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type || 'sine';
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
  amp.gain.setValueAtTime(gain || 0.08, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

export const sfx = {
  step() { tone(180 + Math.random() * 40, 0.05, 'triangle', 0.015); },
  bump() { tone(90, 0.09, 'square', 0.03, 60); },
  gem() { tone(880, 0.12, 'sine', 0.07); tone(1318, 0.18, 'sine', 0.06, null, 0.07); },
  key() { tone(659, 0.14, 'triangle', 0.09); tone(988, 0.22, 'triangle', 0.09, null, 0.1); },
  oil() { tone(392, 0.16, 'sine', 0.07, 587); },
  flare() { tone(1200, 0.4, 'sawtooth', 0.025, 2400); },
  chalk() { tone(1400, 0.06, 'square', 0.02, 900); },
  hurt() { tone(220, 0.3, 'sawtooth', 0.09, 70); },
  locked() { tone(147, 0.16, 'square', 0.06); tone(147, 0.16, 'square', 0.06, null, 0.18); },
  unlock() { tone(523, 0.14, 'triangle', 0.09); tone(784, 0.14, 'triangle', 0.09, null, 0.11); tone(1046, 0.3, 'triangle', 0.1, null, 0.22); },
  win() { [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.34, 'triangle', 0.09, null, i * 0.13)); },
  lose() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.4, 'triangle', 0.08, null, i * 0.17)); },
  alarm() { tone(1046, 0.12, 'square', 0.035); },
};
