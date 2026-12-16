#!/bin/bash
set -eu
export HYPERFRAMES_BROWSER_PATH="${HYPERFRAMES_BROWSER_PATH:-$(which chromium)}"
node compose.mjs "$1"
node_modules/.bin/hyperframes render "$1/film" -o "$PWD/$1/visual.mp4" -w 1 --fps 24 --no-browser-gpu
cd "$1"
bash ../../mix.sh "$@"
