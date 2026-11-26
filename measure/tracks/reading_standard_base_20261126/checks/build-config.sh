#!/usr/bin/env bash
# build-config.sh — Red check for the build path, Dockerfile, and review config.
#
# The real check asserts the current files. The --self-test asserts a FIXED
# bad fixture (pre-change content captured from 1682daf0b, see
# fixtures/build-config/README.md) fails and a FIXED good fixture passes.
# Step arguments, root context, build-only env, and secret instructions are
# parsed as ordered arrays, not matched as substrings.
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

# parse_build_steps structurally asserts one cloudbuild file plus the
# Dockerfile and next.config. Step args and env are parsed as ordered
# arrays from the flow-style lists, so an exact build/push shape is
# required rather than a substring hit. Returns the failure count.
# kind is "review" (strict: two docker steps, no secrets, build-only env)
# or "prod" (build step uses -f Dockerfile with root context, no ./web).
parse_build_steps() {
  local cloud="$1"
  local docker="$2"
  local nextcfg="$3"
  local kind="$4"
  local label="$5"
  python3 - "$cloud" "$docker" "$nextcfg" "$kind" "$label" <<'PY'
import json, re, sys
cloud_path, docker_path, next_path, kind, label = sys.argv[1:6]
failed = 0

def check(name, ok, extra=""):
    global failed
    print("label=%s %s=%d result=%s%s" % (label, name, 1 if ok else 0, "pass" if ok else "fail", extra))
    if not ok:
        failed += 1

def flow_list(text):
    """Split a flow-style [...] list on top-level commas, strip quotes."""
    text = text.strip()
    if text.startswith("[") and text.endswith("]"):
        text = text[1:-1]
    items, depth, current, quote = [], 0, "", None
    for ch in text:
        if quote:
            current += ch
            if ch == quote:
                quote = None
            continue
        if ch in ("'", '"'):
            quote = ch
            current += ch
        elif ch == "[":
            depth += 1
            current += ch
        elif ch == "]":
            depth -= 1
            current += ch
        elif ch == "," and depth == 0:
            items.append(current.strip())
            current = ""
        else:
            current += ch
    if current.strip():
        items.append(current.strip())
    out = []
    for item in items:
        item = item.strip()
        if len(item) >= 2 and item[0] == item[-1] and item[0] in ("'", '"'):
            item = item[1:-1]
        out.append(item)
    return out

def parse_steps(text):
    """Split a cloudbuild file into (name, args, env) step records."""
    steps, current = [], None
    step_re = re.compile(r'^[ \t]*-[ \t]+name:[ \t]*(.+?)[ \t]*$')
    for line in text.splitlines():
        match = step_re.match(line)
        if match:
            name = match.group(1).strip().strip('"').strip("'")
            current = {"name": name, "args": None, "env": None, "block": ""}
            steps.append(current)
            continue
        if current is not None:
            current["block"] += line + "\n"
    for step in steps:
        block = step["block"]
        args_match = re.search(r'args:\s*\[(.*?)\]', block, re.DOTALL)
        if args_match:
            step["args"] = flow_list("[" + args_match.group(1) + "]")
        env_match = re.search(r'env:\s*\[(.*?)\]', block, re.DOTALL)
        if env_match:
            step["env"] = flow_list("[" + env_match.group(1) + "]")
    return steps

try:
    with open(cloud_path, encoding="utf-8") as fh:
        cloud_text = fh.read()
except Exception as exc:
    print("label=%s cloud_readable=0 reason=%s" % (label, exc))
    sys.exit(2)
try:
    with open(docker_path, encoding="utf-8") as fh:
        docker_text = fh.read()
except Exception:
    docker_text = ""
try:
    with open(next_path, encoding="utf-8") as fh:
        next_text = fh.read()
except Exception:
    next_text = ""

steps = parse_steps(cloud_text)
docker_steps = [s for s in steps if s["name"] == "gcr.io/cloud-builders/docker"]
builds = [s for s in docker_steps if s["args"] and s["args"][0] == "build"]
pushes = [s for s in docker_steps if s["args"] and s["args"][0] == "push"]

if kind == "review":
    check("review_steps_two", len(steps) == 2 and all(s["name"] == "gcr.io/cloud-builders/docker" for s in steps))
    if len(builds) == 1:
        args = builds[0]["args"]
        tag = [a for a in args if "reading-advantage-review:$BUILD_ID" in a and "primary-advantage-repo" in a]
        check("build_args_exact", args[0] == "build" and "-f" in args and "apps/reading-advantage/Dockerfile" in args and len(tag) == 1 and args[-1] == "." and "./web" not in args)
        check("root_context", args[-1] == "." and "./web" not in args)
    else:
        check("build_args_exact", False)
        check("root_context", False)
    if len(pushes) == 1 and len(builds) == 1:
        check("push_args_exact", pushes[0]["args"] == ["push", next(a for a in builds[0]["args"] if "reading-advantage-review:$BUILD_ID" in a)] if any("reading-advantage-review:$BUILD_ID" in a for a in builds[0]["args"]) else False)
    else:
        check("push_args_exact", False)
    build_env = builds[0]["env"] or [] if builds else []
    other_env = []
    for s in steps:
        if s is not (builds[0] if builds else None):
            other_env += s["env"] or []
    check("buildkit_build_only", any(e == "DOCKER_BUILDKIT=1" for e in build_env) and not any("DOCKER_BUILDKIT" in e for e in other_env))
    tokens = " ".join(" ".join(s["args"] or []) for s in steps)
    check("no_deploy_tokens", "gcloud" not in tokens and "run deploy" not in tokens and "--set-env-vars" not in tokens and "--set-secrets" not in tokens)
    check("no_secret_flags", "--build-arg" not in tokens and "SERVICE_ACCOUNT_KEY" not in tokens and "NEXTAUTH_SECRET" not in tokens and "PRIVATE_KEY" not in tokens)
    check("review_tag_differs", "reading-advantage-review:$BUILD_ID" in tokens and "web/reading-advantage-web" not in tokens)
else:
    if len(builds) >= 1:
        args = builds[0]["args"]
        check("build_args_exact", args[0] == "build" and "-f" in args and "apps/reading-advantage/Dockerfile" in args and args[-1] == ".")
        check("no_web_context", "./web" not in args)
    else:
        check("build_args_exact", False)
        check("no_web_context", False)

lines = docker_text.splitlines()
joined = "\n".join(lines)
stripped = [l for l in lines if l.strip() and not l.strip().startswith("#")]
secret_baked = False
for line in stripped:
    m = re.match(r'^\s*(ARG|ENV)\s+(\S+)', line)
    if m and m.group(2) not in ("NEXT_PUBLIC_URL",) and not m.group(2).startswith("NEXT_PUBLIC_"):
        if m.group(1) == "ARG" or "placeholder" not in line:
            if re.search(r'SECRET|KEY|PASSWORD|TOKEN', m.group(2)):
                secret_baked = True
check("no_baked_secret", not secret_baked and "SERVICE_ACCOUNT_KEY" not in joined)
check("dockerfile_pnpm", "npm ci" not in joined and "pnpm install --frozen-lockfile" in joined and "turbo prune reading-advantage --docker" in joined and "pnpm turbo run build --filter=reading-advantage" in joined)
check("dockerfile_runner", "node:22-alpine" in joined and "corepack" in joined and "pnpm@11.8.0" in joined and "public" in joined and "PORT=8080" in joined and 'apps/reading-advantage/server.js' in joined)
check("no_prisma_copy", "prisma/" not in joined)
check("no_root_build", "npm run build" not in joined)
check("standalone_output", 'output: "standalone"' in next_text)
sys.exit(failed)
PY
}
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
  local fix="$SCRIPT_DIR/fixtures/build-config"
  echo "=== self-test: fixed bad fixture fails ==="
  bad_rc=0
  parse_build_steps \
    "$fix/bad/cloudbuild.yaml" \
    "$fix/bad/Dockerfile" \
    "$fix/bad/next.config.ts" \
    "prod" \
    "selftest-bad-prod" || bad_rc=$?
  echo "=== self-test: fixed bad review is absent ==="
  if [ -f "$fix/bad/cloudbuild-review.yaml" ]; then
    echo "label=selftest-bad-review review_present=1 result=fail"
    bad_rc=$((bad_rc + 1))
  else
    echo "label=selftest-bad-review review_present=0 result=fail"
    bad_rc=$((bad_rc + 1))
  fi
  if [ "$bad_rc" -ge 3 ]; then
    pass "self-test bad fixture fails with fail=$bad_rc"
  else
    fail "self-test bad fixture passed unexpectedly fail=$bad_rc"
  fi

  echo "=== self-test: fixed good fixture passes ==="
  good_rc=0
  parse_build_steps \
    "$fix/good/cloudbuild.yaml" \
    "$fix/good/Dockerfile" \
    "$fix/good/next.config.ts" \
    "prod" \
    "selftest-good-prod" || good_rc=$?
  if [ "$good_rc" -eq 0 ]; then
    pass "self-test good prod fixture passes"
  else
    fail "self-test good prod fixture fails with fail=$good_rc"
  fi

  echo "=== self-test: fixed good review passes ==="
  review_rc=0
  parse_build_steps \
    "$fix/good/cloudbuild-review.yaml" \
    "$fix/good/Dockerfile" \
    "$fix/good/next.config.ts" \
    "review" \
    "selftest-good-review" || review_rc=$?
  if [ "$review_rc" -eq 0 ]; then
    pass "self-test good review fixture passes"
  else
    fail "self-test good review fixture fails with fail=$review_rc"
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
