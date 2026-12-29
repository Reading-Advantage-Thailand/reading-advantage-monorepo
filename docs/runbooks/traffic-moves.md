# Runbook: Manual traffic moves for the gated apps

Primary Advantage is a gated app again from 2026-11-18. The PM order of 2026-11-18 says:
"It's an app that has no traffic. Who cares if it's deployed or not?" This supersedes the
direct mode of 2026-11-12, which came from track `primary_class_code_six_hours_20261112`.
Decision D1 of `per_app_cicd_20261107` applies to Primary again.

Every gated app keeps decisions D1, D2, and D7. Its push build deploys with `--no-traffic`
and a tag. The push build holds no production database step and moves no traffic. A person
starts the traffic file by hand on Daniel's word. No GitHub workflow runs a
`cloudbuild-traffic.yaml` file.

The push job reports the traffic state in the job summary. `traffic: HELD` identifies the
latest ready revision, the serving revision, and the manual release file. A warning identifies
a serving revision that is more than one revision behind. These messages do not authorize a
traffic move.

The www service uses a direct deploy. Its guard restores traffic to LATEST if an older revision
serves all traffic. It then confirms the traffic state.

## Rules for every manual traffic file

- The new revision must start against the old schema. The push deploys the new code before the
  database steps run. The database steps run later, inside the traffic file.
- Each traffic file runs the database steps first and the traffic move (`update-traffic`) last.
  A failed database step stops the build, and the traffic does not move.
- Each traffic file sends 100 percent of the traffic to the tag of the new revision. It never
  names a revision by number. The one exception is the `sales-advantage` file: it moves the
  traffic to the revision that its step `capture-company-candidate` records (see the section
  `sales-advantage`).
- Start a traffic file from the repository root at the commit of the push.
  For Primary, Accounts, Accounting, Codecamp, and Marketing, use
  `gcloud builds submit --project=<project> --config=<file> --ignore-file=.traffic-upload-ignore .`.
  The source check uses the same ignore file from the release commit.
  Add `--substitutions=<name>=<value>` for each substitution that the section names.
  The default `.gcloudignore` still applies to push builds and the Sales traffic file.
- The first step of each traffic file, `bind-release-source`, needs the release commit on the
  upstream `master`. A live traffic run passes only after the first push of that commit to
  `master`.
- Start from a clean checkout of the release commit. An untracked file in the upload stops the
  build, because the first step compares every uploaded file with the commit.
- Find the build of a push in the GitHub Actions run `CD — apps` of that push. The job
  `Build and deploy <app>` prints the Cloud Build id in the log of the step
  `Submit Cloud Build`. The first 8 characters of that id are the end of the tag.
- The rollback is a traffic move to the previous revision. It does not undo a database step.

## primary-advantage

### Gated push

File: `apps/primary-advantage/cloudbuild.yaml`. Project: `primary-advantage`. An affected push
to the default branch `master` runs this file through `CD — apps`. Primary is a gated
deployment in `scripts/ci/apps.json`.

Steps, in order: `build-image`, `push-image`, `deploy-cloudrun`.

- The deploy step holds `--no-traffic` and the tag `--tag=pa-$${BUILD_ID:0:8}`.
- The tag is `pa-` plus the first 8 characters of the build id.
- The push holds no database step and moves no traffic.
- The new revision must start against the old schema.

### Manual traffic move

File: `apps/primary-advantage/cloudbuild-traffic.yaml`. Project: `primary-advantage`. A person
starts this file by hand, on Daniel's word. The file runs the database steps and then moves the
traffic to the revision that the push built. The new revision must start against the old schema.

Substitutions: `_RELEASE_COMMIT_SHA`, the release commit, and `_TAG`, the tag of the push build,
for example `pa-1a2b3c4d`. The file sends 100 percent of the traffic to that tag.

Steps, in order: `bind-release-source`, `refuse-legacy-db`, `migrate-db`, `doctor-check`,
`update-traffic`.

- `bind-release-source` is the first step. It runs `scripts/ci/verify-traffic-source.sh` with
  `_RELEASE_COMMIT_SHA`. The script loads the upstream `master` from GitHub and proves that the
  release commit is on it and that the uploaded files equal the tree of that commit. A file that
  the commit holds in the upload scope and the upload lacks stops the build (`missing:`). A file
  that the upload holds and the commit lacks stops the build (`extra:`). A file that the
  `.gcloudignore` of the commit excludes also gives an `extra:` line. A file with other bytes, or
  another type (file or link), stops the build (`differs:`). A submodule entry in the upload scope
  stops the build (`submodule:`). The build then stops before `refuse-legacy-db`, the first step
  that reads the source, and the database does not change. The step installs nothing, and its log
  starts with the two lines `GNU bash, version ...` and `git version ...`.
- Pass `--substitutions=_RELEASE_COMMIT_SHA=<lowercase 40-character release commit>` with the
  substitutions that this section names. The release commit is the commit of the push. A missing
  or empty value fails the bind step closed, so the run stops at step 1.
- The step stops with `the release commit <sha> is not on the upstream master; merge it into
  master first, then start the traffic run from a commit on master` when the upstream `master`
  does not hold the commit. Merge the commit into `master`, push it, and start the run again.
- If the step stops at its tool check, the log names the missing tool. The fix is another image
  that holds `git` and `bash`, written in the same quoted-tag form with no digest.
- Start from a clean checkout of the release commit. An untracked file in the upload stops the
  build, because the step compares every uploaded file with the commit.
- `refuse-legacy-db` is a read-only guard. It refuses to migrate the legacy Primary database
  that Tutor reads.
- `doctor-check` keeps its argument `--required-migration 0076_xp_ledger_activity_type_key`.
- `update-traffic` runs last. It sends 100 percent of the traffic to the tag `_TAG`.

Find the tag after a push:

- Read the build id in the GitHub Actions run `CD — apps` of that push. The step
  `Submit Cloud Build` prints it. `_TAG` is `pa-` plus the first 8 characters of that id.
- Or list past builds and find the no-traffic build of the candidate:
  `gcloud builds list --project=primary-advantage --limit=5 --format='table(id,createTime,status)'`.
- Check that the revision exists with this tag. Read the tag list of the service:
  `gcloud run services describe primary-advantage-app --region=asia-southeast1 --project=primary-advantage --format="value(status.traffic.extract(tag).flatten())"`.
  List the newest revisions with
  `gcloud run revisions list --service=primary-advantage-app --region=asia-southeast1 --project=primary-advantage --limit=5 --format='table(metadata.name,metadata.creationTimestamp)'`.

Verify the revision and the traffic after the move succeeds:

```
gcloud run services describe primary-advantage-app --region=asia-southeast1 --project=primary-advantage --format='json(status.latestReadyRevisionName,status.traffic)'
```

The serving traffic entry should send 100 percent to the tagged revision. Confirm the public app
and the changed behavior before calling the release complete.

## accounts

File: `apps/accounts/cloudbuild-traffic.yaml`. Project: `reading-advantage`. Substitutions:
`_RELEASE_COMMIT_SHA`, the release commit, and `_TAG`, for example `ac-1a2b3c4d`. The push file
`apps/accounts/cloudbuild.yaml` holds no database step. The new revision must start against the
old schema.

Steps, in order: `bind-release-source`, `migrate-company-identity`, `bootstrap-company-identity`,
`doctor-company-identity`, `bootstrap-production-identity`, `runtime-db-contract`,
`update-traffic`.

- `bind-release-source` is the first step. It runs `scripts/ci/verify-traffic-source.sh` with
  `_RELEASE_COMMIT_SHA`. The script loads the upstream `master` from GitHub and proves that the
  release commit is on it and that the uploaded files equal the tree of that commit. A file that
  the commit holds in the upload scope and the upload lacks stops the build (`missing:`). A file
  that the upload holds and the commit lacks stops the build (`extra:`). A file that the
  `.gcloudignore` of the commit excludes also gives an `extra:` line. A file with other bytes, or
  another type (file or link), stops the build (`differs:`). A submodule entry in the upload scope
  stops the build (`submodule:`). The build then stops before `migrate-company-identity`, the first
  step that reads the source, and the database does not change. The step installs nothing, and its
  log starts with the two lines `GNU bash, version ...` and `git version ...`.
- Pass `--substitutions=_RELEASE_COMMIT_SHA=<lowercase 40-character release commit>` with the
  substitutions that this section names. The release commit is the commit of the push. A missing
  or empty value fails the bind step closed, so the run stops at step 1.
- The step stops with `the release commit <sha> is not on the upstream master; merge it into
  master first, then start the traffic run from a commit on master` when the upstream `master`
  does not hold the commit. Merge the commit into `master`, push it, and start the run again.
- If the step stops at its tool check, the log names the missing tool. The fix is another image
  that holds `git` and `bash`, written in the same quoted-tag form with no digest.
- Start from a clean checkout of the release commit. An untracked file in the upload stops the
  build, because the step compares every uploaded file with the commit.

Find the tag after a push:

- Read the build id in the GitHub Actions log of the push job (step `Submit Cloud Build`). `_TAG` is `ac-` plus the first 8 characters of this id.
- Or list the builds of the project and read the newest build id:
  `gcloud builds list --project=reading-advantage --limit=5 --format='table(id,createTime,status)'`.
- Check that the revision exists with this tag. Read the tag list of the service:
  `gcloud run services describe accounts --region=asia-southeast1 --project=reading-advantage --format="value(status.traffic.extract(tag).flatten())"`.
  List the newest revisions with
  `gcloud run revisions list --service=accounts --region=asia-southeast1 --project=reading-advantage --limit=5 --format='table(metadata.name,metadata.creationTimestamp)'`.

## accounting

File: `apps/accounting/cloudbuild-traffic.yaml`. Project: `reading-advantage`. Substitution:
`_RELEASE_COMMIT_SHA`, the release commit. The traffic goes to the tag `candidate`, which the
latest push owns. The push file
`apps/accounting/cloudbuild.yaml` holds no database step. The new revision must start against the
old schema.

Steps, in order: `bind-release-source`, `migrate-db`, `doctor-check`, `runtime-db-contract`,
`update-traffic`.

- `bind-release-source` is the first step. It runs `scripts/ci/verify-traffic-source.sh` with
  `_RELEASE_COMMIT_SHA`. The script loads the upstream `master` from GitHub and proves that the
  release commit is on it and that the uploaded files equal the tree of that commit. A file that
  the commit holds in the upload scope and the upload lacks stops the build (`missing:`). A file
  that the upload holds and the commit lacks stops the build (`extra:`). A file that the
  `.gcloudignore` of the commit excludes also gives an `extra:` line. A file with other bytes, or
  another type (file or link), stops the build (`differs:`). A submodule entry in the upload scope
  stops the build (`submodule:`). The build then stops before `migrate-db`, the first step that
  reads the source, and the database does not change. The step installs nothing, and its log
  starts with the two lines `GNU bash, version ...` and `git version ...`.
- Pass `--substitutions=_RELEASE_COMMIT_SHA=<lowercase 40-character release commit>` with the
  substitutions that this section names. The release commit is the commit of the push. A missing
  or empty value fails the bind step closed, so the run stops at step 1.
- The step stops with `the release commit <sha> is not on the upstream master; merge it into
  master first, then start the traffic run from a commit on master` when the upstream `master`
  does not hold the commit. Merge the commit into `master`, push it, and start the run again.
- If the step stops at its tool check, the log names the missing tool. The fix is another image
  that holds `git` and `bash`, written in the same quoted-tag form with no digest.
- Start from a clean checkout of the release commit. An untracked file in the upload stops the
  build, because the step compares every uploaded file with the commit.

Find the tag after a push: the tag is the fixed name `candidate`. No tag substitution is needed.

- Check which revision holds the tag now:
  `gcloud run services describe accounting --region=asia-southeast1 --project=reading-advantage --format="value(status.traffic.filter(tag='candidate').extract(revisionName).flatten())"`.
- Limit: every later push moves the tag `candidate` to its new revision. The traffic file sends the
  traffic to the revision that holds the tag when the file runs, not to a build that a person names.
  Compare the revision with the newest revision from
  `gcloud run revisions list --service=accounting --region=asia-southeast1 --project=reading-advantage --limit=5 --format='table(metadata.name,metadata.creationTimestamp)'`
  and with the push build in the GitHub Actions log before the run.

## codecamp-advantage

File: `apps/codecamp-advantage/cloudbuild-traffic.yaml`. Project: `reading-advantage`.
Substitution: `_RELEASE_COMMIT_SHA`, the release commit. The traffic goes to the tag
`sso-candidate`, which the latest push owns. The push file
`apps/codecamp-advantage/cloudbuild.yaml` holds no database step. The new revision must start
against the old schema.

Steps, in order: `bind-release-source`, `migrate-db`, `doctor-check`,
`configure-review-worker-scheduler`, `update-traffic`.

Order: release source bind, migrate, doctor check, review worker scheduler, traffic move.

- `bind-release-source` is the first step. It runs `scripts/ci/verify-traffic-source.sh` with
  `_RELEASE_COMMIT_SHA`. The script loads the upstream `master` from GitHub and proves that the
  release commit is on it and that the uploaded files equal the tree of that commit. A file that
  the commit holds in the upload scope and the upload lacks stops the build (`missing:`). A file
  that the upload holds and the commit lacks stops the build (`extra:`). A file that the
  `.gcloudignore` of the commit excludes also gives an `extra:` line. A file with other bytes, or
  another type (file or link), stops the build (`differs:`). A submodule entry in the upload scope
  stops the build (`submodule:`). The build then stops before `migrate-db`, the first step that
  reads the source, and the database does not change. The step installs nothing, and its log
  starts with the two lines `GNU bash, version ...` and `git version ...`.
- Pass `--substitutions=_RELEASE_COMMIT_SHA=<lowercase 40-character release commit>` with the
  substitutions that this section names. The release commit is the commit of the push. A missing
  or empty value fails the bind step closed, so the run stops at step 1.
- The step stops with `the release commit <sha> is not on the upstream master; merge it into
  master first, then start the traffic run from a commit on master` when the upstream `master`
  does not hold the commit. Merge the commit into `master`, push it, and start the run again.
- If the step stops at its tool check, the log names the missing tool. The fix is another image
  that holds `git` and `bash`, written in the same quoted-tag form with no digest.
- Start from a clean checkout of the release commit. An untracked file in the upload stops the
  build, because the step compares every uploaded file with the commit.
- `configure-review-worker-scheduler` runs
  `apps/codecamp-advantage/scripts/configure-review-worker-scheduler.sh` with `PROJECT_ID` and the
  secret `CODECAMP_REVIEW_WORKER_TICK_TOKEN` in `secretEnv`. It creates or updates the Cloud
  Scheduler job `codecamp-review-worker-tick`. That job calls the live host every 2 minutes.
  - The step needs `cloudscheduler.jobs.get`, `cloudscheduler.jobs.create`, and
    `cloudscheduler.jobs.update` for the Cloud Build service account of project
    `reading-advantage`. The grant is a precondition of the first traffic move. Plan task 1.7
    (`deferred:pm`) makes the narrowest grant that covers the three permissions. The PM records
    the command. That task has not run yet.
  - Without the grant, the run stops after `doctor-check`. The database is then migrated, and the
    traffic stays on the old revision. A failed traffic move already allows that state.
  - Daniel's gate at the traffic move is only his traffic word.

Find the tag after a push: the tag is the fixed name `sso-candidate`. No tag substitution is
needed.

- Check which revision holds the tag now:
  `gcloud run services describe codecamp-advantage --region=asia-southeast1 --project=reading-advantage --format="value(status.traffic.filter(tag='sso-candidate').extract(revisionName).flatten())"`.
- Limit: every later push moves the tag `sso-candidate` to its new revision. The traffic file sends
  the traffic to the revision that holds the tag when the file runs, not to a build that a person
  names. Compare the revision with the newest revision from
  `gcloud run revisions list --service=codecamp-advantage --region=asia-southeast1 --project=reading-advantage --limit=5 --format='table(metadata.name,metadata.creationTimestamp)'`
  and with the push build in the GitHub Actions log before the run.

## marketing

File: `apps/marketing/cloudbuild-traffic.yaml`. Project: `reading-advantage`. Substitutions:
`_RELEASE_COMMIT_SHA`, the release commit, and `_TAG`, the candidate tag of the push build. The
tag is `c` plus the first segment of the
`BUILD_ID` of the push build, for example `c1a2b3c4d`. The push file
`apps/marketing/cloudbuild.yaml` holds no database step. The new revision must start against the
old schema.

Steps, in order: `bind-release-source`, `migrate-db`, `doctor-check`, `runtime-db-contract`,
`update-traffic`.

- `bind-release-source` is the first step. It runs `scripts/ci/verify-traffic-source.sh` with
  `_RELEASE_COMMIT_SHA`. The script loads the upstream `master` from GitHub and proves that the
  release commit is on it and that the uploaded files equal the tree of that commit. A file that
  the commit holds in the upload scope and the upload lacks stops the build (`missing:`). A file
  that the upload holds and the commit lacks stops the build (`extra:`). A file that the
  `.gcloudignore` of the commit excludes also gives an `extra:` line. A file with other bytes, or
  another type (file or link), stops the build (`differs:`). A submodule entry in the upload scope
  stops the build (`submodule:`). The build then stops before `migrate-db`, the first step that
  reads the source, and the database does not change. The step installs nothing, and its log
  starts with the two lines `GNU bash, version ...` and `git version ...`.
- Pass `--substitutions=_RELEASE_COMMIT_SHA=<lowercase 40-character release commit>` with the
  substitutions that this section names. The release commit is the commit of the push. A missing
  or empty value fails the bind step closed, so the run stops at step 1.
- The step stops with `the release commit <sha> is not on the upstream master; merge it into
  master first, then start the traffic run from a commit on master` when the upstream `master`
  does not hold the commit. Merge the commit into `master`, push it, and start the run again.
- If the step stops at its tool check, the log names the missing tool. The fix is another image
  that holds `git` and `bash`, written in the same quoted-tag form with no digest.
- Start from a clean checkout of the release commit. An untracked file in the upload stops the
  build, because the step compares every uploaded file with the commit.

Find the tag after a push:

- Read the build id in the GitHub Actions log of the push job (step `Submit Cloud Build`). `_TAG` is `c` plus the first segment of this id (the characters before the first dash).
- Or list the builds of the project and read the newest build id:
  `gcloud builds list --project=reading-advantage --limit=5 --format='table(id,createTime,status)'`.
- Check that the revision exists with this tag. Read the tag list of the service:
  `gcloud run services describe marketing --region=asia-southeast1 --project=reading-advantage --format="value(status.traffic.extract(tag).flatten())"`.
  List the newest revisions with
  `gcloud run revisions list --service=marketing --region=asia-southeast1 --project=reading-advantage --limit=5 --format='table(metadata.name,metadata.creationTimestamp)'`.

## sales-advantage

File: `apps/sales-advantage/cloudbuild-traffic.yaml`. Project: `reading-advantage`. Substitutions:
`_RELEASE_COMMIT_SHA`, `_CURRICULUM_BACKUP_ID`, and `_CURRICULUM_BACKUP_NOT_BEFORE` for the
backup guard, and `_PUSH_BUILD_ID`, the `BUILD_ID` of the push build whose image the tagged
revisions run. The traffic goes to the `candidate` revision of that push build, not to a tag. The
push file `apps/sales-advantage/cloudbuild.yaml` holds no database step. The new revision must
start against the old schema.

A push builds no sales revision, because the push file needs three release inputs that a push
cannot give. A person first runs the push file by hand, from a clean checkout of the release
commit:

```
gcloud builds submit --project=reading-advantage --config=apps/sales-advantage/cloudbuild.yaml --substitutions=_RELEASE_COMMIT_SHA=...,_CURRICULUM_BACKUP_NOT_BEFORE=...,_RELEASE_SOURCE_MANIFEST_SHA256=... .
```

The build id of that build is `_PUSH_BUILD_ID` of the traffic file.

Steps, in order: `bind-release-source`, `verify-curriculum-backup`, `verify-release-revisions`,
`migrate-db`, `doctor-check`, `build-curriculum-workspace-deps`, `seed-production-curriculum`, `verify-production-curriculum`,
`runtime-db-contract`, `capture-legacy-rollback`, `verify-repair-verify-legacy-rollback`,
`capture-company-candidate`, `update-traffic`.

- `bind-release-source` is the first step. It runs `scripts/ci/verify-traffic-source.sh` with
  `_RELEASE_COMMIT_SHA`. The script loads the upstream `master` from GitHub and proves that the
  release commit is on it and that the uploaded files equal the tree of that commit. A file that
  the commit holds in the upload scope and the upload lacks stops the build (`missing:`). A file
  that the upload holds and the commit lacks stops the build (`extra:`). A file that the
  `.gcloudignore` of the commit excludes also gives an `extra:` line. A file with other bytes, or
  another type (file or link), stops the build (`differs:`). A submodule entry in the upload scope
  stops the build (`submodule:`). The build then stops before `verify-curriculum-backup`, the
  first step that reads the source, and before `migrate-db`, so the database does not change. The
  step installs nothing, and its log starts with the two lines `GNU bash, version ...` and
  `git version ...`.
- Pass `--substitutions=_RELEASE_COMMIT_SHA=<lowercase 40-character release commit>` with the
  substitutions that this section names. The release commit is the commit of the push. A missing
  or empty value fails the bind step closed, so the run stops at step 1.
- The step stops with `the release commit <sha> is not on the upstream master; merge it into
  master first, then start the traffic run from a commit on master` when the upstream `master`
  does not hold the commit. Merge the commit into `master`, push it, and start the run again.
- If the step stops at its tool check, the log names the missing tool. The fix is another image
  that holds `git` and `bash`, written in the same quoted-tag form with no digest.
- The upload is the repository root `.`, the folder where you run `gcloud builds submit`. The
  script reads the scope from the `.gcloudignore` of the commit. The upload holds one file of the
  folder `measure/`: `measure/archive/sales_advantage_golive_20260701/curriculum-approval.json`,
  which the seed reads. `verify-curriculum-backup` stops the build when that file is absent. The
  script does not use `create-sales-release-archive.sh`.
- Start from a clean checkout of the release commit. An untracked file in the upload stops the
  build, because the script compares every uploaded file with the commit.
- The step needs the release commit on the upstream `master`. A run passes only after the first
  push of that commit to `master`.
- `verify-curriculum-backup` is the guard. It checks the curriculum backup before the seed.
- `verify-release-revisions` runs before `migrate-db` and writes nothing. It requires two
  different revisions for the tags `legacy-rollback` and `candidate`. Each must run the image of
  `_PUSH_BUILD_ID`, in the mode `legacy-school` and `company`. The `candidate` revision must also
  be the latest created revision.
- `capture-company-candidate` runs after `verify-repair-verify-legacy-rollback`. It is the last
  step before the move.
- `capture-legacy-rollback` runs before `verify-repair-verify-legacy-rollback`. The second step
  reads the URL of the tagged `legacy-rollback` revision that the first step writes.

Find the tag and the build after a push:

- `_PUSH_BUILD_ID` is the full Cloud Build id of the push build. Read it in the GitHub Actions log of
  the push job (step `Submit Cloud Build`), or list the builds:
  `gcloud builds list --project=reading-advantage --limit=5 --format='table(id,createTime,status)'`.
- The tags `candidate` and `legacy-rollback` are fixed names. Check which revision holds them now:
  `gcloud run services describe sales-advantage --region=asia-southeast1 --project=reading-advantage --format="value(status.traffic.filter(tag='candidate').extract(revisionName).flatten())"`.
  List the newest revisions with
  `gcloud run revisions list --service=sales-advantage --region=asia-southeast1 --project=reading-advantage --limit=5 --format='table(metadata.name,metadata.creationTimestamp)'`.
- The step `capture-company-candidate` reads the image of `_PUSH_BUILD_ID` and fails unless the
  `candidate` revision runs that image. The step `update-traffic` then moves 100 percent of the
  traffic to the revision that this step records. A later push that moves the tag makes the
  capture fail, and the traffic does not move.

Where the other substitutions come from (each is a value of the release attempt; the file holds
the default `REQUIRED_...` for each, and the step refuses that default):

- `_RELEASE_COMMIT_SHA` is the exact lowercase 40-character commit of the release. The step
  `bind-release-source` compares the upload with this commit, and it rejects any other form
  before it loads anything. The step `verify-curriculum-backup` rejects any other form too.
- `_CURRICULUM_BACKUP_ID` is the id of an on-demand backup run of the Cloud SQL instance
  `cloud-sql` in the project `reading-advantage`. The step reads it with the Cloud SQL Admin API.
  The backup must have the status `SUCCESSFUL` and the type `ON_DEMAND`. Its description must be
  `sales-curriculum-before-<commit>-not-before-<boundary>`, and it must end after the boundary.
- `_CURRICULUM_BACKUP_NOT_BEFORE` is the boundary: a UTC RFC3339 time such as
  `2026-11-07T10:00:00Z`. It is the same value that the description of the backup holds. It must not be in
  the future, and it must be 1 hour old or less when the step runs
  (`apps/sales-advantage/scripts/verify-sales-release-inputs.mjs`). A person creates the backup
  before the run; the traffic file does not create it.

## Open limits (2026-11-07)

- No traffic file has run. The files are checked as text only.
- The workbooks app has no Cloud Run service now. The push CD skips the app. The app returns when
  a Workbooks web app has a plan (PM decision, 2026-11-09).
- The push CD skips `sales-advantage`. A push builds no sales revision, because the push file
  needs three release inputs that a push cannot give (`_RELEASE_COMMIT_SHA`,
  `_CURRICULUM_BACKUP_NOT_BEFORE`, `_RELEASE_SOURCE_MANIFEST_SHA256`). A person starts the push
  file by hand (see the section `sales-advantage`).
- The push file of `marketing` holds the default `REQUIRED_RELEASE_COMMIT_SHA` in
  `_RELEASE_COMMIT_SHA`. The job of `cd-apps.yml` for `marketing` passes the pushed commit
  (`--substitutions=_RELEASE_COMMIT_SHA=<commit>`), because that is the only `REQUIRED_` default in
  the file.
