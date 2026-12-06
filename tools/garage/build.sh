#!/usr/bin/env bash
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
site="$(cd "$here/../.." && pwd)"
work="$(mktemp -d)"
[ -d "$here/node_modules" ] || npm --prefix "$here" install
"${BLENDER_PYTHON:-python3}" "$here/build_garage.py" -- "$work"
node "$here/optimize.mjs" "$work/garage-bay.glb" "$site/models/garage-bay.glb" 1
node "$here/optimize.mjs" "$work/garage-cruiser.glb" "$site/models/garage-cruiser.glb" 1
node "$here/optimize.mjs" "$site/models/heliotech-car.glb" "$site/models/garage-classified.glb" 0.15 z-up 0.02
NODE_PATH="$here/node_modules" "$here/node_modules/.bin/esbuild" "$site/js/src/garage-scene.js" --bundle --format=esm --minify --target=es2020 --log-level=warning --outfile="$site/js/garage-scene.js"
node "$here/poster.mjs"
