import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("the legacy id mapping has its own entry point", () => {
  it("exports ./legacy-ids from the built id module", () => {
    const pkg = JSON.parse(readFileSync(new URL("../../package.json", import.meta.url), "utf8"));

    expect(pkg.exports["./legacy-ids"]).toEqual({
      types: "./dist/legacy-reading-transform/ids.d.ts",
      import: "./dist/legacy-reading-transform/ids.js",
      default: "./dist/legacy-reading-transform/ids.js",
    });
  });
});
