import {
  date,
  index,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { directoryProgramEnum, directoryRoleEnum } from "./enums.js";
import { directoryPeople } from "./people.js";
import { directorySchools } from "./schools.js";

/**
 * One membership of one person in one school.
 *
 * The row gives one role for one program, or for all programs when the
 * program is null (MEM-2). An ended or revoked row never counts.
 */
export const directoryMemberships = pgTable(
  "memberships",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    personId: text("person_id")
      .notNull()
      .references(() => directoryPeople.id, { onDelete: "cascade" }),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => directorySchools.id),
    program: directoryProgramEnum("program"),
    role: directoryRoleEnum("role").notNull(),
    startsOn: date("starts_on").notNull(),
    endsOn: date("ends_on"),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("directory_memberships_person_id_idx").on(table.personId),
    index("directory_memberships_school_id_idx").on(table.schoolId),
    index("directory_memberships_active_idx").on(
      table.personId,
      table.schoolId,
      table.program,
    ),
  ],
);
