import { describe, expect, it } from "vitest";
import { directoryPersonSummarySchema } from "@reading-advantage/types/directory";
import { listSchoolPersons } from "../index.js";
import { createMockDb } from "../../__tests__/mock-db.js";
import { LABELS, fx, fxScenarioOnly, rows, type FixtureRow } from "./fixtures/load-fixture.js";

/**
 * `listSchoolPersons` (FR-14, F-18, PRV-8, SYN-8, D21).
 *
 * The function returns the persons with a live membership in one school on one
 * Bangkok day. The test builds three schools: A and B from the fixture, and C
 * as a copy of B with another id. It scripts the two reads in this order, as
 * a draft assumption that `red-tests.md` lists under "Scripted reads": the
 * membership rows of every school, then the people rows. `createMockDb`
 * cannot read a SQL predicate, so the scripted rows hold the persons of all
 * three schools and the function must keep only the persons of the school
 * that the call names. The SQL predicate is proven on PGlite in
 * `tenant-scope.pglite.test.ts`.
 */

const DAY = "2026-12-10";
const BEFORE = "2026-12-09";

const SCHOOL_A = String(fx("schools", LABELS.schoolA).id);
const SCHOOL_B = String(fx("schools", LABELS.schoolB).id);
const SCHOOL_C = "00000000-0000-4000-8000-0000000000c1";

/** The keys of the strict summary contract. */
const SUMMARY_KEYS = ["display_username", "id", "name", "school_id", "username"];

/** A person row of school C: a copy of a school B student with a new id. */
const PERSON_C: FixtureRow = { ...fx("people", LABELS.studentB1), id: "dir_person_c_0001", username: "swiftlark21", display_username: "swiftlark21", school_id: SCHOOL_C };
const MEMBERSHIP_C: FixtureRow = {
  ...fx("memberships", "fx-mem-b1-all"),
  id: "00000000-0000-4000-8000-00000000c001",
  person_id: PERSON_C.id,
  school_id: SCHOOL_C,
};

/** A student of school A whose membership ends on the given day (the boundary pair). */
function boundaryStudent(suffix: string, endsOn: string): { person: FixtureRow; membership: FixtureRow } {
  const base = fx("people", LABELS.studentA1);
  const person = { ...base, id: `dir_person_edge_${suffix}`, username: `edgeowl${suffix === "live" ? "11" : "12"}`, display_username: `edgeowl${suffix === "live" ? "11" : "12"}` };
  const membership = {
    ...fx("memberships", "fx-mem-a1-all"),
    id: `00000000-0000-4000-8000-0000000e${suffix === "live" ? "0001" : "0002"}`,
    person_id: person.id,
    ends_on: endsOn,
  };
  return { person, membership };
}

const LAST_LIVE_DAY = boundaryStudent("live", DAY);
const ENDED_BEFORE = boundaryStudent("ended", BEFORE);

/** Every person row and every membership row that the scripted reads return. */
function scripted(): { people: FixtureRow[]; memberships: FixtureRow[] } {
  const people: FixtureRow[] = [
    ...rows("people"),
    fxScenarioOnly("people", "fx-person-f18-1"),
    PERSON_C,
    LAST_LIVE_DAY.person,
    ENDED_BEFORE.person,
  ];
  const memberships: FixtureRow[] = [
    ...rows("memberships"),
    fxScenarioOnly("memberships", "fx-mem-f18-teacher-b"),
    MEMBERSHIP_C,
    LAST_LIVE_DAY.membership,
    ENDED_BEFORE.membership,
  ];
  return { people, memberships };
}

/** The ids that a correct read returns for one school: an independent computation over the rows (oracle). */
function expectedIds(schoolId: string) {
  const { memberships } = scripted();
  const live = memberships.filter(
    (row) =>
      row.school_id === schoolId &&
      String(row.starts_on) <= DAY &&
      (row.ends_on === null || String(row.ends_on) >= DAY) &&
      row.revoked_at === null,
  );
  return [...new Set(live.map((row) => String(row.person_id)))].sort();
}

/** Calls the function over the scripted reads. */
async function list(schoolId: string) {
  const { people, memberships } = scripted();
  const db = createMockDb({ selectSequence: [memberships, people] });
  return listSchoolPersons({ db, schoolId, day: DAY });
}

describe("listSchoolPersons (F-18, PRV-8, SYN-8)", () => {
  it("PRV-8: a call with school A returns the exact persons of school A with a live membership on the day", async () => {
    const result = await list(SCHOOL_A);

    const ids = result.map((row: { id: string }) => row.id).sort();
    // The positive arm: the set is not empty and it holds the fixture student of A.
    expect(expectedIds(SCHOOL_A).length).toBeGreaterThan(0);
    expect(ids).toEqual(expectedIds(SCHOOL_A));
    expect(ids).toContain(String(fx("people", LABELS.studentA1).id));
    // No person of school B or school C, unless the person also holds a live row in A.
    expect(ids).not.toContain(PERSON_C.id);
    expect(ids).not.toContain(String(fx("people", LABELS.studentB1).id));
  });

  it("PRV-8: a teacher of home school A with a live TEACHER row in school B is listed by B and not by C (F-18)", async () => {
    const teacher = String(fxScenarioOnly("people", "fx-person-f18-1").id);

    const byB = (await list(SCHOOL_B)).map((row: { id: string }) => row.id);
    const byC = (await list(SCHOOL_C)).map((row: { id: string }) => row.id);

    expect(byB).toContain(teacher);
    expect(byC).not.toContain(teacher);
    // Exact sets: B lists its own persons only, C lists its one person.
    expect([...byB].sort()).toEqual(expectedIds(SCHOOL_B));
    expect(byC).toEqual([PERSON_C.id]);
  });

  it("PRV-8: a row holds the summary fields only and no credential key", async () => {
    const result = await list(SCHOOL_A);

    expect(result.length).toBeGreaterThan(0);
    for (const row of result) {
      // The strict parse fails on a key that a `select *` would carry.
      expect(() => directoryPersonSummarySchema.strict().parse(row)).not.toThrow();
      expect(Object.keys(row).sort()).toEqual(SUMMARY_KEYS);
      for (const key of ["password", "password_hash", "email", "status", "created_at"]) {
        expect(row, key).not.toHaveProperty(key);
      }
    }
  });

  it("PRV-8: a membership that ended before the day or was revoked lists no person, and the last live day lists the person", async () => {
    const ids = (await list(SCHOOL_A)).map((row: { id: string }) => row.id);

    // The boundary pair: ends_on equal to the day is live. ends_on one day earlier is not.
    expect(ids).toContain(LAST_LIVE_DAY.person.id);
    expect(ids).not.toContain(ENDED_BEFORE.person.id);
    // The revoked teacher row of the fixture (scenario sc_04) lists no person of A through that row.
    const revoked = rows("memberships").filter((row) => row.school_id === SCHOOL_A && row.revoked_at !== null);
    expect(revoked.length).toBeGreaterThan(0);
    for (const row of revoked) {
      const others = rows("memberships").filter(
        (candidate) =>
          candidate.person_id === row.person_id &&
          candidate.school_id === SCHOOL_A &&
          candidate.revoked_at === null &&
          String(candidate.starts_on) <= DAY &&
          (candidate.ends_on === null || String(candidate.ends_on) >= DAY),
      );
      expect(ids.includes(String(row.person_id)), String(row.label)).toBe(others.length > 0);
    }
  });
});
