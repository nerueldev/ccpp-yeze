// Game data: the same JSON files the Godot build uses.
import { setRouteLookup } from './state.js?v=065fe427e8';

const V = '?v=065fe427e8';
export const data = { meta: null, routes: [], byId: {} };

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
  setRouteLookup((id) => data.byId[id]);
}

export const route = (id) => data.byId[id];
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
