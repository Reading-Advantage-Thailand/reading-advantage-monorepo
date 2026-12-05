#!/usr/bin/env bash
# Drizzle metadata check for Phase P3 round 4 (A F15).
# Requires `pnpm --filter @reading-advantage/db exec drizzle-kit check`
# to exit 0: every migration snapshot needs its own identity and a
# correct prevId link. The SQL migration itself is not executed here.
set -uo pipefail

self_test() {
  local cases=0 failed=0
  pass() { cases=$((cases+1)); echo "SELFTEST PASS: $1"; }
  fail() { cases=$((cases+1)); failed=$((failed+1)); echo "SELFTEST FAIL: $1"; }

  if pnpm --filter @reading-advantage/db exec drizzle-kit --version >/dev/null 2>&1; then
    pass "drizzle-kit is executable"
  else
    fail "drizzle-kit must be executable"
  fi
  if [ -d "packages/db/drizzle/meta" ]; then
    pass "migration meta directory exists"
  else
    fail "migration meta directory is missing"
  fi
  if [ -f "packages/db/drizzle/meta/_journal.json" ]; then
    pass "migration journal exists"
  else
    fail "migration journal is missing"
  fi
  if bash -n "$0"; then
    pass "self syntax valid"
  else
    fail "self syntax invalid"
  fi
  echo "selftest_cases=$cases selftest_failed=$failed"
  [ "$failed" -eq 0 ]
}

if [ "${1:-}" = "--self-test" ]; then
  self_test
  exit $?
fi

if pnpm --filter @reading-advantage/db exec drizzle-kit check; then
  echo "drizzle_meta_check=0"
else
  echo "drizzle_meta_check=1"
  exit 1
fi
