import { bigint, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { directorySchoolStatusEnum } from "./enums.js";

/**
 * One school of the directory.
 *
 * The row carries the version that SYN-1 raises on every write. The table has
 * no school id because the row is the school itself.
 */
export const directorySchools = pgTable("schools", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  district: text("district"),
  province: text("province"),
  country: text("country").default("Thailand").notNull(),
  version: bigint("version", { mode: "number" }).default(0).notNull(),
  status: directorySchoolStatusEnum("status").default("active").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});
