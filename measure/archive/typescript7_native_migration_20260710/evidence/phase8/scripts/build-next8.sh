#!/usr/bin/env bash
# P8 Next build job body (test-strategy.md 8c.7, rules R11, R13, R14, R17). Usage: build-next8.sh <tree> <app dir> <cap seconds>
# It proves a cold state, a clean tracked tree, runs `pnpm run build` with the build-probe preload, restores the generated
# next-env.d.ts, and prints the R11 labels, TREE_CLEAN_BEFORE=, TRACKED_DRIFT=, and NEXT_ENV_RESTORED=.
TREE="$1"
APP="$2"
CAP="$3"
HERE="$(cd "$(dirname "$0")" && pwd)"
PNPM="corepack pnpm@11.8.0"
cd "$TREE/$APP" || exit 97
ROOT_VERSION="$(node -p "require('$TREE/node_modules/typescript/package.json').version")"
BEFORE="$(git -C "$TREE" status --porcelain --untracked-files=no)"
if [ -z "$BEFORE" ]; then echo "TREE_CLEAN_BEFORE=1"; else echo "TREE_CLEAN_BEFORE=0"; printf '%s\n' "$BEFORE" | sed 's/^/DIRTY_BEFORE=/'; fi
NEXT_ENV="$TREE/$APP/next-env.d.ts"
PROBE_OUT="$(mktemp)"
export NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 CI=1
export P7_PROBE_OUT="$PROBE_OUT" P7_PROBE_ROOT_VERSION="$ROOT_VERSION"
export NODE_OPTIONS="--require $HERE/build-probe.js"
echo "BUILD_ENV_NAMES=NODE_ENV,NEXT_TELEMETRY_DISABLED"
echo "BUILD_SCRIPT=$(node -p "require('./package.json').scripts.build")"
timeout "$CAP" $PNPM run build 2>&1 | grep -v "^Progress"
RC=${PIPESTATUS[0]}
unset NODE_OPTIONS
echo "BUILD_EXIT=$RC"
node "$HERE/build-summary.js" "$PROBE_OUT" "$TREE" "$APP"
rm -f "$PROBE_OUT"
RESTORED=1
if git -C "$TREE" status --porcelain --untracked-files=no | sed 's/^...//' | grep -qx "$APP/next-env.d.ts"; then
  git -C "$TREE" checkout -- "$APP/next-env.d.ts" && RESTORED=1 || RESTORED=0
fi
echo "NEXT_ENV_RESTORED=$RESTORED"
DRIFT="$(git -C "$TREE" status --porcelain --untracked-files=no)"
if [ -z "$DRIFT" ]; then echo "TRACKED_DRIFT=0"; else echo "TRACKED_DRIFT=$(printf '%s\n' "$DRIFT" | grep -c .)"; printf '%s\n' "$DRIFT" | sed 's/^/DRIFT_ENTRY=/'; fi
exit "$RC"
