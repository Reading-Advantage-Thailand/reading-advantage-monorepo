# Captures: subject skin packs

Track: `subject_skin_packs_20261215`. Tasks 4.1, 4.2 and 4.3. Spec: FR-8, AC-11, AC-12, AC-19.

## Capture environment

- Demo school: Ban Rim Nam (Demo), the `SCHOOL_NAME` constant of `scripts/seed-demo.ts` in the local database. The name is written here in Latin script because the Thai-slot scan forbids Thai characters in the track markdown. School row id `6ab3b5c1-52ca-4e1c-97bd-6a018f04958c`.
- Demo class: class code `DEMO41`, classroom id `b3fdb9c4-08e2-4151-b1ea-8d061378c447`.
- Account: student `ploy` (Ploy), student row id `80cafd28-41b4-442a-acf7-947ff72b82f0`. The password is the `DEMO_PASSWORD` constant of `scripts/seed-demo.ts`. The capture run signs in on the student tab of `/<locale>/auth/signin`. The Staff Preview mode shows no finished lesson, so no capture uses it.
- Lesson article id (lesson screen, base step 3): `8bb2e698-7040-4d90-a7b9-635d74df6f72`, the article of the capture assignment `bceb7fb5-5e93-4fa6-8108-1787f351ec80` (`Pip the Curious Puppy Feels`).
- Game article id (vocabulary game, base step 10): `7efd023b-750a-4322-bcc9-6040472c7d3e`, the article of the capture assignment `99c7a5ab-e46b-4cd4-aecf-7e3fa7b74fd2` (`Pip Sees Food`).
- Viewport sizes: 375 px wide by 812 px high, and 1280 px wide by 900 px high (the two sizes of `docs/primary-rpg-skin.md` section 6).
- Data steps: `pnpm --dir apps/primary-advantage seed:demo` resets and seeds the demo school; then `DATABASE_URL=postgresql://postgres:postgres@localhost:55432/primary_advantage pnpm --dir apps/primary-advantage exec tsx scripts/seed-subject-pack-captures.ts` adds the capture rows. The local database of this run listened on port 55432 inside the local Postgres container; the script defaults to `DATABASE_URL` from the app `.env`. The database rows matched the Task 4.1 seed record below before the capture run.
- Capture seed guard commands: `NODE_ENV=production pnpm --dir apps/primary-advantage exec tsx scripts/seed-subject-pack-captures.ts` exits 1 with `the capture seed refuses NODE_ENV=production`; `DATABASE_URL=postgresql://postgres:postgres@db.example.com:5432/primary_advantage pnpm --dir apps/primary-advantage exec tsx scripts/seed-subject-pack-captures.ts` exits 1 with `the capture seed refuses the database host "db.example.com"; only a local host is allowed`. Both refusals run before the script imports the database client.
- Real-art compare before the capture run: `pnpm --dir apps/primary-advantage exec tsx scripts/build-subject-packs.ts --check-sha256 --from ~/Desktop/handoff/subject-themes/art` exits 0 and prints `rows compared: 99`. The same compare ran before each server start in the capture wrapper and printed `rows compared: 99` (exit 0). Mismatch proof: a scratchpad copy at `/tmp/opencode/art-mismatch` had one byte changed in `math/backdrops/carpenter-yard-landscape-day.webp`; `--check-sha256 --from /tmp/opencode/art-mismatch` exited 1 with `error: math/backdrops/carpenter-yard-landscape-day.webp: sha256 differs from the manifest`. The real art folder was not edited.
- Preview server commands: one production build ran inside the wrapper: `bash /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'DATABASE_URL=postgresql://postgres:postgres@localhost:55432/primary_advantage DIRECT_DATABASE_URL=postgresql://postgres:postgres@localhost:55432/primary_advantage SUBJECT_SKIN_PACK=math pnpm --dir apps/primary-advantage build'` (exit 0). Then one server per subject and one flag-off server started the same production build with `next start`: `SUBJECT_SKIN_PACK=math` on port 3211, `SUBJECT_SKIN_PACK=zhongwen` on port 3212, and `SUBJECT_SKIN_PACK=off` on port 3213, each inside `heavy-run.sh`. `next dev` did not run. The production build and `next start` (production CSS order) ran; Next 16.5.1 printed the standalone output warning and served the build.
- Browser tool: Playwright 1.61.0 with headless Chromium (script `/tmp/opencode/capture-p4.cjs`), launched inside `heavy-run.sh`. The session signed in as student `ploy` on `/en/auth/signin` and set the intro marker `chibi-quest-intro-seen-v1` in browser localStorage so the Chibi Quest first-launch overlay did not cover the screens. All captures show the day theme (no `dark` class).

## Seed result

Finished lessons shown: 6

The seed script adds six finished assignments (all `completed: true`, status `COMPLETED`) to `ploy` of class `DEMO41`:

| Capture assignment | Article id | Article title | Lesson progress row |
| --- | --- | --- | --- |
| `bceb7fb5-5e93-4fa6-8108-1787f351ec80` | `8bb2e698-7040-4d90-a7b9-635d74df6f72` | Pip the Curious Puppy Feels | `21` (base step 3) |
| `99c7a5ab-e46b-4cd4-aecf-7e3fa7b74fd2` | `7efd023b-750a-4322-bcc9-6040472c7d3e` | Pip Sees Food | `71` (base step 10) |
| `af7b096a-44ce-4eef-9605-4cdcef99c4b9` | `37079009-4dc0-44c8-8cb0-6140bc8d8e51` | Pip's Happy Place | none |
| `323ce753-8c63-499d-9396-26281c762902` | `c09dcf58-d915-4a8b-8368-249c6829ca10` | Fun Day at the Beach | none |
| `e35cba32-35e6-43b0-b791-dcbd3f1d6b81` | `19cd7c64-763d-40e3-90e0-65ad1c1b88f7` | A New Ball Game | none |
| `c4385554-9fc3-481e-a025-a3fcf8284a19` | `5960dfec-d5ed-40ef-93e4-c3cd8b09a797` | Lily Goes to School | none |

The Math home shows 6 bridge spans and the Zhongwen home shows 6 painted signs numbered 1 to 6.

## The twelve captures

Captured from code HEAD `0550677c7` (the Task 4.1 commit). The thirteen image files live outside the repository in `~/Desktop/handoff/subject-themes/captures/` and are not committed.

Manifest result number: 9

The highest `result` value of both manifests is 9. The math manifest reaches result 5 and the zhongwen manifest reaches result 9 (`zhongwen/manifest-result-9.tsv` exists and math has result files 1 to 5). The plan text of Task 4.2 that says the highest result is 5 on 2026-12-15 is stale. The compare covers every row of both manifests: 99 rows compared.

| File | Width | Height | Route | `data-place` | Backdrop `currentSrc` basename |
| --- | --- | --- | --- | --- | --- |
| `math-home-375.png` | 375 | 812 | `/en/student/home` | `guild-hall` | `market-square-portrait-day.webp` |
| `math-home-1280.png` | 1280 | 900 | `/en/student/home` | `guild-hall` | `market-square-landscape-day.webp` |
| `math-lesson-375.png` | 375 | 812 | `/en/student/lesson/bceb7fb5-5e93-4fa6-8108-1787f351ec80` | `clearing` | `carpenter-yard-portrait-day.webp` |
| `math-lesson-1280.png` | 1280 | 900 | `/en/student/lesson/bceb7fb5-5e93-4fa6-8108-1787f351ec80` | `clearing` | `carpenter-yard-landscape-day.webp` |
| `math-games-375.png` | 375 | 812 | `/en/student/lesson/99c7a5ab-e46b-4cd4-aecf-7e3fa7b74fd2` | `arena` | `arena-p.webp` |
| `math-games-1280.png` | 1280 | 900 | `/en/student/lesson/99c7a5ab-e46b-4cd4-aecf-7e3fa7b74fd2` | `arena` | `arena-d.webp` |
| `zhongwen-home-375.png` | 375 | 812 | `/en/student/home` | `guild-hall` | `shophouse-lane-portrait-day.webp` |
| `zhongwen-home-1280.png` | 1280 | 900 | `/en/student/home` | `guild-hall` | `shophouse-lane-landscape-day.webp` |
| `zhongwen-lesson-375.png` | 375 | 812 | `/en/student/lesson/bceb7fb5-5e93-4fa6-8108-1787f351ec80` | `clearing` | `shophouse-lane-portrait-day.webp` |
| `zhongwen-lesson-1280.png` | 1280 | 900 | `/en/student/lesson/bceb7fb5-5e93-4fa6-8108-1787f351ec80` | `clearing` | `shophouse-lane-landscape-day.webp` |
| `zhongwen-games-375.png` | 375 | 812 | `/en/student/lesson/99c7a5ab-e46b-4cd4-aecf-7e3fa7b74fd2` | `arena` | `fresh-market-portrait-day.webp` |
| `zhongwen-games-1280.png` | 1280 | 900 | `/en/student/lesson/99c7a5ab-e46b-4cd4-aecf-7e3fa7b74fd2` | `arena` | `fresh-market-landscape-day.webp` |

The lesson route opens base step 3 (First Reading) from the progress row 21 of assignment `bceb7fb5-5e93-4fa6-8108-1787f351ec80`. The games route opens base step 10 (Vocabulary Matching, the lesson vocabulary game) from the progress row 71 of assignment `99c7a5ab-e46b-4cd4-aecf-7e3fa7b74fd2`. The game screen renders its own `Scene` with `data-place="arena"` inside the lesson page. The Zhongwen game shows `fresh-market`. The Math pack has no `arena` mapping, so the Math game shows the shared `arena-p.webp` at 375 px and `arena-d.webp` at 1280 px: that capture is the live proof of the fallback (D-15, FR-1).

Dark class filter, pack on: the Math and Zhongwen home pages at both 375 px and 1280 px had the `dark` class added to the `html` element. The computed `filter` of the night `<img>` inside `.cq-backdrop--pack` is `none` for both subjects at both widths. The day picture `display` is `none` and the night picture `display` is `block`. The night `<img>` keeps its `loading="lazy"` attribute in the markup. This value comes from `.cq-backdrop--pack img, .dark .cq-backdrop--pack img { filter: none }` in `styles/subjects.css`.

Base dark filter, flag off: the home page served with `SUBJECT_SKIN_PACK=off` had the dark class added to the `html` element. It shows one picture and no `cq-backdrop--pack` class; the backdrop is `guild-hall-p.webp` at 375 px and `guild-hall-d.webp` at 1280 px. The computed `filter` of the backdrop `<img>` is `brightness(0.55) saturate(0.85)` at both widths (the base dark filter of `styles/rpg.css` line 62).

## The Zhongwen sentence crop

File: `zhongwen-sentence-tone-375.png` (343 by 520 px crop of `[data-testid="script-column"]`), captured at the 375 px by 812 px viewport on the Zhongwen lesson screen, base step 3, route `/en/student/lesson/bceb7fb5-5e93-4fa6-8108-1787f351ec80`. The crop sits beside the twelve captures; the folder holds 13 files. Captured from code HEAD `0550677c7`.

The sentence is 我喜欢吃米饭 (wo xi huan chi mi fan, "I like to eat rice") from `apps/primary-advantage/lib/rpg/subject-packs/zhongwen-sample.ts`. The fixture header marks the text as unreviewed fixture text; the Chinese-speaker review starts on 2027-02-01 and is not a gate of this card. The capture proves the layout only.

Each tone mark sits on its vowel, checked in the rendered DOM text of `[data-testid="script-stack"]` and by looking at the crop:

- 我 `wǒ`: third tone, caron on the vowel `o` (U+01D2 precomposed ǒ).
- 喜 `xǐ`: third tone, caron on the vowel `i` (U+01D0 precomposed ǐ).
- 欢 `huan`: neutral tone, no tone mark, plain ASCII letters.
- 吃 `chī`: first tone, macron on the vowel `i` (U+012B precomposed ī).
- 米 `mǐ`: third tone, caron on the vowel `i` (U+01D0 precomposed ǐ).
- 饭 `fàn`: fourth tone, grave on the vowel `a` (U+00E0 precomposed à).

The rendered DOM text of the pinyin layer is `wǒ xǐ huan chī mǐ fàn`, with the hanzi `我 喜 欢 吃 米 饭` below it. The sentence and each syllable hold a Thai gloss slot; no Thai character sits in the fixture or here. The disclosed limit of FR-4: the Chinese-speaker review starts on 2027-02-01 and is not a gate of this card. The sentence is unreviewed fixture text; the Chinese-speaker review starts on 2027-02-01.
