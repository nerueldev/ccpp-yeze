import { epilogues } from './epilogues.js?v=652a12d789';
import { activityStats } from './activity.js?v=652a12d789';
// App shell: screens (title, hub, story, album), modals, toasts, routing.
import { data, BOSSES, loadData, route, chapter, face, asset, preloadFaces, resolveExpr, EXPRESSIONS } from './data.js?v=652a12d789';
import { state, onChange, loadAuto, importGodotSave, setName, saveSlot, loadSlot, slotState, routeProgress, rankTitle, setAudioPref } from './state.js?v=652a12d789';
import { esc, strip, personalize } from './text.js?v=652a12d789';
import { setBgm, play, playBlip } from './sound.js?v=652a12d789';
import { burstHearts, vibrate, screenFlash } from './fx.js?v=652a12d789';
import { openStory } from './story.js?v=652a12d789';
import { openExam } from './exam.js?v=652a12d789';
import { openDaily, dailyTitle } from './daily.js?v=652a12d789';
import { mountBackup } from './backup.js?v=652a12d789';
import { openReport, openReview, pendingCount } from './progress.js?v=652a12d789';
import { openBond, unlocked, unread, rememberedLines } from './bond.js?v=652a12d789';
import { openPractice, openBoss, openWrong, openCodex } from './screens.js?v=652a12d789';

let app = document.getElementById('app');
const BASE = ''; // site root (openbook/, legacy/)
let cleanup = null;
let leaveGuard = null; // set by screens with unsaved work (see nav.guard)
let shownHash = '';    // hash of the screen currently rendered
let pendingFromApp = false;

// ── Toasts ───────────────────────────────────────────────────
const toastBox = document.createElement('div');
toastBox.className = 'toasts';
toastBox.setAttribute('aria-live', 'polite');
document.body.appendChild(toastBox);
export function toast(msg, cls = '') {
  if (cls === 'rank' || cls === 'warn') toastBox.querySelector('.' + cls)?.remove();
  const t = document.createElement('div');
  t.className = 'toast ' + cls;
  t.textContent = msg;
  toastBox.appendChild(t);
  setTimeout(() => t.classList.add('out'), 2600);
  setTimeout(() => t.remove(), 3100);
  return t;
}
onChange((ev) => {
  if (ev.affection) {
    const previous = toastBox.querySelector('.heart');
    const amount = ev.affection + Number(previous?.dataset.amount || 0);
    previous?.remove();
    const latest = unlocked().at(-1);
    const opened = latest.at > state.affection - amount;
    toast('♡ +' + amount + (opened ? ' · 새 이야기 「' + latest.title + '」' : ''), 'heart').dataset.amount = amount;
  }
  if (ev.rankUp) { play('rankup'); screenFlash('rankup'); toast('★ 승급! ' + ev.rankUp, 'rank'); }
  if (ev.saveError) toast('저장 공간에 쓸 수 없어요 (개인정보 보호 모드 확인)', 'warn');
  if (ev.saveConflict) toast('다른 탭에서 학습 기록이 바뀌었어요. 새로고침해서 최신 기록을 불러와 주세요.', 'warn');
});

const nav = {
  hub: () => go('#/hub'),
  go: (h) => go(h),
  // Change the address without rebuilding the screen (tabs, chapter chips).
  replace: (h) => { history.replaceState(history.state, '', h); shownHash = location.hash; },
  base: BASE,
  // A screen may veto leaving (back button / hash change); fn returns true to allow.
  guard: (fn) => { leaveGuard = typeof fn === 'function' ? fn : null; },
  toast,
  onState: (fn) => onChange(fn),
};

// ── Modal ────────────────────────────────────────────────────
let closeSheet = null;
function modal(html, onMount) {
  closeSheet?.();
  const opener = document.activeElement;
  const m = document.createElement('dialog');
  m.className = 'modal';
  m.innerHTML = `<div class="sheet">${html}</div>`;
  m.setAttribute('aria-label', m.querySelector('h2')?.textContent || '이름 설정');
  document.body.appendChild(m);
  m.appendChild(toastBox);
  const close = () => {
    if (!m.isConnected) return;
    closeSheet = null;
    m.close();
    document.body.appendChild(toastBox);
    m.remove();
    if (opener?.isConnected) opener.focus({preventScroll:true});
  };
  closeSheet = close;
  let backdropDown = false;
  m.addEventListener('pointerdown', e => { backdropDown = e.target === m; });
  m.addEventListener('cancel', e => { e.preventDefault(); close(); });
  m.addEventListener('click', e => {
    const onBackdrop = e.target === m && backdropDown;
    backdropDown = false;
    if (onBackdrop || e.target.closest('[data-close]')) close();
  });
  onMount?.(m, close);
  m.showModal();
  requestAnimationFrame(() => m.classList.add('in'));
  return close;
}

function nameModal(first, then) {
  modal(`
    <div class="caps">${first ? 'NICE TO MEET YOU' : 'RENAME'}</div>
    <div class="nm-head"><img src="${face(first ? 'shy' : 'soft_smile')}" alt=""><p>${first ? '저기… 같이 공부하기 전에 이름 알려줄래? 대사에 이름을 넣어서 불러줄게!' : '새 이름으로 불러줄게. 뭐라고 부를까?'}</p></div>
    <form class="nm-form">
      <input aria-label="이름" name="nm" maxlength="10" autocomplete="nickname" enterkeyhint="done" placeholder="이름 (최대 10자)" value="${esc(state.player_name)}">
      <div class="mrow">
        ${first ? '<button type="button" class="btn ghost" data-skip>건너뛰기</button>' : '<button type="button" class="btn ghost" data-close>취소</button>'}
        <button class="btn primary">좋아!</button>
      </div>
      <p class="muted small">비워 두면 "코더"라고 부를게요.</p>
    </form>`, (m, close) => {
    const input = m.querySelector('input');
    input.autofocus = true;
    m.querySelector('form').addEventListener('submit', (e) => {
      e.preventDefault();
      setName(input.value);
      play('good');
      close();
      then?.();
    });
    m.querySelector('[data-skip]')?.addEventListener('click', () => { close(); then?.(); });
  });
}

function saveModal() {
  const render = () => [1, 2, 3].map((n) => {
    const st = slotState(n);
    const s = st.summary;
    const empty = st.status === 'empty';
    const corrupt = st.status === 'corrupt';
    const unavailable = st.status === 'unavailable';
    const location = s && [route(s.routeId)?.meta.code, s.ending ? '엔딩' : chapter(s.routeId, s.chapterId)?.short].filter(Boolean).join(' · ');
    const detail = s ? `${esc(s.saved_at)}<br>♡ ${s.affection}  ·  단원 ${s.cleared}`
      : corrupt ? '읽을 수 없는 기록이 들어 있어요'
      : unavailable ? '저장소를 확인할 수 없어요'
      : '비어 있음';
    return `<div class="slot${empty ? ' empty' : ''}">
      <div class="slot-t"><b>슬롯 ${n}${s ? ' · ' + esc(s.name || '코더') : corrupt ? ' · 손상된 기록' : ''}</b>
      ${location ? `<span>${esc(location)}</span>` : ''}
      <small>${detail}</small></div>
      <button class="btn small" data-save="${n}" aria-label="슬롯 ${n}에 저장" ${unavailable ? 'disabled' : ''}>저장</button>
      <button class="btn small ghost" aria-label="슬롯 ${n} 불러오기" data-load="${n}" ${s ? '' : 'disabled'}>불러오기</button></div>`;
  }).join('');
  modal(`<div class="caps">SAVE · LOAD</div><h2>세이브 슬롯</h2>
    <p class="muted small">진행은 자동 저장돼요. 슬롯은 따로 보관하고 싶을 때만 쓰면 돼요.</p>
    <div class="slots">${render()}</div><div class="backup"></div><div class="mrow"><button class="btn primary" data-close>닫기</button></div>`, (m, close) => {
    function restored(message) {
      selected = null;
      close();
      route_();
      app.querySelector('.study-next button')?.focus({ preventScroll:true });
      play('good');
      toast(message);
    }
    mountBackup(m, () => restored('백업 기록을 복원했어요.'));

    function apply(n, loading) {
      if (loading) {
        if (loadSlot(n)) restored(`슬롯 ${n}을 불러왔어요.`);
        else toast('슬롯을 읽을 수 없어요. 현재 진행은 유지했어요.', 'warn');
        return;
      }
      if (!saveSlot(n)) {
        play('bad');
        toast('저장하지 못했어요. 브라우저의 저장 공간과 개인정보 보호 설정을 확인해 주세요.', 'warn');
        return;
      }
      play('good');
      const slots = m.querySelector('.slots');
      slots.innerHTML = render();
      const button = slots.querySelector(`[data-save="${n}"]`);
      button.closest('.slot').classList.add('saved');
      button.focus({preventScroll:true});
      toast(`슬롯 ${n}에 저장했어요.`);
    }

    m.querySelector('.slots').addEventListener('click', e => {
      const button = e.target.closest('[data-save], [data-load]');
      if (!button || button.disabled) return;
      const loading = button.hasAttribute('data-load');
      const n = Number(button.dataset.load || button.dataset.save);
      const st = slotState(n);
      if (st.status === 'unavailable') {
        toast('저장소를 확인할 수 없어요. 브라우저 설정을 확인해 주세요.', 'warn');
        return;
      }
      if (st.status === 'empty') { apply(n, loading); return; }
      const record = st.summary;
      if (loading && !record) {
        toast('슬롯을 읽을 수 없어요. 현재 진행은 유지했어요.', 'warn');
        return;
      }
      const check = document.createElement('dialog');
      check.className = 'slot-confirm';
      check.setAttribute('aria-labelledby', 'slot-action');
      check.setAttribute('aria-describedby', 'slot-detail slot-warning');
      const detailHtml = record
        ? `${esc(record.name || '코더')} · 단원 ${record.cleared}개 완료<br>${esc(record.saved_at)}`
        : '읽을 수 없는 데이터가 저장되어 있어요.';
      check.innerHTML = `<div class="caps">SLOT 0${n}</div>
        <h3 id="slot-action">${loading ? '이 기록부터 이어갈까요?' : '이 기록을 덮어쓸까요?'}</h3>
        <div id="slot-detail">${detailHtml}</div>
        <p id="slot-warning">${loading ? '현재 자동 저장이 이 기록으로 바뀌어요. 지금 진행을 남기려면 먼저 다른 슬롯에 저장하세요.' : '이 슬롯에 있던 기록은 사라지고 지금 진행 상황이 저장돼요.'}</p>
        <div class="mrow"><button class="btn ghost" autofocus data-cancel>취소</button>
        <button class="btn primary" data-apply>${loading ? '불러오기' : '덮어쓰기'}</button></div>`;
      m.appendChild(check);
      check.onclose = () => {
        check.remove();
        if (!m.isConnected) return;
        button.focus({preventScroll:true});
        if (check.returnValue === 'apply') apply(n, loading);
      };
      check.querySelector('[data-cancel]').onclick = () => check.close();
      check.querySelector('[data-apply]').onclick = () => check.close('apply');
      check.showModal();
    });
  });
}

function audioModal() {
  const pct = (v) => Math.round((v ?? 0) * 100);
  const row = (key, label, hint, volKey) => `<div class="vol-row">
      <label class="vol-toggle"><input type="checkbox" role="switch" data-pref="${key}" ${state[key] ? 'checked' : ''}><span class="vt-sw" aria-hidden="true"></span>
        <span class="vt-t"><b>${label}</b><small>${hint}</small></span></label>
      ${volKey ? `<input class="vol-range" type="range" min="0" max="100" step="5" value="${pct(state[volKey])}" data-vol="${volKey}" aria-label="${label} 볼륨" aria-valuetext="${pct(state[volKey])}%" ${state[key] ? '' : 'disabled'}>
      <output class="vol-val">${pct(state[volKey])}%</output>` : ''}
    </div>`;
  modal(`<div class="caps">SOUND</div><h2>사운드 설정</h2>
    <p class="muted small">브라우저에서 바로 만들어지는 소리라 데이터를 쓰지 않아요.</p>
    <div class="vol-list">
      ${row('bgm_enabled', '배경 음악', '타이틀 · 일상 · 보스 · 엔딩 테마', 'bgm_volume')}
      ${row('sfx_enabled', '효과음', '버튼 · 정답 · 승급 효과음', 'sfx_volume')}
      ${row('blip_enabled', '대사 타이핑 소리', '효과음 크기에 맞춰 조절해요', 'blip_volume')}
    </div>
    <div class="mrow"><button type="button" class="btn ghost" data-preview>미리 듣기 ♪</button><button class="btn primary" data-close>닫기</button></div>`, (m) => {
    m.addEventListener('change', (e) => {
      const t = e.target;
      if (t.dataset.pref) {
        setAudioPref({ [t.dataset.pref]: t.checked });
        const range = t.closest('.vol-row').querySelector('.vol-range');
        if (range) range.disabled = !t.checked;
        play('click');
      }
    });
    m.addEventListener('input', (e) => {
      const t = e.target;
      if (!t.dataset.vol) return;
      t.setAttribute('aria-valuetext', t.value + '%');
      t.closest('.vol-row').querySelector('.vol-val').textContent = `${t.value}%`;
      setAudioPref({ [t.dataset.vol]: +t.value / 100 });
    });
    // Cancel delayed preview notes on close and before another preview.
    let timers = [];
    const silence = () => { timers.forEach(clearTimeout); timers = []; };
    m.addEventListener('close', silence);
    m.addEventListener('change', e => {
      if (e.target.dataset.vol === 'blip_volume') playBlip('soft_smile');
      if (e.target.dataset.vol === 'sfx_volume') play('click');
    });

    m.querySelector('[data-preview]').addEventListener('click', () => {
      play('good');
      silence();
      timers = [0, 100, 210, 320].map(d => setTimeout(() => {
        if (m.isConnected && m.open) playBlip('soft_smile');
      }, 380 + d));
    });
  });
}

// ── Title ────────────────────────────────────────────────────
function titleScreen() {
  setBgm('title');
  const total = data.routes.reduce((a, r) => a + (r.chapter_count || 0), 0);
  const progressed = state.has_started || state.cleared_chapters.length > 0;
  const last = chapter(state.last_route_id, state.last_chapter_id);
  const items = [];
  const menuIcons = {
    start: 'M4 4h6v6H4z M14 4h6v6h-6z M4 14h6v6H4z M14 14h6v6h-6z',
    album: 'M3 4h18v16H3z M3 16l5-5 5 5 3-3 5 5 M15 8a1 1 0 1 0 2 0 1 1 0 1 0-2 0',
    sound: 'M3 9h4l5-4v14l-5-4H3z M16 9q3 3 0 6 M19 6q6 6 0 12',
    rename: 'M4 20l1-5L16 4q1-1 2 0l2 2q1 1 0 2L9 19z M14 6l4 4 M13 20h8'
  };
  const canResume = progressed && last && !state.story_position?.finished;
  if (canResume) items.push(['continue', '이어하기', state.story_position?.ending ? '엔딩' : last.short, true]);
  items.push(['start', progressed ? '루트 선택' : '시작하기', 'C · C++ 중간/기말 4루트', !canResume]);
  items.push(['album', '추억 앨범', `CG ${state.unlocked_cgs.length} / 4  ·  표정 ${state.seen_exprs.length} / ${EXPRESSIONS.length}`, false]);
  items.push(['sound', '사운드 설정', '배경 음악 · 효과음 · 목소리', false]);
  if (state.player_name.trim()) items.push(['rename', '이름 바꾸기', state.player_name, false]);
  app.className = 'scr title';
  app.innerHTML = `
    <div class="hero"><img src="assets/characters/yeje/hero_yejechan.jpg" alt=""></div>
    <div class="fade"></div>
    <div class="stardust" aria-hidden="true">${Array.from({length: 16}, (_, i) =>
      `<i style="left:${(i * 47 + 6) % 98}%;top:${(i * 31 + 5) % 96}%;animation-delay:-${i * .73}s"></i>`).join('')}</div>
    <div class="t-content">
      <h1 class="logo" aria-label="C/C++ Yeze"><small>C / C++</small>Yeze<svg aria-hidden="true" viewBox="0 0 316 88" fill="none">
        <path d="M6 78 Q100 45 189 60 C239 67 286 77 303 45 C319 14 282 10 270 40 C273 9 237 7 246 34 Q254 53 286 72" stroke="currentColor" stroke-width="4" stroke-linecap="round"/>
        <path d="M224 0Q225 14 237 15Q225 17 224 30Q222 17 211 15Q222 14 224 0Z" fill="#fff3ff"/>
      </svg></h1>
      <p class="tagline">컴파일은 실패해도,<br>우리의 사랑은 예외 처리되지 않아.</p>
      <nav class="menu">${items.map(([k, l, h, p]) => `<button data-k="${k}" class="${p ? 'primary' : ''}"><span class="ml">${p ? '' : `<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${menuIcons[k]}"/></svg>`}${esc(l)}</span><span class="mh">${esc(h)}</span><span aria-hidden="true">›</span></button>`).join('')}</nav>
      <div class="title-track" aria-label="전체 학습 진도">${data.routes.map(r => {
        const chs = route(r.id).chapters;
        const done = chs.filter(ch => state.cleared_chapters.includes(ch.id)).length;
        return `<span title="${esc(r.code)} · ${done}/${chs.length}"><i style="width:${100*done/chs.length}%"></i></span>`;
      }).join('')}</div>
      <div class="stats"><span>♡ ${state.affection}</span><span>단원 ${state.cleared_chapters.length} / ${total}</span><span>오답노트 ${state.wrong_ids.length}</span></div>
    </div>`;
  app.querySelector('.menu').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const k = b.dataset.k;
    if (k === 'continue') { play('next'); go(`#/story/${state.last_route_id}/${state.last_chapter_id}`); }
    else if (k === 'start') {
      play('good');
      if (!state.player_name.trim()) nameModal(true, () => go('#/hub'));
      else go('#/hub');
    } else if (k === 'album') { play('click'); go('#/album'); }
    else if (k === 'sound') { play('click'); audioModal(); }
    else if (k === 'rename') { play('click'); nameModal(false, () => route_()); }
  });
  // Fade the bottom edge while more menu is hidden below (short phones).
  const tc = app.querySelector('.t-content');
  const syncFade = () => tc.classList.toggle('more', tc.scrollHeight - tc.clientHeight - tc.scrollTop > 4);
  tc.addEventListener('scroll', syncFade, { passive: true });
  window.addEventListener('resize', syncFade);
  requestAnimationFrame(syncFade);
  return () => window.removeEventListener('resize', syncFade);
}

// ── Hub ──────────────────────────────────────────────────────
let selected = null;

function defaultRoute() {
  const last = state.last_route_id;
  if (last && route(last) && !state.cleared_routes.includes(last)) return last;
  return data.routes.find((r) => !state.cleared_routes.includes(r.id))?.id || 'c_part1';
}

function routeCard(r, i) {
  const full = route(r.id);
  const prog = routeProgress(full);
  const open = r.id === selected;
  const cleared = state.cleared_routes.includes(r.id);
  const chs = (full.chapters || []).map((c) => {
    const done = state.cleared_chapters.includes(c.id);
    const solved = c.quizzes.filter(q => state.answered_quizzes[q.id]?.correct).length;
    const wrong = c.quizzes.filter(q => state.wrong_ids.includes(q.id)).length;
    return `<div class="chrow">
      <span class="mk ${done ? 'done' : ''}">${done ? '✓' : '·'}</span>
      <span class="ch-t"><b>${esc(c.short || '')}</b><small>${esc(c.subtitle || '')}</small>
        <button class="ch-quiz" data-sim="${r.id}/${c.id}/quiz">퀴즈 ${solved}/${c.quizzes.length}${wrong ? ` <em>오답 ${wrong}</em>` : ''} ›</button></span>
      <button class="tbtn" data-story="${r.id}/${c.id}">스토리</button>
      <button class="tbtn" data-sim="${r.id}/${c.id}/sim">실습</button></div>`;
  }).join('');
  return `<article class="rcard ${open ? 'open' : ''}" data-r="${r.id}" style="--accent:${esc(r.accent || '#9d85f2')}">
    <button class="rhead" data-sel="${r.id}" aria-expanded="${open}">
      <span class="num">${String(i + 1).padStart(2, '0')}</span>
      <span class="rt">
        <span class="caps tag">${esc((r.code || '').toUpperCase())}${r.exam ? `  ·  <em>${esc(r.exam)}</em>` : ''}</span>
        <b>${esc(r.title || '')}</b>
        <small>${esc(r.tagline || '')}</small>
      </span>
      <span class="rp"><span class="${cleared ? 'clear' : ''}">${cleared ? 'CLEAR' : `${prog.done} / ${prog.total}`}</span><i><s style="width:${prog.total ? (prog.done / prog.total) * 100 : 0}%"></s></i></span>
    </button>
    <div class="rbody">${chs}
      <div class="ractions">
        <button class="btn primary" data-story="${r.id}/${full.chapters?.[0]?.id || ''}/opening">▶ 처음부터 스토리</button>
        <button class="btn ghost" data-sim="${r.id}/${full.chapters?.[0]?.id || ''}/quiz">실습 · 퀴즈</button>
      </div>
    </div>
  </article>`;
}

function hubScreen() {
  setBgm('daily');
  selected = selected || defaultRoute();
  app.className = 'scr hub';
  const books = data.meta.openbooks || [];
  const finished = state.story_position?.finished;
  const last = !finished && state.has_started && chapter(state.last_route_id, state.last_chapter_id);
  const allClear = finished && data.routes.every(r => state.cleared_routes.includes(r.id));
  if (finished) selected = defaultRoute();
  const current = last ? route(state.last_route_id) : route(selected);
  const next = last || current.chapters[0];
  const label = state.story_position?.ending && last ? '엔딩' : next.short;
  const missed = next.quizzes.filter(q => state.wrong_ids.includes(q.id)).length;
  const today = activityStats(state.activity).count;
  const goal = state.activity?.goal ?? 5;
  const greeting = allClear ? '우리 벌써 네 루트를 다 끝냈어! 앨범에 가 볼까? 그때 다른 대답을 했다면 어땠을지도 궁금해 ♡'
    : finished ? `{name}, 다음 이야기는 「${current.meta.title}」이야. 첫 장면부터 같이 볼까?`
    : missed ? `{name}, 지난번에 헷갈렸던 ${missed}문제 기억나? 정답을 가려 뒀어. 같이 다시 풀어 보자 ♡`
    : last ? `{name}, 다시 왔구나! 읽던 곳에 책갈피를 꽂아 뒀어 ♡`
    : '{name}, 반가워! 첫 수업은 C부터 같이 시작해 볼까?';
  app.innerHTML = `
    <div class="h-hero">
      <img src="assets/characters/yeje/yeje_default.jpg" alt="">
      <div class="h-fade"></div>
    </div>
    <header class="h-top">
      <button class="tbtn" data-title>‹ 타이틀</button><span class="sp"></span>
      <button class="h-heart" data-bond></button>
      <button class="tbtn" data-save>저장</button>
      <button class="tbtn" data-sound>사운드</button>
    </header>
    <div class="h-scroll">
      <div class="h-stage"></div>
      <button class="bubble">
        <img src="${face('soft_smile')}" alt="">
        <span class="bt"><span class="bn">C++ 예제쨩 <small>탭해서 응원받기</small></span>
        <span class="bl">${esc(personalize(greeting))}</span></span>
      </button>
      <section class="h-list">
        <div class="caps">STUDY ROOM</div>
        <h2>${last ? '우리의 공부 기록' : '오늘은 어디부터 공부할까?'}</h2>
        <div class="rank">${esc(state.activity?.title || rankTitle())}  ·  ${state.exp} EXP  ·  ${state.cleared_chapters.length} / ${data.routes.reduce((n, r) => n + route(r.id).chapters.length, 0)}단원</div>
        <div class="study-next">
          ${allClear ? '<button data-album><span><small>MEMORY · 4 / 4</small><b>추억 앨범 다시 보기</b></span>♡</button>' : `<button data-story="${current.meta.id}/${next.id}${last ? '' : '/opening'}">
            <span><small>${esc(current.meta.code)} · ${last ? '이어서 읽기' : '첫 장면부터'}</small><b>${esc(label)}</b></span><span aria-hidden="true">▶</span>
          </button>`}
          ${missed ? `<button data-sim="${current.meta.id}/${next.id}/review">단원 오답 <b>${missed}</b></button>` :
            `<button data-wrong>오답노트 <b>${state.wrong_ids.length}</b></button>`}
        </div>
        <nav class="study-jump" aria-label="학습 바로가기">
          <button data-jump><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M4 5h1m4 0h11M4 12h1m4 0h11M4 19h1m4 0h11"/></svg>단원 선택</button>
          <button data-sim="${current.meta.id}/${next.id}/sim" aria-label="단원 실습 · ${esc(next.short)}"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="m7 7-5 5 5 5m10-10 5 5-5 5M14 4l-4 16"/></svg>단원 실습</button>
          <button data-codex><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M5 18V5a2 2 0 0 1 2-2h12v14H7a2 2 0 0 0 0 4h12M10 3v8l2-2 2 2V3"/></svg>코드 도감</button>
          <button data-book><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14"/></svg>오픈북</button>
        </nav>
        <div class="study-links">
          <button data-report>학습 기록 · 업적 <span>오늘 ${today}/${goal}문제</span><i aria-hidden="true" style="--done:${Math.min(100, today*100/goal)}%"></i></button>
          <button data-review>맞춤 복습 <span>확인 중…</span></button>
        </div>
        <button class="exam-link" data-exam><b>실전 모의고사</b><span>10·20문항 · 성적 기록 ›</span></button>
        <button class="exam-link daily-link" data-daily><b>오늘의 일상</b><span>${esc(dailyTitle())} ›</span></button>
        <div class="caps sec">단원 선택</div>
        <nav class="route-tabs" aria-label="시험 범위 빠른 선택">${data.routes.map((r, i) =>
          `<button data-sel="${r.id}" style="--accent:${esc(r.accent)}" aria-pressed="${selected === r.id}">${i < 2 ? 'C' : 'C++'} ${i % 2 ? '기말' : '중간'}</button>`).join('')}</nav>
        <div class="routes">${data.routes.map(routeCard).join('')}</div>
        <div class="caps sec">보스 도전</div>
        <div class="bosses">${Object.entries(BOSSES).map(([kind, b]) => `<button class="boss" data-boss="${kind}">
          <b>${esc(b.name)}</b><small>최고 정답 ${state.boss_best[kind] || 0}개</small></button>`).join('')}</div>
        <div class="caps sec">학습 자료와 앨범</div>
        <div class="tools">
          <button class="tool" data-wrong><b>오답노트</b><small>${state.wrong_ids.length}문제</small></button>
          <button class="tool" data-codex><b>코드 도감</b><small>예제 · 카드</small></button>
          <button class="tool" data-album><b>추억 앨범</b><small>CG ${state.unlocked_cgs.length} / 4</small></button>
          ${books.map((b) => `<a class="tool" href="${BASE}${esc(b.url)}" target="_blank" rel="noopener"><b>오픈북</b><small>${esc(b.title)}</small></a>`).join('')}
        </div>
        <p class="foot muted small">Yeze v${esc(document.querySelector('meta[name="yeze-version"]').content)} · 빌드 652a12d789<br><a href="${BASE}legacy/">이전(Godot) 버전 열기</a></p>
      </section>
    </div>`;

  const bubble = app.querySelector('.bubble');
  const counter = app.querySelector('[data-review] span');
  const updateCount = () => pendingCount().then(n => {
    if (counter.isConnected) counter.textContent = n ? `${n}문제 대기 중` : '복습 대기 없음';
  }).catch(() => {
    if (counter.isConnected) counter.textContent = '확인 실패 · 잠시 후 재시도';
  });
  updateCount();
  const timer = setInterval(updateCount, 60000);
  const bond = app.querySelector('[data-bond]');
  let petIdx = 0;
  function refreshBond(event) {
    if (event?.flag === 'bond_choices') petIdx = 0;
    const count = unread();
    bond.innerHTML = `<strong>♡ ${state.affection}</strong> <span>${unlocked().at(-1).stage}</span>${count ? '<i></i>' : ''} ›`;
    bond.setAttribute('aria-label', `호감도 ${state.affection}, ${unlocked().at(-1).stage}, 예제쨩과의 이야기 ${count}편 읽지 않음`);
  }
  refreshBond();
  const top = app.querySelector('.h-top');
  const sc = app.querySelector('.h-scroll');
  // Solid bar as soon as content starts sliding underneath the transparent header.
  const syncTop = () => top.classList.toggle('solid', sc.scrollTop > 12);
  sc.addEventListener('scroll', syncTop, { passive: true });
  syncTop();
  app.addEventListener('click', (e) => {
    const t = e.target.closest('button, a');
    if (!t) return;
    if (t.dataset.title !== undefined) { play('click'); go('#/'); }
    else if (t.hasAttribute('data-bond')) { play('click'); openBond(app, refreshBond); }
    else if (t.dataset.save !== undefined) { play('click'); saveModal(); }
    else if (t.dataset.sound !== undefined) { play('click'); audioModal(); }
    else if (t.dataset.sel) {
      play('click');
      const tab = t.closest('.route-tabs');
      selected = !tab && selected === t.dataset.sel ? null : t.dataset.sel;
      app.querySelectorAll('.route-tabs button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.sel === selected)));
      app.querySelectorAll('.rcard').forEach((c) => {
        const open = c.dataset.r === selected;
        c.classList.toggle('open', open);
        c.querySelector('.rhead').setAttribute('aria-expanded', String(open));
      });
      if (tab) app.querySelector('.rcard.open').scrollIntoView({ block: 'start' });
      else t.scrollIntoView({ block: 'nearest' });
    } else if (t.dataset.story) {
      play('next');
      go('#/story/' + t.dataset.story);
    } else if (t.dataset.sim) { play('click'); go('#/practice/' + t.dataset.sim); }
    else if (t.dataset.boss) { play('next'); go('#/boss/' + t.dataset.boss); }
    else if (t.dataset.wrong !== undefined) { play('click'); go('#/wrong'); }
    else if (t.hasAttribute('data-report')) { play('click'); go('#/report'); }
    else if (t.hasAttribute('data-review')) { play('click'); go('#/review'); }
    else if (t.hasAttribute('data-exam')) { play('click'); go('#/exam'); }
    else if (t.hasAttribute('data-daily')) { play('click'); openDaily(app); }
    else if (t.hasAttribute('data-jump')) {
      play('click');
      const tabs = app.querySelector('.route-tabs');
      (tabs.querySelector('[aria-pressed=true]') || tabs.firstElementChild).focus({preventScroll:true});
      tabs.scrollIntoView({block:'start'});
    }
    else if (t.hasAttribute('data-book')) { play('click'); go('#/codex/book'); }
    else if (t.hasAttribute('data-codex')) { play('click'); go('#/codex'); }
    else if (t.dataset.album !== undefined) { play('click'); go('#/album'); }
    else if (t === bubble) {
      const lines = [...rememberedLines(), ...(data.meta.pet_lines || [])];
      const pick = lines[petIdx++ % lines.length];
      play('pet');
      burstHearts(bubble, 5);
      vibrate(10);
      if (!pick) return;
      bubble.querySelector('img').src = face(resolveExpr(pick));
      bubble.querySelector('.bl').textContent = strip(pick.text);
      bubble.classList.remove('pop');
      void bubble.offsetWidth;
      bubble.classList.add('pop');
    }
  });
  const off = onChange(refreshBond);
  return () => { off(); clearInterval(timer); };
}

// ── Album ────────────────────────────────────────────────────
// 32 expressions: friendly name + a signature line for the gallery.
const EXPR_INFO = {
  neutral: ['기본', '안녕! 오늘도 같이 코딩하자.'],
  soft_smile: ['살짝 미소', '천천히 해도 괜찮아. 내가 옆에 있을게 ♡'],
  smug: ['의기양양', '후훗, 이 정도 포인터쯤이야 식은 죽 먹기지.'],
  tease: ['장난기', '어라~? 세미콜론 또 빼먹은 거 아니야?'],
  laugh: ['웃음', '아하하! 버그가 이렇게 귀여울 줄이야!'],
  excited: ['신남', '정답이야!! 역시 내 파트너 ♡'],
  wink: ['윙크', '이건 시험에 나온다? 우리끼리 비밀 ♡'],
  lovestruck: ['두근두근', '너랑 같이 디버깅하는 시간이 제일 좋아…♡'],
  shy: ['수줍음', '그, 그렇게 빤히 보면 컴파일이 안 되잖아…'],
  bashful: ['부끄럼', '칭찬은… 조금만 더 해줘도 돼.'],
  thinking: ['생각 중', '음… 이 변수는 지금 어디를 가리키고 있을까?'],
  focus: ['집중', '여기서부터 한 줄씩 트레이스해 보자.'],
  determined: ['결의', '이번 시험, 반드시 A+ 받자!'],
  proud: ['뿌듯함', '봐봐, 결국 해냈잖아! 정말 자랑스러워.'],
  surprised: ['놀람', '엇, 출력이 이렇게 나온다고?'],
  shocked: ['충격', '세그멘테이션 폴트?! 말도 안 돼!'],
  confused: ['혼란', '잠깐, 참조랑 포인터가 헷갈려…'],
  puzzled: ['갸웃', '왜 여기서 소멸자가 두 번 불리지?'],
  pout: ['뿌루퉁', '흥, 오늘 복습 안 하면 삐질 거야.'],
  sulk: ['토라짐', '…나만 열심히 하는 것 같잖아.'],
  frustrated: ['답답함', '으으, 링커 에러는 정말 싫어!'],
  angry: ['화남', 'delete 안 하고 new만 하면 혼난다!'],
  panic: ['패닉', '컴파일 에러 100개?! 침착해, 침착해!'],
  teary: ['글썽', '틀려도 괜찮아… 오답노트에 저장해 뒀어.'],
  crying: ['울음', '흑… 그래도 포기하지 않을 거지?'],
  welling: ['울컥', '끝까지 같이 해줘서… 고마워.'],
  sleepy: ['졸림', '새벽 세 시 코딩은… 조금 졸려…'],
  dozing: ['꾸벅꾸벅', 'zzz… while(true) { sleep(); } …'],
  relieved: ['안도', '휴, 드디어 빌드 성공이다!'],
  blank: ['멍', '…방금 무슨 코드를 쓴 거였지?'],
  mischief: ['꿍꿍이', '후후, 이번 퀴즈엔 함정이 숨어 있지~'],
  triumph: ['승리', '보스 격파! 우리가 이겼어!!'],
};

let albumTab = 'cg';

function albumScreen() {
  setBgm('ending');
  const seen = new Set(state.seen_exprs);
  const seenCount = EXPRESSIONS.filter((e) => seen.has(e)).length;
  const firstSeen = EXPRESSIONS.find((e) => seen.has(e)) || 'neutral';
  app.className = 'scr album';
  app.innerHTML = `
    <header class="h-top solid"><button class="tbtn" data-back>‹ 돌아가기</button><span class="sp"></span><span class="caps">MEMORY ALBUM</span></header>
    <div class="al-scroll"><h2>추억 앨범</h2>
    <div class="al-tabs" role="tablist" aria-label="앨범 보기">
      <button role="tab" id="al-tab-cg" aria-controls="al-pane-cg" data-tab="cg">추억 CG · 엔딩</button>
      <button role="tab" id="al-tab-expr" aria-controls="al-pane-expr" data-tab="expr">표정 도감 (${seenCount} / ${EXPRESSIONS.length})</button>
    </div>
    <section class="al-pane" role="tabpanel" id="al-pane-cg" aria-labelledby="al-tab-cg" data-pane="cg">
      <p class="muted">루트를 끝까지 보거나 보스전에서 70점 이상을 받으면 CG가 열려요.</p>
      <p class="reply-total">모은 답장 ${state.ending_replies?.length || 0} / 8 · 엔딩에서 다른 대답도 골라 봐.</p>
      <div class="al-grid">${data.routes.map((r) => {
        const on = state.unlocked_cgs.includes(r.id);
        const chs = route(r.id)?.chapters || [];
        const lastCh = chs[chs.length - 1]?.id || '';
        return `<article class="cgcard ${on ? '' : 'locked'}">
          <button class="cgimg" data-cg="${on ? r.id : ''}" ${on ? 'aria-label="크게 보기"' : 'data-locked'}>${on ? `<img src="${esc(asset(r.cg))}" alt="" loading="lazy">` : '<span class="lock">🔒</span>'}</button>
          <span class="cgt"><small class="caps">${esc(r.code)}</small><b>${on ? esc(r.cg_title || '') : '아직 잠겨 있어요'}</b></span>
          ${on ? `<div class="letters">${epilogues[r.id].replies.map(([line, , answer], i) =>
            state.ending_replies?.includes(`${r.id}_${i}`) ?
            `<details><summary>♡ ${esc(line)}</summary><p>${esc(personalize(answer))}</p></details>` :
            `<small>◇ 아직 읽지 않은 답장 ${i + 1}</small>`).join('')}</div>` : ''}
          ${on ? `<span class="cg-actions">
            <button class="sbtn" data-cg="${r.id}">크게 보기</button>
            <button class="sbtn a-pink" data-replay="${r.id}/${lastCh}">엔딩 회상 ▶</button>
          </span>` : ''}</article>`;
      }).join('')}</div>
    </section>
    <section class="al-pane" role="tabpanel" id="al-pane-expr" aria-labelledby="al-tab-expr" data-pane="expr">
      <div class="expr-preview">
        <button class="ep-face" data-spotlight aria-label="선택한 표정 크게 보기"><img alt=""></button>
        <div class="ep-t"><small class="caps ep-id"></small><b class="ep-name"></b><p class="ep-quote"></p>
          <span class="muted small">발견 ${seenCount} / ${EXPRESSIONS.length}  ·  스토리와 퀴즈에서 새 표정을 만날 수 있어요</span></div>
      </div>
      <div class="expr-tools">
        <button class="sbtn" data-spotlight>전체 화면으로 감상</button>
        <label><input type="checkbox" data-seen-only> 발견한 표정만</label>
      </div>
      <div class="expr-grid">${EXPRESSIONS.map((ex) => {
        const on = seen.has(ex);
        return `<button class="expr-card ${on ? 'seen' : ''}" data-ex="${ex}" aria-label="${esc((EXPR_INFO[ex] || [ex])[0])}">
          <img src="${face(ex)}" alt="" loading="lazy"><span class="ec-n">${esc((EXPR_INFO[ex] || [ex])[0])}</span>${on ? '<span class="ec-badge">발견 ✓</span>' : ''}</button>`;
      }).join('')}</div>
    </section></div>
    <dialog class="spotlight" aria-label="표정 감상">
      <form method="dialog"><button class="tbtn" aria-label="표정 감상 닫기">닫기 ✕</button></form>
      <div class="spot-art"><img alt=""></div>
      <div class="spot-copy" aria-live="polite"><small class="caps"></small><h3></h3><p></p></div>
      <div class="spot-nav"><button data-step="-1" aria-label="이전 표정">‹</button>
        <button data-repeat>다시 보기</button><button data-step="1" aria-label="다음 표정">›</button></div>
    </dialog>
    <dialog class="viewer" aria-label="추억 크게 보기"><img alt=""><button class="tbtn" data-close-v>닫기 ✕</button></dialog>`;
  const viewer = app.querySelector('.viewer');
  const preview = app.querySelector('.expr-preview');

  const showTab = (tab) => {
    albumTab = tab;
    app.querySelectorAll('.al-tabs [data-tab]').forEach((b) => {
      b.classList.toggle('on', b.dataset.tab === tab);
      b.setAttribute('aria-selected', String(b.dataset.tab === tab));
      b.tabIndex = b.dataset.tab === tab ? 0 : -1;
    });
    app.querySelectorAll('.al-pane').forEach((p) => { p.hidden = p.dataset.pane !== tab; });
  };
  const spot = app.querySelector('.spotlight');
  const filter = app.querySelector('[data-seen-only]');
  const available = () => EXPRESSIONS.filter(ex => !filter.checked || seen.has(ex));
  let current = firstSeen;
  const showExpr = (ex) => {
    current = ex;
    const [name, quote] = EXPR_INFO[ex] || [ex, ''];
    preview.querySelector('img').src = face(ex);
    preview.querySelector('.ep-id').textContent = ex.replace('_', ' ').toUpperCase();
    preview.querySelector('.ep-name').textContent = name + (seen.has(ex) ? '' : '  (미발견)');
    preview.querySelector('.ep-quote').textContent = `"${quote}"`;
    app.querySelectorAll('.expr-card').forEach(c => {
      c.classList.toggle('on', c.dataset.ex === ex);
      c.setAttribute('aria-pressed', String(c.dataset.ex === ex));
    });
  };
  function present(delta = 0) {
    const availableFaces = available();
    const i = (availableFaces.indexOf(current) + delta + availableFaces.length) % availableFaces.length;
    const ex = availableFaces[i];
    const [name, line] = EXPR_INFO[ex];
    showExpr(ex);
    const frame = spot.querySelector('.spot-art');
    frame.querySelector('img').src = face(ex);
    spot.querySelector('small').textContent = `${i+1} / ${availableFaces.length} · ${seen.has(ex) ? '발견' : '미발견'}`;
    spot.querySelector('h3').textContent = name;
    spot.querySelector('p').textContent = line;
    spot.querySelectorAll('[data-step]').forEach(b => b.disabled = availableFaces.length < 2);
    if (!spot.open) spot.showModal();
    playBlip(ex);
  }
  filter.disabled = !seenCount;
  filter.onchange = () => {
    app.querySelectorAll('.expr-card').forEach(c => c.hidden = filter.checked && !seen.has(c.dataset.ex));
    if (!available().includes(current)) showExpr(firstSeen);
  };
  spot.onkeydown = e => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      present(e.key === 'ArrowLeft' ? -1 : 1);
    }
  };
  showExpr(firstSeen);
  showTab(albumTab);
  app.querySelector('.al-tabs').addEventListener('keydown', e => {
    const tabs = [...app.querySelectorAll('[data-tab]')];
    if (!['ArrowLeft','ArrowRight','Home','End'].includes(e.key)) return;
    e.preventDefault();
    const idx = e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 :
      (tabs.indexOf(e.target) + (e.key === 'ArrowLeft' ? -1 : 1) + tabs.length) % tabs.length;
    showTab(tabs[idx].dataset.tab);
    tabs[idx].focus();
  });

  app.addEventListener('click', (e) => {
    if (e.target.closest('.viewer')) { viewer.close(); return; }
    const t = e.target.closest('button');
    if (!t) return;
    if (t.hasAttribute('data-spotlight') || t.hasAttribute('data-repeat')) present();
    else if (t.dataset.step) present(Number(t.dataset.step));
    // Only step back when this history entry has an in-app predecessor; a cold deep link goes to the hub.
    else if (t.dataset.back !== undefined) { play('click'); history.state?.yezeFromApp ? history.back() : nav.hub(); }
    else if (t.dataset.tab) { play('click'); showTab(t.dataset.tab); }
    else if (t.dataset.replay) { play('next'); go('#/story/' + t.dataset.replay + '/ending'); }
    else if (t.dataset.cg) {
      play('pet');
      viewer.querySelector('img').src = asset(route(t.dataset.cg).meta.cg);
      viewer.querySelector('img').alt = route(t.dataset.cg).meta.cg_title;
      viewer.showModal();
    } else if (t.dataset.ex) {
      const ex = t.dataset.ex;
      showExpr(ex);
      playBlip(ex);
      burstHearts(preview.querySelector('.ep-face'), 4);
      const f = preview.querySelector('.ep-face');
      f.classList.remove('pop');
      void f.offsetWidth;
      f.classList.add('pop');
    } else if (t.dataset.locked !== undefined) toast('루트를 클리어하면 열려요!');
  });
}

// ── Router ───────────────────────────────────────────────────
function go(hash) {
  if (location.hash === hash) route_();
  else {
    pendingFromApp = true;
    location.hash = hash;
  }
}

// Back/forward or a typed hash: let the current screen veto losing unsaved work.
function onHashChange() {
  if (leaveGuard && location.hash !== shownHash) {
    let allow = true;
    try { allow = leaveGuard() !== false; } catch { allow = true; }
    if (!allow) {
      pendingFromApp = false;
      // Stay put: restore the address without rebuilding the screen.
      history.pushState(history.state, '', shownHash || '#/');
      return;
    }
  }
  if (pendingFromApp) {
    pendingFromApp = false;
    history.replaceState({ ...(history.state || {}), yezeFromApp: true }, '', location.hash);
  }
  route_();
}

// Each screen gets a fresh root node, so old listeners never pile up.
function route_() {
  closeSheet?.();
  leaveGuard = null;
  shownHash = location.hash;
  cleanup?.();
  cleanup = null;
  const fresh = app.cloneNode(false);
  fresh.removeAttribute('style');
  app.replaceWith(fresh);
  app = fresh;
  window.scrollTo(0, 0);
  const parts = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  if (parts[0] === 'hub') cleanup = hubScreen();
  else if (parts[0] === 'album') albumScreen();
  else if (parts[0] === 'story' && route(parts[1])) {
    cleanup = openStory(app, { routeId: parts[1], chapterId: parts[2], opening: parts[3] === 'opening', endingOnly: parts[3] === 'ending' }, nav);
  } else if (parts[0] === 'practice' && route(parts[1])) {
    cleanup = openPractice(app, { routeId: parts[1], chapterId: parts[2], tab: parts[3] }, nav);
  } else if (parts[0] === 'boss' && Object.hasOwn(BOSSES, parts[1])) asyncScreen(openBoss, { kind: parts[1] });
  else if (parts[0] === 'wrong') asyncScreen(openWrong, {});
  else if (parts[0] === 'exam') asyncScreen(openExam, {});
  else if (parts[0] === 'report') asyncScreen(openReport, { routeId: parts[1] });
  else if (parts[0] === 'review') asyncScreen(openReview, { routeId: parts[1] });
  else if (parts[0] === 'codex') asyncScreen(openCodex, { tab: parts[1] }); 
  else cleanup = titleScreen();
}

// Screens that fetch data first; drop the result if the user already left.
function asyncScreen(open, opts) {
  const host = app;
  host.className = 'scr waiting';
  host.innerHTML = '<div role="status">학습 자료를 불러오고 있어요…</div>';
  open(host, opts, nav).then((fn) => {
    if (app === host) cleanup = fn || null;
    else fn?.();
  }).catch((e) => {
    if (app !== host) return;
    console.error(e);
    host.className = 'scr waiting';
    host.innerHTML = `<section><div class="caps">STUDY ROOM</div>
      <h2 role="alert">학습 자료를 열지 못했어요</h2>
      <p>연결 상태를 확인한 뒤 다시 시도해 주세요.</p>
      <div class="mrow"><button class="btn" data-home>허브로</button><button class="btn primary" data-retry>다시 시도</button></div></section>`;
    host.querySelector('[data-home]').onclick = nav.hub;
    const retry = host.querySelector('[data-retry]');
    retry.onclick = route_;
    retry.focus();
  });
}

async function boot() {
  // Drop only this deployment's historical Yeze service worker; never sibling or nested apps.
  const appDir = location.origin + location.pathname.replace(/[^/]*$/, '');
  const expectedScript = appDir + 'index.service.worker.js';
  navigator.serviceWorker?.getRegistrations?.().then((rs) => rs.forEach((r) => {
    const script = r.active?.scriptURL || r.waiting?.scriptURL || r.installing?.scriptURL || '';
    if (r.scope === appDir && script === expectedScript) r.unregister().catch(() => {});
  })).catch(() => {});
  const boot = document.getElementById('boot');
  try {
    const hasAuto = loadAuto();
    // Always look for unmigrated Godot slots; only adopt its auto-save when there is no web save.
    if (await importGodotSave(hasAuto) && !hasAuto) setTimeout(() => toast('기존 버전의 진행 기록을 가져왔어 ♡'), 600);
    await loadData();
    await document.fonts?.ready;
  } catch (e) {
    boot.querySelector('.boot-line').textContent = '앗, 데이터를 불러오지 못했어. 새로고침해 볼래?';
    boot.querySelector('.boot-bar').hidden = true;
    const retry = document.createElement('button');
    retry.className = 'btn primary';
    retry.textContent = '새로고침';
    retry.onclick = () => location.reload();
    boot.appendChild(retry);
    retry.focus();
    console.error(e);
    return;
  }
  preloadFaces();
  window.addEventListener('hashchange', onHashChange);
  route_();
  boot.classList.add('done');
  setTimeout(() => boot.remove(), 500);
}

boot();
