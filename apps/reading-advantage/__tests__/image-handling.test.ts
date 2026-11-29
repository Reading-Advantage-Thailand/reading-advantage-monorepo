/**
 * Ordinary lesson image handling of the reading-advantage story page.
 *
 * The student story page renders the lesson hero through `next/image` with
 * the story art URL under the reading artifacts bucket
 * (`app/[locale]/(student)/student/stories/[storyId]/page.tsx`). The ordinary
 * case pins that bucket path; the boundary case pins the story title as the
 * image alt text, so every lesson image stays labeled for assistive tools.
 * Both cases assert the exact contract in the page source.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const APP = resolve(__dirname, "..");
const STORY_PAGE = resolve(
  APP,
  "app/[locale]/(student)/student/stories/[storyId]/page.tsx",
);

describe("reading lesson image handling", () => {
  it("lesson hero image loads from the reading artifacts bucket path (ordinary)", () => {
    const source = readFileSync(STORY_PAGE, "utf8");
    expect(source).toContain(
      "https://storage.googleapis.com/artifacts.reading-advantage.appspot.com/images/${storyResponse.id}.png",
    );
  });

  it("lesson hero image carries the story title as alt text (ordinary boundary)", () => {
    const source = readFileSync(STORY_PAGE, "utf8");
    expect(source).toContain("alt={storyResponse.title}");
  });
});
