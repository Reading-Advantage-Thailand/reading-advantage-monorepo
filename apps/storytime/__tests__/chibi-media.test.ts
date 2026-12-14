// @vitest-environment node
import { statSync } from "node:fs";
import { resolve } from "node:path";
import { expect, it } from "vitest";

it.each(["primary-advantage", "storytime"])("ships playable-size media for %s", (app) => {
  const folder = resolve(import.meta.dirname, "../..", app, "public/chibi-intro");
  for (const [name, cap] of [["intro", 3_000_000], ["loop", 1_000_000]] as const) {
    for (const suffix of [".mp4", ".webm", "-poster.jpg"]) {
      const file = statSync(resolve(folder, name + suffix));
      expect(file.isFile()).toBe(true);
      expect(file.size).toBeGreaterThan(0);
      expect(file.size).toBeLessThanOrEqual(suffix === "-poster.jpg" ? 120_000 : cap);
    }
  }
});
