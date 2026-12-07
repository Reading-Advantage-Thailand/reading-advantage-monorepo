#!/usr/bin/env bash
# Phase 5 gate job body. It runs inside heavy-run.sh (see 7a.7 and 5b.4 items 4 and 5).
# Usage: gate.sh <GATE_ID> <log-path> <workdir> <command string>
# The job exit code is 0 when the harness finished. The command exit code goes to EXIT=.
set -o pipefail
GATE="$1"
LOG="$2"
WD="$3"
CMD="$4"
mkdir -p "$(dirname "$LOG")"
TMP="$(mktemp)"
START=$(date +%s)
{
  echo "GATE=$GATE"
  echo "CMD=$CMD"
  echo "START_EPOCH=$START"
  echo "HEAVY_RUN_ACTIVE=${HEAVY_RUN_ACTIVE:-}"
  echo "HEAVY_PRIORITY=${HEAVY_PRIORITY:-}"
  echo "NODE_VERSION=$(node --version | sed 's/^v//')"
  echo "LOAD1_START=$(cut -d' ' -f1 /proc/loadavg)"
  echo "MEMAVAIL_MB_START=$(awk '/MemAvailable/ {print int($2/1024)}' /proc/meminfo)"
  echo "SWAPFREE_KIB_START=$(awk '/SwapFree/ {print $2}' /proc/meminfo)"
  echo "DISK_FREE_MB=$(df --output=avail -m "$HOME" | tail -1 | tr -d ' ')"
} > "$TMP"
cd "$WD" || { echo "WORKDIR_MISSING=$WD" >> "$TMP"; }
export CI=1 TURBO_CONCURRENCY=1
bash -c "$CMD" > "$TMP.out" 2>&1
RC=$?
LINES=$(wc -l < "$TMP.out")
if [ "$(wc -c < "$TMP.out")" -gt 900000 ]; then
  { head -n 300 "$TMP.out"; grep -E "error TS[0-9]+|FAIL|●|✓|✗|×|Test Files|Tests |ERR_|Error:" "$TMP.out" | head -n 2000; tail -n 300 "$TMP.out"; } > "$TMP.cap"
  mv "$TMP.cap" "$TMP.out"
  echo "TRUNCATED=1" >> "$TMP"
  echo "ORIGINAL_LINES=$LINES" >> "$TMP"
fi
cat "$TMP.out" >> "$TMP"
END=$(date +%s)
{
  echo "SWAPFREE_KIB_END=$(awk '/SwapFree/ {print $2}' /proc/meminfo)"
  echo "DISK_FREE_MB_END=$(df --output=avail -m "$HOME" | tail -1 | tr -d ' ')"
  echo "EXIT=$RC"
  echo "ELAPSED_S=$((END - START))"
} >> "$TMP"
mv "$TMP" "$LOG"
rm -f "$TMP.out"
exit 0
