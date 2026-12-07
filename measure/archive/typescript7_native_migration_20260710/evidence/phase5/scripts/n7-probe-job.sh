#!/usr/bin/env bash
# N7 probe body: emit declarations with the TypeScript 7 CLI of the probe tree, then compare the
# exported names with the tsup declaration output of the control tree (built by gate N7).
# Runs under gate.sh under heavy-run.sh. The scratch output sits in an ignored dist folder.
SCRIPTS="$(cd "$(dirname "$0")" && pwd)"
X="$(git -C "$SCRIPTS" rev-parse --show-toplevel)"
PROBE=/home/daniebo/Desktop/rama-worktrees/ts7-phase5-probe
TSC7="$PROBE/node_modules/typescript/bin/tsc"
cd "$X/packages/game-contracts" || exit 97
rm -rf dist/ts7-dts-probe
echo "TSC_VERSION=$($TSC7 --version)"
timeout 600 "$TSC7" -p tsconfig.json --emitDeclarationOnly --declaration --noEmit false --outDir dist/ts7-dts-probe --rootDir src > "$PROBE/json/N7-tsc7.out" 2>&1
RC=$?
echo "TSC7_EMIT_EXIT=$RC"
echo "TSC7_DIAGNOSTICS=$(grep -cE 'error TS[0-9]+' "$PROBE/json/N7-tsc7.out")"
echo "TSC7_EMITTED_DTS_FILES=$(find dist/ts7-dts-probe -name '*.d.ts' | wc -l)"
head -5 "$PROBE/json/N7-tsc7.out"
node "$SCRIPTS/n7-compare.js" dist/index.d.ts dist/ts7-dts-probe/index.d.ts "$X"
rm -rf dist/ts7-dts-probe
exit 0
