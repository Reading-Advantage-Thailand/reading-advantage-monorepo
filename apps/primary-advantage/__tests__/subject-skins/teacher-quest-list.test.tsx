// @vitest-environment jsdom
/**
 * Contract for Green (Task 3.10, teacher page): the quest template list behind the flag.
 * - app/[locale]/teacher/quest/page.tsx reads the flag with `subjectSkinPackFromEnv(process.env)` inside the
 *   page function (never at module load). It gives `AssignQuestForm` the prop `templates`:
 *   the shared list `QUEST_TEMPLATES` alone with the flag `off`, unset, empty, unknown, or `math` (the math pack
 *   list is empty), and the shared list followed by `PACK_QUEST_TEMPLATES[flag]` when the flag is `zhongwen`.
 *   The page still copies each template with `goals` as a plain array.
 * - The real domain module is used (`@reading-advantage/domain/primary-quest` from `dist/`): build the domain
 *   package before this test runs.
 */
import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { createTranslator } from "next-intl";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { testMessages } from "@/components/__tests__/helpers/render-with-messages";

const mocks = vi.hoisted(() => ({ user: vi.fn(), form: vi.fn(), listOwnedChallengeClasses: vi.fn() }));
vi.mock("next/navigation", () => ({ notFound: () => { throw new Error("NEXT_NOT_FOUND"); } }));
vi.mock("next-intl/server", async () => {
  const { testMessages: messages } = await import("@/components/__tests__/helpers/render-with-messages");
  return { getTranslations: async (namespace?: string) => createTranslator({ locale: "en", messages: messages.en, namespace: namespace as never }) };
});
vi.mock("@/lib/session", () => ({ getCurrentUser: () => mocks.user() }));
vi.mock("@reading-advantage/db", async (importOriginal) => ({ ...(await importOriginal<Record<string, unknown>>()), db: {} }));
vi.mock("@reading-advantage/domain", () => ({
  challenges: { listOwnedChallengeClasses: (...args: unknown[]) => mocks.listOwnedChallengeClasses(...args) },
  createTenantDB: () => ({ db: {} }),
}));
vi.mock("@/components/quest/assign-quest-form", () => ({
  AssignQuestForm: (props: { templates: unknown[] }) => {
    mocks.form(props);
    return <div data-testid="quest-form" />;
  },
}));
vi.mock("@/i18n/navigation", () => ({ Link: ({ href, children, ...rest }: { href: string; children: ReactNode }) => <a href={href} {...rest}>{children}</a> }));

import Page from "@/app/[locale]/teacher/quest/page";
import * as questModule from "@reading-advantage/domain/primary-quest";

// A namespace read keeps a missing export an assertion failure and not a link error.
const { QUEST_TEMPLATES } = questModule;
const PACK_QUEST_TEMPLATES = (questModule as unknown as { PACK_QUEST_TEMPLATES: Record<"math" | "zhongwen", typeof QUEST_TEMPLATES> }).PACK_QUEST_TEMPLATES;

const en = testMessages.en;
const SHARED_IDS = ["goblin-raid", "bone-hall", "dragons-hall", "iron-golem"];
const ORIGINAL_FLAG = process.env.SUBJECT_SKIN_PACK;

type FormTemplate = { id: string; boss: { artKey: string }; goals: unknown[] };

/**
 * Renders the teacher quest page with the flag set and reads the template list that the form got.
 * @param flag The flag value; undefined removes the variable.
 * @returns The templates that the form received.
 */
async function renderTemplates(flag: string | undefined): Promise<FormTemplate[]> {
  if (flag === undefined) delete process.env.SUBJECT_SKIN_PACK;
  else process.env.SUBJECT_SKIN_PACK = flag;
  mocks.form.mockClear();
  render(await Page({ searchParams: Promise.resolve({}) }));
  expect(screen.getByTestId("quest-form")).toBeInTheDocument();
  expect(mocks.form).toHaveBeenCalled();
  return mocks.form.mock.calls.at(-1)![0].templates as FormTemplate[];
}

beforeEach(() => {
  mocks.listOwnedChallengeClasses.mockReset();
  mocks.listOwnedChallengeClasses.mockResolvedValue({ classes: [] });
  mocks.user.mockResolvedValue({ id: "user-1", schoolId: "school-1", role: "TEACHER" });
  expect(en.Quest.assign.title.length).toBeGreaterThan(0);
});
afterEach(() => {
  cleanup();
  if (ORIGINAL_FLAG === undefined) delete process.env.SUBJECT_SKIN_PACK;
  else process.env.SUBJECT_SKIN_PACK = ORIGINAL_FLAG;
});

describe("the teacher quest page list behind the flag (FR-5, AC-15)", () => {
  it.each([undefined, "off", "", "bogus", "Math", "zhongwen "])("gives the form the shared list alone for the flag %j", async (flag) => {
    const templates = await renderTemplates(flag);
    expect(templates.map((template) => template.id)).toEqual(SHARED_IDS);
  });

  it("gives the form the shared list alone for the flag math, because the math pack list is empty", async () => {
    const templates = await renderTemplates("math");
    expect(templates.map((template) => template.id)).toEqual(SHARED_IDS);
  });

  it("gives the form the shared list plus the Ink Blot template for the flag zhongwen, each id once", async () => {
    const templates = await renderTemplates("zhongwen");
    const ids = templates.map((template) => template.id);
    expect(ids).toEqual([...SHARED_IDS, "ink-blot-raid"]);
    expect(new Set(ids).size).toBe(ids.length);
    expect(templates.at(-1)!.boss.artKey).toBe("ink-blot");
    expect(Array.isArray(templates.at(-1)!.goals)).toBe(true);
  });

  it("control: the flag zhongwen changes the list that the flag off gives", async () => {
    const off = (await renderTemplates("off")).map((template) => template.id);
    cleanup();
    const on = (await renderTemplates("zhongwen")).map((template) => template.id);
    expect(on).not.toEqual(off);
    expect(on.length - off.length).toBe(1);
  });
});

describe("the real lists that the page reads (D-18)", () => {
  it("keeps the shared list at its four ids and gives the pack list no boss art key of the shared list", () => {
    expect(PACK_QUEST_TEMPLATES, "Red: the domain barrel must export PACK_QUEST_TEMPLATES (build dist first)").toBeDefined();
    expect(QUEST_TEMPLATES.map((template) => template.id)).toEqual(SHARED_IDS);
    const shared = new Set(QUEST_TEMPLATES.map((template) => template.boss.artKey));
    expect(shared.has("dragon-fire")).toBe(true); // control: the shared list holds the dragon boss
    const packKeys = [...PACK_QUEST_TEMPLATES.math, ...PACK_QUEST_TEMPLATES.zhongwen].map((template) => template.boss.artKey);
    expect(packKeys).toEqual(["ink-blot"]);
    expect(packKeys.filter((key) => shared.has(key))).toEqual([]);
  });

  it("holds every template id once across the shared list and the pack lists", () => {
    expect(PACK_QUEST_TEMPLATES).toBeDefined();
    const ids = [...QUEST_TEMPLATES, ...PACK_QUEST_TEMPLATES.math, ...PACK_QUEST_TEMPLATES.zhongwen].map((template) => template.id);
    expect(ids).toEqual([...SHARED_IDS, "ink-blot-raid"]);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
