// Cinderbanner — synthesized sound. No audio files: short WebAudio tones
// for selection, movement, steel, spells, healing and the phase stings.
// Created lazily on the first user gesture; M toggles mute.

let ctx = null;
let muted = false;
let unlocked = false;

export function unlockAudio() { unlocked = true; }

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function ensureContext() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type = 'sine', gain = 0.08, slideTo = null, delay = 0) {
  if (muted || !unlocked) return;
  const ac = ensureContext();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

export const sfx = {
  select() { tone(660, 0.07, 'triangle', 0.05); },
  move() { tone(220, 0.09, 'sine', 0.04, 180); },
  confirm() { tone(523, 0.09, 'triangle', 0.06); tone(784, 0.12, 'triangle', 0.06, null, 0.07); },
  cancel() { tone(392, 0.09, 'triangle', 0.05, 330); },
  hit() { tone(160, 0.14, 'square', 0.07, 70); tone(880, 0.05, 'square', 0.03, 440); },
  miss() { tone(900, 0.12, 'sine', 0.04, 1400); },
  spell() { tone(300, 0.3, 'sawtooth', 0.05, 900); },
  heal() { tone(587, 0.18, 'sine', 0.06); tone(880, 0.24, 'sine', 0.06, null, 0.1); },
  death() { tone(320, 0.4, 'triangle', 0.08, 60); },
  playerTurn() { tone(440, 0.12, 'triangle', 0.06); tone(659, 0.16, 'triangle', 0.06, null, 0.1); },
  enemyTurn() { tone(196, 0.22, 'sawtooth', 0.05, 147); },
  victory() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.28, 'triangle', 0.07, null, i * 0.13)); },
  defeat() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.32, 'triangle', 0.07, null, i * 0.16)); },
};
