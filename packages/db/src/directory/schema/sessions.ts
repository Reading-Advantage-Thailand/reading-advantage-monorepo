import {
  char,
  index,
  integer,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { directoryAuthStrengthEnum, directoryRateLimitKindEnum } from "./enums.js";
import { directoryPeople } from "./people.js";

/**
 * One session of one person.
 *
 * The table holds no raw token (SES-2). The token hash is the SHA-256 hex
 * value of the token, and the column is unique.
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
    originProgram: text("origin_program"),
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
