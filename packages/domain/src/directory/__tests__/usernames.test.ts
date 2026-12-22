/* eslint-disable @typescript-eslint/ban-ts-comment */
// @ts-nocheck Draft test helpers keep untyped parameters and loose fixture rows (red-tests.md).
import { describe, expect, it, vi } from "vitest";
import {
  directoryUsernameClaimRefusalSchema,
  directoryUsernameClaimRequestSchema,
  directoryUsernameClaimResultSchema,
} from "@reading-advantage/types/directory";
import { RESERVED_USERNAME_PREFIXES, claimUsername } from "../index.js";
import {
  actorOf,
  adminGateRead,
  auditRows,
  insertedRows,
  updatedRows,
} from "./fixtures/directory-db.js";
import { LABELS, fx, scenario } from "./fixtures/load-fixture.js";
import { createMockDb } from "../../__tests__/mock-db.js";

/**
 * The username claim of the directory (USR-1 to USR-10).
 *
 * The request is `DirectoryUsernameClaimRequest` (USR-9). It names the raw
 * name, the kind of the claim, the role, the program, the school, the person
 * or the local row, and the e-mail address of the account. The refusal
 * reasons come from a closed list (USR-9).
 *
 * The mocked database answers the reads in the order that red-tests.md lists:
 * the writer gate (Q19: one live `ADMIN` membership of the school, read
 * before the transaction and before the claim lock), the `people` rows with
 * the canonical form or the equal e-mail, the `username_claims` rows of every
 * program (USR-1), then the `program_id_map` rows that pair the local ids of
 * those claims with a person (USR-10). The claim lock of LCK-1 is one
 * `db.execute` call that runs before the first read of the transaction.
 * Track 2 aligns the scripts with the real queries.
 */

/** The person id that the drafts use for a claim of a person that has no name yet. */
const PENDING_PERSON = "dir_person_pending_0001";

/** The scenario and the attempt of the same-program collision (task 1.6). */
const SAME_PROGRAM_SCENARIO = "sc_49_same_program_username_collision";
const SAME_PROGRAM_ATTEMPT = "fx-attempt-006";

/** The claims of the fixture, without their labels. */
function claimRows(...labels) {
  return labels.map((label) => {
    const { label: _label, ...rest } = fx("username_claims", label);
    return rest;
  });
}

/**
 * Collects the text of a drizzle `sql` value, so a test can look for a lock call.
 * @param value A value that `db.execute` received.
 * @param depth The depth guard.
 * @returns The strings that the value holds.
 */
function sqlText(value, depth = 0) {
  if (depth > 6 || value === null || value === undefined) return "";
  if (typeof value === "string") return value;
  if (Array.isArray(value)) return value.map((part) => sqlText(part, depth + 1)).join(" ");
  if (typeof value === "object") {
    if ("queryChunks" in value) return sqlText(value.queryChunks, depth + 1);
    if ("value" in value) return sqlText(value.value, depth + 1);
  }
  return "";
}

/**
 * Builds the mocked database of one claim.
 * `db.execute` is the claim lock of LCK-1 (a transaction advisory lock).
 */
function claimDb({ people = [], claims = [], mapRows = [] } = {}) {
  const db = createMockDb({
    // Q19: the actor of every claim here is an ADMIN, so the writer gate read is index 0.
    selectSequence: [adminGateRead(), people, claims, mapRows],
    insertReturning: [{ canonical: "ignored" }],
    updateReturning: [{ canonical: "ignored" }],
  });
  db.execute = vi.fn().mockResolvedValue([]);
  return db;
}

/** Runs `claimUsername` over scripted reads. */
async function claim(input, reads = {}) {
  const db = claimDb(reads);
  const result = await claimUsername({ db, actor: actorOf(LABELS.schoolA), input });
  return { result, db };
}

/** Builds the input of a claim from one fixture attempt. */
function attemptInput(label) {
  const attempt = fx("username_attempts", label);
  return {
    username: attempt.requested_username,
    kind: "person",
    role: "STUDENT",
    program: attempt.program,
    school_id: attempt.school_id,
    person_id: PENDING_PERSON,
    local_id: null,
    email: null,
  };
}

const NEW_INPUT = {
  kind: "person",
  role: "STUDENT",
  program: "reading",
  school_id: fx("schools", LABELS.schoolB).id,
  person_id: PENDING_PERSON,
  local_id: null,
  email: null,
};

/** The keys that an audit row never holds, also not inside `metadata` (USR-2, PRV-5). */
const PERSONAL_KEYS = ["username", "display_username", "canonical", "email", "name"];

/**
 * Lists every key of a value, at any depth.
 * @param value The value to scan.
 * @returns The keys.
 */
function keysDeep(value, depth = 0) {
  if (depth > 8 || value === null || typeof value !== "object") return [];
  return Object.entries(value).flatMap(([key, inner]) => [key, ...keysDeep(inner, depth + 1)]);
}

/**
 * Checks that every audit row of a call holds ids only (USR-2, PRV-5).
 * The rows hold no key for a username, a canonical form, an e-mail or a name,
 * and no text of the given values.
 * @param db The mocked database that the call used.
 * @param texts The raw values that must not appear in a row.
 */
function expectIdsOnly(db, texts) {
  const audits = auditRows(db);
  expect(audits.length).toBeGreaterThan(0);
  for (const audit of audits) {
    for (const key of PERSONAL_KEYS) {
      expect(keysDeep(audit), `key ${key}`).not.toContain(key);
    }
  }
  const payload = JSON.stringify(audits).toLowerCase();
  for (const text of texts) {
    expect(payload, `text ${text}`).not.toContain(String(text).toLowerCase());
  }
  expect(payload).not.toMatch(/password|token|hash/);
}

/** The reason of an audit row, from the column `reason` or from `metadata`. */
function auditReason(audit) {
  return audit.reason ?? audit.metadata?.reason;
}

describe("canonical form and a free name (USR-1)", () => {
  it("USR-1: a name that no program holds is free and the claim is stored (sc_17)", async () => {
    const { result, db } = await claim(attemptInput("fx-attempt-004"));

    expect(scenario("sc_17_username_free").result).toBe("allowed");
    directoryUsernameClaimResultSchema.parse(result);
    expect(result).toEqual({ canonical: "fixturenew48" });
    expect(insertedRows(db)[0]).toMatchObject({
      canonical: "fixturenew48",
      program: "reading",
      school_id: fx("schools", LABELS.schoolB).id,
      kind: "person",
    });
  });

  it("USR-1: the canonical form is trimmed and lower case", async () => {
    const { result } = await claim({ ...NEW_INPUT, username: "  FixtureNew48  " });
    expect(result).toEqual({ canonical: "fixturenew48" });
  });

  it("USR-1: the canonical form is Unicode NFKC", async () => {
    const { result, db } = await claim({ ...NEW_INPUT, username: "ＦｉｘｔｕｒｅＮｅｗ５０" });
    expect(result).toEqual({ canonical: "fixturenew50" });
    expect(insertedRows(db)[0]).toMatchObject({ canonical: "fixturenew50" });
  });

  it("USR-1: a name that another program holds is refused (sc_15, the other-program claim only)", async () => {
    // The attempt asks in Math. The only claim that the test loads sits in Reading,
    // so the collision comes from another program and from no claim of the same one.
    const attempt = fx("username_attempts", "fx-attempt-001");
    const loaded = claimRows("fx-claim-a1-reading-1");
    expect(loaded.every((row) => row.program !== attempt.program)).toBe(true);

    const { result, db } = await claim(attemptInput("fx-attempt-001"), { claims: loaded });

    expect(scenario("sc_15_username_collision_other_program").result).toBe("denied");
    directoryUsernameClaimRefusalSchema.parse(result);
    expect(result.reason).toBe("username_taken");
    expect(insertedRows(db).some((value) => value.canonical)).toBe(false);
  });

  it("USR-1: a name that differs only in letter case is refused (sc_16)", async () => {
    const { result } = await claim(attemptInput("fx-attempt-002"), {
      claims: claimRows("fx-claim-a1-reading-1"),
    });

    expect(scenario("sc_16_username_case_collision").result).toBe("denied");
    directoryUsernameClaimRefusalSchema.parse(result);
    expect(result.reason).toBe("username_taken");
  });

  it("USR-1: a name that a claim of the same program holds is refused (same-program scenario)", async () => {
    const entry = scenario(SAME_PROGRAM_SCENARIO);
    const attempt = fx("username_attempts", SAME_PROGRAM_ATTEMPT);
    const loaded = claimRows(...entry.records.filter((label) => label.startsWith("fx-claim-")));
    expect(loaded.length).toBeGreaterThan(0);
    expect(loaded.every((row) => row.program === attempt.program)).toBe(true);

    const { result, db } = await claim(attemptInput(SAME_PROGRAM_ATTEMPT), { claims: loaded });

    expect(entry.result).toBe("denied");
    expect(entry.reason).toBe("username_taken");
    directoryUsernameClaimRefusalSchema.parse(result);
    expect(result.reason).toBe("username_taken");
    expect(insertedRows(db).some((value) => value.canonical)).toBe(false);
  });

  it("USR-1: a name that a people row holds is refused, with no claim row", async () => {
    const person = fx("people", LABELS.studentA1);
    const { result, db } = await claim(attemptInput("fx-attempt-001"), { people: [person] });
    directoryUsernameClaimRefusalSchema.parse(result);
    expect(result.reason).toBe("username_taken");
    expect(insertedRows(db).some((value) => value.canonical)).toBe(false);
  });

  it("USR-1: a claim of the owner never blocks the owner", async () => {
    const owner = fx("people", LABELS.studentA1);
    const { result } = await claim(
      {
        ...NEW_INPUT,
        username: owner.username,
        program: "math",
        school_id: owner.school_id,
        person_id: owner.id,
      },
      { people: [owner], claims: claimRows("fx-claim-a1-reading-1") },
    );

    directoryUsernameClaimResultSchema.parse(result);
    expect(result.canonical).toBe(owner.username);
  });
});

describe("no merge by name or e-mail (USR-2, PRV-5)", () => {
  it("USR-2: a collision is refused, merges nothing and writes one audit row of ids", async () => {
    const holder = fx("people", LABELS.studentA2Transferred);
    const { result, db } = await claim(attemptInput("fx-attempt-003"), {
      claims: claimRows("fx-claim-a2-reading-1"),
    });

    const audited = fx("audit_events", "fx-audit-username-refused-1");
    directoryUsernameClaimRefusalSchema.parse(result);
    expect(result.reason).toBe("username_taken");
    expect(updatedRows(db)).toHaveLength(0);
    expect(db.delete).not.toHaveBeenCalled();
    const audits = auditRows(db);
    expect(audits).toHaveLength(1);
    expect(audits[0]).toMatchObject({
      action: expect.stringContaining("username"),
      actor_person_id: actorOf(LABELS.schoolA).person_id,
    });
    expect(String(audited.action)).toContain("username");
    expect(auditReason(audits[0])).toBe("username_taken");
    // The row names the holder by id, the program and the role, and nothing else.
    expect(JSON.stringify(audits[0])).toContain(holder.id);
    expect(JSON.stringify(audits[0])).toContain("primary");
    expect(JSON.stringify(audits[0])).toContain("STUDENT");
  });

  it("USR-2: the audit row of a refusal holds ids only, with no username, canonical form, e-mail or name", async () => {
    const attempt = fx("username_attempts", "fx-attempt-001");
    const holder = fx("people", LABELS.studentA1);
    const { db } = await claim(attemptInput("fx-attempt-001"), {
      claims: claimRows("fx-claim-a1-reading-1"),
    });

    expectIdsOnly(db, [attempt.requested_username, holder.username, holder.display_username, holder.name]);
  });

  it("USR-2/USR-9: an equal e-mail is refused with email_in_use, audited with ids, and merges nothing (sc_30)", async () => {
    const attempt = fx("username_attempts", "fx-attempt-005");
    const holder = fx("people", LABELS.teacherAAdminB);
    const { result, db } = await claim(
      {
        username: attempt.requested_username,
        kind: "local",
        role: "TEACHER",
        program: attempt.program,
        school_id: attempt.school_id,
        person_id: null,
        local_id: attempt.local_id,
        email: attempt.requested_email,
      },
      { people: [holder] },
    );

    expect(scenario("sc_30_duplicate_name_email").result).toBe("denied");
    directoryUsernameClaimRefusalSchema.parse(result);
    expect(result.reason).toBe("email_in_use");
    expect(result.canonical).not.toBeNull();
    expect(updatedRows(db)).toHaveLength(0);
    expect(db.delete).not.toHaveBeenCalled();
    expect(insertedRows(db).some((value) => value.canonical)).toBe(false);
    const audits = auditRows(db);
    expect(audits).toHaveLength(1);
    expect(audits[0]).toMatchObject({ school_id: attempt.school_id });
    expect(auditReason(audits[0])).toBe("email_in_use");
    expect(JSON.stringify(audits[0])).toContain(holder.id);
    expectIdsOnly(db, [
      attempt.requested_username,
      attempt.requested_email,
      holder.username,
      holder.name,
    ]);
  });

  it("USR-2: a name alone never refuses a claim, so two people with equal names and distinct usernames both pass", async () => {
    const holder = fx("people", LABELS.studentA1);
    const { result } = await claim(
      { ...NEW_INPUT, username: "fixturenew52", email: null },
      { people: [{ ...holder, username: "bluetiger47", name: "Student A1" }] },
    );
    directoryUsernameClaimResultSchema.parse(result);
  });
});

describe("student username shape (USR-3)", () => {
  it("USR-3: a student username of two words and two digits is accepted", async () => {
    const { result } = await claim({ ...NEW_INPUT, username: "bluetiger47" });
    expect(result).toEqual({ canonical: "bluetiger47" });
  });
});

describe("reserved prefixes (USR-4, USR-6)", () => {
  it("USR-4: one constant lists staff- and mirror-", () => {
    expect(RESERVED_USERNAME_PREFIXES).toEqual(expect.arrayContaining(["staff-", "mirror-"]));
  });

  it.each(["staff-alpha", "Staff-Alpha", "mirror-123", "MIRROR-9"])(
    "USR-4: the username %s with a reserved prefix is refused and stores no claim",
    async (username) => {
      const { result, db } = await claim({ ...NEW_INPUT, username });
      directoryUsernameClaimRefusalSchema.parse(result);
      expect(result.reason).toBe("reserved_prefix");
      expect(insertedRows(db).some((value) => value.canonical)).toBe(false);
    },
  );

  it("USR-6: a Storytime username is outside the check", async () => {
    const { db } = await claim(
      { ...NEW_INPUT, program: "storytime", username: "fixturefox42" },
      { claims: claimRows("fx-claim-a1-reading-1") },
    );
    // The only read is the writer gate of Q19. The claim reads nothing else.
    expect(db.select).toHaveBeenCalledTimes(1);
    expect(db.insert).not.toHaveBeenCalled();
  });
});

describe("teacher and admin username (USR-7)", () => {
  /** A teacher claim: the username is an e-mail address. */
  const teacher = (username) => ({ ...NEW_INPUT, role: "TEACHER", username });

  it("USR-7: an e-mail address is trimmed and lower case", async () => {
    const { result } = await claim(teacher("  Teacher2@Example.Invalid "));
    expect(result).toEqual({ canonical: "teacher2@example.invalid" });
  });

  it("USR-7: an address with a non-ASCII character is refused", async () => {
    const { result } = await claim(teacher("téacher@example.invalid"));
    directoryUsernameClaimRefusalSchema.parse(result);
    expect(result.reason).toBe("address_invalid");
  });

  it("USR-7: an address with two @ signs is refused", async () => {
    const { result } = await claim(teacher("a@b@example.invalid"));
    directoryUsernameClaimRefusalSchema.parse(result);
    expect(result.reason).toBe("address_invalid");
  });

  it("USR-7: an address of 254 characters is accepted and 255 is refused", async () => {
    const accepted = await claim(teacher(`${"x".repeat(249)}@e.io`));
    const refused = await claim(teacher(`${"x".repeat(250)}@e.io`));
    expect(accepted.result).toHaveProperty("canonical");
    directoryUsernameClaimRefusalSchema.parse(refused.result);
    expect(refused.result.reason).toBe("address_invalid");
  });

  it("USR-7: the e-mail form is tested for a person claim only, and a local claim copies the name as it is", async () => {
    const { result, db } = await claim({
      ...NEW_INPUT,
      kind: "local",
      role: "TEACHER",
      person_id: null,
      local_id: "1100",
      username: "legacy-teacher-name",
    });
    expect(result).toEqual({ canonical: "legacy-teacher-name" });
    expect(insertedRows(db)[0]).toMatchObject({ kind: "local", local_id: "1100" });
  });
});

describe("authority in the transition (USR-8)", () => {
  it("USR-8: the mirror copy of a local name is stored as a claim of kind local with its local id", async () => {
    const { result, db } = await claim({
      ...NEW_INPUT,
      username: "fixturenew51",
      kind: "local",
      person_id: null,
      local_id: "1099",
    });
    expect(result).toEqual({ canonical: "fixturenew51" });
    expect(insertedRows(db)[0]).toMatchObject({ kind: "local", local_id: "1099" });
  });

  it("USR-8: a collision at the move is refused so that the move for the school can stop", async () => {
    const { result } = await claim(attemptInput("fx-attempt-001"), {
      claims: claimRows("fx-claim-a1-reading-1"),
    });
    expect(scenario("sc_15_username_collision_other_program").rule_ids).toContain("USR-8");
    expect(result.reason).toBe("username_taken");
  });
});

describe("the empty name and the order of the checks (USR-9)", () => {
  /** The request that carries a raw name. */
  const named = (username, extra = {}) => ({ ...NEW_INPUT, username, ...extra });

  it.each([
    ["an empty name", ""],
    ["a blank name", "   "],
    ["a name of tabs and line breaks", "\t \n"],
  ])("USR-9: %s parses as a request and the function refuses it with username_empty", async (_label, username) => {
    // The request contract has no minimum length and no trim, so the parse passes.
    const request = directoryUsernameClaimRequestSchema.parse(named(username));
    expect(request.username).toBe(username);

    const { result, db } = await claim(request);

    directoryUsernameClaimRefusalSchema.parse(result);
    expect(result).toEqual({ reason: "username_empty", canonical: null });
    expect(insertedRows(db).some((value) => value.canonical !== undefined)).toBe(false);
    expect(updatedRows(db)).toHaveLength(0);
  });

  it("USR-9: canonical is null for username_empty and for no other refusal", async () => {
    const taken = await claim(attemptInput("fx-attempt-001"), {
      claims: claimRows("fx-claim-a1-reading-1"),
    });
    const reserved = await claim(named("staff-alpha"));

    expect(taken.result.canonical).not.toBeNull();
    expect(reserved.result.canonical).not.toBeNull();
  });

  it("USR-9: the empty name comes before the reserved prefix, the prefix before the address, the address before the taken name", async () => {
    const takenAddress = "cedar@example.invalid";
    const holder = fx("people", LABELS.teacherAAdminB);

    const empty = await claim(named("  "), { people: [holder] });
    const prefix = await claim(named("staff-x@example.invalid", { role: "TEACHER" }), { people: [holder] });
    const address = await claim(named("not an address", { role: "TEACHER" }), {
      claims: claimRows("fx-claim-a3-reading-1"),
    });
    const taken = await claim(named(takenAddress, { role: "TEACHER" }), {
      claims: claimRows("fx-claim-a3-reading-1"),
    });

    expect(empty.result.reason).toBe("username_empty");
    expect(prefix.result.reason).toBe("reserved_prefix");
    expect(address.result.reason).toBe("address_invalid");
    expect(taken.result.reason).toBe("username_taken");
  });

  it("USR-9: username_taken comes before email_in_use", async () => {
    const holder = fx("people", LABELS.studentA1);
    const { result } = await claim(
      {
        ...named("bluetiger47", { kind: "local", person_id: null, local_id: "1200", email: holder.email ?? "a@b.invalid" }),
      },
      { people: [{ ...holder, email: holder.email ?? "a@b.invalid" }] },
    );
    expect(result.reason).toBe("username_taken");
  });

  it("USR-9: a Storytime claim returns the canonical form and stores nothing (USR-6)", async () => {
    const { result, db } = await claim(named("  Fixture Fox ", { program: "storytime" }));
    expect(result).toMatchObject({ canonical: expect.any(String) });
    expect(db.insert).not.toHaveBeenCalled();
  });
});

describe("same owner and concurrency (USR-10, LCK-1)", () => {
  const P1 = fx("people", LABELS.studentA1);
  const CANONICAL = "bluetiger47";
  /** A `local` claim of Reading with local id 1001, which the map pairs with person A1. */
  const LOCAL_CLAIM = {
    canonical: CANONICAL,
    program: "reading",
    school_id: P1.school_id,
    person_id: null,
    local_id: "1001",
    kind: "local",
    claimed_at: "2026-05-04T09:00:00+07:00",
  };
  const MAP_ROW = { kind: "person", program: "reading", local_id: "1001", directory_id: P1.id };
  const MOVE = {
    username: CANONICAL,
    kind: "person",
    role: "STUDENT",
    program: "reading",
    school_id: P1.school_id,
    person_id: P1.id,
    local_id: null,
    email: null,
  };

  it("USR-10: a person claim converts the local claim of the same owner in place", async () => {
    const { result, db } = await claim(MOVE, {
      people: [],
      claims: [LOCAL_CLAIM],
      mapRows: [MAP_ROW],
    });

    directoryUsernameClaimResultSchema.parse(result);
    expect(result).toEqual({ canonical: CANONICAL });
    expect(updatedRows(db)).toEqual([
      expect.objectContaining({ person_id: P1.id, kind: "person", local_id: null }),
    ]);
    expect(insertedRows(db).filter((value) => value.canonical)).toHaveLength(0);
  });

  it("USR-10: a repeat of the call changes nothing and returns the same canonical form", async () => {
    const converted = { ...LOCAL_CLAIM, person_id: P1.id, kind: "person", local_id: null };
    const { result, db } = await claim(MOVE, {
      people: [],
      claims: [converted],
      mapRows: [MAP_ROW],
    });

    expect(result).toEqual({ canonical: CANONICAL });
    expect(updatedRows(db)).toHaveLength(0);
    expect(insertedRows(db)).toHaveLength(0);
  });

  it("USR-10: a local claim of the same program with another owner refuses with username_taken", async () => {
    const other = { ...MAP_ROW, directory_id: "dir_person_a_0006" };
    const { result, db } = await claim(MOVE, { claims: [LOCAL_CLAIM], mapRows: [other] });

    directoryUsernameClaimRefusalSchema.parse(result);
    expect(result.reason).toBe("username_taken");
    expect(updatedRows(db)).toHaveLength(0);
  });

  it("USR-10: a claim of another program refuses with username_taken", async () => {
    const elsewhere = { ...LOCAL_CLAIM, program: "math", local_id: "2001" };
    const { result } = await claim(MOVE, { claims: [elsewhere], mapRows: [] });

    directoryUsernameClaimRefusalSchema.parse(result);
    expect(result.reason).toBe("username_taken");
  });

  it("LCK-1: a claim takes the claim lock of the canonical form before its first read", async () => {
    const { db } = await claim({ ...NEW_INPUT, username: "FixtureNew53" });

    expect(db.transaction).toHaveBeenCalledTimes(1);
    expect(db.execute).toHaveBeenCalledTimes(1);
    expect(sqlText(db.execute.mock.calls[0][0])).toMatch(/advisory/i);
    // Q19: read 0 is the writer gate, which runs before the transaction and before the lock.
    // Read 1 is the first read of the transaction. The lock comes before it.
    const reads = db.select.mock.invocationCallOrder;
    expect(reads).toHaveLength(4);
    expect(reads[0]).toBeLessThan(db.execute.mock.invocationCallOrder[0]);
    expect(db.execute.mock.invocationCallOrder[0]).toBeLessThan(reads[1]);
  });

  it("LCK-1: two concurrent claims of one name in two programs give one success", async () => {
    // The mock cannot race. The lock makes the two transactions run one after the
    // other, so the test asserts the lock call order and gives the second claim
    // the claim row that the first one wrote.
    const first = { ...NEW_INPUT, username: "fixturenew54", program: "reading", person_id: "dir_person_new_0001" };
    const second = { ...NEW_INPUT, username: "FixtureNew54", program: "math", person_id: "dir_person_new_0002" };
    const written = {
      canonical: "fixturenew54",
      program: "reading",
      school_id: NEW_INPUT.school_id,
      person_id: "dir_person_new_0001",
      local_id: null,
      kind: "person",
    };
    // Q19: each claim reads the writer gate when it starts, before its transaction.
    // The two claims start together, so the two gate reads come first (one entry for
    // each claim). Then the three reads of the first transaction (people, claims, map
    // rows) and the three reads of the second one follow. That is 2 + 3 + 3 = 8 reads.
    const db = createMockDb({
      selectSequence: [
        adminGateRead(), adminGateRead(),
        [], [], [],
        [], [written], [],
      ],
      insertReturning: [{ canonical: "fixturenew54" }],
    });
    db.execute = vi.fn().mockResolvedValue([]);
    let chain = Promise.resolve();
    db.transaction.mockImplementation((body) => {
      const run = chain.then(() => body(db));
      chain = run.then(() => undefined, () => undefined);
      return run;
    });

    const results = await Promise.all(
      [first, second].map((input) =>
        claimUsername({ db, actor: actorOf(LABELS.schoolA), input }),
      ),
    );

    expect(results.filter((result) => result.canonical && !result.reason)).toHaveLength(1);
    expect(results.filter((result) => result.reason === "username_taken")).toHaveLength(1);
    // Reads 0 and 1 are the gates of the two claims. Reads 2 to 4 belong to the first
    // transaction and reads 5 to 7 to the second one.
    const locks = db.execute.mock.invocationCallOrder;
    const reads = db.select.mock.invocationCallOrder;
    expect(locks).toHaveLength(2);
    expect(reads).toHaveLength(8);
    // Each claim reads its gate before its own lock.
    expect(reads[0]).toBeLessThan(locks[0]);
    expect(reads[1]).toBeLessThan(locks[1]);
    // Each claim takes its lock before its own first read of the transaction.
    expect(locks[0]).toBeLessThan(reads[2]);
    expect(locks[1]).toBeLessThan(reads[5]);
    // The second lock comes after the first claim has read and written.
    expect(reads[4]).toBeLessThan(locks[1]);
  });
});
