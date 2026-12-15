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
  The domain package runs `pnpm --dir packages/domain test`.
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
| `baseline.md` | The manifest size and entry count, the consumer list, the test commands, the file count of `public/rpg/`, and the stylesheet links of each page |
| `baseline/home.html` | The student home markup before any change |
| `baseline/lesson.html` | The lesson step markup before any change |
| `baseline/games.html` | The games screen markup before any change |

The identity test reads those files. It does not compare two builds of the same code, because a
flag-unset run and a flag-off run would use the same code path.

## 3. The five test items

| Item | File | What it proves | Command |
| --- | --- | --- | --- |
| The mapping loader and the fallback | `lib/rpg/__tests__/subject-pack-loader.test.ts` | A place with no pack mapping resolves to the shared place of the base skin. A place with a mapping resolves to the pack backdrop pair. | `pnpm --dir apps/primary-advantage exec vitest run subject-pack-loader` |
| The flag-off identity | `__tests__/subject-skins/flag-off-identity.test.tsx` | With the flag off, the student home, the lesson step and the games screen render the markup of `baseline/home.html`, `baseline/lesson.html` and `baseline/games.html`, and request no pack asset. | `pnpm --dir apps/primary-advantage exec vitest run flag-off-identity` |
| The script stack | `components/subjects/zhongwen/__tests__/script-stack.test.tsx` | The hanzi markup is identical before and after the pinyin toggle and before and after the gloss toggle. A hidden layer keeps `visibility: hidden` and never takes `display: none`. | `pnpm --dir apps/primary-advantage exec vitest run script-stack` |
| The Thai-slot scan | `__tests__/subject-skins/thai-slot-scan.test.ts` | The new files hold no Thai character. Every new label is a `[TH: ...]` slot or an English placeholder. | `pnpm --dir apps/primary-advantage exec vitest run thai-slot-scan` |
| The capture list | `measure/tracks/subject_skin_packs_20261215/captures.md` | The twelve captures and the one sentence crop exist, with the widths and the routes. | `ls ~/Desktop/handoff/subject-themes/captures/` |

The schema test, the data test, the flag test, the scene test, the work-surface test, the word-card
test, the step-band test, the home-progress test, the boss test, the wiring test and the manifest
test support the five items above. They are named in the plan.

## 4. The Thai-slot rule

Every new Thai string is a `[TH: ...]` slot or an English placeholder. No agent writes real Thai
wording. The scan test walks the new files of the pack and fails on any Thai character in the range
U+0E00 to U+0E7F. The scan covers the new files only. A modified file keeps the Thai copy it
already holds, such as the quest roster. A slot holds English text that names the Thai to write.
Daniel checks the Thai later. The card adds no key to `messages/*.json`.

## 5. Review applicability

| Review | Applies | Reason |
| --- | --- | --- |
| Review A, correctness | Yes | The pack contract and the fallback decide what a student sees. |
| Review B, security | No | The card changes no permission, no data path, no input and no secret. The pack files are static public assets. |
| Review C, API and user flow | Yes, for the pack data contract | The loader, the pack schema and the flag are a new internal contract. |
| Adversarial testing | Yes, narrow | The reviewer tries the fallback path and the flag-off path: a pack with a missing mapping, a pack with a mapping to an unknown place, an unset flag and an unknown flag value. |
| Browser review | Yes, at Phase 4 | The twelve captures, taken with agent-browser or Playwright against a local preview of the base app with the flag on. The browser review is the only live proof of the pack. |

## 6. The browser review

The base app runs on a local server with the flag on, one run per subject. The run uses the heavy
helper. The capture names follow D-8 in the spec. The screens are the home, one lesson step and the
games screen at `/student/games`, for each subject, at 375 px and at 1280 px. The games screen
holds the `arena` place, and the Zhongwen pack replaces that place with `fresh-market`. One reviewed
Zhongwen sentence gets a crop at 375 px, and `captures.md` names the sentence and each tone mark on
its vowel.

## 7. Known limits

- jsdom does no layout. The script-stack test reads the markup and the inline style, not a pixel
  box. The crop capture at 375 px is the live proof that the tone marks stay on their vowels.
- The flag-off identity test proves the server markup and the asset requests. The client bundle can
  grow by the pack modules, because the script stack is a client component. The bundle grows, the
  student output does not.
- The manifest parity test runs after the art lands. Before that, the test has no file to walk.
- The parity test skips the font folder, because the font files are app-owned and the sync removes
  every file that the old manifest listed and the new one does not.
- The font files load through `@font-face` rules in `styles/subjects.css`. The stylesheet is
  imported by a pack component, so the flag-off page holds no pack stylesheet link and no font link.
- The manifest budget is 600 lines and 20102 bytes of growth. The check reads 3560 lines and 87000
  bytes, the same numbers in the spec and in the risks table.
