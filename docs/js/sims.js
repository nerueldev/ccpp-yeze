// Live simulators for the practice screen (ported from SimulatorPanel.gd).
// Each builder fills `root` and calls react(mood, text) for Yeje's line.
import { fmt, esc, personalize, codeLine } from './text.js?v=57e31bf59b';
import { play } from './sound.js?v=57e31bf59b';

const C = {
  mint: '#6ee7c5', gold: '#f5cf7a', danger: '#ff7d8f', purple: '#9d85f2', sky: '#8ab4ff',
  border: '#2b2840', alt: '#1d1a2b', soft: '#cbbcff',
  mintBg: '#064e3b', goldBg: '#422006', dangerBg: '#4c0519', offBorder: '#1e293b', offBg: '#0b0f1d',
};

function h(tag, cls, html) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html != null) e.innerHTML = html;
  return e;
}

function card(root, title, sub) {
  const c = h('section', 'simcard');
  c.appendChild(h('h3', '', esc(title)));
  if (sub) c.appendChild(h('p', 'simsub', esc(sub)));
  root.appendChild(c);
  return c;
}

function row(parent) { const r = h('div', 'btnrow'); parent.appendChild(r); return r; }
function cells(parent) { const r = h('div', 'cells'); parent.appendChild(r); return r; }
function log(parent, text = '') {
  const l = h('div', 'simlog');
  parent.appendChild(l);
  const set = (t) => { l.innerHTML = fmt(t); };
  set(text);
  return { el: l, set, add: (t) => { l.innerHTML += '<br>' + fmt(t); }, get raw() { return l.innerHTML; } };
}

// accent: '', 'purple', 'green', 'red', 'sky', 'pink'
function btn(parent, label, cb, accent = '') {
  const b = h('button', 'sbtn' + (accent ? ' a-' + accent : ''), esc(label));
  b.addEventListener('click', cb);
  parent.appendChild(b);
  return b;
}

function cell(top, val, bot, border = C.border, bg = C.alt, minW = 76) {
  const e = h('div', 'cell');
  e.style.borderColor = border;
  e.style.background = bg;
  e.style.minWidth = minW + 'px';
  e.innerHTML = `<small>${esc(top)}</small><b>${esc(val)}</b><i>${esc(bot)}</i>`;
  return e;
}

function select(parent, items, onChange) {
  const s = h('select', 'ssel');
  items.forEach((t, i) => { const o = document.createElement('option'); o.value = i; o.textContent = t; s.appendChild(o); });
  s.addEventListener('change', () => onChange(+s.value));
  parent.appendChild(s);
  return s;
}

const fill = (box, list) => { box.replaceChildren(...list); };

// ==================== 1. static + print_bin ====================
function c_static(root, react) {
  let calls = 0, s = 0, binStep = 0;
  const c1 = card(root, '◈ static 지역변수 vs auto 지역변수', 'sub()를 여러 번 호출하며 데이터 영역(유지)과 스택 영역(매번 리셋)의 차이를 확인하세요.');
  const r1 = row(c1), m1 = cells(c1), l1 = log(c1, '▶ sub() 호출 버튼을 눌러보세요!');
  const draw = () => fill(m1, [
    cell('데이터 영역(유지)', String(s), 'static int s', C.mint, C.mintBg, 126),
    cell('스택 영역(리셋)', calls > 0 ? '0→1→소멸' : '-', 'auto int a', C.border, C.alt, 126),
  ]);
  draw();
  btn(r1, '▶ sub() 호출하기', () => {
    play('good');
    const cur = s;
    calls++; s = cur + 1;
    draw();
    l1.add(`[${calls}회 호출] 출력: "${cur}-0 " (종료 후 static s=${s} 유지, auto a 소멸!)`);
    react('happy', `${calls}번째 호출! static s는 이전 값(${cur})을 기억해서 1씩 늘어나지만, auto a는 매번 0으로 리셋돼!`);
  }, 'purple');
  btn(r1, '↺ 초기화', () => { play('click'); calls = 0; s = 0; draw(); l1.set('▶ sub() 호출 버튼을 눌러보세요!'); });

  const c2 = card(root, '◈ 재귀 함수 print_bin(9) 스택 추적', '재귀 호출 뒤에 printf가 있으면 끝까지 내려갔다가 올라오면서 역순(1001)으로 출력됩니다.');
  const r2 = row(c2), l2 = log(c2, '초기: print_bin(9) 호출 대기 중...');
  const steps = [
    '① print_bin(9) 진입 → 9>0 참 → print_bin(4) 먼저 호출 (아직 출력 X)',
    '② print_bin(4) 진입 → 4>0 참 → print_bin(2) 먼저 호출',
    '③ print_bin(2) 진입 → 2>0 참 → print_bin(1) 먼저 호출',
    '④ print_bin(1) 진입 → 1>0 참 → print_bin(0) 먼저 호출',
    '⑤ print_bin(0) 진입 → 0>0 거짓! 스택 복귀 시작!',
    "⑥ print_bin(1) 복귀 → 1 % 2 = '1' 출력!",
    "⑦ print_bin(2) 복귀 → 2 % 2 = '0' 출력! (누적: 10)",
    "⑧ print_bin(4) 복귀 → 4 % 2 = '0' 출력! (누적: 100)",
    "⑨ print_bin(9) 복귀 → 9 % 2 = '1' 출력! ★ 최종 결과: 1001 ★",
  ];
  btn(r2, '▶ 다음 재귀 스텝', () => {
    binStep = Math.min(steps.length, binStep + 1);
    l2.set(steps.slice(0, binStep).join('\n'));
    if (binStep === steps.length) { play('good'); react('happy', '짜잔! 재귀 호출 뒤에 printf가 있어서 복귀하며 거꾸로 1001이 출력됐어! ♡'); }
    else play('next');
  }, 'green');
  btn(r2, '↺ 리셋', () => { play('click'); binStep = 0; l2.set('초기: print_bin(9) 호출 대기 중...'); });
}

// ==================== 2. binary search ====================
function c_bsearch(root, react) {
  const arr = [2, 6, 11, 13, 18, 20, 22, 27, 29, 30, 34, 38, 41, 42, 45, 47];
  let st;
  const reset = () => { st = { low: 0, high: 15, mid: -1, done: false, step: 0 }; };
  reset();
  const c = card(root, '◈ 이진탐색 (key = 34) 실시간 추적기', 'low, mid, high 범위가 매 스텝마다 절반씩 좁혀지는 과정을 확인하세요.');
  const r = row(c), grid = cells(c), l = log(c, '목표 key = 34 | 시작 범위: low=0, high=15');
  grid.classList.add('tight');
  const draw = () => fill(grid, arr.map((v, i) => {
    const inR = i >= st.low && i <= st.high, isM = i === st.mid, hit = isM && v === 34;
    return cell(isM ? 'mid' : `[${i}]`, String(v), hit ? '★' : '',
      hit ? C.mint : isM ? C.gold : inR ? C.border : C.offBorder,
      hit ? C.mintBg : isM ? C.goldBg : inR ? C.alt : C.offBg, 54);
  }));
  draw();
  btn(r, '▶ 다음 탐색 스텝', () => {
    if (st.done) return;
    st.step++;
    const { low: lo, high: hi } = st;
    const md = Math.floor((lo + hi) / 2);
    st.mid = md;
    const val = arr[md];
    if (val === 34) {
      st.done = true;
      play('good');
      l.add(`[${st.step}회] [${lo}..${hi}] mid=${md}, list[${md}]=34 == 34 → ★ 탐색 성공! 인덱스 10 반환 ★`);
      react('happy', '4번 만에 인덱스 10에서 34를 찾았어! 정렬된 배열이라 절반씩 잘라내니까 엄청 빠르지? ♡');
    } else if (34 > val) {
      play('next');
      l.add(`[${st.step}회] [${lo}..${hi}] mid=${md}, list[${md}]=${val} < 34 → 오른쪽! low=${md + 1}`);
      st.low = md + 1;
    } else {
      play('next');
      l.add(`[${st.step}회] [${lo}..${hi}] mid=${md}, list[${md}]=${val} > 34 → 왼쪽! high=${md - 1}`);
      st.high = md - 1;
    }
    draw();
  }, 'purple');
  btn(r, '↺ 리셋', () => { play('click'); reset(); l.set('목표 key = 34 | 시작 범위: low=0, high=15'); draw(); });
}

// ==================== 3. *p++ family ====================
function c_ptr_ops(root, react) {
  let st;
  const reset = () => { st = { a: [10, 20, 30, 40, 50], p: 0, v: '-', changed: -1 }; };
  reset();
  const c = card(root, '◈ *p++ / (*p)++ / *++p / ++*p 메모리 관찰', '화살표 p가 이동하는지 vs 상자 숫자가 +1 되는지 직접 눌러 확인하세요!');
  const r = row(c), mem = cells(c);
  const INIT = '초기 상태: p = a (a[0] 가리킴), v = 미정 | 버튼을 눌러보세요!';
  const l = log(c, INIT);
  const draw = () => fill(mem, [
    ...st.a.map((v, i) => {
      const isP = i === st.p, isC = i === st.changed;
      const addr = `0x${(0x1000 + i * 4).toString(16).toUpperCase()}`;
      return cell(isP ? `▼ p (a+${i})` : addr, String(v), `a[${i}]`,
        isP ? C.mint : isC ? C.gold : C.border, isP ? C.mintBg : isC ? C.goldBg : C.alt, 86);
    }),
    cell(st.p === 5 ? '▼ p (a+5)' : '0x1014', 'END', '끝 다음(역참조X)',
      st.p === 5 ? C.danger : C.offBorder, st.p === 5 ? C.dangerBg : C.offBg, 94),
    cell('결과 변수', String(st.v), 'int v', C.gold, '#1e1b4b', 86),
  ]);
  const run = (op) => {
    const a = st.a, p = st.p;
    st.changed = -1;
    if (op === 1) {
      if (p >= 5) { play('bad'); react('error', '잠깐!! p가 끝 다음 위치(a+5)에 있어! a+5를 가리키는 것까진 유효하지만 *p 역참조는 UB야. 리셋해 줘!'); return; }
      st.v = a[p]; st.p = p + 1; play('next');
      const endNote = st.p === 5 ? ' (a+5 끝 다음 위치! 가리키기만 유효, 역참조 금지)' : '';
      l.set(`실행: v = *p++;\n① 현재 *p(${st.v})를 v에 대입 → ② 화살표 p가 ${st.p === 5 ? 'a+5(END)' : `a[${st.p}]`}로 이동!${endNote}`);
      react('explain', st.p === 5
        ? `v = *p++! 마지막 값 ${st.v}를 읽고 p가 끝 다음(a+5)으로 이동했어. C 표준에서 a+5까진 유효하지만 여기서 *p 하면 UB야!`
        : `v = *p++! 값 ${st.v}를 먼저 꺼내고, 화살표 p가 다음 칸 a[${st.p}]로 이동했어!`);
    } else if (op === 2) {
      if (p >= 5) { play('bad'); react('error', '잠깐!! p가 끝 다음(a+5)이라 (*p)++ 역참조는 UB야! 리셋해 줘!'); return; }
      st.v = a[p]; a[p]++; st.changed = p; play('good');
      l.set(`실행: v = (*p)++;\n① 현재 *p(${st.v})를 v에 대입 → ② p는 그대로! a[${p}] 값만 ${a[p]}(+1)로 증가!`);
      react('happy', `v = (*p)++! 괄호 덕분에 화살표는 가만히 있고 상자 속 값만 ${a[p]}로 +1 됐어!`);
    } else if (op === 3) {
      if (p >= 4) {
        const reason = p === 4
          ? '++p로 a+5까지 이동할 수 있지만, 그 위치를 역참조하면 UB야!'
          : 'p가 이미 a+5에 있어. ++p로 a+6을 만드는 연산 자체가 UB야!';
        play('bad');
        l.set('실행 중단: v = *++p;\n' + reason);
        react('error', reason + ' 리셋해 줘!');
        return;
      }
      st.p = p + 1; st.v = a[st.p]; play('next');
      l.set(`실행: v = *++p;\n① 화살표 p를 먼저 a[${st.p}]로 이동 → ② 이동한 칸의 값(${st.v})을 v에 대입!`);
      react('default', `v = *++p! 전위 ++p가 먼저 화살표를 a[${st.p}]로 옮긴 뒤 ${st.v}를 읽었어!`);
    } else {
      if (p >= 5) { play('bad'); react('error', '잠깐!! p가 끝 다음(a+5)이라 ++*p 역참조는 UB야! 리셋해 줘!'); return; }
      a[p]++; st.v = a[p]; st.changed = p; play('good');
      l.set(`실행: v = ++*p;\n① 현재 칸 a[${p}] 값을 먼저 ${a[p]}(+1)로 증가 → ② 증가된 값(${a[p]})을 v에 대입! (p 그대로)`);
      react('happy', `v = ++*p! 상자 값을 먼저 ${a[p]}로 올린 뒤 v에 넣었어! 화살표는 그대로지? ♡`);
    }
    draw();
  };
  draw();
  btn(r, 'v = *p++', () => run(1), 'purple');
  btn(r, 'v = (*p)++', () => run(2), 'green');
  btn(r, 'v = *++p', () => run(3), 'sky');
  btn(r, 'v = ++*p', () => run(4), 'pink');
  btn(r, '↺ 리셋', () => { play('click'); reset(); l.set(INIT); draw(); });
}

// ==================== 4. swap & double pointer ====================
function c_swap_dptr(root, react) {
  let a = 100, b = 200, x = 10;
  const c1 = card(root, '◈ swapV(a, b) vs swap(&a, &b)', '값 전달은 복사본만 바꾸고, 포인터(주소) 전달만 main()의 원본을 바꿉니다.');
  const r1 = row(c1), m1 = cells(c1), l1 = log(c1, '원본 a=100, b=200 상태에서 두 호출 방식을 비교해 보세요!');
  const d1 = () => fill(m1, [cell('main() 원본', String(a), 'int a', C.mint, C.alt, 110), cell('main() 원본', String(b), 'int b', C.sky, C.alt, 110)]);
  d1();
  btn(r1, '[X] swapV(a, b) (값 전달)', () => {
    play('bad');
    l1.set(`[color=#fb7185][X] swapV(a, b): 복사본만 바뀜! main() 원본 a=${a}, b=${b} 그대로![/color]`);
    react('error', '앗! 값 전달 swapV(a, b)는 복사본만 바꿔서 main 원본이 하나도 안 바뀌었어!!');
  }, 'red');
  btn(r1, '[O] swap(&a, &b) (포인터)', () => {
    play('good');
    [a, b] = [b, a];
    d1();
    l1.set(`[color=#34d399][O] swap(&a, &b) 성공! *px, *py가 원본 메모리에 직접 접근 → a=${a}, b=${b}![/color]`);
    react('happy', `완벽해!! 주소를 넘겨주니까 원본이 a=${a}, b=${b}로 짠! 바뀌었지? ♡`);
  }, 'green');

  const c2 = card(root, '◈ 이중 포인터 (pp → p → x) 2단 점프', '2차원 동적 배열 int **img도 이 원리로 움직여요!');
  const r2 = row(c2), m2 = cells(c2);
  const d2 = () => fill(m2, [
    cell('0x3000', '0x2000', 'int **pp (&p)', C.purple, C.alt, 110),
    cell('0x2000', '0x1000', 'int *p (&x)', C.sky, C.alt, 110),
    cell('0x1000', String(x), 'int x', C.gold, C.goldBg, 100),
  ]);
  d2();
  btn(r2, '**pp = 99; 실행', () => { play('good'); x = 99; d2(); react('explain', '화살표 2단 점프로 x가 99로 바뀌었어! 이게 이중 포인터 **pp의 핵심이야 ♡'); }, 'purple');
  btn(r2, '*p = 777; 실행', () => { play('good'); x = 777; d2(); react('happy', '*p로 직접 접근해도 같은 x가 777로 변경돼! pp→p→x가 한 몸이거든 ♡'); }, 'green');
}

// ==================== 5. '\0' terminator ====================
function c_str_null(root, react) {
  const c = card(root, "◈ 문자 '#' 제거 & '\\0' 누락 폭발 체험", "원본 \"##HELLO##\"에서 '#'을 빼고 dst에 복사할 때 끝 깃발('\\0') 유무를 비교하세요.");
  const r = row(c), mem = cells(c), l = log(c, "버튼을 눌러 '\\0' 포함 vs 누락 결과를 비교해 보세요!");
  mem.classList.add('tight');
  const run = (withNull, silent) => {
    const list = ['H', 'E', 'L', 'L', 'O'].map((ch, i) => cell(`dst[${i}]`, `'${ch}'`, '복사됨', C.mint, C.mintBg, 66));
    if (withNull) {
      list.push(cell('dst[5]', "'\\0'", '★ 끝 깃발', C.gold, C.goldBg, 74));
      l.set("[color=#34d399][O] dst[5] = '\\0'; 포함!\nprintf(\"%s\", dst) → \"HELLO\" (깔끔하게 종료!)[/color]");
      if (!silent) { play('good'); react('happy', "맞아!! dst[j] = '\\0' 깃발이 세워져 있으니까 \"HELLO\"만 깔끔하게 출력돼 ♡"); }
    } else {
      ['?', '@', '¶', '§'].forEach((g, k) => list.push(cell(`dst[${5 + k}]`, g, '쓰레기!', C.danger, C.dangerBg, 66)));
      l.set("[color=#fb7185][X] dst[5] = '\\0' 누락!!\nprintf(\"%s\", dst)가 끝을 못 찾아 쓰레기 메모리 출력 → \"HELLO?@¶§...\" (UB!)[/color]");
      if (!silent) { play('bad'); react('error', "으악!! dst[j] = '\\0'을 빼먹었더니 쓰레기값이 폭발해 버렸어!! 시험장에서 절대 잊지 마!"); }
    }
    fill(mem, list);
  };
  run(true, true);
  btn(r, "[O] dst[j] = '\\0' 포함 실행", () => run(true, false), 'green');
  btn(r, "[X] '\\0' 깜빡하고 실행!", () => run(false, false), 'red');
}

// ==================== 6. union & blackjack ====================
function c_union_bj(root, react) {
  let bytes = ['00', '00', '00', '00'];
  const c1 = card(root, '◈ union (공용체) 4바이트 공유 덮어쓰기', 'union U { int i; char c; } — 4바이트 int, 리틀엔디언, ASCII 환경에서 u.i = 0으로 시작해요.');
  const r1 = row(c1), m1 = cells(c1), l1 = log(c1, 'u.c = \'A\' 저장 후 u.i = 10000을 저장하면 byte 0이 어떻게 변하는지 확인하세요!');
  const draw = (hi) => fill(m1, bytes.map((v, i) => cell(`byte ${i}`, v, i === 0 ? 'u.c 공유!' : 'u.i',
    hi === 2 ? C.danger : hi === 1 && i === 0 ? C.mint : C.border, C.alt, 86)));
  draw(0);
  btn(r1, "u.c = 'A' (65) 저장", () => {
    play('next');
    bytes = ["41('A')", '??', '??', '??'];
    draw(1);
    l1.set("u.c = 'A' → byte 0에 0x41 기록! byte 1~3의 값은 C 표준에서 정하지 않아요(??).");
    react('default', "두 멤버가 같은 주소에서 시작해. 이번엔 u.i를 저장하면 byte 0이 어떻게 될까?");
  }, 'purple');
  btn(r1, 'u.i = 10000 저장', () => {
    const hadChar = bytes[0] === "41('A')";
    play('next');
    bytes = ['10', '27', '00', '00'];
    draw(2);
    l1.set('u.i = 10000 (0x00002710) → 리틀엔디언 순서로 10 27 00 00 저장!' +
      (hadChar ? "\nbyte 0의 'A'(0x41)가 0x10으로 바뀌었어요." : ''));
    react('explain', hadChar ? "u.i를 저장하면서 u.c의 'A'가 덮어씌워졌어!" : '리틀엔디언에서는 가장 낮은 주소에 하위 바이트인 0x10이 들어가.');
  }, 'red');

  const c2 = card(root, '◈ 블랙잭 2장 점수 계산기', 'J/Q/K=10, A=11 (단 합이 21 초과이고 A가 있으면 -10 보정)');
  const r2 = row(c2), l2 = log(c2, '카드 조합을 눌러 calc_score() 결과를 확인하세요!');
  const bj = (a, b) => {
    play('good');
    const v = (n) => (n > 10 ? 10 : n === 1 ? 11 : n);
    let tot = v(a) + v(b);
    let note = `${v(a)} + ${v(b)} = ${tot}`;
    if (tot > 21 && (a === 1 || b === 1)) { tot -= 10; note += ` (>21 & A 포함 → -10!) → 최종 ${tot}점!`; }
    else note += ` → 최종 ${tot}점!`;
    l2.set(`calc_score(${a}, ${b}): ${note}`);
    react('happy', `블랙잭 공식! 결과는 ${tot}점이야 ♡`);
  };
  btn(r2, 'A(1) + A(1)', () => bj(1, 1), 'green');
  btn(r2, 'A(1) + K(13)', () => bj(1, 13), 'green');
  btn(r2, 'Q(12) + J(11)', () => bj(12, 11), 'green');
  btn(r2, 'A(1) + 9', () => bj(1, 9), 'green');
}

// ==================== 7. feof bug ====================
function c_feof(root, react) {
  const c = card(root, '◈ while(!feof(fp)) 중복 출력 버그 vs 정석', "파일 끝 개행('\\n') 유무에 따라 while(!feof)가 어떻게 망가지는지 비교하세요.");
  const r = row(c), l = log(c, '버튼을 눌러 루프 회차별 추적을 확인하세요!');
  btn(r, '[X] while(!feof) + "10 30\\n"', () => {
    play('bad');
    l.set("[color=#fb7185][X] 파일: \"10 30\\n\" + while(!feof(fp))[/color]\n[1회] feof==0 → fscanf 성공(x=10) → 출력 \"10 \"\n[2회] feof==0 → fscanf 성공(x=30, 뒤 '\\n' 남아 feof==0!) → 출력 \"30 \"\n[3회] feof==0 또 진입!! → fscanf 실패(EOF) → x는 30 유지 → 출력 \"30 \" (중복!!)\n최종 출력: \"10 30 30 \"");
    react('error', "으앗!! 30 뒤에 숨어있는 '\\n' 때문에 루프에 한 번 더 들어가서 30이 두 번 찍혀버렸어!!");
  }, 'red');
  btn(r, '[!] while(!feof) + "10 30"(개행X)', () => {
    play('next');
    l.set("[color=#fbbf24][!] 파일: \"10 30\" (끝 개행 없음) + while(!feof(fp))[/color]\n[1회] x=10 → \"10 \"\n[2회] x=30 읽다가 바로 파일 끝(feof!=0 켜짐) → \"30 \"\n최종 출력: \"10 30 \" (우연히 맞았을 뿐 위험!)");
    react('explain', '끝에 개행이 없으면 우연히 맞지만, 시험 문제 파일 끝에 개행이 있는지 꼭 확인해야 해!');
  });
  btn(r, '[O] 정석 while(fscanf(...)==1)', () => {
    play('good');
    l.set("[color=#34d399][O] 정석: while (fscanf(fp, \"%d\", &x) == 1)[/color]\n[1회] 반환 1 → \"10 \"\n[2회] 반환 1 → \"30 \"\n[3회] 반환 EOF → 즉시 종료!\n최종 출력: \"10 30 \" (개행 유무와 무관하게 100% 정확!)");
    react('happy', '역시 정석이 최고지!! fscanf(...) == 읽을 개수는 개행 유무와 상관없이 100% 정확해 ♡');
  }, 'green');
}

// ==================== 8. fseek cursor ====================
function c_fseek(root, react) {
  const txt = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  let st = { pos: 0, feof: 0, out: '' };
  const c = card(root, '◈ fseek / fgetc / ftell / rewind 커서 이동기', '파일 내용 A~Z (26바이트)! 커서 위치(ftell)와 읽히는 문자를 실시간 체험하세요.');
  const r = row(c), strip = h('div', 'fstrip'), l = log(c);
  c.insertBefore(strip, l.el);
  const draw = () => {
    strip.innerHTML = [...txt, 'EOF'].map((ch, i) => `<span class="${i === st.pos ? 'cur' : ''}"><small>${i}</small>${ch}</span>`).join('');
    l.set(`현재 커서 ftell(fp) = ${st.pos} | feof(fp) = ${st.feof} | 누적 출력: "${st.out}"`);
    strip.querySelector('.cur')?.scrollIntoView({ block: 'nearest', inline: 'center' });
  };
  draw();
  const seek = (pos, msg) => () => { play('next'); st.pos = pos; st.feof = 0; draw(); react('explain', msg); };
  btn(r, 'fseek(fp, 3, SEEK_SET)', seek(3, "SEEK_SET 기준 3바이트 이동 → 인덱스 3('D') 앞을 가리켜!"), 'purple');
  btn(r, 'fseek(fp, -1, SEEK_END)', seek(25, "SEEK_END에서 -1 → 마지막 문자 인덱스 25('Z') 앞이야!"), 'purple');
  btn(r, 'fseek(fp, -2, SEEK_END)', seek(24, "SEEK_END에서 -2 → 인덱스 24('Y') 앞! fgetc 하면 'Y'가 읽혀!"), 'purple');
  btn(r, 'fgetc(fp) 읽기', () => {
    if (st.pos >= txt.length) {
      st.feof = 1; play('bad'); draw();
      react('error', 'EOF에 도달해서 fgetc가 EOF(-1)를 반환하고 feof 플래그가 1이 됐어!');
    } else {
      const ch = txt[st.pos];
      st.out += ch; st.pos++; play('good'); draw();
      react('happy', `문자 '${ch}'를 읽고 커서가 ${st.pos}로 1칸 전진했어! ♡`);
    }
  }, 'green');
  btn(r, 'rewind(fp)', () => { play('click'); st = { pos: 0, feof: 0, out: '' }; draw(); react('default', 'rewind(fp)로 커서를 맨 앞(0)으로 되돌리고 feof 플래그도 0으로 초기화했어!'); });
}

// ==================== 9. linked list insert ====================
function c_linked_list(root, react) {
  const c = card(root, '◈ 연결 리스트 중간 삽입 (정석 vs 무한루프!)', '초기 리스트 10(a) → 20 → NULL 에서 a 뒤에 15(n)를 삽입할 때 포인터 연결 순서의 차이를 확인하세요.');
  const r = row(c), nodes = cells(c), l = log(c);
  nodes.classList.add('chain');
  const draw = (mode, silent) => {
    if (mode === 'init' || mode === 'del') {
      fill(nodes, [cell('head / a', '10', 'link → 20', C.mint, C.alt, 92), cell('node', '20', 'link → NULL', C.border, C.alt, 92)]);
      l.set(mode === 'init' ? '초기: head → [10] → [20] → NULL' : '× 15 노드 삭제(free) 후 복구: head → [10] → [20] → NULL');
    } else if (mode === 'good') {
      fill(nodes, [cell('head / a', '10', 'link → 15', C.mint, C.mintBg, 92), cell('★ 새 노드 n', '15', 'link → 20', C.gold, C.goldBg, 96), cell('node', '20', 'link → NULL', C.mint, C.alt, 92)]);
      l.set('[color=#34d399][O] 정석 순서: ① n->link = a->link; (15→20 먼저!) → ② a->link = n; (10→15)\n결과: head → [10] → [15] → [20] → NULL (완벽!)[/color]');
      if (!silent) { play('good'); react('happy', '완벽해!! 새 노드의 뒤(n->link)부터 먼저 연결해야 기존 20을 잃어버리지 않아! ♡'); }
    } else {
      fill(nodes, [cell('head / a', '10', 'link → 15', C.danger, C.dangerBg, 92), cell('[!] 무한루프!', '15', 'link → 자기자신!', C.danger, C.dangerBg, 116), cell('[X] 메모리 누수', '20', '고아 노드!', '#64748b', C.offBg, 96)]);
      l.set('[color=#fb7185][X] 역순 실행: ① a->link = n; (20 주소 분실!) → ② n->link = a->link; (n->link = n 자기참조!)\n결과: 15 → 15 → 15 무한루프 폭발 + 20 노드 영구 유실![/color]');
      if (!silent) { play('bad'); react('error', '으악!! a->link를 먼저 덮어쓰면 20의 주소를 잃어버리고 n이 자기 자신을 가리켜 무한루프가 터져!!'); }
    }
  };
  draw('init', true);
  btn(r, '[O] 정석: n->link=a->link; a->link=n;', () => draw('good', false), 'green');
  btn(r, '[X] 역순: a->link=n; n->link=a->link;', () => draw('bad', false), 'red');
  btn(r, '× 15 삭제', () => { play('click'); draw('del', false); });
  btn(r, '↺ 초기화', () => { play('click'); draw('init', false); });
}

// ==================== 10. C++ operator call converter ====================
function cpp_operator(root, react) {
  const ops = {
    'a + b': ['+', ['b'], 'Power'], 'a += b': ['+=', ['b'], 'Power&'], 'a + 2': ['+', ['2'], 'Power'],
    '2 + a': ['+', ['a'], 'Power'], '++a': ['++', [], 'Power&'], 'a++': ['++', ['0'], 'Power'],
  };
  const keys = Object.keys(ops);
  const c = card(root, '◈ C++ 연산자 호출 변환기', '멤버 함수 vs 프렌드(비멤버) 함수에 따라 컴파일러가 연산식을 어떻게 호출하는지 확인하세요.');
  const ctrl = row(c);
  let ei = 0, ki = 0;
  select(ctrl, keys, (i) => { ei = i; update(true); });
  select(ctrl, ['멤버 함수', '프렌드 함수'], (i) => { ki = i; update(true); });
  const facts = cells(c), l = log(c);
  function update(speak) {
    const ex = keys[ei], info = ops[ex], member = ki === 0;
    const lhs = ex === '2 + a' ? '2' : 'a';
    const invalid = lhs === '2' && member;
    const args = member ? [...info[1]] : [lhs, ...info[1]];
    const call = (member ? `${lhs}.` : '') + `operator${info[0]}(${args.join(', ')})`;
    let msg = member ? '점 앞의 a가 호출 객체야. 괄호 안의 명시적 인수 개수를 세어 봐.' : '비멤버 프렌드 함수라서 왼쪽 피연산자도 첫 인수로 전달돼.';
    if (invalid) msg = '왼쪽의 int(2)에는 멤버 함수가 없어! 비멤버 friend operator+(int, const Power&)로만 구현할 수 있어.';
    else if (ex === 'a++') msg = '끝의 0은 후위 형식을 구분하는 더미 int야! 증가 전 복사본을 값으로 돌려줘.';
    else if (info[2] === 'Power&') msg += ' 바뀐 *this를 참조(Power&)로 돌려줘서 연쇄 연산이 가능해.';
    fill(facts, [
      cell('명시적 인수', `${args.length}개`, '매개변수 수', C.purple, C.alt, 110),
      cell('반환형', invalid ? '호출 불가!' : info[2], 'return type', invalid ? C.danger : C.mint, C.alt, 120),
    ]);
    l.set(`[b]${ex}[/b]  →  [color=${invalid ? '#fb7185' : '#34d399'}]${call}[/color]\n\n${msg}`);
    if (speak) { play(invalid ? 'bad' : 'next'); react(invalid ? 'error' : 'explain', msg); }
  }
  update(false);
}

// ==================== 11. inheritance access ====================
function cpp_inherit(root, react) {
  const access = ['public', 'protected', 'private'];
  const c = card(root, '◈ 상속 접근지정자 시뮬레이터', 'Base 멤버 접근 수준과 Derived 상속 방식 조합에 따른 내부/외부 접근 가능 여부를 확인하세요.');
  const ctrl = row(c);
  let mi = 0, di = 0;
  select(ctrl, access.map((a) => 'Base 멤버: ' + a), (i) => { mi = i; update(true); });
  select(ctrl, access.map((a) => '상속 방식: ' + a), (i) => { di = i; update(true); });
  const facts = cells(c), l = log(c);
  function update(speak) {
    const inside = mi !== 2;
    const eff = access[Math.max(mi, di)];
    const outside = inside && eff === 'public';
    const msg = inside ? `Derived 내부에서는 ${eff} 수준으로 접근 가능하고, main()에서는 public만 읽을 수 있어.` : 'Base의 private 멤버는 어떤 상속 방식을 써도 Derived에서 이름으로 직접 접근할 수 없어!';
    fill(facts, [
      cell('Derived 내부', inside ? `가능 (${eff})` : '접근 불가', '파생 클래스', inside ? C.mint : C.danger, C.alt, 145),
      cell('main() 외부', outside ? '접근 가능' : '접근 불가', 'Derived d; d.x', outside ? C.mint : C.danger, C.alt, 145),
    ]);
    l.set(`class Base { ${access[mi]}: int x; };\nclass Derived : ${access[di]} Base {};\n\n${msg}`);
    if (speak) { play(inside ? 'next' : 'bad'); react(inside ? 'explain' : 'error', msg); }
  }
  update(false);
}

// ==================== 12. virtual dynamic binding ====================
function cpp_virtual(root, react) {
  const c = card(root, '◈ virtual 동적 바인딩 시뮬레이터', '업캐스팅 포인터 Base* pBase = &derived; 에서 pBase->f()가 어느 함수를 부르는지 확인하세요!');
  const ctrl = row(c);
  let vi = 0;
  select(ctrl, ['virtual ON', 'virtual OFF'], (i) => { vi = i; draw(false, true); });
  btn(ctrl, '▶ pBase->f() 호출!', () => draw(true, true), 'purple');
  const flow = cells(c), l = log(c);
  function draw(called, speak) {
    const dyn = vi === 0;
    const dest = dyn ? 'Derived::f()' : 'Base::f()';
    const msg = called
      ? (dyn ? 'virtual이 있으므로 실행 시점(동적 바인딩)에 실제 객체 Derived::f()를 호출해!' : 'virtual이 없어서 컴파일 시점(정적 바인딩)에 포인터 타입 Base::f()로 고정돼!')
      : 'pBase->f() 호출 버튼을 눌러 바인딩 흐름을 확인해 봐!';
    fill(flow, [
      cell('1단계', 'pBase->f()', '포인터 Base*', C.purple, C.alt, 120),
      cell('2단계', dyn ? '실제 객체 확인' : '포인터 타입 확인', dyn ? '런타임' : '컴파일타임', C.sky, C.alt, 138),
      cell('3단계 결과', called ? dest : '대기 중', '호출 함수', called && dyn ? C.mint : called ? C.gold : C.border, called && dyn ? C.mintBg : C.alt, 130),
    ]);
    l.set(`struct Base { ${dyn ? 'virtual ' : ''}void f(); };\nstruct Derived : Base { void f()${dyn ? ' override' : ''}; };\nDerived d; Base* pBase = &d; pBase->f();\n\n${msg}`);
    if (speak) { play(called && dyn ? 'good' : 'next'); react(called && dyn ? 'happy' : 'explain', msg); }
  }
  draw(false, false);
}

// ==================== 13. vector + sort + for_each ====================
function cpp_vector(root, react, cleanup) {
  const INIT = [17, 10, 13, 18, 15, 11];
  let vals = [...INIT], cursor = -1, timer = 0;
  const c = card(root, '◈ vector + sort + for_each 시각화', '정수를 추가하거나 오름/내림차순 정렬 후 for_each 람다 순회를 눈으로 확인하세요.');
  const ctrl = row(c);
  const inp = h('input', 'sinput');
  inp.value = '12'; inp.placeholder = '정수 입력'; inp.setAttribute('inputmode', 'text'); inp.setAttribute('enterkeyhint', 'done');
  ctrl.appendChild(inp);
  const boxes = cells(c), l = log(c);
  boxes.classList.add('tight');
  const stop = () => { clearTimeout(timer); timer = 0; };
  cleanup.push(stop);
  const draw = (code, msg, speak) => {
    fill(boxes, vals.map((v, i) => cell(`[${i}]`, String(v), i === cursor ? '방문!' : 'int', i === cursor ? C.mint : C.border, i === cursor ? C.mintBg : C.alt, 68)));
    const printed = cursor >= 0 ? '\n출력: ' + vals.slice(0, cursor + 1).join(' ') : '';
    l.set(`${code}\nsize() = ${vals.length}${printed}\n${msg}`);
    if (speak) react('explain', msg);
  };
  const push = () => {
    stop(); cursor = -1;
    const s = inp.value.trim();
    if (!/^-?\d+$/.test(s)) { play('bad'); react('error', '정수만 입력해 줘! 예: 12, -5, 42'); return; }
    const n = parseInt(s, 10);
    vals.push(n); play('good');
    draw(`v.push_back(${n});`, `${n}을 벡터 맨 뒤에 추가했어!`, true);
  };
  inp.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.isComposing && e.keyCode !== 229) { e.preventDefault(); inp.blur(); push(); }
  });
  btn(ctrl, 'push_back', push, 'purple');
  btn(ctrl, 'sort 오름차순', () => { stop(); cursor = -1; vals.sort((a, b) => a - b); play('next'); draw('sort(v.begin(), v.end());', '기본 sort는 작은 원소를 앞에 놓는 오름차순이야!', true); }, 'green');
  btn(ctrl, 'sort 내림차순', () => { stop(); cursor = -1; vals.sort((a, b) => b - a); play('next'); draw('sort(v.begin(), v.end(), greater<int>());', 'greater<int>()를 넣으면 큰 원소가 앞에 오는 내림차순!', true); }, 'sky');
  btn(ctrl, 'for_each 출력', () => {
    stop(); cursor = -1;
    const step = () => {
      cursor++;
      if (cursor >= vals.length) return;
      play('click');
      const last = cursor === vals.length - 1;
      draw("for_each(v.begin(), v.end(), [](int x){ cout << x << ' '; });", last ? '마지막 원소까지 모두 출력했어! ♡' : '람다로 앞에서부터 하나씩 방문 중...', last);
      if (!last) timer = setTimeout(step, 280);
    };
    step();
  }, 'pink');
  btn(ctrl, '↺ 리셋', () => { stop(); play('click'); vals = [...INIT]; cursor = -1; draw('vector<int> v{17, 10, 13, 18, 15, 11};', '초기 벡터로 되돌렸어!', false); });
  draw('vector<int> v{17, 10, 13, 18, 15, 11};', '값을 추가하거나 정렬한 뒤 for_each 출력을 눌러봐!', false);
}

// ==================== 14/15. step tracers ====================
function stepTracer(root, react, title, sub, cases, labels, opts) {
  const keys = Object.keys(cases);
  let ki = 0, step = 0;
  const c = card(root, title, sub);
  const ctrl = row(c);
  select(ctrl, labels, (i) => { ki = i; step = 0; draw(true); });
  const prev = btn(ctrl, '◀ 이전', () => { step--; draw(true); });
  const next = btn(ctrl, '▶ 다음 단계', () => { step++; draw(true); }, 'purple');
  btn(ctrl, '↺ 처음부터', () => { step = 0; draw(true); });
  const flow = cells(c), l = log(c);
  function draw(speak) {
    const steps = cases[keys[ki]];
    step = Math.max(0, Math.min(step, steps.length - 1));
    prev.disabled = step === 0;
    next.disabled = step === steps.length - 1;
    fill(flow, steps.map((s, i) => opts.cell(s, i, step)));
    l.set(opts.log(steps, step));
    if (speak) opts.speak(steps, step);
  }
  draw(false);
}

function cpp_stream(root, react) {
  const io = {
    'cout << obj': [['Point obj{3, 4};', '객체 안의 좌표는 3과 4야.'], ['cout << obj;', '사용자가 정의한 operator<<(ostream&, const Point&)를 호출해.'], ['out << p.x << "," << p.y;', '문자 3,4가 출력 스트림 버퍼로 들어가.'], ['cout.flush();', '버퍼를 비워 화면에 3,4를 표시해.']],
    'cin >> obj': [['입력: 3 4', '키보드 입력이 입력 버퍼에 들어 있어.'], ['cin >> obj;', 'operator>>(istream&, Point&)에 obj의 참조를 전달해.'], ['in >> p.x >> p.y;', '입력 스트림이 두 정수를 차례로 읽어.'], ['obj.x == 3 && obj.y == 4', '참조로 받았으므로 원래 객체의 값이 바뀌었어!']],
    'ifstream get()': [['파일 내용: A B', '파일에는 A, 공백, B가 들어 있어.'], ['ifstream fin("input.txt");', '파일을 입력 스트림에 연결해.'], ['char ch; fin.get(ch);', "첫 문자 'A'를 ch에 저장해."], ['fin.get(ch);', "get()은 공백도 건너뛰지 않아! 이번 ch는 공백(' ')이야."], ['fin.get(ch);', "'B'를 읽었어. 다음 읽기 시도는 파일 끝(EOF)에서 실패해."]],
    'getline + vector': [['파일: red fox\\nblue', '첫 줄에는 단어 사이에 공백이 있어.'], ['ifstream fin("input.txt");', '파일을 열고 빈 vector<string>을 준비해.'], ['getline(fin, line);', '줄바꿈 전까지 통째로 읽어 line에 "red fox"가 들어가.'], ['v.push_back(line);', '첫 줄 전체를 v[0]에 저장해.'], ['if (getline(fin, line)) v.push_back(line);', '두 번째 줄 "blue"가 v[1]에 들어가!']],
  };
  stepTracer(root, react, '◈ 스트림·파일 I/O 단계별 트레이서', '연산자 <<, >>와 get(), getline()이 버퍼를 어떻게 처리하는지 단계별로 추적하세요.', io, Object.keys(io), {
    cell: (s, i, st) => cell(`${i + 1}단계`, s[0], i === st ? '진행 중' : i < st ? '완료' : '대기', i === st ? C.mint : i < st ? C.purple : C.border, i === st ? C.mintBg : C.alt, 130),
    log: (steps, st) => `[b][${st + 1} / ${steps.length}][/b]  [color=#34d399]${steps[st][0]}[/color]\n${steps[st][1]}`,
    speak: (steps, st) => { const last = st === steps.length - 1; play(last ? 'good' : 'next'); react(last ? 'happy' : 'explain', steps[st][1]); },
  });
}

function cpp_exception(root, react) {
  const cases = {
    5: [['try { check(5); }', 'try 블록 안에서 check(5)를 호출해.'], ['return 10 / 5;', '입력이 양수라 예외 없이 정상적으로 2를 반환해!'], ['정상 종료', 'throw가 없으므로 모든 catch 블록을 건너뛰고 계속 실행해.']],
    0: [['try { check(0); }', 'try 안에서 0을 넘겨 check(0)을 호출해.'], ['throw 0;', '0으로 나누기 전에 int 예외를 던져! 남은 문장은 즉시 건너뛰어.'], ['catch (int code)', '던진 타입(int)과 정확히 일치하는 catch(int) 블록이 받아 처리해!'], ['처리 후 계속', 'catch를 빠져나와 try-catch 다음 문장으로 정상 복귀해.']],
    m3: [['try { check(-3); }', '음수 -3을 넘겨 check(-3)을 호출해.'], ['throw -3;', '음수 예외도 int 타입으로 던져!'], ['catch (int code)', 'int 처리기로 이동! 받은 예외 값은 -3이야.'], ['처리 후 계속', '예외 처리 후 다음 문장으로 계속 진행해.']],
    abc: [['try { check("abc"); }', '문자열 리터럴 입력을 검사해.'], ['throw "abc";', '문자열 리터럴을 던져! 타입은 const char*야.'], ['catch (const char* s)', 'const char* 처리기가 정확히 매칭되어 받아 처리해!'], ['처리 후 계속', '예외 처리 완료 후 정상 흐름으로 복귀해.']],
    nul: [['try { check(NULL); }', 'NULL 포인터 예외 케이스를 검사해.'], ['throw static_cast<void*>(NULL);', 'NULL을 void*로 변환해서 포인터 예외를 던져!'], ['catch (void* ptr)', 'void* 포인터 처리기가 받아 안전하게 처리해!'], ['처리 후 계속', '예외 처리 완료 후 프로그램이 크래시 없이 계속돼!']],
  };
  // keep the Godot order: 5, 0, -3, "abc", NULL
  const ordered = { a: cases[5], b: cases[0], c: cases.m3, d: cases.abc, e: cases.nul };
  const isThrow = (s) => s[0].startsWith('throw');
  stepTracer(root, react, '◈ try → throw → catch 예외 전파 트레이서', '던진 예외의 자료형에 따라 정확히 어떤 catch 블록으로 점프하는지 단계별로 추적하세요!', ordered,
    ['5', '0', '-3', '"abc"', 'NULL'].map((k) => '입력값: ' + k), {
      cell: (s, i, st) => {
        const cur = i === st, t = isThrow(s);
        return cell(`${i + 1}단계`, s[0], cur ? '실행 중' : '', cur && t ? C.danger : cur ? C.mint : C.border, cur && t ? C.dangerBg : cur ? C.mintBg : C.alt, 140);
      },
      log: (steps, st) => `[b][${st + 1} / ${steps.length}][/b]  ${steps[st][0]}\n${steps[st][1]}`,
      speak: (steps, st) => {
        if (isThrow(steps[st])) { play('bad'); react('error', steps[st][1]); }
        else if (st === steps.length - 1) { play('good'); react('happy', steps[st][1]); }
        else { play('next'); react('explain', steps[st][1]); }
      },
    });
}

// ==================== data-driven code tracer ====================
function trace(root, react, spec) {
  const c = card(root, '◈ ' + (spec.title || '코드 추적'), spec.desc || '다음 ▶을 눌러 한 줄씩 실행해 봐요. 변수 값과 출력이 어떻게 바뀌는지 따라가 보세요.');
  let scenarios = spec.scenarios || [];
  if (!scenarios.length) scenarios = [{ label: '', steps: spec.steps || [] }];
  const lines = String(spec.code || '').split('\n');
  let sc = 0, i = 0;
  let scRow = null;
  if (scenarios.length > 1) scRow = row(c);
  const code = h('pre', 'code tracecode');
  c.appendChild(code);
  c.appendChild(h('div', 'caps simcap', 'VARIABLES'));
  const vars = cells(c);
  c.appendChild(h('div', 'caps simcap', 'OUTPUT'));
  const out = h('div', 'simlog out');
  c.appendChild(out);
  const note = h('p', 'tracenote');
  c.appendChild(note);
  const nav = row(c);
  nav.classList.add('tracenav');
  const render = (speak = true) => {
    const steps = scenarios[sc].steps || [];
    back.disabled = reset.disabled = i === 0;
    next.disabled = i >= steps.length - 1;
    if (!steps.length) {
      code.textContent = spec.code || '';
      vars.replaceChildren();
      out.textContent = stepLbl.textContent = '';
      note.textContent = '실행 단계가 없어요.';
      return;
    }
    i = Math.max(0, Math.min(i, steps.length - 1));
    const s = steps[i];
    const cur = +s.line || 0;
    code.innerHTML = lines.map((ln, li) => {
      const num = String(li + 1).padStart(2, ' ');
      return li + 1 === cur
        ? `<span class="tl cur"><span class="ln">${num} ▶</span> ${esc(ln)}</span>`
        : `<span class="tl"><span class="ln">${num}  </span> ${codeLine(ln)}</span>`;
    }).join('');
    const v = s.vars || {}, prev = i > 0 ? steps[i - 1].vars || {} : {};
    fill(vars, Object.keys(v).map((k) => {
      const ch = i > 0 && (!(k in prev) || String(prev[k]) !== String(v[k]));
      return cell(k, String(v[k]), ch ? '변경!' : '', ch ? C.soft : C.border, C.alt, 72);
    }));
    const o = steps.slice(0, i + 1).map((x) => x.out || '').join('');
    out.textContent = o || '(아직 출력 없음)';
    out.classList.toggle('empty', !o);
    note.textContent = personalize(s.note || '');
    stepLbl.textContent = `STEP ${i + 1} / ${steps.length}`;
    if (speak || steps.length === 1) {
      if (next.disabled) react('proud', spec.done || '끝까지 추적 완료! 이 흐름 그대로 시험지에 손으로 따라가면 돼 ♡');
      else react('explain', note.textContent || '다음 줄에서 어떤 값이 바뀔까?');
    }
    // Keep the current line in view inside the code box only.
    const curEl = code.querySelector('.cur');
    if (curEl) {
      const top = curEl.offsetTop, bot = top + curEl.offsetHeight;
      if (top < code.scrollTop + 8) code.scrollTop = top - 8;
      else if (bot > code.scrollTop + code.clientHeight - 8) code.scrollTop = bot - code.clientHeight + 8;
    }
  };
  const reset = btn(nav, '처음으로', () => { i = 0; render(); });
  const back = btn(nav, '◀ 이전', () => { i--; render(); });
  const next = btn(nav, '다음 ▶', () => { i++; play('click'); render(); }, 'purple');
  const stepLbl = h('span', 'steplbl');
  nav.appendChild(stepLbl);
  if (scRow) scenarios.forEach((s, si) => btn(scRow, s.label || `실행 ${si + 1}`, () => {
    sc = si; i = 0; play('click');
    scRow.querySelectorAll('.sbtn').forEach((b, bi) => b.classList.toggle('on', bi === si));
    render();
  }));
  scRow?.firstChild?.classList.add('on');
  render(false);
}

const BUILDERS = { c_static, c_bsearch, c_ptr_ops, c_swap_dptr, c_str_null, c_union_bj, c_feof, c_fseek, c_linked_list, cpp_operator, cpp_inherit, cpp_virtual, cpp_vector, cpp_stream, cpp_exception };

/** Builds the simulator into root. Returns a cleanup function. */
export function buildSim(root, spec, react) {
  const cleanup = [];
  root.innerHTML = '';
  if (spec.kind === 'trace') trace(root, react, spec);
  else if (BUILDERS[spec.id]) BUILDERS[spec.id](root, react, cleanup);
  else root.appendChild(h('p', 'muted', '준비된 시뮬레이터가 없습니다: ' + esc(spec.id)));
  return () => cleanup.forEach((f) => f());
}
