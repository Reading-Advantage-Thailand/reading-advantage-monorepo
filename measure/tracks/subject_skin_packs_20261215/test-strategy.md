# Test strategy: Subject skin packs (Math, Zhongwen)

> **Track:** `subject_skin_packs_20261215` · **Spec:** [spec.md](./spec.md) · **Plan:** [plan.md](./plan.md)
> **Written:** 2026-12-15, at planning time. Feature track, classic spec. App: `apps/primary-advantage`.
> **Light gates.** The card asks for the lightest set that covers the pack contract, the fallback and the flag.
> **No hash, no checksum.** The track adds none. Git commit identity is the only provenance.

## 1. Rules

- Run every build, server and long test through the heavy helper. A wrapper stop is not a test result.
  The helper waits for a slot and then claims it:

  ```bash
  node /home/daniebo/.local/share/pnpm/store/v11/links/@openchamber/web/2.10.0/5f31851e9061949e9802c10c880165ba38cda8e6ef97461529076cc47235ecf3/node_modules/@openchamber/web/build/bin/heavy.cjs wait "subject-skin-packs"
  node /home/daniebo/.local/share/pnpm/store/v11/links/@openchamber/web/2.10.0/5f31851e9061949e9802c10c880165ba38cda8e6ef97461529076cc47235ecf3/node_modules/@openchamber/web/build/bin/heavy.cjs claim TICKET -- <command>
  ```

  The repo wrapper `bash /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c '<command>'` runs the same lock.
- The inner loop runs `pnpm --dir apps/primary-advantage exec vitest run <name>`. The gate runs the full
  suite: `pnpm --dir apps/primary-advantage test`. The type check runs `pnpm --dir apps/primary-advantage check-types`.
  The domain package runs `pnpm --dir packages/domain build` first and then `pnpm --dir packages/domain test`,
  because the domain exports point at `dist/`.
- No deploy, no push, no traffic move. No new dependency. No change to `package.json` or to the lockfile.
- Every `.tsx` test file starts with `// @vitest-environment jsdom`. The app test runner collects
  `lib/**` and `**/__tests__/**`.
- A Red failure is a named assertion failure. A collection error and a setup error are not Red evidence.
- Every size budget is stated in bytes. A budget of 256000 bytes is one number in the spec, the plan
  and the test.

## 2. The baseline comes first

Phase 1 records the reference for the flag-off identity test. The task writes three HTML files and
one note into the track folder:

| File | Content |
| --- | --- |
| `baseline.md` | The base sha, the manifest size and entry count, the consumer list, the test commands, the failing test names of the full suite, and the viewport sizes |
| `baseline/home.html` | The student home markup before any change |
| `baseline/lesson.html` | The lesson step markup before any change |
| `baseline/games.html` | The games screen markup before any change |

The harness is `apps/primary-advantage/__tests__/subject-skins/render-pages.tsx`. It is not a test
file. It holds the mock list and the HTML normaliser. The mock list names `currentUser`, the `db`
client, the domain calls, `next-intl` and the router. The normaliser strips the values that change
between two renders: the request identifiers, the dates and the hashed values. The test
`__tests__/subject-skins/baseline-pages.test.tsx` records the three files when `RECORD_BASELINE=1`
and compares them otherwise.

The identity test reads those files. It does not compare two builds of the same code, because a
flag-unset run and a flag-off run would use the same code path.

## 3. The five test items

| Item | File | What it proves | Command |
| --- | --- | --- | --- |
| The mapping loader and the fallback | `lib/rpg/__tests__/subject-pack-loader.test.ts` | A place with no pack mapping resolves to the shared place of the base skin. A place with a mapping resolves to the four pack files. | `pnpm --dir apps/primary-advantage exec vitest run subject-pack-loader` |
| The flag-off identity | `__tests__/subject-skins/flag-off-identity.test.tsx` | With the flag off, the student home, the lesson step and the games screen render the markup of `baseline/home.html`, `baseline/lesson.html` and `baseline/games.html`, the markup holds no pack class and no `/rpg/subjects/` URL, the lesson rail renders the steps 1 to 14 with no band, and the teacher quest page gives the form the shared list alone. | `pnpm --dir apps/primary-advantage exec vitest run flag-off-identity` |
| The script stack | `components/subjects/zhongwen/__tests__/script-stack.test.tsx` | The hanzi markup is identical before and after the pinyin toggle. A hidden layer keeps `visibility: hidden` and never takes `display: none`. | `pnpm --dir apps/primary-advantage exec vitest run script-stack` |
| The Thai-slot scan | `__tests__/subject-skins/thai-slot-scan.test.ts` | The scanned files hold no Thai character, every slot has the form `[TH: ...]`, and the `th` copy of the Ink Blot template holds no character from U+0E00 to U+0E7F. | `pnpm --dir apps/primary-advantage exec vitest run thai-slot-scan` |
| The capture list | `measure/tracks/subject_skin_packs_20261215/captures.md` | The twelve captures and the one sentence crop exist, with the widths and the routes. | `ls ~/Desktop/handoff/subject-themes/captures/` |

The schema test, the data test, the flag test, the scene test, the work-surface test, the word-card
test, the step-band test, the home-progress test, the boss fallback test, the wiring test, the
manifest test and the font test support the five items above. They are named in the plan.

## 4. The Thai-slot rule

Every new Thai string is a `[TH: ...]` slot. No agent writes real Thai wording. Daniel checks the
Thai later. The card adds no key to `messages/*.json`.

The scan reads these roots: `lib/rpg/subject-packs/`, `lib/rpg/subject-pack-flag.ts`,
`components/subjects/`, `styles/subjects.css`, `packages/domain/src/primary-quest/pack-templates.ts`,
the new test files, the text files under `public/rpg/subjects/`, and the `*.md` files of this track
folder. The scan skips the `.woff2`, `.webp` and `.png` files.

The scan holds three rules. The scanned files hold no character from U+0E00 to U+0E7F. Every slot
has the form `[TH: ...]`, checked by the regular expression `\[TH: [^\]]+\]`. A modified file keeps
the Thai copy it already holds, and the `th` copy of the Ink Blot template holds no character from
U+0E00 to U+0E7F.

## 5. Review applicability

| Review | Applies | Reason |
| --- | --- | --- |
| Review A, correctness | Yes | The pack contract and the fallback decide what a student sees. |
| Review B, security | Yes, with a narrow scope | The scope is the Task 3.6 query and the roster. The query counts the finished lessons through an own-rows read. The reviewer checks the student filter, the school scope and that no other student's rows reach the count. The reviewer also checks the roster: the teacher quest list holds the Ink Blot template only behind the flag, and the pack files are static public assets. |
| Review C, API and user flow | Yes, for the pack data contract | The loader, the pack schema and the flag are a new internal contract. |
| Adversarial testing | Yes, narrow | The reviewer tries the fallback path and the flag-off path: a pack with a missing mapping, a pack with a mapping to an unknown place, an unset flag and an unknown flag value. |
| Browser review | Yes, at Phase 4 | The twelve captures, taken with agent-browser or Playwright against a local preview of the base app with the flag on. The browser review is the only live proof of the pack. |

## 6. The capture environment

The base app runs on a local server with the flag on, one run per subject. The run uses the heavy
helper.

| Name | Value |
| --- | --- |
| The school | The demo school of `pnpm --dir apps/primary-advantage seed:demo` |
| The account | The student `ploy` of the demo class with the code `DEMO41` |
| The lesson | One article of the demo class book, named in `captures.md` |
| The finished count | Six finished assignments for that student, written by `scripts/seed-subject-pack-captures.ts` |
| The viewport | 375 px wide and 1280 px wide, each with its height in `captures.md` |

The Staff Preview mode shows no finished lesson, so the bridge and the signs would show zero. The
capture run uses the seeded account, never the preview mode.

The capture names follow D-8 in the spec. The screens are the home, one lesson step and the lesson
vocabulary game at base step 10, for each subject, at 375 px and at 1280 px. The game screen holds
the `arena` place, and the Zhongwen pack replaces that place with `fresh-market`. The games
catalogue and the games story page hold the same place. One Zhongwen sentence gets a crop at
375 px, and `captures.md` names the sentence and each tone mark on its vowel.

`captures.md` records the source of the data, the account, the lesson, the viewport sizes, the
commands and the note of the disclosed limit of FR-4.

## 7. Known limits

- jsdom does no layout. The script-stack test reads the markup and the inline style, not a pixel
  box. The crop capture at 375 px is the live proof that the tone marks stay on their vowels.
- The flag-off identity test proves the server markup and the asset requests. The client bundle can
  grow by the pack modules, because the script stack is a client component. A static import adds the
  pack stylesheet to the route CSS, so the card proves the markup, not the stylesheet link. The
  bundle grows, the student output does not.
- The manifest parity test runs after the build script writes the pack tree. Before that, the test
  has no file to walk.
- The parity test skips the font folder, because the font files are app-owned and the build script
  writes only the art.
- The font files load through `@font-face` rules in `styles/subjects.css`. The stylesheet is
  imported by a pack component.
- The shared manifest holds no pack entry, and this card writes no key to it. The track path list
  proves that `public/rpg/skin.json` never changes in the commits of the track.
- The card takes the wave 1 and the wave 2 scenes of both themes. The pack tree of each subject
  holds 38 art files, 28 backdrop files and 10 item files. The characters and the covers of the
  handoff art stay out of the app.
- The build script and every capture run compare each row of `manifest.tsv` with the sha256 of the
  file on disk, and they stop when one differs. The card writes no hash field of its own, and the
  pack manifest holds none.
- The Chinese-speaker review of the sentence, the forms and the tone table starts on 2027-02-01. It
  is not a gate of this card, and the crop capture shows the layout only.
