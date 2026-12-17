#!/usr/bin/env bash
# blender.sh — headless Blender wrapper for the shared model pipeline (#8313).
# Lanes use Blender to pull free-library assets down to the arcade's budgets
# (iPhone-sized GLB, ≤1024 px textures) and to derive texture sets from images.
#
#   scripts/blender.sh optimize_glb.py -- --in raw.glb --out lean.glb --tris 60000
#   scripts/blender.sh texturize.py   -- --in plate.png --outdir tex/ --size 512 --normal
#   scripts/blender.sh render.py      -- --in lean.glb --outdir preview/ --frames 8
#
# Recipe args pass through after `--` (Blender convention: they land in
# sys.argv). Recipes live in scripts/blender/*.py and are self-contained.
# Blender is found on PATH, else the macOS app bundle. Never run inside CI —
# this is a lane-side tool, like the rest of the pull rule in docs/MODELS.md.
set -euo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

usage() {
    echo "usage: scripts/blender.sh <recipe[.py]> [-- recipe-args...]"
    echo "recipes: $(ls "$HERE/blender"/*.py 2>/dev/null | xargs -n1 basename 2>/dev/null | tr '\n' ' ')"
    exit 2
}

[ $# -ge 1 ] || usage
RECIPE="$1"; shift
case "$RECIPE" in
    */*) ;;
    *.py) RECIPE="$HERE/blender/$RECIPE" ;;
    *)    RECIPE="$HERE/blender/$RECIPE.py" ;;
esac
[ -f "$RECIPE" ] || { echo "blender.sh: no recipe at $RECIPE" >&2; usage; }

BLENDER=""
if command -v blender >/dev/null 2>&1; then
    BLENDER="$(command -v blender)"
elif [ -x "/Applications/Blender.app/Contents/MacOS/Blender" ]; then
    BLENDER="/Applications/Blender.app/Contents/MacOS/Blender"
elif [ -x "/Applications/Blender/Contents/MacOS/Blender" ]; then
    BLENDER="/Applications/Blender/Contents/MacOS/Blender"
else
    echo "blender.sh: Blender not found — install it (blender.org) or put 'blender' on PATH" >&2
    exit 1
fi

exec "$BLENDER" -b --factory-startup --python "$RECIPE" -- "$@"