import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const STORIES = join(process.cwd(), "public", "experience", "stories");
const storyIds = readdirSync(STORIES, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name);
const read = (id: string) => readFileSync(join(STORIES, id, "story.json"), "utf8");

describe("demo story files", () => {
  it.each(storyIds)("spell the name Mia one way in Thai: %s", (id) => {
    expect(read(id).replaceAll("พรีเมียม", "")).not.toContain("เมีย");
  });

  it("write the name Mia in the balloon story", () => {
    expect(read("mias-balloon-animals").split("มีอา")).toHaveLength(12);
  });
});
