"""C++17 textbook checks. --run executes trusted source in temporary directories."""
import argparse
from concurrent.futures import ThreadPoolExecutor
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import tempfile

INPUTS = {
    "Prac9-1": ["20000"], "Prac9-2": ["10"],
    "과제2-3": ["1","1","1","2","1","3","3","2","1","3","4"],
    "10-13": ["30 -7 250 6 120"], "11-11": ["100","200"],
    "12-6": ["love","exit"], "Prac11-8": ["2","10","3","5"],
    "실습문제12-1": ["Hello C++;world"], "실습문제12-2": ["Today is 2026-12-14"],
    "13-4": ["15","5","12","-3","25","0","0"],
    "Prac13-3": ["2","8","4","10","0"], "Prac13-2": ["55","86","95","150","x"],
}


def cases(sample):
    key = sample["id"]
    expected = sample["expected_output"].strip()
    if key == "13-8":
        runs = expected.split("\n\n(다시 실행)\n")
        assert len(runs) == 3
        return [("bad", "나눗셈을 합니다. 두 개의 양의 정수를 입력하세요>>")] + [(s, text.replace(">>"+s+"\n", ">>", 1)) for s, text in zip(["2 5","200 -3","20 0"], runs)]
    if key in ("11-12", "12-3", "12-6", "Prac13-4") or key.startswith("14주차"):
        expected = expected.rsplit("\n(", 1)[0]
    inputs = INPUTS.get(key, [])
    # Transcripts include keyboard echo. Pipes do not.
    for value in inputs:
        pattern = r"((?:>>|베이스:|지수:)[ \t]*)" + re.escape(value) + r"(?=\n|$)\n?"
        expected, matched = re.subn(pattern, r"\1", expected, count=1)
        assert matched, f"Missing input {value!r} in transcript"
    if key == "Prac13-3":
        prompt = "0~9 사이의 정수 입력 >> "
        retry = prompt + "input fault 예외 발생, 계산할 수 없음\n"
        end = "프로그램을 종료합니다."
        return [("\n".join(inputs), expected),
                ("oops\n2\n3\n0", retry + prompt * 2 + "2x3=6\n" + prompt + end),
                ("", retry + end)]
    runs = [("\n".join(inputs), expected)]
    if key == "13-4":
        runs.append(("12\n?", "합을 입력하세요>>인원수를 입력하세요>>"))
    if key == "12-6":
        runs.append(("", "words.txt 파일을 읽었습니다.\n검색할 단어를 입력하세요>>프로그램을 종료합니다."))
    return runs


def normalize(text):
    return " ".join(text.replace("\a","").split())


def check(sample, compiler, msvc, run):
    key = sample["id"]
    flags = (["/nologo", "/EHsc", "/utf-8", "/std:c++17", "/permissive-"] if msvc
             else ["-std=c++17", "-pedantic-errors"])
    with tempfile.TemporaryDirectory() as tmp:
        source = Path(tmp) / "example.cpp"
        program = Path(tmp) / "sample.exe"
        code = sample["full_code"]
        if run:
            flags += ["/Fe:sample.exe"] if msvc else ["-pthread", "-o", program.name]
            if key in ("12-3", "Prac13-4"):
                code = code.replace(r"c:\\windows\\system.ini", "fixture.ini")
                content = sample["expected_output"].split("읽은 바이트")[0] if key == "12-3" else "x"*219
                with (Path(tmp) / "fixture.ini").open("wb") as f:
                    f.write(content.encode())
            if key == "12-6":
                words = "belove clove cloven foxglove glove love lovebird lovelorn plover pullover sloven Slovenia"
                (Path(tmp) / "words.txt").write_text("other\n" + words.replace(" ", "\n"), encoding="utf8")
        else:
            flags += ["/Zs"] if msvc else ["-fsyntax-only"]
        source.write_text(code, encoding="utf8")
        result = subprocess.run([compiler, *flags, source.name], cwd=tmp, stdout=subprocess.PIPE,
                                stderr=subprocess.STDOUT, timeout=40)
        if result.returncode:
            raise ValueError(result.stdout.decode("mbcs" if os.name == "nt" else "utf8", errors="replace")[:700])
        if not run:
            return
        for case in sample.get("input_cases", []):
            proc = subprocess.run([program], cwd=tmp, input=(case["stdin"] + "\n").encode(),
                                  capture_output=True, timeout=10, check=True)
            # Redirected keyboard input does not echo. Strip prompts on the first line.
            line = proc.stdout.decode("utf8").splitlines()[0]
            output = line.rsplit("지수:" if key == "Prac11-8" else ">>", 1)[-1]
            if normalize(output) != normalize(case["output"]):
                raise ValueError(f"input {case['stdin']!r}: {output!r} != {case['output']!r}")
        for stdin, expected in cases(sample):
            result = subprocess.run([program], cwd=tmp, input=(stdin+"\n").encode() if stdin else b"", capture_output=True, timeout=10, check=True)
            actual = result.stdout.decode("utf8")
            if key.startswith("14주차"):
                # Threads can interleave. Check milestones and join boundaries.
                phases = actual.split("[실습예제 2]")
                assert len(phases) == 2 and all(p.strip().endswith("모든 작업이 끝났습니다.") for p in phases)
                for reference, observed in zip(expected.split("[실습예제 2]"), phases):
                    # Separate cout insertions may even share a line, e.g. "1A".
                    if sorted("".join(reference.split())) != sorted("".join(observed.split())):
                        raise ValueError(repr(observed))
            elif sample.get("predict_output"):
                def visible_lines(text):
                    return [normalize(line) for line in text.splitlines() if normalize(line)]
                if stdin or visible_lines(expected) != visible_lines(actual):
                    raise ValueError(f"prediction lines differ: {expected!r}, got {actual!r}")
            elif normalize(expected) != normalize(actual):
                raise ValueError(f"expected {expected!r}, got {actual!r}")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--run", action="store_true", help="compile and run trusted examples, including input fixtures")
    args = parser.parse_args()
    compiler = os.environ.get("CXX") or shutil.which("c++") or shutil.which("cl")
    if not compiler:
        raise SystemExit("Set CXX to a C++ compiler executable or use the Visual Studio developer shell")
    msvc = Path(compiler).stem.lower() == "cl"
    data = Path(__file__).resolve().parents[1] / "godot_project" / "data"
    samples = json.loads((data / "codex.json").read_text(encoding="utf8"))["cpp_examples"]
    errors = []
    with ThreadPoolExecutor(max_workers=3) as pool:
        jobs = [(s["id"], pool.submit(check, s, compiler, msvc, args.run)) for s in samples]
        for key, job in jobs:
            if job.exception():
                errors.append(key)
                print(key, job.exception())
    mode = "execution" if args.run else "syntax"
    print(f"C++17 {mode} check: {len(samples)-len(errors)}/{len(samples)} passed", errors)
    raise SystemExit(bool(errors))


if __name__ == "__main__":
    main()
