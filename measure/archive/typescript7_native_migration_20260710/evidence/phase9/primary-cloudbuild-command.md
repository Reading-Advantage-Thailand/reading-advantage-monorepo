# Primary Advantage Cloud Build request (P9.3)

The PM runs this block. No Phase 9 role runs `gcloud`. The build is build-only:
it pushes no image and deploys nothing. The PM returns the build id, the final
status, and the full log. Green saves the log as
`evidence/phase9/raw-logs/P9.3-primary-cloudbuild.log` and runs the Stage B
guards.

## Source

The source is candidate commit `3aa160765` (`ts7/phase9-20261205`) with the
Phase 9 tooling overlaid from the role tree. The overlay keeps the git source
commit at `3aa160765` while placing
`measure/runs/typescript7_native_migration_20260710/p9/build-probe.js` and
`build-summary.js` in the archive that the config reads at `/workspace`.

## Command

```sh
set -e
CAND=/home/daniebo/Desktop/rama-worktrees/ts7-candidate-p9
ROLE=/home/daniebo/Desktop/rama-worktrees/ts7-phase5
git -C "$CAND" archive --format=tar -o /tmp/ts7-p9-3aa160765.tar 3aa160765
tar -rf /tmp/ts7-p9-3aa160765.tar -C "$ROLE" measure/runs/typescript7_native_migration_20260710/p9
gzip -f /tmp/ts7-p9-3aa160765.tar
gcloud builds submit /tmp/ts7-p9-3aa160765.tar.gz \
  --config "$ROLE/measure/runs/typescript7_native_migration_20260710/p9/cloudbuild-p9.yaml" \
  --ignore-file "$ROLE/measure/runs/typescript7_native_migration_20260710/p9/.gcloudignore" \
  --substitutions=_SOURCE_COMMIT=3aa160765,_NEXT_PUBLIC_STORAGE_BUCKET_NAME=placeholder-bucket \
  --project <PRIMARY_PROJECT_ID> \
  --region <PRIMARY_REGION>
```

The PM fills `<PRIMARY_PROJECT_ID>` and `<PRIMARY_REGION>` from the Primary
Advantage deploy project. Those two values are the only PM inputs.

## Config and ignore file

- Config: `measure/runs/typescript7_native_migration_20260710/p9/cloudbuild-p9.yaml`
  (adapted byte for byte from the Phase 7 `p75` config; `p7` names become `p9`).
- Ignore file: `measure/runs/typescript7_native_migration_20260710/p9/.gcloudignore`.
- Probe: `measure/runs/typescript7_native_migration_20260710/p9/build-probe.js`.
- Summary: `measure/runs/typescript7_native_migration_20260710/p9/build-summary.js`.

The config runs install (frozen), the Primary dependency prebuild, the Primary
`next build` under the probe, the standalone probe, and the listing step. It
has no push and no deploy step.

## Labels the guards read

- `CB_BUILD_ID=<id>`
- `CB_SOURCE_COMMIT=3aa160765`
- `CB_DONE=1`
- `FROZEN_EXIT=0`
- `TSC_VERSION=Version 7.0.2`
- `RESOLVED_typescript_primary-advantage=7.0.2`
- `RESOLVED_oxc-parser_primary-advantage=0.148.0`
- `BUILD_TSC_PKG_VERSION=7.0.2`
- `STANDALONE_OXC_PKG=1`
- `STANDALONE_OXC_LOAD_OK=1`
- `STANDALONE_SCRATCH_OXC_LOAD_OK=0`

## After the PM returns

Green saves the returned log unchanged, then runs `P9RootTests.test_primary_declaration_proof`
and `P9AppTests.test_primary_cloud_log`. Those two guards and
`P9PhaseTests.test_closeout_module` are the three PM-gated guards of the Phase 9
module.
