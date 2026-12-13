import { quizzes, BOSSES, face, route } from './data.js?v=652a12d789';
import { state, recordExam, saveExamResult } from './state.js?v=652a12d789';
import { fmt, esc, codeBlock, noteBody, choiceNote } from './text.js?v=652a12d789';
import { play, setBgm } from './sound.js?v=652a12d789';
import { mountHistory } from './exam-history.js?v=652a12d789';

function shuffle(list) {
  const items = list.slice();
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

function tier(q) {
  const rec = state.answered_quizzes?.[q.id];
  if (state.wrong_ids?.includes(q.id) || rec?.correct === false) return 0; // previous wrong
  if (!rec) return 2; // unseen
  const mastered = rec.correct === true && rec.level >= 2 && rec.due > Date.now();
  return mastered ? 3 : 1; // low mastery : mastered
}

function drawPaper(pool, size, priority) {
  const unique = [...new Map(pool.map(q => [q.id, q])).values()];
  if (!priority) return shuffle(unique).slice(0, size);
  const groups = [[], [], [], []];
  unique.forEach(q => groups[tier(q)].push(q));
  return groups.flatMap(shuffle).slice(0, size);
}

const pad = n => String(n).padStart(2, '0');
const clock = ms => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${pad(Math.floor(s / 60))}:${pad(s % 60)}`;
};

export async function openExam(app, opts, nav) {
  const questions = Object.values(await quizzes());
  if (!app.isConnected) return;
  setBgm('daily');
  const scopes = Object.values(BOSSES).map(b => ({
    ...b, pool: questions.filter(q => q.routeId === b.route),
  }));
  const labels = Object.fromEntries(scopes.map(s => [s.route, s.short + '고사']));
  const cfg = { size: 10, priority: false, minutes: 0 };
  let scope, paper, answers, missed, phase, retryMode = false;
  let deadline = 0, startedAt = 0, limitMs = 0, timerId = 0, finishing = false, announced = new Set();
  app.className = 'scr sub exam';
  app.innerHTML = `<header class="sub-top">
    <button class="tbtn back" data-exit>‹ 허브</button>
    <div class="st-t"><small class="caps">MOCK EXAM</small><b>실전 모의고사</b></div>
    <span class="sp"></span><span class="h-heart"></span>
  </header>
  <div class="exam-nav" hidden></div>
  <div class="sub-scroll"><main class="learn-body"></main></div>
  <dialog class="exam-submit" aria-labelledby="exam-submit-title" aria-describedby="exam-submit-desc"><h3 id="exam-submit-title">답안지를 제출할까요?</h3>
    <p class="exam-warn" id="exam-submit-warn" data-warn hidden></p>
    <p id="exam-submit-desc">제출하면 답을 바꿀 수 없어요. 결과는 학습 기록과 오답노트에 저장돼요.</p>
    <div class="mrow"><button class="btn" data-cancel autofocus>더 검토하기</button>
    <button class="btn primary" data-confirm>제출하고 채점</button></div></dialog>`;
  const $ = selector => app.querySelector(selector);
  const main = $('main'), bar = $('.exam-nav'), dialog = $('dialog');
  const updateHeart = () => { $('.h-heart').textContent = '♡ ' + state.affection; };
  const scrollTop = () => { $('.sub-scroll').scrollTop = 0; };

  function stopTimer() {
    clearInterval(timerId);
    timerId = 0;
    document.removeEventListener('visibilitychange', tick);
  }
  // Unsubmitted answers exist only while taking a paper with at least one answer.
  const dirty = () => phase === 'taking' && !!answers?.size;
  // Browser/Android back or any hash change asks before discarding the paper.
  const leaveGuard = () => {
    if (!app.isConnected || !dirty()) return true;
    if (deadline && Date.now() >= deadline) { finish(true); return false; }
    const ok = confirm('제출하지 않은 답안이 사라져요. 시험을 나갈까요?');
    if (ok && phase === 'taking' && deadline && Date.now() >= deadline) { finish(true); return false; }
    return ok;
  };
  nav.guard?.(leaveGuard);
  // Route changes or a detached view must never leave a timer running.
  // (The router drops the leave guard itself whenever the screen changes.)
  function guardUnload(event) {
    if (!dirty()) return;
    event.preventDefault();
    event.returnValue = true;
  }
  function teardown() {
    window.removeEventListener('beforeunload', guardUnload);
    stopTimer();
    if (dialog.open) dialog.close();
  }

  function tick() {
    if (!app.isConnected) { teardown(); return; }
    if (phase !== 'taking' || !deadline) { teardown(); return; }
    const left = deadline - Date.now();
    const el = $('[data-timer]');
    if (el) {
      el.textContent = clock(left);
      el.closest('.exam-timer')?.classList.toggle('low', left <= 60000);
    }
    for (const m of [5, 1]) {
      if (left <= m * 60000 && !announced.has(m)) {
        announced.add(m);
        const live = $('[data-live]');
        if (live && limitMs > m * 60000) live.textContent = `남은 시간 ${m}분`;
      }
    }
    if (left <= 0) finish(true);
  }

  function optionButtons(name, values, fmtLabel) {
    return values.map(v => `<button type="button" data-opt="${name}" data-val="${v}" aria-pressed="${String(cfg[name] === v)}">${fmtLabel(v)}</button>`).join('');
  }

  function setup() {
    stopTimer();
    phase = 'setup';
    retryMode = false;
    finishing = false;
    deadline = 0;
    bar.hidden = true;
    updateHeart();
    main.innerHTML = `<section class="coach"><img src="${face('determined')}" alt="">
      <div><b>C++ 예제쨩</b><p>어느 시험을 준비하고 있어? 문항 수와 출제 방식을 고르고 범위를 눌러 줘. 답은 마지막에 같이 확인하자!</p></div></section>
      <div class="exam-opts">
        <div class="exam-opt" role="group" aria-label="문항 수"><b>문항 수</b>${optionButtons('size', [10, 20], v => v + '문항')}</div>
        <div class="exam-opt" role="group" aria-label="출제 방식"><b>출제 방식</b>
          <button type="button" data-opt="priority" data-val="false" aria-pressed="${!cfg.priority}">무작위</button>
          <button type="button" data-opt="priority" data-val="true" aria-pressed="${cfg.priority}">취약 문제 우선</button></div>
        <div class="exam-opt" role="group" aria-label="제한 시간"><b>제한 시간</b>${optionButtons('minutes', [0, 10, 20, 30], v => v ? v + '분' : '없음')}
          <small>시간이 끝나면 자동 제출돼요. 미응답은 점수를 얻지 못하지만 오답노트에 들어가지 않아요.</small></div>
      </div>
      <div class="exam-scopes">${scopes.map(s => `<button data-start="${s.route}">
        <span class="caps">${s.pool.length}문항 중 <span data-size>${cfg.size}</span>문항</span><b>${esc(s.short)}고사 ›</b></button>`).join('')}</div>
      <section class="exam-history"></section>
      <article class="qcard"><b>응시 안내</b>
      <span>제출 전까지 답을 바꿀 수 있어요. 새로고침하거나 나가면 미제출 답안은 사라져요.</span>
      <span>취약 문제 우선은 오답부터 뽑고, 이어서 복습이 필요한 문제를 골라요. 오답 재시험은 시간 제한 없이 풀며 성적표에 따로 남지 않아요.</span>
      <span>제출하면 첫 정답 보상과 복습 일정에 반영돼요. 보스전 기록과 CG 해금에는 영향이 없어요.</span></article>`;
    mountHistory($('.exam-history'), state.exam_history || [], labels);
    syncScopes();
    scrollTop();
  }

  function syncScopes() {
    app.querySelectorAll('[data-start]').forEach(btn => {
      const s = scopes.find(x => x.route === btn.dataset.start);
      btn.disabled = s.pool.length < cfg.size;
    });
    app.querySelectorAll('[data-size]').forEach(x => { x.textContent = cfg.size; });
  }

  function card(q, i, graded) {
    const selected = answers.get(q.id);
    const has = Number.isInteger(selected);
    const ok = has && selected === +q.answer_index;
    const badge = !graded ? '' : !has ? '<span class="badge gray">미응답</span>' : `<span class="badge ${ok ? 'mint' : 'red'}">${ok ? '정답' : '오답'}</span>`;
    return `<article class="qcard" data-qid="${esc(q.id)}" tabindex="-1">
      <div class="tags"><span class="badge purple">Q${i + 1}</span><span class="badge">${esc(q.source_label)}</span>${badge}</div>
      <h4>${fmt(q.question)}</h4>${q.code?.trim() ? codeBlock(q.code) : ''}
      <div class="qchoices">${q.choices.map((c,k) => {
        const mark = !graded ? '' : k === +q.answer_index ? 'correct' : k === selected ? 'wrong' : '';
        return `<button class="qchoice ${mark}" data-choice="${k}" aria-pressed="${selected === k}" ${graded ? 'disabled' : ''}>
          <span class="qn">${k + 1}</span><span>${fmt(String(c))}</span></button>`;
      }).join('')}</div>
      ${graded ? `<div class="qfb ${!has ? '' : ok ? 'good' : 'bad'}"><b>${has ? `내 답 ${selected + 1}번` : '풀지 못한 문제'} · 정답 ${+q.answer_index + 1}번</b>${choiceNote(q, selected)}${noteBody(q.explanation || '')}</div>` : ''}
    </article>`;
  }

  function begin(list, retry = false) {
    stopTimer();
    phase = 'taking';
    finishing = false;
    retryMode = retry;
    paper = list;
    answers = new Map();
    announced = new Set();
    startedAt = Date.now();
    limitMs = !retry && cfg.minutes ? cfg.minutes * 60000 : 0;
    deadline = limitMs ? startedAt + limitMs : 0;
    bar.hidden = false;
    bar.innerHTML = `<div><div class="exam-row"><b>${esc(scope.short)} · <span data-count></span></b>
      <button class="btn primary small" data-submit>제출하기</button></div>
      ${limitMs ? `<p class="exam-timer">남은 시간 <b data-timer role="timer" aria-live="off">${clock(limitMs)}</b></p><span class="sr-only" role="status" aria-live="polite" data-live></span>` : ''}
      <div class="exam-numbers">${paper.map((_,i) => `<button data-jump="${i}">${i+1}</button>`).join('')}</div>
      <p role="alert" hidden data-missing></p></div>`;
    main.innerHTML = paper.map((q,i) => card(q,i,false)).join('');
    progress();
    scrollTop();
    if (limitMs) {
      timerId = setInterval(tick, 250);
      document.addEventListener('visibilitychange', tick);
    }
  }

  function progress() {
    $('[data-count]').textContent = `${answers.size} / ${paper.length} 응답`;
    bar.querySelectorAll('[data-jump]').forEach((b,i) => {
      const done = answers.has(paper[i].id);
      b.classList.toggle('filled', done);
      b.setAttribute('aria-label', `${i+1}번 ${done ? '응답 완료' : '미응답'}`);
    });
    const missing = paper.flatMap((q,i) => answers.has(q.id) ? [] : [i+1]);
    $('[data-missing]').textContent = `미응답 · ${missing.join(', ')}번을 확인해 주세요.`;
    if (!missing.length) $('[data-missing]').hidden = true;
    return missing;
  }

  function jump(i) {
    const target = main.querySelectorAll('[data-qid]')[i];
    target.focus({ preventScroll:true });
    target.scrollIntoView({block:'start'});
  }

  function reviewPlan() {
    if (!missed.length) return '';
    const chapters = route(scope.route).chapters;
    const groups = new Map();
    for (const q of missed) {
      const chapter = chapters.find(ch => ch.id === q.chapterId);
      const label = chapter?.short || q.tag || q.source_label;
      const key = chapter?.id || label;
      if (!groups.has(key)) groups.set(key, { label, chapter, numbers:[] });
      groups.get(key).numbers.push(paper.indexOf(q) + 1);
    }
    const rows = [...groups.values()].sort((a,b) => b.numbers.length - a.numbers.length);
    return `<section class="exam-plan"><h3>이번 시험에서 다시 볼 내용</h3>
      <p>오답이 많은 순서야. 번호를 누르면 해당 문제의 해설로 이동해.</p>
      ${rows.map(({label, chapter, numbers}) => `<div class="exam-topic">
        <b>${esc(label)} <small>오답 ${numbers.length}개</small></b>
        ${chapter ? `<a target="_blank" rel="noopener" href="#/practice/${esc(scope.route)}/${esc(chapter.id)}/sim">단원 실습 ↗<span class="sr-only"> 새 탭</span></a>` : ''}
        <div>${numbers.map(n => `<button data-explain="${n}" aria-label="${n}번 해설 보기">Q${n}</button>`).join('')}</div>
      </div>`).join('')}
    </section>`;
  }

  // Single grading path for manual submit and timeout; guarded against races.
  function finish(timedOut) {
    if (phase !== 'taking' || finishing) return;
    // Manual grading only happens through the confirmation dialog (which warns about blanks).
    if (!timedOut && !dialog.open) return;
    finishing = true;
    const now = Date.now();
    stopTimer();
    phase = 'graded';
    window.removeEventListener('beforeunload', guardUnload);
    if (dialog.open) dialog.close();
    bar.hidden = true;
    const attempted = paper.filter(q => answers.has(q.id));
    const skipped = paper.filter(q => !answers.has(q.id));
    if (attempted.length) recordExam(attempted, answers);
    updateHeart();
    missed = attempted.filter(q => answers.get(q.id) !== +q.answer_index);
    const correct = attempted.length - missed.length;
    let historySaved = true;
    if (!retryMode && attempted.length) {
      const end = deadline ? Math.min(now, deadline) : now;
      try {
        saveExamResult({ routeId: scope.route, at: now, correct, total: paper.length,
          answered: attempted.length, seconds: Math.max(0, Math.round((end - startedAt) / 1000)) });
      } catch {
        historySaved = false;
      }
    }
    play(missed.length || skipped.length ? 'good' : 'unlock');
    const historyNote = !historySaved ? ' · 기기 시각 오류로 성적표 미저장' : '';
    const note = timedOut || skipped.length || !historySaved
      ? `<p>${timedOut ? '시간 종료' : skipped.length ? '미응답 포함 제출' : '제출 완료'} · 응답 ${attempted.length}개 · 미응답 ${skipped.length}개${attempted.length ? historyNote : ' · 성적 미저장'}</p>` : '';
    main.innerHTML = `<section class="coach"><img src="${face(missed.length || skipped.length ? 'soft_smile' : 'triumph')}" alt=""><div>
      <b>${esc(scope.short)} · 정답 <span data-score>${correct} / ${paper.length}</span></b>
      ${note}
      <p>${missed.length ? `틀린 ${missed.length}문제를 오답노트에 남겼어. 아래에서 해설을 확인하자!` : attempted.length ? (skipped.length ? '푼 문제는 모두 맞혔어! 못 푼 문제의 해설도 읽어 보자.' : '전부 맞혔어! 이 기세로 다른 범위도 도전해 볼까? ♡') : '푼 문제가 없어서 채점할 내용이 없어. 해설만 훑어볼까?'}</p>
      ${missed.length ? `<button class="btn primary small" data-retry>오답 ${missed.length}개 다시 풀기</button>` : ''}
      <button class="btn small" data-new>새 시험</button><button class="btn small" data-report>학습 기록</button>
      </div></section>` +
      reviewPlan() +
      paper.map((q,i) => answers.has(q.id) ? card(q,i,true) : '').join('') +
      (skipped.length ? `<div class="exam-skipped"><h3>풀지 못한 문제 ${skipped.length}개</h3>
        <p>오답노트와 복습 일정에는 반영되지 않아요.</p>
        ${paper.map((q,i) => answers.has(q.id) ? '' : card(q,i,true)).join('')}</div>` : '') +
      '<button class="btn" data-top>결과로 돌아가기 ↑</button>';
    scrollTop();
  }

  app.onclick = e => {
    const b = e.target.closest('button');
    if (!b || b.disabled) return;
    const d = b.dataset;
    if (phase === 'taking' && deadline && Date.now() >= deadline) {
      finish(true);
      return;
    }
    if ('exit' in d) {
      if (phase !== 'taking' || !answers.size || confirm('제출하지 않은 답안이 사라져요. 허브로 돌아갈까요?')) {
        if (phase === 'taking' && deadline && Date.now() >= deadline) { finish(true); return; }
        stopTimer();
        nav.guard?.(null); // already confirmed: don't ask twice on the hash change
        nav.hub();
      }
    } else if (d.opt && phase === 'setup') {
      cfg[d.opt] = d.opt === 'priority' ? d.val === 'true' : +d.val;
      app.querySelectorAll(`[data-opt="${d.opt}"]`).forEach(x => x.setAttribute('aria-pressed', String(x === b)));
      syncScopes();
    } else if (d.start) {
      scope = scopes.find(s => s.route === d.start);
      begin(drawPaper(scope.pool, cfg.size, cfg.priority));
    } else if ('choice' in d && phase === 'taking') {
      const row = b.closest('article');
      if (!answers.size) window.addEventListener('beforeunload', guardUnload);
      answers.set(row.dataset.qid, +d.choice);
      $('[data-missing]').hidden = true;
      row.querySelectorAll('[data-choice]').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
      progress();
      play('click');
    } else if ('jump' in d) jump(+d.jump);
    else if ('submit' in d) {
      if (phase !== 'taking') return;
      const missing = progress();
      const flag = $('[data-missing]');
      // First press points at the blanks; pressing again offers to submit anyway.
      if (missing.length && flag.hidden) { flag.hidden = false; jump(missing[0]-1); return; }
      const warn = $('[data-warn]');
      warn.textContent = missing.length ? `미응답 ${missing.length}개가 있어요. 그래도 제출할까요?` : '';
      warn.hidden = !missing.length;
      dialog.setAttribute('aria-describedby', missing.length ? 'exam-submit-warn exam-submit-desc' : 'exam-submit-desc');
      dialog.showModal();
    } else if ('cancel' in d) dialog.close();
    else if ('confirm' in d) finish(false);
    else if (d.explain && phase === 'graded') {
      const q = paper[Number(d.explain)-1];
      const target = [...main.querySelectorAll('[data-qid]')].find(row => row.dataset.qid === q.id);
      target.focus({preventScroll:true});
      target.querySelector('.qfb').scrollIntoView({block:'center'});
    }
    else if ('retry' in d) begin(missed, true);
    else if ('new' in d) setup();
    else if ('report' in d) nav.go('#/report/' + scope.route);
    else if ('top' in d) scrollTop();
  };
  setup();
  return teardown;
}
