// Synthesized VN audio engine: UI SFX, expression-tuned voice blips, and
// 4 gentle Web Audio ambient BGM loops (title, daily, boss, ending) with 0KB asset cost.
import { state, onChange } from './state.js?v=0802091320';

let ctx = null;
let bgmMaster = null;
let currentTrack = '';
let bgmTimer = 0;
let bgmStep = 0;
let lastBlipAt = 0;
let unlocked = false;

const SOUNDS = {
  click: [[[620, 0.045]], 'triangle', 0.25],
  next: [[[680, 0.05]], 'triangle', 0.22],
  good: [[[523.25, 0.07], [659.25, 0.07], [783.99, 0.14]], 'triangle', 0.3],
  bad: [[[240, 0.1], [175, 0.16]], 'sawtooth', 0.16],
  pet: [[[880, 0.06], [1046.5, 0.1]], 'sine', 0.25],
  unlock: [[[523.25, 0.08], [659.25, 0.08], [783.99, 0.08], [1046.5, 0.22]], 'sine', 0.32],
  rankup: [[[587.33, 0.08], [739.99, 0.08], [880.0, 0.09], [1174.66, 0.26]], 'triangle', 0.32],
};

// Expression -> [baseFreqHz, jitterHz, wave, dur]
const BLIP_PROFILES = {
  high: [720, 90, 'sine', 0.036],
  tense: [610, 120, 'triangle', 0.030],
  soft: [470, 55, 'sine', 0.045],
  mid: [560, 70, 'triangle', 0.036],
};
const HIGH_EXPRS = new Set(['excited', 'laugh', 'triumph', 'wink', 'lovestruck', 'proud', 'tease', 'mischief']);
const TENSE_EXPRS = new Set(['panic', 'shocked', 'angry', 'frustrated', 'surprised', 'determined']);
const SOFT_EXPRS = new Set(['shy', 'bashful', 'sleepy', 'dozing', 'teary', 'crying', 'welling', 'relieved', 'sulk', 'pout', 'soft_smile']);

// Soft lo-fi music-box / Rhodes chord patterns (MIDI note numbers)
const TRACKS = {
  title: {
    tempoMs: 520,
    wave: 'sine',
    gain: 0.09,
    notes: [64, 67, 71, 76, 71, 67, 62, 66, 69, 74, 69, 66, 60, 64, 67, 72, 67, 64, 59, 62, 66, 71, 66, 62],
    bass:  [48, 0,  0,  0,  0,  0,  47, 0,  0,  0,  0,  0,  45, 0,  0,  0,  0,  0,  43, 0,  0,  0,  0,  0],
  },
  daily: {
    tempoMs: 460,
    wave: 'triangle',
    gain: 0.075,
    notes: [60, 64, 67, 71, 67, 64, 62, 65, 69, 72, 69, 65, 64, 67, 71, 74, 71, 67, 57, 60, 64, 69, 64, 60],
    bass:  [48, 0,  0,  48, 0,  0,  50, 0,  0,  50, 0,  0,  52, 0,  0,  52, 0,  0,  45, 0,  0,  45, 0,  0],
  },
  boss: {
    tempoMs: 260,
    wave: 'triangle',
    gain: 0.085,
    notes: [57, 60, 64, 69, 64, 60, 58, 62, 65, 70, 65, 62, 57, 60, 64, 72, 69, 64, 56, 59, 64, 68, 64, 59],
    bass:  [45, 0,  45, 0,  45, 0,  46, 0,  46, 0,  46, 0,  45, 0,  45, 0,  45, 0,  44, 0,  44, 0,  44, 0],
  },
  ending: {
    tempoMs: 620,
    wave: 'sine',
    gain: 0.095,
    notes: [67, 71, 74, 79, 76, 74, 64, 67, 71, 76, 74, 71, 60, 64, 67, 72, 71, 67, 62, 66, 69, 74, 71, 69],
    bass:  [43, 0,  0,  0,  0,  0,  40, 0,  0,  0,  0,  0,  48, 0,  0,  0,  0,  0,  50, 0,  0,  0,  0,  0],
  },
};

const midiHz = (m) => 440 * Math.pow(2, (m - 69) / 12);

function ensureCtx() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  if (!ctx) {
    ctx = new AC();
    bgmMaster = ctx.createGain();
    bgmMaster.gain.value = state.bgm_enabled ? state.bgm_volume : 0;
    bgmMaster.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

// Unlock Web Audio on first user interaction (iOS Safari requirement)
function unlockOnce() {
  if (unlocked) return;
  unlocked = true;
  const c = ensureCtx();
  if (c && currentTrack && state.bgm_enabled && !bgmTimer) startBgmLoop();
}
['pointerdown', 'keydown'].forEach((ev) => window.addEventListener(ev, unlockOnce, { passive: true }));

function applyBgmGain() {
  if (!ctx || !bgmMaster) return;
  const target = state.bgm_enabled ? state.bgm_volume : 0;
  try {
    bgmMaster.gain.cancelScheduledValues(ctx.currentTime);
    bgmMaster.gain.setTargetAtTime(target, ctx.currentTime, 0.08);
  } catch (e) { /* ignore */ }
}

function syncBgmGain() {
  applyBgmGain();
  if (state.bgm_enabled && currentTrack && unlocked && !bgmTimer) startBgmLoop();
  if (!state.bgm_enabled && bgmTimer) { clearInterval(bgmTimer); bgmTimer = 0; }
}

onChange((ev) => {
  if (ev.audio || ev.flag === 'bgm_enabled' || ev.flag === 'sfx_enabled' || !Object.keys(ev).length) {
    syncBgmGain();
  }
});

function playBgmNote(midi, durSec, wave, gainAmt) {
  if (!ctx || !bgmMaster || !midi) return;
  const t = ctx.currentTime + 0.01;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = wave;
  o.frequency.value = midiHz(midi);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(gainAmt, t + 0.03);
  g.gain.exponentialRampToValueAtTime(0.0001, t + durSec);
  o.connect(g).connect(bgmMaster);
  o.start(t);
  o.stop(t + durSec + 0.03);
}

function startBgmLoop() {
  if (bgmTimer) { clearInterval(bgmTimer); bgmTimer = 0; }
  const tr = TRACKS[currentTrack];
  if (!tr || !state.bgm_enabled) return;
  if (!ctx) ensureCtx();
  applyBgmGain();
  const tick = () => {
    if (!state.bgm_enabled || !ctx || ctx.state !== 'running' || document.hidden) return;
    const t = TRACKS[currentTrack];
    if (!t) return;
    const i = bgmStep++ % t.notes.length;
    const dur = (t.tempoMs / 1000) * 1.65;
    playBgmNote(t.notes[i], dur, t.wave, t.gain);
    if (t.bass[i]) playBgmNote(t.bass[i], dur * 2.1, 'sine', t.gain * 0.85);
  };
  bgmTimer = setInterval(tick, tr.tempoMs);
  tick();
}

export function setBgm(track) {
  const next = TRACKS[track] ? track : '';
  if (next === currentTrack) {
    if (next && state.bgm_enabled && unlocked && !bgmTimer) startBgmLoop();
    return;
  }
  currentTrack = next;
  bgmStep = 0;
  if (bgmTimer) { clearInterval(bgmTimer); bgmTimer = 0; }
  if (currentTrack && state.bgm_enabled && unlocked) startBgmLoop();
}

export function play(key) {
  if (!state.sfx_enabled || !SOUNDS[key]) return;
  try {
    const c = ensureCtx();
    if (!c) return;
    const [notes, wave, gain] = SOUNDS[key];
    const vol = Math.max(0.01, state.sfx_volume ?? 0.75);
    let t = c.currentTime + 0.005;
    for (const [freq, dur] of notes) {
      const o = c.createOscillator();
      const g = c.createGain();
      o.type = wave;
      o.frequency.value = freq;
      g.gain.setValueAtTime(gain * 0.45 * vol, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(c.destination);
      o.start(t);
      o.stop(t + dur + 0.02);
      t += dur;
    }
  } catch (e) { /* audio unavailable */ }
}

export function playBlip(expr = 'neutral') {
  if (!state.sfx_enabled || !state.blip_enabled) return;
  const now = performance.now();
  if (now - lastBlipAt < 46) return;
  lastBlipAt = now;
  try {
    const c = ensureCtx();
    if (!c || c.state !== 'running') return;
    const key = HIGH_EXPRS.has(expr) ? 'high' : TENSE_EXPRS.has(expr) ? 'tense' : SOFT_EXPRS.has(expr) ? 'soft' : 'mid';
    const [base, jitter, wave, dur] = BLIP_PROFILES[key];
    const vol = Math.max(0.01, state.sfx_volume ?? 0.75);
    const t = c.currentTime + 0.002;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = wave;
    o.frequency.value = base + (Math.random() - 0.5) * jitter;
    g.gain.setValueAtTime(0.06 * vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(c.destination);
    o.start(t);
    o.stop(t + dur + 0.015);
  } catch (e) { /* ignore */ }
}
