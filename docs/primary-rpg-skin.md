# Primary Advantage RPG skin: the look and the interaction model

**Status:** approved by the owner 2026-10-06 (track `primary_rpg_skin_20261006`). This document is
the design authority for every student-facing page of Primary Advantage. The Phase 0 kit and mocks
are in `measure/tracks/primary_rpg_skin_20261006/phase0/`.

## 1. The bar

The owner's test for every student screen: "How am I supposed to create an impactful marketing
video from any of this?" A screen that is not worth five seconds in a promo video is not done.
The app feels like being half inside a Zelda-style game, on every page. The product name the
players see for the world is Chibi Quest.

## 2. Rules

1. **Assets come from `advantage-forge` only.** Scenes, heroes, enemies, NPCs, props, item views,
   sprite strips, and fonts (Fredoka, Mitr). No ElvGames asset anywhere in the app. This rule is true
   since `primary_parity_cleanup_20261011`: Primary ships no ElvGames file. The licensed APK standard
   library stays in the repository for other apps; see the audit track `apk_elvgames_audit_20261006`.
   The shared class challenge panels of the play kit read the variables `--apk-arcade-panel-image`,
   `--apk-arcade-button-primary-image`, and `--apk-arcade-button-secondary-image`. Primary sets them to
   `none` (in `.cq-world` and on `/teacher/game-challenges`), so the panels show the skin and no frame image.
2. **Chrome is owned SVG/CSS.** Panels, signs, banners, meters, hearts, buttons, the toolbar, and
   the 2D effects live in one stylesheet (`phase0/kit/chrome/kit.css`, class prefix `cq-`).
   Anything pictorial is a Forge render. Nobody draws a new frame per page.
3. **Every page has a place.** A page composes a `Scene`: a Forge backdrop (static WebP, 1080 px
   wide for phones, 1920 px for desktop, under 250 KB), a vignette, props, an NPC where the page
   has a host, and the content in parchment panels. New pages pick a place from the 94 maps.
4. **Reading stays protected.** The story page gets a desk and a frame; the text column has no
   decoration (student experience strategy, Reading Mode).
5. **3D with a 2D fallback, through one shared setting.** The play kit owns the "2D mode
   (older phones)" setting (`@reading-advantage/advantage-play-kit/responsive`, `chooseRenderer`
   and `saveFlatMode`): the Forge demo's `chibi-quest` storage JSON with `flat: true`. The
   setting is new in the monorepo (2026-10-06); the Forge demo had it, the app's games did not.
   `?renderer=phaser` forces 2D for one visit, and a device without WebGL2 gets 2D. The 3D
   avatar (picker, inventory, battle) and the projector battle field read it; the ported 3D
   games must read it too. The 2D fallback is the portrait canvas with CSS motion, or a sprite
   field. No page is 3D-only.
6. **Motion is cheap and meaningful.** CSS keyframes: a sprite strip idle (8 frames, 1 s), bob,
   glow on an armed relic, burst and slash and shield flash on a hit, shake on the boss, a
   floating damage number, coins flying on a purchase. No motion for decoration alone.
7. **Dark mode is night.** The same scene with the lanterns lit; the chrome does not change.
8. **The owner sees captures before a page is called done**, at 375 px and 1280 px.
9. **Staff pages share the frame.** The TEACHER, ADMIN, and SYSTEM shell has the wooden header and
   the signpost menu of the student shell on a parchment ground (`.cq-staff`; night in the dark theme),
   so the staff scenes and the plain staff tables sit in one frame (owner choice 2026-10-14, option B).

## 3. The places

| Place (Forge map) | Pages |
| --- | --- |
| guild-hall | home, assignments (the quest board) |
| shrine | avatar picker |
| treasure-vault | my avatar (the paper-doll inventory) |
| armory | avatar shop (the blacksmith) |
| boss-arena | Class Quest battle, phone |
| arena | games, projector dashboard (the teaser field) |
| library | story list, story view (blurred), class book |
| clearing | Reedy (the campfire), lesson path |
| wizard-tower | vocabulary (the spellbook) |
| archive | sentences (the scrolls) |
| inn | my reading (the journal), Me |
| observatory | reports |
| gatehouse | sign-in |

## 4. The interaction model

- **Home** is the guild hall: the hero at the quest board, stats on a plaque, the Class Quest
  banner with the boss and the meter, lessons and reading as pinned notices, the arena door, the
  campfire, the hall of fame.
- **The shop** is a counter with a host: the NPC greets, the slot tabs are hanging signs, each
  shelf holds six items with coin prices, locked tiers are chained chests, a tap opens a try-on
  card with the hero wearing the piece and the dyes as pots, Buy sends coins to the counter.
  Shelves page; nothing scrolls for 140 items.
- **The inventory** is a paper-doll: the hero in the centre, ten slot icons around it, a drawer
  of owned pieces (eight per page) for the tapped slot. Tap to wear.
- **The picker** is a shrine: the 15 heroes stand in a half-circle; the chosen one steps
  forward; colours are dye pots on a stone table.
- **The battle** is the boss arena: the boss on the dais with its meter, the hero with five
  hearts, relics that glow when armed, the game inside a stone archway, the hit feed. Rally is
  the campfire by the gate; the result is the death clip and raining coins, or a roar.
- **Lists are objects**: books on shelves, scrolls in pigeonholes, notices on a board, stamped
  journal pages. A filter is a sign, a pin, or a shelf, never a chip row.
- **Buttons**: wood for a normal action, gold for the one primary action on a screen, iron for a
  secondary or a way out. 48 px minimum.

## 5. Phases

0 kit and mocks (done, approved) · 1 scene system, shell, home · 2 picker, inventory, shop ·
3 battle phone page and projector dashboard · 4 the remaining pages · 5 the five promo shots.
Status lives in the track plan.

## 6. Implementation notes (Phases 1 to 4, 2026-10-06)

- **Where the code is.** `apps/primary-advantage/styles/rpg.css` holds every `cq-` rule and is
  imported into `globals.css` in `layer(components)`, so a Tailwind utility on an element wins
  over a skin rule. `components/rpg/` holds `Scene`, the chrome (`Panel`, `Sign`, `Banner`,
  `Meter`, `Hearts`, `Coins`, `Gem`, `Plaque`, `Bubble`, the wood, gold, and iron buttons),
  `Sprite`, `ItemIcon`, the toolbar and the signpost, and the header HUD. `lib/rpg/places.ts`
  maps places, icons, item views, hero fronts, NPC and boss strips to paths under `/rpg/`.
- **A page joins the skin** by returning `<Scene place="...">`, putting its heading in a
  `cq-on-scene` element, its cards in `Panel`, its filters or tabs in signs (`Sign`, or
  `cq-tabs` on a TabsList), and its actions in `RpgLink` or `RpgButton`. A reading page passes
  `dim` to blur the backdrop. Client components that own their markup (the games host, the
  flashcard decks, the lesson rail, the report charts) keep their markup; the scene and the
  panels around them carry the look.
- **Tokens inside a panel.** A parchment panel resets `--foreground`, `--muted-foreground`,
  `--border`, `--card`, and `--muted`, so Tailwind colour utilities inside it stay ink on
  parchment in night mode.
- **Sprites.** A Forge strip is one row of 8 frames; the frame size is the strip height.
  `Sprite` scales the strip to `size × 8` in CSS, so any cell size plays at the display size.
  The keyframe moves by the strip width (`--strip-w`), never by a percentage.
- **Item views.** `ItemIcon` probes `/rpg/items/<id>.webp` once per page and shows the slot
  icon until the Forge build ships the view. A server-rendered `<img onError>` does not fire
  before hydration, so the probe is an `Image()` in an effect.
- **Clocks.** A countdown starts after mount (`useState<Date | null>(null)` and an effect), so
  the server and the client render the same text.
- **One look per character.** Every file of a character (front, 3q view, strips) uses one
  colour look: bosses and the blacksmith the default look (the games' look); role NPCs their
  role preset (quest-giver scribe, shopkeeper grocer, innkeeper hostess, villager weaver). The
  Forge build stops when two files of one character disagree.
- **Assets.** The Forge session owns the reproducible build of `public/rpg/` and
  `public/packs/avatar/`; the app never hand-copies Forge output. The avatar pack logic in
  `packages/avatar-kit` re-exports the 3D kit's `avatar/*` modules once the games port is on
  lane-f.
- **Captures.** Each phase report lives in `measure/tracks/primary_rpg_skin_20261006/phase<n>/`
  with captures at 375×812 (viewport, plus one screen down) and 1280×900, day and night.

## 7. Subject skin packs (Math, Zhongwen)

The Chibi Quest skin gains two subject packs: Math (Tally Town) and Zhongwen (Shophouse Lane).
Each pack holds scene and item data, four step-family bands, its own home progress and, for
Zhongwen, a script stack and tone colours. A pack mounts as data and components behind the
preview flag. No traffic moves, and no deploy belongs to the pack. This section records the pack
additions. Rules 1 to 9 and the implementation notes above stay unchanged.

### The four bands

Both packs use the same four band shapes: a circle, a triangle, a square and a hexagon. The Math
families are See, Learn, Do and Tell. The Zhongwen families are Meet, Read, Do and Tell. The band
of a base lesson step is the family of the theme step at the same position. Math base steps 13
and 14 hold no band, and Zhongwen base step 14 holds no band. One module holds the band contract
and the shapes (`apps/primary-advantage/components/subjects/step-band.tsx`), and the pack data
names the families, steps and colours.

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

### The work surface under rule 4

Rule 4 keeps reading protected. The Math work surface follows rule 4 and stays outside the skin
chrome. The component is `apps/primary-advantage/components/subjects/math/work-surface.tsx` and
its class is `subject-work-surface`, not a `cq-` class. It renders inside `.cq-content` and
outside every `.cq-panel`, inside base step 3 (First Reading) when the pack is Math. The surface
is a flat cream box with the cream token `#fff7ed`. No texture, backdrop, sprite, guide or band
enters it. It holds one fixture: a number line from 0 to 10 with the value 7. The card adds no
step, no lesson task file and no progress change; the lesson keeps its fourteen steps, its rail
and its timer.

The Zhongwen reading column also stays outside the skin. It is plain cream with the cream token
`#fffbeb` and holds no `cq-` class. A stroke-order player and a writing grid stay out of scope.

### The script stack

The Zhongwen script stack is `apps/primary-advantage/components/subjects/zhongwen/script-stack.tsx`.
The order is fixed: pinyin above, hanzi in the middle, the Thai gloss below. The hanzi never
moves when a layer hides. The pinyin toggle hides the pinyin layer without shifting the hanzi
baseline. A tap or keyboard selection on a hanzi selects that syllable and shows its pinyin and its
gloss slot in place. The selection moves no hanzi box and plays no audio. There is no gloss toggle.
The sizes are the theme minimums: hanzi 32 px in the reading column, hanzi 96 px on a word card and
pinyin 20 px. The cells sit side by side with equal width, the pinyin sits above its hanzi, and a
word never splits across lines.

The hanzi face is a Noto Sans CJK SC subset and the Latin face is a Noto Sans subset. Both live
under `public/rpg/subjects/zhongwen/fonts/` with their OFL text files beside them. The hanzi
subset is at most 256000 bytes and the Latin subset is at most 61440 bytes. The sample sentence
lives in `apps/primary-advantage/lib/rpg/subject-packs/zhongwen-sample.ts`. It is unreviewed
fixture text. The Chinese-speaker review starts on 2027-02-01 and is not a gate of this card.

### The tone colours

The tone colours apply to word cards only. Reading text and every other text keep the ink
colour. The colour never carries a tone alone: the tone mark always shows. The word card is
`apps/primary-advantage/components/subjects/zhongwen/word-card.tsx` and its classes sit in
`styles/subjects.css`. Behind the Zhongwen pack, the flashcard game shows a strip of word cards
above its deck. The database deck keeps its English words and holds no tone colour. The Key
Vocabulary step, base step 2, keeps the plain list and takes no tone colour in this card.

| Tone | Colour | Hex |
| --- | --- | --- |
| 1 | Blue | `#1d4ed8` |
| 2 | Amber brown | `#92400e` |
| 3 | Teal | `#115e59` |
| 4 | Plum | `#86198f` |
| Neutral | Grey | `#4b5563` |

### The preview flag

The preview flag is the server environment variable `SUBJECT_SKIN_PACK`. Its values are `off`
(the default), `math` and `zhongwen`. An unset or unknown value reads as `off`. The name has no
`NEXT_PUBLIC_` prefix, so the client bundle does not change when the flag is off. With the flag
off, the student pages keep the Phase 1 markup: no pack class, no `/rpg/subjects/` URL, fourteen
rail segments with no band, and the shared four quest templates on the teacher quest page. A pack
shows only when the flag names it.

With a pack on, a mapped place renders two `<picture>` elements inside `.cq-backdrop`: a day one
with the class `subject-backdrop--day` and a night one with the class `subject-backdrop--night`.
The container takes `cq-backdrop--pack`. Each picture holds a landscape `<source>` at
`(min-width: 900px)` and a portrait `<img>`; the night `<img>` loads lazily. The pack stylesheet,
`apps/primary-advantage/styles/subjects.css`, has no `@layer` block, swaps the pictures under the
dark class, and holds the filter rule `.cq-backdrop--pack img, .dark .cq-backdrop--pack img { filter: none }`.
That rule removes the base dark filter of `styles/rpg.css`, so the night file is never darkened
twice. An unmapped place, such as `arena` in the Math pack, keeps the shared base backdrop.

The Math home shows a bridge that grows one span per finished lesson, up to 14. The Zhongwen home
shows painted signs that grow one sign per finished lesson, up to 14. Each painted sign shows its
lesson number only (D-21). The home contract carries the count of finished lessons. The Zhongwen
pack names the Ink Blot as its boss through the template `ink-blot-raid` in the pack quest list;
the shared quest roster keeps its four templates. The quest route accepts a pack template id only
when the flag names the pack of that template. The handoff art holds no Ink Blot boss file, so the
boss art key `ink-blot` falls back to the shared `goblin-king` files.

### The pack art build

This section is the carve-out of the asset rule in section 6 at
`docs/primary-rpg-skin.md:122-124`. That rule says the Forge session owns the reproducible build of
`public/rpg/` and `public/packs/avatar/`, and the app never hand-copies Forge output. The carve-out
is one folder: the card owns the pack tree under `public/rpg/subjects/` and writes it with
`apps/primary-advantage/scripts/build-subject-packs.ts` from the handoff art
(`--from <dir>`, default source `~/Desktop/handoff/subject-themes/art`). The Forge owns every
other folder of `public/rpg/` and owns `public/packs/avatar/`.

Each pack holds its own manifest at `public/rpg/subjects/<subject>/pack-manifest.json`. The
shared manifest `apps/primary-advantage/public/rpg/skin.json` stays untouched and holds no
`subjects/` key, so the Forge sync leaves `public/rpg/subjects/` alone. Before any copy, the build
script compares every row of the two `manifest.tsv` files with the sha256 of the file on disk,
including the character and cover rows that the pack tree does not copy, and stops when one row
differs. The `--check-sha256` flag runs that compare alone and copies nothing. The script stores
no hash of its own; it compares only with the sha256 column of the Forge manifest.

A backdrop is four WebP files per place: portrait at 1080 by 1920 and landscape at 1920 by 1080,
day and night, each under 250000 bytes. An item is a PNG at 256 by 256 with alpha. The pack
manifest names each copied file with its kind, source path, spec and byte size. The two font
subsets are app-owned and stay out of the pack manifest. No ElvGames asset enters the pack tree.
