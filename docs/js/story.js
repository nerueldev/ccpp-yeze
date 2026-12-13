// Story (visual novel) screen: dialogue with typing, Yeje's face, study
// notes that scroll natively, inline choice quizzes, backlog and auto mode.
import { data, route, face, resolveExpr, asset } from './data.js?v=57e31bf59b';
import { state, recordQuiz, markChapterCleared, markRouteCleared, setFlag, setLast, setCheckpoint, canUnlockRoute, firstUnclearedChapter, markExprSeen } from './state.js?v=57e31bf59b';
import { fmt, strip, paginate, noteBody, codeBlock, esc, choiceNote } from './text.js?v=57e31bf59b';
import { play, playBlip, setBgm } from './sound.js?v=57e31bf59b';
import { burstHearts, vibrate } from './fx.js?v=57e31bf59b';
import { epilogues } from './epilogues.js?v=57e31bf59b';

// Save slots store a scene and page number. Keep sentence boundaries stable
// across rotation, reload and changing the player's displayed name.
const PAGE_CHARS = 52;
const SHAKE = ['panic', 'shocked', 'angry', 'frustrated'];
const SETTLE = {
  wink: 'soft_smile', excited: 'soft_smile', laugh: 'soft_smile', triumph: 'proud',
  shocked: 'thinking', surprised: 'puzzled', panic: 'determined', frustrated: 'focus',
};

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
  let replay = !!opts.endingOnly;
  let reply = null;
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
  let expressionTimer = 0;
  let petPrev = '';
  let petExpr = '';
  let autoTimer = 0;
  let raf = 0;
  const read = new Set(state.read_scenes);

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
        <button class="chap" aria-expanded="false" aria-controls="story-chapmenu" aria-haspopup="true"></button>
      </div>
      <span class="sp"></span>
      <button class="tbtn view-cg" aria-label="엔딩 원화 감상">원화</button>
      <button class="tbtn skip-read" aria-label="읽은 대사 넘기기">읽은 대사 ▶▶</button>
      <button class="tbtn prefs" aria-label="읽기 설정">설정</button>
      <button class="heart" title="예제쨩에게 응원받기"></button>
    </header>
    <div class="memory caps"></div>
    <main class="stage">
      <article class="note">
        <div class="nbar">
          <span class="caps">NOTE</span><span class="note-more" hidden>아래로 ↓</span><span class="sp"></span>
          <button class="tbtn n-choices">보기로 이동 ↓</button>
          <button class="tbtn n-big">크게 보기</button>
          <button class="tbtn dim n-close">접기 ›</button>
        </div>
        <h3 class="ntitle"></h3>
        <div class="nscroll"></div>
      </article>
      <div class="choices"></div>
    </main>
    <footer class="dlg">
      <button class="face" aria-label="예제쨩에게 응원받기"><span class="face-art"><img alt=""></span></button>
      <div class="nameplate"></div>
      <div class="tbox">
        <div class="say"></div>
        <div class="sr-only" role="status" aria-live="polite" data-announce></div>
        <div class="qbar">
          <div class="qrow">
            <button class="q q-prev">이전</button>
            <button class="q q-log">로그</button>
            <button class="q q-auto">오토</button>
            <button class="q q-note">노트</button>
            <span class="sp"></span>
            <button class="q q-sim">실습</button>
            <button class="q q-quiz">퀴즈</button>
          </div>
          <button type="button" class="next" aria-label="다음 대사">▼</button>
        </div>
      </div>
    </footer>
    <div class="chapmenu" id="story-chapmenu" hidden></div>
    <dialog class="still" aria-labelledby="story-still-title"><h2 class="sr-only" id="story-still-title">엔딩 원화</h2><button aria-label="대화로 돌아가기"><img alt="엔딩 원화"><span>대화로 돌아가기 ✕</span></button></dialog>
    <dialog class="reading" aria-labelledby="story-reading-title">
      <form method="dialog"><div class="bl-top"><strong id="story-reading-title">읽기 설정</strong><button class="tbtn">닫기 ✕</button></div></form>
      <fieldset><legend>대사 속도</legend><div data-setting="text_speed">
        <button value="28">천천히</button><button value="48">보통</button><button value="76">빠르게</button><button value="0">즉시</button>
      </div></fieldset>
      <fieldset><legend>오토 대기 시간</legend><div data-setting="auto_delay">
        <button value="1500">1.5초</button><button value="2400">2.4초</button><button value="4000">4초</button>
      </div></fieldset>
      <label class="reading-sound"><input type="checkbox" data-dialogue-sound> 대사 타이핑 소리</label>
      <p class="muted small" data-sound-hint></p>
      <p class="muted small">읽은 대사 넘기기는 새로운 대사나 퀴즈 앞에서 멈춰요. 퀴즈 해설은 직접 넘길 때까지 기다려요.</p>
    </dialog>
    <dialog class="backlog" aria-labelledby="story-log-title">
      <div class="bl-in">
        <div class="bl-top"><span class="caps" id="story-log-title">BACKLOG</span><button class="tbtn bl-close">닫기 ✕</button></div>
        <div class="bl-list"></div>
      </div>
    </dialog>`;

  const $ = (s) => root.querySelector(s);
  const el = {
    cg: $('.cg'), prog: $('.prog i'), routeLbl: $('.route-lbl'), chap: $('.chap'), heart: $('.heart'),
    memory: $('.memory'), stage: $('.stage'), note: $('.note'), ntitle: $('.ntitle'), nscroll: $('.nscroll'),
    nBig: $('.n-big'), choices: $('.choices'), face: $('.face'), faceImg: $('.face img'), nameplate: $('.nameplate'),
    tbox: $('.tbox'), say: $('.say'), next: $('.next'), prev: $('.q-prev'), auto: $('.q-auto'), noteBtn: $('.q-note'),
    menu: $('.chapmenu'), backlog: $('.backlog'), blList: $('.bl-list'), announce: $('[data-announce]'),
  };
  const logOpen = () => el.backlog.open;

  root.style.backgroundImage = `url("${asset(rdata?.meta?.bg || 'assets/bg/bg_studio_night.jpg')}")`;
  const routeTitle = `${rdata?.meta?.code || ''}  ·  ${rdata?.meta?.title || ''}`.toUpperCase();

  el.routeLbl.textContent = routeTitle;
  el.routeLbl.setAttribute('role', 'status');

  // ── Flow ───────────────────────────────────────────────────
  const prefs = $('.reading');
  const still = $('.still');
  $('.view-cg').onclick = () => {
    finishTyping();
    still.querySelector('img').src = el.cg.src;
    still.showModal();
  };
  still.querySelector('button').onclick = () => still.close();
  still.onclose = resetDelay;
  const skip = $('.skip-read');
  function expand(src, opening = false) {
    const out = [];
    for (const [scene, n] of src.entries()) {
      const base = { ...n, scene, opening, _page: 0 };
      if ((n.type || 'dialogue') !== 'dialogue') { out.push(base); continue; }
      const source = n.text || '';
      const pages = paginate(source, PAGE_CHARS);
      const prefix = [rid, ending ? 'end' : opening ? 'intro' : chapters[chapterIdx].id, scene].join('/');
      // RC2 keyed pages by count and index. Equal counts sometimes hid different
      // sentence boundaries. Only trust such keys if every old page was read.
      const wide = paginate(source, 70);
      const ambiguous = pages.length === wide.length && pages.some((text, i) => text !== wide[i]);
      const oldComplete = !ending && wide.every((_, i) => read.has(`${prefix}/${wide.length}/${i}`));
      pages.forEach((text, p) => {
        const key = `${prefix}/${pages.length}/${p}${ambiguous ? '/fixed' : ''}`;
        if (oldComplete) read.add(key);
        out.push({ ...base, text, _page: p, readKey: key });
      });
    }
    return out;
  }

  let turnTimer;
  function clearTurn() {
    clearTimeout(turnTimer);
    el.routeLbl.classList.remove('chapter-turn');
    el.routeLbl.textContent = routeTitle;
  }
  function loadChapter(i, withOpening, restoreIdx = false) {
    clearTurn();
    ending = false;
    replay = false;
    reply = null;
    root.classList.remove('cg-on');
    setBgm('daily');
    chapterIdx = Math.min(Math.max(0, i), Math.max(0, chapters.length - 1));
    const ch = chapters[chapterIdx];
    // Read the scene checkpoint before setLast() records this chapter.
    // Reopening the final lesson after the credits is a new reading.
    // Only an unfinished ending can resume from the chapter link.
    const resume = restoreIdx && !withOpening && !state.story_position?.finished &&
      state.last_route_id === rid && state.last_chapter_id === ch?.id;
    const resumeIdx = state.last_node_idx;
    const pos = resume && state.story_position;
    const match = pos && pos.routeId === rid && pos.chapterId === ch.id;
    if (match && pos.ending && canUnlockRoute(rid)) { loadEnding(false, pos); return; }
    const opening = withOpening || (match && pos.opening) ? expand(rdata.opening || [], true) : [];
    if (ch) {
      setLast(rid, ch.id);
      el.chap.innerHTML = `${esc(ch.short || '')} <span class="caret">▾</span>`;
    }
    offset = opening.length;
    nodes = [...opening, ...expand(ch?.vn_nodes || [])];
    idx = resume ? Math.min(resumeIdx, Math.max(0, nodes.length - 1)) : 0;
    if (match) restoreScene(pos);
    nav.replace(`#/story/${rid}/${ch.id}`);
    noteTitle = null;
    render();
  }

  /** `freshCg`: the CG was just unlocked by markChapterCleared() right before this call. */
  function restoreScene(pos) {
    const first = nodes.findIndex(n => n.scene === pos.scene && n.opening === pos.opening);
    if (first < 0) return;
    idx = first;
    while (idx - first < pos.page && nodes[idx + 1]?.scene === pos.scene && nodes[idx + 1].opening === pos.opening) idx++;
  }

  function loadEnding(freshCg = false, pos = null) {
    clearTurn();
    if (!canUnlockRoute(rid)) {
      nav.toast('앞 단원을 먼저 모두 완료하면 엔딩과 추억 CG가 열려요 ♡');
      const first = firstUnclearedChapter(rid);
      const i = first ? chapters.findIndex((c) => c.id === first.id) : -1;
      if (i >= 0) loadChapter(i, false);
      else nav.hub();
      return;
    }
    ending = true;
    chapterIdx = chapters.length - 1;
    offset = 0;
    if (!replay) nav.replace(`#/story/${rid}/${chapters[chapterIdx].id}`);
    setBgm('ending');
    reply = pos?.reply ?? null;
    buildEnding();
    idx = 0;
    if (pos) restoreScene(pos);
    if (markRouteCleared(rid) || freshCg) nav.toast('추억 CG 해금! 앨범에서 다시 볼 수 있어 ♡');
    el.cg.src = asset(rdata.meta.cg);
    const cgt = rdata.meta.cg_title || '';
    el.memory.textContent = /^memory/i.test(cgt) ? cgt : 'MEMORY  ·  ' + cgt;
    el.chap.textContent = '엔딩';
    root.classList.add('cg-on');
    render();
  }

  function buildEnding() {
    const story = epilogues[rid];
    const script = [...(rdata.ending || [])];
    if (story) {
      script.push({ text: story.intro, expr: 'soft_smile' },
        { type: 'reply', prompt: story.prompt, choices: story.replies.map(r => r[0]), expr: 'shy' });
      if (reply !== null) {
        const [, expr, text] = story.replies[reply];
        script.push({ expr, text }, { text: story.close, expr: 'lovestruck' });
      }
    }
    nodes = expand(script);
    // A new branch is unread even when its sibling was seen in a previous replay.
    if (reply !== null) {
      for (const n of nodes) if (n.scene === script.length - 2) n.readKey += '/' + reply;
    }
  }

  function setMood(m, animate = true) {
    clearTimeout(expressionTimer);
    if (m === mood) return;
    const outgoing = mood;
    mood = m;
    markExprSeen(m);
    el.faceImg.src = face(m);
    el.face.querySelector('.outgoing')?.remove();
    el.face.classList.remove('pop', 'shake');
    if (mqReduce.matches) return;
    if (outgoing && !SHAKE.includes(m)) {
      const previous = document.createElement('img');
      previous.className = 'outgoing';
      previous.alt = '';
      previous.src = face(outgoing);
      previous.onanimationend = () => previous.remove();
      el.faceImg.parentElement.appendChild(previous);
    }
    if (!animate) return;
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
    root.classList.remove('quiz', 'answered', 'reply');
    el.stage.scrollTop = 0;
    const curCh = chapters[chapterIdx];
    if (curCh && !replay) {
      state.story_position = { routeId: rid, chapterId: curCh.id, scene: node.scene,
        page: node._page, opening: node.opening, ending, reply };
      setCheckpoint(rid, curCh.id, Math.max(0, idx - offset));
    }
    skip.disabled = !read.has(node.readKey) || idx === nodes.length - 1;
    setMood(resolveExpr(node));
    el.nameplate.textContent = node.speaker || 'C++ 예제쨩';
    el.prog.style.width = `${((idx + 1) / Math.max(1, nodes.length)) * 100}%`;
    el.prev.disabled = idx <= 0;
    const code = String(node.code || '').trim();

    if (type === 'choice_quiz' || type === 'reply') {
      noteHidden = false;
      root.classList.toggle('reply', type === 'reply');
      quizLocked = true;
      root.classList.add('quiz');
      noteTitle = null;
      noteHas = !!code;
      setNote(code ? '이 코드를 보고 골라줘' : '', code ? codeBlock(code) : '');
      const ans = parseInt(node.answer_index ?? 0, 10);
      (node.choices || []).forEach((c, i) => {
        const b = document.createElement('button');
        b.className = 'choice';
        b.innerHTML = `<span class="ck">${i + 1}</span><span class="ct">${fmt(String(c))}</span>`;
        b.addEventListener('click', (e) => {
          e.stopPropagation();
          if (type !== 'reply') { answer(node, i, ans, b); return; }
          reply = i;
          const key = `${rid}_${i}`;
          const collected = state.ending_replies || [];
          if (!collected.includes(key)) {
            setFlag('ending_replies', [...collected, key]);
            play('letter');
            nav.toast('추억 앨범에 새로운 답장을 남겼어 ♡');
          }
          logLine('나', esc(c));
          buildEnding();
          advance();
        });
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
    logLine('내 답변', fmt(node.choices[chosen]) +
      (ok ? ' <span class="ok">✓</span>' : `<br><span class="ok">정답 · ${fmt(node.choices[ans])}</span>`));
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
      choiceNote(node, chosen) + (exp.trim() ? noteBody(exp) : '') + (code ? codeBlock(code) : '') +
      (ok ? '' : '<p class="nfoot">틀려도 호감도는 깎이지 않아요.</p>'));
    noteHas = true;
    noteHidden = false;
    updateNote();
    updateNext();
    if (!btn.isConnected) return;
    // The note can be taller than the viewport on a phone. Reveal the explanation first.
    el.stage.scrollTop = 0;
  }

  function updateNext() {
    let t = '▼';
    if (typing) t = '»';
    else if (quizLocked) t = '';
    else if (idx >= nodes.length - 1) t = ending ? (replay ? '앨범으로 ▶' : '허브로 ▶') : chapterIdx < chapters.length - 1 ? '다음 단원 ▶' : '엔딩 ♡';
    el.next.textContent = t;
    el.next.disabled = quizLocked && !typing;
    el.next.setAttribute('aria-label', typing ? '대사 전체 보기' : t.length > 1 ? t : '다음 대사');
    el.next.classList.toggle('word', t.length > 1);
  }

  function updateNote() {
    const show = noteHas && !noteHidden && !ending;
    root.classList.toggle('note-on', show);
    root.classList.toggle('note-big', show && noteBig && !root.classList.contains('quiz'));
    syncOverflow();
    el.noteBtn.disabled = !noteHas;
    el.noteBtn.setAttribute('aria-expanded', String(show));
    el.noteBtn.setAttribute('aria-label', show ? '노트 접기' : '노트 펼치기');
    el.noteBtn.classList.toggle('on', show);
    el.nBig.textContent = noteBig ? '작게 보기' : '크게 보기';
    if (show) {
      el.note.classList.remove('in');
      void el.note.offsetWidth;
      el.note.classList.add('in');
    }
  }

  function advance() {
    const key = nodes[idx].readKey;
    if (key && !read.has(key)) {
      read.add(key);
      state.read_scenes.push(key);
    }
    if (idx < nodes.length - 1) {
      play('next');
      idx++;
      render();
      return;
    }
    if (ending) {
      if (!replay) state.story_position.finished = true;
      setFlag('read_scenes', state.read_scenes);
      play('good');
      nav.go(replay ? '#/album' : '#/hub');
      return;
    }
    const ch = chapters[chapterIdx];
    const hadCg = state.unlocked_cgs.includes(rid);
    if (ch) markChapterCleared(ch.id, rid);
    if (chapterIdx < chapters.length - 1) {
      play('chapter');
      loadChapter(chapterIdx + 1, false);
      el.routeLbl.textContent = `✓ ${chapterIdx}단원 완료 · 다음 이야기`;
      el.routeLbl.classList.add('chapter-turn');
      turnTimer = setTimeout(clearTurn, 2800);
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
  function logLine(speaker, html, expr) {
    const portrait = expr ? `<img src="${face(expr)}" alt="">` : '<span class="bl-self">나</span>';
    backlog.push(`<div class="bl-item">${portrait}<div><b>${esc(speaker)}</b><p>${html}</p></div></div>`);
    if (backlog.length > 120) backlog.shift();
  }

  function say(text) {
    const html = fmt(text);
    el.say.innerHTML = html;
    el.say.scrollTop = 0;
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
    // Pause only at prose boundaries, never between decimal digits or C operators.
    let time = 0;
    const times = spans.map((s, i) => {
      time += 1000 / (state.text_speed || 48);
      const at = time;
      const code = s.closest('code, .c-code');
      const decimal = s.textContent === '.' && /[0-9]/.test(spans[i-1]?.textContent || '') &&
        /[0-9]/.test(spans[i+1]?.textContent || '');
      const pause = !decimal && /[,.!?…]/.test(s.textContent);
      if (!code && pause && !/^[.!?…]$/.test(spans[i + 1]?.textContent || '')) {
        if (s.textContent === '…') time += 240;
        else if (/[.!?]/.test(s.textContent)) time += 135;
        else if (s.textContent === ',') time += 70;
      }
      return at;
    });
    typing = { spans, times, start: performance.now(), shown: 0, blips: 0 };
    autoTimer = 0;
    root.classList.add('typing');
    const plain = strip(text);
    if (plain) logLine(el.nameplate.textContent, html, mood);
    if (mqReduce.matches || !state.text_speed) finishTyping();
    loop();
  }

  function finishTyping() {
    if (!typing) return;
    typing.spans.forEach((s) => s.classList.add('on'));
    typing = null;
    root.classList.remove('typing');
    updateNext();
    // Screen readers hear the whole line once, never per typed character.
    el.announce.textContent = `${el.nameplate.textContent}: ${el.say.textContent.trim()}`;
    autoTimer = performance.now();
    // Let brief reactions settle while the player reads a longer note.
    const resting = SETTLE[mood];
    if (resting && !quizLocked && !petTimer && !mqReduce.matches) {
      expressionTimer = setTimeout(() => {
        if (!document.hidden && !prefs.open && !still.open && !logOpen()) setMood(resting, false);
      }, 1250);
    }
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

  const paused = () => document.hidden || logOpen() || prefs.open;
  let hiddenAt = paused() ? performance.now() : null;
  function handleVisibility() {
    if (!root.isConnected) return;
    if (paused()) {
      hiddenAt ??= performance.now();
      cancelAnimationFrame(raf);
      return;
    }
    if (typing && hiddenAt !== null) {
      const now = performance.now();
      typing.start += now - Math.max(hiddenAt, typing.start);
    }
    hiddenAt = null;
    resetDelay();
    loop();
  }

  function loop() {
    cancelAnimationFrame(raf);
    if (paused()) return;
    raf = requestAnimationFrame(function tick(now) {
      if (typing) {
        let blip = false;
        while (typing.shown < typing.spans.length && typing.times[typing.shown] <= now - typing.start) {
          const s = typing.spans[typing.shown++];
          s.classList.add('on');
          // Avoid a stream of clicks on formulas, operators and code samples.
          if (/[가-힣a-z0-9]/i.test(s.textContent) && !s.closest('code, .c-code')) {
            if (++typing.blips % 3 === 1) blip = true;
          }
        }
        if (blip && !document.hidden && !logOpen() && !prefs.open) playBlip(mood);
        if (typing.shown >= typing.spans.length) finishTyping();
      } else if (state.auto_advance && !root.classList.contains('quiz') && autoTimer && now - autoTimer >= state.auto_delay) {
        if (document.hidden || prefs.open || still.open || !el.menu.hidden || logOpen() || petTimer || root.classList.contains('note-big')) {
          autoTimer = now;
          raf = requestAnimationFrame(tick);
          return;
        }
        autoTimer = 0;
        advance();
        return;
      }
      if (typing || (state.auto_advance && !root.classList.contains('quiz'))) raf = requestAnimationFrame(tick);
    });
  }

  // ── Input ──────────────────────────────────────────────────
  function resetDelay() { if (!typing) autoTimer = performance.now(); }
  function updateMotion() {
    if (mqReduce.matches) finishTyping();
  }
  mqReduce.addEventListener('change', updateMotion);
  document.addEventListener('visibilitychange', handleVisibility);
  const noteMore = $('.note-more');
  function syncOverflow() {
    const body = el.nscroll;
    noteMore.hidden = body.scrollHeight - body.scrollTop <= body.clientHeight + 3;
  }
  const noteResize = new ResizeObserver(syncOverflow);
  noteResize.observe(el.nscroll);
  el.nscroll.addEventListener('scroll', () => { resetDelay(); syncOverflow(); });
  prefs.addEventListener('close', handleVisibility);
  const voiceToggle = $('[data-dialogue-sound]');
  voiceToggle.onchange = () => {
    setFlag('blip_enabled', voiceToggle.checked);
    if (voiceToggle.checked) playBlip(mood);
  };
  function showSettings() {
    voiceToggle.checked = state.blip_enabled;
    $('[data-sound-hint]').textContent = !state.sfx_enabled || !state.sfx_volume || !state.blip_volume
      ? '현재 음량이 꺼져 있어요. 허브의 사운드 설정에서 효과음과 대사 음량을 확인해 주세요.' : '';
    prefs.querySelectorAll('[data-setting] button').forEach(b => {
      b.setAttribute('aria-pressed', String(+b.value === state[b.parentElement.dataset.setting]));
    });
  }
  $('.prefs').onclick = () => { showSettings(); prefs.showModal(); handleVisibility(); };
  prefs.onclick = e => {
    const b = e.target.closest('[data-setting] button');
    if (!b) return;
    finishTyping();
    setFlag(b.parentElement.dataset.setting, +b.value);
    showSettings();
  };
  skip.onclick = () => {
    if (skip.disabled) return;
    while (idx < nodes.length - 1 && read.has(nodes[idx].readKey)) idx++;
    noteTitle = null;
    play('next');
    render();
  };
  function onTap() {
    if (logOpen()) return;
    if (!el.menu.hidden) { closeMenu(); return; }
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
    if (e.target.closest('button, .note, .choices, dialog, .chapmenu, .vn-top, a')) return;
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
    if (!el.backlog.open) el.backlog.showModal();
    handleVisibility();
    el.blList.scrollTop = el.blList.scrollHeight;
  });
  // Native modal: focus is trapped and Esc closes it; every exit path lands in 'close'.
  function closeLog() { if (el.backlog.open) el.backlog.close(); }
  el.backlog.addEventListener('close', handleVisibility);
  $('.bl-close').addEventListener('click', closeLog);
  let logBackdropDown = false;
  el.backlog.addEventListener('pointerdown', (e) => { logBackdropDown = e.target === el.backlog; });
  el.backlog.addEventListener('click', (e) => {
    const onBackdrop = e.target === el.backlog && logBackdropDown;
    logBackdropDown = false;
    if (onBackdrop) closeLog();
  });
  el.auto.addEventListener('click', () => {
    play('click');
    setFlag('auto_advance', !state.auto_advance);
    refreshAuto();
    autoTimer = typing ? 0 : performance.now();
    loop();
  });
  el.noteBtn.addEventListener('click', () => { play('click'); noteHidden = !noteHidden; updateNote(); });
  $('.n-close').addEventListener('click', () => { play('click'); noteHidden = true; updateNote(); });
  $('.n-choices').addEventListener('click', () => {
    const first = el.choices.querySelector('button');
    if (!first) return;
    first.focus({preventScroll:true});
    el.choices.scrollIntoView({block:'start'});
  });
  el.nBig.addEventListener('click', () => { play('click'); noteBig = !noteBig; updateNote(); });
  const practice = (tab) => () => { play('click'); nav.go(`#/practice/${rid}/${chapters[chapterIdx]?.id || ''}/${tab}`); };
  $('.q-sim').addEventListener('click', practice('sim'));
  $('.q-quiz').addEventListener('click', practice('quiz'));
  function closeMenu(refocus = false) {
    el.menu.hidden = true;
    el.chap.setAttribute('aria-expanded', 'false');
    if (refocus) el.chap.focus({ preventScroll: true });
  }
  el.chap.addEventListener('click', () => {
    play('click');
    if (!el.menu.hidden) { closeMenu(); return; }
    el.menu.innerHTML = chapters.map((c, i) => {
      const done = state.cleared_chapters.includes(c.id);
      return `<button data-i="${i}" class="${i === chapterIdx && !ending ? 'cur' : ''}">
        <span class="mk ${done ? 'done' : ''}">${done ? '✓' : '·'}</span>
        <span class="cm-t"><b>${esc(c.short || '')}</b><small>${esc(c.subtitle || '')}</small></span></button>`;
    }).join('');
    el.menu.hidden = false;
    el.chap.setAttribute('aria-expanded', 'true');
    // Land keyboard / screen-reader focus on the chapter being read.
    const cur = el.menu.querySelector('button.cur') || el.menu.querySelector('button');
    cur?.setAttribute('aria-current', 'true');
    cur?.focus({ preventScroll: true });
    cur?.scrollIntoView({ block: 'nearest' });
  });
  el.menu.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-i]');
    if (!b) return;
    play('click');
    closeMenu();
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
    el.auto.textContent = '오토';
    el.auto.classList.toggle('on', state.auto_advance);
    el.auto.setAttribute('aria-pressed', String(state.auto_advance));
  }
  function refreshHeart() { el.heart.textContent = `♡ ${state.affection}`; }

  function onKey(e) {
    // Native dialogs (settings, still, backlog) handle Esc themselves.
    if (prefs.open || still.open || logOpen() || e.isComposing || e.keyCode === 229 || e.repeat || e.altKey || e.ctrlKey || e.metaKey) return;
    if (!el.menu.hidden) { if (e.key === 'Escape') closeMenu(true); return; }
    if (e.target.closest && e.target.closest('input, textarea, select')) return;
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
    clearTimeout(turnTimer);
    noteResize.disconnect();
    clearTimeout(expressionTimer);
    cancelAnimationFrame(raf);
    cancelAnimationFrame(rz);
    clearTimeout(petTimer);
    document.removeEventListener('keydown', onKey);
    mqReduce.removeEventListener('change', updateMotion);
    document.removeEventListener('visibilitychange', handleVisibility);
    window.removeEventListener('resize', onResize);
    offState();
  };
}
