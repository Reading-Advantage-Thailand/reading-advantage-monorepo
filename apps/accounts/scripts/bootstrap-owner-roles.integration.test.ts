import { setCompanyAdminByOperator } from "@reading-advantage/backend";
import { describe, expect, it, vi } from "vitest";

const postgresSuite =
  process.env.COMPANY_IDENTITY_TEST_ADMIN_DATABASE_URL === undefined ? describe.skip : describe;

type Sql = Parameters<typeof setCompanyAdminByOperator>[0];

/** Loads a source module of the database package, as the other company identity tests do. */
async function loadDatabaseSource<T>(path: string): Promise<T> {
  return (await import(
    /* @vite-ignore */ new URL(`../../../packages/db/src/company-identity/${path}`, import.meta.url).href
  )) as T;
}

/** Runs the production bootstrap script once against one database. */
async function runBootstrap(directDatabaseUrl: string): Promise<void> {
  vi.stubEnv("COMPANY_AUTH_DIRECT_DATABASE_URL", directDatabaseUrl);
  vi.stubEnv("COMPANY_AUTH_BOOTSTRAP_OWNER_USERNAME", "first-owner");
  vi.stubEnv("COMPANY_AUTH_BOOTSTRAP_OWNER_DISPLAY_NAME", "First Owner");
  vi.stubEnv("COMPANY_AUTH_BOOTSTRAP_OWNER_PASSWORD", "local-test-owner-password");
  for (const application of ["MARKETING", "SALES", "CODECAMP", "ACCOUNTING", "READING"]) {
    vi.stubEnv(`${application}_COMPANY_AUTH_OIDC_CLIENT_SECRET`, `local-test-${application}-`.padEnd(40, "x"));
  }
  vi.resetModules();
  await import("./bootstrap-production");
}

postgresSuite("production bootstrap owner roles", () => {
  it(
    "gives the owner the roles, and gives none back once another administrator exists",
    { timeout: 120_000 },
    async () => {
      const harness = await loadDatabaseSource<{
        withCompanyIdentityScratchDatabase(
          body: (context: { directDatabaseUrl: string; adminSql: Sql }) => Promise<void>,
        ): Promise<void>;
      }>("__tests__/test-postgres.js");
      const { migrateCompanyIdentity } = await loadDatabaseSource<{
        migrateCompanyIdentity(input: { directDatabaseUrl: string }): Promise<void>;
      }>("migration.js");
      const { bootstrapCompanyIdentity } = await loadDatabaseSource<{
        bootstrapCompanyIdentity(input: { directDatabaseUrl: string }): Promise<unknown>;
      }>("bootstrap.js");
      await harness.withCompanyIdentityScratchDatabase(async ({ directDatabaseUrl, adminSql: sql }) => {
        await migrateCompanyIdentity({ directDatabaseUrl });
        await bootstrapCompanyIdentity({ directDatabaseUrl });
        const ownerRoles = async () => {
          const [row] = await sql<Array<{ company: number; application: number }>>`
            select
              (select count(*)::int from company_role_assignments role
                where role.membership_id = membership.id) as company,
              (select count(*)::int from company_application_role_assignments assignment
                where assignment.membership_id = membership.id) as application
              from company_accounts account
              join company_organization_memberships membership on membership.account_id = account.id
             where account.normalized_username = 'first-owner'
          `;
          return row;
        };
        try {
          await runBootstrap(directDatabaseUrl);
          await expect(ownerRoles()).resolves.toEqual({ company: 2, application: 4 });

          await sql`
            with account as (
              insert into company_accounts (username, normalized_username, display_name, status)
              values ('staff-member', 'staff-member', 'Staff Member', 'ACTIVE')
              returning id
            ), membership as (
              insert into company_organization_memberships (organization_id, account_id, status)
              select organization.id, account.id, 'ACTIVE'
                from company_organizations organization, account
               where organization.stable_key = 'internal-company'
              returning id, organization_id
            )
            insert into company_role_assignments (organization_id, membership_id, role_key)
            select organization_id, id, 'EMPLOYEE' from membership
          `;
          const change = (username: string, companyAdmin: boolean) =>
            setCompanyAdminByOperator(sql, { username, companyAdmin, operator: "release-operator" });
          await change("staff-member", true);
          await change("first-owner", false);
          await sql`
            delete from company_application_role_assignments assignment
             using company_organization_memberships membership, company_accounts account
             where assignment.membership_id = membership.id
               and membership.account_id = account.id
               and account.normalized_username = 'first-owner'
          `;

          await runBootstrap(directDatabaseUrl);
          await expect(ownerRoles()).resolves.toEqual({ company: 1, application: 0 });

          await sql`
            update company_accounts set status = 'SUSPENDED'
             where normalized_username = 'staff-member'
          `;
          await runBootstrap(directDatabaseUrl);
          await expect(ownerRoles()).resolves.toEqual({ company: 2, application: 4 });
        } finally {
          vi.unstubAllEnvs();
        }
      });
    },
  );
});
