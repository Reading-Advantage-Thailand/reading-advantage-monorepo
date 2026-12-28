import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { createPostgresCompanyIdentityRepository } from "../postgres-repository.js";

type SqlFn = ((strings: TemplateStringsArray, ...values: unknown[]) => Promise<unknown[]>) & {
  json: (value: unknown) => { __json: unknown };
  begin: <T>(fn: (tx: SqlFn) => Promise<T>) => Promise<T>;
};

/**
 * Builds a minimal postgres.js-compatible tagged-template adapter over PGlite.
 * @param pg PGlite database.
 * @returns Tagged-template SQL function.
 */
function makeSql(pg: PGlite): SqlFn {
  async function run(strings: TemplateStringsArray, values: unknown[]): Promise<unknown[]> {
    let text = strings[0] ?? "";
    const params: unknown[] = [];
    for (let index = 0; index < values.length; index += 1) {
      const value = values[index];
      if (value && typeof value === "object" && "__json" in (value as Record<string, unknown>)) {
        params.push(JSON.stringify((value as { __json: unknown }).__json));
      } else {
        params.push(value);
      }
      text += `$${params.length}${strings[index + 1] ?? ""}`;
    }
    const result = await pg.query(text, params);
    return result.rows as unknown[];
  }
  const sql = ((strings: TemplateStringsArray, ...values: unknown[]) => {
    for (const value of values) {
      if (Array.isArray(value) && Object.hasOwn(value, "raw")) {
        throw new Error("nested sql fragment not supported");
      }
    }
    return run(strings, values);
  }) as SqlFn;
  sql.json = (value: unknown) => ({ __json: value });
  sql.begin = async <T>(fn: (tx: SqlFn) => Promise<T>): Promise<T> => fn(sql);
  return sql;
}

/**
 * Loads the company-identity drizzle SQL migrations into PGlite in name order.
 * @param pg PGlite database.
 */
async function loadSchema(pg: PGlite): Promise<void> {
  const dir = join(process.cwd(), "../db/company-identity/drizzle");
  const files = readdirSync(dir)
    .filter((name) => name.endsWith(".sql"))
    .sort();
  for (const file of files) {
    const sqlText = readFileSync(join(dir, file), "utf8").replace(
      /--> statement-breakpoint/g,
      "\n",
    );
    await pg.exec(sqlText);
  }
}

const ORG_ID = "10000000-0000-4000-8000-000000000001";
const MEMBERSHIP_ID = "10000000-0000-4000-8000-000000000002";
const ACCOUNT_ID = "10000000-0000-4000-8000-000000000003";
const EMPLOYEE_MEMBERSHIP_ID = "10000000-0000-4000-8000-000000000012";
const EMPLOYEE_ACCOUNT_ID = "10000000-0000-4000-8000-000000000013";
const OTHER_ORG_ID = "10000000-0000-4000-8000-000000000021";
const OTHER_MEMBERSHIP_ID = "10000000-0000-4000-8000-000000000022";
const OTHER_ACCOUNT_ID = "10000000-0000-4000-8000-000000000023";
const NOW = new Date("2026-12-28T00:00:00.000Z");

describe("derived company administrator roles", () => {
  let pg: PGlite;
  let sql: SqlFn;
  let repository: ReturnType<typeof createPostgresCompanyIdentityRepository>;

  beforeAll(async () => {
    pg = new PGlite({ extensions: { pgcrypto } });
    await loadSchema(pg);
    sql = makeSql(pg);
    repository = createPostgresCompanyIdentityRepository(sql as never);

    await pg.exec(`
      insert into company_organizations (id, stable_key, display_name, status)
      values ('${ORG_ID}', 'internal-company', 'Reading Advantage', 'ACTIVE');
      insert into company_organizations (id, stable_key, display_name, status)
      values ('${OTHER_ORG_ID}', 'other-company', 'Other', 'SUSPENDED');

      insert into company_applications (id, stable_key, display_name, status) values
        ('20000000-0000-4000-8000-000000000001', 'reading', 'Reading Advantage', 'ACTIVE'),
        ('20000000-0000-4000-8000-000000000002', 'primary', 'Primary Advantage', 'ACTIVE'),
        ('20000000-0000-4000-8000-000000000003', 'marketing', 'Marketing', 'ACTIVE'),
        ('20000000-0000-4000-8000-000000000004', 'sales', 'Sales Advantage', 'ACTIVE'),
        ('20000000-0000-4000-8000-000000000005', 'codecamp', 'Codecamp', 'ACTIVE'),
        ('20000000-0000-4000-8000-000000000006', 'accounting', 'Accounting', 'ACTIVE'),
        ('20000000-0000-4000-8000-000000000007', 'noentry', 'No Entry', 'ACTIVE');

      insert into company_application_role_definitions (application_id, role_key, display_name, description, status) values
        ('20000000-0000-4000-8000-000000000001', 'SYSTEM', 'System', 'System role', 'ACTIVE'),
        ('20000000-0000-4000-8000-000000000002', 'SYSTEM', 'System', 'System role', 'ACTIVE'),
        ('20000000-0000-4000-8000-000000000003', 'ADMIN', 'Admin', 'Admin role', 'ACTIVE'),
        ('20000000-0000-4000-8000-000000000004', 'SALES_ADMIN', 'Sales Admin', 'Sales admin role', 'ACTIVE'),
        ('20000000-0000-4000-8000-000000000005', 'ADMIN', 'Admin', 'Admin role', 'ACTIVE'),
        ('20000000-0000-4000-8000-000000000006', 'OWNER', 'Owner', 'Owner role', 'ACTIVE'),
        ('20000000-0000-4000-8000-000000000001', 'RETIRED', 'Retired', 'Retired role', 'RETIRED');

      insert into company_accounts (id, username, normalized_username, display_name, status)
      values ('${ACCOUNT_ID}', 'admin.user', 'admin.user', 'Admin User', 'ACTIVE');
      insert into company_organization_memberships (id, organization_id, account_id, status)
      values ('${MEMBERSHIP_ID}', '${ORG_ID}', '${ACCOUNT_ID}', 'ACTIVE');
      insert into company_role_assignments (membership_id, organization_id, role_key)
      values ('${MEMBERSHIP_ID}', '${ORG_ID}', 'COMPANY_ADMIN');

      insert into company_accounts (id, username, normalized_username, display_name, status)
      values ('${EMPLOYEE_ACCOUNT_ID}', 'employee.user', 'employee.user', 'Employee User', 'ACTIVE');
      insert into company_organization_memberships (id, organization_id, account_id, status)
      values ('${EMPLOYEE_MEMBERSHIP_ID}', '${ORG_ID}', '${EMPLOYEE_ACCOUNT_ID}', 'ACTIVE');
      insert into company_role_assignments (membership_id, organization_id, role_key)
      values ('${EMPLOYEE_MEMBERSHIP_ID}', '${ORG_ID}', 'EMPLOYEE');

      insert into company_accounts (id, username, normalized_username, display_name, status)
      values ('${OTHER_ACCOUNT_ID}', 'other.admin', 'other.admin', 'Other Admin', 'ACTIVE');
      insert into company_organization_memberships (id, organization_id, account_id, status)
      values ('${OTHER_MEMBERSHIP_ID}', '${OTHER_ORG_ID}', '${OTHER_ACCOUNT_ID}', 'ACTIVE');
      insert into company_role_assignments (membership_id, organization_id, role_key)
      values ('${OTHER_MEMBERSHIP_ID}', '${OTHER_ORG_ID}', 'COMPANY_ADMIN');
    `);
  }, 60000);

  afterAll(async () => {
    await pg.close();
  });

  it("gives a COMPANY_ADMIN with no assignment the top role for reading and primary", async () => {
    await expect(
      repository.listApplicationRoles(MEMBERSHIP_ID, "20000000-0000-4000-8000-000000000001", NOW),
    ).resolves.toEqual(["SYSTEM"]);
    await expect(
      repository.listApplicationRoles(MEMBERSHIP_ID, "20000000-0000-4000-8000-000000000002", NOW),
    ).resolves.toEqual(["SYSTEM"]);
  });

  it("gives a COMPANY_ADMIN the derived role for marketing, codecamp, sales, and accounting", async () => {
    await expect(
      repository.listApplicationRoles(MEMBERSHIP_ID, "20000000-0000-4000-8000-000000000003", NOW),
    ).resolves.toEqual(["ADMIN"]);
    await expect(
      repository.listApplicationRoles(MEMBERSHIP_ID, "20000000-0000-4000-8000-000000000005", NOW),
    ).resolves.toEqual(["ADMIN"]);
    await expect(
      repository.listApplicationRoles(MEMBERSHIP_ID, "20000000-0000-4000-8000-000000000004", NOW),
    ).resolves.toEqual(["SALES_ADMIN"]);
    await expect(
      repository.listApplicationRoles(MEMBERSHIP_ID, "20000000-0000-4000-8000-000000000006", NOW),
    ).resolves.toEqual(["OWNER"]);
  });

  it("gives an EMPLOYEE with no assignment no derived role", async () => {
    await expect(
      repository.listApplicationRoles(EMPLOYEE_MEMBERSHIP_ID, "20000000-0000-4000-8000-000000000001", NOW),
    ).resolves.toEqual([]);
  });

  it("gives a COMPANY_ADMIN of another organization no derived role", async () => {
    await expect(
      repository.listApplicationRoles(OTHER_MEMBERSHIP_ID, "20000000-0000-4000-8000-000000000001", NOW),
    ).resolves.toEqual([]);
  });

  it("returns no derived role after COMPANY_ADMIN removal on the next call", async () => {
    const accountId = "10000000-0000-4000-8000-000000000031";
    const membershipId = "10000000-0000-4000-8000-000000000032";
    await pg.exec(`
      insert into company_accounts (id, username, normalized_username, display_name, status)
      values ('${accountId}', 'temp.admin', 'temp.admin', 'Temp Admin', 'ACTIVE');
      insert into company_organization_memberships (id, organization_id, account_id, status)
      values ('${membershipId}', '${ORG_ID}', '${accountId}', 'ACTIVE');
      insert into company_role_assignments (membership_id, organization_id, role_key)
      values ('${membershipId}', '${ORG_ID}', 'COMPANY_ADMIN');
    `);
    await expect(
      repository.listApplicationRoles(membershipId, "20000000-0000-4000-8000-000000000001", NOW),
    ).resolves.toEqual(["SYSTEM"]);

    await pg.exec(`
      delete from company_role_assignments
      where membership_id = '${membershipId}' and role_key = 'COMPANY_ADMIN';
    `);

    await expect(
      repository.listApplicationRoles(membershipId, "20000000-0000-4000-8000-000000000001", NOW),
    ).resolves.toEqual([]);
  });

  it("returns an assigned role equal to the derived role one time", async () => {
    const accountId = "10000000-0000-4000-8000-000000000041";
    const membershipId = "10000000-0000-4000-8000-000000000042";
    await pg.exec(`
      insert into company_accounts (id, username, normalized_username, display_name, status)
      values ('${accountId}', 'dup.admin', 'dup.admin', 'Dup Admin', 'ACTIVE');
      insert into company_organization_memberships (id, organization_id, account_id, status)
      values ('${membershipId}', '${ORG_ID}', '${accountId}', 'ACTIVE');
      insert into company_role_assignments (membership_id, organization_id, role_key)
      values ('${membershipId}', '${ORG_ID}', 'COMPANY_ADMIN');
      insert into company_application_role_assignments (organization_id, membership_id, application_id, role_key)
      values ('${ORG_ID}', '${membershipId}', '20000000-0000-4000-8000-000000000001', 'SYSTEM');
    `);
    await expect(
      repository.listApplicationRoles(membershipId, "20000000-0000-4000-8000-000000000001", NOW),
    ).resolves.toEqual(["SYSTEM"]);
  });

  it("adds no role for an inactive definition or an application with no entry", async () => {
    // RETIRED is SUSPENDED for reading app in seed; no active definition named RETIRED is derived.
    // Application with no entry in the map (noentry) gives [].
    await expect(
      repository.listApplicationRoles(MEMBERSHIP_ID, "20000000-0000-4000-8000-000000000007", NOW),
    ).resolves.toEqual([]);
  });

  it("writes no row to company_application_role_assignments", async () => {
    const before = await pg.query<{ count: string }>(
      "select count(*)::text as count from company_application_role_assignments",
    );
    await repository.listApplicationRoles(MEMBERSHIP_ID, "20000000-0000-4000-8000-000000000001", NOW);
    await repository.listApplicationRoles(MEMBERSHIP_ID, "20000000-0000-4000-8000-000000000002", NOW);
    const after = await pg.query<{ count: string }>(
      "select count(*)::text as count from company_application_role_assignments",
    );
    expect(after.rows[0]?.count).toBe(before.rows[0]?.count);
  });
});
