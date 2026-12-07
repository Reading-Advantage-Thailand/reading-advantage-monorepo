#!/usr/bin/env bash
set -euo pipefail

bash tests/orchestrator_catalog.sh
bash tests/orchestrator_marker_vocabulary.sh
bash tests/orchestrator_review_execution_truthfulness.sh

# The architecture step records its verdict. It does not gate this exit code.
# It gates doctor again when architecture_ci_input_pin_20261110 closes task
# 1.4d. Owner: the Monorepo orchestrator.
# The step runs the exact root command on its own bare line, so the
# integration wiring check finds it. The caller captures the output and the
# exit code. The root script holds two pnpm layers, so a CLI exit 2 arrives
# as exit 1. The output lines separate a boundary verdict from a tool failure.
architecture_check_step() {
pnpm architecture:check
}
set +e
architecture_output="$(architecture_check_step 2>&1)"
architecture_status=$?
set -e
printf '%s\n' "$architecture_output"

# Exit 1 is a boundary verdict only when the output holds the CLI verdict line.
# Exit 1 without that line (a failed cd, an uncaught Node error) is a tool failure.
verdict_line_pattern='architecture check: [^ ]+ \(files=[0-9]+, findings=[0-9]+, parseErrors=[0-9]+\)'

if [ "$architecture_status" -eq 0 ] || { [ "$architecture_status" -eq 1 ] && grep -qxE -- "$verdict_line_pattern" <<<"$architecture_output"; }; then
  printf 'ARCHITECTURE: step 4 exits %d; this is a boundary verdict (files, findings, parse errors); the step does not gate this exit code\n' "$architecture_status"
  printf 'DOCTOR: the three structural guard steps gate this exit code\n'
  exit 0
fi

printf 'ARCHITECTURE: step 4 exits %d; this is a tool failure, not a boundary verdict\n' "$architecture_status"
printf 'DOCTOR: the architecture step did not produce a boundary verdict; the gate exits 1\n'
exit 1
