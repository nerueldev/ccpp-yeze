import { activityStats, decodeActivity, goals, titles } from './activity.js?v=57e31bf59b';
import { data, route, quizzes, face, BOSSES } from './data.js?v=57e31bf59b';
import { state, setFlag, recordQuiz, markExprSeen } from './state.js?v=57e31bf59b';
import { reviewQueue } from './review.js?v=57e31bf59b';
import { esc, fmt, codeBlock, noteBody, personalize, choiceNote } from './text.js?v=57e31bf59b';
import { setBgm, play } from './sound.js?v=57e31bf59b';
import { burstHearts } from './fx.js?v=57e31bf59b';

const dateLabel = time => new Date(time).toLocaleString('ko-KR', {
  month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit',
});
const rec = q => state.answered_quizzes[q.id];
export async function pendingCount() {
  return reviewQueue(await quizzes(), state.answered_quizzes).length;
}
const stats = questions => {
  const attempted = questions.filter(rec);
  const right = attempted.filter(q => rec(q).correct).length;
  return { total: questions.length, right, wrong: attempted.length - right, seen: attempted.length };
};

function scopeOf(id) {
  return data.routes.find(r => r.id === id);
}

function summary(index, scope) {
  const questions = Object.values(index).filter(q => !scope || q.routeId === scope.id);
  const now = Date.now();
  const due = reviewQueue(index, state.answered_quizzes, now).map(id => index[id])
    .filter(q => !scope || q.routeId === scope.id);
  const future = questions.map(q => rec(q)?.due).filter(d => d > now);
  return { questions, due, next: future.length ? Math.min(...future) : null };
}

function shell(app, title) {
  setBgm('daily');
  app.className = 'scr sub learning';
  app.innerHTML = `<header class="sub-top">
    <button class="tbtn back" data-hub>‹ 허브</button>
    <div class="st-t"><small class="caps">STUDY ROOM</small><b>${title}</b></div>
    <span class="sp"></span><span class="h-heart">♡ ${state.affection}</span>
  </header><div class="sub-scroll"><main class="learn-body"></main></div>`;
  return app.querySelector('main');
}

function dailyGoals() {
  const { count, goal, streak, best, days } = activityStats(state.activity);
  return `<section class="study-days"><h3>오늘의 목표 <small>${count} / ${goal}문제 ${count >= goal ? '✓ 달성' : ''}</small></h3>
    <progress aria-label="오늘 푼 문제" value="${Math.min(count,goal)}" max="${goal}"></progress>
    <div class="goal-options">${goals.map(n => `<button data-goal="${n}" aria-pressed="${n === goal}">${n}문제</button>`).join('')}</div>
    <b>연속 ${streak}일 · 최고 ${best}일</b>
    <div class="week">${days.map(({label,n},i) => `<span class="${n ? 'active' : ''}">${i === 6 ? '오늘' : label}<strong>${n}</strong></span>`).join('')}</div>
    <small>기기 날짜 기준으로 같은 문제는 하루 한 번만 세요. 목표와 관계없이 한 문제만 풀어도 연속 학습이 이어져요.</small>
  </section>`;
}

function badges(questions) {
  const solved = questions.filter(q => rec(q)?.rewarded);
  const chapterCount = data.routes.flatMap(r => route(r.id).chapters)
    .filter(ch => state.cleared_chapters.includes(ch.id)).length;
  const passed = Object.entries(BOSSES).filter(([kind, boss]) => {
    const total = questions.filter(q => q.boss && q.routeId === boss.route).length;
    return total && state.boss_best[kind] / total >= .7;
  }).length;
  const awards = [
    [titles[0], '첫 문제 정답', solved.length, 1],
    [titles[1], '틀린 뒤 맞힌 문제', solved.filter(q => rec(q).recovered).length, 5],
    [titles[2], '서로 다른 문제 정답', solved.length, 50],
    [titles[3], '스토리 단원 완료', chapterCount, 25],
    [titles[4], '보스전 70% 이상', passed, 4],
    [titles[5], '추억 CG 수집', state.unlocked_cgs.length, 4],
    [titles[6], '연속 학습 일수', state.activity?.best || 0, 3],
    [titles[7], '연속 학습 일수', state.activity?.best || 0, 7],
  ];
  return `<section class="awards"><h3>업적 <small>${awards.filter(([, , n, goal]) => n >= goal).length} / ${awards.length}</small></h3>
    <div>${awards.map(([name, goal, n, max], i) => `<article class="${n >= max ? 'earned' : ''}">
      <b>${n >= max ? '★' : '☆'} ${name}</b><small>${goal} · ${Math.min(n, max)} / ${max}</small>
      ${n >= max ? `<button data-equip="${i}" aria-pressed="${state.activity?.title === name}">${state.activity?.title === name ? '칭호 해제' : '칭호 장착'}</button>` : ''}
    </article>`).join('')}</div></section>`;
}

export async function openReport(app, opts, nav) {
  const index = await quizzes();
  if (!app.isConnected) return;
  const scope = scopeOf(opts.routeId);
  const main = shell(app, '학습 기록 · 업적');
  const { questions, due, next } = summary(index, scope);
  const { right, wrong, seen, total } = stats(questions);
  const rows = data.routes.filter(r => !scope || scope === r).flatMap(r =>
    route(r.id).chapters.map(ch => ({ ch, r, ...stats(ch.quizzes) })));
  const weak = rows.filter(row => row.wrong).sort((a,b) => b.wrong - a.wrong)[0];
  const message = weak ? `「${weak.ch.short}」에 오답이 ${weak.wrong}개 있어. 이 단원부터 같이 짚어 볼까?` :
    due.length ? '전에 맞힌 문제도 다시 떠올려 볼 시간이야. 해설을 보기 전에 먼저 풀어 보자!' :
    next ? `다음 복습은 ${dateLabel(next)}이야. 오늘은 여기까지 해도 좋아 ♡` :
    '먼저 퀴즈를 한 문제 풀어 볼래? 그다음부터 복습할 때를 내가 챙겨 줄게.';
  main.innerHTML = `
    <nav class="chips learn-tabs">${[{id:'', code:'전체'}, ...data.routes].map(r =>
      `<button data-range="${r.id}" aria-pressed="${(scope?.id || '') === r.id}" class="${(scope?.id || '') === r.id ? 'on' : ''}">${esc(r.id ? r.code.split(' ')[0] + ' ' + r.exam.replace('고사','') : r.code)}</button>`).join('')}</nav>
    <section class="overview">
      <div class="ring" style="--a:${right/total*100}%;--b:${seen/total*100}%">
        <div><strong>${seen ? Math.round(right/seen*100) + '%' : '—'}</strong><small>정답률</small></div>
      </div>
      <div><h3>${esc(scope?.code || '전체 문제')} <small>${seen} / ${total} 풀이</small></h3>
        <div class="legend"><span>정답 <b>${right}</b></span><span>오답 <b>${wrong}</b></span><span>미풀이 <b>${total-seen}</b></span></div>
        <small>중복 제외 · 푼 문제의 마지막 답 기준</small>
      </div>
    </section>
    <section class="coach"><img src="${face(weak ? 'thinking' : 'soft_smile')}" alt=""><div>
      <b>C++ 예제쨩</b><p>${esc(message)}</p>
      ${due.length ? `<button class="btn primary small" data-round>맞춤 복습 ${Math.min(5,due.length)}문제 시작</button>` : ''}
      ${weak ? `<button class="btn small" data-practice="${weak.r.id}/${weak.ch.id}/review">단원 오답 풀기</button>` : ''}
      ${!due.length && !weak ? `<button class="btn small" data-practice="${rows[0].r.id}/${rows[0].ch.id}/quiz">단원 퀴즈 열기</button>` : ''}
    </div></section>
    ${!scope ? dailyGoals() + badges(questions) : ''}
    <section class="breakdown"><h3>단원 퀴즈 <small>정답 / 전체 · 단원을 누르면 퀴즈로 이동</small></h3>
    ${rows.map(({ch,r,right,total,wrong}) => `<button data-practice="${r.id}/${ch.id}/quiz">
      <span><small>${esc(r.code)}</small>${esc(ch.short)}</span>
      <span class="track"><i style="width:${100*right/total}%"></i><i style="width:${100*wrong/total}%"></i></span>
      <span>${right} / ${total} ›</span></button>`).join('')}</section>`;
  main.onclick = e => {
    const b = e.target.closest('button');
    if (!b) return;
    play('click');
    if (b.dataset.goal || b.dataset.equip) {
      const log = state.activity ?? decodeActivity();
      const goal = Number(b.dataset.goal);
      if (goals.includes(goal)) {
        setFlag('activity', { ...log, goal });
        main.querySelector('.study-days').outerHTML = dailyGoals();
        main.querySelector(`[data-goal="${goal}"]`).focus({ preventScroll:true });
      } else if (b.closest('.earned')) {
        const title = titles[Number(b.dataset.equip)];
        setFlag('activity', { ...log, title:log.title === title ? '' : title });
        main.querySelector('.awards').outerHTML = badges(questions);
        main.querySelector(`[data-equip="${b.dataset.equip}"]`).focus({ preventScroll:true });
      }
    } else if (b.hasAttribute('data-range')) nav.go('#/report' + (b.dataset.range ? '/' + b.dataset.range : ''));
    else if (b.hasAttribute('data-round')) nav.go('#/review' + (scope ? '/' + scope.id : ''));
    else if (b.dataset.practice) nav.go('#/practice/' + b.dataset.practice);
  };
  app.querySelector('[data-hub]').onclick = () => { play('click'); nav.hub(); };
}

export async function openReview(app, opts, nav) {
  const index = await quizzes();
  if (!app.isConnected) return;
  const scope = scopeOf(opts.routeId);
  const main = shell(app, scope ? scope.code + ' · 맞춤 복습' : '맞춤 복습');
  const scroller = main.parentElement;
  const report = () => nav.go('#/report' + (scope ? '/' + scope.id : ''));
  let batch, cursor, mistakes, answered;

  function begin(skip = []) {
    const { due, next } = summary(index, scope);
    if (!due.length) {
      main.innerHTML = `<section class="coach"><img src="${face('soft_smile')}" alt=""><div>
        <b>${next ? '지금 복습할 문제를 모두 마쳤어!' : '복습할 문제가 아직 없어.'}</b>
        <p>${next ? `다음 복습은 ${dateLabel(next)}부터야.` : '퀴즈를 풀면 틀린 문제는 바로, 맞힌 문제는 하루 뒤에 나타나.'}</p>
        <button class="btn primary" data-report>학습 기록 보기</button>
        <button class="btn" data-start>단원 퀴즈</button></div></section>`;
      return;
    }
    batch = due.filter(q => !skip.includes(q)).slice(0, 5);
    if (!batch.length) batch = due.slice(0, 5);
    cursor = 0;
    mistakes = [];
    show();
  }

  function show() {
    const q = batch[cursor];
    answered = false;
    const reason = !rec(q).correct ? '오답' : rec(q).due ? '복습일 도착' : '이전 기록';
    main.innerHTML = `<div class="round-head"><button class="tbtn" data-report>‹ 학습 기록</button>
        <b>${cursor + 1} / ${batch.length}</b></div>
      <article class="qcard">
        <div class="tags"><span class="badge purple">${reason}</span><span class="badge">${esc(q.source_label)}</span>
        ${q.tag ? `<span class="badge sky">${esc(q.tag)}</span>` : ''}</div>
        <h4>${fmt(q.question)}</h4>${q.code?.trim() ? codeBlock(q.code) : ''}
        <div class="qchoices">${q.choices.map((c,i) =>
          `<button class="qchoice" data-answer="${i}"><span class="qn">${i + 1}</span><span>${fmt(String(c))}</span></button>`).join('')}</div>
        <div class="qfb" aria-live="polite" hidden></div>
    </article>`;
    scroller.scrollTop = 0;
  }

  function answer(b) {
    if (answered) return;
    answered = true;
    const q = batch[cursor];
    const chosen = +b.dataset.answer;
    const ok = chosen === +q.answer_index;
    main.querySelectorAll('[data-answer]').forEach((button, i) => {
      button.disabled = true;
      if (i === +q.answer_index) button.classList.add('correct');
      else if (button === b) button.classList.add('wrong');
    });
    if (!ok) mistakes.push(q);
    recordQuiz(q.id, chosen, ok);
    app.querySelector('.h-heart').textContent = '♡ ' + state.affection;
    play(ok ? 'good' : 'bad');
    if (ok) burstHearts(b, 5);
    const feedback = main.querySelector('.qfb');
    feedback.classList.add(ok ? 'good' : 'bad');
    feedback.hidden = false;
    feedback.innerHTML = `<b>${ok ? '✓ 정답 · 다음 복습 ' + dateLabel(rec(q).due) :
      '다시 보기 · 정답은 ' + (+q.answer_index + 1) + '번'}</b>
      ${choiceNote(q, chosen)}${q.explanation ? noteBody(q.explanation) : ''}
      <button class="btn primary" data-next>${cursor + 1 === batch.length ? '결과 보기' : '다음 문제 ›'}</button>`;
    feedback.querySelector('button[data-next]').focus({preventScroll:true});
    feedback.scrollIntoView({block:'nearest'});
  }

  function finish() {
    const { due, next } = summary(index, scope);
    const expr = mistakes.length ? 'determined' : 'triumph';
    markExprSeen(expr);
    const line = mistakes.length ? `${mistakes.length}문제만 더 살펴보자. 해설을 떠올리면서 다시 풀어 볼래?` :
      personalize('{name}, 이번 복습은 전부 정답이야! ♡');
    main.innerHTML = `<section class="coach"><img src="${face(expr)}" alt=""><div>
      <b>복습 완료 · 정답 ${batch.length - mistakes.length} / ${batch.length}</b>
      <p>${esc(line)}</p>
      <p class="muted small">${due.length ? `지금 복습할 문제 ${due.length}개` : next ? '다음 복습 ' + dateLabel(next) : ''}</p>
      ${mistakes.length ? '<button class="btn primary" data-retry>이번 오답 다시 풀기</button>' : ''}
      ${due.length > mistakes.length ? '<button class="btn" data-round>복습 계속하기</button>' : ''}
      <button class="btn" data-report>학습 기록</button>
    </div></section>`;
    scroller.scrollTop = 0;
  }

  app.querySelector('[data-hub]').onclick = () => { play('click'); nav.hub(); };
  main.onclick = e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.hasAttribute('data-answer')) answer(b);
    else if (b.hasAttribute('data-next') && answered) {
      play('next');
      if (++cursor < batch.length) show();
      else finish();
    } else if (b.hasAttribute('data-retry')) {
      batch = mistakes;
      cursor = 0;
      mistakes = [];
      show();
    } else if (b.hasAttribute('data-round')) begin(mistakes);
    else if (b.hasAttribute('data-report')) report();
    else if (b.hasAttribute('data-start')) {
      const r = scope || scopeOf(state.last_route_id) || data.routes[0];
      const ch = route(r.id).chapters.find(c => c.id === state.last_chapter_id) || route(r.id).chapters[0];
      nav.go(`#/practice/${r.id}/${ch.id}/quiz`);
    }
  };
  const key = e => {
    if (e.repeat || e.isComposing || e.keyCode === 229 || e.altKey || e.ctrlKey || e.metaKey || answered) return;
    if (/^[1-9]$/.test(e.key)) main.querySelector(`[data-answer="${+e.key - 1}"]`)?.click();
  };
  document.addEventListener('keydown', key);
  begin();
  return () => document.removeEventListener('keydown', key);
}
