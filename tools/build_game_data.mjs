/**
 * Lossless data pipeline: converts existing C HTML (9 chapters, 27 quizzes, 15 boss)
 * and C++ data.js (6 chapters, 51 MSVC examples, 40 quizzes) into Godot 4 JSON files
 * organized into the 4 C/C++ Yeze routes with unified C++ Yeje-chan heroine scripts.
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const C_HTML_PATH = 'c:\\Users\\gram16\\Desktop\\c\\C언어_예제쨩_코딩교실.html';
const CPP_DATA_PATH = 'c:\\Users\\gram16\\Desktop\\cpp\\final_exam_kit\\study_app\\data.js';
const OUT_DIR = 'c:\\Users\\gram16\\Desktop\\yeze\\godot_project\\data';

fs.mkdirSync(OUT_DIR, { recursive: true });

// 1. Parse C HTML CHAPTERS and BOSS_QUESTIONS via VM sandbox
const cHtml = fs.readFileSync(C_HTML_PATH, 'utf8');
const chStart = cHtml.indexOf('const CHAPTERS = [');
const bossStart = cHtml.indexOf('const BOSS_QUESTIONS = [');
const stateStart = cHtml.indexOf('let state = {');
if (chStart < 0 || bossStart < 0 || stateStart < 0) {
  throw new Error('Could not locate CHAPTERS / BOSS_QUESTIONS in C HTML');
}
const cCodeChunk = cHtml.slice(chStart, stateStart) + '\n;({ CHAPTERS, BOSS_QUESTIONS });';
const cExtracted = vm.runInNewContext(cCodeChunk);

// 2. Parse C++ data.js via VM sandbox
const cppJs = fs.readFileSync(CPP_DATA_PATH, 'utf8');
const cppCtx = { window: {} };
vm.runInNewContext(cppJs, cppCtx);
const cppData = cppCtx.window.EXAM_DATA;

// Helper: clean HTML tags to Godot BBCode / readable plain text
function htmlToBbcode(html = '') {
  if (!html) return '';
  let s = String(html);
  // Decode entities
  const decode = (t) =>
    t
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&amp;/g, '&')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&nbsp;/g, ' ');

  // Convert structural tags before stripping
  s = s.replace(/<br\s*\/?>/gi, '\n');
  s = s.replace(/<\/(p|div|li|tr|h3|h4)>/gi, '\n');
  s = s.replace(/<li[^>]*>/gi, '• ');
  s = s.replace(/<t[hd][^>]*>/gi, ' | ');
  s = s.replace(/<strong[^>]*>(.*?)<\/strong>/gis, '[b][color=#f8fafc]$1[/color][/b]');
  s = s.replace(/<span[^>]*class="hl-warn"[^>]*>(.*?)<\/span>/gis, '[b][color=#fb7185]$1[/color][/b]');
  s = s.replace(/<code[^>]*>(.*?)<\/code>/gis, '[color=#34d399]$1[/color]');
  s = s.replace(/<[^>]+>/g, '');
  s = decode(s);
  s = s.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  return s;
}

function htmlToPlain(html = '') {
  if (!html) return '';
  return String(html)
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|tr|h3|h4)>/gi, '\n')
    .replace(/<li[^>]*>/gi, '• ')
    .replace(/<t[hd][^>]*>/gi, '  ')
    .replace(/<[^>]+>/g, '')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function extractCodeFromCard(html = '') {
  const m = String(html).match(/<div class="code-block"[^>]*>([\s\S]*?)<\/div>/i);
  if (!m) return '';
  return htmlToPlain(m[1]);
}

function mapCMood(expr) {
  switch (expr) {
    case 'happy': return 'happy';
    case 'panic': return 'error';
    case 'smug': return 'explain';
    default: return 'default';
  }
}

function unifyYejeText(text) {
  return text
    .replace(/C언어 예제쨩/g, '예제쨩')
    .replace(/내일 504호에서 무조건 A\+ 각/g, '이번 기말고사에서 무조건 A+ 각');
}

// Simulator metadata mapping (15 total: 9 C + 6 C++)
const C_SIM_MAP = {
  0: [{ id: 'c_static', title: 'static vs auto & 재귀 print_bin(9)' }],
  1: [{ id: 'c_bsearch', title: '이진탐색 (key = 34) 실시간 추적기' }],
  2: [{ id: 'c_ptr_ops', title: '*p++ / (*p)++ / *++p / ++*p 메모리' }],
  3: [{ id: 'c_swap_dptr', title: 'swap(&a,&b) & 이중포인터 (**pp)' }],
  4: [{ id: 'c_str_null', title: "문자열 '#' 제거 & '\\0' 누락 폭발" }],
  5: [{ id: 'c_union_bj', title: 'union 메모리 공유 & 블랙잭 점수기' }],
  6: [{ id: 'c_feof', title: 'while(!feof) 중복 버그 vs 정석 비교' }],
  7: [{ id: 'c_fseek', title: 'fseek / fgetc / ftell / rewind 커서' }],
  8: [{ id: 'c_linked_list', title: '연결 리스트 삽입 순서 vs 무한루프' }]
};

const CPP_SIM_MAP = {
  chap9: [{ id: 'cpp_operator', title: '연산자 호출 변환기 (멤버 vs 프렌드)' }],
  chap10: [{ id: 'cpp_inherit', title: '상속 접근지정자 시뮬레이터' }],
  chap11: [{ id: 'cpp_virtual', title: 'virtual 동적 바인딩 시뮬레이터' }],
  chap12: [{ id: 'cpp_vector', title: 'vector + sort + for_each 시각화' }],
  chap13: [{ id: 'cpp_stream', title: '스트림·파일 I/O 단계별 트레이서' }],
  chap14: [{ id: 'cpp_exception', title: 'try → throw → catch 예외 트레이서' }]
};

function convertCChapter(ch) {
  const cards = (ch.cards || []).map((card, idx) => ({
    index: idx,
    title: card.title,
    badge: card.badge || '',
    warn: Boolean(card.warn),
    body_bbcode: htmlToBbcode(card.html),
    code: extractCodeFromCard(card.html)
  }));

  const quizzes = (ch.quizzes || []).map((q) => ({
    id: q.id,
    type: 'multiple_choice',
    question: q.q,
    code: q.code || '',
    choices: q.opts,
    answer_index: q.ans,
    answer_text: q.opts[q.ans],
    explanation: q.exp,
    npc_correct: '정답이야!! 완벽하게 이해했네, 역시 네루엘 선배 최고야! ♡',
    npc_wrong: '괜찮아, 지금 틀린 건 시험장에서 안 틀리려고 미리 예방주사 맞은 거야! 해설 보고 오답노트에 챙겨둘게.'
  }));

  // Build interactive VN nodes: story lines + inline checkpoint quiz woven into the conversation
  const vn_nodes = [];
  (ch.script || []).forEach((line, idx) => {
    const linkedCard = cards[line.card ?? 0] || cards[0];
    vn_nodes.push({
      type: 'dialogue',
      speaker: 'C++ 예제쨩',
      mood: mapCMood(line.expr),
      text: unifyYejeText(htmlToBbcode(line.text)),
      card_title: linkedCard ? `${linkedCard.title} [${linkedCard.badge}]` : ch.title,
      card_body: linkedCard ? linkedCard.body_bbcode : '',
      code: linkedCard ? linkedCard.code : ''
    });

    // Weave first quiz mid-dialogue (after line 2) and second quiz at the end for true VN gamefeel!
    if (idx === 2 && quizzes[0]) {
      vn_nodes.push({
        type: 'choice_quiz',
        speaker: 'C++ 예제쨩',
        mood: 'explain',
        prompt: `잠깐, 방금 배운 거 바로 확인해 볼까? ${quizzes[0].question}`,
        quiz_id: quizzes[0].id,
        code: quizzes[0].code,
        choices: quizzes[0].choices,
        answer_index: quizzes[0].answer_index,
        explanation: quizzes[0].explanation,
        react_correct: quizzes[0].npc_correct,
        react_wrong: quizzes[0].npc_wrong
      });
    }
  });

  if (quizzes[1]) {
    vn_nodes.push({
      type: 'choice_quiz',
      speaker: 'C++ 예제쨩',
      mood: 'explain',
      prompt: `마지막 확인 퀴즈 하나만 더 맞혀 봐! ${quizzes[1].question}`,
      quiz_id: quizzes[1].id,
      code: quizzes[1].code,
      choices: quizzes[1].choices,
      answer_index: quizzes[1].answer_index,
      explanation: quizzes[1].explanation,
      react_correct: '우와, 단번에 맞혔어! 다음 단원도 이 기세로 가자 ♡',
      react_wrong: '아깝다! 그래도 지금 원리를 짚고 넘어가면 시험장에서는 절대 안 헷갈릴 거야.'
    });
  }

  return {
    id: `c_ch${ch.id + 1}`,
    lang: 'C',
    short: ch.short,
    title: ch.title,
    subtitle: ch.sub,
    tip: ch.catTip,
    simulators: C_SIM_MAP[ch.id] || [],
    cards,
    quizzes,
    vn_nodes
  };
}

function convertCppChapter(ch) {
  const concept = ch.concept_30sec || {};
  const terms = (concept.key_terms || []).map((t) => ({
    term: t.term,
    definition: t.definition,
    exam_tip: t.exam_tip
  }));
  const table = concept.comparison_table || { title: '', headers: [], rows: [] };

  const cards = [
    {
      index: 0,
      title: '30초 직관 개념 & 핵심 비유',
      badge: ch.week,
      warn: false,
      body_bbcode: `[b][color=#c4b5fd]직관 비유[/color][/b]\n${concept.analogy || ''}\n\n` +
        terms.map((t) => `• [b][color=#34d399]${t.term}[/color][/b]: ${t.definition}\n  [color=#fbbf24]★ 시험 포인트:[/color] ${t.exam_tip}`).join('\n\n'),
      code: ''
    },
    {
      index: 1,
      title: table.title || '핵심 비교표',
      badge: ch.book_chapter,
      warn: false,
      body_bbcode: (table.headers?.length ? `[b]${table.headers.join('  |  ')}[/b]\n` : '') +
        (table.rows || []).map((r) => '• ' + r.join('  →  ')).join('\n'),
      code: ''
    }
  ];

  // Add top exam-required examples as concept cards too
  const reqExamples = (ch.examples || []).filter((e) => e.is_exam_required);
  reqExamples.slice(0, 3).forEach((ex, i) => {
    cards.push({
      index: 2 + i,
      title: `필수 예제 ${ex.id} · ${ex.title}`,
      badge: '시험 지정',
      warn: false,
      body_bbcode: `${ex.summary}\n\n[b][color=#34d399]예상 출력:[/color][/b]\n${ex.expected_output}\n\n` +
        (ex.common_mistakes?.length ? `[b][color=#fb7185]실수 주의:[/color][/b] ${ex.common_mistakes.join(' / ')}` : ''),
      code: ex.full_code
    });
  });

  const quizzes = (ch.practice_qa || []).map((q, idx) => {
    const ansIdx = Math.max(0, q.choices.indexOf(q.answer));
    return {
      id: `${ch.id}_q${idx + 1}`,
      type: q.type || 'short_answer',
      question: q.question,
      code: q.code_snippet || '',
      choices: q.choices,
      answer_index: ansIdx,
      answer_text: q.answer,
      explanation: q.explanation,
      npc_correct: q.npc_correct || '완벽해! 역시 내 파트너야 ♡',
      npc_wrong: q.npc_wrong || '앗, 아깝다! 해설을 보고 한 번 더 체크해 두자.'
    };
  });

  // Build rich VN dialogue sequence weaving intro -> analogy -> key terms -> live code example -> 2 inline choice quizzes
  const vn_nodes = [];
  (ch.npc_intro || []).forEach((line) => {
    vn_nodes.push({
      type: 'dialogue',
      speaker: 'C++ 예제쨩',
      mood: line.mood || 'default',
      text: line.text,
      card_title: `${ch.title} (${ch.week})`,
      card_body: cards[0].body_bbcode,
      code: ''
    });
  });

  vn_nodes.push({
    type: 'dialogue',
    speaker: 'C++ 예제쨩',
    mood: 'explain',
    text: `먼저 30초 직관부터 잡자! ${concept.analogy || ''}`,
    card_title: cards[0].title,
    card_body: cards[0].body_bbcode,
    code: ''
  });

  if (reqExamples[0]) {
    const ex0 = reqExamples[0];
    const hint = ex0.line_explanations?.[0];
    vn_nodes.push({
      type: 'dialogue',
      speaker: 'C++ 예제쨩',
      mood: 'explain',
      text: `시험 지정 예제 [b][color=#34d399]${ex0.id} (${ex0.title})[/color][/b]를 같이 보자. ${ex0.summary} ${hint ? '핵심 포인트: ' + hint.npc_comment : ''}`,
      card_title: `예제 ${ex0.id} · ${ex0.title}`,
      card_body: `예상 출력:\n${ex0.expected_output}`,
      code: ex0.full_code
    });
  }

  if (quizzes[0]) {
    vn_nodes.push({
      type: 'choice_quiz',
      speaker: 'C++ 예제쨩',
      mood: 'explain',
      prompt: `자, 이쯤에서 실전 감각 테스트! ${quizzes[0].question}`,
      quiz_id: quizzes[0].id,
      code: quizzes[0].code,
      choices: quizzes[0].choices,
      answer_index: quizzes[0].answer_index,
      explanation: quizzes[0].explanation,
      react_correct: quizzes[0].npc_correct,
      react_wrong: quizzes[0].npc_wrong
    });
  }

  if (reqExamples[1]) {
    const ex1 = reqExamples[1];
    vn_nodes.push({
      type: 'dialogue',
      speaker: 'C++ 예제쨩',
      mood: 'default',
      text: `다음은 [b][color=#c4b5fd]${ex1.id} (${ex1.title})[/color][/b]야. ${ex1.summary} ${(ex1.common_mistakes?.[0]) ? '특히 ' + ex1.common_mistakes[0] : ''}`,
      card_title: `예제 ${ex1.id} · ${ex1.title}`,
      card_body: `예상 출력:\n${ex1.expected_output}`,
      code: ex1.full_code
    });
  }

  if (quizzes[1]) {
    vn_nodes.push({
      type: 'choice_quiz',
      speaker: 'C++ 예제쨩',
      mood: 'explain',
      prompt: `이번 챕터 마무리 퀴즈! 맞히면 호감도 보너스 줄게 ♡ ${quizzes[1].question}`,
      quiz_id: quizzes[1].id,
      code: quizzes[1].code,
      choices: quizzes[1].choices,
      answer_index: quizzes[1].answer_index,
      explanation: quizzes[1].explanation,
      react_correct: quizzes[1].npc_correct,
      react_wrong: quizzes[1].npc_wrong
    });
  }

  vn_nodes.push({
    type: 'dialogue',
    speaker: 'C++ 예제쨩',
    mood: 'happy',
    text: `${ch.title} 스토리 수업 완료! 데이트 모드에서 시뮬레이터랑 나머지 퀴즈(${quizzes.length}문항)도 꼭 풀어보고, 코드 도감에서 전체 예제 ${ch.examples.length}개도 체크해 둬 ♡`,
    card_title: cards[1].title,
    card_body: cards[1].body_bbcode,
    code: ''
  });

  return {
    id: ch.id,
    lang: 'C++',
    short: `${ch.week} ${ch.id.toUpperCase()}`,
    title: ch.title,
    subtitle: `${ch.week} · ${ch.book_chapter} · 예제 ${ch.examples.length}개 / 퀴즈 ${quizzes.length}개`,
    tip: terms[0] ? `${terms[0].term}: ${terms[0].exam_tip}` : ch.title,
    simulators: CPP_SIM_MAP[ch.id] || [],
    cards,
    quizzes,
    vn_nodes,
    example_ids: (ch.examples || []).map((e) => e.id)
  };
}

const cChapters = cExtracted.CHAPTERS.map(convertCChapter);
const cppChapters = cppData.chapters.map(convertCppChapter);

// Build 4 routes matching user specification!
const routeC1 = {
  id: 'c_part1',
  code: 'C Part.1',
  title: '첫 만남',
  tagline: '기초 문법 · static · 재귀 · 배열 · 정렬 · 이진탐색',
  lang: 'C',
  accent: '#34d399',
  bg: 'res://assets/bg/bg_campus_sunset.jpg',
  cg: 'res://assets/cg/cg_c_part1.jpg',
  cg_title: 'Memory #01 — 노을 진 실습실의 첫 컴파일',
  opening: [
    {
      type: 'dialogue',
      speaker: 'C++ 예제쨩',
      mood: 'happy',
      text: '안녕, 네루엘! 난 [b][color=#c4b5fd]C++ 예제쨩[/color][/b]이야. 오늘부터 기말고사 끝날 때까지 1:1 전담 코딩 파트너가 되어줄게 ♡',
      card_title: 'C Part.1 — 첫 만남',
      card_body: 'C언어의 뿌리(입출력 함정, static, 재귀, 배열, 선택정렬, 이진탐색)를 완벽하게 다지고 시작해요.',
      code: '#include <stdio.h>\nint main(void) {\n    printf("Hello, Yeze!\\n");\n    return 0;\n}'
    },
    {
      type: 'dialogue',
      speaker: 'C++ 예제쨩',
      mood: 'explain',
      text: '내 이름이 C++ 예제쨩인데 왜 C부터 하냐고? 흥, 내 뿌리인 [b][color=#34d399]C언어[/color][/b]의 메모리와 배열부터 제대로 알아야 나중에 내 진짜 모습도 이해할 수 있거든!',
      card_title: '학습 목표',
      card_body: '• Ch.1 선수 함정(scanf %lf, 정수나눗셈, static, 재귀)\n• Ch.2 배열, 2차원 배열, 선택정렬, 이진탐색',
      code: ''
    }
  ],
  ending: [
    {
      type: 'dialogue',
      speaker: 'C++ 예제쨩',
      mood: 'happy',
      text: 'C Part.1 완료!! 기초 함정이랑 배열·이진탐색을 이 정도로 깔끔하게 통과하다니, 생각보다 훨씬 든든한걸? ♡',
      card_title: 'ENDING UNLOCKED — 첫 만남 클리어!',
      card_body: '추억 앨범에 [Memory #01 — 노을 진 실습실의 첫 컴파일] CG가 해금되었어요!',
      code: '// Route 1 Clear! Next: C Part.2 — 너의 주소를 알고 싶어'
    }
  ],
  chapters: cChapters.slice(0, 2)
};

const routeC2 = {
  id: 'c_part2',
  code: 'C Part.2',
  title: '너의 주소를 알고 싶어',
  tagline: '포인터 *p++ · 이중포인터 · 문자열 · 구조체 · 파일 I/O · 연결리스트',
  lang: 'C',
  accent: '#38bdf8',
  bg: 'res://assets/bg/bg_studio_night.jpg',
  cg: 'res://assets/cg/cg_c_part2.jpg',
  cg_title: 'Memory #02 — 내 마음을 가리키는 단 하나의 포인터',
  opening: [
    {
      type: 'dialogue',
      speaker: 'C++ 예제쨩',
      mood: 'default',
      text: '네루엘, 내 마음을 직접 수정하고 싶어? 그렇다면… [b][color=#38bdf8]내 주소(&heart)[/color][/b]부터 알아야겠지?',
      card_title: 'C Part.2 — 너의 주소를 알고 싶어',
      card_body: 'C언어의 꽃이자 기말고사 핵심: 포인터, 문자열, 구조체, 파일 입출력, 동적 할당과 연결 리스트!',
      code: 'int heart = 10;\nint *p = &heart;\n*p = 20;\nprintf("%d", heart); // 20!'
    },
    {
      type: 'choice_quiz',
      speaker: 'C++ 예제쨩',
      mood: 'explain',
      prompt: '워밍업 퀴즈! 위 코드의 실행 결과는 무엇일까?',
      quiz_id: 'c2_intro_heart',
      code: 'int heart = 10;\nint *p = &heart;\n*p = 20;\nprintf("%d", heart);',
      choices: ['10', '20', '메모리 주소', '컴파일 오류'],
      answer_index: 1,
      explanation: 'p가 heart의 주소(&heart)를 가리키므로 *p = 20은 곧 heart의 원본 값을 20으로 직접 변경합니다!',
      react_correct: '정답이야!! 후훗, 내 마음의 주소를 정확히 찾아냈네 ♡',
      react_wrong: '아쉽지만 *p = 20은 p가 가리키는 원본 변수 heart를 직접 바꾸는 거라서 20이 출력돼! 기억해 둬 ♡'
    }
  ],
  ending: [
    {
      type: 'dialogue',
      speaker: 'C++ 예제쨩',
      mood: 'happy',
      text: '포인터부터 파일 입출력, 연결 리스트까지 전부 정복했어! 이제 네루엘은 메모리 누수 없는 진짜 C 마스터야. 보스전도 자신 있지? ♡',
      card_title: 'ENDING UNLOCKED — 너의 주소를 알고 싶어 클리어!',
      card_body: '추억 앨범에 [Memory #02 — 내 마음을 가리키는 단 하나의 포인터] CG가 해금되었어요!',
      code: '// C Route Complete! free(worry); worry = NULL;'
    }
  ],
  chapters: cChapters.slice(2, 9)
};

const routeCpp1 = {
  id: 'cpp_part1',
  code: 'C++ Part.1',
  title: '클래스메이트',
  tagline: '프렌드 · 연산자 중복 · 상속 · 가상 함수 · 추상 클래스',
  lang: 'C++',
  accent: '#a78bfa',
  bg: 'res://assets/bg/bg_campus_sunset.jpg',
  cg: 'res://assets/cg/cg_cpp_part1.jpg',
  cg_title: 'Memory #03 — 같은 스코프, 나란히 쓴 이어폰',
  opening: [
    {
      type: 'dialogue',
      speaker: 'C++ 예제쨩',
      mood: 'explain',
      text: '드디어 내 본무대, [b][color=#c4b5fd]C++ 객체지향[/color][/b]에 온 걸 환영해! 미리 말해두지만 난 그냥 C의 확장판이 아니야.',
      card_title: 'C++ Part.1 — 클래스메이트',
      card_body: '• Chap9 프렌드와 연산자 중복\n• Chap10 상속과 접근지정자\n• Chap11 가상 함수(virtual)와 추상 클래스',
      code: 'class Yeze {\n    int affection = 100;\npublic:\n    friend class Neruel; // private 마음까지 허락♡\n};'
    }
  ],
  ending: [
    {
      type: 'dialogue',
      speaker: 'C++ 예제쨩',
      mood: 'happy',
      text: '연산자 중복부터 virtual 동적 바인딩까지 완벽해! 이제 우린 진짜 최고의 클래스메이트야. 마지막 Part.2도 같이 끝내보자 ♡',
      card_title: 'ENDING UNLOCKED — 클래스메이트 클리어!',
      card_body: '추억 앨범에 [Memory #03 — 같은 스코프, 나란히 쓴 이어폰] CG가 해금되었어요!',
      code: '// virtual void love() override { cout << "Always!"; }'
    }
  ],
  chapters: cppChapters.slice(0, 3)
};

const routeCpp2 = {
  id: 'cpp_part2',
  code: 'C++ Part.2',
  title: '예외적인 사랑',
  tagline: '템플릿 · STL · 스트림/파일 I/O · try-catch 예외처리 · 스레드',
  lang: 'C++',
  accent: '#f472b6',
  bg: 'res://assets/bg/bg_studio_night.jpg',
  cg: 'res://assets/cg/cg_cpp_part2.jpg',
  cg_title: 'Memory #04 — 예외 처리되지 않는 우리의 엔딩',
  opening: [
    {
      type: 'dialogue',
      speaker: 'C++ 예제쨩',
      mood: 'default',
      text: '드디어 마지막 루트야. 템플릿, STL, 파일 스트림, 그리고 [b][color=#f472b6]예외 처리[/color][/b]까지… 밤새 같이 코드 짠 보람이 느껴지지 않아?',
      card_title: 'C++ Part.2 — 예외적인 사랑',
      card_body: '• Chap12 템플릿 & STL (vector, sort, lambda)\n• Chap13 C++ 입출력 & 파일 스트림\n• Chap14 예외 처리(try/throw/catch) · extern "C" · thread',
      code: 'try {\n    studyWithYeze();\n} catch (...) {\n    // 컴파일은 실패해도, 우리의 사랑은 예외 처리되지 않아 ♡\n}'
    }
  ],
  ending: [
    {
      type: 'dialogue',
      speaker: 'C++ 예제쨩',
      mood: 'happy',
      text: '수고했어, 네루엘…! C부터 C++ 마지막 단원까지 나랑 끝까지 달려줘서 정말 고마워. 컴파일은 가끔 실패해도, 우리의 사랑과 네 A+는 절대 예외 처리되지 않을 거야! ♡',
      card_title: 'TRUE ENDING UNLOCKED — 예외적인 사랑 클리어!',
      card_body: '추억 앨범에 [Memory #04 — 예외 처리되지 않는 우리의 엔딩] CG가 해금되었어요!',
      code: 'return 0; // All tests passed with A+ ♡'
    }
  ],
  chapters: cppChapters.slice(3, 6)
};

// Boss Battles: C Boss (15 existing questions) + C++ Boss (curated 15 comprehensive questions across Chap9-14)
const cBoss = cExtracted.BOSS_QUESTIONS.map((q) => ({
  id: q.id,
  tag: q.tag,
  question: q.q,
  code: q.code || '',
  choices: q.opts,
  answer_index: q.ans,
  answer_text: q.opts[q.ans],
  explanation: q.exp
}));

// Curate 15 C++ boss questions evenly from Chap9..14 (2-3 per chapter, prioritizing code/exam items)
const cppBoss = [];
const perChapTarget = [3, 2, 3, 3, 2, 2];
cppChapters.forEach((ch, ci) => {
  const qs = ch.quizzes;
  const want = perChapTarget[ci] || 2;
  // Prefer questions with code snippets first
  const sorted = [...qs].sort((a, b) => (b.code ? 1 : 0) - (a.code ? 1 : 0));
  sorted.slice(0, want).forEach((q, qi) => {
    cppBoss.push({
      id: `cpp_boss_${ci + 1}_${qi + 1}`,
      tag: `${ch.short}`,
      question: q.question,
      code: q.code,
      choices: q.choices,
      answer_index: q.answer_index,
      answer_text: q.answer_text,
      explanation: q.explanation
    });
  });
});

// Codex: 51 MSVC-verified C++ examples + C Quick Cheat Cards
const cppCodex = cppData.chapters.flatMap((ch) =>
  (ch.examples || []).map((ex) => ({
    id: ex.id,
    chapter_id: ch.id,
    week: ch.week,
    chapter_title: ch.title,
    category: ex.category,
    is_exam_required: Boolean(ex.is_exam_required),
    title: ex.title,
    summary: ex.summary,
    full_code: ex.full_code,
    expected_output: ex.expected_output,
    line_explanations: ex.line_explanations || [],
    usage_and_variations: ex.usage_and_variations || [],
    common_mistakes: ex.common_mistakes || []
  }))
);

const cCodex = cChapters.flatMap((ch) =>
  ch.cards.map((card, idx) => ({
    id: `${ch.id}_c${idx + 1}`,
    chapter_id: ch.id,
    week: ch.short,
    chapter_title: ch.title,
    category: card.badge || 'C 핵심',
    is_exam_required: card.warn,
    title: card.title,
    summary: ch.subtitle,
    full_code: card.code || card.body_bbcode.replace(/\[[^\]]+\]/g, ''),
    body_bbcode: card.body_bbcode,
    expected_output: ch.tip
  }))
);

// Master routes index
const routesMeta = {
  game_title: 'C/C++ Yeze',
  catchphrase: '컴파일은 실패해도, 우리의 사랑은 예외 처리되지 않아. ♡',
  heroine: 'C++ 예제쨩',
  pet_lines: [
    { mood: 'happy', text: '헤헤, 네루엘 파이팅! 오늘 나랑 같이 정리하면 기말고사 무조건 A+ 각이야! ♡' },
    { mood: 'explain', text: '후훗, 혹시 scanf에 & 빼먹거나 virtual 빼먹고 나 클릭한 건 아니지? 다 지켜보고 있다구~!' },
    { mood: 'default', text: '너무 긴장하지 마! 원리만 잡으면 오픈북 찾기도, 손코딩도 술술 풀릴 거야 ♡' },
    { mood: 'error', text: '으앗! 갑자기 쓰다듬으면 segmentation fault 나버린다구…!! /// 얼른 다음 문제 풀자!' },
    { mood: 'happy', text: '끝까지 포기하지 않고 공부하는 모습 정말 멋져! 내가 옆에서 계속 치어리딩 해줄게 ♡' }
  ],
  openbooks: [
    { title: 'C언어 기말 10페이지 요약본', url: 'openbook/c_summary_10p.html' },
    { title: 'C언어 초보자맞춤 실전공략집', url: 'openbook/c_beginner_guide.html' },
    { title: 'C++ 기말고사 오픈북 교재 (51예제)', url: 'openbook/cpp_openbook.html' }
  ],
  routes: [routeC1, routeC2, routeCpp1, routeCpp2].map((r) => ({
    id: r.id,
    code: r.code,
    title: r.title,
    tagline: r.tagline,
    lang: r.lang,
    accent: r.accent,
    bg: r.bg,
    cg: r.cg,
    cg_title: r.cg_title,
    file: `res://data/route_${r.id}.json`,
    chapter_count: r.chapters.length,
    quiz_count: r.chapters.reduce((n, c) => n + c.quizzes.length, 0),
    sim_count: r.chapters.reduce((n, c) => n + c.simulators.length, 0)
  }))
};

const writeJson = (name, obj) => {
  fs.writeFileSync(path.join(OUT_DIR, name), JSON.stringify(obj, null, 2), 'utf8');
};

writeJson('routes.json', routesMeta);
writeJson('route_c_part1.json', routeC1);
writeJson('route_c_part2.json', routeC2);
writeJson('route_cpp_part1.json', routeCpp1);
writeJson('route_cpp_part2.json', routeCpp2);
writeJson('boss_battles.json', { c_boss: cBoss, cpp_boss: cppBoss });
writeJson('codex.json', { cpp_examples: cppCodex, c_cards: cCodex });

console.log('=== Build Game Data Summary ===');
console.log('Routes:', routesMeta.routes.map((r) => `${r.code}(ch=${r.chapter_count}, q=${r.quiz_count}, sim=${r.sim_count})`).join(' | '));
console.log(`Boss: C=${cBoss.length}, C++=${cppBoss.length}`);
console.log(`Codex: C++ examples=${cppCodex.length}, C cards=${cCodex.length}`);
