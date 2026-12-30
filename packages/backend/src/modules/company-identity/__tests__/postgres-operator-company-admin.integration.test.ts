import { randomUUID } from "node:crypto";

import postgres from "postgres";
import { describe, expect, it } from "vitest";

import {
  createPostgresCompanyIdentityRepository,
  setCompanyAdminByOperator,
} from "../postgres-repository.js";

type Sql = ReturnType<typeof postgres>;

interface ScratchDatabaseContext {
  readonly directDatabaseUrl: string;
}

const PRODUCT_ROLES = [
  ["accounting", "OWNER"],
  ["codecamp", "ADMIN"],
  ["marketing", "ADMIN"],
  ["sales", "SALES_ADMIN"],
] as const;

const OPERATOR = "release-operator@example.test";

/** Runs a test against one migrated disposable company-identity database. */
async function withMigratedDatabase(
  testBody: (sql: Sql) => Promise<void>,
): Promise<void> {
  const harness = (await import(
    /* @vite-ignore */ new URL(
      "../../../../../db/src/company-identity/__tests__/test-postgres.js",
      import.meta.url,
    ).href
  )) as {
    withCompanyIdentityScratchDatabase(
      body: (context: ScratchDatabaseContext) => Promise<void>,
    ): Promise<void>;
  };
  const migration = (await import(
    /* @vite-ignore */ new URL(
      "../../../../../db/src/company-identity/migration.js",
      import.meta.url,
    ).href
  )) as {
    migrateCompanyIdentity(input: { directDatabaseUrl: string }): Promise<void>;
  };
  await harness.withCompanyIdentityScratchDatabase(async (context) => {
    await migration.migrateCompanyIdentity({
      directDatabaseUrl: context.directDatabaseUrl,
    });
    const sql = postgres(context.directDatabaseUrl, { max: 2, prepare: false });
    try {
      await testBody(sql);
    } finally {
      await sql.end({ timeout: 5 });
    }
  });
}

/** Creates one company administrator and one employee who holds one stored product role. */
async function seed(sql: Sql) {
  const organizationId = randomUUID();
  const ownerId = randomUUID();
  const employeeId = randomUUID();
  const ownerMembershipId = randomUUID();
  const employeeMembershipId = randomUUID();
  const applicationIds: Record<string, string> = {};

  await sql`
    insert into company_organizations
      (id, stable_key, display_name, organization_type, status)
    values
      (${organizationId}, 'internal-company', 'Internal Company', 'INTERNAL_COMPANY', 'ACTIVE')
  `;
  await sql`
    insert into company_accounts
      (id, username, normalized_username, display_name, status)
    values
      (${ownerId}, 'first-owner', 'first-owner', 'First Owner', 'ACTIVE'),
      (${employeeId}, 'staff-member', 'staff-member', 'Staff Member', 'ACTIVE')
  `;
  await sql`
    insert into company_organization_memberships
      (id, organization_id, account_id, status)
    values
      (${ownerMembershipId}, ${organizationId}, ${ownerId}, 'ACTIVE'),
      (${employeeMembershipId}, ${organizationId}, ${employeeId}, 'ACTIVE')
  `;
  await sql`
    insert into company_role_assignments (organization_id, membership_id, role_key)
    values
      (${organizationId}, ${ownerMembershipId}, 'EMPLOYEE'),
      (${organizationId}, ${ownerMembershipId}, 'COMPANY_ADMIN'),
      (${organizationId}, ${employeeMembershipId}, 'EMPLOYEE')
  `;
  for (const [applicationKey, roleKey] of PRODUCT_ROLES) {
    const applicationId = randomUUID();
    applicationIds[applicationKey] = applicationId;
    await sql`
      insert into company_applications (id, stable_key, display_name, status)
      values (${applicationId}, ${applicationKey}, ${applicationKey}, 'ACTIVE')
    `;
    await sql`
      insert into company_application_role_definitions
        (application_id, role_key, display_name, description, status)
      values (${applicationId}, ${roleKey}, ${roleKey}, ${roleKey}, 'ACTIVE')
    `;
  }
  await sql`
    insert into company_application_role_assignments
      (organization_id, membership_id, application_id, role_key)
    values
      (${organizationId}, ${employeeMembershipId}, ${applicationIds.codecamp!}, 'ADMIN')
  `;

  return {
    organizationId,
    ownerId,
    employeeId,
    employeeMembershipId,
    applicationIds,
  };
}

/** Lists the effective role of the employee in each product application. */
async function effectiveRoles(
  sql: Sql,
  fixture: Awaited<ReturnType<typeof seed>>,
): Promise<Record<string, readonly string[]>> {
  const repository = createPostgresCompanyIdentityRepository(sql);
  const result: Record<string, readonly string[]> = {};
  for (const [applicationKey] of PRODUCT_ROLES) {
    result[applicationKey] = await repository.listApplicationRoles(
      fixture.employeeMembershipId,
      fixture.applicationIds[applicationKey]!,
      new Date(),
    );
  }
  return result;
}

/** Reads the role-change audit rows in the order of their creation. */
function roleAudits(sql: Sql) {
  return sql`
    select actor_type, actor_account_id, actor_service_key, organization_id,
           target_account_id, outcome, reason_code, metadata
      from company_identity_audit_events
     where operation = 'identity:company-roles'
     order by occurred_at
  `;
}

describe("company administrator change by a release operator", () => {
  it(
    "grants once, records the operator, keeps the account, and reverses",
    { timeout: 60_000 },
    async () => {
      await withMigratedDatabase(async (sql) => {
        const fixture = await seed(sql);
        const grant = () =>
          setCompanyAdminByOperator(sql, {
            username: "Staff-Member",
            companyAdmin: true,
            operator: OPERATOR,
          });

        await expect(grant()).resolves.toMatchObject({
          changed: true,
          companyRoles: ["EMPLOYEE", "COMPANY_ADMIN"],
          appRoles: { codecamp: ["ADMIN"] },
        });
        await expect(grant()).resolves.toMatchObject({ changed: false });
        await expect(effectiveRoles(sql, fixture)).resolves.toEqual({
          accounting: ["OWNER"],
          codecamp: ["ADMIN"],
          marketing: ["ADMIN"],
          sales: ["SALES_ADMIN"],
        });
        const granted = await roleAudits(sql);
        expect(granted).toHaveLength(1);
        expect(granted[0]).toEqual({
          actor_type: "SERVICE",
          actor_account_id: null,
          actor_service_key: `operator:${OPERATOR}`,
          organization_id: fixture.organizationId,
          target_account_id: fixture.employeeId,
          outcome: "SUCCEEDED",
          reason_code: null,
          metadata: {
            source: "accounts-operator",
            roleKey: "COMPANY_ADMIN",
            newStatus: "GRANTED",
          },
        });

        const remove = () =>
          setCompanyAdminByOperator(sql, {
            username: "staff-member",
            companyAdmin: false,
            operator: OPERATOR,
          });
        await expect(remove()).resolves.toMatchObject({
          changed: true,
          companyRoles: ["EMPLOYEE"],
          appRoles: { codecamp: ["ADMIN"] },
        });
        await expect(remove()).resolves.toMatchObject({ changed: false });
        await expect(effectiveRoles(sql, fixture)).resolves.toEqual({
          accounting: [],
          codecamp: ["ADMIN"],
          marketing: [],
          sales: [],
        });
        await expect(roleAudits(sql)).resolves.toHaveLength(2);
        const [account] = await sql`
          select auth_version::int as auth_version
            from company_accounts where id = ${fixture.employeeId}
        `;
        expect(account?.auth_version).toBe(1);
      });
    },
  );

  it(
    "keeps the last administrator, records the refusal, and rejects bad input",
    { timeout: 60_000 },
    async () => {
      await withMigratedDatabase(async (sql) => {
        await seed(sql);

        await expect(
          setCompanyAdminByOperator(sql, {
            username: "first-owner",
            companyAdmin: false,
            operator: OPERATOR,
          }),
        ).rejects.toMatchObject({ code: "LAST_COMPANY_ADMIN_REQUIRED" });
        const [count] = await sql`
          select count(*)::int as admins from company_role_assignments
           where role_key = 'COMPANY_ADMIN'
        `;
        expect(count?.admins).toBe(1);
        const audits = await roleAudits(sql);
        expect(audits).toHaveLength(1);
        expect(audits[0]).toMatchObject({
          actor_type: "SERVICE",
          actor_service_key: `operator:${OPERATOR}`,
          outcome: "FAILED",
          reason_code: "LAST_COMPANY_ADMIN_REQUIRED",
        });

        await expect(
          setCompanyAdminByOperator(sql, {
            username: "nobody",
            companyAdmin: true,
            operator: OPERATOR,
          }),
        ).rejects.toMatchObject({ code: "EMPLOYEE_NOT_FOUND" });
        await expect(
          setCompanyAdminByOperator(sql, {
            username: "staff-member",
            companyAdmin: true,
            operator: " ",
          }),
        ).rejects.toThrow();
        await expect(roleAudits(sql)).resolves.toHaveLength(1);
      });
    },
  );
});
