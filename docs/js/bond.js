import { state, setFlag, markExprSeen } from './state.js?v=b74dfaf229';
import { drawPortrait, speak } from './portrait.js?v=b74dfaf229';
import { face } from './data.js?v=b74dfaf229';
import { personalize } from './text.js?v=b74dfaf229';
import { play } from './sound.js?v=b74dfaf229';

// Unlocks depend only on affection, so older saves get their scenes immediately.
export const memories = [
  { at: 0, stage: '첫 만남', title: '빈자리', lines: [
    ['shy', '저기, {name}… 여기 누구 앉아? 아, 가방은 내 거야. 내가 놔뒀어.'],
    ['bashful', '먼저 와서 옆자리를 맡아 놓고는, 네가 오니까 뭐라고 해야 할지 모르겠더라.'],
    ['soft_smile', '그냥 솔직하게 말할게. 나랑 같이 공부할래? 내 노트 절반은 아직 비어 있거든.'],
  ] },
  { at: 35, stage: '공부 파트너', title: '노트의 오른쪽', lines: [
    ['thinking', '이상하다. 노트를 반으로 나눠 쓰기로 했는데 내 쪽이 자꾸 좁아져.'],
    ['tease', '여기, 네가 그린 화살표가 내 필기까지 넘어왔잖아. 이 조그만 고양이도 네 거지?'],
    ['wink', '지우지 마! 옆에 한 마리 더 그려 놨어. 다음 장에서도 만나게 하자.'],
  ] },
  { at: 55, stage: '가까운 친구', title: '자판기 앞에서', lines: [
    ['surprised', '어? 나도 네 거 뽑아 왔는데. 이제 우리 앞에 코코아가 네 잔이네.'],
    ['laugh', '어쩐지 아까부터 서로 쉬었다 오라고 하더라! 너도 몰래 사 오려고 그랬구나.'],
    ['soft_smile', '그럼 오늘은 두 잔 마실 만큼만 더 같이 있자. 공부 얘기는 잠깐 접어 두고.'],
  ] },
  { at: 75, stage: '신경 쓰이는 사이', title: '전송 직전', lines: [
    ['pout', '어젯밤에 네가 보낸 질문 있잖아. 답은 삼 분 만에 다 썼어.'],
    ['shy', '근데 보내는 데 삼십 분이 걸렸어. 마지막에 하트를 붙일까 말까 하다가… 결국 지웠거든.'],
    ['bashful', '…다음엔 그냥 보낼게. 그러니까 혹시 받아도 오타라고 생각하지 마. ♡'],
  ] },
  { at: 100, stage: '특별한 사이', title: '두 사람의 자리', lines: [
    ['soft_smile', '오늘도 그 자리네. 처음엔 내가 네 옆에 앉으려고 가방까지 동원했는데.'],
    ['lovestruck', '이제는 문만 열어도 네가 먼저 가방을 치워 주잖아. 그 순간이 하루 중에 제일 좋아.'],
    ['shy', '{name}, 나 너 좋아해. …오늘은 이 말, 노트에 적어도 돼. 내가 옆에 하트 그려 줄게. ♡'],
  ] },
];

export const unlocked = () => memories.filter(m => state.affection >= m.at);
export const unread = () => unlocked().filter(m => !state.bond_read.includes(String(m.at))).length;

export function openBond(root, refresh) {
  const dialog = document.createElement('dialog');
  dialog.className = 'bond';
  dialog.setAttribute('aria-label', '예제쨩과의 이야기');
  root.appendChild(dialog);
  const available = unlocked();
  const level = available.length;
  const next = memories[level];
  let active = null, line = 0;
  function list() {
    active = null;
    dialog.innerHTML = `
      <div class="bond-head"><span class="caps">SIDE STORIES</span><button class="tbtn" data-close>닫기 ✕</button></div>
      <h2>${available[level - 1].stage} <span>♡ ${state.affection}</span></h2>
      <progress max="100" value="${state.affection}" aria-label="호감도"></progress>
      <p>${next ? `다음 이야기가 열리기까지 호감도 ${next.at - state.affection}이 더 필요해요.` : '다섯 편의 이야기가 모두 열렸어요.'}</p>
      <div class="bond-list">${memories.map((m, i) => `
        <button data-memory="${i}" ${i >= level ? 'disabled' : ''}>
          <small>0${i + 1}</small><b>${m.title}</b>
          <span>${i >= level ? '♡ ' + m.at : state.bond_read.includes(String(m.at)) ? '다시 보기' : 'NEW'} ›</span>
        </button>`).join('')}</div>
      <p>퀴즈 첫 정답과 단원 클리어로 호감도를 쌓아요. 이야기는 몇 번이든 다시 읽을 수 있어요.</p>`;
  }
  function show() {
    const [expr, text] = active.lines[line];
    markExprSeen(expr);
    dialog.innerHTML = `
      <div class="bond-head"><span>${active.title} · ${line + 1} / 3</span><button class="tbtn" data-list>목록</button></div>
      <div class="bond-scene"><span class="bond-face"><img src="${face(expr)}" alt=""></span><div><b>C++ 예제쨩</b><p class="bond-line"></p></div></div>
      <button class="btn primary" data-more>${line === 2 ? '이야기 목록' : '다음 대사 ▸'}</button>`;
    const frame = dialog.querySelector('.bond-face');
    drawPortrait(frame, expr);
    speak(frame, 3);
    dialog.querySelector('.bond-line').textContent = personalize(text);
    dialog.querySelector('[data-more]').focus({ preventScroll: true });
    if (line === 2 && !state.bond_read.includes(String(active.at))) {
      setFlag('bond_read', [...state.bond_read, String(active.at)]);
      refresh();
    }
  }
  dialog.onclick = e => {
    const b = e.target.closest('button');
    if (!b) return;
    play('next');
    if (b.hasAttribute('data-close')) dialog.close();
    else if (b.hasAttribute('data-memory')) {
      active = available[+b.dataset.memory];
      line = 0;
      show();
    } else if (b.hasAttribute('data-more') && line < 2) {
      line++;
      show();
    } else {
      const i = memories.indexOf(active);
      list();
      dialog.querySelector('[data-memory="' + i + '"]')?.focus();
    }
  };
  dialog.onclose = () => dialog.remove();
  list();
  dialog.showModal();
}
