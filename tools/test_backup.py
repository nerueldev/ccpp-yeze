"""Round-trip a real downloaded save across two isolated Chromium profiles."""
import json
import os
from functools import partial
from http.server import ThreadingHTTPServer
from threading import Thread

from playwright.sync_api import expect, sync_playwright
from test_boss_review import DOCS, QuietHandler


def saved(page):
    return page.evaluate("""() => ['yeze_save_v1', 'yeze_slot_1', 'yeze_slot_2', 'yeze_slot_3']
        .map(key => JSON.parse(localStorage.getItem(key)))""")


def open_with(page, data):
    page.evaluate("d => localStorage.setItem('yeze_save_v1', JSON.stringify(d))", data)
    page.reload()
    page.click(".h-top [data-save]")


def upload(page, content):
    page.locator("input[data-import]").set_input_files({
        "name": "yeze.json", "mimeType": "application/json", "buffer": content,
    })


def without_timestamp(data):
    return {k: v for k, v in data.items() if k != "saved_at"}


def run(browser, base):
    errors = []

    def profile(width, height):
        page = browser.new_page(viewport={"width": width, "height": height}, reduced_motion="reduce")
        page.set_default_timeout(5000)
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.on("response", lambda r: errors.append(r.url) if r.status >= 400 else None)

        def unexpected_dialog(dialog):
            errors.append(dialog.message)
            dialog.dismiss()

        page.on("dialog", unexpected_dialog)
        page.goto(base + "hub")
        page.wait_for_selector(".h-top [data-save]")
        return page

    source = profile(1280, 800)
    chapter = json.loads((DOCS / "data/route_c_part1.json").read_text(encoding="utf8"))["chapters"][0]
    wrong, right = chapter["quizzes"][:2]
    progress = {
        "player_name": "예제", "exp": 141, "affection": 57, "has_started": True,
        "last_route_id": "c_part1", "last_chapter_id": chapter["id"], "last_node_idx": 2,
        "story_position": {"routeId": "c_part1", "chapterId": chapter["id"], "scene": 2,
                           "page": 0, "opening": False, "ending": False},
        "read_scenes": ["c_part1/c_m1/1"], "text_speed": 76, "auto_delay": 1500,
        "wrong_ids": [wrong["id"]],
        "answered_quizzes": {
            wrong["id"]: {"chosen": (wrong["answer_index"] + 1) % len(wrong["choices"]),
                          "correct": False, "rewarded": True, "recovered": False,
                          "attempts": 2, "hits": 1, "level": 0, "due": 1700000000000},
            right["id"]: {"chosen": right["answer_index"], "correct": True,
                          "rewarded": True, "recovered": True, "attempts": 4, "hits": 3,
                          "level": 3, "due": 1900000000000},
        },
    }
    open_with(source, {**progress, "affection": 35, "exp": 90})
    source.click('.slots [data-save="1"]')
    first = saved(source)[1]
    open_with(source, {**first, **progress})
    source.click('.slots [data-save="3"]')
    third = saved(source)[3]
    with source.expect_download() as download:
        source.click("[data-export]")
    content = download.value.path().read_bytes()
    backup = json.loads(content.decode("utf-8-sig"))
    assert backup["format"] == "yeze" and backup["version"] == 1
    assert len(backup["slots"]) == 3 and backup["slots"][1] is None
    assert without_timestamp(backup["slots"][0]) == without_timestamp(first)
    assert without_timestamp(backup["slots"][2]) == without_timestamp(third)
    assert without_timestamp(backup["auto"]) == without_timestamp(third)
    for key, value in progress.items():
        assert backup["auto"][key] == value, key
    source.close()

    target = profile(375, 812)
    open_with(target, {"player_name": "기존", "affection": 21, "exp": 15})
    target.click('.slots [data-save="1"]')
    target.click('.slots [data-save="2"]')
    original = saved(target)
    preview = target.locator("[data-preview-backup]")
    error = target.locator("[data-backup-error]")
    for invalid in (b"{", json.dumps({**backup, "version": 999}).encode(),
                    json.dumps({**backup, "auto": "broken"}).encode(),
                    json.dumps({**backup, "slots": [first, None, "broken"]}).encode()):
        # Reopen so a previous error message cannot satisfy the next assertion.
        target.reload()
        target.click(".h-top [data-save]")
        expect(error).to_be_hidden()
        upload(target, invalid)
        expect(error).to_be_visible()
        expect(preview).to_be_hidden()
        assert saved(target) == original

    upload(target, content)
    expect(preview).to_be_visible()
    assert saved(target) == original
    target.click("[data-cancel-backup]")
    expect(preview).to_be_hidden()
    assert saved(target) == original
    upload(target, content)
    expect(preview).to_be_visible()
    target.click("[data-restore]")
    expect(target.locator(".slots")).to_be_hidden()

    def verify():
        auto, one, two, three = saved(target)
        assert without_timestamp(auto) == without_timestamp(backup["auto"])
        assert without_timestamp(one) == without_timestamp(first)
        assert two == original[2], "An empty backup slot erased the existing slot"
        assert without_timestamp(three) == without_timestamp(third)

    verify()
    target.reload()
    target.click(".h-top [data-save]")
    verify()
    # Save the loaded in-memory state to verify deserialization, not just storage.
    with target.expect_download() as second_download:
        target.click("[data-export]")
    repeated = json.loads(second_download.value.path().read_text(encoding="utf-8-sig"))
    for key, value in progress.items():
        assert repeated["auto"][key] == value, key
    assert not errors, errors
    target.close()
    print("Backup export, invalid files, preview, cancellation, restore, reload and re-export OK")


if __name__ == "__main__":
    with ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=str(DOCS))) as server, sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv("YEZE_BROWSER"))
        Thread(target=server.serve_forever, daemon=True).start()
        try:
            run(browser, f"http://127.0.0.1:{server.server_port}/#/")
        finally:
            browser.close()
            server.shutdown()
