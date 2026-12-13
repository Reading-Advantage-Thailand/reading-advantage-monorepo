/**
 * Red tests for the accounting intake document status machine (track
 * `explicit_state_machines_20261129`, task 2.1, machine P2-2; merged report
 * `measure/reports/state-machines-20261213.md` section d, findings A-S1 and
 * B-S2).
 *
 * Two defects of `intake.ts` show here:
 *
 * 1. A retry treats an unfinished (`pending`) row as a replay. `replaySeenFile`
 *    reads no `status`. A row that a crash left `pending` counts as `replayed`
 *    on every later poll and never reaches a terminal state.
 * 2. The `mark*` calls ignore their result. With the prior-state guard
 *    (`where ... and status = 'pending'`), a call that matches no row returns
 *    undefined, and the caller must read that as a conflict.
 *
 * Contract that this file fixes for the Green role (plan task 2.2):
 *
 *   export function accountingIntakeDocumentTransition(
 *     from: AccountingIntakeStatus,
 *     to: AccountingIntakeStatus,
 *   ): AccountingIntakeStatus
 *
 * in `packages/backend/src/modules/accounting/intake.ts`. The function returns
 * `to` for `pending` to `parsed`, `failed`, or `duplicate`. It throws
 * `AccountingSubmissionError` with the reason `conflict` for the other 13 of
 * the 16 pairs (a terminal state never moves, and `pending` never returns to
 * `pending`). The poll resumes a `pending` row: it runs the missing write on
 * the SAME row and ends in a terminal state. It does not insert a second row.
 * The prior-state guard of the SQL statements is in
 * `apps/accounting/app/lib/__tests__/accounting-intake-document-repository.state-machine.test.ts`.
 *
 * The fakes below are in-memory ports. The fake repository applies the
 * prior-state guard that the Green work adds to the SQL: a `mark*` call on a
 * row that is not `pending` returns undefined. Unit tests cannot prove the
 * Postgres behavior. All ids and the payee are fakes.
 */
import { randomUUID } from "node:crypto";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  intakeDriveDocument,
  type AccountingIntakeDriveDocumentRequest,
} from "../intake.js";
import type {
  AccountingEvidenceStore,
  AccountingIntakeDocument,
  AccountingIntakeStatus,
} from "../intake-contracts.js";
import { AccountingSubmissionError } from "../submissions.js";

const COMPANY_ID = "33333333-3333-4333-8333-333333333333";
const ACCOUNT_ID = "99999999-9999-4999-8999-999999999999";
const FOLDER_ID = "fake-intake-folder-id";
const PAYEE = "Test Counterparty";
const REFUSED_TYPE_REASON = "The file type is not an accepted intake type";
const MARK_CRASH = "mark crashed";

const ACTOR = { accountId: ACCOUNT_ID, companyId: COMPANY_ID, role: "ACCOUNTANT" } as const;
const STATUSES: readonly AccountingIntakeStatus[] = ["pending", "parsed", "failed", "duplicate"];

/** One fake Drive file with its bytes. */
interface FakeFile {
  readonly id: string;
  readonly name: string;
  readonly mimeType: string;
  body: Uint8Array;
}

/**
 * Builds one fake Drive file.
 * @param id Fake Drive file id.
 * @param text Body text.
 * @param refused True for a file of a refused type.
 * @returns The fake file.
 */
function makeFile(id: string, text: string, refused = false): FakeFile {
  return {
    id,
    name: refused
      ? "2026-11_receipt_Test Counterparty.txt"
      : "2026-11_cloud-invoice_Test Counterparty.pdf",
    mimeType: refused ? "text/plain" : "application/pdf",
    body: new Uint8Array(Buffer.from(text, "latin1")),
  };
}

type MarkName = "markParsed" | "markFailed" | "markDuplicate";

/** Options of one fake world. */
interface WorldOptions {
  /** The mark calls that throw once, before they change a row. */
  readonly crashOnce?: readonly MarkName[];
  /** The mark calls that lose the prior-state guard: they return undefined. */
  readonly loseGuard?: readonly MarkName[];
  /** True when the local reader throws on every read. */
  readonly readFails?: boolean;
}

/**
 * Builds the fake ports of one intake world: Drive source, evidence store,
 * intake repository, submission repository, and readers.
 * @param files The fake Drive listing.
 * @param options Injected crashes and lost guards.
 * @returns The request and the stored state.
 */
function createWorld(files: FakeFile[], options: WorldOptions = {}) {
  const crashes = new Set(options.crashOnce ?? []);
  const lost = new Set(options.loseGuard ?? []);
  const objects = new Map<string, Uint8Array>();
  const rows: AccountingIntakeDocument[] = [];
  const submissions: Record<string, unknown>[] = [];
  const keys = new Map<string, string>();
  const markCalls: { readonly method: MarkName; readonly input: Record<string, unknown> }[] = [];

  const evidenceStore: AccountingEvidenceStore = {
    put: vi.fn(async (input) => {
      const evidenceReference = `private-evidence://${input.companyId}/submissions/${randomUUID()}/evidence`;
      objects.set(evidenceReference, input.body);
      return { evidenceReference, byteSize: input.body.byteLength };
    }),
    read: vi.fn(async (input) => objects.get(input.evidenceReference) ?? new Uint8Array()),
    sameEvidenceBytes: vi.fn(async (input) => {
      const left = objects.get(input.leftEvidenceReference);
      const right = objects.get(input.rightEvidenceReference);
      if (left === undefined || right === undefined) return false;
      return left.byteLength === right.byteLength && left.every((byte, i) => byte === right[i]);
    }),
  } as unknown as AccountingEvidenceStore;

  const applyMark = (
    method: MarkName,
    input: Record<string, unknown>,
    changes: Partial<AccountingIntakeDocument>,
  ): AccountingIntakeDocument | undefined => {
    markCalls.push({ method, input });
    if (crashes.delete(method)) throw new Error(MARK_CRASH);
    if (lost.has(method)) return undefined;
    const index = rows.findIndex((row) => row.id === input.id);
    const current = rows[index];
    if (current === undefined || current.status !== "pending") return undefined;
    const next = { ...current, ...changes } as AccountingIntakeDocument;
    rows[index] = next;
    return next;
  };

  const intakeRepository = {
    insert: vi.fn(async (draft: Omit<AccountingIntakeDocument, "status">) => {
      if (rows.some((row) => row.driveFileId === draft.driveFileId)) {
        throw Object.assign(new Error("duplicate key value violates unique constraint"), {
          code: "23505",
        });
      }
      const row = { ...draft, status: "pending" } as AccountingIntakeDocument;
      rows.push(row);
      return row;
    }),
    findByDriveFileId: vi.fn(async (input: { readonly driveFileId: string }) =>
      rows.find((row) => row.driveFileId === input.driveFileId),
    ),
    listRecentSubmissionEvidence: vi.fn(async () =>
      [...submissions].reverse().map((submission) => ({
        submissionId: String(submission.id),
        evidenceReference: String(submission.evidenceReference),
      })),
    ),
    findByEvidenceByteSize: vi.fn(async (input: { readonly evidenceByteSize: number }) =>
      rows.filter((row) => row.evidenceByteSize === input.evidenceByteSize),
    ),
    listByScope: vi.fn(async () => rows),
    markDuplicate: vi.fn(async (input: Record<string, unknown>) =>
      applyMark("markDuplicate", input, {
        status: "duplicate",
        duplicateOfSubmissionId: String(input.duplicateOfSubmissionId),
        failureReason: String(input.failureReason),
      }),
    ),
    markParsed: vi.fn(async (input: Record<string, unknown>) =>
      applyMark("markParsed", input, {
        status: "parsed",
        submissionId: String(input.submissionId),
        extraction: input.extraction as AccountingIntakeDocument["extraction"],
      }),
    ),
    markFailed: vi.fn(async (input: Record<string, unknown>) => {
      const target = rows.find((row) => row.id === input.id);
      return applyMark("markFailed", input, {
        status: "failed",
        failureReason: String(input.failureReason),
        failureCount: (target?.failureCount ?? 0) + 1,
      });
    }),
    bumpSighting: vi.fn(async (input: Record<string, unknown>) => {
      const index = rows.findIndex((row) => row.id === input.id);
      const current = rows[index];
      if (current === undefined) return undefined;
      const next = {
        ...current,
        sightingCount: Number(input.sightingCount),
        lastSeenAt: String(input.lastSeenAt),
      } as AccountingIntakeDocument;
      rows[index] = next;
      return next;
    }),
  };

  const submissionRepository = {
    insert: vi.fn(
      async (submission: Record<string, unknown>, idempotencyKey: string | undefined) => {
        if (idempotencyKey !== undefined) keys.set(String(submission.id), idempotencyKey);
        submissions.push(submission);
        return submission;
      },
    ),
    findByIdempotencyKey: vi.fn(async (identity: { readonly idempotencyKey: string }) =>
      submissions.find((row) => keys.get(String(row.id)) === identity.idempotencyKey),
    ),
    findById: vi.fn(async (input: { readonly submissionId: string }) =>
      submissions.find((row) => row.id === input.submissionId),
    ),
    listByScope: vi.fn(async () => submissions),
    transition: vi.fn(async () => undefined),
  };

  const source = {
    list: vi.fn(async () =>
      files.map((file) => ({
        id: file.id,
        name: file.name,
        mimeType: file.mimeType,
        byteSize: file.body.byteLength,
      })),
    ),
    download: vi.fn(
      async (input: { readonly fileId: string }) =>
        files.find((file) => file.id === input.fileId)?.body ?? new Uint8Array(),
    ),
    export: vi.fn(async () => new Uint8Array()),
  };
  const localReader = {
    read: vi.fn(async () => {
      if (options.readFails === true) throw new Error("reader exploded");
      return {
        kind: "text" as const,
        draft: {
          kind: "bill",
          payee: PAYEE,
          category: "vendor-invoice",
          money: { amountMinor: "12345", currency: "THB" },
        },
      };
    }),
  };
  const extraction = {
    extract: vi.fn(async () => {
      throw new Error("The model reader must not run in this file");
    }),
  };

  const request = {
    actor: ACTOR,
    mode: "poll",
    folderId: FOLDER_ID,
    source,
    evidenceStore,
    intakeRepository,
    submissionRepository,
    localReader,
    extraction,
  } as unknown as AccountingIntakeDriveDocumentRequest;

  return { request, rows, submissions, markCalls, intakeRepository, submissionRepository };
}

type World = ReturnType<typeof createWorld>;

/**
 * Runs one poll and returns the error instead of throwing it.
 * @param world The fake world.
 * @returns The result or the error.
 */
async function poll(world: World) {
  try {
    return { result: await intakeDriveDocument(world.request), error: undefined };
  } catch (error) {
    return { result: undefined, error };
  }
}

/**
 * Builds a world whose first poll crashed at one mark call, so the stored row
 * stays `pending`. The same fakes then serve the retry. The crash set is
 * single use, so the retry runs without it.
 * @param files The fake Drive listing.
 * @param crash The mark call that crashes.
 * @returns The world after the crashed first run.
 */
async function worldAfterCrash(files: FakeFile[], crash: MarkName): Promise<World> {
  const world = createWorld(files, { crashOnce: [crash] });
  const first = await poll(world);
  expect(first.error, "the crashed first run must reject").toBeDefined();
  expect(world.rows, "the first run leaves one row").toHaveLength(1);
  expect(world.rows[0]?.status, "the first run leaves the row pending").toBe("pending");
  return world;
}

beforeEach(() => {
  vi.spyOn(console, "log").mockImplementation(() => undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("P2-2 intake document status: the transition function", () => {
  it("T-1 allows pending to parsed, failed, and duplicate and refuses the 13 other pairs", async () => {
    const module = (await import("../intake.js")) as Record<string, unknown>;
    const transition = module.accountingIntakeDocumentTransition as
      | ((from: AccountingIntakeStatus, to: AccountingIntakeStatus) => AccountingIntakeStatus)
      | undefined;
    expect(
      typeof transition,
      "Missing export accountingIntakeDocumentTransition(from, to) in packages/backend/src/modules/accounting/intake.ts",
    ).toBe("function");
    expect(STATUSES).toHaveLength(4);

    const allowed = new Set(["pending>parsed", "pending>failed", "pending>duplicate"]);
    let allowedCount = 0;
    let refusedCount = 0;
    for (const from of STATUSES) {
      for (const to of STATUSES) {
        const label = `${from}>${to}`;
        if (allowed.has(label)) {
          expect(transition?.(from, to), label).toBe(to);
          allowedCount += 1;
        } else {
          let thrown: unknown;
          try {
            transition?.(from, to);
          } catch (error) {
            thrown = error;
          }
          expect(thrown, label).toBeInstanceOf(AccountingSubmissionError);
          expect(thrown, label).toMatchObject({ reason: "conflict" });
          refusedCount += 1;
        }
      }
    }
    expect(allowedCount).toBe(3);
    expect(refusedCount).toBe(13);
  });
});

describe("P2-2 intake document status: a pending row is resumed, not replayed", () => {
  it("R-1 a row left pending after a crash between the submission and mark parsed ends parsed with its submission", async () => {
    const file = makeFile("fake-file-a", "%PDF-1.4 resume parsed");
    const world = await worldAfterCrash([file], "markParsed");
    const submissionId = String(world.submissions[0]?.id);
    expect(world.submissions, "the first run wrote one submission").toHaveLength(1);
    expect(world.rows[0]?.submissionId).toBe(submissionId);

    const retry = await poll(world);

    expect(retry.error).toBeUndefined();
    expect(world.rows).toHaveLength(1);
    expect(world.rows[0]?.status).toBe("parsed");
    expect(world.rows[0]?.submissionId).toBe(submissionId);
    expect(world.rows[0]?.extraction).toBe("local-text");
    expect(world.submissionRepository.insert).toHaveBeenCalledTimes(1);
  });

  it("R-2 a refused-type file whose mark failed crashed ends failed with the type reason and a failure count of 1", async () => {
    const file = makeFile("fake-file-b", "plain text", true);
    const world = await worldAfterCrash([file], "markFailed");

    const retry = await poll(world);

    expect(retry.error).toBeUndefined();
    expect(world.rows).toHaveLength(1);
    expect(world.rows[0]?.status).toBe("failed");
    expect(world.rows[0]?.failureReason).toBe(REFUSED_TYPE_REASON);
    expect(world.rows[0]?.failureCount).toBe(1);
    expect(world.submissions).toHaveLength(0);
  });

  it("R-3 a retry of a pending row does not stay pending and is not counted as a replay (sighting count stays 1)", async () => {
    const file = makeFile("fake-file-c", "%PDF-1.4 no replay");
    const world = await worldAfterCrash([file], "markParsed");

    await poll(world);

    expect(world.rows[0]?.status).not.toBe("pending");
    expect(world.rows[0]?.sightingCount).toBe(1);
    expect(world.intakeRepository.bumpSighting).not.toHaveBeenCalled();
  });
});

describe("P2-2 intake document status: a pending failed-read row is resumed", () => {
  it("F-1 a row left pending after a crash at mark failed for a read error ends failed with the safe reason", async () => {
    const file = makeFile("fake-file-m", "%PDF-1.4 unreadable");
    const world = createWorld([file], { crashOnce: ["markFailed"], readFails: true });
    const first = await poll(world);
    expect(first.error, "the crashed first run must reject").toBeDefined();
    expect(world.rows).toHaveLength(1);
    expect(world.rows[0]?.status).toBe("pending");
    expect(world.rows[0]?.evidenceReference).not.toBeNull();

    const retry = await poll(world);

    expect(retry.error).toBeUndefined();
    expect(world.rows).toHaveLength(1);
    expect(world.rows[0]?.status).toBe("failed");
    expect(world.rows[0]?.failureReason).toBe("review: the document read failed");
    expect(world.rows[0]?.failureCount).toBe(1);
    expect(world.submissions).toHaveLength(0);
  });
});

describe("P2-2 intake document status: a pending duplicate row is resumed", () => {
  /**
   * Builds a world of two files with equal bytes. The first file parses. The
   * mark duplicate of the second file crashes, so its row stays pending with
   * its evidence and no submission.
   * @returns The world, the two files, and the id of the first submission.
   */
  async function worldWithPendingDuplicate() {
    const original = makeFile("fake-file-l1", "%PDF-1.4 equal bytes");
    const copy = makeFile("fake-file-l2", "%PDF-1.4 equal bytes");
    const world = createWorld([original, copy], { crashOnce: ["markDuplicate"] });
    const first = await poll(world);
    expect(first.error, "the crashed first run must reject").toBeDefined();
    const byFile = (id: string) => world.rows.find((row) => row.driveFileId === id);
    expect(byFile("fake-file-l1")?.status).toBe("parsed");
    expect(byFile("fake-file-l2")?.status).toBe("pending");
    expect(byFile("fake-file-l2")?.submissionId).toBeNull();
    expect(world.submissions, "the first run wrote one submission").toHaveLength(1);
    return { world, copy, byFile, firstSubmissionId: String(world.submissions[0]?.id) };
  }

  it("D-1 a row left pending after a crash at mark duplicate ends duplicate of the first submission", async () => {
    const { world, byFile, firstSubmissionId } = await worldWithPendingDuplicate();

    const retry = await poll(world);

    expect(retry.error).toBeUndefined();
    expect(world.rows).toHaveLength(2);
    expect(byFile("fake-file-l2")?.status).toBe("duplicate");
    expect(byFile("fake-file-l2")?.duplicateOfSubmissionId).toBe(firstSubmissionId);
    expect(byFile("fake-file-l2")?.failureReason).toBe(
      "A content duplicate of an earlier submission",
    );
    expect(byFile("fake-file-l1")?.status).toBe("parsed");
    expect(world.submissions).toHaveLength(1);
  });

  it("D-2 a pending duplicate row whose file changed its bytes is a conflict and stays pending", async () => {
    const { world, copy, byFile } = await worldWithPendingDuplicate();
    copy.body = new Uint8Array(Buffer.from("%PDF-1.4 changed copy", "latin1"));

    const { error } = await poll(world);

    expect(error).toBeInstanceOf(AccountingSubmissionError);
    expect(error).toMatchObject({ reason: "conflict" });
    expect(byFile("fake-file-l2")?.status).toBe("pending");
    expect(world.submissions).toHaveLength(1);
  });
});

describe("P2-2 intake document status: a lost prior-state guard is a conflict", () => {
  it("L-1 a mark parsed that matches no row rejects the poll with conflict", async () => {
    const world = createWorld([makeFile("fake-file-d", "%PDF-1.4 lost parsed")], {
      loseGuard: ["markParsed"],
    });

    const { error } = await poll(world);

    expect(error).toBeInstanceOf(AccountingSubmissionError);
    expect(error).toMatchObject({ reason: "conflict" });
  });

  it("L-2 a mark failed that matches no row rejects the poll with conflict", async () => {
    const world = createWorld([makeFile("fake-file-e", "plain text", true)], {
      loseGuard: ["markFailed"],
    });

    const { error } = await poll(world);

    expect(error).toBeInstanceOf(AccountingSubmissionError);
    expect(error).toMatchObject({ reason: "conflict" });
  });

  it("L-3 a mark duplicate that matches no row rejects the poll with conflict", async () => {
    const world = createWorld(
      [makeFile("fake-file-f1", "%PDF-1.4 same bytes"), makeFile("fake-file-f2", "%PDF-1.4 same bytes")],
      { loseGuard: ["markDuplicate"] },
    );

    const { error } = await poll(world);

    expect(error).toBeInstanceOf(AccountingSubmissionError);
    expect(error).toMatchObject({ reason: "conflict" });
  });
});

describe("P2-2 controls: behavior that holds today and must keep holding", () => {
  it("C-1 a terminal parsed row with equal bytes is a replay: sighting count 2, status and submission unchanged", async () => {
    const file = makeFile("fake-file-g", "%PDF-1.4 terminal parsed");
    const world = createWorld([file]);
    await poll(world);
    expect(world.rows[0]?.status).toBe("parsed");
    const submissionId = world.rows[0]?.submissionId;
    world.intakeRepository.markParsed.mockClear();

    const second = await poll(world);

    expect(second.error).toBeUndefined();
    expect(world.rows).toHaveLength(1);
    expect(world.rows[0]?.status).toBe("parsed");
    expect(world.rows[0]?.submissionId).toBe(submissionId);
    expect(world.rows[0]?.sightingCount).toBe(2);
    expect(world.submissions).toHaveLength(1);
    expect(world.intakeRepository.markParsed).not.toHaveBeenCalled();
  });

  it("C-2 a terminal failed row and a terminal duplicate row with equal bytes are replays too", async () => {
    const failedFile = makeFile("fake-file-h", "plain text", true);
    const first = makeFile("fake-file-i1", "%PDF-1.4 dup bytes");
    const copy = makeFile("fake-file-i2", "%PDF-1.4 dup bytes");
    const world = createWorld([failedFile, first, copy]);
    await poll(world);
    const byFile = (id: string) => world.rows.find((row) => row.driveFileId === id);
    expect(byFile("fake-file-h")?.status).toBe("failed");
    expect(byFile("fake-file-i1")?.status).toBe("parsed");
    expect(byFile("fake-file-i2")?.status).toBe("duplicate");
    const markCountBefore = world.markCalls.length;

    const second = await poll(world);

    expect(second.error).toBeUndefined();
    expect(world.rows).toHaveLength(3);
    expect(byFile("fake-file-h")?.status).toBe("failed");
    expect(byFile("fake-file-i1")?.status).toBe("parsed");
    expect(byFile("fake-file-i2")?.status).toBe("duplicate");
    for (const id of ["fake-file-h", "fake-file-i1", "fake-file-i2"]) {
      expect(byFile(id)?.sightingCount, id).toBe(2);
    }
    expect(world.submissions).toHaveLength(1);
    expect(world.markCalls).toHaveLength(markCountBefore);
  });

  it("C-3 a pending row whose file changed its bytes is a conflict and stays pending", async () => {
    const file = makeFile("fake-file-j", "%PDF-1.4 original bytes");
    const world = await worldAfterCrash([file], "markParsed");
    file.body = new Uint8Array(Buffer.from("%PDF-1.4 changed bytes", "latin1"));

    const { error } = await poll(world);

    expect(error).toBeInstanceOf(AccountingSubmissionError);
    expect(error).toMatchObject({ reason: "conflict" });
    expect(world.rows).toHaveLength(1);
    expect(world.rows[0]?.status).toBe("pending");
    expect(world.submissions).toHaveLength(1);
  });

  it("C-4 a new file writes one row, one submission, and calls mark parsed once with the row id and the submission id", async () => {
    const world = createWorld([makeFile("fake-file-k", "%PDF-1.4 fresh")]);

    const { error } = await poll(world);

    expect(error).toBeUndefined();
    expect(world.rows).toHaveLength(1);
    expect(world.submissions).toHaveLength(1);
    expect(world.intakeRepository.markParsed).toHaveBeenCalledTimes(1);
    expect(world.intakeRepository.markParsed).toHaveBeenCalledWith({
      scope: { companyId: COMPANY_ID },
      id: world.rows[0]?.id,
      submissionId: String(world.submissions[0]?.id),
      extraction: "local-text",
    });
    expect(world.rows[0]?.status).toBe("parsed");
  });
});
