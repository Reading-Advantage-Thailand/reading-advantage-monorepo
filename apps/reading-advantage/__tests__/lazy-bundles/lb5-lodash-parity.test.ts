/**
 * LB-5 behavior checks for the native array operations specified by FR-5.
 */
import { filter as lodashFilter, includes as lodashIncludes } from "lodash";
import { join } from "node:path";
import { APP_ROOT, readSource } from "@/test-support/lazy-bundles/source-helpers";

type Item = { id: string; update_score?: boolean };

const routeFiles = [
  "components/lesson/phases/phase4-vocabulary-collection.tsx",
  "components/manage-tab.tsx",
  "components/vocabulary/tab-manage.tsx",
];
const predicate = (item: Item) => item.update_score !== true;
const nativeFilter = (list: Item[] | undefined, callback: (item: Item) => boolean) =>
  (list ?? []).filter(callback);
const nativeIncludes = (list: string[] | undefined, value: string) =>
  (list ?? []).includes(value);

describe("LB-5 native array parity with lodash", () => {
  it("source uses null-safe native filter and includes forms", () => {
    for (const file of routeFiles) {
      expect(readSource(join(APP_ROOT, file))).toMatch(/\?\?\s*\[\]\)\.filter\(/);
    }
    const phase4 = readSource(join(APP_ROOT, routeFiles[0]));
    expect(phase4).toMatch(/\?\?\s*\[\]\)\.includes\(/);
  });

  it("executes the product phase-4 filter and includes expression against lodash", () => {
    const phase4 = readSource(join(APP_ROOT, routeFiles[0]));
    const expression = phase4.match(/const foundWordsList = ([\s\S]*?);/)?.[1];
    expect(expression).toBeDefined();
    const productExpression = new Function(
      "wordList",
      "data",
      `return ${expression}`,
    ) as (wordList: Array<Item & { vocabulary: string }>, data: { items: string[] }) => Array<Item & { vocabulary: string }>;
    const words = [{ id: "word-a", vocabulary: "a" }, { id: "word-b", vocabulary: "b" }, { id: "word-c", vocabulary: "c" }];
    const selected = ["a", "c"];
    expect(productExpression(words, { items: selected })).toEqual(
      lodashFilter(words, (word) => lodashIncludes(selected, word.vocabulary)),
    );
  });

  it.each([
    ["undefined", undefined],
    ["empty list", []],
    ["populated list", [{ id: "a" }, { id: "b", update_score: true }]],
  ])("filter has lodash behavior for %s", (_label, list) => {
    expect(nativeFilter(list as Item[] | undefined, predicate)).toEqual(
      lodashFilter(list, predicate),
    );
  });

  it.each([
    ["undefined", undefined],
    ["empty list", []],
    ["populated list", ["a", "b"]],
  ])("includes has lodash behavior for %s", (_label, list) => {
    expect(nativeIncludes(list as string[] | undefined, "b")).toBe(
      lodashIncludes(list, "b"),
    );
  });
});
