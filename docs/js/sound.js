// Synthesized VN audio engine: UI SFX, expression-tuned voice blips, and
// 4 gentle Web Audio ambient BGM loops (title, daily, boss, ending) with
// per-track crossfade gain buses and lookahead voice scheduling (0KB assets).
import { state, onChange } from './state.js?v=652a12d789';

const FADE_IN_SEC = 0.75;
const CROSSFADE_SEC = 1.1;
const FADE_OUT_SEC = 0.65;
const QUICK_FADE_SEC = 0.12;
const MASTER_RAMP_SEC = 0.06;
const SCHED_MS = 50;
const LOOKAHEAD_SEC = 0.12;
const GESTURE_EVENTS = ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'];

let ctx = null;
let ctxCtor = null;
let bgmMaster = null;
let masterEnv = [];
let desiredTrack = '';
let activeTrack = null;
const runningTracks = new Set();
const activeSfx = new Set();
const savedSteps = { title: 0, daily: 0, boss: 0, ending: 0 };
let schedTimer = 0;
let lastBlipAt = -Infinity;
let boundWin = null;
let boundDoc = null;
let syncing = false;
let resyncNeeded = false;

const SOUNDS = {
  click: [[[620, 0.045]], 'triangle', 0.25],
  next: [[[680, 0.05]], 'triangle', 0.22],
  good: [[[523.25, 0.07], [659.25, 0.07], [783.99, 0.14]], 'triangle', 0.3],
  bad: [[[240, 0.1], [175, 0.16]], 'sawtooth', 0.16],
  pet: [[[880, 0.06], [1046.5, 0.1]], 'sine', 0.25],
  letter: [[[659.25, 0.10], [987.77, 0.12], [1318.51, 0.32]], 'sine', 0.20],
  chapter: [[[392, 0.09], [523.25, 0.11], [659.25, 0.23]], 'sine', 0.23],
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

const clamp01 = (v, fb) => {
  if (v === null || v === undefined || typeof v === 'boolean') return fb;
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : fb;
};

const bgmVol = () => clamp01(state.bgm_volume, 0.35);
const sfxVol = () => clamp01(state.sfx_volume, 0.75);
const nowMs = () => (typeof performance !== 'undefined' && typeof performance.now === 'function' ? performance.now() : Date.now());
const getWin = () => (typeof window !== 'undefined' ? window : null);
const getDoc = () => (typeof document !== 'undefined' ? document : (getWin()?.document ?? null));
const isHidden = () => Boolean(getDoc()?.hidden);

function getAC() {
  const w = getWin();
  const ac = w?.AudioContext || w?.webkitAudioContext || globalThis.AudioContext || globalThis.webkitAudioContext;
  return typeof ac === 'function' ? ac : null;
}

function cancelParam(param, t) {
  if (param && typeof param.cancelScheduledValues === 'function') {
    param.cancelScheduledValues(t);
  }
}

function setParamAt(param, val, t) {
  if (!param) return;
  if (typeof param.setValueAtTime === 'function') param.setValueAtTime(val, t);
  else param.value = val;
}

function linearRampParam(param, val, t) {
  if (!param) return;
  if (typeof param.linearRampToValueAtTime === 'function') param.linearRampToValueAtTime(val, t);
  else param.value = val;
}

function expRampParam(param, val, t) {
  if (!param) return;
  const safe = Math.max(0.0001, val);
  if (typeof param.exponentialRampToValueAtTime === 'function') param.exponentialRampToValueAtTime(safe, t);
  else linearRampParam(param, safe, t);
}

function gainAtPoints(pts, now, fallback = 0) {
  if (!pts || !pts.length) return clamp01(fallback, 0);
  if (now <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) {
    const [t1, g1] = pts[i];
    if (now <= t1) {
      const [t0, g0] = pts[i - 1];
      const span = t1 - t0;
      return span > 0 ? g0 + ((g1 - g0) * (now - t0)) / span : g1;
    }
  }
  return pts[pts.length - 1][1];
}

const gainAt = (tr, now) => gainAtPoints(tr?.env, now, 0);

function bindEnvListeners() {
  const win = getWin();
  if (win !== boundWin) {
    if (boundWin?.removeEventListener) {
      GESTURE_EVENTS.forEach((ev) => boundWin.removeEventListener(ev, onUserGesture));
    }
    boundWin = win;
    if (win?.addEventListener) {
      GESTURE_EVENTS.forEach((ev) => win.addEventListener(ev, onUserGesture, { passive: true }));
    }
  }
  const doc = getDoc();
  if (doc !== boundDoc) {
    if (boundDoc?.removeEventListener) {
      boundDoc.removeEventListener('visibilitychange', onVisibilityChange);
    }
    boundDoc = doc;
    if (doc?.addEventListener) {
      doc.addEventListener('visibilitychange', onVisibilityChange);
    }
  }
}

function onVisibilityChange() {
  syncBgm();
}

// Unlock or recover Web Audio on user interaction (iOS Safari / interrupted session)
function onUserGesture() {
  if (isHidden()) return;
  const wantBgm = Boolean(desiredTrack && state.bgm_enabled && bgmVol() > 0);
  const wantSfx = Boolean(state.sfx_enabled && sfxVol() > 0);
  if (!wantBgm && !wantSfx) return;
  if (ctx && ctx.state === 'running' && getAC() === ctxCtor) {
    if (wantBgm && (!activeTrack || activeTrack.fadingOut || activeTrack.name !== desiredTrack)) {
      syncBgm();
    }
    return;
  }
  const c = ensureCtx(true);
  if (c && c.state === 'running' && wantBgm) syncBgm();
}

bindEnvListeners();

function trackOneShot(o, g, stopAt, kind = 'sfx') {
  let cleaned = false;
  const item = {
    kind,
    endTime: stopAt,
    cleanup(forceStop = false) {
      if (cleaned) return;
      cleaned = true;
      activeSfx.delete(item);
      if (forceStop) {
        try { o.stop(ctx ? ctx.currentTime : 0); } catch (e) {
          try { o.stop(); } catch (e2) { /* ignore */ }
        }
      }
      try { o.onended = null; } catch (e) { /* ignore */ }
      try { o.disconnect(); } catch (e) { /* ignore */ }
      try { g.disconnect(); } catch (e) { /* ignore */ }
    },
  };
  activeSfx.add(item);
  o.onended = () => item.cleanup(false);
}

function sweepSfx(now) {
  for (const item of [...activeSfx]) {
    if (now >= item.endTime + 0.05) item.cleanup(false);
  }
}

function stopBlipsImmediate() {
  for (const item of [...activeSfx]) {
    if (item.kind === 'blip') item.cleanup(true);
  }
}

function stopAllSfxImmediate() {
  for (const item of [...activeSfx]) {
    item.cleanup(true);
  }
  activeSfx.clear();
}

function disposeTrack(tr) {
  if (!tr || tr.disposed) return;
  tr.disposed = true;
  tr.fadingOut = true;
  tr.allowSchedule = false;
  if (tr.disposeTimer) {
    clearTimeout(tr.disposeTimer);
    tr.disposeTimer = 0;
  }
  runningTracks.delete(tr);
  if (activeTrack === tr) activeTrack = null;
  for (const v of [...tr.voices]) {
    v.cleanup(true);
  }
  tr.voices.clear();
  if (tr.bus) {
    try { tr.bus.disconnect(); } catch (e) { /* ignore */ }
  }
}

function stopAllBgmImmediate() {
  if (schedTimer) {
    clearInterval(schedTimer);
    schedTimer = 0;
  }
  if (activeTrack && !activeTrack.disposed && activeTrack.name === desiredTrack) {
    savedSteps[desiredTrack] = activeTrack.step;
  }
  for (const tr of [...runningTracks]) {
    disposeTrack(tr);
  }
  runningTracks.clear();
  activeTrack = null;
}

function teardownCtx() {
  stopAllBgmImmediate();
  stopAllSfxImmediate();
  if (bgmMaster) {
    try { bgmMaster.disconnect(); } catch (e) { /* ignore */ }
    bgmMaster = null;
  }
  if (ctx) {
    try { ctx.onstatechange = null; } catch (e) { /* ignore */ }
    ctx = null;
  }
  ctxCtor = null;
  masterEnv = [];
}

function ensureCtx(shouldResume = true) {
  bindEnvListeners();
  const AC = getAC();
  if (!AC) {
    if (ctx) teardownCtx();
    return null;
  }
  if (ctx && (ctx.state === 'closed' || ctxCtor !== AC)) {
    teardownCtx();
  }
  if (!ctx) {
    try {
      const instance = new AC();
      const master = instance.createGain();
      const initVol = state.bgm_enabled && !isHidden() ? bgmVol() : 0;
      const t0 = instance.currentTime || 0;
      master.gain.value = initVol;
      setParamAt(master.gain, initVol, t0);
      master.connect(instance.destination);
      ctx = instance;
      ctxCtor = AC;
      bgmMaster = master;
      masterEnv = [[t0, initVol]];
      const onState = () => {
        if (ctx !== instance) return;
        if (instance.state === 'running') {
          syncBgm();
        } else {
          stopAllSfxImmediate();
          stopAllBgmImmediate();
        }
      };
      try {
        if (typeof instance.addEventListener === 'function') {
          instance.addEventListener('statechange', onState);
        } else {
          instance.onstatechange = onState;
        }
      } catch (e) {
        try { instance.onstatechange = onState; } catch (e2) { /* ignore */ }
      }
    } catch (e) {
      teardownCtx();
      return null;
    }
  }
  if (shouldResume && (ctx.state === 'suspended' || ctx.state === 'interrupted')) {
    try {
      const p = ctx.resume?.();
      if (p && typeof p.catch === 'function') p.catch(() => {});
    } catch (e) { /* audio blocked */ }
  }
  return ctx;
}

function applyMasterGain() {
  if (!ctx || !bgmMaster) return;
  const now = ctx.currentTime || 0;
  const target = state.bgm_enabled && !isHidden() ? bgmVol() : 0;
  const cur = gainAtPoints(masterEnv, now, bgmMaster.gain.value);
  try {
    cancelParam(bgmMaster.gain, now);
    if (target === 0) {
      bgmMaster.gain.value = 0;
      setParamAt(bgmMaster.gain, 0, now);
      masterEnv = [[now, 0]];
      return;
    }
    if (Math.abs(cur - target) < 0.0005) {
      bgmMaster.gain.value = target;
      setParamAt(bgmMaster.gain, target, now);
      masterEnv = [[now, target]];
      return;
    }
    setParamAt(bgmMaster.gain, cur, now);
    linearRampParam(bgmMaster.gain, target, now + MASTER_RAMP_SEC);
    masterEnv = [[now, cur], [now + MASTER_RAMP_SEC, target]];
  } catch (e) { /* ignore */ }
}

function scheduleTrackFadeIn(tr, now, startGain, durSec) {
  const dur = Math.max(0.05, durSec);
  const mid = now + dur * 0.5;
  const end = now + dur;
  const midGain = startGain + (1 - startGain) * 0.65;
  cancelParam(tr.bus.gain, now);
  tr.bus.gain.value = startGain;
  setParamAt(tr.bus.gain, startGain, now);
  linearRampParam(tr.bus.gain, midGain, mid);
  linearRampParam(tr.bus.gain, 1, end);
  tr.env = [[now, startGain], [mid, midGain], [end, 1]];
}

function applyFadeOutEnvelope(tr, now, startGain, durSec) {
  if (tr.disposeTimer) {
    clearTimeout(tr.disposeTimer);
    tr.disposeTimer = 0;
  }
  const dur = Math.max(0.05, durSec);
  const mid = now + dur * 0.5;
  const end = now + dur;
  const midGain = startGain * 0.65;
  tr.fadeEndAt = end;
  cancelParam(tr.bus.gain, now);
  setParamAt(tr.bus.gain, startGain, now);
  linearRampParam(tr.bus.gain, midGain, mid);
  linearRampParam(tr.bus.gain, 0, end);
  tr.env = [[now, startGain], [mid, midGain], [end, 0]];
  tr.disposeTimer = setTimeout(() => {
    disposeTrack(tr);
    ensureScheduler();
  }, Math.ceil(dur * 1000) + 25);
}

function fadeOutTrack(tr, now, maxDur, primary) {
  if (!tr || tr.disposed) return;
  const cur = gainAt(tr, now);
  if (cur <= 0.002 || !ctx || ctx.state !== 'running') {
    disposeTrack(tr);
    return;
  }
  // Shorten any older already-fading tracks so rapid switching never piles up buses or voices.
  for (const other of [...runningTracks]) {
    if (other !== tr && other.fadingOut && !other.disposed) {
      other.allowSchedule = false;
      const otherCur = gainAt(other, now);
      if (otherCur <= 0.002) {
        disposeTrack(other);
      } else if (other.fadeEndAt - now > QUICK_FADE_SEC + 0.02) {
        applyFadeOutEnvelope(other, now, otherCur, QUICK_FADE_SEC);
      }
    }
  }
  tr.fadingOut = true;
  tr.allowSchedule = Boolean(primary && cur >= 0.2);
  const dur = Math.max(QUICK_FADE_SEC, maxDur * Math.min(1, cur + 0.15));
  applyFadeOutEnvelope(tr, now, cur, dur);
}

function createTrack(name, startStep, now, fadeInSec) {
  const spec = TRACKS[name];
  const bus = ctx.createGain();
  bus.gain.value = 0;
  bus.connect(bgmMaster);
  const tr = {
    name,
    spec,
    bus,
    step: startStep % spec.notes.length,
    nextTime: now + 0.01,
    voices: new Set(),
    env: [[now, 0]],
    fadingOut: false,
    allowSchedule: true,
    fadeEndAt: Infinity,
    disposeTimer: 0,
    disposed: false,
  };
  scheduleTrackFadeIn(tr, now, 0, fadeInSec);
  return tr;
}

function scheduleBgmVoice(tr, midi, when, durSec, wave, gainAmt) {
  if (!ctx || ctx.state !== 'running' || tr.disposed || !midi || gainAmt <= 0.0001) return;
  const now = ctx.currentTime || 0;
  const t = Math.max(now + 0.002, when);
  const attackEnd = t + Math.min(0.03, durSec * 0.35);
  const decayEnd = Math.max(attackEnd + 0.01, t + durSec);
  const stopAt = decayEnd + 0.025;
  const hz = midiHz(midi);
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = wave;
  o.frequency.value = hz;
  setParamAt(o.frequency, hz, t);
  g.gain.value = 0.0001;
  setParamAt(g.gain, 0.0001, t);
  linearRampParam(g.gain, gainAmt, attackEnd);
  expRampParam(g.gain, 0.0001, decayEnd);
  linearRampParam(g.gain, 0, stopAt);
  o.connect(g);
  g.connect(tr.bus);

  let cleaned = false;
  const voice = {
    endTime: stopAt,
    cleanup(forceStop = false) {
      if (cleaned) return;
      cleaned = true;
      tr.voices.delete(voice);
      if (forceStop) {
        try { o.stop(ctx ? ctx.currentTime : 0); } catch (e) {
          try { o.stop(); } catch (e2) { /* ignore */ }
        }
      }
      try { o.onended = null; } catch (e) { /* ignore */ }
      try { o.disconnect(); } catch (e) { /* ignore */ }
      try { g.disconnect(); } catch (e) { /* ignore */ }
    },
  };
  tr.voices.add(voice);
  o.onended = () => voice.cleanup(false);
  o.start(t);
  o.stop(stopAt);
}

function schedulerTick() {
  if (!ctx || ctx.state !== 'running' || isHidden() || !state.bgm_enabled || bgmVol() <= 0) {
    syncBgm();
    return;
  }
  const now = ctx.currentTime || 0;
  sweepSfx(now);
  for (const tr of [...runningTracks]) {
    if (tr.disposed) {
      runningTracks.delete(tr);
      continue;
    }
    for (const v of [...tr.voices]) {
      if (now >= v.endTime + 0.05) v.cleanup(false);
    }
    if (tr.fadingOut && now >= tr.fadeEndAt + 0.01) {
      disposeTrack(tr);
      continue;
    }
    if (!tr.allowSchedule) continue;
    if (tr.nextTime < now - 0.05) tr.nextTime = now + 0.01;
    let guard = 0;
    while (tr.nextTime <= now + LOOKAHEAD_SEC && guard++ < 4) {
      if (tr.fadingOut && tr.nextTime >= tr.fadeEndAt - 0.08) break;
      const when = Math.max(now + 0.004, tr.nextTime);
      const notes = tr.spec.notes;
      const i = tr.step % notes.length;
      const dur = (tr.spec.tempoMs / 1000) * 1.65;
      scheduleBgmVoice(tr, notes[i], when, dur, tr.spec.wave, tr.spec.gain);
      if (tr.spec.bass[i]) {
        scheduleBgmVoice(tr, tr.spec.bass[i], when, dur * 2.1, 'sine', tr.spec.gain * 0.85);
      }
      tr.step = (tr.step + 1) % notes.length;
      if (!tr.fadingOut && tr.name === desiredTrack) {
        savedSteps[tr.name] = tr.step;
      }
      tr.nextTime += tr.spec.tempoMs / 1000;
    }
  }
  if (!runningTracks.size && schedTimer) {
    clearInterval(schedTimer);
    schedTimer = 0;
  }
}

function ensureScheduler() {
  if (runningTracks.size > 0 && ctx && ctx.state === 'running' && !isHidden() && state.bgm_enabled && bgmVol() > 0) {
    if (!schedTimer) schedTimer = setInterval(schedulerTick, SCHED_MS);
  } else if (schedTimer) {
    clearInterval(schedTimer);
    schedTimer = 0;
  }
}

function syncBgmOnce() {
  bindEnvListeners();
  const AC = getAC();
  if (ctx && (!AC || ctxCtor !== AC || ctx.state === 'closed')) {
    teardownCtx();
  }
  if (isHidden() || !state.sfx_enabled || sfxVol() <= 0) {
    stopAllSfxImmediate();
  } else if (!state.blip_enabled || clamp01(state.blip_volume, 0.7) <= 0) {
    stopBlipsImmediate();
  }
  if (isHidden() || !state.bgm_enabled || bgmVol() <= 0) {
    stopAllBgmImmediate();
    applyMasterGain();
    return;
  }
  if (!desiredTrack) {
    applyMasterGain();
    if (activeTrack && ctx && ctx.state === 'running') {
      const outgoing = activeTrack;
      activeTrack = null;
      fadeOutTrack(outgoing, ctx.currentTime || 0, FADE_OUT_SEC, false);
      ensureScheduler();
    } else if (runningTracks.size && (!ctx || ctx.state !== 'running')) {
      stopAllBgmImmediate();
    }
    return;
  }
  const c = ensureCtx(true);
  if (!c || !bgmMaster) return;
  if (c.state !== 'running') {
    if (runningTracks.size || schedTimer) stopAllBgmImmediate();
    return;
  }
  applyMasterGain();
  if (activeTrack && !activeTrack.disposed && !activeTrack.fadingOut && activeTrack.name === desiredTrack) {
    ensureScheduler();
    return;
  }
  const now = c.currentTime || 0;
  const hadAudiblePrev = [...runningTracks].some((t) => !t.disposed && gainAt(t, now) > 0.02);
  if (activeTrack && activeTrack.name !== desiredTrack) {
    const outgoing = activeTrack;
    activeTrack = null;
    fadeOutTrack(outgoing, now, CROSSFADE_SEC, true);
  }
  const existing = [...runningTracks].find((t) => !t.disposed && t.name === desiredTrack);
  if (existing) {
    for (const other of [...runningTracks]) {
      if (other !== existing && other.fadingOut && !other.disposed) {
        const otherCur = gainAt(other, now);
        if (otherCur <= 0.002) disposeTrack(other);
      }
    }
    if (existing.disposeTimer) {
      clearTimeout(existing.disposeTimer);
      existing.disposeTimer = 0;
    }
    existing.fadingOut = false;
    existing.allowSchedule = true;
    existing.fadeEndAt = Infinity;
    const cur = gainAt(existing, now);
    const dur = Math.max(0.08, (hadAudiblePrev ? CROSSFADE_SEC : FADE_IN_SEC) * (1 - cur));
    scheduleTrackFadeIn(existing, now, cur, dur);
    if (existing.nextTime < now) existing.nextTime = now + 0.01;
    activeTrack = existing;
  } else {
    // Only retain two overlapping tails when the player jumps between screens.
    if (runningTracks.size >= 3) {
      const quietest = [...runningTracks].sort((a,b) => gainAt(a, now) - gainAt(b, now))[0];
      disposeTrack(quietest);
    }
    const fadeDur = hadAudiblePrev ? CROSSFADE_SEC : FADE_IN_SEC;
    activeTrack = createTrack(desiredTrack, savedSteps[desiredTrack] || 0, now, fadeDur);
    runningTracks.add(activeTrack);
  }
  schedulerTick();
  ensureScheduler();
}

function syncBgm() {
  if (syncing) {
    resyncNeeded = true;
    return;
  }
  syncing = true;
  try {
    do {
      resyncNeeded = false;
      syncBgmOnce();
    } while (resyncNeeded);
  } finally {
    syncing = false;
  }
}

onChange((ev = {}) => {
  if (
    ev.audio ||
    ev.flag === 'bgm_enabled' ||
    ev.flag === 'bgm_volume' ||
    ev.flag === 'sfx_enabled' ||
    ev.flag === 'sfx_volume' ||
    ev.flag === 'blip_enabled' ||
    ev.flag === 'blip_volume' ||
    !Object.keys(ev).length
  ) {
    syncBgm();
  }
});

export function setBgm(track) {
  bindEnvListeners();
  const next = typeof track === 'string' && Object.hasOwn(TRACKS, track) ? track : '';
  if (next !== desiredTrack) {
    desiredTrack = next;
    if (next) savedSteps[next] = 0;
  }
  syncBgm();
}

export function play(key) {
  bindEnvListeners();
  const vol = sfxVol();
  if (!state.sfx_enabled || vol <= 0 || isHidden() || !Object.hasOwn(SOUNDS, key)) return;
  try {
    const c = ensureCtx(true);
    if (!c || c.state !== 'running') return;
    const now = c.currentTime || 0;
    sweepSfx(now);
    const [notes, wave, gain] = SOUNDS[key];
    const peak = gain * 0.45 * vol;
    if (peak <= 0.0001) return;
    let t = now + 0.005;
    for (const [freq, dur] of notes) {
      const o = c.createOscillator();
      const g = c.createGain();
      const stopAt = t + dur + 0.02;
      o.type = wave;
      o.frequency.value = freq;
      setParamAt(o.frequency, freq, t);
      g.gain.value = 0;
      setParamAt(g.gain, 0, t);
      linearRampParam(g.gain, peak, t + 0.004);
      expRampParam(g.gain, 0.0001, t + dur);
      linearRampParam(g.gain, 0, stopAt);
      o.connect(g);
      g.connect(c.destination);
      trackOneShot(o, g, stopAt, 'sfx');
      o.start(t);
      o.stop(stopAt);
      t += dur;
    }
  } catch (e) { /* audio unavailable */ }
}

export function playBlip(expr = 'neutral') {
  bindEnvListeners();
  const vol = sfxVol();
  if (!state.sfx_enabled || !state.blip_enabled || vol <= 0 || isHidden()) return;
  const nowPerf = nowMs();
  if (nowPerf >= lastBlipAt && nowPerf - lastBlipAt < 72) return;
  try {
    const c = ensureCtx(true);
    if (!c || c.state !== 'running') return;
    const [base, jitter, wave, dur] = BLIP_PROFILES[
      HIGH_EXPRS.has(expr) ? 'high' : TENSE_EXPRS.has(expr) ? 'tense' : SOFT_EXPRS.has(expr) ? 'soft' : 'mid'
    ];
    const peak = 0.06 * vol * clamp01(state.blip_volume, 0.7);
    if (peak <= 0.0001) return;
    lastBlipAt = nowPerf;
    const now = c.currentTime || 0;
    sweepSfx(now);
    const t = now + 0.002;
    const stopAt = t + dur + 0.015;
    const freq = base + (Math.random() - 0.5) * jitter;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = wave;
    o.frequency.value = freq;
    setParamAt(o.frequency, freq, t);
    g.gain.value = 0;
    setParamAt(g.gain, 0, t);
    linearRampParam(g.gain, peak, t + 0.004);
    expRampParam(g.gain, 0.0001, t + dur);
    linearRampParam(g.gain, 0, stopAt);
    o.connect(g);
    g.connect(c.destination);
    trackOneShot(o, g, stopAt, 'blip');
    o.start(t);
    o.stop(stopAt);
  } catch (e) { /* ignore */ }
}
