# Plan — www UI/UX review by GPT Astra (light card)

Source: PM order 2026-12-12, from Daniel: "Add a monorepo www review of UI/UX with Astra."

Why: Daniel asked for a UI/UX review of the www site by Astra. Outcome: www-ux-review. The PM keeps the portfolio entry in the advantage-pr repository. Do not write in that repository.

Rules: Light card. No spec, no review, no gates. Report only: no code change and no copy rewrite in task 1.1. Thai text changes and new public claims go to Daniel as Tasks through the PM. The review never submits a form, never signs in, and never sends a real contact or demo request on the live site.

## Phase 1

- [x] 1.1 Astra reviews the www site (apps/www-reading-advantage). A review session runs on `openai/gpt-6.2-astra#high`. Daniel named Astra; no ra-quota pick. Scope: every public page of the live site at 390 px and 1440 px width, in English and Thai, checked against `apps/www-reading-advantage/DESIGN.md`. Look at layout, navigation, readability, the path to contact or a demo, phone use, accessibility (contrast, focus, alt text, tap size) and speed. Each finding gives the page, the width, a screenshot path, the impact (high, medium, low), the fix and the source file. No code change and no copy rewrite. Result: `measure/tracks/www_ux_review_20261212/findings.md`, commit `606ceda49`. The report records 18 findings and the phone timeout on `/en/features`.
- [x] 1.2 Send the PM the findings path, the counts by impact and the top 5 findings. Then open one code card for each group of high-impact fixes, in order of impact, under the normal Measure gates. Thai text changes and new public claims go to Daniel as Tasks through the PM. The orchestrator decides everything else. 0c41333
