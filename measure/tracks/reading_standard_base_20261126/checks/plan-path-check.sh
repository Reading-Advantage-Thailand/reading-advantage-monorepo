#!/usr/bin/env bash
# plan-path-check.sh — check plan.md artifact paths and P1 numbering.
#
# Numbering map (test-strategy.md section 4.1 is stale by one task):
# strategy P1.4 test baseline is plan P1.5; P1.5 check-types is plan
# P1.6; P1.6 lint is plan P1.7; P1.7 build is plan P1.8; P1.8 owner
# check is plan P1.9 [b] deferred:pm. R1 added plan P1.4 as the
# install task. This check enforces the plan numbering.
#
# Rule 1: a checks/<name> or gates/<name> token on a command line
# (python3, bash, test, grep, HEAVY, &&, output redirect, git,
# docker, pnpm, curl, CI=true) carries the full prefix
# measure/tracks/reading_standard_base_20261126/. Tokens with
# <placeholders> or *globs* are patterns, not runnable paths.
# Prose lines (test-first notes, evidence) may use short names.
# Rule 2: the plan keeps the P1.4 install task and deferred P1.9.
# Usage: bash checks/plan-path-check.sh [plan.md]
set -uo pipefail

TRACK_PREFIX="measure/tracks/reading_standard_base_20261126"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PLAN="${1:-$SCRIPT_DIR/../plan.md}"
FAILED=0
FAIL_COUNT=0
CHECKED=0

fail() {
  echo "plan_path_fail=$1"
  FAILED=1
  FAIL_COUNT=$((FAIL_COUNT + 1))
}

TOKEN_RE="(measure/tracks/reading_standard_base_20261126/)?(checks|gates)/[^[:space:]\"'\`()]+"
CMD_RE="(^|[[:space:]\"'\`])(python3|bash|test -|grep|HEAVY|git|docker|pnpm|curl|CI=true)([[:space:]]|$)"

if [ ! -f "$PLAN" ]; then
  fail "plan_missing file=$PLAN"
  echo "plan_path_lines=0 plan_path_checked=0 plan_path_failed=$FAIL_COUNT"
  exit 1
fi

N=0
while IFS= read -r line; do
  N=$((N + 1))
  if [[ "$line" =~ $CMD_RE ]] || [[ "$line" == *"&&"* ]] || [[ "$line" == *"> "* ]]; then
    while IFS= read -r token; do
      case "$token" in
        *[\<\*]*) continue ;;
      esac
      case "$token" in
        "$TRACK_PREFIX"/checks/*|"$TRACK_PREFIX"/gates/*) CHECKED=$((CHECKED + 1)) ;;
        *) fail "line=$N token=$token" ;;
      esac
    done < <(grep -o -E "$TOKEN_RE" <<<"$line" || true)
  fi
done < "$PLAN"

if ! grep -Eq 'P1\.4.*Install|Install.*P1\.4' "$PLAN"; then
  fail "missing_anchor=P1.4-install-task"
fi
if ! grep -q 'pnpm install --frozen-lockfile' "$PLAN"; then
  fail "missing_anchor=install-command"
fi
if ! grep -Eq '\[b\].*P1\.9.*deferred:pm|P1\.9.*\[b\].*deferred:pm' "$PLAN"; then
  fail "missing_anchor=P1.9-deferred"
fi

echo "plan_path_lines=$N plan_path_checked=$CHECKED plan_path_failed=$FAIL_COUNT"
exit "$FAILED"
