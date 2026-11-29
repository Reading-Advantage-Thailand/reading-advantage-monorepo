#!/usr/bin/env bash
# GF batch runner: runs the GF driver for a list of (kind, workspace, side).
# Usage: run-gf-batch.sh <side> <kind> <ws1> <ws2> ...
set -o pipefail
side="$1"; kind="$2"; shift 2
for ws in "$@"; do
  python3 measure/tracks/typescript7_native_migration_20260710/evidence/phase3/trial/capture-tr5-gf.py \
    --kind "$kind" --workspace "$ws" --side "$side" || exit 1
done
