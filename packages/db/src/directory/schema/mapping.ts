import { sql } from "drizzle-orm";
import {
  check,
  index,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import {
  directoryIdMapKindEnum,
  directoryProgramEnum,
  directoryUsernameClaimKindEnum,
} from "./enums.js";
import { directoryPeople } from "./people.js";
import { directorySchools } from "./schools.js";

/**
 * One local id of one program and its directory id (MOD-5, MOD-7, MOD-8).
 *
 * The key is the kind, the program and the local id. The kind is `person`,
 * `school` or `class`. A person, a school and a class have their own kind.
 * Equal ids give a row that says so.
 *
 * MOD-5: the unique index on `(kind, program, directory_id)` gives one local id
 * for each directory id in each program. So the map pairs the two ids one to
 * one.
 *
 * MOD-7: the sync writes the map row first and then reads it back, all in one
 * transaction. This SQL is the write:
 *
 *   INSERT INTO program_id_map (kind, program, local_id, directory_id, school_id)
 *     VALUES ($1, $2, $3, $4, $5)
 *     ON CONFLICT (kind, program, directory_id) DO NOTHING;
 *
 * MOD-8: only a staff decision links an existing local row. `linkLocalRow`
 * refuses a second local row for one directory id with
 * `local_id_already_mapped`. The unique index is its final guard.
 */
export const directoryProgramIdMap = pgTable(
  "program_id_map",
  {
    kind: directoryIdMapKindEnum("kind").notNull(),
    program: directoryProgramEnum("program").notNull(),
    localId: text("local_id").notNull(),
    directoryId: text("directory_id").notNull(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => directorySchools.id),
    state: text("state").default("mapped").notNull(),
    mappedAt: timestamp("mapped_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    primaryKey({
      name: "program_id_map_pkey",
      columns: [table.kind, table.program, table.localId],
    }),
    // MOD-5: one local id for each directory id in each program.
    uniqueIndex("program_id_map_kind_program_directory_id_unique").on(
      table.kind,
      table.program,
      table.directoryId,
    ),
    index("program_id_map_school_id_idx").on(table.schoolId),
    // MOD-5: both ids are stored ids and never empty.
    check(
      "program_id_map_local_id_check",
      sql`char_length(${table.localId}) between 1 and 128`,
    ),
    check(
      "program_id_map_directory_id_check",
      sql`char_length(${table.directoryId}) between 1 and 128`,
    ),
  ],
);

/**
 * One username claim of one program (USR-1, USR-8).
 *
 * The key is the canonical username and the program. A claim names a directory
 * person, or a local id that the move has not resolved yet. The mirror job
 * fills this table each hour in school hours until the program moves.
 *
 * `kind` is `person` when `person_id` is present, and `local` when `local_id`
 * is present. The checks keep exactly one owner and keep it equal to `kind`.
 */
export const directoryUsernameClaims = pgTable(
  "username_claims",
  {
    canonical: text("canonical").notNull(),
    program: directoryProgramEnum("program").notNull(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => directorySchools.id),
    personId: text("person_id").references(() => directoryPeople.id, {
      onDelete: "cascade",
    }),
    localId: text("local_id"),
    kind: directoryUsernameClaimKindEnum("kind").notNull(),
    claimedAt: timestamp("claimed_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    primaryKey({
      name: "username_claims_pkey",
      columns: [table.canonical, table.program],
    }),
    index("username_claims_school_id_idx").on(table.schoolId),
    index("username_claims_person_id_idx").on(table.personId),
    // USR-1, USR-8: one owner per claim.
    check(
      "username_claims_one_owner_check",
      sql`(${table.personId} is null) <> (${table.localId} is null)`,
    ),
    check(
      "username_claims_kind_owner_check",
      sql`(${table.kind} = 'person') = (${table.personId} is not null)`,
    ),
  ],
);
