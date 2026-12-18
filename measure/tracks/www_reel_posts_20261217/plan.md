# Plan: WWW Reel Posts (light card)

Standing item from the PM hand-off (PR HQ, Daniel, 2026-12-17): each weekday, one short post per daily product reel on the www blog, EN and TH, built per `apps/www-reading-advantage/docs/blog-post-format.md`, with the reel's YouTube embed (a `youtube` block with the 11-character id). The PM sends the source of each post from the PR session.

Rules:
- Publish with no draft flag on the same day.
- Daniel checks Thai text AFTER posting. Do not hold a post for a Thai check.
- Publish step: the push of the post files to master triggers `.github/workflows/cd-www-reading-advantage.yml` (path filter `apps/www-reading-advantage/**`). It runs the www photo e2e, submits Cloud Build, and `ensure-traffic.sh` (direct mode, no hold) sends 100 percent of traffic to the new revision. No person acts after a green run.

Done when: the first reel post is live on the www blog (the URL answers 200 in EN and TH and shows the embed).

## Phase 1

- [x] Task: First reel post: when the PM sends the first source (from 2026-12-18), write the EN and TH files per the format doc with the youtube block, no draft flag, push, wait for the CD run to pass, and check that /en/blog/<slug> and /th/blog/<slug> answer 200. Evidence: the commit sha, the CD run id, the two URLs.
  - Evidence (2026-12-19): commit 0b248d81b (posts copied byte for byte from /home/daniebo/Desktop/handoff/reel-blog/2026-12-18-tutor-advantage, MANIFEST sha256 OK; coder duel d-12276, side a shipped); CD run 50405433105 success; https://www.reading-advantage.com/en/blog/tutor-advantage-reel-2026-12-18 200 and https://www.reading-advantage.com/th/blog/tutor-advantage-reel-2026-12-18 200, both embed youtube-nocookie.com/embed/1v1TSucaKsA. Thai unchanged from the handoff; Daniel checks it after posting.
  - deferred:advantage-pr (owner: PR HQ in advantage-pr; PM 2026-12-18): the EN and TH drafts exist (advantage-pr scripts/daily-reel/work/2026-12-18-tutor-advantage/blog/post.md and post.th.md, read-only input, not published). Still missing: the final handoff and the verified YouTube id. No Facebook link and no placeholder id may replace them. The release worktree /home/daniebo/Desktop/www-reel-release-wt (78172cca3) is verified and waits for the handoff.
  - Evidence (format check, 2026-12-18, nothing published): live /en and /th/blog/the-line-that-settled-the-class answer 200 and render youtube-nocookie.com/embed/8laRMIZZOeY from its youtube block; renderer apps/www-reading-advantage/src/lib/blog-blocks.ts (11-character id rule); vitest blog-blocks.test.ts and blog-draft.test.ts: 2 files, 24 tests passed.
- [x] Task: Independent preflight of the release worktree /home/daniebo/Desktop/www-reel-release-wt (branch www-reel-release, PM decision 2026-12-18 15:37): check the isolated diff against origin/master from Git and run the www preflight again (install, blog tests, build, photo e2e). Nothing is published.
  - Evidence (2026-12-18, commit 78172cca3, nothing published): diff origin/master a0f556b4a..78172cca3 holds only 999f125cd and 78172cca3 (range-diff equal to 1a8221f70 and 2b5ac7a20), 3 reel-card paths, no sprite path. Orchestrator: pnpm install exit 0; blog-blocks and blog-draft tests 24 passed. Coder duel d-11989 side a (run 11989, openai/gpt-6.3-astra#low, worktree at 78172cca3): forced build TURBO_FORCE=true exit 0, Tasks 3 successful, Cached 0; next start -p 3123 + e2e/photos.spec.ts 48 passed, 0 failed; /en and /th/blog/the-line-that-settled-the-class 200 and 200; server stopped, port free. Logs /tmp/opencode/d-11989-a/{0..4}.log. Side b (run 11990) void on a free-usage limit.
  - Note: run 11981 (session ses_d77b1c745ffetzuykZGoeiMK4n) had a model switch at 15:40:39; its results are not used as evidence (PM 2026-12-18).
- [ ] Task: Daily routine: repeat for each weekday reel the PM sends (one line of evidence per post: date, slug, sha, CD run). Not a gate of this card; the card stays open while the PM item stands.
  - 2026-12-18 tutor-advantage-reel-2026-12-18, sha 0b248d81b, CD run 50405433105.
