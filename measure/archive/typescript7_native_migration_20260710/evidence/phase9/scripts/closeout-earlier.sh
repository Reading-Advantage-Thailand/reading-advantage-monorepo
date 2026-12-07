#!/usr/bin/env bash
# P9.5 earlier closeout commands (test-strategy.md 9c.7). Usage: closeout-earlier.sh
E=/home/daniebo/Desktop/rama-worktrees/ts7-phase5/measure/tracks/typescript7_native_migration_20260710/evidence
bash "$E/phase6/scripts/closeout-p5-command.sh" > /tmp/p9-closeout-p5.log 2>&1
P5=$?
bash "$E/phase6/scripts/closeout-p6-command.sh" > /tmp/p9-closeout-p6.log 2>&1
P6=$?
bash "$E/phase7/scripts/closeout-p7-command.sh" > /tmp/p9-closeout-p7.log 2>&1
P7=$?
echo "PHASE5_EXIT=$P5"
echo "PHASE6_EXIT=$P6"
echo "PHASE7_EXIT=$P7"
FAILS="$(grep -E '^FAIL: ' /tmp/p9-closeout-p6.log | sed -E 's/^FAIL: ([^ ]+) \(([^)]+)\)/\2/' | sort -u)"
COUNT="$(printf '%s\n' "$FAILS" | grep -c .)"
echo "PHASE6_FAILURES=$COUNT"
while IFS= read -r name; do
  [ -n "$name" ] && echo "PHASE6_FAILURE=$name"
done <<< "$FAILS"
grep -E '^(AssertionError|Error):' /tmp/p9-closeout-p6.log | sed 's/^/PHASE6_CAUSE=/' | head -5
[ "$P5" -eq 0 ] && [ "$P7" -eq 0 ] && [ "$P6" -eq 1 ] && [ "$COUNT" -eq 2 ]
