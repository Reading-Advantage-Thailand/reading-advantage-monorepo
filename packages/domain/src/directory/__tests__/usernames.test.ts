/* eslint-disable @typescript-eslint/ban-ts-comment */
// @ts-nocheck DRAFT: the module under test does not exist until track 2 (red-tests.md).
import { describe, expect, it } from "vitest";
import {
  directoryUsernameClaimRefusalSchema,
  directoryUsernameClaimResultSchema,
} from "@reading-advantage/types/directory";
import { RESERVED_USERNAME_PREFIXES, claimUsername } from "../index.js";
import { actorOf, insertedRows, updatedRows } from "./fixtures/directory-db.js";
import { LABELS, fx, scenario } from "./fixtures/load-fixture.js";
import { createMockDb } from "../../__tests__/mock-db.js";

/**
 * The username claim of the directory (USR-1 to USR-9).
 *
 * The request is `DirectoryUsernameClaimRequest` (USR-9). It names the raw
 * name, the kind of the claim, the role, the program, the school, the person
 * or the local row, and the e-mail address of the account. The refusal
 * reasons come from a closed list (USR-9).
 *
 * The mocked database answers the reads in the order that red-tests.md lists:
 * the `people` rows with the canonical form or the equal e-mail, then the
 * `username_claims` rows of every program (USR-1). Track 2 aligns the scripts
 * with the real queries.
 */

/** The person id that the drafts use for a claim of a person that has no name yet. */
const PENDING_PERSON = "dir_person_pending_0001";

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

  it("USR-1: a name that another program holds is refused (sc_15)", async () => {
    const { result, db } = await claim(attemptInput("fx-attempt-001"), {
      claims: claimRows("fx-claim-a1-reading-1", "fx-claim-a1-math-1"),
    });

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

  it("USR-1: a name that a people row holds is refused, with no claim row", async () => {
    const person = fx("people", LABELS.studentA1);
    const { result, db } = await claim(attemptInput("fx-attempt-001"), { people: [person] });
    directoryUsernameClaimRefusalSchema.parse(result);
    expect(result.reason).toBe("username_taken");
    expect(insertedRows(db).some((value) => value.canonical)).toBe(false);
  });
});

describe("no merge by name or e-mail (USR-2)", () => {
  it("USR-2: a collision is refused, merges nothing and writes an audit row", async () => {
    const { result, db } = await claim(attemptInput("fx-attempt-003"), {
      claims: claimRows("fx-claim-a2-reading-1"),
    });

    const audited = fx("audit_events", "fx-audit-username-refused-1");
    directoryUsernameClaimRefusalSchema.parse(result);
    expect(result.reason).toBe("username_taken");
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

  it("USR-2/USR-9: an equal e-mail is refused with email_in_use, audited, and merges nothing (sc_30)", async () => {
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
    expect(updatedRows(db)).toHaveLength(0);
    expect(db.delete).not.toHaveBeenCalled();
    expect(insertedRows(db).some((value) => value.canonical)).toBe(false);
    const audits = insertedRows(db).filter((value) => String(value.action ?? "").includes("username"));
    expect(audits).toHaveLength(1);
    expect(audits[0]).toMatchObject({
      target_id: holder.id,
      school_id: attempt.school_id,
    });
    expect(JSON.stringify(audits)).not.toMatch(/password|token|hash/i);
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
    expect(db.select).not.toHaveBeenCalled();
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
