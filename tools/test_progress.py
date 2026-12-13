"""End-to-end checks for study records, filtering and review in a temporary profile."""
import json
import os
from functools import partial
from http.server import ThreadingHTTPServer
from threading import Thread

from playwright.sync_api import sync_playwright
from test_boss_review import DOCS, QuietHandler


def check(browser, base):
    page = browser.new_page(viewport={"width": 360, "height": 740}, reduced_motion="reduce")
    page.set_default_timeout(4000)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(base + "hub")
    page.click("[data-review]")
    page.click("[data-report]")
    page.wait_for_selector(".overview")
    assert page.locator(".breakdown button").count() == 25
    assert page.locator(".ring strong").inner_text() == "—"
    assert not page.locator(".earned").count()
    page.click('[data-range="cpp_part2"]')
    page.wait_for_selector('[data-range="cpp_part2"][aria-pressed="true"]')
    assert page.locator(".breakdown button").count() == 5

    data = json.loads((DOCS / 'data/route_c_part1.json').read_text(encoding='utf8'))
    qs = data["chapters"][0]["quizzes"]
    records = {q["id"]: {"chosen": (q["answer_index"] + 1) % len(q["choices"]), "correct": False}
               for q in qs}
    boss = json.loads((DOCS / 'data/boss_battles.json').read_text(encoding='utf8'))["cpp_boss"][0]
    records[boss["id"]] = {"chosen": boss["answer_index"], "correct": True}
    page.evaluate("""d => localStorage.setItem('yeze_save_v1', JSON.stringify(d))""",
                  {"answered_quizzes": records, "wrong_ids": [q["id"] for q in qs],
                   "exp": 30, "affection": 30})
    page.reload()
    page.wait_for_selector(".overview")
    assert page.locator(".ring strong").inner_text() == "100%"
    page.click('[data-range="c_part1"]')
    page.wait_for_selector('[data-range="c_part1"][aria-pressed="true"]')
    assert page.locator(".ring strong").inner_text() == "0%"
    page.click("[data-round]")

    def save():
        return page.evaluate("JSON.parse(localStorage.yeze_save_v1)")

    def answer(q, good):
        k = (q["answer_index"] + int(not good)) % len(q["choices"])
        page.click(f'[data-answer="{k}"]')
        assert page.locator("[data-answer]:enabled").count() == 0
        assert page.locator(".qfb.good" if good else ".qfb.bad").is_visible()
        reason = q.get("choice_feedback", {}).get(q["choices"][k])
        if reason:
            assert reason in page.locator(".choice-note").inner_text()
        else:
            assert not page.locator(".choice-note").count()
        page.click("[data-next]")

    for i, q in enumerate(qs):
        answer(q, i != 0)
    assert save()["wrong_ids"] == [qs[0]["id"]]
    page.click("[data-retry]")
    answer(qs[0], True)
    assert not save()["wrong_ids"]
    assert save()["exp"] == 105
    page.click("[data-report]")
    page.click('[data-range=""]')
    page.wait_for_selector('[data-range=""][aria-pressed="true"]')
    assert page.locator(".earned").count() == 2
    page.click('[data-goal="10"]')
    page.click('[data-equip="0"]')
    assert save()["activity"]["goal"] == 10
    assert save()["activity"]["title"] == "첫 컴파일"
    page.reload()
    page.wait_for_selector('[data-equip="0"][aria-pressed="true"]')
    page.click('[data-equip="0"]')
    assert not save()["activity"]["title"]
    page.click("[data-round]")
    answer(boss, True)
    before = save()
    assert before["exp"] == 105
    assert not before["cleared_routes"] and not before["unlocked_cgs"]
    assert not any(before["boss_best"].values())
    page.reload()
    page.wait_for_selector("[data-start]")
    assert save()["answered_quizzes"] == before["answered_quizzes"]
    assert all(r["level"] == 1 and r["due"] > 0 for r in before["answered_quizzes"].values())
    page.set_viewport_size({"width": 1280, "height": 800})
    page.click("[data-report]")
    page.wait_for_selector(".overview")
    assert page.locator(".ring strong").inner_text() == "100%"
    assert not errors, errors
    print("Report, route filter, legacy review, retries, achievements, rewards and reload OK")


if __name__ == "__main__":
    with ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=str(DOCS))) as server, sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv("YEZE_BROWSER"))
        Thread(target=server.serve_forever, daemon=True).start()
        try:
            check(browser, f"http://127.0.0.1:{server.server_port}/#/")
        finally:
            browser.close()
            server.shutdown()
