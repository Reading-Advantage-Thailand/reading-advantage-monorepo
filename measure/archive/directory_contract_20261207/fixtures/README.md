# Two-school synthetic test set

This folder holds one synthetic data set for the directory contract. It supports task 1.6 of track `directory_contract_20261207`.

Every name, id, label and date here is invented. No real person, school, email or phone appears in it. The set never reaches a production database.

## Files

| File | What it proves |
|---|---|
| `two-school-set.json` | The record rows, the scenarios and the rule ids of each scenario. |
| `expected.json` | One expected outcome per scenario: the result, the reason code, the labels and the rule ids. |
| `README.md` | The file guide and the loading pattern. |

`expected.json` repeats the labels and rule ids of its scenario. A test checks that the two agree. A test also checks that each rule id appears in `spec.md`.

## Record arrays

Each record array parses with the contract named below. A test removes the `label` field before the parse, because a label is a fixture field and not a table column (CON-3).

| Array | Contract | What it holds |
|---|---|---|
| `schools` | `directorySchoolRowSchema` | Two schools, each with a fixed UUID id. |
| `people` | `directoryPersonRowSchema` | Students, teachers and admins. A school admin is a membership role, not a person kind. |
| `memberships` | `directoryMembershipRowSchema` | Upper-case roles, date bounds and revoke times. |
| `classes` | `directoryClassRowSchema` | Classes with a non-null owner (CLS-1). |
| `class_members` | `directoryClassMemberRowSchema` | Class links with the lower-case roles `student` and `teacher`. |
| `licences` | `directoryLicenceRowSchema` | `term_key`, `seat_count`, date bounds and status. |
| `licence_seats` | `directoryLicenceSeatRowSchema` | `assigned_at` and `released_at`. No status and no dates of its own. |
| `sessions` | `directorySessionSummarySchema` | `origin_program`, `class_id`, `class_login_session_id` and strength. |
| `class_login_sessions` | `directoryClassLoginSessionSummarySchema` | The class logins named by the code-only sessions. |
| `class_activities` | `directoryClassDayFactRowSchema` | One Storytime class activity and one Science class activity (DSH-7). |
| `student_day_facts` | `directoryStudentDayFactRowSchema` | Student day counts for the zero-versus-absent check (DSH-12). |
| `feed_status` | `directoryFeedStatusRowSchema` | A missing feed and a feed that ran (DSH-3). |
| `feed_days` | `directoryReportFeedDayRowSchema` | A covered day with zero written rows (DSH-12). |
| `school_term_totals` | `directorySchoolTermTotalsRowSchema` | School totals for the small-group check (DSH-5). |
| `program_id_map` | `directoryProgramIdMapRowSchema` | Local ids and directory ids of the kinds `person`, `school` and `class`. Two persons keep the local id `1001` in two programs (MOD-5). |
| `username_claims` | `directoryUsernameClaimRowSchema` | Canonical usernames across programs. A claim names one owner, equal to its `kind` (USR-1, CON-5). |
| `audit_events` | `directoryAuditEventRowSchema` | The audit row of a refused account request (USR-2). |
| `programs_used`, `terms`, `username_attempts` | none | Reference rows and input rows for the scenarios. |
| `scenario_only_rows` | none | The labels of the rows that only the conflict scenarios use. |

A Storytime class account is not a person and not a membership. The set holds it as a class login and a class activity. The class owner is a teacher.

## Label and stored id

Every record row has a `label` that starts with `fx-`. The label is the stable key that a test uses. Labels are unique across the file.

A stored id follows CON-3. A column of type `uuid` holds a fixed readable UUID, such as `00000000-0000-4000-8000-0000000000a1`. No value is random. The `people.id` column is text, so a person keeps a text id. Class members, id-map rows, username claims, day facts, feed status and term totals have no id column. They carry a label only.

A test checks that each foreign key names a row of the same file. The `directory_id` of `program_id_map` names a person, a school or a class by its `kind`.

## Usernames

A student username is one adjective, one noun and two digits without a separator, for example `bluetiger47`. The digits stay between 10 and 99 and avoid 69 and 88 (USR-3). Every student name of the set passes `isStudentUsername` of `packages/db/src/student-usernames.ts`. A test proves this for every person that holds a student membership. A teacher or admin username is a lower-case e-mail with the synthetic domain `example.invalid` (USR-7). A username attempt with upper-case letters proves the case rule (USR-1). No username holds a reserved prefix (USR-4).

## Username attempts

Each username attempt holds the fields of `DirectoryUsernameClaimRequest` (USR-9). The fields are `username`, `kind`, `role`, `program`, `school_id`, `person_id` or `local_id`, and `email`. The fields `requested_username` and `requested_email` repeat the raw name and the e-mail. A person claim names the person id `dir_person_pending_0001`. The directory has not created that person yet. The attempt of sc_16 asks in upper case. Its canonical form is lower case (USR-1). A refused attempt holds a reason code of the contract. An allowed attempt holds no reason.

## Scenario-only rows

The scenarios sc_40 to sc_43 break REL-3, REL-5 or REL-6 on purpose. Their rows live apart from the good path. The list `scenario_only_rows` names every one of those rows. A scenario that names one of them has the field `scenario_only` set to true. A test checks that a good-path scenario names none of them.

The pair of licences of sc_40 uses the terms `2026-T1` and `2026-T1b`. The term `2026-T1b` sits inside the term `2026-T1`. Both licences of the pair are active.

## How a test loads the files

The files are plain JSON. A test reads both files from the module URL, so the working directory does not matter.

```ts
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const folder = resolve(
  dirname(fileURLToPath(import.meta.url)),
  "../../../../..",
  "measure/tracks/directory_contract_20261207/fixtures",
);
const fixture = JSON.parse(
  readFileSync(resolve(folder, "two-school-set.json"), "utf8"),
);
const expected = JSON.parse(
  readFileSync(resolve(folder, "expected.json"), "utf8"),
).expected;
```

A test indexes each record array by label.

```ts
type Row = { label: string; [key: string]: unknown };
const arrays = [
  "schools", "people", "memberships", "classes", "class_members",
  "licences", "licence_seats", "sessions", "class_login_sessions",
  "class_activities", "student_day_facts", "feed_status", "feed_days",
  "school_term_totals", "program_id_map", "username_claims",
  "username_attempts", "audit_events",
];
const records = new Map<string, Row>();
for (const name of arrays) {
  for (const row of fixture[name] as Row[]) records.set(row.label, row);
}
const schoolA = records.get("fx-school-a-1");
```

A test then runs one scenario from `fixture.scenarios` and compares the outcome with the matching entry of `expected`. The entry holds `result` (`allowed` or `denied`) and a `reason` code.

```ts
import { describe, expect, it } from "vitest";

describe("two-school set", () => {
  it.each(expected)("$scenario_id: $reason", (entry) => {
    const scenario = fixture.scenarios.find(
      (item: { id: string }) => item.id === entry.scenario_id,
    );
    for (const label of entry.record_labels) {
      expect(records.has(label)).toBe(true);
    }
    for (const rule of entry.rule_ids) {
      expect(scenario.rule_ids).toContain(rule);
    }
    const outcome = decide(scenario, records);
    expect(outcome.result).toBe(entry.result);
    expect(outcome.reason).toBe(entry.reason);
  });
});
```

The helper `decide` is the code under test. It reads the labels of the scenario and returns the result and the reason. The fixture holds no password hash and no token. A test may add its own values in memory.

A default load drops every label of `scenario_only_rows`. The good-path rows then satisfy the schema. The tests below prove it.

| Test | What it checks |
|---|---|
| `packages/types/src/directory/__tests__/fixture-parses.test.ts` | Each row parses with its contract; labels, expected entries and rule ids agree; each student name passes the validator. |
| `packages/db/src/directory/__tests__/fixture-constraints.test.ts` | Every primary key, unique key, foreign key and table check holds on the good-path rows. It reads the keys from the Drizzle table config. Each scenario-only row breaks exactly its named rule. |

## Scenario coverage

The scenarios keep the ids of the earlier set. New ids cover the full seat, the free seat, the account collision, the small group, the two feed states, the date boundaries, the overlap rules, the future revoke, the class scope and the same-program claim. Read `expected.json` for the result of each scenario.

The dates use the Bangkok calendar day. A time field carries the `+07:00` offset. The map document of the track stays the authority for the program-to-subject map.
