# Test strategy — Next.js security patch

**Track:** `nextjs_security_upgrade_20261127`
**Phase:** `Phase 1: Next.js security patch and verification`
**Scope:** Dependency pins, the minimal lockfile resolution, and live version metadata only. All behavior checks use ordinary flows. Do not run exploits, payloads, or offensive probes.

## Phase risk and reviews

**Risk: high.** The patch changes the framework resolved by eleven apps and `packages/api`. A stale install, broad lockfile churn, or an app-specific regression could escape a pin-only test.

| Review | Applicability |
|---|---|
| Security review | Applicable. Verify exact pins, frozen install evidence, auth/cookie guards, and no vulnerability reproduction. |
| UX/API review | Not applicable to changed contracts. No source, UX, route, or API contract changes are in scope. Flag any such diff as scope failure. |
| Adversarial testing | Applicable as defensive guard review only. Refute malformed or inconsistent version metadata and ordinary access-boundary regressions; do not construct attack payloads or exploit workflows. |
| Browser review | Applicable where a browser is available. Confirm normal render on each app in plan order, with Primary last. No production environment. |

## Phase 1 gates and checks

### P1.1 — Red: guards and baseline

**Targeted Red command:** Run the pin guard alone with `pnpm exec vitest run tests/security-upgrade-version-guard.test.ts`. Falsification: the guard exits zero while `overrides.next`, any direct pin, or a live target expectation is still 16.4.1.

Run the named behavior tests in `plan.md` for each app using its configured runner. For the eight new guards, use their listed paths and named ordinary cases: public-page cache behavior; accounting ordinary response caching and normal image handling; reading ordinary cache headers and lesson images; storytime and workbooks ordinary response caching; Primary ordinary response caching. The `www-reading-advantage` auth/account categories are N/A because `docs/releases/v1.0.0-auth-removal.md` records auth removal and no user accounts. Other N/A categories remain N/A as stated in the plan.

Record the baseline per command and test case. Do not call the aggregate suite green when any named test fails. Compare unrelated failures against the established 2026-10-28 `security_upgrade_20261026` baseline: `codecamp-advantage` session expiry; db filesystem/doc surface mismatch; backend `usd` type error and package-export/PostgreSQL integration failures; API router SQL assertion; sales approval metadata; workbooks missing `packages/sales-knowledge/dist/data/evidence/release-candidate.json`; Primary lint count and six named test files; www lint count; reading heap-limit typecheck, missing ESLint rule, and the two named failing test files. The Primary tests are `component-deduplication-behavior.test.tsx`, `loading-state-flow.behavior.test.tsx`, `api-no-direct-db.test.ts`, `preview-guard-coverage.test.ts`, `app-nav.test.tsx`, and `chapter-page.test.tsx`. Treat a failure as pre-existing only when its exact failure matches the recorded baseline; any different failure is a regression until disproved.

**Green gate:** P1.1 passes only when the pin guard fails against the baseline 16.4.1 state, the normal-behavior baseline is recorded for every named test, and no source, manifest, or lockfile was changed in Red.

### P1.2 — Green: patch and pin guards

**Targeted Red command:** Repeat the pin guard after the patch; run the same per-app behavior test commands from P1.1. Falsification: the pin guard passes with any wrong pin, or a previously passing normal behavior case fails.

**Green gate:** All live `next` pins, `overrides.next`, and live guard expectations equal 16.4.6; the `packages/api` peer range remains broad; historical fixtures remain unchanged; the lock diff contains only the required Next.js patch resolution. The frozen install uses the repository-pinned `pnpm@11.8.0`. Before checks, record installed `next` 16.4.6 for each app. Then run each app's `check-types`, `test`, and `build` sequentially through `HEAVY_MIN_AVAIL_MB=1500 HEAVY_PRIORITY=p2 bash /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c '<cmd>'`, following the plan's app order with Primary last. Any baseline exception must identify the exact matching baseline failure and must not hide a new failure. Record ordinary browser renders where available.

### P1.3–P1.5 — Rollback, sequential proof, and handoff

**Targeted Red command:** Re-run `pnpm exec vitest run tests/security-upgrade-version-guard.test.ts` and each named behavior test after the sequential verification. Falsification: any pin is not 16.4.6, any named behavior case regresses, any app lacks installed-version evidence, or a claimed check has no command result.

**Green gate:** Preserve rollback evidence that restores the override, all direct pins, live guard expectations, and lockfile to 16.4.1; this is not a deploy instruction. Record every per-app command outcome, installed version, and available browser result. Report CD path-filter impact and affected services without moving traffic.

**Closeout gate:** One review pass confirms exact scope, minimal lockfile delta, the unchanged peer range, behavior-test evidence, review applicability, and no merge, push, deploy, production check, or public claim. The immutable acceptance gate records the same single phase result. Falsification: any unaccounted diff, unsupported pass claim, missing app result, or prohibited action.

## Fixtures, mocks, and live-behavior proof

Reuse the named regression tests and fixtures in `plan.md`; do not add a test framework. Keep existing unit mocks. Do not replace an integration test with a mock. New cache, image, and accounting guards assert ordinary route behavior at their existing app boundary, using existing local fixtures. The installed-version proof must inspect the resolved installed package per app after frozen install; manifest text alone does not prove the install tree. Browser review proves ordinary rendering only and is separate from source/artifact assertions.

Treat version-guard and lockfile assertions as artifact/metadata tests. They prove declared pins and resolution data, not runtime behavior. Treat app regression tests and browser checks as live behavior tests. N/A claims require the plan's cited source evidence; do not infer behavior from an absent test.

## Architecture and changed-contract guardrails

Only dependency metadata, the minimal lock resolution, and the named live version expectations may change. Do not change React, TypeScript, pnpm, peer ranges, app source, APIs, or historical/advisory fixtures. `overrides.next` belongs under `overrides`, not `catalog`. `verifyDepsBeforeRun: false` makes installed-version evidence mandatory before any heavy check. Preserve one-app-at-a-time execution and the Primary-last order.

## Anti-pattern coverage and falsification

All entries below apply to this one phase. A defense fails when the named evidence is missing or the stated contradiction passes the gate.

| Anti-pattern | Required defense |
|---|---|
| A1 — substring-as-structured-signal | Review plan task state as structured markers and owner fields; prose containing “deferred” cannot count as completion or blockage. Fail if the task is treated as done without `[x]` and evidence. |
| A2 — consent-blind publish gate | No publish or rollout gate is in scope. Fail if any check publishes, deploys, or moves traffic without a separately authorized gate. |
| A3 — digit-only count | Record labeled command outcomes and labeled per-app installed-version evidence; parse the exact version value. Fail if a date or unrelated digit satisfies evidence. |
| A4 — vacuous-pass on nothing-done | Require at least one executed, named guard and a recorded outcome for each required app check. Fail if an empty or unrun set passes. |
| A5 — false-claim text vs test reality | Bind every pass statement to its exact command and exit/result. Compare aggregate-suite reds to exact baseline names. Fail on any unsupported “pass” claim. |
| A6 — registry-note overstatement | Do not update the registry to claim completion or resolution before phase acceptance. Fail if registry status claims exceed committed and tested evidence. |
| A7 — over-broad filter swallowing real hits | Do not filter test output by free-text exclusions. Classify only exact known baseline failures; fail any unmatched result. |
| A8 — marker ambiguity | Use only `[ ]`, `[~]`, `[x]`, or `[b]` with a structured owner for blocked work. Fail malformed or ambiguous plan markers. |
| A9 — archived-path references | Keep evidence linked to this active track and current plan paths. Fail any evidence command that relies on an archived-track path. |
| A10 — generated-facts drift | This dependency-only phase changes no structural source facts; do not regenerate unrelated generated artifacts. Fail if a structural change appears without its required generated-facts update. |
| A11 — executed review left blocked | After the review runs, record its real result and keep the phase task state executable or completed with evidence. Fail if executed review artifacts coexist with every task blocked for review execution. |

## Immutable phase base

After this strategy and its required role record are committed, the orchestrator captures `phase_base_sha` from the resulting commit. Capture it immediately after that commit and before starting Red. Do not copy the earlier role baseline into the phase base.
