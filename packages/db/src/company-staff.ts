/**
 * The product database access of company staff sign-in. `@reading-advantage/auth` holds the
 * staff rules and receives this access as a parameter.
 *
 * The principals table is named in SQL text, as in the Company Identity migration code.
 */
import { and, eq, sql, type AnyColumn, type SQL } from "drizzle-orm";
import type { PostgresJsDatabase } from "drizzle-orm/postgres-js";

import * as schema from "./schema/index.js";

/** A client that runs SQL text with `$n` parameters inside one transaction. */
export interface CompanyStaffSqlClient {
  query(text: string, params?: unknown[]): Promise<{ rows: unknown[] }>;
}

/** The local rows of one company account in one application. */
export interface CompanyStaffSessionRow {
  readonly localUserId: string;
  /** Absent when the principal has no user row. */
  readonly user?: {
    readonly username: string;
    readonly name: string | null;
    readonly xp: number;
    readonly level: number;
    readonly cefrLevel: string;
  };
}

/**
 * Gives the staff rules their access to the product database.
 * @param db The product database.
 * @returns The transaction for the staff writes and the read of the session check.
 */
export function companyStaffStore(db: PostgresJsDatabase<typeof schema>) {
  return {
    /**
     * Runs statements in one transaction.
     * @param work The statements of the transaction.
     * @returns The result of the work.
     */
    transaction<T>(work: (client: CompanyStaffSqlClient) => Promise<T>): Promise<T> {
      return db.transaction((tx) =>
        work({
          async query(text, params = []) {
            // The split leaves SQL text at even positions and parameter numbers at odd ones.
            const chunks = text
              .split(/\$(\d+)/)
              .map((part, index) => (index % 2 ? sql`${params[Number(part) - 1]}` : sql.raw(part)));
            const result = (await tx.execute(sql.join(chunks))) as unknown;
            return { rows: Array.isArray(result) ? result : (result as { rows: unknown[] }).rows };
          },
        }),
      );
    },

    /**
     * Reads the local staff row of a company account.
     * @param applicationKey The application of the session.
     * @param companyAccountId The company account.
     * @returns The row, or null when the account has no principal in the application.
     */
    async findSessionUser(
      applicationKey: string,
      companyAccountId: string,
    ): Promise<CompanyStaffSessionRow | null> {
      const [principal] = await db
        .select({ localUserId: sql<string>`local_user_id` })
        .from(sql`company_product_principals`)
        .where(
          and(
            sql`application_key = ${applicationKey}`,
            sql`company_account_id = ${companyAccountId}`,
          ),
        )
        .limit(1);
      // A user row without a principal belongs to no company account, so it is not read.
      if (!principal) return null;
      const { users } = schema;
      const [user] = await db
        .select({
          username: users.username,
          name: users.name,
          xp: users.xp,
          level: users.level,
          cefrLevel: users.cefrLevel,
        })
        .from(users)
        .where(eq(users.id, principal.localUserId))
        .limit(1);
      return { localUserId: principal.localUserId, user };
    },
  };
}

/**
 * Builds the condition that leaves staff out of a total of users.
 * @param applicationKey The application of the total.
 * @param userIdColumn The column that holds the local user ID in the query.
 * @returns A condition that is true for a user with no staff principal in the application.
 */
export function staffUserExclusion(
  applicationKey: string,
  userIdColumn: AnyColumn = schema.users.id,
): SQL {
  return sql`not exists (
    select 1 from company_product_principals
     where company_product_principals.local_user_id = ${userIdColumn}
       and company_product_principals.application_key = ${applicationKey}
  )`;
}
