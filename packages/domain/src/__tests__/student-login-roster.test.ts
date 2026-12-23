import { describe, it, expect, vi } from "vitest";
import type { DB } from "@reading-advantage/db";
import { createMockDb } from "./mock-db.js";
import { classLoginRosterOutput } from "../student-login/contracts.js";
import { getClassLoginRoster } from "../student-login/roster.js";

const CLASS_ID = "11111111-1111-4111-8111-111111111111";
const SCHOOL = "22222222-2222-4222-8222-222222222222";
const SESSION_ID = "33333333-3333-4333-8333-333333333333";
const teacher = { id: "t1", username: "t", name: "T", role: "TEACHER" as const, schoolId: SCHOOL, xp: 0, level: 1, cefrLevel: "A1" };
const student = { ...teacher, id: "s1", role: "STUDENT" as const };
const classRow = { id: CLASS_ID, schoolId: SCHOOL, name: "P3A", teacherId: "t1", archived: false, picturePasswordEnabled: true };
const NOW = new Date("2026-10-05T03:00:00Z");
const minutesAgo = (m: number) => new Date(NOW.getTime() - m * 60_000);
const asDb = (db: ReturnType<typeof createMockDb>) => db as unknown as DB;
/** Phase 4 wiring of the earlier rows: the sessions that those rows gave to the fourth read. */
const toLive = (s: { userId: string; createdAt: Date; lastSeenAt: Date | null; idleTimeoutSeconds: number | null }) => ({
  personId: s.userId,
  sessionId: `s-${s.userId}-${s.createdAt.getTime()}`,
  createdAt: s.createdAt.toISOString(),
  lastSeenAt: s.lastSeenAt ? s.lastSeenAt.toISOString() : null,
  expiresAt: new Date(NOW.getTime() + 3600_000).toISOString(),
  idleTimeoutSeconds: s.idleTimeoutSeconds,
});
const run = (
  db: ReturnType<typeof createMockDb>,
  user = teacher,
  sessions: ReturnType<typeof toLive>[] = [],
) =>
  getClassLoginRoster({
    db: asDb(db),
    user,
    input: { classroomId: CLASS_ID },
    now: NOW,
    adapter: { session: { liveForPeople: async () => ({ sessions }) } },
  });

const rows = [
  { userId: "u2", name: "Bo Jones", username: "p3a2", pictureHash: null, cardTokenHash: "c".repeat(64) },
  { userId: "u1", name: "Ann Smith", username: "p3a1", pictureHash: "$argon2id$x", cardTokenHash: null },
  { userId: "u3", name: null, username: "p3a3", pictureHash: null, cardTokenHash: null },
];

describe("getClassLoginRoster", () => {
  it("returns the class status and each student's sign-in state without any hash", async () => {
    const expiresAt = new Date(NOW.getTime() + 3600_000);
    const sessions = [
      // Ann: active idle-tracked session, seen 2 minutes ago.
      { userId: "u1", createdAt: minutesAgo(20), lastSeenAt: minutesAgo(2), idleTimeoutSeconds: 1800 },
      // Bo: the session is still before its end time but idle for 45 minutes, so Bo is signed out.
      { userId: "u2", createdAt: minutesAgo(50), lastSeenAt: minutesAgo(45), idleTimeoutSeconds: 1800 },
    ];
    const db = createMockDb({ selectSequence: [[classRow], [{ id: SESSION_ID, expiresAt }], rows, sessions] });
    const out = await run(db, teacher, sessions.map(toLive));

    expect(out.classroomName).toBe("P3A");
    expect(out.picturePasswordEnabled).toBe(true);
    expect(out.openSession).toEqual({ id: SESSION_ID, expiresAt });
    expect(out.students.map((s) => s.name)).toEqual(["Ann Smith", "Bo Jones", "p3a3"]);
    expect(out.students[0]).toEqual({
      userId: "u1", name: "Ann Smith", username: "p3a1", hasPicturePassword: true, hasCardToken: false,
      signedIn: true, lastSeenAt: minutesAgo(2),
    });
    expect(out.students[1]).toMatchObject({ hasPicturePassword: false, hasCardToken: true, signedIn: false, lastSeenAt: minutesAgo(45) });
    expect(out.students[2]).toMatchObject({ signedIn: false, lastSeenAt: null });
    expect(JSON.stringify(out)).not.toMatch(/argon2|cccc/);
    expect(() => classLoginRosterOutput.parse(out)).not.toThrow();
  });

  it("takes the latest time over all sessions and counts a session without an idle limit as signed in", async () => {
    const sessions = [
      { userId: "u1", createdAt: minutesAgo(300), lastSeenAt: null, idleTimeoutSeconds: null },
      { userId: "u1", createdAt: minutesAgo(90), lastSeenAt: minutesAgo(60), idleTimeoutSeconds: 1800 },
    ];
    const db = createMockDb({ selectSequence: [[classRow], [], [rows[1]], sessions] });
    const out = await run(db, teacher, sessions.map(toLive));
    expect(out.openSession).toBeNull();
    expect(out.students[0]).toMatchObject({ signedIn: true, lastSeenAt: minutesAgo(60) });
  });

  it("skips the session read for an empty class", async () => {
    const db = createMockDb({ selectSequence: [[classRow], [], []] });
    const out = await run(db);
    expect(out.students).toEqual([]);
    expect(db.select).toHaveBeenCalledTimes(3);
  });

  it("rejects a student", async () => {
    const db = createMockDb({ selectSequence: [[classRow]] });
    await expect(run(db, student)).rejects.toMatchObject({ code: "forbidden" });
  });

  it("rejects a teacher who is not on the class", async () => {
    const db = createMockDb({ selectSequence: [[{ ...classRow, teacherId: "other" }], []] });
    await expect(run(db)).rejects.toMatchObject({ code: "forbidden" });
  });
});

// --- Phase 4, spec 6.1 roster.ts:79: the live sessions come from adapter.session.liveForPeople (D25). ---

/** Fake of the narrow adapter member that roster.ts uses. */
function fakeAdapter(sessions: { personId: string; sessionId: string; createdAt: string; lastSeenAt: string | null; expiresAt: string; idleTimeoutSeconds: number | null }[]) {
  return { session: { liveForPeople: vi.fn(async () => ({ sessions })) } };
}

describe("6.1 roster.ts:79 getClassLoginRoster reads the live sessions through adapter.session.liveForPeople", () => {
  it("asks the adapter for the people of the class and derives signedIn and lastSeenAt from the answer", async () => {
    const expiresAt = new Date(NOW.getTime() + 3600_000);
    const adapter = fakeAdapter([
      { personId: "u1", sessionId: "s1", createdAt: minutesAgo(20).toISOString(), lastSeenAt: minutesAgo(2).toISOString(), expiresAt: expiresAt.toISOString(), idleTimeoutSeconds: 1800 },
      { personId: "u2", sessionId: "s2", createdAt: minutesAgo(50).toISOString(), lastSeenAt: minutesAgo(45).toISOString(), expiresAt: expiresAt.toISOString(), idleTimeoutSeconds: 1800 },
    ]);
    // The session read is no longer a database read of this function: the sequence holds three reads.
    const db = createMockDb({ selectSequence: [[classRow], [{ id: SESSION_ID, expiresAt }], rows] });
    const params = { db: asDb(db), user: teacher, input: { classroomId: CLASS_ID }, now: NOW, adapter };
    const out = await getClassLoginRoster(params);

    expect(adapter.session.liveForPeople).toHaveBeenCalledTimes(1);
    expect(adapter.session.liveForPeople).toHaveBeenCalledWith({
      personIds: ["u2", "u1", "u3"],
      now: NOW.toISOString(),
      executor: db,
    });
    expect(db.select).toHaveBeenCalledTimes(3);
    expect(out.students[0]).toEqual({
      userId: "u1", name: "Ann Smith", username: "p3a1", hasPicturePassword: true, hasCardToken: false,
      signedIn: true, lastSeenAt: minutesAgo(2),
    });
    expect(out.students[1]).toMatchObject({ hasPicturePassword: false, hasCardToken: true, signedIn: false, lastSeenAt: minutesAgo(45) });
    expect(out.students[2]).toMatchObject({ signedIn: false, lastSeenAt: null });
    expect(() => classLoginRosterOutput.parse(out)).not.toThrow();
  });

  it("does not call the adapter for an empty class", async () => {
    const adapter = fakeAdapter([]);
    const db = createMockDb({ selectSequence: [[classRow], [], []] });
    const params = { db: asDb(db), user: teacher, input: { classroomId: CLASS_ID }, now: NOW, adapter };
    const out = await getClassLoginRoster(params);
    expect(out.students).toEqual([]);
    expect(adapter.session.liveForPeople).not.toHaveBeenCalled();
  });
});
