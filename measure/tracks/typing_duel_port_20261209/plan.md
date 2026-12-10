# Plan — Typing Duel port

Source: PM 2026-12-09 18:45. Forge task TD-PORT (game_typing_duel_20261009). Forge note: ../advantage-forge/docs/apk-port.md lines 345-358 (read only; write nothing in Forge).

Why: The game typing-duel is built in Forge. The monorepo copy waits for this port. The higher-ranked cards are closed.

Rules: One pull request. No deploy; the team deploys. The memory-field follow-up in the Forge note is not part of this card. No secret value is written. Commit headers carry (track_id: typing_duel_port_20261209).

Gates: Light card, code change, lightest gates. Red and Green use different families. Review A uses a family other than the maker (Green). Each role takes its exact ra-quota pick route.

Done when: One pull request, CI green, the games tests and qc/run.mjs pass with typing-duel in the list. Record the sha on the card.

## Phase 1

- [x] 1.1 Red: write the failing checks. Cover: qc/run.mjs ALL holds typing-duel; src/typing-duel and tests/typing-duel exist in packages/game-cartridges-3d; port-game.mjs --check against ../advantage-forge reports no drift for typing-duel. Evidence: targeted Vitest command failed 7/7 on missing port and registrations; port check found 35 missing files. Green hand-adds qc/run.mjs ALL, package exports, registry entry, and GAME_STRINGS catalog; no separate asset registration. Role gate passed 2026-12-09 (Red log: measure/runs/typing_duel_port_20261209/mid-red-d5253dd.log). Test commit: `494bdae`
- [x] 1.2 Green: ran `node scripts/port-game.mjs /home/daniebo/Desktop/advantage-forge typing-duel` in packages/game-cartridges-3d; added typing-duel to ALL in qc/run.mjs; added the package exports, registry imports/entry/loader, and GAME_STRINGS entry. The kit lacked Forge modules the port needs, so commit `d37ccfa3` syncs them (sim deepCopy, factory mode-switch types, host briefing mode switch, audio chibi bus, view2d card updates, and the missile-defense/chapel/library-furniture pack tables). Port commit: `6e4674f`. Targeted Red command 7/7 passed; package tests 140/140 files passed; check-types and lint clean; port-game --check reports no drift; qc/run.mjs typing-duel ran ok in headless Chromium (no dev server needed). Two primary-advantage catalog tests now fail by design (count 28 needs 29; typing-duel has no pitch text in the five locale catalogs) — see the Green run log; the pitch text needs owner input. Review A fixes: `0c6b1ac` keeps monorepo GAME_LOADS for unported games; mode switch and turn cover are wired in `114a598`. Follow-up adds the typing-duel pitch in five locales and the playable count 29: `31e3309`

## Phase 2

- [x] 1.3 Review A (correctness), on a family other than Green. Review A round 2 PASS on c048d60 (minimax-cn-coding-plan/MiniMax-M3.1-Flash, run_id 9844); result measure/runs/typing_duel_port_20261209/review-a-c048d60.json. Open non-blocking: F5 no kit test for modeSwitch/turnCoverBelow; F6 scene.test.ts needs the classic TypeScript API (TypeScript 7.0.2 on a fresh install; known, Forge owns it).
- [x] 1.3a Daniel approves the Thai pitch of typing-duel (messages/th.json, key LessonGames.pitch.typing-duel). Page: https://docs.google.com/document/d/1eQYU5efmg13hQ-Rd_CQGob4yqVHqPn8FxUVYKorVueo/edit . Only the merge of the pull request waits for this word; no other task waits. Approved by Daniel on 2026-12-10 04:52 ICT: Google Task bjU1UXcyUHk5d19kcDJzOA (title Approve, a subtask of Task SU1NN1JXQ3M4d1E0ajZtOQ). The Thai in messages/th.json stays as on the Drive page.
- [~] 1.4 Open one pull request, wait for CI green, run the games tests and qc/run.mjs, and record the sha here. The merge waits for task 1.3a.
  - `3c8b5798e` refreshes the V2 manifest pins after the port. The regeneration ran `pnpm architecture:pin:refresh --acknowledge` in a clean worktree at `043a445cd`; the clean worktree `pnpm architecture:check --skip-input-snapshot-pin --policy v2` exited 0. Only `analyzerInputSnapshotSha256`, `reportSha256s` and `reviewSubjectSha256` changed. The CI rerun is still pending, so 1.4 stays `[~]`.
  - `60be72977` sends the ported typing-duel scene test through the `typescript5` alias (TypeScript 5.9.3) so a fresh frozen install on TypeScript 7.0.2 passes. Clean worktree at `60be72977`: frozen install, kit and cartridges build, 140/140 files and 2144 tests, check-types, lint, Red test 7/7, port `--check`, `qc/run.mjs typing-duel`, and `architecture:check --skip-input-snapshot-pin --policy v2` all pass. Task 1.4 stays `[~]`; the CI rerun is pending.
  - `ec7640722` refreshes `analyzerInputSnapshotSha256` (and the derived `reviewSubjectSha256`) because the `typescript5` devDependency edits the hashed `package.json`. In a clean worktree the full `architecture:check --policy v2` and the CI `--skip-input-snapshot-pin` check both pass. Only `packages/architecture-enforcement/src/config/analyzer-reconciliation.v2.json` changed.
  - G7.1 approved by the PM on 2026-12-10 06:40: packages/game-cartridges-3d is the fifth typescript5 alias owner, for the typing-duel scene test only.
  - `335e40953` raises the package test and hook timeout to 30 s for the ported typing-duel tests, which cold-import the whole game on a loaded CI runner; the M108 mode-labels test no longer times out. Clean worktree at `335e40953`: 140/140 files and 2144 tests, check-types, lint, port `--check`, resolution gate, and `architecture:check` pass; `b6200ec15` refreshes the V2 input pin because `vitest.config.ts` is analyzed. Task 1.4 stays `[~]`; the CI rerun is pending.
- [ ] 1.5 Close the card and archive it with git mv to measure/archive/.
