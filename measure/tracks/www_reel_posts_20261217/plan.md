# Plan: WWW Reel Posts (light card)

Standing item from the PM hand-off (PR HQ, Daniel, 2026-12-17): each weekday, one short post per daily product reel on the www blog, EN and TH, built per `apps/www-reading-advantage/docs/blog-post-format.md`, with the reel's YouTube embed (a `youtube` block with the 11-character id). The PM sends the source of each post from the PR session.

Rules:
- Publish with no draft flag on the same day.
- Daniel checks Thai text AFTER posting. Do not hold a post for a Thai check.
- Publish step: the push of the post files to master triggers `.github/workflows/cd-www-reading-advantage.yml` (path filter `apps/www-reading-advantage/**`). It runs the www photo e2e, submits Cloud Build, and `ensure-traffic.sh` (direct mode, no hold) sends 100 percent of traffic to the new revision. No person acts after a green run.

Done when: the first reel post is live on the www blog (the URL answers 200 in EN and TH and shows the embed).

## Phase 1

- [b] Task: First reel post: when the PM sends the first source (from 2026-12-18), write the EN and TH files per the format doc with the youtube block, no draft flag, push, wait for the CD run to pass, and check that /en/blog/<slug> and /th/blog/<slug> answer 200. Evidence: the commit sha, the CD run id, the two URLs.
  - deferred:pm (PM 2026-12-18 15:35 ICT): the YouTube id and the EN/TH post text are missing from the PR source folder. PR owns that step. No Facebook link and no placeholder id may replace them.
  - Evidence (format check, 2026-12-18, nothing published): live /en and /th/blog/the-line-that-settled-the-class answer 200 and render youtube-nocookie.com/embed/8laRMIZZOeY from its youtube block; renderer apps/www-reading-advantage/src/lib/blog-blocks.ts (11-character id rule); vitest blog-blocks.test.ts and blog-draft.test.ts: 2 files, 24 tests passed.
- [~] Task: Independent preflight of the release worktree /home/daniebo/Desktop/www-reel-release-wt (branch www-reel-release, PM decision 2026-12-18 15:37): check the isolated diff against origin/master from Git and run the www preflight again (install, blog tests, build, photo e2e). Nothing is published.
- [ ] Task: Daily routine: repeat for each weekday reel the PM sends (one line of evidence per post: date, slug, sha, CD run). Not a gate of this card; the card stays open while the PM item stands.
