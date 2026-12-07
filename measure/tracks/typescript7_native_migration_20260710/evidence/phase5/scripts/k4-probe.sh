#!/usr/bin/env bash
# K4 replacement probe bodies for the no-pin rows (test-strategy.md 7a.5 and 7a.7). Runs under
# heavy-run.sh at p2, on the candidate tree. Usage: k4-probe.sh <tool id> <candidate dir> <log path>
# Each log holds TOOL=, REPLACEMENT=, TREE=candidate and one success label that the shell computes
# from the observed output of a real run. A failed run writes the success label as 0.
TOOL="$1"
CAND="$2"
LOG="$3"
SCRIPTS="$(cd "$(dirname "$0")" && pwd)"
ROLE="$(git -C "$SCRIPTS" rev-parse --show-toplevel)"
PNPM="corepack pnpm@11.8.0"
JSON_DIR=/home/daniebo/Desktop/rama-worktrees/ts7-phase5-probe/json
mkdir -p "$JSON_DIR"
TMP="$(mktemp)"
OUT="$TMP.out"
START=$(date +%s)
{
  echo "GATE=K4-probe-$TOOL"
  echo "START_EPOCH=$START"
  echo "HEAVY_RUN_ACTIVE=${HEAVY_RUN_ACTIVE:-}"
  echo "HEAVY_PRIORITY=${HEAVY_PRIORITY:-}"
  echo "NODE_VERSION=$(node --version | sed 's/^v//')"
  echo "TOOL=$TOOL"
  echo "TREE=candidate"
  echo "TREE_DIR=$CAND"
  echo "TSC_VERSION_ROOT=$(cd "$CAND" && $PNPM exec tsc --version)"
} > "$TMP"
RC=1
case "$TOOL" in
  domain-print-sync)
    echo "REPLACEMENT=esbuild" >> "$TMP"
    cd "$CAND" && node "$SCRIPTS/k4-n3-probe.js" > "$OUT" 2>&1
    RC=$?
    if [ "$RC" -eq 0 ] && grep -q "^PRINT_CSS_EQUAL=true" "$OUT" && grep -q "^GUARD_RESULTS_EQUAL=true" "$OUT"; then
      echo "TRANSFORM_OK=1" >> "$TMP"
    else
      echo "TRANSFORM_OK=0" >> "$TMP"
    fi
    if grep -q "^ESBUILD_NEEDS_MODULE_ARGUMENT=true" "$OUT"; then
      echo "MODULE_ARGUMENT=module (the sync.ts evaluator must pass a third argument named module; esbuild cjs output assigns module.exports)" >> "$TMP"
    else
      echo "MODULE_ARGUMENT=none needed" >> "$TMP"
    fi
    ;;
  activity-tutorial-checker)
    echo "REPLACEMENT=oxc-parser" >> "$TMP"
    cd "$CAND" && node "$SCRIPTS/n5-probe.js" > "$OUT" 2>&1
    RC=$?
    if [ "$RC" -eq 0 ] && grep -q "^SAMPLES_PARSED_CLEAN=2 of 2" "$OUT" && ! grep -q "=not-observed" "$OUT" && grep -q "^PARSE_ERROR_DETECTED=true" "$OUT"; then
      echo "PARSE_OK=1" >> "$TMP"
    else
      echo "PARSE_OK=0" >> "$TMP"
    fi
    ;;
  ts-node)
    echo "REPLACEMENT=tsx (scripts) and native Node TypeScript loading (jest configs)" >> "$TMP"
    LOADER_FILE="$JSON_DIR/k4-loader-check.ts"
    echo 'const n: number = 1; console.log("LOADER_OK=" + n);' > "$LOADER_FILE"
    (cd "$CAND/apps/reading-advantage" && timeout 300 $PNPM exec tsx "$LOADER_FILE") > "$OUT" 2>&1
    RC=$?
    LOADER_LINE="$(grep '^LOADER_OK=' "$OUT" | head -1)"
    JEST_FIRST=0
    for APP in reading-advantage advantage-games; do
      cd "$CAND/apps/$APP" || exit 97
      timeout 300 node --import "$SCRIPTS/n6-block-tsnode.mjs" "$CAND/node_modules/jest/bin/jest.js" --showConfig > "$JSON_DIR/K4-blocked-$APP.txt" 2> "$JSON_DIR/K4-blocked-$APP.err"
      JRC=$?
      echo "SHOWCONFIG_EXIT_$APP=$JRC" >> "$TMP"
      echo "SHOWCONFIG_LINES_$APP=$(wc -l < "$JSON_DIR/K4-blocked-$APP.txt")" >> "$TMP"
      echo "TSNODE_BLOCK_HITS_$APP=$(grep -c TSNODE_LOAD_BLOCKED "$JSON_DIR/K4-blocked-$APP.err")" >> "$TMP"
      if [ "$JRC" -ne 0 ] && [ "$JEST_FIRST" -eq 0 ]; then JEST_FIRST=$JRC; fi
    done
    if [ "$RC" -eq 0 ] && [ "$LOADER_LINE" = "LOADER_OK=1" ] && [ "$JEST_FIRST" -eq 0 ]; then
      echo "LOADER_OK=1" >> "$TMP"
    else
      echo "LOADER_OK=0" >> "$TMP"
    fi
    ;;
  tsup-dts)
    echo "REPLACEMENT=tsc --emitDeclarationOnly of the TypeScript 7 CLI" >> "$TMP"
    TSC7="$CAND/node_modules/typescript/bin/tsc"
    SCRATCH="$JSON_DIR/k4-dts-scratch"
    rm -rf "$SCRATCH"
    cd "$CAND/packages/game-contracts" || exit 97
    echo "TSC7_VERSION=$($TSC7 --version)" >> "$TMP"
    timeout 600 "$TSC7" -p tsconfig.json --emitDeclarationOnly --declaration --noEmit false --outDir "$SCRATCH" --rootDir src > "$JSON_DIR/K4-tsc7.out" 2>&1
    EMIT=$?
    echo "TSC7_EMIT_EXIT=$EMIT" >> "$TMP"
    echo "TSC7_DIAGNOSTICS=$(grep -cE 'error TS[0-9]+' "$JSON_DIR/K4-tsc7.out")" >> "$TMP"
    echo "TSC7_EMITTED_DTS_FILES=$(find "$SCRATCH" -name '*.d.ts' | wc -l)" >> "$TMP"
    head -5 "$JSON_DIR/K4-tsc7.out" >> "$TMP"
    # The control declaration file comes from the tsup output of the role (control) tree, gate N7.
    node "$SCRIPTS/n7-compare.js" "$ROLE/packages/game-contracts/dist/index.d.ts" "$SCRATCH/index.d.ts" "$ROLE" > "$OUT" 2>&1
    RC=$?
    rm -rf "$SCRATCH"
    # The candidate package build scripts (tsup without dts, then tsc) for all five --dts packages.
    bash "$SCRIPTS/k4-dts-all.sh" "$CAND" "$ROLE" > "$JSON_DIR/K4-dts-all.out" 2>&1
    cat "$JSON_DIR/K4-dts-all.out" >> "$TMP"
    if [ "$RC" -eq 0 ] && grep -q "^DTS_EXPORT_SETS_EQUAL=true" "$OUT" && grep -q "^DTS_ALL_OK=1" "$JSON_DIR/K4-dts-all.out"; then
      echo "DTS_OK=1" >> "$TMP"
    else
      echo "DTS_OK=0" >> "$TMP"
    fi
    ;;
  *)
    echo "UNKNOWN_TOOL=$TOOL" >> "$TMP"
    ;;
esac
{
  echo "PROBE_EXIT=$RC"
  echo "--- probe output"
  cat "$OUT"
  echo "EXIT=$RC"
  echo "ELAPSED_S=$(( $(date +%s) - START ))"
} >> "$TMP"
mv "$TMP" "$LOG"
rm -f "$OUT"
exit 0
