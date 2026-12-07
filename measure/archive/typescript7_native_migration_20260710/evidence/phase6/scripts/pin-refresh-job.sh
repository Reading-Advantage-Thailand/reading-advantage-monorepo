#!/usr/bin/env bash
# G6.0 pin refresh job body (test-strategy.md 7b.5, P6.6). Usage: pin-refresh-job.sh <tree> <preview|write>
# It runs the repository command `pnpm run pin:refresh` in packages/architecture-enforcement of the tree.
# preview: no --acknowledge; exit 1 of the command means a pending write and is the expected preview result.
# write: --acknowledge. After the write, pin-diff.js compares the manifest with HEAD.
# Labels: PIN_REFRESH_COMMAND_EXIT=, and PREVIEW_OK= (preview) or REFRESH_OK=, REFRESH_NEW_FIELD=,
# REFRESH_WIDER_PATHS=, REFRESH_NEW_HASH= (write). The job exit code is 0 when the label is the expected one.
TREE="$1"
MODE="$2"
SCRIPTS="$(cd "$(dirname "$0")" && pwd)"
cd "$TREE/packages/architecture-enforcement" || exit 97
export CI=1
if [ "$MODE" = "preview" ]; then
  timeout 1700 corepack pnpm@11.8.0 run pin:refresh 2>&1
  RC=$?
  echo "PIN_REFRESH_COMMAND_EXIT=$RC"
  if [ "$RC" -eq 0 ] || [ "$RC" -eq 1 ]; then echo "PREVIEW_OK=1"; exit 0; fi
  echo "PREVIEW_OK=0"
  exit 1
fi
OUT="$(timeout 1700 corepack pnpm@11.8.0 run pin:refresh --acknowledge 2>&1)"
RC=$?
printf '%s\n' "$OUT"
echo "PIN_REFRESH_COMMAND_EXIT=$RC"
node "$SCRIPTS/pin-diff.js" "$TREE"
if [ "$RC" -eq 0 ] && printf '%s' "$OUT" | grep -q "architecture pin refresh: written"; then echo "REFRESH_OK=1"; exit 0; fi
echo "REFRESH_OK=0"
exit 1
