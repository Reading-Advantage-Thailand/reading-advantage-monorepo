import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  APPROVED_REVIEW_ROLE_COUNTS,
  assertReviewDatabaseIdentity,
  prepareReviewMigrationFolder,
  resolveReviewTargets,
} from "../review-role-rewrite.js";

const DRIZZLE_DIR = resolve(import.meta.dirname, "../../drizzle");
const tempDirs: string[] = [];

afterEach(() => {
  while (tempDirs.length > 0) {
    rmSync(tempDirs.pop() as string, { recursive: true, force: true });
  }
});

describe("review-migrate entry point guards", () => {
  it("accepts the default targets and the allowlisted names", () => {
    expect(resolveReviewTargets({})).toEqual({
      auditOwnerTarget: "review_audit_owner",
      queueRuntimeTarget: "review_queue_runtime",
    });
  });

  it("refuses a safe name that is outside the review allowlist", () => {
    expect(() =>
      resolveReviewTargets({ REVIEW_AUDIT_OWNER_ROLE: "app_owner" }),
    ).toThrow(/REVIEW_AUDIT_OWNER_ROLE/);
    expect(() =>
      resolveReviewTargets({ REVIEW_QUEUE_RUNTIME_ROLE: "some_other_role" }),
    ).toThrow(/REVIEW_QUEUE_RUNTIME_ROLE/);
    expect(() =>
      resolveReviewTargets({ REVIEW_AUDIT_OWNER_ROLE: "" }),
    ).toThrow();
  });

  it("refuses a reversed pair of approved names", () => {
    expect(() =>
      resolveReviewTargets({
        REVIEW_AUDIT_OWNER_ROLE: "review_queue_runtime",
        REVIEW_QUEUE_RUNTIME_ROLE: "review_audit_owner",
      }),
    ).toThrow(/REVIEW_AUDIT_OWNER_ROLE/);
    expect(() =>
      resolveReviewTargets({ REVIEW_QUEUE_RUNTIME_ROLE: "review_audit_owner" }),
    ).toThrow(/REVIEW_QUEUE_RUNTIME_ROLE/);
    expect(() =>
      resolveReviewTargets({ REVIEW_AUDIT_OWNER_ROLE: "review_queue_runtime" }),
    ).toThrow(/REVIEW_AUDIT_OWNER_ROLE/);
  });

  it("holds the approved counts against the real drizzle copy", () => {
    const target = mkdtempSync(join(tmpdir(), "review-entry-"));
    tempDirs.push(target);
    expect(() =>
      prepareReviewMigrationFolder(DRIZZLE_DIR, target, {
        expectedCounts: APPROVED_REVIEW_ROLE_COUNTS,
      }),
    ).not.toThrow();
  });

  it("fails closed when the approved counts drift", () => {
    const target = mkdtempSync(join(tmpdir(), "review-entry-"));
    tempDirs.push(target);
    expect(() =>
      prepareReviewMigrationFolder(DRIZZLE_DIR, target, {
        expectedCounts: {
          durableJobAuditOwner: APPROVED_REVIEW_ROLE_COUNTS.durableJobAuditOwner + 1,
        },
      }),
    ).toThrow();
  });

  it("accepts only the review database and the review login", () => {
    expect(() =>
      assertReviewDatabaseIdentity({
        database: "reading_advantage_demo_review",
        user: "reading_review_runtime",
      }),
    ).not.toThrow();
    expect(() =>
      assertReviewDatabaseIdentity({
        database: "reading_advantage",
        user: "reading_review_runtime",
      }),
    ).toThrow(/database/);
    expect(() =>
      assertReviewDatabaseIdentity({
        database: "reading_advantage_demo_review",
        user: "postgres",
      }),
    ).toThrow(/login/);
  });
});
