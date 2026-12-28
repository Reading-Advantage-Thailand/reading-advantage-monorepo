import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

// @ts-ignore — Red phase: module does not exist yet
import { companyApplications } from "../applications.js";
// @ts-ignore — Red phase: module does not exist yet
import { ensureCompanyStaffUser, linkCompanyStaffUser, revokeCompanyStaffPrincipal, staffUserExclusion } from "../staff.js";

type Db = PGlite;

/**
 * Loads the main Drizzle SQL migrations into PGlite.
 * @param pg PGlite database.
 */
async function loadSchema(pg: PGlite): Promise<void> {
  await pg.exec("create extension if not exists pgcrypto;");
  const dir = join(process.cwd(), "../db/drizzle");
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

describe("company staff local row (FR-5/FR-6/FR-8)", () => {
  let pg: PGlite;

  beforeAll(async () => {
    pg = new PGlite({ extensions: { pgcrypto } });
    await loadSchema(pg);
  }, 60000);

  afterAll(async () => {
    await pg.close();
  });

  it("applications map reading and primary to SYSTEM", () => {
    expect(companyApplications.reading).toMatchObject({
      applicationKey: "reading",
      companyRole: "SYSTEM",
      localRole: "SYSTEM",
    });
    expect(companyApplications.primary).toMatchObject({
      applicationKey: "primary",
      companyRole: "SYSTEM",
      localRole: "SYSTEM",
    });
  });

  it("creates one users row, one principal, and one audit event in one transaction; second call creates nothing", async () => {
    const db = pg as unknown as Db;
    const input = {
      applicationKey: "reading" as const,
      companyAccountId: "30000000-0000-4000-8000-000000000001",
      companyOrganizationId: "30000000-0000-4000-8000-000000000099",
      mappedRole: "SYSTEM" as const,
    };

    await ensureCompanyStaffUser(db, input);
    await ensureCompanyStaffUser(db, input);

    const users = await pg.query<{ id: string; username: string; display_username: string; role: string; email: string | null; password: string | null; school_id: string | null }>(
      "select id, username, display_username, role, email, password, school_id from users where id = $1",
      ["reading:30000000-0000-4000-8000-000000000001"],
    );
    const principals = await pg.query<{ company_account_id: string; role_key: string }>(
      "select company_account_id, role_key from company_product_principals where application_key = $1 and company_account_id = $2",
      ["reading", "30000000-0000-4000-8000-000000000001"],
    );
    const audits = await pg.query<{ id: string }>(
      "select id from audit_events where actor_user_id = $1 or target_id = $1",
      ["reading:30000000-0000-4000-8000-000000000001"],
    );

    expect(users.rows).toHaveLength(1);
    expect(principals.rows).toHaveLength(1);
    expect(audits.rows).toHaveLength(1);
  });

  it("creates the staff row with exact id and staff- names and empty email/password/school", async () => {
    const db = pg as unknown as Db;
    await ensureCompanyStaffUser(db, {
      applicationKey: "reading",
      companyAccountId: "30000000-0000-4000-8000-000000000002",
      companyOrganizationId: "30000000-0000-4000-8000-000000000099",
      mappedRole: "SYSTEM",
    });
    const row = (await pg.query<{
      id: string; username: string; display_username: string; role: string;
      email: string | null; password: string | null; school_id: string | null;
    }>(
      "select id, username, display_username, role, email, password, school_id from users where id = $1",
      ["reading:30000000-0000-4000-8000-000000000002"],
    )).rows[0];

    expect(row).toMatchObject({
      id: "reading:30000000-0000-4000-8000-000000000002",
      username: "staff-30000000-0000-4000-8000-000000000002",
      display_username: "staff-30000000-0000-4000-8000-000000000002",
      role: "SYSTEM",
      email: null,
      password: null,
      school_id: null,
    });
  });

  it("rolls back the whole write when the audit insert fails", async () => {
    const db = pg as unknown as Db;
    // Make audit_events insert fail by dropping a required constraint expectation via trigger.
    await pg.exec(`
      create or replace function fail_audit_insert() returns trigger as $$
      begin
        raise exception 'audit insert failed';
      end;
      $$ language plpgsql;
      drop trigger if exists fail_audit_insert_trigger on audit_events;
      create trigger fail_audit_insert_trigger before insert on audit_events
      for each row execute function fail_audit_insert();
    `);

    await expect(
      ensureCompanyStaffUser(db, {
        applicationKey: "reading",
        companyAccountId: "30000000-0000-4000-8000-000000000003",
        companyOrganizationId: "30000000-0000-4000-8000-000000000099",
        mappedRole: "SYSTEM",
      }),
    ).rejects.toThrow();

    await pg.exec(`
      drop trigger if exists fail_audit_insert_trigger on audit_events;
      drop function if exists fail_audit_insert();
    `);

    const users = await pg.query<{ id: string }>(
      "select id from users where id = $1",
      ["reading:30000000-0000-4000-8000-000000000003"],
    );
    const principals = await pg.query<{ company_account_id: string }>(
      "select company_account_id from company_product_principals where company_account_id = $1",
      ["30000000-0000-4000-8000-000000000003"],
    );
    expect(users.rows).toHaveLength(0);
    expect(principals.rows).toHaveLength(0);
  });

  it("does not match or change a local user with the same email", async () => {
    const db = pg as unknown as Db;
    await pg.exec(`
      insert into users (id, username, display_username, email, role)
      values ('local-1', 'local1', 'local1', 'same@example.com', 'TEACHER')
      on conflict (id) do nothing;
    `);
    await ensureCompanyStaffUser(db, {
      applicationKey: "reading",
      companyAccountId: "30000000-0000-4000-8000-000000000004",
      companyOrganizationId: "30000000-0000-4000-8000-000000000099",
      mappedRole: "SYSTEM",
      email: "same@example.com",
    } as never);
    const local = (await pg.query<{ role: string; id: string }>(
      "select id, role from users where email = $1",
      ["same@example.com"],
    )).rows;
    expect(local).toEqual([{ id: "local-1", role: "TEACHER" }]);
    const principal = await pg.query<{ local_user_id: string }>(
      "select local_user_id from company_product_principals where company_account_id = $1",
      ["30000000-0000-4000-8000-000000000004"],
    );
    expect(principal.rows[0]?.local_user_id).toBe("reading:30000000-0000-4000-8000-000000000004");
  });

  it("marks the principal REVOKED when no role remains and restores it; users row does not change", async () => {
    const db = pg as unknown as Db;
    const input = {
      applicationKey: "reading" as const,
      companyAccountId: "30000000-0000-4000-8000-000000000005",
      companyOrganizationId: "30000000-0000-4000-8000-000000000099",
      mappedRole: "SYSTEM" as const,
    };
    await ensureCompanyStaffUser(db, input);
    await revokeCompanyStaffPrincipal(db, { applicationKey: "reading", companyAccountId: input.companyAccountId });

    const principal = (await pg.query<{ role_key: string }>(
      "select role_key from company_product_principals where company_account_id = $1 and application_key = $2",
      [input.companyAccountId, "reading"],
    )).rows[0];
    const user = (await pg.query<{ role: string }>(
      "select role from users where id = $1",
      ["reading:30000000-0000-4000-8000-000000000005"],
    )).rows[0];
    expect(principal?.role_key).toBe("REVOKED");
    expect(user?.role).toBe("SYSTEM");

    await ensureCompanyStaffUser(db, input);
    const restored = (await pg.query<{ role_key: string }>(
      "select role_key from company_product_principals where company_account_id = $1 and application_key = $2",
      [input.companyAccountId, "reading"],
    )).rows[0];
    expect(restored?.role_key).toBe("SYSTEM");
  });

  it("stops when an existing id or username has no principal", async () => {
    const db = pg as unknown as Db;
    await pg.exec(`
      insert into users (id, username, display_username, role)
      values ('reading:30000000-0000-4000-8000-000000000006', 'taken', 'taken', 'SYSTEM')
      on conflict (id) do nothing;
    `);
    await expect(
      ensureCompanyStaffUser(db, {
        applicationKey: "reading",
        companyAccountId: "30000000-0000-4000-8000-000000000006",
        companyOrganizationId: "30000000-0000-4000-8000-000000000099",
        mappedRole: "SYSTEM",
      }),
    ).rejects.toThrow();
  });

  it("links a SYSTEM row with no school and no licence", async () => {
    const db = pg as unknown as Db;
    await pg.exec(`
      insert into users (id, username, display_username, role)
      values ('legacy-system-1', 'legacy-admin', 'legacy-admin', 'SYSTEM')
      on conflict (id) do nothing;
    `);
    await linkCompanyStaffUser(db, {
      applicationKey: "reading",
      companyAccountId: "30000000-0000-4000-8000-000000000007",
      companyOrganizationId: "30000000-0000-4000-8000-000000000099",
      localUserId: "legacy-system-1",
    });
    const principal = (await pg.query<{ local_user_id: string }>(
      "select local_user_id from company_product_principals where company_account_id = $1 and application_key = $2",
      ["30000000-0000-4000-8000-000000000007", "reading"],
    )).rows[0];
    expect(principal?.local_user_id).toBe("legacy-system-1");
  });

  it("refuses link for other roles, a school, a licence, and a second link", async () => {
    const db = pg as unknown as Db;
    // Non-SYSTEM role
    await pg.exec(`
      insert into users (id, username, display_username, role)
      values ('student-1', 'student1', 'student1', 'STUDENT')
      on conflict (id) do nothing;
    `);
    await expect(
      linkCompanyStaffUser(db, {
        applicationKey: "reading",
        companyAccountId: "30000000-0000-4000-8000-000000000008",
        companyOrganizationId: "30000000-0000-4000-8000-000000000099",
        localUserId: "student-1",
      }),
    ).rejects.toThrow();

    await pg.exec(`
      insert into users (id, username, display_username, role)
      values ('teacher-1', 'teacher1', 'teacher1', 'TEACHER')
      on conflict (id) do nothing;
    `);
    await expect(
      linkCompanyStaffUser(db, {
        applicationKey: "reading",
        companyAccountId: "30000000-0000-4000-8000-000000000009",
        companyOrganizationId: "30000000-0000-4000-8000-000000000099",
        localUserId: "teacher-1",
      }),
    ).rejects.toThrow();

    // SYSTEM row with a school
    await pg.exec(`
      insert into schools (id, name) values ('50000000-0000-4000-8000-000000000001', 'Test School')
      on conflict (id) do nothing;
      insert into users (id, username, display_username, role, school_id)
      values ('sys-school-1', 'sys-school-1', 'sys-school-1', 'SYSTEM', '50000000-0000-4000-8000-000000000001')
      on conflict (id) do nothing;
    `);
    await expect(
      linkCompanyStaffUser(db, {
        applicationKey: "reading",
        companyAccountId: "30000000-0000-4000-8000-000000000011",
        companyOrganizationId: "30000000-0000-4000-8000-000000000099",
        localUserId: "sys-school-1",
      }),
    ).rejects.toThrow();

    // SYSTEM row with a licence
    await pg.exec(`
      insert into users (id, username, display_username, role, license_id)
      values ('sys-license-1', 'sys-license-1', 'sys-license-1', 'SYSTEM', 'lic-1')
      on conflict (id) do nothing;
    `);
    await expect(
      linkCompanyStaffUser(db, {
        applicationKey: "reading",
        companyAccountId: "30000000-0000-4000-8000-000000000012",
        companyOrganizationId: "30000000-0000-4000-8000-000000000099",
        localUserId: "sys-license-1",
      }),
    ).rejects.toThrow();

    // Second link: same local user already linked
    await pg.exec(`
      insert into users (id, username, display_username, role)
      values ('legacy-system-linked', 'legacy-system-linked', 'legacy-system-linked', 'SYSTEM')
      on conflict (id) do nothing;
    `);
    await linkCompanyStaffUser(db, {
      applicationKey: "reading",
      companyAccountId: "30000000-0000-4000-8000-000000000013",
      companyOrganizationId: "30000000-0000-4000-8000-000000000099",
      localUserId: "legacy-system-linked",
    });
    await expect(
      linkCompanyStaffUser(db, {
        applicationKey: "reading",
        companyAccountId: "30000000-0000-4000-8000-000000000014",
        companyOrganizationId: "30000000-0000-4000-8000-000000000099",
        localUserId: "legacy-system-linked",
      }),
    ).rejects.toThrow();

    // Second link: same company account already linked in that application
    await pg.exec(`
      insert into users (id, username, display_username, role)
      values ('legacy-system-other', 'legacy-system-other', 'legacy-system-other', 'SYSTEM')
      on conflict (id) do nothing;
    `);
    await expect(
      linkCompanyStaffUser(db, {
        applicationKey: "reading",
        companyAccountId: "30000000-0000-4000-8000-000000000013",
        companyOrganizationId: "30000000-0000-4000-8000-000000000099",
        localUserId: "legacy-system-other",
      }),
    ).rejects.toThrow();
  });

  it("does not change users row fields on link and writes one audit event", async () => {
    const db = pg as unknown as Db;
    await pg.exec(`
      insert into users (id, username, display_username, role)
      values ('legacy-system-2', 'legacy-admin-2', 'legacy-admin-2', 'SYSTEM')
      on conflict (id) do nothing;
    `);
    const before = (await pg.query<Record<string, unknown>>("select * from users where id = $1", ["legacy-system-2"])).rows[0];
    await linkCompanyStaffUser(db, {
      applicationKey: "reading",
      companyAccountId: "30000000-0000-4000-8000-000000000010",
      companyOrganizationId: "30000000-0000-4000-8000-000000000099",
      localUserId: "legacy-system-2",
    });
    const after = (await pg.query<Record<string, unknown>>("select * from users where id = $1", ["legacy-system-2"])).rows[0];
    expect(after).toEqual(before);
    const audits = await pg.query<{ id: string }>(
      "select id from audit_events where actor_user_id = $1 or target_id = $1",
      ["legacy-system-2"],
    );
    expect(audits.rows).toHaveLength(1);
  });
});
