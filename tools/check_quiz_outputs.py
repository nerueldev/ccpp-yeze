"""Compile and run selected trusted C17/C++17 quiz fragments, one process per question."""
from concurrent.futures import ThreadPoolExecutor
import json
import os
from pathlib import Path
import shutil
import subprocess
import tempfile

DATA = Path(__file__).resolve().parents[1] / "godot_project/data"

C = """cm1_1 cm1_2 cm1_4 cm1_5 cm2_1 cm2_2 cm2_4 cm2_5 q1_2
cm3_1 cm3_2 cm3_3 cm4_1 cm4_2 cm4_3 cm4_4 cm4_5 cm5_1 cm5_4 cm5_5
q1_1 cm6_2 cm6_3 q1_3 cm6_5 c2_intro_heart q2_1 q3_1 q7_1 q8_1 b02 b04 b11 b12""".split()
C += [f"cmid_{i:02d}" for i in range(1, 14)]
CPP = """cpm1_1 cpm1_2 cpm1_3 cpm1_5 cpm2_1 cpm2_4 cpm3_1 cpm3_3 cpm3_4 cpm3_5
cpm4_1 cpm4_2 cpm4_3 cpm4_5 cpm5_2 cpm5_3 cppmid_01 cppmid_03 cppmid_06
cppmid_08 cppmid_09 cppmid_11 cppmid_12 chap12_q6 chap14_q3
cpp_boss_1_3 cpp_boss_2_2 cpp_boss_3_1 cpp_boss_3_3 cpp_boss_4_2
cpp_boss_4_3 cpp_boss_5_2 cpp_boss_6_1 cpp_boss_6_2""".split()

# Invoke functions as described in prompts and supply missing context for snippets.
CALLS = {
    "q1_1": "sub(); sub(); sub();",
    "cm6_2": "f(3);",
    "q1_3": "print_bin(9);",
    "cmid_13": 'printf("%d", fact(5));',
    "b04": 'int a[16] = {0}; printf("%d", search(a, 1));',
}
BODY_START = {
    "cpm4_1": "int x = 1", "cpm4_2": "char s[] =", "cpm5_2": "cout << f(",
    "cppmid_09": "int n = 5", "cppmid_11": "cout << add(", "cppmid_12": "A x, y;",
}
STDIN = {"cpm1_1": "Kim Yeze\n", "cpp_boss_5_2": "9\n", "chap14_q3": "12 -3\n"}


def questions():
    def read(name):
        return json.loads((DATA / name).read_text(encoding="utf8"))

    for group in read("boss_battles.json").values():
        yield from group
    for file in DATA.glob("route_*.json"):
        route = read(file.name)
        for chapter in route["chapters"]:
            yield from chapter["quizzes"]
        yield from (n for n in route["opening"] if n.get("quiz_id"))


def program(key, code):
    if "int main(" in code:
        return code
    prefix = ""
    if key in CALLS:
        prefix, code = code, CALLS[key]
    elif key in BODY_START:
        start = code.index(BODY_START[key])
        prefix, code = code[:start], code[start:]
    elif "\n...\n" in code:
        prefix, code = code.split("\n...\n")
    elif key == "q1_2":
        code += '\nprintf("r1 = %d, x = %d", r1, x);'
    elif key == "q2_1":
        code += '\nprintf("%d", s[4]);'
    elif key == "q3_1":
        code += '\nprintf("v = %d, *p = %d", v, *p);'
    elif key in ("q7_1", "q8_1"):
        code = 'FILE *fp = tmpfile(); if (!fp) return 1; fputs("ABCD\\nE", fp); rewind(fp);\n' + code
        if key == "q8_1":
            code += '\nprintf("%zu", n);'
    elif key == "b11":
        code = 'FILE *fp = tmpfile(); if (!fp) return 1; fputs("10 30\\n", fp); rewind(fp);\n' + code
    elif key == "b12":
        start = code.index("fseek(")
        code = (code[:start] + "Student records[] = {{1},{2},{3}};\n"
                "FILE *fp = tmpfile(); if (!fp) return 1;\n"
                "if (fwrite(records, sizeof(Student), 3, fp) != 3) return 1;\n"
                + code[start:] + '\nprintf("%d", s.id);')
    return prefix + "\nint main(void) {\n" + code + "\nreturn 0;\n}\n"


def check(key, quiz, compiler, cpp):
    msvc = Path(compiler).stem.lower() == "cl"
    header = ("#include <iostream>\n#include <string>\nusing namespace std;\n" if cpp
              else "#include <stdio.h>\n#include <math.h>\n")
    with tempfile.TemporaryDirectory() as tmp:
        src = Path(tmp) / ("quiz.cpp" if cpp else "quiz.c")
        src.write_text(header + program(key, quiz["code"]), encoding="utf8")
        exe = Path(tmp) / ("quiz.exe" if os.name == "nt" else "quiz")
        standard = "c++17" if cpp else "c17"
        flags = (["/nologo", "/utf-8", "/EHsc", "/std:" + standard, "/Fe:" + exe.name] if msvc
                 else ["-std=" + standard, "-pedantic-errors", "-o", exe.name])
        cmd = [compiler, *flags, src.name]
        if not msvc and not cpp:
            cmd.append("-lm")
        built = subprocess.run(cmd, cwd=tmp, capture_output=True, timeout=45)
        if built.returncode:
            raise ValueError((built.stdout + built.stderr).decode(errors="replace")[-600:])
        result = subprocess.run([str(exe)], cwd=tmp, input=STDIN.get(key, ""), capture_output=True,
                                encoding="utf8", check=True, timeout=4)
        actual = result.stdout.strip()
        expected = quiz["choices"][quiz["answer_index"]].strip()
        if key == "q7_1":
            actual = actual.replace("\n", "\\n")
        if key in ("b02", "cmid_09"):
            actual = str(actual.count("*")) + ("개" if key == "b02" else "")
        if key == "cpm4_3":
            actual = str(actual.count("C")) + "번"
        if actual != expected:
            raise ValueError(f"expected {expected!r}, got {actual!r}")


def main():
    cc = os.environ.get("CC") or shutil.which("cc") or shutil.which("cl")
    cxx = os.environ.get("CXX") or shutil.which("c++") or shutil.which("cl")
    if not cc or not cxx:
        raise SystemExit("Set CC and CXX or run from a Visual Studio developer shell")
    bank = {q.get("id") or q["quiz_id"]: q for q in questions()}
    with ThreadPoolExecutor(max_workers=3) as pool:
        jobs = {k: pool.submit(check, k, bank[k], cxx if k in CPP else cc, k in CPP) for k in C + CPP}
        errors = {k: j.exception() for k, j in jobs.items() if j.exception()}
    for key, error in errors.items():
        print(key, error)
    print(f"Quiz outputs: {len(jobs)-len(errors)}/{len(jobs)} passed")
    raise SystemExit(bool(errors))


if __name__ == "__main__":
    main()
