# Sales curriculum approval evidence

> Status: approved for production publication
>
> Curriculum graph: `9677e71cf762eab8318c24f3dc7a491cc60c12b6968c975138686e81a45383d0`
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
- Reviewed at (UTC): 2026-12-27T15:35:05Z
- Decision: Approved for production publication
- Notes: PM, 2026-12-27, Daniel approved the four lines. This approval covers
  only the Thai text at lines 1339, 1345, 1542, and 1599 of static-seed.ts.
  The English approval of 2026-12-26 still applies. The four checks come from
  the 2026-12-08 approval and did not run again. The source set did not change
  and does not carry these changes. The approval is bound to the graph and
  source fingerprints above.

Only the human reviewer may replace the pending values and check the boxes.
After review, the same reviewer must update `curriculum-approval.json` with the
exact graph, source manifest, UTC time, checks, and notes. Its SHA-256 is then
recorded in `curriculum/release-candidate.json`; the reviewer must independently
store that same hash in Secret Manager as `SALES_CURRICULUM_APPROVAL_SHA256`.
The seed gate requires the external trust anchor and verifies both files.
