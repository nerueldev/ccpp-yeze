import { state, setFlag, markExprSeen } from './state.js?v=652a12d789';
import { face } from './data.js?v=652a12d789';
import { personalize } from './text.js?v=652a12d789';
import { play } from './sound.js?v=652a12d789';

// Unlocks depend only on affection, so older saves get their scenes immediately.
export const memories = [
  { at: 0, stage: '첫 만남', title: '빈자리', lines: [
    ['shy', '저기, {name}… 자리 찾고 있어? 잠깐만, 내 가방 치울게.'],
    ['bashful', '사실 십 분 전부터 맡아 뒀어. 네가 오면 멋있게 손 흔들려고 했는데… 가방 끈이 의자에 걸려서 그만.'],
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
    ['shy', '{name}, 나 너 좋아해. …잠깐, 연필 말고 볼펜 줘 봐. 노트에도 써 줄래. 지워지면 아까우니까.'],
  ] },
];

export const unlocked = () => memories.filter(m => state.affection >= m.at);
export const unread = () => unlocked().filter(m => !state.bond_read.includes(String(m.at))).length;

// Each reply carries an immediate reaction and a shorter callback for the hub.
const replies = {
  0: [
    ['내가 오른쪽에 앉을게.', 'soft_smile', '그러면 노트도 반씩 나눠 쓰자. 가운데 선은… 굳이 안 그어도 되겠지?', '네 자리 비워 뒀어. 내 오른쪽, 기억하지?'],
    ['가방한테 먼저 양해를 구해야겠네.', 'laugh', '잠깐만. …가방이 그러는데, 오늘부터 자기는 바닥에 앉겠대!', '내 가방이 또 네 자리 맡아 줬어. 얘도 널 꽤 좋아하나 봐.'],
  ],
  35: [
    ['두 고양이 이름은 뭘로 할까?', 'thinking', '하나는 포인터, 하나는 참조. 늘 붙어 다니는데 부르면 둘 다 돌아볼 것 같아.', '포인터랑 참조가 오늘은 노트 맨 뒤에서 자고 있어. 살살 넘겨 줘.'],
    ['다음 장에선 둘이 뭘 하고 있을까?', 'mischief', '한 마리가 키보드를 밟고 있어. 있잖아, 어제 코드에 찍힌 세미콜론 세 개… 범인 찾았다.', '고양이가 키보드에 올라왔어. 오늘도 세미콜론은 충분하겠네.'],
  ],
  55: [
    ['한 잔은 창가에서 마시자.', 'relieved', '응. 햇빛 드는 쪽으로 의자 두 개만 옮기자. 저기 운동장에 고양이도 나왔어.', '오늘도 창가에 햇빛 들어왔어. 코코아는 이번엔 내가 살게.'],
    ['한 잔이 식을 때까지 비밀 하나씩.', 'shy', '그럼 나부터. 사실 나, 코코아보다 네가 컵을 두 손으로 감싸 쥐는 모습이 더 좋아.', '비밀 하나 더 생겼는데… 코코아 마시러 갈 때 말해 줄게.'],
  ],
  75: [
    ['어쩐지 문장 끝이 한 칸 비었더라.', 'surprised', '그걸 어떻게 알았어? …그럼 오늘은 그 빈칸에 꼭 채워서 보낼게. 휴대폰 확인해 봐.', '오늘 보낸 메시지는 마지막 한 칸까지 읽어 줘. ♡'],
    ['먼저 보내기엔 나도 좀 떨려. ♡', 'bashful', '방금 그거, 지우면 안 돼. 나 지금 화면 캡처하는 법이 생각이 안 나서 그래.', '네가 먼저 보내 준 하트, 아직도 대화창 맨 위에 고정해 뒀어.'],
  ],
  100: [
    ['나도 좋아해. 내 글씨로 적을래.', 'lovestruck', '자, 펜. …잠깐만, 다음 장에 써 줘. 이 페이지는 내가 너무 세게 끌어안아서 구겨졌어.', '가끔 노트를 아무 데나 펼치는 척해. 사실 네 글씨 보려고.'],
    ['오늘은 노트 덮고 조금 걸을까?', 'soft_smile', '응. 손은 이쪽이 비어 있어. …멀리 돌아가도 괜찮지? 오늘은 서두르고 싶지 않아.', '공부 끝나면 그 길로 또 걸어가자. 이번엔 내가 먼저 손 잡을게.'],
  ],
};

export function rememberedLines() {
  return unlocked().flatMap(m => {
    const chosen = replies[m.at][state.bond_choices?.[m.at]];
    return chosen ? [{ expr:chosen[1], text:chosen[3] }] : [];
  }).reverse();
}

export function openBond(root, refresh) {
  root.querySelector('dialog.bond')?.remove();
  const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  const dialog = document.createElement('dialog');
  dialog.className = 'bond';
  // Both views render their heading with this id (list: stage title, scene: memory title).
  dialog.setAttribute('aria-labelledby', 'bond-title');
  root.appendChild(dialog);
  const available = unlocked();
  const level = available.length;
  const next = memories[level];
  let active = null, line = 0, choice = null;
  function list() {
    active = null;
    dialog.innerHTML = `
      <div class="bond-head"><span class="caps">SIDE STORIES</span><button class="tbtn" data-close>닫기 ✕</button></div>
      <h2 id="bond-title"><span class="sr-only">예제쨩과의 이야기 · </span>${available[level - 1].stage} <span>♡ ${state.affection}</span></h2>
      <progress max="100" value="${state.affection}" aria-label="호감도"></progress>
      <p>${next ? `다음 이야기가 열리기까지 호감도 ${next.at - state.affection}이 더 필요해요.` : '다섯 편의 이야기가 모두 열렸어요.'}</p>
      <div class="bond-list">${memories.map((m, i) => `
        <button data-memory="${i}" ${i >= level ? 'disabled' : ''}>
          <small>0${i + 1}</small><b>${m.title}</b>
          <span>${i >= level ? '♡ ' + m.at : state.bond_read.includes(String(m.at)) ? '다시 보기' : 'NEW'} ›</span>
        </button>`).join('')}</div>
      <p>퀴즈 첫 정답과 단원 클리어로 호감도를 쌓아요. 마지막에 고른 답은 허브에서 예제쨩을 누르면 떠올려요.</p>`;
  }
  function show() {
    const options = replies[active.at];
    const [expr, text] = line === 3 ? options[choice].slice(1) : active.lines[line];
    const prior = state.bond_choices?.[active.at];
    markExprSeen(expr);
    dialog.innerHTML = `
      <div class="bond-head"><span id="bond-title">${active.title} · ${line + 1} / 4</span><button class="tbtn" data-list>목록</button></div>
      <div class="bond-scene"><span class="bond-face"><img src="${face(expr)}" alt=""></span><div><b>C++ 예제쨩</b><p class="bond-line"></p></div></div>
      ${line === 2 ? `<div class="bond-options">${options.map(([label], i) =>
          `<button data-choice="${i}">${prior === i ? '<small>지난 선택</small>' : ''}${label}</button>`).join('')}</div>` :
          `<button class="btn primary" data-more>${line === 3 ? '이야기 목록' : '다음 대사 ▸'}</button>`}`;
    dialog.querySelector('.bond-line').textContent = personalize(text);
    dialog.querySelector('[data-more], [data-choice]').focus({ preventScroll: true });
    if (line === 3) {
      if (!state.bond_read.includes(String(active.at))) setFlag('bond_read', [...state.bond_read, String(active.at)]);
      setFlag('bond_choices', { ...state.bond_choices, [active.at]:choice });
      refresh();
    }
  }
  const outsideDialog = (e) => {
    const r = dialog.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };
  let backdropDown = false;
  dialog.addEventListener('pointerdown', (e) => { backdropDown = e.target === dialog && outsideDialog(e); });
  dialog.onclick = e => {
    const onBackdrop = e.target === dialog && backdropDown && outsideDialog(e);
    backdropDown = false;
    if (onBackdrop) { play('click'); dialog.close(); return; }
    const b = e.target.closest('button');
    if (!b) return;
    play('next');
    if (b.hasAttribute('data-close')) dialog.close();
    else if (b.hasAttribute('data-memory')) {
      active = available[+b.dataset.memory];
      line = 0;
      choice = null;
      show();
    } else if (b.hasAttribute('data-choice') && line === 2) {
      choice = Number(b.dataset.choice);
      line++;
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
  dialog.onclose = () => {
    dialog.remove();
    if (opener && opener.isConnected) opener.focus({ preventScroll: true });
  };
  list();
  dialog.showModal();
}
