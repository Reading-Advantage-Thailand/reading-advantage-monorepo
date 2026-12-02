/**
 * Identity binding rules of the Google sign-in adapter (P5.0 review B, F1, F2, F8).
 * The database is a scripted stub: selects, insert results, and update results are queued.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@reading-advantage/db", () => ({
  accounts: { id: "accounts.id", userId: "accounts.user_id", providerId: "accounts.provider_id" },
  users: {
    id: "users.id",
    username: "users.username",
    displayUsername: "users.display_username",
    name: "users.name",
    role: "users.role",
    schoolId: "users.school_id",
    email: "users.email",
  },
  verificationTokens: {
    identifier: "vt.identifier",
    token: "vt.token",
    expires: "vt.expires",
  },
}));
vi.mock("drizzle-orm", () => ({
  eq: vi.fn(() => ({})),
  and: vi.fn(() => ({})),
  lt: vi.fn(() => ({})),
  sql: vi.fn(() => ({})),
}));

import { consumeOAuthState, resolveGoogleSignIn, type GoogleProfile } from "../google-oauth.js";

interface Script {
  selects: unknown[][];
  insertReturns: unknown[][];
  updateReturns: unknown[][];
}

let script: Script;
let insertedValues: unknown[];
let updatedValues: unknown[];
let txInserts: unknown[];

function fakeDb() {
  const tx = {
    insert: () => ({
      values: (values: unknown) => {
        txInserts.push(values);
        return Promise.resolve();
      },
    }),
  };
  return {
    select: () => ({
      from: () => ({ where: () => ({ limit: async () => script.selects.shift() ?? [] }) }),
    }),
    insert: () => ({
      values: (values: unknown) => {
        insertedValues.push(values);
        return {
          onConflictDoNothing: () => ({
            returning: async () => script.insertReturns.shift() ?? [{ id: "x" }],
          }),
        };
      },
    }),
    update: () => ({
      set: (values: unknown) => {
        updatedValues.push(values);
        return { where: () => ({ returning: async () => script.updateReturns.shift() ?? [{ id: "x" }] }) };
      },
    }),
    delete: () => ({ where: async () => [] }),
    transaction: async (cb: (t: unknown) => unknown) => cb(tx),
  } as never;
}

const profile: GoogleProfile = {
  sub: "sub-1",
  email: "Teacher@Example.com",
  email_verified: true,
  name: "Teacher",
};
const user = { id: "u1", username: "teacher1", name: "Teacher", role: "TEACHER", schoolId: "s1" };

beforeEach(() => {
  script = { selects: [], insertReturns: [], updateReturns: [] };
  insertedValues = [];
  updatedValues = [];
  txInserts = [];
});

describe("resolveGoogleSignIn", () => {
  it("F1: refuses an email shared by two users before any link", async () => {
    script.selects = [[], [user, { ...user, id: "u2", schoolId: "s2" }]];
    const result = await resolveGoogleSignIn(fakeDb(), profile);
    expect(result).toEqual({ kind: "refused", reason: "email_ambiguous" });
    expect(insertedValues).toHaveLength(0);
    expect(updatedValues).toHaveLength(0);
    expect(txInserts).toHaveLength(0);
  });

  it("F1: links a unique email match with the subject-bound account id", async () => {
    script.selects = [[], [user], []];
    const result = await resolveGoogleSignIn(fakeDb(), profile);
    expect(result).toMatchObject({ kind: "signed_in", origin: "email_link", user: { id: "u1" } });
    expect(insertedValues).toEqual([{ id: "google_sub-1", userId: "u1", providerId: "google" }]);
  });

  it("F2: refuses a user bound to a different Google subject", async () => {
    script.selects = [[], [user], [{ id: "google_other-sub" }]];
    const result = await resolveGoogleSignIn(fakeDb(), profile);
    expect(result).toEqual({ kind: "refused", reason: "subject_conflict" });
    expect(insertedValues).toHaveLength(0);
    expect(updatedValues).toHaveLength(0);
  });

  it("F2: binds this subject to a migrated legacy Google row", async () => {
    script.selects = [[], [user], [{ id: "legacy-random-id" }]];
    script.updateReturns = [[{ id: "google_sub-1" }]];
    const result = await resolveGoogleSignIn(fakeDb(), profile);
    expect(result).toMatchObject({ kind: "signed_in", origin: "email_link" });
    expect(updatedValues).toEqual([{ id: "google_sub-1" }]);
  });

  it("F2: refuses when the rebind changes no row", async () => {
    script.selects = [[], [user], [{ id: "legacy-random-id" }]];
    script.updateReturns = [[]];
    const result = await resolveGoogleSignIn(fakeDb(), profile);
    expect(result).toEqual({ kind: "refused", reason: "subject_conflict" });
  });

  it("F2: refuses an insert conflict owned by another user", async () => {
    script.selects = [[], [user], [], [{ userId: "someone-else" }]];
    script.insertReturns = [[]];
    const result = await resolveGoogleSignIn(fakeDb(), profile);
    expect(result).toEqual({ kind: "refused", reason: "subject_conflict" });
  });

  it("F2: accepts an insert conflict whose persisted owner is the selected user", async () => {
    script.selects = [[], [user], [], [{ userId: "u1" }]];
    script.insertReturns = [[]];
    const result = await resolveGoogleSignIn(fakeDb(), profile);
    expect(result).toMatchObject({ kind: "signed_in", user: { id: "u1" } });
  });

  it("F2: a linked sign-in uses the owner of this subject account", async () => {
    script.selects = [[{ userId: "u9" }], [{ ...user, id: "u9" }]];
    const result = await resolveGoogleSignIn(fakeDb(), profile);
    expect(result).toMatchObject({ kind: "signed_in", origin: "linked", user: { id: "u9" } });
    expect(insertedValues).toHaveLength(0);
  });

  it("F8: a subject-bound account still needs a verified email", async () => {
    script.selects = [[{ userId: "u1" }], [user]];
    const result = await resolveGoogleSignIn(fakeDb(), { ...profile, email_verified: false });
    expect(result).toEqual({ kind: "refused", reason: "email_unverified" });
    expect(script.selects).toHaveLength(2);
  });

  it("refuses a profile with no email", async () => {
    const { email: _email, ...noEmail } = profile;
    const result = await resolveGoogleSignIn(fakeDb(), noEmail);
    expect(result).toEqual({ kind: "refused", reason: "email_unverified" });
  });

  it("creates a STUDENT with no school when no user matches", async () => {
    script.selects = [[], [], []];
    const result = await resolveGoogleSignIn(fakeDb(), profile);
    expect(result).toMatchObject({
      kind: "signed_in",
      origin: "created",
      user: { role: "STUDENT", schoolId: null, username: "teacher" },
    });
    expect(txInserts).toHaveLength(2);
  });
});

describe("consumeOAuthState", () => {
  it("accepts the first use and refuses a replay", async () => {
    script.insertReturns = [[{ token: "s" }], []];
    const db = fakeDb();
    expect(await consumeOAuthState(db, "state-1")).toBe(true);
    expect(await consumeOAuthState(db, "state-1")).toBe(false);
  });
});
