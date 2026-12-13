// Text helpers: the data's [b]/[color]/[code] markup → HTML, Korean josa,
// VN pagination, structured notes and C/C++ highlighting.
import { state } from './state.js?v=57e31bf59b';

export const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// Use the original index even when display order is shuffled in a boss battle.
export function choiceNote(q, index) {
  if (!Number.isInteger(index) || index === q.answer_index) return '';
  const key = q.choices[index];
  if (!q.choice_feedback || !Object.hasOwn(q.choice_feedback, key)) return '';
  return `<div class="choice-note"><b>내가 고른 보기</b> ${esc(key)}<br>${esc(q.choice_feedback[key])}</div>`;
}

// ── Names and josa ───────────────────────────────────────────
export const DEFAULT_NAME = '코더';
// [with final consonant, without]. Longest first.
const JOSA = [['이랑', '랑'], ['이야', '야'], ['이에요', '예요'], ['과', '와'], ['을', '를'], ['은', '는'], ['이', '가'], ['아', '야']];

export function hasFinalConsonant(word) {
  if (!word) return false;
  const c = word.charCodeAt(word.length - 1);
  if (c >= 0xac00 && c <= 0xd7a3) return (c - 0xac00) % 28 !== 0;
  return ['l', 'm', 'n', 'r', 'k', 'p', 't', '0', '1', '3', '6', '7', '8'].includes(word.slice(-1).toLowerCase());
}

export function displayName() {
  const n = (state.player_name || '').trim();
  return n || DEFAULT_NAME;
}

export function personalize(text, escapeBrackets = false) {
  text = String(text ?? '');
  if (!text.includes('{name}')) return text;
  const rawName = displayName();
  const fc = hasFinalConsonant(rawName);
  const nm = escapeBrackets ? rawName.replace(/[\[\]]/g, (c) => (c === '[' ? '[lb]' : '[rb]')) : rawName;
  const parts = text.split('{name}');
  let out = parts[0];
  for (let i = 1; i < parts.length; i++) {
    const rest = parts[i];
    let fixed = false;
    for (const pair of JOSA) {
      const form = pair.find((f) => rest.startsWith(f));
      if (form) {
        out += nm + (fc ? pair[0] : pair[1]) + rest.slice(form.length);
        fixed = true;
        break;
      }
    }
    if (!fixed) out += nm + rest;
  }
  return out;
}

// ── Markup ───────────────────────────────────────────────────
// Authoring palette → design tokens.
const COLOR_MAP = {
  '#34d399': 'code', '#38bdf8': 'code',
  '#f8fafc': 'emph', '#c4b5fd': 'emph',
  '#fb7185': 'warn', '#fbbf24': 'gold', '#f472b6': 'pink',
};
const TAG_RE = /\[(\/?)(b|code|color)(?:=(#[0-9a-fA-F]{3,8}))?\]|\[(lb|rb)\]/g;

/** Data markup → safe HTML. Unknown "[" stay literal (a[i], s[j]). */
export function fmt(src) {
  const s = personalize(src, true);
  let out = '';
  let last = 0;
  const stack = [];
  s.replace(TAG_RE, (m, close, tag, color, lbrb, idx) => {
    out += esc(s.slice(last, idx));
    last = idx + m.length;
    if (lbrb) { out += lbrb === 'lb' ? '[' : ']'; return m; }
    if (close) {
      // close the most recent matching tag
      const at = stack.lastIndexOf(tag);
      if (at >= 0) {
        while (stack.length > at) out += closeTag(stack.pop());
      }
      return m;
    }
    if (tag === 'b') out += '<b>';
    else if (tag === 'code') out += '<code>';
    else {
      const cls = COLOR_MAP[(color || '').toLowerCase()];
      out += cls ? `<span class="c-${cls}">` : `<span style="color:${esc(color || 'inherit')}">`;
    }
    stack.push(tag);
    return m;
  });
  out += esc(s.slice(last));
  while (stack.length) out += closeTag(stack.pop());
  return out;
}
const closeTag = (t) => (t === 'b' ? '</b>' : t === 'code' ? '</code>' : '</span>');

export function strip(src) {
  return personalize(src).replace(/\[(\/?b|\/?color[^\]]*|\/?code)\]/g, '').replace(/\[lb\]/g, '[').replace(/\[rb\]/g, ']');
}

// ── Pagination: long lines → short VN pages at sentence ends ─
// Measure the placeholder consistently even after a rename. Display formatting
// still resolves the actual name and Korean particle at render time.
const visibleLen = (s) => strip(s.replaceAll('{name}', DEFAULT_NAME)).length;

export function paginate(src, maxChars = 72) {
  src = String(src ?? '');
  if (visibleLen(src) <= maxChars) return [src];
  const pieces = [];
  let depth = 0;
  let cur = '';
  const n = src.length;
  for (let i = 0; i < n; i++) {
    const ch = src[i];
    if (ch === '[') {
      const m = /^\[(\/?)(b|code|color(?:=[^\]]*)?)\]/.exec(src.slice(i));
      if (m) {
        depth = m[1] ? Math.max(0, depth - 1) : depth + 1;
        cur += m[0];
        i += m[0].length - 1;
        continue;
      }
    }
    cur += ch;
    if ('.!?♡~'.includes(ch) && depth === 0) {
      while (i + 1 < n && '!?.~)♡'.includes(src[i + 1])) cur += src[++i];
      if (i + 1 >= n || src[i + 1] === ' ') {
        pieces.push(cur.trim());
        cur = '';
      }
    }
  }
  if (cur.trim()) pieces.push(cur.trim());
  const out = [];
  let page = '';
  for (const p of pieces) {
    const cand = page ? page + ' ' + p : p;
    if (page && visibleLen(cand) > maxChars) {
      out.push(page);
      page = p;
    } else page = cand;
  }
  if (page) out.push(page);
  return out;
}

// ── Structured notes (pipes → tables, bullets, headings) ────
function isHeading(line, plain) {
  if (plain.length > 40) return false;
  if (line.startsWith('[b]') && line.endsWith('[/b]') && line.split('[b]').length === 2) return true;
  return plain.startsWith('[X]') || plain.startsWith('[O]') || plain.endsWith(':');
}

function table(rows) {
  const parsed = rows.map((r) => r.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim()));
  const cols = Math.max(...parsed.map((r) => r.length));
  const grid = cols > 1 ? `1.15fr repeat(${cols - 1}, 1fr)` : '1fr';
  let h = '<div class="ntable">';
  parsed.forEach((r, ri) => {
    h += `<div class="nrow${ri === 0 ? ' head' : ''}" style="grid-template-columns:${grid}">`;
    for (let ci = 0; ci < cols; ci++) h += `<div class="ncell">${fmt(r[ci] ?? '')}</div>`;
    h += '</div>';
  });
  return h + '</div>';
}

export function noteBody(src) {
  const lines = String(src ?? '').replace(/\r\n/g, '\n').split('\n');
  let html = '';
  let rows = [];
  const flush = () => { if (rows.length) { html += table(rows); rows = []; } };
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;
    if (line.startsWith('|')) { rows.push(line); continue; }
    flush();
    const plain = strip(line).trim();
    if (line.startsWith('•') || line.startsWith('- ') || line.startsWith('· ')) {
      html += `<p class="nbullet">${fmt(line.slice(1).trim())}</p>`;
    } else if (isHeading(line, plain)) {
      html += `<p class="nhead">${fmt(line)}</p>`;
    } else {
      html += `<p>${fmt(line)}</p>`;
    }
  }
  flush();
  return `<div class="nbody">${html}</div>`;
}

// ── C / C++ highlighting ─────────────────────────────────────
const KW = new Set(('alignas auto bool break case catch char class const constexpr continue default delete do double ' +
  'else enum explicit extern false float for friend if inline int long namespace new noexcept NULL nullptr operator ' +
  'override private protected public return short signed sizeof static static_cast struct switch template this throw ' +
  'true try typedef typename union unsigned using virtual void while').split(' '));
const TYPES = new Set(('std string cout cin cerr endl ostream istream ifstream ofstream fstream vector sort greater ' +
  'for_each getline ios exception thread mutex lock_guard FILE printf scanf fopen fclose fscanf fprintf fread fwrite ' +
  'fseek ftell rewind feof fgetc malloc calloc realloc free strcpy strcmp strlen strtok size_t EOF SEEK_SET SEEK_CUR ' +
  'SEEK_END NODE').split(' '));

function hlLine(line) {
  if (line.trim().startsWith('#')) return `<span class="k-pp">${esc(line)}</span>`;
  let res = '';
  let i = 0;
  const n = line.length;
  while (i < n) {
    const ch = line[i];
    if (ch === '/' && line[i + 1] === '/') { res += `<span class="k-cm">${esc(line.slice(i))}</span>`; break; }
    if (ch === '"' || ch === "'") {
      let j = i + 1;
      while (j < n) {
        if (line[j] === '\\' && j + 1 < n) { j += 2; continue; }
        if (line[j] === ch) { j++; break; }
        j++;
      }
      res += `<span class="k-str">${esc(line.slice(i, j))}</span>`;
      i = j;
      continue;
    }
    if (/[A-Za-z_]/.test(ch)) {
      let j = i + 1;
      while (j < n && /\w/.test(line[j])) j++;
      const w = line.slice(i, j);
      res += KW.has(w) ? `<span class="k-kw">${w}</span>` : TYPES.has(w) ? `<span class="k-ty">${w}</span>` : w;
      i = j;
      continue;
    }
    if (/[0-9]/.test(ch)) {
      let j = i + 1;
      while (j < n && /[0-9.xXa-fA-FuUlL]/.test(line[j])) j++;
      res += `<span class="k-num">${line.slice(i, j)}</span>`;
      i = j;
      continue;
    }
    res += esc(ch);
    i++;
  }
  return res;
}

export const codeLine = hlLine;

export function codeBlock(code) {
  const lines = String(code ?? '').replace(/\r\n/g, '\n').split('\n').map(hlLine).join('\n');
  return `<pre class="code"><code>${lines}</code></pre>`;
}
