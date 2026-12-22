import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/*
 * Track www_change_list_20261027. The blog videos are not public files.
 */

const APP = process.cwd();

describe("blog videos folder", () => {
  it("leaves no file under public/videos", () => {
    const folder = join(APP, "public/videos");
    expect(existsSync(folder) ? readdirSync(folder) : []).toEqual([]);
  });

  it("gives the video script a default folder outside public", () => {
    const source = readFileSync(join(APP, "scripts/generate-blog-video.ts"), "utf8");
    const fallback = source.match(/args\.indexOf\('--out-dir'\) \+ 1\]\s*:\s*'([^']+)'/)?.[1];
    expect(fallback).toBe("blog-videos");
  });
});
