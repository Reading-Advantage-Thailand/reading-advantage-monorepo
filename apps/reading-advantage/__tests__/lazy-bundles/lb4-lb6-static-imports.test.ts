/**
 * LB-4 to LB-6 source checks for the named Rating and lodash importers.
 */
import { existsSync } from "node:fs";
import { join } from "node:path";
import { APP_ROOT, matchImports, readSource } from "@/test-support/lazy-bundles/source-helpers";

const RATING_FILES = [
  "components/lesson/practics/lesson-saq.tsx",
  "components/rating-popup.tsx",
  "components/article-showcase-card.tsx",
  "components/stories-showcase-card.tsx",
];
const LODASH_ROUTE_FILES = [
  "components/lesson/phases/phase4-vocabulary-collection.tsx",
  "components/manage-tab.tsx",
  "components/vocabulary/tab-manage.tsx",
];
const LODASH_FILES = [...LODASH_ROUTE_FILES, "locales/en.ts"];

describe("LB-4 Rating imports", () => {
  it("checks exactly the four Rating importers named by FR-4", () => {
    expect(RATING_FILES).toHaveLength(4);
  });

  for (const file of RATING_FILES) {
    it(`${file} exists and has no bare @mui/material import`, () => {
      const absolutePath = join(APP_ROOT, file);
      expect(existsSync(absolutePath)).toBe(true);
      const imports = matchImports(readSource(absolutePath));
      expect(imports.length).toBeGreaterThan(0);
      expect(imports.filter(({ specifier }) => specifier === "@mui/material")).toEqual([]);
      expect(imports).toContainEqual({ specifier: "@mui/material/Rating", kind: "value" });
    });
  }

  it("rating-popup.tsx imports Stack from its MUI subpath", () => {
    const file = join(APP_ROOT, "components/rating-popup.tsx");
    expect(existsSync(file)).toBe(true);
    const imports = matchImports(readSource(file));
    expect(imports.length).toBeGreaterThan(0);
    expect(imports).toContainEqual({ specifier: "@mui/material/Stack", kind: "value" });
  });
});

describe("LB-5 and LB-6 lodash imports", () => {
  it("checks exactly three student-route files and the unused locale importer", () => {
    expect(LODASH_ROUTE_FILES).toHaveLength(3);
    expect(LODASH_FILES).toHaveLength(4);
  });

  for (const file of LODASH_FILES) {
    it(`${file} exists and has no lodash import`, () => {
      const absolutePath = join(APP_ROOT, file);
      expect(existsSync(absolutePath)).toBe(true);
      const imports = matchImports(readSource(absolutePath));
      expect(imports.length).toBeGreaterThan(0);
      expect(imports.filter(({ specifier }) => specifier === "lodash")).toEqual([]);
    });
  }

  for (const file of LODASH_ROUTE_FILES) {
    it(`${file} uses the native array replacement`, () => {
      const source = readSource(join(APP_ROOT, file));
      expect(source).toMatch(/\?\?\s*\[\]\)\.filter\(/);
    });
  }

  it("phase4-vocabulary-collection.tsx uses the native includes replacement", () => {
    const source = readSource(join(APP_ROOT, LODASH_ROUTE_FILES[0]));
    expect(source).toMatch(/\?\?\s*\[\]\)\.includes\(/);
  });

  it("uses the local callback types that permit update_score", () => {
    const sentenceSource = readSource(join(APP_ROOT, "components/manage-tab.tsx"));
    const vocabularySource = readSource(join(APP_ROOT, "components/vocabulary/tab-manage.tsx"));
    expect(sentenceSource).toMatch(/Sentence\s*&\s*\{\s*update_score\?:\s*boolean\s*\}/);
    expect(vocabularySource).toMatch(/Vocabulary\s*&\s*\{\s*update_score\?:\s*boolean\s*\}/);
  });
});
