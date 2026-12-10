import { sql } from "drizzle-orm";
import {
  date,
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
    index("directory_licences_school_id_idx").on(table.schoolId),
    index("directory_licences_subject_idx").on(table.subject, table.termKey),
  ],
);

/**
 * One named seat of one student for one subject and one term.
 *
 * The row is free while the release time is null. One student holds one seat
 * per subject and term (SEAT-1). The index keeps one active seat per student,
 * subject, and term.
 */
export const directoryLicenceSeats = pgTable(
  "licence_seats",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => directorySchools.id),
    licenceId: uuid("licence_id")
      .notNull()
      .references(() => directoryLicences.id, { onDelete: "cascade" }),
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
    uniqueIndex("directory_licence_seats_active_unique")
      .on(table.personId, table.subject, table.termKey)
      .where(sql`${table.releasedAt} is null`),
    index("directory_licence_seats_school_id_idx").on(table.schoolId),
    index("directory_licence_seats_licence_id_idx").on(table.licenceId),
  ],
);
