# Plan: WWW Reel Posts (light card)

Standing item from the PM hand-off (PR HQ, Daniel, 2026-12-17): each weekday, one short post per daily product reel on the www blog, EN and TH, built per `apps/www-reading-advantage/docs/blog-post-format.md`, with the reel's YouTube embed (a `youtube` block with the 11-character id). The PM sends the source of each post from the PR session.

Rules:
- Publish with no draft flag on the same day.
- Daniel checks Thai text AFTER posting. Do not hold a post for a Thai check.
- Publish step: the push of the post files to master triggers `.github/workflows/cd-www-reading-advantage.yml` (path filter `apps/www-reading-advantage/**`). It runs the www photo e2e, submits Cloud Build, and `ensure-traffic.sh` (direct mode, no hold) sends 100 percent of traffic to the new revision. No person acts after a green run.

Done when: the first reel post is live on the www blog (the URL answers 200 in EN and TH and shows the embed).

## Phase 1

- [~] Task: First reel post: when the PM sends the first source (from 2026-12-18), write the EN and TH files per the format doc with the youtube block, no draft flag, push, wait for the CD run to pass, and check that /en/blog/<slug> and /th/blog/<slug> answer 200. Evidence: the commit sha, the CD run id, the two URLs.
- [ ] Task: Daily routine: repeat for each weekday reel the PM sends (one line of evidence per post: date, slug, sha, CD run). Not a gate of this card; the card stays open while the PM item stands.
