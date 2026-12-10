import { sql } from "drizzle-orm";
import {
  index,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { directoryPersonStatusEnum } from "./enums.js";
import { directorySchools } from "./schools.js";

/**
 * One person of the directory.
 *
 * The id equals the program user id of MOD-1, so the id never changes. The
 * school id is the current home school of MOD-2 and never null.
 */
export const directoryPeople = pgTable(
  "people",
  {
    id: text("id").primaryKey(),
    username: text("username").notNull(),
    displayUsername: text("display_username").notNull(),
    name: text("name"),
    email: text("email"),
    image: text("image"),
    emailVerified: timestamp("email_verified", { withTimezone: true }),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => directorySchools.id),
    status: directoryPersonStatusEnum("status").default("active").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("people_username_unique").on(table.username),
    uniqueIndex("people_display_username_unique").on(table.displayUsername),
    // USR-1 compares names in lower case, so the free name check needs one.
    uniqueIndex("people_username_lower_unique").on(sql`lower(${table.username})`),
    index("people_school_id_idx").on(table.schoolId),
  ],
);
