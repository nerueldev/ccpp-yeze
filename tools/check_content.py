"""Check authored Yeze data and cross-references without changing any files.

Run python tools/check_content.py [--built] from any directory. The optional
flag also compares deployed JSON with the source. This checks answer keys
and their copies, not the semantics of C/C++ programs or explanations.
"""
import argparse
import json
import re
import sys
from collections import Counter
from check_quiz_outputs import C, CPP
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
GP = ROOT / "godot_project"
DOCS = ROOT / "docs"
JS = ROOT / "webapp/js"


def require(valid, message):
    if not valid:
        raise ValueError(message)


def unique(items, where):
    require(isinstance(items, list) and items, f"{where}: expected non-empty list")
    result = {}
    for item in items:
        key = item["id"]
        require(isinstance(key, str) and key.strip() and key not in result,
                f"{where}: missing or duplicate ID {key!r}")
        result[key] = item
    return result


def validate(built):
    counts = Counter()
    files = set()
    questions = {}
    chapters = {}
    cards = {}
    examples = {}
    simulators = set()
    data_js = (JS / "data.js").read_text(encoding="utf8")
    sims_js = (JS / "sims.js").read_text(encoding="utf8")
    faces = set(re.findall(r"['\"](\w+)['\"]", data_js.split("EXPRESSIONS =", 1)[1].split("]", 1)[0]))
    builders = set(re.findall(r"\w+", sims_js.split("BUILDERS =", 1)[1].split("}", 1)[0]))
    bosses = dict(re.findall(r"(\w+):\s*\{[^{}]*?route:\s*['\"](\w+)['\"]", data_js))
    require(faces and builders and bosses, "Missing JS registries")

    def read(name):
        files.add(name)
        source = json.loads((GP / "data" / name).read_text(encoding="utf8"))
        if built:
            deployed = json.loads((DOCS / "data" / name).read_text(encoding="utf8"))
            require(source == deployed, f"{name}: stale build")
        return source

    def asset(path):
        for base in ([GP, DOCS] if built else [GP]):
            require((base / path).is_file(), f"Missing {base / path}")

    def quiz(q, owner, story=False):
        key = q["quiz_id" if story else "id"]
        context = f"{owner}/{key}"
        prompt = q["prompt" if story else "question"]
        options, index = q["choices"], q["answer_index"]
        require(key.strip() and prompt.strip() and q["explanation"].strip(), f"{context}: empty text")
        require(isinstance(options, list) and len(options) >= 2 and all(x.strip() for x in options)
                and len(set(options)) == len(options), f"{context}: invalid choices")
        require(type(index) is int and 0 <= index < len(options), f"{context}: invalid answer index")
        for result in ("correct", "wrong"):
            field = ("react_" if story else "npc_") + result
            require(q.get(field, "").strip(), f"{context}: missing {field}")
        if not story:
            if key not in C and key not in CPP or "choice_feedback" in q:
                feedback = q.get("choice_feedback")
                require(isinstance(feedback, dict) and set(feedback) == set(options) - {options[index]},
                        f"{context}: wrong choice feedback keys")
                require(all(isinstance(x, str) and x.strip() for x in feedback.values()),
                        f"{context}: missing feedback text")
                counts["choice notes"] += len(feedback)
            require(q["answer_text"] == options[index], f"{context}: answer mismatch")
        if key in questions:
            chapter, original = questions[key]
            require(story and chapter == owner and "id" in original, f"{context}: duplicate question ID")
            for result in ("correct", "wrong"):
                require(q["react_" + result] == original["npc_" + result],
                        f"{context}: story mismatch in {result} feedback")
            for field in ("choices", "answer_index", "code", "explanation"):
                require(q.get(field) == original.get(field), f"{context}: story mismatch in {field}")
        else:
            questions[key] = owner, q

    def nodes(items, owner):
        require(items, f"{owner}: missing story")
        for n in items:
            counts["nodes"] += 1
            for field in ("expr", "expr_correct", "expr_wrong"):
                if n.get(field):
                    require(n[field] in faces, f"{owner}: unknown {field} {n[field]}")
            if n["type"] == "choice_quiz":
                quiz(n, owner, story=True)
                counts["story quizzes"] += 1
            else:
                require(n["type"] == "dialogue" and n["text"].strip(), f"{owner}: invalid story node")

    for face in faces:
        asset(f"assets/characters/yeje/expr/{face}.png")
    meta = read("routes.json")
    for book in meta["openbooks"]:
        require((DOCS / book["url"]).is_file(), f"Missing {book['url']}")
    routes = unique(meta["routes"], "routes")
    require(set(bosses.values()) == set(routes), "Boss to route mapping mismatch")
    for rid, route in routes.items():
        full = read(Path(route["file"]).name)
        for field in ("id", "title", "code", "lang", "bg", "cg", "cg_title"):
            require(full[field] == route[field], f"{rid}: inconsistent {field}")
        for field in ("bg", "cg"):
            asset(route[field].removeprefix("res://"))
        nodes(full["opening"], rid + "/opening")
        nodes(full["ending"], rid + "/ending")
        group = unique(full["chapters"], rid)
        require(route["chapter_count"] == len(group), f"{rid}: chapter count mismatch")
        for field, key in [("quiz_count", "quizzes"), ("sim_count", "simulators")]:
            require(route[field] == sum(len(c[key]) for c in group.values()), f"{rid}: {field} mismatch")
        for cid, chapter in group.items():
            require(cid not in chapters and chapter["lang"] == route["lang"], f"{cid}: chapter conflict")
            chapters[cid] = chapter
            for q in unique(chapter["quizzes"], cid).values():
                quiz(q, cid)
                counts["practice"] += 1
            nodes(chapter["vn_nodes"], cid)
            require(chapter["cards"], f"{cid}: no cards")
            for i, card in enumerate(chapter["cards"], 1):
                if chapter["lang"] == "C":
                    cards[f"{cid}_c{i}"] = cid, card
            for key in chapter.get("example_ids", []):
                require(key not in examples, f"{cid}: duplicate example {key}")
                examples[key] = cid
            for sid, sim in unique(chapter["simulators"], cid).items():
                require(sid not in simulators, f"{cid}: duplicate simulator {sid}")
                simulators.add(sid)
                if sim.get("kind") != "trace":
                    require(sid in builders, f"{cid}: unknown simulator {sid}")
                    continue
                lines = sim["code"].splitlines()
                for scene in sim.get("scenarios") or [sim]:
                    require(scene["steps"], f"{sid}: empty trace")
                    for step in scene["steps"]:
                        line = step["line"]
                        require(type(line) is int and 1 <= line <= len(lines),
                                f"{sid}: trace line {line} outside code")
                        counts["trace steps"] += 1

    def signature(item):
        return (item.get("question") or item.get("prompt"), item.get("code") or "", tuple(item["choices"]))

    seen_items = {signature(item) for _, item in questions.values()}
    exams = read("boss_battles.json")
    require(exams.keys() == bosses.keys(), "Boss list mismatch")
    for kind, items in exams.items():
        for q in unique(items, kind).values():
            quiz(q, kind)
            require(signature(q) not in seen_items, f"{q['id']}: repeated boss question")
            seen_items.add(signature(q))
            counts["boss questions"] += 1

    codex = read("codex.json")
    c_cards = unique(codex["c_cards"], "C cards")
    cpp = unique(codex["cpp_examples"], "C++ examples")
    require(cards.keys() == c_cards.keys(), "Missing or extra C cards")
    require(examples.keys() == cpp.keys(), "Missing or extra C++ examples")
    for key, (cid, card) in cards.items():
        item = c_cards[key]
        require(item["chapter_id"] == cid and item["full_code"] == (card.get("code") or "")
                and all(item[k] == card[k] for k in ("title", "body_bbcode")),
                f"{key}: stale C card, run tools/author/codex.py")
    for key, item in cpp.items():
        require(item["chapter_id"] == examples[key] and item["line_explanations"],
                f"{key}: inconsistent C++ example")
        if "input_cases" in item:
            cases = item["input_cases"]
            require(not item.get("predict_output") and isinstance(cases, list) and cases,
                    f"{key}: choose exactly one prediction mode")
            require(all(isinstance(c, dict) and all(isinstance(c.get(k), str) and c[k].strip()
                        for k in ("stdin", "output", "hint")) and "\n" not in c["output"] for c in cases),
                    f"{key}: missing input, one-line result or hint")
            require(len({c["stdin"] for c in cases}) == len(cases), f"{key}: duplicate practice input")
            counts["input cases"] += len(cases)
        size = len(item["full_code"].splitlines())
        for note in item["line_explanations"]:
            for span in note["lines"].split(","):
                numbers = re.split(r"[-~–]", span)
                require(len(numbers) <= 2 and all(1 <= int(n) <= size for n in numbers),
                        f"{key}: invalid line reference {span}")
                counts["line references"] += 1
    require(files == {p.name for p in (GP / "data").glob("*.json")}, "Unreferenced JSON files")
    counts.update(routes=len(routes), chapters=len(chapters), simulators=len(simulators),
                  questions=len(questions), exams=len(exams), cards=len(cards), examples=len(cpp), faces=len(faces))
    return counts


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--built", action="store_true", help="also verify docs/ data and image paths")
    try:
        result = validate(parser.parse_args().built)
    except (OSError, ValueError, KeyError, AttributeError, TypeError, IndexError) as error:
        sys.exit(f"Content check failed: {error}")
    print("OK", ", ".join(f"{k}={v}" for k, v in result.items()))
