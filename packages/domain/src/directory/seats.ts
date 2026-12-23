import { and, eq, isNull, sql } from "drizzle-orm";
import {
  directorySeatReleaseRequestSchema,
  directorySeatRequestSchema,
  type DirectoryActor,
  type DirectorySeatRefusal,
  type DirectorySeatReleaseResult,
  type DirectorySeatResult,
  type DirectorySubject,
} from "@reading-advantage/types/directory";
import {
  directoryLicences,
  directoryLicenceSeats,
  directoryMemberships,
  directoryPeople,
} from "@reading-advantage/db/directory/schema";
import {
  assertLiveAdminWriter,
  bangkokDayOf,
  insertAudit,
  insertValues,
  requireSchoolScope,
  studentRowsCoverSubject,
  toMembershipRow,
  toSeatRow,
  updateValues,
  type DirectoryDb,
  type DirectoryDrizzle,
  type DirectoryRow,
} from "./rules.js";

/** The columns of the licence read of `assignSeat`. */
const licenceProjection = {
  id: directoryLicences.id,
  school_id: directoryLicences.schoolId,
  subject: directoryLicences.subject,
  term_key: directoryLicences.termKey,
  seat_count: directoryLicences.seatCount,
  starts_on: directoryLicences.startsOn,
  ends_on: directoryLicences.endsOn,
  status: directoryLicences.status,
};

/** The columns of the seat reads. */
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
 * Builds one seat refusal (SEAT-2).
 * @param reason The refusal reason.
 * @param seatId The held seat id, or null.
 * @param seatCount The licence seat count, or null.
 * @param usedSeats The live seats of the licence, or null.
 * @returns The seat refusal.
 */
function refusal(
  reason: DirectorySeatRefusal["reason"],
  seatId: string | null = null,
  seatCount: number | null = null,
  usedSeats: number | null = null,
): DirectorySeatRefusal {
  return { seat_id: seatId, reason, seat_count: seatCount, used_seats: usedSeats };
}

/**
 * Assigns one seat to an eligible student in one transaction (SEAT-1 to SEAT-5, REL-1, REL-2).
 *
 * The transaction locks the person row first and the licence row second (LCK-1).
 * The checks run in the order of SEAT-2. A repeat request for a held seat
 * returns it with `already_held: true` and writes nothing.
 * @param params The database `{ db }`, the `{ actor }` and the seat request `{ input }`.
 * @returns The seat result or a seat refusal.
 * @throws {DirectoryPermissionError} When the actor is not `SYSTEM` or an `ADMIN` of the school.
 */
export async function assignSeat(params: {
  db: DirectoryDb;
  actor: DirectoryActor;
  input: unknown;
}): Promise<DirectorySeatResult | DirectorySeatRefusal> {
  const input = directorySeatRequestSchema.parse(params.input);
  const schoolId = requireSchoolScope(directoryLicenceSeats, input.school_id);
  const db = params.db as DirectoryDrizzle;
  await assertLiveAdminWriter(db, params.actor, schoolId);
  const actor = params.actor;
  const now = new Date();
  const nowIso = now.toISOString();
  const day = bangkokDayOf(now);
  const atMs = now.getTime();

  return db.transaction(async (tx) => {
    const holders = (await tx
      .select({
        person: {
          id: directoryPeople.id,
          school_id: directoryPeople.schoolId,
          status: directoryPeople.status,
        },
        memberships: sql<DirectoryRow[]>`coalesce((
          select jsonb_agg(jsonb_build_object(
            'id', m.id,
            'person_id', m.person_id,
            'school_id', m.school_id,
            'program', m.program,
            'role', m.role,
            'starts_on', m.starts_on,
            'ends_on', m.ends_on,
            'revoked_at', m.revoked_at
          ))
          from ${directoryMemberships} m
          where m.person_id = ${input.person_id} and m.school_id = ${schoolId}
        ), '[]'::jsonb)`,
      })
      .from(directoryPeople)
      .where(eq(directoryPeople.id, input.person_id))
      .for("update")) as Array<{ person: DirectoryRow; memberships: DirectoryRow[] }>;
    const holder = holders[0];

    const licences = (await tx
      .select(licenceProjection)
      .from(directoryLicences)
      .where(
        and(
          eq(directoryLicences.schoolId, schoolId),
          eq(directoryLicences.subject, input.subject),
          eq(directoryLicences.termKey, input.term_key),
        ),
      )
      .for("update")) as DirectoryRow[];
    const licence = licences[0] ?? null;

    const ownSeats = ((await tx
      .select(seatProjection)
      .from(directoryLicenceSeats)
      .where(
        and(
          eq(directoryLicenceSeats.personId, input.person_id),
          eq(directoryLicenceSeats.subject, input.subject),
          eq(directoryLicenceSeats.termKey, input.term_key),
          isNull(directoryLicenceSeats.releasedAt),
        ),
      )) as DirectoryRow[]).map(toSeatRow);

    const liveSeats = ((await tx
      .select(seatProjection)
      .from(directoryLicenceSeats)
      .where(
        licence
          ? and(
              eq(directoryLicenceSeats.licenceId, String(licence.id)),
              isNull(directoryLicenceSeats.releasedAt),
            )
          : sql`false`,
      )) as DirectoryRow[]).map(toSeatRow);

    const person = holder?.person;
    const memberships = (holder?.memberships ?? []).map(toMembershipRow);
    const isStudent =
      person?.status === "active" &&
      person.school_id === schoolId &&
      studentRowsCoverSubject(memberships, input.subject, day, atMs);
    if (!isStudent) return refusal("person_not_a_student");
    if (!licence) return refusal("licence_missing");
    if (licence.status !== "active") {
      return refusal("licence_inactive", null, Number(licence.seat_count), liveSeats.length);
    }
    const startsOn = String(licence.starts_on).slice(0, 10);
    const endsOn = String(licence.ends_on).slice(0, 10);
    if (day < startsOn || day > endsOn) {
      return refusal("licence_out_of_term", null, Number(licence.seat_count), liveSeats.length);
    }

    const held = ownSeats[0];
    if (held) {
      if (held.licence_id === String(licence.id)) {
        return {
          seat_id: held.id,
          person_id: input.person_id,
          school_id: schoolId,
          licence_id: held.licence_id,
          subject: input.subject as DirectorySubject,
          term_key: input.term_key,
          assigned_at: held.assigned_at,
          already_held: true,
        };
      }
      return refusal(
        "seat_held",
        held.id,
        Number(licence.seat_count),
        liveSeats.length,
      );
    }
    if (liveSeats.length >= Number(licence.seat_count)) {
      return refusal("licence_full", null, Number(licence.seat_count), liveSeats.length);
    }

    const inserted = await tx
      .insert(directoryLicenceSeats)
      .values(
        insertValues(directoryLicenceSeats, {
          school_id: String(licence.school_id),
          licence_id: String(licence.id),
          person_id: input.person_id,
          subject: input.subject,
          term_key: input.term_key,
          assigned_at: nowIso,
        }),
      )
      .returning({ id: directoryLicenceSeats.id });
    const seatId = String(inserted[0]?.id);
    await insertAudit(tx, {
      actor,
      action: "seat_assigned",
      targetType: "licence_seat",
      targetId: seatId,
      schoolId,
      at: nowIso,
      metadata: {
        person_id: input.person_id,
        licence_id: String(licence.id),
        subject: input.subject,
        term_key: input.term_key,
      },
    });

    return {
      seat_id: seatId,
      person_id: input.person_id,
      school_id: schoolId,
      licence_id: String(licence.id),
      subject: input.subject,
      term_key: input.term_key,
      assigned_at: nowIso,
      already_held: false,
    };
  });
}

/**
 * Releases one seat and keeps its history (SEAT-4).
 * @param params The database `{ db }`, the `{ actor }` and the release request `{ input }`.
 * @returns The release result or `seat_not_found`.
 * @throws {DirectoryPermissionError} When the actor may not release the seat.
 */
export async function releaseSeat(params: {
  db: DirectoryDb;
  actor: DirectoryActor;
  input: unknown;
}): Promise<DirectorySeatReleaseResult | { seat_id: string; reason: "seat_not_found" }> {
  const input = directorySeatReleaseRequestSchema.parse(params.input);
  const db = params.db as DirectoryDrizzle;
  const actor = params.actor;
  const nowIso = new Date().toISOString();

  return db.transaction(async (tx) => {
    const rows = (await tx
      .select(seatProjection)
      .from(directoryLicenceSeats)
      .where(eq(directoryLicenceSeats.id, input.seat_id))
      .for("update")) as DirectoryRow[];
    const found = rows[0];
    if (!found) return { seat_id: input.seat_id, reason: "seat_not_found" as const };
    const seat = toSeatRow(found);
    await assertLiveAdminWriter(tx, actor, seat.school_id);
    if (seat.released_at !== null) {
      return { seat_id: seat.id, released_at: seat.released_at, already_released: true };
    }

    await tx
      .update(directoryLicenceSeats)
      .set(updateValues(tx, directoryLicenceSeats, { released_at: nowIso }))
      .where(eq(directoryLicenceSeats.id, seat.id));
    await insertAudit(tx, {
      actor,
      action: "seat_released",
      targetType: "licence_seat",
      targetId: seat.id,
      schoolId: seat.school_id,
      reason: input.reason,
      at: nowIso,
      metadata: { person_id: seat.person_id, licence_id: seat.licence_id, subject: seat.subject },
    });
    return { seat_id: seat.id, released_at: nowIso, already_released: false };
  });
}
