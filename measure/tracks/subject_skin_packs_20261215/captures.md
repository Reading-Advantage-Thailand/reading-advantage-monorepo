# Captures: subject skin packs

Track: `subject_skin_packs_20261215`. Tasks 4.1, 4.2 and 4.3. Spec: FR-8, AC-11, AC-12, AC-19.

## Capture environment

- Demo school: Ban Rim Nam (Demo), the `SCHOOL_NAME` constant of `scripts/seed-demo.ts` in the local database. The name is written here in Latin script because the Thai-slot scan forbids Thai characters in the track markdown. School row id `6ab3b5c1-52ca-4e1c-97bd-6a018f04958c`.
- Demo class: class code `DEMO41`, classroom id `b3fdb9c4-08e2-4151-b1ea-8d061378c447`.
- Account: student `ploy` (Ploy), student row id `80cafd28-41b4-442a-acf7-947ff72b82f0`. The password is the `DEMO_PASSWORD` constant of `scripts/seed-demo.ts`. The capture run signs in on the student tab of `/<locale>/auth/signin`. The Staff Preview mode shows no finished lesson, so no capture uses it.
- Lesson article id (lesson screen, base step 3): `8bb2e698-7040-4d90-a7b9-635d74df6f72`, the article of the capture assignment `bceb7fb5-5e93-4fa6-8108-1787f351ec80` (`Pip the Curious Puppy Feels`).
- Game article id (vocabulary game, base step 10): `7efd023b-750a-4322-bcc9-6040472c7d3e`, the article of the capture assignment `99c7a5ab-e46b-4cd4-aecf-7e3fa7b74fd2` (`Pip Sees Food`).
- Viewport sizes: 375 px wide by 812 px high, and 1280 px wide by 900 px high (the two sizes of `docs/primary-rpg-skin.md` section 6).
- Data steps: `pnpm --dir apps/primary-advantage seed:demo` resets and seeds the demo school; then `DATABASE_URL=postgresql://postgres:postgres@localhost:55432/primary_advantage pnpm --dir apps/primary-advantage exec tsx scripts/seed-subject-pack-captures.ts` adds the capture rows. The local database of this run listened on port 55432 inside the local Postgres container; the script defaults to `DATABASE_URL` from the app `.env`.
- Capture seed guard commands: `NODE_ENV=production pnpm --dir apps/primary-advantage exec tsx scripts/seed-subject-pack-captures.ts` exits 1 with `the capture seed refuses NODE_ENV=production`; `DATABASE_URL=postgresql://postgres:postgres@db.example.com:5432/primary_advantage pnpm --dir apps/primary-advantage exec tsx scripts/seed-subject-pack-captures.ts` exits 1 with `the capture seed refuses the database host "db.example.com"; only a local host is allowed`. Both refusals run before the script imports the database client.
- Real-art compare before the capture run: `pnpm --dir apps/primary-advantage exec tsx scripts/build-subject-packs.ts --check-sha256 --from ~/Desktop/handoff/subject-themes/art` exits 0 and prints `rows compared: 99`.
- Preview server command: `bash /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'DATABASE_URL=postgresql://postgres:postgres@localhost:55432/primary_advantage DIRECT_DATABASE_URL=postgresql://postgres:postgres@localhost:55432/primary_advantage SUBJECT_SKIN_PACK=math pnpm --dir apps/primary-advantage build'` then `... -c '... SUBJECT_SKIN_PACK=math pnpm --dir apps/primary-advantage start -- -p <port>'`. One server per subject, on a free port that is not 3000. The same build and start commands run with `SUBJECT_SKIN_PACK=zhongwen`.
- Browser tool: the OpenChamber browser panel and the `agent-browser` skill.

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

## The twelve captures

Pending Task 4.2.

## The Zhongwen sentence crop

Pending Task 4.3.
