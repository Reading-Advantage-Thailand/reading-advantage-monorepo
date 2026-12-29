// @vitest-environment node
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const appRoot = resolve(import.meta.dirname, "..");
const cloudbuild = readFileSync(resolve(appRoot, "cloudbuild.yaml"), "utf8");
const traffic = readFileSync(resolve(appRoot, "cloudbuild-traffic.yaml"), "utf8");
const grants = readFileSync(
  resolve(appRoot, "scripts/sales-runtime-grants.sql"),
  "utf8",
);
const legacyGrants = readFileSync(
  resolve(appRoot, "scripts/sales-legacy-runtime-grants.sql"),
  "utf8",
);
const roleProvisioning = readFileSync(
  resolve(appRoot, "scripts/sales-runtime-role-provision.sql"),
  "utf8",
);
const roleRunbook = readFileSync(
  resolve(appRoot, "../../docs/deployment/sales-database-role-provisioning.md"),
  "utf8",
);
const probe = readFileSync(
  resolve(appRoot, "scripts/sales-runtime-probe.sql"),
  "utf8",
);
const legacyProbe = readFileSync(
  resolve(appRoot, "scripts/sales-legacy-runtime-probe.sql"),
  "utf8",
);
const probeSetup = readFileSync(
  resolve(appRoot, "scripts/sales-runtime-probe-setup.sql"),
  "utf8",
);
const probeCleanup = readFileSync(
  resolve(appRoot, "scripts/sales-runtime-probe-cleanup.sql"),
  "utf8",
);
const migrationProof = readFileSync(
  resolve(appRoot, "scripts/sales-migration-0042-probe.sql"),
  "utf8",
);
const sourceRoleRepair = readFileSync(
  resolve(appRoot, "scripts/sales-legacy-source-role-repair.sql"),
  "utf8",
);
const rollbackSessionSetup = readFileSync(
  resolve(appRoot, "scripts/sales-legacy-rollback-session-setup.sql"),
  "utf8",
);
const rollbackSessionCleanup = readFileSync(
  resolve(appRoot, "scripts/sales-legacy-rollback-session-cleanup.sql"),
  "utf8",
);
const rollbackVerifier = readFileSync(
  resolve(appRoot, "scripts/verify-legacy-rollback.ts"),
  "utf8",
);
const rollbackReleaseVerifier = readFileSync(
  resolve(appRoot, "scripts/verify-legacy-rollback-release.sh"),
  "utf8",
);
const publicReleaseVerifier = readFileSync(
  resolve(appRoot, "scripts/verify-sales-release.ts"),
  "utf8",
);
const tagCapture = readFileSync(
  resolve(appRoot, "scripts/capture-sales-cloud-run-tag.sh"),
  "utf8",
);
const smoke = readFileSync(resolve(appRoot, "scripts/sales-smoke.sh"), "utf8");
const staticSeed = readFileSync(
  resolve(appRoot, "scripts/static-seed.ts"),
  "utf8",
);
const reviewedSeed = readFileSync(
  resolve(appRoot, "scripts/seed-reviewed-curriculum.ts"),
  "utf8",
);
const releaseInputValidator = readFileSync(
  resolve(appRoot, "scripts/verify-sales-release-inputs.mjs"),
  "utf8",
);
const releaseSourceManifest = readFileSync(
  resolve(appRoot, "scripts/release-source-manifest.mjs"),
  "utf8",
);
const releaseArchive = readFileSync(
  resolve(appRoot, "scripts/create-sales-release-archive.sh"),
  "utf8",
);
const packageJson = readFileSync(resolve(appRoot, "package.json"), "utf8");
const releaseCandidate = JSON.parse(
  readFileSync(resolve(appRoot, "curriculum/release-candidate.json"), "utf8"),
) as {
  approval: {
    status: string;
    reviewer: string | null;
    evidenceSha256: string | null;
    checks: Record<string, boolean>;
  };
};
const curriculumVerifier = readFileSync(
  resolve(appRoot, "scripts/verify-sales-curriculum.ts"),
  "utf8",
);
const cloudIgnore = readFileSync(
  resolve(appRoot, "../../.gcloudignore"),
  "utf8",
);
const oidcCallback = readFileSync(
  resolve(appRoot, "app/api/auth/callback/route.ts"),
  "utf8",
);
const candidatePromotion = readFileSync(
  resolve(appRoot, "scripts/promote-sales-candidate.sh"),
  "utf8",
);

describe("Sales production readiness", () => {
  it("redirects callbacks through the registered public Sales origin", () => {
    expect(oidcCallback).toContain("getPublicOrigin");
    expect(oidcCallback).toContain("new URL(session.returnTo, publicOrigin)");
    expect(oidcCallback).not.toContain("session.returnTo, url.origin");
  });

  it("verifies compatibility and company candidates before traffic cutover", () => {
    expect((cloudbuild + traffic).match(/node:22-slim/g)).toHaveLength(10);
    expect((cloudbuild + traffic).match(/cloud-sql-proxy\/v2\.15\.1/g)).toHaveLength(6);
    expect((cloudbuild + traffic).match(/pnpm@11\.8\.0/g)).toHaveLength(7);
    const pushOrdered = [
      "validate-release-inputs",
      "build-image",
      "push-image",
      "deploy-legacy-rollback",
      "deploy-company-candidate",
      "allow-public-invoker",
      "capture-company-candidate",
      "verify-company-candidate",
    ].map((id) => cloudbuild.indexOf(`id: "${id}"`));
    expect(pushOrdered.every((position) => position >= 0)).toBe(true);
    expect(pushOrdered).toEqual([...pushOrdered].sort((left, right) => left - right));
    const trafficOrdered = [
      "verify-curriculum-backup",
      "migrate-db",
      "doctor-check",
      "build-curriculum-workspace-deps",
      "seed-production-curriculum",
      "verify-production-curriculum",
      "runtime-db-contract",
      "capture-legacy-rollback",
      "verify-repair-verify-legacy-rollback",
      "update-traffic",
    ].map((id) => traffic.indexOf(`id: "${id}"`));
    expect(trafficOrdered.every((position) => position >= 0)).toBe(true);
    expect(trafficOrdered).toEqual([...trafficOrdered].sort((left, right) => left - right));
    for (const id of [
      "migrate-db",
      "doctor-check",
      "seed-production-curriculum",
      "verify-production-curriculum",
      "runtime-db-contract",
      "verify-repair-verify-legacy-rollback",
    ]) {
      expect(cloudbuild).not.toContain(`id: "${id}"`);
    }
    expect(traffic).toContain("SALES_DIRECT_DATABASE_URL");
    expect(cloudbuild).toContain("SALES_DATABASE_URL");
    expect(cloudbuild).toContain("SALES_LEGACY_DATABASE_URL");
    expect(traffic).not.toContain("SALES_PRIVILEGED_ADMIN_DATABASE_URL");
    expect(traffic).not.toContain("sales-runtime-role-provision.sql");
    expect(traffic).toContain("sales-runtime-probe-setup.sql");
    expect(traffic).toContain("sales-runtime-probe-cleanup.sql");
    expect(traffic).toContain("sales-legacy-runtime-grants.sql");
    expect(traffic).toContain("sales-legacy-runtime-probe.sql");
    expect(traffic).toContain(
      "doctor --check --required-migration 0042_company_product_principal_local_unique",
    );
    expect(traffic).toContain(
      'psql "$$SALES_DIRECT_DATABASE_URL" -f apps/sales-advantage/scripts/sales-migration-0042-probe.sql',
    );
    expect(cloudbuild).toContain("SALES_AUTH_MODE=legacy-school");
    expect(cloudbuild).toContain("SALES_AUTH_MODE=company");
    expect(migrationProof).toContain("constraint_record.contype = 'u'");
    expect(migrationProof).toContain(
      "ARRAY['application_key', 'local_user_id']::text[]",
    );
    expect(migrationProof).toContain(
      "ARRAY['application_key', 'company_account_id']::text[]",
    );
    expect(migrationProof).toContain("prosecdef");
    expect(migrationProof).toContain("search_path=pg_catalog");
    expect(migrationProof).toContain(
      "0042 Sales app-local principal split is incomplete",
    );

    const legacyRelease = cloudbuild.slice(
      cloudbuild.indexOf('id: "deploy-legacy-rollback"'),
      cloudbuild.indexOf('id: "deploy-company-candidate"'),
    );
    const combinedVerification = traffic.slice(
      traffic.indexOf('id: "verify-repair-verify-legacy-rollback"'),
      traffic.indexOf('id: "update-traffic"'),
    );
    const legacyCapture = traffic.slice(
      traffic.indexOf('id: "capture-legacy-rollback"'),
      traffic.indexOf('id: "verify-repair-verify-legacy-rollback"'),
    );
    const companyCandidate = cloudbuild.slice(
      cloudbuild.indexOf('id: "deploy-company-candidate"'),
      cloudbuild.indexOf('id: "capture-company-candidate"'),
    );
    expect(legacyRelease).toContain("--no-traffic");
    expect(legacyRelease).toContain("--tag=legacy-rollback");
    expect(legacyRelease).toContain(
      "DATABASE_URL=SALES_LEGACY_DATABASE_URL:latest",
    );
    expect(legacyRelease).not.toContain("SALES_DATABASE_URL:latest");
    expect(legacyCapture).toContain("capture-sales-cloud-run-tag.sh");
    expect(legacyCapture).toContain("capture-sales-cloud-run-tag.sh");
    expect(
      combinedVerification.match(/verify-legacy-rollback-release\.sh/g),
    ).toHaveLength(2);
    expect(
      combinedVerification.indexOf("verify-legacy-rollback-release.sh"),
    ).toBeLessThan(
      combinedVerification.indexOf("sales-legacy-source-role-repair.sql"),
    );
    expect(
      combinedVerification.indexOf("sales-legacy-source-role-repair.sql"),
    ).toBeLessThan(
      combinedVerification.lastIndexOf("verify-legacy-rollback-release.sh"),
    );
    expect(combinedVerification).toContain("repair_manifest_sha256");
    expect(combinedVerification).toContain(
      '--set=release_commit_sha="$_RELEASE_COMMIT_SHA"',
    );
    expect(combinedVerification).not.toMatch(/password/i);

    expect(companyCandidate).toContain("--tag=candidate");
    expect(companyCandidate).toContain("--no-traffic");
    expect(companyCandidate).toContain(
      "DATABASE_URL=SALES_DATABASE_URL:latest",
    );
    expect(companyCandidate).not.toContain("SALES_LEGACY_DATABASE_URL:latest");
    expect(companyCandidate).not.toContain("AUTH_SECRET=");
    // The candidate pipeline now stops before the acceptance-gated traffic shift.
    expect(cloudbuild).not.toContain('id: "shift-company-traffic"');
    expect(cloudbuild).not.toContain('id: "verify-custom-domain"');
    expect(cloudbuild).not.toContain("--to-revisions=");
    expect(candidatePromotion).toContain('^status: pass$');
    expect(candidatePromotion).toContain(
      '--to-revisions="$CANDIDATE_REVISION=100"',
    );
    expect(candidatePromotion).toContain(
      "SALES_RELEASE_BASE_URL=https://sales.reading-advantage.com",
    );
    expect(traffic).toContain(
      "projects/$PROJECT_ID/secrets/SALES_LEGACY_SOURCE_ROLE_REPAIR_MANIFEST/versions/latest",
    );

    expect(tagCapture).toContain("status.latestCreatedRevisionName");
    expect(tagCapture).toContain("image_summary.digest");
    expect(tagCapture).toContain("spec.containers[0].image");
    expect(tagCapture).toContain(
      '"$tagged_revision" != "$latest_created_revision"',
    );
    expect(tagCapture).toContain(
      '"$revision_image" != "${expected_repository}@${expected_digest}"',
    );
    expect(rollbackReleaseVerifier).toContain("trap cleanup EXIT");
    expect(rollbackReleaseVerifier).toContain(
      "SALES_LEGACY_SOURCE_ROLE_REPAIR_MANIFEST",
    );
    expect(publicReleaseVerifier).toContain('new URL("/api/health", baseUrl)');
    expect(publicReleaseVerifier).toContain('new URL("/api/ready", baseUrl)');

    expect(sourceRoleRepair).toContain("repair_manifest is required");
    expect(sourceRoleRepair).toContain("repair_manifest_sha256 is required");
    expect(sourceRoleRepair).toContain("release_build_id is required");
    expect(sourceRoleRepair).toContain("release_commit_sha is required");
    expect(sourceRoleRepair).toContain(
      "'accountId', 'expectedCurrentRole', 'targetRole'",
    );
    expect(sourceRoleRepair).toContain("mapping_count <> 1");
    expect(sourceRoleRepair).toContain("expected_mapping_count <> 1");
    expect(sourceRoleRepair).toContain("observed_source_role = target_role");
    expect(sourceRoleRepair).toContain(
      "observed_source_role <> expected_current_role",
    );
    expect(sourceRoleRepair).toContain("completed_audit_count = 1");
    expect(sourceRoleRepair).toContain("'manifestSha256', manifest_sha256");
    expect(sourceRoleRepair).toContain("'releaseBuildId', release_build_id");
    expect(sourceRoleRepair).toContain(
      "'releaseCommitSha', release_commit_sha",
    );
    expect(sourceRoleRepair).toContain(
      "'sales-source-role-repair:' || account_id::text",
    );
    expect(sourceRoleRepair).toContain("INSERT INTO audit_events");
    expect(sourceRoleRepair).toContain("sales:legacy_source_role_repaired");
    expect(sourceRoleRepair).not.toContain("00000000-0000-4000");
    expect(rollbackSessionSetup).toContain("INSERT INTO sessions");
    expect(rollbackSessionSetup).toContain("observed_role = target_role");
    expect(rollbackSessionSetup).toContain("completed_audit_count <> 1");
    expect(rollbackSessionCleanup).toContain("DELETE FROM sessions");
    expect(rollbackSessionCleanup).toContain(
      "Sales rollback probe cleanup failed",
    );
    expect(rollbackVerifier).toContain(
      "SALES_LEGACY_SOURCE_ROLE_REPAIR_MANIFEST",
    );
    expect(rollbackVerifier).toContain("expectedUserId");
    expect(rollbackVerifier).not.toMatch(/password/i);
  });

  it("seeds only deterministic approved curriculum and gates exact completeness", () => {
    const inputStep = cloudbuild.slice(
      cloudbuild.indexOf('id: "validate-release-inputs"'),
      cloudbuild.indexOf('id: "build-image"'),
    );
    const backupStep = traffic.slice(
      traffic.indexOf('id: "verify-curriculum-backup"'),
      traffic.indexOf('id: "migrate-db"'),
    );
    const preBuildSteps = cloudbuild.slice(
      0,
      cloudbuild.indexOf('id: "build-image"'),
    );
    const seedStep = traffic.slice(
      traffic.indexOf('id: "seed-production-curriculum"'),
      traffic.indexOf('id: "verify-production-curriculum"'),
    );
    const verifyStep = traffic.slice(
      traffic.indexOf('id: "verify-production-curriculum"'),
      traffic.indexOf('id: "runtime-db-contract"'),
    );
    expect(backupStep).toContain("_CURRICULUM_BACKUP_ID");
    expect(backupStep).toContain("_CURRICULUM_BACKUP_NOT_BEFORE");
    expect(backupStep).toContain("verify-sales-release-inputs.mjs backup-live");
    expect(preBuildSteps.match(/name: "node:22-slim"/g)).toHaveLength(1);
    expect(backupStep.match(/name: "node:22-slim"/g)).toHaveLength(1);
    expect(inputStep).toContain("release-source-manifest.mjs verify");
    expect(inputStep).toContain("_RELEASE_SOURCE_MANIFEST_SHA256");
    expect(cloudbuild).not.toContain("$${COMMIT_SHA");
    expect(cloudbuild).not.toContain('"$COMMIT_SHA"');
    expect(cloudbuild).not.toContain("gcloud sql backups describe");
    expect(releaseInputValidator).toContain("ONE_HOUR_NANOSECONDS");
    expect(releaseInputValidator).toContain("parseRfc3339Nanoseconds");
    expect(releaseInputValidator).toContain("metadata.google.internal");
    expect(releaseInputValidator).toContain("endTime <= boundary");
    expect(releaseSourceManifest).toContain("SALES_RELEASE_SOURCE_ARCHIVE_MISMATCH");
    expect(releaseSourceManifest).toContain("expectedManifestSha256");
    expect(releaseArchive).toContain("git archive --format=tar");
    expect(releaseArchive).toContain(
      "apps/sales-advantage/release-source.json",
    );
    expect(releaseArchive).toContain(
      "measure/archive/sales_advantage_golive_20260701/curriculum-approval.json",
    );
    expect(roleRunbook).toContain(
      '"${release_commit_sha}:apps/sales-advantage/scripts/create-sales-release-archive.sh"',
    );
    expect(roleRunbook).toContain('bash -s -- "$release_commit_sha"');
    expect(roleRunbook).not.toContain(
      "bash apps/sales-advantage/scripts/create-sales-release-archive.sh",
    );
    expect(traffic).toContain(
      '_CURRICULUM_BACKUP_ID: "REQUIRED_CURRICULUM_BACKUP_ID"',
    );
    expect(traffic).toContain(
      '_CURRICULUM_BACKUP_NOT_BEFORE: "REQUIRED_CURRICULUM_BACKUP_NOT_BEFORE"',
    );
    expect(cloudbuild).toContain(
      '_RELEASE_SOURCE_MANIFEST_SHA256: "REQUIRED_RELEASE_SOURCE_MANIFEST_SHA256"',
    );
    expect(seedStep).toContain("seed:production-curriculum");
    expect(verifyStep).toContain("verify:production-curriculum");
    expect(seedStep).toContain(
      'secretEnv:\n      - "SALES_DIRECT_DATABASE_URL"',
    );
    expect(verifyStep).toContain(
      'secretEnv:\n      - "SALES_DIRECT_DATABASE_URL"',
    );
    expect(seedStep).not.toContain("SALES_DATABASE_URL");
    expect(verifyStep).not.toContain("SALES_DATABASE_URL");
    const dependencyBuild = traffic.slice(
      traffic.indexOf('id: \"build-curriculum-workspace-deps\"'),
      traffic.indexOf('id: "seed-production-curriculum"'),
    );
    expect(cloudIgnore).toContain("**/dist");
    expect(cloudIgnore.split(/\r?\n/)).not.toContain(".gcloudignore");
    expect(dependencyBuild).toContain(
      "pnpm --recursive --filter @reading-advantage/domain...",
    );
    expect(cloudbuild).toContain(
      "pnpm_config_verify_deps_before_run=warn",
    );
    expect(dependencyBuild).toContain("--workspace-concurrency=2");
    expect(dependencyBuild).toContain("--if-present run build");
    expect(dependencyBuild).not.toContain("pnpm turbo");
    expect(dependencyBuild).not.toContain("DATABASE_URL");
    expect(staticSeed).toContain("reading-advantage-sales-curriculum-v1");
    expect(staticSeed).toContain("database.transaction");
    expect(staticSeed).toContain("already-complete");
    expect(staticSeed).toContain("reconciled");
    expect(staticSeed).toContain(
      "SALES_CURRICULUM_PREDECESSOR_GRAPH_SHA256",
    );
    expect(staticSeed).toContain("SALES_CURRICULUM_OWNER_APPROVAL_SHA256");
    expect(staticSeed).toContain("SALES_CURRICULUM_APPROVED_GRAPH_SHA256");
    expect(staticSeed).toContain("IN ACCESS EXCLUSIVE MODE");
    expect(staticSeed).toContain('isolationLevel: "serializable"');
    expect(staticSeed).toContain("sales_curriculum_progress_snapshot");
    expect(staticSeed).toContain("INSERT INTO sales_progress");
    expect(staticSeed.match(/EXCEPT ALL/g)).toHaveLength(2);
    expect(staticSeed).not.toContain("transaction.insert(salesProgress)");
    expect(staticSeed).toContain("SALES_CURRICULUM_INCOMPLETE_OR_INCONSISTENT");
    expect(staticSeed).toContain('reviewStatus: "approved"');
    expect(reviewedSeed).toContain("SALES_CURRICULUM_FORCE_RESEED_FORBIDDEN");
    expect(staticSeed).toContain(
      "SALES_CURRICULUM_DIRECT_SEED_FORBIDDEN_USE_REVIEWED_ENTRYPOINT",
    );
    expect(curriculumVerifier).toContain("verifyProductionSalesCurriculum");
    expect(curriculumVerifier).toContain("PINNED_SALES_CURRICULUM_COUNTS");
    expect(curriculumVerifier).toContain(
      "PINNED_SALES_CURRICULUM_GRAPH_SHA256",
    );
    expect(curriculumVerifier).not.toContain('from "./static-seed"');
    expect(staticSeed).not.toContain("client.end({ timeout: 5 })");
    expect(reviewedSeed).toContain("client.end({ timeout: 5 })");
    expect(curriculumVerifier).toContain("client.end({ timeout: 5 })");
    expect(packageJson).toContain(
      '"seed:production-curriculum": "tsx scripts/seed-reviewed-curriculum.ts"',
    );
    expect(reviewedSeed).toContain("assertCurriculumReleaseReady");
    expect(reviewedSeed).toContain("SALES_CURRICULUM_APPROVAL_SHA256");
    expect(reviewedSeed).toContain("release-candidate.json");
    expect(releaseCandidate.approval).toMatchObject({
      status: "approved",
      reviewer: "owner (PM)",
      evidenceSha256:
        "09118c17dbd8edfe9fe5d9c1c04dadc0276657f0ca939db64580df5b17bbf58d",
    });
    expect(Object.values(releaseCandidate.approval.checks)).toEqual([
      true,
      true,
      true,
      true,
    ]);
  });

  it("separates company runtime access from the compatibility credential", () => {
    for (const contract of [grants, legacyGrants]) {
      expect(contract).not.toMatch(/GRANT\s+ALL\s+PRIVILEGES/i);
      expect(contract).not.toMatch(/GRANT[^;]+ON\s+ALL\s+TABLES/i);
      expect(contract).toMatch(/DO \$\$/);
      expect(contract).toContain("durable_job_audit_events");
      expect(contract).toContain("review_job_adoption_audit_events");
      expect(contract).toContain("durable_job_audit_owner");
      expect(contract).toContain("durable_job_queue_runtime");
      expect(contract).toMatch(
        /owner_name\s+IN\s*\(\s*'durable_job_audit_owner'\s*,\s*'durable_job_queue_runtime'\s*\)/,
      );
      expect(
        contract.match(
          /\bowner_name\s+IN\s*\(\s*'durable_job_audit_owner'\s*,\s*'durable_job_queue_runtime'\s*\)/g,
        ),
      ).toHaveLength(3);
      expect(contract).toMatch(
        /attached_table_owner_name\s+IN\s*\(\s*'durable_job_audit_owner'\s*,\s*'durable_job_queue_runtime'\s*\)/,
      );
      expect(contract).toContain("pg_proc");
      expect(contract).toContain("pg_depend");
      expect(contract).toContain("attached_table_owner_name");
      expect(contract).not.toMatch(
        /\bON\s+ALL\b/i,
      );
    }
    expect(grants).not.toMatch(
      /REVOKE\s+ALL\s+PRIVILEGES\s+ON\s+ALL\s+TABLES\s+IN\s+SCHEMA\s+public\s+FROM\s+sales_runtime;/i,
    );
    expect(legacyGrants).not.toMatch(
      /REVOKE\s+ALL\s+PRIVILEGES\s+ON\s+ALL\s+TABLES\s+IN\s+SCHEMA\s+public\s+FROM\s+sales_legacy_runtime;/i,
    );
    expect(grants).not.toMatch(
      /REVOKE\s+ALL\s+PRIVILEGES\s+ON\s+ALL\s+(?:FUNCTIONS|ROUTINES|SEQUENCES)\s+IN\s+SCHEMA\s+public\s+FROM\s+sales_runtime;/i,
    );
    expect(legacyGrants).not.toMatch(
      /REVOKE\s+ALL\s+PRIVILEGES\s+ON\s+ALL\s+(?:FUNCTIONS|ROUTINES|SEQUENCES)\s+IN\s+SCHEMA\s+public\s+FROM\s+sales_legacy_runtime;/i,
    );
    expect(grants).toContain("GRANT SELECT ON TABLE users TO sales_runtime;");
    expect(grants).toContain(
      "GRANT SELECT ON TABLE company_product_principals TO sales_runtime;",
    );
    expect(grants).toMatch(
      /GRANT EXECUTE ON FUNCTION\s+sync_sales_company_principal\(uuid, text, uuid, text, text\)\s+TO sales_runtime;/,
    );
    for (const relation of ["accounts", "sessions", "login_attempts"]) {
      expect(grants).not.toMatch(
        new RegExp(`GRANT[^;]+TABLE ${relation}`, "i"),
      );
      expect(probe).toMatch(
        new RegExp(
          `has_table_privilege\\(\\s*current_user, '${relation}', 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE'`,
        ),
      );
    }
    for (const relation of [
      "durable_job_audit_events",
      "review_job_adoption_audit_events",
    ]) {
      expect(grants).not.toMatch(
        new RegExp(`GRANT[^;]+TABLE ${relation}`, "i"),
      );
      expect(legacyGrants).not.toMatch(
        new RegExp(`GRANT[^;]+TABLE ${relation}`, "i"),
      );
    }
    expect(grants).not.toMatch(/GRANT[^;]+UPDATE[^;]+TABLE users/i);
    expect(grants).not.toMatch(
      /GRANT[^;]+(?:INSERT|UPDATE|DELETE)[^;]+TABLE company_product_principals/i,
    );
    expect(probe).toContain("sync_sales_company_principal");
    expect(probe).toMatch(/INSERT INTO sales_roleplay_attempts/);
    expect(probe).toMatch(/UPDATE sales_progress/);
    expect(legacyGrants).toContain(
      "GRANT SELECT ON TABLE accounts TO sales_legacy_runtime;",
    );
    expect(legacyGrants).toMatch(
      /GRANT UPDATE \(password, updated_at\) ON TABLE accounts\s+TO sales_legacy_runtime;/,
    );
    expect(legacyGrants).toContain(
      "GRANT SELECT, INSERT, DELETE ON TABLE sessions TO sales_legacy_runtime;",
    );
    expect(legacyGrants).toMatch(
      /GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE login_attempts\s+TO sales_legacy_runtime;/,
    );
    expect(legacyGrants).not.toMatch(
      /GRANT[^;]+(?:INSERT|UPDATE|DELETE)[^;]+TABLE users/i,
    );
    expect(legacyGrants).not.toMatch(
      /GRANT[^;]+(?:INSERT|UPDATE|DELETE)[^;]+TABLE company_product_principals/i,
    );
    expect(legacyGrants).not.toContain("sync_sales_company_principal");
    expect(legacyProbe).toContain("forbidden provisioning privileges");
    expect(legacyProbe).toContain("INSERT INTO sessions");
    expect(legacyProbe).toContain("INSERT INTO login_attempts");
    expect(legacyProbe).toContain("UPDATE accounts");
    for (const contract of [probe, legacyProbe]) {
      expect(contract).toContain("BEGIN;");
      expect(contract).toContain("ROLLBACK;");
      expect(contract).toContain("probe_owner");
    }
    for (const contract of [probeSetup, probeCleanup]) {
      expect(contract).toContain("probe_owner");
      expect(contract).toContain("md5(");
      expect(contract).not.toContain("00000000-0000-0000-0000-000000000051");
      expect(contract).not.toContain("00000000-0000-0000-0000-000000000053");
    }
    expect(probe).toContain("rolsuper");
    expect(probe).toContain("rolcreaterole");
    expect(probe).toContain("rolcreatedb");
    expect(probe).toContain("rolbypassrls");
    expect(probe).toContain("rolinherit");
    expect(probe).toContain("rolreplication");
    expect(grants).not.toMatch(/ALTER\s+ROLE/i);
    expect(roleProvisioning).toMatch(
      /BEGIN;[\s\S]+Both Sales runtime identities must already exist[\s\S]+ALTER ROLE sales_runtime[\s\S]+ALTER ROLE sales_legacy_runtime[\s\S]+COMMIT;/,
    );
    expect(roleProvisioning).toContain(") <> 2 THEN");
    expect(roleProvisioning).toMatch(
      /ALTER ROLE sales_runtime NOCREATEDB NOCREATEROLE NOINHERIT/,
    );
    expect(roleProvisioning).toMatch(
      /ALTER ROLE sales_legacy_runtime NOCREATEDB NOCREATEROLE NOINHERIT/,
    );
    expect(roleProvisioning).toContain(
      "rolsuper OR rolreplication OR rolbypassrls",
    );
    expect(roleProvisioning).toContain(
      "Sales runtime identities retain a forbidden sensitive attribute",
    );
    expect(roleProvisioning).not.toMatch(
      /ALTER ROLE sales_(?:legacy_)?runtime[^;]*(?:NOSUPERUSER|NOREPLICATION|NOBYPASSRLS)/,
    );
    expect(roleRunbook).toContain("SALES_PRIVILEGED_ADMIN_DATABASE_URL");
    expect(roleRunbook).toContain("sales_migration");
    expect(roleRunbook).toContain("sales_legacy_runtime");
    expect(roleRunbook).toContain("SALES_LEGACY_DATABASE_URL");
    expect(roleRunbook).toContain("NOCREATEROLE");
    expect(probe).toContain("pg_auth_members");
    expect(probe).toContain(
      "has_schema_privilege(current_user, 'public', 'CREATE')",
    );
    expect(probe).toContain("must not own the database");
    expect(probe).toContain("must not own application relations");
    expect(probe).toContain("representative forbidden operations");
  });

  it("requires the approval record before the first database write", () => {
    const beforeMigration = traffic.slice(0, traffic.indexOf('id: "migrate-db"'));
    expect(beforeMigration).toContain(
      "test -s measure/archive/sales_advantage_golive_20260701/curriculum-approval.json",
    );
  });

  it("requires the exact unauthenticated tRPC response", () => {
    expect(smoke).toContain('"$BASE_URL/en"');
    expect(smoke).toContain("/api/trpc/sales.dashboard?input=");
    expect(smoke).toContain('if [ "$HTTP_STATUS" = "401" ]');
    expect(smoke).not.toContain("unexpected but not blocking");
    expect(smoke).not.toContain("may be a public endpoint");
  });
});
