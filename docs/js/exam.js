import { quizzes, BOSSES, face } from './data.js?v=9dfd7ab133';
import { state, recordExam } from './state.js?v=9dfd7ab133';
import { fmt, esc, codeBlock, noteBody } from './text.js?v=9dfd7ab133';
import { play, setBgm } from './sound.js?v=9dfd7ab133';

function drawPaper(pool) {
  const items = pool.slice();
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items.slice(0, 10);
}

export async function openExam(app, opts, nav) {
  const questions = Object.values(await quizzes());
  if (!app.isConnected) return;
  setBgm('daily');
  const scopes = Object.values(BOSSES).map(b => ({
    ...b, pool: questions.filter(q => q.routeId === b.route),
  }));
  let scope, paper, answers, missed, phase;
  app.className = 'scr sub exam';
  app.innerHTML = `<header class="sub-top">
    <button class="tbtn back" data-exit>‹ 허브</button>
    <div class="st-t"><small class="caps">MOCK EXAM</small><b>실전 모의고사</b></div>
    <span class="sp"></span><span class="h-heart"></span>
  </header>
  <div class="exam-nav" hidden></div>
  <div class="sub-scroll"><main class="learn-body"></main></div>
  <dialog class="exam-submit"><h3>답안지를 제출할까요?</h3>
    <p>제출하면 답을 바꿀 수 없어요. 결과는 학습 기록과 오답노트에 저장돼요.</p>
    <div class="mrow"><button class="btn" data-cancel>더 검토하기</button>
    <button class="btn primary" data-confirm>제출하고 채점</button></div></dialog>`;
  const $ = selector => app.querySelector(selector);
  const main = $('main'), bar = $('.exam-nav'), dialog = $('dialog');
  const updateHeart = () => { $('.h-heart').textContent = '♡ ' + state.affection; };
  const scrollTop = () => { $('.sub-scroll').scrollTop = 0; };
  function setup() {
    phase = 'setup';
    bar.hidden = true;
    updateHeart();
    main.innerHTML = `<section class="coach"><img src="${face('determined')}" alt="">
      <div><b>C++ 예제쨩</b><p>어느 시험을 준비하고 있어? 범위를 고르면 서로 다른 열 문제를 뽑아 줄게. 답은 마지막에 같이 확인하자!</p></div></section>
      <div class="exam-scopes">${scopes.map(s => `<button data-start="${s.route}" ${s.pool.length < 10 ? 'disabled' : ''}>
        <span class="caps">${s.pool.length}문항 중 10문항</span><b>${esc(s.short)}고사 ›</b></button>`).join('')}</div>
      <article class="qcard"><b>응시 안내</b>
      <span>시간 제한 없이 풀고 제출 전까지 답을 바꿀 수 있어요. 새로고침하거나 나가면 미제출 답안은 사라져요.</span>
      <span>제출하면 첫 정답 보상과 복습 일정에 반영돼요. 보스전 기록과 CG 해금에는 영향이 없어요.</span></article>`;
    scrollTop();
  }

  function card(q, i, graded) {
    const selected = answers.get(q.id);
    const ok = selected === +q.answer_index;
    return `<article class="qcard" data-qid="${esc(q.id)}" tabindex="-1">
      <div class="tags"><span class="badge purple">Q${i + 1}</span><span class="badge">${esc(q.source_label)}</span>
      ${graded ? `<span class="badge ${ok ? 'mint' : 'red'}">${ok ? '정답' : '오답'}</span>` : ''}</div>
      <h4>${fmt(q.question)}</h4>${q.code?.trim() ? codeBlock(q.code) : ''}
      <div class="qchoices">${q.choices.map((c,k) => {
        const mark = !graded ? '' : k === +q.answer_index ? 'correct' : k === selected ? 'wrong' : '';
        return `<button class="qchoice ${mark}" data-choice="${k}" aria-pressed="${selected === k}" ${graded ? 'disabled' : ''}>
          <span class="qn">${k + 1}</span><span>${fmt(String(c))}</span></button>`;
      }).join('')}</div>
      ${graded ? `<div class="qfb ${ok ? 'good' : 'bad'}"><b>내 답 ${selected+1}번 · 정답 ${+q.answer_index+1}번</b>${noteBody(q.explanation || '')}</div>` : ''}
    </article>`;
  }

  function begin(list) {
    phase = 'taking';
    paper = list;
    answers = new Map();
    bar.hidden = false;
    bar.innerHTML = `<div><div class="exam-row"><b>${esc(scope.short)} · <span data-count></span></b>
      <button class="btn primary small" data-submit>제출하기</button></div>
      <div class="exam-numbers">${paper.map((_,i) => `<button data-jump="${i}">${i+1}</button>`).join('')}</div>
      <p role="alert" hidden data-missing></p></div>`;
    main.innerHTML = paper.map((q,i) => card(q,i,false)).join('');
    progress();
    scrollTop();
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

  function grade() {
    if (phase !== 'taking' || !dialog.open || answers.size !== paper.length) return;
    phase = 'graded';
    dialog.close();
    bar.hidden = true;
    recordExam(paper, answers);
    updateHeart();
    missed = paper.filter(q => answers.get(q.id) !== +q.answer_index);
    play(missed.length ? 'good' : 'unlock');
    main.innerHTML = `<section class="coach"><img src="${face(missed.length ? 'soft_smile' : 'triumph')}" alt=""><div>
      <b>${esc(scope.short)} · 정답 <span data-score>${paper.length - missed.length} / ${paper.length}</span></b>
      <p>${missed.length ? `틀린 ${missed.length}문제를 오답노트에 남겼어. 아래에서 해설을 확인하자!` : '전부 맞혔어! 이 기세로 다른 범위도 도전해 볼까? ♡'}</p>
      ${missed.length ? `<button class="btn primary small" data-retry>오답 ${missed.length}개 다시 풀기</button>` : ''}
      <button class="btn small" data-new>새 시험</button><button class="btn small" data-report>학습 기록</button>
      </div></section>` + paper.map((q,i) => card(q,i,true)).join('') +
      '<button class="btn" data-top>결과로 돌아가기 ↑</button>';
    scrollTop();
  }

  app.onclick = e => {
    const b = e.target.closest('button');
    if (!b || b.disabled) return;
    const d = b.dataset;
    if ('exit' in d) {
      if (phase !== 'taking' || !answers.size || confirm('제출하지 않은 답안이 사라져요. 허브로 돌아갈까요?')) nav.hub();
    } else if (d.start) {
      scope = scopes.find(s => s.route === d.start);
      begin(drawPaper(scope.pool));
    } else if ('choice' in d && phase === 'taking') {
      const row = b.closest('article');
      answers.set(row.dataset.qid, +d.choice);
      row.querySelectorAll('[data-choice]').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
      progress();
      play('click');
    } else if ('jump' in d) jump(+d.jump);
    else if ('submit' in d) {
      const missing = progress();
      if (missing.length) { $('[data-missing]').hidden = false; jump(missing[0]-1); }
      else dialog.showModal();
    } else if ('cancel' in d) dialog.close();
    else if ('confirm' in d) grade();
    else if ('retry' in d) begin(missed);
    else if ('new' in d) setup();
    else if ('report' in d) nav.go('#/report/' + scope.route);
    else if ('top' in d) scrollTop();
  };
  setup();
}
