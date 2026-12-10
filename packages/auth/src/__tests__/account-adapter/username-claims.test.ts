import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";
import { createAccountAdapter } from "../../account-adapter/index.js";

type FixtureRow = Record<string, unknown> & { id: string };

interface Fixture {
  username_claims: FixtureRow[];
  username_attempts: FixtureRow[];
}

const fixturePath = fileURLToPath(
  new URL(
    "../../../../../measure/tracks/directory_contract_20261207/fixtures/two-school-set.json",
    import.meta.url,
  ),
);
const fixture = JSON.parse(readFileSync(fixturePath, "utf8")) as Fixture;

/** Returns one username attempt of the fixture by id. */
function attempt(id: string) {
  return fixture.username_attempts.find((row) => row.id === id)!;
}

/** Builds the mocked directory port with vi.fn functions. */
function makeDb() {
  return {
    loadAccessContext: vi.fn(),
    loadSessionContext: vi.fn(),
    listUsernameClaims: vi.fn(),
    createUsernameClaim: vi.fn(),
  };
}

/**
 * Builds the adapter over an exact-match username claim lookup.
 * The fixture stores lower-case names, so a missing lower-case step shows up.
 */
function makeAdapter(db: ReturnType<typeof makeDb>) {
  db.listUsernameClaims.mockImplementation(async (query: { username: string }) =>
    fixture.username_claims.filter(
      (row) => String(row.username) === String(query.username),
    ),
  );
  db.createUsernameClaim.mockResolvedValue({ id: "clm_new" });
  const audit = { record: vi.fn().mockResolvedValue(undefined) };
  const rateLimit = { consume: vi.fn().mockResolvedValue({ allowed: true, remaining: 10 }) };
  const adapter = createAccountAdapter({
    store: "directory",
    production: true,
    db,
    audit,
    rateLimit,
    now: () => new Date("2026-12-10T03:00:00+07:00"),
  });
  return { adapter, audit };
}

/** Builds the claim input of one fixture attempt. */
function claimInput(id: string) {
  const row = attempt(id);
  return {
    username: String(row.requested_username),
    program: String(row.program),
    schoolId: String(row.school_id),
    personId: "dir_person_new_0001",
  };
}

/**
 * USR-3 (two words and two digits) is not tested here.
 * The fixture names read fixture.<word>.<word>, so USR-3 and the fixture differ.
 */
describe("username claims (USR-1, USR-2, USR-4)", () => {
  it("USR-1: a free username in every program is accepted (sc_17)", async () => {
    const db = makeDb();
    const { adapter } = makeAdapter(db);

    const result = await adapter.claimUsername(claimInput("att_004"));

    expect(result).toMatchObject({ allowed: true });
    expect(db.createUsernameClaim).toHaveBeenCalledTimes(1);
  });

  it("USR-1: a username that another program uses is refused (sc_15)", async () => {
    const db = makeDb();
    const { adapter } = makeAdapter(db);

    const result = await adapter.claimUsername(claimInput("att_001"));

    expect(result).toMatchObject({ allowed: false });
    expect(db.createUsernameClaim).not.toHaveBeenCalled();
  });

  it("USR-1: the username check is not case-sensitive (sc_16)", async () => {
    const db = makeDb();
    const { adapter } = makeAdapter(db);

    const result = await adapter.claimUsername(claimInput("att_002"));

    expect(result).toMatchObject({ allowed: false });
    expect(db.listUsernameClaims).toHaveBeenCalledWith({ username: "fixture.alpha.one" });
  });

  it("USR-1: a new claim is stored in lower case", async () => {
    const db = makeDb();
    const { adapter } = makeAdapter(db);

    await adapter.claimUsername({
      username: "Fixture.New.Twelve",
      program: "reading",
      schoolId: "sch_fixture_b",
      personId: "dir_person_new_0001",
    });

    expect(db.createUsernameClaim).toHaveBeenCalledWith(
      expect.objectContaining({ username: "fixture.new.twelve" }),
    );
  });

  it("USR-2: a collision is refused, never merged, and writes an audit row", async () => {
    const db = makeDb();
    const { adapter, audit } = makeAdapter(db);

    const result = await adapter.claimUsername(claimInput("att_003"));

    expect(result).toMatchObject({ allowed: false });
    expect(db.createUsernameClaim).not.toHaveBeenCalled();
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({ action: expect.stringContaining("username") }),
    );
  });

  it("USR-4: a learner username that starts with staff- is refused", async () => {
    const db = makeDb();
    const { adapter, audit } = makeAdapter(db);

    const result = await adapter.claimUsername({
      username: "Staff-Alpha",
      program: "reading",
      schoolId: "sch_fixture_b",
      personId: "dir_person_new_0001",
    });

    expect(result).toMatchObject({ allowed: false });
    expect(db.createUsernameClaim).not.toHaveBeenCalled();
    expect(audit.record).toHaveBeenCalledTimes(1);
  });
});
