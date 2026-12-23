import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import {
  applyArchitectureReconciliation,
  previewArchitectureReconciliation,
  type ApplyArchitectureReconciliationOptions,
  type ArchitectureReconciliationPreview,
  type PreviewArchitectureReconciliationOptions,
} from "../architecture-reconciliation.js";
import {
  parseArchitectureReconciliationArguments,
  runArchitectureReconciliationCli,
  type ArchitectureReconciliationCliDependencies,
} from "../architecture-reconciliation-cli.js";
import { mainArchitectureCheckCli } from "../architecture-check-cli.js";
import { runArchitecturePinRefreshCli } from "../architecture-pin-refresh-cli.js";
import {
  checkArchitectureRepository,
  readArchitectureBaselines,
} from "../architecture-check.js";
import { createUpdatedArchitectureBaselines } from "../baseline-update.js";
import { serializeArchitectureBaseline } from "../baseline.js";
import { selectArchitecturePolicy } from "../policy-selection.js";
import { RepositoryFileTransactionFailure } from "../policy-update-transaction.js";
import type { BaselineEntry } from "../contracts.js";
import {
  computeAnalyzerInputSnapshotSha256Sync,
  computeAnalyzerReportSha256,
  selectV2AnalyzerSourcePaths,
  validateAnalyzerReconciliationManifestV2Sync,
} from "../v2-manifest-validation.js";
import {
  computeAnalyzerImplementationTreeSha256V2Sync,
  computeReconciliationImplementationTreeSha256V2Sync,
} from "../reconciliation-manifest.js";
import { compareStableStrings } from "../stable-order.js";

/**
 * Red tests for the evidence-bound write of one baseline change (spec 4, 5.2,
 * 5.3 and 7).
 *
 * The fixture is a small Git repository, made as in `createBaseFixture` of
 * `architecture-ci-input-pin.test.ts`, with `reviews` set to `[]`. The first
 * write brings the list of the fixture to its own sources. The second change
 * adds one file that imports the database package.
 *
 * Each row of the new behavior fails at HEAD on its own assertion. Cases named
 * `guard` pass at HEAD and stop an over-broad rule.
 */

const packageRoot = fileURLToPath(new URL("../../", import.meta.url));
const V2_MANIFEST_PATH =
  "packages/architecture-enforcement/src/config/analyzer-reconciliation.v2.json";
const V2_OWNERSHIP_PATH =
  "packages/architecture-enforcement/src/config/ownership-map.v2.json";
const V2_DATABASE_PATH =
  "packages/architecture-enforcement/src/config/baselines/database.v2.json";
const V2_PROVIDER_PATH =
  "packages/architecture-enforcement/src/config/baselines/provider.v2.json";
const REQUEST_PATH =
  "packages/architecture-enforcement/src/config/reviews/architecture_review_record_format_20261223.json";
const SECOND_REQUEST_PATH =
  "packages/architecture-enforcement/src/config/reviews/architecture_review_record_format_20261223-2.json";
const V1_MANIFEST_SHA256 =
  "4c95113cfff50d9e92f0770e1f18ef7d195dd50b5201f108e90990771ca46ec0";
const OWNER = "monorepo-architecture";
const RATIONALE =
  "Reviewed the fixture change of the architecture list against its sources.";
const MAKER = "run-15700";
const REVIEWER = "run-15768";
const NEXT_REVIEWER = "run-15900";
const PLAN_HASH = "a".repeat(64);

const GATE_MESSAGE =
  "V2 reconciliation refuses a staged baseline delta without a review record";
const PLAN_HASH_MESSAGE =
  "Reconciliation preview or reviewed inputs changed before acknowledged apply";
const NOT_ACCEPTED = "Review evidence is invalid: the review is not accepted";
const FORMAT_NOT_EXACT = "Review evidence is invalid: the format is not exact";
const MAKER_IS_REVIEWER = "Review evidence is invalid: the reviewer is the maker";
const OTHER_COMMIT = "Review evidence is invalid: it names another commit";
const OTHER_CHANGE = "Review evidence is invalid: it names another change";
const PRESENT_PREVIEW_TEXT =
  "Architecture reconciliation preview wrote nothing; review the plan hash and rerun with explicit acknowledgement.\n";
const RAW_BYTE_MARKER = "__RAW_BYTE__";

const HEAVY_TIMEOUT_MS = 600_000;

const temporaryRoots: string[] = [];

interface ArtifactReference {
  path: string;
  sha256: string;
}

interface ArchitectureChange {
  additions: BaselineEntry[];
  removals: BaselineEntry[];
  renames: Array<{ previous: BaselineEntry; entry: BaselineEntry }>;
}

/** Hashes exact UTF-8 text bytes. */
function sha256(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

/** Canonical JSON with the production key order. */
function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalJson(item)).join(",")}]`;
  }
  if (value !== null && typeof value === "object") {
    const record = value as Record<string, unknown>;
    return `{${Object.keys(record)
      .sort(compareStableStrings)
      .map((key) => `${JSON.stringify(key)}:${canonicalJson(record[key])}`)
      .join(",")}}`;
  }
  return JSON.stringify(value) ?? "null";
}

/** Recomputes the review subject over the protected manifest fields. */
function computeReviewSubject(manifest: Record<string, unknown>): string {
  const {
    reviews: _reviews,
    acceptance: _acceptance,
    reviewSubjectSha256: _subject,
    ...protectedFields
  } = manifest;
  return sha256(canonicalJson(protectedFields));
}

/** Runs one Git command inside a fixture repository. */
function runGit(root: string, args: readonly string[]): string {
  return execFileSync("git", [...args], {
    cwd: root,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
}

/** Commits every fixture file with a fixed author. */
function commitFixture(root: string, message: string): void {
  runGit(root, ["add", "-A"]);
  runGit(root, [
    "-c",
    "user.email=architecture@example.com",
    "-c",
    "user.name=Architecture Tests",
    "commit",
    "--quiet",
    "-m",
    message,
  ]);
}

/** Reads and parses the committed v2 manifest of a fixture repository. */
async function readManifest(root: string): Promise<Record<string, unknown>> {
  return JSON.parse(
    await readFile(resolve(root, V2_MANIFEST_PATH), "utf8"),
  ) as Record<string, unknown>;
}

/** Writes the canonical pretty manifest bytes with one trailing newline. */
async function writeManifest(
  root: string,
  manifest: Record<string, unknown>,
): Promise<void> {
  await writeFile(
    resolve(root, V2_MANIFEST_PATH),
    `${JSON.stringify(manifest, null, 2)}\n`,
    "utf8",
  );
}

/** Reads the four reconciliation documents of one root. */
async function readFourFiles(root: string): Promise<Record<string, string>> {
  const files: Record<string, string> = {};
  for (const path of [
    V2_MANIFEST_PATH,
    V2_OWNERSHIP_PATH,
    V2_DATABASE_PATH,
    V2_PROVIDER_PATH,
  ]) {
    files[path] = await readFile(resolve(root, path), "utf8");
  }
  return files;
}

/** Creates the base fixture repository with a valid committed manifest. */
async function createBaseFixture(): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), "architecture-baseline-write-"));
  temporaryRoots.push(root);
  await cp(
    resolve(packageRoot, "src"),
    resolve(root, "packages/architecture-enforcement/src"),
    { recursive: true },
  );
  await rm(
    resolve(root, "packages/architecture-enforcement/src/config/reviews"),
    { recursive: true, force: true },
  );
  await writeFile(
    resolve(root, "package.json"),
    `${JSON.stringify({ name: "architecture-baseline-write-fixture", private: true }, null, 2)}\n`,
    "utf8",
  );
  await writeFile(
    resolve(root, "pnpm-workspace.yaml"),
    "packages:\n  - apps/*\n  - packages/*\n",
    "utf8",
  );
  await mkdir(resolve(root, "apps/example/src"), { recursive: true });
  await writeFile(
    resolve(root, "apps/example/src/clean.ts"),
    "export const clean = true;\n",
    "utf8",
  );
  runGit(root, ["init", "--quiet"]);
  runGit(root, [
    "add",
    "--",
    "package.json",
    "pnpm-workspace.yaml",
    "packages",
    "apps",
  ]);
  commitFixture(root, "fixture base");
  const manifest = await readManifest(root);
  const reportHash = await computeAnalyzerReportSha256(root);
  const refreshed: Record<string, unknown> = {
    ...manifest,
    reviews: [],
    analyzerImplementationTreeSha256:
      computeAnalyzerImplementationTreeSha256V2Sync(root),
    implementationAndTestTreeSha256:
      computeReconciliationImplementationTreeSha256V2Sync(root),
    analyzerInputSnapshotSha256: computeAnalyzerInputSnapshotSha256Sync(
      root,
      selectV2AnalyzerSourcePaths(root),
    ),
    reportSha256s: [reportHash, reportHash],
  };
  refreshed.reviewSubjectSha256 = computeReviewSubject(refreshed);
  await writeManifest(root, refreshed);
  runGit(root, ["add", "--", V2_MANIFEST_PATH]);
  commitFixture(root, "fixture pins");
  return root;
}

/** Copies one fixture repository into a new temporary repository. */
async function cloneFixture(sourceRoot: string, name: string): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), `architecture-write-${name}-`));
  temporaryRoots.push(root);
  await cp(sourceRoot, root, { recursive: true });
  return root;
}

/** Writes one evidence file with its parent folder. */
async function writeEvidence(
  root: string,
  source: string,
  path = REQUEST_PATH,
): Promise<void> {
  const target = resolve(root, path);
  await mkdir(dirname(target), { recursive: true });
  await writeFile(target, source, "utf8");
}

/** Writes exact evidence bytes with their parent folder. */
async function writeEvidenceBytes(
  root: string,
  bytes: Uint8Array,
  path = REQUEST_PATH,
): Promise<void> {
  const target = resolve(root, path);
  await mkdir(dirname(target), { recursive: true });
  await writeFile(target, bytes);
}

/** Serializes evidence with one raw byte inside the first rationale it holds. */
function evidenceSourceWithRawByte(evidence: Record<string, unknown>): Buffer {
  const copy = structuredClone(evidence) as Record<string, unknown>;
  const additions = copy.baselineAdditions as Record<string, unknown>[];
  const removals = copy.baselineRemovals as Record<string, unknown>[];
  const renames = copy.baselineRenames as Array<{
    previous: Record<string, unknown>;
    entry: Record<string, unknown>;
  }>;
  const target =
    additions[0] ?? removals[0] ?? renames[0]?.previous ?? renames[0]?.entry;
  if (!target) throw new Error("the fixture change is empty");
  target.rationale = `Reviewed ${RAW_BYTE_MARKER} fixture entry.`;
  const [before, after] = `${JSON.stringify(copy, null, 2)}\n`.split(
    RAW_BYTE_MARKER,
  );
  return Buffer.concat([
    Buffer.from(before!, "utf8"),
    Buffer.from([0xff]),
    Buffer.from(after!, "utf8"),
  ]);
}

/** Serializes evidence after a UTF-8 byte order mark. */
function evidenceSourceWithBom(evidence: Record<string, unknown>): Buffer {
  return Buffer.concat([
    Buffer.from([0xef, 0xbb, 0xbf]),
    Buffer.from(`${JSON.stringify(evidence, null, 2)}\n`, "utf8"),
  ]);
}

/** Fills a pending request as an accepting reviewer would. */
function acceptedEvidence(
  request: Record<string, unknown>,
  reviewer = REVIEWER,
): Record<string, unknown> {
  return { ...request, maker: MAKER, reviewer, result: "accepted" };
}

/** Serializes one evidence object as the reviewer would write it. */
function evidenceSource(evidence: Record<string, unknown>): string {
  return `${JSON.stringify(evidence, null, 2)}\n`;
}

/** Returns the staged manifest bytes of one preview. */
function stagedManifest(
  preview: ArchitectureReconciliationPreview,
): Record<string, unknown> {
  const replacement = preview.transactionPlan.replacements.find(
    (entry) => entry.repositoryPath === V2_MANIFEST_PATH,
  );
  expect(replacement, "the preview must stage the manifest").toBeDefined();
  return JSON.parse(replacement!.contents) as Record<string, unknown>;
}

/** Runs one preview with a review evidence path through one narrow cast. */
async function previewWithEvidence(
  root: string,
  reviewEvidencePath: string,
): Promise<ArchitectureReconciliationPreview> {
  const options = {
    repoRoot: root,
    policyVersion: "v2",
    newDebtMetadata: { owner: OWNER, rationale: RATIONALE },
    reviewEvidencePath,
  } as unknown as PreviewArchitectureReconciliationOptions;
  return previewArchitectureReconciliation(options);
}

/** Runs one preview without a review evidence path. */
async function previewWithoutEvidence(
  root: string,
): Promise<ArchitectureReconciliationPreview> {
  return previewArchitectureReconciliation({
    repoRoot: root,
    policyVersion: "v2",
    newDebtMetadata: { owner: OWNER, rationale: RATIONALE },
  });
}

/** Applies one preview with optional evidence through one narrow cast. */
async function applyPreview(
  preview: ArchitectureReconciliationPreview,
  reviewEvidencePath?: string,
): Promise<{ state: string }> {
  const options = {
    preview,
    acknowledge: true,
    expectedReconciliationPlanHash: preview.reconciliationPlanHash,
    newDebtMetadata: { owner: OWNER, rationale: RATIONALE },
    ...(reviewEvidencePath ? { reviewEvidencePath } : {}),
  } as unknown as ApplyArchitectureReconciliationOptions;
  const result = await applyArchitectureReconciliation(options);
  return { state: result.transactionOutcome.state };
}

/** Captures the message of one failing call. */
async function rejectionMessage(call: () => Promise<unknown>): Promise<string> {
  try {
    await call();
    return "";
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
}

let baseRoot = "";
let headCommit = "";
let expectedChange: ArchitectureChange;
let expectedArtifacts: ArtifactReference[];
let expectedEntries: { database: BaselineEntry[]; provider: BaselineEntry[] };
let pendingRequest: Record<string, unknown>;
let acceptedSource = "";

beforeAll(async () => {
  baseRoot = await createBaseFixture();
  headCommit = runGit(baseRoot, ["rev-parse", "HEAD"]).trim();
  const config = selectArchitecturePolicy("v2", baseRoot).config;
  const report = await checkArchitectureRepository({
    repoRoot: baseRoot,
    policyVersion: "v2",
    skipInputSnapshotPin: true,
  });
  expect(
    report.parseErrors.length,
    "the fixture must parse without analyzer errors",
  ).toBe(0);
  const baselines = await readArchitectureBaselines(baseRoot, config);
  const updated = createUpdatedArchitectureBaselines({
    config,
    baselines,
    findings: report.findings,
    newDebtMetadata: { owner: OWNER, rationale: RATIONALE },
  });
  const comparison = report.comparison!;
  const committedEntries = new Map<string, BaselineEntry>(
    [...baselines.database.entries, ...baselines.provider.entries].map(
      (entry) => [entry.instanceKey, entry],
    ),
  );
  const updatedEntries = new Map<string, BaselineEntry>(
    [...updated.database.entries, ...updated.provider.entries].map((entry) => [
      entry.instanceKey,
      entry,
    ]),
  );
  expectedChange = {
    additions: comparison.additions.map(
      (finding) => updatedEntries.get(finding.instanceKey)!,
    ),
    removals: comparison.removals.map(
      (finding) => committedEntries.get(finding.instanceKey)!,
    ),
    renames: comparison.renames.map((rename) => ({
      previous: committedEntries.get(rename.previousInstanceKey)!,
      entry: updatedEntries.get(rename.currentInstanceKey)!,
    })),
  };
  expectedEntries = {
    database: updated.database.entries,
    provider: updated.provider.entries,
  };
  const manifest = await readManifest(baseRoot);
  const serializedDatabase = serializeArchitectureBaseline(updated.database);
  const serializedProvider = serializeArchitectureBaseline(updated.provider);
  expectedArtifacts = (manifest.v2Artifacts as ArtifactReference[]).map(
    (reference) => {
      if (reference.path === V2_DATABASE_PATH) {
        return { ...reference, sha256: sha256(serializedDatabase) };
      }
      if (reference.path === V2_PROVIDER_PATH) {
        return { ...reference, sha256: sha256(serializedProvider) };
      }
      return reference;
    },
  );
  pendingRequest = {
    role: "baseline-change",
    maker: "",
    reviewer: "",
    result: "pending",
    reviewedCommit: headCommit,
    v1ManifestSha256: V1_MANIFEST_SHA256,
    v2Artifacts: expectedArtifacts,
    baselineAdditions: expectedChange.additions,
    baselineRemovals: expectedChange.removals,
    baselineRenames: expectedChange.renames,
  };
  acceptedSource = evidenceSource(acceptedEvidence(pendingRequest));
}, HEAVY_TIMEOUT_MS);

afterAll(async () => {
  await Promise.all(
    temporaryRoots
      .splice(0)
      .map((root) => rm(root, { recursive: true, force: true })),
  );
}, HEAVY_TIMEOUT_MS);

/** One synthetic database entry that no fixture entry can collide with. */
function anotherEntry(): Record<string, unknown> {
  return {
    schemaVersion: 1,
    ruleId: "DATABASE_BOUNDARY",
    domain: "database",
    sourcePath: "apps/review-fixture/extra.ts",
    line: 1,
    column: 1,
    evidenceKind: "static-import",
    importSpecifier: "@reading-advantage/db",
    resolvedTarget: "packages/db/src/index.ts",
    semanticKey: "f".repeat(64),
    instanceKey: "f".repeat(64),
    owner: OWNER,
    rationale: RATIONALE,
  };
}

/** Drops one record from whichever change array is not empty. */
function withoutOnePart(
  evidence: Record<string, unknown>,
): Record<string, unknown> {
  const additions = evidence.baselineAdditions as unknown[];
  const removals = evidence.baselineRemovals as unknown[];
  const renames = evidence.baselineRenames as unknown[];
  if (additions.length > 0) {
    return { ...evidence, baselineAdditions: additions.slice(1) };
  }
  if (removals.length > 0) {
    return { ...evidence, baselineRemovals: removals.slice(1) };
  }
  if (renames.length > 0) {
    return { ...evidence, baselineRenames: renames.slice(1) };
  }
  throw new Error("the fixture change is empty");
}

/** Creates one fixture with a committed baseline-change record and its evidence. */
async function createRecordedFixture(name: string): Promise<string> {
  const root = await cloneFixture(baseRoot, name);
  const manifest = await readManifest(root);
  const evidence = {
    ...acceptedEvidence(pendingRequest),
    v2Artifacts: manifest.v2Artifacts,
  };
  const source = evidenceSource(evidence);
  await writeEvidence(root, source);
  manifest.reviews = [
    {
      role: "baseline-change",
      reviewer: REVIEWER,
      result: "accepted",
      evidencePath: REQUEST_PATH,
      evidenceSha256: sha256(source),
      v1ManifestSha256: V1_MANIFEST_SHA256,
      v2Artifacts: manifest.v2Artifacts,
    },
  ];
  await writeManifest(root, manifest);
  commitFixture(root, "baseline change record");
  return root;
}

/** Adds one committed production file that imports the database package. */
async function addDatabaseImportFile(
  root: string,
  name: string,
): Promise<string> {
  await mkdir(resolve(root, "packages/db/src"), { recursive: true });
  await writeFile(
    resolve(root, "packages/db/package.json"),
    `${JSON.stringify({
      name: "@reading-advantage/db",
      exports: { ".": "./dist/index.js" },
    })}\n`,
    "utf8",
  );
  await writeFile(
    resolve(root, "packages/db/src/index.ts"),
    "export const users = 1;\n",
    "utf8",
  );
  const sourcePath = `apps/new-debt/${name}.ts`;
  await mkdir(resolve(root, "apps/new-debt"), { recursive: true });
  await writeFile(
    resolve(root, sourcePath),
    'import { users } from "@reading-advantage/db";\nexport const table = users;\n',
    "utf8",
  );
  commitFixture(root, "new database debt");
  const stderr: string[] = [];
  const exit = await runArchitecturePinRefreshCli(["--acknowledge"], root, {
    writeStdout: () => undefined,
    writeStderr: (value) => stderr.push(value),
  });
  expect(
    exit,
    `the pin refresh before the second preview must exit 0: stderr=${stderr.join("")}`,
  ).toBe(0);
  commitFixture(root, "refreshed pins");
  return sourcePath;
}

describe("baseline change write (spec 4, 5.2 and 7)", () => {
  it(
    "ac4_first_preview_writes_only_the_request",
    async () => {
      const root = await cloneFixture(baseRoot, "first-preview");
      const before = await readFourFiles(root);
      const stdout: string[] = [];
      const stderr: string[] = [];
      let exit: number | undefined;
      try {
        exit = await runArchitectureReconciliationCli(
          [
            "--policy",
            "v2",
            "--owner",
            OWNER,
            "--rationale",
            RATIONALE,
            "--review-evidence",
            REQUEST_PATH,
          ],
          root,
          {
            writeStdout: (value) => stdout.push(value),
            writeStderr: (value) => stderr.push(value),
          },
        );
      } catch {
        exit = undefined;
      }
      expect(exit, `the preview must exit 1: stderr=${stderr.join("")}`).toBe(1);
      const requestPath = resolve(root, REQUEST_PATH);
      expect(
        existsSync(requestPath),
        "the command must write the request file",
      ).toBe(true);
      const bytes = await readFile(requestPath, "utf8");
      const request = JSON.parse(bytes) as Record<string, unknown>;
      expect(request, "the request equals the computed change").toEqual(
        pendingRequest,
      );
      expect(
        bytes,
        "the request bytes are two-space JSON with one trailing newline",
      ).toBe(`${JSON.stringify(request, null, 2)}\n`);
      expect(
        await readFourFiles(root),
        "the four reconciliation documents stay byte-equal",
      ).toEqual(before);
      expect(
        runGit(root, ["status", "--porcelain", "--untracked-files=all"]),
        "the request file is the only new file",
      ).toBe(`?? ${REQUEST_PATH}\n`);
      const message = stderr.join("");
      expect(message, "standard error names the request path").toContain(
        REQUEST_PATH,
      );
      for (const [label, count] of [
        ["additions", (request.baselineAdditions as unknown[]).length],
        ["removals", (request.baselineRemovals as unknown[]).length],
        ["renames", (request.baselineRenames as unknown[]).length],
      ] as const) {
        expect(
          message,
          `standard error names ${label}=${count}: ${message}`,
        ).toMatch(new RegExp(`${label}=${count}(?!\\d)`));
      }
    },
    HEAVY_TIMEOUT_MS,
  );

  it(
    "ac5_row1_gate_refuses_the_change_without_a_record (guard, passes at HEAD)",
    async () => {
      const root = await cloneFixture(baseRoot, "gate-no-path");
      const before = await readFourFiles(root);
      const preview = await previewWithoutEvidence(root);
      expect(
        stagedManifest(preview).reviews,
        "a preview without evidence stages an empty reviews list",
      ).toEqual([]);
      const message = await rejectionMessage(() => applyPreview(preview));
      expect(message, "the present gate text must refuse the write").toBe(
        GATE_MESSAGE,
      );
      expect(
        await readFourFiles(root),
        "the four reconciliation documents stay byte-equal",
      ).toEqual(before);
    },
    HEAVY_TIMEOUT_MS,
  );

  it(
    "ac5_row1_gate_refuses_a_missing_evidence_file",
    async () => {
      const root = await cloneFixture(baseRoot, "gate-missing-file");
      const before = await readFourFiles(root);
      const preview = await previewWithEvidence(root, REQUEST_PATH);
      expect(
        (preview as { reviewRequest?: unknown }).reviewRequest,
        "a change with no evidence file returns the request",
      ).toBeDefined();
      expect(
        stagedManifest(preview).reviews,
        "a change with no evidence stages an empty reviews list",
      ).toEqual([]);
      const message = await rejectionMessage(() =>
        applyPreview(preview, REQUEST_PATH),
      );
      expect(message, "the present gate text must refuse the write").toBe(
        GATE_MESSAGE,
      );
      expect(
        await readFourFiles(root),
        "the four reconciliation documents stay byte-equal",
      ).toEqual(before);
    },
    HEAVY_TIMEOUT_MS,
  );

  it.each([
    "docs/notes.json",
    "packages/architecture-enforcement/src/config/reviews/Architecture_Review.json",
    "packages/architecture-enforcement/src/config/reviews/../reviews/architecture_review_record_format_20261223.json",
    "/tmp/architecture_review_record_format_20261223.json",
    "measure/tracks/architecture_review_record_format_20261223/reviews/baseline-change.json",
  ])(
    "ac5_row2_path_outside_the_rule_is_refused (%s)",
    async (path) => {
      const root = await cloneFixture(baseRoot, "row2");
      const before = await readFourFiles(root);
      const message = await rejectionMessage(async () => {
        const options = {
          repoRoot: root,
          policyVersion: "v2",
          reviewEvidencePath: path,
        } as unknown as PreviewArchitectureReconciliationOptions;
        await previewArchitectureReconciliation(options);
      });
      expect(message, "the path rule must refuse the path").toBe(
        `Review evidence path is not allowed: ${path}`,
      );
      expect(
        await readFourFiles(root),
        "the four reconciliation documents stay byte-equal",
      ).toEqual(before);
    },
    HEAVY_TIMEOUT_MS,
  );

  it.each([
    {
      label: "row3_result_not_accepted",
      expected: NOT_ACCEPTED,
      evidence: (request: Record<string, unknown>) => ({
        ...acceptedEvidence(request),
        result: "pending",
      }),
    },
    {
      label: "row3_format_not_exact",
      expected: FORMAT_NOT_EXACT,
      evidence: (request: Record<string, unknown>) => ({
        ...acceptedEvidence(request),
        extra: true,
      }),
    },
    {
      label: "row4_maker_is_reviewer",
      expected: MAKER_IS_REVIEWER,
      evidence: (request: Record<string, unknown>) => ({
        ...acceptedEvidence(request),
        maker: REVIEWER,
      }),
    },
    {
      label: "row5_reviewed_commit_is_not_head",
      expected: OTHER_COMMIT,
      evidence: (request: Record<string, unknown>) => ({
        ...acceptedEvidence(request),
        reviewedCommit: "b".repeat(40),
      }),
    },
    {
      label: "row6_another_change",
      expected: OTHER_CHANGE,
      evidence: (request: Record<string, unknown>) => ({
        ...acceptedEvidence(request),
        baselineAdditions: [
          ...(request.baselineAdditions as unknown[]),
          anotherEntry(),
        ],
      }),
    },
    {
      label: "row6_a_part_of_the_change",
      expected: OTHER_CHANGE,
      evidence: (request: Record<string, unknown>) =>
        withoutOnePart(acceptedEvidence(request)),
    },
    {
      label: "row6_other_artifacts",
      expected: OTHER_CHANGE,
      evidence: (request: Record<string, unknown>) => ({
        ...acceptedEvidence(request),
        v2Artifacts: [...(request.v2Artifacts as unknown[])].reverse(),
      }),
    },
  ])(
    "ac5_$label",
    async ({ expected, evidence }) => {
      const root = await cloneFixture(baseRoot, "row");
      await writeEvidence(root, evidenceSource(evidence(pendingRequest)));
      const before = await readFourFiles(root);
      const message = await rejectionMessage(() =>
        previewWithEvidence(root, REQUEST_PATH),
      );
      expect(
        message,
        `the exact refusal text must match: message=${message}`,
      ).toBe(expected);
      expect(
        await readFourFiles(root),
        "the four reconciliation documents stay byte-equal",
      ).toEqual(before);
    },
    HEAVY_TIMEOUT_MS,
  );

  it.each([
    {
      label: "result_before_format_and_row4",
      expected: NOT_ACCEPTED,
      evidence: (request: Record<string, unknown>) => ({
        ...acceptedEvidence(request),
        result: "pending",
        extra: true,
        maker: REVIEWER,
      }),
    },
    {
      label: "format_before_row4",
      expected: FORMAT_NOT_EXACT,
      evidence: (request: Record<string, unknown>) => ({
        ...acceptedEvidence(request),
        extra: true,
        maker: REVIEWER,
      }),
    },
    {
      label: "row4_before_row5_and_row6",
      expected: MAKER_IS_REVIEWER,
      evidence: (request: Record<string, unknown>) => ({
        ...acceptedEvidence(request),
        maker: REVIEWER,
        reviewedCommit: "b".repeat(40),
        baselineAdditions: [
          ...(request.baselineAdditions as unknown[]),
          anotherEntry(),
        ],
      }),
    },
    {
      label: "row5_before_row6",
      expected: OTHER_COMMIT,
      evidence: (request: Record<string, unknown>) => ({
        ...acceptedEvidence(request),
        reviewedCommit: "b".repeat(40),
        baselineAdditions: [
          ...(request.baselineAdditions as unknown[]),
          anotherEntry(),
        ],
      }),
    },
  ])(
    "ac5_check_order_$label",
    async ({ expected, evidence }) => {
      const root = await cloneFixture(baseRoot, "order");
      await writeEvidence(root, evidenceSource(evidence(pendingRequest)));
      const message = await rejectionMessage(() =>
        previewWithEvidence(root, REQUEST_PATH),
      );
      expect(
        message,
        `the first failing check must win: message=${message}`,
      ).toBe(expected);
    },
    HEAVY_TIMEOUT_MS,
  );

  it(
    "ac5_row3_preview_refuses_non_json_evidence",
    async () => {
      const root = await cloneFixture(baseRoot, "non-json");
      await writeEvidence(root, "not-json\n");
      const message = await rejectionMessage(() =>
        previewWithEvidence(root, REQUEST_PATH),
      );
      expect(message, "non-JSON evidence bytes must be refused").toBe(
        FORMAT_NOT_EXACT,
      );
    },
    HEAVY_TIMEOUT_MS,
  );

  it.each([
    { label: "raw_byte", build: evidenceSourceWithRawByte },
    { label: "bom", build: evidenceSourceWithBom },
  ])(
    "ac5_row3_preview_refuses_inexact_utf8_$label",
    async ({ label, build }) => {
      const root = await cloneFixture(baseRoot, `utf8-${label}`);
      await writeEvidenceBytes(root, build(acceptedEvidence(pendingRequest)));
      const before = await readFourFiles(root);
      const message = await rejectionMessage(() =>
        previewWithEvidence(root, REQUEST_PATH),
      );
      expect(
        message,
        `the format refusal must match: message=${message}`,
      ).toBe(FORMAT_NOT_EXACT);
      expect(
        await readFourFiles(root),
        "the four reconciliation documents stay byte-equal",
      ).toEqual(before);
    },
    HEAVY_TIMEOUT_MS,
  );

  it(
    "ac5_row7_changed_evidence_between_preview_and_write",
    async () => {
      const root = await cloneFixture(baseRoot, "row7");
      await writeEvidence(root, acceptedSource);
      const preview = await previewWithEvidence(root, REQUEST_PATH);
      expect(
        stagedManifest(preview).reviews,
        "accepted evidence stages exactly one record",
      ).toHaveLength(1);
      await writeEvidence(
        root,
        evidenceSource({
          ...acceptedEvidence(pendingRequest),
          result: "pending",
        }),
      );
      const before = await readFourFiles(root);
      const message = await rejectionMessage(() =>
        applyPreview(preview, REQUEST_PATH),
      );
      expect(
        [
          PLAN_HASH_MESSAGE,
          NOT_ACCEPTED,
          FORMAT_NOT_EXACT,
          MAKER_IS_REVIEWER,
          OTHER_COMMIT,
          OTHER_CHANGE,
        ],
        `the changed evidence must refuse the write: message=${message}`,
      ).toContain(message);
      expect(
        await readFourFiles(root),
        "the four reconciliation documents stay byte-equal",
      ).toEqual(before);
    },
    HEAVY_TIMEOUT_MS,
  );

  it(
    "ac6_write_commits_the_record",
    async () => {
      const root = await cloneFixture(baseRoot, "ac6");
      await writeEvidence(root, acceptedSource);
      const preview = await previewWithEvidence(root, REQUEST_PATH);
      const outcome = await applyPreview(preview, REQUEST_PATH);
      expect(outcome.state, "the acknowledged write must commit").toBe(
        "committed",
      );
      const manifest = await readManifest(root);
      expect(
        manifest.reviews,
        "the written manifest holds exactly one record",
      ).toHaveLength(1);
      const record = (manifest.reviews as Record<string, unknown>[])[0]!;
      expect(
        Object.keys(record),
        "the record fields follow the spec table order",
      ).toEqual([
        "role",
        "reviewer",
        "result",
        "evidencePath",
        "evidenceSha256",
        "v1ManifestSha256",
        "v2Artifacts",
      ]);
      expect(record.role).toBe("baseline-change");
      expect(record.reviewer).toBe(REVIEWER);
      expect(record.result).toBe("accepted");
      expect(record.evidencePath).toBe(REQUEST_PATH);
      expect(record.evidenceSha256).toBe(
        sha256(await readFile(resolve(root, REQUEST_PATH), "utf8")),
      );
      expect(record.v1ManifestSha256).toBe(V1_MANIFEST_SHA256);
      expect(record.v2Artifacts).toEqual(expectedArtifacts);
      expect(
        manifest.acceptance,
        "the write keeps the candidate lifecycle",
      ).toEqual({ status: "candidate", defaultPolicy: "v1" });
      const validation = validateAnalyzerReconciliationManifestV2Sync({
        repoRoot: root,
        manifest,
      });
      expect(
        validation.valid,
        `the written manifest must validate: errors=${JSON.stringify(validation.errors ?? [])}`,
      ).toBe(true);
      expect(
        JSON.parse(await readFile(resolve(root, V2_DATABASE_PATH), "utf8"))
          .entries,
        "the first write brings the database list to the fixture sources",
      ).toEqual(expectedEntries.database);
      expect(
        JSON.parse(await readFile(resolve(root, V2_PROVIDER_PATH), "utf8"))
          .entries,
        "the first write brings the provider list to the fixture sources",
      ).toEqual(expectedEntries.provider);
      commitFixture(root, "reviewed baseline change");
      expect(
        runGit(root, ["status", "--porcelain"]),
        "the four documents and the evidence file are committed",
      ).toBe("");
    },
    HEAVY_TIMEOUT_MS,
  );

  it(
    "ac4_empty_change_keeps_the_record_and_reads_no_evidence",
    async () => {
      const root = await cloneFixture(baseRoot, "empty-change");
      await writeEvidence(root, acceptedSource);
      const firstPreview = await previewWithEvidence(root, REQUEST_PATH);
      const outcome = await applyPreview(firstPreview, REQUEST_PATH);
      expect(outcome.state, "the first write must commit").toBe("committed");
      const manifest = await readManifest(root);
      const record = (manifest.reviews as Record<string, unknown>[])[0]!;
      await writeEvidence(root, "not-json\n", SECOND_REQUEST_PATH);
      const emptyPreview = await previewWithEvidence(root, SECOND_REQUEST_PATH);
      expect(
        (emptyPreview as { reviewRequest?: unknown }).reviewRequest,
        "an empty change needs no review request",
      ).toBeUndefined();
      expect(
        stagedManifest(emptyPreview).reviews,
        "an empty change keeps the committed record",
      ).toEqual([record]);
    },
    HEAVY_TIMEOUT_MS,
  );

  it(
    "ac7_pin_refresh_after_a_source_change_keeps_the_record",
    async () => {
      const root = await createRecordedFixture("ac7");
      await writeFile(
        resolve(root, "apps/example/src/later.ts"),
        "export const later = 1;\n",
        "utf8",
      );
      commitFixture(root, "later source");
      const recordBefore = (await readManifest(root)).reviews;
      const stderr: string[] = [];
      const exit = await runArchitecturePinRefreshCli(["--acknowledge"], root, {
        writeStdout: () => undefined,
        writeStderr: (value) => stderr.push(value),
      });
      expect(
        exit,
        `the acknowledged pin refresh must exit 0: stderr=${stderr.join("")}`,
      ).toBe(0);
      expect(
        (await readManifest(root)).reviews,
        "the pin refresh keeps the record",
      ).toEqual(recordBefore);
    },
    HEAVY_TIMEOUT_MS,
  );

  it(
    "ac8_second_change_without_evidence_is_refused",
    async () => {
      const root = await createRecordedFixture("ac8-none");
      await addDatabaseImportFile(root, "none");
      const preview = await previewWithoutEvidence(root);
      expect(
        (preview as { reviewRequest?: unknown }).reviewRequest,
        "a second change with no evidence returns a new request",
      ).toBeDefined();
      expect(
        stagedManifest(preview).reviews,
        "a second change with no evidence stages an empty reviews list",
      ).toEqual([]);
      const message = await rejectionMessage(() => applyPreview(preview));
      expect(message, "the gate must refuse the unreviewed write").toBe(
        GATE_MESSAGE,
      );
    },
    HEAVY_TIMEOUT_MS,
  );

  it(
    "ac8_second_change_with_the_old_evidence_is_refused",
    async () => {
      const root = await createRecordedFixture("ac8-old");
      await addDatabaseImportFile(root, "old");
      const message = await rejectionMessage(() =>
        previewWithEvidence(root, REQUEST_PATH),
      );
      expect(
        message,
        `the old evidence names another commit: message=${message}`,
      ).toBe(OTHER_COMMIT);
    },
    HEAVY_TIMEOUT_MS,
  );

  it(
    "ac8_second_change_with_new_evidence_replaces_the_record",
    async () => {
      const root = await createRecordedFixture("ac8-new");
      const oldSource = await readFile(resolve(root, REQUEST_PATH), "utf8");
      await addDatabaseImportFile(root, "new");
      const firstPreview = await previewWithEvidence(root, SECOND_REQUEST_PATH);
      const request = (
        firstPreview as { reviewRequest?: Record<string, unknown> }
      ).reviewRequest;
      expect(request, "the second change returns a new request").toBeDefined();
      await writeEvidence(
        root,
        evidenceSource(acceptedEvidence(request!, NEXT_REVIEWER)),
        SECOND_REQUEST_PATH,
      );
      const secondPreview = await previewWithEvidence(root, SECOND_REQUEST_PATH);
      const records = stagedManifest(secondPreview).reviews as Record<
        string,
        unknown
      >[];
      expect(records, "the staged manifest holds one new record").toHaveLength(
        1,
      );
      expect(records[0]!.reviewer, "the new record replaces the old one").toBe(
        NEXT_REVIEWER,
      );
      const outcome = await applyPreview(secondPreview, SECOND_REQUEST_PATH);
      expect(outcome.state, "the reviewed second write must commit").toBe(
        "committed",
      );
      const manifest = await readManifest(root);
      const committed = manifest.reviews as Record<string, unknown>[];
      expect(committed, "the manifest holds one record").toHaveLength(1);
      expect(committed[0]!.reviewer).toBe(NEXT_REVIEWER);
      expect(
        await readFile(resolve(root, REQUEST_PATH), "utf8"),
        "the old evidence file stays unchanged as history",
      ).toBe(oldSource);
      expect(
        existsSync(resolve(root, SECOND_REQUEST_PATH)),
        "the new evidence file is written",
      ).toBe(true);
    },
    HEAVY_TIMEOUT_MS,
  );

  it(
    "ac8_import_spelling_change_is_a_stated_limit (guard, passes at HEAD)",
    async () => {
      const root = await createRecordedFixture("spelling");
      await addDatabaseImportFile(root, "spelling");
      const firstPreview = await previewWithEvidence(root, SECOND_REQUEST_PATH);
      const request = (
        firstPreview as { reviewRequest?: Record<string, unknown> }
      ).reviewRequest;
      expect(request, "the second change returns a review request").toBeDefined();
      await writeEvidence(
        root,
        evidenceSource(acceptedEvidence(request!, NEXT_REVIEWER)),
        SECOND_REQUEST_PATH,
      );
      const secondPreview = await previewWithEvidence(root, SECOND_REQUEST_PATH);
      const outcome = await applyPreview(secondPreview, SECOND_REQUEST_PATH);
      expect(outcome.state, "the reviewed second write must commit").toBe(
        "committed",
      );
      commitFixture(root, "reviewed baseline change");
      const record = (
        (await readManifest(root)).reviews as Record<string, unknown>[]
      )[0]!;
      const sourcePath = resolve(root, "apps/new-debt/spelling.ts");
      const original = await readFile(sourcePath, "utf8");
      const changed = original.replace(
        '"@reading-advantage/db"',
        '"../../packages/db/src/index.js"',
      );
      expect(changed, "the fixture import must change").not.toBe(original);
      await writeFile(sourcePath, changed, "utf8");
      commitFixture(root, "spelling change");
      const stderr: string[] = [];
      const refresh = await runArchitecturePinRefreshCli(
        ["--acknowledge"],
        root,
        {
          writeStdout: () => undefined,
          writeStderr: (value) => stderr.push(value),
        },
      );
      expect(
        refresh,
        `the acknowledged pin refresh must exit 0: stderr=${stderr.join("")}`,
      ).toBe(0);
      commitFixture(root, "pins");
      const checkStdout: string[] = [];
      const checkStderr: string[] = [];
      const check = await mainArchitectureCheckCli(["--policy", "v2"], root, {
        writeStdout: (value) => checkStdout.push(value),
        writeStderr: (value) => checkStderr.push(value),
      });
      expect(
        check,
        `the check passes after the pin refresh and sees no addition, removal or rename: stdout=${checkStdout.join("")} stderr=${checkStderr.join("")}`,
      ).toBe(0);
      const before = await readFourFiles(root);
      const preview = await previewWithEvidence(root, SECOND_REQUEST_PATH);
      expect(
        (preview as { reviewRequest?: unknown }).reviewRequest,
        "the spelling change returns no review request",
      ).toBeUndefined();
      expect(
        stagedManifest(preview).reviews,
        "the preview keeps the old record",
      ).toEqual([record]);
      const failure = await applyPreview(preview, SECOND_REQUEST_PATH).then(
        () => undefined,
        (error: unknown) => error,
      );
      expect(
        failure,
        "the acknowledged write must not commit",
      ).toBeInstanceOf(RepositoryFileTransactionFailure);
      expect(
        (failure as RepositoryFileTransactionFailure).primaryError,
        "the old record binding must be the cause",
      ).toHaveProperty(
        "message",
        expect.stringContaining(
          "Committed v2 manifest is invalid: Baseline change review record is invalid",
        ),
      );
      expect(
        await readFourFiles(root),
        "the four reconciliation documents stay byte-equal",
      ).toEqual(before);
    },
    HEAVY_TIMEOUT_MS,
  );

  it(
    "ac2_row8_architecture_check_exits_2_after_the_commit",
    async () => {
      const root = await createRecordedFixture("row8");
      const dependencies = {
        writeStdout: () => undefined,
        writeStderr: () => undefined,
      };
      const present = await mainArchitectureCheckCli(
        ["--policy", "v2"],
        root,
        dependencies,
      );
      expect(
        present,
        "the committed record must pass the manifest check",
      ).toBe(1);
      const evidencePath = resolve(root, REQUEST_PATH);
      const original = await readFile(evidencePath, "utf8");
      await rm(evidencePath);
      const missing = await mainArchitectureCheckCli(
        ["--policy", "v2"],
        root,
        dependencies,
      );
      expect(
        missing,
        "a missing evidence file must exit 2",
      ).toBe(2);
      await writeEvidence(root, `${original} `);
      const changed = await mainArchitectureCheckCli(
        ["--policy", "v2"],
        root,
        dependencies,
      );
      expect(changed, "a changed evidence file must exit 2").toBe(2);
    },
    HEAVY_TIMEOUT_MS,
  );
});

describe("reconcile CLI review evidence option (spec 5.3)", () => {
  it("cli_parses_the_review_evidence_option", () => {
    let parsed: Record<string, unknown> | undefined;
    try {
      parsed = parseArchitectureReconciliationArguments(
        ["--review-evidence", REQUEST_PATH],
        "/cwd",
        () => "/repo",
      ) as unknown as Record<string, unknown>;
    } catch {
      parsed = undefined;
    }
    expect(
      parsed?.reviewEvidencePath,
      "the parser must carry the review evidence path",
    ).toBe(REQUEST_PATH);
  });

  it("cli_refuses_a_missing_review_evidence_value", () => {
    let message = "";
    try {
      parseArchitectureReconciliationArguments(
        ["--review-evidence"],
        "/cwd",
        () => "/repo",
      );
    } catch (error) {
      message = error instanceof Error ? error.message : String(error);
    }
    expect(message, "a missing value must be an error").not.toBe("");
    expect(message, "the option must be known, not unsupported").not.toMatch(
      /Unsupported/,
    );
  });

  it("cli_refuses_a_flag_as_the_review_evidence_value", () => {
    for (const args of [
      ["--review-evidence", "--acknowledge", "--review-evidence", REQUEST_PATH],
      ["--review-evidence", "--owner", "x"],
    ]) {
      let message = "";
      try {
        parseArchitectureReconciliationArguments(args, "/cwd", () => "/repo");
      } catch (error) {
        message = error instanceof Error ? error.message : String(error);
      }
      expect(
        message,
        `a flag after the option is a missing value: args=${args.join(" ")}`,
      ).toBe("--review-evidence requires a path");
    }
  });

  it("cli_keeps_three_argument_calls_without_the_option (guard, passes at HEAD)", async () => {
    const dependencies = commandDependencies();
    await runCli(["--policy", "v2"], dependencies.values);
    expect(
      dependencies.mocks.preview,
      "the preview gets exactly three arguments without the option",
    ).toHaveBeenCalledWith("/repo", "v2", undefined);
    await runCli(
      ["--acknowledge", "--expected-plan-hash", PLAN_HASH],
      dependencies.values,
    );
    expect(
      dependencies.mocks.apply,
      "the apply gets exactly three arguments without the option",
    ).toHaveBeenCalledWith(expect.any(Object), PLAN_HASH, undefined);
  });

  it("cli_passes_the_path_to_preview_and_apply", async () => {
    const dependencies = commandDependencies();
    await runCli(["--review-evidence", REQUEST_PATH], dependencies.values);
    expect(
      dependencies.mocks.preview,
      "the preview gets the path as its fourth argument",
    ).toHaveBeenCalledWith("/repo", undefined, undefined, REQUEST_PATH);
    await runCli(
      [
        "--acknowledge",
        "--expected-plan-hash",
        PLAN_HASH,
        "--review-evidence",
        REQUEST_PATH,
      ],
      dependencies.values,
    );
    expect(
      dependencies.mocks.apply,
      "the apply gets the path as its fourth argument",
    ).toHaveBeenCalledWith(
      expect.any(Object),
      PLAN_HASH,
      undefined,
      REQUEST_PATH,
    );
  });

  it("cli_writes_the_request_only_under_the_three_conditions", async () => {
    const request = cliRequestFixture();
    const written = commandDependencies({ reviewRequest: request });
    const exit = await runCli(
      ["--review-evidence", REQUEST_PATH],
      written.values,
    );
    expect(exit, "the preview still exits 1").toBe(1);
    expect(
      written.writes,
      "no acknowledge, a path, and a request write the exact bytes",
    ).toEqual([
      ["/repo", REQUEST_PATH, `${JSON.stringify(request, null, 2)}\n`],
    ]);
    const message = written.stderr.join("");
    expect(message, "standard error names the path").toContain(REQUEST_PATH);
    for (const [label, count] of [
      ["additions", 2],
      ["removals", 1],
      ["renames", 3],
    ] as const) {
      expect(
        message,
        `standard error names ${label}=${count}: ${message}`,
      ).toMatch(new RegExp(`${label}=${count}(?!\\d)`));
    }
    for (const [label, total] of [
      ["additions", 7],
      ["removals", 5],
      ["renames", 9],
    ] as const) {
      expect(
        message,
        `standard error names the change, not the v1 total ${label}=${total}: ${message}`,
      ).not.toMatch(new RegExp(`${label}=${total}(?!\\d)`));
    }

    const acknowledged = commandDependencies({ reviewRequest: request });
    await runCli(
      [
        "--acknowledge",
        "--expected-plan-hash",
        PLAN_HASH,
        "--review-evidence",
        REQUEST_PATH,
      ],
      acknowledged.values,
    );
    expect(
      acknowledged.writes,
      "an acknowledged run writes no request",
    ).toEqual([]);

    const noPath = commandDependencies({ reviewRequest: request });
    await runCli([], noPath.values);
    expect(noPath.writes, "a run without the option writes no request").toEqual(
      [],
    );
    expect(
      noPath.stderr.join(""),
      "the present preview text stays without the option",
    ).toBe(PRESENT_PREVIEW_TEXT);

    const noRequest = commandDependencies();
    await runCli(["--review-evidence", REQUEST_PATH], noRequest.values);
    expect(
      noRequest.writes,
      "a preview without a request writes no request file",
    ).toEqual([]);
    expect(
      noRequest.stderr.join(""),
      "the present preview text stays without a request",
    ).toBe(PRESENT_PREVIEW_TEXT);
  });

  it("cli_default_write_review_request_uses_wx_and_creates_the_folder", async () => {
    const root = await mkdtemp(join(tmpdir(), "architecture-default-write-"));
    temporaryRoots.push(root);
    const request = cliRequestFixture();
    const dependencies = {
      preview: async () =>
        previewFixture(request) as unknown as ArchitectureReconciliationPreview,
      discoverRepositoryRoot: () => root,
      writeStdout: () => undefined,
      writeStderr: () => undefined,
    };
    const requestPath = resolve(root, REQUEST_PATH);
    await mkdir(dirname(requestPath), { recursive: true });
    await writeFile(requestPath, "sentinel bytes\n", "utf8");
    const message = await rejectionMessage(() =>
      runArchitectureReconciliationCli(
        ["--review-evidence", REQUEST_PATH],
        root,
        dependencies,
      ),
    );
    expect(
      message,
      "the default write must not replace an existing file",
    ).toMatch(/EEXIST|exist/i);
    expect(
      await readFile(requestPath, "utf8"),
      "the present bytes stay",
    ).toBe("sentinel bytes\n");
    await rm(dirname(requestPath), { recursive: true, force: true });
    const exit = await runArchitectureReconciliationCli(
      ["--review-evidence", REQUEST_PATH],
      root,
      dependencies,
    );
    expect(exit, "the preview still exits 1").toBe(1);
    expect(
      await readFile(requestPath, "utf8"),
      "the default write makes the missing folder and the exact bytes",
    ).toBe(`${JSON.stringify(request, null, 2)}\n`);
  });
});

/** Creates a pending request fixture with distinct array lengths. */
function cliRequestFixture(): Record<string, unknown> {
  return {
    role: "baseline-change",
    maker: "",
    reviewer: "",
    result: "pending",
    reviewedCommit: "a".repeat(40),
    v1ManifestSha256: V1_MANIFEST_SHA256,
    v2Artifacts: [
      { path: V2_OWNERSHIP_PATH, sha256: "1".repeat(64) },
      { path: V2_DATABASE_PATH, sha256: "2".repeat(64) },
      { path: V2_PROVIDER_PATH, sha256: "3".repeat(64) },
    ],
    baselineAdditions: [
      { instanceKey: "4".repeat(64) },
      { instanceKey: "5".repeat(64) },
    ],
    baselineRemovals: [{ instanceKey: "6".repeat(64) }],
    baselineRenames: [
      {
        previous: { instanceKey: "7".repeat(64) },
        entry: { instanceKey: "8".repeat(64) },
      },
      {
        previous: { instanceKey: "9".repeat(64) },
        entry: { instanceKey: "a".repeat(64) },
      },
      {
        previous: { instanceKey: "b".repeat(64) },
        entry: { instanceKey: "c".repeat(64) },
      },
    ],
  };
}

/** Creates one minimal preview fixture for command rows. */
function previewFixture(
  reviewRequest?: Record<string, unknown>,
): Record<string, unknown> {
  return {
    schemaVersion: 1,
    reconciliationPlanHash: PLAN_HASH,
    manifestHash: "b".repeat(64),
    analyzerImplementationTreeHash: "d".repeat(64),
    reconciliationImplementationTreeHash: "f".repeat(64),
    architectureInputSnapshotHash: "e".repeat(64),
    transactionPlan: {
      schemaVersion: 1,
      repoRoot: "/repo",
      replacements: [],
      planHash: "c".repeat(64),
    },
    summary: {
      schemaVersion: 1,
      reconciliationPlanHash: PLAN_HASH,
      manifestHash: "b".repeat(64),
      transactionPlanHash: "c".repeat(64),
      analyzerImplementationTreeHash: "d".repeat(64),
      reconciliationImplementationTreeHash: "f".repeat(64),
      architectureInputSnapshotHash: "e".repeat(64),
      beforeFileHashes: {
        ownershipMap: "1".repeat(64),
        databaseBaseline: "2".repeat(64),
        providerBaseline: "3".repeat(64),
      },
      proposedFileHashes: {
        ownershipMap: "4".repeat(64),
        databaseBaseline: "5".repeat(64),
        providerBaseline: "6".repeat(64),
      },
      rulesetHashes: { database: "7".repeat(64), provider: "8".repeat(64) },
      exactExceptionPairs: [],
      counts: {
        databaseEntries: 1,
        providerEntries: 1,
        productionAdditions: 7,
        exactExceptionAdditions: 0,
        coveredTestFindings: 0,
        removals: 5,
        renames: 9,
      },
    },
    ...(reviewRequest ? { reviewRequest } : {}),
  };
}

/** Creates injected command boundaries and captured output. */
function commandDependencies(
  options: { reviewRequest?: Record<string, unknown> } = {},
) {
  const stdout: string[] = [];
  const stderr: string[] = [];
  const writes: Array<[string, string, string]> = [];
  const preview = previewFixture(options.reviewRequest);
  const mocks = {
    apply: vi.fn(async () => ({
      summary: preview.summary,
      transactionOutcome: {
        state: "committed" as const,
        planHash: PLAN_HASH,
      },
    })),
    discoverRepositoryRoot: vi.fn(() => "/repo"),
    preview: vi.fn(async () => preview),
    writeReviewRequest: vi.fn(
      async (repoRoot: string, path: string, contents: string) => {
        writes.push([repoRoot, path, contents]);
      },
    ),
    writeStderr: (value: string) => stderr.push(value),
    writeStdout: (value: string) => stdout.push(value),
  };
  const values =
    mocks as unknown as Partial<ArchitectureReconciliationCliDependencies>;
  return { mocks, stderr, stdout, writes, values };
}

/** Runs the command and returns its exit code, or undefined on a throw. */
async function runCli(
  args: readonly string[],
  dependencies: Partial<ArchitectureReconciliationCliDependencies>,
): Promise<number | undefined> {
  try {
    return await runArchitectureReconciliationCli(args, "/repo", dependencies);
  } catch {
    return undefined;
  }
}
