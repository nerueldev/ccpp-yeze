"""Exercise all routes in a temporary Chromium profile against the built site."""
import json
import os
from functools import partial
from threading import Thread

from playwright.sync_api import sync_playwright
from test_boss_review import BrowserServer, DOCS, QuietHandler


def check_quiz_layout(browser, base):
    page = browser.new_page(viewport={"width":320, "height":568}, is_mobile=True,
                            has_touch=True, reduced_motion="reduce")
    page.set_default_timeout(5000)
    page.goto(base + "story/c_part2/c_ch5")
    page.wait_for_selector(".say")
    page.evaluate("""() => {
        const $ = s => document.querySelector(s);
        for (let i=0; i<20; i++) {
            if ($('.quiz:not(.answered)')) {
                if ($('.say').textContent.includes('dst')) return;
                $('.choice').click();
            }
            $('.say').click();
        }
        throw Error('String copy quiz not found');
    }""")
    for w,h in [(568,320), (320,568)]:
        page.set_viewport_size({"width":w,"height":h})
        page.locator(".stage").evaluate("e=>e.scrollTop=0")
        assert page.locator(".nscroll pre").evaluate("e=>e.scrollWidth<=e.clientWidth+1")
        assert page.locator(".nscroll").evaluate("e=>e.scrollHeight<=e.clientHeight+1")
        page.click(".n-choices")
        assert page.locator(".choice").evaluate_all("""buttons => buttons.length === 4 && buttons.every(b => {
            const r=b.getBoundingClientRect();
            return r.height>=44 && b.contains(document.elementFromPoint(r.x+12, r.y+r.height/2));
        })""")
    page.locator(".choice").first.click()
    page.wait_for_selector(".answered")
    assert page.locator(".stage").evaluate("e=>e.scrollTop===0")
    assert "널문자" in page.locator(".nscroll").text_content()
    assert not page.locator(".n-choices").is_visible()
    assert "0xFF" in page.locator(".choice-note").inner_text()
    page.close()
    print("Mobile quiz code, answer jump and feedback OK")


def check_rotation(browser, base):
    for rid, chapter, phrase in [('c_part2', 'c_ch2', 'for문'), ('cpp_part1', 'cpp_m1', 'getline')]:
        page = browser.new_page(viewport={'width':320, 'height':568}, is_mobile=True, has_touch=True, reduced_motion='reduce')
        page.set_default_timeout(5000)
        page.goto(base + 'story/' + rid + '/' + chapter)
        page.wait_for_selector('.say')
        def position():
            return page.evaluate('JSON.parse(localStorage.yeze_save_v1).story_position')

        for _ in range(15):
            if position()['scene'] == 4:
                break
            if page.locator('.quiz:not(.answered)').count():
                page.locator('.choice').first.click()
            page.locator('.say').click()
        assert position()['scene'] == 4 and position()['page'] == 0
        first = page.locator('.say').text_content()
        page.locator('.say').click()
        second = page.locator('.say').text_content()
        checkpoint = position()
        assert phrase in second and phrase not in first and checkpoint['page'] == 1
        for w,h in [(568,320), (320,568)]:
            page.set_viewport_size({'width':w, 'height':h})
            page.reload()
            page.wait_for_selector('.say')
            assert position() == checkpoint and page.locator('.say').text_content() == second
            page.click('.q-prev')
            assert page.locator('.say').text_content() == first
            page.click('.skip-read')
            assert position() == checkpoint and page.locator('.say').text_content() == second
            assert page.locator('.skip-read').is_disabled()
        page.close()
    print("Rotation, reload and skip stop at the same unread sentence OK")


def run(browser, base):
    check_quiz_layout(browser, base)
    check_rotation(browser, base)
    errors = []
    page = browser.new_page(viewport={"width": 375, "height": 812}, reduced_motion="reduce")
    page.set_default_timeout(4000)
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("response", lambda r: errors.append(r.url) if r.status >= 400 else None)

    def save():
        return page.evaluate("JSON.parse(localStorage.yeze_save_v1)")

    page.goto(base + "hub")
    page.click(".study-next button")
    page.click(".prefs")
    page.click('[data-setting="text_speed"] [value="0"]')
    page.click('[data-setting="auto_delay"] [value="1500"]')
    page.click(".reading form button")
    page.click(".say")
    position = save()["story_position"]
    assert position["opening"]
    page.reload()
    page.wait_for_selector(".say")
    assert save()["story_position"] == position
    page.click(".q-prev")
    page.click(".skip-read")
    assert save()["story_position"] == position
    page.click(".q-auto")
    page.click(".chap")
    page.wait_for_timeout(1750)
    assert save()["story_position"] == position
    page.keyboard.press("Escape")
    page.click(".q-auto")
    page.click(".chap")
    page.click(".chapmenu button[data-i='1']")
    page.click(".say")
    position = save()["story_position"]
    page.set_viewport_size({"width": 1150, "height": 760})
    page.reload()
    page.wait_for_selector(".say")
    assert save()["story_position"]["scene"] == position["scene"]
    assert save()["text_speed"] == 0 and save()["auto_delay"] == 1500
    assert page.url.endswith("/c_m2")
    page.click(".q-quiz")
    q = json.loads((DOCS / "data/route_c_part1.json").read_text(encoding="utf8"))["chapters"][1]["quizzes"][0]
    page.click(f'.qcard:first-of-type [data-k="{(q["answer_index"] + 1) % len(q["choices"])}"]')
    page.click("[data-back]")
    page.click(".study-next [data-sim$='/review']")
    page.click("[data-back]")
    page.click(".tool[data-wrong]")
    page.click('[data-scope="c_part1"]')
    assert page.locator(".wn-list .qcard").count() == 1
    page.click("[data-lab]")
    page.wait_for_selector(".simhost > *")
    assert page.url.endswith("/c_m2/sim")
    page.click("[data-back]")
    page.click('.study-next [data-sim$="/review"]')
    page.wait_for_selector(".qcard")
    assert not page.locator(".correct,.wrong,.qfb:visible").count()
    page.click(f'.qcard [data-k="{q["answer_index"]}"]')
    assert not save()["wrong_ids"]
    page.click("[data-back]")
    page.click(".h-top [data-save]")
    page.click('.slots [data-save="1"]')
    assert "Ch.2" in page.locator(".slot-t").first.inner_text()
    page.click("[data-close]")
    assert not errors, errors
    page.close()

    routes = json.loads((DOCS / "data/routes.json").read_text(encoding="utf8"))["routes"]
    for width, height in [(360, 740), (667, 320), (740, 360), (1280, 800)]:
        page = browser.new_page(viewport={"width": width, "height": height}, reduced_motion="reduce")
        page.set_default_timeout(4000)
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("response", lambda r: errors.append(r.url) if r.status >= 400 else None)
        quizzes = 0
        for route in routes:
            rid = route["id"]
            chapters = json.loads((DOCS / f"data/route_{rid}.json").read_text(encoding="utf8"))["chapters"]
            page.goto(base + f'story/{rid}/{chapters[0]["id"]}/opening')
            page.wait_for_selector(".say")
            result = page.evaluate("""() => {
              const $ = s => document.querySelector(s);
              const checkLine = () => {
                const line = $('.say');
                if (line.scrollHeight > line.clientHeight + 2)
                  throw Error('Dialogue clipped at ' + location.hash + ' ' + line.textContent.slice(0, 24));
              };
              let count = 0, ending = false;
              for (let n = 0; n < 300; n++) {
                if (!$('.say').textContent) throw Error('Empty dialogue');
                checkLine();
                if ($('.quiz:not(.answered)')) {
                  if ($('.choice').getBoundingClientRect().top < $('.stage').getBoundingClientRect().top - 1 && !$('.stage').scrollTop)
                    throw Error('Inaccessible first answer ' + location.hash);
                  if ($('.reply')) $('.choice').click();
                  else { $('.choice').click(); checkLine(); count++; }
                }
                ending ||= !!$('.cg-on');
                const done = !!$('.cg-on') && $('.next').textContent.includes('허브');
                $('.say').click();
                if (done) return {ending, count};
              }
              throw Error('Story stalled ' + location.hash);
            }""")
            page.wait_for_selector(".hub")
            quizzes += result["count"]
            assert result["ending"] and rid in save()["unlocked_cgs"]
            before = save()
            assert before["story_position"]["finished"] and before["story_position"]["reply"] == 0
            page.goto(base + "album")
            assert rid + "_0" in before["ending_replies"]
            page.click(f'.cgimg[data-cg="{rid}"]')
            page.wait_for_selector('.viewer[open]')
            page.keyboard.press("Escape")
            page.wait_for_selector('.viewer', state='hidden')
            page.click(f'[data-replay^="{rid}/"]')
            page.wait_for_selector(".cg-on")
            page.click(".view-cg")
            page.wait_for_selector(".still[open]")
            page.keyboard.press("Escape")
            page.wait_for_selector(".still", state="hidden")
            page.evaluate("""() => {
              for (let i = 0; i < 20 && !document.querySelector('.reply'); i++) document.querySelector('.say').click();
            }""")
            if width == 360:
                page.set_viewport_size({"width": height, "height": width})
            page.click(".reply .choice:nth-child(2)")
            assert not page.locator(".reply").count()
            if width == 360:
                page.set_viewport_size({"width": width, "height": height})
            page.click(".q-log")
            assert page.locator(".bl-item .bl-self").count() == 1
            page.keyboard.press("Escape")
            page.evaluate("""() => {
              for (let i = 0; i < 20; i++) {
                const done = document.querySelector('.next').textContent.includes('앨범');
                document.querySelector('.say').click();
                if (done) break;
              }
            }""")
            page.wait_for_selector('[data-pane="cg"]')
            assert rid + "_1" in save()["ending_replies"]
            assert page.locator(".letters details").count() == len(save()["ending_replies"])
            for key in ["exp", "affection", "story_position", "wrong_ids"]:
                assert before[key] == save()[key], key
            page.goto(base + f'story/{rid}/{chapters[-1]["id"]}')
            page.wait_for_selector(".say")
            reopened = save()["story_position"]
            assert not reopened["ending"] and reopened["scene"] == 0 and reopened["page"] == 0
            assert rid in save()["cleared_routes"]
            for ch in chapters:
                page.goto(base + f'practice/{rid}/{ch["id"]}/sim')
                page.wait_for_selector(".simhost > *")
        assert len(save()["cleared_chapters"]) == 25 and quizzes == 62
        assert not errors, errors
        print(width, height, "25 chapters, 62 quizzes, 4 endings, 25 simulators OK")
        page.close()


if __name__ == "__main__":
    with BrowserServer(("127.0.0.1", 0), partial(QuietHandler, directory=str(DOCS))) as server, sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv("YEZE_BROWSER"))
        Thread(target=server.serve_forever, daemon=True).start()
        try:
            run(browser, f"http://127.0.0.1:{server.server_port}/#/")
        finally:
            browser.close()
            server.shutdown()
