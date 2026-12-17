#!/bin/zsh
# Render parity (README "Render parity"): the native scene against the web
# game's own frames. `--web` first recaptures parity/web by stepping the real
# page in Chrome (Vite + system Chrome, GPU WebGL2) — do that after any
# art.js / index.jsx change.
set -e
cd "${0:A:h}/.."
if [[ "$1" == "--web" ]]; then node scripts/webframes.mjs; fi
swift build -q -c release --product ssx-render
.build/release/ssx-render frames
.build/release/ssx-render compare
