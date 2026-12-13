#!/usr/bin/env python3
"""Build the HTML/CSS/JS version of the game into docs/ (or another folder).

  python3 tools/build_webapp.py [outdir]

Only the paths this script writes are replaced, so docs/legacy (the Godot
build) and docs/openbook stay as they are.

Copies webapp/ sources, the game data (godot_project/data) and images, and
subsets the Korean and code fonts to woff2 so the page stays small.
Needs: pip install fonttools brotli
"""
import hashlib
import json
import os
import re
import shutil
import sys
import time
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "webapp"
GP = ROOT / "godot_project"
OUT = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else ROOT / "docs"
DOCS = ROOT / "docs"
# Paths this build owns inside OUT (everything else is left alone).
MANAGED = ["index.html", "index.service.worker.js", "css", "js", "data", "fonts", "icons", "assets"]

DATA_FILES = sorted((GP / "data").glob("*.json"))
ASSET_DIRS = ["assets/bg", "assets/cg", "assets/characters/yeje", "assets/characters/yeje/expr"]


def walk_strings(v, out, code_out, key=""):
    if isinstance(v, str):
        out.append(v)
        if key == "code":
            code_out.append(v)
    elif isinstance(v, list):
        for x in v:
            walk_strings(x, out, code_out, key)
    elif isinstance(v, dict):
        for k, x in v.items():
            walk_strings(x, out, code_out, k)


def ksx1001_hangul():
    """The 2,350 common Hangul syllables, so typed names render in Pretendard."""
    chars = []
    for hi in range(0xB0, 0xC9):
        for lo in range(0xA1, 0xFF):
            try:
                chars.append(bytes([hi, lo]).decode("euc-kr"))
            except UnicodeDecodeError:
                pass
    return "".join(chars)


def make_subset(src: Path, dst: Path, text: str):
    opts = subset.Options()
    opts.flavor = "woff2"
    opts.layout_features = ["*"]
    opts.name_IDs = ["*"]
    opts.notdef_outline = True
    # Preserve the source font timestamp so the same inputs keep their cache key.
    font = TTFont(str(src), recalcTimestamp=False)
    sub = subset.Subsetter(opts)
    sub.populate(text=text)
    sub.subset(font)
    dst.parent.mkdir(parents=True, exist_ok=True)
    font.flavor = "woff2"
    font.save(str(dst))


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    for name in MANAGED:
        p = OUT / name
        if p.is_dir():
            shutil.rmtree(p)
        elif p.exists():
            p.unlink()

    # 1) sources
    for p in SRC.rglob("*"):
        if p.is_file():
            d = OUT / p.relative_to(SRC)
            d.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(p, d)

    # 2) data + images
    texts, codes = [], []
    (OUT / "data").mkdir()
    for f in DATA_FILES:
        shutil.copy2(f, OUT / "data" / f.name)
        walk_strings(json.loads(f.read_text(encoding="utf-8")), texts, codes)
    for d in ASSET_DIRS:
        for p in (GP / d).iterdir():
            if p.is_file() and p.suffix.lower() in (".jpg", ".png", ".webp"):
                t = OUT / d / p.name
                t.parent.mkdir(parents=True, exist_ok=True)
                shutil.copy2(p, t)

    # 3) fonts
    ui = "".join(p.read_text(encoding="utf-8") for p in SRC.rglob("*") if p.suffix in (".js", ".html", ".css"))
    ascii_ = "".join(chr(c) for c in range(0x20, 0x7F))
    all_text = set("".join(texts) + ui + ascii_ + ksx1001_hangul() + "‘’“”…·•→←↑↓×÷≤≥≠♡♥")
    body = "".join(sorted(all_text))
    make_subset(GP / "assets/fonts/Pretendard-Regular.otf", OUT / "fonts/pretendard-400.woff2", body)
    make_subset(GP / "assets/fonts/Pretendard-Bold.otf", OUT / "fonts/pretendard-700.woff2", body)
    non_hangul_ui = "".join(c for c in set(ui) if not ("가" <= c <= "힣"))
    mono = "".join(sorted(set("".join(codes) + ascii_ + non_hangul_ui + "▾▼▶◀✓✗✕●◉◈‹›♡")))
    make_subset(GP / "assets/fonts/D2Coding.ttf", OUT / "fonts/d2coding.woff2", mono)

    # Site root as seen from the page: where openbook/ and legacy/ live.
    try:
        rel = Path(os.path.relpath(DOCS, OUT)).as_posix()
    except ValueError:
        rel = "."
    base = "" if rel == "." else rel + "/"

    # The old address of this version (docs/v2) now just forwards here.
    if OUT == DOCS:
        v2 = DOCS / "v2"
        if v2.exists():
            shutil.rmtree(v2)
        v2.mkdir()
        (v2 / "index.html").write_text(
            '<!DOCTYPE html><meta charset="utf-8"><title>C/C++ Yeze</title>'
            '<script>location.replace("../" + location.hash)</script>'
            '<a href="../">C/C++ Yeze로 이동</a>\n', encoding="utf-8")

    # 4) cache busting: one id for the whole build
    h = hashlib.sha1()
    owned = [p for name in MANAGED for p in ([OUT / name] if (OUT / name).is_file() else sorted((OUT / name).rglob("*")))]
    for p in owned:
        if p.is_file():
            h.update(p.read_bytes())
    build = h.hexdigest()[:10]
    for p in list((OUT / "js").glob("*.js")) + [OUT / "index.html"]:
        s = p.read_text(encoding="utf-8")
        s = re.sub(r"""(from\s+['"]\./[\w-]+\.js)(['"])""", r"\1?v=" + build + r"\2", s)
        s = re.sub(r"""(import\(\s*['"]\./[\w-]+\.js)(['"])""", r"\1?v=" + build + r"\2", s)
        s = s.replace("__BUILD__", build).replace("__BASE__", base)
        for attempt in range(4):
            try:
                p.write_text(s, encoding="utf-8")
                break
            except OSError:
                if attempt == 3:
                    raise
                time.sleep(0.15)

    size = sum(p.stat().st_size for name in MANAGED for p in ([OUT / name] if (OUT / name).is_file() else (OUT / name).rglob("*")) if p.is_file())
    print(f"built {OUT} ({size / 1048576:.1f} MB, build {build})")


if __name__ == "__main__":
    main()
