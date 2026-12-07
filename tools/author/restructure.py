"""Regroup the legacy (pre-v2) chapters by exam scope and renumber them.

  C Part.1   중간 (1~7주차)   -> c_part1.py (new chapters)
  C Part.2   기말 (9~14주차)  -> legacy c_ch2..c_ch9 renumbered Ch.1..Ch.8
  C++ Part.1 중간 (1~7주차)   -> cpp_part1.py (new Ch.1~5 + legacy chap9 as Ch.6)
  C++ Part.2 기말 (9~14주차)  -> legacy chap10..chap14 renumbered Ch.1..Ch.5

Run order: c_part1.py, cpp_part1.py, restructure.py (this also refreshes routes.json).
"""
import re
from vnlib import fmt, legacy, load, save

C_FINAL = [  # id, short, title, (textbook, week)
    ("c_ch2", "Ch.1 배열·정렬·탐색", "Ch.1 배열 · 2차원 배열 · 선택정렬 · 이진탐색", "C익스프레스 10장 · 9주차"),
    ("c_ch3", "Ch.2 포인터(1) *p++", "Ch.2 포인터 기초 & *p++ 4종 완전 정복", "C익스프레스 11장 · 10주차"),
    ("c_ch4", "Ch.3 포인터(2) 함수·**", "Ch.3 포인터 응용: swap · 배열=포인터 · 이중포인터", "C익스프레스 11·14장 · 10주차"),
    ("c_ch5", "Ch.4 문자열", "Ch.4 문자열: 널문자 · char[] vs char* · string.h", "C익스프레스 12장 · 11주차"),
    ("c_ch6", "Ch.5 구조체·union·enum", "Ch.5 구조체 · 공용체(union) · 열거형(enum) · typedef", "C익스프레스 13장 · 12주차"),
    ("c_ch7", "Ch.6 텍스트 파일", "Ch.6 텍스트 파일 입출력: fopen 모드 · EOF · while(!feof) 함정", "C익스프레스 16장 · 13주차"),
    ("c_ch8", "Ch.7 이진파일·fseek", "Ch.7 이진 파일(fread/fwrite) & 임의 접근(fseek/ftell/rewind)", "C익스프레스 16장 · 13주차"),
    ("c_ch9", "Ch.8 동적할당·리스트", "Ch.8 동적 메모리 할당 & 2차원 동적배열 · 연결 리스트", "C익스프레스 17장 · 14주차"),
]
CPP_FINAL = [  # id, short, title, old chap no, new week label, textbook
    ("chap10", "Ch.1 상속", "Ch.1 상속", 10, "9주차", "명품 C++ 8장"),
    ("chap11", "Ch.2 가상 함수·추상 클래스", "Ch.2 가상 함수와 추상 클래스", 11, "10주차", "명품 C++ 9장"),
    ("chap12", "Ch.3 템플릿·STL", "Ch.3 템플릿과 표준 템플릿 라이브러리(STL)", 12, "11주차", "명품 C++ 10장"),
    ("chap13", "Ch.4 입출력·파일", "Ch.4 C++ 입출력 시스템과 파일 입출력", 13, "12~13주차", "명품 C++ 11~12장"),
    ("chap14", "Ch.5 예외 처리", "Ch.5 예외 처리와 C 언어와의 링크 지정", 14, "14주차", "명품 C++ 13장"),
]


def walk(o, fn):
    if isinstance(o, dict):
        return {k: walk(v, fn) for k, v in o.items()}
    if isinstance(o, list):
        return [walk(v, fn) for v in o]
    if isinstance(o, str):
        return fn(o)
    return o


def number_cards(ch):
    """Prefix card titles with 1., 2., ... and keep the VN note titles in step."""
    for i, c in enumerate(ch["cards"]):
        base = re.sub(r"^\d+\.\s*", "", c["title"])
        c["title"] = f"{i + 1}. {base}"
    for n in ch["vn_nodes"]:
        t = n.get("card_title", "")
        if not t:
            continue
        core = re.sub(r"^\d+\.\s*", "", t)
        core = re.sub(r"^(필수 )?", "", core)
        for c in ch["cards"]:
            ctitle = re.sub(r"^\d+\.\s*(필수 )?", "", c["title"])
            if ctitle.startswith(core[:10]) or core.startswith(ctitle[:10]):
                n["card_title"] = c["title"]
                break
    return ch


def relabel_cpp(ch, old_no, short, title, week, book):
    def fn(s):
        s = re.sub(rf"Chap{old_no}\.\s*", short.split(" ")[0] + " ", s)
        s = s.replace(f"CHAP{old_no}", short).replace(f"{old_no}주차", week)
        return s
    ch = walk(ch, fn)
    ch["short"] = short
    ch["title"] = f"{title} ({book} · {week})"
    ch["subtitle"] = re.sub(r"^[^·]*·\s*교재 [^·]*·\s*", f"{book} · ", ch.get("subtitle", ""))
    return number_cards(ch)


def cpp_midterm_chap9():
    """Legacy chap9 (friend/operator, textbook 7장) becomes C++ Part.1 Ch.6."""
    ch = next(c for c in legacy("route_cpp_part1.v1.json")["chapters"] if c["id"] == "chap9")
    return relabel_cpp(ch, 9, "Ch.6 프렌드·연산자 중복", "Ch.6 프렌드와 연산자 중복", "7주차", "명품 C++ 7장")


def main():
    # C Part.2 (기말)
    src = {c["id"]: c for f in ("route_c_part1.v1.json", "route_c_part2.v1.json") for c in legacy(f)["chapters"]}
    chapters = []
    for cid, short, title, ref in C_FINAL:
        ch = dict(src[cid])
        ch["short"] = short
        ch["title"] = f"{title} ({ref})"
        chapters.append(number_cards(ch))
    r = load("route_c_part2.json")
    r["chapters"] = chapters
    r["tagline"] = "9~14주차 · 배열 · 포인터 · 문자열 · 구조체 · 파일 · 동적 할당"
    for n in r["opening"] + r["ending"]:
        if "text" in n:
            n["text"] = n["text"].replace("기말고사 끝날 때까지", "시험 끝날 때까지")
    save("route_c_part2.json", r)

    # C++ Part.2 (기말)
    src = {c["id"]: c for f in ("route_cpp_part1.v1.json", "route_cpp_part2.v1.json") for c in legacy(f)["chapters"]}
    chapters = [relabel_cpp(dict(src[cid]), no, short, title, week, book) for cid, short, title, no, week, book in CPP_FINAL]
    r = load("route_cpp_part2.json")
    r["chapters"] = chapters
    r["tagline"] = "9~14주차 · 상속 · 가상 함수 · 템플릿/STL · 입출력 · 예외 처리"
    o = r["opening"][0]
    o["text"] = fmt("드디어 마지막 루트야. 상속, 가상 함수, 템플릿, 파일 스트림, 그리고 [b][color=#f472b6]예외 처리[/color][/b]까지… 기말고사는 **전 범위 온라인 코딩**이니까 끝까지 같이 달리자!")
    o["expr"] = "determined"
    o["card_body"] = fmt("• Ch.1 상속 (8장)\n• Ch.2 가상 함수 · 추상 클래스 (9장)\n• Ch.3 템플릿 · STL (10장)\n• Ch.4 입출력 · 파일 (11~12장)\n• Ch.5 예외 처리 · extern \"C\" (13장)")
    save("route_cpp_part2.json", r)

    # routes.json metadata
    meta = load("routes.json")
    exams = {"c_part1": "중간고사", "c_part2": "기말고사", "cpp_part1": "중간고사", "cpp_part2": "기말고사"}
    for rm in meta["routes"]:
        rd = load(rm["file"].replace("res://data/", ""))
        rm["tagline"] = rd["tagline"]
        rm["exam"] = exams[rm["id"]]
        rm["chapter_count"] = len(rd["chapters"])
        rm["quiz_count"] = sum(len(c["quizzes"]) for c in rd["chapters"])
        rm["sim_count"] = sum(len(c["simulators"]) for c in rd["chapters"])
    save("routes.json", meta)
    for rm in meta["routes"]:
        print(rm["code"], rm["exam"], rm["chapter_count"], "ch", rm["quiz_count"], "q")


if __name__ == "__main__":
    main()
