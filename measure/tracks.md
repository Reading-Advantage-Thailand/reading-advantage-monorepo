# Project Tracks

## Contents

- [Active Tracks (created 2026-09-19)](#active-tracks-created-2026-09-19)
- [Current Focus (owner-confirmed 2026-08-10)](#current-focus-owner-confirmed-2026-08-10)
- [Small-Company Operations Program (created 2026-07-22)](#small-company-operations-program-created-2026-07-22)
- [Backend Platform Program (created 2026-07-13)](#backend-platform-program-created-2026-07-13)
- [Monorepo Feature Review Program (created 2026-06-26)](#monorepo-feature-review-program-created-2026-06-26)
  - [Monorepo Review Remediation Waves (created 2026-06-28)](#monorepo-review-remediation-waves-created-2026-06-28)
- [Advantage Play Kit Program (created 2026-07-10)](#advantage-play-kit-program-created-2026-07-10)
- [Codecamp Mastery Learning Platform Program (created 2026-07-10)](#codecamp-mastery-learning-platform-program-created-2026-07-10)
- [Versioned Workbook Content Program (created 2026-07-11)](#versioned-workbook-content-program-created-2026-07-11)
- [App Go-Live / MVP Completion (created 2026-07-01)](#app-go-live--mvp-completion-created-2026-07-01)
- [Reading Advantage UX Refactor Program (created 2026-09-11)](#reading-advantage-ux-refactor-program-created-2026-09-11)
- [Reading Advantage QA P0 Program (created 2026-09-18)](#reading-advantage-qa-p0-program-created-2026-09-18)
- [Reading QA Follow-Up Program (created 2026-09-18)](#reading-qa-follow-up-program-created-2026-09-18)
- [Student-Route Memory Optimization Program (created 2026-09-18)](#student-route-memory-optimization-program-created-2026-09-18)
  - [Queued (planned — spec on pickup)](#queued-planned--spec-on-pickup)
- [Primary Advantage UX and Security Refactor Program (created 2026-09-12)](#primary-advantage-ux-and-security-refactor-program-created-2026-09-12)
- [Shelved Tracks](#shelved-tracks)
- [Archived Tracks](#archived-tracks)
  - [Closed by the decisions of 2026-10-26](#closed-by-the-decisions-of-2026-10-26)
  - [Migration Queue](#migration-queue)
  - [Infrastructure & Backend](#infrastructure--backend)
  - [Pending Tracks](#pending-tracks)
  - [www-reading-advantage Website Updates (Based on Real Implementation)](#www-reading-advantage-website-updates-based-on-real-implementation)
  - [sales-advantage (new app — planned 2026-06-22)](#sales-advantage-new-app--planned-2026-06-22)
  - [Infrastructure & Shared Packages](#infrastructure--shared-packages)
  - [Prisma → Drizzle Migration Program (4 tracks)](#prisma--drizzle-migration-program-4-tracks)
  - [Review Remediation](#review-remediation)


This file tracks all major tracks for the project.

> **Feature freeze (owner, 2026-10-07) until the Primary deployment (master merge 2026-10-11).** Only bug fixes, tests, browser checks, and the cutover steps of `docs/deployment/primary-cutover-migration-spec.md`: the ETL run into the cutover target, the old article link redirect (FR-4), and the temporary passwords with the forced change (FR-5/6). No new features until the cutover passes.

---




## Active Tracks (created 2026-09-19)

- [~] **Track: Primary defects found by the 1 January release checks** (primary_release_january_defects_20270101) — *created 2027-01-01* *Link: [plan](./tracks/primary_release_january_defects_20270101/)* — two confirmed pre-existing defects on released master `2c4a316d6`: `urgent:fault` first assignment progress 500 when no row exists yet (reproduced in local run 3303); `urgent:fault` quiz result label double count (+10 vs server +5 first attempt; 0 when the server adds no XP). Spec and plan corrected for spec review 4070 (F1–F5) on 2027-01-01. Both tasks `[x]` with proof: Green run 4406 implemented them at `0bbff89cb`; run 4422 corrected plan attribution at `bd19f5386`; Review A 4454, Review C 4455 and Review B 4599 passed at `bd19f5386`; the independent final verdict of run 4799 is PASS with PREREQ PASS. The mechanical gate of run 4799 then failed with seven failures under load, and the PM classified them as timeouts under load. Isolated rerun at the same clean head: heavy-run PID 1559258, 11:57:36 to 11:58:01 Bangkok on 2 January, exit 0, no overlap in `~/.local/state/heavy-run.log`, all tests passed. PM (2 January): "good, Primary is accepted with the clean rerun." The PM accepts the standard lane without phase acceptance; this record is not a mechanical pass and not a closeout. The checker fault goes to Measure, and the pre-existing architecture manifest fault at the role base belongs to `debt_architecture_reconcile_20270101`. `urgent:release integration` `[~]`: branch `release/primary-defects-20270102-4865` from `bd19f5386`, merged with `origin/master` `952fd35e921f6e21fd39a772210867cfd391731f` at `0a9a44ab6`; the merged release checks run locally only, with no push and no deploy. Merged release checks (2 January, local, head `15bec06e9`): dependencies `pnpm install --frozen-lockfile` exit 0 with no lockfile change; lint exit 0 with 0 errors; types exit 0; full Primary tests exit 0 with 475 files and 3736 tests passed; production build exit 0; CI TypeScript resolution gate exit 0; CI guard tests exit 0 with 22 files and 270 tests passed and 1 skipped. Architecture `--policy v2` exits 1 with `Analyzer input snapshot hash does not match current bytes`: a probe shows the same head clean at `origin/master` `952fd35e9` and the same failure at role base `bd19f5386`, so the fault is pre-existing at the role base and belongs to `debt_architecture_reconcile_20270101`. No pin refresh and no baseline update ran here. `packages/db` tests exit 1 only for 10 company-identity integration files that require `COMPANY_IDENTITY_TEST_ADMIN_DATABASE_URL`, and this host has no Docker and no PostgreSQL; without those files the suite exits 0 with 137 files passed. Private logs: `/var/tmp/ra-primary-release-4865-logs`.

- [b] deferred:public [Website: Managed Service page with the approved text](./tracks/website_managed_service_page_with_the_ap_20261230/) (light card)

- Backlog (not a card): Thai UI strings for typing-duel (strings.th.ts in game-cartridges-3d); the Thai text goes through Daniel's gate when the game ships in Thai. (PM 2026-12-10)


- [x] **Track: Sales release of 31 December (light card)** *(sales_release_20261231)* — *created 2026-12-29* *Link: [./tracks/sales_release_20261231/](./tracks/sales_release_20261231/)*
  *Description: Correct the release files of the Sales app before the approved release. Done when the six review items and the queued checks pass. The branch checks passed at 754ea061d. The release moved to card sales_release_2_january_20261230.*

- [x] **Track: Reading Phase 1 (light card)** — *created 2026-11-27* *Link: [./tracks/reading_phase_1_20261127/](./tracks/reading_phase_1_20261127/)*
  *Description: Board mirror of reading_standard_base_20261126 (branch reading/standard-base, unpushed). P1 to P4 accepted (P4 at 908a5a537). P5 cutover to the new database reading_advantage_v2: sign-in parity and the legacy transform are reviewed; the rehearsal passed on Cloud SQL; the pre-cutover fixes, the deploy plan and the night runbook are done; Phase P5 accepted (APP_SHA e2e3e618d); scope changed 2026-12-04: Google sign-in removed (P5.9), content-only cutover with the legacy DB as archive (P5.10); both reviewed; release image 494c8b636 built (digest ed322c27); cutover done 2026-12-05 23:28 ICT; track closed 2026-12-06 (closeout c2b55e421 on reading/standard-base); merge into master waits for the PM word. Release 2 live 2026-12-07 11:06 ICT on reading-advantage-web-00817-zup (build 3ed4089b, commit 3a13f6c18); Refresh-Demo-Acc enabled; rollback target reading-advantage-web-00815-hiy.*
















- [x] **Track: Sales Advantage Structural Alignment** *Link: [./tracks/sales_structural_alignment_20260919/](./tracks/sales_structural_alignment_20260919/)*
  Align shared authentication helpers, locale handling, keyboard access, announcements, and administrator navigation. **Implemented 2026-09-20 (5/6 tasks, 35 scoped tests green, tsc and eslint clean). Task 1 (shared `packages/auth` helper move) deferred — needs a dedicated cross-app track, registered in tech-debt; Task 6 recorded as tech-debt (App Router layout constraint); owner manual verification PASSED 2026-09-22.**

- [~] **Track: WWW Reel Posts (light card)** — *created 2026-12-17* *Link: [./tracks/www_reel_posts_20261217/](./tracks/www_reel_posts_20261217/)*
  *Description: Standing PM item (PR HQ, Daniel, 2026-12-17): each weekday, one short EN and TH post per daily product reel on the www blog, with the reel's YouTube embed. The PM sends the source of each post. Thai text is checked by Daniel after posting. Done when the first reel post is live in EN and TH with the embed.*

## Current Focus (owner-confirmed 2026-08-10)

Multiple programs are in flight. Use this portfolio order when selecting work:

1. **Business and finance operations.** Stabilize Company Admin and the bounded
   customer/licensing control plane, then build the distinct `apps/accounting`
   product on the Finance Operations foundation. Per the owner decision of
   2026-08-20, the app grows beyond the operational subledger into real
   double-entry books with Thai statutory support as accounting moves in-house.
2. **Advantage Play Kit intern golden path.** Make creating, validating,
   previewing, and publishing mini-games easy and repeatable for current interns.
   Evidence or cartridge work that does not improve that path does not jump the
   queue merely because an older APK track exists.
3. **Codecamp curriculum and shared mastery.** Build top-quality Codecamp
   curriculum and use it as the first test-bed for the shared Mastery Advantage
   KST/SRS system. Sales Advantage is a course teaching people to sell the
   company's products and must consume that same shared KST/SRS system; it is
   not a CRM.
4. **Enabling backend work** proceeds only where the priorities above require
   it; do not create parallel frameworks or provider coupling.
5. **Legacy cutovers are held behind product need and explicit approval.** Do
   not accelerate Reading or Science cutover merely because they are imported.
   Primary has live users and must not cut over before 2026-10-11; that date is
   the earliest eligible date, not automatic authorization. Tutor's Reading and
   Primary asset dependencies must remain intact.

- [x] **Track: OpenCode Agent Roster Refresh** *Link: [./archive/opencode_agent_roster_20260712/](./archive/opencode_agent_roster_20260712/)*
  Refresh global coding and Measure agents for the GPT-5.6 Luna/Terra/Sol family, remove unavailable Moonshot routing, and prioritize active subscription-backed providers. **Completed 2026-07-20** — implementation 3/3 with validation evidence; product-owner manual verification (OpenCode restart model enumeration) remains as owner follow-up.

- [x] **Track: Primary Dashboard Cumulative XP Correction** *Link: [./archive/primary_dashboard_cumulative_xp_20260728/](./archive/primary_dashboard_cumulative_xp_20260728/)*
  Extract and prove the dashboard’s cumulative XP calculation so selected ranges retain prior XP totals. **Completed 2026-07-30** — `formatCumulativeXpForDays` extracted with unit tests; local vitest and `tsc --noEmit` passed.

---

## Small-Company Operations Program (created 2026-07-22)

> Bounded program for the [small-company owner, CRM, licensing, demo/trial,
> provisioning, and future commercial-attribution model](./small-company-operations-program.md).
> One Company Admin UI serves the team, but employee identity and commercial
> operations retain separate backend/database boundaries. This program rejects
> enterprise IAM, a general CRM, statutory accounting, and commission execution
> in the MVP. Finance Operations is a separate P0 operational subledger and
> evidence product.






- [x] **Track: www bare-domain redirect to 0.0.0.0** *Link: [./archive/www_bare_domain_redirect_20261022/](./archive/www_bare_domain_redirect_20261022/)*
  Closed 2026-10-23. The www locale redirect used the container host `0.0.0.0`; `src/proxy.ts`
  now uses the forwarded public host. Deployed from master d1caf393b; live check passed.

---

## Backend Platform Program (created 2026-07-13)

> Bounded program for the [portable backend-as-code architecture](./backend-platform-spec.md).
> Enforcement is Gate 1. Kernel Task 1 must then publish the accepted
> `packages/backend` package scaffold. After that structural gate, the remaining
> kernel work and durable queue phases may proceed in parallel. Capability-bound
> job handlers remain blocked on full kernel acceptance. Migration is staged:
> Reading Advantage first, then Storytime, then the back office apps
> (accounting, workbooks, marketing, accounts), and Primary Advantage last after
> the same change runs clean on the others. This program does not authorize a
> big-bang rewrite or Cloudflare Workers as a
> backend runtime.


---

## Monorepo Feature Review Program (created 2026-06-26)

> Planning program to review every app feature, shared package, integration boundary,
> and cross-app workflow in the monorepo. These tracks are review/planning tracks only;
> remediation must be opened as separate Measure tracks after findings are accepted.


> Detailed implementation tracks spawned from `monorepo_review_roadmap_20260626`. Each track includes evidence references back to the line-review artifacts and should be executed in wave order unless a dependency note explicitly allows parallel work.


> **Coverage of record:** `audit-reports/monorepo-review-roadmap_20260626/medium-plus-coverage-matrix.md` maps every Medium-and-above migration track to exactly one wave (W0–W6). Low-severity items are listed there as explicitly deferred.

---

## Advantage Play Kit Program (created 2026-07-10)

> **Program correction (2026-07-12):** Requirements for the developer kit,
> responsive compositions, and semantic assets must be derived from the complete
> `apps/advantage-games` corpus before shared systems or physical art are frozen.
> See the [APK Evidence Reconstruction Program](./apk-evidence-reconstruction-program.md), [APK Delivery Program](./apk-asset-system-program.md), and
> [Responsive Game Composition Specification](./apk-responsive-game-composition-spec.md).
> No successor implementation may begin until the independent acceptance track
> publishes post-review, post-approval hashes. Required subagent roles, evidence
> receipts, stop-loss gates, and a three-game pilot are mandatory.


- [x] **Track: APK Cross-Game Requirements and Capability Ontology — FAILED/SUPERSEDED, DO NOT CONSUME** *Link: [./archive/apk_cross_game_asset_ontology_20260712/](./archive/apk_cross_game_asset_ontology_20260712/)*
  Failed after structural tests and generated assumptions were incorrectly treated as source-grounded completion. All hashes are revoked; artifacts remain only as negative/failure evidence.

- [x] **Track: APK Independent Source Denominator Inventory** *Link: [./archive/apk_source_denominator_inventory_20260712/](./archive/apk_source_denominator_inventory_20260712/)*
  Independently discover and fully reconcile the game, file, scene/state, copy, history, and asset denominator without interpreting product requirements. *Status: COMPLETE — accepted-denominator-manifest and accepted-partition-manifest published at HEAD `ba95e6fb`; 86/86 admission (Phase 0:13, Phase 1:18, Phase 2:31, Phase 3:24), 26/26 live wiring, 38/38 T2 gate suites, 43/46 Phase-4 focused contract (3 pre-existing non-blocking).*

- [x] **Track: APK Three-Game Source-Truth Pilot** *Link: [./archive/apk_three_game_truth_pilot_20260712/](./archive/apk_three_game_truth_pilot_20260712/)*
  Prove the method on Dragon Flight, RPG Battle, and Abyssal Well before authorizing corpus-scale work. *Status: COMPLETE (conditional acceptance). Five role-isolated role receipts; 491 atomic claims across Dragon Flight (225), RPG Battle (215), Abyssal Well (51); 8 negative fixtures; 41/41 truth tests pass; 15/15 claim re-derivations exact. Conditional open items: Phase 3 browser audit deferred (environment-gated); Phase 4 asset audit partial. Successor hashes: pilot manifest `cd1a2fe1…`, acceptance `3a59c50e…`, accepted `cbf04753…`.*

- [x] **Track: APK Action and Defense Evidence Cohort** *Link: [./archive/apk_corpus_audit_action_defense_20260712/](./archive/apk_corpus_audit_action_defense_20260712/)*
   Recover exact independently reviewed evidence packages for eight action, defense, escort, projectile, and arena games. **Accepted with disclosure (v4 lineage, 2026-07-22):** reconciliation v4 `d009b9a3`, zero-Critical/High/Medium full-cohort review v4 `81bfe78e`, candidate v2 `d70959ce`, product-owner acceptance v2 `1d56853d`, accepted manifest v2 `8b3a83d3`, and owner admission disposition `43928b9a` bind the current conditional admission. The v1 lifecycle and raw admission-gate results v1-v4 remain historical/non-authority. Binding disclosures retain Batch A limitations; Batch B synthetic-input, HTTP-400, and 404 limits; Batch C Kimi helper-attempt/404 limits; and asset-companion limits. No gameplay, responsive, asset-loading, suitability, licensing, production, implementation, shipping, completion, persistence, XP, idempotency, or API success is claimed. T8 remains unauthorized by this admission; see `_orchestrator/LAST-BATCH-STATUS.md`.*

- [x] **Track: APK Traversal and Exploration Evidence Cohort** *Link: [./archive/apk_corpus_audit_traversal_exploration_20260712/](./archive/apk_corpus_audit_traversal_exploration_20260712/)*
  Recover exact world, camera, movement, collision, transition, responsive, and asset evidence for seven traversal/exploration games. **Accepted with disclosure (2026-07-22):** Additive candidate `8a28856e` corrects the immutable legacy cohort approval publication binding without rewriting history; its separate current delegated product-owner acceptance and successor accepted-cohort manifest at `2e939507` establish conditional consumption. The committed closeout gates pass 12/12. The four stale lifecycle assertions remain immutable historical red-stage/pre-publication evidence, and every batch-level historical and browser-unknown disclosure remains binding. No browser/gameplay, completion, persistence, XP, idempotency, API, production, or asset-loading success claim is made; native-provider provenance remains unavailable.

- [x] **Track: APK Puzzle and Crafting Evidence Cohort** *Link: [./archive/apk_corpus_audit_puzzle_crafting_20260712/](./archive/apk_corpus_audit_puzzle_crafting_20260712/)*
  Recover exact board, station, matching, crafting, sequencing, content, responsive, and asset evidence for six games. **Accepted with disclosure (2026-07-22):** Fresh full-cohort review `752fecfd`, successor candidate `b3c95ab3`, ordered owner acceptance `ed1f3df3`, and accepted successor manifest `43b72620` establish conditional evidence consumption with zero unresolved Critical, High, or Medium findings. The active acceptance/consumption gate passes; V1 remains historical, non-authoritative, and non-consumable. Five product-owner manual-verification tasks remain explicitly deferred. No browser, gameplay, responsive, trusted-input, completion, persistence, XP, API, production, asset-loading, implementation, shipping, or ontology success is claimed.

  - [x] **Track: APK Special and Historical Evidence Cohort** *Link: [./archive/apk_corpus_audit_special_historical_20260712/](./archive/apk_corpus_audit_special_historical_20260712/)*
   Recover exact current and historical evidence for five distinctive, changed, cancelled, or missing games. **Accepted with disclosure (2026-07-22):** Batch A's unauthenticated nominal approval chronology was additively superseded by a current explicitly labeled retroactive ratification; Batch B candidate `497b2568` was additively superseded to correct its stale truth digest. The five-game reconciliation has 67 source-enveloped factual claims, 11 explicit unknowns, 30 negative fixtures, five bounded no-success browser dispositions, and 61/61 source/lifecycle gates green. Accepted manifest SHA-256: `4186dfd2…87b2b0`. No original message ID, gameplay success, responsive success, ontology, implementation, or shipping decision is claimed.

- [x] **Track: APK Per-Candidate Asset Forensics** *Link: [./archive/apk_existing_asset_candidate_audit_20260712/](./archive/apk_existing_asset_candidate_audit_20260712/)*
  Publish one forensic record per independently discovered legacy asset path;
  contact-sheet summaries cannot satisfy completion. The frozen denominator does
  not expand to the 43,068-file ElvGames standard pack. Remaining work records
  current function, semantic replacement requirements, and retirement evidence. **Accepted for T9-only consumption (2026-07-24):** 428 paths, 227 groups, 533 callers, 85 usage links, 308 responsive cells, and 4,279 recursive evidence locators reconcile; all 14 Priority-1 paths are reject-plus-retire; fresh AF-01–06 and AF-07–12 reviews are zero-Critical/High/Medium/Low. The active delegated-root successor binds owner event 4892bd5b…e1825e, root acceptance 4e6fc468…73c86, accepted manifest 20930a1c…68665f, and green report 8b33353f…010a5; the current acceptance gate passes production with zero errors and rejects 10/10 adversarial fixtures. Failed cycles v1/v2 remain quarantined and non-authoritative. The acceptance preserves six browser/usability defects plus 329 unknown dispositions and makes no implementation or shipping claim. The completed track remains at its active path through T11 to preserve hash-bound locator resolvability.

- [x] **Track: APK Evidence-Backed Ontology Synthesis** *Link: [./archive/apk_evidence_backed_ontology_synthesis_20260712/](./archive/apk_evidence_backed_ontology_synthesis_20260712/)*
  Bound the accepted T2–T8 evidence and standard-pack release; published evidence-only responsive contracts, 45 normalized usages, the exact 428-row path-free canonical-adoption matrix with 85 blocked mappings and zero adopted keys, ranked gaps/delivery, deterministic truth gates, exhaustive local reviews, and a non-consumable T9 candidate package. **Completed 2026-07-26:** final state `T9_CANDIDATE_READY_FOR_T10_NON_CONSUMABLE`; all unknown Must-have decisions remain blocked; T10 may start independent acceptance and alone may publish consumable successor hashes.

- [x] **Track: APK Independent Acceptance and Handoff** *Link: [./archive/apk_independent_acceptance_handoff_20260712/](./archive/apk_independent_acceptance_handoff_20260712/)*
  MAY START against the non-consumable T9 candidate package. Revalidate the full corpus and adopted asset mappings; bind the
  canonical root policy, catalog, receipts, and pack release; then exclusively
  publish post-approval successor hashes.

- [x] **Track: APK Shared Developer Kit and Authoring Workflow** *Link: [./archive/apk_shared_developer_kit_20260712/](./archive/apk_shared_developer_kit_20260712/)*
  Implement shared capabilities, the canonical resolver/materializer, authoring
  scaffold, enforcement, and QC. **Historical bounded T11 acceptance, 2026-07-26:**
  hash-bound owner acceptance was recorded after independent final
  review/remediation. T10 accepted
  (manifest `e9fc2c9c…39ba49`, successor hashes `c026c0bf…c74005`, owner
  acceptance `165e21c9…727253`, standard-pack release `2026.07.23`). Phases 0,
  1, 2, 5 (resolver contract), 6, 7 (scaffold/docs), and the simplification
  report (8) are accepted for the seven capabilities with 201 tests
  passing, lint/type/build/coverage green. Phases 3 (responsive) and 4
  (presentation) are implemented as fail-closed guards because T10 blocks all
  354 responsive contracts / 5664 cells and all 85 asset mappings. Browser,
  mobile, and performance success were not claimed. Runtime contracts,
  responsive contracts, all 85 historical asset mappings, Advantage Games QC,
  and cartridge cutover were dependency-gated at that checkpoint.
  **Owner-authorized extension completed 2026-07-26:** forward responsive,
  presentation, semantic binding, gameplay/runtime, QC, browser-helper,
  scaffold/exemplar, and Advantage Games `/qc` behavior is accepted with
  disclosures in `t11-owner-extension-acceptance-v1.json`
  (`c4753808…a3c3a0`). This additive acceptance preserves all historical T10/T11
  evidence classifications and does not authorize cartridge cutover. Package
  validation passed 234 tests at 89.69% statement coverage; targeted app and
  Chromium verification passed. Unrelated flaky aggregate Jest behavior,
  absent Reading/Primary consumers, representative-device FPS proof, and manual
  owner browser inspection remain explicitly open.



- [x] **Track: APK Legacy Catalog Completion** *Link: [./archive/apk_legacy_catalog_completion_20260818/](./archive/apk_legacy_catalog_completion_20260818/)*
  Refactored the exact 20 remaining legacy catalog games into standard APK
  cartridges. The 28-entry catalog, compact and wide browser lifecycle, both
  authenticated input modes, static assets, builds, and graph refresh passed.
  Final independent review found no unresolved Critical or High issues. This is
  the implementation for Action, Defense, and Puzzle titles.

- [x] **Track: APK Legacy Catalog Manual Browser Evidence — SUPERSEDED** *Link: [./archive/apk_legacy_catalog_manual_browser_evidence_20260819/](./archive/apk_legacy_catalog_manual_browser_evidence_20260819/)*
  Standing Fail report retired. Recapture belongs to the APK Product Simplification track (archived 2026-10-26) after art loads on the authenticated catalog route.

- [x] **Track: APK Standard Asset Library Contract and Production** *Link: [./archive/apk_dual_theme_asset_production_20260712/](./archive/apk_dual_theme_asset_production_20260712/)*
  Accepted release `2026.07.23`: 43,075 receipt-bound assets, catalog digest
  `ac801baee31d3b410050d03f8e9cb672940e3bf24a917df7233a7785f90a8087`,
  exact parity, selected-union materialization, compact/wide QC, package guards,
  credit enforcement, and fail-closed accepted-release resolution. Cartridge
  adoption remains separately gated by T9/T10 and shared-kit acceptance.

- [x] **Track: APK Asset Contract v2** *Link: [./archive/apk_asset_contract_v2_20260728/](./archive/apk_asset_contract_v2_20260728/)*
  Additive successor that separates semantic role/state, physical descriptor,
  and cartridge presentation behavior. It makes animation and selected-union
  metadata descriptor-driven without reopening T10/T11 or authorizing migration.


- [x] **Track: APK Durable Successor Registry and Release Admission** *Link: [./archive/apk_durable_successor_registry_20260730/](./archive/apk_durable_successor_registry_20260730/)*
  Replaces process-local APK successor reservations with a transaction-safe,
  backend-owned registry for immutable release-candidate admission. This
  infrastructure does not accept a real asset or authorize ingestion, title
  adoption, migration, cutover, retirement, deployment, or Git publication.

- [x] **Track: APK Cartridge Migration Umbrella (planning only)** *Link: [./archive/apk_cartridge_semantic_rewrite_20260712/](./archive/apk_cartridge_semantic_rewrite_20260712/)*
  Pins accepted T10/T11/standard-pack inputs and disclosures, resolves the accepted T2
  27-source-identity/29-partition-assignment discrepancy before any completeness claim,
  and delegates vertical implementation. **Planning completed 2026-07-27:** accepted receipt
  `d371fc5d…f1720` resolves 29 assignments as 27 source identities plus two historical labels
  and authorizes only the six listed cohorts to begin scoped work. No cohort is thereby ready;
  cutover, deletion, historical rebuild, and completeness claims remain cohort-gated.
  - [x] **Track: APK Denominator, Readiness, and T11 Release Integrity** *Link: [./archive/apk_denominator_readiness_t11_integrity_20260727/](./archive/apk_denominator_readiness_t11_integrity_20260727/)*
    Accepted exact owner message `approved`; receipt `d371fc5d…f1720` preserves all reviewed hashes, restrictions, disclosures, and child authorization boundaries.
  - [x] **Track: APK Existing Action Cartridge Revalidation and Cutover — SUPERSEDED** *Link: [./archive/apk_existing_action_cutover_20260727/](./archive/apk_existing_action_cutover_20260727/)*
    Superseded by catalog completion. Do not rebuild Archer's Revenge, Paladin's Twin-Soul, Griffin Sky-Joust, Gryphon Patrol, or Realm Carver as a new cutover program.
  - [x] **Track: APK Legacy Defense Rebuild and Cutover — SUPERSEDED** *Link: [./archive/apk_legacy_defense_cutover_20260727/](./archive/apk_legacy_defense_cutover_20260727/)*
    Superseded by catalog completion. Do not rebuild Castle Defense, Wizard vs Zombie, Village Guardian, or Storm the Castle Tower as a new cutover program.
  - [x] **Track: APK Legacy Puzzle Rebuild and Cutover — SUPERSEDED** *Link: [./archive/apk_legacy_puzzle_cutover_20260727/](./archive/apk_legacy_puzzle_cutover_20260727/)*
    Superseded by catalog completion. Do not rebuild Enchanted Library, Rune Match, Alchemist's Synthesis, Potion Rush, or Rune Forge Chamber as a new cutover program.
  - [x] **Track: APK Historical/Cancelled Identity Disposition** *Link: [./archive/apk_historical_identity_disposition_20260727/](./archive/apk_historical_identity_disposition_20260727/)*
    **Accepted with disclosure (2026-07-31; accepted-gated-disposition-only):** `product-owner-acceptance-v1.json` binds defer for RPG Battle, Devourer Slime, and The Haunted Library, and retain-history for The Abyssal Well and Babel Architect, against the independently reviewed evidence. Catalog completion later shipped playable APK ports for the deferred titles.
  - [x] **Track: APK Planned/New-Game Intake** *Link: [./archive/apk_new_game_intake_20260727/](./archive/apk_new_game_intake_20260727/)*
    Intake template published. No future game is accepted. Closed as registry hygiene.
  - [x] **Track: APK Residual Cross-Host Retirement and Closeout** *Link: [./archive/apk_cross_host_closeout_20260727/](./archive/apk_cross_host_closeout_20260727/)*
    Closed as registry hygiene. Residual leftover pages are not a separate program.

- [x] **Track: APK Dual-Theme Production Asset Packs — SUPERSEDED, DO NOT IMPLEMENT** *Link: [./archive/apk_dual_theme_asset_packs_20260711/](./archive/apk_dual_theme_asset_packs_20260711/)*
  Superseded 2026-07-12 because it froze a speculative physical inventory before completing cross-game requirements analysis. Retained as failure evidence; no completion claim is made.

- [x] **Track: APK Arena & Target Action Wave W4** *Link: [./archive/apk_arena_target_action_wave_w4_20260711/](./archive/apk_arena_target_action_wave_w4_20260711/)*
  Rebuild Archer's Revenge, Paladin's Twin-Soul, Griffin Sky-Joust, Gryphon Patrol, and Realm Carver as shared Phaser 4 APK cartridges, establishing reusable arena, projectile, aerial-target, minimap, and territory systems with exact cutover evidence. Archived 2026-07-12.

- [x] **Track: APK Runner Traversal Wave W3** *Link: [./archive/apk_runner_traversal_wave_w3_20260711/](./archive/apk_runner_traversal_wave_w3_20260711/)*
  Archived 2026-07-11 after dual-edition desktop/mobile completion, shared authenticated persistence, 120 cartridge tests at 92.91% statement coverage, exact 44-file legacy retirement, and mandatory review with zero Critical/High/Medium findings.

---

## Codecamp Mastery Learning Platform Program (created 2026-07-10)

> Codecamp is the first production proof of the shared Mastery Advantage KST+SRS
> engine. Program decisions and dependency gates are recorded in
> [codecamp-mastery-learning-platform-program.md](./codecamp-mastery-learning-platform-program.md).
> Execute the engine import first; graph and activity-runtime work may then proceed in
> parallel, followed by intervention tutoring and PR mastery evaluation.

- [x] **Track: Codecamp Knowledge Graph and APK Game-Creation Unit** *Link: [./archive/codecamp_knowledge_graph_apk_unit_20260710/](./archive/codecamp_knowledge_graph_apk_unit_20260710/)*
  Author the Codecamp prerequisite graph, bind the current curriculum and PR exercises to objective/variant evidence, and add a tutorial-first Phaser 4 game-creation unit built on the Advantage Play Kit and React host components. Archived 2026-07-12.
- [x] **Track: Shared Interactive Video and Tutorial Runtime** *Link: [./archive/shared_video_tutorial_runtime_20260710/](./archive/shared_video_tutorial_runtime_20260710/)*
  Build the React/Next/Vinext-compatible I Do and We Do runtime for YouTube/hosted video, diagrams, timestamped questions, tutorial repositories, deterministic step checks, and `practice.v1` evidence. Archived 2026-07-12.


---

## Versioned Workbook Content Program (created 2026-07-11)

> Workbook editions reuse Reading Advantage and Primary Advantage source content while
> preserving an immutable, reproducible release snapshot. This program establishes the
> versioning foundation before the standalone workbook dashboard is imported.



---

## App Go-Live / MVP Completion (created 2026-07-01)

> Deploy-and-ship tracks for the two apps that are feature-built but not on Cloud Run.
> These own build/deploy/QA only; they **consume** the security remediation waves as hard
> preconditions and do not duplicate them (see `medium-plus-coverage-matrix.md`).


- [x] **Track: Marketing Go-Live** *Link: [./archive/marketing_golive_20260701/](./archive/marketing_golive_20260701/)*
  Take `apps/marketing` (the video-production pipeline; FR-1..FR-6 met, 151 tests green in the
  archived `video_pipeline_20260613`) from feature-complete to a deployed MVP. The deferred
  `vinext`/`vite parseSync` build blocker is **resolved** (`pnpm --filter marketing build`
  green on 2026-07-01) — Phase 0 verifies + pins it. Hard-gates on Wave 3 marketing security
  (the `GET /api/settings` decrypted-API-key leak + unauthenticated `/api/video/*` routes),
  adds a **vinext-runtime** Dockerfile + cloudbuild, provisions the DB, deploys to Cloud Run,
    and runs manual QA. Successor to the deferred build/deploy remainder of `video_pipeline_20260613`.

- [x] **Track: CodeCamp Measure-Driven AI Development Curriculum Unit** *Link: [./archive/codecamp_measure_curriculum_unit_20260709/](./archive/codecamp_measure_curriculum_unit_20260709/)*
  Add a standalone Measure methodology unit after AI Integration, then shift Monorepo, Cloud/Docker, and Real-World Practice to later unit numbers without disrupting interns currently in Unit 10 or Unit 11.
  Archived 2026-07-15 after production seed, Cloud Run deployment, authenticated curriculum/diagram acceptance, and the TenantDB production regression hotfix.


















---

## Reading Advantage UX Refactor Program (created 2026-09-11)

> Five implementation tracks derived from the 2026-09-11 UX audit of all 60
> user-facing pages of `apps/reading-advantage`. Source plan:
> `docs/reading-advantage-ux-refactor-plan.md`. Execute in listed order;
> tracks 2 and 3 may run in parallel after track 1; tracks 4 and 5 are
> sequential after 1-3 to avoid conflicts on shared components.


---

## Reading Advantage QA P0 Program (created 2026-09-18)

> Three P0 bug tracks from the 2026-09-16/17 sequential browser QA of
> `apps/reading-advantage` (evidence: `/tmp/opencode/qa-reports/SUMMARY.md`).
> Execute sequentially; two tracks touch the flashcard controller family.
> The two list-endpoint text=uuid join fixes from the same QA session sit
> uncommitted in the working tree and stay outside these tracks.




---

## Reading QA Follow-Up Program (created 2026-09-18)

> Owner manual verification on 2026-09-18 rejected the lesson page: no image,
> audio, translation, or questions; about 20 browser issues. Server evidence:
> questions endpoints 500, translate 404, activitylog 400, 240 missing-i18n
> log hits, and 0 rows in every question table. L2 fixes code; L1 fixes data.
> Execute L2 first.

- [x] **Track: Reading QA — Lesson Page Code Defects** *Link: [./tracks/reading_qa_lesson_page_20260918/](./tracks/reading_qa_lesson_page_20260918/)*
  Fix the questions-endpoint 500s, the translate 404, the lesson activitylog
  400, the missing `selectType.types.*` keys, and graceful states for absent
  image/audio/translation.

- [x] **Track: Reading QA — Lesson Seed Completeness** *Link: [./tracks/reading_qa_lesson_seed_20260918/](./tracks/reading_qa_lesson_seed_20260918/)*
  Make the demo seed complete and idempotent: fix the `xp_logs` crash and seed
  readable passages, image descriptions, MCQ/SA/LA questions, and Thai
  translations.

---

## Student-Route Memory Optimization Program (created 2026-09-18)

> Source: the 2026-09-18 "Read + Primary Advantage Student Routes" memory
> audit — 47 findings (25 server, 22 client), static analysis, every item
> cites file:line. Wave 1 takes audit items 8 and 3 (small, low-risk, large
> effect). The audit's deploy-path caveat gates the container work:
> `apps/reading-advantage/cloudbuild.yaml:63` builds a `./web` context that
> does not exist in this repo, so confirm the real deploy pipeline before
> audit item 1 or the standalone-output rewrite.



### Queued (planned — spec on pickup)

- [ ] **Track: Memory — Sprite Sheet Resize** *(reading_mem_sprites_20260918 — planned)*
  Resize the seven 1024×1024 game PNGs to drawn size, convert to WebP, and
  scale the fixed crop offsets (audit item 4; C2).
- [ ] **Track: Memory — Student Query Bounds** *(reading_mem_query_bounds_20260918 — planned)*
  Add limits, column lists, and SQL-side filters to the student endpoints that
  read whole tables (audit item 6; S4-S10).
- [ ] **Track: Memory — Runtime and Container Limits** *(reading_mem_runtime_limits_20260918 — planned, blocked)*
  Heap limit, Cloud Run memory/concurrency/instance settings, standalone
  output. Precondition: confirm the real deploy path (audit items 1, 7; S24).
- [ ] **Track: Memory — Shared Package Barrels** *(reading_mem_shared_barrels_20260918 — planned)*
  Per-app router composition, domain `db-contract` subpath imports, play-kit
  `./audio` subpath plus `sideEffects: false`; remove the eight unused
  packages from configs (audit shared-packages A and B).

---

## Primary Advantage UX and Security Refactor Program (created 2026-09-12)

> Six implementation tracks derived from the 2026-09-12 five-theme audit of
> `apps/primary-advantage`. Source plan:
> `docs/primary-advantage-ux-refactor-plan.md`. The issue mix is not the same
> as reading-advantage: authorization is the dominant problem and has no
> counterpart in the reading tracks. Execute in listed order. Track 1 blocks
> everything else. Tracks 2 and 3 may run in parallel after track 1. Track 4
> may run in parallel with 2 and 3. Track 5 is sequential after 1-4. Track 6
> is optional long tail after 5.
>
> Corrections baked into the specs: `/api/students` and `/api/teachers` look
> unguarded at the route but their controllers enforce roles; `class-roster.tsx`
> and `reports.tsx` have zero importers — delete them rather than fix them.
> Do not redo `primary_proxy_role_normalization_20260728` casing work.


---


---

## Shelved Tracks

- [ ] **Track: CI green on master** — *created 2026-11-15*
  *Link: [./tracks/ci_green_master_20261115/](./tracks/ci_green_master_20261115/)*
  *Status: shelved, not done (PM 2026-11-28). Systemic CI capacity drift after 18 rounds; needs runner capacity (deferred:spend, Task 1.5) or a global test timeout (deferred:public, Task 1.5 deploy gate).*

- [ ] **Track: APK Arcade Portfolio Refactor** *Link: [./tracks/apk_arcade_portfolio_refactor_20260908/](./tracks/apk_arcade_portfolio_refactor_20260908/)*
  Plan the complete game rebuild, shared arcade experience, listening, progression, and social play. Sol medium handoff is complete; implementation remains planned.
  *Status: parked 2026-10-26 (Daniel, check E4): the games that shipped with the cutover are complete; this track is the larger September rebuild*
  *Status: shelved, not done (PM 2026-11-27).*

- [ ] **Track: APK Standard Game Experience** *Link: [./tracks/apk_standard_game_experience_20260810/](./tracks/apk_standard_game_experience_20260810/)*
  Briefing, guided tutorial, and class demonstration are in the live host. S4 debrief and S5 intern workflow stay dropped. S2 owner browser verification remains for later.
  *Status: parked 2026-10-26 (Daniel, check E4): the games that shipped with the cutover are complete; this track is the larger September rebuild*
  *Status: shelved, not done (PM 2026-11-27).*

- [ ] **Track: Primary Parity Before the Cutover: quick fixes (existing track)** *Link: [./tracks/primary_parity_quick_fixes_20261011/](./tracks/primary_parity_quick_fixes_20261011/)*
  *Status: shelved, not done (PM 2026-11-27).*

- [ ] **Track: Lexical matcher and article profile job (light card)** — *created 2026-11-27* *Link: [./tracks/lexical_matcher_profile_job_20261127/](./tracks/lexical_matcher_profile_job_20261127/)*
  *Status: shelved, not done (PM 2026-11-27).*

- [ ] **Track: B2C Phase 0 reader decisions spike (light card)** — *created 2026-11-27* *Link: [./tracks/reader_b2c_decisions_spike_20261127/](./tracks/reader_b2c_decisions_spike_20261127/)*
  *Status: shelved, not done (PM 2026-11-27).*

- [ ] **Track: Reading Phases 2 to 8 (light card)** — *created 2026-11-27* *Link: [./tracks/reading_phases_2_to_8_20261127/](./tracks/reading_phases_2_to_8_20261127/)*
  *Status: shelved, not done (PM 2026-11-27).*

- [ ] **Track: Tutor page Thai, A-63 (light card)** — *created 2026-11-27* *Link: [./tracks/tutor_page_thai_a63_20261127/](./tracks/tutor_page_thai_a63_20261127/)*
  *Status: shelved, not done (PM 2026-11-27).*

- [ ] **Track: www council pages** — *created 2026-11-27* *Link: [./tracks/www_council_20261127/](./tracks/www_council_20261127/)*
  *Status: shelved, not done (PM 2026-11-27).*

- [ ] **Track: Primary In-App Help (What's New videos)** — *created 2026-10-23*
  *Link: [./tracks/primary_in_app_help_20261023/](./tracks/primary_in_app_help_20261023/)*
  *Status: live 2026-10-23 on revision 00141-nuh (in master); D5 open; plan approved 2026-10-23; owner decisions recorded (both hosts, all videos approved, sign-in help, plays log in the system role) | Priority: next, after the Boonyathat deploy*
  *Note: contextual help button in the teacher and student shells; plays PR's tutorial video for the current page*
  *Status: shelved, not done (PM 2026-11-27).*

- [ ] **Track: Architecture identity and provider debt** — *created 2026-11-11*
  *Link: [./tracks/architecture_identity_provider_debt_20261111/](./tracks/architecture_identity_provider_debt_20261111/)*
  *Description: Fix the 111 company identity isolation, company identity database, AI provider, and integration provider findings that the v1 architecture baseline accepts as debt, then remove them from the baseline.*
  *Status: new, opened 2026-11-11; starts not before 2026-11-21 (after the 2026-11-20 Storytime release); due 2026-12-15 | Owner: Monorepo orchestrator | Depends on: task 1.4d of the architecture CI input pin track (closed 2026-11-19) | Priority: P2*
  *Note: PM decision of 2026-11-11: the 111 findings (COMPANY_IDENTITY_PRODUCT_ISOLATION 93, COMPANY_IDENTITY_DB_BOUNDARY 5, AI_PROVIDER_BOUNDARY 11, INTEGRATION_PROVIDER_BOUNDARY 2) are accepted as debt only until this track closes. A new finding of these rules still fails CI. No push and no deploy.*
  *Status: shelved, not done (PM 2026-11-27).*

- [ ] **Track: Primary public pages in the RPG skin (home, about, contact, Our books)** — *created 2026-10-07*
  *Link: [./tracks/primary_public_pages_20261007/](./tracks/primary_public_pages_20261007/)*
  *Status: spec with the owner decisions of 2026-10-07; code waits on branch `primary/public-pages` until the cutover passes | Priority: MEDIUM | Requested by the owner through PR*
  *Note: PR writes the English copy against the section list and string keys (spec §4); Daniel the Thai; no vi strings.*
  *Status: shelved, not done (PM 2026-11-27).*

- [ ] **Track: Primary RPG skin — every student page inside the Chibi Quest world** — *created 2026-10-06*
  *Link: [./tracks/primary_rpg_skin_20261006/](./tracks/primary_rpg_skin_20261006/)*
  *Status: Phase 0 approved 2026-10-06; Phases 1 to 3 (shell, home, picker, inventory, shop, battle, dashboard) done 2026-10-06, reports `phase1/`, `phase2/`, `phase3/index.html`; Phase 4 (remaining pages) next | Priority: CRITICAL | Design authority: `docs/primary-rpg-skin.md`*
  *Note: Forge assets only (no ElvGames). 3D avatar approved; every 3D interaction has a 2D fallback through the games' selector. Owner gate after Phase 0 on the look.*
  *Status: shelved, not done (PM 2026-11-27).*

- [ ] **Track: ElvGames asset audit and removal (APK and the apps)** — *created 2026-10-06*
  *Link: [./tracks/apk_elvgames_audit_20261006/](./tracks/apk_elvgames_audit_20261006/)*
  *Status: upcoming | Priority: HIGH (license) | Owner rule 2026-10-06: Forge assets only*
  *Note: Inventory every ElvGames file and reference (APK standard library, `standard-pack-qc`, the cartridges, `StudentCartridgeHost`), show the interim credit line, switch the cartridges to Forge packs, remove the files, add a CI gate. Tech-debt row 2026-10-06.*
  *Status: shelved, not done (PM 2026-11-27).*

- [ ] **Track: Primary Proxy Role Normalization** *Link: [./tracks/primary_proxy_role_normalization_20260728/](./tracks/primary_proxy_role_normalization_20260728/)*
  Normalize authenticated Primary role keys before access checks and keep the proxy on the Node runtime.
  *Status: shelved, not done (PM 2026-11-27).*

- [ ] **Track: Reading Remote Font Removal** *Link: [./tracks/reading_remote_font_removal_20260728/](./tracks/reading_remote_font_removal_20260728/)*
  Remove external book-font imports from Reading’s global stylesheet for locally deterministic rendering.
  *Status: shelved, not done (PM 2026-11-27).*

- [ ] **Track: Company Finance Operations Foundation (first draft)** *Link: [./tracks/company_finance_operations_20260729/](./tracks/company_finance_operations_20260729/)*
  *Status: parked 2026-10-26 (Daniel, check E1): no work since July to September; the back office is outside the Tutor focus*
  *Status: shelved, not done (PM 2026-11-27).*

- [ ] **Track: Accounting App Foundation** *Link: [./tracks/accounting_app_foundation_20260820/](./tracks/accounting_app_foundation_20260820/)*
  Build `apps/accounting` on the Finance Operations foundation: Accounts SSO
  sign-in, staff expense/bill submission with evidence, owner approval with
  immutable audit, full double-entry ledger on a standard Thai SME chart of
  accounts, Thai statutory support (VAT, WHT, tax invoices), and accountant
  export. Story-shaped spec, 8 phases (S1–S8).
  *Status: parked 2026-10-26 (Daniel, check E1): no work since July to September; the back office is outside the Tutor focus*
  *Status: shelved, not done (PM 2026-11-27).*

- [ ] **Track: Backend Capability Kernel** *Link: [./tracks/backend_capability_kernel_20260713/](./tracks/backend_capability_kernel_20260713/)*
  Build capability descriptors, the policy executor, deterministic catalog and
  generated route bindings, then prove one bounded small/new-app slice. **Depends
  on Backend Architecture Enforcement.**
  *Status: parked 2026-10-26 (Daniel, check E1): no work since July to September; the back office is outside the Tutor focus*
  *Status: shelved, not done (PM 2026-11-27).*

- [ ] **Track: Durable Job Worker Platform** *Link: [./tracks/durable_job_worker_platform_20260713/](./tracks/durable_job_worker_platform_20260713/)*
  Generalize the proven Postgres `review_jobs` behavior into a durable job port
  and `services/worker`. Contract/test work under `packages/backend/src/jobs`
  depends on enforcement plus the accepted Kernel Task 1 package scaffold; it
  may then run alongside the remaining kernel work. Capability-bound handlers
  depend on full kernel acceptance.
  *Status: parked 2026-10-26 (Daniel, check E1): no work since July to September; the back office is outside the Tutor focus*
  *Status: shelved, not done (PM 2026-11-27).*

- [ ] **Track: Company Employee Identity and SSO** *Link: [./tracks/company_identity_sso_20260715/](./tracks/company_identity_sso_20260715/)*
  Create a separate employee identity database and first-party Accounts app,
  provide shared SSO and app-scoped roles for Marketing, Sales Advantage, and
  Codecamp Advantage, and safely migrate existing Codecamp accounts. Coordinates
  with the architecture-enforcement and capability-kernel tracks. The successor
  `small_company_admin_privileges_20260722` deliberately supersedes the
  identity-only `COMPANY_ADMIN` product-access policy for this small company.
  *Status: ARCHIVE-PENDING — remaining graph, documentation, legacy-auth retirement, final-review, and Kimi WebBridge acceptance tasks are tracked in the plan.*
  *Status: parked 2026-10-26 (Daniel, check E1): no work since July to September; the back office is outside the Tutor focus*
  *Status: shelved, not done (PM 2026-11-27).*

- [ ] **Track: Reading Advantage Full Feature Review** *Link: [./tracks/reading_advantage_full_review_20260626/](./tracks/reading_advantage_full_review_20260626/)*
  Reviews the oldest and largest legacy app, including direct DB/domain-bypass risk,
  Firebase remnants, student/teacher/admin workflows, AI/content/audio/flashcard flows,
  and migration-track proposals. Supersets the existing AGENTS.md audit stub. *Planning output complete for roadmap purposes; remediation ownership is now assigned through Waves 0-6.*
  *Status: shelved, not done (PM 2026-11-27).*

- [ ] **Track: Wave 4 — App Security & Correctness Backlog (Medium+)** *Link: [./tracks/wave4_app_security_correctness_backlog_20260628/](./tracks/wave4_app_security_correctness_backlog_20260628/)*
  Close remaining Medium+ security/tenant/authz/correctness tracks not in Wave 1. Evidence: Science ST-1/ST-2/ST-4; Reading SEC-6..10 / PB-4..8; CodeCamp MT-8..11/13/14; Sales T5/T8/T9; Primary M7/M9; www T9.
  *Status: parked 2026-10-26 (Daniel, check E1): no work since July to September; the back office is outside the Tutor focus*
  *Status: shelved, not done (PM 2026-11-27).*

- [ ] **Track: Wave 5 — Public Surface Completion** *Link: [./tracks/wave5_public_surface_completion_20260628/](./tracks/wave5_public_surface_completion_20260628/)*
  Finish non-claims public-surface defects: www forms/SEO/assets/i18n/a11y/comparison/nav/contact/test-hygiene, marketing schema/UX/i18n, Science de-Prisma deploy. Evidence: www T1/T2/T3/T6/T8/T11..T17; marketing schema/UX/i18n; Science ST-6.
  *Status: parked 2026-10-26 (Daniel, check E1): no work since July to September; the back office is outside the Tutor focus*
  *Status: shelved, not done (PM 2026-11-27).*

- [ ] **Track: Wave 6 — Quality, i18n, Accessibility, Adapters & Docs Completion** *Link: [./tracks/wave6_quality_i18n_accessibility_completion_20260628/](./tracks/wave6_quality_i18n_accessibility_completion_20260628/)*
  Close remaining Medium maintainability/adapter/i18n/a11y/test-quality/curriculum/docs tracks. Evidence: M-SF-6; Primary M10/M12/M13; Sales T10/T11; Science ST-5/ST-7/ST-8/SP-2; CodeCamp MT-C1..C4/MT-X1; Games T5-T10; marketing test backfill.
  *Status: parked 2026-10-26 (Daniel, check E1): no work since July to September; the back office is outside the Tutor focus*
  *Status: shelved, not done (PM 2026-11-27).*

- [ ] **Track: APK Multiplayer Platform Capability** *Link: [./tracks/apk_multiplayer_platform_capability_20260804/](./tracks/apk_multiplayer_platform_capability_20260804/)*
  *Status: parked 2026-10-26 (Daniel, check E4): the games that shipped with the cutover are complete; this track is the larger September rebuild*
  *Status: shelved, not done (PM 2026-11-27).*

- [ ] **Track: Codecamp Targeted Intervention Tutor** *Link: [./tracks/codecamp_intervention_tutor_20260710/](./tracks/codecamp_intervention_tutor_20260710/)*
  Replace general chat with a MiMo-V2.5 intervention coach grounded in the current objective, activity step, test failure, misconceptions, hint history, and curated lesson/video/repository resources.
  *Status: parked 2026-10-26 (Daniel, check E3): no interns right now; the CodeCamp work is deferred*
  *Status: shelved, not done (PM 2026-11-27).*

- [ ] **Track: Codecamp PR Review as Mastery Evidence** *Link: [./tracks/codecamp_pr_mastery_evaluation_20260710/](./tracks/codecamp_pr_mastery_evaluation_20260710/)*
  Route PR review explicitly to OpenRouter `~x-ai/grok-latest`, expand the structured Zod result into graph-linked rubric evidence, preserve advisory review semantics, and feed validated results into KST+SRS without equating one approval with permanent mastery.
  *Status: parked 2026-10-26 (Daniel, check E3): no interns right now; the CodeCamp work is deferred*
  *Status: shelved, not done (PM 2026-11-27).*

- [ ] **Track: Sales Advantage Shared Mastery Consumer** *Link: [./tracks/sales_mastery_consumer_20260810/](./tracks/sales_mastery_consumer_20260810/)*
  Make the deployed Sales Advantage course a tenant-safe consumer of the shared Mastery Advantage KST/SRS runtime without adding CRM responsibilities.
  *Status: kept and re-dated 2026-10-26 (Daniel, check E5): the work starts after PR's sales training source set passes Daniel's gates; no date until that approval page.*
  *Note: shelved by PM 2026-11-27*
  *Status: shelved, not done (PM 2026-11-27).*

- [ ] **Track: Workbooks SSO Onboarding** *Link: [./tracks/workbooks_sso_onboarding_20260803/](./tracks/workbooks_sso_onboarding_20260803/)*
  *Status: parked 2026-10-26 (Daniel, check E9): no work since July and September*
  *Status: shelved, not done (PM 2026-11-27).*
  *Note: S5 provider-neutral deploy next after TS7*

- [ ] **Track: Versioned Workbook Content and Editions** *Link: [./tracks/workbook_content_versioning_20260711/](./tracks/workbook_content_versioning_20260711/)*
  Define the shared article-and-asset catalog contract, publish immutable workbook editions,
  and retain the provenance needed to reproduce every rendered workbook artifact.
  *Status: parked 2026-10-26 (Daniel, check E9): no work since July and September*
  *Status: shelved, not done (PM 2026-11-27).*

- [ ] **Track: CodeCamp Interactive Media and Diagrams Integration** *Link: [./tracks/codecamp_interactive_media_diagrams_20260709/](./tracks/codecamp_interactive_media_diagrams_20260709/)*
  Introduce curated YouTube tutorial embeds and 16 unit-level visual diagrams/illustrations across the CodeCamp curriculum, adapting database seed data and frontend rendering components.
  *Status: parked 2026-10-26 (Daniel, check E3): no interns right now; the CodeCamp work is deferred*
  *Status: shelved, not done (PM 2026-11-27).*

- [ ] **Track: Codecamp PR Review Recovery** *Link: [./tracks/codecamp_pr_review_recovery_20260820/](./tracks/codecamp_pr_review_recovery_20260820/)*
  Stop Codecamp PR reviews from dying permanently on the first contract failure. Strip generated artifacts instead of killing the review, make model-shape violations retryable with a repair prompt, widen the retry budget, and show the learner the true review state instead of a permanent "pending". Code complete and verified 2026-08-20 (baseline recorded, phases 1-4 checkpointed); production deploy and live verification pending owner timing.
  *Status: parked 2026-10-26 (Daniel, check E3): no interns right now; the CodeCamp work is deferred*
  *Status: shelved, not done (PM 2026-11-27).*

- [ ] **Track: Codecamp SSO Redirect Repair** *Link: [./tracks/codecamp_sso_redirect_repair_20260820/](./tracks/codecamp_sso_redirect_repair_20260820/)*
  Repair the company SSO redirect chain: carry the destination through sign-in, stop overwriting the learner's language cookie, honor the Cloud Run forwarding hop in every auth route, and surface sign-in errors.
  *Status: parked 2026-10-26 (Daniel, check E3): no interns right now; the CodeCamp work is deferred*
  *Status: shelved, not done (PM 2026-11-27).*

- [ ] **Track: Codecamp Tutor Consolidation** *Link: [./tracks/codecamp_tutor_consolidation_20260820/](./tracks/codecamp_tutor_consolidation_20260820/)*
  Retire the stateless /api/chat route and extend the intervention tutor with an ask mode, so all 88 lessons gain conversation memory, lesson-content grounding, curated resources, and support telemetry.
  *Status: parked 2026-10-26 (Daniel, check E3): no interns right now; the CodeCamp work is deferred*
  *Status: shelved, not done (PM 2026-11-27).*

- [ ] **Track: Codecamp Mastery Evidence Projection** *Link: [./tracks/codecamp_mastery_evidence_projection_20260820/](./tracks/codecamp_mastery_evidence_projection_20260820/)*
  Make Codecamp learner evidence trustworthy (stored exercise submissions, recorded quiz attempts, earned theory completion), then open the knowledge-space projection for every module instead of only Unit 20.
  *Status: parked 2026-10-26 (Daniel, check E3): no interns right now; the CodeCamp work is deferred*
  *Status: shelved, not done (PM 2026-11-27).*

- [ ] **Track: Reading Broken UX Fixes** *Link: [./tracks/broken_ux_fixes_20260911/](./tracks/broken_ux_fixes_20260911/)*
  Fix 404 links, broken client directives, crash-risk imports, audio leaks, and visual typos from the UX audit. One-line and small fixes only. **FR-1..9 implemented 2026-09-11 (9 commits, 13/13 static tests); FR-10 games auth policy resolved; owner manual verification PASSED 2026-09-23 (session S5.1-S5.6; three live defects hotfixed). Phase 4 docs/doctor tasks remain open.**
  *Status: parked 2026-10-26 (Daniel, check E10): no work since 2026-09-23; the Lane G browser check shows which fixes still matter*
  *Status: shelved, not done (PM 2026-11-27).*

- [ ] **Track: Reading Audio and Highlighting Correctness** *Link: [./tracks/audio_highlight_correctness_20260911/](./tracks/audio_highlight_correctness_20260911/)*
  Consolidate four audio/highlight implementations into one shared hook; fix speed-switch restarts, double-advance race, timer leaks, and highlight color semantics. **Implemented 2026-09-11 (11 commits, 12/12 new tests); owner manual verification PASSED 2026-09-23 (session S5.7-S5.11). Phase 4 docs/doctor tasks remain open.**
  *Status: parked 2026-10-26 (Daniel, check E10): no work since 2026-09-23; the Lane G browser check shows which fixes still matter*
  *Status: shelved, not done (PM 2026-11-27).*

- [ ] **Track: Reading Loading and State Correctness** *Link: [./tracks/loading_state_correctness_20260911/](./tracks/loading_state_correctness_20260911/)*
  Fix double pagination, infinite-scroll race, stuck skeletons, translate request storm, render-phase side effects, and wrong KPI labels. **Implemented 2026-09-11 (11 commits, 14/14 new tests); owner manual verification PASSED 2026-09-23 (session S5.12-S5.15; translate creds gap noted). Phase 4 docs/doctor tasks remain open.**
  *Status: parked 2026-10-26 (Daniel, check E10): no work since 2026-09-23; the Lane G browser check shows which fixes still matter*
  *Status: shelved, not done (PM 2026-11-27).*

- [ ] **Track: Reading Component Deduplication** *Link: [./tracks/component_deduplication_20260911/](./tracks/component_deduplication_20260911/)*
  Merge ten forked component pairs (~2,200 duplicated quiz-card lines included), extract shared helpers, delete dead code. **Implemented 2026-09-11 in two parallel parts (18+ commits; ~1,990 forked quiz lines deleted; `system-articles.tsx` retained — two real importers); owner manual verification PASSED 2026-09-23 (session S5). Phase 4 docs/doctor tasks remain open.**
  *Status: parked 2026-10-26 (Daniel, check E10): no work since 2026-09-23; the Lane G browser check shows which fixes still matter*
  *Status: shelved, not done (PM 2026-11-27).*

- [ ] **Track: Reading Structural UX Alignment** *Link: [./tracks/structural_ux_alignment_20260911/](./tracks/structural_ux_alignment_20260911/)*
  Server-side dashboard/goals data, remove internal self-HTTP fetches, student-progress role check, server-owned level-test XP, i18n and a11y passes, shell cleanup. **Implemented 2026-09-11 (12 commits, 984 tests green); games-catalog card a11y deferred behind APK track's uncommitted files; owner manual verification PASSED 2026-09-23 (session S5.16-S5.20; i18n gap hotfixed as 3f85a13a4; sidebar/timeline client fetches filed as findings). Phase 4 docs/doctor tasks remain open.**
  *Status: parked 2026-10-26 (Daniel, check E10): no work since 2026-09-23; the Lane G browser check shows which fixes still matter*
  *Status: shelved, not done (PM 2026-11-27).*

- [b] **Track: Keep the lesson address through the level test** *Link: [./tracks/reading_lesson_address_level_test_20261229/](./tracks/reading_lesson_address_level_test_20261229/)* deferred:pm
- [b] **Track: Memory — Client Quick Wins** *Link: [./tracks/reading_mem_client_quick_20260918/](./tracks/reading_mem_client_quick_20260918/)* deferred:pm
  Release article audio buffers, stop the audio cache-buster, close the
  AudioContext, release per-sound Audio objects, reset the game store
  (audit item 8; C13, C14, C21).
  *Status: shelved, not done (PM 2026-11-27).*

- [ ] **Track: Memory — Bound the Metrics Cache** *Link: [./tracks/reading_mem_metrics_cache_20260918/](./tracks/reading_mem_metrics_cache_20260918/)*
  Bound the three unbounded Maps in `lib/cache/metrics.ts` with FIFO eviction
  and make `clear()` complete (audit item 3; S2, S3).
  *Status: shelved, not done (PM 2026-11-27).*

- [ ] **Track: Observability Stack: Sentry + Request Context + Tracing** *Link: [./tracks/observability_stack_20260603/](./tracks/observability_stack_20260603/)*
  Add `@sentry/nextjs`; create `sentry.client.config.ts` and `sentry.server.config.ts`. Add `instrumentation.ts` registering Sentry + `@opentelemetry/sdk-node` + `@opentelemetry/exporter-trace-otlp-http`. Introduce `AsyncLocalStorage<RequestContext>` to auto-attach `requestId`/`userId`/`latencyMs` to every log. Migrate 5 largest `route.ts` files' catch blocks from `console.error` to `logger.error`. Wrap `generateObject` calls in real OTel spans. Resolves F-902, F-903, F-904, F-905, F-906. 1 week. **Medium.** **Track 9.**
  *Status: parked 2026-10-26 (Daniel, check E1): no work since July to September; the back office is outside the Tutor focus*
  *Status: shelved, not done (PM 2026-11-27).*

- [ ] **Track: Captcha Verification Integration** *Link: [./tracks/captcha_verification_20260703/](./tracks/captcha_verification_20260703/)*
  Integrate a real captcha provider (reCAPTCHA, hCaptcha, or Cloudflare Turnstile) with the `captchaRequired` trigger added by `rate_limiter_v2_20260603`. Verifies `captchaToken` on login when `captchaRequired` is set. **Follow-up to Track 10** (`rate_limiter_v2_20260603`).
  *Status: shelved, not done (PM 2026-11-27).*

- [ ] **Track: AGENTS.md Compliance Audit — reading-advantage** *Link: [./tracks/reading_advantage_agents_md_audit_20260610/](./tracks/reading_advantage_agents_md_audit_20260610/)*
  **STUB — scheduled 2026-06-10.** Largest known gap: **209** `app/**/route.ts` files import `db` directly, **0** route through `@reading-advantage/domain`/`assertCan`/`TenantDB` (~8× the science pilot's F-305 surface). Produces the audit artifact set + proposed migration tracks; reconciles `audit_20260526`.
  *Status: shelved, not done (PM 2026-11-27).*

- [~] **Track: www change list (standing)** — *created 2026-10-27*
  *Link: [./tracks/www_change_list_20261027/](./tracks/www_change_list_20261027/)*
  *Status: active, standing (no end date); Phase 0 open | Priority: MEDIUM | Requested by Daniel 2026-10-26 (tracks page, row E8)*
  *Note: PR keeps one www change list in its repository. Each Monday the PM orchestrator sends the new entries to Monorepo. This standing track builds them weekly. It replaces the two archived July www tracks.*
  *2026-11-27: The deploy traffic guard restores LATEST for www when an older revision serves all traffic. The guard reports held traffic for gated services. The manual release checks remain in place.*
  *Status: shelved, not done (PM 2026-11-27).*

- [ ] **Track: Reactive Query Layer** — **STUB**
  *Link: [./tracks/reactive_query_layer_20260522/](./tracks/reactive_query_layer_20260522/)*
  Reactive queries on Postgres + Drizzle + tRPC. **Stub only** — captures design decisions settled 2026-05-22 (no codegen; domain layer is the instrumentation point; read/write seam; connection model; pooler caveat). Blocked on the Prisma→Drizzle migration (Track 4) and Connection Pooling; the reactivity approach (LISTEN/NOTIFY vs sync engine vs WAL) must be chosen before it can be planned.
  *Status: shelved, not done (PM 2026-11-27).*

- [ ] **Track: Storage Hardening and Floci Verification**
  *Link: [./tracks/storage_hardening_20260611/](./tracks/storage_hardening_20260611/)*
  Finish `exists()` error classification, URL encoding, and safe configuration
  diagnostics. Add pinned Floci 1.7.0 for local development and explicit storage
  integration gates in CI. Signed GET and private-by-default uploads are complete.
  Sales, Accounting, and Reading now consume the adapter. Legacy Reading and
  Primary GCS cutovers remain deferred under the portfolio hold policy.
  *Status: parked 2026-10-26 (Daniel, check E1): no work since July to September; the back office is outside the Tutor focus*
  *Status: shelved, not done (PM 2026-11-27).*

- [ ] **Track: Primary Core Interaction Quality** *Link: [./tracks/primary_core_interaction_quality_20261005/](./tracks/primary_core_interaction_quality_20261005/)*
  Lane G. Browser-verify the September audio, loading, and dedup fixes; bring the reader, audio control, flashcard review, practice activities, lesson task components, and catalog copy to the Lane C quality bar. Created 2026-10-05. Re-dated 2026-10-26 (C5): Phases 1-4 after Storytime release 1 (2026-12-01); Phase 0 runs now (C6).
  *Status: shelved, not done (PM 2026-11-27).*

- [ ] **Track: Chibi Quest Reskins (wave 1, semester 2)** *Link: [./tracks/primary_quest_reskins_20261005/](./tracks/primary_quest_reskins_20261005/)*
  RPG frame on daily activities, no schema. Program: measure/chibi-quest-primary-program.md. Created 2026-10-05. Re-dated 2026-10-26 (C5): after Storytime release 1 (2026-12-01).
  *Status: shelved, not done (PM 2026-11-27).*

- [ ] **Track: The Expedition Loop and the World Map (wave 2, semester 2)** *Link: [./tracks/primary_expedition_loop_20261005/](./tracks/primary_expedition_loop_20261005/)*
  Monster Encounters port as the expedition after every article; world map with 14 regions by Primary level; class spell; campaign certificate. After the APK 3D port merge. Created 2026-10-05. Re-dated 2026-10-26 (C5): after Storytime release 1 (2026-12-01).
  *Status: shelved, not done (PM 2026-11-27).*

- [ ] **Track: The Guild Hall, Milestones, Bestiary, Familiars (wave 3, semester 2)** *Link: [./tracks/primary_guild_hall_20261005/](./tracks/primary_guild_hall_20261005/)*
  Guild milestones replace the school leaderboard; guild hall; class bestiary; familiars. After Class Quest. Created 2026-10-05.
  *Status: parked 2026-10-26 (Daniel): the guild lives in the 3D browser game Chibi Quest (advantage-mmorpg, a separate app on its own subdomain), not in the Chibi Quest Expansion Pack of Primary Advantage; Primary wave 3 drops the guild parts. Daniel: "Keep this information for history. We may want to expand PA further for next school year." Corrected 2026-10-27 (Daniel, answer B4): the Expansion Pack is the deep visual refresh of Primary Advantage (avatars, games, GP); the 3D game is a separate app.*
  *Status: shelved, not done (PM 2026-11-27).*

- [ ] **Track: Primary Mastery Evidence (T2 of the Primary Mastery Graph Program)** (created 2026-10-06 at the owner's request; lane-h; Phases 0-4 implemented and verified on a clone of the production copy the same day, 1361 evidence rows from 1065 legacy quiz rows; merged into integration 146e46261; the per-phase owner checks are open) *Link: [./tracks/primary_mastery_evidence_20261006/](./tracks/primary_mastery_evidence_20261006/)*
  `recordPrimaryEvidence`, the evidence policy as data (program 4.2), the question, flashcard, and game source adapters, the durable job, tenant scoping, and the evidence summary for calibration. Shadow mode: evidence only, no adaptation, no UI.
  *Status: shelved, not done (PM 2026-11-27).*

- [ ] **Track: Primary YLE-format Starters Tasks** (created 2026-10-07 after the owner approved the spec and plan; lane-h; starts after the 2026-10-11 deploy; migration in the 2026-11-09 window) *Link: [./tracks/primary_yle_starters_20261007/](./tracks/primary_yle_starters_20261007/)*
  The five Starters reading and writing task models: item contract and JSON Schema, practice and secure importers, exact-key matcher, task screens, after-reading lesson step, level bank sets, secure test sittings, and evidence from every answer. Catalog: `measure/primary-yle-task-models.md`.
  *Status: shelved, not done (PM 2026-11-27).*

- [ ] **Track: Primary Knowledge State (T3 of the Primary Mastery Graph Program)** (created 2026-10-07 on owner decision D8; lane-h; build after the freeze, shadow mode first; move window 2026-12-14 per owner decision C1 2026-10-26) *Link: [./tracks/primary_knowledge_state_20261007/](./tracks/primary_knowledge_state_20261007/)*
  Graph slice, `getStudentKnowledgeState` over `buildKstState`, cold-start seed, shadow log after each evidence job, level test readiness signal, projections for T5, and a SYSTEM-only admin view. No student, teacher, or parent screen changes.
  *Status: shelved, not done (PM 2026-11-27).*

- [ ] **Track: Monorepo Continuous Deployment** (created 2026-10-09; spec only; code after the Primary cutover and the end of the freeze) *Link: [./tracks/monorepo_cd_20261009/](./tracks/monorepo_cd_20261009/)*
  A push to master deploys each changed app: one shared GitHub deploy workflow, an app gate, tagged rollout with approval for Primary, keyless auth, and rollback. Platform changes run on Reading Advantage first, then Storytime, then the back office apps (accounting, workbooks, marketing, accounts); Primary Advantage is last, after the same change runs clean on the others.
  *Note: Daniel 2026-11-27: Primary Advantage has current users, so it is last for every platform change.*
  *Status: shelved, not done (PM 2026-11-27).*

- [ ] **Track: Shared Accounts Across Apps** (created 2026-10-09; spec only; code after the Primary cutover and the end of the freeze) *Link: [./tracks/shared_accounts_20261009/](./tracks/shared_accounts_20261009/)*
  One account for each person across all apps: a shared learner identity database and a session cookie on .reading-advantage.com for students and teachers, and the existing company identity with a role per app for staff. Reading starts on shared accounts; Primary users move after that.
  *Status: shelved, not done (PM 2026-11-27).*

- [ ] **Track: Primary Parity Before the Cutover: cleanup (System Testing page, Admin Article Creation, content generation, old game host M4 with the ElvGames copy first, old game URL redirects, AI model configuration)**
  *Link: [./tracks/primary_parity_cleanup_20261011/](./tracks/primary_parity_cleanup_20261011/)*
  *Set: Primary Parity Before the Cutover (`primary_parity_20261011`), order 2*
  *Status: shelved, not done (PM 2026-11-27).*

- [ ] **Track: Accounting Drive intake** — *created 2026-11-09*
  *Link: [./tracks/accounting_drive_intake_20261109/](./tracks/accounting_drive_intake_20261109/)*
  *Status: in progress (Phases 1, 2, 3, and 4 accepted, checkpoints f7f0e0960, e592f8246, 67fd3ab0d, 09e8ba242; Phase 10 year files: third dry run a5370dcbc parsed 14 of 118; the production import waits for task 9.7 and Daniel's word; ACC434: task 9.6a (PM decision 2026-11-15) wires the runner and the PROJECT_ID and VERTEX_LOCATION job variables) | Feature, PM request A-52 | Build starts after 2026-11-20, or earlier only in a slot that Storytime does not need | Drive intake poll, Gemini on Vertex for non-text PDFs, a CEO monthly close with a lock and an audit row, a read-only Tutor settlement proposal, and a stub parsing section until the structure report of 2026-11-11 | Deferred: `deferred:pm` for the first load, the structure report, the invoice pull job, the Tutor endpoints, the Drive IAM grant, the PA-INV and Storytime sources, and the Accounts role seed; `deferred:daniel` for the deploy and the traffic move*
  *Status: shelved, not done (PM 2026-11-27).*

- [ ] **Track: Master push readiness** — *created 2026-11-12*
  *Link: [./tracks/master_push_readiness_20261112/](./tracks/master_push_readiness_20261112/)*
  *Status: Phase 1 accepted 2026-11-13 at be528a025 (phase-acceptance pass, route opencode/minimax-m3.1-flash-free#high; nine nonblocking findings recorded in the plan; Review A and Review B pass at b7180a7f4, the adversarial run passes at a8a336ea8 with 10 of 10 mutants killed; PM decisions of 2026-11-13 07:20 recorded in the plan) | Chore, in-repo plan of PM assignment A-55 (master push of about 11-17), PM decisions 2 and 3 of 2026-11-12 | Owner chain: Daniel (owner; push word, traffic word) → Monorepo orchestrator (track owner) → PM orchestrator | Phase 1: move the codecamp scheduler step from the push file to the traffic file (default option B) | Tasks 1.7 (`deferred:pm`), 1.8 (`deferred:daniel-push`), and 1.9 (`deferred:push-list`) stay open; task 1.9 carries F602 and F701 as preconditions of the first codecamp traffic move | Phase 2 starts after the deploy word list goes to Daniel; it holds the 4 old Primary test failures and the 2 suites that do not load, not a push blocker | Deferred: `deferred:pm` for the Cloud Build scheduler IAM grant, `deferred:daniel-push` for the cd-apps run after the push (no run id yet)*
  *Status: shelved, not done (PM 2026-11-27).*

- [ ] **Track: apk_kit_defect_remediation_20260803**
  *Link: [./tracks/apk_kit_defect_remediation_20260803/](./tracks/apk_kit_defect_remediation_20260803/)*
  *Status: shelved, not done (PM 2026-11-27).*

- [ ] **Track: game_catalog_route_repair_20260713**
  *Link: [./tracks/game_catalog_route_repair_20260713/](./tracks/game_catalog_route_repair_20260713/)*
  *Status: shelved, not done (PM 2026-11-27).*

- [ ] **Track: Science Advantage Relaunch** *Link: [./tracks/science_advantage_relaunch_20261006/](./tracks/science_advantage_relaunch_20261006/)*
  Review of apps/science-advantage and the Nov 2026 to May 2027 plan: Science as a program of the shared platform, workbook digital twin, Mastery tag/shadow/adaptive. All decisions approved 2026-10-06; Phase 0 in progress.
  *Status: shelved, not done (PM 2026-11-27). New apps wait for TypeScript and tooling.*

- [ ] **Track: Math Advantage Program** *Link: [./tracks/math_advantage_program_20261006/](./tracks/math_advantage_program_20261006/)*
  Math as a program of the shared platform: P3 and P4 Book 1, generated practice on the Mastery runtime, demo 2027-03-08. All decisions approved 2026-10-06; Phase 0 in progress. Parked by Daniel.
  *Status: shelved, not done (PM 2026-11-27). New apps wait for TypeScript and tooling; Math is parked by Daniel.*

- [ ] **Track: Zhongwen Advantage Program** *Link: [./tracks/zhongwen_advantage_program_20261006/](./tracks/zhongwen_advantage_program_20261006/)*
  Zhongwen as a program of the shared platform: YCT 1 and 2, English lesson shape with a script layer, demo 2027-03-29 for May 2027 (Daniel's decision). All decisions approved 2026-10-06; Phase 0 in progress.
  *Status: shelved, not done (PM 2026-11-27). New apps wait for TypeScript and tooling.*

## Archived Tracks

- [x] **Track: CI repair after the subject skin packs push (light card)** *(ci_repair_subject_skin_packs_20261217)* — *created 2026-12-17; archived 2026-12-17; done; pin refresh a15fc1bae; checks clean (findings=877, parseErrors=0, debt additions=0)* *Link: [./archive/ci_repair_subject_skin_packs_20261217/](./archive/ci_repair_subject_skin_packs_20261217/)*
  Repair three failures of CI run 50024091408 on 6dfe78cb2: architecture boundary debt in the seed script (moved to packages/db, commit de476913b), a Thai slot scan that reads measure/ records (1ca4e53d3), and four build-subject-packs test timeouts (6795d4db1).

- [x] **Track: Forge story translations flag cleanup (light card)** *(forge_story_translations_flag_cleanup_20261217)* — *created 2026-12-17; archived 2026-12-17; done* *Link: [./archive/forge_story_translations_flag_cleanup_20261217/](./archive/forge_story_translations_flag_cleanup_20261217/)*

- [x] **Track: Subject skin packs (Math, Zhongwen)** *(subject_skin_packs_20261215)* — *created 2026-12-15; archived 2026-12-17; done; final acceptance run 11791 passed; packs ship behind SUBJECT_SKIN_PACK, default off, no traffic move* *Link: [./archive/subject_skin_packs_20261215/](./archive/subject_skin_packs_20261215/)*
  *Add the Math and Zhongwen subject skin packs to the Chibi Quest skin as data and components, behind a preview flag in Primary Advantage.*
  Archived 2026-12-17: all four phases accepted; final acceptance run 11791 passed at 13353505f and the final-acceptance role gate re-ran PASS at 0bd0e65f7 (V2 pin refresh commit); adversarial pass passed at 43a5424 (commit 93189cc9c); UX browser review passed at f0bee42; late findings ADV-1 to ADV-5 and UX-1 to UX-3 are recorded in measure/tech-debt.md.

- [x] **Track: Cloud SQL proxy key (light card)** *(cloudsql_proxy_key_20261208)* — *created 2026-12-08, archived 2026-12-16; done* *Link: [./archive/cloudsql_proxy_key_20261208/](./archive/cloudsql_proxy_key_20261208/)*
  *Description: The key `845259644e93` of `cloudsql-proxy@reading-advantage.iam.gserviceaccount.com` was disabled 2026-12-15 17:31Z (00:31 ICT). The key was not deleted. Nobody named an owner, so the dated default of 2026-12-16 passed. The last `cloudsql.instances.connect` with the key was 2026-11-11 15:16Z. Task 1.2 was not needed: if a person reports lost access, the PM gives that person their own IAM user with Cloud SQL Client. The card is closed and archived.*

- [x] **Track: Memory — i18n Namespace Split** *(reading_mem_i18n_namespaces_20260918)* — *created 2026-12-14; archived 2026-12-15; done* *Link: [./archive/reading_mem_i18n_namespaces_20260918/](./archive/reading_mem_i18n_namespaces_20260918/)*
  *Reading and Primary send each layout only its required translation namespaces before the student route walk (audit item 2; C3, C4, S14).*
  Archived 2026-12-15: all four phases accepted; final acceptance passed at 688d7c3a9 (round 2, run 11376; round 1 failed on two coverage blockers, now closed, and stays as record); adversarial pass pass at 9bd11cf73 with 3 Nits; the Known limit and the late findings point to [measure/tech-debt.md#i18n-namespace-findings](./tech-debt.md#i18n-namespace-findings).

- [x] **Track: Service account key rotation (light card)** *(sa_key_rotation_20261215)* — *created 2026-12-15; archived 2026-12-15; done* *Link: [./archive/sa_key_rotation_20261215/](./archive/sa_key_rotation_20261215/)*
  Archived 2026-12-15: the leaked GCR blob key 027dd975e3d283196884a850a6cc418823d26160 (database@) was already disabled and unreferenced by all 21 Cloud Run services and 5 jobs; no new key, secret version, or deploy was needed; doctor structural guards passed (architecture step blocked by pre-existing dirty-tree V2 input-snapshot pin mismatch).

- [x] **Track: Chibi intro player (light card)** *(chibi_intro_player_20261214)* — *created 2026-12-14; archived 2026-12-14; done* *Link: [./archive/chibi_intro_player_20261214/](./archive/chibi_intro_player_20261214/)*
  *Chibi intro player: exciting loading scenes as intros to the Chibi Quest and Chibi Sprouts apps, like game cut scenes (Daniel, Task d3BrUnkteXFlei1iZE9CVQ, 2026-12-11).*
  Archived 2026-12-14: shared intro player (packages/ui) with first-launch intro, loading loop, skip, sound toggle and reduced motion; Chibi Quest and Chibi Sprouts media within the caps (intro at most 3 MB, loop at most 1 MB); wired in primary-advantage and storytime; browser-checked in a harness; pushed; candidates primary-advantage-app-00176-sit and storytime-app-00061-lep for the PM; Thai labels pending the owner (Task aE5DUEpYSkFtM3BBNEhWSQ)

- [x] **Track: CI red after the lazy bundles push (light card)** *(ci_red_lazy_bundles_20261214)* — *created 2026-12-14; archived 2026-12-14; done* *Link: [./archive/ci_red_lazy_bundles_20261214/](./archive/ci_red_lazy_bundles_20261214/)*
  *CI red after the lazy bundles push (light card): CI run 49224276271 at 0bbddbec1 failed on two DATABASE_BOUNDARY violations and the AI closeout test missing the audit_20260603_housekeeping_batch tech-debt row.*
  Archived 2026-12-14: master was red twice after the lazy bundles push (a runtime check script imported pg; three architecture tests timed out at 5 s on a loaded CI runner; the Storytime wiring added a utils row to the CI selector); fixed and pushed; CI green; www-reading-advantage live check passed

- [x] **Track: Memory — Lazy Lesson Bundles** *(reading_mem_lazy_bundles_20260918)* — *created 2026-09-18; archived 2026-12-14; done* *Link: [./archive/reading_mem_lazy_bundles_20260918/](./archive/reading_mem_lazy_bundles_20260918/)*
  *Lazy lesson bundles from the 2026-09-18 memory audit (item 5): next/dynamic for the 14 lesson phases and the four phase-10 games, lazy recharts on the student dashboard, MUI Rating subpath imports, lodash removal on student paths, and a recorded bundle baseline and after measurement.*
  Archived 2026-12-14: lazy lesson phases and games, lazy dashboard chart, MUI Rating and lodash hygiene; lesson route gzip 615,730 to 320,293 (-295,437), dashboard and reports 446,409 to 335,805 (-110,604), no route larger; Review A ended fail on test-tooling findings (tech debt); phase and final acceptance passed. Archive commit: `dae1aa5d0`.

- [x] **Track: CI red on master (light card)** *(ci_red_master_20261213)* — *created 2026-12-13; archived 2026-12-13; done* *Link: [./archive/ci_red_master_20261213/](./archive/ci_red_master_20261213/)*
  *F1 stale test double of the state machine card fixed (begin added); F2 ratchet test pins narrowed; F3 timeout of the signup scan raised; 26 earlier red runs since 01761d91e explained (all failed at CI selector tests); CI green at 3250a801f (run 49130807088).*

- [x] **Track: GCR containers-only cleanup (light card)** *(gcr_containers_cleanup_20261130)* — *created 2026-11-30; archived 2026-12-13; done* *Link: [./archive/gcr_containers_cleanup_20261130/](./archive/gcr_containers_cleanup_20261130/)*
  *card done 2026-12-13; containers/images/ cleared: 3,338 objects, 344.9 GB, soft delete 7 days; the other prefixes (55.88 GB public content) untouched; billed bytes fall after about 2026-12-20; one open security point for the PM (a key value in a deleted config blob; rotation)*

- [x] **Track: Primary print kit look sync, round 3 (light card)** *(primary_print_kit_look_sync_r3_20261213)* — *created 2026-12-13; archived 2026-12-13; done* *Link: [./archive/primary_print_kit_look_sync_r3_20261213/](./archive/primary_print_kit_look_sync_r3_20261213/)*
  *card done 2026-12-13; ports three Workbooks commits (508a40e1 rules B-4 and N11, f2018d52 total 0 for a lesson with no questions, f32514b1 score box for few items); kit pin f32514b1b99f189c485403440a0f8e8c6d7c3d6e; port SHA 4e2d3403b19c9439111134ee650d72b447f59bd1; classic output unchanged (210 of 210 documents byte-identical); rule A-1 not ported; final acceptance PASS at a5fe5a7d0; the kit is not live until the PM promotes the candidates; no customer-facing change*

- [x] **Track: Explicit state machines** *(explicit_state_machines_20261129)* — *created 2026-11-29; archived 2026-12-13; done* *Link: [./archive/explicit_state_machines_20261129/](./archive/explicit_state_machines_20261129/)*
  *card done 2026-12-13; the audit found 30 implicit state machines in 37 findings from two independent audits (report measure/reports/state-machines-20261213.md); the top 3 were fixed with Red/Green (assignment completion, accounting intake document status, monthly close sign and lock); 27 machines and 6 findings stay open in the tech-debt row; three Review A rounds; final acceptance PASS at a5fe5a7d0; no customer-facing change*

- [x] **Track: Architecture V2 pin refresh (light card)** *(architecture_pin_refresh_20261213)* — *created 2026-12-13; archived 2026-12-13; done* *Link: [./archive/architecture_pin_refresh_20261213/](./archive/architecture_pin_refresh_20261213/)*
  *card done 2026-12-13; V2 analyzer pin refreshed after the Vitest 5.1.2 merge; doctor exit 0; mechanical; no customer-facing change*

- [x] **Track: Vitest 5.1 upgrade (light card)** *(vitest_5_1_upgrade_20261129)* — *created 2026-11-29; archived 2026-12-13; done* *Link: [./archive/vitest_5_1_upgrade_20261129/](./archive/vitest_5_1_upgrade_20261129/)*
  *card done 2026-12-13; vitest 4.1.8 to 5.1.2 in 44 workspaces (merge 92d4aae97 on master); gate: the full suite of 44 workspaces equals the baseline by failing test name (one Vitest 5 reporter fix in packages/types, one jest-dom type import fix in codecamp-advantage); www deployed a new revision 00286-gd7 with unchanged codes and no new errors; six gated candidates built with no traffic and not promoted; AGENTS.md: Red/Green inner loops use vitest --changed, gates run the full suite; no customer-facing change*

- [x] **Track: Primary print kit look sync (light card)** *(primary_print_kit_look_sync_20261127)* — *created 2026-11-27; archived 2026-12-13; done* *Link: [./archive/primary_print_kit_look_sync_20261127/](./archive/primary_print_kit_look_sync_20261127/)*
  *card done 2026-12-13 (funded by the PM 2026-12-13 08:10); the Primary print kit carries the Workbooks chibi look: pin d9a83b24 (was c58fa54), chibi CSS with the badge fit (160dc453), the table of contents rules (d9a83b24), the keep container (714893dc) and 15 partials, look chosen from the series name, guard checks for partials and chibi CSS, 13 font files added; port commit 4b9a71739, pushed in 0700e1596 2026-12-13; Quest 6.2 lesson 5 equals the Workbooks print (HTML and PDF text), classic books equal at the pin for 70 of 70 print files; preface-loader not ported (CSS only); nonblocking findings in tech debt; the push built four no-traffic candidates, none promoted; no customer-facing change*

- [x] **Track: Next.js 16.5 upgrade (light card)** *(nextjs_16_5_20261203)* — *created 2026-12-03; archived 2026-12-13; done* *Link: [./archive/nextjs_16_5_20261203/](./archive/nextjs_16_5_20261203/)*
  *card done 2026-12-13; next 16.4.6 to 16.5.1 in 12 apps and packages/api on branch deps/nextjs-16-5 (merge 01761d91e on master); gates passed (13 apps types, lint, build; tests pass except one known www test); Review A passed; cold build of apps/reading-advantage: wall 69.72 s to 27.35 s, peak 6416 to 5308 MiB, CPU 174.5 to 148.9 s; www live 2026-12-12; the PM promoted marketing, accounting, storytime-app, accounts and primary-advantage-app on 2026-12-13 (rollback tags kept); codecamp-advantage skipped (pre-existing 500, own card); no migration, no customer-facing change*

- [x] **Track: Managed Service article link** *(www_managed_service_link_20261212)* — *created 2026-12-12; archived 2026-12-12; done* *Link: [./archive/www_managed_service_link_20261212/](./archive/www_managed_service_link_20261212/)*
  *card done 2026-12-12; the Managed Service article link now points to /services/managed-service in the English and Thai EP article product values and bold paths and in the Thai segments file (five path words in three files), so the call to action opens the Managed Service page with the label Managed Service; tests in the blog posts folder; finding G-3 (F-03) of the www UX review closed; nonblocking findings in tech debt, including the 404 tag chips (needs its own card); the Thai promo video is unchanged and still shows the old path text; no migration, no new string, no deploy*

- [x] **Track: Science demo intent** *(www_science_demo_intent_20261212)* — *created 2026-12-12; archived 2026-12-12; done* *Link: [./archive/www_science_demo_intent_20261212/](./archive/www_science_demo_intent_20261212/)*
  *card done 2026-12-12; both Science page links (the hero and the closing link) now open /contact?request=demo&program=science, so the contact page shows the purpose, program and next-step lines and the email drafts carry the localized demo label as subject; the subject does not name Science Advantage (by design; a fix needs a separate card that changes the contact page); finding C-1 of the home demo handoff review closed for the demo half; tests in the Science page folder; nonblocking findings in tech debt; no migration, no new string, no deploy*

- [x] **Track: Home demo handoff** *(www_home_demo_handoff_20261212)* — *created 2026-12-12; archived 2026-12-12; done* *Link: [./archive/www_home_demo_handoff_20261212/](./archive/www_home_demo_handoff_20261212/)*
  *card done 2026-12-12; both home demo links now open /contact?request=demo; the contact page reads request and program (only the exact strings demo and science), shows the purpose, program and next-step lines, and builds one email link with the localized demo label as subject; no raw query value is rendered; finding F-02 (G-2) of the www UI/UX review closed; tests for the home page and the contact page; nonblocking findings in tech debt; no migration, no new string, no deploy*

- [x] **Track: Science demo action route** *(www_science_demo_link_20261212)* — *created 2026-12-12; archived 2026-12-12; done* *Link: [./archive/www_science_demo_link_20261212/](./archive/www_science_demo_link_20261212/)*
  *card done 2026-12-12; the Science page Request Demo links now open /contact?program=science, the inactive email form is replaced by one link, the closing link uses a solid style (contrast 8.02:1); finding F-01 (G-1) of the www UI/UX review closed; tests in the Science page folder; nonblocking findings in tech debt; no migration, no locale string, no deploy*

- [x] **Track: www UI/UX review by GPT Astra (light card)** *(www_ux_review_20261212)* — *created 2026-12-12; archived 2026-12-12; done* *Link: [./archive/www_ux_review_20261212/](./archive/www_ux_review_20261212/)*
  *card done 2026-12-12; Astra review of the www site, 18 findings (3 high, 11 medium, 4 low), findings.md at commit 606ceda49; code cards opened for the three high-impact groups.*

- [x] **Track: Primary levels 5-9 production import (light card)** *(primary_levels_prod_import_20261210)* — *created 2026-12-10; archived 2026-12-12; done* *Link: [./archive/primary_levels_prod_import_20261210/](./archive/primary_levels_prod_import_20261210/)*
  *card done 2026-12-12; levels 5 to 9 of the Primary lessons imported and linked in production primary_v2 (level 5 50 of 50, level 6 100 of 100, level 7 100 of 100, level 8 150 of 150, level 9 150 of 150; the three link sets and the book lesson rows); parser fixes PR #27 and PR #29; last evidence commit a3aca1cb4; no migration*

- [x] **Track: Metric definitions and collector** *(metric_definitions_20261211)* — *created 2026-12-11; archived 2026-12-11; done* *Link: [./archive/metric_definitions_20261211/](./archive/metric_definitions_20261211/)* — Archived 2026-12-11; PR #30 merged `deff7d9e6`; final acceptance at `3596559`.
  *card done 2026-12-11; collector read side and evidence checker delivered; Phase 3 equality on Primary EQUAL for 2026-09-14; nonblocking findings in tech debt; no migration, no write, no sign-in change*

- [x] **Track: Typing Duel port (light card)** *(typing_duel_port_20261209)* — *created 2026-12-09; archived 2026-12-10; done* *Link: [./archive/typing_duel_port_20261209/](./archive/typing_duel_port_20261209/)* — Archived 2026-12-10; PR #26 merged `40f2131`.
  *Description: Port the game typing-duel from ../advantage-forge with scripts/port-game.mjs in packages/game-cartridges-3d, and add typing-duel to the ALL list of qc/run.mjs; one pull request; no deploy.*

- [x] **Track: Directory contract and gates** *(directory_contract_20261207)* — *created 2026-12-04; archived 2026-12-11; done* *Link: [./archive/directory_contract_20261207/](./archive/directory_contract_20261207/)* — Merged: PR #28, merge commit `f4115ca`.
  *Description: Track 1 of the one sign-in and dashboards plan: spec, directory schema and Zod contracts (no migration), subject map, connection count (RESULT FAIL, no spend, live limit 50 verified), DNS record list, two-school fixture, Red drafts parked as .draft files for track 2. Spec review failed three rounds; the remaining findings are accepted as risks (accepted-risks.md, confirmed by the PM 2026-12-10 23:35). Merged: PR #28, merge commit f4115ca. Archived 2026-12-11.*

- [x] **Track: Measure housekeeping (light card)** *(measure_housekeeping_20261209)* — *created 2026-12-09; archived 2026-12-09; done* *Link: [./archive/measure_housekeeping_20261209/](./archive/measure_housekeeping_20261209/)*
  *Description: Measure housekeeping: 24 December 2026 rows of measure/tech-debt.md moved verbatim to measure/archive/tech-debt-archive-2026-12.md; tech-debt.md is back under its 50-line cap; phase-10-closeout.test.ts passes.*


- [x] **Track: Primary level 5-9 intake (light card)** *(primary_level_intake_20261209)* — *created 2026-12-09, archived 2026-12-09; done* *Link: [./archive/primary_level_intake_20261209/](./archive/primary_level_intake_20261209/)*
  *Description: Primary importer links db.new packages to existing articles without article or question writes (action linked-new); a marker protects injected articles, and tag backfill resolves db.new IDs with membership checks. All 11 level 5-9 BOOKS keys exist. PR #25 merged as c9abcf7dd; merge built no-traffic revision primary-advantage-app-00165-jaw. Review A rounds 2 and 3 were not family-independent by PM deviation.*

- [x] **Track: master CI green (light card)** *(master_ci_green_20261207)* — *created 2026-12-07, archived 2026-12-09; done* *Link: [./archive/master_ci_green_20261207/](./archive/master_ci_green_20261207/)*
  *Description: Master CI is green after test fixes, local-only dev-file tests, explicit timeouts, Test step concurrency 3, the help events route and v2 baseline reduction, and the PM-approved sales curriculum pin. Run 48196941951 (merge c9abcf7dd) succeeded, including Check primary-advantage. PRs 17 to 25.*


- [x] **Track: Article generation (light card)** *(article_generation_20261208)* — *created 2026-12-08, archived 2026-12-09; done* *Link: [./archive/article_generation_20261208/](./archive/article_generation_20261208/)*
  *Description: Article generation fixed in production: the level gate compares the raw readability level (sublevel signs no longer reject), the runtime image installs ffmpeg; PR 20 merge 600be49d2; release 6 live on reading-advantage-web-00824-jux with an end-to-end article proven (image PNG 1024x1024, audio MPEG); gate tolerance stays at one level (PM decision).*

- [x] **Track: Vertex images (light card)** *(vertex_images_20261208)* — *created 2026-12-08, archived 2026-12-08; done* *Link: [./archive/vertex_images_20261208/](./archive/vertex_images_20261208/)*
  *Description: Image generation moved from retired imagen-4.0-generate-001 to gemini-3.1-flash-image in the global location. PR #16 merge a9467e81a. Release 5 live on reading-advantage-web-00822-zec (real PNG 1024 x 1024 proven on the tag URL). Evidence: measure/tracks/reading_phase_1_20261127/release-5-commands.md Run record.*

- [x] **Track: Vertex models (light card)** *(vertex_models_20261208)* — *created 2026-12-08, archived 2026-12-08; done* *Link: [./archive/vertex_models_20261208/](./archive/vertex_models_20261208/)*
  *Description: Vertex text models moved to gemini-3.5-flash and gemini-3.5-flash-lite in the global location. PR #15 merge 84532adfa. Release 4 live on reading-advantage-web-00820-fen. The image repair is card vertex_images_20261208. Evidence: measure/tracks/reading_phase_1_20261127/release-4-commands.md Run record.*

- [x] **Track: Credential rotation after an owner left** *(credential_rotation_20261206)* — *created 2026-12-06, archived 2026-12-08; done* *Link: [./archive/credential_rotation_20261206/](./archive/credential_rotation_20261206/)*
  *Description: Keyless Vertex and ADC-only storage. Release 4 live on reading-advantage-web-00820-fen. Ten old keys disabled on 2026-12-08. Key 845259644e93 was disabled 2026-12-15 17:31Z, not deleted. The card cloudsql_proxy_key_20261208 is archived. Evidence: measure/tracks/reading_phase_1_20261127/release-4-commands.md Run record.*

- [x] **Track: TypeScript 7 Native Compiler Migration** *(typescript7_native_migration_20260710)* — *created 2026-07-10, archived 2026-12-08; shipped, acceptance lineage exception* *Link: [./archive/typescript7_native_migration_20260710/](./archive/typescript7_native_migration_20260710/)*
  *Shipped to master by PR #11 and PR #12; closed with a recorded acceptance lineage exception (owner PM, 2026-12-08), not a passing final acceptance*
  *Final acceptance: `fail` at `01e97e7` on F1 (the Phase 5-9 acceptance heads sit on branch `ts7/phase5-20261202`, not in master ancestry) and F2 (Phases 1-3 have no passing phase-acceptance result). The PM accepted both as one exception on 2026-12-08 (Option 2); no consolidated re-acceptance ran. Record: plan section "Phase 10: Closeout exception".*
  *Evidence: merge commits `d54faad08` (PR #11) and `778c1d5eb` (PR #12); www revision `00279-hx4` at 100 percent; Reading release 2 revision `reading-advantage-web-00817-zup`; `measure/runs/typescript7_native_migration_20260710/final-acceptance-01e97e7.json`. Phase 4 (Cloudflare) stays `[b]` `deferred:daniel`.*

- [x] **Track: Reading Standard Base (Phase 1 of the Reading app upgrade)** — *created 2026-11-26, archived 2026-12-06; done* *Link: [./archive/reading_standard_base_20261126/](./archive/reading_standard_base_20261126/)*
  *Phase 1 of the approved Reading app upgrade: a working review build, safe server-owned XP, green gates, a surface list, and the recorded phase decisions.*
  *Delivered: review build config and image, QA closeouts, server-owned XP via proxy.ts, surface list (332 rows, 0 defects), and the D1 to D16 decisions. Final acceptance round 2 passed at `47634d10d`; all 73 completed tasks carry commit evidence; one Thai message task stays `deferred:thai` (P4-FU1).*
  *Accepted gate notes: the db suite exits 1 on the same 40 phase-base tests (31 env-gated company-identity, 9 drizzle045 governance); `measure/doctor.sh` exits 1 on the repo-wide analyzer snapshot hash, identical at the phase base and origin/master `d01ba7227`; no hash refresh under repo policy.*
  *Production: since 2026-12-05 23:28 ICT `https://app.reading-advantage.com` runs this build (revision `reading-advantage-web-00815-hiy`, APP_SHA `494c8b636`) on `reading_advantage_v2`. The legacy database stays untouched as the archive. Cutover commit `93a188ede`.*
  *Evidence: `measure/runs/reading_standard_base_20261126/final-acceptance-47634d1.json`; closeout record in the same folder.*

- [x] **Track: CodeCamp public origin fix (light card)** — *created 2026-11-30, archived 2026-12-02; done* *Link: [./archive/codecamp_public_origin_fix_20261130/](./archive/codecamp_public_origin_fix_20261130/)*
  *CodeCamp promoted to Next.js 16.4.6; the 500 was run.app-host-only by design.*
  *Evidence: promoted `codecamp-advantage-00029-jir` to 100%; rollback target `codecamp-advantage-min0c`; root cause in `apps/codecamp-advantage/lib/public-url.ts:79-103,146` (fail-closed on unapproved hosts). Tech-debt row added for the 500-vs-4xx choice.*

- [x] **Track: Next.js security upgrade** *(nextjs_security_upgrade_20261127)* — *created 2026-11-27, archived 2026-12-02; done* *Link: [./archive/nextjs_security_upgrade_20261127/](./archive/nextjs_security_upgrade_20261127/)*
  *Next.js 16.4.6 shipped: www, marketing, accounting, storytime, accounts, primary promoted; codecamp moved to codecamp_public_origin_fix_20261130; reading, sales, workbooks code-only until their own rollouts.*
  *Final acceptance: not run as a separate role; PM decision 2026-12-02 closes the card on the Phase 1 acceptance gate and the recorded Phase 2 production evidence.*
  *Evidence: Phase 1 acceptance gate `pass` at `2dbb1840580ca06e367ed53c25808e5bcbab34fb` (`measure/runs/nextjs_security_upgrade_20261127/phase-acceptance-2dbb184.json`, committed in `f4032708e`); merge to master `9e863f4f7`; ensure-traffic fix `82618e6bc`.*

- [x] **Track: GCP cost settings (light card)** — *created 2026-11-29, archived 2026-11-30* *Link: [./archive/gcp_cost_settings_20261129/](./archive/gcp_cost_settings_20261129/)*
  Closed at `be7a116b2`; final tables commit `6d84a0c30`. Realized saving about USD 142.24 (THB 4,830) per month. 1,807 stale revisions deleted; four `_cloudbuild` buckets emptied with a 30-day lifecycle; ten Artifact Registry cleanup policies applied. www retry failed its p95 gate and stayed on `www-reading-advantage-00274-pp5`. Decision D (PM 2026-11-30): no whole-bucket deletion; the legacy GCR bucket holds about 55.7 GB of publicly served live content. Containers-only cleanup moves to the queued card `gcr_containers_cleanup_20261130`; no wait.

- [x] **Track: Storytime L2 unit 2 app packages (light card)** — *created 2026-11-29, archived 2026-11-29* *Link: [./archive/storytime_l2u2_packages_20261129/](./archive/storytime_l2u2_packages_20261129/)*
  Received weeks 9 to 16 at Workbooks commit 46ccf50c, updated the 8 pinned tests to the new receipt, and moved Storytime App traffic to revision `storytime-app-00048-xel`. Content commit `42b7711942b83a01efe2900caba398b32d888397`.
- [x] **Track: Remove the void Storytime code from Primary** — *created 2026-11-07, archived 2026-11-27*
  *Link: [./archive/primary_storytime_removal_20261107/](./archive/primary_storytime_removal_20261107/)*
  *Description: Remove the void Storytime code from apps/primary-advantage (code part of task 7.1 of storytime_app_rebuild_20261025), so that Storytime lives only in apps/storytime. The route leaves production at the next Primary deploy by the team.*
  *Status: done; Phase 1 accepted at e62a8eba7. Phase 2 closed on the serving revision 00141 and route 404. Phase 3 accepted on the recorded phase results (ccb3ba4e7), 2026-11-27.*
  *Note: Daniel 2026-11-07: "Are we back to the Storytime app inside Primary for a third time after I have originated that?" 25 files deleted, 9 edited in apps/primary-advantage. The bucket prefix gs://primary-app-storage/storytime/ stays untouched. No push and no deploy.*

- [x] **Track: Primary Authorization Hardening** — *archived 2026-11-27* *Link: [./archive/primary_authorization_hardening_20260912/](./archive/primary_authorization_hardening_20260912/)*
  Close the write-path holes: privilege escalation on `PATCH /api/users/[id]`, five unauthenticated API routes (including unbounded AI spend and path-join `unlink`), ten unguarded server actions including `deleteAllArticles`, client-authoritative XP, and cross-tenant student reads. Blocks tracks 2-6.
  *Status: done; all tasks closed (PM 2026-11-27).*
  *Note: PM accepted the recorded phase results 2026-11-27 (25c925ed8); no Primary code changed.*

- [x] **Track: Primary Broken UX Fixes** — *archived 2026-11-27* *Link: [./archive/primary_broken_ux_fixes_20260912/](./archive/primary_broken_ux_fixes_20260912/)*
  Fix Chinese message scopes, the blank `/admin` landing page, dead admin and footer links, `captoliza` typos in live files, the stray `act` import, and two `console` module imports. One-line and small fixes only.
  *Status: done; all tasks closed (PM 2026-11-27).*
  *Note: PM accepted the recorded phase results 2026-11-27 (25c925ed8); no Primary code changed.*

- [x] **Track: Primary Audio and Highlighting Correctness** — *archived 2026-11-27* *Link: [./archive/primary_audio_highlight_correctness_20260912/](./archive/primary_audio_highlight_correctness_20260912/)*
  No shared audio hook exists here. Extract one `useAudioSegment` hook, cancel the highlight `setTimeout` chain, fix `AudioButton` `load()` and zero end time, align lesson audio field names, and stop leaked clips.
  *Status: done; all tasks closed (PM 2026-11-27).*
  *Note: PM accepted the recorded phase results 2026-11-27 (25c925ed8); no Primary code changed.*

- [x] **Track: Primary Loading and State Correctness** — *archived 2026-11-27* *Link: [./archive/primary_loading_state_correctness_20260912/](./archive/primary_loading_state_correctness_20260912/)*
  Fix stuck skeletons, the games-page hydration mismatch, unbounded article scroll, the admin search storm, components declared inside a render body, and hardcoded Thai lookups.
  *Status: done; all tasks closed (PM 2026-11-27).*
  *Note: PM accepted the recorded phase results 2026-11-27 (25c925ed8); no Primary code changed.*

- [x] **Track: Primary Component Deduplication** — *archived 2026-11-27* *Link: [./archive/primary_component_deduplication_20260912/](./archive/primary_component_deduplication_20260912/)*
  Delete nine dead files first (including `class-roster.tsx` and `reports.tsx`), then merge nine fork pairs (6,082 identical lines). About 13,900 lines are removable.
  *Status: done; all tasks closed (PM 2026-11-27).*
  *Note: PM accepted the recorded phase results 2026-11-27 (25c925ed8); no Primary code changed.*

- [x] **Track: Primary Structural Alignment (optional)** — *archived 2026-11-27* *Link: [./archive/primary_structural_alignment_20260912/](./archive/primary_structural_alignment_20260912/)*
  Long tail: migrate 33 API routes onto `createTenantDB` and `assertCan`, add `error.tsx` per route group, and close remaining i18n and a11y gaps. Optional. Run after track 5.
  *Status: done; all tasks closed (PM 2026-11-27).*
  *Note: PM accepted the recorded phase results 2026-11-27 (25c925ed8); no Primary code changed.*

- [x] **Track: codecamp-advantage — Cloud Run Cold-Start Fix** — *archived 2026-11-27*
  *Link: [./archive/codecamp_infra_cold_start_20260608/](./archive/codecamp_infra_cold_start_20260608/)*
  *Description: Fix Cloud Run cold-start time exceeding the 5-second P0 budget. Likely fixes: container min-instances configuration, image-size reduction, or startup hook optimization.*
  Fix Cloud Run cold-start time exceeding the 5-second P0 budget.
  *Status: parked 2026-10-26 (Daniel, check E3): no interns right now; the CodeCamp work is deferred*
  *Status: done; all tasks closed (PM 2026-11-27).*

- [x] **Track: codecamp-advantage — Warm Dashboard Performance** — *archived 2026-11-27*
  *Link: [./archive/codecamp_perf_warm_dashboard_20260608/](./archive/codecamp_perf_warm_dashboard_20260608/)*
  *Description: Bring the warm-dashboard page load under the 1000ms P1 budget. The Phase 6 prod-smoke suite measured 1363ms (36% over budget) on a warm request to /en/. Likely fixes: server-side render caching of the dashboard shell, prefetch of getUserDashboard on the auth wall, or Cloud Run concurrency tuning.*
  Bring the warm-dashboard page load under the 1000ms P1 budget.
  *Status: parked 2026-10-26 (Daniel, check E3): no interns right now; the CodeCamp work is deferred*
  *Status: done; all tasks closed (PM 2026-11-27).*

- [x] **Track: www daily blog posts of PR** — *created 2026-11-15, archived 2026-11-26*
  *Link: [./archive/www_daily_blog_posts_20261115/](./archive/www_daily_blog_posts_20261115/)*
  *The daily blog posts of PR on the www blog, one task per post, written from docs/blog-post-format.md.*
  *Status: active, light lane; post 2026-11-15 (`a-five-year-old-reads-by-herself`) live; one task per post; the track stays open for later daily posts | Owner: Monorepo orchestrator | PM task A-61 follow-up*
  *Note: PR's daily posts in en and th, written from `apps/www-reading-advantage/docs/blog-post-format.md` (track `www_blog_rich_format_20261115`, archived 2026-11-18). www-only push is standing-approved (Daniel 2026-11-15).*
  *Note: Closed by PM 2026-11-26: all tasks closed*

- [x] **Track: Security upgrade — Next.js, React, sharp and the critical and high npm fixes** — *created 2026-10-26, archived 2026-11-26*
  *Link: [./archive/security_upgrade_20261026/](./archive/security_upgrade_20261026/)*
  *Upgrade next to 16.4.1, react and react-dom to 19.2.9, sharp to 0.35.5 or later, and every other critical or high npm fix that is a patch or a minor bump. Add a version-guard test that reads pnpm-lock.yaml. Verify each deployed app. Write the redeploy list. Merge to the local master. Push and deploy stay with Daniel's team.*
  *Status: active, opened 2026-10-26; audit done; Phase 1 (version guard and upgrade) next | Owner: Monorepo orchestrator | PM assignment A-21 | Due 2026-10-27 | Priority: TOP*
  *Note: Daniel 2026-10-26: "Somebad CVEs came out on NePM this week. We need an audit and update with redeploy ASAP." `pnpm audit --json` reports 8 critical and 93 high advisories over 32 packages. Targets: next 16.4.1, react and react-dom 19.2.9, sharp 0.35.5 or later, plus every patch and minor fix. The audit file is [audit-2026-10-26.md](./tracks/security_upgrade_20261026/audit-2026-10-26.md). The supply chain check found no hit. Push and deploy stay with Daniel's team.*
  *Note: Closed by PM 2026-11-26: all tasks closed*

- [x] **Track: Real Advantage logos on the www site** — *created 2026-10-08, archived 2026-11-26*
  *Link: [./archive/www_real_logos_20261008/](./archive/www_real_logos_20261008/)*
  *Replace the placeholder product wordmarks on the www site with the approved Advantage logo files from advantage-pr.*
  *Status: queued; starts after the Primary cutover blockers | Priority: MEDIUM | Requested by PR (logos approved by Daniel 2026-10-08)*
  *Note: Thai lockups approved 2026-10-08 (advantage-pr e222d0e); the Primary app logo waits until after the freeze.*
  *Note: Closed by PM 2026-11-26: all tasks closed*

- [x] **Track: Storytime app rebuild (an app in the monorepo)** — *created 2026-10-25, archived 2026-11-26*
  *Link: [./archive/storytime_app_rebuild_20261025/](./archive/storytime_app_rebuild_20261025/)*
  *Rebuild Storytime Advantage as its own app (apps/storytime) inside reading-advantage-monorepo, with its own Cloud Run service and container (S30) and native package sharing with primary-advantage: a teacher app and an at-home app. Milestone 1 is one week end to end: the teacher app, the at-home app, one read-along, one decodable, and one song at Daniel's quality bar.*
  *Status: active, opened 2026-10-25; Phase 1 (app scaffold and service config) next | Owner: Monorepo orchestrator | Milestone 1: one week end to end (teacher app, at-home app, one read-along, one decodable, one song) at Daniel's quality bar | Release goal: internal release 1 on 2026-12-01 (S17 scope open until after milestone 1)*
  *Note: Daniel 2026-10-25: "Storytime is an APP in the MONOREPO." `apps/storytime` with its own Cloud Run service and container (`storytime-app`, S30), sharing packages with primary-advantage. Printed QR paths `/th/st/<level>/<week>` must answer before about 2026-11-22. S1–S28 survival report: [docs/s1-s28-survival.md](./tracks/storytime_app_rebuild_20261025/docs/s1-s28-survival.md).*
  *Note: Closed by PM 2026-11-26: done by the Storytime launch; live since 2026-11-26 on storytime-app-00045-jeg*

- [x] **Track: Storytime at-home release (weeks 1 to 7 in the app)** — *created 2026-11-06, archived 2026-11-26*
  *Link: [./archive/storytime_at_home_release_20261106/](./archive/storytime_at_home_release_20261106/)*
  *Bring Storytime weeks 1 to 7 into the app for the at-home release of 2026-11-20: receive the Workbooks week packages of commit 82f88853 (w01 r2 in its own commit, w02 to w07 as draft), receive the approved A-42 pin after Daniel's content check of 2026-11-16, and deploy on Daniel's word.*
  *Status: active, opened 2026-11-06; Phase 1 received locally at f2989514d, not deployed | Owner: Monorepo orchestrator | Parent: storytime_app_rebuild_20261025 | Phase 1 local commits by 2026-11-14, date needed 2026-11-16; Phase 3 deploy target 2026-11-20 (`deferred:daniel`); Phase 4 Entry redesign (A-71) planned 2026-11-20, preview by 2026-11-22 12:00 ICT*
  *Note: PM decision 2026-11-05 moved tasks 3.10 and 3.11 of the parent here. PM hand-off 2026-11-06: 7 week packages from Workbooks commit 82f88853. Dependency: Red and Green of Phase 1 start after the parent Phase 3 heading carries its checkpoint. No push and no deploy without Daniel's word.*
  *Note: Closed by PM 2026-11-26: done by the Storytime launch; live since 2026-11-26 on storytime-app-00045-jeg*

- [x] **Track: Sales Advantage 2027 training — roleplay scoring repair and curriculum rebuild** — *created 2026-10-15, archived 2026-11-26*
  *Link: [./archive/sales_training_2027_20261015/](./archive/sales_training_2027_20261015/)*
  *Sales Advantage 2027 training: repair roleplay scoring (Thai and English) and rebuild the curriculum for the 2027 products and sales strategies, agreed with the PR session.*
  *Status: S1 (scoring bug fix) code done, deploy after the Primary cutover, merged into master 2026-10-23 (branch sales/training-2027 removed); S2–S11 start after the PR source-set commit and the end of the feature freeze; tutor access needs the CONTRACTOR role (Monorepo, after the cutover) | Priority: HIGH | Requested by the owner; scope agreed with PR*
  *Note: roleplay scoring fails in production for every recording (Responses format rejects audio); models: qwen/qwen3.8-omni-flash, backup google/gemini-2.5-flash-lite.*
  *Status: kept and re-dated 2026-10-26 (Daniel, check E5): the work starts after PR's sales training source set passes Daniel's gates; no date until that approval page.*
  *Note: Closed by PM 2026-11-26: shelved: no work since October or earlier, not on the retired queue (./archive/QUEUE-2026-11-27.md); becomes a new item in ./tracks.md if needed*

- [x] **Track: Company Finance Operations Foundation** — *created 2026-08-10, archived 2026-11-26*
  *Link: [./archive/company_finance_operations_20260810/](./archive/company_finance_operations_20260810/)*
  *Create the policy-neutral foundation for the distinct apps/accounting Finance Operations product without claiming ownership of statutory books or tax filings.*
  *Status: parked 2026-10-26 (Daniel, check E1): no work since July to September; the back office is outside the Tutor focus*
  *Note: Closed by PM 2026-11-26: shelved: no work since October or earlier, not on the retired queue (./archive/QUEUE-2026-11-27.md); becomes a new item in ./tracks.md if needed*

- [x] **Track: Small-Company Admin Privilege Simplification** — *created 2026-07-22, archived 2026-11-26*
  *Link: [./archive/small_company_admin_privileges_20260722/](./archive/small_company_admin_privileges_20260722/)*
  *Simplify internal authorization for a small company by making COMPANY_ADMIN the owner/operator role with automatic administrator access to internal applications.*
  *Status: parked 2026-10-26 (Daniel, check E1): no work since July to September; the back office is outside the Tutor focus*
  *Note: Closed by PM 2026-11-26: shelved: no work since October or earlier, not on the retired queue (./archive/QUEUE-2026-11-27.md); becomes a new item in ./tracks.md if needed*

- [x] **Track: Business Operations Graph Baseline Remediation** — *created 2026-07-30, archived 2026-11-26*
  *Link: [./archive/business_operations_graph_baseline_remediation_20260730/](./archive/business_operations_graph_baseline_remediation_20260730/)*
  *Remediate the failed business-operations graph baseline by binding an exact dirty-tree source snapshot, closing or compensating for repo-graph audit and tsconfig coverage gaps, and requiring independent acceptance before successor work begins.*
  *Status: parked 2026-10-26 (Daniel, check E1): no work since July to September; the back office is outside the Tutor focus*
  *Note: Closed by PM 2026-11-26: shelved: no work since October or earlier, not on the retired queue (./archive/QUEUE-2026-11-27.md); becomes a new item in ./tracks.md if needed*

- [x] **Track: Customer, Licensing, and Minimal CRM Control Plane** — *created 2026-07-22, archived 2026-11-26*
  *Link: [./archive/customer_licensing_crm_20260722/](./archive/customer_licensing_crm_20260722/)*
  *Build a minimal company-operations CRM and licensing control plane for leads, customers, demos, school trials, subscriptions, provisioning, and future sales attribution.*
  *Note: Closed by PM 2026-11-26: shelved: no work since October or earlier, not on the retired queue (./archive/QUEUE-2026-11-27.md); becomes a new item in ./tracks.md if needed*

- [x] **Track: www CRM Lead Intake** — *created 2026-07-22, archived 2026-11-26*
  *Link: [./archive/www_crm_lead_intake_20260722/](./archive/www_crm_lead_intake_20260722/)*
  *Route www-reading-advantage Contact Us and approved commercial CTA submissions into the minimal CRM with validation, attribution, anti-spam controls, notifications, and reliable UX.*
  *Note: Closed by PM 2026-11-26: shelved: no work since October or earlier, not on the retired queue (./archive/QUEUE-2026-11-27.md); becomes a new item in ./tracks.md if needed*

- [x] **Track: Reading License Control-Plane Migration** — *created 2026-07-22, archived 2026-11-26*
  *Link: [./archive/reading_license_control_plane_migration_20260722/](./archive/reading_license_control_plane_migration_20260722/)*
  *Make Reading Advantage the first company-operations licensing consumer by importing expired history and centrally provisioning demos, school trials, and new or renewed subscriptions into Reading's local license model.*
  *Note: Closed by PM 2026-11-26: shelved: no work since October or earlier, not on the retired queue (./archive/QUEUE-2026-11-27.md); becomes a new item in ./tracks.md if needed*

- [x] **Track: Sales Advantage Go-Live** — *created 2026-07-01, archived 2026-11-26*
  *Link: [./archive/sales_advantage_golive_20260701/](./archive/sales_advantage_golive_20260701/)*
  *Close authenticated production QA for the deployed Sales Advantage course. The deterministic curriculum, Cloud SQL database, and Cloud Run service are deployed. Accounts owns employee provisioning. Authenticated SALES_REP end-to-end QA remains open. The successor track sales_mastery_consumer_20260810 owns shared Mastery KST/SRS. This track does not claim shared-Mastery completion.*
  *Status: kept and re-dated 2026-10-26 (Daniel, check E5): the work starts after PR's sales training source set passes Daniel's gates; no date until that approval page.*
  *Note: Closed by PM 2026-11-26: shelved: no work since October or earlier, not on the retired queue (./archive/QUEUE-2026-11-27.md); becomes a new item in ./tracks.md if needed*

- [x] **Track: Sales and Marketing SSO Parity and Demo Accounts** — *created 2026-08-29, archived 2026-11-26*
  *Link: [./archive/sales_marketing_sso_parity_20260829/](./archive/sales_marketing_sso_parity_20260829/)*
  *Port the Codecamp SSO redirect repair to Sales and Marketing, add the role-denial message, and provision demo-only acceptance accounts with generated credentials.*
  *Status: parked 2026-10-26 (Daniel, check E11b): the marketing service stays up and the code stays; no work*
  *Note: Closed by PM 2026-11-26: shelved: no work since October or earlier, not on the retired queue (./archive/QUEUE-2026-11-27.md); becomes a new item in ./tracks.md if needed*

- [x] **Track: Accounting Dedicated Database Launch** — *created 2026-08-30, archived 2026-11-26*
  *Link: [./archive/accounting_dedicated_db_launch_20260830/](./archive/accounting_dedicated_db_launch_20260830/)*
  *Launch apps/accounting on its own dedicated database (separate accounting database on the shared Cloud SQL instance, company-identity layout): dedicated drizzle journal, runtime client, least-privilege roles and grants, SSO origin/redirect parity with Sales, candidate no-traffic Cloud Build pipeline with manual promotion gate, secrets, and DNS for accounting.reading-advantage.com.*
  *Status: parked 2026-10-26 (Daniel, check E1): no work since July to September; the back office is outside the Tutor focus*
  *Note: Closed by PM 2026-11-26: shelved: no work since October or earlier, not on the retired queue (./archive/QUEUE-2026-11-27.md); becomes a new item in ./tracks.md if needed*

- [x] **Track: TypeScript 6 Major Migration** — *created 2026-06-13, archived 2026-11-26*
  *Link: [./archive/typescript6_major_migration/](./archive/typescript6_major_migration/)*
  *Major migration to TypeScript 6. Covers new type-checking strictness, decorator metadata, isolated declarations, and tsconfig changes. Affects all apps and packages in the monorepo.*
  *Note: Closed by PM 2026-11-26: shelved: no work since October or earlier, not on the retired queue (./archive/QUEUE-2026-11-27.md); becomes a new item in ./tracks.md if needed*

- [x] **Track: Zod 4 Major Migration** — *created 2026-06-13, archived 2026-11-26*
  *Link: [./archive/zod4_major_migration/](./archive/zod4_major_migration/)*
  *Major migration from Zod 3 to Zod 4. Coordinated with zod_boundary_hardening_20260603 which owns env/schema validation hardening. This track handles the version bump, API changes (z.string() refinements, .parse vs .safeParse, z.object .strict default), and schema rewrites.*
  *Note: Closed by PM 2026-11-26: shelved: no work since October or earlier, not on the retired queue (./archive/QUEUE-2026-11-27.md); becomes a new item in ./tracks.md if needed*

- [x] **Track: Zustand 5 Major Migration** — *created 2026-06-13, archived 2026-11-26*
  *Link: [./archive/zustand5_major_migration/](./archive/zustand5_major_migration/)*
  *Major migration to Zustand 5. Covers new store creation API, middleware changes, and TypeScript type inference updates. Affects reading-advantage (currently v4) and aligns with advantage-games (already v5).*
  *Note: Closed by PM 2026-11-26: shelved: no work since October or earlier, not on the retired queue (./archive/QUEUE-2026-11-27.md); becomes a new item in ./tracks.md if needed*

- [x] **Track: Primary Legacy Data Migration** — *created 2026-10-04, archived 2026-11-26*
  *Link: [./archive/primary_legacy_data_migration_20261004/](./archive/primary_legacy_data_migration_20261004/)*
  *Move the legacy Primary data into the shared schema for the cutover: ID map, ETL, Tutor compatibility views, old article links, and teacher credentials with a forced password change.*
  *Note: Closed by PM 2026-11-26: shelved: no work since October or earlier, not on the retired queue (./archive/QUEUE-2026-11-27.md); becomes a new item in ./tracks.md if needed*


- [x] **Track: www test audit pilot** — *created 2026-11-22, archived 2026-11-25*
  *Link: [./archive/www_test_audit_pilot_20261122/](./archive/www_test_audit_pilot_20261122/)*
  *Pilot audit of the www-reading-advantage Vitest suite that deletes or rewrites tests in classes D1-D5 and R1-R3 to cut case count by 20 percent or more with no loss of fault detection.*
  *Status: done; final acceptance PASS at 2bfbd373fef2fc500798efe721975fa0a345e73f with blocking_findings empty and audited_head_sha equal to pre-closeout HEAD; Phase 1 to Phase 4 passing acceptances in measure/runs/www_test_audit_pilot_20261122/ | Owner: Monorepo orchestrator | PM assignment A-66*
  *Final values: 1494 cases in 98 files; cut 1681 cases, or 52.9 % of the 3175 baseline; line coverage 86.52 % to 92.08 %; the whole cut comes from the PM-approved blog merge. D5 was reverted by PM decision 2026-11-25, option C, because it lost price, baht and commission pins. No push; no production file changed.*
  *Note: Phase 4 result phase-acceptance-d2c8e63.json is superseded by phase-acceptance-p4-2bfbd37.json. Open items stay open by PM decision: bash measure/doctor.sh exits 1 on the stale architecture pin (PM acknowledged 2026-11-24); F52 to F55; N13 and N14; ADV-26 to ADV-32, ADV-P1-9 and N8 in measure/tech-debt.md; the 16.2 % second-check exception; and the F11 and F18 exceptions.*

- [x] **Track: Storytime speed hill climb: the sign-in LCP art** — *created 2026-11-23, archived 2026-11-24*
  *Link: [./archive/storytime_speed_hill_climb_20261123/](./archive/storytime_speed_hill_climb_20261123/)*
  *Load the Storytime sign-in LCP art eagerly with a priority hint, responsive srcset and sizes, and four small WebP candidates. The local Lighthouse mobile median LCP on /th/sign-in measures 2815.47 ms against the 2500 ms done-when (baseline about 4000 ms); the PM accepted this gap on 2026-11-24 as the first step. Follow-up B covers render-blocking CSS and unused JavaScript in a later track with trigger 2026-12-01. The art change joins the 30 November 2026 launch-day deploy batch and needs Daniel's deploy word; this track holds no deploy task and no traffic task.*
  *Status: done; final acceptance PASS at b1a954eda (final-acceptance-track-b1a954eda, role gate PASS); phase acceptance at dcc136c1f | Chore, light lane, PM decision 2026-11-23 (Daniel "Sounds good"), P1, 30 Nov launch critical path | Owner: Monorepo orchestrator | No deploy task and no traffic task*
  *Note: The accepted LCP gap is a median 2815.47 ms against the 2500 ms done-when (baseline about 4000 ms); the PM accepted it on 2026-11-24 as the first step. Follow-up B (render-blocking CSS and unused JavaScript) is a later track with trigger 2026-12-01. The art change joins the 30 November 2026 launch-day deploy batch and needs Daniel's deploy word; open question Q1 (the batch list) stays with the PM. This closeout does not push, merge, or deploy.*

- [x] **Track: www features and pricing rewrite (A-70, row FP1)** — *created 2026-11-20, archived 2026-11-21*
  *Link: [./archive/www_features_pricing_20261120/](./archive/www_features_pricing_20261120/)*
  *Full rewrite of the www /features and /pricing pages in en and th, and the new numbers with English section copy in zh. The copy follows PR's spec www-features-pricing-spec.md v1.2, row FP1 of the www change list, plus the two v1.3 content updates of 2026-11-21.*
  *Status: done; final acceptance PASS at 3e80d3679bcbc519d2a96e624d04f880e6d94efd (blocking_findings empty); Phase 4 acceptance at 4f3ad5936; 29 tasks done | Feature, PM assignment A-70 (P2) | Owner: Monorepo orchestrator | 10 A-70 Red files 182 tests, full www suite 91 files / 3117 tests, check-types exit 0, ESLint 0 errors, build attempt 2 exit 0, affected-apps www only | UX r8 features and r6 pricing pass, PM look check pass, Daniel approved all Thai 2026-11-21 07:23 per the PM | Daniel said "Deploy" 2026-11-21 17:25 ICT, scope www only, relayed by the PM*
  *Note: The adversarial test at 4f3ad5936 (adversarial-c2cb6a120.json) passes and closes Review A RA5; 182 A-70 tests are green at HEAD. The doctor.sh architecture-manifest step fails on pre-existing external drift (precedent www_products_photos F10); this track changes no path under packages/. Final acceptance F7 notes that the PR copy spec v1.3 still reserves TH-FP-R2-01 to TH-FP-R2-07 for Daniel's next Thai sitting; the PM confirmed the approval record before the deploy word. The merge, push, CD run and live page check follow in the merge step; this closeout does not push, merge or deploy.*

- [x] **Track: Architecture CI input pin** — *created 2026-11-10, archived 2026-11-19*
  *Link: [./archive/architecture_ci_input_pin_20261110/](./archive/architecture_ci_input_pin_20261110/)*
  *Run the architecture boundary check in CI without the analyzer input snapshot pin comparison, keep the pin and its refresh as a local command, and prove that a new analyzed file that the manifest does not list fails through the report hash binding, with or without a boundary finding.*
  *Status: done; 9 tasks; phase acceptance and final acceptance pass at 743e7ddc3 | Chore, amends the archived backend_architecture_enforcement_20260713 | Owner: Monorepo orchestrator | Phase 1 heading carries [checkpoint: 743e7ddc3]; both policy-v2 checks exit 0 with files=7013, findings=800, parseErrors=0 and debt 0/0/0 | No push and no deploy*
  *Note: CI runs `pnpm architecture:check --skip-input-snapshot-pin --policy v2`; the pin and the refresh stay local. Review A, review B, review C, and adversarial testing pass at 3585c49aa with 73 adversarial cases. The deferred B-F2 follow-up stays open in tech-debt.md: the v2 schema cannot bind a review record for the committed 255/15/162 staged delta, so later v2 reconcile writes stay refused, fail-closed.*

- [x] **Track: www blog rich post format** — *created 2026-11-15, archived 2026-11-18*
  *Link: [./archive/www_blog_rich_format_20261115/](./archive/www_blog_rich_format_20261115/)*
  *Add inline images, YouTube embeds, short videos, galleries, pull quotes, callouts, and a draft flag to the www blog post format.*
  *Status: done; 6 tasks; pushed `6e5f78fc4` and the www deploy run 43657768544 succeeded. The gate record at head `ad8f8408d`: the blog tests exit 0 (33 tests), the older blog tests exit 0 (1542 tests), the www type check exits 0, and the production build exits 0. The draft URL gives 404 in en and th | Feature, light lane, PM task A-61 (Daniel 2026-11-15) | www-only push*
  *Note: Lint exits 1 with 146 errors, all in the tracked `public/experience/assets/` bundles and all present before this track. CI run 43657768588 failed on the same causes.*

- [x] **Track: Primary class code: six hours** — *created 2026-11-12, archived 2026-11-18*
  *Link: [./archive/primary_class_code_six_hours_20261112/](./archive/primary_class_code_six_hours_20261112/)*
  *Extend Primary class sign-in codes to six hours, restore automatic push deployment and latest-revision traffic, and deploy to production.*
  *Status: done; 8 tasks; the Class sign-in screen showed Open until 19:30 Bangkok on 2026-11-12; deploy `4455d10f3` (Cloud Build 3576b6bd-907b-4298-be16-40d0274ff71b, revision 00147-qaj); automatic Primary deployment restored at `2b8c25d9` (Cloud Build bf383284-a9cb-4ef0-8717-c02794cf40da, revision 00140-fhl at 100% latest traffic) | Fix, owner-authorized production release | 102 student-login domain tests and 38 Primary handler and class-control tests passed; separate review found no Critical, High, or Medium issue*
  *Note: CI was red on the unchanged `@reading-advantage/backend` Company Identity route-binding test and on the architecture analyzer snapshot mismatch. Both causes existed before this track. No class mutation was performed; existing expiry rows keep their stored times.*

- [x] **Track: Primary Objective Tags (T1 of the Primary Mastery Graph Program)** — *created 2026-10-06, archived 2026-11-18*
  *Link: [./archive/primary_objective_tags_20261006/](./archive/primary_objective_tags_20261006/)*
  *Link articles, questions, and glossary words to GSE objectives and vocabulary nodes: the objective key in code, three additive `primary_` tables (migration `0070`), importer writes, a backfill from the Workbooks `tags.json`, a coverage report, and read functions for the evidence pipeline (T2).*
  *Status: done; 50 tasks; merged into `primary-parity-integration` (`bcc0ddbdc`, `5227d53b5`); the backfill ran on three rehearsals; the owner manual verification passed for every phase on 2026-10-26 21:15 (checks T1-P1 to T1-P4); evidence in `mastery-hand-checks-20261026.submissions.log` | Feature, program T1, program decisions approved 2026-10-06 | The registry line said the per-phase owner verification was open; this line corrects that record*
  *Note: The follow-ups stay open in `tech-debt.md` (2026-10-06 row): the pre-existing `packages/db` test failures, the crude glossary stem, and the rerun of `pnpm backfill-primary-tags` after each ETL and Workbooks re-export.*

- [x] **Track: Doctor gate repair** — *created 2026-11-12, archived 2026-11-13*
  *Link: [./archive/doctor_gate_repair_20261112/](./archive/doctor_gate_repair_20261112/)*
  *Repair the doctor gate on master: the marker vocabulary guard accepts the canonical pending marker, and the doctor gate records the architecture verdict without gating on stale manifest hashes.*
  *Status: implemented (doctor gate green at 4d0b4e6b3; due 2026-11-14); archived 2026-11-13, final acceptance at a8a336ea8 | Chore, findings F411 and F421 of the PM decisions of 2026-11-12 | Owner chain: Daniel (owner; deploy gate) → Monorepo orchestrator (track owner) → PM orchestrator (decisions of 2026-11-12) | F411: the marker guard accepts the canonical pending marker `- [ ] ` and fails only a marker outside {` `, `~`, `x`, `b`} | F421: the doctor gate runs the architecture check in CI mode, records the verdict, and names the owner track architecture_ci_input_pin_20261110 | The pin refresh and the debt baseline stay with architecture_ci_input_pin_20261110 (tasks 1.4 and 1.4d) | The doctor gate exits 0 on master at 4d0b4e6b3 (the saved run doctor-run-4d0b4e6b3.log)*
  *Note: The final acceptance passed at a8a336ea8. The closeout items N41 and N42 of the PM decision 6 of 2026-11-12 changed the plan and the test strategy. N43 and N44 stay recorded residuals. No push and no deploy from this track.*

- [x] **Track: Storytime look and council fixes** — *created 2026-11-07, archived 2026-11-13*
  *Link: [./archive/storytime_look_20261107/](./archive/storytime_look_20261107/)*
  *Fix eleven UI council findings on the Storytime week pages (Phase 1), then port the look of the option that Daniel picks from the look study (Phase 2), so that Storytime has a look in the vein of Primary Advantage. Phase 3 imports the Storytime app packages r3 (weeks 1 to 7) with the word clips and the song lead-in.*
  *Status: done, opened 2026-11-07, archived 2026-11-13; phase checkpoints dcad011f6 (Phase 1), f1bcd1b7f (Phase 2), cc48d29ee (Phase 2b), and 48a851a98 (Phase 3), and the final acceptance r3 at b7180a7f4 passed | Owner: Monorepo orchestrator | Related: storytime_at_home_release_20261106 | 35 tasks done; tasks 2.5, 2b.5, and 3.4 stay deferred (`deferred:daniel`)*
  *Note: Daniel 2026-11-07 07:43 ICT: "We had agreed that we would have a theme or look developed in the same vein as our primary advantage program which uses our assets to create a unique and engaging experience for the students". Moved here from Phase 2c and 2d of the at-home plan. PM: M-3 stands, finding 10 dropped, label "Read the words".*
  *Note 2026-11-10: Phase 2b adds Daniel's brand chrome rules: no game bar, the Storytime Advantage logo, amber and brown chrome, and a large centered banner title.*
  *Note 2026-11-13: The final acceptance r3 passed (audited head b7180a7f4). F865 and F863 closed under the PM rulings of 2026-11-13; F866 (the independence deviation) stays a nonblocking record. Three Daniel gates stay open after the archive: the look check of the tagged build (2.5), the look check of the r2 captures (2b.5), and the upload of the r3 clips to the media bucket (3.4). No deploy from this track.*

- [x] **Track: Class sign-in session lifetime** — *created 2026-11-11, archived 2026-11-12*
  *Link: [./archive/primary_class_session_lifetime_20261111/](./archive/primary_class_session_lifetime_20261111/)*
  *Let the teacher choose the class sign-in session lifetime when class sign-in starts: 3 hours (default), until 17:00 today (Asia/Bangkok), or 7 days, enforced by the server and recorded in the audit line.*
  *Status: done, opened 2026-11-11, archived 2026-11-12; the Phase 1 checkpoint is 1826b382e and the final acceptance at b8bd9abcf passed on 2026-11-12 | Owner: Monorepo orchestrator | Requested by the PM (A-53, school customer) | Priority: P1*
  *Note: The adversarial round added 150 cases at 2d05e9e9b and every case passes there, so the track holds no red test. Three gates stay open after the archive: the tower browser check before the Primary deploy (deferred:pm), the Thai check through the PM (deferred:pm), and the deploy (deferred:daniel). The doctor.sh follow-up track owns F421 and F411 with a done date of 11-14. The Thai labels wait for Daniel's Thai check through the PM (11-16 package). No deploy from this track.*

- [x] **Track: Per-app CI/CD (a change deploys only the affected app)** — *created 2026-11-07, archived 2026-11-09*
  *Link: [./archive/per_app_cicd_20261107/](./archive/per_app_cicd_20261107/)*
  *Make CI and CD affected-app aware: a change to an app or to the workspace packages and lockfile entries of that app deploys only that app, and ci.yml checks only the affected apps. Gated apps build a --no-traffic revision with a tag. Fix the storytime tag length defect. Record the storytime deploy runbook facts.*
  *Status: done, opened 2026-11-07, archived 2026-11-09; four phase checkpoints (db8b093bb, 68a86e173, 43162d278, ad2b43467) and the final acceptance at 4bca5a504 passed | Owner: Monorepo orchestrator | Date needed 2026-11-09; the first push, every traffic move, and the build-account work stay deferred (deferred:pm, deferred:daniel)*
  *Note: Daniel 2026-11-07 06:02 ICT: "We need to fix the ci/CD so that changes to an app or an app's packages deploys only that app." www keeps its direct deploy; gated apps build with --no-traffic and a tag. Includes the storytime tag-length fix and the storytime deploy runbook facts. No push and no deploy before the dry-run report. The dry-run report and the one-line first-push plan sit in the archived folder. The first push and every traffic move wait on Daniel.*

- [x] **Track: Measure APK Evidence Integrity Gates — COMPLETED** *Link: [./archive/measure_apk_evidence_integrity_gates_20260712/](./archive/measure_apk_evidence_integrity_gates_20260712/)*
  Build exact-source, independent-denominator, mandatory-subagent, stop-loss, counterexample, and completion gates before another APK audit begins. All 46 tasks complete; v8 accepted manifest at measure/evidence-integrity-accepted-gate.json; successor APK evidence tracks unblocked. Archived 2026-07-13.

- [x] **Track: Mastery Engine v3.2 Import and Shared Runtime** *Link: [./archive/mastery_engine_v32_import_20260710/](./archive/mastery_engine_v32_import_20260710/)*
  Completed 2026-07-10. Imported and migrated the four domain-neutral engine packages to `kst-srs.v3.2`, added tenant-safe portable persistence, and established strict runtime/release governance with a synthetic Codecamp consumer proof.

- [x] **Track: APK Incomplete Sentence Action W1** *Link: [./archive/apk_incomplete_sentence_action_20260710/](./archive/apk_incomplete_sentence_action_20260710/)*
  Archived 2026-07-10 after product-owner approval. Delivered Astral Mage target action and The Sorcerer's Ziggurat isometric traversal as Phaser 4 cartridges, dual-edition and Reading/Primary host proofs, real keyboard and mobile-touch QC, and playable Advantage Games QC deep links while preserving the stable sentence/result ABI. Authenticated production hosting remains successor-owned.

- [x] **Track: APK Advantage Games Arcade Host W2** *Link: [./archive/apk_advantage_games_arcade_host_w2_20260710/](./archive/apk_advantage_games_arcade_host_w2_20260710/)*
  Archived 2026-07-11 after product-owner authorization and browser acceptance. Delivered the dynamic first-party student session host, one generic route for all five APK cartridges, strict server-owned completion persistence with concurrent idempotency, responsive one-canvas lifecycle, and the continuous production arcade loop.

- [x] **Track: Phaser 4 Advantage Play Kit** *Link: [./archive/advantage_play_kit_20260710/](./archive/advantage_play_kit_20260710/)*
  Archived 2026-07-10 after product-owner QC approval. Delivered the frozen educational I/O ABI, Phaser 4 runtime, Primary Chibi and Secondary Epic edition seam, three representative cartridges, the Advantage Games QC testbed, and Reading/Primary package-consumption proofs. Product public IDs, all-game host registries, and exact legacy deletion evidence continue in `apk_catalog_cutover_w0_20260710`.

- [x] **Track: APK Catalog Cutover W0** *Link: [./archive/apk_catalog_cutover_w0_20260710/](./archive/apk_catalog_cutover_w0_20260710/)*
  Archived 2026-07-10 after product-owner approval. Published `dragon-flight`, `dungeon-liberator`, and `magic-defense`; proved all three in the QC host and typed Reading/Primary registries under both audience editions; preserved the sentence/vocabulary/result ABI; and recorded 55 exact legacy dispositions. This is package and host-consumption proof, not a claim that production student routes already mount the cartridges.

- [x] **Track: Shared Foundation Review** *Link: [./archive/shared_foundation_review_20260626/](./archive/shared_foundation_review_20260626/)*
  Archived 2026-06-27 after the superseding line-by-line review completed coverage of 516 shared-package files / 110277 lines with 85 evidence files and 34 LR findings.   This is review-completeness closeout only; the shared foundation is not claimed fixed or product-green, and source remediation remains for separate tracks.

- [x] **Track: Marketing App Review** *Link: [./archive/marketing_app_review_20260626/](./archive/marketing_app_review_20260626/)*
  Archived 2026-06-27 after line-by-line review completed coverage of 45 marketing-app files / 4966 lines with 7 evidence files and 44 LR findings (3 Critical, 6 High, 18 Medium, 17 Low). This is review-completeness closeout only; the marketing app is not claimed fixed or product-green, and all 44 findings plus 7 migration-track proposals await separate remediation tracks. The lint/type/test/build gate and graph-count task were deferred as review-execution (acceptable for a review-only track).

- [x] **Track: Primary Advantage Full Feature Review** *Link: [./archive/primary_advantage_full_review_20260626/](./archive/primary_advantage_full_review_20260626/)*
  Archived 2026-06-27 after line-by-line review completed coverage of 446 Primary-Advantage files / 118709 lines with 103 evidence files, 893 findings (66 Critical / 177 High / 302 Medium / 348 Low), and fork-divergence classification (414 fork regressions, 213 shared root causes, 115 adaptation risks, 80 intentional divergences, 71 migration blockers). This is review-completeness closeout only; the Primary Advantage app is not claimed fixed or product-green, and all 893 findings plus 13 migration-track proposals await separate remediation tracks. The Phase 5 build gate was deferred as review-execution (acceptable for a review-only track).

- [x] **Track: Company Website Review** *Link: [./archive/www_reading_advantage_review_20260626/](./archive/www_reading_advantage_review_20260626/)*
  Archived 2026-06-27 after line-by-line review completed coverage of 130 src files / 20033 ts/tsx lines with 10 batch evidence files and 44 LR findings (7 Critical, 12 High, 15 Medium, 10 Low) across 11 categories. This is review-completeness closeout only; the company website is not claimed fixed or product-green, and all 44 findings plus 18 migration-track proposals await separate remediation tracks. The lint/type/test/build/browser/performance/graph gates were deferred as review-execution (acceptable for a review-only track).

- [x] **Track: Cross-App Workflows Review** *Link: [./archive/cross_app_workflows_review_20260626/](./archive/cross_app_workflows_review_20260626/)*
  Archived 2026-06-29. Synthesizes risks across auth, tenancy, AI, storage, UI reuse, games imports, deployment, observability, and test strategy. Status: COMPLETE as review synthesis — artifacts in `measure/audit-reports/cross-app-workflows_20260626/`; product remediation remains for follow-up tracks. Track dir moved and `metadata.json` status flipped to archived by daily automation on 2026-06-29.

- [x] **Track: Monorepo Review Roadmap** *Link: [./archive/monorepo_review_roadmap_20260626/](./archive/monorepo_review_roadmap_20260626/)*
  Archived 2026-06-29. Final synthesis track that deduplicates accepted findings and produces the prioritized remediation/migration/test/product-risk roadmap. Status: COMPLETE as final review roadmap — artifacts in `measure/audit-reports/monorepo-review-roadmap_20260626/`; no remediation performed. Track dir moved and `metadata.json` status flipped to archived by daily automation on 2026-06-29.

- [x] **Track: Wave 0 — Shared Safety Foundations** *Link: [./archive/wave0_shared_safety_foundations_20260628/](./archive/wave0_shared_safety_foundations_20260628/)*
  Archived 2026-07-01 after final acceptance pass. Tenant registry/fail-closed TenantDB, shared auth/roles/rate limiter, contracts/types tests, API/domain boundary enforcement, and typed error mapping all verified. 33 plan tasks complete; 16 implementation commits including db test sync, audioStorageKey nullable fix, auth env guard, and postgres rate limiter. Evidence: MR-C01, MR-C02, MR-C04, MR-C05; CA-001..CA-004/CA-009; M-SF-1..M-SF-5.

- [x] **Track: Wave 1 — Stop Active High-Risk Product Failures** *Link: [./archive/wave1_high_risk_product_failures_20260628/](./archive/wave1_high_risk_product_failures_20260628/)*
  Archived 2026-07-02. High-risk slices fixed across Primary (completion/session/flashcard/dashboard), Reading (classroom auth/audit/XP idempotency/AI contracts), CodeCamp (TenantDB/webhook idempotency/ACK latency/streaming protocol), and Sales (IDOR/audio validation/consent/nullability contracts). Medium+ remainder explicitly owned by Waves 4 and 6 per medium-plus-coverage-matrix.md; aggregate type-check/tests red only from pre-existing non-Wave-1 failures.

- [x] **Track: Wave 2 — Restore Deployment/Test/Provider Confidence** *Link: [./archive/wave2_confidence_restoration_20260628/](./archive/wave2_confidence_restoration_20260628/)*
  Archived 2026-07-03. Migration/seed governance gates, provider-adapter enforcement (barrel quarantine + guards), false-green test-signal cleanup, and 5 reusable test harnesses delivered; broad console.error sweep + full AIClient adoption deferred to Wave 6, www i18n to Wave 5. Aggregate reds are pre-existing/owner-labeled, not Wave 2.

- [x] **Track: Wave 3 — Product-Facing Truth and Reusable Surfaces** *Link: [./archive/wave3_product_alignment_20260628/](./archive/wave3_product_alignment_20260628/)*
  Archived 2026-07-05 after final acceptance. Tier 1 public-claims floor resolved (phase-w3-claims 20/20), Marketing public routes secured (phase-w3 44/44), shared games completion/leaderboard contract + tenant-safe persistence delivered (domain games 524 + games-live 524 + tenant-coverage exit 0), haunted-library proven pilot-import-ready (import-harness 9/9). Tier 2 [NEEDS-PO] questions remain deferred:po. 24 remaining games + dragon-rider navigation-fix sample NOT-READY/AT-RISK pending successor-track per-game migration. Findings MR-H05/CA-013/D-07/D-09/D-11 remain open.

- [x] **Track: Scaffold monorepo and migrate first app**
  *Link: [./archive/monorepo-scaffold_20260429/](./archive/monorepo-scaffold_20260429/)*

### Closed by the decisions of 2026-10-26

Closed and archived on 2026-10-26 by PM assignment A-20, part 2, on Daniel's decisions of his tracks page.

**Check D1 — the 53 finished tracks.**

- [x] **Track: Architectural Priorities** *Link: [./archive/architecture_priorities_20260908/](./archive/architecture_priorities_20260908/)*
  Reduce repeated verification, narrow Domain imports, and consolidate shared authentication behavior.
  Closed and archived 2026-10-26 (Daniel, check D1). Every plan task was done before the decision.

- [x] **Track: Reward emblems become avatar pieces (M1 to M4)** — *created 2026-10-06*
  *Link: [./archive/primary_reward_pieces_20261006/](./archive/primary_reward_pieces_20261006/)*
  *Status: M1 to M4 done 2026-10-06 on pack 1.1.0 (Forge track avatar_reward_pieces_20261006); browser check of a granted staff open | Priority: HIGH | Owner approved plan A 2026-10-06*
  *Note: the three reward cosmetics become mainhand avatar pieces granted into the inventory (source `reward`); the shop leaves reward items out.*
  Closed and archived 2026-10-26 (Daniel, check D1). Every plan task was done before the decision.

- [x] **Track: Sales Advantage Broken UX Fixes** *Link: [./archive/sales_broken_ux_fixes_20260919/](./archive/sales_broken_ux_fixes_20260919/)*
  Repair the broken user-experience items from the Sales Advantage UX audit. **Implemented 2026-09-20 (9/9 tasks, 267 tests green); owner manual verification PASSED 2026-09-22.**
  Closed and archived 2026-10-26 (Daniel, check D1). Every plan task was done before the decision.

- [x] **Track: Sales Advantage Session Contract Correctness** *Link: [./archive/sales_session_contract_correctness_20260919/](./archive/sales_session_contract_correctness_20260919/)*
  Separate anonymous sessions from forbidden Sales identities in the session contract. **Implemented 2026-09-20 (4/4 tasks, 272 tests green on branch, merged to master); owner manual verification PASSED 2026-09-22.**
  Closed and archived 2026-10-26 (Daniel, check D1). Every plan task was done before the decision.

- [x] **Track: Sales Advantage Recording and Loading Correctness** *Link: [./archive/sales_recording_loading_correctness_20260919/](./archive/sales_recording_loading_correctness_20260919/)*
  Repair recording cleanup, upload errors, loading states, and request cancellation. **Implemented 2026-09-20 (10/10 tasks, 42 scoped tests green, tsc and eslint clean); owner manual verification PASSED 2026-09-22.**
  Closed and archived 2026-10-26 (Daniel, check D1). Every plan task was done before the decision.

- [x] **Track: Sales Advantage Duplication Removal** *Link: [./archive/sales_duplication_removal_20260919/](./archive/sales_duplication_removal_20260919/)*
  Remove duplicated helpers, tests, dependencies, messages, and unused theme code. **Implemented 2026-09-20 (6/6 tasks, 49 scoped tests green, tsc and eslint clean); lockfile regenerated 2026-09-24 via container workaround (`d6c56ad9f`, validated with `pnpm install --frozen-lockfile --lockfile-only`); owner manual verification PASSED 2026-09-22.**
  Closed and archived 2026-10-26 (Daniel, check D1). Every plan task was done before the decision.

- [x] **Track: Accounts Broken UX Fixes** *Link: [./archive/accounts_broken_ux_fixes_20260919/](./archive/accounts_broken_ux_fixes_20260919/)*
  Repair unsafe redirects, dead sign-out behavior, stale errors, focus, and logout failures. **Implemented 2026-09-20 (8/8 tasks, 93 tests green); owner manual verification PASSED 2026-09-22.**
  Closed and archived 2026-10-26 (Daniel, check D1). Every plan task was done before the decision.

- [x] **Track: Accounts Console Write Correctness** *Link: [./archive/accounts_console_write_correctness_20260919/](./archive/accounts_console_write_correctness_20260919/)*
  Make console writes idempotent, pending-aware, refresh-safe, and resistant to lost role updates. **Implemented 2026-09-20 (5/5 tasks); owner manual verification PASSED 2026-09-22.**
  Closed and archived 2026-10-26 (Daniel, check D1). Every plan task was done before the decision.

- [x] **Track: Accounts Loading State Correctness** *Link: [./archive/accounts_loading_state_correctness_20260919/](./archive/accounts_loading_state_correctness_20260919/)*
  Distinguish directory loading, empty, failed, malformed-input, and readiness states. **Implemented 2026-09-20 (5/5 tasks, 34 scoped tests green, tsc and eslint clean); owner manual verification PASSED 2026-09-22.**
  Closed and archived 2026-10-26 (Daniel, check D1). Every plan task was done before the decision.

- [x] **Track: Accounts Duplication Removal** *Link: [./archive/accounts_duplication_removal_20260919/](./archive/accounts_duplication_removal_20260919/)*
  Share safe-path, JSON-body, and route-handler boundary helpers without hiding capabilities. **Implemented 2026-09-20 (4/4 tasks, 65 scoped tests green, tsc clean in both apps); cross-app helper imports from `apps/accounts` into `apps/accounting` were introduced per plan; owner manual verification PASSED 2026-09-22.**
  Closed and archived 2026-10-26 (Daniel, check D1). Every plan task was done before the decision.

- [x] **Track: Accounts Structural Alignment** *Link: [./archive/accounts_structural_alignment_20260919/](./archive/accounts_structural_alignment_20260919/)*
  Align package exports, server-owned catalogues, confirmation controls, visual contrast, and authorization coverage. **Implemented 2026-09-20 (6/6 tasks, 56 scoped tests green, admin routes at 100% coverage, tsc and eslint clean); owner manual verification PASSED 2026-09-22.**
  Closed and archived 2026-10-26 (Daniel, check D1). Every plan task was done before the decision.

- [x] **Track: Accounting Broken UX Fixes** *Link: [./archive/accounting_broken_ux_fixes_20260919/](./archive/accounting_broken_ux_fixes_20260919/)*
  Repair local sign-in, derived-rate, refresh, idempotency, redirect, and login-rendering defects. **Implemented 2026-09-20 (9/9 tasks, 245 tests green, one pre-existing auth-import timeout); owner manual verification PASSED 2026-09-22.**
  Closed and archived 2026-10-26 (Daniel, check D1). Every plan task was done before the decision.

- [x] **Track: Accounting Money Correctness** *Link: [./archive/accounting_money_correctness_20260919/](./archive/accounting_money_correctness_20260919/)*
  Correct currency exponents, date zones, minor-unit display, and major-unit previews. **Implemented 2026-09-20 (6/6 tasks); owner manual verification PASSED 2026-09-22.**
  Closed and archived 2026-10-26 (Daniel, check D1). Every plan task was done before the decision.

- [x] **Track: Accounting Loading State Correctness** *Link: [./archive/accounting_loading_state_correctness_20260919/](./archive/accounting_loading_state_correctness_20260919/)*
  Add error recovery, server-side pending filtering, and export date controls. **Implemented 2026-09-20 (3/3 tasks, 18 scoped tests green); owner manual verification PASSED 2026-09-22.**
  Closed and archived 2026-10-26 (Daniel, check D1). Every plan task was done before the decision.

- [x] **Track: Accounting Duplication Removal** *Link: [./archive/accounting_duplication_removal_20260919/](./archive/accounting_duplication_removal_20260919/)*
  Consolidate repeated route helpers and library test locations. **Implemented 2026-09-20 (2/2 tasks, 78 scoped tests green, tsc and eslint clean); owner manual verification PASSED 2026-09-22.**
  Closed and archived 2026-10-26 (Daniel, check D1). Every plan task was done before the decision.

- [x] **Track: Accounting Structural Alignment** *Link: [./archive/accounting_structural_alignment_20260919/](./archive/accounting_structural_alignment_20260919/)*
  Align origin checks, security headers, history views, and settled-currency validation. **Implemented 2026-09-20 (4/4 tasks, 92 app + 52 backend scoped tests green, tsc clean); `currencySchema` narrowed to THB/USD/JPY in `packages/backend` — confirm the allowlist; owner manual verification PASSED 2026-09-22.**
  Closed and archived 2026-10-26 (Daniel, check D1). Every plan task was done before the decision.

- [x] **Track: Marketing Broken UX Fixes** *Link: [./archive/marketing_broken_ux_fixes_20260919/](./archive/marketing_broken_ux_fixes_20260919/)*
  Repair scene limits, masked settings, pending controls, labels, stale artifacts, and dead login code. **Implemented 2026-09-20 (10/10 tasks, 520 tests green); owner manual verification PASSED 2026-09-22.**
  Closed and archived 2026-10-26 (Daniel, check D1). Every plan task was done before the decision.

- [x] **Track: Marketing Runtime Header Correctness** *Link: [./archive/marketing_runtime_header_correctness_20260919/](./archive/marketing_runtime_header_correctness_20260919/)*
  Align runtime parameters, security headers, cache headers, aliases, role checks, and route gating. **Implemented 2026-09-20 (5/5 tasks, 535 tests green, tsc and eslint clean); owner manual verification PASSED 2026-09-22.**
  Closed and archived 2026-10-26 (Daniel, check D1). Every plan task was done before the decision.

- [x] **Track: Marketing Loading State Correctness** *Link: [./archive/marketing_loading_state_correctness_20260919/](./archive/marketing_loading_state_correctness_20260919/)*
  Repair loading, error, cancellation, stable-key, editing, logging, and unsaved-state behavior. **Implemented 2026-09-20 (10/10 tasks, 34 scoped tests green, tsc clean); owner manual verification PASSED 2026-09-22.**
  Closed and archived 2026-10-26 (Daniel, check D1). Every plan task was done before the decision.

- [x] **Track: Marketing Duplication Removal** *Link: [./archive/marketing_duplication_removal_20260919/](./archive/marketing_duplication_removal_20260919/)*
  Remove duplicated authentication, application, campaign, AI, health, status, and navigation code. **Implemented 2026-09-20 (10/10 tasks, 151 scoped tests green, tsc and eslint clean); owner manual verification PASSED 2026-09-22.**
  Closed and archived 2026-10-26 (Daniel, check D1). Every plan task was done before the decision.

- [x] **Track: Marketing Structural Alignment** *Link: [./archive/marketing_structural_alignment_20260919/](./archive/marketing_structural_alignment_20260919/)*
  Align shared helpers, page boundaries, forms, metadata, application maps, and settings contracts. **Implemented 2026-09-20 (6/6 tasks, 80 scoped tests green, tsc and eslint clean); settings POST contract narrowed to four writable keys (legacy keys now 400); CI must build `packages/auth` before marketing tests; owner manual verification PASSED 2026-09-22.**
  Closed and archived 2026-10-26 (Daniel, check D1). Every plan task was done before the decision.

- [x] **Track: Codecamp Duplicate Exercise/Quiz Lesson Hotfix** *Link: [./archive/codecamp_duplicate_lesson_hotfix_20260810/](./archive/codecamp_duplicate_lesson_hotfix_20260810/)*
  Repair the production seed corruption that made required standalone exercises
  and quizzes appear as duplicate lessons in 14 modules. Preserve every learner
  progress identity, restore distinct exercise/quiz semantics, prevent recurrence,
  and verify the deployed production data without granting unearned completion.
  Closed and archived 2026-10-26 (Daniel, check D1). Every plan task was done before the decision.

- [x] **Track: APK Common Look and Enforcement — COMPLETED** *Link: [./archive/apk_common_look_enforcement_20260822/](./archive/apk_common_look_enforcement_20260822/)*
  Bind standard-pack art to gameplay actors across all 18 wallpaper titles, make
  `mountCartridge` enforce the cartridge manifest, repair the tutorial runtime so
  demonstrations advance and show motion, and remove the unenforced version
  numbers. Recorded retroactively at owner direction. Completed 2026-08-22.
  Closed and archived 2026-10-26 (Daniel, check D1). Every plan task was done before the decision.

- [x] **Track: Accounting Product Simplification** *Link: [./archive/accounting_product_simplification_20260822/](./archive/accounting_product_simplification_20260822/)*
  Fix the two live finance-operations defects, cut the module to its
  consumed symbols, collapse the accounting database, and add audit-backed
  approval. Ledger/VAT/WHT cut pending the accountant tool decision. **Completed 2026-08-22**
  Closed and archived 2026-10-26 (Daniel, check D1). Every plan task was done before the decision.

- [x] **Track: Accounting Minimum Product** *Link: [./archive/accounting_minimum_product_20260822/](./archive/accounting_minimum_product_20260822/)*
  Owner review & approve/reject UI, derived-rate display, and CSV export
  of approved submissions for the external accountant. **Completed 2026-08-22**
  Closed and archived 2026-10-26 (Daniel, check D1). Every plan task was done before the decision.

- [x] **Track: Backend Architecture Enforcement** *Link: [./archive/backend_architecture_enforcement_20260713/](./archive/backend_architecture_enforcement_20260713/)*
  Add AST database/provider boundary rules, counterexample fixtures, reviewed
  ratcheting baselines, and shared CI/doctor enforcement. **Program Gate 1.**
  Closed 2026-10-26 (Daniel, check D1). The track was already archived on 2026-07-18; the stale link left in measure/tracks/ was removed on 2026-10-26.

- [x] **Track: APK Product Simplification** *Link: [./archive/apk_product_simplification_20260820/](./archive/apk_product_simplification_20260820/)*
  Collapse remaining APK process tracks into catalog completion, live standard-pack art, and real Reading/Primary student game routes.
  Closed and archived 2026-10-26 (Daniel, check D1). Every plan task was done before the decision.

- [x] **Track: APK Catalog UX Remediation** *Link: [./archive/apk_catalog_ux_remediation_20260820/](./archive/apk_catalog_ux_remediation_20260820/)*
  Catalog UX waves W1–W4, music, leftover Konva page deletion, and old-URL redirects to `/student/games/apk/{id}` are complete.
  Closed and archived 2026-10-26 (Daniel, check D1). Every plan task was done before the decision.

- [x] **Track: APK Standard-Pack Suitability and Canonical Ingestion** *Link: [./archive/apk_standard_pack_suitability_ingestion_20260728/](./archive/apk_standard_pack_suitability_ingestion_20260728/)*
  Evidence-only contract and Existing Core dossiers are complete. Live catalog
  player and enemy roles reuse pack `2026.07.23` through `createCatalogStandardEdition`.
  Real legacy-asset ingestion remains unauthorized.
  Closed and archived 2026-10-26 (Daniel, check D1). Every plan task was done before the decision.

- [x] **Track: APK Existing Core Cartridge Revalidation and Cutover** *Link: [./archive/apk_existing_core_cutover_20260727/](./archive/apk_existing_core_cutover_20260727/)*
    Five core titles play as APK cartridges on Advantage Games, Reading, and Primary. Leftover Konva pages redirect to `/student/games/apk/{id}`. Task 6 keeps the 32 inventory PNG paths. Hidden host-proof pages stay frozen.
  Closed and archived 2026-10-26 (Daniel, check D1). Every plan task was done before the decision.

  - [x] **Track: APK Legacy Traversal Rebuild and Cutover** *Link: [./archive/apk_legacy_traversal_cutover_20260727/](./archive/apk_legacy_traversal_cutover_20260727/)*
    Five traversal titles play as APK cartridges on Advantage Games, Reading, and Primary. Leftover Konva pages redirect to `/student/games/apk/{id}`. Hidden host-proof pages stay frozen.
  Closed and archived 2026-10-26 (Daniel, check D1). Every plan task was done before the decision.

- [x] **Track: SSO Dev Cookie Prefix Hotfix** *Link: [./archive/sso_dev_cookie_prefix_hotfix_20260922/](./archive/sso_dev_cookie_prefix_hotfix_20260922/)*
  Real browsers reject the `__Host-` OIDC cookies without `Secure`, so local plain-HTTP SSO sign-in cannot complete for accounting, sales, marketing, or codecamp. Found by owner manual verification S2.1 on 2026-09-22; blocks local sessions S2–S4.
  Closed and archived 2026-10-26 (Daniel, check D1). Every plan task was done before the decision.

- [x] **Track: Reading Article List UUID Cast Hotfix** *Link: [./archive/reading_article_list_uuid_cast_hotfix_20260923/](./archive/reading_article_list_uuid_cast_hotfix_20260923/)*
  The read-page article list joined `userActivity.targetId` (text) to `articles.id` (uuid) without a cast, so the list was empty for signed-in students. Found by owner manual verification S5.1 on 2026-09-23; fixed with an `::text` cast and live-verified.
  Closed and archived 2026-10-26 (Daniel, check D1). Every plan task was done before the decision.

- [x] **Track: Matching Word Payload Shape Hotfix** *Link: [./archive/matching_word_shape_hotfix_20260923/](./archive/matching_word_shape_hotfix_20260923/)*
  The vocabulary Matching tab rendered empty cards for legacy `{ word, translation }` word payloads; the fetcher read only the canonical shape. Same bug class as reading_qa_vocab_flashcards_20260918. Found by owner manual verification S5.3 on 2026-09-23; fixed with shape normalization and live-verified.
  Closed and archived 2026-10-26 (Daniel, check D1). Every plan task was done before the decision.

- [x] **Track: Chatbot Question Store Hotfix** *Link: [./archive/chatbot_question_store_hotfix_20260923/](./archive/chatbot_question_store_hotfix_20260923/)*
  The floating chatbot could not send on article read pages: a poisoned question store made `mcQuestion.results.map` throw, then `blacklistedQuestions` serialized undefined entries as null and failed the API schema. Found by owner manual verification S5.5 on 2026-09-23; fixed with defensive chaining and payload filtering, live-verified.
  Closed and archived 2026-10-26 (Daniel, check D1). Every plan task was done before the decision.

- [x] **Track: Goals and Signin i18n Hotfix** *Link: [./archive/goals_signin_i18n_hotfix_20260923/](./archive/goals_signin_i18n_hotfix_20260923/)*
  The student goals page and signin labels kept hardcoded English after the structural track's FR-6. Added the `pages.student.goalsPage` scope and signin label keys in all five locales. Found by owner manual verification S5.19 on 2026-09-23; live-verified in Thai.
  Closed and archived 2026-10-26 (Daniel, check D1). Every plan task was done before the decision.

- [x] **Track: Primary Dockerfile Modernization Hotfix** *Link: [./archive/primary_dockerfile_modernization_hotfix_20260925/](./archive/primary_dockerfile_modernization_hotfix_20260925/)*
  The primary production deploy used a pre-monorepo Dockerfile (npm, prisma, app-dir context) that could not build the current app. Rewrote it to the pnpm/standalone pattern and fixed the cloudbuild deploy step; deployed 2026-09-25.
  Closed and archived 2026-10-26 (Daniel, check D1). Every plan task was done before the decision.

- [x] **Track: Game Cartridges Build Hotfix** *Link: [./archive/game_cartridges_build_hotfix_20260925/](./archive/game_cartridges_build_hotfix_20260925/)*
  `tsc -p tsconfig.build.json` for `@reading-advantage/game-cartridges` failed with 25 errors on master (Object.freeze contextual-typing loss, one outcome widening), blocking the primary deploy. Fixed with type-level annotations only; deployed 2026-09-25.
  Closed and archived 2026-10-26 (Daniel, check D1). Every plan task was done before the decision.

- [x] **Track: Backend Auth Dependency Hotfix** *Link: [./archive/backend_auth_dependency_hotfix_20260924/](./archive/backend_auth_dependency_hotfix_20260924/)*
  `packages/backend` imported `@reading-advantage/auth/company-identity` without declaring the dependency, so turbo raced auth/backend builds and the accounts image build failed (TS2307). Found during the 2026-09-24 production redeploy; fixed by declaring the workspace dependency and syncing the lockfile.
  Closed and archived 2026-10-26 (Daniel, check D1). Every plan task was done before the decision.

- [x] **Track: System Metrics Classroom Join Hotfix** *Link: [./archive/system_metrics_classroom_join_hotfix_20260923/](./archive/system_metrics_classroom_join_hotfix_20260923/)*
  The system dashboard showed 'No data available': the system metrics query selected `classroomStudents.id` without joining the table. Found by owner manual verification S5.14 on 2026-09-23; fixed and live-verified.
  Closed and archived 2026-10-26 (Daniel, check D1). Every plan task was done before the decision.

- [x] **Track: Marketing Shortfall Count Hotfix** *Link: [./archive/marketing_shortfall_count_hotfix_20260922/](./archive/marketing_shortfall_count_hotfix_20260922/)*
  The 422 topic-shortfall response carries the count but the client only reads 400 bodies. Found by owner manual verification S3.10 on 2026-09-22.
  Closed and archived 2026-10-26 (Daniel, check D1). Every plan task was done before the decision.

- [x] **Track: Reading QA — Article Detail 400** *Link: [./archive/reading_qa_article_detail_20260918/](./archive/reading_qa_article_detail_20260918/)*
  Fix the HTTP 400 on `GET /api/v1/articles/{uuid}`: the detail guard rejects
  schema-nullable `type` and `imageDescription`, so no article can be opened.
  *Implemented 2026-09-18 (commit `10c74f1`, live 200 verified); independent review compliant, no findings; owner manual verification PASSED 2026-09-23 (session S5.21).*
  Closed and archived 2026-10-26 (Daniel, check D1). Every plan task was done before the decision.

- [x] **Track: Reading QA — Vocabulary Flashcard Content** *Link: [./archive/reading_qa_vocab_flashcards_20260918/](./archive/reading_qa_vocab_flashcards_20260918/)*
  Fix empty vocabulary flashcards: the study-card payload uses a legacy key shape
  the reader does not recognize, so cards render "No word" / "No translation".
  *Implemented 2026-09-18 (commit `3ec4216`, live card content verified); review compliant with two Low findings recorded in metadata; owner manual verification PASSED 2026-09-23 (session S5.22).*
  Closed and archived 2026-10-26 (Daniel, check D1). Every plan task was done before the decision.

- [x] **Track: Reading QA — SRS Review Persistence** *Link: [./archive/reading_qa_srs_persistence_20260918/](./archive/reading_qa_srs_persistence_20260918/)*
  Fix review persistence: rated sessions do not advance FSRS fields, due
  counters, the activity log, or XP.
  *Implemented 2026-09-18 (commit `191b546`, live persistence verified); review found one High — `targetId` acceptance widens tech-debt F-D5 fake-target XP farming (registry row amended, follow-up owed); owner manual verification PASSED 2026-09-23 (session S5.23).*
  Closed and archived 2026-10-26 (Daniel, check D1). Every plan task was done before the decision.

- [x] **Track: Primary Test Hygiene and Upload Fixes** *Link: [./archive/primary_test_hygiene_upload_fixes_20260914/](./archive/primary_test_hygiene_upload_fixes_20260914/)*
  Close the three deferred items from the repair-wave "Known limitations": convert the 97 static source-grep tests to behavioral tests in per-domain batches (old assertions stay green alongside until replacements pass), make upload writes session-authoritative for school scoping, and make `upload/csv` deduplicate emails with conflict-safe inserts instead of a 500. **Implemented 2026-09-14 (orchestrated, 17/17 tasks): true count was 149 cases, all resolved; upload routes session-authoritative with validated dedupe summary; suite 571/571 exit 0, tsc 17 pre-existing, ESLint 0 errors; owner manual verification PASSED 2026-09-23 (session S6.1-S6.3; cross-school classroom probe clean).**
  Closed and archived 2026-10-26 (Daniel, check D1). Every plan task was done before the decision.

- [x] **Track: Standard Play Maps** *Link: [./archive/apk_standard_play_maps_20260910/](./archive/apk_standard_play_maps_20260910/)*
  Generalize the existing Wizard graveyard map into one shared typed layout contract, then author nine top-down play maps (PNG plus typed layout) for the Advantage games. Rebuild Wizard vs. Zombie from scratch as the reference map. Keep collision rules stable and leave composed art outside the pinned standard pack.
  *Status: Implementation complete 2026-09-10 — shared `StandardPlayMap` contract, nine typed layouts, nine composed PNGs, and focused tests (48 map tests + 64 Wizard engine tests green). Documented deviation: only Wizard renders its authored map in-engine; the other eight cartridges keep procedural layouts pending a wiring follow-up. 53 pre-existing check-types errors remain in untouched files.*
  Closed and archived 2026-10-26 (Daniel, check D1). Every plan task was done before the decision.

- [x] **Track: Monorepo Package Review**
  *Link: [./archive/monorepo_package_review_20260907/](./archive/monorepo_package_review_20260907/)*
  Evaluate all workspace units and repair confirmed defects under the Ponytail Rules.
  Closed and archived 2026-10-26 (Daniel, check D1). Every plan task was done before the decision.

- [x] **Track: APK Named Asset Cuts** *Link: [./archive/apk_named_asset_cuts_20260907/](./archive/apk_named_asset_cuts_20260907/)*
  Prepare several sheets per review batch and process approved cuts.
  Closed and archived 2026-10-26 (Daniel, check D1). Every plan task was done before the decision.

- [x] **Track: Primary Cutover Blockers** *Link: [./archive/primary_cutover_blockers_20261003/](./archive/primary_cutover_blockers_20261003/)*
  Type gate, authorization, argon2, migration gate, Tutor read test, Sept 15 QA defects. Absorbs primary_browser_qa_fixes_20260915.
  Closed and archived 2026-10-26 (Daniel, check D1). Every plan task was done before the decision.

- [x] **Track: Primary UX Rework** (phases 0-4 and gates done 2026-10-05; final merge to integration pending) *Link: [./archive/primary_ux_rework_20261003/](./archive/primary_ux_rework_20261003/)*
  Brand tokens, one navigation, student home, redesigned screens, accessibility. Phases 0-2 merged early into primary-parity-integration at e849f6208 (2026-10-05); Phase 3-4 and gates in progress on primary/lane-c-ux-rework.
  Closed and archived 2026-10-26 (Daniel, check D1). Every plan task was done before the decision.

- [x] **Track: Primary Parity Before the Cutover: correct the parity records of the stopped 2026-10-11 cutover**
  *Link: [./archive/primary_parity_records_20261011/](./archive/primary_parity_records_20261011/)*
  *Set: Primary Parity Before the Cutover (`primary_parity_20261011`), order 1*
  Closed and archived 2026-10-26 (Daniel, check D1). Every plan task was done before the decision.

- [x] **Track: Primary Parity Before the Cutover: side-by-side acceptance kit (matched copies, matching accounts, capture script, report, behavior contract template)**
  *Link: [./archive/primary_parity_acceptance_20261011/](./archive/primary_parity_acceptance_20261011/)*
  *Set: Primary Parity Before the Cutover (`primary_parity_20261011`), order 1*
  Closed and archived 2026-10-26 (Daniel, check D1). Every plan task was done before the decision.

- [x] **Track: APK Audio Cohort Release Acceptance** *Link: [./archive/apk_audio_cohort_release_acceptance_20260804/](./archive/apk_audio_cohort_release_acceptance_20260804/)*
  Closed and archived 2026-10-26 (Daniel, check D1). Every plan task was done before the decision.

**Check D6 — the June reviews and the empty AGENTS.md audits.**

- [x] **Track: Science Advantage Review** *Link: [./archive/science_advantage_review_20260626/](./archive/science_advantage_review_20260626/)*
  Reviews the new architecture-baseline app and verifies prior audit remediation held. *Planning output complete for roadmap purposes; remediation ownership is now assigned through Waves 0-6.*
  Closed and archived 2026-10-26 (Daniel, check D6). Blocked or empty since June.

- [x] **Track: CodeCamp Advantage Review** *Link: [./archive/codecamp_advantage_review_20260626/](./archive/codecamp_advantage_review_20260626/)*
  Reviews intern training, curriculum progression, GitHub workflows, webhooks, AI PR review,
  admin reporting, and production readiness. *Planning output complete for roadmap purposes; remediation ownership is now assigned through Waves 0-6.*
  Closed and archived 2026-10-26 (Daniel, check D6). Blocked or empty since June.

- [x] **Track: Sales Advantage Review** *Link: [./archive/sales_advantage_review_20260626/](./archive/sales_advantage_review_20260626/)*
  Published review artifacts cover 110 files through six batches and define 139
  finding IDs. Graph freshness, targeted quality gates, and phase acceptance remain
  blocked. Successor waves own product remediation. This row makes no Sales app
  readiness claim.
  Closed and archived 2026-10-26 (Daniel, check D6). Blocked or empty since June.

- [x] **Track: Advantage Games Review** *Link: [./archive/advantage_games_review_20260626/](./archive/advantage_games_review_20260626/)*
  Reviews the reusable game inventory, shared runtime, scoring/XP/leaderboards,
  mobile/accessibility, and import readiness for Reading/Primary. *Planning output complete for roadmap purposes; remediation ownership is now assigned through Waves 0-6.*
### Monorepo Review Remediation Waves (created 2026-06-28)
  Closed and archived 2026-10-26 (Daniel, check D6). Blocked or empty since June.

- [x] **Track: AGENTS.md Compliance Audit — science-advantage (pilot)** *Link: [./archive/agents_md_audit_science_advantage_20260603/](./archive/agents_md_audit_science_advantage_20260603/)*
  Pilot run of the audit protocol. Produces baseline checklist, findings classified by severity, and migration track proposals. Refines the protocol for the next-app rollout. *Status: COMPLETE — pilot finished, artifacts in `measure/audit-reports/science-advantage_20260603/`. Archived 2026-06-18.*
  Closed and archived 2026-10-26 (Daniel, check D6). Blocked or empty since June.

- [x] **Track: AGENTS.md Compliance Audit — primary-advantage** *Link: [./archive/primary_advantage_agents_md_audit_20260610/](./archive/primary_advantage_agents_md_audit_20260610/)*
  **STUB — scheduled 2026-06-10.** Known blocker: Prisma is **still fully active** (15 files import `@prisma/client`; schema/migrations/`lib/prisma.ts` present; deps intact) — the migration was **incorrectly recorded as complete**. Audit verifies migration state first, then runs the 13-section protocol; coordinates with Prisma→Drizzle Track 4.
  Closed and archived 2026-10-26 (Daniel, check D6). Blocked or empty since June.

**Check D2 — the 14 cutover tracks.**

- [x] **Track: Primary Parity Before the Cutover: Class books ready at the cutover**
  *Link: [./archive/primary_parity_class_books_20261011/](./archive/primary_parity_class_books_20261011/)*
  *Set: Primary Parity Before the Cutover (`primary_parity_20261011`), order 3*
  Closed and archived 2026-10-26 (Daniel, check D2). The cutover is live since 2026-10-20; evidence: `measure/archive/primary_parity_rehearsal3_20261011/cutover-20261020.md` and the master merge `beb904102`.

- [x] **Track: Primary Parity Before the Cutover: Staff student view (Preview mode)**
  *Link: [./archive/primary_parity_staff_student_view_20261011/](./archive/primary_parity_staff_student_view_20261011/)*
  *Set: Primary Parity Before the Cutover (`primary_parity_20261011`), order 3*
  Closed and archived 2026-10-26 (Daniel, check D2). The cutover is live since 2026-10-20; evidence: `measure/archive/primary_parity_rehearsal3_20261011/cutover-20261020.md` and the master merge `beb904102`.

- [x] **Track: Primary Parity Before the Cutover: School admin dashboard with real data (ADM-01, SYS-03, ADM-13)**
  *Link: [./archive/primary_parity_admin_dashboard_20261011/](./archive/primary_parity_admin_dashboard_20261011/)*
  *Set: Primary Parity Before the Cutover (`primary_parity_20261011`), order 4*
  Closed and archived 2026-10-26 (Daniel, check D2). The cutover is live since 2026-10-20; evidence: `measure/archive/primary_parity_rehearsal3_20261011/cutover-20261020.md` and the master merge `beb904102`.

- [x] **Track: Primary Parity Before the Cutover: Teacher home numbers and class table with CSV (TCH-03)**
  *Link: [./archive/primary_parity_teacher_home_20261011/](./archive/primary_parity_teacher_home_20261011/)*
  *Set: Primary Parity Before the Cutover (`primary_parity_20261011`), order 4*
  Closed and archived 2026-10-26 (Daniel, check D2). The cutover is live since 2026-10-20; evidence: `measure/archive/primary_parity_rehearsal3_20261011/cutover-20261020.md` and the master merge `beb904102`.

- [x] **Track: Primary Parity Before the Cutover: QR code path for printed books (/b/<book>/<n>)**
  *Link: [./archive/primary_parity_qr_path_20261011/](./archive/primary_parity_qr_path_20261011/)*
  *Set: Primary Parity Before the Cutover (`primary_parity_20261011`), order 4*
  Closed and archived 2026-10-26 (Daniel, check D2). The cutover is live since 2026-10-20; evidence: `measure/archive/primary_parity_rehearsal3_20261011/cutover-20261020.md` and the master merge `beb904102`.

- [x] **Track: Primary Parity Before the Cutover: System dashboard with platform totals and a schools table (SYS-01)**
  *Link: [./archive/primary_parity_system_dashboard_20261011/](./archive/primary_parity_system_dashboard_20261011/)*
  *Set: Primary Parity Before the Cutover (`primary_parity_20261011`), order 5*
  Closed and archived 2026-10-26 (Daniel, check D2). The cutover is live since 2026-10-20; evidence: `measure/archive/primary_parity_rehearsal3_20261011/cutover-20261020.md` and the master merge `beb904102`.

- [x] **Track: Primary Parity Before the Cutover: School management for admins and SYSTEM (ADM-03, ADM-04, SYS-05, school license view)**
  *Link: [./archive/primary_parity_school_management_20261011/](./archive/primary_parity_school_management_20261011/)*
  *Set: Primary Parity Before the Cutover (`primary_parity_20261011`), order 5*
  Closed and archived 2026-10-26 (Daniel, check D2). The cutover is live since 2026-10-20; evidence: `measure/archive/primary_parity_rehearsal3_20261011/cutover-20261020.md` and the master merge `beb904102`.

- [x] **Track: Primary Parity Before the Cutover: Stories in Read**
  *Link: [./archive/primary_parity_stories_20261011/](./archive/primary_parity_stories_20261011/)*
  *Set: Primary Parity Before the Cutover (`primary_parity_20261011`), order 6*
  Closed and archived 2026-10-26 (Daniel, check D2). The cutover is live since 2026-10-20; evidence: `measure/archive/primary_parity_rehearsal3_20261011/cutover-20261020.md` and the master merge `beb904102`.

- [x] **Track: Primary Parity Before the Cutover: Read-along that follows the voice**
  *Link: [./archive/primary_parity_read_along_20261011/](./archive/primary_parity_read_along_20261011/)*
  *Set: Primary Parity Before the Cutover (`primary_parity_20261011`), order 6*
  Closed and archived 2026-10-26 (Daniel, check D2). The cutover is live since 2026-10-20; evidence: `measure/archive/primary_parity_rehearsal3_20261011/cutover-20261020.md` and the master merge `beb904102`.

- [x] **Track: Primary Parity Before the Cutover: Teach a lesson again and start a lesson again**
  *Link: [./archive/primary_parity_lesson_repeat_20261011/](./archive/primary_parity_lesson_repeat_20261011/)*
  *Set: Primary Parity Before the Cutover (`primary_parity_20261011`), order 7*
  Closed and archived 2026-10-26 (Daniel, check D2). The cutover is live since 2026-10-20; evidence: `measure/archive/primary_parity_rehearsal3_20261011/cutover-20261020.md` and the master merge `beb904102`.

- [x] **Track: Primary Parity Before the Cutover: Chibi Quest games in the vocabulary step and the sentence step of the lesson**
  *Link: [./archive/primary_parity_lesson_games_20261011/](./archive/primary_parity_lesson_games_20261011/)*
  *Set: Primary Parity Before the Cutover (`primary_parity_20261011`), order 7*
  Closed and archived 2026-10-26 (Daniel, check D2). The cutover is live since 2026-10-20; evidence: `measure/archive/primary_parity_rehearsal3_20261011/cutover-20261020.md` and the master merge `beb904102`.

- [x] **Track: Primary Parity Before the Cutover: Print one lesson with the Workbooks primary template**
  *Link: [./archive/primary_parity_print_lesson_20261011/](./archive/primary_parity_print_lesson_20261011/)*
  *Set: Primary Parity Before the Cutover (`primary_parity_20261011`), order 8*
  Closed and archived 2026-10-26 (Daniel, check D2). The cutover is live since 2026-10-20; evidence: `measure/archive/primary_parity_rehearsal3_20261011/cutover-20261020.md` and the master merge `beb904102`.

- [x] **Track: Primary Parity Before the Cutover: Installable app and a worker that replaces the legacy worker**
  *Link: [./archive/primary_parity_pwa_20261011/](./archive/primary_parity_pwa_20261011/)*
  *Set: Primary Parity Before the Cutover (`primary_parity_20261011`), order 8*
  Closed and archived 2026-10-26 (Daniel, check D2). The cutover is live since 2026-10-20; evidence: `measure/archive/primary_parity_rehearsal3_20261011/cutover-20261020.md` and the master merge `beb904102`.

- [x] **Track: Primary Parity Before the Cutover: member ETL and runbook changes, PUB-03 contact export, full side-by-side acceptance, rehearsal 3, and the next cutover command sheet**
  *Link: [./archive/primary_parity_rehearsal3_20261011/](./archive/primary_parity_rehearsal3_20261011/)*
  *Set: Primary Parity Before the Cutover (`primary_parity_20261011`), order 9*
  Closed and archived 2026-10-26 (Daniel, check D2). The cutover is live since 2026-10-20; evidence: `measure/archive/primary_parity_rehearsal3_20261011/cutover-20261020.md` and the master merge `beb904102`.

**Check D3 — the 6 tracks that shipped with the cutover.**

- [x] **Track: Primary Browser QA Fixes** *Link: [./archive/primary_browser_qa_fixes_20260915/](./archive/primary_browser_qa_fixes_20260915/)* — SUPERSEDED by primary_cutover_blockers_20261003
  Fix the eight defects found by the 2026-09-15 parallel browser QA sweep (sign-in crash, article crash, dead sidebar links, i18n key, admin 403, Realm Carver cap, locale toggle, Import Data routing).
  Closed and archived 2026-10-26 (Daniel, check D3). The feature shipped with the cutover on 2026-10-20; evidence: `measure/archive/primary_parity_rehearsal3_20261011/cutover-20261020.md` and the master merge `beb904102`.

- [x] **Track: Legacy games removal (Primary first)** — *created 2026-10-06*
  *Link: [./archive/legacy_games_removal_20261006/](./archive/legacy_games_removal_20261006/)*
  *Status: owner approved 2026-10-06; M1 host and M2 ids done on lane-g (`primary/lane-g-new-game-host`), browser check and merge open | Priority: HIGH | Owner direction 2026-10-06: no old games in the repo; Tutor out of scope*
  *Note: M1 host and M2 ids before the cutover; M3 (other apps) after. M4 (removal) moved to `primary_parity_cleanup_20261011`, before the cutover (owner follow-up 2026-10-11).*
  Closed and archived 2026-10-26 (Daniel, check D3). The feature shipped with the cutover on 2026-10-20; evidence: `measure/archive/primary_parity_rehearsal3_20261011/cutover-20261020.md` and the master merge `beb904102`.

- [x] **Track: Primary Reedy Preview** (phases 0-4 done 2026-10-05; the Phase 5 live-session gate passed 2026-10-06; calibration and the rehearsal remain) *Link: [./archive/primary_reedy_preview_20261003/](./archive/primary_reedy_preview_20261003/)*
  Reedy in Primary, 8 minutes per student per month, student avatar, end-of-lesson activity, usage views.
  Closed and archived 2026-10-26 (Daniel, check D3). The feature shipped with the cutover on 2026-10-20; evidence: `measure/archive/primary_parity_rehearsal3_20261011/cutover-20261020.md` and the master merge `beb904102`.

- [x] **Track: Primary Class Quest (semester 2)** (started and delivered 2026-10-06; the walk-through passed; the 25-student week test waits for the rehearsal environment) *Link: [./archive/primary_class_quest_20261005/](./archive/primary_class_quest_20261005/)*
  Guild Mode as Class Quest: weekly quest from a fixed list, power-ups from goals, 8-minute cooperative boss battle with a polling projector dashboard. After the avatar shop track. Created 2026-10-05.
  Closed and archived 2026-10-26 (Daniel, check D3). The feature shipped with the cutover on 2026-10-20; evidence: `measure/archive/primary_parity_rehearsal3_20261011/cutover-20261020.md` and the master merge `beb904102`.

- [x] **Track: Primary Avatar Shop, GP, Inventory, Loadout** (started 2026-10-06 on the owner's instruction; delivered 2026-10-06; the browser walk-through passed; the separate-agent review was skipped by the owner's no-subagent rule) *Link: [./archive/primary_avatar_shop_20261005/](./archive/primary_avatar_shop_20261005/)*
  Avatar Phase 2 in the monorepo after the cutover: GP ledger, inventory, loadout, purchase, shop, avatar page, teacher class avatars, avatar in the game launch context. Created 2026-10-05.
  Closed and archived 2026-10-26 (Daniel, check D3). The feature shipped with the cutover on 2026-10-20; evidence: `measure/archive/primary_parity_rehearsal3_20261011/cutover-20261020.md` and the master merge `beb904102`.

- [x] **Track: APK 3D Games Port** *Link: [./archive/apk3d_games_port_20261003/](./archive/apk3d_games_port_20261003/)*
  Port the dual-renderer story games into the monorepo and offer them in Primary Advantage.
  Closed and archived 2026-10-26 (Daniel, check D3). The feature shipped with the cutover on 2026-10-20; evidence: `measure/archive/primary_parity_rehearsal3_20261011/cutover-20261020.md` and the master merge `beb904102`.

**Check D4 — the old Storytime program track.**

- [x] **Track: Storytime Advantage Program** — *created 2026-10-21*
  *Link: [./archive/storytime_advantage_program_20261021/](./archive/storytime_advantage_program_20261021/)*
  *Status: ROLLED BACK 2026-10-25 per Daniel — the multimedia missed his bar; the app code is void; superseded by the in-monorepo build track [storytime_app_rebuild_20261025](./tracks/storytime_app_rebuild_20261025/) (Daniel 2026-10-25: "Storytime is an APP in the MONOREPO."; the repository `~/Desktop/storytime-advantage` is retired and unused) | Priority: paused | Survivors: Forge models, songs as material, phonics graph v1 (mastery-advantage ceb728d), phoneme bank (Workbooks 9478e1f)*
  *Note: the English program for Anuban 2 to P2 (four levels, five scripted daily lessons, phonics graph under the English domain, Chibi Sprouts twin). The release-1 goal of 2026-12-01 stands (reaffirmed 2026-10-25). Print content in Workbooks survives in place; S1–S28 verdicts are in the survival report of the rebuild track. Track stays open (no closeout, no archive); it is the record of decisions S1–S30. Program overview: [storytime-advantage-program.md](./storytime-advantage-program.md).*
  Closed and archived 2026-10-26 (Daniel, check D4). Superseded by `storytime_app_rebuild_20261025`; the decision record and the feature list moved to `measure/tracks/storytime_app_rebuild_20261025/docs/program-decisions-and-features.md`.

**Check E8 — the July www tracks.**

- [x] **Track: Refresh Product Pages with Real Features** *Link: [./archive/www_product_features_refresh_20260517/](./archive/www_product_features_refresh_20260517/)*
  Update Reading Advantage and Primary Advantage pages with accurate feature lists (AI content generation, 12-level system, FSRS flashcards, workbook generator, read-along audio, school rankings). Add actual app screenshots and feature comparison matrix.
  Closed and archived 2026-10-26 (Daniel, check E8). Closed unbuilt by Daniel's decision E8 on 2026-10-26; the standing track www_change_list_20261027 replaces it.

- [x] **Track: Create Unified App Directory Page** *Link: [./archive/www_app_directory_20260517/](./archive/www_app_directory_20260517/)*
  Create central app directory (/apps) showcasing all 5 products with role-based filtering (Student, Teacher, Admin, Parent, Intern), helping users navigate the ecosystem and choose the right platform.
  Closed and archived 2026-10-26 (Daniel, check E8). Closed unbuilt by Daniel's decision E8 on 2026-10-26; the standing track www_change_list_20261027 replaces it.


---


---

### Migration Queue

- [x] **Track: Migrate reading-advantage into monorepo**
  *Link: [./archive/migrate-reading-advantage_20260501/](./archive/migrate-reading-advantage_20260501/)*
- [x] **Track: Migrate primary-advantage into monorepo**
  *Link: [./archive/migrate-primary-advantage_20260501/](./archive/migrate-primary-advantage_20260501/)*
- [x] **Track: Migrate www-reading-advantage into monorepo**
  *Link: [./archive/migrate-www-reading-advantage_20260501/](./archive/migrate-www-reading-advantage_20260501/)*
- [x] **Track: Migrate science-advantage into monorepo**
  *Completed: 2026-05-02 (bulk-added in 3b93a05)*

---

### Infrastructure & Backend

- [x] **Track: Test Coverage Baseline** (29/29 tasks)
  *Link: [./archive/test_coverage_baseline_20260502/](./archive/test_coverage_baseline_20260502/)*
- [x] **Track: Unified CI/CD Pipeline** (18/18 tasks)
  *Link: [./archive/unified_ci_cd_pipeline_20260502/](./archive/unified_ci_cd_pipeline_20260502/)*
- [x] **Track: Shared Backend: Scaffold + Schema Unification** (27/27 tasks)
  *Link: [./archive/shared_backend_scaffold_20260502/](./archive/shared_backend_scaffold_20260502/)*
- [x] **Track: Shared Backend: Auth Migration** (15/15 tasks)
  *Link: [./archive/shared_backend_auth_20260502/](./archive/shared_backend_auth_20260502/)*
- [x] **Track: Shared Backend: API Route Migration** (9/29 core tasks complete)
  *Link: [./archive/shared_backend_api_20260502/](./archive/shared_backend_api_20260502/)*
  *Status: Tiers 1–2 routers implemented (users, classes, assignments, articles, progress, reports, auth). Tiers 3–4 (app-specific, AI) deferred to future tracks. Cookie-based auth update will be handled by unified auth track.*
- [x] **Track: Unified Auth System** (Phases 1–6 complete)
  *Link: [./archive/unified_auth_20260502/](./archive/unified_auth_20260502/)*
  *Status: Schema, auth pkg, auth-client, tRPC/API routes, reading+primary apps all done. next-auth fully removed. firebaseUid/JWT cleanup complete. Phase 5c (science-advantage) tracked separately.*
- [x] **Track: Shared Config Consolidation** (ESLint restructuring + 10 UI components added)
  *Link: [./archive/shared_config_consolidation_20260502/](./archive/shared_config_consolidation_20260502/)*
  *Status: Tailwind v4 unified, ESLint flat config migrated for primary/www, ESLint shared config restructured with composable baseConfig/plugins/ignores exports, advantage-games migrated to shared config, `cn()` deduped, 15 UI components in @reading-advantage/ui. Deferred: visual regression tests, shared i18n types, integration tests.*
- [x] **Track: i18n Migration (reading-advantage)** (19/19 tasks complete)
  *Link: [./archive/i18n_migration_20260502/](./archive/i18n_migration_20260502/)*
  *Status: next-intl config added, client/server exports rewritten, middleware migrated, next-international removed, localeImports dead code removed, flashcard imports fixed, stale locales.ts deleted. `configs/locale-config.ts` kept (still imported by 6 files). Build passes. Archived.*

---

### Pending Tracks


#### Pending Tracks — Audit Findings (science-advantage, 2026-06-03)

> Generated by the AGENTS.md compliance pilot audit. Full artifact set in `measure/audit-reports/science-advantage_20260603/` (`executive-summary.md`, `checklist.md`, `findings.md`, `migration-tracks.md`). 12 tracks proposed from 45 finding IDs (~38 unique issues). Critical tracks (#1–#4) should be opened in priority order before any new feature work in `apps/science-advantage/`.

- [x] **Track: Protocol v1.1 + graph.db Rebuild (pre-audit chore)** *Link: [./archive/protocol_v1_1_graphdb_20260603/](./archive/protocol_v1_1_graphdb_20260603/)*
  No implementation work; precondition for the next re-audit. Run `build-graph scan . ./graph.db`; add CI gate that fails if `graph.db` is empty. Update `measure/agents-md-audit-protocol.md` to v1.1 (add §3.6, §4.10, §5.10, §9.7; document multiline-safe scan method in §Severity Scheme). 1 day. Resolves F-1003. **Track 0 of the audit plan.**

- [x] **Track: App → Domain Layer Migration** (umbrella) *Link: [./archive/app_domain_migration_20260603/](./archive/app_domain_migration_20260603/)*
  *Status: COMPLETE — All 27 route.ts files migrated to domain functions (0 db imports in app/). 27 role === checks replaced with assertCan. 2 teacher pages migrated. lib/services/index.ts barrel created. packages/domain/src/teachers/ module created. Route code reduced ~84%. 335 integration tests pass. New domain modules: mastery, ai, interventions, classes (11 files), students (8 files), curriculum, teachers. 7 new permission keys added to packages/auth.*
  Get `apps/science-advantage/app/**` to import from `@reading-advantage/domain` instead of `@reading-advantage/db`. Subsumes F-305 (root) + F-203, F-208, F-306, F-307, F-405, F-701, F-702 (all symptoms). Pilot: `app/api/student/classes/route.ts` (already thin, uses `lib/services/classes/get-student-classes.ts`). Lift 9 `lib/services/*` files into `packages/domain/src/`. Migrate 5 high-traffic routes (`update-mastery`, `quiz`, `recommendations`, `assignments`, `intervention-alerts`), then 17 remaining. Replace 23 hand-rolled `role ===` checks with `assertCan`. ~4 weeks. **Critical; load-bearing.** **Track 1.**

- [x] **Track: TenantDB & schoolId Adoption** *Link: [./archive/tenant_db_school_id_20260603/](./archive/tenant_db_school_id_20260603/)*
  *Status: COMPLETE — Path (a) full migration. 17 science_* tables have school_id NOT NULL. 28 domain functions use createTenantDB. tenant-coverage.test.ts enforces guards. 2-school acceptance test verifies isolation. 260 domain tests pass, check-types/build green. Migration 0017 + backfill script.*

- [x] **Track: Argon2id Migration + Auth Adapter Flatten** *Link: [./archive/argon2id_password_20260603/](./archive/argon2id_password_20260603/)*
  Migrate `packages/auth/src/password.ts` from `bcryptjs` to `@node-rs/argon2`. One-shot migration path for existing bcrypt hashes (verify with bcrypt, re-hash on next successful login). Update 3 science-advantage seed scripts to import `hashPassword` from `@reading-advantage/auth`. Remove `bcryptjs` from `apps/science-advantage/package.json`. Delete `lib/auth/{session,server}.ts` (F-401) and re-point all callers to `@reading-advantage/auth`. Resolves F-401, F-402, F-406. 1 week. **Highest-leverage shared-package change** — unblocks 6 apps. **Critical.** **Track 3.**

- [x] **Track: Audit Log Infrastructure** *Link: [./archive/audit_log_infrastructure_20260603/](./archive/audit_log_infrastructure_20260603/)*
  *Status: COMPLETE — audit_events table with REVOKE UPDATE DELETE (append-only). recordAuditEvent + safeMetadata helper in packages/auth. Wired into createSession (login), deleteSession (logout), hashPassword (password:change). 4 science-advantage domain functions audited (assignment:create/delete, class:remove_student, class:delete). GET /api/admin/audit-events with Zod validation, ADMIN-only. 704 tests pass. Migration 0018.*

- [x] **Track: Audit Log Retention + DSAR Bulk Export** *Link: [./archive/audit_log_retention_dsar_20260605/](./archive/audit_log_retention_dsar_20260605/)*
  7-year FERPA retention policy with periodic (advisory-locked) cleanup job over `audit_events`. GDPR/FERPA DSAR (data subject access request) ADMIN-only, tenant-scoped bulk-export endpoint. **Follow-up to Track 4** (`audit_log_infrastructure_20260603`). *Status: COMPLETE — 7 phases done. Retention purge (privileged-connection, batched DELETE), periodic job (advisory lock), DSAR export (zip/json, ADMIN-only, tenant-scoped), E2E + boundary + quality-gate tests. 13 test files, 276+ tests pass.*

- [x] **Track: Shared `packages/ai` + `lib/ai/` Refactor** *Link: [./archive/ai_adapter_package_20260603/](./archive/ai_adapter_package_20260603/)*
  *Status: COMPLETE — All 10 phases done. `packages/ai` with `AIClient` interface, OpenAI/Google/Mock providers, `createAIClient`/`getAIClient` singleton; `RecommendationService` + `ImageGenerator` classes wired with constructor-injected `AIClient`; direct SDK deps removed from `apps/science-advantage`; docs updated; track archived 2026-06-06.*

- [x] **Track: Shared `packages/storage` S3-Compatible Package** *Link: [./archive/storage_package_20260603/](./archive/storage_package_20260603/)*
  *Status: COMPLETE — `packages/storage` with StorageClient interface, S3 driver, factory, URL helpers. `packages/integrations/github` with GitHubClient, REST driver, factory. `getPracticeIssues` refactored to use GitHubClient (no inline fetch, no `next: { revalidate }` cast in domain). `.env.example` updated. 18 tests pass. Resolves F-102, F-703.*

- [x] **Track: Zod Boundary + Env Hardening** *Link: [./archive/zod_boundary_hardening_20260603/](./archive/zod_boundary_hardening_20260603/)*
  Add Zod schemas to `lib/validations/` for the 21 routes missing validation. Add `parseBody(request, schema)` / `parseQuery(request, schema)` / `parsePath(params, schema)` helpers. Extend `lib/env.ts` to cover the full `.env.example` surface (22+ vars). Replace 17+ raw `process.env.*` reads in `lib/ai/*`, `lib/config/*`, `lib/analytics.ts`, `proxy.ts`. Add `.refine` rules for `AI_RECOMMENDER_HASH_SECRET` (≥32 chars). Resolves F-601, F-602, F-302 (partial), F-603, F-604, F-704. 1.5 weeks. **High.** **Track 7.** *Status: COMPLETE — All phases done. 21+ routes migrated to Zod validation. 0 `body as` casts. `lib/env.ts` covers 100% of `.env.example`. 17+ raw `process.env` reads replaced. 43 unit tests pass. Type-check + lint clean.*

- [x] **Track: Domain Module Decomposition + Per-Module `permissions.ts`** *Link: [./archive/domain_module_decomposition_20260603/](./archive/domain_module_decomposition_20260603/)*
  *Status: COMPLETE — All 9 phases done. 14 domain modules decomposed into 7-file structure (schema/contracts/queries/mutations/permissions/errors/index). codecamp/ split into 8 sub-modules (modules/lessons/exercises/quizzes/chat/progress/pr-reviews/intern-accounts). domainModulePermissions extension point in packages/auth with registerDomainModulePermissions/lookupPermission. 5 relations() blocks added to users/classrooms/science schemas. 3 raw sql` sites resolved. 276 domain tests pass, 0 lint errors, type-check/build green.*


- [x] **Track: Postgres-Backed Rate Limiter v2** *Link: [./archive/rate_limiter_v2_20260603/](./archive/rate_limiter_v2_20260603/)*
  Add `login_attempts` table in `packages/db/src/schema/auth.ts` (username, failed_count, window_start, last_attempt_at). Replace in-memory `Map` in `packages/auth/src/rate-limit.ts:9` with `SELECT ... FOR UPDATE` upsert. Add per-IP rate limit (30/15 min) alongside per-username (5/15 min). Add periodic cleanup job. Keep the in-memory `Map` as a dev-only fast-path. Resolves F-403, F-407. 1 week. **Medium.** **Track 10.** *Archived 2026-07-03. 36 of 39 tasks completed (3 deferred:infra for DB-backed integration tests pending INFRA-2). Full spec implemented: Postgres-backed store, per-IP + per-username throttling, cleanup job, captcha trigger hook, dev fast-path with dual gate. Unit + adversarial suites green (207 tests). Captcha follow-up started as separate track placeholder.***

- [x] **Track: CI Alignment + tsc Blocker Resolution (ci_typecheck_alignment_20260603)** *Link: [./archive/ci_typecheck_alignment_20260603/](./archive/ci_typecheck_alignment_20260603/)*
  Resolve the 360 tsc errors masking by `next.config.ts:25` `ignoreBuildErrors: true`: add `@testing-library/jest-dom/vitest` to `vitest.unit.setup.ts` (~354 errors); fix INTERN role widening in `lib/auth/session.ts:40,79` (2); add `lib/auth/{password,rate-limit}.test.ts` siblings (2); type-cast `process.env` reads (3); dedupe next@16 instances (4); misc (4). Add `"check-types": "tsc --noEmit"` to `apps/science-advantage/package.json`; remove `ignoreBuildErrors: true`. Delete the dead/drifted `apps/science-advantage/.github/workflows/ci.yml`; add a `path-filter: apps/science-advantage/**` token to the monorepo root `.github/workflows/ci.yml`. Fix the 4 `react-hooks/immutability` errors in `components/features/teacher/analytics/student-lesson-detail-analytics.tsx:151,155,186`; silence 6 unused-var warnings in `lib/gamification/badges.ts:114,202`. Resolves F-1001, F-1002, F-1003, F-1204, F-1205. 2 weeks. **High.** **Track 11.** Cross-references existing `measure/tech-debt.md` row `auth_strategy_review` (2026-05-03). **⚑ PROMOTED — do this next, ahead of audit tracks #6–#10** (see §Current Focus): it is the CI gate that protects the just-completed Critical security work.

- [x] **Track: Audit Housekeeping Batch** *Link: [./archive/housekeeping_batch_20260603/](./archive/housekeeping_batch_20260603/)*
   Batched Low-priority cleanup: relocate `prisma/` legacy seed-data → `scripts/seed-data/` and delete `prisma/`; verify or delete 4 auth `route.ts` stubs (F-705); update `apps/science-advantage/AGENTS.md` to remove Prisma + `npm` references (F-1102); add `*.log` to `.gitignore`; backfill 5 orphan in-code `TODO`s with GH issues; re-pin 51 `^`-ranged deps; add `git notes` to 24 `refactor(science):` ports; add `docs/adr/` directory with 3 ADRs; add `commitlint` config to enforce subject-line track reference. Resolves F-205, F-503, F-705, F-1102, F-1201, F-1202, F-1207, F-1301, F-1305, F-1306. 1–2 days. **Low.** **Track 12.** *Archived 2026-06-19.*


#### Pending Audits — Next-App Rollout (scheduled 2026-06-10)

> The science-advantage audit was a **pilot**. The two largest known compliance gaps in
> the monorepo live in apps the pilot never touched. Both are open **Critical** rows in
> `measure/tech-debt.md` (`audit_20260526`). Run with protocol v1.1 + a fresh `graph.db`.



- [x] **Track: Tech Debt Resolution** *Link: [./archive/tech_debt_resolution_20260503/](./archive/tech_debt_resolution_20260503/)*
  Resolve 16 open tech-debt items not covered by other tracks. Phases: critical infra (Prisma→Drizzle, auth migration SQL), build config cleanup (ignoreBuildErrors removal), schema integrity, app-specific fixes, shared tooling.
- [x] **Track: Reading-Advantage Build Remediation** *Link: [./archive/reading_advantage_build_remediation_20260503/](./archive/reading_advantage_build_remediation_20260503/)*
  Fix 128 lint warnings, 26 failed test suites, and remove ignoreBuildErrors. *Status: COMPLETE — Core tests fixed (184 tests). ESLint v9 flat config created. Build verification deferred to faster hardware.*
- [x] **Track: Primary-Advantage Stabilization** *Link: [./archive/primary_advantage_stabilization_20260503/](./archive/primary_advantage_stabilization_20260503/)*
  Fix 49 lint errors, add Vitest test suite, remove ignoreBuildErrors. *Status: COMPLETE — All 35 lint errors fixed. Vitest 35/35 tests pass. Build verification deferred to faster hardware.*
- [x] **Track: Shared ESLint v9 Flat Config Migration** *Link: [./archive/shared_eslint_v9_migration_20260503/](./archive/shared_eslint_v9_migration_20260503/)*
  Fix plugin resolution across workspace boundaries, migrate reading-advantage to v9. *Status: COMPLETE — reading-advantage migrated to eslint.config.mjs. All 5 apps on flat config. Plugin resolution verification deferred to faster hardware.*
- [x] **Track: Science-Advantage Auth Migration** (26/26 tasks) *Link: [./archive/science_auth_migration_20260503/](./archive/science_auth_migration_20260503/)*
  Migrate from standalone Prisma auth to shared @reading-advantage/auth, auth-client, and db packages. Build passes, auth files lint clean. Non-auth Prisma (curriculum, lessons) preserved.
- [x] **Track: Monorepo Tech-Debt Cleanup** *Link: [./archive/tech_debt_cleanup_20260505/](./archive/tech_debt_cleanup_20260505/)*
  Resolve 7 remaining open tech-debt items: react/zustand dependency alignment, advantage-games ESLint warnings, science-advantage analytics lint, flaky perf tests, shared i18n types, and visual regression tests.

---

### www-reading-advantage Website Updates (Based on Real Implementation)


- [x] **Track: www Tutor Advantage calculator and screens** — *created 2026-11-17, archived 2026-11-18*
  *Link: [./archive/www_tutor_calculator_20261117/](./archive/www_tutor_calculator_20261117/)*
  *Add two sections to the www Tutor Advantage page. The first is a commission calculator with a payout graph and three example presets. The second is a gallery of five student app screens. The zh block holds the English lines until the contracted Chinese speaker delivers. One www-only push follows the PM page-check.*
  *Status: done, opened 2026-11-17, archived 2026-11-18; three phases accepted (P1 `d279b8703`, P2 round 2 `94af2c15b`, P3 `3dbe8a4f8`) and final acceptance PASS at `3dbe8a4f8`; 36 tasks done, no deferred task | Owner: Monorepo orchestrator | PM assignment A-63 (Daniel, Google Tasks R2t2eF9Z) | The gallery holds five student screens (040, 002, 004, 052, 064) | The commit range ending at `af78cfb43` is pushed to origin/master; CD runs 44053703983 and 44142775630 succeeded | Gate output: `measure/runs/www_tutor_calculator_20261117/`*
  *Note: Task 2.7 replaced the drafts with the PR handoff v0.4 section 8 copy. The key `shortAnswer` replaces `lessonPhases`, and the PM dropped the network and earnings captions. Five items stay open for the PM's next www push: `calc.result.needsOwnStudents` after its PR fact gate, a better `graph.legCommissionBar` label, the PR v0.6 `graph.caption` rewording, the th Reedy feature sentence, and Daniel's picture for the become-a-tutor block. The Phase 3 adversarial tests and the full www suite pass at `af78cfb43` (77 files, 2827 tests); `measure/doctor.sh` still fails the architecture step on the analyzer input snapshot pin, owner `architecture_ci_input_pin_20261110`.*

- [x] **Track: www Tutor Advantage follow-ups (picture and copy)** — *created 2026-11-18, archived 2026-11-18*
  *Link: [./archive/www_tutor_followups_20261118/](./archive/www_tutor_followups_20261118/)*
  *Close the four copy items and the two picture items that stayed open after the www Tutor Advantage calculator track. The hero and the become-a-tutor block each get a new 16:9 picture and their own picture entry, so no page block repeats a file. Phase 2 ships the PR v0.5 and v0.6 copy, each item after its fact gate. One www-only fast-forward push follows the PM page check of both blocks.*
  *Status: done, opened 2026-11-18, archived 2026-11-18; Phase 1 and Phase 2 accepted at `383df188a` and final acceptance PASS at `383df188a`; 19 tasks done, no deferred task | Owner: Monorepo orchestrator | PM order 2026-11-18 (Daniel answer, Google Tasks `LU1FRkk2`) | Follows `www_tutor_calculator_20261117`, closed at `80ac554b4` | The commit range ending at `ac3886b4a` is pushed to origin/master; CD run 44254524617 succeeded | Gate output: `measure/runs/www_tutor_followups_20261118/`*
  *Note: The hero took the 2026-11-06 classroom picture and the become-a-tutor block took the 2026-11-13 picture. Each block has its own entry, both frames stay 16:9, and the old `tutor-advantage-hero.jpg` left the page. Phase 2 shipped `calc.result.needsOwnStudents`, the leg-total label, the `graph.caption` v0.6 text, and the Thai Reedy sentence, each after its PR fact gate. All four questions of spec section 10 closed on 2026-11-18. The PM page check passed on 2026-11-18 with the words "crops PASS", and the live en, th, and zh pages answer 200 with the two new picture files, the new leg-total label, and the new caption. Review B was waived by the PM in writing, and final acceptance ran on `claude-code/claude-sonnet-5-5#max` by PM exception. `measure/doctor.sh` still exits 1 at the architecture step on the analyzer input snapshot pin, owner `architecture_ci_input_pin_20261110`; the PM waived it again on 2026-11-18.*

- [x] **Track: www Monday batch 2026-11-16, rows A and B** — *created 2026-11-16, archived 2026-11-16*
  *Link: [./archive/www_batch_20261116/](./archive/www_batch_20261116/)*
  *Build the READY rows of the www change list batch of 2026-11-16: row A puts the 2027 school year on the Science, Math, and Zhongwen Advantage cards and changes the two limit features; row B says that the Storytime Advantage first unit launches on 30 November 2026 as interim copy. The stapler row of 2026-11-05 (TH-184) goes in one separate last commit.*
  *Status: done, opened 2026-11-16, archived 2026-11-16; 10 tasks done, no deferred task | Owner: Monorepo orchestrator | Source: batch v1.2, change list v1.39 | The work is in the range `146a2cd15..9a9ae9aea` on `origin/master`. CD runs 43798094094 and 43806994592 passed. The PM page-check of rows A and B passed on 2026-11-16 (`~/Desktop/handoff/page-check/20261116-1121/`); the detail-page rows and the Science GSE labels wait for the PM re-check.*
  *Note: Row A puts the 2027 school year on the Science, Math, and Zhongwen cards of `/products` and changes the two limit features. Row B sets the Storytime Advantage first unit on 30 November 2026. The en and th copy comes from the change list, word for word; Daniel checked the Thai on 2026-11-16. No zh change: the zh lines Z19 to Z28 are machine drafts. The orchestrator live check of 2026-11-16 found the six detail URLs at HTTP 200, with no no-release-date sentence and no `GSE`; the notify line reads "<Product> is on our roadmap. We will keep your email for news.".*

- [x] **Track: www: GSE out of customer copy** — *created 2026-11-16, archived 2026-11-16*
  *Link: [./archive/www_gse_guard_20261116/](./archive/www_gse_guard_20261116/)*
  *Remove the GSE labels from the two Reading Advantage marketing mockups and add a vitest guard that blocks GSE, Global Scale of English, Pearson, and YLE in www customer copy. The blog post the-advantage-engine-kst-srs stays unchanged and sits on an explicit PENDING list for the PM decision.*
  *Status: done, opened 2026-11-16, archived 2026-11-16; 8 tasks done, no deferred task | Owner: Monorepo orchestrator | PM final-check gate 2026-11-16 | The work is in `9f7a75b01`, `51ddd4aef`, `3b4bda109`, and `0c7d3485a` on `origin/master`. CD run 43808443454 passed. The live page `/products/reading-advantage` in en and th returned HTTP 200 and holds no `GSE`. The PM runs the page-check.*
  *Note: PM decision 2026-11-16: "GSE leaves all customer copy (CEFR only)". The Reading mockups lose their three GSE labels. `no-gse-in-customer-copy.test.ts` blocks GSE, Global Scale of English, Pearson, and YLE in customer copy. The pending list holds one item: the blog post `the-advantage-engine-kst-srs` in en and th, line 24. The PR sends the CEFR sentence.*

- [x] **Track: www STEM Advantage release-date line** — *created 2026-11-16, archived 2026-11-16*
  *Link: [./archive/www_stem_date_line_20261116/](./archive/www_stem_date_line_20261116/)*
  *Delete the release-date text from the STEM Advantage page in en and th at six places. Deletions only, no new copy. The zh lines stay as they are.*
  *Status: done, opened 2026-11-16, archived 2026-11-16; 6 tasks done, no deferred task | Owner: Monorepo orchestrator | PM decision 2026-11-16 | The work is in `f6055a4aa`, `bae6053da`, and `8aeb92028` on `origin/master`. CD run 43816539480 passed. The live en and th pages returned HTTP 200 and hold no release or launch date text.*
  *Note: "STEM keeps no date and the page says nothing about one. No new copy." The zh lines keep `暂无发布日期` and stay as they are. No other page changes. `www-stem-date-line.locale.test.ts` holds the six kept strings word for word.*

- [x] **Track: www Primary Advantage page revamp** — *created 2026-10-30*
  *Link: [./archive/www_primary_page_revamp_20261030/](./archive/www_primary_page_revamp_20261030/)*
  *Status: implementation accepted and archived 2026-11-03 at 5e719505257c6f7390d28c15a0dc7d09da15e643; final acceptance passed. Daniel approved Thai and v2 captures. Local-master merge, push, and deploy remain with Daniel under deferred:daniel-deploy. Carried findings are listed in tech-debt.md.*

- [x] **Track: www Storytime Advantage page revamp** — *created 2026-11-03*
  *Link: [./archive/www_storytime_page_revamp_20261103/](./archive/www_storytime_page_revamp_20261103/)*
  *Status: implementation accepted and archived 2026-11-04 at a51f9a1c513db72114a1422a7ba4dc2cd3202711. The checker passed at 5b0dc59a2 and the last code commit db52712f8 closed the checker finding F12. Daniel approved the look and every Thai line on 2026-11-04. The merge dd1c4133f, the push to origin/master, the deploy run 41737286738, and the live check at 07:11:15 ICT on 2026-11-04 are complete. The CI run 41737286699 at dd1c4133f failed only on the step "Architecture boundary check", which track A-32 owns. The lossy WebP item stays in tech-debt.md.*
  *Note: Daniel 2026-11-03 16:38 ICT: "Primary page is updated and live. Next is the storytime page". Same pipeline as the Primary page track. No date, no price, no outcome claim, and real product files only. The Thai and zh copy stay drafts until their checks.*

- [x] **Track: Storytime Advantage www song section** — *created 2026-11-04*
  *Link: [./archive/www_storytime_song_embed_20261104/](./archive/www_storytime_song_embed_20261104/)*
  *Status: implementation accepted and archived 2026-11-04 at 1ac346337325d69d2d121e67913423935ad0f78f. Review C passed at audited head 84b37333edf9f1d2695525e5644105297751fe32 with 0 blocking findings and 2 notes. The fix round 1 commit 309f0c9fa closed both notes, and the evidence commit is f3611d47c. Daniel accepted the look on 2026-11-04 at 14:51 ICT. The push to origin/master, the local merge d5a315686, the deploy run 41796713212, and the live check at 15:2x ICT on 2026-11-04 are complete. The CI run 41796713259 at f3611d47c failed only on the step "Architecture boundary check", which track A-32 owns. The zh song strings stay a draft for a contracted Chinese speaker.*
  *Note: Daniel 2026-11-04, Google Tasks bms4Ujg2bEQ3TFNsNlVqYg: "Storytime Advantage www page - add song embed". One song section with a click-to-load player: a local poster before the tap, the phone video under 768 px, the desktop video from 768 px, and no request to any video host before the tap. The en, th, and zh strings come from hand-off v0.2. The Thai passed Daniel's look check. The zh song strings go live, and a contracted Chinese speaker checks them after the push.*

- [x] **Track: www products page photos** — *created 2026-11-15, archived 2026-11-16*
  *Link: [./archive/www_products_photos_20261115/](./archive/www_products_photos_20261115/)*
  *The www products page showed one hidden hero photo and no product pictures. Find the root cause, pin it with Playwright and unit tests that check what a reader sees at 390, 980, 1024, and 1280 px, and fix what is still wrong.*
  *Status: done, opened 2026-11-15, archived 2026-11-16; the Phase 1 acceptance is 23c29d89a and the final acceptance at 23c29d89a passed on 2026-11-16 | Owner: Monorepo orchestrator | PM assignment A-62 | Priority: P1 | 4 tasks done; no deferred task | AC-3a waits on the `blog-blocks.test.ts` timeout in ci_green_master_20261115*
  *Note: Daniel passed the look of the live page with "Ok" in Tasks at 2026-11-16 07:38 ICT, relayed by the PM. The PM page-check passed 2026-11-16 06:15 (`~/Desktop/handoff/page-check/20261116-0615/`). The report-results card stays stacked at every width, against AC-4; no text covers the photo. The track report and the closeout manifest sit in the archive folder.*

- [x] **Track: shadcn lint ratchet** — *created 2026-11-15, archived 2026-11-16*
  *Link: [./archive/shadcn_lint_ratchet_20261115/](./archive/shadcn_lint_ratchet_20261115/)*
  *Add a CI ratchet for @shadcn/lint warnings on the app components/ui folders and for the count of local shadcn component copies. Both counts compare with a committed baseline and fail only when a count goes up. Step 1 of PM order A-32.*
  *Status: done, opened 2026-11-15, archived 2026-11-16; 9 tasks done, no deferred task | Owner: Monorepo orchestrator | PM order A-32 step 1 | The gate counts the four `@shadcn/lint` rules that do not read the Tailwind theme. CI run 43798094179 on `e502b81f0` passed the steps "Install shadcn lint plugin" and "Shadcn lint ratchet"; that job failed later on "Architecture boundary check", which is PC-4 and another session.*
  *Note: the gate compares both counts with `scripts/ci/shadcn-ratchet-baseline.json` and fails only when a count goes up. Fixing the findings and moving the copies into `packages/ui` is out of this track.*

- [x] **Track: Update Science Advantage Product Page** *Link: [./archive/www_science_product_update_20260517/](./archive/www_science_product_update_20260517/)*
  Update marketing page from "Coming 2025" to reflect actual implemented features: student dashboards, teacher intervention alerts, AI recommendations, NGSS-aligned curriculum. Add real screenshots and role-based CTAs. *Status: COMPLETE — Page updated with Early Access badge, student features (join classes, interactive lessons, progress tracking, AI recommendations), teacher features (intervention alerts, class analytics, student progress, assignments), and platform features. All 7 tests passing, lint clean. Commit: 1c384a1*

- [x] **Track: Update CodeCamp Advantage Product Page** *Link: [./archive/www_codecamp_product_update_20260517/](./archive/www_codecamp_product_update_20260517/)*
  Update marketing page from "Coming Soon" to reflect deployed platform: 18+ module curriculum, AI chat tutor, GitHub PR review automation, intern management. Add curriculum timeline and feature highlights. *Status: COMPLETE — Page updated with 4-phase curriculum (18 modules), AI tutor, GitHub integration, and progress tracking features. All 7 tests passing, lint clean. Commit: e27afc5*

- [x] **Track: Create Advantage Games Showcase Page** *Link: [./archive/www_games_showcase_20260517/](./archive/www_games_showcase_20260517/)*
  Create dedicated games showcase page highlighting all 27 implemented educational games with XP system, leaderboard, adaptive difficulty, and cross-platform integration info.

- [x] **Track: www-reading-advantage i18n/l10n Remediation** (6/6 phases) *Link: [./archive/www_i18n_l10n_remediation_20260527/](./archive/www_i18n_l10n_remediation_20260527/)*
  Remedy 12 missing translation keys (header nav) and 183 hardcoded English strings across 19 page/component files. *Status: COMPLETE — All 6 phases done. Audit gate passes: 0 missing keys, 0 hardcoded strings. Build passes. 1198 tests pass (11 test files have pre-existing next-intl module resolution failures). ESLint clean.*

- [x] **Track: Marketing Video Production Pipeline** *Link: [./archive/video_pipeline_20260613/](./archive/video_pipeline_20260613/)*
  In-flight marketing video pipeline for `apps/marketing`: topic research + deduplication, LLM-generated Thai marketing scripts with 5–7 scenes, scene editor, and project persistence. Formalized 2026-06-23; Phase 1–6 implementation committed and tests green (151/151 marketing tests on 2026-06-30). Phase 7 build deferred to repo-owner (vinext/vite `parseSync` incompatibility) and manual QA deferred to Phikul. Archived 2026-06-30.

---

- [x] **Track: codecamp-advantage — Full-Stack Web Dev Intern Bootcamp**
  *Link: [./archive/codecamp_advantage_20260513/](./archive/codecamp_advantage_20260513/)*
  *Status: COMPLETE — All 8 phases done. 18-module curriculum, GitHub integration (webhook + LLM review), admin dashboard, chat tutor, workflow tracker. Build passes, all tests green (domain: 159, api: 86, webhooks: 31, codecamp: 49). Subagent reviews completed with findings resolved.*

- [x] **Track: codecamp-advantage — Curriculum Implementation**
  *Link: [./archive/codecamp_curriculum_20260514/](./archive/codecamp_curriculum_20260514/)*
  Replace placeholder 5-module seed with the full 18-module, 85-lesson curriculum. Add phase column to schema, rewrite seed with real lesson content from curriculum plans, wire phase-grouped queries to dashboard UI, validate with tests. *Status: COMPLETE (metadata.json `completed`; archived). Checkbox reconciled 2026-06-05.*

- [x] **Track: codecamp-advantage — Exercise Repos & Portfolio Projects**
  *Link: [./archive/codecamp_exercise_repos_20260515/](./archive/codecamp_exercise_repos_20260515/)*
  Create 16 exercise repos and 3 portfolio project repos on GitHub, update seed data with real URLs, configure GitHub App webhooks, and validate the fork→PR→LLM review cycle end-to-end. *Status: COMPLETE — 16 exercise repos + 3 portfolio repos created on Reading-Advantage-Thailand org. GitHub App installed on all 18 repos. Seed data updated with real URLs (MODULE_REPO_MAP explicit-map approach, M1/M16 excluded, M18→capstone). E2E pipeline verified 2026-05-25 via scripts/codecamp-pr-e2e.sh (real PR #3, full webhook→DB→LLM→PR-comment loop, ~25s). Quality gates: lint 0 errors, domain 314 tests pass, webhooks 78 tests pass. 2 UI-smoke verifications deferred (underlying contracts implemented and unit-tested). Out-of-scope regressions from other tracks do not affect this track. Archived 2026-06-23.*

- [x] **Track: codecamp-advantage — Exercise Lessons Backfill**
  *Link: [./archive/codecamp_exercise_lessons_20260602/](./archive/codecamp_exercise_lessons_20260602/)*
  Add missing `exercise` type lessons to 16 modules (only Git & GitHub has one). The seed script skips lessons for existing modules; this track backfills them and updates the seed to support incremental lesson insertion. Unblocks PR review → lesson completion flow. *Status: COMPLETE — 15 exercise lessons backfilled, seed script updated for incremental insertion, 243 tests pass, lint/type-check clean.*

- [x] **Track: codecamp-advantage — Thai Localization**
  *Link: [./archive/codecamp_thai_i18n_20260515/](./archive/codecamp_thai_i18n_20260515/)*
  Add Thai (th) locale as default, create th.json translations, build language switcher, localize admin dashboard, and make the chat tutor respond in Thai by default.
  *Status: COMPLETE — All 4 phases done. Thai locale default, full th.json with 181 keys, language switcher, admin/chat/component localization, locale-aware chat API, Thai font loading, text-width regression prevention, lesson-language badge, 463 passing tests across 21 files.*

- [x] **Track: codecamp-advantage — Deployment**
  *Link: [./archive/codecamp_deployment_20260516/](./archive/codecamp_deployment_20260516/)*
  Docker setup, shared Cloud SQL connectivity, CI/CD, environment configuration, HTTPS, DNS, and production deployment for codecamp-advantage. *Status: Core deployment done — production build deployed via `codecamp_pre_redeploy_remediation_20260518`. Checkbox reconciled 2026-06-05 (metadata.json still reads `in-progress`). Open follow-up: no automatic CI/CD deploy trigger — see `tech-debt.md` 2026-05-18.*

- [x] **Track: codecamp-advantage — Pre-Redeployment Remediation**
  *Link: [./archive/codecamp_pre_redeploy_remediation_20260518/](./archive/codecamp_pre_redeploy_remediation_20260518/)*
  Fix audited curriculum/runtime blockers before redeploying: module progression deadlock, prerequisite enforcement, canonical seed cleanup, GitHub username attribution, manual PR review flow, missing portfolio repos, Module 18 issue workflow, curriculum fidelity tests, rubrics, and redeployment readiness gates. *Status: COMPLETE + REDEPLOYED — 1004 targeted tests passing, Codecamp lint/type/build green, production build `6e53d3fe-4520-45bf-a6a1-292cfde07dfc` plus create-intern hotfix `1cbca5ca-92be-4d8a-a73e-1f8c4d0e506b`, DB changes applied through `0012_codecamp_intern_role.sql`, seed completed, smoke tests passed. Remaining external: GitHub App install on two portfolio repos plus real fork→PR→review Production QA.*

- [x] **Track: codecamp-advantage — Local QA/QC Testing**
  *Link: [./archive/codecamp_qa_local_20260517/](./archive/codecamp_qa_local_20260517/)*
  Comprehensive manual QA testing on local dev server. Covers auth, i18n, dashboard, lessons, quizzes, AI chat, PR workflow, admin panel, edge cases, and performance. *Status: COMPLETE — 41 tests passed, 0 failed, 0 partial. All 5 issues fixed: Chat AI (API key rotated), Quiz progress save (Date→ISO string), PR form (verified working), Locked module UX (tooltip added), Dashboard ARIA (role=progressbar added). Full report at measure/archive/codecamp_qa_local_20260517/qa-report.md*



- [x] **Track: codecamp-advantage — AI Review Visibility**
  *Link: [./archive/codecamp_ai_review_visibility_20260518/](./archive/codecamp_ai_review_visibility_20260518/)*
  Clarify when AI PR review is expected, expose latest PR links/status in admin reporting, and show no-review-expected guidance for non-PR modules such as Unit 1. *Status: COMPLETE — cohort dashboard latest PR link/status, intern detail module-level review expectation, and student no-review-expected module copy implemented with tests/typecheck/lint/build green.*

#### codecamp-advantage — PR-Review Pipeline Hardening (spec + plan written 2026-06-05)

> Two sequenced tracks that retire long-standing `tech-debt.md` rows on the LLM PR-review
> pipeline. Do the consolidation first (it gives the reliability track a single seam).

- [x] **Track: Consolidate Duplicate `generateReview` onto `packages/ai`** *Link: [./archive/codecamp_review_ai_consolidation_20260605/](./archive/codecamp_review_ai_consolidation_20260605/)*
  Collapse the two near-identical OpenRouter `generateReview` implementations onto the shared `AIClient` from `packages/ai` (committed `9c52c8a`); `reviewExercise` becomes the single seam. Adds an OpenRouter provider to `packages/ai` if absent. Resolves `tech-debt.md` 2026-05-15 "Duplicate `generateReview`". Depends on `ai_adapter_package_20260603`. **Do before the reliability track.**

- [x] **Track: Webhook → LLM Review Reliability (Postgres Retry + DLQ)** *Link: [./archive/webhook_review_reliability_20260605/](./archive/webhook_review_reliability_20260605/)*
  Replace the fire-and-forget review path with a Postgres-backed `review_jobs` queue (`FOR UPDATE SKIP LOCKED` claim, bounded jittered-backoff retries, dead-letter state + admin replay) and add the missing webhook → LLM → comment → DB integration tests. **No Redis/BullMQ** — Postgres-backed to match `rate_limiter_v2` / `LISTEN-NOTIFY` direction. Resolves `tech-debt.md` 2026-05-16 (retry/DLQ) + 2026-05-15 (no integration tests). Depends on the consolidation track above. *Archived 2026-07-04.*

---

### sales-advantage (new app — planned 2026-06-22)

- [x] **Track: sales-advantage MVP** *Link: [./archive/sales_advantage_mvp_20260622/](./archive/sales_advantage_mvp_20260622/)*
  Internal sales-coaching app for the Reading Advantage sales team + distributor reps. Mirrors codecamp-advantage's learn → practice → LLM-evaluates loop, replacing the git commit + GitHub webhook with **audio roleplay** + a direct upload route. Learner records themselves in a sales scenario (cold call, discovery, demo, objection, close); an **OpenRouter-hosted multimodal model** evaluates the audio directly (single-pass, no separate transcription step) against a rubric grounded in `advantage-pr/09-sales-enablement/` (battle cards, demo scripts, objection guide, ROI calculator, distributor rep onboarding). Primary model `nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free` (free, audio→text reasoning); fallback `google/gemini-2.5-flash-lite` (both via OpenRouter, single `OPENROUTER_API_KEY`). Linear curriculum (no Mastery Advantage KST/SRS engine in v1 — deferred to a follow-up track gated on the shared-package governance question). LLM-generated then human-reviewed curriculum. New `SALES_REP` + `SALES_ADMIN` roles. Single-tenant/global (EXEMPT in tenant-registry, like codecamp). Phase 0 extends `AIClient` with `generateObjectFromMedia` (OpenRouterProvider primary + GoogleProvider + MockProvider; OpenAIProvider throws). 9 phases (0–8). Depends on nothing in flight; the storage hardening track is independent.

---

- [x] **Track: Import www-reading-advantage Content & Video Pipeline** *[ARCHIVED]*
  *Link: [./archive/www_content_video_import_20260514/](./archive/www_content_video_import_20260514/)*
  Import blog posts (13 EN + 13 TH), cover images, Thai TikTok videos, and extract the video generation pipeline into a new `@reading-advantage/video-pipeline` monorepo package. Framework code (next-intl, React 19, Tailwind v4) preserved; only content/assets/scripts ported. *Superseded by tracks based on actual app implementation.*

---

### Infrastructure & Shared Packages

- [x] **Track: Dependency Upgrade Hardening and Alignment**
  *Link: [./archive/dependency_upgrade_hardening_20260607/](./archive/dependency_upgrade_hardening_20260607/)*
  Replace the vulnerable root `next@16.0.0` override; align Next/React/Vitest versions; apply reviewed patch/minor upgrades in bounded batches; resolve the Vitest and `react-day-picker` peer conflicts; remove deprecated type stubs; replace unsupported `fluent-ffmpeg`; dedupe the lockfile; and route major AI SDK/Zod/TypeScript/Jest/Zustand/Drizzle/pnpm migrations into dedicated follow-up tracks. Explicitly excludes Prisma 7 because primary-advantage is migrating to Drizzle.
  *Status: COMPLETE — Phases 1–4 done. Next 16.2.9 / React 19.2.7 / Vitest 4.1.8 aligned. react-day-picker v9 migration, ffmpeg-process utility, deprecated stub removal, lockfile freeze all delivered. 7 major-migration backlog tracks spawned. Archived 2026-06-23.*

- [x] **Track: Shared Storage Package — S3-Compatible Abstraction Layer** ⛔ **SUPERSEDED — DO NOT IMPLEMENT**
  *Link: [./archive/storage_s3_compat_20260522/](./archive/storage_s3_compat_20260522/)*
  **Superseded 2026-06-05 by `storage_package_20260603` (audit Track 6)**, which covers the same `packages/storage` `StorageClient` work plus the audit findings (F-102, F-703). This older stub is retained for history only; pick up Track 6 instead.
  Create `packages/storage` (`@reading-advantage/storage`) with a `StorageClient` interface backed by `@aws-sdk/client-s3`. Works with GCS (S3 interoperability), Cloudflare R2, and MinIO (local dev). Replaces duplicated `@google-cloud/storage` usage in reading-advantage and primary-advantage. Backend migration is a config/env-var change only.

- [x] **Track: Connection Pooling**
  *Link: [./archive/connection_pooling_20260522/](./archive/connection_pooling_20260522/)*
  Introduce a transaction-mode pooler (PgBouncer for GCP Cloud Run, or Cloudflare Hyperdrive for Cloudflare) between the app instances and the VPS Postgres; tune the `postgres-js` client (`prepare: false`, reduced `max`); split `DATABASE_URL` (pooled) from `DIRECT_DATABASE_URL` (migrations, `LISTEN/NOTIFY`). Independent of other tracks; prerequisite for the reactive query layer. *Status: COMPLETE 2026-05-25. All 4 phases done. Local docker-compose now runs PgBouncer 1.23.1 alongside postgres (port 6432). `buildPostgresOptions` sets `prepare:false` and env-tunable `max` (default 3). `drizzle.config.ts` + codecamp seed prefer DIRECT_DATABASE_URL with warning-on-fallback. Concurrency verified: 12 simulated app instances × max:3 driving 50 concurrent queries peaked at 8 backend connections (vs estimated 36 unpooled). tech-stack.md documents the topology. Production cutover (cloudbuild.yaml + DIRECT_DATABASE_URL secret) deliberately deferred — fallback keeps prod working.*


- [x] **Track: JSDoc Comments for Shared Packages** (153 functions documented) [commit: 144b161]
  *Link: [./archive/jsdoc_shared_packages_20260530/](./archive/jsdoc_shared_packages_20260530/)*
  Add JSDoc comments to all 154 exported functions across 8 shared packages (domain, api, auth, db, webhooks, ui, auth-client, utils). Uses build-graph to track progress and verify completion. Exported functions first, bottom-up dependency order. *Status: COMPLETE — All 8 phases done. 153 functions documented. All tests pass (domain: 239, auth: 64, api: 94, db: 232). Verification script at scripts/verify-jsdoc.sh. build-graph scan timed out; use `build-graph scan . ./graph.db` to refresh summaries.*
- [x] **Track: AI SDK Major Migration** *(ai_sdk_major_migration)*
  *Link: [./archive/ai_sdk_major_migration/](./archive/ai_sdk_major_migration/)*
  Major migration of `@ai-sdk` packages to the next major version. Covers `generateText`, `streamText`, `embed`, tool calling, structured output, and provider adapters. Coordinated with the internal AI adapter layer in `packages/domain`. *Status: COMPLETE — metadata, tech-stack.md, and review findings from 2026-06-16 resolved. Archived 2026-06-18.*
- [x] **Track: Drizzle 0.45 Major Migration** *(drizzle045_major_migration)*
  *Link: [./archive/drizzle045_major_migration/](./archive/drizzle045_major_migration/)*
  Upgrade Drizzle ORM to 0.45 across the monorepo, update schema definitions and migration format, integrate `drizzle-zod`, generate the marketing tables migration (0021), and reject Prisma 7 in favor of the existing Prisma→Drizzle path. *Status: COMPLETE — Phases 1–4 done; closure records authored; review findings from 2026-06-16 resolved. Archived 2026-06-18.*
- [x] **Track: Jest 30 Major Migration** *(jest30_major_migration)*
  *Link: [./archive/jest30_major_migration/](./archive/jest30_major_migration/)*
  Major migration to Jest 30. Covers new test runner API, configuration changes, snapshot format updates, and module resolution changes. Affects reading-advantage and advantage-games which use Jest for unit tests. *Status: COMPLETE 2026-06-21 (Phase 5 closeout — full-suite and quarantine evidence: `measure/archive/jest30_major_migration/phase-5-full-run.json` totals.suites_run=272=expected_total across 89 reading-advantage / 183 vocabulary-games / 0 reading-advantage-scripts suites; 3 canary suites DragonFlight/DragonRider/CastleDefense quarantined for pre-existing React 19.2.7 act() infinite render loop, NOT a Jest 30 regression; `packages/reading-advantage-scripts` migrated to jest@^30.2.0 with disposition manifest). Archived 2026-06-22.*
- [x] **Track: pnpm 11 Major Migration** *(pnpm11_major_migration)*
  *Link: [./archive/pnpm11_major_migration/](./archive/pnpm11_major_migration/)*
  Major migration from pnpm 8 to pnpm 11. Covers `packageManager` pin, lockfile format v9, workspace config promotion from `package.json#pnpm` to `pnpm-workspace.yaml`, CI SSOT, and hoisted linker. *Status: COMPLETE — pnpm@11.8.0 pinned, lockfile v9.0 regenerated, workspace config promoted, frozen-lockfile + dedupe --check pass, all 4 track contract suites 24/24 green. Full monorepo aggregate gate deferred (pre-existing cross-track failures, not pnpm11 regressions). Archived 2026-06-23.*

#### Backlog Major Migrations (spawned from dependency_upgrade_hardening_20260607)

> The TypeScript 7 card is now the first card of Active Tracks (Daniel, 2026-11-27).

---

### Prisma → Drizzle Migration Program (4 tracks)

- [x] **Track: Prisma → Drizzle Schema Unification**
  *Link: [./archive/prisma_drizzle_schema_unification_20260505/](./archive/prisma_drizzle_schema_unification_20260505/)*
  Track 1 of 4. Audit, port, reshape, and unify all non-auth Prisma models into shared Drizzle schema. Adds domain helpers and parity tests. No controller changes. Unblocks tracks 2–4. *Status: COMPLETE — 6 phases done. 45+ Prisma models classified. Migration 0013. 5 domain modules. 67-test parity suite. 550 total tests green. Completed 2026-05-22.*
- [x] **Track: reading-advantage Controllers — Prisma → Drizzle**
  *Link: [./archive/prisma_drizzle_reading_controllers_20260505/](./archive/prisma_drizzle_reading_controllers_20260505/)*
  Track 2 of 4. Migrate 141 Prisma references across 54 controllers, actions, lib, scripts, pages, and route handlers. Final phase deletes Prisma surface and deps. *Status: COMPLETE 2026-05-23 (reopened + re-closed same day). 9 phases done plus 3 reopened SQL fixes: dashboard-summary-controller unified table/column names (9b7661a), assignment-prediction-service a.created_at (58a356f), query-optimizer parameterized sql binding (0ca2e1b). New jest coverage for all three (PgDialect-rendered SQL assertions). __test__/ suite 11/11 green (194 tests). Build + lint clean. Full app-wide jest still deferred to CI/faster hardware.*
- [x] **Track: science-advantage Non-Auth Prisma → Drizzle** [created: 2026-05-05, completed: 2026-05-26]
  *Link: [./archive/prisma_drizzle_science_controllers_20260505/](./archive/prisma_drizzle_science_controllers_20260505/)*
  Track 3 of 4. Migrate 89 non-auth Prisma references (curriculum, lessons, gamification, classes, attempts, mastery). Deletes generated Zod artifacts and Prisma surface. *Status: COMPLETE — All 65 plan tasks done. Track archived 2026-05-26.*
- [x] **Track: science-advantage Test Infra — Prisma → Drizzle Migration**
  *Link: [./archive/science_test_infra_drizzle_migration_20260523/](./archive/science_test_infra_drizzle_migration_20260523/)*
  Sub-track of Track 3. Replaces `prisma db push --force-reset` in `vitest.setup.ts` with `drizzle-kit migrate` against a dedicated `science_advantage_test` DB; splits unit/integration setup files. Unblocks runtime verification for Track 3 Phases 1+.
- [x] **Track: Prisma → Drizzle Per-Feature Slice Cleanup**
  *Link: [./archive/prisma_drizzle_slice_cleanup_20260505/](./archive/prisma_drizzle_slice_cleanup_20260505/)*
  Track 4 of 4. **Unblocked 2026-05-26** (Tracks 2 & 3 archived). Scope narrowed: cleaned up comment-only Prisma references in reading- and science-advantage `lib/enums.ts`, corrected AGENTS.md doc drift, distilled program lessons, and carved out primary-advantage migration as separate follow-up track. *Status: COMPLETE — FR-1 enums cleaned, FR-2 AGENTS.md corrected, FR-3 tech-debt/lessons-learned updated, FR-4 primary-advantage track created.*

- [x] **Track: primary-advantage Prisma → Drizzle Migration**
  *Link: [./archive/primary_advantage_drizzle_migration_20260526/](./archive/primary_advantage_drizzle_migration_20260526/)*
  Carved out from Track 4. Migrate 56 Prisma-touching files in primary-advantage to Drizzle. Delete `prisma/` directory, `lib/prisma.ts`, and Prisma deps. Port schema to `packages/db/`. Inherits Track 2 shape. Also removes root `package.json` `onlyBuiltDependencies` Prisma entries and lockfile `@prisma/*` on closeout. *Status: COMPLETE — All 10 phases done. 56 Prisma-touching files migrated, prisma/ directory deleted, @prisma/* deps removed, AGENTS.md created, lockfile Prisma-free. Final acceptance PASS. Archived 2026-06-23. **Prisma→Drizzle program complete.***

---

### Review Remediation

- [x] **Track: Proxy Admin/Role Guard Hardening**
  *Link: [./archive/proxy_admin_guard_hardening_20260526/](./archive/proxy_admin_guard_hardening_20260526/)*
  Replace cookie-presence-only auth in `apps/codecamp-advantage/proxy.ts` and `apps/science-advantage/proxy.ts` with role-aware session verification at the edge. Resolves High-severity tech-debt entry (2026-05-15) and extends scope to science-advantage (same vulnerability). *Status: COMPLETE — Phases 0–5 done. Code: 8 codecamp unit + 17 science unit + 6 science integration tests, all green; builds pass for both apps. Phase 4 manual smoke deferred to user.*

- [x] **Track: Last-12-Hour Review Fixes**
  *Link: [./archive/last_12h_review_fix_20260503/](./archive/last_12h_review_fix_20260503/)*
  *Status: COMPLETE — All code/tests/lint complete. Manual verification deferred.*

- [x] **Track: Last-24-Hour Review Remediation** (7/9 main tasks + 9/9 Phase 5 subtasks complete)
  *Link: [./archive/review_remediation_20260502/](./archive/review_remediation_20260502/)*
  *Status: Auth tests, cross-tenant guards, config drift wiring, DB constraints, and Phase 5 review fixes all verified in code. NextAuth vs tRPC decision resolved: moving to simple username/password DB sessions (new track). lessonProgress.lessonId alignment deferred to tech-debt. Manual verification protocols deferred to implementation.*

- [x] **Track: Implement strict data and authorization contracts** (28/28 tasks)
  *Link: [./archive/strict_contracts_20260504/](./archive/strict_contracts_20260504/)*
  *Status: All four phases complete — TenantDB wrapper, branded types, tRPC output contracts, boundary validation. 28 tasks done. Plan archived.*
- [x] **Track: Strict Contracts Review Remediation** (10 tasks)
  *Link: [./archive/strict_contracts_review_20260504/](./archive/strict_contracts_review_20260504/)*
  *Status: Complete. All 10 tasks finished across 4 phases. Tenant scoping fixed, validation/auth gaps closed, 26 new tests added, BOM removed. Pre-existing test/type issues in auth/api noted for separate tracks.*
- [x] **Track: May 5 Review Remediation** (23/24 tasks)
  *Link: [./archive/remediation_20260505/](./archive/remediation_20260505/)*
  *Status: Complete. 23/24 tasks done (API test backfill deferred). Domain: 83/83 tests (+13 new). Auth: 64/64 tests. Security/auth gaps fixed, logic bugs resolved, TenantDB edge cases hardened.*

- [x] **Track: Codecamp Review Remediation**
  *Link: [./archive/codecamp_review_remediation_20260515/](./archive/codecamp_review_remediation_20260515/)*
  *Status: COMPLETE — All 5 High, 10 Medium, 12 Low findings resolved. Security (adminProcedure, prompt injection hardening, role stripping), architecture (domain chat context, bounded rate limiter), data integrity (JSONB guards, duplicate prevention, prerequisite gap handling), UI/UX (ARIA labels, disabled Link, HTTPS clone), and test coverage (github-client tests, SSRF defense).*
- [x] **Track: Migration Review Remediation** *(migration_review_remediation_20260616)*
  *Link: [./archive/migration_review_remediation_20260616/](./archive/migration_review_remediation_20260616/)*
  Chore track that addresses the open items from the 2026-06-16 reviews of `ai_sdk_major_migration` and `drizzle045_major_migration`: metadata status fixes, stale stash cleanup, version-pin normalization, marketing migration generation, check-types fixes, tech-stack.md rows, and Phase 4 closure records. *Status: COMPLETE — all 6 phases done. Archived 2026-06-18.*

---

- [x] **Track: TenantDB Proxy Hardening & Honest Coverage**
  *Link: [./archive/tenant_db_proxy_hardening_20260609/](./archive/tenant_db_proxy_hardening_20260609/)*
  *Status: COMPLETE — All 6 phases done. Table classification registry (20 FLAT, 4 EXEMPT, 45 REFERENTIAL). Fail-closed proxy with TenantScopeError. Join classification (FR-4). Insert .values() enforcement (FR-5). 9 domain files migrated to unscoped(). Honest coverage test (FR-6). AGENTS.md documented. 276 domain tests pass.*

---

- [x] **Track: Auth Security Hardening**
  *Link: [./archive/auth_security_hardening_20260611/](./archive/auth_security_hardening_20260611/)*
  Close 11 security and correctness gaps identified in the June 2026 `packages/auth` review: session token hashing (FR-1), `assertTenantAccess` order bug (FR-2), `rehashOnLogin` provider filter (FR-3), username-enumeration timing oracle (FR-4), DB-error rate-limit poisoning (FR-5), unauthenticated register endpoint (FR-6), missing password reset + session revocation (FR-7), unpopulated session metadata (FR-8), missing login/reset audit events (FR-9), session cap (FR-10), impersonation env-var gate (FR-11). Scoped to username/password flow only.
  **Extended 2026-06-11** with the `packages/auth-client` audit: login response missing required `AuthUser` fields hidden by `as` cast (FR-12), mount-session-check/login race (FR-13), logout swallowing server failure (FR-14), state-derivation + dependency hygiene (FR-15), and aligning `register()`/reading-advantage signup with the FR-6 gate (FR-16).
  *Closed 2026-06-12 by `post_24h_audit_remediation_20260612` Phase 2: session cap hardened (non-expired count), Session type cleaned (token removed), deleteSession uses returning(), audit events logged, handleResetPassword single requireRole + credential check, handleRegister instanceof AuthError, crypto test timeout increased, role casts replaced with typed Role.*


- [x] **Track: DB Migration Ledger Integrity + Hardening** ⚠️ **Critical**
  *Link: [./archive/db_migration_ledger_20260611/](./archive/db_migration_ledger_20260611/)*
  June 2026 `packages/db` audit. **Critical:** `_journal.json` `when` stamps are non-monotonic (idx 3–8, 13, 14, 17 carry 2025-era epochs; 0010/0011 share one stamp; 0018 unregistered) and drizzle-orm 0.44.7 applies a migration only when its stamp is strictly greater than the last applied ledger row — so existing DBs **silently skip** 0011/0013/0014/0015/0017. Fresh DBs apply everything, hiding the bug from dev/CI. This is the db-side root cause of the June 8 production incident (tech-debt P0). Fix: re-stamp journal (FR-1), journal-integrity test (FR-2), ledger doctor report/repair script (FR-3), codecamp cloudbuild deploy gate (FR-4), snapshot refresh so `drizzle-kit generate` is safe again (FR-5). Plus hardening: ESM `.js` import extensions so dist loads outside bundlers (FR-6), `DATABASE_URL` fail-fast + privileged-fallback warning (FR-7), `sessions(user_id, expires_at)` indexes (FR-8), seed-data subpath export + dead `shutdown.ts` removal (FR-9).
  *Closed 2026-06-12 by `post_24h_audit_remediation_20260612` Phase 1: journal re-stamped (monotonic), 0019/0020 registered, doctor script implemented, ESM .js extensions added, env guards added, sessions indexes migration, barrel hygiene done, 4/6 Phase-2 Red tests pass Green (2 need live PG).*

- [x] **Track: codecamp-advantage — Progress Monotonicity**
  *Link: [./archive/codecamp_progress_monotonicity_20260611/](./archive/codecamp_progress_monotonicity_20260611/)*
  *Status: COMPLETE — Diagnosed `codecamp-exercise-vitest` PR #1, repaired Pkalakorn's production progress, made completed progress monotonic, and deployed production-matched hotfix build `99666d94-a6ce-4a0e-9e55-134d6898e513`.*

- [x] **Track: codecamp-advantage — Production QA/QC Testing**
  *Link: [./archive/codecamp_qa_prod_20260517/](./archive/codecamp_qa_prod_20260517/)*
  *Status: COMPLETE — 13 phases delivered (Phases 1–13 incl. Phase 8.5 deployment gate). 43 plan tasks complete with commit SHAs. Accumulated security/observability/cache fixes deployed via Cloud Build `e3ed0c01`. Final acceptance audit passed (status=pass, findings=[]). Production readiness report at `report.md` records launch decision = **no-go** pending two credential/fixture-gated P0 integration probes (live OpenRouter AI tutor with credentialed account; GitHub PR review keystone E2E). 3 P1 follow-up tracks filed: `codecamp_perf_warm_dashboard_20260608`, `codecamp_asset_render_blocking_20260608`, `codecamp_infra_cold_start_20260608`. Alert policy artifact captured in `measure/alerts.md`.*

- [x] **Track: codecamp-advantage — Asset Render-Blocking Fix**
  *Link: [./archive/codecamp_asset_render_blocking_20260608/](./archive/codecamp_asset_render_blocking_20260608/)*
  *Status: COMPLETE — Post-build manifest patch strips Next.js 16's unconditional nomodule polyfill from build-manifest.json. 9 commits. Live prod probe confirms 0 render-blocking scripts on /en/ and /th/. Archived 2026-06-23.

- [x] **Track: Post-24h Audit Remediation**
  *Link: [./archive/post_24h_audit_remediation_20260612/](./archive/post_24h_audit_remediation_20260612/)*
  High-priority cleanup of issues found in the 24-hour commit audit: rescue the uncommitted db-migration-ledger Phase-3 Green WIP; harden auth session cap, token typing, audit fire-and-forget, and reset-password logic; remove skipped stub tests and source-level regex tests; stabilize the codecamp_review_ai_consolidation Phase-6 acceptance test and de-brittle closeout bookkeeping tests; verify the warm-dashboard optimization in production; resolve long-lived stashes and generated-artifact hygiene.
  *Status: COMPLETE — All 6 phases closed. Phase 1 rescued db-ledger WIP (commits `4d73a926`, `6891639e`, `5215d944`, `c080e2c2`, `b3f6324a`, `ccad56d7`). Phase 2 hardened auth session cap, token type, reset-password (commit `5f23a9cb` + `920ff302`); 161/161 packages/api tests pass. Phase 3 stabilized closeout test brittleness (commit `88053907` + `cc72b786`); 78/78 webhooks tests pass. Phase 4 completed codecamp progress cleanup (commit `b3f6324a`); warm-dashboard deferred to `codecamp_perf_warm_dashboard_20260608` per Task 23 [~]. Phase 5 resolved stashes + gitignore + registry (commit `285927e4`); `stash@{0}` dropped as superseded. Phase 6 final verification — 630/4 db, 385/35 auth (pre-existing PG/DIRECT_DATABASE_URL failures out of scope, owned by `audit_log_retention_dsar_20260605` + `db_migration_ledger_20260611`), 162/0 api, 78/0 webhooks. All 4 packages pass check-types and build. Phase 6 closeout report at `phase6-closeout-report.md`; checkpoint SHA `57071c94`. Final acceptance audit passed 2026-06-23. Archived 2026-06-23.*

- [x] **Track: 72h Review Findings Remediation** ⚠️ **High Priority**
  *Link: [./archive/review_findings_remediation_20260624/](./archive/review_findings_remediation_20260624/)*
  *Status: COMPLETE — All 8 phases (0-7 + final acceptance) closed. Phases 0-2 in the prior partial-closeout commit `1ef15034`; Phases 3-7 completed in this run (commits `d63c1831`, `1fd1e3c8`, `cea2b69b`, `5683836d`, `4a490730`). All 13 ACs verified: chat authz (AC-1), studentModel dedup (AC-2), new-generator await + correctAnswer filter (AC-3), roleplay excerpts + storage integrity (AC-4), error cause propagation (AC-5), permission DRY (AC-6), rate-limit decision banner (AC-7), chat Zod (AC-8), lessons-learned test-gaming (AC-9), route-level tests for sales (AC-10), session cap + race-safety (AC-11), model behavioral coverage (AC-12), marketing brittle-cleanup (AC-13). Test counts: sales-advantage 13 passed, primary-advantage 43 passed, @reading-advantage/auth session 18 passed, @reading-advantage/domain sales 2 new + 313 prior = 315 passed (3 pre-existing tenant-coverage failures unchanged), marketing 128 passed (1 pre-existing phase-3 adversarial failure unchanged). Archived 2026-06-24.*
  Remediation of all defects/quality issues from the code-level review of the last 72h of commits (2026-06-21 → 06-24), across the drizzle migration, sales-advantage MVP, video pipeline, post-24h, and observability tracks. **Security:** `/api/chat` enforces session but not `sales:chat` authz — any authenticated user from any app can consume the AI coach; the route bypasses the existing `assertCan` domain path (FR-1; roleplay-attempts/lesson-complete are already gated via domain `assertCan`). **Correctness:** `studentModel.getStudents` `leftJoin` fan-out yields duplicate students + a `totalCount` that disagrees with the list (FR-2, audit sibling models); `new-generator.ts` `db.transaction(...)` is fire-and-forget and `correctAnswer:0` fallback persists a wrong answer key (FR-3); roleplay evaluation runs with empty `excerpts:[]` and persists a storage key even when upload failed (FR-4). **Quality:** evaluator swallows error causes (FR-5), sales permission mapping duplicated (FR-6), rate limiter is in-memory per-process (FR-7), chat input shape unvalidated/injectable (FR-8), plus a lessons-learned entry on test-gaming (AC-9, ref `920ff302`→`019b9d83`). **Test alignment** (from the 72h test review — every confirmed defect lives in an untested route/integration layer): route-level tests for the sales surface which has zero route/component tests (FR-9), session cap + transaction race-safety tests that don't exist today (FR-10), behavioral smoke tests for the migrated models whose `.mjs` gate is artifact/residue-only (FR-11), and pruning brittle file-existence/source-regex/CSS-literal assertions in the marketing suite (FR-12).*

- [x] **Track: Monorepo Feature Review Masterplan**
  *Link: [./archive/monorepo_feature_review_masterplan_20260626/](./archive/monorepo_feature_review_masterplan_20260626/)*
  *Status: COMPLETE — Planning-only masterplan defining the graph-backed review protocol, taxonomy, child-track set, and closeout criteria. 34 plan tasks done, 11 child review tracks created. Final acceptance pass. Archived 2026-06-26.*

---

- [x] **Track: Review-Findings Follow-up (test-altitude + FR-2 correctness)**
  *Link: [./archive/review_findings_followup_20260626/](./archive/review_findings_followup_20260626/)*
  Closes the gaps from the 2026-06-26 in-depth review of `review_findings_remediation_20260624`: (FR-1) paginate `getStudents` by distinct student not joined row; (FR-2) PGlite in-process Postgres harness + real behavioral tests for migrated primary-advantage models; (FR-3) caller-level await guard for `generateArticleNew`; (FR-4) unit tests for `extractCanonicalSourceExcerpts` / `getRoleplayEvaluationContext`. Prior track marked AC-2/AC-12 ✓ but evidence did not support them; deferred real-test-DB work encoded here per the no-deferring-blockers rule.




- [x] **Track: Primary Student Login** *Link: [./tracks/primary_student_login_20261003/](./tracks/primary_student_login_20261003/)*
  Teacher-started code, name list, picture password, QR card, username/password, auth strength. Merged into primary-parity-integration at 0c26f7fb6 (2026-10-05). Blocked: 25-student browser run (low memory; owner go-ahead), QA timing check.


- [x] **Track: Primary Class Books and Teacher Lesson Support** (phases 0-5 done; merge to integration pending) *Link: [./tracks/primary_teacher_books_lesson_support_20261003/](./tracks/primary_teacher_books_lesson_support_20261003/)*
  Book-to-class assignment, progress grid, 13-step guide, rehearsal, answer keys. Phases 0-5 done on primary/lane-de-teacher-books (2026-10-05, head 437eafe5f); open: browser walk-through, teaching-game demo ports. Merge after the Lane C gates.
















---


---


---

---


---


---


---


---


---


---


---


---


---


---


---


---


---


---

---

- [x] **Track: Bind the traffic sources to the release commit** — *created 2026-11-08, archived 2026-11-09*
  *Link: [./archive/sales_traffic_source_binding_20261108/](./archive/sales_traffic_source_binding_20261108/)*
  *Bind the uploaded source of the traffic files of sales-advantage (Phase 1) and of accounts, accounting, codecamp-advantage, marketing, and primary-advantage (Phase 2) to _RELEASE_COMMIT_SHA before the first source-reading step (Review B finding F4 of per_app_cicd_20261107).*
  *Status: completed (final acceptance r2 PASS at 613cba7fa, 2026-11-09; Phase 1 checkpoint 7c11aa22c, Phase 2 checkpoint 4c34987ca; adversarial Phase 1 rejected 33 of 33 mutants, Phase 2 rejected 10 of 10) | Chore, security fix of Review B finding F4 (per_app_cicd_20261107) | 2 phases: sales-advantage (Phase 1), accounts, accounting, codecamp-advantage, marketing, primary-advantage (Phase 2); shared script scripts/ci/verify-traffic-source.sh | Gates six apps: task 2.3h of per_app_cicd_20261107 for the five apps other than primary-advantage, task 2.3c for primary-advantage; the live traffic proofs stay `deferred:daniel` in per_app_cicd_20261107 tasks 2.3h and 2.3c*
