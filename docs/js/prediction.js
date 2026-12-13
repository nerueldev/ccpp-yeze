// Practice stays in the current detail pane. No code execution or save writes.
import { play } from './sound.js?v=652a12d789';
import { face } from './data.js?v=652a12d789';

function tidy(value) {
  return value.trim().replace(/\s+/g, ' ');
}

export function mountPrediction(host, sample) {
  const cases = sample.input_cases;
  const lines = cases ? cases.map(c => c.output) : sample.expected_output.split(/\r?\n/).filter(line => line.trim());
  // 11-12 describes the BEL sound in a final parenthetical caption.
  if (sample.id === '11-12') lines.pop();
  if (!lines.length) return;
  const solved = new Set();
  let index = 0;
  host.innerHTML = `<div class="predict-head">
      <img alt="" src="${face('thinking')}"><div><b>출력 한 줄 맞히기</b>
      <small>연습용 · 공백 개수는 무시해요</small></div><span></span>
    </div>
    <div class="predict-case" hidden><small>표준 입력</small><code></code><span></span></div>
    <form><label></label>
      <div class="predict-entry"><input type="text" autocomplete="off" autocapitalize="off" autocorrect="off"
        spellcheck="false" aria-label="예상 출력" placeholder="이 줄에 무엇이 출력될까?">
      <button class="btn primary small">확인</button></div>
    </form>
    <p role="status"></p>
    <div class="predict-tools"><button data-reveal>답 보기</button>
      <button data-output-next>다음 줄 ›</button></div>`;
  const field = host.querySelector('input');
  const feedback = host.querySelector('[role=status]');
  const reveal = host.querySelector('[data-reveal]');
  const next = host.querySelector('[data-output-next]');
  const portrait = host.querySelector('img');
  const counter = host.querySelector('.predict-head span');
  const submit = host.querySelector('form button');
  function show() {
    if (cases) {
      const panel = host.querySelector('.predict-case');
      panel.hidden = false;
      panel.querySelector('code').textContent = cases[index].stdin;
      panel.querySelector('span').textContent = cases[index].hint;
    }
    host.querySelector('label').textContent = cases ?
      `입력 ${index+1} / ${lines.length} · 입력 안내를 뺀 첫 결과 한 줄` : `${index+1}번째 출력 · 전체 ${lines.length}줄`;
    field.value = '';
    feedback.textContent = '';
    field.readOnly = false;
    submit.disabled = false;
    reveal.disabled = false;
    reveal.textContent = '답 보기';
    portrait.src = face('thinking');
    counter.textContent = `${solved.size} / ${lines.length} 성공`;
    next.textContent = index + 1 < lines.length ? (cases ? '다음 입력 ›' : '다음 줄 ›') : '처음부터 ↻';
  }
  next.onclick = () => {
    index = (index+1) % lines.length;
    if (!index) solved.clear();
    show();
    field.focus();
  };
  reveal.onclick = () => {
    if (field.readOnly) {
      show();
      field.focus();
      return;
    }
    feedback.textContent = `출력  ›  ${lines[index]}`;
    field.readOnly = true;
    submit.disabled = true;
    reveal.textContent = '다시 풀기';
  };
  field.addEventListener('keydown', event => {
    if (event.key === 'Enter' && (event.isComposing || event.keyCode === 229)) event.preventDefault();
  });
  host.querySelector('form').onsubmit = event => {
    event.preventDefault();
    if (submit.disabled) return;
    const guess = tidy(field.value);
    const target = tidy(lines[index]);
    if (!guess) {
      feedback.textContent = '예상한 출력값을 먼저 적어 줘.';
      field.focus();
      return;
    }
    if (target === guess) {
      solved.add(index);
      portrait.src = face('triumph');
      counter.textContent = `${solved.size} / ${lines.length} 성공`;
      feedback.textContent = solved.size === lines.length ? '전부 맞혔어! 이제 줄별 해설과 비교해 보자.' : '정답이야! 다음 출력도 따라가 볼까?';
      field.readOnly = true;
      reveal.disabled = submit.disabled = true;
      play('good');
      next.focus({preventScroll:true});
      return;
    }
    let offset = 0;
    while (target[offset] === guess[offset]) offset++;
    portrait.src = face('determined');
    const hint = offset === guess.length ? '뒤에 더 출력되는 문자가 있어.' :
      offset === target.length ? '여기까지 맞았어. 뒤에 붙인 문자를 확인해 봐.' :
      `${offset+1}번째 문자부터 달라. 대소문자와 기호도 확인해 봐.`;
    feedback.textContent = hint;
    field.focus({preventScroll:true});
  };
  show();
}
