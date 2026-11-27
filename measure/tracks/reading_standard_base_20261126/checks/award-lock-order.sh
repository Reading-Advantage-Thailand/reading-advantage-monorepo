#!/usr/bin/env bash
# Award lock-order check for Phase P3 round 5 (H1 static companion).
# The live four-request test is the authority; this scan keeps the
# ordering rule visible: the in-process award lock must be taken before
# any pool connection (db.transaction) on every award path.
set -uo pipefail

self_test() {
  local cases=0 failed=0
  pass() { cases=$((cases+1)); echo "SELFTEST PASS: $1"; }
  fail() { cases=$((cases+1)); failed=$((failed+1)); echo "SELFTEST FAIL: $1"; }

  tmp="$(mktemp -d)"
  # shellcheck disable=SC2064
  trap "rm -rf '$tmp'" EXIT
  cat > "$tmp/good.ts" <<'EOF'
const lock = acquire();
const tx = await db.transaction(work);
EOF
  cat > "$tmp/bad.ts" <<'EOF'
const tx = await db.transaction(work);
const lock = acquire();
EOF
  if bash "$0" "$tmp/good.ts" >/dev/null 2>&1; then
    pass "lock-before-connection passes"
  else
    fail "lock-before-connection must pass"
  fi
  if bash "$0" "$tmp/bad.ts" >/dev/null 2>&1; then
    fail "connection-before-lock must fail"
  else
    pass "connection-before-lock fails"
  fi
  if bash "$0" "$tmp/does-not-exist.ts" >/dev/null 2>&1; then
    fail "missing file must fail"
  else
    pass "missing file fails"
  fi
  echo "selftest_cases=$cases selftest_failed=$failed"
  [ "$failed" -eq 0 ]
}

if [ "${1:-}" = "--self-test" ]; then
  self_test
  exit $?
fi

TARGET="${1:-apps/reading-advantage/server/game-completion.ts}"
if [ ! -f "$TARGET" ]; then
  echo "award_lock_order_target_missing=1 file=$TARGET"
  exit 1
fi
lock_line="$(grep -n "withAwardLock\|acquireLock\|awardLock\|acquire()" "$TARGET" | head -1 | cut -d: -f1)"
tx_line="$(grep -n "db.transaction" "$TARGET" | head -1 | cut -d: -f1)"
if [ -z "${lock_line:-}" ] && [ -n "${tx_line:-}" ]; then
  echo "award_lock_order_no_lock=1 tx_line=$tx_line file=$TARGET"
  exit 1
fi
if [ -z "${lock_line:-}" ] || [ -z "${tx_line:-}" ]; then
  echo "award_lock_order_markers_missing=1 file=$TARGET"
  exit 1
fi
if [ "$lock_line" -lt "$tx_line" ]; then
  echo "award_lock_order_ok=1 lock_line=$lock_line tx_line=$tx_line file=$TARGET"
  exit 0
fi
echo "award_lock_order_inverted=1 lock_line=$lock_line tx_line=$tx_line file=$TARGET"
exit 1
