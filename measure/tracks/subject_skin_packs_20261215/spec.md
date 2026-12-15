# Specification: Subject skin packs (Math, Zhongwen)

Track ID: `subject_skin_packs_20261215`. Type: feature. Lane: standard. Spec mode: classic FR list.
Plan: [plan.md](./plan.md). Test strategy: [test-strategy.md](./test-strategy.md).

## Overview

The Chibi Quest skin of Primary Advantage gains two subject packs. The Math pack is Tally Town. The
Zhongwen pack is Shophouse Lane. Each pack holds a scene set, an item set, the four step-family
bands, and its own progress on the student home. The packs ship as data and components. The base
app shows them behind a preview flag. No traffic moves in this card. A pack goes live when its own
app ships. No 3D interaction enters this card.

Daniel, chat, 2026-12-15 13:00: "I want you to synthesize them and implement". His approval covers
the work until it is live.

The design authority is `docs/primary-rpg-skin.md`, approved 2026-10-06. Rule 1 allows Forge
assets only, and no ElvGames asset anywhere. Rule 3 gives every page a place. Rule 4 keeps reading
protected. Rule 5 gives every 3D interaction a 2D fallback. This card builds no 3D interaction, so
rule 5 has no work here.

## Sources

| Source | Use |
| --- | --- |
| `~/Desktop/handoff/subject-themes/theme-math.md` sections 2 to 6 | The Math palette, the four bands, the guide, the scene set, the item set, the home, the work surface |
| `~/Desktop/handoff/subject-themes/theme-zhongwen.md` sections 2 to 6, and section 10 | The Zhongwen palette, the four bands, the guides, the tone table, the script stack, the scene set, the item set, the home, the Thai slots |
| `~/Desktop/handoff/subject-themes/art/` | The wave 1 art and the item files. The dated record is below. |
| `docs/primary-rpg-skin.md` | The rules of the skin, the places, the interaction model |
| `apps/primary-advantage/public/rpg/skin.json` | The skin manifest: 2960 lines, 66898 bytes, 244 file entries, version 1.2.0 |
| `apps/primary-advantage/lib/rpg/places.ts` | The 13 base places, the art paths, the boss paths |
| `packages/domain/src/primary-home/contracts.ts` | The student home contract, which gains the finished-lesson count |
| `packages/domain/src/primary-quest/templates.ts` | The quest roster, which keeps its four templates |
| `measure/tracks/zhongwen_advantage_program_20261006/sources.md` | The YCT 1 word list, the source of the hanzi subset |

The file `theme.sha256` is read only by the theme owner. The card adds no hash, because the
repository policy forbids a hash without a contract that requires one.

## The art record

The Forge wave 1 art arrived on 2026-12-15. The folder `~/Desktop/handoff/subject-themes/art/` holds
110 files: 51 for Math, 58 for Zhongwen and the README. The Math theme holds 44 art files (4
characters, 28 backdrops, 10 items, 2 covers), and the Zhongwen theme holds 51 (12 characters, 28
backdrops, 10 items, 1 cover). Each theme holds six manifest files and a check table. The
`independent look` column of each check table is empty, and the table says the orchestrator fills it
later. The check is not a gate of this card.

The art is raw art. It is not a Forge `skin.json` build, so the Forge sync has nothing to copy. This
card builds its own pack tree from the art (D-13).

The wave 1 backdrops are the three Math scenes `market-square`, `carpenter-yard` and
`counting-house`, and the three Zhongwen scenes `shophouse-lane`, `sign-shop` and `fresh-market`.
Each holds four files under 250000 bytes. The ten items of each theme are PNG files at 256 by 256
with alpha, at most 75365 bytes. The four wave 2 scenes of each theme stay out of the card.

No Ink Blot front and no Ink Blot strip exists in the art. The boss gap sits in FR-5 and in the risks.

## Defaults chosen

The PM card names no flag, no folder and no subsetting method. It gives a 256000-byte budget as a
default. Each default below is a choice, not an owner decision. The owner may reverse any of them.

| # | Default chosen | Reason |
| --- | --- | --- |
| D-1 | The preview flag is the server environment variable `SUBJECT_SKIN_PACK`. Its values are `off` (the default), `math` and `zhongwen`. An unset or unknown value reads as `off`. | The app has no flag module. It reads server environment values in the page files, for example `voiceConfigFromEnv(process.env)` in the student home. The name has no `NEXT_PUBLIC_` prefix, so the client bundle does not change when the flag is off. |
| D-2 | The runtime pack contract lives in TypeScript under `apps/primary-advantage/lib/rpg/subject-packs/`, with a Zod schema. | The manifest `skin.json` has no runtime loader. Phase 1 records this. The app reads the art paths from the pack data, not from a manifest. |
| D-3 | The shared manifest `public/rpg/skin.json` stays untouched by this card. Each pack holds its own manifest at `public/rpg/subjects/<subject>/pack-manifest.json`, written by the build script. | The Forge sync copies the whole shared manifest and removes every file that the old shared manifest listed and the new one does not. A pack entry in the shared manifest would lose its files at the next sync. |
| D-4 | The pack components live in `apps/primary-advantage/components/subjects/<subject>/`. The pack stylesheet is `apps/primary-advantage/styles/subjects.css`. | The skin chrome lives in `components/rpg/` and `styles/rpg.css`. A subject pack is not skin chrome, so it keeps its own folder and its own prefix. |
| D-5 | The pack art and the pack fonts live under `apps/primary-advantage/public/rpg/subjects/<subject>/`. The font folder holds the two subset files and their OFL text files. | The Forge sync leaves every file that the manifest does not list alone, so the pack tree survives the next sync. |
| D-6 | The Math work surface lives in `apps/primary-advantage/components/subjects/math/work-surface.tsx`. Its class is `subject-work-surface`, not `cq-`. It renders inside `.cq-content` and outside every `.cq-panel`. | Skin rule 4 keeps the work surface outside the skin. A `cq-` class would put it back inside the skin chrome. |
| D-7 | The hanzi subset budget is 256000 bytes. The Latin subset budget is 61440 bytes. The tool is `pyftsubset` from fontTools, with `--flavor=woff2` and `--layout-features=*`. The hanzi face is the SC face of `/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc` at font number 2, weight 400. The Latin face is `/usr/share/fonts/truetype/noto/NotoSans-Regular.ttf`, weight 400. The hanzi list is the characters of the sample sentence plus the YCT 1 list in `measure/tracks/zhongwen_advantage_program_20261006/sources.md`. The Latin list is U+0020 to U+007E, the 26 pinyin letters ā á ǎ à ē é ě è ī í ǐ ì ō ó ǒ ò ū ú ǔ ù ǖ ǘ ǚ ǜ ü, U+0261, U+0300 to U+0304 and U+030C. The licence is SIL Open Font License 1.1, and the OFL text file sits beside each subset file. | The card gives the 250 KB default and asks for the method and the licence. The bytes are 256000 and 61440, so one number serves both places. The reviewer measured 81344 bytes for the hanzi subset and 19044 bytes for the Latin subset. |
| D-8 | The capture names are `<subject>-<screen>-<width>.png`, for example `math-home-375.png` and `zhongwen-lesson-1280.png`. The sentence crop is `zhongwen-sentence-tone-375.png`. | A flat name sorts the capture folder and proves the count. |
| D-9 | The four band shapes live in one module. The family names differ per subject: Math has See, Learn, Do and Tell. Zhongwen has Meet, Read, Do and Tell. | The theme files give both subjects the same four shapes and different family names. |
| D-10 | The pack labels live in the pack data as `[TH: ...]` slots. The card adds no key to `messages/*.json`. | FR-7 asks for a slot. The pack labels are data, so the catalogue stays untouched until Daniel writes the Thai. |
| D-11 | A pack place holds four files in the pack tree: `<place>-portrait-day.webp`, `<place>-portrait-night.webp`, `<place>-landscape-day.webp` and `<place>-landscape-night.webp`. The night file replaces the CSS darkening for the pack backdrops. The base skin keeps its two files per place and its CSS darkening. | The delivered art holds four files per place. The base skin darkens the backdrop in `styles/rpg.css`, so a pack backdrop uses its own night file. |
| D-12 | A pack item is a PNG file at 256 by 256 with alpha, copied into `public/rpg/subjects/<subject>/items/`. It is not a `view` entry. | The delivered items are PNG files. The base manifest holds each base item as a `view` entry, but the pack items are not base items. |
| D-13 | The card writes its own build script, `apps/primary-advantage/scripts/build-subject-packs.ts`. The script converts the raw handoff art into the pack tree and writes the pack manifest. The app never hand-copies the art and never hand-edits the shared manifest. | The handoff folder holds raw art, not a Forge build, so the Forge sync has nothing to copy. One script, rerunnable, with a test. |
| D-14 | The pack stylesheet is imported by the pack components, not by `styles/globals.css`. Every rule names a `subject-` class. With the flag off the markup holds no pack class and no `/rpg/subjects/` URL. | A global import would change every page. The card does not claim that the flag-off page holds no pack stylesheet link, because a static import adds one through the module graph. |
| D-15 | The game capture of each subject is the lesson vocabulary game at base step 10, the `arena` place. The games catalogue and the games story page hold the same place, so they take the same pack backdrop. | The theme gives `fresh-market` to the lesson games. `/student/games` is a catalogue of games, not a game. |
| D-16 | The pack contract and the pack components stay in `apps/primary-advantage` for this card. A later app moves the contract into `packages/`. | The repository policy puts shared code in `packages/`, but the card creates no app and no second program. The move happens when the Math app or the Zhongwen app appears. |
| D-17 | The manifest budget is measured against `baseline.md`: the shared manifest grows by at most 600 lines and by at most 20102 bytes, and the received `version` and `avatar` values stay as `baseline.md` records them. | The sync copies the whole Forge manifest, so the app never sets those values. A backdrop entry is 13 lines and an item entry 12 lines, so the line budget can bind. |
| D-18 | The Ink Blot quest template lives in the domain package at `packages/domain/src/primary-quest/pack-templates.ts`, in a list named `PACK_QUEST_TEMPLATES`. It never enters `QUEST_TEMPLATES`. The resolver `questTemplate(id)` reads the shared list first and the pack list second. The teacher quest page gives the form the shared list alone, unless the flag names a pack; then it appends the templates of that pack. | The shared list reaches every teacher at the next traffic move. The packs show only behind the flag. |
| D-19 | The Ink Blot boss art key is `ink-blot`. The card ships no boss file, because the art holds none. The boss art path of `ink-blot` falls back to the shared `goblin-king` files, so no screen shows a broken sprite. | The battle page and the live dashboard read the strip files, not the front file. A missing file would show an empty sprite behind the flag. |
| D-20 | The pack id reaches the client components as a prop: `pack: PackId \| "off"` on `LessonCard`, `LessonProgressBar`, `LessonStepRail`, `TaskReading` and `LessonFlashcardGame`. The card holds no pack context file. | One prop shape keeps the flag in one place, the page, and the tree explicit. |
| D-21 | The painted signs carry no headword in this card. Each sign shows the lesson number only. | The headword is a Chinese lesson word, and the base lesson reads English. The Chinese lesson content belongs to the Zhongwen program. |
| D-22 | The ten pack items of each pack are display data. The pack tree holds the files and the pack data names their paths. No screen shows them, and the child cannot wear them, until the Forge-owned avatar catalog gains them. | The theme says a child earns an item in Math and wears it in every subject. The avatar catalog is Forge-owned, so the card cannot add the entries. |
| D-23 | The card builds the presentational script stack, the pinyin toggle and the tap on a hanzi. The Zhongwen program keeps the tone audio, the injection of the Chinese lesson content and the Chinese data. | The two tracks would otherwise build the same component. The ownership change goes to the PM in Task 1.2. |

## The pack contract

One Zod schema names every field of a pack. The schema lives in
`lib/rpg/subject-packs/schema.ts`. Both packs fill the same schema.

| Field | Type | Meaning |
| --- | --- | --- |
| `id` | `"math" \| "zhongwen"` | The pack id. The flag names it. |
| `title` | string | The English display name of the pack. |
| `places` | `Partial<Record<Place, string>>` | The base place and the pack place that replaces it. A base place with no entry keeps the shared place. |
| `items` | `Record<string, string>` | The pack item id and the pack path of its picture. The items are display data (D-22). |
| `bands` | `Band[]` | The four step families. Each band names its key, its English name, its shape, its fill colour, its text colour and its base step numbers. |
| `progress` | `{ kind: "bridge" \| "painted-signs"; total: number }` | The home progress of the pack and the number of lessons that fill it. |
| `tones` | `{ tone: 1 \| 2 \| 3 \| 4 \| "neutral"; color: string }[]` | The tone colours. The Math pack holds none. |
| `workSurface` | `string \| null` | The key of the work surface. The Math pack names it. The Zhongwen pack leaves it null. |
| `labels` | `Record<string, string>` | Every new label of the pack, each one a `[TH: ...]` slot. |

A band holds `key`, `name`, `shape`, `fill`, `text` and `steps`. The shape is the same for both
subjects: a circle, a triangle, a square or a hexagon. The steps are the base step numbers of the
lesson, from 1 to 14.

## Functional requirements

### FR-1 Scene and item mappings

Each pack maps a place and an item to a pack asset. A place with no mapping in the pack falls back
to the shared place of the base skin. The loader resolves one base place to one backdrop set of four
files. The base skin keeps its own thirteen places. A pack never removes a base place.

The Math pack of wave 1 maps `market-square` over `guild-hall`, `carpenter-yard` over `clearing`
and `counting-house` over `wizard-tower`. The Zhongwen pack of wave 1 maps `shophouse-lane` over
`guild-hall` and `clearing`, `sign-shop` over `wizard-tower` and `fresh-market` over `arena`.
Every other page keeps the shared place. Wave 2 stays out.

The Math pack holds these ten item ids, each with the path
`/rpg/subjects/math/items/<item-id>.png`: `abacus-shield`, `balance-scale`, `bead-belt`,
`builders-apron`, `carpenters-square`, `drawing-compass`, `folding-ruler`, `paper-kite`,
`sand-timer` and `tally-stick`. The Zhongwen pack holds these ten, each with the path
`/rpg/subjects/zhongwen/items/<item-id>.png`: `abacus-shield`, `bun-basket`, `enamel-cup`,
`festival-drum`, `ink-stone`, `name-seal`, `painters-apron`, `paper-fan`, `teapot` and
`writing-brush`. The `abacus-shield` file is the same file in both packs.

### FR-2 The four step-family bands

Both packs use the same four band shapes: circle, triangle, square and hexagon. One module holds
the shapes and the band contract. Each pack names its four families, their fill colour, their text
colour and their base steps.

The band of a base step is the family of the theme step at the same position. The Math theme has 12
steps and the Zhongwen theme has 13. Base step 13 and base step 14 hold no band in the Math pack.
Base step 14 holds no band in the Zhongwen pack.

| Base step | Base name | Math theme step | Math family | Zhongwen theme step | Zhongwen family |
| --- | --- | --- | --- | --- | --- |
| 1 | Introduction | `warm-up` | See | `before-you-read` | Meet |
| 2 | Preview Vocabulary | `key-words` | See | `key-vocabulary` | Meet |
| 3 | First Reading | `learn` | Learn | `read-the-article` | Read |
| 4 | Vocabulary Collection | `try-together` | Learn | `collect-vocabulary` | Do |
| 5 | Deep Reading | `practice` | Do | `deep-reading-notes` | Read |
| 6 | Sentence Collection | `read-the-problem` | Do | `collect-sentences` | Do |
| 7 | Multiple Choice | `explain-your-thinking` | Tell | `comprehension-check` | Read |
| 8 | Short Answer | `check` | Tell | `short-answer` | Tell |
| 9 | Vocabulary Flashcards | `play` | Do | `vocabulary-practice` | Do |
| 10 | Vocabulary Matching | `challenge` | Do | `sentence-practice` | Do |
| 11 | Sentence Flashcards | `language-questions` | Tell | `writing-practice` | Do |
| 12 | Sentence Activities | `lesson-reflection` | Tell | `language-questions` | Tell |
| 13 | Language Questions | none | none | `lesson-reflection` | Tell |
| 14 | Lesson Summary | none | none | none | none |

The eight fill and text pairs come from the theme files.

| Pack | Family | Shape | Fill | Text |
| --- | --- | --- | --- | --- |
| Math | See | circle | `#fed7aa` | `#7c2d12` |
| Math | Learn | triangle | `#dbeafe` | `#1e3a8a` |
| Math | Do | square | `#ccfbf1` | `#134e4a` |
| Math | Tell | hexagon | `#ede9fe` | `#4c1d95` |
| Zhongwen | Meet | circle | `#f5d0fe` | `#701a75` |
| Zhongwen | Read | triangle | `#99f6e4` | `#134e4a` |
| Zhongwen | Do | square | `#fde68a` | `#78350f` |
| Zhongwen | Tell | hexagon | `#e7e5e4` | `#1c1917` |

The Math program track owns the 12-step constant of the Math lesson in its Phase 4. This card shows
the band of the base lesson and does not change that constant.

### FR-3 The Math flat work surface

The Math work surface sits outside the skin, under skin rule 4. It is a flat cream box, and its
cream token is `#fff7ed`. No texture, no backdrop, no sprite, no guide and no band enters it.

The surface renders inside base step 3, the First Reading step, when the pack is Math. The card adds
no step, no lesson task file and no change to the saved progress. The lesson keeps its fourteen
steps, its rail of fourteen segments and its timer rule.

This card builds the box only. It holds one fixture: a number line from 0 to 10 with the value 7.
The number, the bar model, the array and the place-value chart belong to the later Math app.

The pack contract names the surface under the key `workSurface`. The skin document gains a section
that names the component and the folder. The shared rules of the document stay as they are.

The Zhongwen pack keeps its reading column outside the skin as well. The reading column is plain
cream, and its cream token is `#fffbeb`. A stroke-order player on a writing grid stays out of scope.

### FR-4 The Zhongwen script stack

The script stack has a fixed order: pinyin above, hanzi in the middle, the Thai gloss below. The
hanzi never moves when a layer hides. The pinyin toggle hides the pinyin layer and never shifts the
hanzi baseline. A tap on a hanzi shows the Thai gloss below the line. There is no gloss toggle.

The sizes are the minimums of the theme file: hanzi 32 px in the reading column, hanzi 96 px on a
word card, and pinyin 20 px. The renderer contract of the font probe stays: the cells sit side by
side with an equal width, the pinyin sits above its hanzi, and a word never splits across lines.

The reading task branches. With the pack `zhongwen`, the task renders the script stack for the
sample sentence in a plain cream column that holds no `cq-` class, and the tap-to-seek of the shared
reading passage stays in the English column. With the flag off, the old `cq-panel` markup stays as
it is.

The hanzi face is a Noto Sans CJK SC subset. The latin face is Noto Sans. The licence and the
subsetting method are recorded in the track folder. The hanzi subset stays at or below 256000 bytes
and the latin subset at or below 61440 bytes.

The sample sentence lives in the committed fixture `lib/rpg/subject-packs/zhongwen-sample.ts`. Its
type is `{ syllables: { hanzi: string; pinyin: string; tone: 1 | 2 | 3 | 4 | "neutral"; gloss: string }[]; gloss: string }`.
The fixture holds one sentence. The sentence source is the Workbooks font probe sentence of the
track `subject_looks_20261215`. Where that probe sentence is not readable at build time, the source
is the YCT 1 word list in `measure/tracks/zhongwen_advantage_program_20261006/sources.md`, and the
implementer writes one sentence from those words. The fixture marks the text as unreviewed fixture
text.

The Chinese-speaker review of the sentence, the tone table and the forms is not a gate of this
card. The Zhongwen program reviews start on 2027-02-01, after the due date of this card. The card
proves the layout instead: a crop at 375 px shows each tone mark on its vowel. The limit is a
disclosed risk and it sits in the note of the captures.

### FR-5 The tone colours, the home progress and the Ink Blot

The tone colours apply to word cards only. The Key Vocabulary step renders word cards, so it takes
the colour too. Reading text and every other text keep the ink colour. The colour never carries a
tone alone: the tone mark always shows.

| Tone | Colour | Hex |
| --- | --- | --- |
| 1 | Blue | `#1d4ed8` |
| 2 | Amber brown | `#92400e` |
| 3 | Teal | `#115e59` |
| 4 | Plum | `#86198f` |
| Neutral | Grey | `#4b5563` |

The Math home shows a bridge that grows one span per finished lesson. The Zhongwen home shows
painted signs that grow one sign per finished lesson. The home contract gains the count of finished
lessons, so both packs read one number.

A lesson is finished when the assignment row of the student has `completed` true or the status
`COMPLETED`. Three edge cases hold. A student with no finished lesson has the count 0, and the
bridge shows no span. A student with more than 14 finished lessons has the real count, and the
bridge shows 14 spans. An assignment row with no article still counts when its row says that the
lesson is finished, and a lesson with no assignment row never counts. The count never holds the row
of another student.

The painted signs carry no headword in this card (D-21). Each sign shows the lesson number.

The Zhongwen pack names the Ink Blot as its boss. The quest roster of the shared skin keeps its four
templates. The pack template lives in the pack list of the domain (D-18) and holds these fields.

| Field | Value |
| --- | --- |
| `id` | `ink-blot-raid` |
| `title` | `{ en: "The Ink Blot Raid", th: "[TH: the ink blot raid title]" }` |
| `boss.artKey` | `ink-blot` |
| `boss.name` | `{ en: "The Ink Blot", th: "[TH: the ink blot boss name]" }` |
| `boss.hpPerStudent` | `EXPECTED_DAMAGE_PER_STUDENT` |
| `gameId` | `hero-vs-zombie` |
| `contentMode` | `vocabulary` |
| `goals` | `{ key: "read-3-days", kind: "reading-days", days: 3, powerUp: "shield" }`, `{ key: "accuracy-80", kind: "accuracy", percent: 80, minQuestions: 20, powerUp: "sharp-blade" }`, `{ key: "streak-5", kind: "streak", days: 5, powerUp: "rally-horn" }` |

The boss art of a pack needs four files: the front WebP and the three 8-frame strips `idle`, `hit`
and `death`. The shared boss sprite builds the strip path `/rpg/kit/boss/<key>-<clip>-strip.png`,
and the front path comes from `/rpg/kit/boss/<key>-front.webp`. The handoff art holds no Ink Blot
file, so the card ships no boss file and the art key falls back to the shared boss sprite (D-19).
The fire dragon of the skin does not appear in the Zhongwen pack.

### FR-6 The preview flag

The packs ship as data and components. The base app shows them behind the preview flag, which is
off by default. No deploy, no Cloud Run change and no traffic move happen in this card. A pack goes
live when its own app ships.

With the flag off, the student pages hold the same markup as the Phase 1 baseline. The markup holds
no pack class and no `/rpg/subjects/` URL. The teacher quest page gives the form the same template
list as today. The lesson rail renders the fourteen steps with no band.

### FR-7 The Thai strings

Every new Thai string is a `[TH: ...]` slot. No agent writes real Thai wording. Daniel checks the
Thai later. The new files hold no Thai character.

The scan covers these roots: `lib/rpg/subject-packs/`, `lib/rpg/subject-pack-flag.ts`,
`components/subjects/`, `styles/subjects.css`, `packages/domain/src/primary-quest/pack-templates.ts`,
the new test files, the text files under `public/rpg/subjects/`, and the `*.md` files of this track
folder. The scan skips the `.woff2`, `.webp` and `.png` files.

The scan holds two rules. Every slot in the scanned files has the form `[TH: ...]`, checked by the
regular expression `\[TH: [^\]]+\]`. The `th` copy of the Ink Blot template holds no character from
U+0E00 to U+0E7F. A modified file keeps the Thai copy it already holds.

### FR-8 The art

No ElvGames asset enters the app. Every picture comes from the wave 1 folder of the handoff. The
build script copies the wave 1 files into `public/rpg/subjects/<subject>/` and writes the pack
manifest. The app never hand-copies the art and never hand-edits the shared manifest. The track
folder holds the file list of every copy.

A backdrop is a WebP of four files per place: portrait at 1080 by 1920 and landscape at 1920 by 1080,
day and night, each under 250000 bytes. An item is a PNG at 256 by 256 with alpha. The pack manifest
names each copied file with its kind, its source path in the handoff folder, its spec and its byte
size.

The font files are app-owned, not Forge output. They stay out of the pack manifest, because the
build script writes only the art.

## Integration points

The card changes the shared files below and mounts the pack components. The plan names each file.

| Shared file | Change |
| --- | --- |
| `apps/primary-advantage/components/rpg/scene.tsx` | The scene gains an optional `pack` id. It resolves the pack backdrop set through the loader. The `place` prop keeps its thirteen values, and `data-place` keeps the base place. |
| `apps/primary-advantage/lib/rpg/places.ts` | The boss art key of a missing pack boss falls back to the shared boss files. |
| `apps/primary-advantage/components/lesson/lesson-card.tsx` | The card takes the `pack` prop and passes it down. |
| `apps/primary-advantage/components/lesson/lesson-progress-bar.tsx` | The bar takes the `pack` prop, mounts the work surface in base step 3, and passes the pack to the rail, the reading task, the flashcard game and the vocabulary game. |
| `apps/primary-advantage/components/lesson/lesson-step-rail.tsx` | The rail takes the `pack` prop and mounts the band of the open step. |
| `apps/primary-advantage/components/lesson/task/task-reading.tsx` | The reading task takes the `pack` prop and mounts the script stack in a plain cream column. |
| `apps/primary-advantage/components/lesson/task/task-vocabulary-game.tsx` | The game takes the `pack` prop and gives its scene the pack backdrop. |
| `apps/primary-advantage/components/lesson/games/lesson-flashcard-game.tsx` | The flashcard game takes the `pack` prop and mounts the word card. |
| `packages/domain/src/primary-home/contracts.ts` and `home.ts` | The home contract and its query gain the count of finished lessons. |
| `packages/domain/src/primary-quest/templates.ts` | The resolver reads the pack list after the shared list. The shared list keeps its four templates. |
| `packages/domain/src/primary-quest/pack-templates.ts` | The new file holds the Ink Blot template and the pack template list. |
| `apps/primary-advantage/app/[locale]/teacher/quest/page.tsx` | The page gives the form the shared list, plus the pack list when the flag names a pack. |
| `apps/primary-advantage/lib/student-view.ts` | The preview home model gains the count of finished lessons. |
| The student pages and the lesson game with a scene | Ten sites pass the pack id to their scene: the home (`student/home/page.tsx:164`), the assignments (`student/assignments/page.tsx:113`), the vocabulary (`student/vocabulary/page.tsx:30`), the lesson (`student/lesson/[id]/page.tsx:67` and `:86`), the reedy (`student/reedy/page.tsx:42` and `:64`), the games catalogue (`student/games/(catalog)/page.tsx:53`), the games story (`student/games/story/page.tsx:33`) and the lesson vocabulary game (`components/lesson/task/task-vocabulary-game.tsx:131`). |

## Acceptance criteria

Each criterion is falsifiable with a command or an observable.

| ID | Criterion | Check |
| --- | --- | --- |
| AC-1 | The loader falls back to the shared place of the base skin when a pack has no mapping for that place. | `pnpm --dir apps/primary-advantage exec vitest run subject-pack-loader` exits 0, and the test covers a pack without a mapping for `shrine`. |
| AC-2 | Both packs hold the four band shapes, the eight fill and text pairs, and a family for every base step of the table in FR-2. | `pnpm --dir apps/primary-advantage exec vitest run subject-pack-data` exits 0, and the test asserts the family or the absence of a family for each of the fourteen base steps of each pack, the eight fill and text pairs, the four shapes, the ten item ids of each pack and the five tone colours. |
| AC-3 | The Math work surface renders outside the skin chrome, inside base step 3, and no skin decoration enters it. | `pnpm --dir apps/primary-advantage exec vitest run work-surface` exits 0, and the test asserts that no descendant of the surface has a `cq-` class, that the surface renders in base step 3, and that the lesson holds fourteen steps. |
| AC-4 | The hanzi box never moves when the pinyin layer hides, and a tap on a hanzi shows the gloss below the line. | `pnpm --dir apps/primary-advantage exec vitest run script-stack` exits 0, and the test compares the hanzi markup before and after the pinyin toggle. |
| AC-5 | The tone colour appears on the word card only, and never on other text. | `pnpm --dir apps/primary-advantage exec vitest run word-card` exits 0, and the test asserts that a reading text render holds no tone colour. |
| AC-6 | With the flag off, the student pages hold the markup of the Phase 1 baseline, the markup holds no pack class and no `/rpg/subjects/` URL, the teacher quest page gives the form the same template list, and the lesson rail renders the fourteen steps with no band. | `pnpm --dir apps/primary-advantage exec vitest run flag-off-identity` exits 0, and the test compares the render with `measure/tracks/subject_skin_packs_20261215/baseline/home.html`, `baseline/lesson.html` and `baseline/games.html`, renders `LessonProgressBar` for the steps 1 to 14, and reads the template list of the teacher quest page. |
| AC-7 | The scanned files hold no Thai character, and the `th` copy of the Ink Blot template holds no character from U+0E00 to U+0E7F. | `pnpm --dir apps/primary-advantage exec vitest run thai-slot-scan` exits 0. |
| AC-8 | Every pack art file has an entry in the pack manifest, every entry has a file, and the pack tree holds no boss file, because the handoff art holds none of the four boss files a pack needs. | `pnpm --dir apps/primary-advantage exec vitest run skin-manifest` exits 0, and the test walks the pack art tree and skips the font folder. |
| AC-9 | The hanzi subset file is at or below 256000 bytes, the latin subset file at or below 61440 bytes, each subset file has an OFL text file beside it, `font-subset.md` lists the codepoints, and the cmap of the latin subset holds each of the 26 pinyin letters. | `pnpm --dir apps/primary-advantage exec vitest run font-subset` exits 0, and the cmap check of `font-subset.md` prints no missing letter. |
| AC-10 | No file of the pack tree comes from the ElvGames library, and the file list of the pack tree matches the list in `art-files.md`. | `pnpm --dir apps/primary-advantage exec vitest run skin-manifest` exits 0, and the test walks the pack tree. |
| AC-11 | Thirteen captures exist: the twelve screens and the sentence crop. | `ls ~/Desktop/handoff/subject-themes/captures/ \| wc -l` prints 13, and the twelve names `{math,zhongwen}-{home,lesson,games}-{375,1280}.png` and `zhongwen-sentence-tone-375.png` all exist. |
| AC-12 | One Zhongwen sentence keeps each tone mark on its vowel at 375 px, and the note names the sentence, each tone mark and the fact that the text is unreviewed fixture text. | The crop capture sits beside the twelve captures, and `captures.md` names the sentence and each tone mark. The Chinese-speaker review starts on 2027-02-01, so the capture proves the layout only. |
| AC-13 | The shared manifest grows by at most 600 lines and by at most 20102 bytes against the numbers in `baseline.md`, and no key of the shared manifest or of a pack manifest holds a wave 2 scene name. | `wc -l` and `wc -c` of `skin.json` read at most the numbers in `baseline.md` plus the budget, and the key scan of `tile-works`, `weigh-pier`, `clock-tower`, `tally-hall`, `tea-house`, `breakfast-shop`, `river-pier` and `festival-street` prints nothing. |
| AC-14 | The doctor passes, the full Primary suite shows no new failure against the baseline, and no deploy file changes in the commits of this track. | `bash measure/doctor.sh` exits 0, `pnpm --dir apps/primary-advantage test` shows no new failure, and the track path list names no Dockerfile, no cloudbuild file and no workflow file. |
| AC-15 | With the flag on, the list the teacher form receives holds the `ink-blot-raid` template and holds every template id once. The shared list keeps its four ids (`goblin-raid`, `bone-hall`, `dragons-hall`, `iron-golem`), and the pack list holds no boss art key that the shared list already uses. With the flag off, the list the teacher form receives holds no `ink-blot-raid` template. | `pnpm --dir packages/domain test` exits 0, and `pnpm --dir apps/primary-advantage exec vitest run subject-pack-wiring` exits 0. The check reads the boss art key, because the shared list holds the `dragon-fire` boss of `dragons-hall` today, and that template stays. |
| AC-16 | The home contract holds the count of finished lessons, and the bridge shows one span per finished lesson. | `pnpm --dir packages/domain test` exits 0, and `pnpm --dir apps/primary-advantage exec vitest run home-progress` exits 0. |

## Delivery

The card is done when the capture set exists. The capture set holds twelve captures: the home, one
lesson step and one lesson game for each subject, at 375 px and at 1280 px. The captures sit in
`~/Desktop/handoff/subject-themes/captures/`, outside the repository. One Zhongwen sentence keeps
each tone mark on its vowel at 375 px. A crop capture shows the sentence, and a note names the
sentence and its marks. The note records the disclosed limit of FR-4. The due date is 2027-01-22.
The portfolio outcome is `subject-themes-apps`.

## Non-goals

- No deploy, no Cloud Run change and no traffic move.
- No app creation. The Math app and the Zhongwen app do not exist in this card.
- No Thai wording. Daniel writes it.
- No new skin chrome. A pack reuses the chrome of the skin.
- No change to the shared rules of `docs/primary-rpg-skin.md`. The document gains a section.
- No ElvGames asset, and no hash or checksum of any kind.
- No wave 2 art. The card takes wave 1 only.
- No new dependency, and no change to `package.json` or to the lockfile.
- No 3D interaction, and no new lesson step.

## Risks

| Risk | Control |
| --- | --- |
| The Ink Blot boss art never arrives. | The art key falls back to the shared boss sprite (D-19). The gap sits in the PM request of Task 1.2 and in `art-files.md`. |
| The Chinese-speaker review of the sentence, the forms and the tone table never happens in this card. | The reviews start on 2027-02-01. The card proves the layout with a crop at 375 px, and the limit is disclosed in the spec and in the note of the captures. |
| The hanzi subset grows past the budget. | The budget is 256000 bytes. A larger set needs a second subset, or a smaller character set. The size check is AC-9. |
| The manifest grows too fast. | The budget is 600 lines and 20102 bytes for this card, measured against `baseline.md`. The shared manifest holds no pack entry (D-3). |
| The flag off still changes the student pages. | AC-6 compares the markup with the Phase 1 baseline. The flag reads a server value, and the pack components render nothing when the flag is off. |
| A pack component enters the skin chrome. | AC-3 asserts that the work surface holds no `cq-` class. The review C pass reads the same rule. |
| The tone colour reaches the reading text. | AC-5 asserts that a reading text render holds no tone colour. |
| The next skin sync drops the pack files. | The pack files stay out of the shared manifest, and the sync removes only files that the old shared manifest listed (D-3). |

## Track ownership

This card owns the pack art, the pack file list, the pack manifest and the theme scene list.

The Math program track holds a task in its Phase 5: "Math backdrops and item icons from the forge
pack into `skin.json`". That task moves to this card. The Zhongwen program track holds a task in
its Phase 4: "Chinatown and temple backdrops and icons from the forge pack". That task moves to this
card as well, and the temple part is dropped. The theme forbids a temple or shrine backdrop.

The Math program track keeps its 12-step constant. This card shows the band of the base lesson and
does not change that constant.

The Zhongwen program track holds a task in its Phase 3: "Script layer in the Primary lesson player —
pinyin toggle, tone audio per sentence, Thai gloss on tap". This card builds the presentational
stack, the pinyin toggle and the tap on a hanzi (D-23). The program task keeps the tone audio, the
injection of the Chinese lesson content and the Chinese data.

Both program tracks keep their content work, their graph work and their captures. Task 1.2 sends the
ownership change to the PM orchestrator with what, why, done-when and the date needed.

## Start gate

The card starts now. The gate was the arrival of the Forge wave 1 art, and the art arrived on
2026-12-15 in `~/Desktop/handoff/subject-themes/art/`. The dated record sits in the section "The art
record". The card builds its own pack tree from that art, so no Forge build waits for it.
