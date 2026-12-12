import { esc } from './text.js?v=e72cab4313';

const percent = r => Math.round(100 * r.correct / r.total);
const date = at => new Date(at).toLocaleString('ko-KR', {
  month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
});
const details = (r, labels) => `${labels[r.routeId]} · ${date(r.at)} · 정답 ${r.correct}/${r.total} · 미응답 ${r.total-r.answered} · ${Math.floor(r.seconds/60)}분 ${Math.floor(r.seconds%60)}초`;

export function mountHistory(section, history, labels) {
  if (!history.length) {
    section.innerHTML = '<h3>모의고사 기록</h3><p class="eh-empty">시험을 제출하면 여기에 성적이 쌓여요.</p>';
    return;
  }
  section.innerHTML = `<div class="eh-head"><h3>모의고사 기록</h3>
    <select aria-label="성적표 시험 범위"><option value="">전체 범위</option>
      ${Object.entries(labels).map(([id,label]) => `<option value="${id}">${esc(label)}</option>`).join('')}
    </select></div><div class="eh-data"></div>`;
  const filter = section.querySelector('select');
  const body = section.querySelector('.eh-data');
  function draw() {
    const list = history.filter(r => !filter.value || r.routeId === filter.value);
    const rows = list.slice(0,10).reverse();
    if (!rows.length) {
      body.innerHTML = '<p class="eh-empty">이 범위에서 제출한 시험이 없어요.</p>';
      return;
    }
    const avg = Math.round(rows.reduce((s,r) => s + percent(r),0) / rows.length);
    body.innerHTML = `<p class="eh-sum">최근 ${rows.length}회 평균 <b>${avg}%</b> · 최고 ${Math.max(...rows.map(percent))}%</p>
      <div class="eh-chart" role="group" aria-label="최근 기록, 왼쪽부터 시간순">
        ${rows.map((r,i) => `<button class="eh-item" data-at="${r.at}" aria-label="${esc(details(r, labels))}" aria-pressed="${i === rows.length-1}">
          <b>${percent(r)}%</b><span class="eh-bar"><i style="height:${percent(r)}%"></i></span>
          <span>${new Date(r.at).getMonth()+1}/${new Date(r.at).getDate()}</span>
        </button>`).join('')}
      </div>
      <p class="eh-detail" aria-live="polite"></p>
      <details><summary>기록 펼치기 · ${list.length}회</summary>
        ${list.map(r => `<p>${esc(details(r,labels))} · <b>${percent(r)}%</b></p>`).join('')}
      </details>`;
    const chart = body.querySelector('.eh-chart');
    const buttons = [...chart.children];
    const select = i => {
      buttons.forEach((btn,j) => btn.setAttribute('aria-pressed', String(i === j)));
      body.querySelector('.eh-detail').textContent = details(rows[i], labels);
    };
    buttons.forEach((btn,i) => { btn.onclick = () => select(i); });
    select(rows.length-1);
    chart.scrollLeft = chart.scrollWidth;
  }
  filter.onchange = draw;
  draw();
}
