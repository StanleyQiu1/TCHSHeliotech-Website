#!/usr/bin/env bash
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
vendor="$(cd "$here/../../js/vendor" && pwd)"
[ -d "$here/node_modules" ] || npm --prefix "$here" install
"$here/node_modules/.bin/esbuild" "$vendor/model-viewer-4.4.0.min.js" --bundle --format=esm --minify --target=es2020 --log-level=warning "--alias:three=$vendor/three-0.183.0.module.min.js" --outfile="$vendor/viewer-4.4.0.min.js"
