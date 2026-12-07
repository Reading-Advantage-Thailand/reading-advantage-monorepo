#!/usr/bin/env bash
# P7.5-prebuild job body (test-strategy.md 7c.6 and 7c.5 P7.5). Usage: prebuild-primary.sh <tree>
# It builds the workspace dependencies of primary-advantage (prebuild-multi.sh), then runs the `prebuild` hook of the app by hand:
# `pnpm sync:3d-assets` (the script that the hook calls). Labels: PREBUILD_SCRIPT_RAN=<0|1>, SYNC_ASSETS_EXIT=<n>, and the labels of prebuild-multi.sh.
TREE="$1"
HERE="$(cd "$(dirname "$0")" && pwd)"
bash "$HERE/prebuild-multi.sh" "$TREE" 'primary-advantage^...'
RC=$?
cd "$TREE/apps/primary-advantage" || exit 97
export CI=1
if node -p "require('./package.json').scripts.prebuild" 2>/dev/null | grep -q "sync:3d-assets"; then
  echo "PREBUILD_SCRIPT_RAN=1"
  timeout 300 corepack pnpm@11.8.0 run sync:3d-assets 2>&1 | tail -5
  echo "SYNC_ASSETS_EXIT=${PIPESTATUS[0]}"
  [ "${PIPESTATUS[0]}" -eq 0 ] || RC=1
else
  echo "PREBUILD_SCRIPT_RAN=0"
fi
exit "$RC"
