import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";
import { describe, expect, it } from "vitest";
import { extractHeadings, postsDirectory, renderBlogMarkdown } from "@/lib/blog";

const posts = (["en", "th"] as const).flatMap((locale) =>
  fs
    .readdirSync(postsDirectory(locale))
    .filter((file) => file.endsWith(".md"))
    .map((file) => ({ locale, file })),
);

/** Renders one post the way the article page does, with its "On this page" list. */
async function renderPost(locale: "en" | "th", file: string) {
  const { content } = matter(
    fs.readFileSync(path.join(postsDirectory(locale), file), "utf8"),
  );
  const body = new DOMParser().parseFromString(
    await renderBlogMarkdown(content, locale),
    "text/html",
  ).body;
  return { body, headings: extractHeadings(content) };
}

describe("blog heading links", () => {
  it.each(posts)("$locale/$file has one target per link", async ({ locale, file }) => {
    const { body, headings } = await renderPost(locale, file);
    const targets = [...body.querySelectorAll("h2, h3")].map((heading) => [
      heading.id,
      heading.textContent,
      Number(heading.tagName.slice(1)),
    ]);
    expect(targets).toEqual(headings.map(({ id, text, level }) => [id, text, level]));
    const ids = [...body.querySelectorAll("[id]")].map((element) => element.id);
    expect(ids).not.toContain("");
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("keeps Thai letters in an id and numbers a repeated heading", async () => {
    const markdown = "## ทำไมต้องอ่าน\n\n### ทำไมต้องอ่าน\n";
    const html = await renderBlogMarkdown(markdown, "th");
    expect(html).toBe(
      '<h2 id="ทำไมต้องอ่าน">ทำไมต้องอ่าน</h2>\n<h3 id="ทำไมต้องอ่าน-1">ทำไมต้องอ่าน</h3>\n',
    );
    expect(extractHeadings(markdown).map(({ id }) => id)).toEqual([
      "ทำไมต้องอ่าน",
      "ทำไมต้องอ่าน-1",
    ]);
  });

  it("keeps a linked heading clear of the fixed header", () => {
    const css = fs.readFileSync(path.join(process.cwd(), "src/app/[locale]/globals.css"), "utf8");
    const headingRule = /@utility prose \{[\s\S]*?& h4 \{([^}]*)\}/.exec(css)?.[1];
    // The header is 5rem high.
    expect(headingRule).toContain("scroll-margin-top: 6rem;");
  });

  it("adds no element inside a heading", async () => {
    expect(await renderBlogMarkdown("## Read a **book**\n")).toBe(
      '<h2 id="read-a-book">Read a <strong>book</strong></h2>\n',
    );
  });
});
