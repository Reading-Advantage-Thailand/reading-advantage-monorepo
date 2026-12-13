import type postgres from "postgres";
import { describe, expect, it, vi } from "vitest";

import type {
  AccountingMonthlyClose,
  AccountingMonthlyCloseAuditEvent,
} from "../intake-contracts.js";
import { createPostgresAccountingMonthlyCloseRepository } from "../postgres-monthly-close-repository.js";

const COMPANY_ID = "00000000-0000-4000-8000-000000000001";
const ACCOUNT_ID = "11111111-1111-4111-8111-111111111111";
const CLOSE_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const EVENT_ID = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const REPORT_REFERENCE = `private-evidence://${COMPANY_ID}/monthly-closes/${CLOSE_ID}/report`;
const SIGNED_AT = "2026-11-30T02:03:04.000Z";

function makeClose(): AccountingMonthlyClose {
  return {
    id: CLOSE_ID,
    periodMonth: "2026-11",
    status: "signed",
    reportEvidenceReference: REPORT_REFERENCE,
    openedByAccountId: ACCOUNT_ID,
    openedAt: "2026-11-01T02:03:04.000Z",
    signedByAccountId: ACCOUNT_ID,
    signedByRole: "CEO",
    signedAt: SIGNED_AT,
    lockedAt: null,
    scopeCompanyId: COMPANY_ID,
  };
}

function makeEvent(): AccountingMonthlyCloseAuditEvent {
  return {
    id: EVENT_ID,
    closeId: CLOSE_ID,
    action: "monthly-close-sign",
    actorAccountId: ACCOUNT_ID,
    actorRole: "CEO",
    reason: null,
    createdAt: SIGNED_AT,
  };
}

function rawClose(close: AccountingMonthlyClose): Record<string, unknown> {
  return {
    id: close.id,
    period_month: close.periodMonth,
    status: close.status,
    report_evidence_reference: close.reportEvidenceReference,
    opened_by_account_id: close.openedByAccountId,
    opened_at: new Date(close.openedAt),
    signed_by_account_id: close.signedByAccountId,
    signed_by_role: close.signedByRole,
    signed_at: close.signedAt === null ? null : new Date(close.signedAt),
    locked_at: close.lockedAt === null ? null : new Date(close.lockedAt),
    scope_company_id: close.scopeCompanyId,
  };
}

function sqlDouble(responses: readonly (readonly Record<string, unknown>[])[]) {
  const pending = [...responses];
  const calls: { statement: string; values: readonly unknown[] }[] = [];
  const tx = vi.fn(async (strings: TemplateStringsArray, ...values: unknown[]) => {
    calls.push({ statement: strings.join("?"), values });
    return pending.shift() ?? [];
  });
  const outer = Object.assign(
    vi.fn(),
    {
      begin: vi.fn(async (callback: (sql: postgres.Sql) => Promise<unknown>) =>
        callback(tx as unknown as postgres.Sql),
      ),
    },
  );
  return { sql: outer as unknown as postgres.Sql, calls };
}

function normalized(statement: string) {
  return statement.replace(/\s+/gu, " ").trim().toLowerCase();
}

async function save() {
  const close = makeClose();
  const event = makeEvent();
  const database = sqlDouble([[rawClose(close)], []]);
  const repository = createPostgresAccountingMonthlyCloseRepository({
    sql: database.sql,
  });
  await repository.saveWithAuditEvent(close, "open", event);
  return { database, close, event };
}

describe("monthly close adapter review assertions", () => {
  it("OWN-P3-1 binds signed_at and locked_at to their exact values", async () => {
    const { database } = await save();

    expect(database.calls[0]?.values).toEqual([
      "signed",
      REPORT_REFERENCE,
      ACCOUNT_ID,
      "CEO",
      SIGNED_AT,
      null,
      CLOSE_ID,
      COMPANY_ID,
      "open",
    ]);
  });

  it("OWN-P3-2 binds actor account id and actor role to their own columns", async () => {
    const { database, event } = await save();

    expect(database.calls[1]?.values).toEqual([
      EVENT_ID,
      CLOSE_ID,
      "monthly-close-sign",
      event.actorAccountId,
      event.actorRole,
      null,
      SIGNED_AT,
    ]);
  });

  it("OWN-P3-3 preserves the report evidence reference in the update values", async () => {
    const { database } = await save();

    expect(database.calls[0]?.values).toEqual([
      "signed",
      REPORT_REFERENCE,
      ACCOUNT_ID,
      "CEO",
      SIGNED_AT,
      null,
      CLOSE_ID,
      COMPANY_ID,
      "open",
    ]);
  });

  it("OWN-P3-4 writes locked_at with the exact null value when the close is signed", async () => {
    const { database } = await save();
    const update = normalized(database.calls[0]?.statement ?? "");
    const setClause = update.slice(
      update.indexOf(" set ") + " set ".length,
      update.lastIndexOf(" where "),
    );

    expect(setClause).toMatch(/locked_at\s*=\s*\?/u);
    expect(database.calls[0]?.values).toEqual([
      "signed",
      REPORT_REFERENCE,
      ACCOUNT_ID,
      "CEO",
      SIGNED_AT,
      null,
      CLOSE_ID,
      COMPANY_ID,
      "open",
    ]);
  });
});
