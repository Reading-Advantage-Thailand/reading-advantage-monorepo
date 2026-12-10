# Two-school synthetic test set

This folder holds one synthetic data set for the directory contract. It supports the later steps of track `directory_contract_20261207`.

Every name, id, date and code in the set is invented. No real person, school, email or phone appears in it. The set never reaches a production database.

## Files

| File | Purpose |
|---|---|
| `two-school-set.json` | The data set and its scenarios. |

## What the set contains

| Array | Purpose |
|---|---|
| `schools` | The schools of the set: `sch_fixture_a` and `sch_fixture_b`. Each carries a `version` and a local id per program. |
| `people` | The people of the set. Each carries a directory id, a school id, and a local id per program and school. |
| `memberships` | One row gives one person one role in one school for one program. A row carries a status, a start day, an end day, and a revoke day. |
| `classes` | The classes of the set. Each carries a school id, a program, a local id, and a teacher id. |
| `class_memberships` | The students of each class. A row carries a join day and an end day. |
| `licences` | One licence per school and subject. Each carries a term, a status, a seat capacity, a start day, and an end day. |
| `licence_seats` | One named seat per student per subject per term. Each carries a status and a start day. |
| `sessions` | One full session and one class code session. Each carries an auth strength. |
| `class_activities` | One day row per class. Each carries a student count and a class activity count. |
| `username_claims` | The usernames in use. Each row ties one name to one person in one program. |
| `username_attempts` | New username requests with the outcome of each request. |
| `programs_used` | The program-to-subject map for the programs in this set. The map document of the track stays the authority. |
| `terms` | The terms of the set. |
| `scenarios` | The checks that the later steps run. |

## Rules the set exercises

- A row of school A never appears in a query for school B.
- A local id repeats across schools. The directory id alone separates two people.
- A role comes from the membership of the school that the request names.
- A student opens a program with a named seat under an active licence of that subject.
- A teacher and a school admin use no seat. The school licence is enough.
- One seat per student per subject per term.
- A transfer ends the old membership and releases the old seat on the same day.
- A licence with a past end day grants nothing.
- A revoked role grants nothing. The students of that person keep their access.
- A new username must be free in every program. A name is never merged between two people.
- A Storytime class account counts as one class activity and never as a student.
- A class code session opens its own class only. It never opens a full session page.

## How a test loads the file

The file is plain JSON. A test reads it from disk and parses it.

```ts
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const path = fileURLToPath(
  new URL("./two-school-set.json", import.meta.url),
);

const fixture = JSON.parse(readFileSync(path, "utf8"));
```

A test then finds a record by its id. The helper below reads every record array.

```ts
type Record = {
  id: string;
  school_id: string | null;
  [key: string]: unknown;
};

const ARRAYS = [
  "schools",
  "people",
  "memberships",
  "classes",
  "class_memberships",
  "licences",
  "licence_seats",
  "sessions",
  "class_activities",
  "username_claims",
  "username_attempts",
] as const;

function indexRecords(data: typeof fixture): Map<string, Record> {
  const index = new Map<string, Record>();
  for (const name of ARRAYS) {
    for (const row of (data[name] ?? []) as Record[]) {
      index.set(row.id, row);
    }
  }
  return index;
}

const records = indexRecords(fixture);
const schoolA = records.get("sch_fixture_a");
```

A test then runs one scenario. Each scenario names the records it uses and the outcome it expects.

```ts
import { describe, expect, it } from "vitest";

describe("two-school set", () => {
  it.each(fixture.scenarios)("$id: $sentence", (scenario) => {
    for (const id of scenario.records) {
      expect(records.has(id)).toBe(true);
    }
    const outcome = decide(scenario, records);
    expect(outcome.result).toBe(scenario.expected.result);
    expect(outcome.reason).toBe(scenario.expected.reason);
  });
});
```

The helper `decide` is the code under test. It takes a scenario and the record index. It returns the result and the reason. Each scenario names the records it reads, so the helper stays small.

## Scenarios

| Scenario | What it proves | Expected |
|---|---|---|
| `sc_01_cross_school_row` | A student of school A cannot read a row of school B. | denied |
| `sc_02_same_local_id_two_schools` | Two people with one shared local id never share a directory row. | denied |
| `sc_03_teacher_and_admin` | The teacher of school A is a school admin of school B. | allowed |
| `sc_04_not_admin_in_school_a` | The same person has no admin right in school A. | denied |
| `sc_05_expired_math_licence` | The Math licence of school B ended, so the student is denied. | denied |
| `sc_06_science_seat_full` | A full subject has no free seat. | denied |
| `sc_07_zhongwen_not_bought` | No school buys Zhongwen, so the program stays closed. | denied |
| `sc_08_science_only_in_school_a` | Science is active in school A only. | denied |
| `sc_09_transfer_old_membership_ended` | The transfer ends the old membership on its day. | denied |
| `sc_10_transfer_new_membership` | The transfer starts the new membership and seat on its day. | allowed |
| `sc_11_transfer_old_seat_released` | The transfer releases the old seat on its day. | denied |
| `sc_12_released_seat_grants_nothing` | A released seat grants no access. | denied |
| `sc_13_revoked_teacher` | The revoked teacher is denied. | denied |
| `sc_14_revoked_role_keeps_students` | The students of the revoked teacher keep their access. | allowed |
| `sc_15_username_collision_other_program` | A name in use in another program is refused. | denied |
| `sc_16_username_case_collision` | A name that differs only in letter case is refused. | denied |
| `sc_17_username_free` | A free name is accepted. | allowed |
| `sc_18_storytime_class_account` | A class account counts as one class activity and never as a student. | allowed |
| `sc_19_class_activity_counts_students` | A normal class activity counts its students. | allowed |
| `sc_20_code_only_session_class` | A class code opens its own class. | allowed |
| `sc_21_code_only_session_not_full` | A class code never opens a full session page. | denied |
| `sc_22_teacher_needs_no_seat` | A teacher opens a program on the school licence alone. | allowed |
| `sc_23_class_local_id_collision` | A local class id repeats across schools. | denied |
| `sc_24_teacher_scope` | A teacher of school A sees only the classes of school A. | denied |
| `sc_25_class_code_scope` | A class code of school A opens no class of school B. | denied |
| `sc_26_seat_scope` | A seat of school A serves no student of school B. | denied |

## Naming rules

- A school name reads `Fixture School A` or `Fixture School B`.
- A person name reads `Fixture <Role> <Word>`. The word never names a real person.
- A username reads `fixture.<word>.<word>`. The same name appears in several programs of one person.
- A class code reads `FIXTURE-CODE-<local id>`.
- A directory id reads `dir_person_<school>_<number>`. A local id reads a short number.

## Notes for the later steps

- The set gives no real person, school, email or phone. It is safe to commit.
- A test may load the file from any working directory. The helper uses the file URL of the module.
- The set uses no password hash and no token. A test may add its own values in memory.
- The dates are Bangkok days. A time field carries the `+07:00` offset.
