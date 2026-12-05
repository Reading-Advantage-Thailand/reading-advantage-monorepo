/**
 * P5.3 Red correction (Review A F9): error messages carry fixed codes
 * and table names, never legacy ids or values.
 *
 * Markers below are synthetic legacy ids, usernames, labels, and column
 * values. No thrown message and no runner log line may contain them
 * (case-insensitive). Table and column names stay: they name the defect
 * without leaking a row value.
 */
import { describe, expect, it, vi } from "vitest";
import {
  expectTransformLoaded,
  fakeHashPassword,
  loadTransform,
  loadRunner,
  type TransformApi,
  type TransformContext,
} from "./legacy-transform-contract.js";
import * as F from "./legacy-transform-fixtures.js";

async function setupApi(): Promise<TransformApi> {
  const api = await loadTransform();
  expectTransformLoaded(api);
  return api;
}

function setupCtx(api: TransformApi): TransformContext {
  return api.createTransformContext({ hashPassword: fakeHashPassword });
}

function leaksMarker(message: string, markers: string[]): string[] {
  const lower = message.toLowerCase();
  return markers.filter((marker) => lower.includes(marker.toLowerCase()));
}

describe("P5.3 F9 error messages", () => {
  it("RED: a missing parent error names the table, never the legacy id", async () => {
    const api = await setupApi();
    const ctx = setupCtx(api);
    const marker = "P53-Ghost-School-9";
    let message = "";
    try {
      ctx.requireMapped("schools", marker);
    } catch (error) {
      message = error instanceof Error ? error.message : String(error);
    }
    expect(message.length >= 1 ? 1 : 0).toBe(1);
    expect(message.includes("schools") ? 1 : 0).toBe(1);
    expect(leaksMarker(message, [marker, "p53"]).length).toBe(0);
  });

  it("RED: a username collision error never holds the name or the id", async () => {
    const api = await setupApi();
    const ctx = setupCtx(api);
    const markerName = "p53takenname";
    const markerId = "P53-Ghost-User-7";
    ctx.registerUsername(markerName);
    let message = "";
    try {
      api.deriveUsername({ id: markerId, email: `${markerName}@x.test` }, ctx);
    } catch (error) {
      message = error instanceof Error ? error.message : String(error);
    }
    expect(message.length >= 1 ? 1 : 0).toBe(1);
    expect(leaksMarker(message, [markerName, markerId, "p53"]).length).toBe(0);
  });

  it("RED: an unknown enum error never holds the bad label", async () => {
    const api = await setupApi();
    const marker = "P53-BAD-LABEL-3";
    let message = "";
    try {
      api.mapEnumLabel("Role", marker);
    } catch (error) {
      message = error instanceof Error ? error.message : String(error);
    }
    expect(message.length >= 1 ? 1 : 0).toBe(1);
    expect(message.includes("Role") ? 1 : 0).toBe(1);
    expect(leaksMarker(message, [marker, "p53"]).length).toBe(0);
  });

  it("RED: the runner log holds table names and counts only", async () => {
    const runner = await loadRunner();
    expect(runner === null ? 0 : 1).toBe(1);
    if (runner === null) throw new Error("unreachable");
    const seen: string[] = [];
    const log = vi.fn((line: string) => {
      seen.push(line);
    });
    const source = {
      readTable: async (name: string) => {
        if (name === "schools") return [F.schoolRow({ name: "P53 Marker Academy" })];
        if (name === "users") {
          return [F.userRow({ id: "P53-Marker-User-1", email: "p53marker@example.com", school_id: F.IDS.school1 })];
        }
        return [];
      },
      writeTable: async () => {},
    };
    const target = {
      readTable: async () => [],
      writeTable: async () => {},
    };
    await runner.runLegacyReadingTransform({
      source,
      target,
      hashPassword: fakeHashPassword,
      log,
    });
    expect(seen.length >= 1 ? 1 : 0).toBe(1);
    const hits = seen.filter(
      (line) => line.toLowerCase().includes("p53marker") || line.toLowerCase().includes("p53 marker"),
    );
    expect(`log_lines_checked=${seen.length} marker_hits=${hits.length}`).toBe(
      `log_lines_checked=${seen.length} marker_hits=0`,
    );
  });
});
