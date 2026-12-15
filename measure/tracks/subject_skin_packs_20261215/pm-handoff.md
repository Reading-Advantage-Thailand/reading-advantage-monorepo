# PM hand-off: subject skin packs

Track: `subject_skin_packs_20261215`. Task 1.2. Date of this message: 2026-12-15.
To: the PM orchestrator (project advantage-pr). From: the Green role of Phase 1.

The orchestrator forwards this file to the PM. The file itself is the message.
It holds no Thai wording. Each Thai string is a `[TH: ...]` slot that Daniel fills.
The card is due 2027-01-22. Each needed-by date below is earlier than the due date.

## Part A. The Forge pack contract

This part tells Forge what a pack needs. The card builds its own pack tree from the Forge art. The
shared manifest `apps/primary-advantage/public/rpg/skin.json` stays untouched.

### A1. The folders

- The art source folder is `~/Desktop/handoff/subject-themes/art/<subject>/`. The subject is `math` or `zhongwen`.
- The pack folder in the app is `apps/primary-advantage/public/rpg/subjects/<subject>/`. The build script `scripts/build-subject-packs.ts` writes it.
- The pack manifest is `public/rpg/subjects/<subject>/pack-manifest.json`. The build script writes it.
- Forge never writes into `public/rpg/subjects/`. The Forge sync leaves every file that the shared manifest does not list alone.

### A2. A place: four files

Each scene holds four WebP files in `backdrops/`:

| File | Size in pixels | Maximum bytes |
| --- | --- | --- |
| `<scene>-portrait-day.webp` | 1080 x 1920 | 250000 |
| `<scene>-portrait-night.webp` | 1080 x 1920 | 250000 |
| `<scene>-landscape-day.webp` | 1920 x 1080 | 250000 |
| `<scene>-landscape-night.webp` | 1920 x 1080 | 250000 |

The scenes in the folder today (seven for each subject, wave 1 and wave 2):

- Math: `carpenter-yard`, `clock-tower`, `counting-house`, `market-square`, `tally-hall`, `tile-works`, `weigh-pier`.
- Zhongwen: `breakfast-shop`, `festival-street`, `fresh-market`, `river-pier`, `shophouse-lane`, `sign-shop`, `tea-house`.

### A3. An item

- Format: PNG, 256 x 256 pixels, with an alpha channel (a transparent ground).
- File name: `<item>.png` in `items/`.
- Ten items for each subject. The delivered files are at most 75365 bytes. The card sets no byte cap for items.
- Math: `abacus-shield`, `balance-scale`, `bead-belt`, `builders-apron`, `carpenters-square`, `drawing-compass`, `folding-ruler`, `paper-kite`, `sand-timer`, `tally-stick`.
- Zhongwen: `abacus-shield`, `bun-basket`, `enamel-cup`, `festival-drum`, `ink-stone`, `name-seal`, `painters-apron`, `paper-fan`, `teapot`, `writing-brush`.
- `abacus-shield.png` is one file in both subjects. The delivered files are identical.

### A4. The Ink Blot boss: four files that Forge has not delivered

The base boss sprite reads the art key. The Ink Blot art key is `ink-blot`. The paths come from
`apps/primary-advantage/components/quest/boss-sprite.tsx:71` (`bossStrip(artKey, clip)`, clips `idle`,
`hit` and `death`) and `apps/primary-advantage/lib/rpg/places.ts:111` (`bossStrip`) and `:67`
(`bossArt`). Forge puts the four files in `apps/primary-advantage/public/rpg/kit/boss/`:

| # | File | Format of the base boss files (for example `goblin-king-*`) |
| --- | --- | --- |
| 1 | `ink-blot-front.webp` | WebP with alpha, 512 x 512 |
| 2 | `ink-blot-idle-strip.png` | PNG with alpha, 8 frames, 1280 x 160 |
| 3 | `ink-blot-hit-strip.png` | PNG with alpha, 8 frames, 1280 x 160 |
| 4 | `ink-blot-death-strip.png` | PNG with alpha, 8 frames, 1280 x 160 |

The art folder holds Ink Blot character sheets (`characters/ink-blot-*`), and it holds none of the four
files above. Until Forge delivers them, the card uses the base boss sprite (the shared `goblin-king`
files). No screen then shows a broken sprite.

### A5. The re-make rule

Forge re-makes the Lin sheets and the covers under the same file names. The bytes of a file can change
under its name. Before the card copies the art, and before every capture run, it compares each row of
`manifest.tsv` with the sha256 of the file on disk. The card stores no hash of its own.

## Part B. The questions for the PM

Each item gives what, why, done-when and the date needed. The default is the choice the card acts on
now. The reversal is what changes the default. An item marked `answered 2026-12-15` needs no new answer.
Every item holds a PM answer, so no question is open.

| # | Question | Answer |
| --- | --- | --- |
| B1 | The shared quest list and the `dragon-fire` boss | answered 2026-12-15 18:35 |
| B2 | The pack items have no home in the app | answered 2026-12-15 18:35 |
| B3 | The painted signs have no Chinese word | answered 2026-12-15 18:35 |
| B4 | The script stack belongs to one track | answered 2026-12-15 18:35 |
| B5 | The pack stylesheet and the route CSS | answered 2026-12-15 18:35 |
| B6 | The Ink Blot has no boss file yet | answered 2026-12-15 16:40 |
| B7 | The reviewed sentence has no Chinese-speaker review | answered 2026-12-15 16:40 |
| B8 | The pack tree is built by the card, not by Forge | answered 2026-12-15 18:35 |
| B9 | The sha256 compare covers every manifest row | answered 2026-12-15 16:40 |

### B0. Answers the PM gave on 2026-12-15 at 16:40

- The art folder holds wave 1 and wave 2, and the card uses both now.
- The Ink Blot uses the base boss sprite until the Forge strips arrive.
- The Chinese-speaker review is not a gate of the card.
- The decisions of findings F24 (the day and night backdrop markup, D-11) and F25 (the tone colour on the word card, D-24 and D-25) are accepted.
- Forge re-makes the Lin sheets and the covers under the same names, so the card re-reads the manifest sha256 before the captures.

### B1. The shared quest list and the `dragon-fire` boss: answered 2026-12-15

- What: the shared quest list keeps the `dragon-fire` boss in `dragons-hall`. Does the shared roster change?
- Why: the Ink Blot template must not collide with a shared boss art key.
- Default: the pack list adds a new boss key only. The four shared ids (`goblin-raid`, `bone-hall`, `dragons-hall`, `iron-golem`) stay.
- Reversal: a change of the shared roster.
- Done-when: the PM confirms the roster, or names a change.
- Needed by: 2026-12-18. Task 3.7 writes the Ink Blot template.
- Answer, 2026-12-15 18:35: the pack list adds a new boss key only. The four shared ids `goblin-raid`, `bone-hall`, `dragons-hall` and `iron-golem` stay, and the `dragon-fire` boss stays. Done-when: the pack template test holds no shared boss art key. No date needed from the PM.

### B2. The pack items have no home in the app: answered 2026-12-15

- What: the app has no place where a child wears a pack item.
- Why: the Forge-owned avatar catalog holds the wear logic, and the card cannot add entries to it.
- Default: the ten items of each pack are display data. The pack tree holds the files, and no screen shows them.
- Reversal: a Forge avatar catalog release that lists the items.
- Done-when: the PM confirms the default, or names the catalog release date.
- Needed by: 2026-12-22. Task 2.2 writes the item data.
- Answer, 2026-12-15 18:35: the ten items of each pack are display data in the pack tree. No screen shows them in this card, and the wear logic stays out of the card. No task of the card renders a pack item, and the card changes no `ItemIcon` art. Done-when: the pack data test holds the ten item ids of each pack. No date needed from the PM.

### B3. The painted signs have no Chinese word: answered 2026-12-15

- What: the painted signs of the Zhongwen home carry no headword.
- Why: the headword is a Chinese lesson word, and the base lesson reads English. The Zhongwen program owns the Chinese lesson content.
- Default: each sign shows the lesson number only (D-21).
- Reversal: the Chinese lesson content of the Zhongwen program.
- Done-when: the PM confirms the default, or names the date of the Chinese content.
- Needed by: 2026-12-22. Task 3.6 builds the signs.
- Answer, 2026-12-15 18:35: each painted sign shows the lesson number only. The headwords come later with the Chinese lesson content of the Zhongwen program. Done-when: the home progress test asserts that a sign holds no headword. No date needed from the PM.

### B4. The script stack belongs to one track: answered 2026-12-15

- What: the Zhongwen program holds a Phase 3 task "Script layer in the Primary lesson player". This card builds the same presentational stack.
- Why: two tracks must not build one component twice.
- Default: this card builds the stack, the pinyin toggle and the tap on a hanzi (D-23). The Zhongwen program keeps the tone audio, the content injection and the Chinese data.
- Reversal: a PM move of the task.
- Done-when: the PM confirms the split, and the Zhongwen program track records it.
- Needed by: 2026-12-18. Task 3.3 builds the stack.
- Answer, 2026-12-15 18:35: this card builds the script stack, the pinyin toggle and the tap on a hanzi. A tap selects that syllable and shows its pinyin and its gloss slot in place. The tap moves no hanzi box and plays no audio. The Zhongwen program keeps the tone audio, the content injection and the Chinese data, and its Phase 3 task mounts the script stack. Done-when: the script stack sits in `components/subjects/zhongwen/` and the script-stack test asserts the tap. No date needed from the PM.

### B5. The pack stylesheet and the route CSS: answered 2026-12-15

- What: the pack stylesheet reaches the route CSS through the module graph.
- Why: a static import adds a stylesheet link even with the flag off. A global import would change every page.
- Default: a static import, and the claim reads "the markup holds no pack class". The card proves markup, not the stylesheet link (D-14).
- Reversal: a global import in `styles/globals.css`.
- Done-when: the PM confirms the wording of the claim.
- Needed by: 2026-12-18. Task 3.2 starts the stylesheet.
- Answer, 2026-12-15 18:35: a static import of the pack stylesheet. Every rule of `styles/subjects.css` sits under the pack container class `cq-backdrop--pack` or a `subject-` class. A page with the flag off then renders the same. The only other class a rule may name is the dark class `dark`. Done-when: the CSS scope test reports an injected bare selector. No date needed from the PM.

### B6. The Ink Blot has no boss file yet: answered 2026-12-15

- What: the four Ink Blot boss files do not exist (part A4).
- Why: the quest battle page and the live dashboard read the strip files.
- Default: the shared goblin king sprite until the Forge strips arrive.
- Reversal: delivery of the four boss files.
- Answer, 2026-12-15 16:40: the Ink Blot uses the base boss sprite until the strips arrive. Done-when: Forge delivers the four files. No date needed from the PM.

### B7. The reviewed sentence has no Chinese-speaker review: answered 2026-12-15

- What: no Chinese speaker reviews the sample sentence before the due date.
- Why: the reviews start on 2027-02-01, after the due date 2027-01-22.
- Default: the reading is a layout check by sight, with a disclosed limit. The note marks the text unreviewed.
- Reversal: a PM gate on the card.
- Answer, 2026-12-15 16:40: the Chinese review is not a gate. Done-when: the capture note names the sentence and marks it unreviewed. No date needed from the PM.

### B8. The pack tree is built by the card, not by Forge: answered 2026-12-15

- What: `scripts/build-subject-packs.ts` writes `public/rpg/subjects/`, because the art is raw art and not a Forge `skin.json` build.
- Why: the Forge sync has nothing to copy, and the design authority `docs/primary-rpg-skin.md` (section "Assets") says the Forge session owns the reproducible build of `public/rpg/`.
- Default: the card writes the tree, and the design authority gains a carve-out section for the pack tree.
- Reversal: a Forge build of `public/rpg/subjects/`.
- Done-when: the PM confirms the carve-out, or asks Forge to build the tree.
- Needed by: 2027-01-08. Task 4.4 writes the design authority section.
- Answer, 2026-12-15 18:35: the card writes `public/rpg/subjects/` with `scripts/build-subject-packs.ts`, and `docs/primary-rpg-skin.md` gains the carve-out section. The Forge sync copies the files that the shared manifest lists and removes the files that the old shared manifest listed. It leaves `public/rpg/subjects/` unchanged as long as the shared manifest holds no `subjects/` key. The repo-side test asserts that key rule. Owner action: the PM tells Forge, so the shared manifest keeps no `subjects/` key. Done-when: the pack manifest test asserts that no key of the shared manifest starts with `subjects/`. No date needed from the PM.

### B9. The sha256 compare covers every manifest row: answered 2026-12-15

- What: the compare covers every row of the handoff `manifest.tsv`, also the 19 character and cover rows that the pack tree does not copy.
- Why: Forge re-makes those files under the same names. The compare can stop on a file that the pack tree holds no copy of.
- Default: every row.
- Reversal: the 76 copied rows alone.
- Answer, 2026-12-15 16:40: Forge re-makes the Lin sheets and the covers under the same names, so the card re-reads the manifest sha256 before the captures. Done-when: `--check-sha256` exits 0 before each capture run. No date needed from the PM.

## Part C. The ownership change

- What: two program-track tasks move to this card, and one task splits.
  - The Math program track, Phase 5: "Math backdrops and item icons from the forge pack into `skin.json`". It moves to this card.
  - The Zhongwen program track, Phase 4: "Chinatown and temple backdrops and icons from the forge pack". It moves to this card, and the temple part is dropped, because the theme forbids a temple or shrine backdrop.
  - The Zhongwen program track, Phase 3: "Script layer in the Primary lesson player". It splits as item B4 says.
- Why: this card owns the pack art, the pack file list, the pack manifest and the theme scene list. One owner for each file stops double work.
- Done-when: the two program tracks mark the tasks as moved, with the track id `subject_skin_packs_20261215`. Both program tracks keep their content work, their graph work and their captures. The Math program track keeps its 12-step constant.
- Needed by: 2026-12-22. Phase 3 of this card starts the work that these tasks name.

## Facts changed

- The Forge pack contract is now written down in part A, with the four Ink Blot boss files named.
- Five PM answers of 2026-12-15 16:40 are recorded in B0.
- Items B6, B7 and B9 are answered. Items B1 to B5 and B8 were open until the PM answers of 2026-12-15 18:35.
- The PM answers of 2026-12-15 18:35 answer items B1 to B5 and B8. The answers sit in B1 to B5 and B8, in the defaults D-13, D-14, D-18, D-21, D-22 and D-23 of the spec, in the affected tasks of the plan, and in the two added lines of the test strategy.
- No question is open. The table at the head of part B shows the answer date of every item.
- The owner action of B8 sits with the PM: the PM tells Forge, so the shared manifest keeps no `subjects/` key.
