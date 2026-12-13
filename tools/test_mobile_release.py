"""Mobile smoke tests. YEZE_WEBKIT=1 adds Playwright WebKit to Chromium."""
from functools import partial
import os
from threading import Thread

from playwright.sync_api import sync_playwright, expect
from test_boss_review import BrowserServer, DOCS, QuietHandler
from check_quiz_outputs import questions


def composition(field):
    # Test the two forms of keydown used by IMEs without installing a keyboard.
    field.evaluate("""e => {
        e.focus();
        for (const composing of [true, false]) {
            e.dispatchEvent(new KeyboardEvent('keydown', {
                bubbles:true, key:'Enter', isComposing:composing, keyCode:composing ? 13 : 229
            }));
            if (document.activeElement !== e) throw Error('IME focus lost');
        }
    }""")


def check_touch_targets(p, root):
    for w,h in [(320,568),(568,320),(667,375),(375,667),(915,412)]:
        p.set_viewport_size(dict(width=w,height=h))
        p.goto(root + '#/story/c_part2/c_ch2/opening')
        p.wait_for_selector('.say')
        p.evaluate('document.fonts.ready')
        p.wait_for_timeout(180)
        targets = p.evaluate('''() => {
            const tb = document.querySelector('.tbox').getBoundingClientRect();
            const qb = document.querySelector('.qbar').getBoundingClientRect();
            const row = document.querySelector('.qrow');
            const size = s => {const r=document.querySelector(s).getBoundingClientRect(); return [r.width, r.height]};
            const inside = qb.left >= tb.left - 0.5 && qb.right <= tb.right + 0.5 && qb.bottom <= tb.bottom + 0.5;
            const clipped = [...row.querySelectorAll('.q')].some(b => b.scrollWidth > b.clientWidth + 1);
            return [row.scrollWidth-row.clientWidth, size('.vn-top .back'),size('.q-log'),size('.q-sim'),size('button.next'), inside, clipped];
        }''')
        assert targets[0] <= 1 and targets[1][0] >= 40 and targets[2][0] >= 32 and targets[4][0] >= 44 and targets[4][1] >= 44 and targets[5] and not targets[6], (w, targets)
        p.tap('.q-quiz')
        story = p.locator('.pr-head [data-story]')
        expect(story).to_be_in_viewport(ratio=0.999)
        assert story.bounding_box()['height'] >= 44
        chips = p.locator('.pr-head .chips')
        thumb = p.locator('.chapter-track i')
        expect(thumb).to_be_visible()
        start = thumb.bounding_box()['x']
        last = chips.locator('button').last
        last.evaluate("e=>e.scrollIntoView({inline:'end',block:'nearest',behavior:'instant'})")
        expect(last).to_be_in_viewport(ratio=0.99)
        p.wait_for_function("x => document.querySelector('.chapter-track i').getBoundingClientRect().x > x", arg=start)
        last.tap()
        expect(chips.locator('button').last).to_have_class('on')
        story.tap()
        p.wait_for_selector('.say')
        p.goto(root + '#/exam')
        p.tap('[data-start=c_part1]')
        submit = p.locator('[data-submit]')
        expect(submit).to_be_in_viewport(ratio=0.999)
        assert submit.bounding_box()['height'] >= 44
    p.set_viewport_size(dict(width=375,height=812))


def run(browser, root):
    p = browser.new_page(viewport={'width':375, 'height':812}, is_mobile=True, has_touch=True)
    p.set_default_timeout(6000)
    errors = []
    p.on('pageerror', lambda e: errors.append(str(e)))
    check_touch_targets(p, root)
    p.goto(root + '#/hub')
    p.click('.h-top [data-save]')
    slot = p.locator('.slots [data-save="1"]')
    slot.click()
    expect(slot).to_be_focused()
    original = p.evaluate('localStorage.yeze_slot_1')
    slot.click()
    expect(p.locator('.slot-confirm [data-cancel]')).to_be_focused()
    p.keyboard.press('Escape')
    expect(slot).to_be_focused()
    assert p.evaluate('localStorage.yeze_slot_1') == original
    p.click('.modal [data-close]')
    p.click('.h-top [data-sound]')
    p.locator('[data-vol=blip_volume]').fill('45')
    p.click('.modal [data-close]')
    p.click('.h-top [data-save]')
    slot.click()
    p.click('.slot-confirm [data-apply]')
    p.wait_for_function("JSON.parse(localStorage.yeze_slot_1).blip_volume === 0.45")
    p.click('.slots [data-load="1"]')
    p.click('.slot-confirm [data-cancel]')
    expect(p.locator('.slots [data-load="1"]')).to_be_focused()
    p.click('.slots [data-load="1"]')
    p.click('.slot-confirm [data-apply]')
    expect(p.locator('.study-next button').first).to_be_focused()
    # Corrupt slot must require explicit overwrite confirmation and stay intact on cancel.
    p.evaluate("localStorage.setItem('yeze_slot_2', '{broken')")
    p.click('.h-top [data-save]')
    p.locator('.slots [data-save="2"]').click()
    expect(p.locator('.slot-confirm')).to_be_visible()
    p.click('.slot-confirm [data-cancel]')
    assert p.evaluate("localStorage.getItem('yeze_slot_2')") == '{broken'
    # Drag starting inside modal card and releasing on overlay must not dismiss the modal.
    p.evaluate("""() => {
        const m = document.querySelector('dialog.modal');
        const sheet = m.querySelector('.sheet');
        sheet.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
        m.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    }""")
    expect(p.locator('dialog.modal')).to_be_visible()
    p.click('.modal [data-close]')
    # Prototype-property deep links must not crash boot or stall the loading screen.
    for bad_hash in ['#/practice/constructor', '#/boss/toString']:
        p.goto(root + bad_hash)
        expect(p.locator('#boot')).to_have_count(0)
        expect(p.locator('.scr.title')).to_be_visible()
    p.evaluate("localStorage.setItem('yeze_save_v1', JSON.stringify({cleared_routes:['c_part1'],unlocked_cgs:['c_part1'],cleared_chapters:['c_m1','c_m2','c_m3','c_m4','c_m5','c_m6']}))")
    p.reload()
    p.goto(root + '#/story/c_part1/c_m6/ending')
    p.wait_for_selector('.story.cg-on .say')
    for sel in ['.q-note', '.q-sim', '.q-quiz']:
        expect(p.locator(sel)).to_be_hidden()
    p.goto(root + '#/hub')
    p.click('.study-jump [data-jump]')
    expect(p.locator('.route-tabs')).to_be_in_viewport(ratio=0.98)
    p.route('**/data/codex.json*', lambda route: route.abort(), times=1)
    p.click('.study-jump [data-book]')
    expect(p.locator('.waiting [data-retry]')).to_be_focused()
    p.click('.waiting [data-retry]')
    expect(p.locator('.cx-detail a.book')).to_have_count(3)
    p.click('[data-back]')
    p.click('.study-jump [data-sim]')
    expect(p.locator('.pr-main')).to_be_visible()
    p.click('[data-back]')
    p.click('.study-jump [data-codex]')
    field = p.locator('.cx-search input')
    field.wait_for()
    # Render every explanation as text, including code with angle brackets.
    quizzes = [q for q in questions() if q.get("choice_feedback")]
    assert quizzes
    p.evaluate("""async quizzes => {
        const {choiceNote} = await import('./js/text.js');
        for (const q of quizzes) {
            for (const i of [null, -1, ...q.choices.keys()]) {
                const box = document.createElement('div');
                box.innerHTML = choiceNote(q, i);
                if (i == null || i < 0 || i === q.answer_index) {
                    if (box.innerHTML) throw Error(q.id + ' unexpected feedback');
                    continue;
                }
                const key = q.choices[i];
                if (!box.textContent.endsWith(key + q.choice_feedback[key]))
                    throw Error(q.id + ' mismatch at ' + i);
            }
        }
    }""", quizzes)
    field.fill('no_match__000')
    p.click('[data-clear]')
    expect(field).to_have_value('')
    expect(field).to_be_focused()
    p.click('.cx-item >> nth=12')
    item = p.locator('.cx-item.on').get_attribute('data-id')
    p.click('.cx-back')
    expect(p.locator(f'.cx-item[data-id="{item}"]')).to_be_focused()
    field.fill('템플릿')
    composition(field)
    field.press('Enter')
    expect(field).not_to_be_focused()
    field.fill('')
    p.click('[data-id="7-4"]')
    guess = p.locator('.predict input')
    expect(guess).to_have_attribute('autocorrect', 'off')
    guess.fill('kick=3,punch=5')
    guess.press('Enter')
    expect(p.locator('.predict-head span')).to_contain_text('1 / 3')
    for book in ['c_beginner_guide', 'c_summary_10p', 'cpp_openbook']:
        p.goto(root + 'openbook/' + book + '.html')
        p.click('[data-find]')
        search = p.locator('#q')
        search.fill('템플릿' if book == 'cpp_openbook' else '포인터')
        composition(search)
        search.press('Enter')
        expect(p.locator('.found-block')).to_have_count(1)
        expect(p.locator('#finder')).not_to_be_visible()

    for width, height in [(320, 568), (740, 360)]:
        p.set_viewport_size(dict(width=width, height=height))
        p.goto(root + '#/')
        p.click('[data-k=sound]')
        volume = p.locator('[data-vol=blip_volume]')
        volume.fill('35')
        p.reload()
        p.click('[data-k=sound]')
        expect(volume).to_have_value('35')
        expect(p.locator('dialog[open] [data-close]')).to_be_in_viewport(ratio=0.98)
        p.click('dialog[open] [data-close]')
    p.set_viewport_size(dict(width=375, height=812))

    # A suspended tab must not consume the entire line on its first frame back.
    p.add_init_script("""
        Object.defineProperty(document, 'hidden', {get:()=>!!window.testHidden});
        window.hideTab = flag => {
            window.testHidden = flag;
            document.dispatchEvent(new Event('visibilitychange'));
        };
        localStorage.setItem('yeze_save_v1', JSON.stringify({exp:0,text_speed:28}));
        window.testHidden = true;
    """)
    # A fresh document runs the visibility shim before the story starts.
    p.goto(root + '?suspended=1#/story/c_part2/c_ch2/opening')
    p.wait_for_selector('.say .tc', state='attached')
    expect(p.locator('.face-art > img').first).to_be_visible()
    expect(p.locator('.face-art svg, .portrait-ink')).to_have_count(0)
    p.wait_for_timeout(1300)
    assert p.locator('.say .tc.on').count() == 0
    p.evaluate('hideTab(false)')
    p.wait_for_function("document.querySelector('.say .tc.on') !== null")
    expect(p.locator('.next')).to_have_attribute('aria-label', '대사 전체 보기')
    p.evaluate("document.querySelector('.prefs').click()")
    shown = p.locator('.say .tc.on').count()
    assert p.locator('.say .tc:not(.on)').count()
    p.locator('[data-dialogue-sound]').uncheck()
    p.wait_for_timeout(250)
    assert p.locator('.say .tc.on').count() == shown
    assert not p.evaluate('JSON.parse(localStorage.yeze_save_v1).blip_enabled')
    p.click('.reading form button')
    p.wait_for_function("n => document.querySelectorAll('.say .tc.on').length > n", arg=shown)
    expect(p.locator('.face-art svg, .portrait-ink')).to_have_count(0)
    p.click('.next')
    expect(p.locator('.next')).to_have_attribute('aria-label', '다음 대사')
    expect(p.locator('.say .tc:not(.on)')).to_have_count(0)
    assert not p.evaluate('''performance.getEntriesByType('resource').some(r =>
        r.name.includes('/assets/acting/') || r.name.includes('/js/portrait.js'))''')
    assert not errors, errors
    p.close()
    print(browser.browser_type.name, 'portrait, IME, open books, prediction and typing resume OK')


if __name__ == '__main__':
    with BrowserServer(('127.0.0.1', 0), partial(QuietHandler, directory=str(DOCS))) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        try:
            root = f'http://127.0.0.1:{server.server_port}/'
            for engine in [pw.chromium] + ([pw.webkit] if os.getenv('YEZE_WEBKIT') == '1' else []):
                browser = engine.launch(executable_path=os.getenv('YEZE_BROWSER') if engine == pw.chromium else None)
                try:
                    run(browser, root)
                finally:
                    browser.close()
        finally:
            server.shutdown()
