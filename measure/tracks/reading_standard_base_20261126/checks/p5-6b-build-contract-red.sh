#!/usr/bin/env bash
set -uo pipefail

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
  FAILED=1
  FAIL_COUNT=$((FAIL_COUNT + 1))
}

check() {
  local key="$1"
  local name="$2"
  echo "=== $name ==="
  if python3 - "$key" <<'PY'
import re
import subprocess
import sys
from pathlib import Path

checks = {}


def source(path):
    candidate = Path(path)
    return candidate.read_text() if candidate.is_file() else ""


def docker_builder_args():
    dockerfile = source("apps/reading-advantage/Dockerfile")
    stages = list(re.finditer(r"(?mi)^FROM\s+.+?\s+AS\s+builder\s*$", dockerfile))
    assert len(stages) == 1, "Dockerfile must declare one builder stage"
    start = stages[0].end()
    next_stage = re.search(r"(?mi)^FROM\s+", dockerfile[start:])
    builder = dockerfile[start : start + next_stage.start()] if next_stage else dockerfile[start:]
    arg = re.search(r"(?m)^ARG\s+NEXT_PUBLIC_BASE_URL\s*$", builder)
    env = re.search(
        r"(?m)^ENV\s+NEXT_PUBLIC_BASE_URL=\$NEXT_PUBLIC_BASE_URL\s*$",
        builder,
    )
    build = re.search(
        r"(?m)^RUN\s+pnpm turbo run build --filter=reading-advantage\s*$",
        builder,
    )
    assert arg and env and build, "builder stage must declare ARG, ENV, and build"
    assert arg.start() < env.start() < build.start(), "ARG and ENV must precede build"


def build_pipeline():
    config = source("apps/reading-advantage/cloudbuild-web.yaml")
    assert config, "new cloudbuild-web.yaml is missing"
    names = re.findall(r'(?m)^  - name:\s*"([^"]+)"\s*$', config)
    docker = "gcr.io/cloud-builders/docker"
    assert names == [docker, docker], "config must contain exactly two Docker steps"
    assert re.search(r"(?m)^      - build\s*$", config), "build step is missing"
    assert re.search(r"(?m)^      - push\s*$", config), "push step is missing"
    image = "asia-southeast1-docker.pkg.dev/$PROJECT_ID/$_AR_REPO/reading-advantage-web:$_APP_SHA"
    assert config.count(image) == 2, "build and push must use the plan's image tag"
    assert re.search(rf"(?m)^      - {re.escape(image)}\s*$", config), (
        "image tag must be a build or push argument"
    )


def one_public_build_arg():
    config = source("apps/reading-advantage/cloudbuild-web.yaml")
    assert config, "new cloudbuild-web.yaml is missing"
    assert config.count("--build-arg") == 1, "config must have exactly one build argument"
    lines = config.splitlines()
    arg_positions = [
        index for index, line in enumerate(lines) if line.strip() == "- --build-arg"
    ]
    assert len(arg_positions) == 1, "build argument must use a separate YAML argument value"
    value_index = arg_positions[0] + 1
    assert value_index < len(lines), "build argument value is missing"
    argument_value = lines[value_index].strip()
    assert argument_value == "- NEXT_PUBLIC_BASE_URL=https://app.reading-advantage.com", (
        "the sole build argument must be the plan's exact public base URL"
    )


def no_deploy_or_secret_options():
    config = source("apps/reading-advantage/cloudbuild-web.yaml")
    assert config, "new cloudbuild-web.yaml is missing"
    forbidden = re.compile(
        r"(?im)(gcloud\s+run|availableSecrets|secretEnv|secretManager|"
        r"--allow-unauthenticated|--set-secrets|^\s*-\s*deploy\s*$)"
    )
    assert not forbidden.search(config), "build config contains a deploy or secret option"


def retired_legacy_config():
    old_name = "apps/reading-advantage/" + "cloudbuild.yaml"
    old_path = Path(old_name)
    retired_path = Path("apps/reading-advantage/cloudbuild.legacy.yaml")
    assert not old_path.exists(), "legacy cloudbuild.yaml must be retired"
    assert retired_path.is_file(), "renamed legacy config is missing"
    header = retired_path.read_text().splitlines()[:1]
    assert header == ["# retired: do not use; see cloudbuild-web.yaml"], (
        "renamed legacy config needs the retirement header"
    )
    tracked = subprocess.run(
        ["git", "ls-files", "-z"],
        check=True,
        stdout=subprocess.PIPE,
    ).stdout.decode().split("\0")
    candidates = [
        path
        for path in tracked
        if path.endswith((".yaml", ".yml"))
        and (
            path.startswith(".github/workflows/")
            or "trigger" in Path(path).name.lower()
            or "cloudbuild" in Path(path).name.lower()
        )
    ]
    references = []
    for path in candidates:
        text = source(path)
        if old_name in text:
            references.append(path)
    assert not references, f"trigger/build config still references the retired path: {references}"


checks.update(
    {
        "docker_builder_args": docker_builder_args,
        "build_pipeline": build_pipeline,
        "one_public_build_arg": one_public_build_arg,
        "no_deploy_or_secret_options": no_deploy_or_secret_options,
        "retired_legacy_config": retired_legacy_config,
    }
)

try:
    checks[sys.argv[1]]()
except AssertionError as error:
    print(f"ASSERTION FAILED: {error}", file=sys.stderr)
    sys.exit(1)
except Exception as error:
    print(f"SETUP ERROR: {type(error).__name__}: {error}", file=sys.stderr)
    sys.exit(2)
PY
  then
    pass "$name"
  else
    fail "$name"
  fi
}

check docker_builder_args "builder ARG and ENV precede the build command"
check build_pipeline "new Cloud Build file has only the planned build and push steps"
check one_public_build_arg "new Cloud Build file has one public build argument"
check no_deploy_or_secret_options "new Cloud Build file has no deploy or secret options"
check retired_legacy_config "legacy config is renamed and no trigger config references its old path"

printf '%s\n' "${RESULTS[@]}"
echo "=== Total: 5 checks (PASS=$PASS_COUNT, FAIL=$FAIL_COUNT) ==="
exit "$FAILED"
