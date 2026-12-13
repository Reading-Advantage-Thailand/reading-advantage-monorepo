/**
 * Red tests for the monthly close sign and lock machine (track
 * `explicit_state_machines_20261129`, task 2.1, machine P2-3; merged report
 * `measure/reports/state-machines-20261213.md` section d, finding B-S1).
 *
 * Today `signMonthlyClose` and `lockMonthlyClose` (`../monthly-close.ts`) save
 * the close row and then insert the audit event in a second call. When the
 * event insert fails after the save, the row stays `signed` or `locked` with no
 * matching `monthly-close-sign` or `monthly-close-lock` event. A retry then
 * jumps over the missing write: a `signed` row goes straight to the lock, and a
 * `locked` row returns at once.
 *
 * Contract that this file fixes for the Green role (plan task 2.2). The
 * repository port gets one new member:
 *
 *   saveWithAuditEvent(
 *     close: AccountingMonthlyClose,
 *     expectedStatus: string,
 *     event: AccountingMonthlyCloseAuditEvent,
 *   ): Promise<AccountingMonthlyClose | undefined>
 *
 * in `packages/backend/src/modules/accounting/monthly-close.ts` (the port) and
 * in `postgres-monthly-close-repository.ts` (the adapter). The member changes
 * the close row and appends the event as one step: when the event insert
 * fails, the row keeps its prior state. It returns undefined when the stored
 * status is not `expectedStatus`, and then it writes no event. The sign and the
 * lock write call this member. The fake repository below holds the member with
 * all-or-nothing behavior. A unit test with an in-memory fake cannot prove the
 * atomicity of Postgres: the call shape of the SQL adapter is in
 * `postgres-monthly-close-repository.state-machine.test.ts`.
 *
 * Fake data only. The expected values come from the merged report and the
 * status and action names in `intake-contracts.ts`.
 */
import { describe, expect, it, vi } from "vitest";

import {
  accountingMonthlyCloseSchema,
  type AccountingMonthlyClose,
  type AccountingMonthlyCloseAuditEvent,
} from "../intake-contracts.js";
import {
  lockMonthlyClose,
  signMonthlyClose,
  type AccountingMonthlyCloseRepository,
} from "../monthly-close.js";
import {
  AccountingSubmissionError,
  type AccountingActor,
} from "../submissions.js";

const COMPANY_ID = "00000000-0000-4000-8000-000000000001";
const OWNER_ACCOUNT_ID = "11111111-1111-4111-8111-111111111111";
const CEO_ACCOUNT_ID = "22222222-2222-4222-8222-222222222222";
const ACCOUNTANT_ACCOUNT_ID = "33333333-3333-4333-8333-333333333333";
const CLOSE_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const SIGN_EVENT_ID = "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee";
const REPORT_REFERENCE = `private-evidence://${COMPANY_ID}/monthly-closes/${CLOSE_ID}/report`;
const OPENED_AT = "2026-11-01T02:03:04.000Z";
const SIGNED_AT = "2026-11-30T02:03:04.000Z";
const AUDIT_FAILURE = "audit insert failed";

const ceoActor: AccountingActor = {
  accountId: CEO_ACCOUNT_ID,
  companyId: COMPANY_ID,
  role: "CEO",
};
const accountantActor: AccountingActor = {
  accountId: ACCOUNTANT_ACCOUNT_ID,
  companyId: COMPANY_ID,
  role: "ACCOUNTANT",
};

/**
 * Builds a valid close row.
 * @param overrides Fields that differ from the open close.
 * @returns The close row.
 */
function closeRow(
  overrides: Partial<AccountingMonthlyClose> = {},
): AccountingMonthlyClose {
  return accountingMonthlyCloseSchema.parse({
    id: CLOSE_ID,
    periodMonth: "2026-11",
    status: "open",
    reportEvidenceReference: REPORT_REFERENCE,
    openedByAccountId: OWNER_ACCOUNT_ID,
    openedAt: OPENED_AT,
    signedByAccountId: null,
    signedByRole: null,
    signedAt: null,
    lockedAt: null,
    scopeCompanyId: COMPANY_ID,
    ...overrides,
  });
}

/**
 * Builds a close row in the signed state.
 * @returns The signed close row.
 */
function signedRow(): AccountingMonthlyClose {
  return closeRow({
    status: "signed",
    signedByAccountId: CEO_ACCOUNT_ID,
    signedByRole: "CEO",
    signedAt: SIGNED_AT,
  });
}

/**
 * Builds the sign audit event that belongs to a signed row.
 * @returns The sign event.
 */
function signEvent(): AccountingMonthlyCloseAuditEvent {
  return {
    id: SIGN_EVENT_ID,
    closeId: CLOSE_ID,
    action: "monthly-close-sign",
    actorAccountId: CEO_ACCOUNT_ID,
    actorRole: "CEO",
    reason: null,
    createdAt: SIGNED_AT,
  };
}

/** Options of the fake repository. */
interface FakeOptions {
  /** Close rows that the repository holds before the call. */
  readonly closes?: readonly AccountingMonthlyClose[];
  /** Audit events that the repository holds before the call. */
  readonly events?: readonly AccountingMonthlyCloseAuditEvent[];
  /** The 1-based audit write attempts that throw once. */
  readonly failAuditWrites?: readonly number[];
  /** True when the compare-and-swap loses every write. */
  readonly casLost?: boolean;
}

/**
 * Builds the in-memory close repository. `save` and `recordAuditEvent` are the
 * two separate writes of today. `saveWithAuditEvent` is the new all-or-nothing
 * member: a failed event write commits no row change.
 * @param options Seed rows and the injected failures.
 * @returns The fake repository with its stored rows.
 */
function createFake(options: FakeOptions = {}) {
  const closes: AccountingMonthlyClose[] = [...(options.closes ?? [])];
  const auditEvents: AccountingMonthlyCloseAuditEvent[] = [
    ...(options.events ?? []),
  ];
  const failures = new Set(options.failAuditWrites ?? []);
  let auditWrites = 0;

  const attemptAuditWrite = (): void => {
    auditWrites += 1;
    if (failures.has(auditWrites)) throw new Error(AUDIT_FAILURE);
  };

  const find = (id: string) => closes.findIndex((stored) => stored.id === id);

  const repository = {
    closes,
    auditEvents,
    findByPeriodMonth: vi.fn(async () => undefined),
    listApprovedSubmissions: vi.fn(async () => []),
    insert: vi.fn(async (close: AccountingMonthlyClose) => {
      closes.push(close);
      return close;
    }),
    findById: vi.fn(
      async (request: {
        readonly scope: { readonly companyId: string };
        readonly closeId: string;
      }) =>
        closes.find(
          (close) =>
            close.scopeCompanyId === request.scope.companyId &&
            close.id === request.closeId,
        ),
    ),
    save: vi.fn(
      async (
        close: AccountingMonthlyClose,
        expectedStatus: string,
      ): Promise<AccountingMonthlyClose | undefined> => {
        const index = find(close.id);
        const current = closes[index];
        if (current === undefined || options.casLost === true) return undefined;
        if (current.status !== expectedStatus) return undefined;
        closes[index] = close;
        return close;
      },
    ),
    listByScope: vi.fn(async () => closes),
    recordAuditEvent: vi.fn(async (event: AccountingMonthlyCloseAuditEvent) => {
      attemptAuditWrite();
      auditEvents.push(event);
      return event;
    }),
    saveWithAuditEvent: vi.fn(
      async (
        close: AccountingMonthlyClose,
        expectedStatus: string,
        event: AccountingMonthlyCloseAuditEvent,
      ): Promise<AccountingMonthlyClose | undefined> => {
        const index = find(close.id);
        const current = closes[index];
        if (current === undefined || options.casLost === true) return undefined;
        if (current.status !== expectedStatus) return undefined;
        attemptAuditWrite();
        closes[index] = close;
        auditEvents.push(event);
        return close;
      },
    ),
  };
  return repository;
}

type FakeRepository = ReturnType<typeof createFake>;

/**
 * Passes the fake to the domain as the repository port.
 * @param fake The fake repository.
 * @returns The same object typed as the port.
 */
function asPort(fake: FakeRepository): AccountingMonthlyCloseRepository {
  return fake as unknown as AccountingMonthlyCloseRepository;
}

/**
 * Lists every illegal combination of one close row and its audit events: a
 * `signed` row needs a sign event, and a `locked` row needs a sign event and a
 * lock event.
 * @param close The stored close row.
 * @param events The stored audit events.
 * @returns The violated rules, empty when the pair is legal.
 */
function violations(
  close: AccountingMonthlyClose | undefined,
  events: readonly AccountingMonthlyCloseAuditEvent[],
): string[] {
  if (close === undefined) return ["no close row"];
  const actions = events
    .filter((event) => event.closeId === close.id)
    .map((event) => event.action);
  const found: string[] = [];
  if (close.status !== "open" && !actions.includes("monthly-close-sign")) {
    found.push(`${close.status} row without a monthly-close-sign event`);
  }
  if (close.status === "locked" && !actions.includes("monthly-close-lock")) {
    found.push("locked row without a monthly-close-lock event");
  }
  if (close.status === "open" && actions.length > 0) {
    found.push("open row with an audit event of a later state");
  }
  return found;
}

/**
 * Lists the audit actions of the fake in write order.
 * @param fake The fake repository.
 * @returns The action names.
 */
function actionsOf(fake: FakeRepository): string[] {
  return fake.auditEvents.map((event) => event.action);
}

describe("P2-3 monthly close sign and lock: a failed audit write leaves no half step", () => {
  it("S-1 a failed sign event leaves the close open with no sign fields", async () => {
    const fake = createFake({ closes: [closeRow()], failAuditWrites: [1] });

    await expect(
      signMonthlyClose({ repository: asPort(fake), actor: ceoActor, closeId: CLOSE_ID }),
    ).rejects.toThrow(AUDIT_FAILURE);

    expect(fake.closes[0]?.status).toBe("open");
    expect(fake.closes[0]?.signedByAccountId).toBeNull();
    expect(fake.closes[0]?.signedByRole).toBeNull();
    expect(fake.closes[0]?.signedAt).toBeNull();
    expect(fake.closes[0]?.lockedAt).toBeNull();
    expect(fake.auditEvents).toHaveLength(0);
  });

  it("S-2 a retry after a failed sign event writes one sign event and one lock event", async () => {
    const fake = createFake({ closes: [closeRow()], failAuditWrites: [1] });
    await signMonthlyClose({
      repository: asPort(fake),
      actor: ceoActor,
      closeId: CLOSE_ID,
    }).catch(() => undefined);

    const locked = await signMonthlyClose({
      repository: asPort(fake),
      actor: ceoActor,
      closeId: CLOSE_ID,
    });

    expect(locked.status).toBe("locked");
    expect(locked.signedByAccountId).toBe(CEO_ACCOUNT_ID);
    expect(locked.lockedAt).not.toBeNull();
    expect(actionsOf(fake)).toEqual(["monthly-close-sign", "monthly-close-lock"]);
    for (const event of fake.auditEvents) {
      expect(event.closeId).toBe(CLOSE_ID);
      expect(event.actorAccountId).toBe(CEO_ACCOUNT_ID);
      expect(event.actorRole).toBe("CEO");
    }
  });

  it("S-3 a failed lock event inside a sign call leaves the close signed, with its sign event", async () => {
    const fake = createFake({ closes: [closeRow()], failAuditWrites: [2] });

    await expect(
      signMonthlyClose({ repository: asPort(fake), actor: ceoActor, closeId: CLOSE_ID }),
    ).rejects.toThrow(AUDIT_FAILURE);

    expect(fake.closes[0]?.status).toBe("signed");
    expect(fake.closes[0]?.lockedAt).toBeNull();
    expect(actionsOf(fake)).toEqual(["monthly-close-sign"]);
  });

  it("S-4 a retry after a failed lock event writes the lock event once and ends locked", async () => {
    const fake = createFake({ closes: [closeRow()], failAuditWrites: [2] });
    await signMonthlyClose({
      repository: asPort(fake),
      actor: ceoActor,
      closeId: CLOSE_ID,
    }).catch(() => undefined);

    const locked = await signMonthlyClose({
      repository: asPort(fake),
      actor: ceoActor,
      closeId: CLOSE_ID,
    });

    expect(locked.status).toBe("locked");
    expect(locked.lockedAt).not.toBeNull();
    expect(actionsOf(fake)).toEqual(["monthly-close-sign", "monthly-close-lock"]);
  });

  it("S-5 a failed lock event in a direct lock call leaves a signed close signed", async () => {
    const fake = createFake({
      closes: [signedRow()],
      events: [signEvent()],
      failAuditWrites: [1],
    });

    await expect(
      lockMonthlyClose({ repository: asPort(fake), actor: ceoActor, closeId: CLOSE_ID }),
    ).rejects.toThrow(AUDIT_FAILURE);

    expect(fake.closes[0]?.status).toBe("signed");
    expect(fake.closes[0]?.lockedAt).toBeNull();
    expect(actionsOf(fake)).toEqual(["monthly-close-sign"]);

    const locked = await lockMonthlyClose({
      repository: asPort(fake),
      actor: ceoActor,
      closeId: CLOSE_ID,
    });
    expect(locked.status).toBe("locked");
    expect(actionsOf(fake)).toEqual(["monthly-close-sign", "monthly-close-lock"]);
  });

  it("S-6 no row is ever signed or locked without its matching audit event, at each failure point", async () => {
    const failurePoints = [1, 2];
    expect(failurePoints).toHaveLength(2);

    for (const point of failurePoints) {
      const fake = createFake({ closes: [closeRow()], failAuditWrites: [point] });
      const label = `audit write ${point} fails`;

      await signMonthlyClose({
        repository: asPort(fake),
        actor: ceoActor,
        closeId: CLOSE_ID,
      }).catch(() => undefined);
      expect(violations(fake.closes[0], fake.auditEvents), `${label}: after the failure`).toEqual([]);

      await signMonthlyClose({
        repository: asPort(fake),
        actor: ceoActor,
        closeId: CLOSE_ID,
      });
      expect(violations(fake.closes[0], fake.auditEvents), `${label}: after the retry`).toEqual([]);
      expect(fake.closes[0]?.status, label).toBe("locked");
      expect(fake.auditEvents, label).toHaveLength(2);
    }
  });
});

describe("P2-3 controls: behavior that holds today and must keep holding", () => {
  it("C-1 a CEO sign takes an open close to locked with the sign event then the lock event", async () => {
    const fake = createFake({ closes: [closeRow()] });

    const locked = await signMonthlyClose({
      repository: asPort(fake),
      actor: ceoActor,
      closeId: CLOSE_ID,
    });

    expect(locked.status).toBe("locked");
    expect(locked.signedByAccountId).toBe(CEO_ACCOUNT_ID);
    expect(locked.signedByRole).toBe("CEO");
    expect(locked.signedAt).not.toBeNull();
    expect(locked.lockedAt).not.toBeNull();
    expect(actionsOf(fake)).toEqual(["monthly-close-sign", "monthly-close-lock"]);
    expect(violations(fake.closes[0], fake.auditEvents)).toEqual([]);
  });

  it("C-2 a sign of a locked close returns the stored close and writes nothing", async () => {
    const lockedClose = closeRow({
      status: "locked",
      signedByAccountId: CEO_ACCOUNT_ID,
      signedByRole: "CEO",
      signedAt: SIGNED_AT,
      lockedAt: SIGNED_AT,
    });
    const fake = createFake({ closes: [lockedClose] });

    const result = await signMonthlyClose({
      repository: asPort(fake),
      actor: ceoActor,
      closeId: CLOSE_ID,
    });

    expect(result).toEqual(lockedClose);
    expect(fake.auditEvents).toHaveLength(0);
    expect(fake.save).not.toHaveBeenCalled();
    expect(fake.saveWithAuditEvent).not.toHaveBeenCalled();
    expect(fake.recordAuditEvent).not.toHaveBeenCalled();
  });

  it("C-3 a sign of a stranded signed close locks it and writes the lock event only", async () => {
    const fake = createFake({ closes: [signedRow()], events: [signEvent()] });

    const result = await signMonthlyClose({
      repository: asPort(fake),
      actor: ceoActor,
      closeId: CLOSE_ID,
    });

    expect(result.status).toBe("locked");
    expect(actionsOf(fake)).toEqual(["monthly-close-sign", "monthly-close-lock"]);
  });

  it("C-4 a lock of an open close is a conflict and writes nothing", async () => {
    const fake = createFake({ closes: [closeRow()] });

    const error = await lockMonthlyClose({
      repository: asPort(fake),
      actor: ceoActor,
      closeId: CLOSE_ID,
    }).catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(AccountingSubmissionError);
    expect(error).toMatchObject({ reason: "conflict" });
    expect(fake.closes[0]?.status).toBe("open");
    expect(fake.auditEvents).toHaveLength(0);
  });

  it("C-5 a lost compare-and-swap is a conflict and writes no event", async () => {
    const fake = createFake({ closes: [closeRow()], casLost: true });

    const error = await signMonthlyClose({
      repository: asPort(fake),
      actor: ceoActor,
      closeId: CLOSE_ID,
    }).catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(AccountingSubmissionError);
    expect(error).toMatchObject({ reason: "conflict" });
    expect(fake.closes[0]?.status).toBe("open");
    expect(fake.auditEvents).toHaveLength(0);
  });

  it("C-6 an accountant may not sign: forbidden, nothing written", async () => {
    const fake = createFake({ closes: [closeRow()] });

    const error = await signMonthlyClose({
      repository: asPort(fake),
      actor: accountantActor,
      closeId: CLOSE_ID,
    }).catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(AccountingSubmissionError);
    expect(error).toMatchObject({ reason: "forbidden" });
    expect(fake.closes[0]?.status).toBe("open");
    expect(fake.auditEvents).toHaveLength(0);
  });
});
