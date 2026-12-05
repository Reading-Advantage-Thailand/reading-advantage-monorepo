/** @jest-environment node */
import {
  thaiPassage,
  thaiSummary,
  thaiTopic,
  thaiNumber,
} from "../../scripts/seed/demo-seed-th";

const SEEDED_GENRES = [
  "Fiction", "Non-Fiction", "Fantasy", "Science Fiction", "Mystery",
  "Adventure", "Biography", "History", "Romance", "Thriller", "Horror",
  "Drama", "Comedy", "Travel", "Health", "Technology", "Sports", "Art",
  "Music", "Poetry",
];

const GENERIC_READING_TERM = "การอ่าน";

describe("qa-lesson-page seeded Thai content (Red)", () => {
  it("gives every seeded genre its own Thai topic word, not the generic reading term", () => {
    expect(SEEDED_GENRES.length).toBe(20);
    for (const genre of SEEDED_GENRES) {
      expect(thaiTopic(genre)).not.toBe(GENERIC_READING_TERM);
    }
  });

  it("renders Thai numerals for article numbers", () => {
    expect(thaiNumber(1)).toBe("๑");
    expect(thaiNumber(14)).toBe("๑๔");
  });

  it("returns one Thai sentence per English passage sentence", () => {
    const englishCount = 14;
    for (const genre of ["Fiction", "Travel", "Mystery"]) {
      expect(thaiPassage(genre, 3)).toHaveLength(englishCount);
    }
  });

  it("writes a distinct accurate summary per article, not a generic label", () => {
    const first = thaiSummary("Travel", 1);
    const second = thaiSummary("Travel", 2);
    const other = thaiSummary("Mystery", 1);
    expect(first.length).toBeGreaterThan(0);
    expect(first).not.toBe(second);
    expect(first).not.toBe(other);
    expect(first).toContain(thaiTopic("Travel"));
  });
});
