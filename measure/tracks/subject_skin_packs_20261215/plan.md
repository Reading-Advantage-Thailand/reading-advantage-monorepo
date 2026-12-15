# Implementation Plan: Subject skin packs (Math, Zhongwen)

Track ID: `subject_skin_packs_20261215`. Type: feature. Lane: standard. See [spec.md](./spec.md).
Test strategy: [test-strategy.md](./test-strategy.md).

Run every command from the repository root. Run every build, server and long test through the heavy
helper: `node /home/daniebo/.local/share/pnpm/store/v11/links/@openchamber/web/2.10.0/5f31851e9061949e9802c10c880165ba38cda8e6ef97461529076cc47235ecf3/node_modules/@openchamber/web/build/bin/heavy.cjs wait "<label>"` then the same helper with `claim TICKET -- <command>`.
Write the failing test before the code. Record each Red failure before its Green task.

A task that waits for the Forge wave 1 art carries `[b]` and `deferred:forge`. A deferred line
names its own task id. When the art lands, the line becomes `[x]` and cites the commit sha of the
commit that holds the result.

The spec names the pack contract, the shared files and the mount points. This plan names the tasks
that change them.

## Production files

Paths start at `apps/primary-advantage/` unless the row says otherwise.

| File | Task | Duty |
| --- | --- | --- |
| `lib/rpg/subject-packs/schema.ts` | 2.1 | The Zod contract of a pack |
| `lib/rpg/subject-packs/math.ts` | 2.2 | The Math mappings, the bands, the boss, the progress |
| `lib/rpg/subject-packs/zhongwen.ts` | 2.2 | The Zhongwen mappings, the bands, the boss, the progress |
| `lib/rpg/subject-packs/step-bands.ts` | 2.2 | The four band shapes, shared by both packs |
| `lib/rpg/subject-packs/tones.ts` | 2.2 | The five tone colours and their marks |
| `lib/rpg/subject-packs/loader.ts` | 2.3 | The resolver of a place and an item, with the fallback |
| `lib/rpg/subject-pack-flag.ts` | 2.4 | The preview flag, read from the server environment |
| `components/rpg/scene.tsx` | 3.1 | The optional pack backdrop pair and the pack id |
| `components/rpg/item-icon.tsx` | 3.1 | The optional pack item path |
| `components/subjects/step-band.tsx` | 3.5 | The band of one step: colour, shape, number |
| `components/subjects/math/work-surface.tsx` | 3.2 | The flat work surface, outside the skin |
| `components/subjects/zhongwen/script-stack.tsx` | 3.3 | The script stack and its two toggles |
| `components/subjects/zhongwen/word-card.tsx` | 3.4 | The word card and its tone colour |
| `components/subjects/math/bridge-progress.tsx` | 3.6 | The bridge on the Math home |
| `components/subjects/zhongwen/painted-signs.tsx` | 3.6 | The painted signs on the Zhongwen home |
| `styles/subjects.css` | 3.2, 3.3, 3.4, 3.5 | The pack styles, the font rules, the `subject-` prefix |
| `components/lesson/task/task-work-surface.tsx` | 3.2 | The new lesson task that mounts the work surface |
| `components/lesson/task/index.ts` | 3.2 | The export of the new task |
| `components/lesson/lesson-progress-bar.tsx` | 3.2 | The branch that renders the new task |
| `components/lesson/task/task-reading.tsx` | 3.3 | The mount of the script stack |
| `components/lesson/games/lesson-flashcard-game.tsx` | 3.4 | The mount of the word card |
| `components/lesson/lesson-step-rail.tsx` | 3.5 | The mount of the step band |
| `packages/domain/src/primary-home/contracts.ts` | 3.6 | The count of finished lessons in the home contract |
| `packages/domain/src/primary-home/home.ts` | 3.6 | The query that counts the finished lessons |
| `packages/domain/src/primary-quest/templates.ts` | 3.7 | The Ink Blot template |
| `app/[locale]/(student)/student/home/page.tsx` | 3.8 | The pack progress on the student home |
| `app/[locale]/(student)/student/lesson/[id]/page.tsx` | 3.8 | The pack backdrop of the lesson step |
| `app/[locale]/(student)/student/games/(catalog)/page.tsx` | 3.8 | The pack backdrop of the games screen |
| `public/rpg/subjects/math/` | 3.11 | The Math art of wave 1, written by the sync |
| `public/rpg/subjects/zhongwen/` | 3.11 | The Zhongwen art of wave 1, written by the sync |
| `public/rpg/kit/boss/ink-blot-front.webp` | 3.11 | The Ink Blot boss front, written by the sync |
| `public/rpg/subjects/zhongwen/fonts/` | 3.12 | The two subset files and their OFL text files |
| `public/rpg/skin.json` | 3.11 | The manifest entries, written by the sync |
| `docs/primary-rpg-skin.md` | 4.3 | The pack sections of the design authority |

## Test files

| File | Task | Duty |
| --- | --- | --- |
| `lib/rpg/__tests__/subject-pack-schema.test.ts` | 2.1 | The contract rejects an unknown place, a bad tone colour and a missing field |
| `lib/rpg/__tests__/subject-pack-data.test.ts` | 2.2 | The mappings, the four bands, the tone table, the boss and the progress of both packs |
| `lib/rpg/__tests__/subject-pack-loader.test.ts` | 2.3 | The fallback to the shared place of the base skin |
| `lib/rpg/__tests__/subject-pack-flag.test.ts` | 2.4 | The default is off, and an unknown value reads as off |
| `components/rpg/__tests__/pack-scene.test.tsx` | 3.1 | The scene takes a pack backdrop and keeps the base place |
| `components/subjects/math/__tests__/work-surface.test.tsx` | 3.2 | The work surface holds no skin decoration |
| `components/subjects/zhongwen/__tests__/script-stack.test.tsx` | 3.3 | The hanzi box never moves on a toggle |
| `components/subjects/zhongwen/__tests__/word-card.test.tsx` | 3.4 | The tone colour stays on the word card |
| `components/subjects/__tests__/step-band.test.tsx` | 3.5 | The band holds the colour, the shape and the number |
| `packages/domain/src/__tests__/primary-home.test.ts` | 3.6 | The home contract counts the finished lessons |
| `components/subjects/__tests__/home-progress.test.tsx` | 3.6 | One span per finished lesson, one sign per finished lesson |
| `packages/domain/src/primary-quest/__tests__/templates.test.ts` | 3.7 | The roster holds the Ink Blot template |
| `__tests__/subject-skins/subject-pack-wiring.test.tsx` | 3.8 | The three student pages ask the loader for a backdrop, and the flag gates them |
| `__tests__/subject-skins/flag-off-identity.test.tsx` | 3.9 | The student pages render the baseline markup with the flag off |
| `__tests__/subject-skins/thai-slot-scan.test.ts` | 3.10 | The new files hold no Thai character |
| `__tests__/subject-skins/skin-manifest.test.ts` | 3.11 | The manifest and the pack art tree agree, and no file comes from the ElvGames library |

Every `.tsx` test file starts with `// @vitest-environment jsdom`.

## Phase 1: Baseline and strategy

- [ ] Task 1.1: Record the unchanged skin manifest, its consumers, its tests and its sizes, and the three baseline pages. Files: `measure/tracks/subject_skin_packs_20261215/baseline.md`, `measure/tracks/subject_skin_packs_20261215/baseline/home.html`, `measure/tracks/subject_skin_packs_20261215/baseline/lesson.html`, `measure/tracks/subject_skin_packs_20261215/baseline/games.html`. Check: `baseline.md` names the consumer list (the manifest has no runtime loader, and `lib/rpg/places.ts` holds the paths), the test commands, the manifest size (2960 lines, 66898 bytes, 244 entries), the file count of `public/rpg/`, the stylesheet links of each baseline page, and the three HTML files hold the page markup of the home, the lesson step and the games screen before any change. `git status --porcelain apps/primary-advantage` prints nothing.
- [ ] Task: Measure - User Manual Verification 'Phase 1: Baseline and strategy' (Protocol in workflow.md)

## Phase 2: Data and loader

- [ ] Task 2.1: Write the pack contract. Files: `lib/rpg/subject-packs/schema.ts`, `lib/rpg/__tests__/subject-pack-schema.test.ts`. Check: `pnpm --dir apps/primary-advantage exec vitest run subject-pack-schema` exits 0, and the test rejects a pack with an unknown place, a tone colour outside the tone table, a band with an unknown shape, a boss without an art key and a pack with a missing field.
- [ ] Task 2.2: Write the data of both packs. Files: `lib/rpg/subject-packs/math.ts`, `lib/rpg/subject-packs/zhongwen.ts`, `lib/rpg/subject-packs/step-bands.ts`, `lib/rpg/subject-packs/tones.ts`, `lib/rpg/__tests__/subject-pack-data.test.ts`. Check: `pnpm --dir apps/primary-advantage exec vitest run subject-pack-data` exits 0, and the test asserts that every mapping key is a place of `PLACES` or a named pack place, that the Math wave 1 mappings are `market-square`, `carpenter-yard` and `counting-house`, that the Zhongwen wave 1 mappings are `shophouse-lane`, `sign-shop` and `fresh-market`, that both packs hold the four shapes circle, triangle, square and hexagon, that the family names match the theme files, that the five tone colours match the Zhongwen tone table, and that every label of a pack is a `[TH: ...]` slot or an English placeholder.
- [ ] Task 2.3: Write the loader with the fallback. Files: `lib/rpg/subject-packs/loader.ts`, `lib/rpg/__tests__/subject-pack-loader.test.ts`. Check: `pnpm --dir apps/primary-advantage exec vitest run subject-pack-loader` exits 0, and a pack without a mapping for `shrine` resolves to the base `shrine` backdrop pair, and the resolver returns the base place with the pack id.
- [ ] Task 2.4: Write the preview flag. Files: `lib/rpg/subject-pack-flag.ts`, `lib/rpg/__tests__/subject-pack-flag.test.ts`. Check: `pnpm --dir apps/primary-advantage exec vitest run subject-pack-flag` exits 0, and an unset `SUBJECT_SKIN_PACK` and an unknown value both read as `off`.
- [ ] Task: Measure - User Manual Verification 'Phase 2: Data and loader' (Protocol in workflow.md)

## Phase 3: Components

- [ ] Task 3.1: Give the shared scene and the shared icon a pack path. Files: `components/rpg/scene.tsx`, `components/rpg/item-icon.tsx`, `components/rpg/__tests__/pack-scene.test.tsx`. Check: `pnpm --dir apps/primary-advantage exec vitest run pack-scene` exits 0, and the test asserts that the scene renders the pack backdrop pair when the prop is set, that `data-place` keeps the base place, that the scene renders the base backdrop when the prop is unset, and that the icon takes the pack path.
- [ ] Task 3.2: Build the Math flat work surface, outside the skin, and mount it in a lesson task. Files: `components/subjects/math/work-surface.tsx`, `components/lesson/task/task-work-surface.tsx`, `components/lesson/task/index.ts`, `components/lesson/lesson-progress-bar.tsx`, `styles/subjects.css`, `components/subjects/math/__tests__/work-surface.test.tsx`. Check: `pnpm --dir apps/primary-advantage exec vitest run work-surface` exits 0, and the test asserts that the surface holds no `cq-` class, that its background is the cream token, that it renders inside `.cq-content` and outside every `.cq-panel`, and that the task file mounts the surface.
- [ ] Task 3.3: Build the Zhongwen script stack and mount it in the reading task. Files: `components/subjects/zhongwen/script-stack.tsx`, `components/lesson/task/task-reading.tsx`, `styles/subjects.css`, `components/subjects/zhongwen/__tests__/script-stack.test.tsx`. Check: `pnpm --dir apps/primary-advantage exec vitest run script-stack` exits 0, and the test compares the hanzi markup before and after the pinyin toggle and before and after the gloss toggle, asserts that a hidden layer keeps `visibility: hidden` and never takes `display: none`, asserts that the reading column holds no `cq-` class, and asserts that the reading task mounts the stack.
- [ ] Task 3.4: Build the word card with the tone colour and mount it in the flashcard game. Files: `components/subjects/zhongwen/word-card.tsx`, `components/lesson/games/lesson-flashcard-game.tsx`, `styles/subjects.css`, `components/subjects/zhongwen/__tests__/word-card.test.tsx`. Check: `pnpm --dir apps/primary-advantage exec vitest run word-card` exits 0, and the test asserts that the card holds the tone colour of its tone, that a reading text render holds no tone colour, and that the flashcard game mounts the card.
- [ ] Task 3.5: Build the step band and mount it in the step rail. Files: `components/subjects/step-band.tsx`, `components/lesson/lesson-step-rail.tsx`, `styles/subjects.css`, `components/subjects/__tests__/step-band.test.tsx`. Check: `pnpm --dir apps/primary-advantage exec vitest run step-band` exits 0, and the test asserts that the band holds the colour, the shape and the step number of its family, and that the rail mounts the band for the open step.
- [ ] Task 3.6: Count the finished lessons in the home contract and build the home progress of both packs. Files: `packages/domain/src/primary-home/contracts.ts`, `packages/domain/src/primary-home/home.ts`, `packages/domain/src/__tests__/primary-home.test.ts`, `components/subjects/math/bridge-progress.tsx`, `components/subjects/zhongwen/painted-signs.tsx`, `components/subjects/__tests__/home-progress.test.tsx`. Check: `pnpm --dir packages/domain test` exits 0, and the test asserts that the home contract holds the count of the finished assignments of the student. `pnpm --dir apps/primary-advantage exec vitest run home-progress` exits 0, and the test asserts one bridge span and one painted sign per finished lesson, up to fourteen.
- [ ] Task 3.7: Add the Ink Blot template to the quest roster. Files: `packages/domain/src/primary-quest/templates.ts`, `packages/domain/src/primary-quest/__tests__/templates.test.ts`. Check: `pnpm --dir packages/domain test` exits 0, and the test asserts that the roster holds a template whose boss art key is `ink-blot` and whose Thai copy holds an English placeholder. `pnpm --dir apps/primary-advantage exec vitest run subject-pack-data` exits 0, and the Zhongwen pack data holds no `dragon-fire` key.
- [ ] Task 3.8: Wire the packs into the three student pages behind the flag. Files: `app/[locale]/(student)/student/home/page.tsx`, `app/[locale]/(student)/student/lesson/[id]/page.tsx`, `app/[locale]/(student)/student/games/(catalog)/page.tsx`, `styles/subjects.css`. Check: `pnpm --dir apps/primary-advantage exec vitest run subject-pack-wiring` exits 0, and the test asserts that each page asks the loader for its backdrop, that the pack stylesheet is imported by a pack component and not by `styles/globals.css`, and that the flag gates all three pages.
- [ ] Task 3.9: Write the flag-off identity test. Files: `__tests__/subject-skins/flag-off-identity.test.tsx`. Check: `pnpm --dir apps/primary-advantage exec vitest run flag-off-identity` exits 0, and the test proves that the student home, the lesson step and the games screen render the markup of `baseline/home.html`, `baseline/lesson.html` and `baseline/games.html` with the flag off, and request no pack asset.
- [ ] Task 3.10: Write the Thai-slot scan test. Files: `__tests__/subject-skins/thai-slot-scan.test.ts`. Check: `pnpm --dir apps/primary-advantage exec vitest run thai-slot-scan` exits 0, the scan finds no Thai character in the new files, the scan covers the new files only and leaves a modified file such as the quest roster out of its list, and every new label is a `[TH: ...]` slot or an English placeholder.
- [b] Task 3.11: Deliver the wave 1 Forge art through the sync, and write the manifest parity test. Files: `public/rpg/subjects/math/`, `public/rpg/subjects/zhongwen/`, `public/rpg/kit/boss/ink-blot-front.webp`, `public/rpg/skin.json`, `__tests__/subject-skins/skin-manifest.test.ts`, `measure/tracks/subject_skin_packs_20261215/art-files.md`. Check: `pnpm --dir apps/primary-advantage exec vitest run skin-manifest` exits 0, the test walks the pack art tree and skips the font folder, every art file has a manifest entry, every manifest entry of a pack has a file, no file comes from the ElvGames library, each backdrop pair holds a phone file at 1080 by 1920 and a desktop file at 1920 by 1080 under 250 KB, each item entry holds `size: 256`, the boss front file sits in the pack tree, the Forge build lists every pack file in its own manifest, and `art-files.md` names every copied file. The line cites the commit sha when the art lands. — deferred:forge Task 3.11
- [b] Task 3.12: Build the two font subsets and place the licence text beside each file. Files: `public/rpg/subjects/zhongwen/fonts/noto-sans-sc-subset.woff2`, `public/rpg/subjects/zhongwen/fonts/noto-sans-latin-subset.woff2`, `public/rpg/subjects/zhongwen/fonts/OFL-noto-sans-sc.txt`, `public/rpg/subjects/zhongwen/fonts/OFL-noto-sans.txt`, `measure/tracks/subject_skin_packs_20261215/font-subset.md`. Check: `wc -c` of the hanzi subset reads at most 256000 bytes, the latin subset reads at most 61440 bytes, each file has its OFL text beside it, no font file sits in the manifest, and `font-subset.md` names the source file, the licence and the `pyftsubset` command. The line cites the commit sha when the fonts land. — deferred:forge Task 3.12
- [ ] Task: Measure - User Manual Verification 'Phase 3: Components' (Protocol in workflow.md)

## Phase 4: Captures and closeout

- [b] Task 4.1: Take the twelve captures. Files: `~/Desktop/handoff/subject-themes/captures/`, `measure/tracks/subject_skin_packs_20261215/captures.md`. Check: the capture folder holds twelve files, three screens for each subject at 375 px and at 1280 px, and `captures.md` names each file, its width and the route of each screen. The game screen is the games screen at `/student/games`. The line cites the commit sha when the captures land. — deferred:forge Task 4.1
- [b] Task 4.2: Take the Zhongwen sentence crop at 375 px and write the note. Files: `~/Desktop/handoff/subject-themes/captures/zhongwen-sentence-tone-375.png`, `measure/tracks/subject_skin_packs_20261215/captures.md`. Check: the crop sits beside the twelve captures, and `captures.md` names the reviewed sentence and each tone mark of that sentence on its vowel. The line cites the commit sha when the crop lands. — deferred:forge Task 4.2
- [ ] Task 4.3: Update the design authority. Files: `docs/primary-rpg-skin.md`. Check: the document gains the pack sections for the four bands, the work surface under rule 4, the script stack, the tone colours and the preview flag, and the diff leaves the shared rules unchanged.
- [ ] Task 4.4: Run the gates of the card. Files: `measure/tracks/subject_skin_packs_20261215/after.md`. Check: `bash measure/doctor.sh` exits 0, `pnpm --dir apps/primary-advantage test` shows no new failure against `baseline.md`, `pnpm --dir packages/domain test` exits 0, `pnpm --dir apps/primary-advantage check-types` exits 0, and `git diff --name-only <base>..HEAD` names no Dockerfile, no cloudbuild file and no workflow file, and `after.md` holds the four exit codes and the manifest sizes.
- [ ] Task: Measure - User Manual Verification 'Phase 4: Captures and closeout' (Protocol in workflow.md)
