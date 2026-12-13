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


def check_portrait(p):
    # Sample authored poses on the animation timeline, independent of frame rate.
    p.evaluate("""async () => {
        const {drawPortrait, speak, restMouth} = await import('./js/portrait.js');
        const frame = document.createElement('div');
        document.body.append(frame);
        const find = selector => frame.querySelector(selector);
        for (const pose of ['neutral','thinking','soft_smile','puzzled','blank','confused',
                'determined','pout','surprised','mischief','bashful','frustrated','tease']) {
            drawPortrait(frame, pose);
            const layers = ['.blink','.half','.closed'].map(find);
            for (const [phase, expected] of [[.14,'010'],[.151,'110'],[.155,'101'],
                                             [.16,'110'],[.17,'010']]) {
                for (const layer of layers) {
                    const a = layer.getAnimations()[0];
                    a.pause();
                    const {duration, delay} = a.effect.getTiming();
                    a.currentTime = duration*phase + delay;
                }
                const actual = layers.map(layer => getComputedStyle(layer).opacity).join('');
                if (actual !== expected) throw Error(pose + ' ' + phase + ' ' + actual);
            }
        }
        for (const pose of ['wink','crying','teary']) {
            drawPortrait(frame, pose);
            if (find('.blink')) throw Error(pose + ' eye overlay');
        }
        drawPortrait(frame, 'neutral');
        const mouth = find('.voice');
        function peak(letter) {
            speak(frame, 1, letter);
            const a = mouth.getAnimations()[0];
            a.pause();
            a.currentTime = .34*a.effect.getTiming().duration;
            return new DOMMatrix(getComputedStyle(mouth).transform).d;
        }
        const narrow = peak('이');
        mouth.getAnimations()[0].cancel();
        if (!(peak('아') > narrow)) throw Error('vowel aperture');
        restMouth(frame);
        const closing = mouth.getAnimations()[0];
        if (closing.effect.getTiming().duration > 80) throw Error('closing too slow');
        closing.finish();
        if (+getComputedStyle(mouth).opacity !== 0) throw Error('mouth left open');
        speak(frame, 1, '아이아');
        const phrase = mouth.getAnimations()[0];
        phrase.pause();
        const frames = phrase.effect.getKeyframes();
        if (frames.length !== 7) throw Error('missing speech beats');
        for (const key of frames.slice(1, -1)) {
            phrase.currentTime = phrase.effect.getTiming().duration*key.computedOffset;
            if (+getComputedStyle(mouth).opacity < .6) throw Error('mouth flashes between beats');
        }
        phrase.finish();
        if (+getComputedStyle(mouth).opacity !== 0) throw Error('phrase did not settle');
        frame.remove();
    }""")


def run(browser, root):
    p = browser.new_page(viewport={'width':375, 'height':812}, is_mobile=True, has_touch=True)
    p.set_default_timeout(6000)
    errors = []
    p.on('pageerror', lambda e: errors.append(str(e)))
    p.goto(root + '#/codex')
    field = p.locator('.cx-search input')
    field.wait_for()
    check_portrait(p)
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
    p.goto(root + '#/story/c_part2/c_ch2/opening')
    p.wait_for_selector('.say .tc', state='attached')
    expect(p.locator('.face-art > .portrait-ink')).to_have_count(1)
    assert p.locator('.face-art').evaluate('''e => {
        const img = e.querySelector('img').getBoundingClientRect();
        const ink = e.querySelector('svg').getBoundingClientRect();
        return ['x','y','width','height'].every(k => Math.abs(img[k]-ink[k]) < .1);
    }''')
    p.wait_for_timeout(1300)
    assert p.locator('.say .tc.on').count() == 0
    p.evaluate('hideTab(false)')
    p.wait_for_function("document.querySelector('.say .tc.on') !== null")
    assert p.locator('.say .tc:not(.on)').count()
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
