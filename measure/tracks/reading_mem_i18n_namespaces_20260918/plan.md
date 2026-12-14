# Implementation Plan: Memory — i18n Namespace Split

Track ID: `reading_mem_i18n_namespaces_20260918`. Type: chore. Lane: standard. See [spec.md](./spec.md).

Spec review: pending. Author model: openai/gpt-6.3-astra#low

Use another model family for review. The strategy role writes `test-strategy.md` after review.
Run commands from the repository root. Set `T=measure/tracks/reading_mem_i18n_namespaces_20260918`.
Use `/home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c '<command>'` for heavy commands. Export `T` and `START` first.
Keep Primary builds in CI. Record each Red failure before its Green task. Reject setup failures as Red evidence.

## Phase 1: Baseline and strategy

- [ ] Task 1.1: Record the unchanged application baseline.
  - Record `git rev-parse HEAD` as `START` in `baseline.md`.
  - Run `pnpm --dir apps/reading-advantage test --runInBand` and `pnpm --dir apps/reading-advantage check-types` separately.
  - Run `pnpm --dir apps/primary-advantage test` and `pnpm --dir apps/primary-advantage check-types` separately.
  - Record failures by file and diagnostic.
- [ ] Task 1.2: Build the independent inventory helper and its characterization tests.
  - Run `node "$T/inventory.mjs" --list` before changing any provider.
  - Record every layout, route, client edge, namespace, source gap and dynamic alternative in `inventory.md`.
  - Include server-only calls separately. Reject an unresolved fixture and a missing route.
- [ ] Task 1.3: Prove the provider and measurement assumptions.
  - Resolve the original async providers with real messages in jsdom. Verify implicit Primary inheritance and Vietnamese fallback.
  - Exercise nested client merging with a missing parent group as the negative control.
  - Implement the FR-4 capture adapter and measurement helper. Run `node "$T/measure.mjs" --baseline` twice.
  - Save identical per-route and per-layout results, commands, revision and runtime versions in `baseline.md`.
  - Reject omitted rows and duplicate transmissions that exceed the baseline. Confirm feasible T-1 and T-2 reductions before Green.
- [ ] Task 1.4: Prepare the CI walk and strategy evidence.
  - Write `walk.mjs` and the route fixtures under this track. Use the existing CI browser environment.
  - Record fixture setup, origins, student accounts, selectors and expected redirects in `test-strategy.md`.
  - Run `node "$T/walk.mjs" --ci` against unchanged apps in CI. Prove a login redirect fails.
  - Record source gaps and failed controls. Resolve blockers before Phase 2.
- [ ] Task: Measure - User Manual Verification 'Phase 1: Baseline and strategy' (Protocol in workflow.md).

## Phase 2: Reading Advantage

- [ ] Task 2.1: Red — Reading selection and coverage.
  - Add Jest tests under `apps/reading-advantage/__tests__/i18n-namespaces/`.
  - Run `pnpm --dir apps/reading-advantage exec jest --runInBand i18n-namespaces`.
  - Show that the current full provider fails exact selection for the student layout.
  - Cover unscoped keys, scoped wrappers, indirect arguments, locale gaps and server-only calls.
- [ ] Task 2.2: Green — Reading map and providers.
  - Implement FR-1 through FR-3 in Reading. Connect the independent check to Jest.
  - Preserve the `getMessages({ locale })` contract. Update `components/providers/locale-provider.test.tsx` for explicit selection.
  - Repeat Task 2.1. Require exit zero.
- [ ] Task 2.3: Red — Reading runtime coverage.
  - Add FR-4 probes and shared component tests to the same suite.
  - Require the runtime guard to report the route and missing prefix when a fixture omits `pages`.
  - Record the failed diagnostic assertion before the guard exists. A generic next-intl error cannot satisfy it.
  - Verify that the full control still renders. Keep the negative fixture separate from production.
- [ ] Task 2.4: Green — Reading runtime guard.
  - Implement the route-aware diagnostic in the test harness. Require every unmodified route to pass.
  - Repeat Task 2.1. Require T-1 and T-3 from `node "$T/measure.mjs" --compare "$T/baseline.md" --app reading`.
  - Mutate a conditional scope and restore full transmission separately. Record each detected failure in `mutations-reading.md`.
- [ ] Task: Measure - User Manual Verification 'Phase 2: Reading Advantage' (Protocol in workflow.md).

## Phase 3: Primary Advantage

- [ ] Task 3.1: Red — Primary selection and coverage.
  - Add Vitest tests under `apps/primary-advantage/__tests__/i18n-namespaces/`.
  - Run `pnpm --dir apps/primary-advantage exec vitest run i18n-namespaces`.
  - Show that implicit full inheritance fails exact selection. Include Vietnamese fallback and both game configurations.
- [ ] Task 3.2: Green — Primary map and providers.
  - Implement FR-1 through FR-3 in Primary. Connect the independent check to Vitest.
  - Select after the request overlay. Supply explicit messages to each server provider.
  - Repeat Task 3.1. Require exit zero.
- [ ] Task 3.3: Red — Primary runtime coverage.
  - Add FR-4 probes and transition tests to the same suite.
  - Omit `SentenceFlashcards` in a test-only provider fixture. Require a diagnostic with the route and configuration branch.
  - Record the failed diagnostic assertion against a passing full control.
- [ ] Task 3.4: Green — Primary runtime guard.
  - Implement the branch diagnostic in the test harness. Require successful output for every real route.
  - Repeat Task 3.1. Require T-2 and T-3 from `node "$T/measure.mjs" --compare "$T/baseline.md" --app primary`.
  - Mutate the Vietnamese overlay and a dynamic branch separately. Record each detected failure in `mutations-primary.md`.
- [ ] Task: Measure - User Manual Verification 'Phase 3: Primary Advantage' (Protocol in workflow.md).

## Phase 4: After measurement and review

- [ ] Task 4.1: Run final measurements.
  - Run `node "$T/inventory.mjs" --check`. Require exit zero.
  - Run `node "$T/measure.mjs" --compare "$T/baseline.md"`. Record T-1 through T-3 and the candidate SHA in `after.md`.
- [ ] Task 4.2: Verify scope and regressions.
  - Run both AC-6 diff commands. Repeat Task 1.1 on both apps. Require no new failures.
  - Run AC-2 and AC-3. Require exit zero.
- [ ] Task 4.3: Walk every student route in CI.
  - Run `node "$T/walk.mjs" --ci` at the candidate revision. Record the complete FR-5 evidence in `walk.md`.
  - Compare the walk with the independent inventory. Reject any missing case.
- [ ] Task 4.4: Review the evidence and clean up temporary outputs.
  - Retain the measurements, mutation results and CI links. Confirm that no scratch output enters the commit.
  - Repeat affected checks after remediation. Bind final review to the tested candidate.
- [ ] Task: Measure - User Manual Verification 'Phase 4: After measurement and review' (Protocol in workflow.md).
- [b] Task 4.5: Closeout — deferred:closeout Task 4.5
