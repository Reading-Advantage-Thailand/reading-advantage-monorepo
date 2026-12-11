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
| CK-37 | An EQUAL file with `day` equal to `run_date` | The day is before `run_date` (A-P3-1, F4). | 301, 200 | 1 |
| CK-38 | An EQUAL file with `day` after `run_date` | The day is before `run_date` (A-P3-1, F4). | 301, 200 | 1 |
| CK-39 | An EQUAL file with `day` 91 days before `run_date` | The day is at most 90 days before `run_date` (A-P3-1, F4). | 301 | 1 |
| CK-40 | A MISMATCH file on a Sunday | A completed verdict needs a weekday (A-P3-1, F4). | 301, 200 | 1 |
| CK-41 | An EQUAL file 1 day before `run_date` | The day 1 day before is in the window. | 301 | 0 |
| CK-42 | An EQUAL file exactly 90 days before `run_date` | The day 90 days before is in the window. | 301 | 0 |
| CK-43 | An ERROR `no_day` file with `day` equal to `run_date` | The date window applies to a completed verdict only. | 301, 314 | 0 |
| CK-44 | An EQUAL school with events 0 | A school has one event or more (A-P3-2, F3). | 201, 301 | 1 |
| CK-45 | An EQUAL school with all five counts zero | A school has one event or more (A-P3-2, F3). | 201, 301 | 1 |
| CK-46 | A MISMATCH file with no school | A completed verdict needs one school (A-P3-2). | 301 | 1 |
| CK-47 | An ERROR `error` file with no school | The school rule leaves an ERROR record valid. | 301, 318 | 0 |
| CK-48 | Events 9007199254740993 and 9007199254740992 with diff 0 | A count is an exact integer, and an unequal pair fails (F1). | 308, 320 | 1 |
| CK-49 | Events `355.000000000000001` and 355 | A count token is a decimal integer (F1). | 308, 320 | 1 |
| CK-50 | Lessons `1e-400` and 0 | A count token is a decimal integer (F1). | 308, 320 | 1 |
| CK-51 | Events `3.55e2` and 355 | A count token is a decimal integer (F1). | 308, 320 | 1 |
| CK-52 | Events 9007199254740991 on both sides | The largest safe integer is a valid count. | 308 | 0 |
| CK-53 | EQUAL with events -1 on both sides | A source count is 0 or more (F2). | 57, 305 | 1 |
| CK-54 | EQUAL with lessons -1 on both sides | A source count is 0 or more (F2). | 57, 305 | 1 |
| CK-55 | EQUAL with items -1 on both sides | A source count is 0 or more (F2). | 57, 305 | 1 |
| CK-56 | EQUAL with XP -1 on both sides | A source count is 0 or more (F2). | 57, 305 | 1 |
| CK-57 | EQUAL with active -1 on both sides | A source count is 0 or more (F2). | 57, 305 | 1 |
| CK-58 | A MISMATCH with collector 3, primary 5 and diff -2 | A difference is signed collector minus primary. | 315, 320 | 0 |
| CK-59 | An extra key that holds a URL, a UUID and a marker | A rejected file never echoes its text (review B F1). | 303, 307 | 1 |
| CK-60 | A string in `events.collector` with a URL, a UUID and a marker | A rejected file never echoes its text (review B F1). | 303, 307 | 1 |
| CK-61 | A title line that holds a URL or a UUID | No UUID or URL anywhere; a rejected file never echoes its text (review B F2). | 303, 307, 320 | 1 |
| CK-62 | An ERROR `no_day` file with `step` 8 | `no_day` means the failed day probe in step 1 (A-P3-5). | 301, 307, 314 | 1 |
| CK-63 | An ERROR `no_day` file with `step` 1 | `no_day` means the failed day probe in step 1. | 301, 314 | 0 |
| CK-64 | An EQUAL file with events 356 and 355 and diff 1 | EQUAL needs every diff 0 (A-P3-3, gap). | 314, 320 | 1 |
| CK-65 | A MISMATCH with `identity_ok` false and every diff 0 | A MISMATCH has one number that differs (A-P3-4, gap). | 314, 322 | 0 |
| CK-66 | A MISMATCH with `rejected` 1 and `rejected_reference` 0 | A MISMATCH has one number that differs (A-P3-4, gap). | 306, 314, 322 | 0 |
| CK-67 | A MISMATCH with week active 25 and 24 | A MISMATCH has one number that differs (A-P3-4, gap). | 305, 314, 322 | 0 |
| CK-68 | A MISMATCH with events 0 on both sides and `identity_ok` false | The compared school set holds schools with an event, for every completed verdict (A-P3-2 residual). | 201, 301 | 1 |
| CK-69 | A MISMATCH with events collector 0, primary 5 and diff -5 | A school with events on one side only stays in the compared set (A-P3-2 control). | 201, 301 | 0 |
| CK-70 | A MISMATCH with events collector -1, primary 355 and diff -356 | A source count is 0 or more, for every completed verdict (F2 residual). | 57, 305 | 1 |
| CK-71 | A MISMATCH with lessons collector -1, primary 0 and diff -1 | A source count is 0 or more, for every completed verdict (F2 residual). | 57, 305 | 1 |
| CK-72 | A MISMATCH with items collector -1, primary 0 and diff -1 | A source count is 0 or more, for every completed verdict (F2 residual). | 57, 305 | 1 |
| CK-73 | A MISMATCH with active collector -1, primary 0 and diff -1 | A source count is 0 or more, for every completed verdict (F2 residual). | 57, 305 | 1 |
| CK-74 | A MISMATCH with events collector 355, primary -1 and diff 356 | A Primary source count is 0 or more, for every completed verdict (F2 residual). | 57, 305 | 1 |
| CK-75 | A MISMATCH with nonnegative counts and a lessons diff of 2 | A valid MISMATCH with nonnegative counts stays valid (F2 control). | 57, 305 | 0 |

## Red run at the first role base (task 3.2)

The command exits 1. 32 tests pass. 4 tests fail because the checker accepts the file
and exits 0:

- CK-3: the checker accepts an EQUAL file with `schools: []` (finding F1).
- CK-22: the checker accepts a MISMATCH file with every `diff` 0.
- CK-24: the checker accepts labels S2, S1 and does not check the label order.
- CK-28: the checker accepts an EQUAL file with `day` on a Sunday.

## Red run at the round 2 role base (task 3.4)

The command exits 1. 67 tests run: 48 pass and 19 fail.
The 36 tests of task 3.2 stay passing and unchanged.
The checker does not reject each failing file for the right reason.
CK-37 to CK-58, CK-61 and CK-62 exit 0. CK-59 exits 1 but echoes the key text.

- CK-37, CK-38, CK-39: the checker does not compare `day` with `run_date`.
  A same-day file, a later day and a day 91 days before all exit 0.
- CK-40: the checker does not check a weekday on a MISMATCH.
- CK-44, CK-45: the checker accepts a school with events 0.
- CK-46: the checker accepts a MISMATCH with no school.
- CK-48, CK-49, CK-50, CK-51: the checker parses the number tokens to a
  JavaScript number first, so unequal counts past 2^53, a rounding fraction,
  `1e-400` and `3.55e2` all pass.
- CK-53 to CK-57: the checker accepts a negative source count.
- CK-59: the checker exits 1 but the schema message echoes the extra key text,
  so stderr holds the URL.
- CK-61: the checker accepts a title line that holds a URL and a UUID.
- CK-62: the checker accepts an ERROR `no_day` file with `step` 8.

The 12 new tests that pass at this base:

- Pass controls of the new rules: CK-41, CK-42, CK-43, CK-47, CK-52, CK-58, CK-63.
- Gap-closing tests: CK-60 (the fixed diagnostic for a string value already holds),
  and CK-64 to CK-67 (the EQUAL diff rule and the three MISMATCH conditions already
  work, but no test covered them; A-P3-3 and A-P3-4).
  Each gap test fails when its covered code is broken:
  - CK-64: remove the EQUAL diff guard, and the file exits 0.
  - CK-65, CK-66, CK-67: remove the identity, rejected and week comparisons from
    the MISMATCH rule, and each file exits 1.
  - CK-60: echo the raw file text on a schema failure, and stderr holds the marker.

## Red run at the round 3 role base (task 3.6)

The command exits 1. 75 tests run: 69 pass and 6 fail.
The 67 tests of the earlier rounds stay passing and unchanged.
The checker applies the school-event rule and the nonnegative-source rule to an EQUAL
file only, so six MISMATCH files exit 0:

- CK-68: a MISMATCH school with events 0 on both sides and `identity_ok` false exits 0.
- CK-70: a MISMATCH with events collector -1 and primary 355 exits 0.
- CK-71: a MISMATCH with lessons collector -1 and primary 0 exits 0.
- CK-72: a MISMATCH with items collector -1 and primary 0 exits 0.
- CK-73: a MISMATCH with active collector -1 and primary 0 exits 0.
- CK-74: a MISMATCH with events collector 355 and primary -1 exits 0.

The 2 new tests that pass at this base are the controls CK-69 and CK-75.
Each control fails when the new rules are too broad:

- CK-69: reject a school with a zero collector count as well as a zero on both sides,
  and the file exits 1.
- CK-75: reject a school with any nonzero count, and the file exits 1.

## Unspecified cases

The spec is silent on these cases. This round writes no test for them.

- An ERROR file with a non-empty school list. The spec does not forbid the schools.
- Duplicate JSON keys. The spec defines the allowed fields but not the handling of
  a duplicate key.
- A title line that is a bare `#`. The spec says "one title line", not its content.
  CK-61 rejects a URL or a UUID in the title only.
- A weekday `run_date`. Only the comparison `day` is a weekday.
- Free text in the title other than a URL or a UUID.
- The XP source count on a MISMATCH. The negative XP sum stays deferred in tech debt.
  This round writes no negative XP test.

## Evidence limits

Section 9 step 1 states the day probe: a closed Bangkok weekday before today in
Bangkok, within the last 90 days, with at least 1 school and at least 20 events.
The evidence file holds the school totals and no day-probe total, so the checker
cannot prove the 20-event minimum. The checker can enforce the date window and the
school set only. CK-37 to CK-47 cover those two rules.

The 90-day window is 1 to 90 calendar days before `run_date`. The comparison `day`
shows `run_date` from the same file. The rule is a run rule of step 1, and the
checker compares the two fields.

## Notes on interpretation

- Counts: line 317 gives `Integers` for the count fields. The checker's `count` type
  also gives `0 or more`. CK-15 follows the checker's count type.
- Source counts: the compared `collector` and `primary` values are metrics of
  section 4, which are nonnegative. The `diff` stays signed. CK-53 to CK-58 follow
  this split.
- Exact integers: section 9 step 8 says `integer`. CK-48 to CK-52 read the raw JSON
  token, because `JSON.parse` loses an integer past 2^53 and a rounding fraction.
  The safe range is `Number.MAX_SAFE_INTEGER`.
- `rejected` equality: line 314 says EQUAL means "every compared number equals".
  Step 6 compares `rejected` with a Primary count, so CK-18 treats the two as compared.
- Week active equality: step 5 compares the two week active numbers, so CK-19 treats
  them as compared numbers under line 314.
- Privacy: section 9 step 3 says "Print no URL. Write no URL to a file." Step 7 says
  the script "never prints or writes an error message, a stack, an input value or
  SQL text". Step 8 says "A UUID, a URL or a name cannot pass, because no field
  accepts free text." CK-59 to CK-61 apply these rules to stdout and stderr.
- `no_day`: section 9 step 1 gives the verdict ERROR with the stop reason `no_day`
  only when no day qualifies. So `no_day` pairs with step 1. CK-62 and CK-63 cover it.
