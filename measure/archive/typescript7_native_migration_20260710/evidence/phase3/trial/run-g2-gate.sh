#!/usr/bin/env bash
# Run one TR5 G2 gate through heavy-run at p2 and record its metadata.
set -u

GATE="$1"
shift
CMD="$*"
RAW=/home/daniebo/Desktop/rama-worktrees/ts7-phase3/measure/tracks/typescript7_native_migration_20260710/evidence/phase3/trial/raw-logs
HEAVY=/home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh

printf "HEAVY_PRIORITY=p2 HEAVY_MIN_AVAIL_MB=1500 HEAVY_MAX_LOAD=6 HEAVY_LOAD_WAIT_S=60 HEAVY_LOCK_WAIT_S=3600 HEAVY_SLOTS=1 bash %s -c '%s'\n" "$HEAVY" "$CMD" > "$RAW/${GATE}.hcmd"

load1() {
  awk '{print $1}' /proc/loadavg
}

# Wait outside heavy-run until the one-minute load is below the PM ceiling.
# The 60 s heavy-run load cap then starts from a clear measurement.
WAITED=0
while [ "$WAITED" -lt 3600 ]; do
  CURRENT=$(load1)
  if awk -v v="$CURRENT" 'BEGIN { exit !(v < 5.5) }'; then
    break
  fi
  sleep 30
  WAITED=$((WAITED + 30))
done

START=$(date +%s)
ATTEMPT=0
while [ "$ATTEMPT" -lt 40 ]; do
  ATTEMPT=$((ATTEMPT + 1))
  HEAVY_PRIORITY=p2 HEAVY_MIN_AVAIL_MB=1500 HEAVY_MAX_LOAD=6 HEAVY_LOAD_WAIT_S=60 \
    HEAVY_LOCK_WAIT_S=3600 HEAVY_SLOTS=1 \
    bash "$HEAVY" -c "$CMD" > "$RAW/${GATE}.stdout" 2>&1
  RC=$?
  if [ "$RC" -ne 75 ] && [ "$RC" -ne 77 ]; then
    break
  fi
  sleep 30
done
END=$(date +%s)
printf 'START_EPOCH=%s\nEND_EPOCH=%s\nELAPSED_S=%s\nATTEMPTS=%s\n' \
  "$START" "$END" "$((END - START))" "$ATTEMPT" > "$RAW/${GATE}.meta"
printf '%s\n' "$RC" > "$RAW/${GATE}.exit"
printf 'GATE=%s RC=%s ELAPSED_S=%s ATTEMPTS=%s\n' "$GATE" "$RC" "$((END - START))" "$ATTEMPT"
exit "$RC"
