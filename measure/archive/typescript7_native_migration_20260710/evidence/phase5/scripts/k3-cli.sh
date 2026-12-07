#!/usr/bin/env bash
# K3 CLI proof job body (test-strategy.md 7a.7). Runs under heavy-run.sh at p2.
# Usage: k3-cli.sh <tree dir> <log path>
# It prints the tsc version of the tree, then `tsc --showConfig` in packages/types.
TREE="$1"
LOG="$2"
PNPM="corepack pnpm@11.8.0"
TMP="$(mktemp)"
{
  echo "GATE=K3"
  echo "START_EPOCH=$(date +%s)"
  echo "HEAVY_RUN_ACTIVE=${HEAVY_RUN_ACTIVE:-}"
  echo "HEAVY_PRIORITY=${HEAVY_PRIORITY:-}"
  echo "NODE_VERSION=$(node --version | sed 's/^v//')"
  echo "TREE_DIR=$TREE"
} > "$TMP"
cd "$TREE" || exit 1
VERSION="$(timeout 300 $PNPM exec tsc --version 2>&1)"
echo "TSC_VERSION=$VERSION" >> "$TMP"
cd "$TREE/packages/types" || exit 1
timeout 300 $PNPM exec tsc --showConfig -p tsconfig.json > "$TMP.cfg" 2>&1
RC=$?
echo "SHOW_CONFIG_EXIT=$RC" >> "$TMP"
echo "SHOW_CONFIG_LINES=$(wc -l < "$TMP.cfg")" >> "$TMP"
head -n 40 "$TMP.cfg" >> "$TMP"
echo "END_EPOCH=$(date +%s)" >> "$TMP"
mv "$TMP" "$LOG"
rm -f "$TMP.cfg"
exit 0
