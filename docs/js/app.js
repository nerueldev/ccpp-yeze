// App shell: screens (title, hub, story, album), modals, toasts, routing.
import { data, BOSSES, loadData, route, chapter, face, asset, preloadFaces, resolveExpr } from './data.js?v=dcecc0ecb7';
import { state, onChange, loadAuto, importGodotSave, setName, setFlag, saveSlot, loadSlot, slotSummary, routeProgress, rankTitle } from './state.js?v=dcecc0ecb7';
import { esc, strip, personalize, displayName } from './text.js?v=dcecc0ecb7';
import { play } from './sound.js?v=dcecc0ecb7';
import { openStory } from './story.js?v=dcecc0ecb7';
import { openPractice, openBoss, openWrong, openCodex } from './screens.js?v=dcecc0ecb7';

let app = document.getElementById('app');
const BASE = ''; // site root (openbook/, legacy/)
let cleanup = null;

// ── Toasts ───────────────────────────────────────────────────
const toastBox = document.createElement('div');
toastBox.className = 'toasts';
document.body.appendChild(toastBox);
export function toast(msg, cls = '') {
  const t = document.createElement('div');
  t.className = 'toast ' + cls;
  t.textContent = msg;
  toastBox.appendChild(t);
  setTimeout(() => t.classList.add('out'), 2600);
  setTimeout(() => t.remove(), 3100);
}
onChange((ev) => { if (ev.affection) toast(`♡ +${ev.affection}`, 'heart'); });

const nav = {
  hub: () => go('#/hub'),
  go: (h) => go(h),
  // Change the address without rebuilding the screen (tabs, chapter chips).
  replace: (h) => history.replaceState(null, '', h),
  base: BASE,
  toast,
  onState: (fn) => onChange(fn),
};

// ── Modal ────────────────────────────────────────────────────
function modal(html, onMount) {
  const m = document.createElement('div');
  m.className = 'modal';
  m.innerHTML = `<div class="sheet" role="dialog" aria-modal="true">${html}</div>`;
  document.body.appendChild(m);
  requestAnimationFrame(() => m.classList.add('in'));
  const close = () => { m.classList.remove('in'); setTimeout(() => m.remove(), 220); };
  m.addEventListener('click', (e) => { if (e.target === m || e.target.closest('[data-close]')) close(); });
  onMount?.(m, close);
  return close;
}

function nameModal(first, then) {
  modal(`
    <div class="caps">${first ? 'NICE TO MEET YOU' : 'RENAME'}</div>
    <div class="nm-head"><img src="${face(first ? 'shy' : 'soft_smile')}" alt=""><p>${first ? '저기… 같이 공부하기 전에 이름 알려줄래? 대사에 이름을 넣어서 불러줄게!' : '새 이름으로 불러줄게. 뭐라고 부를까?'}</p></div>
    <form class="nm-form">
      <input name="nm" maxlength="10" autocomplete="nickname" enterkeyhint="done" placeholder="이름 (최대 10자)" value="${esc(state.player_name)}">
      <div class="mrow">
        ${first ? '<button type="button" class="btn ghost" data-skip>건너뛰기</button>' : '<button type="button" class="btn ghost" data-close>취소</button>'}
        <button class="btn primary">좋아!</button>
      </div>
      <p class="muted small">비워 두면 "코더"라고 부를게요.</p>
    </form>`, (m, close) => {
    const input = m.querySelector('input');
    setTimeout(() => input.focus(), 250);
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
    const s = slotSummary(n);
    return `<div class="slot">
      <div class="slot-t"><b>슬롯 ${n}</b><small>${s ? `${esc(s.saved_at)}  ·  ♡ ${s.affection}  ·  단원 ${s.cleared}` : '비어 있음'}</small></div>
      <button class="btn small" data-save="${n}">저장</button>
      <button class="btn small ghost" data-load="${n}" ${s ? '' : 'disabled'}>불러오기</button></div>`;
  }).join('');
  modal(`<div class="caps">SAVE · LOAD</div><h2>세이브 슬롯</h2>
    <p class="muted small">진행은 자동 저장돼요. 슬롯은 따로 보관하고 싶을 때만 쓰면 돼요.</p>
    <div class="slots">${render()}</div><div class="mrow"><button class="btn primary" data-close>닫기</button></div>`, (m, close) => {
    m.addEventListener('click', (e) => {
      const s = e.target.closest('[data-save]');
      const l = e.target.closest('[data-load]');
      if (s) { saveSlot(+s.dataset.save); play('good'); toast(`슬롯 ${s.dataset.save}에 저장했어`); m.querySelector('.slots').innerHTML = render(); }
      if (l) { if (loadSlot(+l.dataset.load)) { play('good'); toast(`슬롯 ${l.dataset.load}을 불러왔어`); close(); route_(); } }
    });
  });
}

// ── Title ────────────────────────────────────────────────────
function titleScreen() {
  const total = data.routes.reduce((a, r) => a + (r.chapter_count || 0), 0);
  const progressed = state.cleared_chapters.length > 0;
  const last = chapter(state.last_route_id, state.last_chapter_id);
  const items = [];
  if (progressed) items.push(['continue', '이어하기', `${last?.short || '지난 단원'}부터`, true]);
  items.push(['start', progressed ? '루트 선택' : '시작하기', 'C · C++ 중간/기말 4루트', !progressed]);
  items.push(['album', '추억 앨범', `CG ${state.unlocked_cgs.length} / 4`, false]);
  if (state.player_name.trim()) items.push(['rename', '이름 바꾸기', state.player_name, false]);
  app.className = 'scr title';
  app.innerHTML = `
    <div class="hero"><img src="assets/characters/yeje/hero_yejechan.jpg" alt=""></div>
    <div class="fade"></div>
    <div class="t-content">
      <div class="caps">VISUAL NOVEL × C / C++ STUDY</div>
      <h1 class="logo">C/C++<br>Yeze <span class="heart">♡</span></h1>
      <p class="tagline">컴파일은 실패해도,<br>우리의 사랑은 예외 처리되지 않아.</p>
      <nav class="menu">${items.map(([k, l, h, p]) => `<button data-k="${k}" class="${p ? 'primary' : ''}"><i></i><span class="ml">${esc(l)}</span><span class="mh">${esc(h)}</span></button>`).join('')}</nav>
      <div class="stats">♡ ${state.affection}  ·  단원 ${state.cleared_chapters.length} / ${total}  ·  오답노트 ${state.wrong_ids.length}</div>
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
    else if (k === 'rename') { play('click'); nameModal(false, () => route_()); }
  });
}

// ── Hub ──────────────────────────────────────────────────────
let selected = null;
let petIdx = 0;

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
    return `<div class="chrow">
      <span class="mk ${done ? 'done' : ''}">${done ? '✓' : '·'}</span>
      <span class="ch-t"><b>${esc(c.short || '')}</b><small>${esc(c.subtitle || '')}</small></span>
      <button class="tbtn" data-story="${r.id}/${c.id}">스토리</button>
      <button class="tbtn" data-sim="${r.id}/${c.id}/sim">실습</button></div>`;
  }).join('');
  return `<article class="rcard ${open ? 'open' : ''}" data-r="${r.id}" style="--accent:${esc(r.accent || '#9d85f2')}">
    <button class="rhead" data-sel="${r.id}">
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
  selected = selected || defaultRoute();
  app.className = 'scr hub';
  const books = data.meta.openbooks || [];
  app.innerHTML = `
    <div class="h-hero">
      <img src="assets/characters/yeje/yeje_default.jpg" alt="">
      <div class="h-fade"></div>
    </div>
    <header class="h-top">
      <button class="tbtn" data-title>‹ 타이틀</button><span class="sp"></span>
      <span class="h-heart">♡ ${state.affection}</span>
      <button class="tbtn" data-save>저장</button>
      <button class="tbtn" data-sfx>${state.sfx_enabled ? '소리 켬' : '소리 끔'}</button>
    </header>
    <div class="h-scroll">
      <div class="h-stage"></div>
      <button class="bubble">
        <img src="${face('soft_smile')}" alt="">
        <span class="bt"><span class="bn">C++ 예제쨩 <small>탭해서 응원받기</small></span>
        <span class="bl">${esc(personalize('{name}! 오늘은 어디부터 공부할까? 시험 범위대로 차근차근 가도 좋고, 약한 단원부터 골라도 좋아 ♡'))}</span></span>
      </button>
      <section class="h-list">
        <div class="caps">ROUTE SELECT</div>
        <h2>오늘은 어디부터 공부할까?</h2>
        <div class="rank">${esc(rankTitle())}  ·  ${state.exp} EXP</div>
        <div class="routes">${data.routes.map(routeCard).join('')}</div>
        <div class="caps sec">EXAM BOSS</div>
        <div class="bosses">${Object.entries(BOSSES).map(([kind, b]) => `<button class="boss" data-boss="${kind}">
          <b>${esc(b.name)}</b><small>최고 ${state.boss_best[kind] || 0}점</small></button>`).join('')}</div>
        <div class="caps sec">STUDY TOOLS</div>
        <div class="tools">
          <button class="tool" data-wrong><b>오답노트</b><small>${state.wrong_ids.length}문제</small></button>
          <button class="tool" data-codex><b>코드 도감</b><small>예제 · 카드</small></button>
          <button class="tool" data-album><b>추억 앨범</b><small>CG ${state.unlocked_cgs.length} / 4</small></button>
          ${books.map((b) => `<a class="tool" href="${BASE}${esc(b.url)}" target="_blank" rel="noopener"><b>오픈북</b><small>${esc(b.title)}</small></a>`).join('')}
        </div>
        <p class="foot muted small"><a href="${BASE}legacy/">이전(Godot) 버전 열기</a></p>
      </section>
    </div>`;

  const bubble = app.querySelector('.bubble');
  const top = app.querySelector('.h-top');
  const sc = app.querySelector('.h-scroll');
  sc.addEventListener('scroll', () => top.classList.toggle('solid', sc.scrollTop > (app.querySelector('.h-stage').offsetHeight || 0) + 40), { passive: true });
  app.addEventListener('click', (e) => {
    const t = e.target.closest('button, a');
    if (!t) return;
    if (t.dataset.title !== undefined) { play('click'); go('#/'); }
    else if (t.dataset.save !== undefined) { play('click'); saveModal(); }
    else if (t.dataset.sfx !== undefined) { setFlag('sfx_enabled', !state.sfx_enabled); t.textContent = state.sfx_enabled ? '소리 켬' : '소리 끔'; play('click'); }
    else if (t.dataset.sel) {
      play('click');
      selected = selected === t.dataset.sel ? null : t.dataset.sel;
      app.querySelectorAll('.rcard').forEach((c) => c.classList.toggle('open', c.dataset.r === selected));
    } else if (t.dataset.story) {
      play('next');
      go('#/story/' + t.dataset.story);
    } else if (t.dataset.sim) { play('click'); go('#/practice/' + t.dataset.sim); }
    else if (t.dataset.boss) { play('next'); go('#/boss/' + t.dataset.boss); }
    else if (t.dataset.wrong !== undefined) { play('click'); go('#/wrong'); }
    else if (t.dataset.codex !== undefined) { play('click'); go('#/codex'); }
    else if (t.dataset.album !== undefined) { play('click'); go('#/album'); }
    else if (t === bubble) {
      const lines = data.meta.pet_lines || [];
      const pick = lines[petIdx++ % lines.length];
      play('pet');
      bubble.querySelector('img').src = face(resolveExpr(pick));
      bubble.querySelector('.bl').textContent = strip(pick.text);
      bubble.classList.remove('pop');
      void bubble.offsetWidth;
      bubble.classList.add('pop');
    }
  });
}

// ── Album ────────────────────────────────────────────────────
function albumScreen() {
  app.className = 'scr album';
  app.innerHTML = `
    <header class="h-top solid"><button class="tbtn" data-back>‹ 돌아가기</button><span class="sp"></span><span class="caps">MEMORY ALBUM</span></header>
    <div class="al-scroll"><h2>추억 앨범</h2><p class="muted">루트를 끝까지 보거나 보스전에서 70점 이상을 받으면 CG가 열려요.</p>
    <div class="al-grid">${data.routes.map((r) => {
      const on = state.unlocked_cgs.includes(r.id);
      return `<button class="cgcard ${on ? '' : 'locked'}" data-cg="${on ? r.id : ''}">
        <span class="cgimg">${on ? `<img src="${esc(asset(r.cg))}" alt="" loading="lazy">` : '<span class="lock">🔒</span>'}</span>
        <span class="cgt"><small class="caps">${esc(r.code)}</small><b>${on ? esc(r.cg_title || '') : '아직 잠겨 있어요'}</b></span></button>`;
    }).join('')}</div></div>
    <div class="viewer" hidden><img alt=""><button class="tbtn" data-close-v>닫기 ✕</button></div>`;
  const viewer = app.querySelector('.viewer');
  app.addEventListener('click', (e) => {
    const t = e.target.closest('button');
    if (e.target.closest('.viewer')) { viewer.hidden = true; return; }
    if (!t) return;
    if (t.dataset.back !== undefined) { play('click'); history.length > 1 ? history.back() : go('#/'); }
    else if (t.dataset.cg) {
      play('pet');
      viewer.querySelector('img').src = asset(route(t.dataset.cg).meta.cg);
      viewer.hidden = false;
    } else if (t.classList.contains('locked')) toast('루트를 클리어하면 열려요!');
  });
}

// ── Router ───────────────────────────────────────────────────
function go(hash) {
  if (location.hash === hash) route_();
  else location.hash = hash;
}

// Each screen gets a fresh root node, so old listeners never pile up.
function route_() {
  cleanup?.();
  cleanup = null;
  const fresh = app.cloneNode(false);
  app.replaceWith(fresh);
  app = fresh;
  window.scrollTo(0, 0);
  const parts = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  if (parts[0] === 'hub') hubScreen();
  else if (parts[0] === 'album') albumScreen();
  else if (parts[0] === 'story' && route(parts[1])) {
    cleanup = openStory(app, { routeId: parts[1], chapterId: parts[2], opening: parts[3] === 'opening', endingOnly: parts[3] === 'ending' }, nav);
  } else if (parts[0] === 'practice' && route(parts[1])) {
    cleanup = openPractice(app, { routeId: parts[1], chapterId: parts[2], tab: parts[3] === 'quiz' ? 'quiz' : 'sim' }, nav);
  } else if (parts[0] === 'boss' && BOSSES[parts[1]]) asyncScreen(openBoss, { kind: parts[1] });
  else if (parts[0] === 'wrong') asyncScreen(openWrong, {});
  else if (parts[0] === 'codex') asyncScreen(openCodex, { tab: parts[1] }); 
  else titleScreen();
}

// Screens that fetch data first; drop the result if the user already left.
function asyncScreen(open, opts) {
  const host = app;
  open(host, opts, nav).then((fn) => {
    if (app === host) cleanup = fn || null;
    else fn?.();
  }).catch((e) => { console.error(e); toast('앗, 불러오지 못했어. 다시 시도해 줘'); });
}

async function boot() {
  // Drop the old Godot build's offline worker if this browser still has it.
  navigator.serviceWorker?.getRegistrations?.().then((rs) => rs.forEach((r) => r.unregister())).catch(() => {});
  const boot = document.getElementById('boot');
  try {
    if (!loadAuto()) {
      if (await importGodotSave()) setTimeout(() => toast('기존 버전의 진행 기록을 가져왔어 ♡'), 600);
    }
    await loadData();
    await document.fonts?.ready;
  } catch (e) {
    boot.querySelector('.boot-line').textContent = '앗, 데이터를 불러오지 못했어. 새로고침해 볼래?';
    console.error(e);
    return;
  }
  preloadFaces();
  window.addEventListener('hashchange', route_);
  route_();
  boot.classList.add('done');
  setTimeout(() => boot.remove(), 500);
}

boot();
