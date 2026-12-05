/**
 * Red tests for the P4.8 review-deploy runbook.
 *
 * Track: reading_standard_base_20261126. Task: P4.8a. Phase: P4.
 * Design: measure/tracks/reading_standard_base_20261126/review-db-owner-design.md
 * section 6 (the three runbook bugs) and section 7 (the PM-built names).
 *
 * Red state: the runbook still holds the three bugs and the derived names.
 * Every test in this file fails now on the runbook text.
 *
 * The track dir resolves to the archive when it exists (anti-pattern A9).
 *
 * Targeted Red command:
 *   pnpm --filter @reading-advantage/db exec vitest run \
 *     src/__tests__/review-role-rewrite.test.ts \
 *     src/__tests__/review-deploy-runbook.test.ts
 */

import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";

const PACKAGE_ROOT = resolve(import.meta.dirname, "../..");
const REPO_ROOT = resolve(PACKAGE_ROOT, "../..");
const TRACK_DIR = ["measure/archive", "measure/tracks"]
  .map((base) => join(REPO_ROOT, base, "reading_standard_base_20261126"))
  .find((dir) => existsSync(dir)) as string;
const RUNBOOK_PATH = join(TRACK_DIR, "review-deploy.md");

const RUNBOOK = readFileSync(RUNBOOK_PATH, "utf8");

const SECTION_63_HEADING = "### 6.3";

/** The names the PM built. The runbook must use these exact values. */
const REQUIRED_PM_NAMES = [
  "reading-review-run",
  "reading_advantage_demo_review",
  "reading_review_runtime",
  "reading-advantage-review-db-migrate",
  "reading-review-database-url",
  "reading-review-next-public-base-url",
];

/** The derived service-account name the runbook must drop. */
const FORBIDDEN_DERIVED_NAME = "reading-advantage-review-cloud-run";

/**
 * Extracts one section of the runbook.
 * @param heading The heading that starts the section.
 * @returns The section body, without the heading.
 * @throws When the runbook holds no such heading.
 */
function extractSection(heading: string): string {
  const start = RUNBOOK.indexOf(heading);
  if (start === -1) {
    throw new Error(`the runbook must hold the ${heading} section`);
  }
  const body = RUNBOOK.slice(start + heading.length);
  const next = body.search(/^##\s/m);
  return next === -1 ? body : body.slice(0, next);
}

/**
 * Extracts one heredoc body from a text.
 * @param text The text to search.
 * @param tag The heredoc tag.
 * @returns The heredoc body, or an empty string when the tag is absent.
 */
function extractHeredoc(text: string, tag: string): string {
  const marker = `<<'${tag}'\n`;
  const start = text.indexOf(marker);
  if (start === -1) {
    return "";
  }
  const bodyStart = start + marker.length;
  const end = text.indexOf(`\n${tag}\n`, bodyStart);
  return end === -1 ? "" : text.slice(bodyStart, end);
}

/**
 * Removes SQL comments from a text.
 * @param region The SQL text.
 * @returns The text without line and block comments.
 */
function stripSqlComments(region: string): string {
  return region.replace(/\/\*[\s\S]*?\*\//g, " ").replace(/--[^\n]*/g, " ");
}

/**
 * Extracts every SQL region of the runbook.
 * @param document The runbook text.
 * @returns The SQL text of the fenced blocks and the psql heredocs.
 */
function extractSqlRegions(document: string): string[] {
  const regions: string[] = [];
  const fenced = /```sql\n([\s\S]*?)```/g;
  let match: RegExpExecArray | null = fenced.exec(document);
  while (match !== null) {
    regions.push(match[1]);
    match = fenced.exec(document);
  }
  const heredoc = /<<'SQL'\n([\s\S]*?)\nSQL\n/g;
  match = heredoc.exec(document);
  while (match !== null) {
    regions.push(match[1]);
    match = heredoc.exec(document);
  }
  return regions.map(stripSqlComments);
}

/**
 * Splits SQL regions into statements.
 * @param regions The SQL regions.
 * @returns The trimmed statements.
 */
function sqlStatements(regions: string[]): string[] {
  return regions
    .flatMap((region) => region.split(";"))
    .map((statement) => statement.trim())
    .filter((statement) => statement.length > 0);
}

/**
 * Reads every CREATE ROLE statement of the runbook.
 * @param regions The SQL regions.
 * @returns The role name and the attribute list of each CREATE ROLE statement.
 */
function createRoleStatements(
  regions: string[],
): { name: string; body: string }[] {
  const found: { name: string; body: string }[] = [];
  for (const region of regions) {
    const pattern =
      /\bCREATE\s+ROLE\s+(?:IF\s+NOT\s+EXISTS\s+)?(?:"([A-Za-z_][A-Za-z0-9_]*)"|([A-Za-z_][A-Za-z0-9_]*))([^;]*)/gi;
    let match: RegExpExecArray | null = pattern.exec(region);
    while (match !== null) {
      found.push({ name: match[1] ?? match[2], body: match[3] });
      match = pattern.exec(region);
    }
  }
  return found;
}

const SECTION_63 = extractSection(SECTION_63_HEADING);
const SQL_REGIONS = extractSqlRegions(RUNBOOK);
const SQL_STATEMENTS = sqlStatements(SQL_REGIONS);
const GRANT_STATEMENTS = SQL_STATEMENTS.filter((statement) =>
  /\bGRANT\b/i.test(statement),
);
const CREATE_ROLE_STATEMENTS = createRoleStatements(SQL_REGIONS);

describe("review deploy runbook — section 6.3 shell state", () => {
  it("exports FULL_CONNECTION before the job guard uses it", () => {
    const lines = SECTION_63.split("\n");
    const exportIndex = lines.findIndex((line) =>
      /export\s+FULL_CONNECTION/.test(line),
    );
    const guardIndex = lines.findIndex((line) => /GUARD=/.test(line));

    expect(
      exportIndex,
      "section 6.3 must export FULL_CONNECTION before the guard",
    ).toBeGreaterThanOrEqual(0);
    expect(guardIndex, "section 6.3 must build the job guard").toBeGreaterThanOrEqual(0);
    expect(exportIndex).toBeLessThan(guardIndex);
  });
});

describe("review deploy runbook — section 6.3 job resource checks", () => {
  it("reads the job service account from the nested task spec", () => {
    const verification = extractHeredoc(SECTION_63, "PY");
    expect(
      verification,
      "section 6.3 must hold the job verification script",
    ).not.toBe("");

    expect(
      /tplspec\.get\(\s*["']serviceAccountName["']\s*\)/.test(SECTION_63),
      "section 6.3 must not read serviceAccountName from tplspec",
    ).toBe(false);

    const receivers = [
      ...verification.matchAll(
        /([A-Za-z_][A-Za-z0-9_]*)\.get\(\s*["']serviceAccountName["']\s*\)/g,
      ),
    ].map((match) => match[1]);
    expect(
      receivers.length,
      "the verification script must read serviceAccountName",
    ).toBeGreaterThan(0);
    expect(receivers).not.toContain("tplspec");

    const containersReceiver = /([A-Za-z_][A-Za-z0-9_]*)\.get\(\s*["']containers["']/.exec(
      verification,
    )?.[1];
    expect(
      containersReceiver,
      "the verification script must read the containers",
    ).toBeDefined();
    expect(
      receivers,
      "the service account must be read from the same spec that holds the containers",
    ).toContain(containersReceiver);
  });

  it("reads the DATABASE_URL binding from env[].valueFrom.secretKeyRef.name", () => {
    expect(
      RUNBOOK.includes("secretRef.secretKeyRef"),
      "the runbook must not use the secretRef.secretKeyRef shape",
    ).toBe(false);
    expect(
      /["']secretRef["']/.test(SECTION_63),
      "section 6.3 must not read the secret through a secretRef key",
    ).toBe(false);
    expect(SECTION_63.includes("valueFrom")).toBe(true);
    expect(SECTION_63.includes("secretKeyRef")).toBe(true);
    expect(/get\(\s*["']name["']\s*\)/.test(SECTION_63)).toBe(true);
  });
});

describe("review deploy runbook — PM-built names", () => {
  it("uses the PM-built names and drops the derived cloud-run name", () => {
    for (const name of REQUIRED_PM_NAMES) {
      expect(RUNBOOK.includes(name), `the runbook must use ${name}`).toBe(true);
    }
    expect(
      RUNBOOK.includes(FORBIDDEN_DERIVED_NAME),
      `the runbook must not use ${FORBIDDEN_DERIVED_NAME}`,
    ).toBe(false);
  });
});

describe("review deploy runbook — section 6.3 job command", () => {
  it("runs the review migrate script and not the plain migrate", () => {
    expect(
      /review[-:]migrate/.test(SECTION_63),
      "section 6.3 must run the review migrate script",
    ).toBe(true);
    expect(
      /--filter\s+@reading-advantage\/db\s+migrate\b/.test(SECTION_63),
      "section 6.3 must not run the plain migrate command",
    ).toBe(false);
  });
});

describe("review deploy runbook — review role setup SQL", () => {
  it("creates both review roles as NOLOGIN NOINHERIT", () => {
    const auditOwner = CREATE_ROLE_STATEMENTS.find(
      (statement) => statement.name === "review_audit_owner",
    );
    expect(
      auditOwner,
      "the setup SQL must create review_audit_owner",
    ).toBeDefined();
    expect(auditOwner?.body).toMatch(/\bNOLOGIN\b/);
    expect(auditOwner?.body).toMatch(/\bNOINHERIT\b/);

    const queueRuntime = CREATE_ROLE_STATEMENTS.find(
      (statement) => statement.name === "review_queue_runtime",
    );
    expect(
      queueRuntime,
      "the setup SQL must create review_queue_runtime",
    ).toBeDefined();
    expect(queueRuntime?.body).toMatch(/\bNOLOGIN\b/);
    expect(queueRuntime?.body).toMatch(/\bNOINHERIT\b/);
  });

  it("grants review_audit_owner to reading_review_runtime with INHERIT FALSE and SET TRUE and never grants a production role", () => {
    const grant = GRANT_STATEMENTS.find(
      (statement) =>
        /\breview_audit_owner\b/.test(statement) &&
        /\bTO\b[\s\S]*\breading_review_runtime\b/.test(statement),
    );
    expect(
      grant,
      "the setup SQL must grant review_audit_owner to reading_review_runtime",
    ).toBeDefined();
    expect(grant).toMatch(/INHERIT\s+FALSE/i);
    expect(grant).toMatch(/SET\s+TRUE/i);

    const productionGrants = GRANT_STATEMENTS.filter((statement) =>
      /durable_job_(audit_owner|queue_runtime)/.test(statement),
    );
    expect(
      productionGrants,
      "the runbook must never grant a production role to a login",
    ).toEqual([]);
  });
});
