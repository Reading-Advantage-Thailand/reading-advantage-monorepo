# Red tests — the evidence checker (task 3.1, phase acceptance finding F1)

Tests for `check-evidence.ts` against section 9 step 8 and the checker rules of `spec.md`.
Each test writes one temporary evidence file and runs the checker through `tsx`.
Each test asserts the exit status and the first output line.

File: `evidence/check-evidence.test.ts`.

Command: `./node_modules/.bin/tsx --test measure/tracks/metric_definitions_20261211/evidence/check-evidence.test.ts`

## Test table

| Id | Case | Rule | Spec | Expected exit |
|---|---|---|---|---|
| CK-1 | The real `equality-2026-09-14.md` file | A well formed EQUAL file passes. | 308, 375 | 0 |
| CK-2 | The real `equality-2026-12-11.md` file | A well formed ERROR `no_day` file passes. | 308, 375 | 0 |
| CK-3 | An EQUAL file with `schools: []` | An EQUAL file needs at least 1 school (F1). | 301, 201 | 1 |
| CK-4 | An EQUAL file without `schools` | `schools` is a required field. | 315 | 1 |
| CK-5 | An extra top level key | The schema is strict and has no extra key. | 308, 320 | 1 |
| CK-6 | An extra key in a school block | The schema is strict per school. | 315, 320 | 1 |
| CK-7 | A wrong `diff` | `diff` is recomputed as `collector` minus `primary`. | 315, 320 | 1 |
| CK-8 | A zero `diff` with different source counts | The wrong counts fail the recompute. | 320, 375 | 1 |
| CK-9 | An unknown `error_class` | The four values only. | 318, 375 | 1 |
| CK-10 | An unknown `error_code` | The four values only. | 318, 375 | 1 |
| CK-11 | `step` 0 | `step` is 1 to 8. | 318 | 1 |
| CK-12 | `step` 9 | `step` is 1 to 8. | 318 | 1 |
| CK-13 | `step` 1.5 | `step` is an integer. | 318 | 1 |
| CK-14 | `elapsed_ms` 1.5 | Each count is an integer. | 317, 320 | 1 |
| CK-15 | `elapsed_ms` -1 | A count is 0 or more (see the note on counts). | 317 | 1 |
| CK-16 | An EQUAL file with `identity_ok` false | An EQUAL file needs `identity_ok` true. | 320 | 1 |
| CK-17 | An EQUAL file with `negative_xp_rows` 1 | An EQUAL file needs `negative_xp_rows` 0. | 320 | 1 |
| CK-18 | An EQUAL file with `rejected` 1 and `rejected_reference` 0 | EQUAL means every compared number equals. | 314, 306 | 1 |
| CK-19 | An EQUAL file with different week active numbers | EQUAL means every compared number equals. | 314, 305 | 1 |
| CK-20 | An ERROR file without `error` | An ERROR file needs `step`, `error_class` and `error_code`. | 307, 318 | 1 |
| CK-21 | An EQUAL file with an `error` block | `error` is only with ERROR. | 318 | 1 |
| CK-22 | A MISMATCH file with all diffs 0 | A MISMATCH needs a number that differs. | 314, 322 | 1 |
| CK-23 | A MISMATCH file with one nonzero diff | A completed comparison that differs passes. | 314, 322 | 0 |
| CK-24 | Labels S1, S2 and labels S2, S1 | The labels are S1, S2 ... in order. | 308 | 0, then 1 |
| CK-25 | Two schools with label S1 | A label appears once. | 308, 315 | 1 |
| CK-26 | A UUID in `collector_commit` and a URL in `label` | No field accepts free text. | 320 | 1 |
| CK-27 | `day` 2026-02-30 | `day` is a real calendar date. | 312, 320 | 1 |
| CK-28 | `day` 2026-09-13 (Sunday) on an EQUAL file | The day is a closed Bangkok weekday. | 301 | 1 |
| CK-29 | A plain fence and no `json` fence | The file holds one `json` block. | 308 | 1 |
| CK-30 | Two `json` blocks | The file holds one `json` block. | 308 | 1 |
| CK-31 | A `json` block that is not valid JSON | The block is valid JSON. | 308, 320 | 1 |
| CK-32 | A file with no title line | The file holds one title line. | 308 | 1 |
| CK-33 | A file with no fence | The file holds one `json` block. | 308 | 1 |
| CK-34 | Extra text outside the block | Only the title line sits outside the block. | 308 | 1 |
| CK-35 | An EQUAL file with `stop_reason` mismatch | EQUAL pairs with `none`. | 314 | 1 |
| CK-36 | `collector_commit` with 39 hexadecimal characters | 40 hexadecimal characters. | 313 | 1 |

## Red run at the role base

The command exits 1. 32 tests pass. 4 tests fail because the checker accepts the file
and exits 0:

- CK-3: the checker accepts an EQUAL file with `schools: []` (finding F1).
- CK-22: the checker accepts a MISMATCH file with every `diff` 0.
- CK-24: the checker accepts labels S2, S1 and does not check the label order.
- CK-28: the checker accepts an EQUAL file with `day` on a Sunday.

## Unspecified cases

The spec is silent on these cases. This round writes no test for them.

- A MISMATCH file with an empty school list. The spec does not say whether it may be empty.
- An ERROR file with a non-empty school list. The spec does not forbid the schools.
- The order of `day` and `run_date`. Step 1 states the run rule, not a checker rule.
- The 20-event minimum of step 1. The checker rule text does not name the event total.
- A title line that is a bare `#`. The spec says "one title line", not its content.
- `run_date` on a weekday. Only the comparison `day` is a weekday.

## Notes on interpretation

- Counts: line 317 gives `Integers` for the count fields. The checker's `count` type
  also gives `0 or more`. CK-15 follows the checker's count type.
- `rejected` equality: line 314 says EQUAL means "every compared number equals".
  Step 6 compares `rejected` with a Primary count, so CK-18 treats the two as compared.
- Week active equality: step 5 compares the two week active numbers, so CK-19 treats
  them as compared numbers under line 314.
