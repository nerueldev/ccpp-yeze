// node --test tools/test_state.mjs (Node 22.7+)
import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import {
  state, fromDict, onChange, addReward, recordQuiz, markChapterCleared, setRouteLookup,
  setLast, setCheckpoint, loadAuto, saveAuto, saveSlot, loadSlot, slotSummary, importGodotSave,
  createBackup, restoreBackup, parseBackup,
} from '../webapp/js/state.js';

const store = new Map();
const auto = 'yeze_save_v1';
const slot = 'yeze_slot_1';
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

test('scene, read history and speed survive manual and auto saves', () => {
  const pos = { routeId: 'c_part1', chapterId: 'c_m1', scene: 3, page: 1, opening: true, ending: false };
  Object.assign(state, { story_position: pos, read_scenes: ['a', 'b'], text_speed: 0, auto_delay: 4000 });
  setCheckpoint(pos.routeId, pos.chapterId, 5);
  assert.ok(saveSlot(1));
  assert.equal(slotSummary(1).routeId, pos.routeId);
  assert.equal(slotSummary(1).chapterId, pos.chapterId);
  assert.equal(slotSummary(1).ending, false);
  state.story_position = { ...pos, opening: false, ending: true };
  assert.ok(saveSlot(2));
  assert.equal(slotSummary(2).ending, true);
  fromDict({ exp: 20 });
  assert.ok(loadSlot(1));
  assert.deepEqual(state.story_position, pos);
  assert.deepEqual(state.read_scenes, ['a', 'b']);
  assert.equal(state.text_speed, 0);
  assert.equal(state.auto_delay, 4000);
  assert.equal(state.last_node_idx, 5);
  assert.deepEqual(JSON.parse(store.get(auto)).story_position, pos);
  setLast('c_part1', 'c_m2');
  assert.equal(state.last_node_idx, 0);
  fromDict({ story_position: { ...pos, page: -1 }, text_speed: 12, auto_delay: -1, read_scenes: ['a', null, 'a'] });
  assert.equal(state.story_position, null);
  assert.deepEqual(state.read_scenes, ['a']);
  assert.equal(state.text_speed, 48);
  assert.equal(state.auto_delay, 2400);
});

test('a failed slot load never replaces progress or notifies the UI', () => {
  fromDict({ exp: 90, player_name: '슬롯' });
  assert.ok(saveSlot(1));
  fromDict({ exp: 140, player_name: '현재' });
  assert.ok(saveAuto());
  const before = JSON.stringify(state);
  const saved = store.get(auto);
  const old = localStorage.setItem;
  let changes = 0;
  const off = onChange(() => changes++);
  try {
    localStorage.setItem = () => { throw new Error('quota'); };
    assert.equal(loadSlot(1), false);
    assert.equal(changes, 0);
    assert.equal(JSON.stringify(state), before);
    assert.equal(store.get(auto), saved);
  } finally {
    localStorage.setItem = old;
    off();
  }
  assert.ok(loadSlot(1));
  assert.equal(state.player_name, '슬롯');
  assert.equal(JSON.parse(store.get(auto)).exp, 90);
});

test('damaged slots cannot reset current progress or overwrite auto-save', () => {
  recordQuiz('q', 0, true);
  const saved = store.get(auto);
  for (const invalid of ['null', '[]', '42', '{}', '{"other":true}', '{']) {
    store.set(slot, invalid);
    assert.equal(slotSummary(1), null);
    assert.equal(loadSlot(1), false);
    assert.equal(state.exp, 15);
    assert.equal(store.get(auto), saved);
  }
  store.set(slot, JSON.stringify({ affection: 'bad', cleared_chapters: ['a', 'a', null] }));
  assert.equal(slotSummary(1).affection, 20);
  assert.equal(slotSummary(1).cleared, 1);
});

test('legacy correct quiz cannot award EXP twice after a mistake and reload', () => {
  fromDict({ exp: 15, answered_quizzes: { q: { correct: true, chosen: 2 } }, wrong_ids: ['q'] });
  assert.deepEqual(state.wrong_ids, []);
  recordQuiz('q', 0, false);
  recordQuiz('q', 1, false);
  assert.ok(loadAuto());
  assert.deepEqual(state.wrong_ids, ['q']);
  recordQuiz('q', 2, true);
  assert.equal(state.exp, 15);
  assert.deepEqual(state.wrong_ids, []);
  fromDict({ answered_quizzes: { q: { correct: false, chosen: 1 } } });
  assert.ok(state.has_started);
});

test('chapter and CG unlock once, affection events reflect real gain at cap', () => {
  setRouteLookup(() => ({ chapters: [{ id: 'a' }] }));
  fromDict({ affection: 99 });
  const gains = [];
  const off = onChange(ev => { if (ev.affection) gains.push(ev.affection); });
  markChapterCleared('a', 'r');
  assert.ok(loadAuto());
  markChapterCleared('a', 'r');
  addReward(0, 3);
  off();
  assert.deepEqual(state.unlocked_cgs, ['r']);
  assert.equal(state.exp, 60);
  assert.equal(state.affection, 100);
  assert.deepEqual(gains, [1]);
});

test('unavailable storage warns once per outage and resumes after recovery', () => {
  let warnings = 0;
  const off = onChange(ev => { if (ev.saveError) warnings++; });
  const write = localStorage.setItem;
  for (let i = 1; i <= 2; i++) {
    localStorage.setItem = () => { throw new Error('quota'); };
    assert.equal(saveAuto(), false);
    assert.equal(saveAuto(), false);
    assert.equal(warnings, i);
    localStorage.setItem = write;
    assert.ok(saveAuto());
  }
  off();
});

test('Godot migration reads exact byte ranges and leaves existing web saves intact', async () => {
  const entries = [auto, slot, 'yeze_slot_2'].map(key => {
    const bytes = new TextEncoder().encode('x{"exp":50}x');
    return { key: '/userfs/' + key + '.json', value: { contents: bytes.subarray(1, -1) } };
  });
  const db = {
    objectStoreNames: { contains: () => true },
    transaction: () => ({ objectStore: () => ({ openCursor() {
      const cur = {};
      let i = 0;
      function step() {
        cur.result = i < entries.length ? { ...entries[i++], continue: step } : null;
        cur.onsuccess();
      }
      queueMicrotask(step);
      return cur;
    } }) }),
    close() {},
  };
  globalThis.window = globalThis;
  globalThis.indexedDB = { open() {
    const req = { result: db };
    queueMicrotask(() => req.onsuccess());
    return req;
  } };
  recordQuiz('q', 1, true);
  saveSlot(1);
  assert.ok(await importGodotSave(true));
  assert.equal(slotSummary(1).exp, 15);
  assert.equal(slotSummary(2).exp, 50);
  assert.equal(JSON.parse(store.get(auto)).exp, 15);
  store.delete(auto);
  assert.ok(await importGodotSave(false));
  assert.equal(state.exp, 50);
});

test('quota error in any backup write rolls back previous writes and live state', () => {
  recordQuiz('test', 2, true);
  for (const n of [1,2,3]) saveSlot(n);
  const backup = createBackup();
  fromDict({ player_name: 'original', exp: 88 });
  saveAuto();
  store.delete('yeze_slot_2');
  saveSlot(1);
  const original = new Map(store);
  const write = localStorage.setItem;
  for (let at = 1; at <= 4; at++) {
    let writes = 0;
    localStorage.setItem = (key, value) => {
      if (++writes === at) throw new Error('full');
      write(key, value);
    };
    assert.throws(() => restoreBackup(backup), /full/);
    assert.deepEqual(store, original);
    assert.equal(state.exp, 88);
  }
});

test('backup rejects partial progress and invalid review fields', () => {
  recordQuiz('q', 2, true);
  const file = createBackup();
  file.auto.answered_quizzes.q.due = 'bad';
  assert.throws(() => parseBackup(JSON.stringify(file)));
  file.auto = { exp: 22 };
  assert.throws(() => parseBackup(JSON.stringify(file)));
});
