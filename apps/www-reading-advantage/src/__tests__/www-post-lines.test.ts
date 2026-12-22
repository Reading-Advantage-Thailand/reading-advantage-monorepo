// @vitest-environment node
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { postsDirectory } from "@/lib/blog";

/* Track www_change_list_20261027: exact lines of blog posts. */

/**
 * Reads one post file.
 * @param locale The language folder.
 * @param slug The post slug.
 * @returns The lines of the file.
 */
function lines(locale: "en" | "th", slug: string): string[] {
  return readFileSync(join(postsDirectory(locale), `${slug}.md`), "utf8").split(/\r?\n/);
}

describe("digital-safety-more-than-just-a-password", () => {
  const slug = "digital-safety-more-than-just-a-password";

  it("ends the paragraph at the first sentence, with no space after it", () => {
    expect(lines("en", slug)).toContain("These aren't rare, edge-case scenarios.");
    expect(lines("en", slug).join("\n")).not.toContain("Our partner schools");
  });
});
