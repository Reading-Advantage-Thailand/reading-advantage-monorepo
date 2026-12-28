/**
 * @jest-environment node
 */

import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";

const APP = join(__dirname, "..", "..");
const API = join(APP, "app", "api");
const FIXED_VALUE = /password\w*["']?\s*:\s*(["'`])(?:(?!\1).)+\1\s*(?:[,}]|$)/im;

function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sources(path);
    return /\.[cm]?[jt]sx?$/.test(entry.name) ? [path] : [];
  });
}

describe("API source files", () => {
  it("have no demo accounts route", () => {
    expect(existsSync(join(API, "v1", "demo", "accounts", "route.ts"))).toBe(false);
  });

  it("hold no fixed password list", () => {
    const files = sources(API);
    expect(files.length).toBeGreaterThan(50);
    const found = files
      .filter((file) => FIXED_VALUE.test(readFileSync(file, "utf8")))
      .map((file) => relative(APP, file));
    expect(found).toEqual([]);
  });
});
