#!/usr/bin/env node
/**
 * P6.5-dist-probe (test-strategy.md 7b.5, P6.5). Usage: node dist-probe.js <tree>
 * It loads <tree>/packages/activity-tutorial/dist/checker.js in plain Node (ESM, no bundler, no vitest) and checks one fixture.
 * Labels: DIST_CHECKER_IMPORT=<specifier the built file imports>, DIST_LOAD_OK=<1|0>.
 * DIST_LOAD_OK is 1 only when the module loads and the fixture check passes.
 */
"use strict";
const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

const tree = process.argv[2];
if (!tree) {
  console.error("usage: dist-probe.js <tree>");
  process.exit(2);
}
const file = path.join(tree, "packages/activity-tutorial/dist/checker.js");
const text = fs.readFileSync(file, "utf8");
const match = text.match(/from\s*["'](typescript|oxc-parser)["']/);
console.log(`DIST_CHECKER_IMPORT=${match ? match[1] : "none"}`);
(async () => {
  let ok = 0;
  try {
    const mod = await import(pathToFileURL(file).href);
    const manifest = {
      schemaVersion: "activity-tutorial.v1", repositoryId: "repo-1", activityId: "activity-1", activityVersion: "1.0.0",
      graphVersion: "1.2.0", allowedFiles: ["src/game.ts"], allowedCommands: [], completionCriteria: { requiredStepIds: ["step.game"] },
      steps: [{ stepId: "step.game", order: 1, objectiveId: "objective.game", instruction: { en: "Do it." }, hints: [], reveals: [], resourceIds: [], scaffoldLevel: 1,
        checks: [{ checkId: "manifest.shape", kind: "typescript_object_shape", filePath: "src/game.ts", exportName: "cartridgeManifest", requiredProperties: ["id"], propertyContracts: [{ property: "id", kind: "string", format: "nonempty" }] }] }],
    };
    const ports = { readAllowedFile: async () => "export const cartridgeManifest = { id: 'game' };", runAllowedCommand: async () => "", now: () => "2026-07-10T00:00:00Z" };
    const result = await mod.runTutorialStep(manifest, "step.game", ports);
    ok = result.passed === true ? 1 : 0;
  } catch (error) {
    console.log(`DIST_LOAD_ERROR=${String(error && error.message).split("\n")[0]}`);
  }
  console.log(`DIST_LOAD_OK=${ok}`);
  process.exit(ok === 1 ? 0 : 1);
})();
