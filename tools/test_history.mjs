// node --test tools/test_history.mjs (Node 22.7+)
import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import {
  state, fromDict, onChange, saveExamResult, saveAuto, loadAuto, saveSlot, loadSlot, slotSummary,
  createBackup, parseBackup, restoreBackup, setRouteLookup,
} from '../webapp/js/state.js';

const store = new Map();
const AUTO = 'yeze_save_v1';
const SLOT = (n) => `yeze_slot_${n}`;
const T0 = 1765526400000; // milliseconds
const rec = (patch = {}) => ({ routeId: 'c_part1', at: T0, correct: 7, total: 10, answered: 9, seconds: 312, ...patch });

// A complete v1 snapshot written before exam_history existed.
const legacy = () => ({
  affection: 25, exp: 30, cleared_chapters: ['c_m1'], cleared_routes: [], unlocked_cgs: [],
  answered_quizzes: {}, wrong_ids: [], boss_best: { c_mid: 0, c_boss: 0, cpp_mid: 0, cpp_boss: 0 },
  seen_exprs: ['neutral', 'soft_smile'], has_started: true, last_route_id: 'c_part1', last_chapter_id: 'c_m2',
  last_node_idx: 3, story_position: null, read_scenes: [], bond_read: [], text_speed: 48, auto_delay: 2400,
  sfx_enabled: true, bgm_enabled: true, blip_enabled: true, sfx_volume: 0.75, bgm_volume: 0.35,
  auto_advance: false, player_name: '예제', saved_at: '2026-01-02 03:04',
});

beforeEach(() => {
  store.clear();
  setRouteLookup(() => null);
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: key => store.get(key) ?? null,
    setItem: (key, value) => store.set(key, value),
    removeItem: key => store.delete(key),
  } });
  fromDict({ exp: 0 });
});

test('records newest first, persists, emits once and leaves rewards alone', () => {
  fromDict({ affection: 40, exp: 120, boss_best: { c_mid: 7 }, unlocked_cgs: ['c_part1'] });
  assert.equal(Object.hasOwn(state, 'exam_history'), false);
  const before = structuredClone(state);
  const events = [];
  const off = onChange(ev => events.push(ev));
  assert.equal(saveExamResult(rec()), true);
  assert.equal(events.length, 1);
  off();
  assert.deepEqual(state.exam_history, [rec()]);
  assert.deepEqual(JSON.parse(store.get(AUTO)).exam_history, [rec()]);
  assert.ok(saveExamResult(rec({ routeId: 'cpp_part2', at: T0 + 5000, total: 20, answered: 20, correct: 20, seconds: 0 })));
  assert.ok(saveExamResult(rec({ routeId: 'c_part2', at: T0 - 5000, seconds: 12.5 })));
  assert.ok(saveExamResult(rec({ routeId: 'cpp_part1', at: T0 + 1, correct: 0, answered: 0 })));
  assert.deepEqual(state.exam_history.map(r => r.at), [T0 + 5000, T0 + 1, T0, T0 - 5000]);
  const { exam_history, ...rest } = state;
  assert.deepEqual(rest, before);
  assert.deepEqual(JSON.parse(store.get(AUTO)).exam_history, exam_history);
});

test('duplicate results are ignored without saving or emitting', () => {
  assert.ok(saveExamResult(rec()));
  const saved = store.get(AUTO);
  let events = 0;
  const off = onChange(() => events++);
  assert.equal(saveExamResult(rec()), false);
  assert.equal(saveExamResult(rec({ correct: 1 })), false);
  off();
  assert.equal(events, 0);
  assert.equal(store.get(AUTO), saved);
  assert.equal(state.exam_history.length, 1);
  assert.ok(saveExamResult(rec({ routeId: 'c_part2' })));
  assert.equal(state.exam_history.length, 2);
});

test('keeps only the 40 most recent records', () => {
  for (let i = 0; i < 45; i++) assert.ok(saveExamResult(rec({ at: T0 + i * 1000 })));
  assert.equal(state.exam_history.length, 40);
  assert.equal(state.exam_history[0].at, T0 + 44000);
  assert.equal(state.exam_history[39].at, T0 + 5000);
  assert.equal(saveExamResult(rec({ at: T0 })), false);
  assert.equal(state.exam_history[39].at, T0 + 5000);
  assert.ok(saveExamResult(rec({ at: T0 + 20500 })));
  assert.equal(state.exam_history.length, 40);
  assert.equal(state.exam_history[39].at, T0 + 6000);
  assert.equal(JSON.parse(store.get(AUTO)).exam_history.length, 40);
});

test('invalid results throw and leave progress untouched', () => {
  const { seconds, ...missing } = rec();
  const bad = [
    undefined, null, [], 'c_part1', missing,
    rec({ routeId: 'c_mid' }), rec({ routeId: 'C_PART1' }), rec({ routeId: undefined }),
    rec({ at: 1765526400 }), rec({ at: T0 + 0.5 }), rec({ at: String(T0) }), rec({ at: -T0 }), rec({ at: 8.64e15 + 1 }),
    rec({ total: 15 }), rec({ total: '10' }), rec({ total: 0, answered: 0, correct: 0 }),
    rec({ correct: 10, answered: 9 }), rec({ answered: 11 }), rec({ correct: -1 }), rec({ correct: 1.5 }),
    rec({ answered: '9' }), rec({ seconds: -1 }), rec({ seconds: NaN }), rec({ seconds: Infinity }),
    rec({ seconds: '30' }), rec({ seconds: null }),
  ];
  let events = 0;
  const off = onChange(() => events++);
  for (const b of bad) assert.throws(() => saveExamResult(b), /Invalid exam result/, JSON.stringify(b));
  off();
  assert.equal(events, 0);
  assert.equal(Object.hasOwn(state, 'exam_history'), false);
  assert.equal(store.has(AUTO), false);
});

test('manual slots carry history and legacy slots stay byte-identical', () => {
  const legacyRaw = JSON.stringify(legacy());
  store.set(SLOT(1), legacyRaw);
  assert.ok(saveExamResult(rec()));
  assert.ok(saveSlot(2));
  assert.equal(store.get(SLOT(1)), legacyRaw);
  assert.equal(slotSummary(1).name, '예제');
  assert.ok(slotSummary(2));
  assert.ok(loadSlot(1));
  assert.equal(Object.hasOwn(state, 'exam_history'), false);
  assert.equal(state.exp, 30);
  assert.equal('exam_history' in JSON.parse(store.get(AUTO)), false);
  assert.ok(loadSlot(2));
  assert.deepEqual(state.exam_history, [rec()]);
  assert.deepEqual(JSON.parse(store.get(AUTO)).exam_history, [rec()]);
  assert.ok(loadSlot(1));
  assert.ok(saveExamResult(rec({ routeId: 'cpp_part1' })));
  assert.deepEqual(state.exam_history, [rec({ routeId: 'cpp_part1' })]);
  assert.equal(state.exp, 30);
  assert.equal(store.get(SLOT(1)), legacyRaw);
});

test('legacy auto-save loads without history and accepts new results', () => {
  store.set(AUTO, JSON.stringify(legacy()));
  assert.ok(loadAuto());
  assert.equal(Object.hasOwn(state, 'exam_history'), false);
  assert.equal(state.exp, 30);
  assert.ok(saveExamResult(rec({ routeId: 'c_part2' })));
  fromDict({ exp: 0 });
  assert.ok(loadAuto());
  assert.deepEqual(state.exam_history, [rec({ routeId: 'c_part2' })]);
  assert.equal(state.exp, 30);
  assert.equal(state.player_name, '예제');
});

test('damaged history inside a save is cleaned instead of rejecting the save', () => {
  const dirty = [rec({ at: T0 - 1 }), rec({ routeId: 'boss' }), 'junk', null,
    rec({ at: T0 + 1, extra: true }), rec({ at: T0 - 1, correct: 0 }), rec({ correct: 99 })];
  store.set(SLOT(1), JSON.stringify({ ...legacy(), exam_history: dirty }));
  assert.ok(loadSlot(1));
  assert.deepEqual(state.exam_history, [rec({ at: T0 + 1 }), rec({ at: T0 - 1 })]);
  assert.equal(state.exp, 30);
  store.set(SLOT(2), JSON.stringify({ ...legacy(), exam_history: 'bad' }));
  assert.ok(loadSlot(2));
  assert.deepEqual(state.exam_history, []);
  fromDict(legacy());
  assert.equal(Object.hasOwn(state, 'exam_history'), false);
});

test('v1 backups made before exam_history still parse and restore', () => {
  const old = { format: 'yeze', version: 1, auto: legacy(), slots: [legacy(), null, { ...legacy(), exp: 99 }] };
  assert.doesNotThrow(() => parseBackup(JSON.stringify(old)));
  assert.ok(saveExamResult(rec()));
  assert.ok(saveSlot(2));
  restoreBackup(old);
  assert.equal(Object.hasOwn(state, 'exam_history'), false);
  assert.equal(state.exp, 30);
  assert.equal(state.blip_volume, 0.7);
  const damaged = structuredClone(old);
  damaged.slots[0].blip_volume = 2;
  assert.throws(() => parseBackup(JSON.stringify(damaged)), /Damaged/);
  for (const key of [AUTO, SLOT(1), SLOT(3)]) assert.equal('exam_history' in JSON.parse(store.get(key)), false);
  assert.deepEqual(JSON.parse(store.get(SLOT(2))).exam_history, [rec()]);
  const again = createBackup();
  assert.equal('exam_history' in again.auto, false);
  assert.equal('exam_history' in again.slots[0], false);
  assert.doesNotThrow(() => parseBackup(JSON.stringify(again)));
});

test('backups round-trip history across auto and manual slots', () => {
  assert.ok(saveExamResult(rec()));
  assert.ok(saveExamResult(rec({ routeId: 'cpp_part2', at: T0 + 60000, total: 20, answered: 18, correct: 15, seconds: 1200.5 })));
  assert.ok(saveSlot(1));
  const json = JSON.stringify(createBackup());
  const history = structuredClone(state.exam_history);
  assert.deepEqual(parseBackup(json).auto.exam_history, history);
  fromDict({ exp: 5 });
  saveAuto();
  store.delete(SLOT(1));
  restoreBackup(JSON.parse(json));
  assert.deepEqual(state.exam_history, history);
  assert.deepEqual(JSON.parse(store.get(AUTO)).exam_history, history);
  assert.deepEqual(JSON.parse(store.get(SLOT(1))).exam_history, history);
});

test('malformed history records invalidate a backup without touching storage', () => {
  assert.ok(saveExamResult(rec()));
  assert.ok(saveExamResult(rec({ routeId: 'c_part2', at: T0 + 1000 })));
  assert.ok(saveSlot(1));
  const base = createBackup();
  const many = Array.from({ length: 41 }, (_, i) => rec({ at: T0 + (41 - i) * 1000 }));
  const cases = [
    h => { h[0].routeId = 'c_mid'; },
    h => { h[0].correct = '7'; },
    h => { h[0].correct = 10; },
    h => { h[0].total = 15; },
    h => { h[0].seconds = -1; },
    h => { h[0].at = Math.floor(h[0].at / 1000); },
    h => { h[0].extra = 1; },
    h => { delete h[0].seconds; },
    h => { h.push({ ...h[0] }); },
    h => { h.reverse(); },
    h => { h.splice(0, h.length, ...many); },
    h => { h.push('junk'); },
  ];
  const original = new Map(store);
  for (const [i, mutate] of cases.entries()) {
    for (const where of ['auto', 'slot']) {
      const file = structuredClone(base);
      mutate(where === 'auto' ? file.auto.exam_history : file.slots[0].exam_history);
      assert.throws(() => parseBackup(JSON.stringify(file)), /Damaged/, `case ${i} in ${where}`);
      assert.throws(() => restoreBackup(file));
      assert.deepEqual(store, original);
    }
  }
  for (const bad of ['bad', null, {}, 3]) {
    const file = structuredClone(base);
    file.auto.exam_history = bad;
    assert.throws(() => parseBackup(JSON.stringify(file)), /Damaged/);
  }
  assert.equal(state.exam_history.length, 2);
  assert.doesNotThrow(() => parseBackup(JSON.stringify(base)));
});
