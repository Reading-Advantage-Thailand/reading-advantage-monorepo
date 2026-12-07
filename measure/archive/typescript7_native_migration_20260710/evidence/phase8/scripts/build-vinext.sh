#!/usr/bin/env bash
# P7.4-build job body for a vinext app (test-strategy.md 7c.4 rule R11, vinext form; rules R13, R14, R17). Usage: build-vinext.sh <tree> <app dir under the tree> <cap seconds> <smoke port>
# The build script is `vinext build && node scripts/verify-vinext-runtime.mjs`. The smoke boots the built server on the port that MARKETING_RUNTIME_SMOKE_PORT names.
# The job proves that the port is free before the build (PORT_FREE=1) and has no listener after it (PORT_LEFTOVER=0). The port is a setting of the smoke, not a Dockerfile variable,
# so it stays out of BUILD_ENV_NAMES; it is named in BUILD_PORT= and BUILD_PORT_VARIABLE=. The preload counts tsc spawns and typescript requests: both must be 0 (a vinext build has no type check).
TREE="$1"
APP="$2"
CAP="$3"
PORT="$4"
HERE="$(cd "$(dirname "$0")" && pwd)"
PNPM="corepack pnpm@11.8.0"
cd "$TREE/$APP" || exit 97
port_listeners() { node -e "const s=require('net').connect(${PORT},'127.0.0.1');s.on('connect',()=>{console.log(1);process.exit(0)});s.on('error',()=>{console.log(0);process.exit(0)});"; }
ROOT_VERSION="$(node -p "require('$TREE/node_modules/typescript/package.json').version")"
rm -rf .next dist tsconfig.tsbuildinfo
if [ ! -e .next ] && [ ! -e dist ] && [ ! -e tsconfig.tsbuildinfo ]; then echo "COLD_STATE=1"; else echo "COLD_STATE=0"; fi
BEFORE="$(git -C "$TREE" status --porcelain --untracked-files=no)"
if [ -z "$BEFORE" ]; then echo "TREE_CLEAN_BEFORE=1"; else echo "TREE_CLEAN_BEFORE=0"; printf '%s\n' "$BEFORE" | sed 's/^/DIRTY_BEFORE=/'; fi
if [ "$(port_listeners)" = "0" ]; then echo "PORT_FREE=1"; else echo "PORT_FREE=0"; fi
PROBE_OUT="$(mktemp)"
export NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 CI=1
export MARKETING_RUNTIME_SMOKE_PORT="$PORT"
export P7_PROBE_OUT="$PROBE_OUT" P7_PROBE_ROOT_VERSION="$ROOT_VERSION"
export NODE_OPTIONS="--require $HERE/build-probe.js"
echo "BUILD_ENV_NAMES=NODE_ENV,NEXT_TELEMETRY_DISABLED"
echo "BUILD_PORT_VARIABLE=MARKETING_RUNTIME_SMOKE_PORT"
echo "BUILD_PORT=$PORT"
echo "BUILD_SCRIPT=$(node -p "require('./package.json').scripts.build")"
timeout "$CAP" $PNPM run build 2>&1 | grep -v "^Progress"
RC=${PIPESTATUS[0]}
unset NODE_OPTIONS
echo "BUILD_EXIT=$RC"
# A vinext build spawns no tsc. The label names the compiler of the tree, as 8c.6 Q9 requires.
echo "BUILD_TSC_PKG_VERSION=$ROOT_VERSION"
node "$HERE/build-summary.js" "$PROBE_OUT" "$TREE" "$APP"
rm -f "$PROBE_OUT"
echo "PORT_LEFTOVER=$(port_listeners)"
RESTORED=0
if git -C "$TREE" status --porcelain --untracked-files=no | sed 's/^...//' | grep -qx "$APP/next-env.d.ts"; then git -C "$TREE" checkout -- "$APP/next-env.d.ts" && RESTORED=1; fi
echo "NEXT_ENV_RESTORED=$RESTORED"
DRIFT="$(git -C "$TREE" status --porcelain --untracked-files=no)"
if [ -z "$DRIFT" ]; then echo "TRACKED_DRIFT=0"; else echo "TRACKED_DRIFT=$(printf '%s\n' "$DRIFT" | grep -c .)"; printf '%s\n' "$DRIFT" | sed 's/^/DRIFT_ENTRY=/'; fi
exit "$RC"
