// @vitest-environment node
/**
 * Red tests for the prior-state guard of the intake document status machine
 * (track `explicit_state_machines_20261129`, task 2.1, machine P2-2; merged
 * report `measure/reports/state-machines-20261213.md` section d, findings A-S1
 * and B-S2).
 *
 * The five status writers of `accounting-intake-document-repository.ts`
 * (`markDuplicate`, `markParsed`, `markFailed`, `markDuplicateOfIntakeDocument`,
 * `markYearFileParsed`) name only `scope_company_id` and `id` in their `where`
 * clause. A row that already reads `parsed` can then move to `failed`, and a
 * `duplicate` row can move to `parsed`.
 *
 * Contract for the Green role (plan task 2.2): the `where` clause of each of
 * the five statements also binds the prior state `status = 'pending'`, as a
 * literal or as a bound value. A statement that matches no row returns
 * undefined (the existing contract); the intake module reads that as a
 * conflict (see `packages/backend/.../intake-document-state-machine.test.ts`).
 * The set clauses, the five statuses written, and the company scope stay as
 * they are.
 *
 * The rows run over a tagged SQL double that records the statement text and
 * the bound values. No row opens a database. The double proves the text of the
 * guard. It cannot prove that Postgres returns zero rows on a mismatch.
 */
import { describe, expect, it, vi } from "vitest";

const COMPANY_ID = "33333333-3333-4333-8333-333333333333";
const ROW_ID = "44444444-4444-4444-8444-444444444444";
const OTHER_ROW_ID = "66666666-6666-4666-8666-666666666666";
const SUBMISSION_ID = "55555555-5555-4555-8555-555555555555";

/** One recorded SQL call. */
interface SqlCall {
  /** The joined statement text; each bound value shows as `?`. */
  readonly statement: string;
  /** The bound values in order. */
  readonly values: readonly unknown[];
}

/** One writer under test: member name, request, and the status it sets. */
interface Writer {
  readonly member: string;
  readonly input: Record<string, unknown>;
  readonly setsStatus: "parsed" | "failed" | "duplicate";
}

const SCOPE = { companyId: COMPANY_ID };

/** The five status writers (merged report P2-2, files and lines section). */
const WRITERS: readonly Writer[] = [
  {
    member: "markDuplicate",
    input: {
      scope: SCOPE,
      id: ROW_ID,
      duplicateOfSubmissionId: SUBMISSION_ID,
      failureReason: "A content duplicate of an earlier submission",
    },
    setsStatus: "duplicate",
  },
  {
    member: "markParsed",
    input: { scope: SCOPE, id: ROW_ID, submissionId: SUBMISSION_ID, extraction: "local-text" },
    setsStatus: "parsed",
  },
  {
    member: "markFailed",
    input: { scope: SCOPE, id: ROW_ID, failureReason: "review: the document read failed" },
    setsStatus: "failed",
  },
  {
    member: "markDuplicateOfIntakeDocument",
    input: {
      scope: SCOPE,
      id: ROW_ID,
      duplicateOfIntakeDocumentId: OTHER_ROW_ID,
      failureReason: "A content duplicate of an earlier year file",
    },
    setsStatus: "duplicate",
  },
  {
    member: "markYearFileParsed",
    input: { scope: SCOPE, id: ROW_ID, extraction: "local-text" },
    setsStatus: "parsed",
  },
];

/**
 * Builds a tagged SQL double with scripted answers and captured bindings.
 * @param responses The row list that each statement returns, in order.
 * @returns The recorded calls and the SQL double.
 */
function sqlDouble(responses: readonly (readonly Record<string, unknown>[])[]): {
  readonly calls: SqlCall[];
  readonly sql: unknown;
} {
  const pending = [...responses];
  const calls: SqlCall[] = [];
  const tagged = vi.fn(async (strings: TemplateStringsArray, ...values: readonly unknown[]) => {
    calls.push({ statement: strings.join("?"), values });
    const response = pending.shift();
    if (response === undefined) throw new Error("Unexpected SQL statement.");
    return response;
  });
  return { calls, sql: tagged };
}

/**
 * Lowercases a statement and collapses its whitespace.
 * @param statement The joined statement text.
 * @returns The normalized statement.
 */
function normalize(statement: string): string {
  return statement.replace(/\s+/gu, " ").trim().toLowerCase();
}

/**
 * Splits a normalized update statement into its set clause and where clause.
 * @param statement The normalized statement.
 * @returns The two clauses.
 */
function clauses(statement: string): { readonly set: string; readonly where: string } {
  const setIndex = statement.indexOf(" set ");
  const whereIndex = statement.lastIndexOf(" where ");
  return {
    set: statement.slice(setIndex + " set ".length, whereIndex),
    where: statement.slice(whereIndex + " where ".length),
  };
}

/** The repository members that the rows call. */
type Repository = Record<string, (input: unknown) => Promise<unknown>>;

/**
 * Builds the repository over one SQL double.
 * @param responses The row list that each statement returns, in order.
 * @returns The repository and the recorded calls.
 */
async function createRepository(
  responses: readonly (readonly Record<string, unknown>[])[],
): Promise<{ readonly repository: Repository; readonly calls: SqlCall[] }> {
  const module = (await import("../accounting-intake-document-repository")) as Record<
    string,
    unknown
  >;
  const factory = module.createAccountingIntakeDocumentRepository;
  expect(typeof factory).toBe("function");
  const double = sqlDouble(responses);
  const repository = (factory as (input: { readonly sql: unknown }) => Repository)({
    sql: double.sql,
  });
  return { repository, calls: double.calls };
}

/**
 * Tells whether a where clause binds the prior state `pending`, as a literal
 * or as a bound value.
 * @param where The normalized where clause.
 * @param values The bound values of the statement.
 * @returns True when the clause guards on `status = pending`.
 */
function guardsPending(where: string, values: readonly unknown[]): boolean {
  return (
    /(?:^|[^a-z_])status\s*=\s*'pending'/u.test(where) ||
    (/(?:^|[^a-z_])status\s*=\s*\?/u.test(where) && values.includes("pending"))
  );
}

describe("P2-2 intake repository: the prior-state guard", () => {
  it("G-1 each of the five status writers binds status = pending in its where clause", async () => {
    expect(WRITERS).toHaveLength(5);
    const { repository, calls } = await createRepository(WRITERS.map(() => []));

    for (const writer of WRITERS) {
      expect(typeof repository[writer.member], writer.member).toBe("function");
      await repository[writer.member]?.(writer.input);
    }

    expect(calls).toHaveLength(5);
    const unguarded: string[] = [];
    calls.forEach((call, index) => {
      const writer = WRITERS[index];
      const statement = normalize(call.statement);
      expect(statement.startsWith("update accounting_intake_documents"), writer?.member).toBe(true);
      if (!guardsPending(clauses(statement).where, call.values)) {
        unguarded.push(writer?.member ?? "unknown");
      }
    });
    expect(unguarded, "writers without a status = pending guard").toEqual([]);
  });
});

describe("P2-2 intake repository controls: behavior that holds today and must keep holding", () => {
  it("C-1 each writer still binds the company scope and the row id, and sets its status", async () => {
    const { repository, calls } = await createRepository(WRITERS.map(() => []));

    for (const writer of WRITERS) {
      await repository[writer.member]?.(writer.input);
    }

    expect(calls).toHaveLength(5);
    calls.forEach((call, index) => {
      const writer = WRITERS[index];
      const { set, where } = clauses(normalize(call.statement));
      expect(where, writer?.member).toMatch(/scope_company_id\s*=\s*\?/u);
      expect(where, writer?.member).toMatch(/(?:^|[^a-z_])id\s*=\s*\?/u);
      expect(call.values, writer?.member).toContain(COMPANY_ID);
      expect(call.values, writer?.member).toContain(ROW_ID);
      expect(set, writer?.member).toMatch(
        new RegExp(`status\\s*=\\s*'${writer?.setsStatus ?? ""}'`, "u"),
      );
    });
  });

  it("C-2 markFailed still raises failure_count by one in the set clause", async () => {
    const { repository, calls } = await createRepository([[]]);

    await repository.markFailed?.(WRITERS[2]?.input);

    expect(clauses(normalize(calls[0]?.statement ?? "")).set).toMatch(
      /failure_count\s*=\s*failure_count\s*\+\s*1/u,
    );
  });

  it("C-3 a statement that matches no row returns undefined", async () => {
    const { repository } = await createRepository(WRITERS.map(() => []));

    for (const writer of WRITERS) {
      await expect(repository[writer.member]?.(writer.input), writer.member).resolves.toBeUndefined();
    }
  });
});
