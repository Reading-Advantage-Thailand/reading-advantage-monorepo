/**
 * G6.0 two-tree pin refresh (test-strategy.md 7b.5, P6.6). Usage: tsx pin-two-tree-refresh.mts <tree> <preview|write> [command-preview-log]
 *
 * The repository command `pin:refresh` writes four pins together: the input snapshot, the two tree pins, and the report hashes.
 * Decision gate G6.0 refreshes only the two existing tree pins, so this script writes only those two fields. It takes the values from the
 * same repository functions that the command calls (computeAnalyzerImplementationTreeSha256V2 and
 * computeReconciliationImplementationTreeSha256V2) and recomputes the existing review subject field with the repository function
 * computeV2ManifestReviewSubjectSha256. It adds no field, no path, and no new hash. It writes the bytes the command writes
 * (JSON.stringify with two spaces and one trailing newline). With a command preview log it checks that both tree values equal
 * the values the command printed.
 * Labels: TWO_TREE_<field>_OLD=, TWO_TREE_<field>_NEW=, TREE_VALUES_MATCH_COMMAND_PREVIEW=<0|1>, TWO_TREE_WRITTEN=<0|1>.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const [tree, mode, previewLog] = process.argv.slice(2);
if (!tree || (mode !== "preview" && mode !== "write")) {
  console.error("usage: tsx pin-two-tree-refresh.mts <tree> <preview|write> [command-preview-log]");
  process.exit(2);
}
const src = (name: string): string => pathToFileURL(resolve(tree, "packages/architecture-enforcement/src", name)).href;
const manifestPath = resolve(tree, "packages/architecture-enforcement/src/config/analyzer-reconciliation.v2.json");
const manifest = JSON.parse(readFileSync(manifestPath, "utf8")) as Record<string, unknown>;
const reconciliation = (await import(src("reconciliation-manifest.ts"))) as {
  computeAnalyzerImplementationTreeSha256V2(root: string): Promise<string>;
  computeReconciliationImplementationTreeSha256V2(root: string): Promise<string>;
};
const validation = (await import(src("v2-manifest-validation.ts"))) as {
  computeV2ManifestReviewSubjectSha256(manifest: Record<string, unknown>): string;
};
const refreshed: Record<string, unknown> = {
  ...manifest,
  analyzerImplementationTreeSha256: await reconciliation.computeAnalyzerImplementationTreeSha256V2(tree),
  implementationAndTestTreeSha256: await reconciliation.computeReconciliationImplementationTreeSha256V2(tree),
};
refreshed.reviewSubjectSha256 = validation.computeV2ManifestReviewSubjectSha256(refreshed);
for (const field of ["analyzerImplementationTreeSha256", "implementationAndTestTreeSha256", "reviewSubjectSha256"]) {
  console.log(`TWO_TREE_${field}_OLD=${String(manifest[field])}`);
  console.log(`TWO_TREE_${field}_NEW=${String(refreshed[field])}`);
}
if (previewLog) {
  const text = readFileSync(previewLog, "utf8");
  const matches = ["analyzerImplementationTreeSha256", "implementationAndTestTreeSha256"].every((field) =>
    text.includes(`${field}: ${String(manifest[field])} -> ${String(refreshed[field])}`),
  );
  console.log(`TREE_VALUES_MATCH_COMMAND_PREVIEW=${matches ? 1 : 0}`);
}
if (mode === "write") {
  writeFileSync(manifestPath, `${JSON.stringify(refreshed, null, 2)}\n`, "utf8");
  console.log("TWO_TREE_WRITTEN=1");
} else {
  console.log("TWO_TREE_WRITTEN=0");
}
