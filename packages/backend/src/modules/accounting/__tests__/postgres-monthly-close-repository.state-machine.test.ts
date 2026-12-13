/**
 * Red tests for the SQL call shape of the monthly close sign and lock machine
 * (track `explicit_state_machines_20261129`, task 2.1, machine P2-3; merged
 * report `measure/reports/state-machines-20261213.md` section d, finding B-S1).
 *
 * Contract that this file fixes for the Green role (plan task 2.2): the
 * adapter `createPostgresAccountingMonthlyCloseRepository` gets the member
 *
 *   saveWithAuditEvent(
 *     close: AccountingMonthlyClose,
 *     expectedStatus: string,
 *     event: AccountingMonthlyCloseAuditEvent,
 *   ): Promise<AccountingMonthlyClose | undefined>
 *
 * The member runs the status update (with `status = expectedStatus` in the
 * `where` clause, as `save` does) and the audit insert in ONE transaction
 * (`sql.begin`, the pattern of `postgres-submission-repository.ts`) or in ONE
 * statement. It writes no event when the update matches no row. It rejects, and
 * so rolls back, when the event insert fails.
 *
 * These rows run over a tagged SQL double. The double proves the call shape
 * only: both statements share one transaction handle, or one statement holds
 * both writes. It cannot prove that Postgres rolls back. A PGlite test is an
 * optional extra.
 */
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
const EVENT_TABLE = "accounting_monthly_close_audit_events";

/** One recorded SQL call and the handle that ran it. */
interface SqlCall {
  readonly handle: "outer" | "tx";
  readonly statement: string;
  readonly values: readonly unknown[];
}

/** One scripted answer: a row list, or an error that the statement throws. */
type Response = readonly Record<string, unknown>[] | Error;

/**
 * Builds a tagged SQL double with a transaction callback. The outer handle and
 * the transaction handle record into one call list, with their own tag.
 * @param responses The answer of each statement, in order.
 * @returns The calls, the begin count, and the SQL double.
 */
function transactionalDouble(responses: readonly Response[]): {
  readonly calls: SqlCall[];
  readonly beginCount: () => number;
  readonly sql: postgres.Sql;
} {
  const pending = [...responses];
  const calls: SqlCall[] = [];
  let begins = 0;
  const make = (handle: "outer" | "tx") =>
    vi.fn(async (strings: TemplateStringsArray, ...values: readonly unknown[]) => {
      calls.push({ handle, statement: strings.join("?"), values });
      const response = pending.shift();
      if (response === undefined) throw new Error("Unexpected SQL statement.");
      if (response instanceof Error) throw response;
      return response;
    });
  const outer = make("outer");
  const tx = make("tx");
  (outer as unknown as { begin: unknown }).begin = vi.fn(
    async (callback: (transaction: postgres.Sql) => Promise<unknown>) => {
      begins += 1;
      return callback(tx as unknown as postgres.Sql);
    },
  );
  return { calls, beginCount: () => begins, sql: outer as unknown as postgres.Sql };
}

/**
 * Builds a signed close row.
 * @returns The domain close.
 */
function signedClose(): AccountingMonthlyClose {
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

/**
 * Builds the raw database row of a close.
 * @param close The domain close.
 * @returns The snake_case row.
 */
function rawRow(close: AccountingMonthlyClose): Record<string, unknown> {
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

/**
 * Builds the sign audit event.
 * @returns The audit event.
 */
function signEvent(): AccountingMonthlyCloseAuditEvent {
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

type SaveWithAuditEvent = (
  close: AccountingMonthlyClose,
  expectedStatus: string,
  event: AccountingMonthlyCloseAuditEvent,
) => Promise<AccountingMonthlyClose | undefined>;

/**
 * Reads the new member from the repository. A missing member fails an
 * assertion that names the member, the file, and the signature.
 * @param sql The SQL double.
 * @returns The member, bound to the repository.
 */
function requireMember(sql: postgres.Sql): SaveWithAuditEvent {
  const repository = createPostgresAccountingMonthlyCloseRepository({ sql });
  const member = (repository as unknown as Record<string, unknown>)
    .saveWithAuditEvent;
  expect(
    typeof member,
    "Missing member saveWithAuditEvent(close, expectedStatus, event) in " +
      "packages/backend/src/modules/accounting/postgres-monthly-close-repository.ts",
  ).toBe("function");
  return (member as SaveWithAuditEvent).bind(repository);
}

/**
 * Lowercases a statement and collapses its whitespace.
 * @param statement The joined statement text.
 * @returns The normalized text.
 */
function normalize(statement: string): string {
  return statement.replace(/\s+/gu, " ").trim().toLowerCase();
}

/**
 * Names the write form of the calls: one transaction that holds both
 * statements, one statement that holds both writes, or two separate writes.
 * @param calls The recorded calls.
 * @param begins The number of `begin` calls.
 * @returns The form name.
 */
function writeForm(
  calls: readonly SqlCall[],
  begins: number,
): "transaction" | "single-statement" | "separate" {
  const texts = calls.map((call) => normalize(call.statement));
  const updates = texts.filter((text) => text.includes("update accounting_monthly_closes"));
  const inserts = texts.filter((text) => text.includes(`insert into ${EVENT_TABLE}`));
  if (
    calls.length === 1 &&
    texts[0] !== undefined &&
    updates.length === 1 &&
    inserts.length === 1
  ) {
    return "single-statement";
  }
  if (
    begins === 1 &&
    calls.length === 2 &&
    calls.every((call) => call.handle === "tx") &&
    updates.length === 1 &&
    inserts.length === 1
  ) {
    return "transaction";
  }
  return "separate";
}

describe("P2-3 SQL adapter: the close row and its audit event change together", () => {
  it("R-1 the adapter has the saveWithAuditEvent member", () => {
    const database = transactionalDouble([]);

    expect(requireMember(database.sql)).toBeTypeOf("function");
  });

  it("R-2 the status update and the event insert share one transaction or one statement", async () => {
    const close = signedClose();
    const database = transactionalDouble([[rawRow(close)], []]);
    const saveWithAuditEvent = requireMember(database.sql);

    const stored = await saveWithAuditEvent(close, "open", signEvent());

    expect(stored).toEqual(close);
    expect(["transaction", "single-statement"]).toContain(
      writeForm(database.calls, database.beginCount()),
    );
  });

  it("R-3 the update binds the expected status and the close scope, and the event insert binds the seven event values", async () => {
    const close = signedClose();
    const event = signEvent();
    const database = transactionalDouble([[rawRow(close)], []]);
    const saveWithAuditEvent = requireMember(database.sql);

    await saveWithAuditEvent(close, "open", event);

    const allValues = database.calls.flatMap((call) => [...call.values]);
    expect(allValues).toEqual(
      expect.arrayContaining([
        "signed",
        "CEO",
        close.id,
        COMPANY_ID,
        "open",
        event.id,
        event.closeId,
        "monthly-close-sign",
        event.actorAccountId,
        event.actorRole,
        event.createdAt,
      ]),
    );
    const updateText = normalize(
      database.calls.find((call) =>
        normalize(call.statement).includes("update accounting_monthly_closes"),
      )?.statement ?? "",
    );
    const whereClause = updateText.slice(updateText.lastIndexOf(" where "));
    expect(whereClause).toMatch(/scope_company_id\s*=\s*\?/u);
    expect(whereClause).toMatch(/status\s*=\s*\?/u);
  });

  it("R-4 an update that matches no row returns undefined and writes no event", async () => {
    const close = signedClose();
    const database = transactionalDouble([[]]);
    const saveWithAuditEvent = requireMember(database.sql);

    const stored = await saveWithAuditEvent(close, "open", signEvent());

    expect(stored).toBeUndefined();
    const standaloneInserts = database.calls.filter((call) =>
      normalize(call.statement).startsWith(`insert into ${EVENT_TABLE}`),
    );
    expect(standaloneInserts).toHaveLength(0);
  });

  it("R-5 a failed event insert rejects the call, so the transaction rolls back", async () => {
    const close = signedClose();
    const failure = new Error("event insert failed");
    const database = transactionalDouble([[rawRow(close)], failure]);
    const saveWithAuditEvent = requireMember(database.sql);

    await expect(saveWithAuditEvent(close, "open", signEvent())).rejects.toBe(failure);
  });
});

describe("P2-3 SQL adapter controls: behavior that holds today and must keep holding", () => {
  it("C-1 save still binds the expected status in the where clause", async () => {
    const close = signedClose();
    const database = transactionalDouble([[rawRow(close)]]);
    const repository = createPostgresAccountingMonthlyCloseRepository({
      sql: database.sql,
    });

    await repository.save(close, "open");

    expect(database.calls).toHaveLength(1);
    const text = normalize(database.calls[0]?.statement ?? "");
    expect(text.startsWith("update accounting_monthly_closes")).toBe(true);
    expect(text.slice(text.lastIndexOf(" where "))).toMatch(/status\s*=\s*\?/u);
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

  it("C-2 recordAuditEvent appends one row with the seven event values in column order", async () => {
    const event = signEvent();
    const database = transactionalDouble([[]]);
    const repository = createPostgresAccountingMonthlyCloseRepository({
      sql: database.sql,
    });

    await repository.recordAuditEvent(event);

    expect(database.calls).toHaveLength(1);
    expect(normalize(database.calls[0]?.statement ?? "")).toContain(
      `insert into ${EVENT_TABLE}`,
    );
    expect(database.calls[0]?.values).toEqual([
      EVENT_ID,
      CLOSE_ID,
      "monthly-close-sign",
      ACCOUNT_ID,
      "CEO",
      null,
      SIGNED_AT,
    ]);
  });
});
