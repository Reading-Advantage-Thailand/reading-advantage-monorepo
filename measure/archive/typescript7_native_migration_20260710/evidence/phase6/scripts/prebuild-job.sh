#!/usr/bin/env bash
# <n>-prebuild job body (test-strategy.md 7b.6). Usage: prebuild-job.sh <tree> <pnpm filter>.
# It deletes the dist folder of each package it builds, builds the dependency closure with the compiler of the tree,
# and prints PREBUILD_EXIT= and DIST_CHECKER_IMPORT= (the import specifier of activity-tutorial dist/checker.js).
# The exit code is the build exit code.
TREE="$1"
FILTER="$2"
PNPM="corepack pnpm@11.8.0"
cd "$TREE" || exit 97
export CI=1 TURBO_CONCURRENCY=1
DIRS="$($PNPM --filter "$FILTER" exec pwd 2>/dev/null | grep "^$TREE/")"
echo "BUILD_PACKAGE_COUNT=$(printf '%s\n' "$DIRS" | grep -c .)"
for d in $DIRS; do rm -rf "$d/dist"; done
timeout 1700 $PNPM --workspace-concurrency=1 --filter "$FILTER" run --if-present build 2>&1 | grep -v "^Progress"
RC=${PIPESTATUS[0]}
echo "PREBUILD_EXIT=$RC"
CHECKER="$TREE/packages/activity-tutorial/dist/checker.js"
if [ -f "$CHECKER" ]; then
  SPEC="$(grep -oE "from ['\"](typescript|oxc-parser)['\"]" "$CHECKER" | head -1 | sed -E "s/from ['\"]//; s/['\"]$//")"
  echo "DIST_CHECKER_IMPORT=${SPEC:-none}"
else
  echo "DIST_CHECKER_IMPORT=missing"
fi
exit "$RC"
