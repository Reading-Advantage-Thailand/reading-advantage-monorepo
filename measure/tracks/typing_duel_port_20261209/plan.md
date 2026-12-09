# Plan — Typing Duel port

Source: PM 2026-12-09 18:45. Forge task TD-PORT (game_typing_duel_20261009). Forge note: ../advantage-forge/docs/apk-port.md lines 345-358 (read only; write nothing in Forge).

Why: The game typing-duel is built in Forge. The monorepo copy waits for this port. The higher-ranked cards are closed.

Rules: One pull request. No deploy; the team deploys. The memory-field follow-up in the Forge note is not part of this card. No secret value is written. Commit headers carry (track_id: typing_duel_port_20261209).

Gates: Light card, code change, lightest gates. Red and Green use different families. Review A uses a family other than the maker (Green). Each role takes its exact ra-quota pick route.

Done when: One pull request, CI green, the games tests and qc/run.mjs pass with typing-duel in the list. Record the sha on the card.

## Phase 1

- [x] 1.1 Red: write the failing checks. Cover: qc/run.mjs ALL holds typing-duel; src/typing-duel and tests/typing-duel exist in packages/game-cartridges-3d; port-game.mjs --check against ../advantage-forge reports no drift for typing-duel. Evidence: targeted Vitest command failed 7/7 on missing port and registrations; port check found 35 missing files. Green hand-adds qc/run.mjs ALL, package exports, registry entry, and GAME_STRINGS catalog; no separate asset registration. Role gate passed 2026-12-09 (Red log: measure/runs/typing_duel_port_20261209/mid-red-d5253dd.log). Test commit: `494bdae`
- [~] 1.2 Green: run node scripts/port-game.mjs ../advantage-forge typing-duel in packages/game-cartridges-3d, add typing-duel to ALL in qc/run.mjs, and add what the other games need (index, catalog, assets) as the other ports did. Make the Red checks pass. Route status 2026-12-09: the green pick excluding the Red family (openai) gives no route (exit 3); the tinsel route is not available; the muse route hit a usage limit. The orchestrator runs the pick again at each board check and starts Green on the first route it prints. No other step waits on this task.
- [ ] 1.3 Review A (correctness), on a family other than Green.
- [ ] 1.4 Open one pull request, wait for CI green, run the games tests and qc/run.mjs, and record the sha here.
- [ ] 1.5 Close the card and archive it with git mv to measure/archive/.
