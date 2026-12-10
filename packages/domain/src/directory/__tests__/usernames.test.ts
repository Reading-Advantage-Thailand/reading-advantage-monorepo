/* eslint-disable @typescript-eslint/ban-ts-comment */
// @ts-nocheck DRAFT: the module under test does not exist until track 2 (red-tests.md).
import { describe, expect, it } from "vitest";
import { RESERVED_USERNAME_PREFIXES, claimUsername } from "../index.js";
import { actorOf, insertedRows, updatedRows } from "./fixtures/directory-db.js";
import { LABELS, fx, rows, scenario } from "./fixtures/load-fixture.js";
import { createMockDb } from "../../__tests__/mock-db.js";

/** The claims of the fixture, without their labels. */
function claimRows(...labels) {
  return labels.map((label) => {
    const { label: _label, ...rest } = fx("username_claims", label);
    return rest;
  });
}

/**
 * Runs `claimUsername` over scripted reads.
 * The two reads run in the order of the spec: the `people` rows with the
 * canonical form, then the `username_claims` rows of every program (USR-1).
 */
async function claim(input, { people = [], claims = [] } = {}) {
  const db = createMockDb({
    selectSequence: [people, claims],
    insertReturning: [{ canonical: "ignored" }],
  });
  const result = await claimUsername({ db, actor: actorOf(LABELS.schoolA), input });
  return { result, db };
}

/** Builds the input of a claim from one fixture attempt. */
function attemptInput(label) {
  const attempt = fx("username_attempts", label);
  return {
    username: attempt.requested_username,
    kind: "person",
    program: attempt.program,
    school_id: attempt.school_id,
  };
}

const NEW_INPUT = {
  kind: "person",
  program: "reading",
  school_id: fx("schools", LABELS.schoolB).id,
};

describe("canonical form and a free name (USR-1)", () => {
  it("USR-1: a name that no program holds is free and the claim is stored (sc_17)", async () => {
    const { result, db } = await claim(attemptInput("fx-attempt-004"));

    expect(scenario("sc_17_username_free").result).toBe("allowed");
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

  it("USR-1: a name that another program holds is refused (sc_15)", async () => {
    const { result, db } = await claim(attemptInput("fx-attempt-001"), {
      claims: claimRows("fx-claim-a1-reading-1", "fx-claim-a1-math-1"),
    });

    expect(result).not.toHaveProperty("canonical");
    expect(result).toMatchObject({ reason: scenario("sc_15_username_collision_other_program").reason });
    expect(insertedRows(db).some((value) => value.canonical)).toBe(false);
  });

  it("USR-1: a name that differs only in letter case is refused (sc_16)", async () => {
    const { result } = await claim(attemptInput("fx-attempt-002"), {
      claims: claimRows("fx-claim-a1-reading-1"),
    });
    expect(result).not.toHaveProperty("canonical");
    expect(result).toMatchObject({ reason: scenario("sc_16_username_case_collision").reason });
  });

  it("USR-1: a name that a people row holds is refused, with no claim row", async () => {
    const person = fx("people", LABELS.studentA1);
    const { result, db } = await claim(attemptInput("fx-attempt-001"), { people: [person] });
    expect(result).not.toHaveProperty("canonical");
    expect(insertedRows(db).some((value) => value.canonical)).toBe(false);
  });
});

describe("no merge by name or e-mail (USR-2)", () => {
  it("USR-2: a collision is refused, merges nothing and writes an audit row", async () => {
    const { result, db } = await claim(attemptInput("fx-attempt-003"), {
      claims: claimRows("fx-claim-a2-reading-1"),
    });

    const audited = fx("audit_events", "fx-audit-username-refused-1");
    expect(result).not.toHaveProperty("canonical");
    expect(updatedRows(db)).toHaveLength(0);
    expect(db.delete).not.toHaveBeenCalled();
    expect(insertedRows(db)).toEqual([
      expect.objectContaining({
        action: audited.action,
        actor_person_id: actorOf(LABELS.schoolA).person_id,
      }),
    ]);
  });

  it("USR-2: the audit row of a refusal holds ids and the canonical form, never a password or token", async () => {
    const { db } = await claim(attemptInput("fx-attempt-001"), {
      claims: claimRows("fx-claim-a1-reading-1"),
    });
    const payload = JSON.stringify(insertedRows(db));
    expect(payload).not.toMatch(/password|token|hash/i);
  });

  // The spec signature of claimUsername has no name and no e-mail. The fixture scenario
  // sc_30 (F-7) refuses a new account by the name and e-mail of a person. Track 2 needs
  // the spec to say where that check lives. Reported in red-tests.md.
  it.todo("USR-2: a new account with the name and e-mail of a person is refused and audited (sc_30, F-7)");
});

describe("student username shape (USR-3)", () => {
  it("USR-3: every student username of the fixture is letters and two digits from 10 to 99 without 69 and 88", () => {
    const students = rows("people").filter((person) => !String(person.username).includes("@"));
    expect(students.length).toBeGreaterThan(0);
    for (const person of students) {
      const match = /^[a-z]+(\d{2})$/.exec(String(person.username));
      expect(match, String(person.username)).not.toBeNull();
      const digits = Number(match[1]);
      expect(digits).toBeGreaterThanOrEqual(10);
      expect([69, 88]).not.toContain(digits);
    }
  });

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
      expect(result).not.toHaveProperty("canonical");
      expect(insertedRows(db).some((value) => value.canonical)).toBe(false);
    },
  );

  it("USR-6: a Storytime username is outside the check", async () => {
    const { db } = await claim(
      { ...NEW_INPUT, program: "storytime", username: "fixturefox42" },
      { claims: claimRows("fx-claim-a1-reading-1") },
    );
    expect(db.select).not.toHaveBeenCalled();
    expect(db.insert).not.toHaveBeenCalled();
  });
});

describe("teacher and admin username (USR-7)", () => {
  /** A teacher claim: the username is an e-mail address. */
  const teacher = (username) => ({ ...NEW_INPUT, username });

  it("USR-7: an e-mail address is trimmed and lower case", async () => {
    const { result } = await claim(teacher("  Teacher2@Example.Invalid "));
    expect(result).toEqual({ canonical: "teacher2@example.invalid" });
  });

  it("USR-7: an address with a non-ASCII character is refused", async () => {
    const { result } = await claim(teacher("téacher@example.invalid"));
    expect(result).not.toHaveProperty("canonical");
  });

  it("USR-7: an address with two @ signs is refused", async () => {
    const { result } = await claim(teacher("a@b@example.invalid"));
    expect(result).not.toHaveProperty("canonical");
  });

  it("USR-7: an address of 254 characters is accepted and 255 is refused", async () => {
    const accepted = await claim(teacher(`${"x".repeat(249)}@e.io`));
    const refused = await claim(teacher(`${"x".repeat(250)}@e.io`));
    expect(accepted.result).toHaveProperty("canonical");
    expect(refused.result).not.toHaveProperty("canonical");
  });
});

describe("authority in the transition (USR-8)", () => {
  it("USR-8: the mirror copy of a local name is stored as a claim of kind local with its local id", async () => {
    const { result, db } = await claim({
      ...NEW_INPUT,
      username: "fixturenew51",
      kind: "local",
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
    expect(result).not.toHaveProperty("canonical");
  });
});
