/**
 * P5.9 Red: the auth package has no Google sign-in seam.
 *
 * Daniel 2026-12-04: "No advantage apps support Google. Reading Advantage is
 * supposed to move to the new Auth package which is only user/pass."
 * This inverts the P5.0 Google tests (`google-oauth.test.ts` and
 * `google-oauth-resolve.test.ts` are removed, because they pin the removed seam).
 * Counts are labeled integers (anti-pattern A3).
 */
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const SRC = resolve(import.meta.dirname, "..");

describe("P5.9 packages/auth has no Google sign-in", () => {
  it("RED: no source file of the package is a Google module", () => {
    const names = readdirSync(SRC).filter((name) => /google/i.test(name));
    expect(`google_source_files=${names.length} (${names.join(",")})`).toBe("google_source_files=0 ()");
  });

  it("RED: the google-oauth module does not load", async () => {
    const file = resolve(SRC, "google-oauth.ts");
    let loads = 0;
    try {
      // A path held in a variable keeps tsc from resolving a module that Green deletes.
      await import(file);
      loads = 1;
    } catch {
      loads = 0;
    }
    expect(`google_oauth_file=${existsSync(file) ? 1 : 0} loads=${loads}`).toBe("google_oauth_file=0 loads=0");
  });

  it("RED: the package barrel exports nothing named Google or OAuth state", () => {
    const barrel = readFileSync(resolve(SRC, "index.ts"), "utf8");
    const hits = barrel.split("\n").filter((line) => /google|oauth/i.test(line));
    expect(`barrel_google_lines=${hits.length}`).toBe("barrel_google_lines=0");
  });

  it("RED: the runtime barrel has no Google export", async () => {
    const barrel: Record<string, unknown> = await import("../index.js");
    const names = Object.keys(barrel);
    expect(`barrel_export_count=${names.length >= 20 ? "ok" : names.length}`).toBe("barrel_export_count=ok");
    const hits = names.filter((name) => /google|oauth/i.test(name));
    expect(`barrel_google_exports=${hits.length} (${hits.join(",")})`).toBe("barrel_google_exports=0 ()");
  }, 30000);

  it("GUARD: the password and session exports stay", async () => {
    const barrel: Record<string, unknown> = await import("../index.js");
    for (const name of ["hashPassword", "verifyPassword", "createSession", "SESSION_COOKIE_NAME"]) {
      expect(`${name}=${name in barrel ? 1 : 0}`).toBe(`${name}=1`);
    }
  }, 30000);
});
