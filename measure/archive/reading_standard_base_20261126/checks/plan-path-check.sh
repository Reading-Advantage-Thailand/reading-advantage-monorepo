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
# A token counts only when it starts at the line start or after
# whitespace or a quote, backtick, paren, or bracket: a longer
# string such as wrong/measure/tracks/... fails. Prose lines
# (test-first notes, evidence) may use short names.
# Rule 2: the plan keeps real task headings, the P1.4 install
# task, and the P1.9 anchor in either accepted form ([b] deferred:pm
# or [x] PM-verified with a 7-character SHA), and holds at least one
# checked path.
# Usage: bash checks/plan-path-check.sh [plan.md]
# Self-test: bash checks/plan-path-check.sh --self-test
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

p19_anchor_ok() {
  local target="$1"
  if grep -Eq '\[b\].*P1\.9.*deferred:pm|P1\.9.*\[b\].*deferred:pm' "$target"; then
    return 0
  fi
  if grep -Eq '\[x\].*P1\.9.*PM-verified.*[0-9a-f]{7}|\[x\].*P1\.9.*[0-9a-f]{7}.*PM-verified' "$target"; then
    return 0
  fi
  return 1
}

if [ "${1:-}" = "--self-test" ]; then
  echo "=== P1.9 anchor fixtures ==="
  SELF_PASS=0
  SELF_FAIL_COUNT=0
  SELF_RESULTS=()
  SELF_TMP="$(mktemp -d)"
  # shellcheck disable=SC2064
  trap "rm -rf $SELF_TMP" EXIT
  cp "$SCRIPT_DIR/../plan.md" "$SELF_TMP/plan-old.md"
  sed 's/^- \[b\] Task: P1\.9.*/- [x] Task: P1.9 Measure - User Manual Verification PM-verified 2026-11-27 (abcdef1)/' "$SELF_TMP/plan-old.md" > "$SELF_TMP/plan-new.md"
  sed 's/^- \[b\] Task: P1\.9.*/- [ ] Task: P1.9 Measure - User Manual Verification (Protocol in workflow.md)/' "$SELF_TMP/plan-old.md" > "$SELF_TMP/plan-neither.md"
  grep -q 'PM-verified 2026-11-27 (abcdef1)' "$SELF_TMP/plan-new.md" || { echo "selftest_setup_fail=new_fixture"; exit 2; }
  grep -q '^- \[ \] Task: P1\.9' "$SELF_TMP/plan-neither.md" || { echo "selftest_setup_fail=neither_fixture"; exit 2; }
  SELF_CHECK="${BASH_SOURCE[0]}"
  if bash "$SELF_CHECK" "$SELF_TMP/plan-old.md" >/dev/null 2>&1; then
    SELF_RESULTS+=("PASS: old [b] deferred:pm plan exits 0"); SELF_PASS=$((SELF_PASS + 1))
  else
    SELF_RESULTS+=("FAIL: old [b] deferred:pm plan exits 0"); SELF_FAIL_COUNT=$((SELF_FAIL_COUNT + 1))
  fi
  if bash "$SELF_CHECK" "$SELF_TMP/plan-new.md" >/dev/null 2>&1; then
    SELF_RESULTS+=("PASS: new [x] PM-verified plan exits 0"); SELF_PASS=$((SELF_PASS + 1))
  else
    SELF_RESULTS+=("FAIL: new [x] PM-verified plan exits 0"); SELF_FAIL_COUNT=$((SELF_FAIL_COUNT + 1))
  fi
  NEITHER_RC=0
  NEITHER_OUT="$(bash "$SELF_CHECK" "$SELF_TMP/plan-neither.md" 2>&1)" || NEITHER_RC=$?
  if [ "$NEITHER_RC" -eq 1 ] && grep -q 'missing_anchor=P1.9-deferred' <<<"$NEITHER_OUT"; then
    SELF_RESULTS+=("PASS: neither plan exits 1 with missing_anchor=P1.9-deferred"); SELF_PASS=$((SELF_PASS + 1))
  else
    SELF_RESULTS+=("FAIL: neither plan exits 1 with missing_anchor=P1.9-deferred rc=$NEITHER_RC"); SELF_FAIL_COUNT=$((SELF_FAIL_COUNT + 1))
  fi
  printf '%s\n' "${SELF_RESULTS[@]}"
  echo "=== Total: 3 checks (PASS=$SELF_PASS FAIL=$SELF_FAIL_COUNT) ==="
  [ "$SELF_FAIL_COUNT" -eq 0 ]
  exit $?
fi

if [ ! -f "$PLAN" ]; then
  fail "plan_missing file=$PLAN"
  echo "plan_path_lines=0 plan_path_checked=0 plan_path_failed=$FAIL_COUNT"
  exit 1
fi

N=0
while IFS= read -r line; do
  N=$((N + 1))
  if [[ "$line" =~ $CMD_RE ]] || [[ "$line" == *"&&"* ]] || [[ "$line" == *"> "* ]]; then
    while IFS= read -r hit; do
      off="${hit%%:*}"
      token="${hit#*:}"
      case "$token" in
        *[\<\*]*) continue ;;
      esac
      if [[ "$token" != "$TRACK_PREFIX"/checks/* && "$token" != "$TRACK_PREFIX"/gates/* ]]; then
        fail "line=$N token=$token"
        continue
      fi
      CHECKED=$((CHECKED + 1))
      if [ "$off" -gt 0 ]; then
        prev="${line:$((off - 1)):1}"
        case "$prev" in
          [[:space:]]|\"|\'|\`|\(|\[) ;;
          *) fail "line=$N wrong_prefix_token=$token" ;;
        esac
      fi
    done < <(grep -o -b -E "$TOKEN_RE" <<<"$line" || true)
  fi
done < "$PLAN"

HEADINGS=$(grep -Ec '^[[:space:]]*- \[[ x~b]\] Task:' "$PLAN" || true)
if [ "$HEADINGS" -eq 0 ]; then
  fail "no_task_headings=1"
fi
if [ "$CHECKED" -eq 0 ]; then
  fail "no_checked_paths=1"
fi

if ! grep -Eq 'P1\.4.*Install|Install.*P1\.4' "$PLAN"; then
  fail "missing_anchor=P1.4-install-task"
fi
if ! grep -q 'pnpm install --frozen-lockfile' "$PLAN"; then
  fail "missing_anchor=install-command"
fi
if ! p19_anchor_ok "$PLAN"; then
  fail "missing_anchor=P1.9-deferred"
fi

echo "plan_path_lines=$N plan_path_checked=$CHECKED plan_path_failed=$FAIL_COUNT"
exit "$FAILED"
