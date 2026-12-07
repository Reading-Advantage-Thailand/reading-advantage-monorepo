#!/usr/bin/env bash
# P9.5 aggregate gate body (test-strategy.md 9c.7). Usage: aggregate.sh <tree> <lint|types|test|build> <exit-label>
TREE="$1"; KIND="$2"; LABEL="$3"
HERE="$(cd "$(dirname "$0")" && pwd)"
export PATH="/tmp/p9bin:$PATH"
FILTER_ARG="${4:-}"
cd "$TREE" || exit 97
export CI=1 TURBO_CONCURRENCY=1
export NODE_OPTIONS=--max-old-space-size=6144
echo "NODE_OPTIONS_MAX_OLD_SPACE=6144"
if [ "$KIND" = types ]; then
  for app in apps/reading-advantage apps/primary-advantage; do
    file="$TREE/$app/next-env.d.ts"
    if [ ! -f "$file" ]; then
      printf '%s\n' '/// <reference types="next" />' '/// <reference types="next/image-types/global" />' > "$file"
      echo "NEXT_ENV_WRITTEN=$app"
    fi
  done
fi
OUT="$(mktemp)"
case "$KIND" in
  lint) timeout 1500 corepack pnpm@11.8.0 lint ;;
  types) timeout 1500 corepack pnpm@11.8.0 turbo run check-types ;;
  test) timeout 1500 corepack pnpm@11.8.0 test --continue ;;
  build|prod) timeout 1500 corepack pnpm@11.8.0 turbo run build --filter='!primary-advantage' ;;
  *) echo "unknown kind $KIND"; exit 97 ;;
esac > "$OUT" 2>&1
RC=$?
cat "$OUT"
[ -n "$FILTER_ARG" ] && echo "BUILD_FILTER=$FILTER_ARG"
echo "TSC_VERSION=$(corepack pnpm@11.8.0 exec tsc --version 2>&1 | tail -1)"
echo "DIAGNOSTICS=$(grep -c 'error TS' "$OUT")"
python3 "$HERE/aggregate-keys.py" "$OUT"
echo "${LABEL}=$RC"
rm -f "$OUT"
exit "$RC"
