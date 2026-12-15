# Specification: Subject skin packs (Math, Zhongwen)

Track ID: `subject_skin_packs_20261215`. Type: feature. Lane: standard. Spec mode: classic FR list.
Plan: [plan.md](./plan.md). Test strategy: [test-strategy.md](./test-strategy.md).

## Overview

The Chibi Quest skin of Primary Advantage gains two subject packs: the Math pack Tally Town and the
Zhongwen pack Shophouse Lane. Each pack holds a scene set, an item set, the four step-family bands,
and its own progress on the student home. The packs ship as data and components behind a preview
flag. No traffic moves in this card, and no 3D interaction enters it.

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
| `~/Desktop/handoff/subject-themes/art/` and its `<subject>/manifest.tsv` | The wave 1 and wave 2 art, the item files, and the Forge manifest with its sha256 column and result number. The dated record is below. |
| `docs/primary-rpg-skin.md` | The rules of the skin, the places, the interaction model |
| `apps/primary-advantage/public/rpg/skin.json` | The skin manifest: 2960 lines, 66898 bytes, 244 file entries, version 1.2.0 |
| `apps/primary-advantage/lib/rpg/places.ts` | The 13 base places, the art paths, the boss paths |
| `packages/domain/src/primary-home/contracts.ts` and `packages/domain/src/primary-quest/templates.ts` | The student home contract, which gains the finished-lesson count, and the quest roster, which keeps its four templates |
| `measure/tracks/zhongwen_advantage_program_20261006/sources.md` | The YCT 1 word list, the source of the hanzi subset |

The card stores no hash. The build script computes sha256 only to compare it with the sha256 column
of the Forge manifest, an external contract.

## The art record

The Forge art arrived on 2026-12-15. The folder `~/Desktop/handoff/subject-themes/art/` holds
110 files: 51 for Math, 58 for Zhongwen and the README. The Math theme holds 44 art files (4
characters, 28 backdrops, 10 items, 2 covers) and the Zhongwen theme holds 51 (12 characters, 28
backdrops, 10 items, 1 cover). Each theme holds six manifest files and a check table, and the
`independent look` column of each check table is empty. The check is not a gate of this card.

The art is raw art. It is not a Forge `skin.json` build, so the Forge sync has nothing to copy, and
this card builds its own pack tree from the art (D-13). The folder holds the wave 1 and the wave 2
scenes of both themes, seven scenes each, and the card takes all of them on the PM answer of
2026-12-15 16:40. Each scene holds four files under 250000 bytes, and the ten items of each theme
are PNG files at 256 by 256 with alpha, at most 75365 bytes.

Each theme folder holds `manifest.tsv` with the columns `file`, `bytes`, `pixels`, `sha256`, `result`
and `prompt_id`, and five result manifests. The manifest holds every file of the theme with the
sha256 of its bytes and the Forge result that made it. The highest result of both manifests is 5.
Forge re-makes the Lin sheets and the covers under the same file names for the skin tone, so the
bytes of a file can change under its name. The card compares every manifest row with the file on
disk before it copies the art and before every capture run (FR-8).

No Ink Blot front and no Ink Blot strip exists in the art. The boss gap sits in FR-5 and in the risks.

## Defaults chosen

The PM card names no flag, no folder and no subsetting method. It gives a 256000-byte budget as a
default. Each default below is a choice, not an owner decision, and the owner may reverse it.

| # | Default chosen | Reason |
| --- | --- | --- |
| D-1 | The preview flag is the server environment variable `SUBJECT_SKIN_PACK`. Its values are `off` (the default), `math` and `zhongwen`. An unset or unknown value reads as `off`. | The app has no flag module. It reads server environment values in the page files, for example `voiceConfigFromEnv(process.env)` in the student home. The name has no `NEXT_PUBLIC_` prefix, so the client bundle does not change when the flag is off. |
| D-2 | The runtime pack contract lives in TypeScript under `apps/primary-advantage/lib/rpg/subject-packs/`, with a Zod schema. | The manifest `skin.json` has no runtime loader. Phase 1 records this. The app reads the art paths from the pack data, not from a manifest. |
| D-3 | The shared manifest `public/rpg/skin.json` stays untouched by this card. Each pack holds its own manifest at `public/rpg/subjects/<subject>/pack-manifest.json`, written by the build script. | The Forge sync copies the whole shared manifest and removes every file that the old shared manifest listed and the new one does not. A pack entry in the shared manifest would lose its files at the next sync. |
| D-4 | The pack components live in `apps/primary-advantage/components/subjects/<subject>/`. The pack stylesheet is `apps/primary-advantage/styles/subjects.css`. | The skin chrome lives in `components/rpg/` and `styles/rpg.css`. A subject pack is not skin chrome, so it keeps its own folder and its own prefix. |
| D-5 | The pack art and the pack fonts live under `apps/primary-advantage/public/rpg/subjects/<subject>/`. The font folder holds the two subset files and their OFL text files. | The Forge sync leaves every file that the manifest does not list alone, so the pack tree survives the next sync. |
| D-6 | The Math work surface lives in `apps/primary-advantage/components/subjects/math/work-surface.tsx`. Its class is `subject-work-surface`, not `cq-`. It renders inside `.cq-content` and outside every `.cq-panel`. | Skin rule 4 keeps the work surface outside the skin. A `cq-` class would put it back inside the skin chrome. |
| D-7 | The hanzi subset budget is 256000 bytes. The Latin subset budget is 61440 bytes. The tool is `fontTools.subset` from the fontTools package in `~/.cache/f5tts/.venv`, with `--flavor=woff2` and `--layout-features=*`. The hanzi face is the SC face of `/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc` at font number 2, weight 400. The Latin face is `/usr/share/fonts/truetype/noto/NotoSans-Regular.ttf`, weight 400. The hanzi list is the characters of the sample sentence plus the YCT 1 list in `measure/tracks/zhongwen_advantage_program_20261006/sources.md`. The Latin list is U+0020 to U+007E, the 25 pinyin letters ā á ǎ à ē é ě è ī í ǐ ì ō ó ǒ ò ū ú ǔ ù ǖ ǘ ǚ ǜ ü, U+0261, U+0300 to U+0304 and U+030C. The licence is SIL Open Font License 1.1, and the OFL text file sits beside each subset file. | The card gives the 250 KB default and asks for the method and the licence. The bytes are 256000 and 61440, so one number serves both places. The reviewer measured 81344 bytes for the hanzi subset and 19044 bytes for the Latin subset. |
| D-8 | The capture names are `<subject>-<screen>-<width>.png`, for example `math-home-375.png` and `zhongwen-lesson-1280.png`. The sentence crop is `zhongwen-sentence-tone-375.png`. | A flat name sorts the capture folder and proves the count. |
| D-9 | The four band shapes live in one module. The family names differ per subject: Math has See, Learn, Do and Tell. Zhongwen has Meet, Read, Do and Tell. | The theme files give both subjects the same four shapes and different family names. |
| D-10 | The pack labels live in the pack data as `[TH: ...]` slots. The card adds no key to `messages/*.json`. | FR-7 asks for a slot. The pack labels are data, so the catalogue stays untouched until Daniel writes the Thai. |
| D-11 | A pack place holds four files in the pack tree: `<place>-portrait-day.webp`, `<place>-portrait-night.webp`, `<place>-landscape-day.webp` and `<place>-landscape-night.webp`. The night file replaces the CSS darkening for the pack backdrops. The base skin keeps its two files per place and its CSS darkening. The scene with a pack renders two `<picture>` elements inside `.cq-backdrop`: the day one with the class `subject-backdrop--day` and the night one with `subject-backdrop--night`. Each picture holds a landscape `<source media="(min-width: 900px)">` and a portrait `<img>`, and the night `<img>` takes `loading="lazy"`. The container takes the class `cq-backdrop--pack`. The file `styles/subjects.css` holds no `@layer` block, so its rules beat the layered rules of `rpg.css`, which `styles/globals.css:5` imports as `layer(components)`. The file shows the day picture and hides the night one, and a `.dark` rule swaps them. The filter rule has two selectors: `.cq-backdrop--pack img, .dark .cq-backdrop--pack img { filter: none }`. That rule removes the base dark filter of `styles/rpg.css:62`, so the night file is never darkened twice. The ten wired scene sites of this card pass no `dim`, so no wired page loses the blur of `.cq-backdrop--dim`. With the flag off the scene keeps today's single `<picture>`. | The delivered art holds four files per place. The app sets dark mode with a class on the html element, so the server cannot choose the night file and a `<source media>` rule cannot read that class. The base dark filter would darken the night file a second time. |
| D-12 | A pack item is a PNG file at 256 by 256 with alpha, copied into `public/rpg/subjects/<subject>/items/`. It is not a `view` entry. | The delivered items are PNG files. The base manifest holds each base item as a `view` entry, but the pack items are not base items. |
| D-13 | The card writes its own build script, `apps/primary-advantage/scripts/build-subject-packs.ts`. The script takes the art folder as its `--from <dir>` argument, converts the raw handoff art into the pack tree and writes the pack manifest. Before it copies, it compares every row of `manifest.tsv` with the sha256 of the file on disk and stops when one differs. The compare covers every row, also the character and cover rows that the pack tree does not copy. The flag `--check-sha256` runs that comparison alone and copies nothing. The app never hand-copies the art and never hand-edits the shared manifest. The script holds an owned-path comment that names `public/rpg/subjects/` as the tree it writes. The Forge sync copies the files that the shared manifest lists and removes the files that the old shared manifest listed. It leaves `public/rpg/subjects/` unchanged as long as the shared manifest holds no `subjects/` key. | The handoff folder holds raw art, not a Forge build, so the Forge sync has nothing to copy. One script, rerunnable, with a test. The argument lets the test run on a fixture folder. |
| D-14 | The pack stylesheet is imported by the pack components, not by `styles/globals.css`. The import is static. Every rule of `styles/subjects.css` sits under the pack container class `cq-backdrop--pack` or a `subject-` class. The only other class a rule may name is the dark class `dark`. With the flag off the markup holds no pack class and no `/rpg/subjects/` URL, so a flag-off page renders the same. | A global import would change every page. The card does not claim that the flag-off page holds no pack stylesheet link, because a static import adds one through the module graph. The PM answer of 2026-12-15 18:35 confirms the static import and asks for the scope test. |
| D-15 | The game capture of each subject is the lesson vocabulary game at base step 10, the `arena` place. The games catalogue and the games story page hold the same place, so they take the same pack backdrop. | The theme gives `fresh-market` to the lesson games. `/student/games` is a catalogue of games, not a game. |
| D-16 | The pack contract and the pack components stay in `apps/primary-advantage` for this card. A later app moves the contract into `packages/`. | The repository policy puts shared code in `packages/`, but the card creates no app and no second program. The move happens when the Math app or the Zhongwen app appears. |
| D-17 | The decision was removed with the manifest budget. The shared manifest stays untouched, so the card holds no growth ceiling. | The budget had no meaning after D-3. |
| D-18 | The Ink Blot quest template lives in the domain package at `packages/domain/src/primary-quest/pack-templates.ts`. The file exports `PACK_QUEST_TEMPLATES` of the type `Readonly<Record<'math' \| 'zhongwen', readonly QuestTemplate[]>>`; the `math` list is empty and the `zhongwen` list holds the Ink Blot template. The file imports the type `QuestTemplate` with `import type`, so it makes no import cycle. The template never enters `QUEST_TEMPLATES`. The resolver `questTemplate(id)` reads the shared list first and the pack list second. The teacher quest page gives the form the shared list alone, unless the flag names the pack of that template; then it appends the templates of that pack. The quest route accepts a pack template id only when the flag names the pack of that template, so a crafted request opens no pack quest with the flag off and no pack quest of another pack. The pack list adds a new boss art key only. The shared list keeps its four ids `goblin-raid`, `bone-hall`, `dragons-hall` and `iron-golem`, and it keeps the `dragon-fire` boss of `dragons-hall`. | The shared list reaches every teacher at the next traffic move. The packs show only behind the flag. The route check keeps the flag the only way in. |
| D-19 | The Ink Blot boss art key is `ink-blot`. The card ships no boss file, because the art holds none. The boss art path of `ink-blot` falls back to the shared `goblin-king` files, so no screen shows a broken sprite. | The battle page and the live dashboard read the strip files, not the front file. A missing file would show an empty sprite behind the flag. |
| D-20 | The pack id reaches the client components as an optional prop: `pack?: PackId \| "off"` on `LessonCard`, `LessonProgressBar`, `LessonStepRail`, `TaskReading`, `TaskVocabularyGame` and `LessonFlashcardGame`. The prop reaches the flashcard game through `components/lesson/task/task-vocabulary-flashcards.tsx` and `components/lesson/task/task-sentence-flashcards.tsx`. The card holds no pack context file. | One prop shape keeps the flag in one place, the page, and the tree explicit. The prop is optional, so the existing tests that render these components with no pack stay green. |
| D-21 | The painted signs carry no headword in this card. Each sign shows the lesson number only. The headwords come later with the Chinese lesson content of the Zhongwen program. | The headword is a Chinese lesson word, and the base lesson reads English. The Chinese lesson content belongs to the Zhongwen program. The PM answer of 2026-12-15 18:35 confirms it. |
| D-22 | The ten pack items of each pack are display data. The pack tree holds the files and the pack data names their paths. No screen shows them, and the child cannot wear them, until the Forge-owned avatar catalog gains them. The wear logic stays out of this card, and the card changes no `ItemIcon` art. | The theme says a child earns an item in Math and wears it in every subject. The avatar catalog is Forge-owned, so the card cannot add the entries. The PM answer of 2026-12-15 18:35 confirms it. |
| D-23 | The card builds the presentational script stack, the pinyin toggle and the tap on a hanzi. A tap selects that syllable and shows its pinyin and its gloss slot in place. The tap moves no hanzi box and plays no audio. The Zhongwen program keeps the tone audio, the injection of the Chinese lesson content and the Chinese data, and its Phase 3 task mounts the script stack. | The two tracks would otherwise build the same component. The ownership change goes to the PM in Task 1.2. The PM answer of 2026-12-15 18:35 confirms the split. |
| D-24 | Behind the zhongwen pack, the flashcard game shows a strip of the fixture word cards above the deck. The deck of the database keeps its English words and holds no tone colour. | The database holds no Chinese word, so a tone colour on a database card would colour an English word. The fixture carries the tone data. |
| D-25 | The Key Vocabulary step, base step 2, keeps the plain list of `components/lesson/task/task-collection.tsx` and takes no tone colour in this card. Its colour waits for the Chinese data of the Zhongwen program. | The step reads the English word list of the lesson. A tone colour needs the Chinese words, and the program owns them. |
| D-26 | The wave 2 mappings are data only in this card. The four Math wave 2 places and the three Zhongwen wave 2 places hold a mapping and no screen. The pages of archive, library, inn and observatory keep the base backdrop. Wiring them reverses this decision, and the library pages that pass `dim` then need a rule that keeps the blur. | The card wires ten scene sites, and none of them holds one of those four places. A mapping with no consumer needs one recorded sentence. |

## The pack contract

One Zod schema names every field of a pack. It lives in `lib/rpg/subject-packs/schema.ts`, and both packs fill it.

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

A band holds `key`, `name`, `shape`, `fill`, `text` and `steps`. The shape is a circle, a triangle, a
square or a hexagon, and the steps are the base step numbers of the lesson, from 1 to 14.

## Functional requirements

### FR-1 Scene and item mappings

Each pack maps a place and an item to a pack asset. A place with no mapping in the pack falls back
to the shared place of the base skin. The loader resolves one base place to one backdrop set of four
files. The base skin keeps its own thirteen places. A pack never removes a base place.

The Math pack holds seven place entries from seven scenes: `market-square` over `guild-hall`,
`carpenter-yard` over `clearing`, `counting-house` over `wizard-tower`, `tile-works` over `archive`,
`weigh-pier` over `library`, `clock-tower` over `inn` and `tally-hall` over `observatory`. The
Zhongwen pack holds seven place entries from six scenes: `shophouse-lane` over `guild-hall` and
`clearing`, `sign-shop` over `wizard-tower`, `fresh-market` over `arena`, `river-pier` over
`archive`, `tea-house` over `library` and `breakfast-shop` over `inn`. Every other page keeps the
shared place. The theme gives `festival-street` the event scene, and the base skin has no event
place, so that file sits in the pack tree and no page shows it. The four Math wave 2 places and the
three Zhongwen wave 2 places stay unwired in this card (D-26).

The Math pack holds these ten item ids, each a PNG at 256 by 256 under
`/rpg/subjects/math/items/<item-id>.png`: `abacus-shield`, `balance-scale`, `bead-belt`,
`builders-apron`, `carpenters-square`, `drawing-compass`, `folding-ruler`, `paper-kite`,
`sand-timer` and `tally-stick`. The Zhongwen pack holds these ten under the same path shape with
the zhongwen folder: `abacus-shield`, `bun-basket`, `enamel-cup`, `festival-drum`, `ink-stone`,
`name-seal`, `painters-apron`, `paper-fan`, `teapot` and `writing-brush`. The `abacus-shield` file
is the same file in both packs.

### FR-2 The four step-family bands

Both packs use the same four band shapes: circle, triangle, square and hexagon. One module holds the
shapes and the band contract, and each pack names its four families, their colours and their steps.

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
no step, no lesson task file and no change to the saved progress, and the lesson keeps its fourteen
steps, its rail of fourteen segments and its timer rule. This card builds the box only. It holds one
fixture: a number line from 0 to 10 with the value 7. The number, the bar model, the array and the
place-value chart belong to the later Math app. The pack contract names the surface under the key
`workSurface`, and the skin document gains a section that names the component and the folder.

The Zhongwen pack keeps its reading column outside the skin as well. The reading column is plain
cream, and its cream token is `#fffbeb`. A stroke-order player on a writing grid stays out of scope.

### FR-4 The Zhongwen script stack

The script stack has a fixed order: pinyin above, hanzi in the middle, the Thai gloss below. The
hanzi never moves when a layer hides. The pinyin toggle hides the pinyin layer and never shifts the
hanzi baseline. A tap on a hanzi selects that syllable and shows its pinyin and its gloss slot in
place. The tap moves no hanzi box and plays no audio. There is no gloss toggle.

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
The fixture holds one sentence and marks the text as unreviewed fixture text. The gloss of every
syllable is a `[TH: ...]` slot, so the fixture holds no Thai character. The header of the fixture
names the source it used. The source order is: a probe sentence, if a file of it exists; then the
approved words of the Workbooks release, the `skill` nodes of
`~/Desktop/handoff/zhongwen-b1/snapshot/zhongwen-yct1-2-knowledge-space.json`, each with its `word`,
its `pinyinTone` and its `translation`; then the YCT 1 word list in
`measure/tracks/zhongwen_advantage_program_20261006/sources.md`.

The Chinese-speaker review of the sentence, the tone table and the forms is not a gate of this card.
The Zhongwen program reviews start on 2027-02-01, after the due date of this card. The card proves
the layout instead: a crop at 375 px shows each tone mark on its vowel, and the limit sits in the
risks and in the note of the captures.

### FR-5 The tone colours, the home progress and the Ink Blot

The tone colours apply to word cards only. Reading text and every other text keep the ink colour.
The colour never carries a tone alone: the tone mark always shows. Behind the zhongwen pack, a
word card renders the hanzi, the pinyin with the tone colour class and the gloss of one fixture
syllable. The flashcard game shows a strip of those cards above its deck, and the deck of the
database keeps its English words and no colour (D-24). The Key Vocabulary step, base step 2, keeps
the plain list and takes no colour in this card (D-25).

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
The quest route accepts a pack template id only when the flag names the pack of that template, so a
crafted request opens no pack quest with the flag off and no pack quest of another pack.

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

The packs ship as data and components behind the preview flag, which is off by default. No deploy,
no Cloud Run change and no traffic move happen in this card. A pack goes live when its own app ships.

With the flag off, the student pages hold the same markup as the Phase 1 baseline. The markup holds
no pack class and no `/rpg/subjects/` URL. The teacher quest page gives the form the same template
list as today, and the lesson rail renders the fourteen steps with no band.

### FR-7 The Thai strings

Every new Thai string is a `[TH: ...]` slot. No agent writes real Thai wording. Daniel checks the
Thai later, and the new files hold no Thai character.

The scan covers these roots: `lib/rpg/subject-packs/`, `lib/rpg/subject-pack-flag.ts`,
`components/subjects/`, `styles/subjects.css`, `packages/domain/src/primary-quest/pack-templates.ts`,
the new test files, the text files under `public/rpg/subjects/`, and the `*.md` files of this track
folder. The scan skips the `.woff2`, `.webp` and `.png` files.

The scan holds three rules. The scanned files hold no character from U+0E00 to U+0E7F. Every slot in
the scanned files has the form `[TH: ...]`, checked by the regular expression `\[TH: [^\]]+\]`. A
modified file keeps the Thai copy it already holds, and the `th` copy of the Ink Blot template holds
no character from U+0E00 to U+0E7F.

### FR-8 The art

No ElvGames asset enters the app. Every picture comes from the handoff folder. The build script
copies the wave 1 and the wave 2 files into `public/rpg/subjects/<subject>/` and writes the pack
manifest, and the track folder holds the file list of every copy. The app never hand-copies the art
and never hand-edits the shared manifest.

A backdrop is a WebP of four files per place: portrait at 1080 by 1920 and landscape at 1920 by 1080,
day and night, each under 250000 bytes. An item is a PNG at 256 by 256 with alpha. The pack manifest
names each copied file with its kind, its source path in the handoff folder, its spec and its byte
size. It holds no hash field of its own.

The build script and every capture run compare each row of `manifest.tsv` with the sha256 of the
file on disk and stop when one differs. The compare covers every row of the manifest, also the 19
character and cover rows that the pack tree does not copy. The capture note records the manifest
result number used.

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
| `apps/primary-advantage/components/lesson/games/lesson-flashcard-game.tsx` | The flashcard game takes the `pack` prop and mounts the word card strip. |
| `apps/primary-advantage/components/lesson/task/task-vocabulary-flashcards.tsx` and `task-sentence-flashcards.tsx` | The two wrappers pass the `pack` prop to the flashcard game. |
| `packages/domain/src/primary-home/contracts.ts` and `home.ts` | The home contract and its query gain the count of finished lessons. |
| `packages/domain/src/primary-quest/templates.ts`, `pack-templates.ts` and `index.ts` | The resolver reads the pack list after the shared list, the new file holds the Ink Blot template and the pack template list, and the barrel exports the pack list. |
| `apps/primary-advantage/app/[locale]/teacher/quest/page.tsx` | The page gives the form the shared list, plus the pack list when the flag names a pack. |
| `apps/primary-advantage/server/controllers/questController.ts` | The quest route accepts a pack template id only when the flag names the pack of that template. |
| `apps/primary-advantage/lib/student-view.ts` | The preview home model gains the count of finished lessons. |
| The student pages and the lesson game with a scene | Ten scene sites pass the pack id to their scene, in eight files: the home page (`StudentHomePage`), the assignments page (`AssignmentsPage`), the vocabulary page (`VocabularyPage`), the lesson page (`LessonPage`, two sites), the reedy page (`ReedyPage`, two sites), the games catalogue page (`PrimaryStudentGamesPage`), the games story page (`PrimaryStoryGamesPage`) and the lesson vocabulary game (`TaskVocabularyGame`). |

## Acceptance criteria

Each criterion is falsifiable with a command or an observable.

| ID | Criterion | Check |
| --- | --- | --- |
| AC-1 | The loader falls back to the shared place of the base skin when a pack has no mapping for that place. | `pnpm --dir apps/primary-advantage exec vitest run subject-pack-loader` exits 0, and the test covers a pack without a mapping for `shrine`. |
| AC-2 | Both packs hold the four band shapes, the eight fill and text pairs, and a family for every base step of the table in FR-2. | `pnpm --dir apps/primary-advantage exec vitest run subject-pack-data` exits 0, and the test asserts the family or the absence of a family for each of the fourteen base steps of each pack, the eight fill and text pairs, the four shapes, the ten item ids of each pack and the five tone colours. |
| AC-3 | The Math work surface renders outside the skin chrome, inside base step 3, and no skin decoration enters it. | `pnpm --dir apps/primary-advantage exec vitest run work-surface` exits 0, and the test asserts that no descendant of the surface has a `cq-` class, that the surface renders in base step 3, and that the lesson holds fourteen steps. |
| AC-4 | The hanzi box never moves when the pinyin layer hides, and a tap on a hanzi selects that syllable and shows its pinyin and its gloss slot in place, with no audio. | `pnpm --dir apps/primary-advantage exec vitest run script-stack` exits 0, and the test compares the hanzi markup before and after the pinyin toggle, and asserts that a tap shows the pinyin and the gloss slot of the tapped syllable while the hanzi box keeps its markup. |
| AC-5 | The tone colour appears on the word card only, and never on other text. | `pnpm --dir apps/primary-advantage exec vitest run word-card` exits 0, and the test asserts that a reading text render holds no tone colour. |
| AC-6 | With the flag off, the student pages hold the markup of the Phase 1 baseline, the markup holds no pack class and no `/rpg/subjects/` URL, the teacher quest page gives the form the same template list, and the lesson rail renders the fourteen steps with no band. | `pnpm --dir apps/primary-advantage exec vitest run flag-off-identity` exits 0, and the test compares the render with `measure/tracks/subject_skin_packs_20261215/baseline/home.html`, `baseline/lesson.html` and `baseline/games.html`, renders `LessonProgressBar` for the steps 1 to 14, and reads the template list of the teacher quest page. |
| AC-7 | The scanned files hold no Thai character, and the `th` copy of the Ink Blot template holds no character from U+0E00 to U+0E7F. | `pnpm --dir apps/primary-advantage exec vitest run thai-slot-scan` exits 0. |
| AC-8 | Every pack art file has an entry in the pack manifest, every entry has a file, every place and item path of the pack data exists in the pack tree, and the pack tree holds no boss file, because the handoff art holds none of the four boss files a pack needs. | `pnpm --dir apps/primary-advantage exec vitest run skin-manifest` exits 0, and the test walks the pack art tree, skips the font folder and checks each path of `math.ts` and `zhongwen.ts`. |
| AC-9 | The hanzi subset file is at or below 256000 bytes, the latin subset file at or below 61440 bytes, each subset file has an OFL text file beside it, `font-subset.md` lists the codepoints, and the cmap of the latin subset holds each of the 25 pinyin letters. | `pnpm --dir apps/primary-advantage exec vitest run font-subset` exits 0, and the test checks the two sizes and the two OFL files. The cmap command runs once and its output goes in `font-subset.md`, which holds the line `Missing pinyin letters: 0`. The test suite needs no Python and no cache folder. |
| AC-10 | No file of the pack tree comes from the ElvGames library, and the file list of the pack tree matches the list in `art-files.md`. | `pnpm --dir apps/primary-advantage exec vitest run skin-manifest` exits 0, and the test walks the pack tree. |
| AC-11 | Thirteen captures exist: the twelve screens and the sentence crop. | `ls ~/Desktop/handoff/subject-themes/captures/ \| wc -l` prints 13, and the twelve names `{math,zhongwen}-{home,lesson,games}-{375,1280}.png` and `zhongwen-sentence-tone-375.png` all exist. |
| AC-12 | One Zhongwen sentence keeps each tone mark on its vowel at 375 px, and the note names the sentence, each tone mark and the fact that the text is unreviewed fixture text. | The crop capture sits beside the twelve captures, and `captures.md` names the sentence and each tone mark. The Chinese-speaker review starts on 2027-02-01, so the capture proves the layout only. |
| AC-13 | The shared manifest stays untouched by this card, no key of the shared manifest holds a wave 2 scene name, and no key of the shared manifest starts with `subjects/`. The Forge sync then leaves `public/rpg/subjects/` unchanged. | The track path list prints 0 for `public/rpg/skin.json`, the key scan of `tile-works`, `weigh-pier`, `clock-tower`, `tally-hall`, `tea-house`, `breakfast-shop`, `river-pier` and `festival-street` prints nothing in the shared manifest, and the pack manifest test asserts that no key of the shared manifest starts with `subjects/`. |
| AC-14 | The doctor passes, the full Primary suite shows no new failure against the baseline, and no deploy file changes in the commits of this track. | `bash measure/doctor.sh` exits 0, `pnpm --dir apps/primary-advantage test` shows no new failure, and the track path list names no Dockerfile, no cloudbuild file and no workflow file. |
| AC-15 | With the flag on, the list the teacher form receives holds the `ink-blot-raid` template and holds every template id once. The shared list keeps its four ids (`goblin-raid`, `bone-hall`, `dragons-hall`, `iron-golem`), and the pack list holds no boss art key that the shared list already uses. With the flag off, the list the teacher form receives holds no `ink-blot-raid` template, and the quest route accepts the pack template id only when the flag names the pack of that template. | `pnpm --dir packages/domain test` exits 0, and `pnpm --dir apps/primary-advantage exec vitest run teacher-quest-list questController.pack-flag` exits 0. The check reads the boss art key, because the shared list holds the `dragon-fire` boss of `dragons-hall` today, and that template stays. |
| AC-16 | The home contract holds the count of finished lessons, and the bridge shows one span per finished lesson. | `pnpm --dir packages/domain test` exits 0, and `pnpm --dir apps/primary-advantage exec vitest run home-progress` exits 0. |
| AC-17 | A pack backdrop shows the day file, the dark class swaps it for the night file, the night file takes no second dark filter, the night `<img>` loads lazily, and the pack stylesheet holds no `@layer` block and holds the filter rule under both selectors. | `pnpm --dir apps/primary-advantage exec vitest run pack-scene` exits 0, and the test asserts the classes `subject-backdrop--day`, `subject-backdrop--night` and `cq-backdrop--pack`, the `loading` attribute of the night `<img>`, that `styles/subjects.css` holds no `@layer`, and that it holds the rule `.cq-backdrop--pack img, .dark .cq-backdrop--pack img { filter: none }`. The browser check of Task 4.2 records the computed `filter` of the night `<img>` as `none` with the dark class set. |
| AC-18 | Behind the zhongwen pack, a word card renders the hanzi, the pinyin with the tone colour class and the gloss of one fixture syllable, and a database card holds no tone colour. The lesson components render with no pack prop and keep their current markup. | `pnpm --dir apps/primary-advantage exec vitest run word-card` exits 0, and the test asserts the three parts of the card, that a database card holds no tone colour, and that the existing lesson tests stay green. |
| AC-19 | Every row of the handoff manifest matches the sha256 of the file on disk, before the art is copied and before every capture run. The compare covers every row, also the character and cover rows that the pack tree does not copy. | `pnpm --dir apps/primary-advantage exec tsx scripts/build-subject-packs.ts --check-sha256 --from <art folder>` exits 0, and it exits 1 when one file differs. The fixture cases of Task 3.14 prove both branches. `captures.md` records the manifest result number used. |

## Delivery

The card is done when the capture set exists. The capture set holds twelve captures: the home, one
lesson step and one lesson game for each subject, at 375 px and at 1280 px. The captures sit in
`~/Desktop/handoff/subject-themes/captures/`, outside the repository. One Zhongwen sentence keeps
each tone mark on its vowel at 375 px. A crop capture shows the sentence, and a note names the
sentence, its marks and the disclosed limit of FR-4. The due date is 2027-01-22. The portfolio
outcome is `subject-themes-apps`.

## Non-goals

- No deploy, no Cloud Run change and no traffic move.
- No app creation. The Math app and the Zhongwen app do not exist in this card.
- No Thai wording. Daniel writes it.
- No wear of a pack item. The wear logic belongs to the Forge avatar catalog (D-22).
- No new skin chrome. A pack reuses the chrome of the skin.
- No change to the shared rules of `docs/primary-rpg-skin.md`. The document gains a section.
- No ElvGames asset, and no hash of our own. The card only compares the sha256 column of the Forge manifest.
- No new dependency, and no change to `package.json` or to the lockfile.
- No 3D interaction, and no new lesson step.

## Risks

| Risk | Control |
| --- | --- |
| The Ink Blot boss art never arrives. | The art key falls back to the shared boss sprite (D-19). The gap sits in the PM request of Task 1.2 and in `art-files.md`. |
| The Chinese-speaker review of the sentence, the forms and the tone table never happens in this card. | The reviews start on 2027-02-01. The card proves the layout with a crop at 375 px, and the limit is disclosed in the spec and in the note of the captures. |
| The hanzi subset grows past the budget. | The budget is 256000 bytes. A larger set needs a second subset, or a smaller character set. The size check is AC-9. |
| The independent look of the art stays pending, so a picture with a flaw reaches the captures. | The check table of each theme holds an empty `independent look` column. The crop and the captures show the art as it is, and the risk stays on the list of the card. |
| The flag off still changes the student pages. | AC-6 compares the markup with the Phase 1 baseline. The flag reads a server value, and the pack components render nothing when the flag is off. |
| A pack component enters the skin chrome. | AC-3 asserts that the work surface holds no `cq-` class. The review C pass reads the same rule. |
| The tone colour reaches the reading text. | AC-5 asserts that a reading text render holds no tone colour. |
| The next skin sync drops the pack files. | The pack files stay out of the shared manifest, and the sync removes only files that the old shared manifest listed (D-3). The PM tells Forge that the sync owns every folder of `public/rpg/` except `public/rpg/subjects/`. |

## Track ownership

This card owns the pack art, the pack file list, the pack manifest and the theme scene list. The
Math program track holds a task in its Phase 5: "Math backdrops and item icons from the forge pack
into `skin.json`". That task moves to this card. The Zhongwen program track holds a task in its
Phase 4: "Chinatown and temple backdrops and icons from the forge pack". That task moves to this card
as well, and the temple part is dropped, because the theme forbids a temple or shrine backdrop. The
Math program track keeps its 12-step constant, and this card shows the band of the base lesson
without changing that constant.

The Zhongwen program track holds a task in its Phase 3: "Script layer in the Primary lesson player —
pinyin toggle, tone audio per sentence, Thai gloss on tap". That task now mounts the script stack,
which this card builds (D-23). The program task keeps the tone audio, the injection of the Chinese
lesson content and the Chinese data.

Both program tracks keep their content work, their graph work and their captures. Task 1.2 sends the
ownership change to the PM orchestrator with what, why, done-when and the date needed.

## Questions for the PM

Each line names the question, the default this card acts on, and what reverses it. Task 1.2 sends this list to the PM orchestrator. Every line holds a PM answer, so no question is open.

1. Answered 2026-12-15 18:35. The shared quest list keeps the `dragon-fire` boss today. Default: the pack list adds a new boss key only, and the shared four ids stay. A change of the shared roster reverses it.
2. Answered 2026-12-15 18:35. The pack items have no home in the app yet. Default: the ten items of each pack are display data until the Forge avatar catalog gains them. A Forge catalog release reverses it.
3. Answered 2026-12-15 18:35. The painted signs have no Chinese word to show. Default: each sign shows the lesson number only. The Chinese lesson content reverses it.
4. Answered 2026-12-15 18:35. The script stack belongs to one track. Default: this card takes the stack, the toggle and the tap; the Zhongwen program keeps the tone audio, the content injection and the data. A PM move of the task reverses it.
5. Answered 2026-12-15 18:35. The pack stylesheet reaches the route CSS through the module graph. Default: a static import and the reworded claim, so the card proves markup, not the stylesheet link. A global import reverses it.
6. Answered 2026-12-15 16:40. The Ink Blot has no boss file yet. Default: the shared goblin king sprite until the Forge strips arrive. The four boss files reverse it.
7. Answered 2026-12-15 16:40. The reviewed sentence has no Chinese-speaker review before the due date. Default: the reading is a layout check by sight with a disclosed limit, and the note marks the text unreviewed. A PM gate on the card reverses it.
8. Answered 2026-12-15 18:35. The pack tree is built by the card and not by Forge. Default: `scripts/build-subject-packs.ts` writes it, and the design authority gains that carve-out. A Forge build of `public/rpg/subjects/` reverses it.
9. Answered 2026-12-15 16:40. The sha256 compare covers every row of the handoff manifest. Default: it covers every row, also the 19 character and cover rows that the pack tree does not copy. Forge re-makes those files under the same names, so the compare can stop on a file the pack tree holds no copy of. The 76 copied rows alone reverse it.

## Start gate

The card may start. The first task starts it. The gate was the arrival of the Forge art, and the art
arrived on 2026-12-15 in `~/Desktop/handoff/subject-themes/art/`. The dated record sits in the section
"The art record". The card builds its own pack tree from that art, so no Forge build waits for it.
