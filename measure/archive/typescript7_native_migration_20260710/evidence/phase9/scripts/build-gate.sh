#!/usr/bin/env bash
# App build gate with the R11 proof (test-strategy.md 9c.5, Q7). Usage: build-gate.sh <tree> <app> <cap>
TREE="$1"; APP="$2"; CAP="$3"
HERE="$(cd "$(dirname "$0")" && pwd)"
PNPM="corepack pnpm@11.8.0"
cd "$TREE/apps/$APP" || exit 97
ROOT_VERSION="$(node -p "require('$TREE/node_modules/typescript/package.json').version")"
APP_VERSION="$(node -p "require(require.resolve('typescript/package.json',{paths:['$TREE/apps/$APP']})).version")"
rm -rf .next dist tsconfig.tsbuildinfo
if [ ! -e .next ] && [ ! -e dist ] && [ ! -e tsconfig.tsbuildinfo ]; then echo "COLD_STATE=1"; else echo "COLD_STATE=0"; fi
BEFORE="$(git -C "$TREE" status --porcelain --untracked-files=no)"
if [ -z "$BEFORE" ]; then echo "TREE_CLEAN_BEFORE=1"; else echo "TREE_CLEAN_BEFORE=0"; printf '%s\n' "$BEFORE" | sed 's/^/DIRTY_BEFORE=/'; fi
PROBE_OUT="$(mktemp)"
export NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 CI=1
export MARKETING_RUNTIME_SMOKE_PORT=3457
export P7_PROBE_OUT="$PROBE_OUT" P9_PROBE_OUT="$PROBE_OUT" P7_PROBE_ROOT_VERSION="$ROOT_VERSION"
export NODE_OPTIONS="--require $HERE/build-probe.js"
echo "BUILD_SCRIPT=$(node -p "require('./package.json').scripts.build")"
timeout "$CAP" $PNPM run build 2>&1 | grep -v "^Progress"
RC=${PIPESTATUS[0]}
unset NODE_OPTIONS
SUMMARY="$(mktemp)"
node "$HERE/build-summary.js" "$PROBE_OUT" "$TREE" "apps/$APP" > "$SUMMARY"
grep -v '^BUILD_TSC_PKG_VERSION=' "$SUMMARY"
SPAWN_VERSION="$(grep '^BUILD_TSC_PKG_VERSION=' "$SUMMARY" | cut -d= -f2)"
echo "BUILD_TSC_SPAWN_VERSION=$SPAWN_VERSION"
echo "BUILD_TSC_PKG_VERSION=$APP_VERSION"
echo "RESOLVED_typescript_apps/$APP=$APP_VERSION"
rm -f "$SUMMARY" "$PROBE_OUT"
if git -C "$TREE" status --porcelain --untracked-files=no | sed 's/^...//' | grep -qx "apps/$APP/next-env.d.ts"; then
  git -C "$TREE" checkout -- "apps/$APP/next-env.d.ts"; echo "NEXT_ENV_RESTORED=1"
else
  echo "NEXT_ENV_RESTORED=1"
fi
DRIFT="$(git -C "$TREE" status --porcelain --untracked-files=no)"
if [ -z "$DRIFT" ]; then echo "TRACKED_DRIFT=0"; else echo "TRACKED_DRIFT=$(printf '%s\n' "$DRIFT" | grep -c .)"; printf '%s\n' "$DRIFT" | sed 's/^/DRIFT_ENTRY=/'; fi
echo "BUILD_EXIT=$RC"
exit "$RC"
