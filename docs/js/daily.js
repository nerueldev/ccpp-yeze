// Optional Korean daily story dialog: 6 short self-contained scenes,
// deterministic recommendation from local time & progress, no save writes.
import { state } from './state.js?v=dd56d69651';
import { face } from './data.js?v=dd56d69651';
import { personalize } from './text.js?v=dd56d69651';
import { play } from './sound.js?v=dd56d69651';

const BOSS_LABELS = {
  c_mid: 'C 중간 보스전',
  c_boss: 'C 기말 보스전',
  cpp_mid: 'C++ 중간 보스전',
  cpp_boss: 'C++ 기말 보스전',
};

const SCENES = [
  {
    id: 'morning_desk',
    title: '아침 첫 컴파일 전',
    tag: '아침 워밍업',
    thumb: 'soft_smile',
    open: [
      ['neutral', '{name}, 일찍 왔네. 나도 방금 실습실 문 열고 창문부터 조금 열어 뒀어.'],
      ['soft_smile', '컴파일러 켜기 전에 손부터 풀까 했는데… {name}는 아침에 어떤 리듬으로 시작하는 게 편해?'],
    ],
    choices: [
      {
        label: '가볍게 코드 몇 줄부터 눈으로 훑어 볼래.',
        reply: [
          ['focus', '좋은 습관이야. 바로 타이핑하기 전에 변수 이름이랑 흐름부터 눈에 익혀 두면 자잘한 실수가 확 줄거든.'],
          ['wink', '그럼 오 분만 조용히 코드 읽기 타임! 내가 옆에서 타이머 대신 지켜보고 있을게.'],
        ],
      },
      {
        label: '우선 따뜻한 거 한 모금 마시고 숨부터 돌리자.',
        reply: [
          ['laugh', '아하하, 솔직해서 좋다! 아침엔 머릿속보다 머그컵이 먼저 깨어나야지.'],
          ['tease', '컵 내려놓으면 첫 줄은 같이 쓰자. 둘 다 세미콜론 빼먹고 서로 화면만 보면 좀 웃기겠다.'],
        ],
      },
    ],
    close: ['soft_smile', '서두르지 말자, {name}. 아침 첫 줄이 차분하면 오늘 코드도 꽤 말 잘 들을 거야.'],
  },
  {
    id: 'wrong_note_page',
    title: '접어 둔 오답노트',
    tag: '오답 정리',
    thumb: 'thinking',
    open: [
      ['thinking', '{name}, 노트 모서리 접어 둔 쪽 있잖아. 아까 지나가다 보니까 표시가 몇 개 모여 있더라.'],
      ['puzzled', '틀린 문제를 다시 펼치는 게 은근히 손이 안 가지? 나도 빨간 밑줄은 괜히 한 번 더 덮어 두고 싶더라. 지금 같이 펼쳐 볼까?'],
    ],
    choices: [
      {
        label: '지금 한 문제만 같이 원인 찾아보자.',
        reply: [
          ['focus', '응, 딱 한 문제만. 정답 번호보다 왜 그 보기를 골랐는지부터 짚어 보면 다음엔 같은 줄에서 안 흔들려.'],
          ['relieved', '막상 한 줄씩 따라가 보면 함정이 생각보다 단순한 경우가 많거든. 둘이 보니까 덜 막막하지?'],
        ],
      },
      {
        label: '표시만 모아 두고 머리 식힌 뒤에 볼게.',
        reply: [
          ['soft_smile', '그것도 괜찮아. 피곤한 상태로 억지로 외우면 다음 날 또 비슷한 조건에서 걸리더라고.'],
          ['mischief', '대신 헷갈리는 줄 옆에 내가 조그만 별표 붙여 둘게. 다음에 펼쳤을 때 바로 찾을 수 있게.'],
        ],
      },
    ],
    close: ['determined', '여기 봐, {name}. 처음엔 물음표가 세 개였는데 이젠 네 글씨로 풀이가 꽉 찼네. 난 이 페이지가 제일 좋아.'],
  },
  {
    id: 'afternoon_slump',
    title: '오후의 졸음 경보',
    tag: '오후 휴식',
    thumb: 'sleepy',
    open: [
      ['dozing', '으음… int i = 0부터 시작해서… 어, 잠깐. 나 방금 세 번째 줄을 두 번 읽었지?'],
      ['sleepy', '오후만 되면 모니터 불빛이 왜 이렇게 포근해질까. {name}도 눈꺼풀 무겁지 않아? 우리 잠깐만 다르게 움직여 볼래?'],
    ],
    choices: [
      {
        label: '복도 끝까지 걸으면서 찬 바람 좀 쐬자.',
        reply: [
          ['surprised', '오, 찬 바람! 좋다, 나도 가디건만 챙겨서 바로 나갈게.'],
          ['laugh', '계단 한 층만 오르내려도 머리가 확 맑아지더라. 자판기 앞을 그냥 지나칠 수 있을지는 장담 못 하지만!'],
        ],
      },
      {
        label: '종이에 메모리 상자 그림만 하나 그려 볼래?',
        reply: [
          ['smug', '후훗, 눈으로만 쫓으면 졸린데 손으로 상자랑 화살표를 그리면 금방 정신이 들지.'],
          ['tease', '근데 그 화살표 조금만 짧게 그려 줘. 끝에 고양이 한 마리 그릴 자리는 남겨 둬야지.'],
        ],
      },
    ],
    close: ['relieved', '잠깐 끊어 가는 게 결국 더 빠르더라. {name}, 기지개 한 번 쭉 펴고 다시 화면 보자.'],
  },
  {
    id: 'chapter_milestone',
    title: '채워진 노트 절반',
    tag: '단원 회고',
    thumb: 'proud',
    open: [
      ['surprised', '{name}, 방금 노트 앞장을 우연히 넘겼는데… 첫 단원 필기랑 요즘 필기가 완전 다르다.'],
      ['proud', '처음엔 중괄호 짝 맞추는 데도 한참 걸렸는데, 이제는 코드 흐름부터 먼저 보잖아. 지금까지 지나온 단원 중에 제일 기억에 남는 순간이 있어?'],
    ],
    choices: [
      {
        label: '따로 놀던 개념이 갑자기 이어졌을 때.',
        reply: [
          ['soft_smile', '맞아, 어제까지 낯설던 문법들이 어느 날 한 문장으로 딱 이어지는 순간이 있지.'],
          ['welling', '그때 네 표정이 살짝 풀리던 거, 나 옆에서 꽤 자주 봤어. 같이 공부하길 잘했다는 생각이 들더라.'],
        ],
      },
      {
        label: '안 풀리던 버그를 끝내 잡아냈을 때.',
        reply: [
          ['excited', '그 순간은 못 이기지! 빨간 에러 줄이 사라지고 커서만 깜박일 때의 그 정적 말이야.'],
          ['smug', '한 번 직접 잡아 본 버그는 다음에 비슷한 코드만 봐도 어디가 수상한지 바로 눈에 들어오거든.'],
        ],
      },
    ],
    close: ['soft_smile', '아직 남은 페이지도 있지만, 여기까지 채워 온 흔적은 안 사라져. 다음 단원도 {name} 속도로 같이 가자.'],
  },
  {
    id: 'boss_afterglow',
    title: '보스전 끝난 복도',
    tag: '실전 뒤 휴식',
    thumb: 'relieved',
    open: [
      ['relieved', '후우… 시험 보스전만 치르고 나오면 손끝에 아직 긴장이 남아 있지 않아? 난 아직도 심장이 조금 빨리 뛰어.'],
      ['thinking', '실전처럼 연달아 문제를 풀다 보면, 평소엔 익숙하던 문법도 순간 헷갈리곤 하잖아. {name}는 이 감각이 식기 전에 뭐부터 해 두고 싶어?'],
    ],
    choices: [
      {
        label: '멈칫했던 유형만 한 줄 메모로 남길래.',
        reply: [
          ['focus', '딱 좋아. 문제 전체를 다시 적을 필요 없이, 어느 조건에서 걸렸는지만 한 줄로 적어 두면 다음 보스전에서 바로 떠올라.'],
          ['determined', '나도 옆에 주의 표시 하나 그려 둘게. 다음엔 같은 함정에서 절대 안 흔들리게.'],
        ],
      },
      {
        label: '일단 몇 분만 창밖 보면서 숨 고르자.',
        reply: [
          ['bashful', '…사실 나도 그 말을 기다렸어. 시험 직후에 바로 채점표만 들여다보면 숨이 턱 막히잖아.'],
          ['soft_smile', '결과가 어땠든 끝까지 문제를 마주한 것만으로도 힘이 꽤 들었을 거야. 오늘은 잠깐 쉬었다 가자.'],
        ],
      },
    ],
    close: ['triumph', '한 번 부딪혀 본 보스는 두 번째엔 패턴이 보여. 다음 도전 땐 우리 둘 다 지금보다 훨씬 여유로울 거야, {name}.'],
  },
  {
    id: 'late_night_studio',
    title: '밤늦은 실습실 불빛',
    tag: '밤의 마무리',
    thumb: 'shy',
    open: [
      ['blank', '어라, 창밖이 벌써 이렇게 깜깜해졌네. 코드만 쳐다보고 있으면 시계가 멈춘 것 같다니까.'],
      ['shy', '이 시간까지 남아 있으면 괜히 조금 더 해야 할 것 같은 기분이 들지? {name}, 오늘은 어디까지 하고 집에 갈까?'],
    ],
    choices: [
      {
        label: '지금 보던 부분만 정리하고 끝낼게.',
        reply: [
          ['soft_smile', '그래, 마무리 지점을 미리 정해 두는 게 제일 현명해. 내일 다시 열었을 때 이어서 보기 좋게 한 줄 메모만 남겨 두자.'],
          ['wink', '딱 여기까지만 하고 화면 끄기, 약속이다? 내가 시계 보고 있을게.'],
        ],
      },
      {
        label: '조금만 더 하려 했는데 네 말 들으니 졸려졌어.',
        reply: [
          ['pout', '흥, 봐봐! 내가 말 안 했으면 또 새벽까지 눈 비비고 있었을 거지?'],
          ['bashful', '나도 사실 네가 먼저 가자고 해 주길 기다렸어. 내일 맑은 머리로 다시 만나면 훨씬 빨리 풀릴 거야.'],
        ],
      },
    ],
    close: ['lovestruck', '{name}, 가방 다 챙겼어? 그럼 같이 나가자. …나도 아까부터 지퍼만 열었다 닫았다 했어. ♡'],
  },
];

const byId = (id) => SCENES.find((s) => s.id === id) || SCENES[0];

function readProgress() {
  const wrongCount = Array.isArray(state?.wrong_ids) ? state.wrong_ids.length : 0;
  const clearedCount = Array.isArray(state?.cleared_chapters) ? state.cleared_chapters.length : 0;
  const bossObj = state?.boss_best && typeof state.boss_best === 'object' ? state.boss_best : {};
  let bestBossKind = '';
  let bestBossScore = 0;
  for (const [k, raw] of Object.entries(bossObj)) {
    const score = Number(raw) || 0;
    if (score > bestBossScore) {
      bestBossScore = score;
      bestBossKind = k;
    }
  }
  return { wrongCount, clearedCount, bestBossKind, bestBossScore };
}

function recommend(now = new Date()) {
  const hour = now.getHours();
  const { wrongCount, clearedCount, bestBossKind, bestBossScore } = readProgress();

  if (hour >= 22 || hour < 5) {
    return {
      scene: byId('late_night_studio'),
      reason: '늦은 시간이에요. 무리하지 않고 하루를 접는 장면을 추천해요.',
    };
  }
  if (wrongCount >= 3) {
    return {
      scene: byId('wrong_note_page'),
      reason: `오답노트에 ${wrongCount}문제가 남아 있어요. 부담 없이 다시 펼치는 장면을 골랐어요.`,
    };
  }
  if (bestBossScore > 0 && wrongCount === 0) {
    const label = BOSS_LABELS[bestBossKind] || '보스전';
    return {
      scene: byId('boss_afterglow'),
      reason: `${label} 최고 ${bestBossScore}개 기록이 있어요. 실전 뒤 복도 이야기를 추천해요.`,
    };
  }
  if (wrongCount > 0) {
    return {
      scene: byId('wrong_note_page'),
      reason: `오답노트에 ${wrongCount}문제가 남아 있어요. 같이 원인을 짚어 보는 장면을 골랐어요.`,
    };
  }
  if (clearedCount >= 3) {
    return {
      scene: byId('chapter_milestone'),
      reason: `지금까지 ${clearedCount}개 단원을 마쳤어요. 지나온 필기를 돌아보는 장면을 추천해요.`,
    };
  }
  if (hour >= 5 && hour < 11) {
    return {
      scene: byId('morning_desk'),
      reason: '아침 시간대예요. 컴파일러 켜기 전 워밍업 장면을 추천해요.',
    };
  }
  if (hour >= 11 && hour < 18) {
    return {
      scene: byId('afternoon_slump'),
      reason: '오후 시간대예요. 잠깐 눈을 쉬어 가는 장면을 추천해요.',
    };
  }
  return {
    scene: byId('late_night_studio'),
    reason: '저녁 시간대예요. 오늘 공부를 차분히 정리하는 장면을 추천해요.',
  };
}

function el(tag, attrs = null, ...children) {
  const node = document.createElement(tag);
  if (attrs) {
    for (const [k, v] of Object.entries(attrs)) {
      if (v === undefined || v === null || v === false) continue;
      if (k === 'className') node.className = v;
      else if (k === 'text') node.textContent = v;
      else if (k === 'dataset') Object.assign(node.dataset, v);
      else if (v === true) node.setAttribute(k, '');
      else node.setAttribute(k, String(v));
    }
  }
  for (const child of children) {
    if (child === null || child === undefined || child === false) continue;
    node.append(typeof child === 'string' ? document.createTextNode(child) : child);
  }
  return node;
}

export function dailyTitle() {
  return recommend().scene.title;
}

export function openDaily(root) {
  const host = root || document.body;
  host.querySelector('dialog.daily')?.remove();

  const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  const rec = recommend();
  const titleId = 'daily-dialog-title';

  const dialog = el('dialog', {
    className: 'daily',
    'aria-labelledby': titleId,
  });
  const shell = el('div', { className: 'daily-shell' });
  dialog.appendChild(shell);
  host.appendChild(dialog);

  let active = null;
  let step = 0; // 0, 1 (open + choice), 2, 3 (reply), 4 (close)
  let choiceIdx = null;
  let lastSceneId = rec.scene.id;
  let lastExpr = '';

  const closeDialog = () => {
    if (typeof dialog.close === 'function') {
      if (dialog.open) dialog.close();
      else dialog.remove();
    } else {
      dialog.removeAttribute('open');
      dialog.dispatchEvent(new Event('close'));
    }
  };

  function currentTurn() {
    if (!active) return null;
    if (step < active.open.length) return active.open[step];
    const replyIdx = step - active.open.length;
    const reply = active.choices[choiceIdx ?? 0].reply;
    if (replyIdx < reply.length) return reply[replyIdx];
    return active.close;
  }

  function totalTurns() {
    if (!active) return 5;
    const replyLen = active.choices[choiceIdx ?? 0].reply.length;
    return active.open.length + replyLen + 1;
  }

  function isChoiceStep() {
    return !!active && step === active.open.length - 1;
  }

  function isEndStep() {
    return !!active && step >= totalTurns() - 1;
  }

  function renderBrowse(focusSceneId = null) {
    active = null;
    choiceIdx = null;
    lastExpr = '';
    shell.replaceChildren();

    const closeBtn = el('button', {
      type: 'button',
      className: 'tbtn daily-close',
      dataset: { close: '' },
      'aria-label': '일상 이야기 닫기',
      text: '닫기 ✕',
    });
    const head = el('header', { className: 'daily-head' },
      el('span', { className: 'caps', text: 'DAILY STORIES' }),
      closeBtn,
    );

    const intro = el('div', { className: 'daily-intro' },
      el('h2', { id: titleId, text: '오늘의 일상' }),
      el('p', { className: 'daily-sub', text: '공부 사이 잠깐 숨 돌리는 6편의 짧은 대화예요.' }),
    );

    const recThumb = el('img', { src: face(rec.scene.thumb), alt: '' });
    const recBtn = el('button', {
      type: 'button',
      className: 'btn primary daily-start',
      dataset: { open: rec.scene.id },
      text: '추천 장면 읽기 ▶',
    });
    const recCard = el('section', { className: 'daily-rec', 'aria-label': '지금 추천하는 장면' },
      el('div', { className: 'daily-rec-top' },
        el('span', { className: 'daily-badge', text: '지금 추천' }),
        el('span', { className: 'daily-tag', text: rec.scene.tag }),
      ),
      el('div', { className: 'daily-rec-body' },
        el('div', { className: 'daily-rec-face' }, recThumb),
        el('div', { className: 'daily-rec-copy' },
          el('strong', { text: rec.scene.title }),
          el('p', { text: rec.reason }),
        ),
      ),
      recBtn,
    );

    const grid = el('div', { className: 'daily-grid' }, ...SCENES.map((scene, i) => {
      const isRec = scene.id === rec.scene.id;
      return el('button', {
        type: 'button',
        className: isRec ? 'daily-card is-rec' : 'daily-card',
        dataset: { open: scene.id },
      },
        el('span', { className: 'daily-num', text: String(i + 1).padStart(2, '0') }),
        el('span', { className: 'daily-card-t' },
          el('strong', { text: scene.title }),
          el('small', { text: scene.tag }),
        ),
        isRec ? el('span', { className: 'daily-rec-pill', text: '추천' }) : null,
        el('span', { className: 'daily-arrow', 'aria-hidden': 'true', text: '›' }),
      );
    }));

    const listSection = el('section', { className: 'daily-all', 'aria-label': '전체 장면 목록' },
      el('div', { className: 'daily-sec', text: `전체 장면 · ${SCENES.length}편` }),
      grid,
      el('p', { className: 'daily-foot', text: '모든 장면은 언제든 골라 보고 다시 읽을 수 있어요. 진행 기록은 바뀌지 않아요.' }),
    );

    const body = el('div', { className: 'daily-body daily-browse' }, intro, recCard, listSection);
    shell.append(head, body);

    const target = focusSceneId
      ? shell.querySelector(`.daily-card[data-open="${focusSceneId}"]`) || recBtn
      : recBtn;
    target.focus({ preventScroll: true });
  }

  function renderScene() {
    const turn = currentTurn();
    if (!turn) return;
    const [expr, rawLine] = turn;
    const total = totalTurns();
    const pct = Math.round(((step + 1) / total) * 100);
    const exprChanged = expr !== lastExpr;
    lastExpr = expr;

    shell.replaceChildren();

    const listBtn = el('button', {
      type: 'button',
      className: 'tbtn daily-back',
      dataset: { list: '' },
      text: '‹ 목록',
    });
    const titleEl = el('h2', { id: titleId, className: 'daily-stitle', text: active.title });
    const stepEl = el('span', {
      className: 'daily-step',
      'aria-label': `${total}개 중 ${step + 1}번째 대사`,
      text: `${step + 1} / ${total}`,
    });
    const closeBtn = el('button', {
      type: 'button',
      className: 'tbtn daily-close',
      dataset: { close: '' },
      'aria-label': '일상 이야기 닫기',
      text: '닫기 ✕',
    });
    const head = el('header', { className: 'daily-head daily-head-play' },
      listBtn, titleEl, stepEl, closeBtn,
    );

    const progBar = el('div', { className: 'daily-prog', 'aria-hidden': 'true' },
      el('i', { style: `width:${pct}%` }),
    );

    const faceWrap = el('div', { className: exprChanged ? 'daily-face pop' : 'daily-face' },
      el('img', { src: face(expr), alt: 'C++ 예제쨩' }),
    );

    const lineEl = el('p', { className: 'daily-line', 'aria-live': 'polite' });
    lineEl.textContent = personalize(rawLine);

    const boxChildren = [
      el('div', { className: 'daily-speaker' },
        el('b', { text: 'C++ 예제쨩' }),
        el('span', { className: 'daily-tag', text: active.tag }),
      ),
    ];

    if (step === active.open.length && choiceIdx !== null) {
      const echo = el('p', { className: 'daily-echo' });
      echo.textContent = `“${personalize(active.choices[choiceIdx].label)}”`;
      boxChildren.push(echo);
    }
    boxChildren.push(lineEl);

    const canTapAdvance = !isChoiceStep() && !isEndStep();
    const stage = el('div', {
      className: canTapAdvance ? 'daily-stage is-tap' : 'daily-stage',
      dataset: canTapAdvance ? { tapNext: '' } : {},
    },
      faceWrap,
      el('div', { className: 'daily-box' }, ...boxChildren),
    );

    const actions = el('div', { className: 'daily-actions' });
    let focusTarget = null;

    if (isChoiceStep()) {
      const group = el('div', {
        className: 'daily-choices',
        role: 'group',
        'aria-label': '대답 선택',
      });
      active.choices.forEach((choice, i) => {
        const labelSpan = el('span', { className: 'daily-ctext' });
        labelSpan.textContent = personalize(choice.label);
        const btn = el('button', {
          type: 'button',
          className: 'daily-choice',
          dataset: { choice: String(i) },
        },
          el('span', { className: 'daily-ck', text: String(i + 1) }),
          labelSpan,
        );
        if (i === 0) focusTarget = btn;
        group.appendChild(btn);
      });
      actions.appendChild(group);
    } else if (isEndStep()) {
      const replayBtn = el('button', {
        type: 'button',
        className: 'btn ghost',
        dataset: { replay: '' },
        text: '다시 보기',
      });
      const moreBtn = el('button', {
        type: 'button',
        className: 'btn primary',
        dataset: { list: '' },
        text: '다른 장면 보기',
      });
      focusTarget = moreBtn;
      actions.appendChild(el('div', { className: 'daily-end' }, replayBtn, moreBtn));
    } else {
      const nextBtn = el('button', {
        type: 'button',
        className: 'btn primary daily-next',
        dataset: { next: '' },
        text: step === total - 2 ? '마무리 듣기 ▸' : '다음 대사 ▸',
      });
      focusTarget = nextBtn;
      actions.appendChild(nextBtn);
    }

    const body = el('div', { className: 'daily-body daily-play' }, stage, actions);
    shell.append(head, progBar, body);

    focusTarget?.focus({ preventScroll: true });
  }

  function startScene(id) {
    active = byId(id);
    lastSceneId = active.id;
    step = 0;
    choiceIdx = null;
    lastExpr = '';
    renderScene();
  }

  function advance() {
    if (!active || isChoiceStep() || isEndStep()) return;
    step += 1;
    play('next');
    renderScene();
  }

  function pickChoice(idx) {
    if (!active || !isChoiceStep()) return;
    if (idx < 0 || idx >= active.choices.length) return;
    choiceIdx = idx;
    step += 1;
    play('good');
    renderScene();
  }

  let backdropDown = false;
  dialog.addEventListener('pointerdown', (e) => {
    backdropDown = e.target === dialog;
  });

  dialog.addEventListener('click', (e) => {
    const onBackdrop = e.target === dialog && backdropDown;
    backdropDown = false;
    if (onBackdrop) {
      play('click');
      closeDialog();
      return;
    }
    const btn = e.target.closest('button');
    if (btn) {
      if (btn.hasAttribute('data-close')) {
        play('click');
        closeDialog();
      } else if (btn.dataset.open) {
        play('next');
        startScene(btn.dataset.open);
      } else if (btn.hasAttribute('data-list')) {
        play('click');
        renderBrowse(lastSceneId);
      } else if (btn.hasAttribute('data-replay') && active) {
        play('click');
        startScene(active.id);
      } else if (btn.hasAttribute('data-next')) {
        advance();
      } else if (btn.dataset.choice !== undefined) {
        pickChoice(Number(btn.dataset.choice));
      }
      return;
    }
    if (e.target.closest('[data-tap-next]')) {
      const sel = window.getSelection?.();
      if (sel && String(sel).trim()) return;
      advance();
    }
  });

  dialog.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || !active) return;
    if (isChoiceStep()) {
      if (e.key === '1' || e.key === '2') {
        e.preventDefault();
        pickChoice(Number(e.key) - 1);
      } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        const btns = [...shell.querySelectorAll('.daily-choice')];
        const i = btns.indexOf(document.activeElement);
        if (btns.length) {
          e.preventDefault();
          const next = i < 0 ? 0 : (i + (e.key === 'ArrowDown' ? 1 : -1) + btns.length) % btns.length;
          btns[next].focus();
        }
      }
    } else if (!isEndStep() && e.key === 'ArrowRight') {
      e.preventDefault();
      advance();
    }
  });

  dialog.addEventListener('cancel', () => {
    play('click');
  });

  dialog.addEventListener('close', () => {
    dialog.remove();
    if (opener && opener.isConnected) opener.focus({ preventScroll: true });
  });

  renderBrowse();
  if (typeof dialog.showModal === 'function') dialog.showModal();
  else dialog.setAttribute('open', '');
  shell.querySelector('.daily-start')?.focus({ preventScroll: true });
}
