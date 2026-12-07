#!/usr/bin/env bash
# P8.4 C4 carry probe (test-strategy.md 8c.6). Usage: carry-c4.sh <tree>
# It runs `jest --showConfig` in the two jest apps and prints one exit for both.
TREE="$1"
RC=0
for app in reading-advantage advantage-games; do
  cd "$TREE/apps/$app" 2>/dev/null || { RC=1; echo "FAIL C4 :: $app missing"; continue; }
  if ! timeout 600 corepack pnpm@11.8.0 exec jest --showConfig > "/tmp/p8-jest-$app.out" 2>&1; then
    RC=1
    echo "FAIL C4 :: $app jest --showConfig failed"
    tail -n 5 "/tmp/p8-jest-$app.out"
  fi
done
echo "TESTS_EXIT=$RC"
exit "$RC"
