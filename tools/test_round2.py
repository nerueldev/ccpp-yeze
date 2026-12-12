"""Browser integration checks for deadlines, score order and optional VN scenes."""
import os
from functools import partial
from http.server import ThreadingHTTPServer
from threading import Thread

from playwright.sync_api import sync_playwright, expect
from test_boss_review import DOCS, QuietHandler
from test_exam import questions


def check(browser, url):
    p = browser.new_page(viewport={"width": 375, "height": 812}, reduced_motion="reduce")
    p.set_default_timeout(4000)
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.on("response", lambda r: errors.append(r.url) if r.status >= 400 else None)
    p.add_init_script("""window.contexts=[];
        const AC=window.AudioContext;
        window.AudioContext=class extends AC {
          constructor(...args) { super(...args); window.contexts.push(this); }
        };
        const originalNow=Date.now; window.offset=0;
        Date.now=()=>originalNow()+window.offset;""")
    p.goto(url + 'hub')
    p.wait_for_selector('[data-daily]')
    index = questions('c_part1')
    weak = list(index)[:3]
    history = [dict(routeId='cpp_part1', at=1736000000000-i*3600000, correct=10 if i==0 else 1,
                    total=10, answered=10, seconds=121) for i in range(15)]
    p.evaluate('data=>localStorage.yeze_save_v1=JSON.stringify(data)',
               dict(affection=20, wrong_ids=weak, exam_history=history, player_name='단풍'))
    p.reload()
    p.click('[data-exam]')
    p.wait_for_function("contexts.length===1 && contexts[0].state==='running'")
    p.wait_for_selector('.eh-item')
    assert p.locator('.eh-item').count()==10
    assert p.locator('.eh-item').last.get_attribute('data-at')==str(history[0]['at'])
    assert '10/10' in p.locator('.eh-detail').inner_text()
    p.locator('.eh-item').first.click()
    assert '1/10' in p.locator('.eh-detail').inner_text()
    p.select_option('.eh-head select','c_part1')
    assert p.locator('.eh-item').count()==0
    for name, val in [('size','20'),('minutes','10'),('priority','true')]:
        p.click(f'[data-opt={name}][data-val="{val}"]')
    p.click('[data-start=c_part1]')
    ids = p.locator('[data-qid]').evaluate_all('cards=>cards.map(c=>c.dataset.qid)')
    assert len(set(ids))==20 and set(ids[:3])==set(weak)
    def saved():
        return p.evaluate('JSON.parse(localStorage.yeze_save_v1)')
    def choose(i):
        p.click(f'[data-qid="{ids[i]}"] [data-choice="{index[ids[i]]["answer_index"]}"]')
    choose(0)
    # Click between scheduled ticks, after the absolute deadline.
    p.evaluate("""()=>{window.offset+=601000;
        document.querySelectorAll('[data-qid]')[1].querySelector('button').click()}""")
    expect(p.locator('[data-score]')).to_have_text('1 / 20')
    assert p.locator('.exam-skipped article').count()==19
    result=saved()
    assert result['exam_history'][0]['answered']==1 and result['exam_history'][0]['seconds']==600
    assert result['exp']==15 and set(result['wrong_ids'])==set(weak)-{ids[0]}
    assert not result['unlocked_cgs']
    p.click('[data-new]')
    p.click('[data-start=c_part1]')
    p.evaluate('window.offset+=601000')
    p.wait_for_selector('[data-score]')
    assert saved()==result, 'No answers should not append an exam'
    p.click('[data-new]')
    p.click('[data-opt=size][data-val="10"]')
    p.click('[data-start=c_part1]')
    p.evaluate("""()=>document.querySelectorAll('[data-qid]').forEach(el=>el.querySelector('button').click())""")
    p.click('[data-submit]')
    p.evaluate("""()=>{window.offset+=601000; document.querySelector('[data-confirm]').click()}""")
    p.wait_for_selector('[data-score]')
    p.wait_for_timeout(350)
    assert len(saved()['exam_history'])==17
    assert not p.locator('dialog[open]').count()
    p.click('[data-new]')
    p.click('[data-start=c_part1]')
    p.locator('[data-choice="0"]').first.click()
    before=saved()
    p.goto(url+'hub')
    p.wait_for_selector('[data-daily]')
    p.evaluate('window.offset+=601000')
    p.wait_for_timeout(350)
    assert saved()==before
    print('Timed exam, priority, expiry, confirmation race, history and route cleanup OK')

    for w,h in [(375,812),(667,320),(1280,800)]:
        p.set_viewport_size(dict(width=w,height=h))
        p.click('[data-daily]')
        cards=p.locator('.daily-card')
        expect(cards).to_have_count(6)
        for i in range(6):
            responses=[]
            for k in (0,1):
                cards.nth(i).click()
                p.click('.daily-next')
                p.locator('.daily-choice').nth(k).click()
                responses.append(p.locator('.daily-line').inner_text())
                p.click('.daily-next')
                p.click('.daily-next')
                p.click('.daily-end [data-list]')
            assert responses[0]!=responses[1]
        p.keyboard.press('Escape')
        expect(p.locator('dialog.daily')).to_have_count(0)
        assert saved()==before, 'Daily stories should preserve progress'
        print(w,h,'6 scenes and 12 distinct branches OK')
    assert not errors,errors
    p.close()


def check_presentation(browser, base):
    page = browser.new_page(viewport={"width":375,"height":812}, reduced_motion="no-preference")
    page.set_default_timeout(6000)
    page.add_init_script("""window.voices=0;const animate=Element.prototype.animate;Element.prototype.animate=function(...args){if(this.classList.contains('voice')) voices++;return animate.apply(this,args)}""")
    page.goto(base+'story/c_part2/c_ch2/opening')
    page.wait_for_selector('.portrait-ink')
    page.wait_for_function('voices>0')
    assert page.locator('.blink').evaluate('el=>el.getAnimations().length')==1
    page.emulate_media(reduced_motion='reduce')
    page.reload()
    page.wait_for_selector('.portrait-ink')
    assert page.evaluate("voices===0 && !document.querySelector('.blink').getAnimations().length")
    page.goto(base+'album')
    page.locator('[data-tab=cg]').press('ArrowRight')
    page.wait_for_selector('[data-pane=expr]')
    page.locator('[data-tab=expr]').press('Home')
    page.wait_for_selector('[data-pane=cg]')
    page.goto(base+'hub')
    page.wait_for_selector('[data-report]')
    for w,h in [(320,568),(390,844),(667,320),(1366,768)]:
        page.set_viewport_size({'width':w,'height':h})
        page.wait_for_timeout(120)
        assert page.locator('.study-links button').evaluate_all("els=>els.every(e=>e.scrollWidth<=e.clientWidth+1 && e.offsetHeight>=44)")
    print("Portrait blink / voice, reduced motion, album keyboard, study cards OK")
    page.close()


if __name__ == '__main__':
    with ThreadingHTTPServer(('127.0.0.1',0),partial(QuietHandler,directory=str(DOCS))) as server, sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.getenv('YEZE_BROWSER'))
        Thread(target=server.serve_forever,daemon=True).start()
        try:
            base = f'http://127.0.0.1:{server.server_port}/#/'
            check(browser, base)
            check_presentation(browser, base)
        finally:
            browser.close()
            server.shutdown()
