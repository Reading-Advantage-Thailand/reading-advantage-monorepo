/**
 * Contract for Green (Task 3.7): the Ink Blot template in the pack list (D-18, D-19, FR-5).
 * - packages/domain/src/primary-quest/pack-templates.ts exports
 *   `PACK_QUEST_TEMPLATES: Readonly<Record<'math' | 'zhongwen', readonly QuestTemplate[]>>`.
 *   The file imports the type with `import type { QuestTemplate } from "./templates.js"` (no import cycle).
 *   The `math` list is empty. The `zhongwen` list holds one template: `ink-blot-raid` with the fields of FR-5.
 * - templates.ts: `questTemplate(id)` reads `QUEST_TEMPLATES` first and the pack lists second. `QUEST_TEMPLATES`
 *   keeps its four ids and never holds the pack template.
 * - index.ts (the barrel) exports `PACK_QUEST_TEMPLATES`.
 * The test loads the new module through a variable specifier, so a missing module fails each named test.
 */
import fs from "node:fs";
import { describe, expect, it } from "vitest";
import { EXPECTED_DAMAGE_PER_STUDENT } from "../rules.js";
import { QUEST_TEMPLATES, questTemplate, type QuestTemplate } from "../templates.js";

/**
 * Loads a module through a variable specifier and fails an assertion when the module is absent.
 * @param specifier The module path relative to this test file.
 * @param requirement The contract message shown when the module is absent.
 * @returns The loaded module.
 */
async function loadModule<T>(specifier: string, requirement: string): Promise<T> {
  try {
    return (await import(/* @vite-ignore */ specifier)) as T;
  } catch (error) {
    expect(error, requirement).toBeUndefined();
    throw error;
  }
}

type PackList = Readonly<Record<"math" | "zhongwen", readonly QuestTemplate[]>>;

/**
 * Loads the pack template list under test.
 * @returns The pack template list.
 */
async function loadPackList(): Promise<PackList> {
  const mod = await loadModule<{ PACK_QUEST_TEMPLATES: PackList }>(
    "../pack-templates.js",
    "Red: packages/domain/src/primary-quest/pack-templates.ts must exist and export PACK_QUEST_TEMPLATES",
  );
  expect(mod.PACK_QUEST_TEMPLATES).toBeDefined();
  return mod.PACK_QUEST_TEMPLATES;
}

/** The Thai range U+0E00 to U+0E7F, written as an escape. */
const THAI_RANGE = /[\u0E00-\u0E7F]/;

/**
 * Collects every string of a value, depth first.
 * @param value Any JSON-like value.
 * @returns The strings.
 */
function strings(value: unknown): string[] {
  if (typeof value === "string") return [value];
  if (Array.isArray(value)) return value.flatMap(strings);
  if (value && typeof value === "object") return Object.values(value).flatMap(strings);
  return [];
}

/** The template of FR-5, written out literally. */
const INK_BLOT_RAID = {
  id: "ink-blot-raid",
  title: { en: "The Ink Blot Raid", th: "[TH: the ink blot raid title]" },
  boss: { artKey: "ink-blot", name: { en: "The Ink Blot", th: "[TH: the ink blot boss name]" }, hpPerStudent: EXPECTED_DAMAGE_PER_STUDENT },
  gameId: "hero-vs-zombie",
  contentMode: "vocabulary",
  goals: [
    { key: "read-3-days", kind: "reading-days", days: 3, powerUp: "shield" },
    { key: "accuracy-80", kind: "accuracy", percent: 80, minQuestions: 20, powerUp: "sharp-blade" },
    { key: "streak-5", kind: "streak", days: 5, powerUp: "rally-horn" },
  ],
};

describe("PACK_QUEST_TEMPLATES (D-18, AC-15)", () => {
  it("holds a math list and a zhongwen list, and no other key", async () => {
    const list = await loadPackList();
    expect(Object.keys(list).sort()).toEqual(["math", "zhongwen"]);
  });

  it("holds an empty math list", async () => {
    const list = await loadPackList();
    expect(list.math).toEqual([]);
  });

  it("holds one zhongwen template with the fields of FR-5", async () => {
    const list = await loadPackList();
    expect(list.zhongwen).toHaveLength(1);
    expect(list.zhongwen[0]).toEqual(INK_BLOT_RAID);
  });

  it("gives the Ink Blot the boss art key ink-blot", async () => {
    const list = await loadPackList();
    expect(list.zhongwen[0].boss.artKey).toBe("ink-blot");
  });

  it("holds no Thai character in the th copy of the template", async () => {
    const list = await loadPackList();
    const thCopy = [list.zhongwen[0].title.th, list.zhongwen[0].boss.name.th];
    expect(thCopy).toHaveLength(2);
    for (const text of thCopy) {
      expect(text).toMatch(/^\[TH: [^\]]+\]$/);
      expect(THAI_RANGE.test(text)).toBe(false);
    }
    expect(strings(list).filter((text) => THAI_RANGE.test(text))).toEqual([]);
  });

  it("control: the Thai scan reports a Thai character", () => {
    expect(THAI_RANGE.test("\u0E01")).toBe(true);
    expect(THAI_RANGE.test("[TH: x]")).toBe(false);
  });

  it("keeps the type and the type-only import in the source file", async () => {
    await loadPackList();
    const source = fs.readFileSync(new URL("../pack-templates.ts", import.meta.url), "utf8");
    expect(source).toMatch(/import type \{[^}]*\bQuestTemplate\b[^}]*\} from/);
    expect(source).toMatch(/Readonly<Record<'math' \| 'zhongwen', readonly QuestTemplate\[\]>>|Readonly<Record<"math" \| "zhongwen", readonly QuestTemplate\[\]>>/);
    // No file of packages/ imports from apps/ (strategy 5.9).
    expect(source).not.toMatch(/from\s+["'][^"']*\bapps\//);
  });

  it("is exported by the barrel", async () => {
    const list = await loadPackList();
    const barrel = await loadModule<{ PACK_QUEST_TEMPLATES?: PackList }>(
      "../index.js",
      "Red: the primary-quest barrel must load",
    );
    expect(barrel.PACK_QUEST_TEMPLATES, "Red: index.ts must export PACK_QUEST_TEMPLATES").toBe(list);
  });
});

describe("the shared list and the resolver (D-18, D-19)", () => {
  it("keeps the four shared ids, in order", () => {
    expect(QUEST_TEMPLATES.map((template) => template.id)).toEqual(["goblin-raid", "bone-hall", "dragons-hall", "iron-golem"]);
  });

  it("holds no template with the id ink-blot-raid and no boss with the art key ink-blot", () => {
    expect(QUEST_TEMPLATES.length).toBe(4);
    expect(QUEST_TEMPLATES.filter((template) => template.id === "ink-blot-raid")).toEqual([]);
    expect(QUEST_TEMPLATES.filter((template) => template.boss.artKey === "ink-blot")).toEqual([]);
  });

  it("keeps the dragon-fire boss of dragons-hall in the shared list", () => {
    expect(QUEST_TEMPLATES.find((template) => template.id === "dragons-hall")?.boss.artKey).toBe("dragon-fire");
  });

  it("finds the pack template with the resolver", async () => {
    const list = await loadPackList();
    expect(questTemplate("ink-blot-raid")).toEqual(list.zhongwen[0]);
    expect(questTemplate("ink-blot-raid")?.boss.artKey).toBe("ink-blot");
  });

  it("reads the shared list first: a shared id still resolves to the shared template", async () => {
    await loadPackList();
    expect(questTemplate("goblin-raid")).toBe(QUEST_TEMPLATES[0]);
    expect(questTemplate("iron-golem")).toBe(QUEST_TEMPLATES[3]);
    expect(questTemplate("nope")).toBeUndefined();
  });

  it("keeps every id unique across the shared list and the pack lists", async () => {
    const list = await loadPackList();
    const ids = [...QUEST_TEMPLATES, ...list.math, ...list.zhongwen].map((template) => template.id);
    expect(ids).toHaveLength(5);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("gives the pack list no boss art key that the shared list already uses", async () => {
    const list = await loadPackList();
    const shared = new Set(QUEST_TEMPLATES.map((template) => template.boss.artKey));
    expect([...shared].sort()).toEqual(["dragon-fire", "goblin-king", "iron-golem", "lich"]);
    const packKeys = [...list.math, ...list.zhongwen].map((template) => template.boss.artKey);
    expect(packKeys).toEqual(["ink-blot"]);
    expect(packKeys.filter((key) => shared.has(key))).toEqual([]);
  });
});
