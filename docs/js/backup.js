import { createBackup, parseBackup, restoreBackup } from './state.js?v=164771b245';
import { esc } from './text.js?v=164771b245';
import { route } from './data.js?v=164771b245';

export function mountBackup(root, done) {
  const box = root.querySelector('.backup');
  box.innerHTML = `<div class="mrow">
      <button class="btn small" data-export>백업 내려받기</button>
      <button class="btn small" data-pick>파일 가져오기</button>
      <input type="file" accept=".json,application/json" hidden data-import>
    </div>
    <p class="small muted">이름과 학습 기록, 설정, 수동 슬롯을 JSON 파일 하나로 보관해요.</p>
    <p role="alert" data-backup-error hidden></p>
    <section data-preview-backup hidden></section>`;
  const input = box.querySelector('input');
  const preview = box.querySelector('section');
  const error = box.querySelector('[role=alert]');
  const controls = root.querySelector('.slots');
  function warn(text) {
    error.textContent = text;
    error.hidden = !text;
  }
  function cancel() {
    preview.hidden = true;
    preview.replaceChildren();
    controls.hidden = false;
    warn('');
  }
  box.querySelector('[data-export]').onclick = () => {
    try {
      const backup = createBackup();
      const link = document.createElement('a');
      link.download = 'Yeze-' + backup.auto.saved_at.replace(/[: ]/g, '-') + '.json';
      link.href = URL.createObjectURL(new Blob([JSON.stringify(backup)], { type: 'application/json' }));
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(link.href), 30000);
      warn('');
    } catch {
      warn('백업을 만들지 못했어요. 브라우저 저장소와 슬롯을 확인해 주세요.');
    }
  };
  const pick = box.querySelector('[data-pick]');
  pick.onclick = () => input.click();
  input.onchange = async () => {
    const file = input.files[0];
    input.value = '';
    if (!file) return;
    cancel();
    pick.disabled = true;
    try {
      const backup = parseBackup(await file.text());
      const rows = [backup.auto, ...backup.slots].map((s, i) => {
        const label = i ? '슬롯 ' + i : '자동 저장';
        if (!s) return `<li>${label} · 기존 기록 유지</li>`;
        const r = route(s.last_route_id);
        if (!r?.chapters.some(c => c.id === s.last_chapter_id)) throw new Error('Invalid chapter');
        return `<li><b>${label} · ${esc(s.player_name || '코더')}</b>
          <small>${esc(s.saved_at || '시각 미상')} · ${s.cleared_chapters.length}단원 · ♡ ${s.affection}</small></li>`;
      });
      controls.hidden = true;
      preview.innerHTML = `<h3>복원할 기록</h3><ul>${rows.join('')}</ul>
        <p class="small">자동 저장과 파일에 들어 있는 슬롯을 덮어써요. 원래 기록을 남기려면 먼저 백업을 내려받으세요.</p>
        <div class="mrow"><button class="btn small" data-cancel-backup>취소</button>
        <button class="btn primary small" data-restore>덮어써서 복원</button></div>`;
      preview.hidden = false;
      preview.querySelector('[data-cancel-backup]').onclick = cancel;
      preview.querySelector('[data-restore]').onclick = () => {
        try { restoreBackup(backup); }
        catch { warn('복원하지 못했어요. 브라우저 저장 공간을 확인해 주세요.'); return; }
        done();
      };
      preview.scrollIntoView({ block: 'nearest' });
    } catch {
      warn('지원하지 않는 버전이거나 손상된 파일이에요. Yeze에서 받은 JSON 파일을 선택해 주세요.');
    } finally {
      pick.disabled = false;
    }
  };
}
