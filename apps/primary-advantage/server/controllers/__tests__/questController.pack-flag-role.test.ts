// @vitest-environment node
/**
 * Review round r3, finding B-F3: the role boundary behind the flag gate. With the flag `zhongwen` the
 * flag gate lets `ink-blot-raid` through, and the real `assignClassQuest` must still refuse a user who
 * is not a teacher. The real domain module is used (`dist/`); only the database is a stub.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  const rows = vi.fn();
  const chain: Record<string, unknown> = {};
  for (const method of ["from", "where", "innerJoin", "leftJoin", "orderBy"]) chain[method] = () => chain;
  chain.limit = () => rows();
  const db = { select: vi.fn(() => chain), insert: vi.fn(), update: vi.fn(), delete: vi.fn() };
  return { rows, db };
});

vi.mock("@reading-advantage/db", async (importOriginal) => ({ ...(await importOriginal<Record<string, unknown>>()), db: mocks.db }));
vi.mock("@/lib/apk/challenge-dependencies", () => ({ apkChallengeDependencies: { resolveGameCapability: vi.fn() } }));

import { AuthError } from "@reading-advantage/auth";
import { assignQuest } from "../questController";

const SCHOOL = "22222222-2222-4222-8222-222222222222";
const CLASS_ID = "33333333-3333-4333-8333-333333333333";
const ORIGINAL_FLAG = process.env.SUBJECT_SKIN_PACK;
const body = { templateId: "ink-blot-raid", classId: CLASS_ID, battleAt: "2099-12-25T14:30:00+07:00" } as never;
const userOf = (role: string) => ({ id: "u1", username: "u1", name: "U", role, schoolId: SCHOOL, xp: 0, level: 1, cefrLevel: "A1" }) as never;

beforeEach(() => {
  process.env.SUBJECT_SKIN_PACK = "zhongwen";
  mocks.rows.mockReset();
  // The class sits in the school of the user and belongs to teacher t1, so only the role can refuse.
  mocks.rows.mockResolvedValue([{ id: CLASS_ID, schoolId: SCHOOL, teacherId: "t1" }]);
  mocks.db.insert.mockClear();
});
afterEach(() => {
  if (ORIGINAL_FLAG === undefined) delete process.env.SUBJECT_SKIN_PACK;
  else process.env.SUBJECT_SKIN_PACK = ORIGINAL_FLAG;
});

describe("assignQuest with the flag zhongwen and a user who is not a teacher (review r3 B-F3)", () => {
  it("refuses a STUDENT with the authorization error and writes no row", async () => {
    const attempt = assignQuest(userOf("STUDENT"), body);
    await expect(attempt).rejects.toBeInstanceOf(AuthError);
    await expect(attempt).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(mocks.db.insert).not.toHaveBeenCalled();
  });

  it("control: the flag gate itself does not refuse (the refusal is not the TEMPLATE_NOT_FOUND error)", async () => {
    const attempt = assignQuest(userOf("STUDENT"), body);
    await expect(attempt).rejects.not.toMatchObject({ code: "TEMPLATE_NOT_FOUND" });
  });

  it("control: with the flag off the same student gets the template error before any role check", async () => {
    process.env.SUBJECT_SKIN_PACK = "off";
    await expect(assignQuest(userOf("STUDENT"), body)).rejects.toMatchObject({ code: "TEMPLATE_NOT_FOUND", status: 404 });
    expect(mocks.rows).not.toHaveBeenCalled();
  });
});
