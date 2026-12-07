"""Rebuild codex.json labels from the current routes.
  - C cards: one entry per card of every C chapter (both parts)
  - C++ examples: keep the verified programs, relabel week/chapter from the routes
Run after the route scripts: python3 tools/author/codex.py
"""
import re
from vnlib import load, save

WEEK = {"chap9": "7주차", "chap10": "9주차", "chap11": "10주차", "chap12": "11주차", "chap13": "12~13주차", "chap14": "14주차"}


def strip(s):
    return re.sub(r"\[[^\]]*\]", "", s)


def main():
    d = load("codex.json")
    chapters = {}
    for rid in ("c_part1", "c_part2", "cpp_part1", "cpp_part2"):
        r = load(f"route_{rid}.json")
        for ch in r["chapters"]:
            chapters[ch["id"]] = (r, ch)

    cards = []
    for rid in ("c_part1", "c_part2"):
        r = load(f"route_{rid}.json")
        for ch in r["chapters"]:
            for i, c in enumerate(ch["cards"]):
                cards.append({
                    "id": f"{ch['id']}_c{i + 1}", "chapter_id": ch["id"],
                    "week": f"{r['code']} · {ch['short']}", "chapter_title": ch["title"],
                    "category": c.get("badge", "") or r.get("tagline", "")[:4], "is_exam_required": "True",
                    "title": c["title"], "summary": ch.get("subtitle", ""),
                    "full_code": c.get("code") or strip(c["body_bbcode"]), "body_bbcode": c["body_bbcode"],
                    "expected_output": ch.get("tip", ""),
                })
    d["c_cards"] = cards

    for e in d["cpp_examples"]:
        r, ch = chapters[e["chapter_id"]]
        e["week"] = WEEK.get(e["chapter_id"], e.get("week", ""))
        e["chapter_title"] = f"{r['code']} · {ch['title']}"
    save("codex.json", d)
    print(len(cards), "C cards,", len(d["cpp_examples"]), "C++ examples")


if __name__ == "__main__":
    main()
