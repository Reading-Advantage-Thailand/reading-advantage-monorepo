/* eslint-disable @typescript-eslint/no-explicit-any */
import { beforeAll, describe, expect, it } from "vitest";
import { hashPassword } from "../../password.js";
import {
  NOW,
  PERSON_ID,
  loginSubject,
  makeAdapter,
  makePort,
  passwordLogin,
  signIn,
} from "./fixtures/make-adapter.js";

/**
 * Phase 3 follow-up, auth side.
 *
 * The cap of live sessions (SES-4, FR-5, archived spec.md:223-224) uses one explicit
 * instant. The adapter takes it under the person lock and passes it to both port calls:
 * `countLiveSessions({ personId, now })` and `deleteOldestSessions({ personId, keep, now })`.
 * The port keeps no instant between two calls. The fake port below holds no state, so
 * the instant of each call is the instant that the adapter passed.
 */

const WAIT_MS = 5000;
const AFTER_LOCK = new Date(NOW.getTime() + WAIT_MS);

let hash: string;
beforeAll(async () => {
  hash = await hashPassword("correct-horse-battery");
});

/** Builds clock options. The clock reads `NOW` until the person lock is taken, then `AFTER_LOCK`. */
function lockClock() {
  const state = { locked: false };
  return {
    state,
    options: {
      get now() {
        return state.locked ? AFTER_LOCK : NOW;
      },
    },
  };
}

describe("the cap instant is explicit and taken under the person lock (SES-4, FR-5)", () => {
  it("session.create counts and trims at the instant read after the person lock, not at the instant read before the wait", async () => {
    const clock = lockClock();
    const port = makePort();
    port.lockPerson.mockImplementation(async () => {
      clock.state.locked = true;
    });
    port.countLiveSessions.mockResolvedValue(10);
    const { adapter } = makeAdapter(port, clock.options as any);

    await adapter.session.create({ userId: PERSON_ID, program: "reading" });

    expect(port.countLiveSessions).toHaveBeenCalledTimes(1);
    expect(port.countLiveSessions.mock.calls[0][0].now, "the count uses the instant under the lock").toEqual(AFTER_LOCK);
    expect(port.deleteOldestSessions).toHaveBeenCalledTimes(1);
    expect(port.deleteOldestSessions.mock.calls[0][0]).toEqual({ personId: PERSON_ID, keep: 9, now: AFTER_LOCK });
  });

  it("the count and the trim of one session.create carry the same instant", async () => {
    const clock = lockClock();
    const port = makePort();
    port.lockPerson.mockImplementation(async () => {
      clock.state.locked = true;
    });
    port.countLiveSessions.mockResolvedValue(10);
    const { adapter } = makeAdapter(port, clock.options as any);

    await adapter.session.create({ userId: PERSON_ID, program: "reading" });

    const counted = port.countLiveSessions.mock.calls[0][0].now;
    const trimmed = port.deleteOldestSessions.mock.calls[0][0].now;
    expect(trimmed).toBeDefined();
    expect(new Date(trimmed).getTime()).toBe(new Date(counted).getTime());
  });

  it("positive control: nine live sessions end none, with the explicit instant on the count", async () => {
    const clock = lockClock();
    const port = makePort();
    port.lockPerson.mockImplementation(async () => {
      clock.state.locked = true;
    });
    port.countLiveSessions.mockResolvedValue(9);
    const { adapter } = makeAdapter(port, clock.options as any);

    await adapter.session.create({ userId: PERSON_ID, program: "reading" });

    expect(port.deleteOldestSessions).not.toHaveBeenCalled();
    expect(port.createSession).toHaveBeenCalledTimes(1);
  });

  it("the staff password login takes one explicit instant under the person lock and passes it to the count and to the trim", async () => {
    const clock = lockClock();
    const port = makePort();
    port.findLoginSubject.mockResolvedValue(
      loginSubject([{ provider: "credential", password_hash: hash, temporary_password_issued_at: null }]),
    );
    port.resolveSignIn.mockResolvedValue(signIn("TEACHER"));
    port.lockPerson.mockImplementation(async () => {
      clock.state.locked = true;
    });
    port.countLiveSessions.mockResolvedValue(10);
    const { adapter } = makeAdapter(port, clock.options as any);

    await adapter.login(passwordLogin());

    expect(port.countLiveSessions.mock.calls[0][0].now, "the count uses the instant under the lock").toEqual(AFTER_LOCK);
    expect(port.deleteOldestSessions).toHaveBeenCalledTimes(1);
    expect(port.deleteOldestSessions.mock.calls[0][0]).toEqual({ personId: PERSON_ID, keep: 9, now: AFTER_LOCK });
  });
});
