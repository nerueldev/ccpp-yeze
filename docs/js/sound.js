// Tiny synthesized UI sounds (same notes as the Godot build).
import { state } from './state.js?v=dcecc0ecb7';

let ctx = null;
const SOUNDS = {
  click: [[[620, 0.045]], 'triangle', 0.25],
  next: [[[680, 0.05]], 'triangle', 0.22],
  good: [[[523.25, 0.07], [659.25, 0.07], [783.99, 0.14]], 'triangle', 0.3],
  bad: [[[240, 0.1], [175, 0.16]], 'sawtooth', 0.16],
  pet: [[[880, 0.06], [1046.5, 0.1]], 'sine', 0.25],
  unlock: [[[523.25, 0.08], [659.25, 0.08], [783.99, 0.08], [1046.5, 0.22]], 'sine', 0.32],
};

export function play(key) {
  if (!state.sfx_enabled || !SOUNDS[key]) return;
  try {
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
    const [notes, wave, gain] = SOUNDS[key];
    let t = ctx.currentTime + 0.005;
    for (const [freq, dur] of notes) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = wave;
      o.frequency.value = freq;
      g.gain.setValueAtTime(gain * 0.4, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(ctx.destination);
      o.start(t);
      o.stop(t + dur + 0.02);
      t += dur;
    }
  } catch (e) { /* audio unavailable */ }
}
