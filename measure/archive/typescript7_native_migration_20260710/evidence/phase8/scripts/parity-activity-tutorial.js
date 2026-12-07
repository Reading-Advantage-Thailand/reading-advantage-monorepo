#!/usr/bin/env node
/**
 * Parity corpus for the P6.5 activity-tutorial checker (test-strategy.md 7b R6; the object-shape and function-result checks).
 * Usage: node parity-activity-tutorial.js <control tree> <candidate tree>
 *
 * OLD runs runTutorialStep from the built dist/checker.js of the control tree (TypeScript compiler API, 5.9.3).
 * NEW runs runTutorialStep from the built dist/checker.js of the candidate tree (oxc-parser).
 * Both run the real code through injected ports; no copy of a detector is kept in this script.
 * One case line: PARITY_CASE=<id> CLASS=<class> OLD=<verdict> NEW=<verdict>. A verdict is passed=<0|1>.
 * The oxc-parser parseSync call of the candidate tree reports whether each case source holds a syntax error
 * (PARITY_PARSE_ERRORS_<id>=<n>), so a syntax-error case is proven to be one.
 * Totals: PARITY_CASES=<n>, PARITY_AGREE=<n>.
 */
"use strict";
const path = require("node:path");
const { createRequire } = require("node:module");
const { pathToFileURL } = require("node:url");

const [ctrl, cand] = process.argv.slice(2);
if (!ctrl || !cand) {
  console.error("usage: parity-activity-tutorial.js <control tree> <candidate tree>");
  process.exit(2);
}
const DIST = "packages/activity-tutorial/dist/checker.js";
const FROM = "packages/activity-tutorial/src/__tests__/probe.js";

const base = {
  schemaVersion: "activity-tutorial.v1", repositoryId: "repo-1", activityId: "activity-1",
  activityVersion: "1.0.0", graphVersion: "1.2.0", allowedFiles: ["src/game.ts"], allowedCommands: [],
  completionCriteria: { requiredStepIds: ["step.game"] },
};
function manifest(check) {
  return { ...base, steps: [{ stepId: "step.game", order: 1, objectiveId: "objective.game", instruction: { en: "Do it." }, checks: [check], hints: [], reveals: [], resourceIds: [], scaffoldLevel: 1 }] };
}
const objectCheck = {
  checkId: "manifest.shape", kind: "typescript_object_shape", filePath: "src/game.ts", exportName: "cartridgeManifest",
  requiredProperties: ["id", "title", "capabilities"],
  propertyContracts: [{ property: "id", kind: "string", format: "nonempty" }, { property: "title", kind: "string", format: "nonempty" }, { property: "capabilities", kind: "string_array", minItems: 1 }],
};
const resultCheck = {
  checkId: "result.shape", kind: "typescript_object_shape", filePath: "src/game.ts", exportName: "educationalResult",
  requiredProperties: ["objectiveId", "correct", "attempts"],
  propertyContracts: [{ property: "objectiveId", kind: "string", format: "nonempty", allowedValues: ["objective.apk"] }, { property: "correct", kind: "boolean" }, { property: "attempts", kind: "number", integer: true, min: 1 }],
};
function fnCheck(parameters) {
  return {
    checkId: "result.behavior", kind: "typescript_function_contract", filePath: "src/game.ts", exportName: "evaluateAttempt", parameters,
    returnContracts: [{ property: "objectiveId", kind: "parameter", parameter: parameters[0] }, { property: "attempts", kind: "parameter", parameter: parameters[1] }],
  };
}
const VALID = "export const cartridgeManifest = { id: 'game', title: 'Game', capabilities: ['keyboard'] } as const;";

const CASES = [
  ["p1", "positive", objectCheck, VALID],
  ["p2", "positive", resultCheck, "export const educationalResult = { objectiveId: 'objective.apk', correct: true, attempts: 1 } as const;"],
  ["p3", "positive", fnCheck(["a", "b"]), "export function evaluateAttempt(a: string, b: number) { return { objectiveId: a, attempts: b }; }"],
  ["c1", "comment", objectCheck, "export const cartridgeManifest = { cartridgeId: 'starter' }; // id title capabilities"],
  ["s1", "string", objectCheck, "export const cartridgeManifest = \"{ id: 'game', title: 'Game', capabilities: ['keyboard'] }\";"],
  ["t1", "template", objectCheck, "export const cartridgeManifest = `{ id: 'game', title: 'Game', capabilities: ['keyboard'] }`;"],
  ["x1", "tsx", objectCheck, VALID + "\nexport const View = () => <div>{'x'}</div>;\n"],
  ["e1", "syntax-error", objectCheck, "export const cartridgeManifest = { id: 'game', title: 'Game', capabilities: ['keyboard']"],
  ["q1", "param-plain", fnCheck(["a", "b"]), "export function evaluateAttempt(a: string, b: number) { return { objectiveId: a, attempts: b }; }"],
  ["q2", "param-default", fnCheck(["a", "b"]), "export function evaluateAttempt(a: string, b = 1) { return { objectiveId: a, attempts: b }; }"],
  ["q3", "param-rest", fnCheck(["a", "b"]), "export function evaluateAttempt(a: string, ...b: number[]) { return { objectiveId: a, attempts: b }; }"],
  ["q4", "param-optional", fnCheck(["a", "b"]), "export const evaluateAttempt = (a: string, b?: number) => ({ objectiveId: a, attempts: b });"],
  ["q5", "param-destructured", fnCheck(["a", "b"]), "export function evaluateAttempt({ a }: { a: string }, b: number) { return { objectiveId: a, attempts: b }; }"],
  ["q6", "param-invalid", fnCheck(["a", "b"]), "export function evaluateAttempt(first: string, b: number) { return { objectiveId: first, attempts: b }; }"],
  ["q7", "param-invalid", fnCheck(["a", "b"]), "export function evaluateAttempt(a: string, b: number) { return { objectiveId: 'fixed', attempts: b }; }"],
  ["p4", "positive", resultCheck, "export const educationalResult = { objectiveId: 'objective.apk', correct: false, attempts: 3 };"],
];

async function runner(tree) {
  const mod = await import(pathToFileURL(path.join(tree, DIST)).href);
  return async (check, source) => {
    const ports = { readAllowedFile: async () => source, runAllowedCommand: async () => "", now: () => "2026-07-10T00:00:00Z" };
    const result = await mod.runTutorialStep(manifest(check), "step.game", ports);
    return `passed=${result.passed ? 1 : 0}`;
  };
}

(async () => {
  const oldRun = await runner(ctrl);
  const newRun = await runner(cand);
  const oxc = await import(pathToFileURL(createRequire(path.join(cand, FROM)).resolve("oxc-parser")).href);
  let agree = 0;
  for (const [id, cls, check, source] of CASES) {
    const o = await oldRun(check, source);
    const n = await newRun(check, source);
    if (o === n) agree += 1;
    console.log(`PARITY_CASE=${id} CLASS=${cls} OLD=${o} NEW=${n}`);
    console.log(`PARITY_PARSE_ERRORS_${id}=${oxc.parseSync("tutorial.ts", source, { lang: "ts", sourceType: "module" }).errors.length}`);
  }
  console.log(`PARITY_CASES=${CASES.length}`);
  console.log(`PARITY_AGREE=${agree}`);
  process.exit(agree === CASES.length ? 0 : 1);
})();
