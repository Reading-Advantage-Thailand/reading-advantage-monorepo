# Sales curriculum approval evidence

> Status: approved for production publication
>
> Curriculum graph: `547e70e1ae98ae6324b1cfb80a2be388aaeb1f2b715194bed0d05e07d79c8aa2`
>
> Source corpus: `advantage-pr@609f962e6577e6a4c468dafb758d0cce81526b53`

The reviewer must inspect the immutable graph represented by
`apps/sales-advantage/scripts/static-seed.ts` and its source-bound manifest at
`apps/sales-advantage/curriculum/release-candidate.json`.

## Required review

- [x] Pedagogy: progression is learn → practice → evaluate → reflect, with
      prerequisites increasing from discovery through the school sale.
- [x] Source traceability: every selected source file matches both the working
      bytes and committed bytes at the pinned `advantage-pr` commit; every rubric
      criterion uses a registered named source or a verified corpus path + section.
- [x] Honest claims: the Aka (2019) phrasing and prohibited-claim guidance match
      `06-research-and-evidence/outcome-claims-policy.md`; negative examples are
      clearly taught as statements reps must not use.
- [x] Roleplay quality: every launch scenario is realistic, has a useful rubric,
      and is grounded by non-empty canonical lesson excerpts.

## Approval record

- Reviewer: owner (PM)
- Reviewed at (UTC): 2026-12-08T13:35:00Z
- Decision: Approved for production publication
- Notes: Approved on one check: the 7 modules and 44 lessons come from the
  advantage-pr sales training source set at or after the T8.13 commit
  (a6baff65e53c), with no other source. The approval is bound to the graph and
  source fingerprints above.

Only the human reviewer may replace the pending values and check the boxes.
After review, the same reviewer must update `curriculum-approval.json` with the
exact graph, source manifest, UTC time, checks, and notes. Its SHA-256 is then
recorded in `curriculum/release-candidate.json`; the reviewer must independently
store that same hash in Secret Manager as `SALES_CURRICULUM_APPROVAL_SHA256`.
The seed gate requires the external trust anchor and verifies both files.
