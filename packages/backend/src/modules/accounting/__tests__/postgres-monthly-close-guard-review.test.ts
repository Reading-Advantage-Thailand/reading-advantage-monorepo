import { PGlite } from "@electric-sql/pglite";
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
const SIGN_EVENT_ID = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const LOCK_EVENT_ID = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const REPORT_REFERENCE = `private-evidence://${COMPANY_ID}/monthly-closes/${CLOSE_ID}/report`;
const OPENED_AT = "2026-11-01T02:03:04.000Z";
const SIGNED_AT = "2026-11-30T02:03:04.000Z";
const LOCKED_AT = "2026-11-30T03:04:05.000Z";
const AUDIT_TABLE = "accounting_monthly_close_audit_events";

interface SqlCall {
  readonly statement: string;
  readonly values: readonly unknown[];
}

type Response = readonly Record<string, unknown>[] | Error;

function close(status: "signed" | "locked"): AccountingMonthlyClose {
  return {
    id: CLOSE_ID,
    periodMonth: "2026-11",
    status,
    reportEvidenceReference: REPORT_REFERENCE,
    openedByAccountId: ACCOUNT_ID,
    openedAt: OPENED_AT,
    signedByAccountId: ACCOUNT_ID,
    signedByRole: "CEO",
    signedAt: SIGNED_AT,
    lockedAt: status === "locked" ? LOCKED_AT : null,
    scopeCompanyId: COMPANY_ID,
  };
}

function event(
  action: "monthly-close-sign" | "monthly-close-lock",
): AccountingMonthlyCloseAuditEvent {
  const isSign = action === "monthly-close-sign";
  return {
    id: isSign ? SIGN_EVENT_ID : LOCK_EVENT_ID,
    closeId: CLOSE_ID,
    action,
    actorAccountId: ACCOUNT_ID,
    actorRole: "CEO",
    reason: null,
    createdAt: isSign ? SIGNED_AT : LOCKED_AT,
  };
}

function sqlDouble(responses: readonly Response[]) {
  const pending = [...responses];
  const calls: SqlCall[] = [];
  const transaction = vi.fn(
    async (strings: TemplateStringsArray, ...values: readonly unknown[]) => {
      calls.push({ statement: strings.join("?"), values });
      const response = pending.shift();
      if (response === undefined) throw new Error("Unexpected SQL statement");
      if (response instanceof Error) throw response;
      return response;
    },
  );
  const outer = Object.assign(vi.fn(), {
    begin: vi.fn(
      async (callback: (tx: postgres.Sql) => Promise<unknown>) =>
        callback(transaction as unknown as postgres.Sql),
    ),
  });
  return {
    sql: outer as unknown as postgres.Sql,
    calls,
    begin: outer.begin,
  };
}

function normalize(value: string): string {
  return value.replace(/\s+/gu, " ").trim().toLowerCase();
}

async function saveWithStatus(expectedStatus: "open" | "signed") {
  const isSign = expectedStatus === "open";
  const nextClose = close(isSign ? "signed" : "locked");
  const nextEvent = event(
    isSign ? "monthly-close-sign" : "monthly-close-lock",
  );
  const database = sqlDouble([[]]);
  const repository = createPostgresAccountingMonthlyCloseRepository({
    sql: database.sql,
  });
  const result = await repository.saveWithAuditEvent(
    nextClose,
    expectedStatus,
    nextEvent,
  );
  return { database, result, expectedStatus };
}

describe("monthly close prior-state guard", () => {
  it.each([
    ["sign", "open"],
    ["lock", "signed"],
  ] as const)(
    "binds only the %s prior status in saveWithAuditEvent",
    async (_step, priorStatus) => {
      const { database, expectedStatus } = await saveWithStatus(priorStatus);
      const call = database.calls[0];
      const statement = normalize(call?.statement ?? "");
      const whereStart = statement.lastIndexOf(" where ");
      const whereEnd = statement.indexOf(" returning ", whereStart);

      expect(statement.slice(whereStart + " where ".length, whereEnd)).toBe(
        "id = ? and scope_company_id = ? and status = ?",
      );
      expect(call?.values.slice(-3)).toEqual([
        CLOSE_ID,
        COMPANY_ID,
        expectedStatus,
      ]);
      expect(database.begin).toHaveBeenCalledTimes(1);
    },
  );

  it("returns undefined and writes no event for a stale sign against a locked close", async () => {
    const database = sqlDouble([[]]);
    const repository = createPostgresAccountingMonthlyCloseRepository({
      sql: database.sql,
    });

    const result = await repository.saveWithAuditEvent(
      close("signed"),
      "open",
      event("monthly-close-sign"),
    );

    expect(result).toBeUndefined();
    expect(database.calls).toHaveLength(1);
    expect(normalize(database.calls[0]?.statement ?? "")).toContain(
      "update accounting_monthly_closes",
    );
    expect(database.calls.some((call) =>
      normalize(call.statement).includes(`insert into ${AUDIT_TABLE}`),
    )).toBe(false);
  });

  it("returns undefined and writes no event for a stale lock against a locked close", async () => {
    const database = sqlDouble([[]]);
    const repository = createPostgresAccountingMonthlyCloseRepository({
      sql: database.sql,
    });

    const result = await repository.saveWithAuditEvent(
      close("locked"),
      "signed",
      event("monthly-close-lock"),
    );

    expect(result).toBeUndefined();
    expect(database.calls).toHaveLength(1);
    expect(normalize(database.calls[0]?.statement ?? "")).toContain(
      "update accounting_monthly_closes",
    );
    expect(database.calls.some((call) =>
      normalize(call.statement).includes(`insert into ${AUDIT_TABLE}`),
    )).toBe(false);
  });

  it("keeps a locked close locked and writes no second sign event in PGlite", async () => {
    const database = new PGlite();
    const tag = async (
      strings: TemplateStringsArray,
      ...values: readonly unknown[]
    ) => {
      const statement = strings.reduce(
        (text, part, index) =>
          `${text}${part}${index < values.length ? `$${index + 1}` : ""}`,
        "",
      );
      return (await database.query(statement, [...values])).rows;
    };
    const sql = Object.assign(tag, {
      begin: async (
        callback: (tx: postgres.Sql) => Promise<unknown>,
      ): Promise<unknown> => callback(tag as unknown as postgres.Sql),
    }) as unknown as postgres.Sql;

    try {
      await database.exec(`
        create table accounting_monthly_closes (
          id uuid primary key,
          period_month text not null,
          status text not null,
          report_evidence_reference text,
          opened_by_account_id uuid not null,
          opened_at timestamptz not null,
          signed_by_account_id uuid,
          signed_by_role text,
          signed_at timestamptz,
          locked_at timestamptz,
          scope_company_id text not null
        );
        create table accounting_monthly_close_audit_events (
          id uuid primary key,
          close_id uuid not null,
          action text not null,
          actor_account_id uuid not null,
          actor_role text not null,
          reason text,
          created_at timestamptz not null
        );
      `);
      await database.query(
        `insert into accounting_monthly_closes (
          id, period_month, status, report_evidence_reference,
          opened_by_account_id, opened_at, signed_by_account_id,
          signed_by_role, signed_at, locked_at, scope_company_id
        ) values ($1, $2, 'locked', $3, $4, $5, $4, 'CEO', $6, $7, $8)`,
        [
          CLOSE_ID,
          "2026-11",
          REPORT_REFERENCE,
          ACCOUNT_ID,
          OPENED_AT,
          SIGNED_AT,
          LOCKED_AT,
          COMPANY_ID,
        ],
      );
      const repository = createPostgresAccountingMonthlyCloseRepository({ sql });

      const result = await repository.saveWithAuditEvent(
        close("signed"),
        "open",
        event("monthly-close-sign"),
      );

      expect(result).toBeUndefined();
      const stored = await database.query(
        "select status from accounting_monthly_closes where id = $1",
        [CLOSE_ID],
      );
      const audit = await database.query(
        `select id from ${AUDIT_TABLE} where close_id = $1`,
        [CLOSE_ID],
      );
      expect(stored.rows).toEqual([{ status: "locked" }]);
      expect(audit.rows).toEqual([]);
    } finally {
      await database.close();
    }
  }, 60_000);
});
