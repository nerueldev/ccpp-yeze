"""Build and verify the static game. Run from any working directory."""
import argparse
import os
from pathlib import Path
import shutil
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]


def run(*args):
    print("+", *args, flush=True)
    subprocess.run(args, cwd=ROOT, check=True, env={**os.environ, "PYTHONUTF8": "1"})


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--quick", action="store_true", help="skip Chromium tests")
    parser.add_argument("--examples", action="store_true", help="also compile and execute trusted C/C++ examples and quiz snippets")
    options = parser.parse_args()
    node = shutil.which("node")
    if not node:
        parser.error("Install Node.js 22.7+ and include it in PATH")
    python = sys.executable
    run(python, "-B", "tools/check_content.py")
    run(python, "-B", "tools/openbook/sync.py", "--check")
    run(node, "--check", "tools/openbook/reader.js")
    for path in sorted((ROOT / "webapp/js").glob("*.js")):
        run(node, "--check", path.relative_to(ROOT))
    run(node, "--test", *sorted((ROOT / "tools").glob("test_*.mjs")))
    if options.examples:
        run(python, "-B", "tools/check_quiz_outputs.py")
        run(python, "-B", "tools/check_examples.py", "--run")
    run(python, "-B", "tools/build_webapp.py")
    run(python, "-B", "tools/check_content.py", "--built")
    if not options.quick:
        for path in sorted((ROOT / "tools").glob("test_*.py")):
            run(python, "-B", path.relative_to(ROOT))
    print("Verification passed", "(without Chromium)" if options.quick else "(including Chromium)")


if __name__ == "__main__":
    try:
        main()
    except subprocess.CalledProcessError as error:
        print("Failed:", *error.cmd, file=sys.stderr)
        raise SystemExit(error.returncode)
