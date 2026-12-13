import { describe, expect, it, vi } from "vitest";

import {
  intakeDriveDocument,
  YEAR_FILE_FOLDER_NAMES,
  YEAR_FILE_PARENT_FOLDER_NAME,
} from "../intake.js";
import type { AccountingIntakeDocument } from "../intake-contracts.js";
import { AccountingSubmissionError } from "../submissions.js";

const COMPANY_ID = "33333333-3333-4333-8333-333333333333";
const ACTOR_A = "99999999-9999-4999-8999-999999999991";
const ACTOR_B = "99999999-9999-4999-8999-999999999992";
const FILE_ID = "resume-file";
const SUBMISSION_ID = "submission-1";
const EVIDENCE = `private-evidence://${COMPANY_ID}/submissions/00000000-0000-4000-8000-000000000001/evidence`;
const BODY = new Uint8Array(Buffer.from("%PDF-1.4 same evidence"));

function intakeRow(overrides: Partial<AccountingIntakeDocument> = {}) {
  return {
    id: "intake-1",
    driveFileId: FILE_ID,
    folderId: "folder",
    fileName: "2026-11_cloud-invoice_Counterparty.pdf",
    mimeType: "application/pdf",
    sourceMonth: "2026-11",
    documentType: "cloud-invoice",
    status: "pending",
    evidenceReference: EVIDENCE,
    evidenceByteSize: BODY.byteLength,
    submissionId: null,
    duplicateOfSubmissionId: null,
    duplicateOfIntakeDocumentId: null,
    extraction: null,
    failureReason: null,
    failureCount: 0,
    sightingCount: 1,
    isHistory: false,
    historySource: null,
    firstSeenAt: "2026-11-01T00:00:00.000Z",
    lastSeenAt: "2026-11-01T00:00:00.000Z",
    scopeCompanyId: COMPANY_ID,
    ...overrides,
  } as AccountingIntakeDocument;
}

function makeRequest(existing: AccountingIntakeDocument, options: {
  readonly actorAccountId?: string;
  readonly passOne?: readonly { submissionId: string; evidenceReference: string }[];
  readonly passTwo?: readonly AccountingIntakeDocument[];
  readonly loseMarkParsed?: boolean;
  readonly markParsedError?: Error;
  readonly submissionConflict?: boolean;
} = {}) {
  const row = { ...existing };
  const passOne = options.passOne ?? [];
  const passTwo = options.passTwo ?? [];
  const submissions = new Map<string, Record<string, unknown>>();
  if (row.submissionId !== null) {
    submissions.set(row.submissionId, {
      id: row.submissionId,
      evidenceReference: row.evidenceReference,
    });
  }
  const intakeRepository = {
    findByDriveFileId: vi.fn(async () => row),
    listRecentSubmissionEvidence: vi.fn(async () => passOne),
    findByEvidenceByteSize: vi.fn(async () => passTwo),
    listByScope: vi.fn(async () => [row]),
    markParsed: vi.fn(async (input: Record<string, unknown>) => {
      if (options.markParsedError !== undefined) throw options.markParsedError;
      if (options.loseMarkParsed === true) return undefined;
      Object.assign(row, {
        status: "parsed",
        submissionId: input.submissionId,
        extraction: input.extraction,
      });
      return row;
    }),
    markDuplicate: vi.fn(async (input: Record<string, unknown>) => {
      Object.assign(row, {
        status: "duplicate",
        duplicateOfSubmissionId: input.duplicateOfSubmissionId,
      });
      return row;
    }),
    markFailed: vi.fn(async () => undefined),
    bumpSighting: vi.fn(async () => row),
    insert: vi.fn(async (draft: Record<string, unknown>) => {
      Object.assign(row, draft, { status: "pending" });
      return row;
    }),
  };
  const submissionRepository = {
    findByIdempotencyKey: vi.fn(async () => undefined),
    findById: vi.fn(async (input: { submissionId: string }) =>
      submissions.get(input.submissionId),
    ),
    insert: vi.fn(async (submission: Record<string, unknown>) => {
      if (options.submissionConflict === true) {
        throw new AccountingSubmissionError("conflict");
      }
      const stored = { ...submission };
      submissions.set(String(stored.id), stored);
      return stored;
    }),
    transition: vi.fn(async () => undefined),
  };
  const evidenceStore = {
    put: vi.fn(async () => ({
      evidenceReference: `private-evidence://${COMPANY_ID}/submissions/00000000-0000-4000-8000-000000000002/evidence`,
      byteSize: BODY.byteLength,
    })),
    sameEvidenceBytes: vi.fn(async () => true),
    read: vi.fn(async () => BODY),
  };
  const file = {
    id: FILE_ID,
    name: "2026-11_cloud-invoice_Counterparty.pdf",
    mimeType: "application/pdf",
    byteSize: BODY.byteLength,
  };
  const request = {
    actor: {
      accountId: options.actorAccountId ?? ACTOR_B,
      companyId: COMPANY_ID,
      role: "ACCOUNTANT",
    },
    mode: "poll",
    folderId: "folder",
    duplicateScanCap: 17,
    source: {
      list: vi.fn(async () => [file]),
      download: vi.fn(async () => BODY),
      export: vi.fn(async () => BODY),
    },
    evidenceStore,
    intakeRepository,
    submissionRepository,
    localReader: {
      read: vi.fn(async () => ({
        kind: "text",
        draft: {
          kind: "bill",
          payee: "Counterparty",
          category: "vendor-invoice",
          money: { amountMinor: "100", currency: "THB" },
        },
      })),
    },
    extraction: { extract: vi.fn() },
  };
  return {
    request,
    row,
    intakeRepository,
    submissionRepository,
  };
}

describe("accounting intake resume review", () => {
  it("reconciles a committed submission by its stored id, not the retry actor", async () => {
    const world = makeRequest(
      intakeRow({ submissionId: SUBMISSION_ID }),
      {
        actorAccountId: ACTOR_B,
        passOne: [{ submissionId: SUBMISSION_ID, evidenceReference: EVIDENCE }],
      },
    );

    await intakeDriveDocument(world.request as never);

    expect(world.row.status).toBe("parsed");
    expect(world.row.submissionId).toBe(SUBMISSION_ID);
    expect(world.row.duplicateOfSubmissionId).toBeNull();
    expect(world.submissionRepository.findById).toHaveBeenCalledWith({
      scope: { companyId: COMPANY_ID },
      submissionId: SUBMISSION_ID,
    });
    expect(world.intakeRepository.markDuplicate).not.toHaveBeenCalled();
    expect(world.submissionRepository.insert).not.toHaveBeenCalled();
  });

  it("runs the second duplicate pass with the configured cap when resuming", async () => {
    const previous = intakeRow({
      id: "parsed-prior",
      driveFileId: "prior-file",
      status: "parsed",
      submissionId: SUBMISSION_ID,
      evidenceReference: EVIDENCE,
    });
    const world = makeRequest(intakeRow(), {
      passTwo: [previous],
    });

    await intakeDriveDocument(world.request as never);

    expect(world.row.status).toBe("duplicate");
    expect(world.row.duplicateOfSubmissionId).toBe(SUBMISSION_ID);
    expect(world.intakeRepository.listRecentSubmissionEvidence).toHaveBeenCalledWith({
      scope: { companyId: COMPANY_ID },
      limit: 17,
    });
    expect(world.intakeRepository.findByEvidenceByteSize).toHaveBeenCalledWith({
      scope: { companyId: COMPANY_ID },
      evidenceByteSize: BODY.byteLength,
    });
    expect(world.submissionRepository.insert).not.toHaveBeenCalled();
  });

  it("OWN-P2-1 rejects when the resume compare-and-swap loses markParsed", async () => {
    const world = makeRequest(
      intakeRow(),
      { loseMarkParsed: true },
    );

    await expect(intakeDriveDocument(world.request as never)).rejects.toMatchObject({
      reason: "conflict",
    });
    expect(world.row.status).toBe("pending");
  });

  it("OWN-P2-2 propagates a conflict from the resume submission write", async () => {
    const world = makeRequest(intakeRow(), { submissionConflict: true });

    await expect(intakeDriveDocument(world.request as never)).rejects.toMatchObject({
      reason: "conflict",
    });
    expect(world.intakeRepository.markFailed).not.toHaveBeenCalled();
  });

  it("OWN-P2-4 marks a byte duplicate in the actor company scope", async () => {
    const world = makeRequest(intakeRow(), {
      passOne: [{ submissionId: SUBMISSION_ID, evidenceReference: EVIDENCE }],
    });

    await intakeDriveDocument(world.request as never);

    expect(world.intakeRepository.markDuplicate).toHaveBeenCalledWith({
      scope: { companyId: COMPANY_ID },
      id: "intake-1",
      duplicateOfSubmissionId: SUBMISSION_ID,
      failureReason: "A content duplicate of an earlier submission",
    });
  });

  it("recovers a null extraction marker from the local text reader", async () => {
    const world = makeRequest(
      intakeRow({ submissionId: SUBMISSION_ID, extraction: null }),
      {
        passOne: [{ submissionId: SUBMISSION_ID, evidenceReference: EVIDENCE }],
      },
    );

    await intakeDriveDocument(world.request as never);

    expect(world.row.status).toBe("parsed");
    expect(world.row.extraction).toBe("local-text");
  });

  it("does not turn a transient markParsed failure into a terminal failed row", async () => {
    const failure = new Error("temporary markParsed database error");
    const world = makeRequest(intakeRow(), { markParsedError: failure });

    await expect(intakeDriveDocument(world.request as never)).rejects.toBe(failure);

    expect(world.intakeRepository.markFailed).not.toHaveBeenCalled();
    expect(world.row.status).toBe("pending");
  });

  it("keeps a pending year-file history row on the pre-existing replay path", async () => {
    const fileId = "year-file-pending";
    const yearBody = new Uint8Array(Buffer.from("year-file bytes"));
    const yearRow = intakeRow({
      id: "year-row",
      driveFileId: fileId,
      status: "pending",
      isHistory: true,
      historySource: "document",
      evidenceReference: EVIDENCE,
      sightingCount: 1,
    });
    const entries = new Map<string, unknown[]>([
      [
        "root",
        [
          {
            id: "year-parent",
            name: YEAR_FILE_PARENT_FOLDER_NAME,
            mimeType: "application/vnd.google-apps.folder",
          },
        ],
      ],
      [
        "year-parent",
        YEAR_FILE_FOLDER_NAMES.map((name, index) => ({
          id: `year-folder-${index}`,
          name,
          mimeType: "application/vnd.google-apps.folder",
        })),
      ],
      [
        "year-folder-0",
        [
          {
            id: fileId,
            name: "tax.pdf",
            mimeType: "application/pdf",
            byteSize: yearBody.byteLength,
          },
        ],
      ],
    ]);
    const bumpSighting = vi.fn(async () => yearRow);
    const request = {
      actor: { accountId: ACTOR_A, companyId: COMPANY_ID, role: "ACCOUNTANT" },
      mode: "history",
      folderId: "root",
      source: {
        listFolderEntries: vi.fn(async ({ folderId }: { folderId: string }) =>
          entries.get(folderId) ?? [],
        ),
        download: vi.fn(async () => yearBody),
      },
      evidenceStore: {
        put: vi.fn(async () => ({
          evidenceReference: "private-evidence://retry",
          byteSize: yearBody.byteLength,
        })),
        sameEvidenceBytes: vi.fn(async () => true),
      },
      intakeRepository: {
        findByDriveFileId: vi.fn(async () => yearRow),
        bumpSighting,
      },
    };

    const result = await intakeDriveDocument(request as never);

    expect(result).toMatchObject({ replayed: 1 });
    expect(bumpSighting).toHaveBeenCalledWith({
      scope: { companyId: COMPANY_ID },
      id: "year-row",
      sightingCount: 2,
      lastSeenAt: expect.any(String),
    });
    expect(yearRow.status).toBe("pending");
  });
});
