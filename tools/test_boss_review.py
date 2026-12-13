"""Run after build_webapp.py with Python Playwright and Chromium installed."""
import json
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright

DOCS = Path(__file__).resolve().parents[1] / "docs"


class BrowserServer(ThreadingHTTPServer):
    # The default backlog of five can drop connections during parallel imports.
    request_queue_size = 64


class QuietHandler(SimpleHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'

    def handle(self):
        try:
            super().handle()
        except (ConnectionAbortedError, ConnectionResetError, BrokenPipeError):
            # Reload and navigation can cancel pending image requests.
            self.close_connection = True

    def log_message(self, *args):
        pass


def check(page, url, kind, questions):
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(f"{url}/#/boss/{kind}")
    page.wait_for_selector(".bchoices button", timeout=5000)

    def save():
        return page.evaluate("JSON.parse(localStorage.yeze_save_v1)")

    def answer(index, expected=None):
        page.keyboard.press(str(index + 1))
        if expected:
            assert expected in page.locator(".ex-b .choice-note").inner_text()
        page.keyboard.press("Enter")

    original = []
    for q in questions:
        original.append(page.locator(".bchoices button span:last-child").all_text_contents())
        answer((q["answer_index"] + 1) % len(q["choices"]))
    assert len(save()["wrong_ids"]) == len(questions)
    assert page.locator(".rs-topics").is_visible()
    assert page.locator(".result").evaluate("el => el.scrollWidth <= el.clientWidth")
    page.click("[data-review]")
    for i, q in enumerate(questions):
        correct = q["answer_index"]
        labels = page.locator(".bchoices button span:last-child").all_text_contents()
        # Compare to the rendered choice in the original exam, including markup.
        pos = labels.index(original[i][correct])
        assert pos != correct
        picked = pos if i else (pos + 1) % len(labels)
        key = q["choices"][original[i].index(labels[picked])]
        answer(picked, q.get("choice_feedback", {}).get(key))

        if i:
            assert save()["answered_quizzes"][q["id"]]["chosen"] == correct
    assert save()["wrong_ids"] == [questions[0]["id"]]
    page.click("[data-review]")
    labels = page.locator(".bchoices button span:last-child").all_text_contents()
    answer(labels.index(original[0][questions[0]["answer_index"]]))
    state = save()
    assert not state["wrong_ids"] and not state["unlocked_cgs"]
    assert not state["cleared_routes"] and state["boss_best"][kind] == 0
    assert not page.locator("[data-review]").count()
    page.click("[data-retry]")
    target = (len(questions) * 7 + 9) // 10
    for i, q in enumerate(questions):
        answer((q["answer_index"] + (i >= target)) % len(q["choices"]))
    assert save()["boss_best"][kind] == target and len(save()["unlocked_cgs"]) == 1
    assert page.locator(".toast.heart").count() <= 1
    assert page.locator(".toast.rank").count() <= 1
    page.keyboard.press("Enter")
    assert not errors, errors
    print(kind, len(questions), "OK")


if __name__ == "__main__":
    with BrowserServer(("127.0.0.1", 0), partial(QuietHandler, directory=str(DOCS))) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=os.getenv('YEZE_BROWSER'))
        exams = json.loads((DOCS / "data/boss_battles.json").read_text(encoding="utf-8"))
        for i, (kind, questions) in enumerate(exams.items()):
            page = browser.new_page(viewport={"width": 375 if i % 2 else 1280, "height": 800})
            page.set_default_timeout(4000)
            check(page, f"http://127.0.0.1:{server.server_port}", kind, questions)
            page.close()
        browser.close()
        server.shutdown()
