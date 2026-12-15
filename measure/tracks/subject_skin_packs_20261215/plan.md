# Implementation Plan: Subject skin packs (Math, Zhongwen)

Track ID: `subject_skin_packs_20261215`. Type: feature. Lane: standard. See [spec.md](./spec.md).
Test strategy: [test-strategy.md](./test-strategy.md).

Run every command from the repository root. Run every build, server and long test through the heavy
helper: `node /home/daniebo/.local/share/pnpm/store/v11/links/@openchamber/web/2.10.0/5f31851e9061949e9802c10c880165ba38cda8e6ef97461529076cc47235ecf3/node_modules/@openchamber/web/build/bin/heavy.cjs wait "<label>"` then the same helper with `claim TICKET -- <command>`.
Write the failing test before the code. Record each Red failure before its Green task.

A task that waits for the Forge wave 1 art carries `[b]` and `deferred:forge`. A deferred line
names its own task id. When the art lands, the line becomes `[x]` and cites the commit sha of the
commit that holds the result.

## Production files

Paths start at `apps/primary-advantage/`.

| File | Task | Duty |
| --- | --- | --- |
| `lib/rpg/subject-packs/schema.ts` | 2.1 | The Zod contract of a pack |
| `lib/rpg/subject-packs/math.ts` | 2.2 | The Math mappings, the bands, the boss, the progress |
| `lib/rpg/subject-packs/zhongwen.ts` | 2.2 | The Zhongwen mappings, the bands, the boss, the progress |
| `lib/rpg/subject-packs/step-bands.ts` | 2.2 | The four band shapes, shared by both packs |
| `lib/rpg/subject-packs/tones.ts` | 2.2 | The five tone colours and their marks |
| `lib/rpg/subject-packs/loader.ts` | 2.3 | The resolver of a place and an item, with the fallback |
| `lib/rpg/subject-pack-flag.ts` | 2.4 | The preview flag, read from the server environment |
| `components/subjects/math/work-surface.tsx` | 3.1 | The flat work surface, outside the skin |
| `components/subjects/zhongwen/script-stack.tsx` | 3.2 | The script stack and its two toggles |
| `components/subjects/zhongwen/word-card.tsx` | 3.3 | The word card and its tone colour |
| `components/subjects/math/bridge-progress.tsx` | 3.4 | The bridge on the Math home |
| `components/subjects/zhongwen/painted-signs.tsx` | 3.4 | The painted signs on the Zhongwen home |
| `components/subjects/zhongwen/ink-blot-boss.tsx` | 3.5 | The Ink Blot boss of the Zhongwen pack |
| `styles/subjects.css` | 3.1, 3.2, 3.3 | The pack styles, under the `subject-` prefix |
| `app/[locale]/(student)/student/home/page.tsx` | 3.6 | The student home, behind the flag |
| `app/[locale]/(student)/student/lesson/[id]/page.tsx` | 3.6 | The lesson step, behind the flag |
| `app/[locale]/(student)/student/games/(catalog)/page.tsx` | 3.6 | The game page, behind the flag |
| `public/rpg/subjects/math/` | 3.8 | The Math art of wave 1 |
| `public/rpg/subjects/zhongwen/` | 3.8 | The Zhongwen art of wave 1, and the boss art |
| `public/rpg/subjects/zhongwen/fonts/` | 3.9 | The two subset files and their OFL text files |
| `public/rpg/skin.json` | 3.8 | The manifest entries of the pack files |
| `docs/primary-rpg-skin.md` | 4.3 | The pack sections of the design authority |

## Test files

| File | Task | Duty |
| --- | --- | --- |
| `lib/rpg/__tests__/subject-pack-schema.test.ts` | 2.1 | The contract rejects an unknown place, a bad tone colour and a missing fallback |
| `lib/rpg/__tests__/subject-pack-data.test.ts` | 2.2 | The mappings, the four bands, the tone table, the boss and the progress of both packs |
| `lib/rpg/__tests__/subject-pack-loader.test.ts` | 2.3 | The fallback to the shared place of the base skin |
| `lib/rpg/__tests__/subject-pack-flag.test.ts` | 2.4 | The default is off, and an unknown value reads as off |
| `components/subjects/math/__tests__/work-surface.test.tsx` | 3.1 | The work surface holds no skin decoration |
| `components/subjects/zhongwen/__tests__/script-stack.test.tsx` | 3.2 | The hanzi box never moves on a toggle |
| `components/subjects/zhongwen/__tests__/word-card.test.tsx` | 3.3 | The tone colour stays on the word card |
| `components/subjects/__tests__/home-progress.test.tsx` | 3.4 | One span per finished lesson, one sign per finished lesson |
| `components/subjects/zhongwen/__tests__/ink-blot-boss.test.tsx` | 3.5 | The Zhongwen pack names the Ink Blot, and never the fire dragon |
| `__tests__/subject-skins/flag-off-identity.test.tsx` | 3.7 | The student pages render the same HTML with the flag off |
| `__tests__/subject-skins/thai-slot-scan.test.ts` | 3.6, 3.7 | The new files hold no Thai character |
| `__tests__/subject-skins/skin-manifest.test.ts` | 3.8 | The manifest and the pack tree agree, and no file comes from the ElvGames library |

Every `.tsx` test file starts with `// @vitest-environment jsdom`.

## Phase 1: Baseline and strategy

- [ ] Task 1.1: Record the unchanged skin manifest, its consumers, its tests and its sizes. Files: `measure/tracks/subject_skin_packs_20261215/baseline.md`. Check: `baseline.md` names the consumer list (the manifest has no runtime loader, and `lib/rpg/places.ts` holds the paths), the test commands, the manifest size (2960 lines, 66898 bytes, 244 entries) and the file count of `public/rpg/`, and `git status --porcelain apps/primary-advantage` prints nothing.
- [ ] Task: Measure - User Manual Verification 'Phase 1: Baseline and strategy' (Protocol in workflow.md)

## Phase 2: Data and loader

- [ ] Task 2.1: Write the pack contract. Files: `lib/rpg/subject-packs/schema.ts`, `lib/rpg/__tests__/subject-pack-schema.test.ts`. Check: `pnpm --dir apps/primary-advantage exec vitest run subject-pack-schema` exits 0, and the test rejects a pack with an unknown place, a tone colour outside the tone table and a pack without a fallback rule.
- [ ] Task 2.2: Write the data of both packs. Files: `lib/rpg/subject-packs/math.ts`, `lib/rpg/subject-packs/zhongwen.ts`, `lib/rpg/subject-packs/step-bands.ts`, `lib/rpg/subject-packs/tones.ts`, `lib/rpg/__tests__/subject-pack-data.test.ts`. Check: `pnpm --dir apps/primary-advantage exec vitest run subject-pack-data` exits 0, and the test asserts that every mapping key is a place of `PLACES` or a named pack place, that the Math wave 1 mappings are `market-square`, `carpenter-yard` and `counting-house`, that the Zhongwen wave 1 mappings are `shophouse-lane`, `sign-shop` and `fresh-market`, that both packs hold the four shapes circle, triangle, square and hexagon, that the family names match the theme files, and that the five tone colours match the Zhongwen tone table.
- [ ] Task 2.3: Write the loader with the fallback. Files: `lib/rpg/subject-packs/loader.ts`, `lib/rpg/__tests__/subject-pack-loader.test.ts`. Check: `pnpm --dir apps/primary-advantage exec vitest run subject-pack-loader` exits 0, and a pack without a mapping for `shrine` resolves to the base `shrine` backdrop pair.
- [ ] Task 2.4: Write the preview flag. Files: `lib/rpg/subject-pack-flag.ts`, `lib/rpg/__tests__/subject-pack-flag.test.ts`. Check: `pnpm --dir apps/primary-advantage exec vitest run subject-pack-flag` exits 0, and an unset `SUBJECT_SKIN_PACK` and an unknown value both read as `off`.
- [ ] Task: Measure - User Manual Verification 'Phase 2: Data and loader' (Protocol in workflow.md)

## Phase 3: Components

- [ ] Task 3.1: Build the Math flat work surface, outside the skin. Files: `components/subjects/math/work-surface.tsx`, `styles/subjects.css`, `components/subjects/math/__tests__/work-surface.test.tsx`. Check: `pnpm --dir apps/primary-advantage exec vitest run work-surface` exits 0, and the test asserts that the surface holds no `cq-` class, that its background is the cream token, and that it renders inside `.cq-content` and outside every `.cq-panel`.
- [ ] Task 3.2: Build the Zhongwen script stack. Files: `components/subjects/zhongwen/script-stack.tsx`, `styles/subjects.css`, `components/subjects/zhongwen/__tests__/script-stack.test.tsx`. Check: `pnpm --dir apps/primary-advantage exec vitest run script-stack` exits 0, and the test compares the hanzi markup before and after the pinyin toggle and before and after the gloss toggle, asserts that a hidden layer keeps `visibility: hidden` and never takes `display: none`, and asserts that the reading column holds no `cq-` class.
- [ ] Task 3.3: Build the word card with the tone colour. Files: `components/subjects/zhongwen/word-card.tsx`, `styles/subjects.css`, `components/subjects/zhongwen/__tests__/word-card.test.tsx`. Check: `pnpm --dir apps/primary-advantage exec vitest run word-card` exits 0, and the test asserts that the card holds the tone colour of its tone and that a reading text render holds no tone colour.
- [ ] Task 3.4: Build the home progress of both packs. Files: `components/subjects/math/bridge-progress.tsx`, `components/subjects/zhongwen/painted-signs.tsx`, `components/subjects/__tests__/home-progress.test.tsx`. Check: `pnpm --dir apps/primary-advantage exec vitest run home-progress` exits 0, and the test asserts one bridge span and one painted sign per finished lesson, up to fourteen.
- [ ] Task 3.5: Build the Ink Blot boss of the Zhongwen pack. Files: `components/subjects/zhongwen/ink-blot-boss.tsx`, `components/subjects/zhongwen/__tests__/ink-blot-boss.test.tsx`. Check: `pnpm --dir apps/primary-advantage exec vitest run ink-blot-boss` exits 0, and the test asserts that the Zhongwen pack names the Ink Blot and holds no fire dragon.
- [ ] Task 3.6: Wire the packs into the three student pages behind the flag. Files: `app/[locale]/(student)/student/home/page.tsx`, `app/[locale]/(student)/student/lesson/[id]/page.tsx`, `app/[locale]/(student)/student/games/(catalog)/page.tsx`, `__tests__/subject-skins/thai-slot-scan.test.ts`. Check: `pnpm --dir apps/primary-advantage exec vitest run thai-slot-scan` exits 0, and the scan finds no Thai character in the new files, and every new label is a `[TH: ...]` slot or an English placeholder.
- [ ] Task 3.7: Write the flag-off identity test. Files: `__tests__/subject-skins/flag-off-identity.test.tsx`. Check: `pnpm --dir apps/primary-advantage exec vitest run flag-off-identity` exits 0, and the test proves that the student home, the lesson step and the game page render the same HTML with the flag off as with no pack at all, and request no pack asset.
- [b] Task 3.8: Copy the wave 1 Forge art into the pack tree, add the manifest entries, and write the manifest parity test. Files: `public/rpg/subjects/math/`, `public/rpg/subjects/zhongwen/`, `public/rpg/skin.json`, `__tests__/subject-skins/skin-manifest.test.ts`, `measure/tracks/subject_skin_packs_20261215/art-files.md`. Check: `pnpm --dir apps/primary-advantage exec vitest run skin-manifest` exits 0, the test walks the pack tree, every file has a manifest entry, every manifest entry has a file, no file comes from the ElvGames library, each backdrop pair holds a phone file at 1080 by 1920 and a desktop file at 1920 by 1080 under 250 KB, each item entry holds `size: 256`, and `art-files.md` names every copied file. The line cites the commit sha when the art lands. — deferred:forge Task 3.8
- [b] Task 3.9: Build the two font subsets and place the licence text beside each file. Files: `public/rpg/subjects/zhongwen/fonts/noto-sans-sc-subset.woff2`, `public/rpg/subjects/zhongwen/fonts/noto-sans-latin-subset.woff2`, `public/rpg/subjects/zhongwen/fonts/OFL-noto-sans-sc.txt`, `public/rpg/subjects/zhongwen/fonts/OFL-noto-sans.txt`, `measure/tracks/subject_skin_packs_20261215/font-subset.md`. Check: `wc -c` of the hanzi subset reads at most 256000 bytes, the latin subset reads at most 61440 bytes, each file has its OFL text beside it, and `font-subset.md` names the source file, the licence and the `pyftsubset` command. The line cites the commit sha when the art lands. — deferred:forge Task 3.9
- [ ] Task: Measure - User Manual Verification 'Phase 3: Components' (Protocol in workflow.md)

## Phase 4: Captures and closeout

- [b] Task 4.1: Take the twelve captures. Files: `~/Desktop/handoff/subject-themes/captures/`, `measure/tracks/subject_skin_packs_20261215/captures.md`. Check: the capture folder holds twelve files, three screens for each subject at 375 px and at 1280 px, and `captures.md` names each file, its width and the route of each screen. The line cites the commit sha when the captures land. — deferred:forge Task 4.1
- [b] Task 4.2: Take the Zhongwen sentence crop at 375 px and write the note. Files: `~/Desktop/handoff/subject-themes/captures/zhongwen-sentence-tone-375.png`, `measure/tracks/subject_skin_packs_20261215/captures.md`. Check: the crop sits beside the twelve captures, and `captures.md` names the reviewed sentence and each tone mark of that sentence on its vowel. The line cites the commit sha when the crop lands. — deferred:forge Task 4.2
- [ ] Task 4.3: Update the design authority. Files: `docs/primary-rpg-skin.md`. Check: the document gains the pack sections for the four bands, the work surface under rule 4, the script stack, the tone colours and the preview flag, and the diff leaves the shared rules unchanged.
- [ ] Task 4.4: Run the gates of the card. Files: `measure/tracks/subject_skin_packs_20261215/after.md`. Check: `bash measure/doctor.sh` exits 0, `pnpm --dir apps/primary-advantage test` shows no new failure against `baseline.md`, `pnpm --dir apps/primary-advantage check-types` exits 0, and `git diff --name-only <base>..HEAD` names no Dockerfile, no cloudbuild file and no workflow file, and `after.md` holds the four exit codes and the manifest sizes.
- [ ] Task: Measure - User Manual Verification 'Phase 4: Captures and closeout' (Protocol in workflow.md)
