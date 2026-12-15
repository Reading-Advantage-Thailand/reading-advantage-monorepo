// @vitest-environment node
/**
 * Contract for Green (Task 3.10, quest route): the quest route accepts a pack template id only when the
 * flag names the pack of that template (D-18, F39 a).
 * - server/controllers/questController.ts: `assignQuest(user, input)` reads the flag with
 *   `subjectSkinPackFromEnv(process.env)` at call time. When `input.templateId` is the id of a template in
 *   `PACK_QUEST_TEMPLATES[pack]` and the flag does not equal that `pack`, it throws
 *   `new QuestError("TEMPLATE_NOT_FOUND", 404, ...)` (the error of an unknown template) and never calls
 *   `assignClassQuest`. Every other input, shared template ids and a missing or unknown id included, goes to
 *   `assignClassQuest` as before, with the same arguments.
 * - The real domain module is used (`dist/`): build the domain package before this test runs.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ assignClassQuest: vi.fn() }));

vi.mock("@reading-advantage/db", async (importOriginal) => ({ ...(await importOriginal<Record<string, unknown>>()), db: {} }));
vi.mock("@/lib/apk/challenge-dependencies", () => ({ apkChallengeDependencies: { resolveGameCapability: vi.fn() } }));
vi.mock("@reading-advantage/domain/primary-quest", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  assignClassQuest: (...args: unknown[]) => mocks.assignClassQuest(...args),
}));

import { QuestError } from "@reading-advantage/domain/primary-quest";
import { assignQuest } from "../questController";

const user = { id: "t1", username: "t1", name: "Kru", role: "TEACHER", schoolId: "school-1", xp: 0, level: 1, cefrLevel: "A1" } as never;
const ORIGINAL_FLAG = process.env.SUBJECT_SKIN_PACK;
const input = (templateId: string) => ({ templateId, classId: "c1", battleAt: "2026-12-25T14:30:00+07:00" }) as never;

/**
 * Sets the flag, or removes it.
 * @param flag The flag value; undefined removes the variable.
 */
function setFlag(flag: string | undefined): void {
  if (flag === undefined) delete process.env.SUBJECT_SKIN_PACK;
  else process.env.SUBJECT_SKIN_PACK = flag;
}

beforeEach(() => {
  mocks.assignClassQuest.mockReset();
  mocks.assignClassQuest.mockResolvedValue({ id: "q1", status: "open" });
});
afterEach(() => setFlag(ORIGINAL_FLAG));

describe("assignQuest and the preview flag (AC-15)", () => {
  it.each([undefined, "off", "", "bogus", "math", "Zhongwen", "zhongwen "])("rejects ink-blot-raid with the flag %j", async (flag) => {
    setFlag(flag);
    const attempt = assignQuest(user, input("ink-blot-raid"));
    await expect(attempt).rejects.toBeInstanceOf(QuestError);
    await expect(attempt).rejects.toMatchObject({ code: "TEMPLATE_NOT_FOUND", status: 404 });
    expect(mocks.assignClassQuest).not.toHaveBeenCalled();
  });

  it("accepts ink-blot-raid with the flag zhongwen and passes the input through", async () => {
    setFlag("zhongwen");
    const body = input("ink-blot-raid");
    await expect(assignQuest(user, body)).resolves.toEqual({ id: "q1", status: "open" });
    expect(mocks.assignClassQuest).toHaveBeenCalledTimes(1);
    expect(mocks.assignClassQuest.mock.calls[0][1]).toBe(body);
  });

  it.each([undefined, "off", "math", "zhongwen"])("control: a shared template id still goes through with the flag %j", async (flag) => {
    setFlag(flag);
    await expect(assignQuest(user, input("goblin-raid"))).resolves.toEqual({ id: "q1", status: "open" });
    expect(mocks.assignClassQuest).toHaveBeenCalledTimes(1);
  });

  it("leaves a missing or unknown template id to the use-case, which refuses it", async () => {
    setFlag(undefined);
    await assignQuest(user, {} as never);
    await assignQuest(user, input("nope"));
    expect(mocks.assignClassQuest).toHaveBeenCalledTimes(2);
  });

  it("reads the flag at call time: the same module answers both ways in one run", async () => {
    setFlag("zhongwen");
    await expect(assignQuest(user, input("ink-blot-raid"))).resolves.toBeDefined();
    setFlag("off");
    await expect(assignQuest(user, input("ink-blot-raid"))).rejects.toMatchObject({ code: "TEMPLATE_NOT_FOUND" });
    expect(mocks.assignClassQuest).toHaveBeenCalledTimes(1);
  });
});
