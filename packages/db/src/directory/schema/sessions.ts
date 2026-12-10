import { sql } from "drizzle-orm";
import {
  char,
  check,
  index,
  integer,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import {
  directoryAuthStrengthEnum,
  directoryProgramEnum,
  directoryRateLimitKindEnum,
} from "./enums.js";
import { directoryClasses, directoryClassLoginSessions } from "./classes.js";
import { directoryPeople } from "./people.js";
import { directorySchools } from "./schools.js";

/**
 * One session of one person.
 *
 * The table holds no raw token (SES-2). The token hash is the SHA-256 hex
 * value of the token, and the column is unique.
 *
 * The active school is the school of the request (ACC-5). A `code_only`
 * session also names its class, its class login and its origin program
 * (SES-14). The check below keeps those three fields present for a
 * `code_only` row and free for a `full` row.
 */
export const directorySessions = pgTable(
  "sessions",
  {
    id: text("id").primaryKey(),
    tokenHash: char("token_hash", { length: 64 }).notNull(),
    personId: text("person_id")
      .notNull()
      .references(() => directoryPeople.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    authStrength: directoryAuthStrengthEnum("auth_strength")
      .default("full")
      .notNull(),
    idleTimeoutSeconds: integer("idle_timeout_seconds"),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true }),
    originProgram: directoryProgramEnum("origin_program"),
    activeSchoolId: uuid("active_school_id").references(
      () => directorySchools.id,
    ),
    classId: uuid("class_id").references(() => directoryClasses.id, {
      onDelete: "cascade",
    }),
    classLoginSessionId: uuid("class_login_session_id").references(
      () => directoryClassLoginSessions.id,
      { onDelete: "cascade" },
    ),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("sessions_token_hash_unique").on(table.tokenHash),
    index("sessions_person_id_idx").on(table.personId),
    index("sessions_expires_at_idx").on(table.expiresAt),
    index("sessions_active_school_id_idx").on(table.activeSchoolId),
    index("sessions_class_id_idx").on(table.classId),
    // SES-14: a code_only session names its class, class login and program.
    check(
      "sessions_code_only_scope_check",
      sql`${table.authStrength} <> 'code_only' or (${table.classId} is not null and ${table.classLoginSessionId} is not null and ${table.originProgram} is not null)`,
    ),
  ],
);

/**
 * One login rate limit bucket.
 *
 * The key is the identifier and the kind. The username and the IP address
 * count as two buckets (SES-10).
 */
export const directoryLoginRateLimits = pgTable(
  "login_rate_limits",
  {
    identifier: text("identifier").notNull(),
    kind: directoryRateLimitKindEnum("kind").notNull(),
    failedCount: integer("failed_count").default(0).notNull(),
    windowStart: timestamp("window_start", { withTimezone: true })
      .defaultNow()
      .notNull(),
    lastAttemptAt: timestamp("last_attempt_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    primaryKey({
      name: "login_rate_limits_pkey",
      columns: [table.identifier, table.kind],
    }),
  ],
);
