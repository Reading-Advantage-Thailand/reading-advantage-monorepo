// @vitest-environment node
import { describe, expect, it, vi } from "vitest";

const COMPANY_ID = "33333333-3333-4333-8333-333333333333";
const ROW_ID = "44444444-4444-4444-8444-444444444444";
const SUBMISSION_ID = "55555555-5555-4555-8555-555555555555";

describe("accounting intake resume SQL review", () => {
  it("OWN-P2-3 stores the extraction marker in the markParsed set clause", async () => {
    let statement = "";
    let values: readonly unknown[] = [];
    const sql = vi.fn(async (strings: TemplateStringsArray, ...bound: unknown[]) => {
      statement = strings.join("?");
      values = bound;
      return [];
    });
    const module = (await import("../accounting-intake-document-repository")) as Record<
      string,
      unknown
    >;
    const createRepository = module.createAccountingIntakeDocumentRepository as
      | ((input: { readonly sql: unknown }) => Record<string, (input: unknown) => Promise<unknown>>)
      | undefined;
    expect(createRepository).toBeTypeOf("function");
    const repository = createRepository?.({ sql });

    await repository?.markParsed?.({
      scope: { companyId: COMPANY_ID },
      id: ROW_ID,
      submissionId: SUBMISSION_ID,
      extraction: "local-text",
    });

    const normalized = statement.replace(/\s+/gu, " ").trim().toLowerCase();
    const setClause = normalized.slice(
      normalized.indexOf(" set ") + " set ".length,
      normalized.lastIndexOf(" where "),
    );
    expect(setClause).toMatch(/extraction\s*=\s*\?/u);
    expect(values).toEqual([SUBMISSION_ID, "local-text", COMPANY_ID, ROW_ID]);
  });
});
