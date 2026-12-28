/**
 * The local staff row of a company account. Every function takes the database as a
 * parameter, so an import of this module creates no database client.
 */
import { randomUUID } from "node:crypto";

import { companyProductPrincipals, users } from "@reading-advantage/db/schema";
import type * as schema from "@reading-advantage/db/schema";
import { sql, type AnyColumn, type SQL } from "drizzle-orm";
import { PgDialect } from "drizzle-orm/pg-core";
import type { PostgresJsDatabase } from "drizzle-orm/postgres-js";

import { COMPANY_ORGANIZATION_KEY, findCompanyApplication } from "./applications.js";

/** A `pg`-style client that runs parameterised SQL text, such as PGlite. */
export interface StaffSqlClient {
  query(text: string, params?: unknown[]): Promise<{ rows: unknown[] }>;
}

/** A `pg`-style client that can open a transaction. */
export interface StaffSqlDatabase extends StaffSqlClient {
  transaction<T>(work: (tx: StaffSqlClient) => Promise<T>): Promise<T>;
}

/** The product database that holds the staff rows. */
export type StaffDatabase = PostgresJsDatabase<typeof schema> | StaffSqlDatabase;

/** The role key of a principal that lost its Accounts role. */
const REVOKED_ROLE_KEY = "REVOKED";

/** The username prefix of a staff row. Password sign-in refuses it. */
export const COMPANY_STAFF_USERNAME_PREFIX = "staff-";

/** The company account of one application. */
export interface CompanyStaffAccount {
  readonly applicationKey: string;
  readonly companyAccountId: string;
}

type Row = Record<string, unknown>;
type Run = (statement: SQL) => Promise<Row[]>;

/**
 * Runs statements in one transaction on either database form.
 * @param db The product database.
 * @param work The statements of the transaction.
 * @returns The result of the work.
 */
async function inTransaction<T>(db: StaffDatabase, work: (run: Run) => Promise<T>): Promise<T> {
  if (typeof (db as { query?: unknown }).query === "function") {
    const dialect = new PgDialect();
    return (db as StaffSqlDatabase).transaction((tx) =>
      work(async (statement) => {
        const query = dialect.sqlToQuery(statement);
        return (await tx.query(query.sql, query.params)).rows as Row[];
      }),
    );
  }
  return (db as PostgresJsDatabase<typeof schema>).transaction((tx) =>
    work(async (statement) => {
      const result = (await tx.execute(statement)) as unknown as Row[] | { rows: Row[] };
      return Array.isArray(result) ? result : result.rows;
    }),
  );
}

/** Serializes the writes of one company account in one application until the transaction ends. */
async function lockStaffAccount(run: Run, account: CompanyStaffAccount): Promise<void> {
  const key = `company-staff:${account.applicationKey}:${account.companyAccountId}`;
  await run(sql`select pg_advisory_xact_lock(hashtextextended(${key}, 0))`);
}

/** Writes the audit event of one staff row change. */
async function audit(
  run: Run,
  event: CompanyStaffAccount & {
    readonly action: string;
    readonly localUserId: string;
    readonly actorUserId: string | null;
  },
): Promise<void> {
  await run(sql`
    insert into audit_events (id, actor_user_id, action, target_type, target_id, metadata)
    values (
      ${randomUUID()}, ${event.actorUserId}, ${event.action}, 'user', ${event.localUserId},
      jsonb_build_object(
        'applicationKey', ${event.applicationKey}::text,
        'companyAccountId', ${event.companyAccountId}::text
      )
    )
  `);
}

/** Writes the mapping of one company account to one local user. */
async function insertPrincipal(
  run: Run,
  principal: CompanyStaffAccount & {
    readonly companyOrganizationId: string;
    readonly localUserId: string;
    readonly roleKey: string;
  },
): Promise<void> {
  await run(sql`
    insert into company_product_principals (
      organization_id, organization_key, company_account_id,
      application_key, local_user_id, role_key
    ) values (
      ${principal.companyOrganizationId}, ${COMPANY_ORGANIZATION_KEY}, ${principal.companyAccountId},
      ${principal.applicationKey}, ${principal.localUserId}, ${principal.roleKey}
    )
  `);
}

/**
 * Gives a company account its local staff row. The first call creates the user, the principal,
 * and one audit event. A later call restores a revoked principal and changes no user row.
 * No step reads or matches an email address.
 * @param db The product database.
 * @param input The company account, its organization, and the mapped local role.
 * @returns The ID of the local user.
 * @throws When the local ID or username exists with no principal, or the organization differs.
 */
export async function ensureCompanyStaffUser(
  db: StaffDatabase,
  input: CompanyStaffAccount & {
    readonly companyOrganizationId: string;
    readonly mappedRole: "SYSTEM";
    readonly displayName?: string;
  },
): Promise<{ readonly localUserId: string }> {
  return inTransaction(db, async (run) => {
    await lockStaffAccount(run, input);
    const [principal] = await run(sql`
      select organization_id, local_user_id, role_key from company_product_principals
       where application_key = ${input.applicationKey}
         and company_account_id = ${input.companyAccountId}
       for update
    `);
    if (principal) {
      const localUserId = String(principal.local_user_id);
      if (principal.organization_id !== input.companyOrganizationId) {
        throw new Error("COMPANY_STAFF_ORGANIZATION_MISMATCH");
      }
      if (principal.role_key !== input.mappedRole) {
        await run(sql`
          update company_product_principals
             set role_key = ${input.mappedRole}, updated_at = now()
           where application_key = ${input.applicationKey}
             and company_account_id = ${input.companyAccountId}
        `);
        await audit(run, {
          ...input,
          action: "identity:company-staff-restore",
          localUserId,
          actorUserId: localUserId,
        });
      }
      return { localUserId };
    }

    const localUserId = `${input.applicationKey}:${input.companyAccountId}`;
    const username = `${COMPANY_STAFF_USERNAME_PREFIX}${input.companyAccountId}`;
    // No conflict clause: an existing ID or username stops the call, so no row is taken over.
    await run(sql`
      insert into users (id, username, display_username, name, role)
      values (${localUserId}, ${username}, ${username}, ${input.displayName ?? null}, ${input.mappedRole})
    `);
    await insertPrincipal(run, { ...input, localUserId, roleKey: input.mappedRole });
    await audit(run, {
      ...input,
      action: "identity:company-staff-create",
      localUserId,
      actorUserId: localUserId,
    });
    return { localUserId };
  });
}

/**
 * Marks the principal of a company account that lost its role. The user row does not change.
 * @param db The product database.
 * @param account The company account and the application.
 * @returns Nothing. An account with no principal stays without one.
 */
export async function revokeCompanyStaffPrincipal(
  db: StaffDatabase,
  account: CompanyStaffAccount,
): Promise<void> {
  await inTransaction(db, async (run) => {
    await lockStaffAccount(run, account);
    const [revoked] = await run(sql`
      update company_product_principals
         set role_key = ${REVOKED_ROLE_KEY}, updated_at = now()
       where application_key = ${account.applicationKey}
         and company_account_id = ${account.companyAccountId}
         and role_key <> ${REVOKED_ROLE_KEY}
      returning local_user_id
    `);
    if (revoked) {
      await audit(run, {
        ...account,
        action: "identity:company-staff-revoke",
        localUserId: String(revoked.local_user_id),
        actorUserId: null,
      });
    }
  });
}

/**
 * Links a company account to one existing system row, one time. This is an operator action.
 * The user row does not change.
 * @param db The product database.
 * @param input The company account, its organization, and the existing local user ID.
 * @returns Nothing.
 * @throws When the application is unknown, the row is not a system row with no school and no
 * licence, or either side already has a link in the application.
 */
export async function linkCompanyStaffUser(
  db: StaffDatabase,
  input: CompanyStaffAccount & {
    readonly companyOrganizationId: string;
    readonly localUserId: string;
  },
): Promise<void> {
  const application = findCompanyApplication(input.applicationKey);
  if (!application) throw new Error("COMPANY_STAFF_APPLICATION_UNKNOWN");
  await inTransaction(db, async (run) => {
    await lockStaffAccount(run, input);
    const [user] = await run(sql`
      select role, school_id, license_id,
             exists (select 1 from license_on_users where user_id = users.id) as has_licence
        from users
       where id = ${input.localUserId}
       for update
    `);
    if (
      !user ||
      user.role !== application.localRole ||
      user.school_id !== null ||
      user.license_id !== null ||
      user.has_licence !== false
    ) {
      throw new Error("COMPANY_STAFF_LINK_REFUSED");
    }
    const [linked] = await run(sql`
      select 1 as found from company_product_principals
       where application_key = ${input.applicationKey}
         and (company_account_id = ${input.companyAccountId} or local_user_id = ${input.localUserId})
    `);
    if (linked) throw new Error("COMPANY_STAFF_ALREADY_LINKED");
    await insertPrincipal(run, { ...input, roleKey: application.localRole });
    await audit(run, { ...input, action: "identity:company-staff-link", actorUserId: null });
  });
}

/**
 * Builds the condition that leaves staff out of a total of users.
 * @param applicationKey The application of the total.
 * @param userIdColumn The column that holds the local user ID in the query.
 * @returns A condition that is true for a user with no staff principal in the application.
 */
export function staffUserExclusion(applicationKey: string, userIdColumn: AnyColumn = users.id): SQL {
  return sql`not exists (
    select 1 from ${companyProductPrincipals}
     where ${companyProductPrincipals.localUserId} = ${userIdColumn}
       and ${companyProductPrincipals.applicationKey} = ${applicationKey}
  )`;
}
