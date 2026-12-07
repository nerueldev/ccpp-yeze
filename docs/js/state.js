// Player progress, rewards and saves (localStorage). Same rules as the
// Godot version: affection never goes down, first correct answer rewards.
const AUTO_KEY = 'yeze_save_v1';
const SLOT_KEY = (n) => `yeze_slot_${n}`;
const listeners = new Set();

const fresh = () => ({
  affection: 20,
  exp: 0,
  cleared_chapters: [],
  cleared_routes: [],
  unlocked_cgs: [],
  answered_quizzes: {},
  wrong_ids: [],
  boss_best: { c_mid: 0, c_boss: 0, cpp_mid: 0, cpp_boss: 0 },
  last_route_id: 'c_part1',
  last_chapter_id: 'c_m1',
  sfx_enabled: true,
  auto_advance: false,
  player_name: '',
});

export const state = fresh();
let routeLookup = () => null; // set by data.js: route id → route data

export function setRouteLookup(fn) { routeLookup = fn; }
export function onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }
const emit = (ev = {}) => listeners.forEach((fn) => fn(ev));

const strArr = (v) => (Array.isArray(v) ? [...new Set(v.map(String).filter(Boolean))] : []);

export function fromDict(d) {
  const f = fresh();
  state.affection = Math.max(0, parseInt(d.affection ?? 20, 10) || 0);
  state.exp = Math.max(0, parseInt(d.exp ?? 0, 10) || 0);
  state.cleared_chapters = strArr(d.cleared_chapters);
  state.cleared_routes = strArr(d.cleared_routes);
  state.unlocked_cgs = strArr(d.unlocked_cgs);
  state.answered_quizzes = d.answered_quizzes && typeof d.answered_quizzes === 'object' ? d.answered_quizzes : {};
  state.wrong_ids = strArr(d.wrong_ids);
  state.boss_best = { ...f.boss_best };
  for (const k of Object.keys(state.boss_best)) state.boss_best[k] = parseInt(d.boss_best?.[k] ?? 0, 10) || 0;
  state.last_route_id = String(d.last_route_id || f.last_route_id);
  state.last_chapter_id = String(d.last_chapter_id || f.last_chapter_id);
  state.sfx_enabled = d.sfx_enabled !== false;
  state.auto_advance = !!d.auto_advance;
  state.player_name = String(d.player_name ?? '');
  emit();
}

export function toDict() {
  const d = JSON.parse(JSON.stringify(state));
  const now = new Date();
  const p = (n) => String(n).padStart(2, '0');
  d.saved_at = `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())} ${p(now.getHours())}:${p(now.getMinutes())}`;
  return d;
}

export function saveAuto() {
  try { localStorage.setItem(AUTO_KEY, JSON.stringify(toDict())); } catch (e) { /* private mode */ }
}

export function loadAuto() {
  try {
    const raw = localStorage.getItem(AUTO_KEY);
    if (raw) { fromDict(JSON.parse(raw)); return true; }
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
    fromDict(JSON.parse(raw));
    saveAuto();
    return true;
  } catch (e) { return false; }
}

export function slotSummary(n) {
  try {
    const d = JSON.parse(localStorage.getItem(SLOT_KEY(n)) || 'null');
    if (!d) return null;
    return { affection: d.affection ?? 20, exp: d.exp ?? 0, cleared: (d.cleared_chapters || []).length, saved_at: d.saved_at || '', name: d.player_name || '' };
  } catch (e) { return null; }
}

/**
 * The Godot build kept its save in the browser's IndexedDB (same site).
 * On the first visit here, bring that progress over so nothing is lost.
 */
export async function importGodotSave() {
  if (!('indexedDB' in window)) return false;
  try {
    const db = await new Promise((res, rej) => {
      const r = indexedDB.open('/userfs');
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
      r.onupgradeneeded = () => { r.transaction.abort(); rej(new Error('none')); };
    });
    if (!db.objectStoreNames.contains('FILE_DATA')) { db.close(); return false; }
    const found = {};
    await new Promise((res) => {
      const tx = db.transaction('FILE_DATA', 'readonly');
      const cur = tx.objectStore('FILE_DATA').openCursor();
      cur.onsuccess = () => {
        const c = cur.result;
        if (!c) return res();
        const key = String(c.key);
        const m = /\/(yeze_save_v1|yeze_slot_\d)\.json$/.exec(key);
        if (m && c.value?.contents) found[m[1]] = c.value.contents;
        c.continue();
      };
      cur.onerror = () => res();
    });
    db.close();
    const dec = (bytes) => JSON.parse(new TextDecoder().decode(new Uint8Array(bytes.buffer || bytes)));
    for (const [k, v] of Object.entries(found)) {
      if (k.startsWith('yeze_slot_') && !localStorage.getItem(k)) {
        try { localStorage.setItem(k, JSON.stringify(dec(v))); } catch (e) { /* ignore */ }
      }
    }
    if (found.yeze_save_v1) {
      fromDict(dec(found.yeze_save_v1));
      saveAuto();
      return true;
    }
  } catch (e) { /* no Godot save */ }
  return false;
}

export function setName(n) {
  state.player_name = String(n || '').trim().slice(0, 10);
  saveAuto();
  emit();
}

export function setFlag(key, val) {
  state[key] = val;
  saveAuto();
  emit();
}

export function addReward(exp, aff) {
  state.exp += Math.max(0, exp);
  const gain = Math.max(0, aff); // never penalize affection
  if (gain > 0) state.affection = Math.min(100, state.affection + gain);
  saveAuto();
  emit({ affection: gain });
}

export function recordQuiz(qid, chosen, ok) {
  if (!qid) return;
  const wasCorrect = !!state.answered_quizzes[qid]?.correct;
  state.answered_quizzes[qid] = { chosen, correct: ok };
  if (ok) {
    state.wrong_ids = state.wrong_ids.filter((x) => x !== qid);
    if (!wasCorrect) return addReward(15, 3);
  } else if (!state.wrong_ids.includes(qid)) {
    state.wrong_ids.push(qid);
  }
  saveAuto();
  emit();
}

export function markChapterCleared(cid, rid) {
  if (cid && !state.cleared_chapters.includes(cid)) {
    state.cleared_chapters.push(cid);
    addReward(20, 4);
  }
  state.last_route_id = rid;
  state.last_chapter_id = cid;
  const route = routeLookup(rid);
  const allDone = (route?.chapters || []).every((ch) => state.cleared_chapters.includes(ch.id));
  if (allDone && rid) markRouteCleared(rid);
  else { saveAuto(); emit(); }
}

/** Returns true if the CG was newly unlocked. */
export function markRouteCleared(rid) {
  if (!rid) return false;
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
  state.last_route_id = rid;
  state.last_chapter_id = cid;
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
  if (score > (state.boss_best[kind] || 0)) state.boss_best[kind] = score;
  let fresh_ = false;
  if (total > 0 && score / total >= 0.7 && routeId) fresh_ = markRouteCleared(routeId);
  addReward(score * 8, Math.min(10, Math.floor(score / 2)));
  return fresh_;
}

export function dropWrong(qid) {
  state.wrong_ids = state.wrong_ids.filter((x) => x !== qid);
  saveAuto();
  emit();
}
