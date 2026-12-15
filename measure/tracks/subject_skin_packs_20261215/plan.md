# Implementation Plan: Subject skin packs (Math, Zhongwen)

Track ID: `subject_skin_packs_20261215`. Type: feature. Lane: standard. See [spec.md](./spec.md).
Test strategy: [test-strategy.md](./test-strategy.md).

Run every command from the repository root. Run every build, server and long test through the heavy
helper: `node /home/daniebo/.local/share/pnpm/store/v11/links/@openchamber/web/2.10.0/5f31851e9061949e9802c10c880165ba38cda8e6ef97461529076cc47235ecf3/node_modules/@openchamber/web/build/bin/heavy.cjs wait "<label>"` then the same helper with `claim TICKET -- <command>`.
Write the failing test before the code. Record each Red failure before its Green task.

Every exported function, type and component gets a JSDoc comment. Every task writes its test in the
same change. No task waits for the Forge art: the art arrived on 2026-12-15, so the tasks run in
order. The next spec-review gate runs with the baseline of the commit that holds these documents.

The spec names the pack contract, the shared files and the mount points. This plan names the tasks
that change them.

## Production files

Paths start at `apps/primary-advantage/` unless the row says otherwise.

| File | Task | Duty |
| --- | --- | --- |
| `lib/rpg/subject-packs/schema.ts` | 2.1 | The Zod contract of a pack |
| `lib/rpg/subject-packs/math.ts` | 2.2 | The Math mappings, the bands, the items, the progress |
| `lib/rpg/subject-packs/zhongwen.ts` | 2.2 | The Zhongwen mappings, the bands, the items, the tones, the progress |
| `lib/rpg/subject-packs/step-bands.ts` | 2.2 | The four band shapes, shared by both packs |
| `lib/rpg/subject-packs/tones.ts` | 2.2 | The five tone colours and their tone numbers |
| `lib/rpg/subject-packs/zhongwen-sample.ts` | 2.5 | The sample sentence: the syllables, the pinyin, the tones, the gloss |
| `lib/rpg/subject-packs/loader.ts` | 2.3 | The resolver of a place and an item, with the fallback |
| `lib/rpg/subject-pack-flag.ts` | 2.4 | The preview flag, read from the server environment |
| `components/rpg/scene.tsx` | 3.1 | The optional pack backdrop set and the pack id |
| `lib/rpg/places.ts` | 3.1 | The boss art key fallback for a pack boss |
| `components/subjects/step-band.tsx` | 3.5 | The band of one step: the shape, the fill, the text colour, the number |
| `components/subjects/math/work-surface.tsx` | 3.2 | The flat work surface, outside the skin |
| `components/subjects/zhongwen/script-stack.tsx` | 3.3 | The script stack and the pinyin toggle |
| `components/subjects/zhongwen/word-card.tsx` | 3.4 | The word card and its tone colour |
| `components/subjects/math/bridge-progress.tsx` | 3.6 | The bridge on the Math home |
| `components/subjects/zhongwen/painted-signs.tsx` | 3.6 | The painted signs on the Zhongwen home |
| `styles/subjects.css` | 3.2, 3.3, 3.4, 3.5 | The pack styles, the font rules, the `subject-` prefix |
| `components/lesson/lesson-card.tsx` | 3.8 | The `pack` prop and the way down the tree |
| `components/lesson/lesson-progress-bar.tsx` | 3.2, 3.8 | The `pack` prop, the work surface in base step 3, the pack for each task |
| `components/lesson/lesson-step-rail.tsx` | 3.5, 3.8 | The `pack` prop and the mount of the band |
| `components/lesson/task/task-reading.tsx` | 3.3, 3.8 | The `pack` prop and the mount of the script stack |
| `components/lesson/task/task-vocabulary-game.tsx` | 3.8 | The `pack` prop and the pack backdrop of the scene |
| `components/lesson/games/lesson-flashcard-game.tsx` | 3.4, 3.8 | The `pack` prop and the mount of the word card |
| `packages/domain/src/primary-home/contracts.ts` | 3.6 | The count of finished lessons in the home contract |
| `packages/domain/src/primary-home/home.ts` | 3.6 | The query that counts the finished lessons |
| `packages/domain/src/primary-quest/pack-templates.ts` | 3.7 | The Ink Blot template and the pack template list |
| `packages/domain/src/primary-quest/templates.ts` | 3.7 | The resolver reads the pack list after the shared list |
| `app/[locale]/teacher/quest/page.tsx` | 3.7 | The template list that the form receives |
| `app/[locale]/(student)/student/home/page.tsx` | 3.6, 3.8 | The pack progress and the pack backdrop |
| `app/[locale]/(student)/student/assignments/page.tsx` | 3.8 | The pack backdrop |
| `app/[locale]/(student)/student/vocabulary/page.tsx` | 3.8 | The pack backdrop |
| `app/[locale]/(student)/student/lesson/[id]/page.tsx` | 3.8 | The pack backdrop of both scene sites |
| `app/[locale]/(student)/student/reedy/page.tsx` | 3.8 | The pack backdrop |
| `app/[locale]/(student)/student/games/(catalog)/page.tsx` | 3.8 | The pack backdrop |
| `app/[locale]/(student)/student/games/story/page.tsx` | 3.8 | The pack backdrop |
| `lib/student-view.ts` | 3.6 | The preview home model gains the count |
| `scripts/build-subject-packs.ts` | 3.11 | The build script that writes the pack tree and the pack manifest |
| `scripts/seed-subject-pack-captures.ts` | 4.1 | The capture seed: six finished lessons for one student |
| `public/rpg/subjects/math/` | 3.11 | The Math wave 1 tree, written by the build script |
| `public/rpg/subjects/zhongwen/` | 3.11 | The Zhongwen wave 1 tree, written by the build script |
| `public/rpg/subjects/zhongwen/fonts/` | 3.13 | The two subset files and their OFL text files |
| `docs/primary-rpg-skin.md` | 4.4 | The pack sections of the design authority |

## Test files

| File | Task | Duty |
| --- | --- | --- |
| `lib/rpg/__tests__/subject-pack-schema.test.ts` | 2.1 | The contract rejects an unknown place, a bad tone colour and a missing field |
| `lib/rpg/__tests__/subject-pack-data.test.ts` | 2.2 | The mappings, the four bands, the eight fill and text pairs, the fourteen steps, the items, the tones and the progress of both packs |
| `lib/rpg/__tests__/subject-pack-loader.test.ts` | 2.3 | The fallback to the shared place of the base skin |
| `lib/rpg/__tests__/subject-pack-flag.test.ts` | 2.4 | The default is off, and an unknown value reads as off |
| `lib/rpg/__tests__/zhongwen-sample.test.ts` | 2.5 | The sample sentence holds its syllables, its tones and its gloss |
| `components/rpg/__tests__/pack-scene.test.tsx` | 3.1 | The scene takes the pack backdrops and keeps the base place |
| `components/subjects/math/__tests__/work-surface.test.tsx` | 3.2 | The work surface holds no skin decoration |
| `components/subjects/zhongwen/__tests__/script-stack.test.tsx` | 3.3 | The hanzi box never moves on the pinyin toggle |
| `components/subjects/zhongwen/__tests__/word-card.test.tsx` | 3.4 | The tone colour stays on the word card |
| `components/subjects/__tests__/step-band.test.tsx` | 3.5 | The band holds the shape, the fill, the text colour and the step number |
| `packages/domain/src/__tests__/primary-home.test.ts` | 3.6 | The home contract counts the finished lessons |
| `app/[locale]/(student)/student/home/__tests__/page.test.tsx` | 3.6 | The home page fixture gains the count |
| `app/[locale]/(student)/student/home/__tests__/preview-home.test.tsx` | 3.6 | The preview home fixture gains the count |
| `components/subjects/__tests__/home-progress.test.tsx` | 3.6 | One span per finished lesson, one sign per finished lesson |
| `packages/domain/src/primary-quest/__tests__/pack-templates.test.ts` | 3.7 | The pack list holds the Ink Blot template and the shared list holds none |
| `__tests__/subject-skins/render-pages.tsx` | 1.1 | The harness that renders the pages and normalises the HTML. It is not a test file. |
| `__tests__/subject-skins/baseline-pages.test.tsx` | 1.1 | The baseline recording and the comparison of the three pages |
| `__tests__/subject-skins/subject-pack-wiring.test.tsx` | 3.8 | Every scene site asks the loader for its backdrop, and the flag gates them |
| `__tests__/subject-skins/flag-off-identity.test.tsx` | 3.9 | The student pages render the baseline markup with the flag off |
| `__tests__/subject-skins/thai-slot-scan.test.ts` | 3.10 | The scanned files hold no Thai character |
| `scripts/__tests__/build-subject-packs.test.ts` | 3.12 | The build script writes the same tree twice |
| `__tests__/subject-skins/skin-manifest.test.ts` | 3.12 | The pack manifest and the pack tree agree, and no wave 2 scene holds a key |
| `__tests__/subject-skins/font-subset.test.ts` | 3.13 | The two subset files, their sizes and their OFL text files |

Every `.tsx` test file starts with `// @vitest-environment jsdom`.

## Phase 1: Baseline, harness and the PM hand-off

- [ ] Task 1.1: Record the baseline and write the page harness. Files: `measure/tracks/subject_skin_packs_20261215/baseline.md`, `measure/tracks/subject_skin_packs_20261215/baseline/home.html`, `measure/tracks/subject_skin_packs_20261215/baseline/lesson.html`, `measure/tracks/subject_skin_packs_20261215/baseline/games.html`, `apps/primary-advantage/__tests__/subject-skins/render-pages.tsx`, `apps/primary-advantage/__tests__/subject-skins/baseline-pages.test.tsx`. Check: `RECORD_BASELINE=1 pnpm --dir apps/primary-advantage exec vitest run subject-skins/baseline-pages` exits 0 and writes the three HTML files. `pnpm --dir apps/primary-advantage test` runs the full suite, and `baseline.md` names every failing test. `baseline.md` names the base sha, the manifest size (2960 lines, 66898 bytes, 244 entries), the consumer list (the manifest has no runtime loader, and `lib/rpg/places.ts` holds the paths), the test commands, and the viewport sizes. `git status --porcelain -- apps/primary-advantage | grep -v '^??'` prints nothing.
- [ ] Task 1.2: Send the PM orchestrator the five open items. Files: `measure/tracks/subject_skin_packs_20261215/pm-handoff.md`. Check: the file holds the Forge pack contract (the folder, the four file names of a place, the item format and size, the four boss files), the item catalog meaning (the pack items are display data until the avatar catalog gains them), the reading of one game (the lesson vocabulary game at base step 10), the ownership change (the presentational script stack here, the tone audio and the Chinese data in the Zhongwen program) and the headword of the painted signs. Each item states what, why, done-when and the date needed. The file records the date of the message.
- [ ] Task: Measure - User Manual Verification 'Phase 1: Baseline, harness and the PM hand-off' (Protocol in workflow.md)

## Phase 2: Data, contract and loader

- [ ] Task 2.1: Write the pack contract. Files: `lib/rpg/subject-packs/schema.ts`, `lib/rpg/__tests__/subject-pack-schema.test.ts`. Check: `pnpm --dir apps/primary-advantage exec vitest run subject-pack-schema` exits 0, and the test rejects a pack with an unknown place, a tone colour outside the tone table, a band with an unknown shape, a band with one colour and no text colour, and a pack with a missing field.
- [ ] Task 2.2: Write the data of both packs. Files: `lib/rpg/subject-packs/math.ts`, `lib/rpg/subject-packs/zhongwen.ts`, `lib/rpg/subject-packs/step-bands.ts`, `lib/rpg/subject-packs/tones.ts`, `lib/rpg/__tests__/subject-pack-data.test.ts`. Check: `pnpm --dir apps/primary-advantage exec vitest run subject-pack-data` exits 0, and the test asserts the three Math wave 1 mappings and the three Zhongwen wave 1 mappings, the four shapes circle, triangle, square and hexagon, the eight fill and text pairs, the family or the absence of a family for each of the fourteen base steps of each pack, the ten item ids of each pack with their paths, the five tone colours, the progress of each pack, and that every label of a pack is a `[TH: ...]` slot.
- [ ] Task 2.3: Write the loader with the fallback. Files: `lib/rpg/subject-packs/loader.ts`, `lib/rpg/__tests__/subject-pack-loader.test.ts`. Check: `pnpm --dir apps/primary-advantage exec vitest run subject-pack-loader` exits 0, a pack without a mapping for `shrine` resolves to the base `shrine` backdrop pair, a mapped place resolves to the four pack files, and the resolver returns the base place with the pack id.
- [ ] Task 2.4: Write the preview flag. Files: `lib/rpg/subject-pack-flag.ts`, `lib/rpg/__tests__/subject-pack-flag.test.ts`. Check: `pnpm --dir apps/primary-advantage exec vitest run subject-pack-flag` exits 0, and an unset `SUBJECT_SKIN_PACK` and an unknown value both read as `off`.
- [ ] Task 2.5: Write the sample sentence fixture. Files: `lib/rpg/subject-packs/zhongwen-sample.ts`, `lib/rpg/__tests__/zhongwen-sample.test.ts`. Check: `pnpm --dir apps/primary-advantage exec vitest run zhongwen-sample` exits 0, the test asserts that every syllable holds a hanzi, a pinyin, a tone of 1 to 4 or neutral, and a gloss, that the fixture marks the text as unreviewed fixture text, and that the fixture holds no character from U+0E00 to U+0E7F. The sentence comes from the Workbooks font probe sentence of the track `subject_looks_20261215`; where that sentence is not readable, the sentence uses only words of the YCT 1 list in `measure/tracks/zhongwen_advantage_program_20261006/sources.md`.
- [ ] Task: Measure - User Manual Verification 'Phase 2: Data, contract and loader' (Protocol in workflow.md)

## Phase 3: Components, art and fonts

- [ ] Task 3.1: Give the shared scene the pack backdrop, and give the boss art its fallback. Files: `components/rpg/scene.tsx`, `lib/rpg/places.ts`, `components/rpg/__tests__/pack-scene.test.tsx`. Check: `pnpm --dir apps/primary-advantage exec vitest run pack-scene` exits 0, the test asserts that the scene renders the four pack files when the pack prop is set, that `data-place` keeps the base place, that the scene renders the base backdrop when the prop is unset, and that the boss art path of `ink-blot` falls back to the shared `goblin-king` files.
- [ ] Task 3.2: Build the Math flat work surface and mount it in base step 3. Files: `components/subjects/math/work-surface.tsx`, `components/lesson/lesson-progress-bar.tsx`, `styles/subjects.css`, `components/subjects/math/__tests__/work-surface.test.tsx`. Check: `pnpm --dir apps/primary-advantage exec vitest run work-surface` exits 0, the test asserts that the surface holds no `cq-` class, that its background is the cream token `#fff7ed`, that it renders inside `.cq-content` and outside every `.cq-panel`, that it renders in base step 3, that it holds the number line from 0 to 10 with the value 7, and that the lesson holds fourteen steps. The card adds no step and no lesson task file.
- [ ] Task 3.3: Build the Zhongwen script stack and mount it in the reading task. Files: `components/subjects/zhongwen/script-stack.tsx`, `components/lesson/task/task-reading.tsx`, `styles/subjects.css`, `components/subjects/zhongwen/__tests__/script-stack.test.tsx`. Check: `pnpm --dir apps/primary-advantage exec vitest run script-stack` exits 0, the test compares the hanzi markup before and after the pinyin toggle, asserts that a hidden layer keeps `visibility: hidden` and never takes `display: none`, asserts that the reading column holds no `cq-` class, asserts the sizes of 32 px, 96 px and 20 px, asserts that a tap on a hanzi shows the gloss below the line, and asserts that the reading task mounts the stack. With the flag off, the old `cq-panel` markup stays.
- [ ] Task 3.4: Build the word card with the tone colour and mount it in the flashcard game. Files: `components/subjects/zhongwen/word-card.tsx`, `components/lesson/games/lesson-flashcard-game.tsx`, `styles/subjects.css`, `components/subjects/zhongwen/__tests__/word-card.test.tsx`. Check: `pnpm --dir apps/primary-advantage exec vitest run word-card` exits 0, the test asserts that the card holds the tone colour of its tone, that a reading text render holds no tone colour, and that the flashcard game mounts the card.
- [ ] Task 3.5: Build the step band and mount it in the step rail. Files: `components/subjects/step-band.tsx`, `components/lesson/lesson-step-rail.tsx`, `styles/subjects.css`, `components/subjects/__tests__/step-band.test.tsx`. Check: `pnpm --dir apps/primary-advantage exec vitest run step-band` exits 0, the test asserts that the band holds the shape, the fill, the text colour and the step number of its family, that a base step with no family holds no band, and that the rail mounts the band for the open step.
- [ ] Task 3.6: Count the finished lessons in the home contract and build the home progress of both packs. Files: `packages/domain/src/primary-home/contracts.ts`, `packages/domain/src/primary-home/home.ts`, `packages/domain/src/__tests__/primary-home.test.ts`, `apps/primary-advantage/lib/student-view.ts`, `apps/primary-advantage/app/[locale]/(student)/student/home/__tests__/page.test.tsx`, `apps/primary-advantage/app/[locale]/(student)/student/home/__tests__/preview-home.test.tsx`, `components/subjects/math/bridge-progress.tsx`, `components/subjects/zhongwen/painted-signs.tsx`, `components/subjects/__tests__/home-progress.test.tsx`. Check: `pnpm --dir packages/domain build` exits 0, then `pnpm --dir packages/domain test` exits 0 and the test asserts the three edge cases of FR-5: no finished lesson gives 0, more than fourteen finished lessons keep the real count, and an assignment with no article counts only when its row says so. The count reads only the rows of the signed-in student, and the school scope holds. `pnpm --dir apps/primary-advantage exec vitest run home-progress` exits 0, and the test asserts one bridge span and one painted sign per finished lesson, up to fourteen, and that a sign holds no headword.
- [ ] Task 3.7: Add the Ink Blot template to the pack list and gate the teacher list. Files: `packages/domain/src/primary-quest/pack-templates.ts`, `packages/domain/src/primary-quest/templates.ts`, `packages/domain/src/primary-quest/__tests__/pack-templates.test.ts`, `app/[locale]/teacher/quest/page.tsx`. Check: `pnpm --dir packages/domain build` exits 0, then `pnpm --dir packages/domain test` exits 0 and the test asserts that the pack list holds one template with the fields of FR-5, that its boss art key is `ink-blot`, that its `th` copy holds no character from U+0E00 to U+0E7F, that the shared list keeps its four ids and holds no template with the id `ink-blot-raid` and no boss with the art key `ink-blot`, and that the resolver finds the template.
- [ ] Task 3.8: Wire the packs into the scene sites and the lesson tree behind the flag. Files: `components/lesson/lesson-card.tsx`, `components/lesson/lesson-progress-bar.tsx`, `components/lesson/lesson-step-rail.tsx`, `components/lesson/task/task-reading.tsx`, `components/lesson/task/task-vocabulary-game.tsx`, `components/lesson/games/lesson-flashcard-game.tsx`, `app/[locale]/(student)/student/home/page.tsx`, `app/[locale]/(student)/student/assignments/page.tsx`, `app/[locale]/(student)/student/vocabulary/page.tsx`, `app/[locale]/(student)/student/lesson/[id]/page.tsx`, `app/[locale]/(student)/student/reedy/page.tsx`, `app/[locale]/(student)/student/games/(catalog)/page.tsx`, `app/[locale]/(student)/student/games/story/page.tsx`, `styles/subjects.css`, `__tests__/subject-skins/subject-pack-wiring.test.tsx`. Check: `pnpm --dir apps/primary-advantage exec vitest run subject-pack-wiring` exits 0, the test asserts that each of the ten scene sites of the integration table asks the loader for its backdrop, that the `pack` prop reaches the rail, the reading task, the flashcard game and the vocabulary game, that the prop reads `off` when the flag is off, that the teacher quest page gives the form the shared list alone with the flag off and the shared list plus the pack list with the flag on, that the pack list holds no boss art key that the shared list already uses, that the shared list keeps its four ids, and that the list with the flag on holds every template id once, and that the pack stylesheet is imported by a pack component and not by `styles/globals.css`.
- [ ] Task 3.9: Write the flag-off identity test. Files: `__tests__/subject-skins/flag-off-identity.test.tsx`. Check: `pnpm --dir apps/primary-advantage exec vitest run flag-off-identity` exits 0, the test proves that the student home, the lesson step and the games screen render the markup of `baseline/home.html`, `baseline/lesson.html` and `baseline/games.html` with the flag off, that the markup holds no pack class and no `/rpg/subjects/` URL, that `LessonProgressBar` renders the steps 1 to 14 with no band, and that the teacher quest page gives the form the shared list alone.
- [ ] Task 3.10: Write the Thai-slot scan test. Files: `__tests__/subject-skins/thai-slot-scan.test.ts`. Check: `pnpm --dir apps/primary-advantage exec vitest run thai-slot-scan` exits 0, the scan reads the roots of FR-7, skips the `.woff2`, `.webp` and `.png` files, finds no Thai character in the scanned files, holds every slot in the form `[TH: ...]`, and asserts that the `th` copy of the Ink Blot template holds no character from U+0E00 to U+0E7F.
- [ ] Task 3.11: Write the build script and build the pack tree. Files: `apps/primary-advantage/scripts/build-subject-packs.ts`, `apps/primary-advantage/public/rpg/subjects/math/`, `apps/primary-advantage/public/rpg/subjects/zhongwen/`, `measure/tracks/subject_skin_packs_20261215/art-files.md`. Check: `pnpm --dir apps/primary-advantage exec tsx scripts/build-subject-packs.ts` exits 0, the art tree holds 44 files (24 backdrop files and 20 item files), the script copies only the wave 1 scenes, a second run changes nothing (`git status --porcelain -- apps/primary-advantage/public/rpg/subjects` prints nothing), each pack holds its manifest `pack-manifest.json`, the tree holds no boss file, because the handoff art holds none of the four boss files a pack needs (the front WebP and the three 8-frame strips `idle`, `hit` and `death`), and `art-files.md` names every copied file with its source path and its byte size.
- [ ] Task 3.12: Write the pack manifest test. Files: `apps/primary-advantage/scripts/__tests__/build-subject-packs.test.ts`, `apps/primary-advantage/__tests__/subject-skins/skin-manifest.test.ts`. Check: `pnpm --dir apps/primary-advantage exec vitest run skin-manifest build-subject-packs` exits 0, the test walks the pack tree and skips the font folder, every art file has a manifest entry, every manifest entry has a file, no file name holds an ElvGames name, each backdrop file is under 250000 bytes and holds its pixel size, each item is 256 by 256, no key of the shared manifest or of a pack manifest holds a wave 2 scene name, and the build script writes the same tree twice.
- [ ] Task 3.13: Build the two font subsets and place the licence text beside each file. Files: `apps/primary-advantage/public/rpg/subjects/zhongwen/fonts/noto-sans-sc-subset.woff2`, `apps/primary-advantage/public/rpg/subjects/zhongwen/fonts/noto-sans-latin-subset.woff2`, `apps/primary-advantage/public/rpg/subjects/zhongwen/fonts/OFL-noto-sans-sc.txt`, `apps/primary-advantage/public/rpg/subjects/zhongwen/fonts/OFL-noto-sans.txt`, `apps/primary-advantage/__tests__/subject-skins/font-subset.test.ts`, `measure/tracks/subject_skin_packs_20261215/font-subset.md`. Check: `pnpm --dir apps/primary-advantage exec vitest run font-subset` exits 0, the hanzi subset reads at most 256000 bytes, the latin subset reads at most 61440 bytes, each file has its OFL text beside it, no font file sits in a pack manifest, and `font-subset.md` names the source file, the weight, the licence, the `pyftsubset` command and the codepoints. The cmap check of `font-subset.md` prints no missing pinyin letter.
- [ ] Task: Measure - User Manual Verification 'Phase 3: Components, art and fonts' (Protocol in workflow.md)

## Phase 4: Captures and closeout

- [ ] Task 4.1: Write the capture seed. Files: `apps/primary-advantage/scripts/seed-subject-pack-captures.ts`, `measure/tracks/subject_skin_packs_20261215/captures.md`. Check: the script adds six finished assignments to the student `ploy` of the demo class, `captures.md` names the demo school, the account, the lesson article id, the viewport sizes of 375 px and 1280 px with their heights, and the commands, and the script never runs against production. The Staff Preview mode shows no finished lesson, so the capture run uses the seeded account.
- [ ] Task 4.2: Take the twelve captures. Files: `~/Desktop/handoff/subject-themes/captures/`, `measure/tracks/subject_skin_packs_20261215/captures.md`. Check: the capture folder holds twelve files, three screens for each subject at 375 px and at 1280 px, and `captures.md` names each file, its width and its route. The game screen is the lesson vocabulary game at base step 10. The line cites the commit sha when the captures land.
- [ ] Task 4.3: Take the Zhongwen sentence crop at 375 px and write the note. Files: `~/Desktop/handoff/subject-themes/captures/zhongwen-sentence-tone-375.png`, `measure/tracks/subject_skin_packs_20261215/captures.md`. Check: the crop sits beside the twelve captures, and `captures.md` names the sentence, each tone mark of that sentence on its vowel, and the disclosed limit of FR-4: the Chinese-speaker review starts on 2027-02-01 and is not a gate of this card. The line cites the commit sha when the crop lands.
- [ ] Task 4.4: Update the design authority. Files: `docs/primary-rpg-skin.md`. Check: the document gains the pack sections for the four bands, the work surface under rule 4, the script stack, the tone colours and the preview flag, and the diff leaves the shared rules unchanged.
- [ ] Task 4.5: Run the gates of the card. Files: `measure/tracks/subject_skin_packs_20261215/after.md`. Check: `bash measure/doctor.sh` exits 0, `bash measure/generate.sh` exits 0, `pnpm --dir packages/domain build` exits 0, `pnpm --dir packages/domain test` exits 0, `pnpm --dir apps/primary-advantage test` shows no new failure against `baseline.md`, `pnpm --dir apps/primary-advantage check-types` exits 0, and the track path list names no Dockerfile, no cloudbuild file and no workflow file. The path list runs `P=$(git log --format=%H --grep='track_id: subject_skin_packs_20261215' <base>..HEAD | git diff-tree --stdin --no-commit-id --name-only --no-renames -r); printf '%s\n' "$P" | grep -E 'Dockerfile|cloudbuild|^\.github/workflows/'` and exits 1 with no output. The `<base>` is the sha that `baseline.md` records. `after.md` holds the exit codes and the manifest sizes.
- [ ] Task: Measure - User Manual Verification 'Phase 4: Captures and closeout' (Protocol in workflow.md)
