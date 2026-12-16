#!/bin/bash
set -eu
mkdir -p data/sample
cp sample.json data/sample/input.json
(cd data/sample && "${PYTHON:-python}" ../../speech.py)
bash render.sh data/sample 22 30
