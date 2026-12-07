#!/bin/bash
# Export the Web build into docs/ (served by GitHub Pages).
#   GODOT=/path/to/Godot_v4.7.2-stable tools/build_web.sh [outdir]
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
GODOT="${GODOT:-godot}"
OUT="${1:-$ROOT/docs}"
mkdir -p "$OUT"
cd "$ROOT/godot_project"
"$GODOT" --headless --import >/dev/null 2>&1 || true
"$GODOT" --headless --export-release "Web" "$OUT/index.html" 2>&1 | grep -E 'ERROR|SCRIPT ERROR|Parse Error' || true
# Loading screen art lives next to the page, not inside the pack.
cp web/*.jpg "$OUT/"
# Cache-bust the game data: same file name every build, new query each time.
BUILD_ID="$(sha1sum "$OUT/index.pck" | cut -c1-10)"
sed -i "s/__BUILD_ID__/$BUILD_ID/" "$OUT/index.html"
echo "built $OUT (pck $(stat -c %s "$OUT/index.pck") bytes, build $BUILD_ID)"
