/**
 * P5.9 Red: the shared API package has no Google sign-in route.
 *
 * Daniel 2026-12-04: "No advantage apps support Google. Reading Advantage is
 * supposed to move to the new Auth package which is only user/pass."
 * This inverts the P5.0 Google handler tests (`google-handlers.test.ts` is
 * removed, because it pins the removed handlers). Counts are labeled
 * integers (anti-pattern A3).
 */
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const AUTH_ROUTES = resolve(import.meta.dirname, "..", "routes", "auth");

describe("P5.9 packages/api has no Google sign-in route", () => {
  it("RED: the Google handler module is absent and does not load", async () => {
    const file = resolve(AUTH_ROUTES, "google.ts");
    let loads = 0;
    try {
      // A path held in a variable keeps tsc from resolving a module that Green deletes.
      await import(file);
      loads = 1;
    } catch {
      loads = 0;
    }
    expect(`google_handler_file=${existsSync(file) ? 1 : 0} loads=${loads}`).toBe(
      "google_handler_file=0 loads=0",
    );
  });

  it("RED: the auth routes index has no Google entry", () => {
    const index = readFileSync(resolve(AUTH_ROUTES, "index.ts"), "utf8");
    const hits = index.split("\n").filter((line) => /google/i.test(line));
    expect(`index_google_lines=${hits.length}`).toBe("index_google_lines=0");
  });

  it("RED: the auth routes barrel exports no Google handler", async () => {
    const barrel: Record<string, unknown> = await import("../routes/auth/index.js");
    const names = Object.keys(barrel);
    expect(`routes_export_count=${names.length >= 8 ? "ok" : names.length}`).toBe("routes_export_count=ok");
    const hits = names.filter((name) => /google/i.test(name));
    expect(`routes_google_exports=${hits.length} (${hits.join(",")})`).toBe("routes_google_exports=0 ()");
  }, 30000);

  it("GUARD: the password login handler stays", async () => {
    const barrel: Record<string, unknown> = await import("../routes/auth/index.js");
    expect(`handleLogin=${typeof barrel["handleLogin"] === "function" ? 1 : 0}`).toBe("handleLogin=1");
    expect(`createLoginHandler=${typeof barrel["createLoginHandler"] === "function" ? 1 : 0}`).toBe(
      "createLoginHandler=1",
    );
  }, 30000);
});
