import { and, eq, isNull } from "drizzle-orm";
import {
  DIRECTORY_PROGRAMS,
  directoryMembershipAddRequestSchema,
  directoryMembershipRemoveRequestSchema,
  type DirectoryActor,
  type DirectoryMembershipAddRefusal,
  type DirectoryMembershipAddResult,
  type DirectoryMembershipRemoveRefusal,
  type DirectoryMembershipRemoveResult,
  type DirectoryProgram,
  type DirectoryRole,
} from "@reading-advantage/types/directory";
import {
  directoryMemberships,
  directoryLicenceSeats,
  directoryPeople,
  directorySchools,
} from "@reading-advantage/db/directory/schema";
import {
  assertLiveAdminWriter,
  bumpSchoolVersion,
  dayRangesOverlap,
  insertAudit,
  insertValues,
  previousDay,
  requireSchoolScope,
  studentRowsCoverSubject,
  toMembershipRow,
  toSeatRow,
  updateValues,
  type DirectoryDb,
  type DirectoryDrizzle,
  type DirectoryRow,
} from "./rules.js";

/** The columns of a membership row. */
const membershipProjection = {
  id: directoryMemberships.id,
  person_id: directoryMemberships.personId,
  school_id: directoryMemberships.schoolId,
  program: directoryMemberships.program,
  role: directoryMemberships.role,
  starts_on: directoryMemberships.startsOn,
  ends_on: directoryMemberships.endsOn,
  revoked_at: directoryMemberships.revokedAt,
};

/** The columns of a seat row. */
const seatProjection = {
  id: directoryLicenceSeats.id,
  school_id: directoryLicenceSeats.schoolId,
  licence_id: directoryLicenceSeats.licenceId,
  person_id: directoryLicenceSeats.personId,
  subject: directoryLicenceSeats.subject,
  term_key: directoryLicenceSeats.termKey,
  assigned_at: directoryLicenceSeats.assignedAt,
  released_at: directoryLicenceSeats.releasedAt,
};

/**
 * Adds one membership under the person lock (REL-5, REL-6, MEM-5, SYN-1).
 * @param params The database `{ db }`, the `{ actor }` and the add request `{ input }`.
 * @returns The add result or a membership refusal.
 * @throws {DirectoryPermissionError} When the actor is not `SYSTEM` or an `ADMIN` of the school.
 */
export async function addMembership(params: {
  db: DirectoryDb;
  actor: DirectoryActor;
  input: unknown;
}): Promise<DirectoryMembershipAddResult | DirectoryMembershipAddRefusal> {
  const input = directoryMembershipAddRequestSchema.parse(params.input);
  const schoolId = requireSchoolScope(directoryMemberships, input.school_id);
  const db = params.db as DirectoryDrizzle;
  await assertLiveAdminWriter(db, params.actor, schoolId);

  return db.transaction(async (tx) => {
    const people = (await tx
      .select({ id: directoryPeople.id, status: directoryPeople.status })
      .from(directoryPeople)
      .where(eq(directoryPeople.id, input.person_id))
      .for("update")) as DirectoryRow[];
    const person = people[0];
    if (!person || person.status !== "active") return { reason: "person_inactive" as const };

    const schools = (await tx
      .select({ id: directorySchools.id, status: directorySchools.status })
      .from(directorySchools)
      .where(eq(directorySchools.id, schoolId))
      .limit(1)) as DirectoryRow[];
    const school = schools[0];
    if (!school || school.status !== "active") return { reason: "school_inactive" as const };

    const existing = ((await tx
      .select(membershipProjection)
      .from(directoryMemberships)
      .where(eq(directoryMemberships.personId, input.person_id))) as DirectoryRow[]).map(
      toMembershipRow,
    );
    const unrevoked = existing.filter((row) => row.revoked_at === null);

    const sameKey = unrevoked.find(
      (row) =>
        row.school_id === schoolId &&
        row.program === input.program &&
        row.role === input.role &&
        dayRangesOverlap(row.starts_on, row.ends_on, input.starts_on, input.ends_on),
    );
    if (sameKey) return { reason: "membership_overlap" as const };

    if (input.role === "STUDENT") {
      const otherSchool = unrevoked.find(
        (row) =>
          row.role === "STUDENT" &&
          row.school_id !== schoolId &&
          dayRangesOverlap(row.starts_on, row.ends_on, input.starts_on, input.ends_on),
      );
      if (otherSchool) return { reason: "student_in_two_schools" as const };
    }

    const staffStudentOverlap = unrevoked.find(
      (row) =>
        (row.role === "STUDENT") !== (input.role === "STUDENT") &&
        dayRangesOverlap(row.starts_on, row.ends_on, input.starts_on, input.ends_on),
    );
    if (staffStudentOverlap) return { reason: "student_and_staff_overlap" as const };

    const inserted = await tx
      .insert(directoryMemberships)
      .values(
        insertValues(directoryMemberships, {
          person_id: input.person_id,
          school_id: schoolId,
          program: input.program,
          role: input.role,
          starts_on: input.starts_on,
          ends_on: input.ends_on,
        }),
      )
      .returning({ id: directoryMemberships.id });
    const membershipId = String(inserted[0]?.id);
    const schoolVersion = await bumpSchoolVersion(tx, schoolId);
    await insertAudit(tx, {
      actor: params.actor,
      action: "membership_added",
      targetType: "membership",
      targetId: membershipId,
      schoolId,
      metadata: {
        person_id: input.person_id,
        program: input.program,
        role: input.role,
        starts_on: input.starts_on,
        ends_on: input.ends_on,
      },
    });

    return {
      membership_id: membershipId,
      person_id: input.person_id,
      school_id: schoolId,
      school_version: schoolVersion,
    };
  });
}

/**
 * Removes one program or a whole membership row (MEM-6, SEAT-4, SYN-1).
 *
 * The row ends at the day before `day`. Removing a program from an
 * all-programs row adds one row for each other program from `day`. A seat is
 * released only when no other live `STUDENT` row covers its subject (SEAT-4).
 * @param params The database `{ db }`, the `{ actor }` and the remove request `{ input }`.
 * @returns The remove result or a removal refusal.
 * @throws {DirectoryPermissionError} When the actor is not `SYSTEM` or an `ADMIN` of the school.
 */
export async function removeMembership(params: {
  db: DirectoryDb;
  actor: DirectoryActor;
  input: unknown;
}): Promise<DirectoryMembershipRemoveResult | DirectoryMembershipRemoveRefusal> {
  const input = directoryMembershipRemoveRequestSchema.parse(params.input);
  const db = params.db as DirectoryDrizzle;
  const nowIso = new Date().toISOString();
  const dayStartMs = Date.parse(`${input.day}T00:00:00+07:00`);

  return db.transaction(async (tx) => {
    const foundRows = (await tx
      .select(membershipProjection)
      .from(directoryMemberships)
      .where(eq(directoryMemberships.id, input.membership_id))
      .for("update")) as DirectoryRow[];
    const found = foundRows[0];
    if (!found) {
      return { reason: "membership_not_found" as const, membership_id: input.membership_id };
    }
    const membership = toMembershipRow(found);
    const schoolId = requireSchoolScope(directoryMemberships, membership.school_id);
    await assertLiveAdminWriter(tx, params.actor, schoolId);

    const schoolRows = ((await tx
      .select(membershipProjection)
      .from(directoryMemberships)
      .where(
        and(
          eq(directoryMemberships.personId, membership.person_id),
          eq(directoryMemberships.schoolId, schoolId),
        ),
      )) as DirectoryRow[]).map(toMembershipRow);

    const liveSeats = ((await tx
      .select(seatProjection)
      .from(directoryLicenceSeats)
      .where(
        and(
          eq(directoryLicenceSeats.personId, membership.person_id),
          eq(directoryLicenceSeats.schoolId, schoolId),
          isNull(directoryLicenceSeats.releasedAt),
        ),
      )) as DirectoryRow[]).map(toSeatRow);

    if (
      membership.revoked_at !== null ||
      membership.starts_on > input.day ||
      (membership.ends_on !== null && membership.ends_on < input.day)
    ) {
      return { reason: "membership_not_live" as const, membership_id: membership.id };
    }
    if (
      input.program !== null &&
      membership.program !== null &&
      membership.program !== input.program
    ) {
      return { reason: "program_not_in_membership" as const, membership_id: membership.id };
    }

    const endedOn = previousDay(input.day);
    await tx
      .update(directoryMemberships)
      .set(updateValues(tx, directoryMemberships, { ends_on: endedOn, updated_at: nowIso }))
      .where(eq(directoryMemberships.id, membership.id));

    const addedIds: string[] = [];
    const addedRows: Array<{
      id: string;
      person_id: string;
      school_id: string;
      program: DirectoryProgram;
      role: DirectoryRole;
      starts_on: string;
      ends_on: null;
      revoked_at: null;
    }> = [];
    if (input.program !== null && membership.program === null) {
      for (const program of DIRECTORY_PROGRAMS) {
        if (program === input.program) continue;
        const row = {
          person_id: membership.person_id,
          school_id: schoolId,
          program,
          role: membership.role,
          starts_on: input.day,
          ends_on: null,
          revoked_at: null,
        };
        const inserted = await tx
          .insert(directoryMemberships)
          .values(insertValues(directoryMemberships, row))
          .returning({ id: directoryMemberships.id });
        const id = String(inserted[0]?.id);
        addedIds.push(id);
        addedRows.push({ id, ...row });
      }
    }

    const afterRows = [
      ...schoolRows.filter((row) => row.id !== membership.id),
      { ...membership, ends_on: endedOn },
      ...addedRows,
    ];
    const releasedSeatIds: string[] = [];
    for (const seat of liveSeats) {
      if (studentRowsCoverSubject(afterRows, seat.subject, input.day, dayStartMs)) continue;
      await tx
        .update(directoryLicenceSeats)
        .set(updateValues(tx, directoryLicenceSeats, { released_at: nowIso }))
        .where(eq(directoryLicenceSeats.id, seat.id));
      releasedSeatIds.push(seat.id);
      await insertAudit(tx, {
        actor: params.actor,
        action: "seat_released",
        targetType: "licence_seat",
        targetId: seat.id,
        schoolId,
        reason: input.reason ?? "membership_removed",
        at: nowIso,
        metadata: { person_id: seat.person_id, licence_id: seat.licence_id, subject: seat.subject },
      });
    }

    const schoolVersion = await bumpSchoolVersion(tx, schoolId);
    await insertAudit(tx, {
      actor: params.actor,
      action: "membership_removed",
      targetType: "membership",
      targetId: membership.id,
      schoolId,
      reason: input.reason,
      at: nowIso,
      metadata: {
        person_id: membership.person_id,
        program: input.program,
        role: membership.role,
        ended_on: endedOn,
      },
    });

    return {
      membership_id: membership.id,
      ended_on: endedOn,
      added_membership_ids: addedIds,
      released_seat_ids: releasedSeatIds,
      school_version: schoolVersion,
    };
  });
}
