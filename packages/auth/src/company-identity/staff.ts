/**
 * The local staff row of a company account. Every function takes the database as a
 * parameter. This module imports no database package: the caller gives the client, such as
 * `companyStaffStore` of `@reading-advantage/db`.
 */
import { randomUUID } from "node:crypto";

import { COMPANY_ORGANIZATION_KEY, findCompanyApplication } from "./applications.js";

/** A client that runs SQL text with `$n` parameters. */
export interface StaffSqlClient {
  query(text: string, params?: unknown[]): Promise<{ rows: unknown[] }>;
}

/** The product database that holds the staff rows. */
export interface StaffDatabase {
  transaction<T>(work: (tx: StaffSqlClient) => Promise<T>): Promise<T>;
}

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
type Run = (text: string, params: unknown[]) => Promise<Row[]>;

/** Runs the work in one transaction. */
function inTransaction<T>(db: StaffDatabase, work: (run: Run) => Promise<T>): Promise<T> {
  return db.transaction((tx) =>
    work(async (text, params) => (await tx.query(text, params)).rows as Row[]),
  );
}

/** Serializes the writes of one company account in one application until the transaction ends. */
async function lockStaffAccount(run: Run, account: CompanyStaffAccount): Promise<void> {
  const key = `company-staff:${account.applicationKey}:${account.companyAccountId}`;
  await run("select pg_advisory_xact_lock(hashtextextended($1, 0))", [key]);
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
  await run(
    `insert into audit_events (id, actor_user_id, action, target_type, target_id, metadata)
     values (
       $1, $2, $3, 'user', $4,
       jsonb_build_object('applicationKey', $5::text, 'companyAccountId', $6::text)
     )`,
    [
      randomUUID(),
      event.actorUserId,
      event.action,
      event.localUserId,
      event.applicationKey,
      event.companyAccountId,
    ],
  );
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
  await run(
    `insert into company_product_principals (
       organization_id, organization_key, company_account_id,
       application_key, local_user_id, role_key
     ) values ($1, $2, $3, $4, $5, $6)`,
    [
      principal.companyOrganizationId,
      COMPANY_ORGANIZATION_KEY,
      principal.companyAccountId,
      principal.applicationKey,
      principal.localUserId,
      principal.roleKey,
    ],
  );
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
    const [principal] = await run(
      `select organization_id, local_user_id, role_key from company_product_principals
        where application_key = $1 and company_account_id = $2
        for update`,
      [input.applicationKey, input.companyAccountId],
    );
    if (principal) {
      const localUserId = String(principal.local_user_id);
      if (principal.organization_id !== input.companyOrganizationId) {
        throw new Error("COMPANY_STAFF_ORGANIZATION_MISMATCH");
      }
      if (principal.role_key !== input.mappedRole) {
        await run(
          `update company_product_principals
              set role_key = $1, updated_at = now()
            where application_key = $2 and company_account_id = $3`,
          [input.mappedRole, input.applicationKey, input.companyAccountId],
        );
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
    await run(
      `insert into users (id, username, display_username, name, role)
       values ($1, $2, $3, $4, $5)`,
      [localUserId, username, username, input.displayName ?? null, input.mappedRole],
    );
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
    const [revoked] = await run(
      `update company_product_principals
          set role_key = $1, updated_at = now()
        where application_key = $2 and company_account_id = $3 and role_key <> $4
       returning local_user_id`,
      [REVOKED_ROLE_KEY, account.applicationKey, account.companyAccountId, REVOKED_ROLE_KEY],
    );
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
    const [user] = await run(
      `select role, school_id, license_id,
              exists (select 1 from license_on_users where user_id = users.id) as has_licence
         from users
        where id = $1
        for update`,
      [input.localUserId],
    );
    if (
      !user ||
      user.role !== application.localRole ||
      user.school_id !== null ||
      user.license_id !== null ||
      user.has_licence !== false
    ) {
      throw new Error("COMPANY_STAFF_LINK_REFUSED");
    }
    const [linked] = await run(
      `select 1 as found from company_product_principals
        where application_key = $1 and (company_account_id = $2 or local_user_id = $3)`,
      [input.applicationKey, input.companyAccountId, input.localUserId],
    );
    if (linked) throw new Error("COMPANY_STAFF_ALREADY_LINKED");
    await insertPrincipal(run, { ...input, roleKey: application.localRole });
    await audit(run, { ...input, action: "identity:company-staff-link", actorUserId: null });
  });
}
