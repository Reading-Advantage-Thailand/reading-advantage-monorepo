#!/usr/bin/env bash
# P9.4 doctor gate (test-strategy.md 9c.6 and 9c.11). Usage: doctor-gate.sh <candidate>
TREE="$1"
PNPM="corepack pnpm@11.8.0"
cd "$TREE" || exit 97
export PATH="/tmp/p9bin:$PATH"
OUT="$(mktemp)"
bash /home/daniebo/Desktop/rama-worktrees/ts7-phase5/measure/doctor.sh > "$OUT" 2>&1
RC=$?
cat "$OUT"
echo "DOCTOR_EXIT=$RC"
ARCH="$(grep -oE 'step 4 exits [0-9]+' "$OUT" | grep -oE '[0-9]+' | tail -1)"
echo "ARCHITECTURE_EXIT=${ARCH:-missing}"
AE="$(grep -oE 'parseErrors=[0-9]+' "$OUT" | grep -oE '[0-9]+' | tail -1)"
echo "ANALYSIS_ERRORS=${AE:-missing}"
OUT2="$(mktemp)"
cd "$TREE/packages/architecture-enforcement" || exit 97
CI=1 timeout 900 $PNPM exec vitest run src/__tests__/architecture-v2-route-14d.test.ts --maxWorkers=1 > "$OUT2" 2>&1
BRC=$?
grep -E "Tests  |Test Files" "$OUT2" | tail -2
if [ "$BRC" -eq 0 ]; then echo "BE_P6_3=PASS"; else echo "BE_P6_3=FAIL"; fi
rm -f "$OUT" "$OUT2"
[ "$RC" -eq 0 ] && [ "$BRC" -eq 0 ]
