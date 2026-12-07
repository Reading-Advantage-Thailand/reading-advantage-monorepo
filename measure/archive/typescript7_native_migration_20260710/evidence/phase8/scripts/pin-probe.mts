/**
 * P6.6 pin probe (test-strategy.md 7b.5, G6.0). Usage: tsx pin-probe.mts <tree>
 * It recomputes the two tree pins and the input snapshot pin of the tree with the repository functions
 * and compares them with the committed v2 manifest of the same tree.
 * Labels: PIN_IMPL_TREE_MATCH=<0|1>, PIN_IMPL_AND_TEST_MATCH=<0|1>, PIN_INPUT_SNAPSHOT_MATCH=<0|1>,
 * and one PIN_ERROR_<n>=<message> line for each mismatch, with the message the validator uses.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const tree = process.argv[2];
if (!tree) {
  console.error("usage: tsx pin-probe.mts <tree>");
  process.exit(2);
}
const src = (name: string): string => pathToFileURL(resolve(tree, "packages/architecture-enforcement/src", name)).href;
const manifest = JSON.parse(
  readFileSync(resolve(tree, "packages/architecture-enforcement/src/config/analyzer-reconciliation.v2.json"), "utf8"),
) as Record<string, unknown>;
const reconciliation = (await import(src("reconciliation-manifest.ts"))) as {
  computeAnalyzerImplementationTreeSha256V2Sync(root: string): string;
  computeReconciliationImplementationTreeSha256V2Sync(root: string): string;
};
const validation = (await import(src("v2-manifest-validation.ts"))) as {
  computeAnalyzerInputSnapshotSha256Sync(root: string, paths: readonly string[]): string;
  selectV2AnalyzerSourcePaths(root: string): string[];
};
const implTree = manifest.analyzerImplementationTreeSha256 === reconciliation.computeAnalyzerImplementationTreeSha256V2Sync(tree);
const testTree = manifest.implementationAndTestTreeSha256 === reconciliation.computeReconciliationImplementationTreeSha256V2Sync(tree);
const snapshot =
  manifest.analyzerInputSnapshotSha256 ===
  validation.computeAnalyzerInputSnapshotSha256Sync(tree, validation.selectV2AnalyzerSourcePaths(tree));
console.log(`PIN_IMPL_TREE_MATCH=${implTree ? 1 : 0}`);
console.log(`PIN_IMPL_AND_TEST_MATCH=${testTree ? 1 : 0}`);
console.log(`PIN_INPUT_SNAPSHOT_MATCH=${snapshot ? 1 : 0}`);
let n = 0;
if (!implTree) console.log(`PIN_ERROR_${(n += 1)}=Analyzer implementation tree hash does not match current bytes`);
if (!testTree) console.log(`PIN_ERROR_${(n += 1)}=Implementation and test tree hash does not match current bytes`);
if (!snapshot) console.log(`PIN_ERROR_${(n += 1)}=Analyzer input snapshot hash does not match current bytes`);
process.exit(0);
