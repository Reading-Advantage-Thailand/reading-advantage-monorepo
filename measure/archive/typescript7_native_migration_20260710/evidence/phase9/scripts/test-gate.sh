#!/usr/bin/env bash
# App test gate (test-strategy.md 9c.5, Q6). Usage: test-gate.sh <tree> <app> [baseline-json]
# TESTS_EXIT is the gate verdict. TESTS_RAW_EXIT is the command exit. A named baseline
# (science, storytime, www) passes when the candidate failing set is a subset of it.
TREE="$1"; APP="$2"; BASELINE="${3:-none}"
cd "$TREE/apps/$APP" || exit 97
export CI=1
SCRIPT="$(node -p "require('./package.json').scripts.test || ''")"
echo "TEST_SCRIPT=$SCRIPT"
OUT="$(mktemp)"
case "$SCRIPT" in
  *jest*) timeout 1500 corepack pnpm@11.8.0 run test > "$OUT" 2>&1 ;;
  *) timeout 1500 corepack pnpm@11.8.0 exec vitest run --maxWorkers=1 > "$OUT" 2>&1 ;;
esac
RC=$?
cat "$OUT"
PASSED="$(grep -oE '[0-9]+ passed' "$OUT" | tail -1 | grep -oE '^[0-9]+')"
[ -z "$PASSED" ] && PASSED=0
echo "Tests  $PASSED passed"
KEYS="$(mktemp)"
python3 "$(dirname "$0")/test-keys.py" "$OUT" "$KEYS"
COUNT="$(grep -c . "$KEYS")"
DECISION="$RC"
if [ "$RC" -ne 0 ] && [ "$BASELINE" != "none" ] && [ -f "$BASELINE" ]; then
  if python3 - "$BASELINE" "$KEYS" <<'PY'
import json, sys
baseline = set(json.load(open(sys.argv[1])))
keys = {line.strip() for line in open(sys.argv[2]) if line.strip()}
raise SystemExit(0 if keys and keys <= baseline else 1)
PY
  then DECISION=0; fi
fi
echo "TESTS_BASELINE=$BASELINE"
echo "TESTS_FAILURE_COUNT=$COUNT"
echo "TESTS_RAW_EXIT=$RC"
echo "TESTS_EXIT=$DECISION"
rm -f "$OUT" "$KEYS"
exit "$DECISION"
