#!/usr/bin/env bash
# <n>-build job body for a Next app whose build script sets NODE_OPTIONS inline (test-strategy.md 7c.4 rules R11, R13, R14, R17).
# Usage: build-next-inline.sh <tree> <app dir under the tree> <cap seconds> <probe port> [NAME=value]...
# The build script of primary-advantage is `NODE_OPTIONS=--max-old-space-size=4096 next build`. An inline assignment replaces an exported NODE_OPTIONS, so a preload set
# in the environment would be lost. The job reads the inline value from the manifest script, writes NODE_OPTIONS="<x> --require <probe>", and runs `pnpm exec next build`
# (the same command as the script, without its inline assignment). The `prebuild` hook ran in the prebuild gate. The probe port is the port that the standalone probe of
# the same tree uses (BUILD_PORT=); the build itself listens on none. Labels: the R11, R13, R14, and R17 labels, BUILD_NODE_OPTIONS=, BUILD_MAX_RSS_KB=.
TREE="$1"
APP="$2"
CAP="$3"
PORT="$4"
shift 4
EXTRA_NAMES=""
for pair in "$@"; do export "$pair"; EXTRA_NAMES="$EXTRA_NAMES,${pair%%=*}"; done
HERE="$(cd "$(dirname "$0")" && pwd)"
PNPM="corepack pnpm@11.8.0"
cd "$TREE/$APP" || exit 97
ROOT_VERSION="$(node -p "require('$TREE/node_modules/typescript/package.json').version")"
SCRIPT="$(node -p "require('./package.json').scripts.build")"
INLINE="$(printf '%s' "$SCRIPT" | sed -nE 's/^NODE_OPTIONS=([^ ]+) next build.*/\1/p')"
rm -rf .next tsconfig.tsbuildinfo
if [ ! -e .next ] && [ ! -e tsconfig.tsbuildinfo ]; then echo "COLD_STATE=1"; else echo "COLD_STATE=0"; fi
BEFORE="$(git -C "$TREE" status --porcelain --untracked-files=no)"
if [ -z "$BEFORE" ]; then echo "TREE_CLEAN_BEFORE=1"; else echo "TREE_CLEAN_BEFORE=0"; printf '%s\n' "$BEFORE" | sed 's/^/DIRTY_BEFORE=/'; fi
PROBE_OUT="$(mktemp)"
export NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 CI=1
export P7_PROBE_OUT="$PROBE_OUT" P7_PROBE_ROOT_VERSION="$ROOT_VERSION"
echo "BUILD_ENV_NAMES=NODE_ENV,NEXT_TELEMETRY_DISABLED$EXTRA_NAMES"
echo "BUILD_PORT=$PORT"
echo "BUILD_SCRIPT=$SCRIPT"
echo "BUILD_NODE_OPTIONS=$INLINE --require $HERE/build-probe.js"
START=$(date +%s)
NODE_OPTIONS="$INLINE --require $HERE/build-probe.js" timeout "$CAP" /usr/bin/time -f "BUILD_MAX_RSS_KB=%M" $PNPM exec next build 2>&1 | grep -v "^Progress"
RC=${PIPESTATUS[0]}
echo "BUILD_SECONDS=$(( $(date +%s) - START ))"
echo "BUILD_EXIT=$RC"
node "$HERE/build-summary.js" "$PROBE_OUT" "$TREE" "$APP"
rm -f "$PROBE_OUT"
RESTORED=0
if git -C "$TREE" status --porcelain --untracked-files=no | sed 's/^...//' | grep -qx "$APP/next-env.d.ts"; then git -C "$TREE" checkout -- "$APP/next-env.d.ts" && RESTORED=1; fi
echo "NEXT_ENV_RESTORED=$RESTORED"
DRIFT="$(git -C "$TREE" status --porcelain --untracked-files=no)"
if [ -z "$DRIFT" ]; then echo "TRACKED_DRIFT=0"; else echo "TRACKED_DRIFT=$(printf '%s\n' "$DRIFT" | grep -c .)"; printf '%s\n' "$DRIFT" | sed 's/^/DRIFT_ENTRY=/'; fi
exit "$RC"
