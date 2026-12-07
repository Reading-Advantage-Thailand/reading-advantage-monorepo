#!/usr/bin/env bash
# Narrow gate bodies N1 to N7 (test-strategy.md section 7a.7). Runs under gate.sh under heavy-run.sh.
# Usage: n-job.sh <N1..N7> [tree]. The tree defaults to the repository of this script (control).
# Vitest runs write a JSON report outside the repository, to $P5_JSON_DIR (default: the probe folder).
# Each step prints STEP_EXIT_<k>=<code>. The job prints COMBINED_EXIT=<first non-zero step code, else 0>.
GATE="$1"
SCRIPTS="$(cd "$(dirname "$0")" && pwd)"
X="${2:-$(git -C "$SCRIPTS" rev-parse --show-toplevel)}"
PNPM="corepack pnpm@11.8.0"
JSON_DIR="${P5_JSON_DIR:-/home/daniebo/Desktop/rama-worktrees/ts7-phase5-probe/json}"
TAG="${P5_TREE_TAG:-control}"
mkdir -p "$JSON_DIR"
export CI=1 TURBO_CONCURRENCY=1
FIRST=0
step() {
  local k="$1"
  shift
  "$@"
  local rc=$?
  echo "STEP_EXIT_${k}=${rc}"
  if [ "$rc" -ne 0 ] && [ "$FIRST" -eq 0 ]; then FIRST=$rc; fi
}
vitest_step() {
  local k="$1" dir="$2" cap="$3"
  shift 3
  cd "$dir" || return 97
  timeout "$cap" $PNPM exec vitest run "$@" --maxWorkers=1 --reporter=default --reporter=json \
    --outputFile.json="$JSON_DIR/${GATE}-${TAG}-${k}.json"
}
case "$GATE" in
  N1)
    # The default config runs a Drizzle migration that needs Postgres on 127.0.0.1:5432. Loopback refused
    # the connection in this role (first N1 run, exit 1, no test file ran). The unit config is DB-free
    # and names this eslint contract test. Control and candidate both use it.
    step 1 vitest_step 1 "$X/apps/science-advantage" 600 --config vitest.unit.config.ts \
      lib/observability/__tests__/eslint-no-console.test.ts \
      lib/observability/__tests__/eslint-no-console.exclusions.test.ts \
      lib/observability/__tests__/eslint-no-console.adversarial.test.ts
    ;;
  N2)
    step 1 vitest_step 1 "$X/packages/architecture-enforcement" 900 \
      src/__tests__/analyzer-resolution.test.ts src/__tests__/inventory.test.ts \
      src/__tests__/analyzer-hardening.test.ts src/__tests__/database-counterexamples.test.ts
    ;;
  N3)
    step 1 vitest_step 1 "$X/packages/domain" 600 src/primary-books/__tests__/sync-print-kit.test.ts
    step 2 vitest_step 2 "$X" 600 tests/security-upgrade-adversarial.test.ts tests/security-upgrade-p2-adversarial.test.ts
    ;;
  N4)
    step 1 vitest_step 1 "$X/apps/marketing" 1500 app/__tests__/phase-7-i18n-lang.red.test.tsx
    ;;
  N5)
    step 1 vitest_step 1 "$X/packages/activity-tutorial" 600 src/__tests__/protocol.test.ts
    ;;
  N6)
    step 1 bash -c "cd '$X/apps/reading-advantage' && timeout 300 $PNPM exec jest --showConfig > '$JSON_DIR/N6-$TAG-reading-showconfig.txt' 2>&1; rc=\$?; echo SHOWCONFIG_LINES=\$(wc -l < '$JSON_DIR/N6-$TAG-reading-showconfig.txt'); exit \$rc"
    step 2 bash -c "cd '$X/apps/advantage-games' && timeout 300 $PNPM exec jest --showConfig > '$JSON_DIR/N6-$TAG-games-showconfig.txt' 2>&1; rc=\$?; echo SHOWCONFIG_LINES=\$(wc -l < '$JSON_DIR/N6-$TAG-games-showconfig.txt'); exit \$rc"
    # The loader check writes a temp file outside the repository and never runs backfill-schools.ts.
    LOADER_FILE="$JSON_DIR/n6-loader-check.ts"
    echo 'const n: number = 1; console.log("LOADER_OK=" + n);' > "$LOADER_FILE"
    # The loader comes from the manifest script of the tree. The probe replaces the script file,
    # so the database script never runs. A manifest that names no known loader stops the step.
    LOADER_CMD="$(node -e '
      const s = require(process.argv[1]).scripts["backfill:schools"] || "";
      const m = s.match(/(?<![\w.-])(ts-node|tsx|swc-node|jiti)(?![\w.-])/);
      process.stdout.write(m ? m[1] : "");' "$X/apps/reading-advantage/package.json")"
    echo "LOADER_SOURCE=manifest"
    echo "LOADER_COMMAND=$LOADER_CMD"
    step 3 bash -c "[ -n '$LOADER_CMD' ] && cd '$X/apps/reading-advantage' && timeout 300 $PNPM exec '$LOADER_CMD' '$LOADER_FILE'"
    # Option parity of the jest transform in both apps (F5): the candidate options against the control options.
    if [ "$TAG" = "candidate" ]; then
      step 4 node "$SCRIPTS/n6-compare.js" "$JSON_DIR/N6-control-reading-showconfig.txt" "$JSON_DIR/N6-candidate-reading-showconfig.txt" reading-advantage
      step 5 node "$SCRIPTS/n6-compare.js" "$JSON_DIR/N6-control-games-showconfig.txt" "$JSON_DIR/N6-candidate-games-showconfig.txt" advantage-games
    fi
    ;;
  N7)
    step 1 bash -c "cd '$X/packages/game-contracts' && timeout 600 $PNPM run build"
    step 2 bash -c "cd '$X/packages/game-contracts' && test -f dist/index.d.ts && echo DTS_OK=1 || { echo DTS_OK=0; exit 1; }"
    ;;
  *)
    echo "UNKNOWN_GATE=$GATE"
    exit 64
    ;;
esac
echo "COMBINED_EXIT=$FIRST"
exit "$FIRST"
