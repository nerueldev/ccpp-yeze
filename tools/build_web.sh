#!/bin/bash
# Export the Godot Web build into docs/legacy (the previous version, kept
# as a fallback). The main site in docs/ is built by tools/build_webapp.py.
#   GODOT=/path/to/Godot_v4.7.2-stable tools/build_web.sh [outdir]
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
GODOT="${GODOT:-godot}"
OUT="${1:-$ROOT/docs/legacy}"
mkdir -p "$OUT"
cd "$ROOT/godot_project"
"$GODOT" --headless --import >/dev/null 2>&1 || true
"$GODOT" --headless --export-release "Web" "$OUT/index.html" 2>&1 | grep -E 'ERROR|SCRIPT ERROR|Parse Error' || true
# Loading screen art lives next to the page, not inside the pack.
cp web/*.jpg "$OUT/"
# Cache-bust the game data: same file name every build, new query each time.
BUILD_ID="$(sha1sum "$OUT/index.pck" | cut -c1-10)"
sed -i "s/__BUILD_ID__/$BUILD_ID/" "$OUT/index.html"
# No offline worker here: the site root has its own (it retires the old one).
sed -i 's|"serviceWorker":"index.service.worker.js"|"serviceWorker":""|' "$OUT/index.html"
rm -f "$OUT/index.service.worker.js"
echo "built $OUT (pck $(stat -c %s "$OUT/index.pck") bytes, build $BUILD_ID)"
