/**
 * @jest-environment node
 */
import en from "@/locales/en";
import th from "@/locales/th";
import cn from "@/locales/cn";
import tw from "@/locales/tw";
import vi from "@/locales/vi";

const REQUIRED_KEYS = [
  "Article",
  "Art",
  "Novel Excerpt",
  "Essay",
  "Biography",
  "Report",
  "Fiction",
  "Short Story",
  "Non-Fiction",
];

const CATALOGS = { en, th, cn, tw, vi } as const;

describe("qa-lesson-page selectType catalogs hold the five-locale keys (Red)", () => {
  it("holds nine labeled catalogs", () => {
    expect(Object.keys(CATALOGS).length).toBe(5);
    expect(REQUIRED_KEYS.length).toBe(9);
  });

  it.each(Object.entries(CATALOGS))("catalog %s holds every required key", (_locale, catalog) => {
    const maybe = (catalog as unknown as { selectType?: { types?: Record<string, string> } }).selectType;
    expect(maybe).toBeDefined();
    const types = maybe?.types ?? {};
    expect(types).toBeDefined();
    for (const key of REQUIRED_KEYS) {
      expect(types[key]).toBeDefined();
      expect(typeof types[key]).toBe("string");
      expect(types[key].length).toBeGreaterThan(0);
    }
  });

  it.each(Object.entries(CATALOGS))("catalog %s never shows a raw key as a translated value", (_locale, catalog) => {
    const maybe = (catalog as unknown as { selectType?: { types?: Record<string, string> } }).selectType;
    expect(maybe).toBeDefined();
    const types = maybe?.types ?? {};
    for (const key of REQUIRED_KEYS) {
      const value = types[key];
      if (_locale !== "en" && value !== undefined) {
        expect(value).not.toBe(key);
      }
    }
  });
});
