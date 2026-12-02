/**
 * P5.3 Red correction (Review A F4): game_completions use the current
 * game id while game_rankings keep the legacy label.
 *
 * The domain readers filter `gameCompletions.gameType` by the current
 * game id (for example `dragon-flight`; packages/domain/src/games/
 * queries.ts:77,142). The derived completion row must satisfy the same
 * `gameTypeEnum` contract, with the activity key built from the current
 * id. The game_rankings row keeps the legacy uppercase label.
 */
import { describe, expect, it } from "vitest";
import {
  expectTable,
  expectTransformLoaded,
  fakeHashPassword,
  loadTransform,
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

async function loadGameTypeEnum(): Promise<{
  safeParse: (value: unknown) => { success: boolean };
} | null> {
  try {
    const mod: unknown = await import("@reading-advantage/domain/games/schema");
    if (mod === null || typeof mod !== "object") return null;
    const candidate = (mod as Record<string, unknown>)["gameTypeEnum"] as
      | { safeParse?: (value: unknown) => { success: boolean } }
      | undefined;
    return typeof candidate?.safeParse === "function" ? candidate : null;
  } catch {
    return null;
  }
}

const LEGACY_TO_CURRENT: Array<[string, string]> = [
  ["DRAGON_FLIGHT", "dragon-flight"],
  ["MAGIC_DEFENSE", "magic-defense"],
  ["RPG_BATTLE", "rpg-battle"],
  ["RUNE_MATCH", "rune-match"],
  ["WIZARD_VS_ZOMBIE", "wizard-vs-zombie"],
  ["CASTLE_DEFENSE", "castle-defense"],
  ["POTION_RUSH", "potion-rush"],
  ["ENCHANTED_LIBRARY", "enchanted-library"],
  ["DRAGON_RIDER", "dragon-rider"],
];

describe("P5.3 F4 game completion ids", () => {
  it("RED: completions carry the current game id in game and activity key", async () => {
    const api = await setupApi();
    const ctx = setupCtx(api);
    await F.mapStandardParents(api, ctx);
    expect(LEGACY_TO_CURRENT.length).toBe(9);
    for (const [legacy, current] of LEGACY_TO_CURRENT) {
      const out = (await expectTable(api, "game_completions").mapRow(
        F.gameRankingRow({ id: `ranking-${legacy}`, game_type: legacy }),
        ctx,
      )) as Record<string, unknown>;
      expect(out["gameType"]).toBe(current);
      expect(out["activityId"]).toBe(`game:${current}:cutover-ranking-${legacy}`);
    }
  });

  it("RED: game_rankings keep the legacy uppercase label", async () => {
    const api = await setupApi();
    const ctx = setupCtx(api);
    await F.mapStandardParents(api, ctx);
    const out = (await expectTable(api, "game_rankings").mapRow(
      F.gameRankingRow(),
      ctx,
    )) as Record<string, unknown>;
    expect(out["gameType"]).toBe("DRAGON_FLIGHT");
  });

  it("RED: the derived game id satisfies the domain query contract", async () => {
    const api = await setupApi();
    const ctx = setupCtx(api);
    await F.mapStandardParents(api, ctx);
    const gameTypeEnum = await loadGameTypeEnum();
    const domain_schema_loaded = gameTypeEnum === null ? 0 : 1;
    expect(domain_schema_loaded).toBe(1);
    if (gameTypeEnum === null) throw new Error("unreachable");
    const out = (await expectTable(api, "game_completions").mapRow(
      F.gameRankingRow(),
      ctx,
    )) as Record<string, unknown>;
    expect(gameTypeEnum.safeParse(out["gameType"]).success).toBe(true);
    expect(gameTypeEnum.safeParse("DRAGON_FLIGHT").success).toBe(false);
  });
});
