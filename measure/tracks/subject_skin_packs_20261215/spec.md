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

The design authority is `docs/primary-rpg-skin.md`, approved 2026-10-06. Rule 1 allows Forge
assets only, and no ElvGames asset anywhere. Rule 3 gives every page a place. Rule 4 keeps reading
protected. Rule 5 gives every 3D interaction a 2D fallback.

## Sources

| Source | Use |
| --- | --- |
| `~/Desktop/handoff/subject-themes/theme-math.md` sections 2 to 6 | The Math palette, the four bands, the guide, the scene set, the item set, the home, the work surface |
| `~/Desktop/handoff/subject-themes/theme-zhongwen.md` sections 2 to 6, and section 10 | The Zhongwen palette, the four bands, the guides, the tone table, the script stack, the scene set, the item set, the home, the Thai slots |
| `docs/primary-rpg-skin.md` | The rules of the skin, the places, the interaction model |
| `apps/primary-advantage/public/rpg/skin.json` | The skin manifest: 2960 lines, 66898 bytes, 244 file entries, version 1.2.0 |
| `apps/primary-advantage/lib/rpg/places.ts` | The 13 base places, the art paths, the boss paths |
| `packages/domain/src/primary-home/contracts.ts` | The student home contract, which gains the finished-lesson count |
| `packages/domain/src/primary-quest/templates.ts` | The quest roster, which gains the Ink Blot template |

The file `theme.sha256` is read only by the theme owner. The card adds no hash, because the
repository policy forbids a hash without a contract that requires one.

## Defaults chosen

The card names no flag, no folder and no subsetting method. The card gives a 256000-byte budget as
a default. Each default below is a choice, not an owner decision. The owner may reverse any of
them.

| # | Default chosen | Reason |
| --- | --- | --- |
| D-1 | The preview flag is the server environment variable `SUBJECT_SKIN_PACK`. Its values are `off` (the default), `math` and `zhongwen`. An unset or unknown value reads as `off`. | The app has no flag module. It reads server environment values in the page files, for example `voiceConfigFromEnv(process.env)` in the student home. The name has no `NEXT_PUBLIC_` prefix, so the client bundle does not change when the flag is off. |
| D-2 | The runtime pack contract lives in TypeScript under `apps/primary-advantage/lib/rpg/subject-packs/`, with a Zod schema. | The manifest `skin.json` has no runtime loader. Phase 1 records this. The app reads the art paths from `lib/rpg/places.ts`, not from the manifest. |
| D-3 | The manifest `skin.json` gains the pack file entries from the Forge sync. The `id` and the `avatar` block stay as they are. The `version` moves from 1.2.0 to 1.3.0. | The Forge sync writes the manifest from the Forge build. The app never hand-edits it. |
| D-4 | The pack components live in `apps/primary-advantage/components/subjects/<subject>/`. The pack stylesheet is `apps/primary-advantage/styles/subjects.css`. | The skin chrome lives in `components/rpg/` and `styles/rpg.css`. A subject pack is not skin chrome, so it keeps its own folder and its own prefix. |
| D-5 | The pack art and the pack fonts live under `apps/primary-advantage/public/rpg/subjects/<subject>/`. The font folder holds the two subset files and their OFL text files. | The sync writes the pack art into `public/rpg/`. The sync leaves every file that the manifest does not list alone, so the app-owned font files stay. |
| D-6 | The Math work surface lives in `apps/primary-advantage/components/subjects/math/work-surface.tsx`. Its class is `subject-work-surface`, not `cq-`. It renders inside `.cq-content` and outside every `.cq-panel`. | Skin rule 4 keeps the work surface outside the skin. A `cq-` class would put it back inside the skin chrome. |
| D-7 | The hanzi subset budget is 256000 bytes. The Latin subset budget is 61440 bytes. The subsetting method is `pyftsubset` from fontTools, with `--flavor=woff2`, `--layout-features=*` and a unicode list built from the YCT 1-2 hanzi set. The licence is SIL Open Font License 1.1, and the OFL text file sits beside each subset file. | The card gives the 250 KB default and asks for the method and the licence. The bytes are 256000 and 61440, so one number serves both places. |
| D-8 | The capture names are `<subject>-<screen>-<width>.png`, for example `math-home-375.png` and `zhongwen-lesson-1280.png`. | A flat name sorts the capture folder and proves the count. |
| D-9 | The four band shapes live in one module. The family names differ per subject: Math has See, Learn, Do and Tell. Zhongwen has Meet, Read, Do and Tell. | The theme files give both subjects the same four shapes and different family names. |
| D-10 | The pack labels live in the pack data as `[TH: ...]` slots. The card adds no key to `messages/*.json`. | FR-7 asks for a slot or an English placeholder. The pack labels are data, so the catalogue stays untouched until Daniel writes the Thai. |
| D-11 | A pack backdrop has a phone file and a desktop file, like the base skin. The night look comes from the skin stylesheet, as it does for the base backdrops. | The base manifest holds a `-p` file at 1080 by 1920 and a `-d` file at 1920 by 1080 for each place. The theme files ask for a day and a night picture. The base skin darkens the backdrop in the stylesheet, so the pack follows the base rule and holds two files per place. |
| D-12 | A pack item is a `view` entry with `size: 256`, like the base items. | The base manifest holds each item as `spec: {kind: "view", asset, view, size: 256}`. The theme files ask for 256 by 256 transparent item pictures. |
| D-13 | The Forge sync delivers the pack tree and the manifest entries. The app never hand-copies Forge output and never hand-edits `public/rpg/skin.json`. | `docs/primary-rpg-skin.md` section 6 gives the Forge session the build of `public/rpg/`. The runbook `docs/runbooks/forge-sync-receiving.md` step 6 writes `rpg/skin.json` from the Forge build. The card asks for a copy into the public tree, and the sync is that copy. The owner may reverse this default. |
| D-14 | The pack stylesheet is imported by the pack components. The font rules are `@font-face` rules inside it. No `next/font` call and no layout change. | A global import in `styles/globals.css` would add a stylesheet link to every page, and `next/font` would add a font link to the layout. Both would change the flag-off page, which FR-6 forbids. The font file loads only when the family is used. |
| D-15 | The game capture is the games screen at `/student/games`, the arena place. The Zhongwen backdrop `fresh-market` replaces `arena`. | The theme says "game stage". The `arena` place holds the games screen and the projector dashboard. The game host pages carry no scene and no backdrop. |
| D-16 | The pack contract and the pack components stay in `apps/primary-advantage` for this card. A later app moves the contract into `packages/`. | The repository policy puts shared code in `packages/`, but the card creates no app and no second program. The move happens when the Math app or the Zhongwen app appears. |
| D-17 | The manifest budget is 600 lines and 20102 bytes of growth. The manifest then reads at most 3560 lines and at most 87000 bytes. | The manifest reads 2960 lines and 66898 bytes today. The budget is one number in the criterion and the same number in the risks table. |

## The pack contract

One Zod schema names every field of a pack. The schema lives in
`lib/rpg/subject-packs/schema.ts`. Both packs fill the same schema.

| Field | Type | Meaning |
| --- | --- | --- |
| `id` | `"math" \| "zhongwen"` | The pack id. The flag names it. |
| `title` | string | The English display name of the pack. |
| `places` | `Record<Place, string>` | The base place and the pack place that replaces it. A base place with no entry keeps the shared place. |
| `items` | `Record<string, string>` | The catalog item id and the pack path of its picture. A catalog id with no entry keeps the base picture. |
| `bands` | `Band[]` | The four step families. Each band names its key, its English name, its shape, its colour and its step numbers. |
| `progress` | `{ kind: "bridge" \| "painted-signs"; total: number }` | The home progress of the pack and the number of lessons that fill it. |
| `boss` | `{ artKey: string; name: { en: string; slot: string } }` | The boss art key of the pack and its Thai slot. |
| `tones` | `{ tone: 1 \| 2 \| 3 \| 4 \| "neutral"; color: string }[]` | The tone colours. The Math pack holds none. |
| `workSurface` | `string \| null` | The key of the work surface. The Math pack names it. The Zhongwen pack leaves it null. |
| `labels` | `Record<string, string>` | Every new label of the pack, each one a `[TH: ...]` slot or an English placeholder. |

The shape of a band is the same for both subjects: a circle, a triangle, a square or a hexagon.

## Functional requirements

### FR-1 Scene and item mappings

Each pack maps a place and an item to a pack asset. A place with no mapping in the pack falls back
to the shared place of the base skin. The loader resolves one place to one backdrop pair. The base
skin keeps its own thirteen places. A pack never removes a base place.

The Math pack of wave 1 maps `market-square` over `guild-hall`, `carpenter-yard` over `clearing`
and `counting-house` over `wizard-tower`. The Zhongwen pack of wave 1 maps `shophouse-lane` over
`guild-hall` and `clearing`, `sign-shop` over `wizard-tower` and `fresh-market` over `arena`.
Every other page keeps the shared place. Wave 2 stays out.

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
stays at or below 256000 bytes.

The theme file names the face "Noto Sans CJK SC" and says that the Workbooks font probe found no
need for a new font file. The app copy is a subset of that family. The card asks for the subset, the
licence and the byte budget, so the card decides.

### FR-5 The tone colours, the home progress and the Ink Blot

The tone colours apply to word cards only. The Key Vocabulary step renders word cards, so it takes
the colour too. Reading text and every other text keep the ink colour. The colour never carries a
tone alone: the tone mark always shows.

The Math home shows a bridge that grows one span per finished lesson. The Zhongwen home shows
painted signs that grow one sign per finished lesson. The home contract gains the count of finished
lessons, so both packs read one number.

The Zhongwen pack names the Ink Blot as its boss. The boss art key is `ink-blot`. The shared boss
sprite reads that key and builds the path `/rpg/kit/boss/ink-blot-front.webp`, so the pack needs no
boss component. The quest roster gains one template for the Ink Blot, and its Thai copy holds an
English placeholder. The boss picture comes from the Forge art of wave 1, so the art task holds it.
The fire dragon of the skin does not appear in the Zhongwen pack.

### FR-6 The preview flag

The packs ship as data and components. The base app shows them behind the preview flag, which is
off by default. No deploy, no Cloud Run change and no traffic move happen in this card. A pack goes
live when its own app ships.

With the flag off, the student pages hold the same markup as the Phase 1 baseline, and the page
requests no pack asset. The pack stylesheet loads only when a pack component renders, so the
flag-off page holds no pack stylesheet link.

### FR-7 The Thai strings

Every new Thai string is a `[TH: ...]` slot or an English placeholder. No agent writes real Thai
wording. Daniel checks the Thai later. The new files hold no Thai character. The scan covers the
new files only. A modified file keeps the Thai copy it already holds, such as the quest roster.

### FR-8 The Forge art

No ElvGames asset enters the app. Every picture is a Forge render from the wave 1 folder. The Forge
sync writes the pack files into `public/rpg/subjects/<subject>/` and lists them in the manifest.
The Forge build lists the pack files in its own manifest, so the sync copies them. The app never
hand-copies Forge output and never hand-edits `public/rpg/skin.json`. The track folder holds the
file list of every copy.

A backdrop is a WebP pair: a phone file at 1080 by 1920 and a desktop file at 1920 by 1080, each
under 250 KB. An item is a transparent view at size 256. The manifest entry of a backdrop names the
pack place, the Forge query and the two sizes. The manifest entry of an item names the asset, the
view and the size.

The font files are app-owned, not Forge output. They stay out of the manifest, because the sync
copies every listed file from Forge and removes every file that the old manifest listed and the new
one does not.

## Integration points

The card changes eight shared files and mounts six pack components. The plan names each file.

| Shared file | Change |
| --- | --- |
| `apps/primary-advantage/components/rpg/scene.tsx` | The scene gains an optional `backdrop` pair and an optional `pack` id. The `place` prop keeps its thirteen values, and `data-place` keeps the base place. |
| `apps/primary-advantage/components/rpg/item-icon.tsx` | The icon gains an optional `art` path, so a pack item shows its own picture. |
| `apps/primary-advantage/components/lesson/lesson-step-rail.tsx` | The rail mounts the step band for the open step. |
| `apps/primary-advantage/components/lesson/lesson-progress-bar.tsx` | The bar renders the new work-surface task when the pack is on. |
| `apps/primary-advantage/components/lesson/task/task-reading.tsx` | The reading task mounts the script stack for the Zhongwen pack. |
| `apps/primary-advantage/components/lesson/games/lesson-flashcard-game.tsx` | The flashcard game mounts the tone-coloured word card. |
| `packages/domain/src/primary-home/contracts.ts` and `home.ts` | The home contract and its query gain the count of finished lessons. |
| `packages/domain/src/primary-quest/templates.ts` | The quest roster gains one Ink Blot template. |

## Acceptance criteria

Each criterion is falsifiable with a command or an observable.

| ID | Criterion | Check |
| --- | --- | --- |
| AC-1 | The loader falls back to the shared place of the base skin when a pack has no mapping for that place. | `pnpm --dir apps/primary-advantage exec vitest run subject-pack-loader` exits 0, and the test covers a pack without a mapping for `shrine`. |
| AC-2 | Both packs hold the four band shapes, and the family names of each pack match the theme file. | `pnpm --dir apps/primary-advantage exec vitest run subject-pack-data` exits 0. |
| AC-3 | The Math work surface renders outside the skin chrome, and no skin decoration enters it. | `pnpm --dir apps/primary-advantage exec vitest run work-surface` exits 0, and the test asserts that no descendant of the surface has a `cq-` class. |
| AC-4 | The hanzi box never moves on the pinyin toggle and never moves on the gloss toggle. | `pnpm --dir apps/primary-advantage exec vitest run script-stack` exits 0, and the test compares the hanzi markup before and after each toggle. |
| AC-5 | The tone colour appears on the word card only, and never on other text. | `pnpm --dir apps/primary-advantage exec vitest run word-card` exits 0, and the test asserts that a reading text render holds no tone colour. |
| AC-6 | With the flag off, the three student pages hold the same markup as the Phase 1 baseline, and they request no pack asset. | `pnpm --dir apps/primary-advantage exec vitest run flag-off-identity` exits 0, and the test compares the render with `measure/tracks/subject_skin_packs_20261215/baseline/home.html`, `baseline/lesson.html` and `baseline/games.html`. |
| AC-7 | The new files hold no Thai character. | `pnpm --dir apps/primary-advantage exec vitest run thai-slot-scan` exits 0. |
| AC-8 | Every pack art file has a manifest entry, and every manifest entry of a pack has a file. | `pnpm --dir apps/primary-advantage exec vitest run skin-manifest` exits 0, and the test walks the pack art tree and skips the font folder. |
| AC-9 | The hanzi subset file is at or below 256000 bytes, and each subset file has an OFL text file beside it. | `wc -c apps/primary-advantage/public/rpg/subjects/zhongwen/fonts/noto-sans-sc-subset.woff2` reads at most 256000 bytes, and `ls` shows the OFL file. |
| AC-10 | No file of the pack tree comes from the ElvGames library, and the file list of the pack tree matches the list in the track folder. | `pnpm --dir apps/primary-advantage exec vitest run skin-manifest` exits 0, and the test walks the pack tree. |
| AC-11 | Twelve captures exist for the home, one lesson step and one game, for each subject, at 375 px and at 1280 px. | `ls ~/Desktop/handoff/subject-themes/captures/` lists twelve files, and `captures.md` in the track folder names each file. |
| AC-12 | One reviewed Zhongwen sentence keeps each tone mark on its vowel at 375 px, and the note names the sentence and the marks. | The crop capture sits beside the twelve captures, and `captures.md` names the sentence and each tone mark. |
| AC-13 | The manifest grows by at most 600 lines and by at most 20102 bytes, and the wave 2 scenes stay out. | `wc -l` and `wc -c` of `skin.json` read at most 3560 lines and at most 87000 bytes. |
| AC-14 | The doctor passes, the full Primary suite shows no new failure against the baseline, and no deploy file changes. | `bash measure/doctor.sh` exits 0, `pnpm --dir apps/primary-advantage test` shows no new failure, and `git diff --name-only <base>..HEAD` names no Dockerfile, no cloudbuild file and no workflow file. |
| AC-15 | The Zhongwen pack names the Ink Blot, and the roster holds a template for it. | `pnpm --dir packages/domain test` exits 0, and the roster holds a template whose boss art key is `ink-blot`. `pnpm --dir apps/primary-advantage exec vitest run subject-pack-data` exits 0, and the pack data holds no `dragon-fire` key. |
| AC-16 | The home contract holds the count of finished lessons, and the bridge shows one span per finished lesson. | `pnpm --dir packages/domain test` exits 0, and `pnpm --dir apps/primary-advantage exec vitest run home-progress` exits 0. |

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
| The hanzi subset grows past the budget. | The budget is 256000 bytes. A larger set needs a second subset, or a smaller character set. The size check is AC-9. |
| The manifest grows too fast. | The manifest reads 2960 lines today. The budget is 600 lines and 20102 bytes for this card. Wave 2 stays out. |
| The flag off still changes the student pages. | AC-6 compares the markup with the Phase 1 baseline. The flag reads a server value, and the pack stylesheet loads only with a pack component. |
| A pack component enters the skin chrome. | AC-3 asserts that the work surface holds no `cq-` class. The review C pass reads the same rule. |
| The tone colour reaches the reading text. | AC-5 asserts that a reading text render holds no tone colour. |
| The next skin sync drops the pack files. | The pack files come from the Forge sync itself, and the manifest lists them. The sync removes only files that the old manifest listed and the new one does not. |

## Track ownership

This card owns the pack art, the pack file list, the manifest entries and the theme scene list.

The Math program track holds a task in its Phase 5: "Math backdrops and item icons from the forge
pack into `skin.json`". That task moves to this card. The Zhongwen program track holds a task in
its Phase 4: "Chinatown and temple backdrops and icons from the forge pack". That task moves to this
card as well, and the temple part is dropped. The theme forbids a temple or shrine backdrop.

Both program tracks keep their content work, their graph work and their captures.

## Start gate

The card starts when the Forge wave 1 art is in `~/Desktop/handoff/subject-themes/art/` and the
Forge build lists the pack files in its own manifest. The folder exists and holds no file at the
time of this spec. Until then, the work is planning only.
