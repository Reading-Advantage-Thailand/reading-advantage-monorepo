/**
 * @jest-environment node
 */
import en from "@/locales/en";
import th from "@/locales/th";
import cn from "@/locales/cn";
import tw from "@/locales/tw";
import vi from "@/locales/vi";

const CATALOGS = { en, th, cn, tw, vi } as const;

type Catalog = {
  selectType?: { types?: Record<string, string> };
  pages?: { student?: { lessonPage?: Record<string, string> } };
  components?: {
    articleContent?: Record<string, string>;
    questions?: Record<string, string>;
  };
};

const SEEDED_GENRES = [
  "Fiction", "Non-Fiction", "Fantasy", "Science Fiction", "Mystery",
  "Adventure", "Biography", "History", "Romance", "Thriller", "Horror",
  "Drama", "Comedy", "Travel", "Health", "Technology", "Sports", "Art",
  "Music", "Poetry",
];
const SEEDED_SUBGENRES = ["Short Story", "Essay", "Novel Excerpt", "Article", "Report"];

function topTypes(catalog: unknown): Record<string, string> {
  return (catalog as unknown as Catalog).selectType?.types ?? {};
}

describe("qa-lesson-page locale catalog keys (Red)", () => {
  it("holds Graceful-state keys under the correct parent in all five catalogs", () => {
    for (const [name, catalog] of Object.entries(CATALOGS)) {
      const lessonPage = (catalog as unknown as Catalog).pages?.student?.lessonPage ?? {};
      const articleContent = (catalog as unknown as Catalog).components?.articleContent ?? {};
      const questions = (catalog as unknown as Catalog).components?.questions ?? {};
      expect(typeof lessonPage["not available"] === "string" && lessonPage["not available"].length > 0).toBe(true);
      expect(typeof articleContent["audio unavailable"] === "string" && articleContent["audio unavailable"].length > 0).toBe(true);
      expect(typeof articleContent["translationUnavailable"] === "string" && articleContent["translationUnavailable"].length > 0).toBe(true);
      expect(typeof questions["unavailable"] === "string" && questions["unavailable"].length > 0).toBe(true);
      void name;
    }
  });

  it("holds Poetry, Technology, and every seeded genre type under top-level selectType.types", () => {
    const required = [...new Set([...SEEDED_GENRES, ...SEEDED_SUBGENRES])];
    expect(required.length).toBeGreaterThan(20);
    for (const [name, catalog] of Object.entries(CATALOGS)) {
      const types = topTypes(catalog);
      expect(Object.keys(types).length).toBeGreaterThan(0);
      for (const key of required) {
        expect(typeof types[key] === "string" && types[key].length > 0).toBe(true);
      }
      void name;
    }
  });
});
