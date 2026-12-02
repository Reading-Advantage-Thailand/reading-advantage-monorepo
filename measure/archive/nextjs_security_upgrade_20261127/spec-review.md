# Spec Review — nextjs_security_upgrade_20261127

Author model: opencode-go/hy4-flash-free

Review kind: author self-check at activation. No independent `measure-spec-review` subagent ran in this authoring session. The orchestrator runs an independent spec review on another model family before Red (plan task 0.2).

## What this track proposes

Patch one dependency version, Next.js 16.4.1 to 16.4.6. Change the workspace catalog `next`, eleven hard-pinned app manifests, and the `packages/api` hard pin while keeping its broad peer range. Regenerate the lockfile with the exact pinned pnpm version. Prove normal behavior with a pin guard and per-app defensive behavior guards. Verify each app one at a time with heavy-run settings and Primary last. No merge, push, deploy, or public claim.

## Zero-decision check

- The target version is fixed: 16.4.6. No alternative version is open.
- The app order is fixed by PM. Primary is last.
- Rollback is fixed: pins and lockfile back to 16.4.1. It is not a deploy instruction.
- PM decides production rollout and master push after the branch passes. No task waits on that decision.
- CD impact is a report item only. The PM decides rollout mode separately.

## Facts used (from the PM brief, not re-run here)

- Repo master is at f27ad3ea4 on branch master. Unrelated dirty and untracked work is preserved.
- Advisory IDs and their 16.4.1 affected / 16.4.5 fixed status come from the PM. Official URLs are `https://github.com/advisories/<id>`.
- Releases v16.4.2 to v16.4.6 carry no explicit breaking or migration note. npm lists Node >=20.9 for both versions. React peer ranges are unchanged. React 19.2.9 and TypeScript 5.9.3 stay.
- The older branch `security/next-16-4-6` is 605 commits behind and is not reused.
- A pin and lock change triggers `cd-apps` and `cd-www`. Traffic mode is not decided here.

## Findings

- None blocking.
- F1 [Note] The original light card said no spec, review, or gate. PM 05:20 and 05:35 supersede that intent. The plan retains it as a note.
- F2 [Note] The set of affected CD services is reported from the existing workflows at handoff, not enumerated from a new scan here.
- F3 [Note] Browser normal-render checks are conditional on a browser being available. No production check is implied.

Verdict: pass for the author self-check. Retry recommendation: run an independent spec review on another model family before Red.
