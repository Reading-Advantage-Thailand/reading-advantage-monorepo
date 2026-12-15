# Specification: Subject skin packs (Math, Zhongwen)

Track ID: `subject_skin_packs_20261215`. Type: feature. Lane: standard. Spec mode: classic FR list.
Plan: [plan.md](./plan.md). Test strategy: [test-strategy.md](./test-strategy.md).

## Overview

The Chibi Quest skin of Primary Advantage gains two subject packs. The Math pack is Tally Town. The
Zhongwen pack is Shophouse Lane. Each pack holds a scene set, an item set, the four step-family
bands, and its own progress on the student home. The packs ship as data and components. The base
app shows them behind a preview flag. No traffic moves in this card. A pack goes live when its own
app ships.

Daniel, chat, 2026-12-15 13:00: "I want you to synthesize them and implement". His approval covers
the work until it is live.

The design authority is `docs/primary-rpg-skin.md`, approved 2026-10-06. Rule 3 gives every page a
place. Rule 4 keeps reading protected. Rule 1 allows Forge assets only, and no ElvGames asset
anywhere. Rule 5 gives every 3D interaction a 2D fallback.

## Sources

| Source | Use |
| --- | --- |
| `~/Desktop/handoff/subject-themes/theme-math.md` sections 2 to 6 | The Math palette, the four bands, the guide, the scene set, the item set, the home, the work surface |
| `~/Desktop/handoff/subject-themes/theme-zhongwen.md` sections 2 to 6, and section 10 | The Zhongwen palette, the four bands, the guides, the tone table, the script stack, the scene set, the item set, the home, the Thai slots |
| `docs/primary-rpg-skin.md` | The rules of the skin, the places, the interaction model |
| `apps/primary-advantage/public/rpg/skin.json` | The skin manifest: 2960 lines, 66898 bytes, 244 file entries, version 1.2.0 |

The file `theme.sha256` is read only by the theme owner. The card adds no hash, because the
repository policy forbids a hash without a contract that requires one.

## Defaults chosen

The card names no flag, no folder and no subsetting method. The card gives a 250 KB byte budget as
a default. Each default below is a choice, not an owner decision. The owner may reverse any of them.

| # | Default chosen | Reason |
| --- | --- | --- |
| D-1 | The preview flag is the server environment variable `SUBJECT_SKIN_PACK`. Its values are `off` (the default), `math` and `zhongwen`. An unset or unknown value reads as `off`. | The app has no flag module. It reads server environment values in the page files, for example `voiceConfigFromEnv(process.env)` in the student home. The name has no `NEXT_PUBLIC_` prefix, so the client bundle does not change when the flag is off. |
| D-2 | The runtime pack contract lives in TypeScript under `apps/primary-advantage/lib/rpg/subject-packs/`, with a Zod schema. | The manifest `skin.json` has no runtime loader. Phase 1 records this. The app reads the art paths from `lib/rpg/places.ts`, not from the manifest. |
| D-3 | The manifest `skin.json` gains the pack file entries only. The `id` and the `avatar` block stay as they are. The `version` moves from 1.2.0 to 1.3.0. | The manifest lists the files of the skin. The pack mapping is a runtime contract, not a file list. |
| D-4 | The pack components live in `apps/primary-advantage/components/subjects/<subject>/`. The pack stylesheet is `apps/primary-advantage/styles/subjects.css`. | The skin chrome lives in `components/rpg/` and `styles/rpg.css`. A subject pack is not skin chrome, so it keeps its own folder and its own prefix. |
| D-5 | The pack art and the pack fonts live under `apps/primary-advantage/public/rpg/subjects/<subject>/`. The font folder holds the two subset files and their OFL text files. | FR-8 asks for a subject folder under the public tree. The house pattern for a font and its licence is the `public/print-fonts/` folder. |
| D-6 | The Math work surface lives in `apps/primary-advantage/components/subjects/math/work-surface.tsx`. Its class is `subject-work-surface`, not `cq-`. It renders inside `.cq-content` and outside every `.cq-panel`. | Skin rule 4 keeps the work surface outside the skin. A `cq-` class would put it back inside the skin chrome. |
| D-7 | The hanzi subset budget is 250 KB. The Latin subset budget is 60 KB. The subsetting method is `pyftsubset` from fontTools, with `--flavor=woff2`, `--layout-features=*` and a unicode list built from the YCT 1-2 hanzi set. The licence is SIL Open Font License 1.1, and the OFL text file sits beside each subset file. | The card gives the 250 KB default and asks for the method and the licence. |
| D-8 | The capture names are `<subject>-<screen>-<width>.png`, for example `math-home-375.png` and `zhongwen-lesson-1280.png`. | A flat name sorts the capture folder and proves the count. |
| D-9 | The four band shapes live in one module. The family names differ per subject: Math has See, Learn, Do and Tell. Zhongwen has Meet, Read, Do and Tell. | The theme files give both subjects the same four shapes and different family names. |
| D-10 | The pack labels live in the pack data as `[TH: ...]` slots. The card adds no key to `messages/*.json`. | FR-7 asks for a slot or an English placeholder. The pack labels are data, so the catalogue stays untouched until Daniel writes the Thai. |
| D-11 | A pack backdrop has a phone file and a desktop file, like the base skin. The night look comes from the skin stylesheet, as it does for the base backdrops. | The base manifest holds a `-p` file at 1080 by 1920 and a `-d` file at 1920 by 1080 for each place. The theme files ask for a day and a night picture. The base skin darkens the backdrop in the stylesheet, so the pack follows the base rule and holds two files per place. |
| D-12 | A pack item is a `view` entry with `size: 256`, like the base items. | The base manifest holds each item as `spec: {kind: "view", asset, view, size: 256}`. The theme files ask for 256 by 256 transparent item pictures. |

## Functional requirements

### FR-1 Scene and item mappings

Each pack maps a place and an item to a pack asset. A place with no mapping in the pack falls back
to the shared place of the base skin. The loader resolves one place to one backdrop pair. The base
skin keeps its own thirteen places. A pack never removes a base place.

The Math pack of wave 1 maps `market-square` over `guild-hall`, `carpenter-yard` over `clearing`
and `counting-house` over `wizard-tower`. The Zhongwen pack of wave 1 maps `shophouse-lane` over
`guild-hall` and `clearing`, `sign-shop` over `wizard-tower` and `fresh-market` over the game
stage. Every other page keeps the shared place. Wave 2 stays out.

### FR-2 The four step-family bands

Both packs use the same four band shapes: circle, triangle, square and hexagon. One module holds
the shapes and the band contract. Each pack names its four families and their steps. A band carries
the family colour, the family shape and the step number.

### FR-3 The Math flat work surface

The Math work surface sits outside the skin, under skin rule 4. It is a flat cream box. It holds a
number, a number line, a bar model, an array or a place-value chart. No texture, no backdrop, no
sprite, no guide and no band enters it. The skin refers to it in two ways. The pack contract names
it under the key `workSurface`. The skin document gains a rule that names the component and the
folder.

The Zhongwen pack keeps its reading column outside the skin as well. The reading column is plain
cream, and a stroke-order player on a writing grid stays out of scope.

### FR-4 The Zhongwen script stack

The script stack has a fixed order: pinyin above, hanzi in the middle, the Thai gloss below. The
hanzi never moves when a layer hides. A pinyin toggle and a gloss toggle never shift the hanzi
baseline and never change the hanzi box. The hanzi face is a Noto Sans SC subset. The latin face is
Noto Sans. The licence and the subsetting method are recorded in the track folder. The hanzi subset
stays at or below 250 KB.

The theme file names the face "Noto Sans CJK SC" and says that the Workbooks font probe found no
need for a new font file. The app copy is a subset of that family. The card asks for the subset, the
licence and the byte budget, so the card decides.

### FR-5 The tone colours, the home progress and the Ink Blot

The tone colours apply to word cards only. The Key Vocabulary step renders word cards, so it takes
the colour too. Reading text and every other text keep the ink colour. The colour never carries a
tone alone: the tone mark always shows. The Math home shows a bridge that grows one span per
finished lesson. The Zhongwen home shows painted signs that grow one sign per finished lesson. The
Zhongwen pack names the Ink Blot as its boss. The fire dragon of the skin does not appear in the
Zhongwen pack.

### FR-6 The preview flag

The packs ship as data and components. The base app shows them behind the preview flag, which is
off by default. No deploy, no Cloud Run change and no traffic move happen in this card. A pack goes
live when its own app ships. With the flag off, the base app behaves byte-identically for students:
the server HTML of the student pages is the same, and no pack asset is requested.

### FR-7 The Thai strings

Every new Thai string is a `[TH: ...]` slot or an English placeholder. No agent writes real Thai
wording. Daniel checks the Thai later. The new files hold no Thai character.

### FR-8 The Forge art

No ElvGames asset enters the app. Every picture is a Forge render from the wave 1 folder. The card
copies only the files the pack uses into `public/rpg/subjects/<subject>/`. The track folder holds
the file list of every copy.

A backdrop is a WebP pair: a phone file at 1080 by 1920 and a desktop file at 1920 by 1080, each
under 250 KB. An item is a transparent view at size 256. The manifest entry of a backdrop names the
pack place, the Forge query and the two sizes. The manifest entry of an item names the asset, the
view and the size.

## Acceptance criteria

Each criterion is falsifiable with a command or an observable.

| ID | Criterion | Check |
| --- | --- | --- |
| AC-1 | The loader falls back to the shared place of the base skin when a pack has no mapping for that place. | `pnpm --dir apps/primary-advantage exec vitest run subject-pack-loader` exits 0, and the test covers a pack without a mapping for `shrine`. |
| AC-2 | Both packs hold the four band shapes, and the family names of each pack match the theme file. | `pnpm --dir apps/primary-advantage exec vitest run subject-pack-data` exits 0. |
| AC-3 | The Math work surface renders outside the skin chrome, and no skin decoration enters it. | `pnpm --dir apps/primary-advantage exec vitest run work-surface` exits 0, and the test asserts that no descendant of the surface has a `cq-` class. |
| AC-4 | The hanzi box never moves on the pinyin toggle and never moves on the gloss toggle. | `pnpm --dir apps/primary-advantage exec vitest run script-stack` exits 0, and the test compares the hanzi markup before and after each toggle. |
| AC-5 | The tone colour appears on the word card only, and never on other text. | `pnpm --dir apps/primary-advantage exec vitest run word-card` exits 0, and the test asserts that a reading text render holds no tone colour. |
| AC-6 | With the flag off, the student home, the lesson step and the game page render the same HTML as a build with no pack, and request no pack asset. | `pnpm --dir apps/primary-advantage exec vitest run flag-off-identity` exits 0. |
| AC-7 | The new files hold no Thai character. | `pnpm --dir apps/primary-advantage exec vitest run thai-slot-scan` exits 0. |
| AC-8 | Every file under `public/rpg/subjects/` has a manifest entry, and every manifest entry of the pack has a file. | `pnpm --dir apps/primary-advantage exec vitest run skin-manifest` exits 0. |
| AC-9 | The hanzi subset file is at or below 250 KB, and each subset file has an OFL text file beside it. | `wc -c apps/primary-advantage/public/rpg/subjects/zhongwen/fonts/noto-sans-sc-subset.woff2` reads at most 256000 bytes, and `ls` shows the OFL file. |
| AC-10 | No file of the pack tree comes from the ElvGames library, and the file list of the pack tree matches the list in the track folder. | `pnpm --dir apps/primary-advantage exec vitest run skin-manifest` exits 0, and the test walks the pack tree. |
| AC-11 | Twelve captures exist for the home, one lesson step and one game, for each subject, at 375 px and at 1280 px. | `ls ~/Desktop/handoff/subject-themes/captures/` lists twelve files, and `captures.md` in the track folder names each file. |
| AC-12 | One reviewed Zhongwen sentence keeps each tone mark on its vowel at 375 px, and the note names the sentence and the marks. | The crop capture sits beside the twelve captures, and `captures.md` names the sentence and each tone mark. |
| AC-13 | The manifest grows by at most 600 lines and by at most 85000 bytes, and the wave 2 scenes stay out. | `wc -l` and `wc -c` of `skin.json` read at most 3560 lines and at most 87000 bytes. |
| AC-14 | The doctor passes, the full Primary suite shows no new failure against the baseline, and no deploy file changes. | `bash measure/doctor.sh` exits 0, `pnpm --dir apps/primary-advantage test` shows no new failure, and `git diff --name-only <base>..HEAD` names no Dockerfile, no cloudbuild file and no workflow file. |

## Delivery

The card is done when the capture set exists. The capture set holds twelve captures: the home, one
lesson step and one game for each subject, at 375 px and at 1280 px. The captures sit in
`~/Desktop/handoff/subject-themes/captures/`, outside the repository. One reviewed Zhongwen
sentence keeps each tone mark on its vowel at 375 px. A crop capture shows the sentence, and a note
names the sentence and its marks. The due date is 2027-01-22. The portfolio outcome is
`subject-themes-apps`.

## Non-goals

- No deploy, no Cloud Run change and no traffic move.
- No app creation. The Math app and the Zhongwen app do not exist in this card.
- No Thai wording. Daniel writes it.
- No new skin chrome. A pack reuses the chrome of the skin.
- No change to the shared rules of `docs/primary-rpg-skin.md`.
- No ElvGames asset, and no hash or checksum of any kind.
- No wave 2 art. The card takes wave 1 only.
- No new dependency, and no change to `package.json` or to the lockfile.

## Risks

| Risk | Control |
| --- | --- |
| The Forge wave 1 art arrives late. | The art tasks carry `deferred:forge` and wait. The other tasks run without art. |
| The hanzi subset grows past the budget. | The budget is 250 KB. A larger set needs a second subset, or a smaller character set. The size check is AC-9. |
| The manifest grows too fast. | The manifest reads 2960 lines today. The budget is 600 lines and 85000 bytes for this card. Wave 2 stays out. |
| The flag off still changes the student pages. | AC-6 compares the rendered HTML. The flag reads a server value, so the client bundle stays as it is. |
| A pack component enters the skin chrome. | AC-3 asserts that the work surface holds no `cq-` class. The review C pass reads the same rule. |
| The tone colour reaches the reading text. | AC-5 asserts that a reading text render holds no tone colour. |

## Start gate

The card starts when the Forge wave 1 art is in `~/Desktop/handoff/subject-themes/art/`. The folder
exists and holds no file at the time of this spec. Until then, the work is planning only.
