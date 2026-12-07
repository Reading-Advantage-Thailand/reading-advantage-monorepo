#!/usr/bin/env bash
# <n>-prebuild job body (test-strategy.md 7c.6). Usage: prebuild-multi.sh <tree> <pnpm filter>...
# It deletes the dist folder of each package it builds, builds the dependency closure of every filter with the compiler of the tree,
# and prints BUILD_PACKAGE_COUNT=, PREBUILD_EXIT=, PREBUILD_TSC_VERSION= (rule R8), and DIST_CHECKER_IMPORT=
# (the import specifier of activity-tutorial dist/checker.js). The exit code is the build exit code.
TREE="$1"
shift
PNPM="corepack pnpm@11.8.0"
ARGS=()
for f in "$@"; do ARGS+=(--filter "$f"); done
cd "$TREE" || exit 97
export CI=1 TURBO_CONCURRENCY=1
DIRS="$($PNPM "${ARGS[@]}" exec pwd 2>/dev/null | grep "^$TREE/" | sort -u)"
echo "BUILD_PACKAGE_COUNT=$(printf '%s\n' "$DIRS" | grep -c .)"
for d in $DIRS; do rm -rf "$d/dist"; done
timeout 1700 $PNPM --workspace-concurrency=1 "${ARGS[@]}" run --if-present build 2>&1 | grep -v "^Progress"
RC=${PIPESTATUS[0]}
echo "PREBUILD_EXIT=$RC"
echo "PREBUILD_TSC_VERSION=$($PNPM exec tsc --version 2>&1 | tail -1)"
CHECKER="$TREE/packages/activity-tutorial/dist/checker.js"
if [ -f "$CHECKER" ]; then
  SPEC="$(grep -oE "from ['\"](typescript|oxc-parser)['\"]" "$CHECKER" | head -1 | sed -E "s/from ['\"]//; s/['\"]$//")"
  echo "DIST_CHECKER_IMPORT=${SPEC:-none}"
else
  echo "DIST_CHECKER_IMPORT=missing"
fi
exit "$RC"
