#!/usr/bin/env bash
# Runs the exact resolution gate on one tree. Usage: res-gate.sh <tree>
TREE="$1"
cd "$TREE" || exit 97
node scripts/ci/typescript-resolution.mjs --mode gate
RC=$?
echo "RESOLUTION_EXIT=$RC"
exit "$RC"
