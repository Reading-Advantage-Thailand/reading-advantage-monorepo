import { and, eq, isNull } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { DirectoryActor } from "@reading-advantage/types/directory";
import {
  directoryLicenceSeats,
  directoryLicences,
  directoryMemberships,
  directoryPeople,
  directorySchools,
} from "@reading-advantage/db/directory/schema";
import { hashPassword } from "@reading-advantage/auth";
import { transferPerson } from "../transfer.js";
import {
  createDirectoryPglite,
  PGLITE_NOW,
  PGLITE_SCHOOL_A,
  PGLITE_SCHOOL_B,
  seedDirectorySchools,
  type DirectoryPglite,
  type RecordedStatement,
} from "./fixtures/directory-pglite.js";
import { insertStudentWithMembership } from "./fixtures/directory-pglite-staff.js";

/**
 * Phase 3 follow-up: the seat count lock and the SYN-1 proof on PGlite.
 *
 * LCK-1: a writer locks the licences of the new school before it checks the
 * seats, and it raises the school versions in ascending id order. SEAT-2: two
 * writers that want the last seat cannot both win. SYN-1: the transfer raises
 * the version of both schools with the real SQL.
 */

/** A `SYSTEM` actor, so the permission rules of Q19 stay out of these rows. */
const SYSTEM: DirectoryActor = {
  person_id: null,
  staff_id: "staff-r1",
  role: "SYSTEM",
  school_id: null,
};

/** The first statement index that satisfies a predicate, or -1. */
function indexOfStatement(
  statements: RecordedStatement[],
  predicate: (statement: RecordedStatement) => boolean,
): number {
  return statements.findIndex(predicate);
}

describe("transferPerson locks and versions on PGlite (LCK-1, SEAT-2, SYN-1)", () => {
  let h: DirectoryPglite;
  let counter = 0;

  /** Calls `transferPerson` for a fresh student and returns the result and the recorded SQL. */
  async function transfer(input: {
    from: string;
    to: string;
    seats: Array<{ subject: "english"; term_key: string }>;
  }) {
    counter += 1;
    const person = await insertStudentWithMembership(h.db, `pg_tl_${counter}`, input.from);
    h.clearStatements();
    const result = await transferPerson({
      db: h.portDb,
      actor: SYSTEM,
      input: {
        person_id: person,
        from_school_id: input.from,
        to_school_id: input.to,
        day: "2026-12-10",
        seats: input.seats,
        reason: null,
      },
    });
    return { person, result, statements: [...h.statements] };
  }

  beforeAll(async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(PGLITE_NOW);
    h = await createDirectoryPglite();
    await seedDirectorySchools(h.db, await hashPassword("correct-horse-battery"));
  }, 120_000);

  afterAll(async () => {
    vi.useRealTimers();
    await h?.close();
  });

  it("LCK-1: the licences of the new school are read with FOR UPDATE before the seat check and before the first write", async () => {
    const { result, statements } = await transfer({
      from: PGLITE_SCHOOL_A,
      to: PGLITE_SCHOOL_B,
      seats: [{ subject: "english", term_key: "2026-T2" }],
    });
    expect(result).toMatchObject({ assigned_seat_ids: [expect.any(String)] });

    const lockIdx = indexOfStatement(
      statements,
      (s) => /from "licences"/i.test(s.sql) && /for update/i.test(s.sql),
    );
    // The seat count is a separate read of
    // licence_seats AFTER the lock statement. A count inside the lock statement
    // is fixed at the snapshot of that statement, before the lock wait, so a
    // seat that a concurrent writer commits during the wait is not counted.
    // PGlite has one connection, so the order of the statements is the proof.
    const seatCheckIdx = indexOfStatement(
      statements,
      (s) =>
        lockIdx >= 0 &&
        statements.indexOf(s) > lockIdx &&
        /licence_seats/i.test(s.sql) &&
        !/^\s*(insert|update|delete)/i.test(s.sql),
    );
    const firstWriteIdx = indexOfStatement(statements, (s) =>
      /^\s*(insert|update|delete)/i.test(s.sql),
    );
    expect({
      lockFound: lockIdx >= 0,
      seatCheckIsSeparateReadAfterLock: lockIdx >= 0 && seatCheckIdx >= 0 && lockIdx < seatCheckIdx,
      seatCheckBeforeFirstWrite: seatCheckIdx >= 0 && firstWriteIdx >= 0 && seatCheckIdx < firstWriteIdx,
      lockBeforeFirstWrite: lockIdx >= 0 && firstWriteIdx >= 0 && lockIdx < firstWriteIdx,
      lockedNewSchool: statements[lockIdx]?.params.includes(PGLITE_SCHOOL_B) ?? false,
    }).toEqual({
      lockFound: true,
      seatCheckIsSeparateReadAfterLock: true,
      seatCheckBeforeFirstWrite: true,
      lockBeforeFirstWrite: true,
      lockedNewSchool: true,
    });
  });

  it("LCK-1: the two school versions rise in ascending school id order, also when the transfer runs from the higher id to the lower id", async () => {
    const { statements } = await transfer({
      from: PGLITE_SCHOOL_B,
      to: PGLITE_SCHOOL_A,
      seats: [],
    });
    const bumped = statements
      .filter((s) => /^\s*update "schools"/i.test(s.sql))
      .map((s) => s.params.find((p) => p === PGLITE_SCHOOL_A || p === PGLITE_SCHOOL_B));
    expect(bumped).toEqual([PGLITE_SCHOOL_A, PGLITE_SCHOOL_B]);
  });

  it("SYN-1: a transfer from school B to school A names school B in from_school_version and school A in to_school_version (stored values)", async () => {
    const readVersions = async () => {
      const rows = await h.db
        .select({ id: directorySchools.id, version: directorySchools.version })
        .from(directorySchools);
      return Object.fromEntries(rows.map((row) => [row.id, row.version]));
    };
    // Guard: the two stored versions differ, so a swap of the labels shows.
    const before = await readVersions();
    expect(`differ=${before[PGLITE_SCHOOL_A] !== before[PGLITE_SCHOOL_B]}`).toBe("differ=true");
    // Positive arm: the transfer from A to B labels A as from and B as to.
    const forward = await transfer({ from: PGLITE_SCHOOL_A, to: PGLITE_SCHOOL_B, seats: [] });
    const afterForward = await readVersions();
    expect(forward.result).toMatchObject({
      from_school_version: afterForward[PGLITE_SCHOOL_A],
      to_school_version: afterForward[PGLITE_SCHOOL_B],
    });
    // The transfer from the higher id to the lower id: the labels follow the roles, not the sort order.
    const back = await transfer({ from: PGLITE_SCHOOL_B, to: PGLITE_SCHOOL_A, seats: [] });
    const afterBack = await readVersions();
    expect(back.result).toMatchObject({
      from_school_version: afterBack[PGLITE_SCHOOL_B],
      to_school_version: afterBack[PGLITE_SCHOOL_A],
    });
  });

  it("SYN-1: the transfer raises the stored version of both schools by one and returns the stored values (real SQL increment)", async () => {
    const readVersions = async () => {
      const rows = await h.db
        .select({ id: directorySchools.id, version: directorySchools.version })
        .from(directorySchools);
      return Object.fromEntries(rows.map((row) => [row.id, row.version]));
    };
    const before = await readVersions();
    const { result } = await transfer({
      from: PGLITE_SCHOOL_A,
      to: PGLITE_SCHOOL_B,
      seats: [],
    });
    const after = await readVersions();
    expect({
      from: after[PGLITE_SCHOOL_A] - before[PGLITE_SCHOOL_A],
      to: after[PGLITE_SCHOOL_B] - before[PGLITE_SCHOOL_B],
      returnedFrom: (result as { from_school_version: number }).from_school_version,
      returnedTo: (result as { to_school_version: number }).to_school_version,
    }).toEqual({
      from: 1,
      to: 1,
      returnedFrom: after[PGLITE_SCHOOL_A],
      returnedTo: after[PGLITE_SCHOOL_B],
    });
  });

  it("SEAT-2: when another student already holds the last seat, the transfer is refused with licence_full and writes nothing", async () => {
    // The row builds its own seat state, so it does not depend on the order of
    // the earlier tests of this file: it reads the live seats of the school B
    // licence of the requested seat and sets the seat count to that number.
    const licences = await h.db
      .select({ id: directoryLicences.id })
      .from(directoryLicences)
      .where(
        and(
          eq(directoryLicences.schoolId, PGLITE_SCHOOL_B),
          eq(directoryLicences.subject, "english"),
          eq(directoryLicences.termKey, "2026-T2"),
        ),
      );
    expect(licences).toHaveLength(1);
    const licenceId = String(licences[0]?.id ?? "");
    const liveSeats = await h.db
      .select({ id: directoryLicenceSeats.id })
      .from(directoryLicenceSeats)
      .where(
        and(
          eq(directoryLicenceSeats.licenceId, licenceId),
          isNull(directoryLicenceSeats.releasedAt),
        ),
      );
    const liveSeatCount = liveSeats.length;
    expect(`live_seats=${liveSeatCount}`).not.toBe("live_seats=0");
    await h.db
      .update(directoryLicences)
      .set({ seatCount: liveSeatCount })
      .where(eq(directoryLicences.id, licenceId));
    const readState = async (personId: string) => ({
      home: (
        await h.db
          .select({ schoolId: directoryPeople.schoolId })
          .from(directoryPeople)
          .where(eq(directoryPeople.id, personId))
      )[0]?.schoolId,
      rows: (
        await h.db
          .select({ schoolId: directoryMemberships.schoolId, endsOn: directoryMemberships.endsOn })
          .from(directoryMemberships)
          .where(eq(directoryMemberships.personId, personId))
      ).map((row) => `${row.schoolId}:${row.endsOn}`),
    });

    counter += 1;
    const person = await insertStudentWithMembership(h.db, `pg_tl_${counter}`, PGLITE_SCHOOL_A);
    const before = await readState(person);
    const result = await transferPerson({
      db: h.portDb,
      actor: SYSTEM,
      input: {
        person_id: person,
        from_school_id: PGLITE_SCHOOL_A,
        to_school_id: PGLITE_SCHOOL_B,
        day: "2026-12-10",
        seats: [{ subject: "english", term_key: "2026-T2" }],
        reason: null,
      },
    });
    expect(result).toMatchObject({
      reason: "seat_refused",
      seat_refusal: {
        reason: "licence_full",
        seat_count: liveSeatCount,
        used_seats: liveSeatCount,
      },
    });
    expect(await readState(person)).toEqual(before);
  });
});
