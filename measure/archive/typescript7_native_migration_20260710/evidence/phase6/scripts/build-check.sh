#!/usr/bin/env bash
# P6.7-build job body: the build script of utils and ui still emits dist/index.d.ts. Usage: build-check.sh <tree>
TREE="$1"
export CI=1
RC=0
for pkg in utils ui; do
  cd "$TREE/packages/$pkg" || exit 97
  rm -rf dist
  timeout 600 corepack pnpm@11.8.0 run build > /tmp/p67-build-$pkg.log 2>&1
  BRC=$?
  if [ -f dist/index.d.ts ] && [ -f dist/index.js ]; then DTS=1; else DTS=0; fi
  echo "BUILD_EXIT_$pkg=$BRC"
  echo "BUILD_DTS_$pkg=$DTS"
  if [ "$BRC" -ne 0 ] || [ "$DTS" -ne 1 ]; then RC=1; fi
done
exit "$RC"
