#!/usr/bin/env bash
# <n>-build job body (test-strategy.md 7c.6, rules R11, R13, R14, R17). Usage: build-gate.sh <tree> <app dir under the tree> <cap seconds> [NAME=value]...
# The optional NAME=value pairs are the build arguments of the Dockerfile (R17). Both trees get the same pairs.
# It proves a cold state, a clean tracked tree, runs `pnpm run build` with the preload of build-probe.js, restores next-env.d.ts,
# and prints the R11 labels. The exit code is the build exit code.
TREE="$1"
APP="$2"
CAP="$3"
shift 3
EXTRA_NAMES=""
for pair in "$@"; do export "$pair"; EXTRA_NAMES="$EXTRA_NAMES,${pair%%=*}"; done
HERE="$(cd "$(dirname "$0")" && pwd)"
PNPM="corepack pnpm@11.8.0"
cd "$TREE/$APP" || exit 97
ROOT_VERSION="$(node -p "require('$TREE/node_modules/typescript/package.json').version")"
rm -rf .next tsconfig.tsbuildinfo
if [ ! -e .next ] && [ ! -e tsconfig.tsbuildinfo ]; then echo "COLD_STATE=1"; else echo "COLD_STATE=0"; fi
BEFORE="$(git -C "$TREE" status --porcelain --untracked-files=no)"
if [ -z "$BEFORE" ]; then echo "TREE_CLEAN_BEFORE=1"; else echo "TREE_CLEAN_BEFORE=0"; printf '%s\n' "$BEFORE" | sed 's/^/DIRTY_BEFORE=/'; fi
PROBE_OUT="$(mktemp)"
export NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 CI=1
export P7_PROBE_OUT="$PROBE_OUT" P7_PROBE_ROOT_VERSION="$ROOT_VERSION"
export NODE_OPTIONS="--require $HERE/build-probe.js"
echo "BUILD_ENV_NAMES=NODE_ENV,NEXT_TELEMETRY_DISABLED$EXTRA_NAMES"
echo "BUILD_SCRIPT=$(node -p "require('./package.json').scripts.build")"
timeout "$CAP" $PNPM run build 2>&1 | grep -v "^Progress"
RC=${PIPESTATUS[0]}
unset NODE_OPTIONS
echo "BUILD_EXIT=$RC"
node "$HERE/build-summary.js" "$PROBE_OUT" "$TREE" "$APP"
rm -f "$PROBE_OUT"
AFTER="$(git -C "$TREE" status --porcelain --untracked-files=no | sed 's/^...//')"
NEXT_ENV="$APP/next-env.d.ts"
RESTORED=0
if printf '%s\n' "$AFTER" | grep -qx "$NEXT_ENV"; then
  git -C "$TREE" checkout -- "$NEXT_ENV" && RESTORED=1
fi
echo "NEXT_ENV_RESTORED=$RESTORED"
DRIFT="$(git -C "$TREE" status --porcelain --untracked-files=no)"
if [ -z "$DRIFT" ]; then echo "TRACKED_DRIFT=0"; else echo "TRACKED_DRIFT=$(printf '%s\n' "$DRIFT" | grep -c .)"; printf '%s\n' "$DRIFT" | sed 's/^/DRIFT_ENTRY=/'; fi
exit "$RC"
