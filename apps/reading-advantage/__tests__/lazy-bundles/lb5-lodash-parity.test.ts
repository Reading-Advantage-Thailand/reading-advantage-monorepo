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
