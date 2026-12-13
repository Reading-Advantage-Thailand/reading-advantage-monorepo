// @vitest-environment node
import { describe, expect, it, vi } from "vitest";

const COMPANY_ID = "33333333-3333-4333-8333-333333333333";
const ROW_ID = "44444444-4444-4444-8444-444444444444";
const SUBMISSION_ID = "55555555-5555-4555-8555-555555555555";

interface SqlCall {
  readonly statement: string;
  readonly values: readonly unknown[];
}

interface Writer {
  readonly name: string;
  readonly input: Record<string, unknown>;
  readonly fromStatus: "pending" | "parsed" | "duplicate";
  readonly toStatus: "parsed" | "failed" | "duplicate";
  readonly setValues: readonly unknown[];
}

const SCOPE = { companyId: COMPANY_ID };
const WRITERS: readonly Writer[] = [
  {
    name: "markDuplicate",
    input: {
      scope: SCOPE,
      id: ROW_ID,
      duplicateOfSubmissionId: SUBMISSION_ID,
      failureReason: "A content duplicate of an earlier submission",
    },
    fromStatus: "pending",
    toStatus: "duplicate",
    setValues: [
      SUBMISSION_ID,
      "A content duplicate of an earlier submission",
    ],
  },
  {
    name: "markParsed",
    input: {
      scope: SCOPE,
      id: ROW_ID,
      submissionId: SUBMISSION_ID,
      extraction: "local-text",
    },
    fromStatus: "pending",
    toStatus: "parsed",
    setValues: [SUBMISSION_ID, "local-text"],
  },
  {
    name: "markFailed",
    input: {
      scope: SCOPE,
      id: ROW_ID,
      failureReason: "review: the document read failed",
    },
    fromStatus: "pending",
    toStatus: "failed",
    setValues: ["review: the document read failed"],
  },
  {
    name: "markDuplicateOfIntakeDocument",
    input: {
      scope: SCOPE,
      id: ROW_ID,
      duplicateOfIntakeDocumentId: "66666666-6666-4666-8666-666666666666",
      failureReason: "A content duplicate of an earlier year file",
    },
    fromStatus: "pending",
    toStatus: "duplicate",
    setValues: [
      "66666666-6666-4666-8666-666666666666",
      "A content duplicate of an earlier year file",
    ],
  },
  {
    name: "markYearFileParsed",
    input: { scope: SCOPE, id: ROW_ID, extraction: "local-text" },
    fromStatus: "pending",
    toStatus: "parsed",
    setValues: ["local-text"],
  },
];

function rawRow(status: string): Record<string, unknown> {
  return {
    id: ROW_ID,
    drive_file_id: "drive-file",
    drive_folder_id: "drive-folder",
    source_month: "2026-11",
    document_type: "cloud-invoice",
    status,
    submission_id: status === "parsed" ? SUBMISSION_ID : null,
    duplicate_of_submission_id:
      status === "duplicate" ? SUBMISSION_ID : null,
    duplicate_of_intake_document_id: null,
    evidence_reference: null,
    extraction: null,
    failure_reason:
      status === "failed" || status === "duplicate"
        ? "review: the document read failed"
        : null,
    failure_count: 0,
    sighting_count: 1,
    evidence_byte_size: null,
    is_history: false,
    history_source: null,
    first_seen_at: new Date("2026-11-01T00:00:00.000Z"),
    last_seen_at: new Date("2026-11-01T00:00:00.000Z"),
    scope_company_id: COMPANY_ID,
  };
}

function sqlDouble(currentStatus: string) {
  let status = currentStatus;
  const calls: SqlCall[] = [];
  const sql = vi.fn(
    async (strings: TemplateStringsArray, ...values: readonly unknown[]) => {
      const statement = strings.join("?");
      calls.push({ statement, values });
      const where = statement
        .slice(statement.lastIndexOf(" where ") + " where ".length)
        .split(" returning ")[0]
        ?.replace(/\s+/gu, " ")
        .trim()
        .toLowerCase();
      const guards = [
        ...((where ?? "").matchAll(/status\s*=\s*'([^']+)'/gu)),
      ].map((match) => match[1]);
      const matches = guards.length === 0 || guards.includes(status);
      if (!matches) return [];
      const set = statement.slice(
        statement.indexOf(" set ") + " set ".length,
        statement.lastIndexOf(" where "),
      );
      const targetStatus = set.match(/status\s*=\s*'([^']+)'/u)?.[1];
      if (targetStatus === undefined) return [];
      status = targetStatus;
      return [rawRow(status)];
    },
  );
  return { sql, calls, status: () => status };
}

async function createRepository(
  currentStatus: string,
): Promise<{
  readonly repository: Record<string, (input: unknown) => Promise<unknown>>;
  readonly calls: SqlCall[];
  readonly status: () => string;
}> {
  const module = (await import("../accounting-intake-document-repository")) as Record<
    string,
    unknown
  >;
  const factory = module.createAccountingIntakeDocumentRepository as
    | ((input: { readonly sql: unknown }) => Record<string, (input: unknown) => Promise<unknown>>)
    | undefined;
  expect(factory).toBeTypeOf("function");
  const double = sqlDouble(currentStatus);
  return {
    repository: factory?.({ sql: double.sql }) ?? {},
    calls: double.calls,
    status: double.status,
  };
}

function normalized(statement: string): string {
  return statement.replace(/\s+/gu, " ").trim().toLowerCase();
}

describe("accounting intake prior-state guards", () => {
  it.each(WRITERS)(
    "$name has only the pending prior-state predicate",
    async (writer) => {
      const { repository, calls } = await createRepository(writer.fromStatus);

      await repository[writer.name]?.(writer.input);

      const call = calls[0];
      expect(call).toBeDefined();
      const statement = normalized(call?.statement ?? "");
      const whereStart = statement.lastIndexOf(" where ");
      const whereEnd = statement.indexOf(" returning ", whereStart);
      expect(statement.slice(whereStart + " where ".length, whereEnd)).toBe(
        "scope_company_id = ? and id = ? and status = 'pending'",
      );
      expect(call?.values).toEqual([
        ...writer.setValues,
        COMPANY_ID,
        ROW_ID,
      ]);
    },
  );

  it("keeps a parsed row parsed when markFailed runs", async () => {
    const { repository, status } = await createRepository("parsed");

    const result = await repository.markFailed?.(WRITERS[2]?.input);

    expect(result).toBeUndefined();
    expect(status()).toBe("parsed");
  });

  it("keeps a duplicate row duplicate when markParsed runs", async () => {
    const { repository, status } = await createRepository("duplicate");

    const result = await repository.markParsed?.(WRITERS[1]?.input);

    expect(result).toBeUndefined();
    expect(status()).toBe("duplicate");
  });
});
