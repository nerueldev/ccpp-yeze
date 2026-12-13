(() => {
  'use strict';
  const $ = selector => document.querySelector(selector);
  const cpp = !!$('.ex');
  const dialog = $('#finder'), field = $('#q'), list = $('.results'), scope = $('#scope');
  const clean = s => s.replace(/\s+/g, ' ').trim();
  const text = el => el ? clean(el.textContent) : '';
  const sections = [], items = [];
  function item(target, title, heading = false) {
    if (!target) return;
    const body = target.matches('.quiz')
      ? Array.from(target.children).filter(child => !child.matches('.ans')).map(text).join(' ')
      : heading ? '' : text(target);
    const data = {target, title, body};
    (heading ? sections : items).push(data);
  }
  if (cpp) {
    for (const el of document.querySelectorAll('#cover,#index,#terms,#formulas,.chapter')) {
      item(el, text(el.querySelector('h1,h2') || el), true);
    }
    for (const el of document.querySelectorAll('.ex,.quiz,.fcard,#index tr,#index h3,.chapter h3')) {
      if (el.closest('thead') || el.closest('table.idx')) continue;
      const name = el.querySelector('.id') ?
        text(el.querySelector('.id'))+' '+text(el.querySelector('.ttl')) :
        text(el.querySelector('.qh,h4,td') || el).slice(0,95);
      item(el, name);
    }
  } else {
    document.querySelectorAll('.page').forEach((el,i) => {
      const page = 'P'+String(i+1).padStart(2,'0');
      el.id = page;
      item(el, page+' · '+text(el.querySelector('.ptitle')), true);
      el.querySelectorAll('.box,.trap-box,.note-strip,.guide').forEach(box => {
        if (box.parentElement.closest('.box,.trap-box')) return;
        item(box, page+' · '+text(box.querySelector('.bt,.trap-head,.guide-title span') || box).slice(0,88));
      });
    });
  }
  const tables = new ResizeObserver(entries => {
    for (const {target} of entries) {
      const wide = target.scrollWidth > target.clientWidth + 1;
      target.previousElementSibling.hidden = !wide;
      target.tabIndex = wide ? 0 : -1;
      if (wide) {
        target.setAttribute('role', 'region');
        target.setAttribute('aria-label', '표, 좌우 스크롤');
      } else {
        target.removeAttribute('role');
        target.removeAttribute('aria-label');
      }
    }
  });
  document.querySelectorAll('table').forEach(t => {
    const wrap = document.createElement('div');
    wrap.className = 'book-table';
    const hint = document.createElement('div');
    hint.className = 'table-hint';
    hint.textContent = '표를 좌우로 밀어 보세요 ↔';
    hint.hidden = true;
    t.before(hint, wrap);
    tables.observe(wrap);
    wrap.append(t);
  });
  let active = null;
  function jump(el) {
    dialog.close();
    active?.classList.remove('found-block');
    active = el;
    el.classList.add('found-block');
    el.tabIndex = -1;
    el.focus({preventScroll:true});
    el.scrollIntoView({block:'start'});
  }
  function highlight(node, value, term) {
    const pos = term ? value.toLowerCase().indexOf(term) : -1;
    if (pos < 0) { node.textContent = value; return; }
    const mark = document.createElement('mark');
    mark.textContent = value.slice(pos,pos+term.length);
    node.append(value.slice(0,pos),mark,value.slice(pos+term.length));
  }
  function update() {
    const term = clean(field.value).toLowerCase();
    const mode = scope?.value || 'all';
    const source = term ? sections.concat(items) : mode === 'all' ? sections : items;
    const results = source.filter(({target,title,body}) => {
      if (mode !== 'all' && (!target.matches('.ex') || (mode === 'req') !== target.matches('.req'))) return false;
      return !term || (title+' '+body).toLowerCase().includes(term);
    });
    list.replaceChildren();
    for (const {target,title,body} of results) {
      const btn = document.createElement('button');
      highlight(btn,title,term);
      const pos = term ? body.toLowerCase().indexOf(term) : -1;
      if (pos >= 0) {
        const line = document.createElement('small');
        const snippet = body.slice(Math.max(0,pos-24),pos+term.length+45);
        highlight(line,snippet,term);
        btn.append(line);
      }
      btn.onclick = () => jump(target);
      list.append(btn);
    }
    $('#cnt').textContent = results.length ? (term ? '검색 결과 ' : mode === 'all' ? '목차 ' : '예제 ') + results.length+'개' :
      '일치하는 내용이 없어요. 검색어나 범위를 바꿔 보세요.';
    list.scrollTop = 0;
  }
  function show() {
    if (!dialog.open) dialog.showModal();
    update();
    const coarse = matchMedia('(pointer: coarse)').matches;
    if (!coarse || !field.value.trim()) {
      field.focus();
      field.select();
    }
  }
  $('[data-find]').onclick = show;
  $('[data-dismiss]').onclick = () => dialog.close();
  const outsideDialog = e => {
    const r = dialog.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };
  let backdropDown = false;
  dialog.addEventListener('pointerdown', e => { backdropDown = e.target === dialog && outsideDialog(e); });
  dialog.addEventListener('click', e => {
    const onBackdrop = e.target === dialog && backdropDown && outsideDialog(e);
    backdropDown = false;
    if (onBackdrop) dialog.close();
  });
  $('#prt').onclick = () => window.print();
  $('#clr').onclick = () => { field.value=''; if(scope) scope.value='all'; update(); field.focus(); };
  if (scope) scope.onchange = update;
  field.oninput = update;
  field.onkeydown = e => {
    if (e.isComposing || e.keyCode === 229) return;
    if (e.key === 'Enter' && field.value.trim()) { e.preventDefault(); list.firstElementChild?.click(); }
    if (e.key === 'ArrowDown') { e.preventDefault(); list.firstElementChild?.focus(); }
  };
  document.addEventListener('keydown', e => {
    if (e.key === '/' && !e.isComposing && !e.metaKey && !e.ctrlKey && !e.altKey && e.target !== field) {
      e.preventDefault(); show();
    }
  });
  document.querySelectorAll('.ans-toggle,#ansAll').forEach(btn => btn.onclick = () => {
    const hide = document.body.classList.toggle('hide-ans');
    document.querySelectorAll('.ans-toggle,#ansAll').forEach(b => b.textContent = hide ? '정답 보이기' : '정답 숨기기');
    if (btn.id === 'ansAll') dialog.close();
  });
  const up = $('.jump-top');
  up.onclick = () => { window.scrollTo(0,0); $('[data-find]').focus({preventScroll:true}); };
  window.addEventListener('scroll', () => up.hidden = scrollY < innerHeight, {passive:true});
})();
