/**
 * Red tests for the three runbook fixes found in the P4.8 browser check.
 *
 * Track: reading_standard_base_20261126. Task: P4.8b. Phase: P4.
 * Source: the PM transcript of 2026-12-02, items 7.2, 8 and 9, and the browser evidence file.
 *
 * Red state: the runbook still asks for an e-mail style username, uses a Mystery article for the
 * audio check, and keeps a BEFORE_DIR file in sections 2.2 and 8 that the PM never kept.
 *
 * The track dir resolves to the archive when it exists (anti-pattern A9).
 *
 * Targeted Red command:
 *   pnpm --filter @reading-advantage/db exec vitest run src/__tests__/review-deploy-runbook-p48b.test.ts
 */

import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";

const PACKAGE_ROOT = resolve(import.meta.dirname, "../..");
const REPO_ROOT = resolve(PACKAGE_ROOT, "../..");
const TRACK_DIR = ["measure/archive", "measure/tracks"]
  .map((base) => join(REPO_ROOT, base, "reading_standard_base_20261126"))
  .find((dir) => existsSync(dir)) as string;
const RUNBOOK = readFileSync(join(TRACK_DIR, "review-deploy.md"), "utf8");

/**
 * Extracts one runbook section up to the next heading of the same or a higher level.
 * @param heading The exact heading line, for example `### 7.2`.
 * @returns The section text after the heading.
 * @throws When the runbook holds no such heading.
 */
function extractSection(heading: string): string {
  const start = RUNBOOK.indexOf(`\n${heading}`);
  if (start === -1) {
    throw new Error(`the runbook must hold the ${heading} section`);
  }
  const body = RUNBOOK.slice(start + heading.length + 1);
  const level = heading.startsWith("###") ? "#{2,3}" : "#{2}";
  const next = body.search(new RegExp(`^${level}\\s`, "m"));
  return next === -1 ? body : body.slice(0, next);
}

const SECTION_22 = extractSection("### 2.2");
const SECTION_72 = extractSection("### 7.2");
const SECTION_8 = extractSection("## 8.");
const SECTION_9 = extractSection("## 9.");

describe("review deploy runbook — section 7.2 sign-in", () => {
  it("tells the PM to sign in with users.username, for example demo-student-b1, and not with the e-mail address", () => {
    expect(SECTION_72).toContain("users.username");
    expect(SECTION_72).toContain("demo-student-b1");
    expect(SECTION_72).not.toMatch(/username \(from seed source\)/i);
  });

  it("uses the seeded Fiction article for the article checks", () => {
    expect(SECTION_72).toContain("Article 1: Fiction Sample");
  });
});

describe("review deploy runbook — section 9 audio check", () => {
  it("proves audio on Article 1: Fiction Sample and says the Mystery article 395cb390 has no seeded narration", () => {
    expect(SECTION_9).toContain("Article 1: Fiction Sample");
    expect(SECTION_9).toContain("395cb390");
    expect(SECTION_9).toMatch(/no seeded (narration|audio)/i);
  });
});

describe("review deploy runbook — sections 2.2 and 8 before state", () => {
  it("does not claim a kept BEFORE_DIR file in section 2.2", () => {
    expect(SECTION_22).not.toContain("BEFORE_DIR");
    expect(SECTION_22).not.toMatch(/before state saved/i);
  });

  it("compares the after state with the preflight record and not with a BEFORE_DIR file in section 8", () => {
    expect(SECTION_8).not.toContain("BEFORE_DIR");
    expect(SECTION_8).toMatch(/preflight record/i);
    expect(SECTION_8).toContain("reading-advantage-web-00794-sdj");
  });
});
