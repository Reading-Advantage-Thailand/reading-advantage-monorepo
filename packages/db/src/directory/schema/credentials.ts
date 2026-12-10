import {
  char,
  index,
  integer,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { directoryPeople } from "./people.js";
import { directorySchools } from "./schools.js";

/**
 * One credential of one person for one provider.
 *
 * The key is the person id and the provider. The hash stays in the database
 * and never enters a contract or a log.
 */
export const directoryCredentials = pgTable(
  "credentials",
  {
    personId: text("person_id")
      .notNull()
      .references(() => directoryPeople.id, { onDelete: "cascade" }),
    provider: text("provider").notNull().default("credential"),
    passwordHash: text("password_hash").notNull(),
    temporaryPasswordIssuedAt: timestamp("temporary_password_issued_at", {
      withTimezone: true,
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    primaryKey({
      name: "credentials_pkey",
      columns: [table.personId, table.provider],
    }),
  ],
);

/**
 * One student credential of one person.
 *
 * The row holds the picture password hash, the failed count, the lock, and the
 * QR card hash. The card hash is unique so one card opens one student.
 */
export const directoryStudentCredentials = pgTable(
  "student_credentials",
  {
    personId: text("person_id")
      .primaryKey()
      .references(() => directoryPeople.id, { onDelete: "cascade" }),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => directorySchools.id),
    pictureHash: text("picture_hash"),
    failedCount: integer("failed_count").default(0).notNull(),
    lockedUntil: timestamp("locked_until", { withTimezone: true }),
    cardTokenHash: char("card_token_hash", { length: 64 }),
    rotatedAt: timestamp("rotated_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("student_credentials_card_token_hash_unique").on(
      table.cardTokenHash,
    ),
    index("student_credentials_school_id_idx").on(table.schoolId),
  ],
);
