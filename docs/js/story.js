// Story (visual novel) screen: dialogue with typing, Yeje's face, study
// notes that scroll natively, inline choice quizzes, backlog and auto mode.
import { data, route, face, resolveExpr, asset } from './data.js?v=1f613f397f';
import { state, recordQuiz, markChapterCleared, markRouteCleared, setFlag, setLast, setCheckpoint, canUnlockRoute, firstUnclearedChapter, markExprSeen } from './state.js?v=1f613f397f';
import { fmt, strip, paginate, noteBody, codeBlock, esc } from './text.js?v=1f613f397f';
import { play, playBlip, setBgm } from './sound.js?v=1f613f397f';
import { burstHearts, vibrate } from './fx.js?v=1f613f397f';

const PAGE_CHARS = 70;
const PAGE_CHARS_PORTRAIT = 52;
const CPS = 48; // typing speed, characters per second
const AUTO_DELAY = 2400;
const SHAKE = ['panic', 'shocked', 'angry', 'frustrated'];

const mqPortrait = matchMedia('(max-aspect-ratio: 100/103)');
const mqCompact = matchMedia('(orientation: landscape) and (max-height: 560px)');
const mqReduce = matchMedia('(prefers-reduced-motion: reduce)');
const PET_MS = 2600;

export function openStory(root, opts, nav) {
  const rid = opts.routeId;
  const rdata = route(rid);
  const chapters = rdata?.chapters || [];
  let chapterIdx = Math.max(0, chapters.findIndex((c) => c.id === opts.chapterId));
  let nodes = [];
  let idx = 0;
  let ending = false;
  let quizLocked = false;
  let mood = '';
  let backlog = [];
  let noteHas = false;
  let noteHidden = false;
  let noteBig = false;
  let noteTitle = null;
  let typing = null; // {spans, start, shown, blips}
  let offset = 0; // expanded opening nodes placed before the chapter's own nodes
  let petTimer = 0;
  let petPrev = '';
  let petExpr = '';
  let autoTimer = 0;
  let raf = 0;

  root.className = 'scr story';
  root.innerHTML = `
    <img class="cg" alt="">
    <div class="cg-shade"></div>
    <div class="vn-shade"></div>
    <div class="prog"><i></i></div>
    <header class="vn-top">
      <button class="back" aria-label="허브로">‹</button>
      <div class="tcol">
        <div class="caps route-lbl"></div>
        <button class="chap"></button>
      </div>
      <span class="sp"></span>
      <button class="heart" title="예제쨩에게 응원받기"></button>
    </header>
    <div class="memory caps"></div>
    <main class="stage">
      <article class="note">
        <div class="nbar">
          <span class="caps">NOTE</span><span class="sp"></span>
          <button class="tbtn n-big">크게 보기</button>
          <button class="tbtn dim n-close">접기 ›</button>
        </div>
        <h3 class="ntitle"></h3>
        <div class="nscroll"></div>
      </article>
      <div class="choices"></div>
    </main>
    <footer class="dlg">
      <button class="face" aria-label="예제쨩에게 응원받기"><img alt=""></button>
      <div class="nameplate"></div>
      <div class="tbox">
        <div class="say"></div>
        <div class="qrow">
          <button class="q q-prev">이전</button>
          <button class="q q-log">로그</button>
          <button class="q q-auto">오토</button>
          <button class="q q-note">노트</button>
          <span class="sp"></span>
          <button class="q q-sim">실습</button>
          <button class="q q-quiz">퀴즈</button>
          <button type="button" class="next" aria-label="다음 대사">▼</button>
        </div>
      </div>
    </footer>
    <div class="chapmenu" hidden></div>
    <div class="backlog" hidden>
      <div class="bl-in">
        <div class="bl-top"><span class="caps">BACKLOG</span><button class="tbtn bl-close">닫기 ✕</button></div>
        <div class="bl-list"></div>
      </div>
    </div>`;

  const $ = (s) => root.querySelector(s);
  const el = {
    cg: $('.cg'), prog: $('.prog i'), routeLbl: $('.route-lbl'), chap: $('.chap'), heart: $('.heart'),
    memory: $('.memory'), stage: $('.stage'), note: $('.note'), ntitle: $('.ntitle'), nscroll: $('.nscroll'),
    nBig: $('.n-big'), choices: $('.choices'), face: $('.face'), faceImg: $('.face img'), nameplate: $('.nameplate'),
    tbox: $('.tbox'), say: $('.say'), next: $('.next'), prev: $('.q-prev'), auto: $('.q-auto'), noteBtn: $('.q-note'),
    menu: $('.chapmenu'), backlog: $('.backlog'), blList: $('.bl-list'),
  };

  root.style.backgroundImage = `url("${asset(rdata?.meta?.bg || 'assets/bg/bg_studio_night.jpg')}")`;
  el.routeLbl.textContent = `${rdata?.meta?.code || ''}  ·  ${rdata?.meta?.title || ''}`.toUpperCase();

  // ── Flow ───────────────────────────────────────────────────
  function expand(src) {
    const max = mqPortrait.matches ? PAGE_CHARS_PORTRAIT : PAGE_CHARS;
    const out = [];
    for (const n of src) {
      if ((n.type || 'dialogue') !== 'dialogue') { out.push(n); continue; }
      paginate(n.text, max).forEach((t, p) => out.push({ ...n, text: t, _page: p }));
    }
    return out;
  }

  function loadChapter(i, withOpening, restoreIdx = false) {
    ending = false;
    root.classList.remove('cg-on');
    setBgm('daily');
    chapterIdx = Math.min(Math.max(0, i), Math.max(0, chapters.length - 1));
    const opening = withOpening ? expand(rdata.opening || []) : [];
    const ch = chapters[chapterIdx];
    // Read the scene checkpoint before setLast() records this chapter.
    const resume = restoreIdx && !withOpening && state.last_route_id === rid && state.last_chapter_id === ch?.id;
    const resumeIdx = state.last_node_idx;
    if (ch) {
      setLast(rid, ch.id);
      el.chap.innerHTML = `${esc(ch.short || '')} <span class="caret">▾</span>`;
    }
    offset = opening.length;
    nodes = [...opening, ...expand(ch?.vn_nodes || [])];
    idx = resume ? Math.min(resumeIdx, Math.max(0, nodes.length - 1)) : 0;
    noteTitle = null;
    render();
  }

  /** `freshCg`: the CG was just unlocked by markChapterCleared() right before this call. */
  function loadEnding(freshCg = false) {
    if (!canUnlockRoute(rid)) {
      nav.toast('앞 단원을 먼저 모두 완료하면 엔딩과 추억 CG가 열려요 ♡');
      const first = firstUnclearedChapter(rid);
      const i = first ? chapters.findIndex((c) => c.id === first.id) : -1;
      if (i >= 0) loadChapter(i, false);
      else nav.hub();
      return;
    }
    ending = true;
    setBgm('ending');
    nodes = expand(rdata.ending || []);
    idx = 0;
    if (markRouteCleared(rid) || freshCg) nav.toast('추억 CG 해금! 앨범에서 다시 볼 수 있어 ♡');
    el.cg.src = asset(rdata.meta.cg);
    const cgt = rdata.meta.cg_title || '';
    el.memory.textContent = /^memory/i.test(cgt) ? cgt : 'MEMORY  ·  ' + cgt;
    el.chap.textContent = '엔딩';
    root.classList.add('cg-on');
    render();
  }

  function setMood(m, animate = true) {
    if (m === mood) return;
    mood = m;
    markExprSeen(m);
    el.faceImg.src = face(m);
    if (!animate) return;
    el.face.classList.remove('pop', 'shake');
    void el.face.offsetWidth;
    el.face.classList.add(SHAKE.includes(m) ? 'shake' : 'pop');
  }

  function setNote(title, html) {
    el.ntitle.innerHTML = title ? fmt(title) : '';
    el.ntitle.hidden = !title;
    el.nscroll.innerHTML = html;
    el.nscroll.scrollTop = 0;
  }

  function render() {
    if (!nodes.length) return;
    const node = nodes[idx];
    const type = node.type || 'dialogue';
    quizLocked = false;
    if (petTimer) hidePet(false);
    el.choices.innerHTML = '';
    root.classList.remove('quiz', 'answered');
    const curCh = chapters[chapterIdx];
    if (!ending && curCh) setCheckpoint(rid, curCh.id, Math.max(0, idx - offset));
    setMood(resolveExpr(node));
    el.nameplate.textContent = node.speaker || 'C++ 예제쨩';
    el.prog.style.width = `${((idx + 1) / Math.max(1, nodes.length)) * 100}%`;
    el.prev.disabled = idx <= 0;
    const code = String(node.code || '').trim();

    if (type === 'choice_quiz') {
      quizLocked = true;
      root.classList.add('quiz');
      noteTitle = null;
      noteHas = !!code;
      setNote(code ? '이 코드를 보고 골라줘' : '', code ? codeBlock(code) : '');
      const ans = parseInt(node.answer_index ?? 0, 10);
      (node.choices || []).forEach((c, i) => {
        const b = document.createElement('button');
        b.className = 'choice';
        b.innerHTML = `<span class="ck"></span><span class="ct">${fmt(String(c))}</span>`;
        b.addEventListener('click', (e) => { e.stopPropagation(); answer(node, i, ans, b); });
        el.choices.appendChild(b);
      });
      say(node.prompt);
    } else {
      const title = String(node.card_title || '');
      const body = String(node.card_body || '');
      noteHas = !!(title.trim() || body.trim() || code);
      if (noteHas && (title !== noteTitle || (node._page || 0) === 0)) {
        noteTitle = title;
        setNote(title, (code ? codeBlock(code) : '') + (body.trim() ? noteBody(body) : ''));
      }
      say(node.text);
    }
    updateNote();
    updateNext();
  }

  function answer(node, chosen, ans, btn) {
    if (!quizLocked) return;
    quizLocked = false;
    const ok = chosen === ans;
    recordQuiz(String(node.quiz_id || ''), chosen, ok);
    [...el.choices.children].forEach((b, i) => {
      b.disabled = true;
      b.classList.add(i === ans ? 'correct' : i === chosen ? 'wrong' : 'dim');
      b.querySelector('.ck').textContent = i === ans ? '✓' : i === chosen ? '✗' : '';
    });
    root.classList.add('answered');
    play(ok ? 'good' : 'bad');
    if (ok) { burstHearts(btn, 8); vibrate(15); } else vibrate([25, 35, 25]);
    setMood(ok ? (node.expr_correct || 'excited') : (node.expr_wrong || 'teary'));
    say(ok ? (node.react_correct || '정답이야!! ♡') : (node.react_wrong || '괜찮아, 오답노트에 저장해 뒀어!'));
    const code = String(node.code || '').trim();
    const exp = String(node.explanation || '');
    setNote(ok ? '정답!  해설 한 줄 정리' : '아깝다!  오답노트에 저장했어',
      (code ? codeBlock(code) : '') + (exp.trim() ? noteBody(exp) : '') +
      (ok ? '' : '<p class="nfoot">틀려도 호감도는 깎이지 않아요.</p>'));
    noteHas = true;
    noteHidden = false;
    updateNote();
    updateNext();
    if (!btn.isConnected) return;
    // keep the explanation in view on a short phone
    requestAnimationFrame(() => el.note.scrollIntoView({ block: 'nearest', behavior: mqReduce.matches ? 'auto' : 'smooth' }));
  }

  function updateNext() {
    let t = '▼';
    if (quizLocked) t = '';
    else if (idx >= nodes.length - 1) t = ending ? '허브로 ▶' : chapterIdx < chapters.length - 1 ? '다음 단원 ▶' : '엔딩 ♡';
    el.next.textContent = t;
    el.next.classList.toggle('word', t.length > 1);
  }

  function updateNote() {
    const show = noteHas && !noteHidden && !ending;
    root.classList.toggle('note-on', show);
    root.classList.toggle('note-big', show && noteBig && !root.classList.contains('quiz'));
    el.noteBtn.disabled = !noteHas;
    el.noteBtn.textContent = noteHas && noteHidden ? '노트 ●' : '노트';
    el.nBig.textContent = noteBig ? '작게 보기' : '크게 보기';
    if (show) {
      el.note.classList.remove('in');
      void el.note.offsetWidth;
      el.note.classList.add('in');
    }
  }

  function advance() {
    if (idx < nodes.length - 1) {
      play('next');
      idx++;
      render();
      return;
    }
    if (ending) { play('good'); nav.hub(); return; }
    const ch = chapters[chapterIdx];
    const hadCg = state.unlocked_cgs.includes(rid);
    if (ch) markChapterCleared(ch.id, rid);
    if (chapterIdx < chapters.length - 1) {
      play('good');
      nav.toast(`${ch.short} 클리어! 다음 단원으로 ♡`);
      loadChapter(chapterIdx + 1, false);
    } else {
      play(canUnlockRoute(rid) ? 'unlock' : 'good');
      loadEnding(!hadCg && state.unlocked_cgs.includes(rid));
    }
  }

  function prev() {
    if (idx <= 0) return;
    idx--;
    noteTitle = null;
    render();
  }

  // ── Typing ────────────────────────────────────────────────
  function say(text) {
    const html = fmt(text);
    el.say.innerHTML = html;
    const spans = [];
    const walker = document.createTreeWalker(el.say, NodeFilter.SHOW_TEXT);
    const texts = [];
    while (walker.nextNode()) texts.push(walker.currentNode);
    for (const tn of texts) {
      const frag = document.createDocumentFragment();
      for (const ch of tn.data) {
        const s = document.createElement('span');
        s.className = 'tc';
        s.textContent = ch;
        frag.appendChild(s);
        spans.push(s);
      }
      tn.replaceWith(frag);
    }
    fitFont();
    typing = { spans, start: performance.now(), shown: 0, blips: 0 };
    autoTimer = 0;
    root.classList.add('typing');
    const plain = strip(text);
    if (plain) {
      backlog.push(`<div class="bl-item"><b>${esc(el.nameplate.textContent)}</b><p>${html}</p></div>`);
      if (backlog.length > 120) backlog.shift();
    }
    if (mqReduce.matches) finishTyping(); // reduced motion: show the whole line at once
    loop();
  }

  function finishTyping() {
    if (!typing) return;
    typing.spans.forEach((s) => s.classList.add('on'));
    typing = null;
    root.classList.remove('typing');
    autoTimer = performance.now();
  }

  // Long lines on a narrow phone could spill out of the box: shrink to fit.
  function fitFont() {
    el.say.style.removeProperty('--fs');
    let fs = parseFloat(getComputedStyle(el.say).fontSize) || 20;
    let guard = 0;
    while (el.say.scrollHeight > el.say.clientHeight + 1 && fs > 14 && guard++ < 12) {
      fs -= 1;
      el.say.style.setProperty('--fs', fs + 'px');
    }
  }

  function loop() {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(function tick(now) {
      if (typing) {
        const n = Math.max(0, Math.min(typing.spans.length, Math.floor(((now - typing.start) / 1000) * CPS)));
        for (let i = typing.shown; i < n; i++) {
          const s = typing.spans[i];
          s.classList.add('on');
          if (s.textContent.trim() && ++typing.blips % 3 === 0) playBlip(mood);
        }
        typing.shown = n;
        if (n >= typing.spans.length) finishTyping();
      } else if (state.auto_advance && !quizLocked && el.backlog.hidden && autoTimer && now - autoTimer >= AUTO_DELAY) {
        autoTimer = 0;
        advance();
        return;
      }
      if (typing || state.auto_advance) raf = requestAnimationFrame(tick);
    });
  }

  // ── Input ──────────────────────────────────────────────────
  function onTap() {
    if (!el.backlog.hidden) return;
    if (!el.menu.hidden) { el.menu.hidden = true; return; }
    if (root.classList.contains('note-big') && mqCompact.matches && !mqPortrait.matches) {
      // the note covers the dialogue on a short landscape phone: shrink it first
      noteBig = false;
      updateNote();
      return;
    }
    if (typing) { finishTyping(); return; }
    if (quizLocked) {
      el.choices.classList.remove('shake');
      void el.choices.offsetWidth;
      el.choices.classList.add('shake');
      return;
    }
    advance();
  }

  root.addEventListener('click', (e) => {
    if (e.target.closest('button, .note, .choices, .backlog, .chapmenu, .vn-top, a')) return;
    onTap();
  });
  el.face.addEventListener('click', pet);
  el.heart.addEventListener('click', pet);
  el.next.addEventListener('click', (e) => { e.stopPropagation(); onTap(); });
  const petPop = document.createElement('div');
  petPop.className = 'pet-pop';
  petPop.setAttribute('role', 'status');
  petPop.hidden = true;
  $('.dlg').appendChild(petPop);
  petPop.addEventListener('click', (e) => { e.stopPropagation(); hidePet(); });
  $('.back').addEventListener('click', () => { play('click'); nav.hub(); });
  el.prev.addEventListener('click', () => { play('click'); prev(); });
  $('.q-log').addEventListener('click', () => {
    play('click');
    el.blList.innerHTML = backlog.length ? backlog.join('') : '<p class="muted">아직 대화 기록이 없어요.</p>';
    el.backlog.hidden = false;
    el.blList.scrollTop = el.blList.scrollHeight;
  });
  $('.bl-close').addEventListener('click', () => { el.backlog.hidden = true; loop(); });
  el.backlog.addEventListener('click', (e) => { if (e.target === el.backlog) { el.backlog.hidden = true; loop(); } });
  el.auto.addEventListener('click', () => {
    play('click');
    setFlag('auto_advance', !state.auto_advance);
    refreshAuto();
    autoTimer = typing ? 0 : performance.now();
    loop();
  });
  el.noteBtn.addEventListener('click', () => { play('click'); noteHidden = !noteHidden; updateNote(); });
  $('.n-close').addEventListener('click', () => { play('click'); noteHidden = true; updateNote(); });
  el.nBig.addEventListener('click', () => { play('click'); noteBig = !noteBig; updateNote(); });
  const practice = (tab) => () => { play('click'); nav.go(`#/practice/${rid}/${chapters[chapterIdx]?.id || ''}/${tab}`); };
  $('.q-sim').addEventListener('click', practice('sim'));
  $('.q-quiz').addEventListener('click', practice('quiz'));
  el.chap.addEventListener('click', () => {
    play('click');
    if (!el.menu.hidden) { el.menu.hidden = true; return; }
    el.menu.innerHTML = chapters.map((c, i) => {
      const done = state.cleared_chapters.includes(c.id);
      return `<button data-i="${i}" class="${i === chapterIdx && !ending ? 'cur' : ''}">
        <span class="mk ${done ? 'done' : ''}">${done ? '✓' : '·'}</span>
        <span class="cm-t"><b>${esc(c.short || '')}</b><small>${esc(c.subtitle || '')}</small></span></button>`;
    }).join('');
    el.menu.hidden = false;
  });
  el.menu.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-i]');
    if (!b) return;
    play('click');
    el.menu.hidden = true;
    loadChapter(+b.dataset.i, false);
  });

  function pet() {
    const lines = data.meta.pet_lines || [];
    if (!lines.length) return;
    const pick = lines[Math.floor(Math.random() * lines.length)];
    // Floating cheer pill near the face; the dialogue / quiz prompt stays intact.
    play('pet');
    burstHearts(el.face, 6);
    vibrate(10);
    if (!petTimer) petPrev = mood;
    petExpr = resolveExpr(pick);
    setMood(petExpr);
    petPop.textContent = strip(pick.text || '파이팅! ♡');
    petPop.hidden = false;
    petPop.classList.remove('in');
    void petPop.offsetWidth;
    petPop.classList.add('in');
    clearTimeout(petTimer);
    petTimer = setTimeout(() => hidePet(), PET_MS);
  }

  function hidePet(restore = true) {
    clearTimeout(petTimer);
    petTimer = 0;
    petPop.hidden = true;
    petPop.classList.remove('in');
    if (restore && petPrev && mood === petExpr) setMood(petPrev, false);
    petPrev = '';
    petExpr = '';
  }

  function refreshAuto() {
    el.auto.textContent = state.auto_advance ? '오토 ●' : '오토';
    el.auto.classList.toggle('on', state.auto_advance);
  }
  function refreshHeart() { el.heart.textContent = `♡ ${state.affection}`; }

  function onKey(e) {
    if (e.target.closest && e.target.closest('input, textarea, select')) return;
    if (!el.backlog.hidden) { if (e.key === 'Escape') el.backlog.hidden = true; return; }
    if (e.key === ' ' || e.key === 'Enter') {
      // keyboard-focused buttons / links activate natively
      if (e.target.closest && e.target.closest('button, a, input, textarea, select')) return;
      e.preventDefault();
      onTap();
    }
    else if (e.key === 'ArrowLeft' || e.key === 'Backspace') prev();
    else if (quizLocked && /^[1-9]$/.test(e.key)) el.choices.children[+e.key - 1]?.click();
  }
  document.addEventListener('keydown', onKey);

  // Re-measure the dialogue font when the screen turns or resizes.
  let rz = 0;
  const onResize = () => { cancelAnimationFrame(rz); rz = requestAnimationFrame(fitFont); };
  window.addEventListener('resize', onResize);

  refreshAuto();
  refreshHeart();
  const offState = nav.onState(refreshHeart);
  setMood('neutral', false);

  if (opts.endingOnly) loadEnding();
  else loadChapter(chapterIdx, !!opts.opening, !opts.opening);

  return () => {
    cancelAnimationFrame(raf);
    clearTimeout(petTimer);
    document.removeEventListener('keydown', onKey);
    window.removeEventListener('resize', onResize);
    offState();
  };
}
