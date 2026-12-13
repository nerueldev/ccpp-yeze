// Game data: the same JSON files the Godot build uses.
import { setRouteLookup } from './state.js?v=dd56d69651';

const V = '?v=dd56d69651';
export const data = { meta: null, routes: [], byId: Object.create(null) };

export const EXPRESSIONS = ['neutral', 'soft_smile', 'smug', 'tease', 'laugh', 'excited', 'wink', 'lovestruck', 'shy',
  'bashful', 'thinking', 'focus', 'determined', 'proud', 'surprised', 'shocked', 'confused', 'puzzled', 'pout', 'sulk',
  'frustrated', 'angry', 'panic', 'teary', 'crying', 'welling', 'sleepy', 'dozing', 'relieved', 'blank', 'mischief', 'triumph'];
const EXPR_SET = new Set(EXPRESSIONS);
const LEGACY_MOOD = { default: 'neutral', happy: 'laugh', explain: 'thinking', error: 'panic' };

export const asset = (p) => String(p || '').replace(/^res:\/\//, '');

async function getJSON(path) {
  const r = await fetch(path + V);
  if (!r.ok) throw new Error(`${path}: ${r.status}`);
  return r.json();
}

export async function loadData() {
  data.meta = await getJSON('data/routes.json');
  data.routes = data.meta.routes || [];
  const full = await Promise.all(data.routes.map((r) => getJSON('data/' + asset(r.file).split('/').pop())));
  data.routes.forEach((r, i) => { data.byId[r.id] = { ...full[i], meta: r }; });
  // Shared quiz IDs have one authored set of explanations, even in story mode.
  for (const route of full) {
    for (const chapter of route.chapters) {
      const byId = new Map(chapter.quizzes.map(q => [q.id, q.choice_feedback]));
      for (const node of chapter.vn_nodes) {
        if (byId.has(node.quiz_id)) node.choice_feedback = byId.get(node.quiz_id);
      }
    }
  }
  setRouteLookup((id) => (typeof id === 'string' && Object.hasOwn(data.byId, id) ? data.byId[id] : null));
}

export const BOSSES = {
  c_mid: { name: 'C 중간고사 보스전', short: 'C 중간', route: 'c_part1' },
  c_boss: { name: 'C 기말고사 보스전', short: 'C 기말', route: 'c_part2' },
  cpp_mid: { name: 'C++ 중간고사 보스전', short: 'C++ 중간', route: 'cpp_part1' },
  cpp_boss: { name: 'C++ 기말고사 보스전', short: 'C++ 기말', route: 'cpp_part2' },
};

let bossData = null;
let codexData = null;
let quizIndex = null;

export async function loadBoss() {
  bossData = bossData || await getJSON('data/boss_battles.json');
  return bossData;
}

export async function loadCodex() {
  codexData = codexData || await getJSON('data/codex.json');
  return codexData;
}

/** Every quiz by id (route openings, chapter quizzes, story quizzes, bosses). */
export async function quizzes() {
  if (quizIndex) return quizIndex;
  const boss = await loadBoss();
  const idx = {};
  const fromNode = (n, label) => ({
    id: n.quiz_id, source_label: label, question: n.prompt, code: n.code || '', choices: n.choices || [],
    answer_index: n.answer_index || 0, explanation: n.explanation || '', npc_correct: n.react_correct || '', npc_wrong: n.react_wrong || '',
  });
  for (const r of data.routes) {
    const full = data.byId[r.id];
    const code = full.code || r.code || r.id;
    for (const n of full.opening || []) if (n.type === 'choice_quiz' && n.quiz_id) idx[n.quiz_id] = { ...fromNode(n, code + ' 오프닝'), routeId: r.id };
    for (const ch of full.chapters || []) {
      const label = `${code} · ${ch.short || ch.title || ''}`;
      const origin = { routeId: r.id, chapterId: ch.id };
      for (const q of ch.quizzes || []) idx[q.id] = { ...q, ...origin, source_label: label };
      for (const n of ch.vn_nodes || []) if (n.type === 'choice_quiz' && n.quiz_id && !idx[n.quiz_id]) idx[n.quiz_id] = { ...fromNode(n, label + ' 스토리'), ...origin };
    }
  }
  for (const [kind, list] of Object.entries(boss)) {
    for (const q of list) idx[q.id] = { ...q, routeId: BOSSES[kind]?.route, boss: true, source_label: BOSSES[kind]?.name || '보스전' };
  }
  quizIndex = idx;
  return idx;
}

export const route = (id) => (typeof id === 'string' && Object.hasOwn(data.byId, id) ? data.byId[id] : null);
export function chapter(rid, cid) {
  const chs = route(rid)?.chapters || [];
  return chs.find((c) => c.id === cid) || chs[0] || null;
}

export function face(id) {
  const e = EXPR_SET.has(id) ? id : (LEGACY_MOOD[id] || 'neutral');
  return `assets/characters/yeje/expr/${e}.png`;
}

// Warm the image cache so the face never blinks on change.
export function preloadFaces() {
  for (const e of EXPRESSIONS) { const i = new Image(); i.src = face(e); }
}

function hash(s) {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

/** Explicit `expr` wins; otherwise mood + keywords pick a fitting face. */
export function resolveExpr(node) {
  const ex = String(node.expr || '');
  if (EXPR_SET.has(ex)) return ex;
  const mood = String(node.mood || 'default');
  const t = String(node.text ?? node.prompt ?? '');
  const h = hash(t);
  const pick = (a) => a[h % a.length];
  const has = (...w) => w.some((x) => t.includes(x));
  switch (mood) {
    case 'error':
      if (has('에러', 'error', '컴파일')) return 'panic';
      if (has('함정', '경보', '감점', '주의')) return pick(['shocked', 'surprised']);
      if (has('아깝', '틀')) return pick(['teary', 'welling']);
      return pick(['frustrated', 'surprised', 'confused', 'pout']);
    case 'happy':
      if (has('정답', '완벽', '최고')) return pick(['excited', 'triumph', 'proud']);
      if (has('♡')) return pick(['wink', 'laugh', 'soft_smile']);
      return pick(['laugh', 'soft_smile', 'proud']);
    case 'explain':
      if (has('?')) return pick(['thinking', 'puzzled']);
      if (has('후훗', '흥')) return pick(['smug', 'tease']);
      if (has('반드시', '꼭', '절대')) return 'determined';
      return pick(['focus', 'thinking', 'neutral', 'soft_smile']);
  }
  return pick(['neutral', 'soft_smile']);
}
