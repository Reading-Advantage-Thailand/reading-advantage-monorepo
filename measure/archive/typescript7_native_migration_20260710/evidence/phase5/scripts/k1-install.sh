#!/usr/bin/env bash
# K1 install job body (test-strategy.md 7a.7). Runs under heavy-run.sh at p2 on the candidate tree.
# Usage: k1-install.sh <candidate dir> <log path>
# It runs the first install (--no-frozen-lockfile), then the frozen replay. Each exit code is real.
# The supportedArchitectures flags stop pnpm from fetching other-platform optional binaries
# (an earlier run hung on those fetches and the PM killed it, exit 143).
CAND="$1"
LOG="$2"
PNPM="corepack pnpm@11.8.0"
ARCH="--config.supportedArchitectures.os=linux --config.supportedArchitectures.cpu=x64 --config.supportedArchitectures.libc=glibc"
TMP="$(mktemp)"
{
  echo "GATE=K1"
  echo "START_EPOCH=$(date +%s)"
  echo "HEAVY_RUN_ACTIVE=${HEAVY_RUN_ACTIVE:-}"
  echo "HEAVY_PRIORITY=${HEAVY_PRIORITY:-}"
  echo "NODE_VERSION=$(node --version | sed 's/^v//')"
  echo "CANDIDATE_DIR=$CAND"
  echo "ARCH_FLAGS=$ARCH"
} > "$TMP"
cd "$CAND" || exit 1
export CI=1
timeout 900 $PNPM install --no-frozen-lockfile $ARCH > "$TMP.first" 2>&1
FIRST=$?
timeout 900 $PNPM install --frozen-lockfile $ARCH > "$TMP.frozen" 2>&1
FROZEN=$?
{
  echo "FIRST_EXIT=$FIRST"
  echo "FROZEN_EXIT=$FROZEN"
  echo "--- first install (Progress lines removed)"
  grep -v "^Progress" "$TMP.first"
  echo "--- frozen replay (Progress lines removed)"
  grep -v "^Progress" "$TMP.frozen"
  echo "END_EPOCH=$(date +%s)"
} >> "$TMP"
mv "$TMP" "$LOG"
rm -f "$TMP.first" "$TMP.frozen"
exit 0
