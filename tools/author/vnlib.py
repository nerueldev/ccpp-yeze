"""Small authoring helpers for route JSON (the JSON files are the source of truth;
these scripts only (re)write the chapters they own).

Markup in text/card bodies:
  `code`      -> inline code (mono, mint)
  **bold**    -> emphasis (lilac)
  !!warn!!    -> warning emphasis (coral)
  {name}      -> player name (josa after it is fixed at runtime)
Card bodies: lines starting with "|" become tables, "• " lines become lists.

Every quiz may carry `prog` (a complete C/C++ program). verify() compiles and runs
it, and the stdout (whitespace-collapsed) must equal the answer choice.
"""
import json, os, re, subprocess, tempfile

SPEAKER = "C++ 예제쨩"


def fmt(s: str) -> str:
    s = re.sub(r"`([^`]+)`", lambda m: "[color=#34d399]" + m.group(1) + "[/color]", s)
    s = re.sub(r"\*\*(.+?)\*\*", r"[b][color=#f8fafc]\1[/color][/b]", s)
    s = re.sub(r"!!(.+?)!!", r"[b][color=#fb7185]\1[/color][/b]", s)
    return s


def card(title, body, badge="", warn=False, code=""):
    return {"title": title, "badge": badge, "warn": warn, "body_bbcode": fmt(body.strip()), "code": code.strip("\n")}


def say(text, expr, mood="explain", card=None, code=""):
    n = {"type": "dialogue", "speaker": SPEAKER, "mood": mood, "expr": expr, "text": fmt(text),
         "card_title": "", "card_body": "", "code": code.strip("\n")}
    if card:
        n["card_title"] = card["title"] + (f" [{card['badge']}]" if card["badge"] else "")
        n["card_body"] = card["body_bbcode"]
        if not code and card.get("code"):
            n["code"] = card["code"]
    return n


def quiz(qid, question, choices, answer, explanation, code="", prog=None, lang="c",
         correct="정답! 이 감각 그대로 시험장까지 가져가자 ♡",
         wrong="괜찮아, 지금 틀려본 게 시험장에선 안 틀리는 비결이야. 오답노트에 챙겨둘게!"):
    return {"id": qid, "type": "multiple_choice", "question": fmt(question), "code": code.strip("\n"),
            "choices": choices, "answer_index": answer, "answer_text": choices[answer],
            "explanation": fmt(explanation), "npc_correct": correct, "npc_wrong": wrong,
            "_prog": prog, "_lang": lang}


def ask(q, prompt, expr="thinking", expr_correct="excited", expr_wrong="teary"):
    """Inline VN quiz node that refers to a chapter quiz."""
    return {"type": "choice_quiz", "speaker": SPEAKER, "mood": "explain", "expr": expr,
            "expr_correct": expr_correct, "expr_wrong": expr_wrong,
            "prompt": fmt(prompt) + " " + q["question"], "quiz_id": q["id"], "code": q["code"],
            "choices": q["choices"], "answer_index": q["answer_index"], "explanation": q["explanation"],
            "react_correct": q["npc_correct"], "react_wrong": q["npc_wrong"]}


def chapter(cid, lang, short, title, subtitle, tip, cards, nodes, quizzes, sims):
    for i, c in enumerate(cards):
        c["index"] = i
    return {"id": cid, "lang": lang, "short": short, "title": title, "subtitle": subtitle, "tip": tip,
            "simulators": sims, "cards": cards, "quizzes": quizzes, "vn_nodes": nodes}


def _norm(s):
    return " ".join(s.split())


def verify(chapters):
    bad = 0
    for ch in chapters:
        for q in ch["quizzes"]:
            prog = q.pop("_prog", None)
            lang = q.pop("_lang", "c")
            if not prog:
                continue
            with tempfile.TemporaryDirectory() as td:
                ext = "c" if lang == "c" else "cpp"
                src = os.path.join(td, "q." + ext)
                exe = os.path.join(td, "q")
                open(src, "w").write(prog)
                cc = ["gcc", "-std=c11"] if lang == "c" else ["g++", "-std=c++17"]
                r = subprocess.run(cc + ["-w", src, "-o", exe, "-lm"], capture_output=True, text=True)
                if r.returncode != 0:
                    print("COMPILE FAIL", q["id"], r.stderr[:400]); bad += 1; continue
                out = subprocess.run([exe], capture_output=True, text=True, timeout=5).stdout
                want = q["choices"][q["answer_index"]]
                if _norm(out) != _norm(want):
                    print(f"MISMATCH {q['id']}: got {out!r} want {want!r}"); bad += 1
                others = [c for i, c in enumerate(q["choices"]) if i != q["answer_index"] and _norm(c) == _norm(out)]
                if others:
                    print("DUPLICATE CHOICE", q["id"]); bad += 1
    if bad:
        raise SystemExit(f"{bad} quiz problem(s)")
    print("quizzes verified")


def trace(sid, title, desc, code, scenarios=None, steps=None, done=None):
    d = {"id": sid, "title": title, "kind": "trace", "desc": desc, "code": code.strip("\n")}
    if scenarios:
        d["scenarios"] = scenarios
    else:
        d["steps"] = steps
    if done:
        d["done"] = done
    return d


def st(line, vars=None, out="", note=""):
    return {"line": line, "vars": vars or {}, "out": out, "note": note.replace("`", "").replace("**", "")}


DATA = os.path.join(os.path.dirname(__file__), "..", "..", "godot_project", "data")


def load(name):
    return json.load(open(os.path.join(DATA, name)))


def save(name, d):
    json.dump(d, open(os.path.join(DATA, name), "w"), ensure_ascii=False, indent=1)


LEGACY = os.path.join(os.path.dirname(__file__), "legacy")


def legacy(name):
    """Pre-restructure route files (kept so scripts can be re-run)."""
    return json.load(open(os.path.join(LEGACY, name)))


# Textbook example numbers ("예제 13-4") follow the book's chapter numbering, which
# no longer matches the course weeks. The story names the source instead.
_REF_FIXED = [
    ("예제 13-4에서 합 12, 인원수 -3을 입력했을 때 출력되는 것은?",
     "인원수 n이 0 이하이면 throw n 하는 평균 계산 코드에 합 12, 인원수 -3을 입력하면 출력은?"),
    ("예제 12-6 핵심을", "라인 단위 읽기 핵심을"), ("예제 12-4에서도 썼지", "파일 복사 예제에서도 썼지"),
    ("실습 9-1의", "앞 실습의"), (" (슬라이드 실행 결과와 달라짐)", ""),
    ("예제 13-1  →", "① 대처 없음 버전  →"), ("예제 13-2  →", "② 리턴값 -1 버전  →"),
    ("예제 13-3  →", "③ bool 리턴 버전  →"), ("예제 13-5  →", "④ 예외 처리 버전  →"),
]
_REF_RE = [
    (re.compile(r"(필수|지정) 예제 (?:Prac)?\d{1,2}-\d{1,2}"), r"\1 예제"),
    (re.compile(r"\s*\(\d{1,2}-\d → \d{1,2}-\d\)"), ""),
    (re.compile(r"\s*\(예제 \d{1,2}-\d{1,2}\)"), ""),
    (re.compile(r"\s*→\s*예제 \d{1,2}-\d{1,2}"), ""),
    (re.compile(r"예제 \d{1,2}-\d{1,2}에서 "), ""),
]
_AVG_CODE = """try {
    if (n <= 0) throw n;
    else average = sum / n;
}
catch (int x) {
    cout << "예외 발생!! " << x << "으로 나눌 수 없음" << endl;
    continue;
}
cout << "평균 = " << average << endl;"""
_REF_SKIP = {"id", "quiz_id", "sim_id", "example_ids", "code", "prog", "full_code"}


def strip_refs(o, key=""):
    """Remove textbook example numbers from player-facing text (ids and code are kept)."""
    if isinstance(o, dict):
        o = {k: (v if k in _REF_SKIP else strip_refs(v, k)) for k, v in o.items()}
        if o.get("question", "").startswith("인원수 n이 0 이하이면 throw n") and not o.get("code"):
            o["code"] = _AVG_CODE
        return o
    if isinstance(o, list):
        return [strip_refs(v, key) for v in o]
    if isinstance(o, str):
        for a, b in _REF_FIXED:
            o = o.replace(a, b)
        for rx, rep in _REF_RE:
            o = rx.sub(rep, o)
        return o
    return o
