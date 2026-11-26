#!/usr/bin/env bash
# build-config.sh — Red check for the build path, Dockerfile, and review config.
#
# Fails on the current files (./web context, npm ci Dockerfile, missing
# review config) and passes on the Storytime-shaped fixture in --self-test.
# Usage: bash measure/tracks/reading_standard_base_20261126/checks/build-config.sh [--self-test]
set -uo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/../../../.." && pwd)"
if [ ! -d "$REPO_ROOT/apps/reading-advantage" ]; then
  REPO_ROOT="$(cd "$SCRIPT_DIR/../../.." && pwd)"
fi

FAILED=0
PASS_COUNT=0
FAIL_COUNT=0
RESULTS=()

pass() {
  RESULTS+=("PASS: $1")
  PASS_COUNT=$((PASS_COUNT + 1))
}

fail() {
  RESULTS+=("FAIL: $1")
  FAIL_COUNT=$((FAIL_COUNT + 1))
  FAILED=1
}

# Core assertion engine. Prints one === line per group and returns the
# failure count as the exit code. It never touches the outer globals, so
# --self-test can run it twice in isolation.
assert_file_set() {
  local cloud="$1"
  local review="$2"
  local docker="$3"
  local nextcfg="$4"
  local label="$5"
  local local_failed=0

  echo "=== ${label}: cloudbuild uses the app Dockerfile ==="
  if [ -f "$cloud" ] && grep -q -F "apps/reading-advantage/Dockerfile" "$cloud"; then
    echo "label=${label} dockerfile_flag=1 result=pass"
  else
    echo "label=${label} dockerfile_flag=0 result=fail"
    local_failed=$((local_failed + 1))
  fi

  echo "=== ${label}: cloudbuild leaves the missing web context ==="
  if [ -f "$cloud" ] && grep -q -F '"./web"' "$cloud"; then
    echo "label=${label} context_web=1 result=fail"
    local_failed=$((local_failed + 1))
  elif [ -f "$cloud" ] && grep -q -F '"web"' "$cloud"; then
    echo "label=${label} context_web=1 result=fail"
    local_failed=$((local_failed + 1))
  else
    echo "label=${label} context_web=0 result=pass"
  fi

  echo "=== ${label}: review config exists ==="
  review_present=1
  if [ -f "$review" ]; then
    echo "label=${label} review_config_missing=0 result=pass"
  else
    echo "label=${label} review_config_missing=1 result=fail"
    local_failed=$((local_failed + 1))
    review_present=0
  fi

  if [ "$review_present" -eq 1 ]; then
  echo "=== ${label}: review config holds two steps ==="
  step_count=$(grep -c -E '^[[:space:]]*-[[:space:]]+name:' "$review" || true)
  if [ "$step_count" -eq 2 ]; then
    echo "label=${label} review_steps=2 result=pass"
  else
    echo "label=${label} review_steps=$step_count result=fail"
    local_failed=$((local_failed + 1))
  fi

  echo "=== ${label}: review tag differs from production ==="
  if grep -q -F 'reading-advantage-review:$BUILD_ID' "$review" \
    && grep -q -F 'primary-advantage-repo' "$review" \
    && ! grep -q -F 'web/reading-advantage-web' "$review"; then
    echo "label=${label} review_tag=1 result=pass"
  else
    echo "label=${label} review_tag=0 result=fail"
    local_failed=$((local_failed + 1))
  fi

  echo "=== ${label}: review config holds no deploy token ==="
  if grep -q -E 'gcloud|run deploy|--set-env-vars' "$review"; then
    echo "label=${label} deploy_token=1 result=fail"
    local_failed=$((local_failed + 1))
  else
    echo "label=${label} deploy_token=0 result=pass"
  fi
  fi

  echo "=== ${label}: Dockerfile uses pnpm ==="
  if [ -f "$docker" ] && grep -q -F 'npm ci' "$docker"; then
    echo "label=${label} dockerfile_npm_ci=1 result=fail"
    local_failed=$((local_failed + 1))
  elif [ -f "$docker" ] \
    && grep -q -F 'pnpm install --frozen-lockfile' "$docker" \
    && grep -q -F 'turbo prune reading-advantage --docker' "$docker" \
    && grep -q -F 'pnpm turbo run build --filter=reading-advantage' "$docker"; then
    echo "label=${label} dockerfile_pnpm=1 result=pass"
  else
    echo "label=${label} dockerfile_pnpm=0 result=fail"
    local_failed=$((local_failed + 1))
  fi

  echo "=== ${label}: Dockerfile base and runner ==="
  if [ -f "$docker" ] \
    && grep -q -F 'node:22-alpine' "$docker" \
    && grep -q -F 'corepack' "$docker" \
    && grep -q -F 'pnpm@11.8.0' "$docker" \
    && grep -q -F 'public' "$docker" \
    && grep -q -F 'PORT=8080' "$docker" \
    && grep -q -F 'apps/reading-advantage/server.js' "$docker"; then
    echo "label=${label} runner=1 result=pass"
  else
    echo "label=${label} runner=0 result=fail"
    local_failed=$((local_failed + 1))
  fi

  echo "=== ${label}: Dockerfile forbids prisma copy and root build ==="
  if [ -f "$docker" ] && grep -q -F 'prisma/' "$docker"; then
    echo "label=${label} prisma_copy=1 result=fail"
    local_failed=$((local_failed + 1))
  else
    echo "label=${label} prisma_copy=0 result=pass"
  fi
  if [ -f "$docker" ] && grep -q -F 'npm run build' "$docker"; then
    echo "label=${label} root_build=1 result=fail"
    local_failed=$((local_failed + 1))
  else
    echo "label=${label} root_build=0 result=pass"
  fi

  echo "=== ${label}: standalone output ==="
  if [ -f "$nextcfg" ] && grep -q -F 'output: "standalone"' "$nextcfg"; then
    echo "label=${label} standalone=1 result=pass"
  else
    echo "label=${label} standalone=0 result=fail"
    local_failed=$((local_failed + 1))
  fi

  echo "=== ${label}: no baked service secret ==="
  if [ -f "$docker" ] && grep -E '^[[:space:]]*(ARG|ENV)[[:space:]]+SERVICE_ACCOUNT_KEY' "$docker" >/dev/null 2>&1; then
    echo "label=${label} baked_secret=1 result=fail"
    local_failed=$((local_failed + 1))
  else
    echo "label=${label} baked_secret=0 result=pass"
  fi

  return "$local_failed"
}

run_real_check() {
  echo "=== build-config: real files ==="
  rc=0
  assert_file_set \
    "$REPO_ROOT/apps/reading-advantage/cloudbuild.yaml" \
    "$REPO_ROOT/apps/reading-advantage/cloudbuild-review.yaml" \
    "$REPO_ROOT/apps/reading-advantage/Dockerfile" \
    "$REPO_ROOT/apps/reading-advantage/next.config.ts" \
    "build-config" || rc=$?
  if [ "$rc" -eq 0 ]; then
    pass "build-config passes with fail=0"
  else
    fail "build-config fails with fail=$rc"
  fi
}

run_self_test() {
  echo "=== self-test: bad files fail ==="
  bad_rc=0
  assert_file_set \
    "$REPO_ROOT/apps/reading-advantage/cloudbuild.yaml" \
    "$REPO_ROOT/apps/reading-advantage/cloudbuild-review.yaml" \
    "$REPO_ROOT/apps/reading-advantage/Dockerfile" \
    "$REPO_ROOT/apps/reading-advantage/next.config.ts" \
    "selftest-bad" || bad_rc=$?
  if [ "$bad_rc" -ge 3 ]; then
    pass "self-test bad fixture fails with fail=$bad_rc"
  else
    fail "self-test bad fixture passed unexpectedly fail=$bad_rc"
  fi

  echo "=== self-test: good fixture passes ==="
  tmpdir="$(mktemp -d)"
  mkdir -p "$tmpdir/apps/reading-advantage"
  cat > "$tmpdir/apps/reading-advantage/cloudbuild.yaml" <<'EOF'
steps:
  - name: "gcr.io/cloud-builders/docker"
    args: ["build", "-f", "apps/reading-advantage/Dockerfile", "-t", "img", "."]
EOF
  cat > "$tmpdir/apps/reading-advantage/cloudbuild-review.yaml" <<'EOF'
steps:
  - name: "gcr.io/cloud-builders/docker"
    env: ["DOCKER_BUILDKIT=1"]
    args: ["build", "-f", "apps/reading-advantage/Dockerfile", "-t", "asia-southeast1-docker.pkg.dev/$PROJECT_ID/primary-advantage-repo/reading-advantage-review:$BUILD_ID", "."]
  - name: "gcr.io/cloud-builders/docker"
    args: ["push", "asia-southeast1-docker.pkg.dev/$PROJECT_ID/primary-advantage-repo/reading-advantage-review:$BUILD_ID"]
EOF
  cat > "$tmpdir/apps/reading-advantage/Dockerfile" <<'EOF'
FROM node:22-alpine AS base
RUN corepack enable && corepack prepare pnpm@11.8.0 --activate
RUN pnpm dlx turbo prune reading-advantage --docker
RUN pnpm install --frozen-lockfile
RUN pnpm turbo run build --filter=reading-advantage
COPY apps/reading-advantage/public ./apps/reading-advantage/public
ENV PORT=8080
CMD ["node", "apps/reading-advantage/server.js"]
EOF
  cat > "$tmpdir/apps/reading-advantage/next.config.ts" <<'EOF'
const nextConfig = { output: "standalone" };
export default nextConfig;
EOF
  good_rc=0
  assert_file_set \
    "$tmpdir/apps/reading-advantage/cloudbuild.yaml" \
    "$tmpdir/apps/reading-advantage/cloudbuild-review.yaml" \
    "$tmpdir/apps/reading-advantage/Dockerfile" \
    "$tmpdir/apps/reading-advantage/next.config.ts" \
    "selftest-good" || good_rc=$?
  rm -rf "$tmpdir"
  if [ "$good_rc" -eq 0 ]; then
    pass "self-test good fixture passes"
  else
    fail "self-test good fixture fails with fail=$good_rc"
  fi
}

if [ "${1:-}" = "--self-test" ]; then
  run_self_test
else
  run_real_check
fi

total=$((PASS_COUNT + FAIL_COUNT))
echo "=== Total: $total checks (PASS=$PASS_COUNT, FAIL=$FAIL_COUNT) ==="
echo "build_config_checks_total=$total build_config_pass=$PASS_COUNT build_config_fail=$FAIL_COUNT"
exit "$FAILED"
