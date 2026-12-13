// Study screens: practice (simulators + chapter quizzes), boss battle,
// wrong-answer note and code codex. Same rules as the Godot build.
import { mountPrediction } from './prediction.js?v=57e31bf59b';
import { data, route, face, resolveExpr, BOSSES, loadBoss, loadCodex, quizzes, EXPRESSIONS } from './data.js?v=57e31bf59b';
import { state, recordQuiz, recordBossScore, dropWrong, markExprSeen } from './state.js?v=57e31bf59b';
import { fmt, strip, esc, personalize, codeBlock, codeLine, noteBody, choiceNote } from './text.js?v=57e31bf59b';
import { play, setBgm } from './sound.js?v=57e31bf59b';
import { burstHearts, vibrate } from './fx.js?v=57e31bf59b';
import { buildSim } from './sims.js?v=57e31bf59b';

const EXPR = new Set(EXPRESSIONS);
const pickOf = (a) => a[Math.floor(Math.random() * a.length)];
const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];
const mqReduce = matchMedia('(prefers-reduced-motion: reduce)');
const scrollBehavior = () => (mqReduce.matches ? 'auto' : 'smooth');

function header(title, kicker, backLabel = '‹ 허브') {
  return `<header class="sub-top">
    <button class="tbtn back" data-back>${esc(backLabel)}</button>
    <div class="st-t">${kicker ? `<small class="caps">${esc(kicker)}</small>` : ''}<b>${esc(title)}</b></div>
    <span class="sp"></span><span class="h-heart">♡ ${state.affection}</span>
  </header>`;
}

/** Keep the header heart in sync with affection. Returns the unsubscribe function. */
function liveHeart(app, nav) {
  return nav.onState(() => {
    const h = app.querySelector('.h-heart');
    if (h) h.textContent = `♡ ${state.affection}`;
  });
}

const juiceGood = (btn) => { burstHearts(btn, 7); vibrate(15); };
const juiceBad = () => vibrate([20, 30, 20]);

/** Yeje's reaction box. `dock` on wide screens, a bar on phones. */
function yeje(root, sel, initialExpr, initialText) {
  const box = root.querySelector(sel);
  box.innerHTML = `<button type="button" class="yj-face" aria-label="예제쨩에게 응원받기"><img alt=""></button>
    <div class="yj-talk"><b>C++ 예제쨩</b><p aria-live="polite"></p></div>`;
  const img = box.querySelector('img');
  const p = box.querySelector('p');
  const talk = box.querySelector('.yj-talk');
  const phone = box.closest('.pr-main') && matchMedia('(max-aspect-ratio: 100/103)');
  const syncBar = () => {
    box.classList.remove('open');
    if (phone?.matches) {
      talk.setAttribute('role', 'button');
      talk.setAttribute('tabindex', '0');
      talk.setAttribute('aria-expanded', 'false');
    } else {
      for (const attr of ['role','tabindex','aria-expanded']) talk.removeAttribute(attr);
    }
  };
  syncBar();
  phone?.addEventListener('change', syncBar);
  const set = (mood, text, animate = true) => {
    const ex = EXPR.has(mood) ? mood : resolveExpr({ mood, text });
    markExprSeen(ex);
    img.src = face(ex);
    p.textContent = strip(text);
    if (!animate) return;
    const f = box.querySelector('.yj-face');
    f.classList.remove('pop', 'shake');
    void f.offsetWidth;
    f.classList.add(['panic', 'shocked', 'angry', 'frustrated', 'surprised'].includes(ex) ? 'shake' : 'pop');
  };
  set(initialExpr, initialText, false);
  // The face cheers; the text toggles the phone bar's 3-line clamp so feedback is never lost.
  const toggle = () => {
    if (!phone?.matches) return;
    const open = !box.classList.contains('open');
    box.classList.toggle('open', open);
    talk.setAttribute('aria-expanded', String(open));
  };
  box.addEventListener('click', (e) => {
    if (e.target.closest('.yj-talk')) { toggle(); return; }
    if (!e.target.closest('.yj-face')) return;
    const lines = data.meta.pet_lines || [];
    if (!lines.length) return;
    const l = pickOf(lines);
    play('pet');
    set(resolveExpr(l), l.text);
  });
  talk.addEventListener('keydown', (e) => {
    if (!phone?.matches || (e.key !== 'Enter' && e.key !== ' ')) return;
    e.preventDefault();
    e.stopPropagation();
    toggle();
  });
  set.dispose = () => phone?.removeEventListener('change', syncBar);
  return set;
}

// ── Practice ─────────────────────────────────────────────────
export function openPractice(app, { routeId, chapterId, tab }, nav) {
  const r = route(routeId);
  const chapters = r?.chapters || [];
  let ci = Math.max(0, chapters.findIndex((c) => c.id === chapterId));
  let wrongOnly = tab === 'review';
  let active = tab === 'quiz' || wrongOnly ? 'quiz' : 'sim';
  let simCleanup = null;
  setBgm('daily');
  app.className = 'scr sub practice';
  app.innerHTML = `${header('실습 · 퀴즈', `${r.meta.code} · ${r.meta.title}`)}
    <div class="pr-head">
      <div class="chapter-rail">
        <div class="chips" role="group" aria-label="단원 선택"></div>
        <div class="chapter-track" aria-hidden="true" hidden><i></i></div>
      </div>
      <div class="tabs">
        <button data-tab="sim">라이브 시뮬레이터</button>
        <button data-tab="quiz">단원 연습 퀴즈</button>
        <span class="sp"></span>
        <button class="tbtn" data-story>스토리로 ›</button>
      </div>
    </div>
    <div class="pr-main">
      <aside class="yeje"></aside>
      <div class="pr-scroll"><div class="pr-content"></div></div>
    </div>`;
  const say = yeje(app, '.yeje', 'soft_smile', '직접 버튼을 눌러보면서 원리를 눈으로 확인해 봐! 백 번 외우는 것보다 훨씬 기억에 잘 남아 ♡');
  const chips = app.querySelector('.chips');
  const content = app.querySelector('.pr-content');
  const scroller = app.querySelector('.pr-scroll');

  const track = app.querySelector('.chapter-track');
  function syncChips() {
    const {clientWidth, scrollWidth, scrollLeft} = chips;
    track.hidden = scrollWidth <= clientWidth;
    if (track.hidden) return;
    const thumb = track.firstElementChild;
    thumb.style.width = (100 * clientWidth / scrollWidth) + '%';
    thumb.style.marginLeft = (100 * Math.max(0, Math.min(scrollLeft, scrollWidth - clientWidth)) / scrollWidth) + '%';
  }
  const railObserver = new ResizeObserver(syncChips);
  railObserver.observe(chips);
  chips.addEventListener('scroll', syncChips, {passive:true});

  function drawChips() {
    chips.innerHTML = chapters.map((c, i) => {
      const done = state.cleared_chapters.includes(c.id);
      return `<button data-ci="${i}" class="${i === ci ? 'on' : ''}">${done ? '<span class="ok">✓</span> ' : ''}${esc(c.short || c.id)}</button>`;
    }).join('');
    chips.querySelector('.on')?.scrollIntoView({ block: 'nearest', inline: 'center' });
    syncChips();
  }

  function render() {
    simCleanup?.();
    simCleanup = null;
    app.querySelectorAll('[data-tab]').forEach((b) => b.classList.toggle('on', b.dataset.tab === active));
    const ch = chapters[ci];
    content.innerHTML = `<h2 class="pr-title">${esc(ch.title || '')}</h2>${ch.source ? `<p class="src">${esc(ch.source)}</p>` : ''}`;
    scroller.scrollTop = 0;
    if (active === 'sim') {
      const sims = ch.simulators || [];
      if (!sims.length) {
        content.insertAdjacentHTML('beforeend', '<p class="muted">이 단원은 퀴즈 탭에서 실전 문제를 풀어보세요!</p>');
        return;
      }
      const host = document.createElement('div');
      host.className = 'simhost';
      content.appendChild(host);
      simCleanup = buildSim(host, sims[0], say);
      const t = sims[0].title || '';
      say('excited', sims[0].kind === 'trace'
        ? `「${t}」 같이 따라가 보자! 다음 ▶을 누를 때마다 변수 상자랑 출력이 어떻게 바뀌는지 봐 줘 ♡`
        : `「${t}」 버튼을 이것저것 눌러 보면서 결과가 어떻게 달라지는지 관찰해 봐 ♡`);
    } else quizList(ch);
  }

  function quizList(ch) {
    const qs = ch.quizzes || [];
    const solved = qs.filter((q) => state.answered_quizzes[q.id]?.correct).length;
    content.insertAdjacentHTML('beforeend', `<div class="ql-top"><b class="ok">단원 퀴즈 정답 ${solved} / ${qs.length}</b><button class="sbtn" data-filter>${wrongOnly ? '전체 문제 보기' : '오답만 모아보기'}</button></div>`);
    say('determined', wrongOnly ? '정답은 잠시 가려 뒀어. 왜 그 답인지 생각하고 골라 봐!' : `단원 퀴즈 ${qs.length}문항이야! 틀려도 호감도는 안 깎이고 오답노트에 자동 저장되니 편하게 풀어 봐 ♡`);
    let shown = 0;
    qs.forEach((q, i) => {
      const rec = state.answered_quizzes[q.id];
      const has = rec && rec.chosen >= 0;
      const ok = !!rec?.correct;
      if (wrongOnly && !state.wrong_ids.includes(q.id)) return;
      shown++;
      const card = document.createElement('article');
      card.className = 'qcard' + (ok ? ' solved' : '');
      card.innerHTML = `<h4>${i + 1}. ${fmt(q.question)}</h4>${q.code?.trim() ? codeBlock(q.code) : ''}
        <div class="qchoices">${(q.choices || []).map((c, k) => `<button class="qchoice" data-k="${k}"><span class="qn">${k + 1}</span><span>${fmt(String(c))}</span></button>`).join('')}</div>
        <div class="qfb" hidden></div>`;
      const btns = [...card.querySelectorAll('.qchoice')];
      const fb = card.querySelector('.qfb');
      const ans = +q.answer_index || 0;
      const mark = (chosen) => btns.forEach((b, k) => {
        b.classList.toggle('correct', k === ans);
        b.classList.toggle('wrong', k === chosen && k !== ans);
      });
      const feedback = (good, selected) => {
        fb.hidden = false;
        fb.className = 'qfb ' + (good ? 'good' : 'bad');
        fb.innerHTML = `<b>${good ? '✓ 정답!' : '오답 (오답노트에 저장됨)'}</b> ${choiceNote(q, selected)}${fmt(q.explanation || '')}`;
      };
      if (has && !wrongOnly) { mark(rec.chosen); feedback(ok, rec.chosen); }
      btns.forEach((b, k) => b.addEventListener('click', () => {
        const good = k === ans;
        recordQuiz(q.id, k, good);
        mark(k);
        feedback(good, k);
        card.classList.toggle('solved', good);
        if (wrongOnly && good) btns.forEach(x => { x.disabled = true; });
        if (good) { play('good'); juiceGood(b); say(pickOf(['excited', 'proud', 'laugh', 'wink']), q.npc_correct || '정답이야!! ♡'); }
        else { play('bad'); juiceBad(); say(pickOf(['teary', 'welling', 'surprised', 'pout']), q.npc_wrong || '괜찮아, 해설 보고 한 번 더 잡자!'); }
        const s = qs.filter((x) => state.answered_quizzes[x.id]?.correct).length;
        content.querySelector('.ql-top .ok').textContent = `단원 퀴즈 정답 ${s} / ${qs.length}`;
        if (wrongOnly && !qs.some(x => state.wrong_ids.includes(x.id))) {
          say('triumph', '이 단원 오답을 모두 해결했어! 오늘도 한 걸음 더 나아갔네 ♡');
        }
      }));
      content.appendChild(card);
    });
    if (!shown) content.insertAdjacentHTML('beforeend', '<p class="ok big">★ 이 단원에 다시 풀 오답이 하나도 없어요! 최고예요 ♡</p>');
  }

  app.addEventListener('click', (e) => {
    const t = e.target.closest('button');
    if (!t) return;
    if (t.dataset.back !== undefined) { play('click'); nav.hub(); }
    else if (t.dataset.ci || t.dataset.tab || t.dataset.filter !== undefined) {
      play('click');
      if (t.dataset.ci) ci = +t.dataset.ci;
      if (t.dataset.tab) active = t.dataset.tab;
      wrongOnly = t.dataset.filter !== undefined && !wrongOnly;
      nav.replace(`#/practice/${routeId}/${chapters[ci].id}/${wrongOnly ? 'review' : active}`);
      drawChips();
      render();
    }
    else if (t.dataset.story !== undefined) { play('click'); nav.go(`#/story/${routeId}/${chapters[ci].id}`); }
  });
  drawChips();
  render();
  const offHeart = liveHeart(app, nav);
  return () => { railObserver.disconnect(); simCleanup?.(); say.dispose(); offHeart(); };
}

// ── Boss battle ──────────────────────────────────────────────
const LINES_START = ['보스 등장! 침착하게 코드 한 줄씩 따라가 보자. 내가 옆에 있을게 ♡', '여기서 밀리면 안 돼! 이번 문제도 트레이스부터 차근차근!', '후훗, 이 문제는 시험에 진짜 잘 나오는 유형이야. 집중!'];
const LINES_CORRECT = ['정답! 보스한테 크리티컬 히트 들어갔어 ♡', '역시 {name}! 이 기세로 끝까지 가자!', '완벽해! 지금 콤보 끊기지 않게 조심해~'];
const LINES_WRONG = ['으앗, 아깝다…! 괜찮아, 오답노트에 저장해 뒀으니까 나중에 꼭 복습하자!', '함정에 걸렸네…! 해설 읽고 다음 문제에서 만회하자구!', '틀려도 호감도는 안 깎여! 대신 이 포인트는 꼭 기억해 줘 ♡'];

export async function openBoss(app, { kind }, nav) {
  const boss = BOSSES[kind] || BOSSES.cpp_boss;
  const exam = (await loadBoss())[kind] || [];
  if (!app.isConnected) return;
  const target = Math.ceil(exam.length * 0.7);
  let qs, total, missed, reviewing, order;
  let idx = 0, score = 0, combo = 0, maxCombo = 0, wrongRun = 0, answered = false, recorded = false;
  app.className = 'scr sub bossfight';
  app.innerHTML = `${header(boss.name, 'EXAM BOSS')}
    <div class="sub-scroll"><div class="bt-wrap">
      <div class="bt-side">
        <section class="bosscard">
          <div class="bc-top"><b>★ ${esc(boss.name)}</b><span class="hp-t"></span></div>
          <div class="hp"><i></i></div>
          <div class="bc-stat"><span class="prog-t"></span><span class="combo"></span></div>
          <div class="pbar"><i></i></div>
        </section>
        <section class="yeje boss-yeje"></section>
      </div>
      <div class="bt-main">
        <section class="qbox"><div class="tags"></div><h3 class="qq"></h3><div class="qcode"></div></section>
        <div class="bchoices"></div>
        <section class="explain" hidden><b class="ex-t"></b><div class="ex-b"></div><button class="btn primary" data-next></button></section>
      </div>
    </div>
    <section class="result" hidden></section></div>`;
  const $ = (s) => app.querySelector(s);
  const say = yeje(app, '.boss-yeje', 'determined', LINES_START[0]);

  function status() {
    const goal = reviewing ? total : target;
    const left = Math.max(0, goal - score);
    const hp = goal ? Math.round(100 * left / goal) : 100;
    $('.hp-t').textContent = reviewing ? `복습 ${score}/${total}` : `HP ${hp}%`;
    $('.hp i').style.width = (reviewing ? 100 - hp : hp) + '%';
    $('.prog-t').textContent = `문제 ${Math.min(idx + 1, Math.max(1, total))} / ${total}  ·  정답 ${score}`;
    $('.combo').textContent = combo > 0 ? `★ ${combo} 콤보` : '콤보 0';
    $('.combo').classList.toggle('hot', combo > 0);
    $('.pbar i').style.width = `${total ? ((idx + (answered ? 1 : 0)) / total) * 100 : 0}%`;
  }

  function show() {
    answered = false;
    const q = qs[idx];
    $('.explain').hidden = true;
    $('.tags').innerHTML = `<span class="badge red">Q${idx + 1}</span>${q.tag ? `<span class="badge">${esc(q.tag)}</span>` : ''}`;
    $('.qq').innerHTML = fmt(q.question);
    $('.qcode').innerHTML = q.code?.trim() ? codeBlock(q.code) : '';
    // Keep original indices in saves even when review choices move.
    order = q.choices.map((_, i) => i);
    if (reviewing && order.length > 1) {
      const offset = 1 + Math.floor(Math.random() * (order.length - 1));
      order.push(...order.splice(0, offset));
    }
    $('.bchoices').innerHTML = order.map((k, i) => `<button class="qchoice" data-i="${i}"><span class="qn">${LETTERS[i] || i + 1}</span><span>${fmt(String(q.choices[k]))}</span></button>`).join('');
    if (reviewing) say('focus', '이번엔 보기 순서를 바꿨어. 답을 고르기 전에 왜 그런지 나한테 설명해 볼래?');
    else if (idx > 0) say(['focus', 'determined', 'smug', 'thinking'][idx % 4], LINES_START[idx % LINES_START.length]);
    status();
    $('.sub-scroll').scrollTop = 0;
  }

  function choose(chosen) {
    if (answered || idx >= total) return;
    answered = true;
    const q = qs[idx];
    const ans = +q.answer_index || 0;
    const ok = order[chosen] === ans;
    app.querySelectorAll('.bchoices .qchoice').forEach((b, i) => {
      b.disabled = true;
      if (order[i] === ans) b.classList.add('correct');
      else if (i === chosen) b.classList.add('wrong');
      else b.classList.add('dim');
    });
    recordQuiz(q.id, order[chosen], ok);
    const ex = $('.explain');
    if (ok) {
      score++; combo++; maxCombo = Math.max(maxCombo, combo);
      play('good');
      let line = q.npc_correct || LINES_CORRECT[score % LINES_CORRECT.length];
      if (combo >= 3) line = `${combo} 콤보!! ` + line;
      say(['excited', 'triumph', 'proud', 'laugh'][score % 4], personalize(line));
      $('.ex-t').textContent = reviewing ? '✓ 정답! 오답노트에서 졸업했어!' :
        score === target ? '✓ 목표 달성! 시험을 끝까지 마치면 클리어야!' : '✓ 정답!';
      ex.className = 'explain good';
      $('.hp').classList.remove('hit');
      void $('.hp').offsetWidth;
      $('.hp').classList.add('hit');
      const card = $('.bosscard');
      card.classList.remove('hit');
      void card.offsetWidth;
      card.classList.add('hit');
      juiceGood(app.querySelector(`.bchoices [data-i="${chosen}"]`));
    } else {
      combo = 0; wrongRun++;
      missed.push(q);
      play('bad');
      juiceBad();
      say(['teary', 'welling', 'pout', 'surprised'][wrongRun % 4], q.npc_wrong || LINES_WRONG[wrongRun % LINES_WRONG.length]);
      const at = q.answer_text || q.choices?.[ans] || '';
      $('.ex-t').textContent = `✗ 오답… 정답은 ${strip(String(at))} (오답노트에 저장됨)`;
      ex.className = 'explain bad';
    }
    $('.ex-b').innerHTML = choiceNote(q, order[chosen]) +
      (q.explanation ? noteBody(q.explanation) : '<p class="muted">해설이 없는 문제예요.</p>');
    $('[data-next]').textContent = idx + 1 < total ? '다음 문제 ▶' : '결과 보기 ★';
    ex.hidden = false;
    status();
    requestAnimationFrame(() => ex.scrollIntoView({ block: 'nearest', behavior: scrollBehavior() }));
  }

  function rankFor() {
    const r = total ? score / total : 0;
    return r >= 0.93 ? 'S' : r >= 0.8 ? 'A' : r >= 0.6 ? 'B' : 'C';
  }

  function result() {
    const prevBest = state.boss_best[kind] || 0;
    let freshCg = false;
    if (!reviewing && !recorded) { recorded = true; freshCg = recordBossScore(kind, score, total, boss.route); }
    const rank = rankFor();
    const mood = rank === 'S' ? 'triumph' : rank === 'A' ? 'proud' : rank === 'B' ? 'relieved' : 'teary';
    const comment = {
      S: missed.length ? '딱 한 문제 남았어! 같이 마무리해 볼까? ♡' : '전부 맞혔어! 우리 같이 공부한 보람이 있다 ♡',
      A: '대단해! 조금만 더 다듬으면 S랭크도 금방이야. 틀린 문제만 오답노트로 확인하자!',
      B: '좋은 흐름이야! 오답노트에서 틀린 문제를 다시 풀면 확 올라갈 거야.',
      C: '괜찮아, 보스는 원래 강한 법이야! 오답노트로 복습하고 다시 도전하자 ♡ (호감도는 그대로야!)',
    }[rank];
    $('.bt-wrap').hidden = true;
    const res = $('.result');
    res.hidden = false;
    const topics = new Map();
    for (const q of missed) topics.set(q.tag, (topics.get(q.tag) || 0) + 1);
    const cleared = score >= target;
    const expression = reviewing ? (missed.length ? 'determined' : 'triumph') : mood;
    markExprSeen(expression);
    res.innerHTML = `<div class="rs-top"><div class="yj-face big"><img src="${face(expression)}" alt=""></div>
      <div class="rs-info"><h2>${esc(boss.name)} ${reviewing ? '복습' : '결과'}</h2>
        ${reviewing ? `<p class="rs-score">이번 복습에서 ${score} / ${total}문제 해결</p>
          <p>${missed.length ? '해설을 떠올리면서 남은 문제를 다시 풀어 보자!' : '우리, 이번 시험에서 틀렸던 문제를 전부 해결했어! ♡'}</p>
          <p class="muted small">복습은 보스전 기록과 루트 클리어에 반영되지 않아요.</p>` : `
        <div class="rank r-${rank}">RANK ${rank}</div>
        <p class="rs-score">정답 ${score} / ${total} (${Math.round(score * 100 / total)}%) · 최대 콤보 ${maxCombo}</p>
        <p class="muted">최고 기록 ${state.boss_best[kind] || 0} / ${total}${score > prevBest ? '  <b class="gold">★ 신기록!</b>' : ''}</p>
        <p>${esc(comment)}</p>
        <p class="small ${cleared ? 'ok' : 'muted'}">${cleared ? '★ 70% 이상 달성! 루트 클리어' : `클리어까지 정답 ${target - score}개 부족 · 목표 ${target} / ${total}`}</p>`}
      </div></div>
      ${missed.length ? `<section class="rs-topics"><b>다시 볼 개념 · 오답 ${missed.length}개</b>
        <div class="tags">${[...topics].sort((a, b) => b[1] - a[1]).map(([tag, count]) =>
          `<span class="badge purple">${esc(tag || '기타')} × ${count}</span>`).join('')}</div></section>` : ''}
      <div class="rs-btns">
        ${missed.length ? `<button class="btn primary" data-review>오답 ${missed.length}개 다시 풀기</button>` : ''}
        <button class="btn ${missed.length ? '' : 'primary'}" data-retry>↺ 전체 재도전</button><button class="btn" data-wrong>오답노트 (${state.wrong_ids.length})</button><button class="btn ghost" data-back>허브로</button></div>`;
    play(rank === 'S' || rank === 'A' ? 'unlock' : 'good');
    if (freshCg) nav.toast('추억 CG 해금! 앨범에서 볼 수 있어 ♡');
    $('.sub-scroll').scrollTop = 0;
  }

  function start(review = false) {
    reviewing = review;
    qs = review ? missed : exam;
    total = qs.length;
    missed = [];
    $('.st-t small').textContent = review ? '오답 복습 · 기록 제외' : `${total}문제 · 70% 이상 클리어`;
    $('.bc-top b').textContent = review ? '오답 복습' : `★ 클리어 목표 ${target}개`;
    setBgm(review ? 'daily' : 'boss');
    idx = 0; score = 0; combo = 0; maxCombo = 0; wrongRun = 0; recorded = false;
    $('.bt-wrap').hidden = false;
    $('.result').hidden = true;
    say('determined', LINES_START[0]);
    if (!total) { $('.qq').textContent = '보스전 문제 데이터를 불러오지 못했어요.'; status(); return; }
    show();
  }

  app.addEventListener('click', (e) => {
    const t = e.target.closest('button');
    if (!t) return;
    if (t.dataset.back !== undefined) { play('click'); nav.hub(); }
    else if (t.dataset.i !== undefined) choose(+t.dataset.i);
    else if (t.dataset.next !== undefined) { if (!answered || idx >= total) return; play('next'); idx++; idx >= total ? result() : show(); }
    else if (t.dataset.review !== undefined) { play('next'); start(true); }
    else if (t.dataset.retry !== undefined) { play('next'); start(); }
    else if (t.dataset.wrong !== undefined) { play('click'); nav.go('#/wrong'); }
  });
  const onKey = (e) => {
    if (idx >= total || e.isComposing || e.keyCode === 229 || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.repeat) {
      if (e.key === 'Enter' || e.key === ' ') e.preventDefault();
      return;
    }
    if (/^[1-6]$/.test(e.key) && !answered) app.querySelector(`.bchoices [data-i="${+e.key - 1}"]`)?.click();
    else if ((e.key === 'Enter' || e.key === ' ') && answered && !$('.explain').hidden) {
      const interactive = e.target.closest?.('button:not(:disabled), a[href], input, textarea, select');
      if (interactive && interactive !== $('[data-next]') && !interactive.closest('[hidden]')) return;
      e.preventDefault();
      $('[data-next]').click();
    }
  };
  document.addEventListener('keydown', onKey);
  start();
  const offHeart = liveHeart(app, nav);
  return () => { document.removeEventListener('keydown', onKey); say.dispose(); offHeart(); };
}

// ── Wrong-answer note ────────────────────────────────────────
export async function openWrong(app, _opts, nav) {
  const idx = await quizzes();
  if (!app.isConnected) return;
  let solvedVisit = 0;
  let filter = '';
  const matches = (id, key) => !key || (key === 'boss' ? idx[id]?.boss : idx[id]?.routeId === key);
  setBgm('daily');
  app.className = 'scr sub wrong';
  app.innerHTML = `${header('오답노트', 'WRONG NOTE')}
    <div class="sub-scroll"><div class="wn-wrap">
      <section class="yeje wn-yeje"></section>
      <div class="wn-bar"><b class="wn-count"></b><button class="sbtn" data-refresh>목록 새로고침</button></div>
      <div class="chips wn-filters" aria-label="오답 범위"></div>
      <div class="wn-list"></div>
    </div></div>`;
  const say = yeje(app, '.wn-yeje', 'determined', '');
  const list = app.querySelector('.wn-list');

  function headerLine() {
    const n = state.wrong_ids.length;
    const filters = app.querySelector('.wn-filters');
    filters.hidden = !n;
    const scopes = [['', '전체'], ...data.routes.map(r => [r.id, r.code]), ['boss', '보스전']];
    filters.innerHTML = scopes.map(([key, label]) => {
      const count = state.wrong_ids.filter(id => matches(id, key)).length;
      return `<button data-scope="${key}" class="${filter === key ? 'on' : ''}" aria-pressed="${filter === key}" ${count ? '' : 'disabled'}>${esc(label)} ${count}</button>`;
    }).join('');
    app.querySelector('.wn-count').textContent = `남은 오답 ${n}개`;
    if (!n) say('triumph', personalize('오답노트가 텅 비었어! {name}, 진짜 대단해 ♡'));
    else if (solvedVisit) say('proud', `벌써 ${solvedVisit}문제나 졸업시켰어! 남은 ${n}문제도 같이 정복하자 ♡`);
    else say('determined', '시험 범위별로 골라서 다시 풀어 봐. 맞히면 오답노트에서 졸업하고, 처음 맞힌 문제라면 보상도 받아! ♡');
  }

  function rebuild() {
    list.innerHTML = '';
    if (!state.wrong_ids.some(id => matches(id, filter))) filter = '';
    headerLine();
    if (!state.wrong_ids.length) {
      list.innerHTML = `<article class="qcard empty"><img src="${face('excited')}" alt=""><div><p>틀린 문제가 하나도 없어! 이대로면 시험도 예외 없이 A+이야.<br>새로운 단원이나 보스전에 도전해서 실력을 더 뽐내 볼까? ♡</p><button class="btn primary" data-back>허브로 돌아가기</button></div></article>`;
      return;
    }
    state.wrong_ids.filter(id => matches(id, filter)).forEach((qid, n) => {
      const q = idx[qid];
      const card = document.createElement('article');
      card.className = 'qcard';
      if (!q) {
        card.innerHTML = `<p class="muted">문제 데이터를 찾을 수 없어요 (${esc(qid)})</p><button class="sbtn" data-drop="${esc(qid)}">목록에서 제거</button>`;
        list.appendChild(card);
        return;
      }
      const ans = +q.answer_index || 0;
      card.innerHTML = `<div class="tags"><span class="badge red">오답 #${n + 1}</span>${q.source_label ? `<span class="badge">${esc(q.source_label)}</span>` : ''}${q.tag ? `<span class="badge sky">${esc(q.tag)}</span>` : ''}</div>
        ${q.chapterId ? `<button class="sbtn" data-lab="${q.routeId}/${q.chapterId}">관련 실습 열기 ›</button>` : ''}
        <h4>${fmt(q.question)}</h4>${q.code?.trim() ? codeBlock(q.code) : ''}
        <div class="qchoices">${(q.choices || []).map((c, k) => `<button class="qchoice" data-k="${k}"><span class="qn">${LETTERS[k] || k + 1}</span><span>${fmt(String(c))}</span></button>`).join('')}</div>
        <div class="qfb" hidden></div>`;
      const fb = card.querySelector('.qfb');
      card.querySelectorAll('.qchoice').forEach((b, k) => b.addEventListener('click', () => {
        if (k === ans) {
          card.querySelectorAll('.qchoice').forEach((x, i) => { x.disabled = true; if (i === ans) x.classList.add('correct'); });
          solvedVisit++;
          recordQuiz(qid, k, true);
          play('good');
          juiceGood(b);
          fb.hidden = false;
          fb.className = 'qfb good';
          fb.innerHTML = `<b>★ 정답! 오답노트 졸업 축하해 ♡</b><p>예제쨩: "${esc(personalize(strip(q.npc_correct || '역시 {name}! 이제 이 문제는 완전히 네 거야 ♡')))}"</p>${q.explanation ? `<p>[TIP] ${fmt(q.explanation)}</p>` : ''}<button class="sbtn" data-refresh>목록 새로고침</button>`;
          card.classList.add('solved');
          headerLine();
        } else {
          b.disabled = true;
          b.classList.add('wrong');
          recordQuiz(qid, k, false);
          play('bad');
          juiceBad();
          fb.hidden = false;
          fb.className = 'qfb bad';
          fb.innerHTML = `<b>✗ 아직이야! 다른 보기를 골라 봐</b>${choiceNote(q, k)}<p>예제쨩: "${esc(personalize(strip(q.npc_wrong || '괜찮아, 틀려도 호감도는 안 깎여! 코드를 한 줄씩 다시 따라가 보자 ♡')))}"</p>`;
        }
      }));
      list.appendChild(card);
    });
  }

  app.addEventListener('click', (e) => {
    const t = e.target.closest('button');
    if (!t) return;
    if (t.dataset.back !== undefined) { play('click'); nav.hub(); }
    else if (t.dataset.refresh !== undefined) { play('click'); rebuild(); app.querySelector('.sub-scroll').scrollTop = 0; }
    else if (t.dataset.drop) { dropWrong(t.dataset.drop); rebuild(); }
    else if (t.dataset.scope !== undefined) { filter = t.dataset.scope; rebuild(); }
    else if (t.dataset.lab) { play('click'); nav.go('#/practice/' + t.dataset.lab + '/sim'); }
  });
  rebuild();
  return liveHeart(app, nav);
}

// ── Code codex ───────────────────────────────────────────────
function parseLines(spec) {
  const out = new Set();
  for (const part of String(spec).replace(/[~–]/g, '-').replace(/\s/g, '').split(',').filter(Boolean)) {
    const m = /^(\d+)-(\d+)$/.exec(part);
    if (m) {
      let a = +m[1], z = +m[2];
      if (z < a) [a, z] = [z, a];
      for (let n = a; n <= Math.min(z, a + 200); n++) out.add(n);
    } else if (/^\d+$/.test(part)) out.add(+part);
  }
  return out;
}

function numberedCode(src, hl = new Set()) {
  const lines = String(src).replace(/\r\n/g, '\n').split('\n');
  const w = String(lines.length).length;
  return `<pre class="code numbered">${lines.map((ln, i) => {
    const n = i + 1;
    return `<span class="tl${hl.has(n) ? ' hl' : ''}" data-ln="${n}"><span class="ln">${String(n).padStart(w, ' ')}${hl.has(n) ? ' ▶' : '  '}</span> ${codeLine(ln)}</span>`;
  }).join('')}</pre>`;
}

const truthy = (v) => v === true || v === 'True' || v === 'true';

export async function openCodex(app, { tab }, nav) {
  const cx = await loadCodex();
  if (!app.isConnected) return;
  let cur = ['cpp', 'c', 'book'].includes(tab) ? tab : 'cpp';
  let query = '';
  let examOnly = false;
  let selected = null;
  setBgm('daily');
  app.className = 'scr sub codex';
  app.innerHTML = `${header('코드 도감', 'CODE CODEX')}
    <div class="cx-head">
      <div class="tabs">
        <button data-t="cpp">C++ 통코드 (${cx.cpp_examples.length})</button>
        <button data-t="c">C 핵심 카드 (${cx.c_cards.length})</button>
        <button data-t="book">오픈북</button>
      </div>
      <div class="cx-search">
        <input type="search" autocorrect="off" autocapitalize="off" spellcheck="false" aria-label="제목, 키워드, 코드 검색" placeholder="제목 · 키워드 · 코드" enterkeyhint="search" autocomplete="off">
        <button class="sbtn" data-exam>★ 시험 지정만</button>
      </div>
      <div class="cx-count muted small" role="status"></div>
    </div>
    <div class="cx-main">
      <div class="cx-list"></div>
      <div class="cx-detail"></div>
    </div>`;
  const list = app.querySelector('.cx-list');
  const detail = app.querySelector('.cx-detail');
  const input = app.querySelector('input');

  const source = () => (cur === 'c' ? cx.c_cards : cx.cpp_examples);
  const matches = (it) => {
    if (examOnly && cur === 'cpp' && !truthy(it.is_exam_required)) return false;
    if (!query) return true;
    const practice = it.input_cases?.length ? '입력 연습' : it.predict_output ? '출력 연습' : '';
    const hay = [practice, it.id, it.title, it.summary, it.week, it.category, it.chapter_title, it.full_code, it.body_bbcode,
      ...(it.line_explanations || []).map((n) => `${n.code_hint} ${n.explanation}`)].join(' ').toLowerCase();
    return hay.includes(query);
  };

  function refresh() {
    app.querySelectorAll('[data-t]').forEach((b) => {
      b.classList.toggle('on', b.dataset.t === cur);
      b.setAttribute('aria-pressed', String(b.dataset.t === cur));
    });
    app.querySelector('[data-exam]').setAttribute('aria-pressed', String(examOnly));
    const book = cur === 'book';
    app.querySelector('.cx-search').hidden = book;
    app.querySelector('[data-exam]').hidden = cur !== 'cpp';
    app.querySelector('[data-exam]').classList.toggle('on', examOnly);
    app.classList.toggle('book', book);
    if (book) {
      app.querySelector('.cx-count').textContent = '자료를 선택하면 새 탭에서 열려요.';
      list.innerHTML = '';
      app.classList.add('show-detail');
      detail.innerHTML = `<div class="cx-d"><h2>시험 대비 오픈북</h2><p class="muted">자료 안에서 목차와 검색으로 필요한 코드를 찾아보세요.</p>
        ${(data.meta.openbooks || []).map((b) => `<a class="btn primary book" href="${esc(nav.base + b.url)}" target="_blank" rel="noopener">${esc(b.title)} ↗</a>`).join('')}</div>`;
      return;
    }
    const src = source();
    const items = src.filter(matches);
    app.querySelector('.cx-count').textContent = `${cur === 'cpp' ? 'C++ 통코드' : 'C 핵심 카드'} ${items.length} / ${src.length}개 표시`;
    list.innerHTML = items.length ? items.map((it) => `<button class="cx-item${it.id === selected ? ' on' : ''}" data-id="${esc(it.id)}">
      <b>${truthy(it.is_exam_required) && cur === 'cpp' ? '<span class="gold">★</span> ' : ''}${esc(it.title)}</b><small>${it.input_cases?.length ? '<strong class="mint">입력 연습</strong> · ' : it.predict_output ? '<strong>출력 연습</strong> · ' : ''}${esc(it.week || '')} · ${esc(it.category || '')}</small></button>`).join('')
      : '<p class="muted cx-empty">검색 결과가 없어요.<br><button class="sbtn" data-clear>검색과 필터 초기화</button></p>';
    const sel = items.find((it) => it.id === selected);
    if (sel) showDetail(sel, false);
    else {
      app.classList.remove('show-detail');
      detail.innerHTML = `<div class="cx-d cx-hint"><img src="${face('soft_smile')}" alt=""><p>목록에서 항목을 골라줘!</p></div>`;
    }
  }

  function header_(it, accent) {
    return `<button class="tbtn cx-back" data-list>‹ 목록</button>
      <h2>${esc(it.title)}</h2>
      <div class="tags">${it.id ? `<span class="badge dim">#${esc(it.id)}</span>` : ''}${it.week ? `<span class="badge ${accent}">${esc(it.week)}</span>` : ''}${it.category ? `<span class="badge">${esc(it.category)}</span>` : ''}${truthy(it.is_exam_required) ? '<span class="badge gold">★ 시험 지정</span>' : ''}</div>
      ${it.chapter_title ? `<p class="muted small">${esc(it.chapter_title)}</p>` : ''}
      ${it.summary ? `<div class="cx-sum">[TIP] ${esc(it.summary)}</div>` : ''}`;
  }

  function showDetail(it, scrollTop = true) {
    app.classList.add('show-detail');
    let h = '<div class="cx-d">';
    if (cur === 'cpp') {
      h += header_(it, 'purple');
      if (it.full_code?.trim()) h += `<h4 class="sec">전체 코드 (MSVC)</h4><div class="cx-code">${numberedCode(it.full_code)}</div>`;
      if (it.predict_output || it.input_cases?.length) h += '<section class="predict"></section>';
      const notes = it.line_explanations || [];
      if (notes.length) {
        h += '<h4 class="sec pink">줄별 해설 — 카드를 누르면 해당 줄이 강조돼요</h4><div class="lnotes">';
        const src = String(it.full_code || '').replace(/\r\n/g, '\n').split('\n');
        notes.forEach((n, i) => {
          const picked = [...parseLines(n.lines)].filter((k) => k <= src.length).slice(0, 12);
          const snip = picked.length ? `<span class="ln-code">${picked.map((k) => `<span class="tl"><span class="ln">${k}</span> ${codeLine(src[k - 1])}</span>`).join('')}</span>` : '';
          h += `<button class="lnote" data-n="${i}"><b>${truthy(n.is_exam_point) ? '<span class="gold">★</span> ' : ''}L${esc(n.lines ?? '?')}  <code>${esc(n.code_hint || '')}</code></b><span>${esc(n.explanation || '')}</span>
            ${snip}<span class="ln-more"><img src="${face(truthy(n.is_exam_point) ? 'determined' : ['focus', 'thinking', 'soft_smile', 'smug'][i % 4])}" alt=""><em>예제쨩: "${esc(n.npc_comment || '이 줄, 시험에 나올 수도 있어! 꼭 기억해 ♡')}"</em></span></button>`;
        });
        h += '</div>';
      }
      if (it.expected_output) h += `<h4 class="sec">실행 예시</h4><div class="term"><small>C:\\yeze&gt; program.exe</small><pre>${esc(it.expected_output)}</pre></div>`;
      if (it.usage_and_variations?.length) h += `<h4 class="sec">응용 & 변형 포인트</h4><ul class="blist">${it.usage_and_variations.map((s) => `<li>${esc(s)}</li>`).join('')}</ul>`;
      if (it.common_mistakes?.length) h += `<h4 class="sec red">[!] 자주 하는 실수</h4><ul class="blist warn">${it.common_mistakes.map((s) => `<li>${esc(s)}</li>`).join('')}</ul>`;
    } else {
      h += header_(it, 'mint');
      const body = it.body_bbcode || '';
      if (body) h += `<div class="cx-body">${noteBody(body)}</div>`;
      else if (it.full_code) h += codeBlock(it.full_code);
      if (body && it.full_code?.trim()) h += `<h4 class="sec">예제 코드</h4>${codeBlock(it.full_code)}`;
      const tip = it.tip || it.expected_output;
      if (tip) h += `<div class="cx-tip"><img src="${face('wink')}" alt=""><div><b>예제쨩의 한 줄 팁 ♡</b><p>${esc(tip)}</p></div></div>`;
    }
    detail.innerHTML = h + '</div>';
    if (cur === 'cpp' && (it.predict_output || it.input_cases?.length)) mountPrediction(detail.querySelector('.predict'), it);
    if (scrollTop) { detail.scrollTop = 0; window.scrollTo(0, 0); }
  }

  function pickNote(i) {
    const it = cx.cpp_examples.find((x) => x.id === selected);
    const n = it?.line_explanations?.[i];
    if (!n) return;
    play('pet');
    detail.querySelectorAll('.lnote').forEach((b, k) => b.classList.toggle('on', k === i));
    const set = parseLines(n.lines);
    detail.querySelectorAll('.cx-code .tl').forEach((ln) => {
      const on = set.has(+ln.dataset.ln);
      ln.classList.toggle('hl', on);
      ln.querySelector('.ln').textContent = ln.querySelector('.ln').textContent.replace(/( ▶|  )$/, on ? ' ▶' : '  ');
    });
  }

  app.addEventListener('click', (e) => {
    const t = e.target.closest('button');
    if (!t) return;
    if (t.dataset.back !== undefined) { play('click'); nav.hub(); }
    else if (t.hasAttribute('data-clear')) {
      input.value = query = '';
      examOnly = false;
      refresh();
      input.focus();
    }
    else if (t.dataset.t) { play('click'); cur = t.dataset.t; selected = null; nav.replace(`#/codex/${cur}`); refresh(); }
    else if (t.dataset.exam !== undefined) { play('click'); examOnly = !examOnly; refresh(); }
    else if (t.dataset.id) { play('click'); selected = t.dataset.id; list.querySelectorAll('.cx-item').forEach((b) => b.classList.toggle('on', b.dataset.id === selected)); showDetail(source().find((x) => x.id === selected)); }
    else if (t.dataset.list !== undefined) {
      play('click');
      const previous = selected;
      selected = null;
      refresh();
      Array.from(list.children).find(b => b.dataset.id === previous)?.focus();
    }
    else if (t.dataset.n !== undefined) pickNote(+t.dataset.n);
  });
  input.addEventListener('input', () => { query = input.value.trim().toLowerCase(); refresh(); });
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing && e.keyCode !== 229) input.blur(); });
  refresh();
  return liveHeart(app, nav);
}
