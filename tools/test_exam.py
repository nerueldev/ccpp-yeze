"""Run against the built site in isolated Chromium profiles."""
import json
import os
import re
from functools import partial
from http.server import ThreadingHTTPServer
from threading import Thread

from playwright.sync_api import expect, sync_playwright
from test_boss_review import DOCS, QuietHandler


ROUTES = {"c_part1": "c_mid", "c_part2": "c_boss", "cpp_part1": "cpp_mid", "cpp_part2": "cpp_boss"}


def questions(rid):
    def read(name):
        return json.loads((DOCS / "data" / name).read_text(encoding="utf8"))

    route = read(f"route_{rid}.json")
    index = {}
    for chapter in route["chapters"]:
        index.update({q["id"]: q for q in chapter.get("quizzes", [])})
    for nodes in [route["opening"], *(ch.get("vn_nodes", []) for ch in route["chapters"])]:
        for node in nodes:
            if node.get("type") == "choice_quiz" and node.get("quiz_id"):
                index.setdefault(node["quiz_id"], node)
    index.update({q["id"]: q for q in read("boss_battles.json")[ROUTES[rid]]})
    return index


def normalized(text):
    text = re.sub(r"\[/?(?:b|code|color(?:=[^\]]+)?)\]", "", text)
    return re.sub(r"[\W_]+", "", text.replace("[lb]", "[").replace("[rb]", "]"))


def check(browser, base, rid, width, height, mistakes):
    index = questions(rid)
    errors = []
    page = browser.new_page(viewport={"width": width, "height": height}, reduced_motion="reduce")
    page.set_default_timeout(5000)
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("response", lambda r: errors.append(r.url) if r.status >= 400 else None)
    page.goto(base + "hub")
    page.wait_for_selector(".h-top")
    other = "c_part1" if rid == "c_part2" else "c_part2"
    seed = {"affection": 41, "exp": 80, "boss_best": dict.fromkeys(ROUTES.values(), 2),
            "unlocked_cgs": [other], "cleared_routes": [other],
            "answered_quizzes": {}, "wrong_ids": []}
    page.evaluate("d => localStorage.setItem('yeze_save_v1', JSON.stringify(d))", seed)
    page.reload()
    page.click("[data-exam]")
    page.wait_for_url(base + "exam")
    start = page.locator(f'[data-start="{rid}"]')
    cards = page.locator("article[data-qid]")
    score = page.locator("[data-score]")
    confirm = page.locator("[data-confirm]")

    def save():
        d = page.evaluate("JSON.parse(localStorage.yeze_save_v1)")
        for key in ("boss_best", "unlocked_cgs", "cleared_routes"):
            assert d[key] == seed[key], (rid, key, d[key])
        return d

    def ids(count):
        expect(cards).to_have_count(count)
        result = cards.evaluate_all("nodes => nodes.map(n => n.dataset.qid)")
        assert len(set(result)) == count and set(result) <= index.keys(), (rid, result)
        assert not cards.locator('[aria-pressed="true"]').count()
        return result

    def answer(qid, correct=True):
        q = index[qid]
        card = page.locator(f'article[data-qid="{qid}"]')
        k = (q["answer_index"] + (0 if correct else 1)) % len(q["choices"])
        choice = card.locator(f'button[data-choice="{k}"]')
        choice.click()
        expect(choice).to_have_attribute("aria-pressed", "true")
        expect(card.locator('[aria-pressed="true"]')).to_have_count(1)

    def submit(batch, wrong):
        page.click("[data-submit]")
        confirm.click()
        count = len(batch)
        for qid in batch:
            q = index[qid]
            selected = q["choices"][(q["answer_index"] + 1) % len(q["choices"])]
            reason = q.get("choice_feedback", {}).get(selected) if qid in wrong else None
            note = page.locator(f'article[data-qid="{qid}"] .choice-note')
            if reason:
                expect(note).to_contain_text(reason)
            else:
                expect(note).to_have_count(0)
        expect(score).to_contain_text(re.compile(rf"\b{count - len(wrong)}\s*/\s*{count}\b"))
        results = page.locator("article")
        expect(results).to_have_count(count)
        links = page.locator("[data-explain]")
        assert set(links.evaluate_all("xs=>xs.map(b=>+b.dataset.explain)")) == {
            n for n, qid in enumerate(batch, 1) if qid in wrong}
        if wrong:
            n = int(links.first.get_attribute("data-explain"))
            links.first.click()
            expect(page.locator("article:focus")).to_have_attribute("data-qid", batch[n-1])
        explanations = [normalized(t) for t in results.all_inner_texts()]
        for qid in batch:
            explanation = normalized(index[qid].get("explanation", ""))
            if explanation:
                assert any(explanation in t for t in explanations), (rid, qid, explanation)
        d = save()
        assert set(d["wrong_ids"]) == wrong
        for qid in batch:
            assert d["answered_quizzes"][qid]["correct"] == (qid not in wrong)

    start.click()
    first = ids(10)
    answer(first[0])
    if rid == "c_part1":
        # A partially filled paper must not persist answers or grant rewards.
        page.reload()
        page.wait_for_selector("[data-start],article[data-qid]")
        if not cards.count():
            start.click()
        first = ids(10)
        assert not save()["answered_quizzes"]
        answer(first[0])
        with page.expect_event("dialog") as pending:
            page.once("dialog", lambda dialog: dialog.accept())
            page.click("[data-exit]")
        assert pending.value.type == "confirm"
        page.wait_for_url(base + "hub")
        assert not save()["answered_quizzes"]
        page.click("[data-exam]")
        start.click()
        first = ids(10)

    wrong = set(first[:mistakes])
    for qid in first[:-1]:
        answer(qid, qid not in wrong)
    submit_button = page.locator("[data-submit]")
    if submit_button.is_enabled():
        submit_button.click()
    expect(page.locator("[data-missing]")).to_be_visible()
    assert not (confirm.is_visible() and confirm.is_enabled())
    assert not save()["answered_quizzes"]
    answer(first[-1])
    submit_button.click()
    expect(confirm).to_be_visible()
    page.click("[data-cancel]")
    expect(confirm).to_be_hidden()
    expect(cards.locator('[aria-pressed="true"]')).to_have_count(10)
    assert not save()["answered_quizzes"]
    submit(first, wrong)
    # A repeated activation of the confirmation cannot double-count attempts.
    confirm.evaluate("button => button.click()")
    snapshot = save()
    assert all(r["attempts"] == 1 for r in snapshot["answered_quizzes"].values())
    if rid == "c_part1":
        from test_backup import upload
        page.click("[data-report]")
        page.wait_for_selector(".overview")
        page.click('[data-range=""]')
        page.wait_for_selector(".awards")
        awards = page.locator(".awards").inner_text()
        page.click("[data-hub]")
        page.click(".h-top [data-save]")
        with page.expect_download() as download:
            page.click("[data-export]")
        fresh = browser.new_page(reduced_motion="reduce")
        fresh.set_default_timeout(4000)
        fresh.goto(base + "hub")
        fresh.click(".h-top [data-save]")
        upload(fresh, download.value.path().read_bytes())
        fresh.click("[data-restore]")
        fresh.reload()
        fresh.click("[data-report]")
        fresh.wait_for_selector(".awards")
        assert awards == fresh.locator(".awards").inner_text()
        restored = fresh.evaluate("JSON.parse(localStorage.yeze_save_v1)")
        for key in ("answered_quizzes", "wrong_ids", "affection", "exp", "boss_best", "unlocked_cgs"):
            assert snapshot[key] == restored[key]
        fresh.close()
        page.reload()
        page.click("[data-exam]")
        start.click()
        batch = ids(10)
        # Grade a new paper, keeping any earlier mistakes outside this paper.
        old = wrong - set(batch)
        wrong = set(batch[:mistakes])
        for qid in batch:
            answer(qid, qid not in wrong)
        page.click("[data-submit]")
        confirm.click()
        expect(score).to_be_visible()
        assert set(save()["wrong_ids"]) == old | wrong
    if wrong:
        page.click("[data-retry]")
        retry = ids(len(wrong))
        assert set(retry) == wrong
        for qid in retry:
            answer(qid)
        if rid == "c_part1":
            page.click("[data-submit]")
            confirm.click()
            expect(score).to_be_visible()
            assert set(save()["wrong_ids"]) == old
        else:
            submit(retry, set())
    expect(page.locator("[data-retry]")).to_be_hidden()
    page.reload()
    page.wait_for_selector("[data-start]")
    assert set(save()["wrong_ids"]) == (old if rid == "c_part1" else set())
    assert not errors, errors
    page.close()
    print(rid, width, height, "10 questions, confirmation, grading and persistence OK")


def run(browser, base):
    for rid, size, mistakes in zip(ROUTES, [(375, 812), (740, 360), (1280, 800), (360, 740)], [2, 0, 1, 0]):
        check(browser, base, rid, *size, mistakes)


if __name__ == "__main__":
    with ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=str(DOCS))) as server, sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv("YEZE_BROWSER"))
        Thread(target=server.serve_forever, daemon=True).start()
        try:
            run(browser, f"http://127.0.0.1:{server.server_port}/#/")
        finally:
            browser.close()
            server.shutdown()
