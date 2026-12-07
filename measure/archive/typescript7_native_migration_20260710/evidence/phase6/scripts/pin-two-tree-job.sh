#!/usr/bin/env bash
# G6.0 two-tree refresh job body. Usage: pin-two-tree-job.sh <tree> <preview|write> [command-preview-log]
# preview prints PREVIEW_OK=1. write also prints pin-diff.js labels and REFRESH_OK=1.
TREE="$1"
MODE="$2"
CMDLOG="${3:-}"
SCRIPTS="$(cd "$(dirname "$0")" && pwd)"
cd "$TREE/packages/architecture-enforcement" || exit 97
export CI=1
corepack pnpm@11.8.0 exec tsx "$SCRIPTS/pin-two-tree-refresh.mts" "$TREE" "$MODE" $CMDLOG
RC=$?
echo "PIN_REFRESH_COMMAND_EXIT=$RC"
if [ "$MODE" = "preview" ]; then
  if [ "$RC" -eq 0 ]; then echo "PREVIEW_OK=1"; exit 0; fi
  echo "PREVIEW_OK=0"
  exit 1
fi
node "$SCRIPTS/pin-diff.js" "$TREE"
if [ "$RC" -eq 0 ]; then echo "REFRESH_OK=1"; exit 0; fi
echo "REFRESH_OK=0"
exit 1
