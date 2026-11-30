# Primary paired build runbook

Track: `nextjs_security_upgrade_20261127`, P1 F1.
Picker run: `6829`.
PM approved runbook authoring on 2026-11-30 at 10:15.
Only the PM runs the GCP commands in this runbook.
PM order, 2026-11-30 14:40: P4.8 waits on Daniel's admin login.
The PM runs this Primary pair before the rest of P4.8.
The Reading review image build is done: Cloud Build `292d9a91-cbdf-4fd9-9dde-686e94710819` succeeded.
No two infrastructure actions overlap.
Keep audited upgrade SHA `38619e4cba70191cdc7cc31e9033658246ab6ff6` immutable.
HEAD may advance only with `measure/runs/` records.

## Locked inputs

| Input | Value |
| --- | --- |
| Repository | `/home/daniebo/Desktop/rama-worktrees/nextjs-security-upgrade` |
| Branch | `security/nextjs-16-4-6-20261130` |
| Prepatch source | `00db249a385216b14ee9ac94bfbf500b554b2707` (`16.4.1`) |
| Upgrade source | `38619e4cba70191cdc7cc31e9033658246ab6ff6` (`16.4.6`) |
| Build project | `primary-advantage` |
| Build region | `asia-southeast1` |
| Local image name | `primary-next-paired:local` |

PM accepted 20 matched per-app type, test, and build failures across apps as nonregression evidence, not a pass.
The Primary pair runs before the rest of Reading P4.8.
Acceptance requires both builds to pass, or to fail in the same terminal state with the same failing step and code.
This runbook does not authorize a local Primary build, a policy bypass, a push, a deploy, or a deletion.

## Source checks completed

`apps/primary-advantage/Dockerfile` builds the workspace and accepts `NEXT_PUBLIC_STORAGE_BUCKET_NAME`.
`apps/primary-advantage/cloudbuild.yaml` sets that public value to `primary-app-storage` and uses `E2_HIGHCPU_8`.
The audited Reading build configuration uses a 100 GB disk.
This runbook uses 100 GB and an explicit one-hour timeout for both Primary builds.
The local build configuration contains one Docker build step and no image output.

## 1. Verify the locked source

Run from the exact checkout.
The prepatch SHA must be an ancestor of the upgrade SHA.
The upgrade SHA must be an ancestor of HEAD.
Only `measure/runs/` may differ from the audited upgrade SHA.

```bash
set -euo pipefail
REPO=/home/daniebo/Desktop/rama-worktrees/nextjs-security-upgrade
PREPATCH_SHA=00db249a385216b14ee9ac94bfbf500b554b2707
UPGRADE_SHA=38619e4cba70191cdc7cc31e9033658246ab6ff6
cd "$REPO"
test "$(git branch --show-current)" = security/nextjs-16-4-6-20261130
git merge-base --is-ancestor "$PREPATCH_SHA" "$UPGRADE_SHA"
git merge-base --is-ancestor "$UPGRADE_SHA" HEAD
NON_RUN_DIFF=$(git diff --name-only "$UPGRADE_SHA" HEAD -- . ':(exclude)measure/runs/**')
test -z "$NON_RUN_DIFF" || { printf 'STOP: non-run source changed: %s\n' "$NON_RUN_DIFF" >&2; exit 1; }
for SHA in "$PREPATCH_SHA" "$UPGRADE_SHA"; do
  git cat-file -e "$SHA^{commit}"
  git cat-file -e "$SHA:apps/primary-advantage/Dockerfile"
  git cat-file -e "$SHA:apps/primary-advantage/cloudbuild.yaml"
  git cat-file -e "$SHA:apps/primary-advantage/package.json"
  git cat-file -e "$SHA:apps/primary-advantage/next.config.ts"
  git cat-file -e "$SHA:apps/primary-advantage/app"
  printf 'source-ok %s\n' "$SHA"
done
```

## 2. Create one local build configuration

Use a unique directory on the host main disk.
Do not copy the production Cloud Build configuration.
Do not add production substitutions or environment values.

```bash
set -uo pipefail
RUN_DIR=$(mktemp -d /home/daniebo/primary-paired-6829.XXXXXX) || exit 1
EVIDENCE="$RUN_DIR/evidence"
CONFIG="$RUN_DIR/primary-build-only.yaml"
PREPATCH_TARBALL="$RUN_DIR/primary-$PREPATCH_SHA.tar.gz"
UPGRADE_TARBALL="$RUN_DIR/primary-$UPGRADE_SHA.tar.gz"
mkdir -p "$EVIDENCE" || exit 1
cat > "$CONFIG" <<'YAML'
steps:
  - name: gcr.io/cloud-builders/docker
    id: build-only
    args:
      - build
      - -f
      - apps/primary-advantage/Dockerfile
      - -t
      - primary-next-paired:local
      - .
      - --build-arg=NEXT_PUBLIC_STORAGE_BUCKET_NAME=primary-app-storage
timeout: 3600s
options:
  machineType: E2_HIGHCPU_8
  diskSizeGb: 100
  logging: CLOUD_LOGGING_ONLY
YAML
printf 'run_dir=%s\nconfig=%s\n' "$RUN_DIR" "$CONFIG" | tee "$EVIDENCE/paths.txt"
```

`primary-app-storage` is the public bucket value in the audited source configuration.
The local image tag is not a serving tag.
The configuration has no `images`, `artifacts`, push, deploy, or `gcloud` step.

## 3. Archive both exact SHAs

Use the restricted method from `review-deploy.md` commit `902392fb8`, section 3.
Do not archive the whole monorepo.
That upload stalled for one hour this morning.
Archive each exact SHA, never HEAD or the working tree.

### 3.1 Other-app source decision

At both SHAs, `apps/primary-advantage/package.json` names only workspace packages.
It has no dependency on another app.
Both `next.config.ts` files are identical.
They set the tracing root to the repository and transpile four workspace packages.
A source scan found no import or require from another app.
Other `apps/` matches are comments, fixtures, tests, or maintenance scripts.
Turbo prune kept only `primary-advantage` under `out/full/apps` at both SHAs.

The Dockerfile delete line is a guard for traced ElvGames paths.
It does not establish a current source dependency.
No other app directory is included.
Each other app contributes only its top-level `package.json`.

The Primary Dockerfile does not run Turbo prune.
Its `deps` stage installs from the full restricted archive.
Its `builder` stage builds from that full workspace.
The prune proof below tests the package graph and archive context.
It does not model the Docker builder stage.

### 3.2 Measured source budget

These numbers come from `git ls-tree -r -l` at each exact SHA.
They are blob bytes, not disk allocation.

| Path set | Prepatch files | Prepatch bytes | Upgrade files | Upgrade bytes |
| --- | ---: | ---: | ---: | ---: |
| Whole tracked tree | 95,527 | 2,315,360,131 | 95,600 | 2,315,934,137 |
| `packages/` | 76,496 | 426,492,898 | 76,496 | 426,492,898 |
| Excluded `packages/advantage-play-kit/assets/` | 72,806 | 335,689,539 | 72,806 | 335,689,539 |
| Retained `packages/` | 3,690 | 90,803,359 | 3,690 | 90,803,359 |
| `apps/primary-advantage/` | 2,069 | 41,394,494 | 2,069 | 41,394,494 |
| Five root build manifests | 5 | 954,337 | 5 | 954,337 |
| Other apps' top-level `package.json` files | 12 | 26,970 | 12 | 26,970 |
| Selected source | 5,776 | 133,179,160 | 5,776 | 133,179,160 |

Only `packages/advantage-play-kit/assets/` is excluded.
At both SHAs, `git grep` found no reference to that tree in Primary, the asset sync script, or the package build configuration.
A second `git grep` found no filesystem-read call in `advantage-play-kit` production source after test exclusions.
Only maintenance scripts under `packages/advantage-play-kit/scripts/` read that tree.
The package build runs `tsc` and does not invoke those scripts.

Primary's `prebuild` runs `packages/game-cartridges-3d/scripts/sync-assets.mjs`.
That script reads `packages/game-cartridges-3d/assets/` and `packages/advantage-play-kit-3d/assets/`.
Both trees stay in the archive.
Their measured sizes are 543 files / 43,114,965 bytes and 5 files / 66,822 bytes at both SHAs.

### 3.3 Local proof completed on 2026-11-30

Evidence root: `/home/daniebo/primary-archive-proof-6829/run.5wbFFK`.
Each archive was extracted into a fresh empty directory.
Turbo 2.9.18 ran from the repository's local installation with offline flags.

| SHA | Archive bytes | Tar entries | Prune exit | `out/json` files | `out/full` files | `out/full/apps` |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| `00db249a385216b14ee9ac94bfbf500b554b2707` | 84,151,164 | 6,873 | 0 | 30 | 5,366 | `primary-advantage` |
| `38619e4cba70191cdc7cc31e9033658246ab6ff6` | 84,150,892 | 6,873 | 0 | 30 | 5,366 | `primary-advantage` |

The package-graph check found 25 required workspace packages at both SHAs.
All 25 manifests were present under `out/full`.
The check found zero other-app source dependencies.
`ls out/full/apps` printed only `primary-advantage` for both SHAs.

Proven locally: exact-SHA archives, saved tar listings, size guards, fresh extractions, prune exits, file counts, package manifests, and pruned app list.
Reasoned only: dependency install, Next build, standalone trace, and Docker builder behavior.
No local Primary Next build or Docker builder stage ran.

### 3.4 Create, verify, and locally prove both archives

Run sections 1 through 3 in one shell.
Stop on any failed assertion.

```bash
set -euo pipefail
: "${RUN_DIR:?Run section 2 first}"
: "${EVIDENCE:?Run section 2 first}"
REPO=/home/daniebo/Desktop/rama-worktrees/nextjs-security-upgrade
PREPATCH_SHA=00db249a385216b14ee9ac94bfbf500b554b2707
UPGRADE_SHA=38619e4cba70191cdc7cc31e9033658246ab6ff6
PROOF_ROOT=/home/daniebo/primary-archive-proof-6829
TURBO="$REPO/node_modules/.bin/turbo"
cd "$REPO"
git merge-base --is-ancestor "$PREPATCH_SHA" "$UPGRADE_SHA"
git merge-base --is-ancestor "$UPGRADE_SHA" HEAD
NON_RUN_DIFF=$(git diff --name-only "$UPGRADE_SHA" HEAD -- . ':(exclude)measure/runs/**')
test -z "$NON_RUN_DIFF" || { printf 'STOP: non-run source changed: %s\n' "$NON_RUN_DIFF" >&2; exit 1; }
test "$("$TURBO" --version)" = 2.9.18
mkdir -p "$PROOF_ROOT"
ARCHIVE_PATHS=(
  package.json
  pnpm-lock.yaml
  pnpm-workspace.yaml
  turbo.json
  .pnpmfile.cjs
  packages
  apps/primary-advantage
  ':(glob)apps/*/package.json'
  ':(exclude)packages/advantage-play-kit/assets'
)
for SHA in "$PREPATCH_SHA" "$UPGRADE_SHA"; do
  LABEL=prepatch
  test "$SHA" = "$UPGRADE_SHA" && LABEL=upgrade
  ARCHIVE="$RUN_DIR/primary-$SHA.tar.gz"
  LISTING="$EVIDENCE/$LABEL.tar-list.txt"
  git archive --format=tar.gz --output="$ARCHIVE" "$SHA" "${ARCHIVE_PATHS[@]}"
  ARCHIVE_BYTES=$(stat -c %s "$ARCHIVE")
  test "$ARCHIVE_BYTES" -lt 250000000 || { printf 'STOP: archive too large: %s\n' "$ARCHIVE_BYTES" >&2; exit 1; }
  tar -tzf "$ARCHIVE" > "$LISTING"
  for path in \
    package.json \
    pnpm-lock.yaml \
    pnpm-workspace.yaml \
    turbo.json \
    .pnpmfile.cjs \
    packages/config/tsconfig/base.json \
    packages/game-cartridges-3d/scripts/sync-assets.mjs \
    apps/primary-advantage/Dockerfile \
    apps/primary-advantage/package.json \
    apps/primary-advantage/next.config.ts; do
    grep -Fx "$path" "$LISTING" >/dev/null || { printf 'STOP: missing %s\n' "$path" >&2; exit 1; }
  done
  grep -Eq '^apps/primary-advantage/app/' "$LISTING"
  grep -Eq '^packages/game-cartridges-3d/assets/' "$LISTING"
  grep -Eq '^packages/advantage-play-kit-3d/assets/' "$LISTING"
  if grep -Eq '^packages/advantage-play-kit/assets/' "$LISTING"; then
    printf 'STOP: excluded package assets are present\n' >&2
    exit 1
  fi
  UNEXPECTED="$EVIDENCE/$LABEL.unexpected-other-app-files.txt"
  grep -E '^apps/[^/]+/' "$LISTING" \
    | grep -Ev '^apps/primary-advantage/|^apps/[^/]+/$|^apps/[^/]+/package.json$' \
    > "$UNEXPECTED" || true
  test ! -s "$UNEXPECTED" || { printf 'STOP: unexpected other-app source\n' >&2; cat "$UNEXPECTED"; exit 1; }
  if git grep -n 'advantage-play-kit/assets' "$SHA" -- \
    apps/primary-advantage \
    packages/game-cartridges-3d/scripts/sync-assets.mjs \
    packages/advantage-play-kit/package.json \
    packages/advantage-play-kit/tsconfig.json \
    > "$EVIDENCE/$LABEL.excluded-path-refs.txt"; then
    printf 'STOP: Primary build code references excluded assets\n' >&2
    cat "$EVIDENCE/$LABEL.excluded-path-refs.txt"
    exit 1
  fi
  if git grep -n -E 'node:fs|readFile|readdir|existsSync|createReadStream' "$SHA" -- \
    packages/advantage-play-kit/src \
    ':(exclude)**/*.test.ts' \
    ':(exclude)**/*.test.tsx' \
    ':(exclude)**/__tests__/**' \
    ':(exclude)**/*test-support*' \
    > "$EVIDENCE/$LABEL.excluded-asset-reads.txt"; then
    printf 'STOP: advantage-play-kit production source reads files\n' >&2
    cat "$EVIDENCE/$LABEL.excluded-asset-reads.txt"
    exit 1
  fi
  EXTRACT=$(mktemp -d "$PROOF_ROOT/$LABEL-extract.XXXXXX")
  tar -xzf "$ARCHIVE" -C "$EXTRACT"
  (
    cd "$EXTRACT"
    COREPACK_ENABLE_NETWORK=0 npm_config_offline=true PNPM_CONFIG_OFFLINE=true \
      "$TURBO" prune primary-advantage --docker --no-update-notifier \
      > "$EVIDENCE/$LABEL.prune.stdout.txt" 2> "$EVIDENCE/$LABEL.prune.stderr.txt"
    JSON_COUNT=$(find out/json -type f | wc -l)
    FULL_COUNT=$(find out/full -type f | wc -l)
    test "$JSON_COUNT" -gt 0
    test "$FULL_COUNT" -gt 0
    test -f out/full/apps/primary-advantage/package.json
    ls out/full/apps > "$EVIDENCE/$LABEL.pruned-apps.txt"
    test "$(cat "$EVIDENCE/$LABEL.pruned-apps.txt")" = primary-advantage
    python3 -I - "$EXTRACT" "$EVIDENCE/$LABEL.graph-check.txt" <<'PY'
import json
import sys
from pathlib import Path

root = Path(sys.argv[1])
evidence = Path(sys.argv[2])
full = root / "out" / "full"
paths = [root / "apps" / "primary-advantage" / "package.json"]
paths += sorted((root / "apps").glob("*/package.json"))
paths += sorted((root / "packages").glob("*/package.json"))
paths += sorted((root / "packages" / "integrations").glob("*/package.json"))
by_name = {}
for path in paths:
    if path.is_file():
        by_name[json.loads(path.read_text())["name"]] = path
reachable = set()
stack = ["primary-advantage"]
while stack:
    name = stack.pop()
    if name in reachable:
        continue
    reachable.add(name)
    manifest = json.loads(by_name[name].read_text())
    for field in ("dependencies", "devDependencies", "optionalDependencies", "peerDependencies"):
        for dependency in manifest.get(field, {}):
            if dependency in by_name:
                stack.append(dependency)
required = sorted(reachable - {"primary-advantage"})
missing = []
other_apps = []
for name in required:
    relative = by_name[name].parent.relative_to(root)
    if not (full / relative / "package.json").is_file():
        missing.append(name)
    if relative.parts[0] == "apps":
        other_apps.append(name)
lines = [
    f"required_workspace_packages={len(required)}",
    f"missing_manifests={len(missing)}",
    f"other_app_source_dependencies={len(other_apps)}",
    "required_packages=" + ",".join(required),
]
evidence.write_text("\n".join(lines) + "\n")
assert not missing, missing
assert not other_apps, other_apps
PY
    printf 'sha=%s\narchive_bytes=%s\njson_files=%s\nfull_files=%s\nprune_exit=0\n' \
      "$SHA" "$ARCHIVE_BYTES" "$JSON_COUNT" "$FULL_COUNT" \
      | tee "$EVIDENCE/$LABEL.archive-proof.txt"
  )
done
```

Submit each `.tar.gz` file as the positional source.
Do not submit the repository directory.
Do not set `--ignore-file`.
This avoids the root `.gcloudignore` filtering trap.

## 4. Capture the production service before the pair

This optional command is read-only.
It records only the service identity, URL, ready revision, and traffic.
It does not record environment values or secret values.

```bash
set -uo pipefail
gcloud run services describe primary-advantage-app \
  --project=primary-advantage \
  --region=asia-southeast1 \
  --format='yaml(metadata.name,status.url,status.latestReadyRevisionName,status.traffic)' \
  > "$EVIDENCE/primary-service-before.yaml"
```

## 5. Define the terminal-state observer

The observer streams each exact build ID.
It records the full stream, the terminal description, a log tail, and matching failure lines.
It returns only after `describe` reports a terminal state.
A stream timeout does not start the next build.
The observer polls the same build until its terminal state.
It never submits a build.

```bash
set -uo pipefail
observe_build() {
  local build_id="$1" label="$2" status=""
  printf 'observe build_id=%s label=%s\n' "$build_id" "$label" | tee "$EVIDENCE/$label.observe.txt"
  timeout 3900s gcloud builds log "$build_id" \
    --project=primary-advantage \
    --region=asia-southeast1 \
    --stream 2>&1 | tee "$EVIDENCE/$label.full-log.txt"
  local stream_rc=${PIPESTATUS[0]}
  printf 'stream_exit=%s\n' "$stream_rc" | tee -a "$EVIDENCE/$label.observe.txt"

  while :; do
    if ! status=$(gcloud builds describe "$build_id" \
      --project=primary-advantage \
      --region=asia-southeast1 \
      --format='value(status)' 2>>"$EVIDENCE/$label.describe-errors.txt"); then
      printf 'describe-failed build_id=%s\n' "$build_id" | tee -a "$EVIDENCE/$label.observe.txt"
      return 1
    fi
    case "$status" in
      SUCCESS|FAILURE|INTERNAL_ERROR|CANCELLED|TIMEOUT|EXPIRED) break ;;
      *) printf 'waiting status=%s build_id=%s\n' "$status" "$build_id"; sleep 15 ;;
    esac
  done

  if ! gcloud builds describe "$build_id" \
    --project=primary-advantage \
    --region=asia-southeast1 \
    --format='yaml(id,status,createTime,startTime,finishTime,steps.name,steps.status,steps.failureInfo,logUrl)' \
    | tee "$EVIDENCE/$label.describe.txt"; then
    printf 'terminal-describe-failed build_id=%s status=%s\n' "$build_id" "$status" \
      | tee -a "$EVIDENCE/$label.observe.txt"
    return 1
  fi
  if ! gcloud builds log "$build_id" \
    --project=primary-advantage \
    --region=asia-southeast1 \
    > "$EVIDENCE/$label.complete-log.txt" 2>>"$EVIDENCE/$label.log-errors.txt"; then
    printf 'complete-log-failed build_id=%s status=%s\n' "$build_id" "$status" \
      | tee -a "$EVIDENCE/$label.observe.txt"
    return 1
  fi
  tail -n 100 "$EVIDENCE/$label.complete-log.txt" | tee "$EVIDENCE/$label.log-tail.txt"
  grep -Ei 'error|failed|failure|timeout|cancelled|internal_error|expired' "$EVIDENCE/$label.complete-log.txt" \
    | tail -n 100 | tee "$EVIDENCE/$label.failure-lines.txt"
  printf 'build_id=%s\nstatus=%s\nstream_exit=%s\n' "$build_id" "$status" "$stream_rc" \
    | tee "$EVIDENCE/$label.result.txt"
}
```

Terminal states are `SUCCESS`, `FAILURE`, `INTERNAL_ERROR`, `CANCELLED`, `TIMEOUT`, and `EXPIRED`.
Do not run another infrastructure command while either build is active.
No command repeats either build automatically.
Record the exact failing step name and error code from the full log.
Keep logs for failures and timeouts.

## 6. Submit the prepatch build

Submit before the rest of Reading P4.8.
Capture the exact ID returned by this command.
Do not start the upgrade build until the observer returns.

```bash
set -uo pipefail
PREPATCH_BUILD_ID=$(gcloud builds submit \
  --project=primary-advantage \
  --region=asia-southeast1 \
  --async \
  --format='value(id)' \
  --config="$CONFIG" \
  "$PREPATCH_TARBALL") || exit 1
[[ "$PREPATCH_BUILD_ID" =~ ^[0-9a-f-]{36}$ ]] || { printf 'Invalid prepatch build ID\n' >&2; exit 1; }
printf 'prepatch_sha=%s\nprepatch_build_id=%s\n' "$PREPATCH_SHA" "$PREPATCH_BUILD_ID" \
  | tee "$EVIDENCE/prepatch.submit.txt"
observe_build "$PREPATCH_BUILD_ID" prepatch || exit 1
```

Do not resubmit the prepatch build automatically.
A repeat needs a new PM decision and a new exact build ID.

## 7. Submit the upgrade build

Use the same local configuration, machine type, disk size, timeout, and command arguments.
Start only after the prepatch build reaches a terminal state.

```bash
set -uo pipefail
UPGRADE_BUILD_ID=$(gcloud builds submit \
  --project=primary-advantage \
  --region=asia-southeast1 \
  --async \
  --format='value(id)' \
  --config="$CONFIG" \
  "$UPGRADE_TARBALL") || exit 1
[[ "$UPGRADE_BUILD_ID" =~ ^[0-9a-f-]{36}$ ]] || { printf 'Invalid upgrade build ID\n' >&2; exit 1; }
printf 'upgrade_sha=%s\nupgrade_build_id=%s\n' "$UPGRADE_SHA" "$UPGRADE_BUILD_ID" \
  | tee "$EVIDENCE/upgrade.submit.txt"
observe_build "$UPGRADE_BUILD_ID" upgrade || exit 1
```

Do not resubmit the upgrade build automatically.
A repeat needs a new PM decision and a new exact build ID.

## 8. Capture the service after the pair and decide

Repeat the read-only service capture after both builds reach terminal states.
Compare the selected fields without recording production environment values.

```bash
set -uo pipefail
gcloud run services describe primary-advantage-app \
  --project=primary-advantage \
  --region=asia-southeast1 \
  --format='yaml(metadata.name,status.url,status.latestReadyRevisionName,status.traffic)' \
  > "$EVIDENCE/primary-service-after.yaml"
diff -u "$EVIDENCE/primary-service-before.yaml" "$EVIDENCE/primary-service-after.yaml" \
  | tee "$EVIDENCE/primary-service.diff.txt"
printf 'prepatch_build_id=%s\nupgrade_build_id=%s\n' "$PREPATCH_BUILD_ID" "$UPGRADE_BUILD_ID" \
  | tee "$EVIDENCE/paired-build-ids.txt"
```

Use these acceptance rules:

- Both `SUCCESS`: the paired build passes.
- Both fail with the same terminal status, failing step, and exact code: accept as matched nonregression, not a pass.
- Different statuses, steps, or codes: stop and report the mismatch.
- An incomplete observation: stop and keep the exact build ID for follow-up.
- No result authorizes an image push, a serving tag, or a deployment.

Hand off the source SHAs, local configuration, tar listings, exact build IDs, terminal descriptions, full logs, log tails, failure lines, and service snapshots.
