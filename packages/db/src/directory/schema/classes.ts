import {
  boolean,
  char,
  date,
  index,
  integer,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { directoryClassMemberRoleEnum } from "./enums.js";
import { directoryPeople } from "./people.js";
import { directorySchools } from "./schools.js";

/**
 * One class of one school.
 *
 * Every program uses the same class row. The class code opens the class for
 * the signed in teacher until the code expires.
 */
export const directoryClasses = pgTable(
  "classes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => directorySchools.id),
    name: text("name").notNull(),
    // CLS-1: every class has one owner. A change archives or reassigns it.
    // PRV-6 step 2: a person deletion sets this column to the successor. The
    // successor comes from the request field `successor_person_id`, which may
    // be null. The request is refused with `successor_required` while an
    // archived class of the person has no successor.
    teacherId: text("teacher_id")
      .notNull()
      .references(() => directoryPeople.id),
    grade: integer("grade"),
    archived: boolean("archived").default(false).notNull(),
    classCode: text("class_code"),
    codeExpiresAt: timestamp("code_expires_at", { withTimezone: true }),
    picturePasswordEnabled: boolean("picture_password_enabled")
      .default(true)
      .notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("directory_classes_class_code_unique").on(table.classCode),
    index("directory_classes_school_id_idx").on(table.schoolId),
    index("directory_classes_teacher_id_idx").on(table.teacherId),
  ],
);

/**
 * One member of one class.
 *
 * The key is the class id and the person id. The row holds the school id so
 * the tenant scope can filter it (MOD-3).
 */
export const directoryClassMembers = pgTable(
  "class_members",
  {
    classId: uuid("class_id")
      .notNull()
      .references(() => directoryClasses.id, { onDelete: "cascade" }),
    personId: text("person_id")
      .notNull()
      .references(() => directoryPeople.id, { onDelete: "cascade" }),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => directorySchools.id),
    role: directoryClassMemberRoleEnum("role").notNull(),
    joinedOn: date("joined_on").defaultNow().notNull(),
    endsOn: date("ends_on"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    primaryKey({
      name: "class_members_pkey",
      columns: [table.classId, table.personId],
    }),
    index("directory_class_members_school_id_idx").on(table.schoolId),
    index("directory_class_members_person_id_idx").on(table.personId),
  ],
);

/**
 * One open class code session of one class.
 *
 * The row holds the hash of the code, so the code never enters a log. The
 * session ends when it expires or when the teacher closes it.
 */
export const directoryClassLoginSessions = pgTable(
  "class_login_sessions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => directorySchools.id),
    classId: uuid("class_id")
      .notNull()
      .references(() => directoryClasses.id, { onDelete: "cascade" }),
    teacherId: text("teacher_id")
      .notNull()
      .references(() => directoryPeople.id),
    codeHash: char("code_hash", { length: 64 }).notNull(),
    startsAt: timestamp("starts_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    closedAt: timestamp("closed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("directory_class_login_sessions_code_hash_unique").on(
      table.codeHash,
    ),
    index("directory_class_login_sessions_class_id_idx").on(table.classId),
  ],
);
