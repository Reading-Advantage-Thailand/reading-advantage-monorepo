#!/usr/bin/env bash
# XP live-database check for Phase P3 round 3.
# Starts an isolated Postgres container, migrates it with the repo
# migrations, runs the migration-backed xp-live Jest suites against it,
# then removes the container. Never touches the protected databases.
set -uo pipefail

if [ -d "measure/archive/reading_standard_base_20261126" ]; then
  TRACK="measure/archive/reading_standard_base_20261126"
else
  TRACK="measure/tracks/reading_standard_base_20261126"
fi
IMAGE="postgres:16-alpine"
PORT="${XP_LIVE_PORT:-15432}"
NAME="${XP_LIVE_CONTAINER:-reading-xp-live-review}"
DB_NAME="xp_live_review"
DB_URL="postgresql://postgres:postgres@127.0.0.1:${PORT}/${DB_NAME}"
CID=""

# Containers this check must never start, stop, or remove.
protected_name() {
  case "$1" in
    reading-advantage-postgres|reading-advantage-pgbouncer|reading-review-a-p3-511891c)
      return 0 ;;
  esac
  return 1
}

fail() { echo "FAIL: $1"; }
pass() { echo "PASS: $1"; }

self_test() {
  local cases=0 failed=0
  pass() { cases=$((cases+1)); echo "SELFTEST PASS: $1"; }
  fail() { cases=$((cases+1)); failed=$((failed+1)); echo "SELFTEST FAIL: $1"; }

  if protected_name "reading-advantage-postgres"; then
    pass "protected postgres refused"
  else
    fail "protected postgres must be refused"
  fi
  if protected_name "reading-advantage-pgbouncer"; then
    pass "protected pgbouncer refused"
  else
    fail "protected pgbouncer must be refused"
  fi
  if protected_name "reading-review-a-p3-511891c"; then
    pass "stranded audit container refused"
  else
    fail "stranded audit container must be refused"
  fi
  if protected_name "$NAME"; then
    fail "own container name must be accepted"
  else
    pass "own container name accepted"
  fi
  if [ -n "$PORT" ] && [ "$PORT" -eq "$PORT" ] 2>/dev/null; then
    pass "port is numeric port=$PORT"
  else
    fail "port must be numeric"
  fi
  if bash -n "$0"; then
    pass "self syntax valid"
  else
    fail "self syntax invalid"
  fi
  # A trap with no container started must keep the exit code.
  trap_out="$( ( set -u; TRAP_CID=""; trap 'trap_rc=$?; if [ -n "$TRAP_CID" ]; then echo "remove $TRAP_CID"; fi; exit "$trap_rc"' EXIT; false ) 2>&1 )"
  # shellcheck disable=SC2181
  if [ "$?" -eq 1 ] && ! printf '%s' "$trap_out" | grep -q "unbound variable"; then
    pass "empty trap keeps exit code"
  else
    fail "empty trap breaks the exit code"
  fi
  echo "selftest_cases=$cases selftest_failed=$failed"
  [ "$failed" -eq 0 ]
}

if [ "${1:-}" = "--self-test" ]; then
  self_test
  exit $?
fi

if protected_name "$NAME"; then
  echo "xp_live_db_refused=1 name=$NAME"
  exit 1
fi

cleanup() {
  local rc=$?
  if [ -n "$CID" ]; then
    if docker rm -f "$CID" >/dev/null 2>&1; then
      echo "xp_live_db_removed=1"
    else
      echo "xp_live_db_removed=0"
      rc=1
    fi
  fi
  exit "$rc"
}
trap cleanup EXIT

if ss -ltn 2>/dev/null | grep -q ":${PORT} "; then
  echo "xp_live_db_port_busy=1 port=$PORT"
  exit 1
fi

CID="$(docker run -d --name "$NAME" -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB="$DB_NAME" -p "127.0.0.1:${PORT}:5432" "$IMAGE")"
echo "xp_live_db_container=$CID"

ready=0
for _ in $(seq 1 60); do
  if docker exec "$CID" pg_isready -U postgres -d "$DB_NAME" >/dev/null 2>&1; then
    ready=1
    break
  fi
  sleep 1
done
if [ "$ready" -ne 1 ]; then
  echo "xp_live_db_ready=0"
  exit 1
fi
echo "xp_live_db_ready=1"

if ! DATABASE_URL="$DB_URL" pnpm --filter @reading-advantage/db migrate; then
  echo "xp_live_db_migrated=0"
  exit 1
fi
echo "xp_live_db_migrated=1"

# Wall clock: a hang must never exceed 10 minutes. `timeout` returns 124
# on breach so the failure is explicit, and the EXIT trap still removes
# the container.
# Optional first arg scopes the Jest run (default: every xp-live suite).
PATTERN="${1:-xp-live}"
if ! timeout 600 env DATABASE_URL="$DB_URL" XP_LIVE_DB=1 XP_LIVE_STRICT=1 CI=true pnpm --filter reading-advantage test --runInBand --testPathPatterns="$PATTERN" --detectOpenHandles --testTimeout=60000; then
  rc=$?
  if [ "$rc" -eq 124 ]; then
    echo "xp_live_db_tests=timeout"
  else
    echo "xp_live_db_tests=0"
  fi
  exit 1
fi
echo "xp_live_db_tests=1"
echo "xp_live_db_done=1"
