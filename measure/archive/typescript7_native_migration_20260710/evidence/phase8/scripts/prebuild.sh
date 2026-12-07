#!/usr/bin/env bash
# P8.0 prebuild job body (test-strategy.md 8c.7, Q8). Usage: prebuild.sh <tree> <pnpm filter>...
# It deletes each closure dist, builds the closure with the compiler of the tree, and prints
# BUILD_PACKAGE_COUNT=, PREBUILD_EXIT=, PREBUILD_TSC_VERSION=, DIST_CHECKER_IMPORT=, and DIST_STALE=.
TREE="$1"
shift
START=$(date +%s)
AGE_START=$((START - 1))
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
STALE=0
for d in $DIRS; do
  if [ -f "$d/package.json" ] && [ -d "$d/dist" ]; then
    if node -e "const s=require('$d/package.json').scripts||{}; process.exit(s.build?0:1)"; then
      if [ "$(find "$d/dist" -newermt "@$AGE_START" -print -quit 2>/dev/null | wc -l)" -eq 0 ]; then
        STALE=$((STALE + 1)); echo "STALE_PACKAGE=$d"
      fi
    fi
  fi
done
echo "DIST_STALE=$STALE"
exit "$RC"
