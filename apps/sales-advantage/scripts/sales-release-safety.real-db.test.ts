// @vitest-environment node
import { spawnSync } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { resolve } from "node:path";

import { beforeAll, describe, expect, it } from "vitest";

const adminUrl = process.env.SALES_TEST_ADMIN_DATABASE_URL;
const migrationUrl = process.env.SALES_TEST_DIRECT_DATABASE_URL;
const runtimeUrl = process.env.SALES_TEST_DATABASE_URL;
const legacyRuntimeUrl = process.env.SALES_TEST_LEGACY_DATABASE_URL;
const appRoot = resolve(import.meta.dirname, "..");

const describeDisposableDatabase =
  adminUrl &&
  migrationUrl &&
  runtimeUrl &&
  legacyRuntimeUrl &&
  process.env.SALES_RELEASE_SAFETY_TEST_ACK === "DISPOSABLE_LOCAL_DATABASE"
    ? describe
    : describe.skip;

/** Runs one release SQL file with psql and returns the exit status and all output. */
function runFile(
  url: string,
  file: string,
  variables: Readonly<Record<string, string>> = {},
) {
  const result = spawnSync(
    "psql",
    [
      "--no-psqlrc",
      url,
      ...Object.entries(variables).map(
        ([key, value]) => `--set=${key}=${value}`,
      ),
      "-f",
      resolve(appRoot, "scripts", file),
    ],
    { encoding: "utf8" },
  );
  return {
    status: result.status,
    output: `${result.stdout}${result.stderr}`,
  };
}

/** Runs one test SQL command and returns its unaligned output. */
function sql(command: string): string {
  const result = spawnSync(
    "psql",
    ["--no-psqlrc", adminUrl!, "-v", "ON_ERROR_STOP=1", "-Atqc", command],
    { encoding: "utf8" },
  );
  if (result.status !== 0) throw new Error(result.stderr);
  return result.stdout.trim();
}

/** Returns every privilege that one role holds on public relations and functions. */
function privileges(role: string): string {
  return sql(`
    SELECT coalesce(string_agg(line, E'\\n' ORDER BY line), '') FROM (
      SELECT relation.relname || ':' || acl.privilege_type AS line
        FROM pg_class relation
        JOIN pg_namespace space ON space.oid = relation.relnamespace
        CROSS JOIN LATERAL aclexplode(relation.relacl) acl
       WHERE space.nspname = 'public' AND acl.grantee = '${role}'::regrole
      UNION ALL
      SELECT relation.relname || '.' || attribute.attname || ':' || acl.privilege_type
        FROM pg_attribute attribute
        JOIN pg_class relation ON relation.oid = attribute.attrelid
        CROSS JOIN LATERAL aclexplode(attribute.attacl) acl
       WHERE acl.grantee = '${role}'::regrole
      UNION ALL
      SELECT routine.proname || '():' || acl.privilege_type
        FROM pg_proc routine
        CROSS JOIN LATERAL aclexplode(routine.proacl) acl
       WHERE acl.grantee = '${role}'::regrole
    ) held
  `);
}

/** Returns the shared curriculum and all learner progress as one comparable value. */
function curriculumAndProgress(): string {
  return sql(`
    SELECT concat_ws(E'\\n',
      (SELECT string_agg(id || ':' || slug || ':' || "order", ',' ORDER BY id) FROM sales_modules),
      (SELECT string_agg(id || ':' || module_id || ':' || "order" || ':' || review_status, ',' ORDER BY id) FROM sales_lessons),
      (SELECT string_agg(id || ':' || review_status, ',' ORDER BY id) FROM sales_rubrics),
      (SELECT string_agg(id::text, ',' ORDER BY id) FROM sales_roleplay_scenarios),
      (SELECT string_agg(user_id || ':' || lesson_id || ':' || status, ',' ORDER BY id) FROM sales_progress))
  `);
}

const moduleId = "10000000-0000-4000-8000-000000000001";
const lessonId = "10000000-0000-4000-8000-000000000002";
const rubricId = "10000000-0000-4000-8000-000000000003";
const scenarioId = "10000000-0000-4000-8000-000000000004";

const insertScenario = `INSERT INTO sales_roleplay_scenarios
  (id, lesson_id, persona_name, persona_role, situation, objective, rubric_id, "order")
  VALUES ('${scenarioId}', '${lessonId}', 'p', 'r', 's', 'o', '${rubricId}', 1)
  ON CONFLICT (id) DO NOTHING`;

describeDisposableDatabase("Sales release safety (real PostgreSQL)", () => {
  beforeAll(() => {
    sql(`
      INSERT INTO sales_modules (id, slug, title, description, phase, "order")
        VALUES ('${moduleId}', 'safety-module', 'm', 'd', 'Foundations', 1)
        ON CONFLICT (id) DO NOTHING;
      INSERT INTO sales_lessons (id, module_id, title, type, content, "order", review_status)
        VALUES ('${lessonId}', '${moduleId}', 'l', 'roleplay', 'c', 1, 'approved')
        ON CONFLICT (id) DO NOTHING;
      INSERT INTO sales_rubrics (id, name, criteria_json, review_status)
        VALUES ('${rubricId}', 'safety-rubric', '[]'::jsonb, 'approved')
        ON CONFLICT (id) DO NOTHING;
      ${insertScenario};
      INSERT INTO users (id, username, display_username, name, role, cefr_level)
        VALUES ('safety-learner', 'safety-learner', 'safety-learner', 'Learner', 'SALES_REP', 'N/A')
        ON CONFLICT (id) DO NOTHING;
      INSERT INTO sales_progress (id, user_id, lesson_id, status)
        VALUES ('10000000-0000-4000-8000-000000000005', 'safety-learner', '${lessonId}', 'completed')
        ON CONFLICT DO NOTHING;
    `);
    for (const file of [
      "sales-runtime-grants.sql",
      "sales-legacy-runtime-grants.sql",
    ]) {
      const applied = runFile(migrationUrl!, file);
      if (applied.status !== 0) throw new Error(applied.output);
    }
  });

  describe("runtime grant replacement", () => {
    it.each([
      {
        role: "sales_runtime",
        file: "sales-runtime-grants.sql",
        breakIt:
          "ALTER FUNCTION sync_sales_company_principal(uuid,text,uuid,text,text) RENAME TO sync_sales_company_principal_moved",
        restore:
          "ALTER FUNCTION sync_sales_company_principal_moved(uuid,text,uuid,text,text) RENAME TO sync_sales_company_principal",
      },
      {
        role: "sales_legacy_runtime",
        file: "sales-legacy-runtime-grants.sql",
        breakIt: "ALTER TABLE accounts RENAME TO accounts_moved",
        restore: "ALTER TABLE accounts_moved RENAME TO accounts",
      },
    ])(
      "keeps the prior $role access when a later grant fails",
      ({ role, file, breakIt, restore }) => {
        const before = privileges(role);
        expect(before).toContain("sales_progress:SELECT");
        sql(breakIt);
        let failed: ReturnType<typeof runFile>;
        try {
          failed = runFile(migrationUrl!, file);
        } finally {
          sql(restore);
        }
        const after = privileges(role);
        const repaired = runFile(migrationUrl!, file);
        expect(failed.status).not.toBe(0);
        expect(after).toBe(before);
        expect(repaired.status).toBe(0);
        expect(privileges(role)).toBe(before);
      },
    );
  });

  describe("runtime probe", () => {
    it("leaves shared curriculum unchanged when the run stops after setup", () => {
      const before = curriculumAndProgress();
      const owner = randomUUID();
      const setup = runFile(migrationUrl!, "sales-runtime-probe-setup.sql", {
        probe_owner: owner,
      });
      const interrupted = curriculumAndProgress();
      runFile(migrationUrl!, "sales-runtime-probe-cleanup.sql", {
        probe_owner: owner,
      });
      expect(setup.status).toBe(0);
      expect(interrupted).toBe(before);
    });

    it("passes both probes after an interrupted run and keeps learner rows", () => {
      const before = curriculumAndProgress();
      const interrupted = randomUUID();
      const owner = randomUUID();
      const statuses = [
        runFile(migrationUrl!, "sales-runtime-probe-setup.sql", {
          probe_owner: interrupted,
        }),
        runFile(migrationUrl!, "sales-runtime-probe-setup.sql", {
          probe_owner: owner,
        }),
        runFile(runtimeUrl!, "sales-runtime-probe.sql", { probe_owner: owner }),
        runFile(legacyRuntimeUrl!, "sales-legacy-runtime-probe.sql", {
          probe_owner: owner,
        }),
        runFile(migrationUrl!, "sales-runtime-probe-cleanup.sql", {
          probe_owner: owner,
        }),
        runFile(migrationUrl!, "sales-runtime-probe-cleanup.sql", {
          probe_owner: interrupted,
        }),
      ];
      expect(statuses.map((run) => run.status)).toEqual([0, 0, 0, 0, 0, 0]);
      expect(curriculumAndProgress()).toBe(before);
      expect(
        sql("SELECT count(*) FROM users WHERE username LIKE '__sales_probe%'"),
      ).toBe("0");
    });

    it("fails when the curriculum holds no roleplay scenario to probe", () => {
      const owner = randomUUID();
      sql(`DELETE FROM sales_roleplay_scenarios WHERE id = '${scenarioId}'`);
      let probe: ReturnType<typeof runFile>;
      try {
        runFile(migrationUrl!, "sales-runtime-probe-setup.sql", {
          probe_owner: owner,
        });
        probe = runFile(runtimeUrl!, "sales-runtime-probe.sql", {
          probe_owner: owner,
        });
      } finally {
        runFile(migrationUrl!, "sales-runtime-probe-cleanup.sql", {
          probe_owner: owner,
        });
        sql(insertScenario);
      }
      expect(probe.status).not.toBe(0);
      expect(probe.output).toContain("needs a seeded roleplay scenario");
    });
  });

  describe("release logs", () => {
    const accountId = randomUUID();
    const unknownAccountId = randomUUID();
    const tokenHash = createHash("sha256").update(randomUUID()).digest("hex");
    const manifest = JSON.stringify({
      accountId,
      expectedCurrentRole: "SALES_REP",
      targetRole: "INTERN",
    });
    const manifestHash = createHash("sha256").update(manifest).digest("hex");
    const secrets = [
      accountId,
      unknownAccountId,
      tokenHash,
      manifestHash,
      "expectedCurrentRole",
      "INTERN",
      "synthetic-private-value",
    ];
    const newSessionId = () => `__sales_rollback_probe__:${randomUUID()}`;
    const setupSession = (repairManifest: string, sessionId = newSessionId()) =>
      runFile(migrationUrl!, "sales-legacy-rollback-session-setup.sql", {
        probe_session_id: sessionId,
        session_token_hash: tokenHash,
        repair_manifest: repairManifest,
      });
    const repair = (repairManifest: string) =>
      runFile(migrationUrl!, "sales-legacy-source-role-repair.sql", {
        repair_manifest: repairManifest,
        repair_manifest_sha256: manifestHash,
        release_build_id: randomUUID(),
        release_commit_sha: "a".repeat(40),
      });
    const badManifests = [
      manifest.slice(0, -1),
      JSON.stringify({
        accountId: "synthetic-private-value",
        expectedCurrentRole: "SALES_REP",
        targetRole: "INTERN",
      }),
      manifest.replace(accountId, unknownAccountId),
    ];

    /** Requires that no synthetic private value reaches the psql output. */
    function expectNoPrivateValue(output: string) {
      for (const secret of secrets) expect(output).not.toContain(secret);
    }

    beforeAll(() => {
      sql(`
        INSERT INTO users (id, username, display_username, name, role, cefr_level)
          VALUES ('${accountId}', 'src-${accountId}', 'src-${accountId}', 's', 'SALES_REP', 'N/A'),
                 ('sales:${accountId}', 'loc-${accountId}', 'loc-${accountId}', 'l', 'SALES_REP', 'N/A');
        INSERT INTO company_product_principals
          (organization_id, organization_key, company_account_id, application_key, local_user_id, role_key)
          VALUES ('${randomUUID()}', 'internal-company', '${accountId}', 'sales', 'sales:${accountId}', 'SALES_REP');
      `);
    });

    it("prints no private input for a successful session setup", () => {
      const sessionId = newSessionId();
      const result = setupSession(manifest, sessionId);
      expect(result.status).toBe(0);
      expectNoPrivateValue(result.output);
    });

    it("prints no private input when the session token already exists", () => {
      const result = setupSession(manifest);
      sql("DELETE FROM sessions");
      expect(result.status).not.toBe(0);
      expectNoPrivateValue(result.output);
    });

    it("prints no private input for a rejected session manifest", () => {
      for (const bad of badManifests) {
        const result = setupSession(bad);
        expect(result.status).not.toBe(0);
        expectNoPrivateValue(result.output);
      }
    });

    it("prints no private input for a rejected repair manifest", () => {
      for (const bad of badManifests) {
        const result = repair(bad);
        expect(result.status).not.toBe(0);
        expectNoPrivateValue(result.output);
      }
    });

    it("repairs the role once without printing private input", () => {
      for (const result of [repair(manifest), repair(manifest)]) {
        expect(result.status).toBe(0);
        expectNoPrivateValue(result.output);
      }
      expect(sql(`SELECT role FROM users WHERE id = '${accountId}'`)).toBe(
        "INTERN",
      );
    });
  });
});
