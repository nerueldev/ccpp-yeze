"""Compile textbook samples without linking or executing them. Run in a VS developer shell or with GCC/Clang."""
import json
import os
from pathlib import Path
import shutil
import subprocess
import tempfile

data = Path(__file__).resolve().parents[1] / "godot_project" / "data"
compiler = os.environ.get("CXX") or shutil.which("c++") or shutil.which("cl")
if not compiler:
    raise SystemExit("Set CXX to a C++ compiler executable or use the Visual Studio developer shell")
msvc = Path(compiler).stem.lower() == "cl"
flags = ["/nologo", "/EHsc", "/Zs", "/utf-8", "/std:c++17", "/permissive-"] if msvc else ["-std=c++17", "-pedantic-errors", "-fsyntax-only"]
samples = json.loads((data / "codex.json").read_text(encoding="utf8"))["cpp_examples"]
errors = []
with tempfile.TemporaryDirectory() as tmp:
    for i, sample in enumerate(samples):
        source = Path(tmp) / f"sample{i}.cpp"
        source.write_text(sample["full_code"], encoding="utf8")
        result = subprocess.run([compiler, *flags, source.name], cwd=tmp, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, timeout=40)
        if result.returncode:
            errors.append(sample["id"])
            print(sample["id"], result.stdout.decode("mbcs" if os.name == "nt" else "utf8", errors="replace")[:700])
print(f"C++17 syntax check: {len(samples)-len(errors)}/{len(samples)} passed", errors)
raise SystemExit(bool(errors))
