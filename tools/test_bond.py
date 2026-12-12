"""Check title navigation and affection memories in disposable Chromium profiles."""
import os
from functools import partial
from http.server import ThreadingHTTPServer
from threading import Thread

from playwright.sync_api import expect, sync_playwright
from test_boss_review import DOCS, QuietHandler


THRESHOLDS = (0, 35, 55, 75, 100)


def check_button(page, selector):
    """Check placement before clicking, since Playwright clicks auto-scroll."""
    button = page.locator(selector)
    expect(button).to_be_visible()
    expect(button).to_be_enabled()
    page.evaluate("document.fonts.ready")
    expect(button).to_be_in_viewport(ratio=0.95)
    assert button.evaluate("""el => {
      const r = el.getBoundingClientRect();
      return el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
    }"""), (selector, page.viewport_size, button.bounding_box())
    return button


def check_layout(browser, base, width, height):
    errors = []
    page = browser.new_page(viewport={"width": width, "height": height},
                            reduced_motion="reduce", has_touch=width < 1000)
    page.set_default_timeout(4000)
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("response", lambda r: errors.append(r.url) if r.status >= 400 else None)
    page.goto(base)
    check_button(page, '.menu [data-k="start"]')
    for key in ("album", "sound"):
        check_button(page, f'.menu [data-k="{key}"]')

    def progress():
        return page.evaluate("""() => {
          const {affection, exp} = JSON.parse(localStorage.yeze_save_v1);
          return [affection, exp];
        }""")

    dialog = page.locator("dialog.bond")
    memories = dialog.locator("[data-memory]")
    for affection in (0, 34, 35, 54, 55, 74, 75, 99, 100):
        page.evaluate("""affection => localStorage.setItem('yeze_save_v1', JSON.stringify({
          player_name: '테스터', has_started: true, affection, exp: 42
        }))""", affection)
        page.reload()
        if affection == 0:
            check_button(page, '.menu [data-k="continue"]')
            check_button(page, '.menu [data-k="start"]').click()
        entry = check_button(page, ".h-top [data-bond]")
        assert progress() == [affection, 42]
        if width < 1000:
            entry.tap()
        else:
            entry.focus()
            page.keyboard.press("Enter")
        expect(dialog).to_be_visible()
        expect(memories).to_have_count(len(THRESHOLDS))
        for i, minimum in enumerate(THRESHOLDS):
            button = memories.nth(i)
            if affection < minimum:
                expect(button).to_be_disabled()
                continue
            expect(button).to_be_enabled()
            # Revisit all five at maximum affection, including previously unlocked scenes.
            if affection not in (minimum, 100):
                continue
            button.click()
            line = dialog.locator(".bond-line")
            more = dialog.locator("[data-more]")
            expect(line).to_be_visible()
            first = line.inner_text().strip()
            assert first, (affection, i)
            more.click()
            expect(line).not_to_have_text(first)
            assert line.inner_text().strip(), (affection, i)
            more.click()
            expect(line).to_be_visible()
            assert line.inner_text().strip() != first
            choices = dialog.locator("[data-choice]")
            expect(choices).to_have_count(2)
            if i == 0 and affection == 0:
                dialog.locator("[data-list]").click()
                expect(button).to_contain_text("NEW")
                button.click()
                more.click()
                more.click()
            choices.first.click()
            reaction = line.inner_text()
            more.click()
            button.click()
            more.click()
            more.click()
            expect(choices.first).to_contain_text("지난 선택")
            choices.last.click()
            assert line.inner_text() != reaction
            assert page.evaluate("JSON.parse(localStorage.yeze_save_v1).bond_choices")[str(minimum)] == 1
            more.click()
            expect(memories).to_have_count(len(THRESHOLDS))
            expect(memories.first).to_be_visible()
            assert progress() == [affection, 42]
        page.keyboard.press("Escape")
        expect(dialog).to_be_hidden()
        if affection == 100:
            page.reload()
            page.click(".bubble")
            expect(page.locator(".bubble .bl")).to_contain_text("그 길로")
            assert len(page.evaluate("JSON.parse(localStorage.yeze_save_v1).bond_choices")) == 5
        assert progress() == [affection, 42]
        assert not errors, errors
    page.close()
    print(width, height, "title, 5 memory thresholds, replay, Escape OK")


def run(browser, base):
    for width, height in [(360, 740), (740, 360), (1280, 800)]:
        check_layout(browser, base, width, height)


if __name__ == "__main__":
    with ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=str(DOCS))) as server, sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv("YEZE_BROWSER"))
        Thread(target=server.serve_forever, daemon=True).start()
        try:
            run(browser, f"http://127.0.0.1:{server.server_port}/#/")
        finally:
            browser.close()
            server.shutdown()
