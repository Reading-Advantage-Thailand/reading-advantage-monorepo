import { sql } from "drizzle-orm";
import {
  check,
  date,
  foreignKey,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { directoryLicenceStatusEnum, directorySubjectEnum } from "./enums.js";
import { directoryPeople } from "./people.js";
import { directorySchools } from "./schools.js";

/**
 * One licence of one school for one subject and one term.
 *
 * The row holds the seat count of the term. Staff set the term key (Q8).
 *
 * REL-3: `(school_id, subject, term_key)` is unique among licences that are
 * not `cancelled`. The partial unique index below enforces that part. The
 * date ranges of such licences of one school and subject never overlap, both
 * ends included. Drizzle cannot express an exclusion constraint, so the
 * migration of track 3 carries this SQL and the domain writer enforces it:
 *
 *   ALTER TABLE licences ADD CONSTRAINT licences_term_no_overlap
 *     EXCLUDE USING gist (
 *       school_id WITH =,
 *       subject WITH =,
 *       daterange(starts_on, ends_on, '[]') WITH &&
 *     ) WHERE (status <> 'cancelled');
 *
 * The exclusion needs `CREATE EXTENSION IF NOT EXISTS btree_gist`.
 *
 * REL-4: a change that cancels or shortens a licence, or lowers `seat_count`,
 * takes the licence lock. The directory refuses a `seat_count` below the live
 * seats. A cancel sets `released_at` on every unreleased seat of the licence in
 * the same transaction (SEAT-4). The seat rows stay as history.
 *
 * REL-4 (the seat count against the live seats) is a domain rule under the
 * licence lock of LCK-1. SEAT-2 (the `licence_full` refusal) compares the count
 * to the live seat rows too. No check can hold either rule.
 */
export const directoryLicences = pgTable(
  "licences",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => directorySchools.id),
    subject: directorySubjectEnum("subject").notNull(),
    termKey: text("term_key").notNull(),
    seatCount: integer("seat_count").default(0).notNull(),
    startsOn: date("starts_on").notNull(),
    endsOn: date("ends_on").notNull(),
    status: directoryLicenceStatusEnum("status").default("active").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    // REL-1: the target of the composite foreign key of one seat.
    uniqueIndex("directory_licences_id_school_subject_term_unique").on(
      table.id,
      table.schoolId,
      table.subject,
      table.termKey,
    ),
    // REL-3: one live licence per school, subject and term.
    uniqueIndex("directory_licences_school_subject_term_unique")
      .on(table.schoolId, table.subject, table.termKey)
      .where(sql`${table.status} <> 'cancelled'`),
    index("directory_licences_school_id_idx").on(table.schoolId),
    index("directory_licences_subject_idx").on(table.subject, table.termKey),
    // ACC-7: a licence is live between two days, both included.
    check(
      "directory_licences_date_bounds_check",
      sql`${table.endsOn} >= ${table.startsOn}`,
    ),
    // A seat count is never negative; SEAT-2 and REL-4 compare it to the seats.
    check("directory_licences_seat_count_check", sql`${table.seatCount} >= 0`),
  ],
);

/**
 * One named seat of one student for one subject and one term.
 *
 * The row is free while the release time is null. One student holds one seat
 * per subject and term (SEAT-1). The partial unique index below keeps one
 * active seat per student, subject, and term. A released row leaves the index,
 * so a replacement licence can give the same seat again (SEAT-7).
 *
 * SEAT-4: a seat is held for a subject. Ending one English program row keeps
 * the English seat while another live student row covers an English program.
 * Ending the last one releases the seat. This rule is a domain rule, because it
 * reads the other membership rows.
 *
 * REL-1: `(licence_id, school_id, subject, term_key)` is a composite foreign
 * key to `licences (id, school_id, subject, term_key)`. A seat never names a
 * school, subject or term other than its licence.
 *
 * REL-2 (the holder is an active person of the seat school with a live
 * STUDENT membership) is an assignment-time rule. It stays in the domain
 * function because a released seat keeps the school of its history.
 */
export const directoryLicenceSeats = pgTable(
  "licence_seats",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => directorySchools.id),
    licenceId: uuid("licence_id").notNull(),
    personId: text("person_id")
      .notNull()
      .references(() => directoryPeople.id, { onDelete: "cascade" }),
    subject: directorySubjectEnum("subject").notNull(),
    termKey: text("term_key").notNull(),
    assignedAt: timestamp("assigned_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    releasedAt: timestamp("released_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    foreignKey({
      name: "directory_licence_seats_licence_fk",
      columns: [table.licenceId, table.schoolId, table.subject, table.termKey],
      foreignColumns: [
        directoryLicences.id,
        directoryLicences.schoolId,
        directoryLicences.subject,
        directoryLicences.termKey,
      ],
    }).onDelete("cascade"),
    uniqueIndex("directory_licence_seats_active_unique")
      .on(table.personId, table.subject, table.termKey)
      .where(sql`${table.releasedAt} is null`),
    index("directory_licence_seats_school_id_idx").on(table.schoolId),
    index("directory_licence_seats_licence_id_idx").on(table.licenceId),
    // SEAT-4: a seat is released at or after its assignment.
    check(
      "directory_licence_seats_release_bounds_check",
      sql`${table.releasedAt} is null or ${table.releasedAt} >= ${table.assignedAt}`,
    ),
  ],
);
