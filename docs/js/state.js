// Player progress, rewards, checkpoints, audio settings and saves (localStorage).
// Rules: affection never goes down, first-ever correct answer rewards ONCE.
import { nextReview } from './review.js?v=dd56d69651';
import { decodeActivity, noteAttempt } from './activity.js?v=dd56d69651';

const AUTO_KEY = 'yeze_save_v1';
const SLOT_KEY = (n) => `yeze_slot_${n}`;
const ABSENT = Symbol('absent');
const listeners = new Set();

const fresh = () => ({
  affection: 20,
  exp: 0,
  cleared_chapters: [],
  cleared_routes: [],
  unlocked_cgs: [],
  answered_quizzes: {}, // qid -> { chosen, correct, rewarded }
  wrong_ids: [],
  boss_best: { c_mid: 0, c_boss: 0, cpp_mid: 0, cpp_boss: 0 },
  seen_exprs: ['neutral', 'soft_smile'],
  has_started: false,
  last_route_id: 'c_part1',
  last_chapter_id: 'c_m1',
  last_node_idx: 0,
  story_position: null,
  read_scenes: [],
  bond_read: [],
  text_speed: 48,
  auto_delay: 2400,
  sfx_enabled: true,
  bgm_enabled: true,
  blip_enabled: true,
  blip_volume: 0.7,
  sfx_volume: 0.75,
  bgm_volume: 0.35,
  auto_advance: false,
  player_name: '',
});

export const state = fresh();
let routeLookup = () => null; // set by data.js: route id -> route data
let saveWarned = false;
let conflictWarned = false;
let lastAutoRaw = null; // null = untracked (unit-test fromDict), ABSENT = observed missing, string = last read/written JSON
let staleSession = false;
let storageBound = false;

export function setRouteLookup(fn) { routeLookup = fn; }
export function onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }
const emit = (ev = {}) => listeners.forEach((fn) => fn(ev));

function bindStorageSync() {
  if (storageBound || typeof window === 'undefined' || typeof window.addEventListener !== 'function') return;
  storageBound = true;
  window.addEventListener('storage', (e) => {
    if (e.key !== AUTO_KEY || e.newValue === lastAutoRaw) return;
    // Another tab modified progress; keep this tab marked stale until reload/restore.
    staleSession = true;
    conflictWarned = false;
  });
}
bindStorageSync();

const strArr = (v) => (Array.isArray(v) ? [...new Set(v.filter((s) => typeof s === 'string' && s))] : []);
const isDict = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const count = (v, fallback = 0) => {
  const n = typeof v === 'string' && /^\d+$/.test(v) ? Number(v) : v;
  return Number.isSafeInteger(n) ? Math.max(0, n) : fallback;
};
const clamp01 = (v, fb) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : fb;
};

// Exam history is OPTIONAL: saves and v1 backups made before it existed have no
// `exam_history` key, and must keep that exact shape (parseBackup compares strictly).
const EXAM_ROUTES = ['c_part1', 'c_part2', 'cpp_part1', 'cpp_part2'];
const EXAM_HISTORY_MAX = 40;
const EXAM_MIN_AT = 1e12; // milliseconds (2001-09-09); rejects second-based timestamps
const EXAM_MAX_AT = 8640000000000000; // largest valid Date
const examKey = (r) => `${r.routeId}@${r.at}`;

// Returns a normalized copy, or null when any field is out of range.
function examRecord(r) {
  if (!isDict(r)) return null;
  const { routeId, at, correct, total, answered, seconds } = r;
  if (!EXAM_ROUTES.includes(routeId)) return null;
  if (!Number.isSafeInteger(at) || at < EXAM_MIN_AT || at > EXAM_MAX_AT) return null;
  if (total !== 10 && total !== 20) return null;
  if (!Number.isSafeInteger(correct) || !Number.isSafeInteger(answered) ||
      correct < 0 || correct > answered || answered > total) return null;
  if (typeof seconds !== 'number' || !Number.isFinite(seconds) || seconds < 0) return null;
  return { routeId, at, correct, total, answered, seconds: seconds || 0 };
}

// Valid records only, first copy of each (route, time) kept, newest first, capped.
function examHistory(list) {
  const seen = new Set();
  const out = [];
  for (const raw of Array.isArray(list) ? list : []) {
    const rec = examRecord(raw);
    if (!rec || seen.has(examKey(rec))) continue;
    seen.add(examKey(rec));
    out.push(rec);
  }
  return out.sort((a, b) => b.at - a.at).slice(0, EXAM_HISTORY_MAX);
}

// Decode before touching live progress. Godot v1 lacks several web-only fields.
function decodeSave(d) {
  const next = fresh();
  if (!isDict(d) || ![...Object.keys(next), 'exam_history', 'activity'].some((key) => Object.hasOwn(d, key))) {
    throw new Error('Invalid Yeze save');
  }
  next.affection = Math.min(100, count(d.affection, next.affection));
  next.exp = count(d.exp);
  next.cleared_chapters = strArr(d.cleared_chapters);
  next.cleared_routes = strArr(d.cleared_routes);
  next.unlocked_cgs = strArr(d.unlocked_cgs);
  const rawAq = isDict(d.answered_quizzes) ? d.answered_quizzes : {};
  for (const [qid, rec] of Object.entries(rawAq)) {
    if (!isDict(rec) || typeof rec.correct !== 'boolean' || !qid || qid === '__proto__') continue;
    const correct = rec.correct;
    // Backfill `rewarded` for legacy saves where `correct` implied already rewarded.
    const rewarded = correct || rec.rewarded === true;
    const attempts = count(rec.attempts);
    const due = count(rec.due);
    next.answered_quizzes[qid] = { chosen: rec.chosen === -1 ? -1 : count(rec.chosen, -1), correct, rewarded,
      recovered: rec.recovered === true, attempts, hits: Math.min(attempts, count(rec.hits)), level: correct ? Math.min(5, count(rec.level)) : 0,
      due: due <= 8640000000000000 ? due : 0 };
  }
  next.wrong_ids = strArr(d.wrong_ids).filter((id) => !next.answered_quizzes[id]?.correct);
  // Some imported saves only carry the wrong-answer list.
  for (const id of next.wrong_ids) {
    if (!next.answered_quizzes[id]) next.answered_quizzes[id] = {
      chosen: -1, correct: false, rewarded: false, recovered: false, attempts: 0, hits: 0, level: 0, due: 0,
    };
  }
  for (const k of Object.keys(next.boss_best)) next.boss_best[k] = count(d.boss_best?.[k]);
  next.seen_exprs = strArr([...next.seen_exprs, ...strArr(d.seen_exprs)]);
  next.has_started = d.has_started === true || next.cleared_chapters.length > 0 || next.exp > 0 ||
    Object.keys(next.answered_quizzes).length > 0 || next.wrong_ids.length > 0;
  for (const key of ['last_route_id', 'last_chapter_id']) {
    if (typeof d[key] === 'string' && d[key]) next[key] = d[key];
  }
  next.last_node_idx = count(d.last_node_idx);
  const pos = d.story_position;
  if (isDict(pos) && typeof pos.routeId === 'string' && pos.routeId &&
      typeof pos.chapterId === 'string' && pos.chapterId &&
      Number.isSafeInteger(pos.scene) && pos.scene >= 0 &&
      Number.isSafeInteger(pos.page) && pos.page >= 0) {
    next.story_position = { routeId: pos.routeId, chapterId: pos.chapterId, scene: pos.scene,
      page: pos.page, opening: pos.opening === true, ending: pos.ending === true };
    if (pos.ending === true && (pos.reply === 0 || pos.reply === 1)) next.story_position.reply = pos.reply;
    if (pos.ending === true && pos.finished === true) next.story_position.finished = true;
  }
  next.read_scenes = strArr(d.read_scenes);
  next.bond_read = strArr(d.bond_read);
  if (isDict(d.bond_choices)) {
    next.bond_choices = Object.fromEntries(Object.entries(d.bond_choices)
      .filter(([k, v]) => /^(0|35|55|75|100)$/.test(k) && (v === 0 || v === 1)));
  }
  if ([0, 28, 48, 76].includes(d.text_speed)) next.text_speed = d.text_speed;
  if ([1500, 2400, 4000].includes(d.auto_delay)) next.auto_delay = d.auto_delay;
  next.sfx_enabled = d.sfx_enabled !== false;
  next.bgm_enabled = d.bgm_enabled !== false;
  next.blip_enabled = d.blip_enabled !== false;
  next.blip_volume = clamp01(d.blip_volume, next.blip_volume);
  next.sfx_volume = clamp01(d.sfx_volume, next.sfx_volume);
  next.bgm_volume = clamp01(d.bgm_volume, next.bgm_volume);
  next.auto_advance = d.auto_advance === true;
  if (typeof d.player_name === 'string') next.player_name = d.player_name;
  // Absent stays absent so legacy saves and backups round-trip unchanged.
  if (Object.hasOwn(d, 'exam_history') && d.exam_history !== undefined) next.exam_history = examHistory(d.exam_history);
  if (Array.isArray(d.ending_replies)) {
    next.ending_replies = [...new Set(d.ending_replies.filter(k =>
      typeof k === 'string' && /^(c|cpp)_part[12]_[01]$/.test(k)))];
  }
  if (Object.hasOwn(d, 'activity')) next.activity = decodeActivity(d.activity);
  return next;
}

export function fromDict(d) {
  lastAutoRaw = null;
  staleSession = false;
  conflictWarned = false;
  applySave(decodeSave(d));
}

function applySave(next) {
  // Loading a save without history must not keep the previous save's records.
  if (!Object.hasOwn(next, 'exam_history')) delete state.exam_history;
  if (!Object.hasOwn(next, 'activity')) delete state.activity;
  if (!Object.hasOwn(next, 'bond_choices')) delete state.bond_choices;
  if (!Object.hasOwn(next, 'ending_replies')) delete state.ending_replies;
  Object.assign(state, next);
  emit();
}

export function toDict(source = state) {
  const d = JSON.parse(JSON.stringify(source));
  const now = new Date();
  const p = (n) => String(n).padStart(2, '0');
  d.saved_at = `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())} ${p(now.getHours())}:${p(now.getMinutes())}`;
  return d;
}

function writeAuto(dict, keepStale = false) {
  const raw = JSON.stringify(dict);
  localStorage.setItem(AUTO_KEY, raw);
  saveWarned = false;
  if (!keepStale) {
    lastAutoRaw = raw;
    staleSession = false;
    conflictWarned = false;
  }
  return true;
}

function hasAutoConflict() {
  if (staleSession) return true;
  if (lastAutoRaw === null) return false;
  try {
    const current = localStorage.getItem(AUTO_KEY);
    if (lastAutoRaw === ABSENT) return current !== null;
    return current !== lastAutoRaw;
  } catch (e) {
    return false;
  }
}

export function saveAuto(prefPatch = null) {
  try {
    if (hasAutoConflict()) {
      staleSession = true;
      // If another tab updated progress and this tab only changed a preference,
      // merge the preference onto the latest stored save while keeping this tab
      // marked stale so later saves never overwrite newer progress.
      if (prefPatch) {
        const currentRaw = localStorage.getItem(AUTO_KEY);
        if (currentRaw !== null) {
          const latest = decodeSave(JSON.parse(currentRaw));
          Object.assign(latest, prefPatch);
          return writeAuto(toDict(latest), true);
        }
      }
      if (!conflictWarned) {
        conflictWarned = true;
        emit({ saveConflict: true });
      }
      return false;
    }
    return writeAuto(toDict());
  } catch (e) {
    if (!saveWarned) {
      saveWarned = true;
      emit({ saveError: true });
    }
    return false;
  }
}

export function loadAuto() {
  try {
    const raw = localStorage.getItem(AUTO_KEY);
    if (raw !== null) {
      applySave(decodeSave(JSON.parse(raw)));
      lastAutoRaw = raw;
      staleSession = false;
      conflictWarned = false;
      return true;
    }
    lastAutoRaw = ABSENT;
    staleSession = false;
    conflictWarned = false;
  } catch (e) { /* ignore */ }
  return false;
}

export function saveSlot(n) {
  try { localStorage.setItem(SLOT_KEY(n), JSON.stringify(toDict())); return true; } catch (e) { return false; }
}

export function loadSlot(n) {
  try {
    const raw = localStorage.getItem(SLOT_KEY(n));
    if (!raw) return false;
    // Keep the current session intact if the browser refuses the auto-save.
    const next = decodeSave(JSON.parse(raw));
    writeAuto(toDict(next));
    applySave(next);
    return true;
  } catch (e) { return false; }
}

export function slotState(n) {
  let raw;
  try {
    raw = localStorage.getItem(SLOT_KEY(n));
  } catch (e) {
    return { status: 'unavailable', summary: null };
  }
  if (raw === null) return { status: 'empty', summary: null };
  try {
    const d = JSON.parse(raw);
    const saved = decodeSave(d);
    return {
      status: 'ok',
      summary: {
        affection: saved.affection, exp: saved.exp, cleared: saved.cleared_chapters.length,
        routeId: saved.story_position?.routeId ?? saved.last_route_id,
        chapterId: saved.story_position?.chapterId ?? saved.last_chapter_id,
        ending: saved.story_position?.ending ?? false,
        saved_at: typeof d.saved_at === 'string' ? d.saved_at : '', name: saved.player_name,
      },
    };
  } catch (e) {
    return { status: 'corrupt', summary: null };
  }
}

export function slotSummary(n) {
  return slotState(n).summary;
}

/**
 * The Godot build kept its save in the browser's IndexedDB (same site).
 * Imports auto-save if absent, AND also imports any unmigrated manual slots.
 * Bounded by timeoutMs so a blocked IndexedDB can never stall boot.
 */
export async function importGodotSave(hasWebAuto = false, timeoutMs = 2500) {
  if (typeof window === 'undefined' || !('indexedDB' in window)) return false;
  let expired = false;
  let timer = 0;
  let openedDb = null;
  let onTimeout = null;
  const deadline = timeoutMs > 0 ? Date.now() + timeoutMs : 0;
  const armTimeout = (cb) => {
    onTimeout = cb;
    if (!deadline || timer) return;
    const remain = Math.max(1, deadline - Date.now());
    timer = setTimeout(() => {
      expired = true;
      try { openedDb?.close(); } catch (e) { /* ignore */ }
      onTimeout?.();
    }, remain);
  };
  try {
    const db = await new Promise((res, rej) => {
      armTimeout(() => rej(new Error('timeout')));
      const r = indexedDB.open('/userfs');
      r.onsuccess = () => {
        openedDb = r.result;
        if (expired) {
          try { r.result.close(); } catch (e) { /* ignore */ }
          return;
        }
        res(r.result);
      };
      r.onerror = () => rej(r.error || new Error('open error'));
      r.onblocked = () => rej(new Error('blocked'));
      r.onupgradeneeded = () => {
        try { r.transaction.abort(); } catch (e) { /* ignore */ }
        rej(new Error('none'));
      };
    });
    if (expired) { try { db.close(); } catch (e) { /* ignore */ } return false; }
    if (!db.objectStoreNames.contains('FILE_DATA')) { db.close(); return false; }
    const found = {};
    await new Promise((res) => {
      let settled = false;
      let tx = null;
      const done = () => { if (!settled) { settled = true; res(); } };
      armTimeout(() => {
        try { tx?.abort?.(); } catch (e) { /* ignore */ }
        done();
      });
      if (expired) return done();
      try {
        tx = db.transaction('FILE_DATA', 'readonly');
        tx.onabort = done;
        tx.onerror = done;
        const cur = tx.objectStore('FILE_DATA').openCursor();
        cur.onsuccess = () => {
          if (expired) return done();
          const c = cur.result;
          if (!c) return done();
          const key = String(c.key);
          const m = /\/(yeze_save_v1|yeze_slot_\d)\.json$/.exec(key);
          if (m && c.value?.contents) found[m[1]] = c.value.contents;
          c.continue();
        };
        cur.onerror = done;
      } catch (e) {
        done();
      }
    });
    db.close();
    if (expired) return false;
    const dec = (bytes) => JSON.parse(new TextDecoder().decode(
      ArrayBuffer.isView(bytes) ? bytes : new Uint8Array(bytes)));
    let migratedSlots = false;
    for (const [k, v] of Object.entries(found)) {
      if (k.startsWith('yeze_slot_') && !localStorage.getItem(k)) {
        try {
          const slot = dec(v);
          decodeSave(slot);
          localStorage.setItem(k, JSON.stringify(slot));
          migratedSlots = true;
        } catch (e) { /* skip unusable slots */ }
      }
    }
    let migratedAuto = false;
    // Re-check storage right before writing so a save created in another tab during scan is never overwritten.
    if (!hasWebAuto && found.yeze_save_v1 && localStorage.getItem(AUTO_KEY) === null) {
      try {
        const next = decodeSave(dec(found.yeze_save_v1));
        writeAuto(toDict(next));
        applySave(next);
        migratedAuto = true;
      } catch (e) { /* keep live state untouched on decode or storage failure */ }
    }
    return migratedAuto || migratedSlots;
  } catch (e) { /* no Godot save or timed out */ }
  finally {
    onTimeout = null;
    if (timer) clearTimeout(timer);
  }
  return false;
}

const PREF_FLAGS = new Set(['text_speed', 'auto_delay', 'auto_advance', 'blip_enabled']);

export function setName(n) {
  state.player_name = String(n || '').trim().slice(0, 10);
  saveAuto();
  emit();
}

export function setFlag(key, val) {
  state[key] = val;
  saveAuto(PREF_FLAGS.has(key) ? { [key]: val } : null);
  emit({ flag: key });
}

export function setAudioPref(patch) {
  const clean = {};
  if ('sfx_enabled' in patch) clean.sfx_enabled = state.sfx_enabled = !!patch.sfx_enabled;
  if ('bgm_enabled' in patch) clean.bgm_enabled = state.bgm_enabled = !!patch.bgm_enabled;
  if ('blip_volume' in patch) clean.blip_volume = state.blip_volume = clamp01(patch.blip_volume, state.blip_volume);
  if ('blip_enabled' in patch) clean.blip_enabled = state.blip_enabled = !!patch.blip_enabled;
  if ('sfx_volume' in patch) clean.sfx_volume = state.sfx_volume = clamp01(patch.sfx_volume, state.sfx_volume);
  if ('bgm_volume' in patch) clean.bgm_volume = state.bgm_volume = clamp01(patch.bgm_volume, state.bgm_volume);
  saveAuto(clean);
  emit({ audio: true });
}

export function markExprSeen(expr) {
  if (!expr || state.seen_exprs.includes(expr)) return false;
  state.seen_exprs.push(expr);
  saveAuto();
  return true;
}

export function addReward(exp, aff) {
  const prevRank = rankTitle();
  state.exp += Math.max(0, exp);
  const gain = Math.max(0, Math.min(100 - state.affection, aff));
  state.affection += gain;
  const nextRank = rankTitle();
  const rankUp = nextRank !== prevRank ? nextRank : null;
  saveAuto();
  emit({ affection: gain, rankUp });
}

function applyAnswer(qid, chosen, ok) {
  noteAttempt(state.activity ??= decodeActivity(), qid);
  const prev = state.answered_quizzes[qid];
  const alreadyRewarded = !!prev?.rewarded;
  const recovered = !!prev?.recovered || (ok && prev?.correct === false);
  state.answered_quizzes[qid] = { chosen, correct: ok, rewarded: alreadyRewarded || ok, recovered, ...nextReview(prev, ok) };
  state.has_started = true;
  if (ok) {
    state.wrong_ids = state.wrong_ids.filter((x) => x !== qid);
  } else if (!state.wrong_ids.includes(qid)) {
    state.wrong_ids.push(qid);
  }
  return ok && !alreadyRewarded;
}

export function recordQuiz(qid, chosen, ok) {
  if (!qid) return;
  if (applyAnswer(qid, chosen, ok)) return addReward(15, 3);
  saveAuto();
  emit();
}

// Validate the whole paper before recording any answer. Save and notify once.
export function recordExam(paper, answers) {
  if (!paper.length || new Set(paper.map(q => q.id)).size !== paper.length ||
      paper.some(q => !q.id || !Number.isInteger(answers.get(q.id)) ||
        answers.get(q.id) < 0 || answers.get(q.id) >= q.choices.length)) {
    throw new Error('Invalid or incomplete paper');
  }
  let earned = 0;
  for (const q of paper) {
    const chosen = answers.get(q.id);
    if (applyAnswer(q.id, chosen, chosen === +q.answer_index)) earned++;
  }
  addReward(15 * earned, 3 * earned);
}

/**
 * Appends one finished exam to the optional history (newest first, max 40).
 * Throws on invalid input; returns false for a duplicate (same route and time)
 * or a record older than everything kept. Never changes rewards, bosses or CGs.
 */
export function saveExamResult(result) {
  const rec = examRecord(result);
  if (!rec) throw new Error('Invalid exam result');
  const list = examHistory(state.exam_history);
  if (list.some((r) => examKey(r) === examKey(rec))) return false;
  const next = examHistory([rec, ...list]);
  if (!next.some((r) => examKey(r) === examKey(rec))) return false;
  state.exam_history = next;
  saveAuto();
  emit({ examResult: { ...rec } });
  return true;
}

export function canUnlockRoute(rid) {
  if (!rid) return false;
  if (state.cleared_routes.includes(rid) || state.unlocked_cgs.includes(rid)) return true;
  const route = routeLookup(rid);
  const chs = route?.chapters || [];
  return chs.length > 0 && chs.every((ch) => state.cleared_chapters.includes(ch.id));
}

export function firstUnclearedChapter(rid) {
  const route = routeLookup(rid);
  const chs = route?.chapters || [];
  return chs.find((ch) => !state.cleared_chapters.includes(ch.id)) || null;
}

export function markChapterCleared(cid, rid) {
  state.has_started = true;
  if (cid && !state.cleared_chapters.includes(cid)) {
    state.cleared_chapters.push(cid);
    addReward(20, 4);
  }
  state.last_route_id = rid;
  state.last_chapter_id = cid;
  state.last_node_idx = 0;
  if (rid && canUnlockRoute(rid)) markRouteCleared(rid, true);
  else { saveAuto(); emit(); }
}

/** Returns true if the CG was newly unlocked. Guarded by canUnlockRoute unless forced (e.g. boss >= 70%). */
export function markRouteCleared(rid, force = false) {
  if (!rid) return false;
  if (!force && !canUnlockRoute(rid)) return false;
  let fresh_ = false;
  if (!state.cleared_routes.includes(rid)) state.cleared_routes.push(rid);
  if (!state.unlocked_cgs.includes(rid)) {
    state.unlocked_cgs.push(rid);
    fresh_ = true;
    addReward(40, 8);
  }
  saveAuto();
  emit({ cg: fresh_ ? rid : null });
  return fresh_;
}

export function setLast(rid, cid) {
  if (state.last_route_id !== rid || state.last_chapter_id !== cid) state.last_node_idx = 0;
  state.has_started = true;
  state.last_route_id = rid;
  state.last_chapter_id = cid;
  saveAuto();
}

export function setCheckpoint(rid, cid, nodeIdx) {
  state.has_started = true;
  state.last_route_id = rid;
  state.last_chapter_id = cid;
  state.last_node_idx = Math.max(0, parseInt(nodeIdx, 10) || 0);
  saveAuto();
}

export function routeProgress(route) {
  const chs = route?.chapters || [];
  return { done: chs.filter((c) => state.cleared_chapters.includes(c.id)).length, total: chs.length };
}

export function rankTitle() {
  const e = state.exp;
  if (e >= 800) return 'Lv.7 예외 없는 A+ 파트너 ♡';
  if (e >= 550) return 'Lv.6 C++ 아키텍트';
  if (e >= 380) return 'Lv.5 가상함수 마스터';
  if (e >= 240) return 'Lv.4 메모리 지배자';
  if (e >= 130) return 'Lv.3 포인터 생존자';
  if (e >= 50) return 'Lv.2 배열 개척자';
  return 'Lv.1 코딩 스튜디오 새내기';
}

export function recordBossScore(kind, score, total, routeId) {
  state.has_started = true;
  if (score > (state.boss_best[kind] || 0)) state.boss_best[kind] = score;
  let fresh_ = false;
  if (total > 0 && score / total >= 0.7 && routeId) fresh_ = markRouteCleared(routeId, true);
  addReward(score * 8, Math.min(10, Math.floor(score / 2)));
  return fresh_;
}

export function dropWrong(qid) {
  state.wrong_ids = state.wrong_ids.filter((x) => x !== qid);
  saveAuto();
  emit();
}

// Version 1 contains normalized snapshots. A portable import must not silently
// drop fields the way the more tolerant legacy Godot migration can.
function snapshot(d) {
  return { ...decodeSave(d), saved_at: typeof d.saved_at === 'string' ? d.saved_at : '' };
}

function sameData(a, b) {
  if (a === b) return true;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b)) return false;
  return Object.keys(a).length === Object.keys(b).length &&
    Object.keys(a).every(k => Object.hasOwn(b, k) && sameData(a[k], b[k]));
}

export function createBackup() {
  const auto = snapshot(toDict());
  const slots = [1, 2, 3].map(n => {
    const raw = localStorage.getItem(SLOT_KEY(n));
    return raw === null ? null : snapshot(JSON.parse(raw));
  });
  return { format: 'yeze', version: 1, auto, slots };
}

export function parseBackup(raw) {
  const file = JSON.parse(raw);
  if (file?.format !== 'yeze' || file.version !== 1 || !Array.isArray(file.slots) || file.slots.length !== 3)
    throw new Error('Unsupported Yeze backup');
  for (const d of [file.auto, ...file.slots.filter(s => s !== null)]) {
    const normalized = snapshot(d);
    // RC4 and older backups have no dialogue mix. Keep strict validation for
    // every supplied field, including the new volume when present.
    if (!Object.hasOwn(d, 'blip_volume')) delete normalized.blip_volume;
    if (!sameData(normalized, d)) throw new Error('Damaged Yeze backup');
    const r = routeLookup(d.last_route_id);
    if (r && !r.chapters.some(c => c.id === d.last_chapter_id)) throw new Error('Unknown chapter');
  }
  return file;
}

export function restoreBackup(file) {
  const { auto, slots } = parseBackup(JSON.stringify(file));
  const updates = [[AUTO_KEY, auto], ...slots.map((s,i) => [SLOT_KEY(i + 1), s])]
    .filter(([, d]) => d !== null)
    .map(([key,d]) => ({ key, old: localStorage.getItem(key), value: JSON.stringify(d) }));
  // Shrink first, grow last. Reverse order ensures rollback also fits quota.
  const growth = u => u.value.length - (u.old?.length || 0);
  updates.sort((a,b) => growth(a) - growth(b));
  const written = [];
  try {
    for (const u of updates) {
      localStorage.setItem(u.key, u.value);
      written.push(u);
    }
  } catch (error) {
    for (const u of written.reverse()) {
      if (u.old === null) localStorage.removeItem(u.key);
      else localStorage.setItem(u.key, u.old);
    }
    throw error;
  }
  const autoWrite = updates.find((u) => u.key === AUTO_KEY);
  applySave(decodeSave(auto));
  lastAutoRaw = autoWrite ? autoWrite.value : null;
  staleSession = false;
  saveWarned = false;
  conflictWarned = false;
}
