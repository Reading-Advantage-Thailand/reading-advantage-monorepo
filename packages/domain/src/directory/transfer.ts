import { and, eq, inArray, isNull, sql } from "drizzle-orm";
import {
  directoryTransferRequestSchema,
  type DirectoryActor,
  type DirectorySeatRefusal,
  type DirectorySubject,
  type DirectoryTransferRefusal,
  type DirectoryTransferResult,
} from "@reading-advantage/types/directory";
import {
  directoryClassMembers,
  directoryClasses,
  directoryLicences,
  directoryLicenceSeats,
  directoryMemberships,
  directoryPeople,
  directorySchools,
} from "@reading-advantage/db/directory/schema";
import {
  assertLiveAdminWriter,
  bumpSchoolVersion,
  insertAudit,
  insertValues,
  isMembershipLiveOn,
  previousDay,
  requireSchoolScope,
  toLicenceRow,
  toMembershipRow,
  toSeatRow,
  updateValues,
  type DirectoryDb,
  type DirectoryDrizzle,
  type DirectoryRow,
} from "./rules.js";

/**
 * Builds the JSON projection of one school row.
 * @param schoolId The school id.
 * @returns The SQL of the school row or null.
 */
function schoolJson(schoolId: string) {
  return sql<DirectoryRow | null>`(
    select jsonb_build_object('id', sc.id, 'version', sc.version, 'status', sc.status)
    from ${directorySchools} sc
    where sc.id = ${schoolId}
  )`;
}

/**
 * Transfers one person from one school to another in one transaction (MEM-3, CLS-1, SEAT-4, SYN-1).
 *
 * The writer checks the old membership, the open classes and every requested
 * seat before its first write. It locks the licences of the new school, then
 * counts their live seats in a separate read after the lock. It ends the old
 * memberships and class members at the day before `day`, releases the old seats
 * before assigning the new seats, moves the person, starts the new memberships
 * at `day`, raises both school versions and writes one transfer audit row.
 * @param params The database `{ db }`, the `{ actor }` and the transfer request `{ input }`.
 * @returns The transfer result or a transfer refusal.
 * @throws {DirectoryPermissionError} When the actor may not transfer between the two schools.
 */
export async function transferPerson(params: {
  db: DirectoryDb;
  actor: DirectoryActor;
  input: unknown;
}): Promise<DirectoryTransferResult | DirectoryTransferRefusal> {
  const input = directoryTransferRequestSchema.parse(params.input);
  requireSchoolScope(directoryMemberships, input.from_school_id);
  requireSchoolScope(directoryMemberships, input.to_school_id);
  const { actor } = params;
  const db = params.db as DirectoryDrizzle;
  await assertLiveAdminWriter(db, actor, input.from_school_id);
  await assertLiveAdminWriter(db, actor, input.to_school_id);
  const now = new Date();
  const nowIso = now.toISOString();
  const atMs = now.getTime();
  const endedOn = previousDay(input.day);

  return db.transaction(async (tx): Promise<DirectoryTransferResult | DirectoryTransferRefusal> => {
    const personRows = (await tx
      .select({
        person: {
          id: directoryPeople.id,
          school_id: directoryPeople.schoolId,
          status: directoryPeople.status,
        },
        fromSchool: schoolJson(input.from_school_id),
        toSchool: schoolJson(input.to_school_id),
      })
      .from(directoryPeople)
      .where(eq(directoryPeople.id, input.person_id))
      .for("update")) as Array<{
      person: DirectoryRow;
      fromSchool?: DirectoryRow | null;
      toSchool?: DirectoryRow | null;
    }>;
    const found = personRows[0];
    const person = found?.person ?? (found as unknown as DirectoryRow | undefined);
    if (!person || person.status !== "active") return { reason: "person_inactive" as const, seat_refusal: null };
    if (found?.fromSchool?.status !== undefined && found.fromSchool.status !== "active") {
      return { reason: "school_inactive" as const, seat_refusal: null };
    }
    if (found?.toSchool?.status !== undefined && found.toSchool.status !== "active") {
      return { reason: "school_inactive" as const, seat_refusal: null };
    }

    const oldMemberships = ((await tx
      .select({
        id: directoryMemberships.id,
        person_id: directoryMemberships.personId,
        school_id: directoryMemberships.schoolId,
        program: directoryMemberships.program,
        role: directoryMemberships.role,
        starts_on: directoryMemberships.startsOn,
        ends_on: directoryMemberships.endsOn,
        revoked_at: directoryMemberships.revokedAt,
      })
      .from(directoryMemberships)
      .where(
        and(
          eq(directoryMemberships.personId, input.person_id),
          eq(directoryMemberships.schoolId, input.from_school_id),
        ),
      )) as DirectoryRow[]).map(toMembershipRow);
    const liveOldMemberships = oldMemberships.filter((row) =>
      isMembershipLiveOn(row, input.day, atMs),
    );
    if (liveOldMemberships.length === 0) return { reason: "membership_missing" as const, seat_refusal: null };

    const oldSeats = ((await tx
      .select({
        id: directoryLicenceSeats.id,
        school_id: directoryLicenceSeats.schoolId,
        licence_id: directoryLicenceSeats.licenceId,
        person_id: directoryLicenceSeats.personId,
        subject: directoryLicenceSeats.subject,
        term_key: directoryLicenceSeats.termKey,
        assigned_at: directoryLicenceSeats.assignedAt,
        released_at: directoryLicenceSeats.releasedAt,
      })
      .from(directoryLicenceSeats)
      .where(
        and(
          eq(directoryLicenceSeats.personId, input.person_id),
          eq(directoryLicenceSeats.schoolId, input.from_school_id),
          isNull(directoryLicenceSeats.releasedAt),
        ),
      )) as DirectoryRow[]).map(toSeatRow);

    const openClasses = (await tx
      .select({ id: directoryClasses.id, archived: directoryClasses.archived })
      .from(directoryClasses)
      .where(
        and(
          eq(directoryClasses.teacherId, input.person_id),
          eq(directoryClasses.schoolId, input.from_school_id),
          eq(directoryClasses.archived, false),
        ),
      )) as DirectoryRow[];
    if (openClasses.some((row) => row.archived === false)) {
      return { reason: "owns_open_classes" as const, seat_refusal: null };
    }

    // LCK-1: the licences of the new school are locked before the seat check
    // and before the first write. The lock statement holds no seat count: a
    // count inside it would take the snapshot of that statement, before the
    // lock wait.
    const newLicenceRows = (await tx
      .select({
        id: directoryLicences.id,
        school_id: directoryLicences.schoolId,
        subject: directoryLicences.subject,
        term_key: directoryLicences.termKey,
        seat_count: directoryLicences.seatCount,
        starts_on: directoryLicences.startsOn,
        ends_on: directoryLicences.endsOn,
        status: directoryLicences.status,
      })
      .from(directoryLicences)
      .where(eq(directoryLicences.schoolId, input.to_school_id))
      .for("update")) as DirectoryRow[];

    // LCK-1: the live seats are counted in one separate read after the lock,
    // so the count takes the snapshot after the lock wait.
    const liveSeatsByLicence = new Map<string, number>();
    if (newLicenceRows.length > 0) {
      const counted = (await tx
        .select({
          licence_id: directoryLicenceSeats.licenceId,
          used: sql<number>`count(*)::int`,
        })
        .from(directoryLicenceSeats)
        .where(
          and(
            eq(directoryLicenceSeats.schoolId, input.to_school_id),
            inArray(
              directoryLicenceSeats.licenceId,
              newLicenceRows.map((row) => String(row.id)),
            ),
            isNull(directoryLicenceSeats.releasedAt),
          ),
        )
        .groupBy(directoryLicenceSeats.licenceId)) as Array<{
        licence_id: unknown;
        used: number;
      }>;
      for (const row of counted) {
        if (row.licence_id === null || row.licence_id === undefined) continue;
        liveSeatsByLicence.set(String(row.licence_id), Number(row.used ?? 0));
      }
    }

    const requestedSeats: Array<{
      licenceId: string;
      subject: DirectorySubject;
      termKey: string;
    }> = [];
    for (const request of input.seats) {
      const licenceRow = newLicenceRows.find(
        (row) => row.subject === request.subject && row.term_key === request.term_key,
      );
      const licence = licenceRow ? toLicenceRow(licenceRow) : null;
      const used = Number(liveSeatsByLicence.get(String(licenceRow?.id ?? "")) ?? 0);
      let seatReason: DirectorySeatRefusal["reason"] | null = null;
      if (!licence) seatReason = "licence_missing";
      else if (licence.status !== "active") seatReason = "licence_inactive";
      else if (input.day < licence.starts_on || input.day > licence.ends_on) {
        seatReason = "licence_out_of_term";
      } else if (used >= licence.seat_count) seatReason = "licence_full";
      if (seatReason) {
        return {
          reason: "seat_refused" as const,
          seat_refusal: {
            seat_id: null,
            reason: seatReason,
            seat_count: licence ? licence.seat_count : null,
            used_seats: licence ? used : null,
          },
        };
      }
      if (licence) {
        requestedSeats.push({
          licenceId: licence.id,
          subject: licence.subject,
          termKey: licence.term_key,
        });
      }
    }

    const endedMembershipIds: string[] = [];
    for (const membership of liveOldMemberships) {
      await tx
        .update(directoryMemberships)
        .set(updateValues(tx, directoryMemberships, { ends_on: endedOn, updated_at: nowIso }))
        .where(eq(directoryMemberships.id, membership.id));
      endedMembershipIds.push(membership.id);
    }
    await tx
      .update(directoryClassMembers)
      .set(updateValues(tx, directoryClassMembers, { ends_on: endedOn, updated_at: nowIso }))
      .where(
        and(
          eq(directoryClassMembers.personId, input.person_id),
          eq(directoryClassMembers.schoolId, input.from_school_id),
          isNull(directoryClassMembers.endsOn),
        ),
      );

    const releasedSeatIds: string[] = [];
    for (const seat of oldSeats) {
      await tx
        .update(directoryLicenceSeats)
        .set(updateValues(tx, directoryLicenceSeats, { released_at: nowIso }))
        .where(eq(directoryLicenceSeats.id, seat.id));
      releasedSeatIds.push(seat.id);
      await insertAudit(tx, {
        actor,
        action: "seat_released",
        targetType: "licence_seat",
        targetId: seat.id,
        schoolId: input.from_school_id,
        reason: input.reason ?? "transfer",
        at: nowIso,
        metadata: { person_id: input.person_id, licence_id: seat.licence_id, subject: seat.subject },
      });
    }

    await tx
      .update(directoryPeople)
      .set(
        updateValues(tx, directoryPeople, {
          school_id: input.to_school_id,
          updated_at: nowIso,
        }),
      )
      .where(eq(directoryPeople.id, input.person_id));

    const addedMembershipIds: string[] = [];
    for (const membership of liveOldMemberships) {
      const inserted = await tx
        .insert(directoryMemberships)
        .values(
          insertValues(directoryMemberships, {
            person_id: input.person_id,
            school_id: input.to_school_id,
            program: membership.program,
            role: membership.role,
            starts_on: input.day,
            ends_on: null,
          }),
        )
        .returning({ id: directoryMemberships.id });
      addedMembershipIds.push(String(inserted[0]?.id));
    }

    const assignedSeatIds: string[] = [];
    for (const seat of requestedSeats) {
      const inserted = await tx
        .insert(directoryLicenceSeats)
        .values(
          insertValues(directoryLicenceSeats, {
            school_id: input.to_school_id,
            licence_id: seat.licenceId,
            person_id: input.person_id,
            subject: seat.subject,
            term_key: seat.termKey,
            assigned_at: nowIso,
          }),
        )
        .returning({ id: directoryLicenceSeats.id });
      assignedSeatIds.push(String(inserted[0]?.id));
    }

    const fromFallback = Number(found?.fromSchool?.version ?? 0) + 1;
    const toFallback = Number(found?.toSchool?.version ?? 0) + 1;
    // LCK-1: the two school versions rise in ascending id order, so two
    // transfers of the same pair of schools take the school rows in one
    // order. The result still names the from school and the to school.
    const bumpedVersions = new Map<string, number>();
    for (const schoolId of [input.from_school_id, input.to_school_id].sort()) {
      const fallback = schoolId === input.from_school_id ? fromFallback : toFallback;
      bumpedVersions.set(schoolId, await bumpSchoolVersion(tx, schoolId, fallback));
    }
    const fromSchoolVersion = bumpedVersions.get(input.from_school_id) ?? fromFallback;
    const toSchoolVersion = bumpedVersions.get(input.to_school_id) ?? toFallback;

    await insertAudit(tx, {
      actor,
      action: "person_transferred",
      targetType: "person",
      targetId: input.person_id,
      schoolId: input.to_school_id,
      reason: input.reason,
      at: nowIso,
      metadata: {
        from_school_id: input.from_school_id,
        to_school_id: input.to_school_id,
        day: input.day,
        role: liveOldMemberships[0]?.role ?? null,
      },
    });

    return {
      person_id: input.person_id,
      day: input.day,
      ended_membership_ids: endedMembershipIds,
      added_membership_ids: addedMembershipIds,
      released_seat_ids: releasedSeatIds,
      assigned_seat_ids: assignedSeatIds,
      from_school_version: fromSchoolVersion,
      to_school_version: toSchoolVersion,
    };
  });
}
