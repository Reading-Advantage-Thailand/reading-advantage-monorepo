import { and, eq, isNull, ne } from "drizzle-orm";
import {
  directoryLicenceChangeRequestSchema,
  directoryLicenceCreateRequestSchema,
  type DirectoryActor,
  type DirectoryLicenceRefusal,
  type DirectoryLicenceWriteResult,
} from "@reading-advantage/types/directory";
import {
  directoryLicences,
  directoryLicenceSeats,
} from "@reading-advantage/db/directory/schema";
import {
  assertSystemWriter,
  bumpSchoolVersion,
  dayRangesOverlap,
  insertAudit,
  insertValues,
  requireSchoolScope,
  toLicenceRow,
  toSeatRow,
  updateValues,
  type DirectoryDb,
  type DirectoryDrizzle,
  type DirectoryRow,
} from "./rules.js";

/** The columns of a licence row. */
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

/**
 * Creates one licence of a school (REL-3, SYN-1, LCK-1).
 * @param params The database `{ db }`, the `SYSTEM` `{ actor }` and the create request `{ input }`.
 * @returns The licence write result or a refusal (`licence_term_exists`, `licence_overlap`).
 * @throws {DirectoryPermissionError} When the actor is not `SYSTEM`.
 */
export async function createLicence(params: {
  db: DirectoryDb;
  actor: DirectoryActor;
  input: unknown;
}): Promise<DirectoryLicenceWriteResult | DirectoryLicenceRefusal> {
  const input = directoryLicenceCreateRequestSchema.parse(params.input);
  const schoolId = requireSchoolScope(directoryLicences, input.school_id);
  assertSystemWriter(params.actor);
  const db = params.db as DirectoryDrizzle;

  return db.transaction(async (tx) => {
    const existing = ((await tx
      .select(licenceProjection)
      .from(directoryLicences)
      .where(eq(directoryLicences.schoolId, schoolId))
      .for("update")) as DirectoryRow[]).map(toLicenceRow);
    const live = existing.filter((row) => row.status !== "cancelled");

    const sameTerm = live.find(
      (row) => row.subject === input.subject && row.term_key === input.term_key,
    );
    if (sameTerm) return { reason: "licence_term_exists" as const, licence_id: sameTerm.id };
    const overlapping = live.find(
      (row) =>
        row.subject === input.subject &&
        dayRangesOverlap(row.starts_on, row.ends_on, input.starts_on, input.ends_on),
    );
    if (overlapping) return { reason: "licence_overlap" as const, licence_id: overlapping.id };

    const inserted = await tx
      .insert(directoryLicences)
      .values(
        insertValues(directoryLicences, {
          school_id: schoolId,
          subject: input.subject,
          term_key: input.term_key,
          seat_count: input.seat_count,
          starts_on: input.starts_on,
          ends_on: input.ends_on,
          status: "active",
        }),
      )
      .returning({ id: directoryLicences.id });
    const licenceId = String(inserted[0]?.id);
    const schoolVersion = await bumpSchoolVersion(tx, schoolId);
    await insertAudit(tx, {
      actor: params.actor,
      action: "licence_created",
      targetType: "licence",
      targetId: licenceId,
      schoolId,
      metadata: {
        subject: input.subject,
        term_key: input.term_key,
        seat_count: input.seat_count,
        starts_on: input.starts_on,
        ends_on: input.ends_on,
      },
    });

    return {
      licence_id: licenceId,
      seat_count: input.seat_count,
      starts_on: input.starts_on,
      ends_on: input.ends_on,
      status: "active",
      school_version: schoolVersion,
    };
  });
}

/**
 * Changes or cancels one licence (REL-3, REL-4, SEAT-4, SYN-1).
 *
 * A cancel releases every unreleased seat of the licence in the same
 * transaction, writes one audit row per released seat, and keeps the seat rows.
 * @param params The database `{ db }`, the `SYSTEM` `{ actor }` and the change request `{ input }`.
 * @returns The licence write result or a refusal.
 * @throws {DirectoryPermissionError} When the actor is not `SYSTEM`.
 */
export async function changeLicence(params: {
  db: DirectoryDb;
  actor: DirectoryActor;
  input: unknown;
}): Promise<DirectoryLicenceWriteResult | DirectoryLicenceRefusal> {
  const input = directoryLicenceChangeRequestSchema.parse(params.input);
  assertSystemWriter(params.actor);
  const db = params.db as DirectoryDrizzle;
  const nowIso = new Date().toISOString();

  return db.transaction(async (tx) => {
    const foundRows = (await tx
      .select(licenceProjection)
      .from(directoryLicences)
      .where(eq(directoryLicences.id, input.licence_id))
      .for("update")) as DirectoryRow[];
    const found = foundRows[0];
    if (!found) return { reason: "licence_not_found" as const, licence_id: input.licence_id };
    const licence = toLicenceRow(found);
    const schoolId = requireSchoolScope(directoryLicences, licence.school_id);

    const siblings = ((await tx
      .select(licenceProjection)
      .from(directoryLicences)
      .where(
        and(
          eq(directoryLicences.schoolId, schoolId),
          eq(directoryLicences.subject, licence.subject),
          ne(directoryLicences.id, licence.id),
        ),
      )) as DirectoryRow[]).map(toLicenceRow);

    const liveSeats = ((await tx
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
          eq(directoryLicenceSeats.licenceId, licence.id),
          isNull(directoryLicenceSeats.releasedAt),
        ),
      )) as DirectoryRow[]).map(toSeatRow);

    const nextEndsOn = input.ends_on ?? licence.ends_on;
    if (nextEndsOn < licence.starts_on) {
      return { reason: "licence_overlap" as const, licence_id: licence.id };
    }
    if (input.ends_on !== null && licence.status !== "cancelled" && input.status !== "cancelled") {
      const overlapping = siblings.find(
        (row) =>
          row.status !== "cancelled" &&
          dayRangesOverlap(row.starts_on, row.ends_on, licence.starts_on, nextEndsOn),
      );
      if (overlapping) return { reason: "licence_overlap" as const, licence_id: overlapping.id };
    }
    if (input.seat_count !== null && input.seat_count < liveSeats.length) {
      return { reason: "seat_count_below_live_seats" as const, licence_id: licence.id };
    }

    const nextStatus = input.status ?? licence.status;
    const nextSeatCount = input.seat_count ?? licence.seat_count;
    await tx
      .update(directoryLicences)
      .set(
        updateValues(tx, directoryLicences, {
          status: nextStatus,
          ends_on: nextEndsOn,
          seat_count: nextSeatCount,
          updated_at: nowIso,
        }),
      )
      .where(eq(directoryLicences.id, licence.id));

    if (input.status === "cancelled" && licence.status !== "cancelled") {
      for (const seat of liveSeats) {
        await tx
          .update(directoryLicenceSeats)
          .set(updateValues(tx, directoryLicenceSeats, { released_at: nowIso }))
          .where(eq(directoryLicenceSeats.id, seat.id));
        await insertAudit(tx, {
          actor: params.actor,
          action: "seat_released",
          targetType: "licence_seat",
          targetId: seat.id,
          schoolId,
          reason: "licence_cancelled",
          at: nowIso,
          metadata: { person_id: seat.person_id, licence_id: licence.id, subject: seat.subject },
        });
      }
    }

    const schoolVersion = await bumpSchoolVersion(tx, schoolId);
    await insertAudit(tx, {
      actor: params.actor,
      action: nextStatus === "cancelled" ? "licence_cancelled" : "licence_updated",
      targetType: "licence",
      targetId: licence.id,
      schoolId,
      at: nowIso,
      metadata: {
        subject: licence.subject,
        term_key: licence.term_key,
        seat_count: nextSeatCount,
        ends_on: nextEndsOn,
      },
    });

    return {
      licence_id: licence.id,
      seat_count: nextSeatCount,
      starts_on: licence.starts_on,
      ends_on: nextEndsOn,
      status: nextStatus,
      school_version: schoolVersion,
    };
  });
}
