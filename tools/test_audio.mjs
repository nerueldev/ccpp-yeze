// node --test tools/test_audio.mjs (Node 22.7+)
import assert from 'node:assert/strict';
import { afterEach, beforeEach, test } from 'node:test';
import { state, fromDict, setAudioPref } from '../webapp/js/state.js';
import { setBgm, play, playBlip } from '../webapp/js/sound.js';

const REAL_TIMERS = {
  setTimeout: globalThis.setTimeout,
  clearTimeout: globalThis.clearTimeout,
  setInterval: globalThis.setInterval,
  clearInterval: globalThis.clearInterval,
  performance: globalThis.performance,
};

class FakeClock {
  constructor() {
    this.now = 1000;
    this.nextId = 1;
    this.tasks = new Map();
    this.ctx = null;
  }
  install() {
    globalThis.setTimeout = (fn, ms = 0) => {
      const id = this.nextId++;
      this.tasks.set(id, { id, fn, at: this.now + Math.max(0, Number(ms) || 0), every: 0 });
      return id;
    };
    globalThis.clearTimeout = (id) => { this.tasks.delete(id); };
    globalThis.setInterval = (fn, ms = 0) => {
      const id = this.nextId++;
      const d = Math.max(1, Number(ms) || 1);
      this.tasks.set(id, { id, fn, at: this.now + d, every: d });
      return id;
    };
    globalThis.clearInterval = (id) => { this.tasks.delete(id); };
    Object.defineProperty(globalThis, 'performance', {
      configurable: true,
      value: { now: () => this.now },
    });
  }
  restore() {
    globalThis.setTimeout = REAL_TIMERS.setTimeout;
    globalThis.clearTimeout = REAL_TIMERS.clearTimeout;
    globalThis.setInterval = REAL_TIMERS.setInterval;
    globalThis.clearInterval = REAL_TIMERS.clearInterval;
    Object.defineProperty(globalThis, 'performance', {
      configurable: true,
      value: REAL_TIMERS.performance,
    });
  }
  syncTime(targetMs) {
    const deltaSec = (targetMs - this.now) / 1000;
    this.now = targetMs;
    if (deltaSec > 0 && this.ctx && this.ctx.state === 'running') {
      this.ctx.advanceTime(deltaSec);
    }
  }
  advance(ms) {
    const target = this.now + ms;
    let guard = 0;
    while (guard++ < 10000) {
      let next = null;
      for (const task of this.tasks.values()) {
        if (task.at <= target && (!next || task.at < next.at || (task.at === next.at && task.id < next.id))) {
          next = task;
        }
      }
      if (!next) break;
      this.syncTime(next.at);
      if (next.every > 0) next.at += next.every;
      else this.tasks.delete(next.id);
      next.fn();
    }
    this.syncTime(target);
  }
}

class MockAudioParam {
  constructor(initial = 0) {
    this.value = initial;
    this.events = [];
  }
  cancelScheduledValues(t) {
    const cur = this.valueAt(t);
    this.events = this.events.filter((e) => e.time < t);
    this.value = cur;
  }
  setValueAtTime(val, t) {
    if (!Number.isFinite(val) || !Number.isFinite(t)) throw new TypeError('Non-finite AudioParam value');
    this.value = val;
    this.events.push({ type: 'set', value: val, time: t });
  }
  linearRampToValueAtTime(val, t) {
    if (!Number.isFinite(val) || !Number.isFinite(t)) throw new TypeError('Non-finite AudioParam ramp');
    this.events.push({ type: 'linear', value: val, time: t });
  }
  exponentialRampToValueAtTime(val, t) {
    if (!(val > 0) || !Number.isFinite(t)) throw new RangeError('exponentialRamp requires value > 0');
    this.events.push({ type: 'exp', value: val, time: t });
  }
  valueAt(t) {
    if (!this.events.length) return this.value;
    let prev = this.events[0];
    if (t < prev.time) return prev.value;
    for (let i = 1; i < this.events.length; i++) {
      const cur = this.events[i];
      if (t < cur.time) {
        if (cur.type === 'set') return prev.value;
        const span = cur.time - prev.time;
        if (span <= 0) return cur.value;
        const p = (t - prev.time) / span;
        if (cur.type === 'exp' && prev.value > 0 && cur.value > 0) {
          return prev.value * Math.pow(cur.value / prev.value, p);
        }
        return prev.value + (cur.value - prev.value) * p;
      }
      prev = cur;
    }
    return prev.value;
  }
}

class MockNode {
  constructor(ctx) {
    this.ctx = ctx;
    this.outputs = new Set();
    this.inputs = new Set();
  }
  connect(dest) {
    this.outputs.add(dest);
    if (dest && dest.inputs) dest.inputs.add(this);
    return dest;
  }
  disconnect(dest) {
    if (dest) {
      this.outputs.delete(dest);
      if (dest.inputs) dest.inputs.delete(this);
      return;
    }
    for (const d of this.outputs) {
      if (d && d.inputs) d.inputs.delete(this);
    }
    this.outputs.clear();
  }
}

class MockGainNode extends MockNode {
  constructor(ctx) {
    super(ctx);
    this.gain = new MockAudioParam(1);
  }
}

class MockOscillatorNode extends MockNode {
  constructor(ctx) {
    super(ctx);
    this.type = 'sine';
    this.frequency = new MockAudioParam(440);
    this.started = false;
    this.ended = false;
    this.startTime = null;
    this.stopTime = null;
    this.onended = null;
  }
  start(when = 0) {
    if (this.started) throw new Error('Oscillator started twice');
    this.started = true;
    this.startTime = when;
  }
  stop(when = this.ctx.currentTime) {
    if (!this.started) throw new Error('Oscillator stopped before start');
    this.stopTime = when;
    if (when <= this.ctx.currentTime && !this.ended) {
      this.ended = true;
      if (typeof this.onended === 'function') this.onended();
    }
  }
}

function createMockAudioContextClass(opts = {}) {
  const instances = [];
  class MockAudioContext {
    constructor() {
      if (opts.throwOnConstruct) throw new Error('NotSupportedError');
      this.state = opts.initialState ?? 'running';
      this.currentTime = 0;
      this.destination = new MockNode(this);
      this.gains = [];
      this.oscillators = [];
      this.resumeCalls = 0;
      this.onstatechange = null;
      this._listeners = new Map();
      instances.push(this);
      if (opts.clock) opts.clock.ctx = this;
    }
    createGain() {
      const g = new MockGainNode(this);
      this.gains.push(g);
      return g;
    }
    createOscillator() {
      const o = new MockOscillatorNode(this);
      this.oscillators.push(o);
      return o;
    }
    addEventListener(type, fn) {
      if (!this._listeners.has(type)) this._listeners.set(type, new Set());
      this._listeners.get(type).add(fn);
    }
    removeEventListener(type, fn) {
      this._listeners.get(type)?.delete(fn);
    }
    emitStateChange() {
      if (typeof this.onstatechange === 'function') this.onstatechange();
      this._listeners.get('statechange')?.forEach((fn) => fn());
    }
    resume() {
      this.resumeCalls++;
      if (opts.onResume) return opts.onResume(this);
      if (this.state !== 'running') {
        this.state = 'running';
        this.emitStateChange();
      }
      return Promise.resolve();
    }
    advanceTime(sec) {
      this.currentTime += sec;
      for (const o of this.oscillators) {
        if (o.started && !o.ended && o.stopTime !== null && this.currentTime >= o.stopTime) {
          o.ended = true;
          if (typeof o.onended === 'function') o.onended();
        }
      }
    }
  }
  MockAudioContext.instances = instances;
  return MockAudioContext;
}

function createEmitter() {
  const map = new Map();
  return {
    addEventListener(type, fn) {
      if (!map.has(type)) map.set(type, new Set());
      map.get(type).add(fn);
    },
    removeEventListener(type, fn) {
      map.get(type)?.delete(fn);
    },
    emit(type, ev = {}) {
      map.get(type)?.forEach((fn) => fn(ev));
    },
  };
}

const store = new Map();
let clock;
let AC;
let doc;
let win;
let systemAudioTouched;

beforeEach(() => {
  store.clear();
  systemAudioTouched = false;
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (k) => store.get(k) ?? null,
      setItem: (k, v) => store.set(k, v),
      removeItem: (k) => store.delete(k),
    },
  });
  clock = new FakeClock();
  clock.install();
  AC = createMockAudioContextClass({ clock });
  doc = Object.assign(createEmitter(), { hidden: false });
  win = Object.assign(createEmitter(), {
    document: doc,
    AudioContext: AC,
    webkitAudioContext: undefined,
  });
  Object.defineProperty(globalThis, 'document', { configurable: true, value: doc });
  Object.defineProperty(globalThis, 'window', { configurable: true, value: win });
  Object.defineProperty(globalThis, 'AudioContext', { configurable: true, writable: true, value: AC });
  Object.defineProperty(globalThis, 'webkitAudioContext', { configurable: true, writable: true, value: undefined });
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: {
      get audioSession() { systemAudioTouched = true; return { type: 'ambient' }; },
      set audioSession(_v) { systemAudioTouched = true; },
      get mediaSession() { systemAudioTouched = true; return {}; },
      set mediaSession(_v) { systemAudioTouched = true; },
    },
  });
  fromDict({ exp: 0 });
});

afterEach(() => {
  doc.hidden = false;
  setBgm('');
  clock.advance(2000);
  clock.restore();
  assert.equal(systemAudioTouched, false);
});

test('gentle real crossfades use separate track gain envelopes and clean up outgoing nodes', () => {
  setBgm('title');
  assert.equal(AC.instances.length, 1);
  const ctx = AC.instances[0];
  const [master] = [...ctx.destination.inputs];
  assert.ok(master);
  assert.equal(master.gain.valueAt(0), 0.35);
  assert.equal(master.inputs.size, 1);

  const [titleBus] = [...master.inputs];
  assert.equal(titleBus.gain.valueAt(0), 0);
  assert.ok(titleBus.gain.valueAt(0.375) > 0.5 && titleBus.gain.valueAt(0.375) < 0.8);
  assert.equal(titleBus.gain.valueAt(0.75), 1);

  // Melody MIDI 64 (~329.63 Hz) + Bass MIDI 48 (~130.81 Hz) scheduled into titleBus
  assert.equal(ctx.oscillators.length, 2);
  assert.ok(Math.abs(ctx.oscillators[0].frequency.value - 329.6276) < 0.05);
  assert.ok(Math.abs(ctx.oscillators[1].frequency.value - 130.8128) < 0.05);

  clock.advance(1500);
  // Calling setBgm with the same active track is a seamless no-op
  setBgm('title');
  assert.equal(master.inputs.size, 1);
  assert.equal([...master.inputs][0], titleBus);

  // Navigate title -> daily: both track buses run concurrently with opposite smooth envelopes
  const tSwitch = ctx.currentTime;
  setBgm('daily');
  assert.equal(master.inputs.size, 2);
  const dailyBus = [...master.inputs].find((b) => b !== titleBus);
  assert.ok(dailyBus);

  assert.ok(Math.abs(titleBus.gain.valueAt(tSwitch) - 1) < 0.01);
  assert.ok(titleBus.gain.valueAt(tSwitch + 0.55) > 0.4 && titleBus.gain.valueAt(tSwitch + 0.55) < 0.8);
  assert.equal(titleBus.gain.valueAt(tSwitch + 1.1), 0);

  assert.equal(dailyBus.gain.valueAt(tSwitch), 0);
  assert.ok(dailyBus.gain.valueAt(tSwitch + 0.55) > 0.4 && dailyBus.gain.valueAt(tSwitch + 0.55) < 0.8);
  assert.equal(dailyBus.gain.valueAt(tSwitch + 1.1), 1);

  // After crossfade finishes, titleBus and all its voices are completely disconnected
  clock.advance(1200);
  assert.equal(master.inputs.size, 1);
  assert.equal([...master.inputs][0], dailyBus);
  assert.equal(titleBus.outputs.size, 0);
  assert.equal(titleBus.inputs.size, 0);

  // Navigate daily -> boss -> ending cleanly
  setBgm('boss');
  assert.equal(master.inputs.size, 2);
  clock.advance(1200);
  assert.equal(master.inputs.size, 1);
  const [bossBus] = [...master.inputs];
  assert.notEqual(bossBus, dailyBus);
  assert.equal(dailyBus.outputs.size, 0);

  setBgm('ending');
  assert.equal(master.inputs.size, 2);
  clock.advance(1200);
  assert.equal(master.inputs.size, 1);
  assert.equal(bossBus.outputs.size, 0);

  // Navigate to silence
  setBgm('');
  clock.advance(800);
  assert.equal(master.inputs.size, 0);
  assert.equal(clock.tasks.size, 0);
});

test('fast repeated switches stay bounded, revive fading tracks smoothly, and leak no nodes', () => {
  setBgm('title');
  clock.advance(1000);
  const ctx = AC.instances[0];
  const [master] = [...ctx.destination.inputs];

  // 40 synchronous switches at the exact same timestamp
  const cycle = ['daily', 'boss', 'ending', 'title'];
  for (let i = 0; i < 40; i++) {
    setBgm(cycle[i % cycle.length]);
  }
  setBgm('boss');
  assert.ok(master.inputs.size <= 2);

  // 16 rapid staggered switches every 45ms (including revisiting fading tracks)
  const rapid = ['ending', 'daily', 'ending', 'boss', 'title', 'daily', 'boss', 'ending',
    'title', 'ending', 'daily', 'boss', 'daily', 'title', 'boss', 'ending'];
  for (const name of rapid) {
    setBgm(name);
    assert.ok(master.inputs.size <= 3);
    clock.advance(45);
  }

  // Settle crossfade: exactly 1 active track bus ('ending') remains
  clock.advance(1300);
  assert.equal(master.inputs.size, 1);
  for (const osc of ctx.oscillators) {
    if (osc.ended) assert.equal(osc.outputs.size, 0);
  }

  // Stop BGM and verify zero leaked GainNodes, OscillatorNodes, or timers
  setBgm('');
  clock.advance(800);
  assert.equal(master.inputs.size, 0);
  assert.equal(clock.tasks.size, 0);
  for (const g of ctx.gains) {
    if (g !== master) {
      assert.equal(g.outputs.size, 0);
      assert.equal(g.inputs.size, 0);
    }
  }
  for (const osc of ctx.oscillators) {
    assert.equal(osc.outputs.size, 0);
  }
});

test('document.hidden, mute toggles, and volume sliders stop/start and scale audio safely', () => {
  setBgm('daily');
  clock.advance(900);
  setBgm('boss');
  clock.advance(200);

  const ctx = AC.instances[0];
  const [master] = [...ctx.destination.inputs];
  assert.equal(master.inputs.size, 2);

  // Adjusting BGM slider mid-crossfade scales master without breaking dual track buses
  setAudioPref({ bgm_volume: 0.7 });
  assert.equal(master.inputs.size, 2);
  clock.advance(80);
  assert.ok(Math.abs(master.gain.valueAt(ctx.currentTime) - 0.7) < 0.001);

  // Trigger multi-note SFX right before tab becomes hidden
  play('unlock');
  assert.ok(ctx.destination.inputs.size > 1);

  // Hiding document stops all BGM buses, in-flight SFX, and timers immediately
  doc.hidden = true;
  doc.emit('visibilitychange');
  assert.equal(master.inputs.size, 0);
  assert.equal(clock.tasks.size, 0);
  assert.equal(master.gain.valueAt(ctx.currentTime), 0);
  assert.equal(ctx.destination.inputs.size, 1);

  const oscBeforeHiddenCalls = ctx.oscillators.length;
  play('good');
  playBlip('excited');
  assert.equal(ctx.oscillators.length, oscBeforeHiddenCalls);

  // Returning to visible resumes desired track gently at user's slider volume
  doc.hidden = false;
  doc.emit('visibilitychange');
  assert.equal(master.inputs.size, 1);
  const [resumedBus] = [...master.inputs];
  assert.equal(resumedBus.gain.valueAt(ctx.currentTime), 0);
  clock.advance(800);
  assert.equal(resumedBus.gain.valueAt(ctx.currentTime), 1);
  assert.ok(Math.abs(master.gain.valueAt(ctx.currentTime) - 0.7) < 0.001);

  // Dragging BGM slider to 0 stops BGM; raising slider restarts cleanly
  setAudioPref({ bgm_volume: 0 });
  assert.equal(master.inputs.size, 0);
  assert.equal(clock.tasks.size, 0);
  assert.equal(master.gain.valueAt(ctx.currentTime), 0);

  setAudioPref({ bgm_volume: 0.25 });
  assert.equal(master.inputs.size, 1);
  clock.advance(80);
  assert.ok(Math.abs(master.gain.valueAt(ctx.currentTime) - 0.25) < 0.001);

  // Disabling BGM toggle stops BGM completely
  setAudioPref({ bgm_enabled: false });
  assert.equal(master.inputs.size, 0);
  assert.equal(clock.tasks.size, 0);

  // SFX slider scaling and 0-volume / mute suppression
  setAudioPref({ sfx_volume: 0 });
  const countAtZero = ctx.oscillators.length;
  play('good');
  clock.advance(60);
  playBlip('excited');
  assert.equal(ctx.oscillators.length, countAtZero);

  setAudioPref({ sfx_volume: 0.2 });
  play('click');
  function clickPeak() {
    const [start, peak] = ctx.gains.at(-1).gain.events;
    assert.equal(start.value, 0);
    assert.equal(peak.type, 'linear');
    assert.ok(Math.abs(peak.time - start.time - 0.004) < 0.00001);
    return peak.value;
  }
  const gainLow = clickPeak();

  setAudioPref({ sfx_volume: 0.8 });
  play('click');
  const gainHigh = clickPeak();
  assert.ok(Math.abs(gainHigh / gainLow - 4) < 0.001);

  clock.advance(60);
  setAudioPref({ blip_enabled: false });
  const beforeMutedBlip = ctx.oscillators.length;
  playBlip('excited');
  assert.equal(ctx.oscillators.length, beforeMutedBlip);

  setAudioPref({ blip_enabled: true });
  playBlip('excited');
  assert.equal(ctx.oscillators.length, beforeMutedBlip + 1);
  assert.equal(state.sfx_volume, 0.8);
  clock.advance(100);
  setAudioPref({ blip_volume: 0 });
  playBlip('excited');
  assert.equal(ctx.oscillators.length, beforeMutedBlip + 1);
  setAudioPref({ blip_volume: 0.25 });
  playBlip('excited');
  const quiet = clickPeak();
  clock.advance(100);
  setAudioPref({ blip_volume: 1 });
  playBlip('excited');
  assert.ok(Math.abs(clickPeak() / quiet - 4) < 0.001);
  play('click');
  assert.equal(clickPeak(), gainHigh);

  // Disabling blips stops in-flight blip oscillators immediately without cutting active SFX
  setAudioPref({ blip_enabled: true, blip_volume: 0.7, sfx_enabled: true, sfx_volume: 0.8 });
  clock.advance(100);
  play('unlock');
  const sfxInputs = ctx.destination.inputs.size;
  playBlip('excited');
  assert.equal(ctx.destination.inputs.size, sfxInputs + 1);
  setAudioPref({ blip_enabled: false });
  assert.equal(ctx.destination.inputs.size, sfxInputs);
});

test('audio-blocked iOS and missing Web Audio support produce no errors or node leaks', async () => {
  // 1. Environment with no AudioContext or webkitAudioContext at all
  win.AudioContext = undefined;
  win.webkitAudioContext = undefined;
  globalThis.AudioContext = undefined;
  globalThis.webkitAudioContext = undefined;

  setBgm('title');
  setBgm('daily');
  play('good');
  playBlip('shy');
  win.emit('pointerdown');
  doc.hidden = true;
  doc.emit('visibilitychange');
  doc.hidden = false;
  doc.emit('visibilitychange');
  assert.equal(clock.tasks.size, 0);

  // 2. Environment where constructing AudioContext throws NotSupportedError
  const BrokenAC = createMockAudioContextClass({ throwOnConstruct: true });
  win.AudioContext = BrokenAC;
  globalThis.AudioContext = BrokenAC;
  setBgm('boss');
  play('bad');
  playBlip('panic');
  assert.equal(clock.tasks.size, 0);

  // 3. Audio-blocked iOS Safari (webkitAudioContext only, suspended + rejected resume until touchend)
  let unlocked = false;
  const BlockedIOS = createMockAudioContextClass({
    clock,
    initialState: 'suspended',
    onResume(c) {
      if (!unlocked) return Promise.reject(new Error('NotAllowedError'));
      c.state = 'running';
      c.emitStateChange();
      return Promise.resolve();
    },
  });
  win.AudioContext = undefined;
  globalThis.AudioContext = undefined;
  win.webkitAudioContext = BlockedIOS;
  globalThis.webkitAudioContext = BlockedIOS;

  setBgm('title');
  setBgm('daily');
  setBgm('ending');
  play('good');
  playBlip('excited');
  win.emit('pointerdown'); // blocked gesture on iOS must not permanently lock out later gestures
  await Promise.resolve();

  assert.equal(BlockedIOS.instances.length, 1);
  const iosCtx = BlockedIOS.instances[0];
  const [master] = [...iosCtx.destination.inputs];
  assert.equal(iosCtx.state, 'suspended');
  assert.equal(master.inputs.size, 0);
  assert.equal(iosCtx.oscillators.length, 0);
  assert.equal(clock.tasks.size, 0);

  // Subsequent allowed touchend gesture unlocks Web Audio and fades in current desired track ('ending')
  unlocked = true;
  win.emit('touchend');
  await Promise.resolve();
  assert.equal(iosCtx.state, 'running');
  assert.equal(master.inputs.size, 1);
  assert.ok(iosCtx.oscillators.length >= 1);

  // iOS audio interruption (e.g. phone call) pauses cleanly without fighting the OS
  unlocked = false;
  iosCtx.state = 'interrupted';
  iosCtx.emitStateChange();
  assert.equal(iosCtx.state, 'interrupted');
  assert.equal(master.inputs.size, 0);
  assert.equal(clock.tasks.size, 0);

  // Next allowed tap after interruption recovers playback cleanly
  unlocked = true;
  win.emit('click');
  await Promise.resolve();
  assert.equal(iosCtx.state, 'running');
  assert.equal(master.inputs.size, 1);
});
