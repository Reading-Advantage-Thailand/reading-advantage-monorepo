import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { isAbsolute, resolve } from "node:path";
import {
  analyzeArchitectureSources,
  type AnalyzeArchitectureSourcesOptions,
  type ArchitectureAnalysisResult,
} from "./analyzer.js";
import {
  computeRulesetHash,
  serializeArchitectureBaseline,
} from "./baseline.js";
import {
  architectureBaselineSchema,
  architectureConfigSchema,
  architectureFindingSchema,
  type ArchitectureBaseline,
  type ArchitectureConfig,
  type ArchitectureFinding,
  type BaselineEntry,
  type ExactException,
} from "./contracts.js";
import { selectArchitectureSourceFiles } from "./inventory.js";
import { createNodeRepositoryFileTransactionOperations } from "./node-file-transaction.js";
import {
  applyRepositoryFileTransaction,
  previewRepositoryFileTransaction,
  type ApplyRepositoryFileTransactionOptions,
  type RepositoryFileTransactionOperations,
  type RepositoryFileTransactionOutcome,
  type RepositoryFileTransactionPlan,
} from "./policy-update-transaction.js";
import {
  RECONCILIATION_DIRECT_REVIEW_PATH,
  RECONCILIATION_DENOMINATOR_DIFF_AUDIT_PATH,
  RECONCILIATION_MANIFEST_PATH,
  RECONCILIATION_REVIEW_EVIDENCE_PATHS,
  analyzerReconciliationManifestSchema,
  computeAnalyzerImplementationTreeSha256,
  computeReconciliationImplementationTreeSha256,
  hashAnalyzerReconciliationManifest,
  validateAnalyzerReconciliation,
  type AnalyzerReconciliationManifest,
  type AnalyzerReconciliationValidationSummary,
  type ValidateAnalyzerReconciliationInput,
} from "./reconciliation-manifest.js";
import type {
  ArchitectureBaselines,
  ArchitectureComparison,
} from "./ratchet.js";
import { compareStableStrings } from "./stable-order.js";
import type {
  ArchitecturePolicyStatus,
  ArchitecturePolicyVersion,
} from "./policy-selection.js";
import { selectArchitecturePolicy } from "./policy-selection.js";
import {
  applyArchitectureReconciliationForPolicy,
  V2_RECONCILIATION_DESTINATION_PATHS,
} from "./policy-write-guard.js";
import {
  loadWorkspaceModuleTargets,
  type WorkspaceModuleTargets,
} from "./workspace-resolution.js";
import { V1_ARTIFACT_BINDINGS } from "./v1-validation.js";
import {
  BASELINE_CHANGE_EVIDENCE_PATH_PATTERN,
  computeAnalyzerInputSnapshotWithOverlay,
  computeV2ManifestReviewSubjectSha256,
  decodeReviewEvidence,
  parseBaselineChangeReviewEvidence,
  validateAnalyzerReconciliationManifestV2,
  validateAnalyzerReconciliationManifestV2Sync,
  V2_TENANT_REGISTRY_EXCEPTION_ID,
  type BaselineChangeReviewEvidence,
} from "./v2-manifest-validation.js";
import { checkArchitectureRepository } from "./architecture-check.js";
import {
  createUpdatedArchitectureBaselines,
  type NewDebtReviewMetadata,
} from "./baseline-update.js";

/** Fixed version-controlled policy path participating in reconciliation. */
export const ARCHITECTURE_OWNERSHIP_MAP_PATH =
  "packages/architecture-enforcement/src/config/ownership-map.v1.json";

const SHA256_PATTERN = /^[a-f0-9]{64}$/;
const V1_MANIFEST_SHA256 =
  "4c95113cfff50d9e92f0770e1f18ef7d195dd50b5201f108e90990771ca46ec0";

/** Exact rule and test-file pair safe for preview output. */
export interface ArchitectureReconciliationExceptionPair {
  /** Architecture rule receiving the exact exception. */
  ruleId: string;
  /** Exact repository-relative test or fixture file. */
  sourcePath: string;
}

/** Secret-safe reconciliation counts derived from accepted validation. */
export interface ArchitectureReconciliationCounts {
  /** Final database baseline entry count. */
  databaseEntries: number;
  /** Final provider baseline entry count. */
  providerEntries: number;
  /** Independently accepted production additions. */
  productionAdditions: number;
  /** Independently accepted exact test exceptions. */
  exactExceptionAdditions: number;
  /** Analyzer findings covered by accepted exact exceptions. */
  coveredTestFindings: number;
  /** Historical findings removed by reconciliation; always zero. */
  removals: number;
  /** Historical findings reidentified as moves; always zero. */
  renames: number;
}

/** Secret-safe before and proposed hashes for the coordinated documents. */
export interface ArchitectureReconciliationFileHashes {
  /** Ownership-map file SHA-256. */
  ownershipMap: string;
  /** Database baseline file SHA-256. */
  databaseBaseline: string;
  /** Provider baseline file SHA-256. */
  providerBaseline: string;
}

/** Secret-safe summary intended for human or JSON preview output. */
export interface ArchitectureReconciliationSummary {
  /** Version of the summary contract. */
  schemaVersion: 1;
  /** Portable hash binding all reviewed reconciliation inputs and proposed files. */
  reconciliationPlanHash: string;
  /** Canonical accepted manifest hash. */
  manifestHash: string;
  /** Portable generic three-file transaction hash. */
  transactionPlanHash: string;
  /** Frozen analyzer implementation tree hash. */
  analyzerImplementationTreeHash: string;
  /** Frozen reconciliation implementation and test tree hash. */
  reconciliationImplementationTreeHash: string;
  /** Portable path-and-byte hash of every tracked analyzer input. */
  architectureInputSnapshotHash: string;
  /** Current coordinated file hashes observed by preview. */
  beforeFileHashes: ArchitectureReconciliationFileHashes;
  /** Proposed coordinated file hashes validated by preview. */
  proposedFileHashes: ArchitectureReconciliationFileHashes;
  /** Final ruleset hashes computed from the proposed policy. */
  rulesetHashes: { database: string; provider: string };
  /** Exact accepted exception pairs without source bodies or machine paths. */
  exactExceptionPairs: readonly ArchitectureReconciliationExceptionPair[];
  /** Accepted final counts. */
  counts: ArchitectureReconciliationCounts;
}

/** Difference between the committed list and the list that a write proposes. */
type BaselineChange = Pick<
  BaselineChangeReviewEvidence,
  "baselineAdditions" | "baselineRemovals" | "baselineRenames"
>;

/** Pending evidence file that a reviewer fills in before the write. */
export type BaselineChangeReviewRequest = Omit<
  BaselineChangeReviewEvidence,
  "result"
> & { result: "pending" };

/** Complete preview retained for exact acknowledged application. */
export interface ArchitectureReconciliationPreview {
  /** Version of the preview contract. */
  schemaVersion: 1;
  /** Portable wrapper hash required by apply. */
  reconciliationPlanHash: string;
  /** Canonical manifest hash observed during preview. */
  manifestHash: string;
  /** Analyzer implementation tree hash observed during preview. */
  analyzerImplementationTreeHash: string;
  /** Reconciliation implementation and test tree hash observed during preview. */
  reconciliationImplementationTreeHash: string;
  /** Tracked analyzer-input snapshot hash observed during preview. */
  architectureInputSnapshotHash: string;
  /** Exact generic transaction plan containing the validated replacement bytes. */
  transactionPlan: RepositoryFileTransactionPlan;
  /** Secret-safe review summary. */
  summary: ArchitectureReconciliationSummary;
  /** Policy explicitly used for this preview, when policy-aware v2 is active. */
  policyVersion?: ArchitecturePolicyVersion;
  /** Committed lifecycle status used by policy-aware v2. */
  policyStatus?: ArchitecturePolicyStatus;
  /** Request to review a change that has no evidence file yet. */
  reviewRequest?: BaselineChangeReviewRequest;
}

/** Replaceable orchestration boundaries used by production and isolated tests. */
export interface ArchitectureReconciliationDependencies {
  /** Filesystem adapter shared by preview reads and the transaction. */
  fileOperations: RepositoryFileTransactionOperations;
  /** Strictly parses fixed manifest bytes. */
  parseManifest(source: string): AnalyzerReconciliationManifest;
  /** Hashes the canonical parsed manifest. */
  hashManifest(manifest: AnalyzerReconciliationManifest): string;
  /** Selects the complete tracked source set analyzed by policy. */
  selectSourcePaths(
    repoRoot: string,
  ): readonly string[] | Promise<readonly string[]>;
  /** Selects all tracked source and resolution files bound by the input snapshot. */
  listArchitectureInputPaths(
    repoRoot: string,
    sourcePaths: readonly string[],
  ): readonly string[] | Promise<readonly string[]>;
  /** Loads exact workspace export targets used by analyzer resolution. */
  loadWorkspaceTargets(repoRoot: string): Promise<WorkspaceModuleTargets>;
  /** Runs the analyzer directly under the proposed policy. */
  analyzeSources(
    options: AnalyzeArchitectureSourcesOptions,
  ): Promise<ArchitectureAnalysisResult>;
  /** Computes the frozen analyzer implementation tree hash. */
  computeAnalyzerImplementationTreeHash(repoRoot: string): Promise<string>;
  /** Computes the reviewed reconciliation implementation and test tree hash. */
  computeReconciliationImplementationTreeHash(
    repoRoot: string,
  ): Promise<string>;
  /** Validates historical provenance and the complete proposed state. */
  validateReconciliation(
    input: ValidateAnalyzerReconciliationInput,
  ): AnalyzerReconciliationValidationSummary;
  /** Creates the mutation-free generic file transaction preview. */
  previewTransaction: typeof previewRepositoryFileTransaction;
  /** Applies the exact generic file transaction after wrapper validation. */
  applyTransaction: typeof applyRepositoryFileTransaction;
  /** Reads the commit id of HEAD, which review evidence must name. */
  readHeadCommit(repoRoot: string): string;
}

/** Inputs accepted by the mutation-free reconciliation preview. */
export interface PreviewArchitectureReconciliationOptions {
  /** Absolute repository root containing all fixed reconciliation inputs. */
  repoRoot: string;
  /** Optional policy selected by the caller for CLI compatibility. */
  policyVersion?: ArchitecturePolicyVersion;
  /** Optional dependency overrides used by isolated tests. */
  dependencies?: Partial<ArchitectureReconciliationDependencies>;
  /** Optional accountable owner and rationale for genuinely new entries. */
  newDebtMetadata?: NewDebtReviewMetadata;
  /** Repository path of the review evidence file of a v2 baseline change. */
  reviewEvidencePath?: string;
}

/** Inputs accepted by the explicitly acknowledged reconciliation apply. */
export interface ApplyArchitectureReconciliationOptions {
  /** Exact preview whose candidate bytes may be committed. */
  preview: ArchitectureReconciliationPreview;
  /** Explicit consent required before transaction staging. */
  acknowledge: boolean;
  /** Reviewed portable wrapper hash that must match the preview. */
  expectedReconciliationPlanHash: string;
  /** Optional dependency overrides used by isolated tests. */
  dependencies?: Partial<ArchitectureReconciliationDependencies>;
  /** Optional accountable owner and rationale for genuinely new entries. */
  newDebtMetadata?: NewDebtReviewMetadata;
  /** Repository path of the review evidence file of a v2 baseline change. */
  reviewEvidencePath?: string;
}

/** Result of applying or declining the exact reconciliation preview. */
export interface ArchitectureReconciliationApplyResult {
  /** Secret-safe summary of the exact reviewed candidate. */
  summary: ArchitectureReconciliationSummary;
  /** Generic transaction outcome, including committed cleanup warnings. */
  transactionOutcome: RepositoryFileTransactionOutcome;
}

/** Converts JSON-compatible data into deterministic key-sorted compact JSON. */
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
  return JSON.stringify(value);
}

/** Hashes exact UTF-8 text bytes with SHA-256. */
function textSha256(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

/** Hashes canonical JSON-compatible data with SHA-256. */
function canonicalSha256(value: unknown): string {
  return textSha256(canonicalJson(value));
}

/** Lists tracked resolver inputs in addition to the already selected source set. */
function listTrackedArchitectureInputPaths(
  repoRoot: string,
  sourcePaths: readonly string[],
): string[] {
  const stdout = execFileSync(
    "git",
    [
      "ls-files",
      "--",
      "package.json",
      "pnpm-workspace.yaml",
      ":(glob)tsconfig*.json",
      ":(glob)**/tsconfig*.json",
      ":(glob)packages/config/tsconfig/**/*.json",
      ":(glob)apps/*/package.json",
      ":(glob)integrations/*/package.json",
      ":(glob)packages/*/package.json",
      ":(glob)packages/integrations/*/package.json",
      ":(glob)services/*/package.json",
    ],
    { cwd: repoRoot, encoding: "utf8", maxBuffer: 16 * 1024 * 1024 },
  );
  return [
    ...new Set([...sourcePaths, ...stdout.split("\n").filter(Boolean)]),
  ].sort(compareStableStrings);
}

/** Reads the commit id of HEAD. */
function readHeadCommit(repoRoot: string): string {
  return execFileSync("git", ["rev-parse", "HEAD"], {
    cwd: repoRoot,
    encoding: "utf8",
  }).trim();
}

/** Resolves complete dependency defaults without allowing undefined functions. */
function resolveDependencies(
  overrides: Partial<ArchitectureReconciliationDependencies> | undefined,
): ArchitectureReconciliationDependencies {
  const fileOperations =
    overrides?.fileOperations ??
    createNodeRepositoryFileTransactionOperations();
  return {
    fileOperations,
    parseManifest:
      overrides?.parseManifest ??
      ((source) =>
        analyzerReconciliationManifestSchema.parse(JSON.parse(source))),
    hashManifest: overrides?.hashManifest ?? hashAnalyzerReconciliationManifest,
    selectSourcePaths:
      overrides?.selectSourcePaths ??
      ((repoRoot) => selectArchitectureSourceFiles({ repoRoot }, repoRoot)),
    listArchitectureInputPaths:
      overrides?.listArchitectureInputPaths ??
      listTrackedArchitectureInputPaths,
    loadWorkspaceTargets:
      overrides?.loadWorkspaceTargets ?? loadWorkspaceModuleTargets,
    analyzeSources: overrides?.analyzeSources ?? analyzeArchitectureSources,
    computeAnalyzerImplementationTreeHash:
      overrides?.computeAnalyzerImplementationTreeHash ??
      computeAnalyzerImplementationTreeSha256,
    computeReconciliationImplementationTreeHash:
      overrides?.computeReconciliationImplementationTreeHash ??
      computeReconciliationImplementationTreeSha256,
    validateReconciliation:
      overrides?.validateReconciliation ?? validateAnalyzerReconciliation,
    previewTransaction:
      overrides?.previewTransaction ?? previewRepositoryFileTransaction,
    applyTransaction:
      overrides?.applyTransaction ?? applyRepositoryFileTransaction,
    readHeadCommit: overrides?.readHeadCommit ?? readHeadCommit,
  };
}

/** Validates protected v1 bytes and the committed v2 manifest for one entrypoint. */
async function validateCommittedPolicyForReconciliation(
  repoRoot: string,
  policyVersion: ArchitecturePolicyVersion | undefined,
): Promise<{
  selection: ReturnType<typeof selectArchitecturePolicy>;
  hasCommittedPolicyArtifacts: boolean;
}> {
  const hasCommittedPolicyArtifacts =
    V1_ARTIFACT_BINDINGS.every((artifact) =>
      existsSync(resolve(repoRoot, artifact.path)),
    ) &&
    existsSync(resolve(repoRoot, "package.json")) &&
    existsSync(
      resolve(repoRoot, "packages/architecture-enforcement/src/analyzer.ts"),
    );
  const selection = selectArchitecturePolicy(
    policyVersion,
    hasCommittedPolicyArtifacts ? repoRoot : undefined,
    { validateCurrentState: false },
  );
  if (policyVersion === "v2" && !hasCommittedPolicyArtifacts) {
    throw new Error(
      "Policy-aware reconciliation requires the committed artifact family",
    );
  }
  if (hasCommittedPolicyArtifacts) {
    const manifestSource = await readRepositoryFile(
      repoRoot,
      "packages/architecture-enforcement/src/config/analyzer-reconciliation.v2.json",
      createNodeRepositoryFileTransactionOperations(),
    );
    const manifest = JSON.parse(manifestSource) as unknown;
    const validation =
      selection.policyVersion === "v2"
        ? await validateAnalyzerReconciliationManifestV2({
            repoRoot,
            manifest,
          })
        : validateAnalyzerReconciliationManifestV2Sync({
            repoRoot,
            manifest,
          });
    if (!validation.valid) {
      throw new Error(
        `V2 reconciliation manifest is invalid: ${validation.errors?.join("; ")}`,
      );
    }
  }
  return { selection, hasCommittedPolicyArtifacts };
}

/** Reads one fixed repository-relative file through the injected adapter. */
async function readRepositoryFile(
  repoRoot: string,
  repositoryPath: string,
  fileOperations: RepositoryFileTransactionOperations,
): Promise<string> {
  if (
    isAbsolute(repositoryPath) ||
    repositoryPath.includes("\\") ||
    repositoryPath
      .split("/")
      .some((segment) => segment === "." || segment === "..")
  ) {
    throw new Error(
      `Invalid repository-relative reconciliation path: ${repositoryPath}`,
    );
  }
  return fileOperations.readFile(resolve(repoRoot, repositoryPath));
}

/** Parses strict historical baseline bytes and verifies their domains. */
function parseHistoricalBaselines(
  databaseSource: string,
  providerSource: string,
): ArchitectureBaselines {
  const database = architectureBaselineSchema.parse(JSON.parse(databaseSource));
  const provider = architectureBaselineSchema.parse(JSON.parse(providerSource));
  if (database.domain !== "database" || provider.domain !== "provider") {
    throw new Error(
      "Historical reconciliation baselines declare incorrect domains",
    );
  }
  return { database, provider };
}

/** Returns the exact finding fields of one reviewed baseline entry. */
function findingFromEntry(entry: BaselineEntry): ArchitectureFinding {
  const { owner: _owner, rationale: _rationale, ...finding } = entry;
  return architectureFindingSchema.parse(finding);
}

/** Creates an exact, metadata-preserving proposed policy. */
function proposedConfig(
  currentConfig: ArchitectureConfig,
  manifest: AnalyzerReconciliationManifest,
): ArchitectureConfig {
  const additions = manifest.exactExceptionAdditions.map(
    (addition) => addition.exception,
  );
  const existingKeys = new Set(
    currentConfig.exactExceptions.map(
      (exception) => `${exception.ruleId}\0${exception.sourcePath}`,
    ),
  );
  for (const exception of additions) {
    const key = `${exception.ruleId}\0${exception.sourcePath}`;
    if (existingKeys.has(key)) {
      throw new Error(
        `Reconciliation exact exception already exists: ${exception.ruleId} ${exception.sourcePath}`,
      );
    }
    existingKeys.add(key);
  }
  return architectureConfigSchema.parse({
    ...currentConfig,
    exactExceptions: [...currentConfig.exactExceptions, ...additions],
  });
}

/** Compares complete finding arrays after canonical instance ordering. */
function assertExactFindingSet(
  actual: readonly ArchitectureFinding[],
  historicalBaselines: ArchitectureBaselines,
  manifest: AnalyzerReconciliationManifest,
): void {
  const expected = [
    ...historicalBaselines.database.entries.map(findingFromEntry),
    ...historicalBaselines.provider.entries.map(findingFromEntry),
    ...manifest.productionAdditions.map(findingFromEntry),
  ].sort((left, right) =>
    compareStableStrings(left.instanceKey, right.instanceKey),
  );
  const sortedActual = [...actual].sort((left, right) =>
    compareStableStrings(left.instanceKey, right.instanceKey),
  );
  if (
    new Set(expected.map((finding) => finding.instanceKey)).size !==
      expected.length ||
    canonicalJson(sortedActual) !== canonicalJson(expected)
  ) {
    throw new Error(
      "Current analyzer finding set does not exactly equal historical entries plus manifest production additions",
    );
  }
}

/** Constructs strict final baselines with exact preserved and reviewed metadata. */
function createFinalBaselines(
  config: ArchitectureConfig,
  historicalBaselines: ArchitectureBaselines,
  manifest: AnalyzerReconciliationManifest,
): ArchitectureBaselines {
  const createDomain = (
    domain: ArchitectureBaseline["domain"],
  ): ArchitectureBaseline =>
    architectureBaselineSchema.parse({
      schemaVersion: 1,
      domain,
      rulesetHash: computeRulesetHash(config, domain),
      entries: [
        ...historicalBaselines[domain].entries,
        ...manifest.productionAdditions.filter(
          (entry) => entry.domain === domain,
        ),
      ].sort((left, right) =>
        compareStableStrings(left.instanceKey, right.instanceKey),
      ),
    });
  return {
    database: createDomain("database"),
    provider: createDomain("provider"),
  };
}

/** Serializes a strict ownership map into deterministic pretty JSON. */
function serializeArchitectureConfig(config: ArchitectureConfig): string {
  return `${JSON.stringify(architectureConfigSchema.parse(config), null, 2)}\n`;
}

/** Computes the portable path-and-byte snapshot for all analyzer inputs. */
async function computeArchitectureInputSnapshot(
  repoRoot: string,
  inputPaths: readonly string[],
  fileOperations: RepositoryFileTransactionOperations,
): Promise<string> {
  const sortedPaths = [...new Set(inputPaths)].sort(compareStableStrings);
  const files = await Promise.all(
    sortedPaths.map(async (path) => ({
      path,
      sha256: textSha256(
        await readRepositoryFile(repoRoot, path, fileOperations),
      ),
    })),
  );
  return canonicalSha256(files);
}

/** Computes the portable wrapper hash over every reviewed reconciliation input. */
function computeReconciliationPlanHash(input: {
  manifestHash: string;
  transactionPlanHash: string;
  analyzerImplementationTreeHash: string;
  reconciliationImplementationTreeHash: string;
  architectureInputSnapshotHash: string;
}): string {
  for (const value of Object.values(input)) {
    if (!SHA256_PATTERN.test(value)) {
      throw new Error("Reconciliation plan inputs must be SHA-256 digests");
    }
  }
  return canonicalSha256({ schemaVersion: 1, ...input });
}

/** Selects named before or after hashes from the generic transaction plan. */
function transactionFileHashes(
  plan: RepositoryFileTransactionPlan,
  field: "afterHash" | "beforeHash",
): ArchitectureReconciliationFileHashes {
  const hashes = new Map(
    plan.replacements.map((replacement) => [
      replacement.id,
      replacement[field],
    ]),
  );
  const ownershipMap = hashes.get("ownership-map");
  const databaseBaseline = hashes.get("database-baseline");
  const providerBaseline = hashes.get("provider-baseline");
  if (!ownershipMap || !databaseBaseline || !providerBaseline) {
    throw new Error(
      "Reconciliation transaction is missing a required document hash",
    );
  }
  return { ownershipMap, databaseBaseline, providerBaseline };
}

/** Verifies that generic preview observed the exact bytes used to build the candidate. */
function assertTransactionObservedCurrentBytes(
  plan: RepositoryFileTransactionPlan,
  currentConfigSource: string,
  historicalDatabaseBaselineSource: string,
  historicalProviderBaselineSource: string,
): void {
  const observed = transactionFileHashes(plan, "beforeHash");
  const expected = {
    ownershipMap: textSha256(currentConfigSource),
    databaseBaseline: textSha256(historicalDatabaseBaselineSource),
    providerBaseline: textSha256(historicalProviderBaselineSource),
  };
  if (canonicalJson(observed) !== canonicalJson(expected)) {
    throw new Error(
      "Coordinated policy or baseline bytes changed while reconciliation preview was built",
    );
  }
}

/** Creates a secret-safe summary from validated state and exact plan hashes. */
function createSummary(input: {
  reconciliationPlanHash: string;
  manifestHash: string;
  transactionPlan: RepositoryFileTransactionPlan;
  analyzerImplementationTreeHash: string;
  reconciliationImplementationTreeHash: string;
  architectureInputSnapshotHash: string;
  validation: AnalyzerReconciliationValidationSummary;
  config: ArchitectureConfig;
  exactExceptions: readonly ExactException[];
  stagedDelta: { removals: number; renames: number };
}): ArchitectureReconciliationSummary {
  return {
    schemaVersion: 1,
    reconciliationPlanHash: input.reconciliationPlanHash,
    manifestHash: input.manifestHash,
    transactionPlanHash: input.transactionPlan.planHash,
    analyzerImplementationTreeHash: input.analyzerImplementationTreeHash,
    reconciliationImplementationTreeHash:
      input.reconciliationImplementationTreeHash,
    architectureInputSnapshotHash: input.architectureInputSnapshotHash,
    beforeFileHashes: transactionFileHashes(
      input.transactionPlan,
      "beforeHash",
    ),
    proposedFileHashes: transactionFileHashes(
      input.transactionPlan,
      "afterHash",
    ),
    rulesetHashes: {
      database: computeRulesetHash(input.config, "database"),
      provider: computeRulesetHash(input.config, "provider"),
    },
    exactExceptionPairs: input.exactExceptions.map((exception) => ({
      ruleId: exception.ruleId,
      sourcePath: exception.sourcePath,
    })),
    counts: {
      databaseEntries: input.validation.databaseEntries,
      providerEntries: input.validation.providerEntries,
      productionAdditions: input.validation.productionAdditions,
      exactExceptionAdditions: input.validation.exactExceptionAdditions,
      coveredTestFindings: input.validation.coveredTestFindings,
      removals: input.stagedDelta.removals,
      renames: input.stagedDelta.renames,
    },
  };
}

/** Builds a policy-aware v2 preview over the exact four v2 destinations. */
/** One staged move from a frozen v1 instance key to its current entry. */
interface StagedBaselineRename {
  semanticKey: string;
  previousInstanceKey: string;
  entry: BaselineEntry;
}

/**
 * Computes the cumulative staged delta of the current baselines against the
 * frozen v1 anchor. Renames pair a moved v1 instance key with its current
 * entry, removals drop v1 keys that no longer exist, and additions hold every
 * current entry that no v1 identity explains.
 * @param v1Anchor Frozen v1 database and provider baselines.
 * @param current Updated v2 database and provider baselines.
 * @returns Deterministic additions, removals, and renames for the manifest.
 */
function stagedDeltaAgainstV1(
  v1Anchor: ArchitectureBaselines,
  current: ArchitectureBaselines,
): {
  additions: BaselineEntry[];
  removals: string[];
  renames: StagedBaselineRename[];
} {
  const additions: BaselineEntry[] = [];
  const removals: string[] = [];
  const renames: StagedBaselineRename[] = [];
  const byInstance = (entries: readonly BaselineEntry[]): Map<string, BaselineEntry> =>
    new Map(entries.map((entry) => [entry.instanceKey, entry]));
  const groupBySemantic = (entries: readonly BaselineEntry[]): Map<string, BaselineEntry[]> => {
    const groups = new Map<string, BaselineEntry[]>();
    for (const entry of entries) {
      const group = groups.get(entry.semanticKey) ?? [];
      group.push(entry);
      groups.set(entry.semanticKey, group);
    }
    for (const group of groups.values()) {
      group.sort((left, right) =>
        compareStableStrings(left.instanceKey, right.instanceKey),
      );
    }
    return groups;
  };
  for (const domain of ["database", "provider"] as const) {
    const v1Entries = v1Anchor[domain].entries;
    const currentEntries = current[domain].entries;
    const currentByInstance = byInstance(currentEntries);
    const v1ByInstance = byInstance(v1Entries);
    const unmatchedV1 = v1Entries.filter(
      (entry) => !currentByInstance.has(entry.instanceKey),
    );
    const unmatchedCurrent = currentEntries.filter(
      (entry) => !v1ByInstance.has(entry.instanceKey),
    );
    const v1Groups = groupBySemantic(unmatchedV1);
    const currentGroups = groupBySemantic(unmatchedCurrent);
    const pairedCurrent = new Set<string>();
    const pairedV1 = new Set<string>();
    for (const [semanticKey, v1Group] of v1Groups) {
      const currentGroup = currentGroups.get(semanticKey) ?? [];
      const pairedCount = Math.min(v1Group.length, currentGroup.length);
      for (let index = 0; index < pairedCount; index += 1) {
        const previous = v1Group[index]!;
        const next = currentGroup[index]!;
        renames.push({
          semanticKey,
          previousInstanceKey: previous.instanceKey,
          entry: next,
        });
        pairedV1.add(previous.instanceKey);
        pairedCurrent.add(next.instanceKey);
      }
    }
    for (const entry of unmatchedV1) {
      if (!pairedV1.has(entry.instanceKey)) removals.push(entry.instanceKey);
    }
    for (const entry of unmatchedCurrent) {
      if (!pairedCurrent.has(entry.instanceKey)) additions.push(entry);
    }
  }
  removals.sort(compareStableStrings);
  renames.sort((left, right) =>
    compareStableStrings(left.previousInstanceKey, right.previousInstanceKey),
  );
  return { additions, removals, renames };
}

/** Selects the complete entries of one comparison, in its order. */
function baselineChange(
  comparison: ArchitectureComparison,
  committed: ArchitectureBaselines,
  updated: ArchitectureBaselines,
): BaselineChange {
  const byInstance = (
    baselines: ArchitectureBaselines,
  ): Map<string, BaselineEntry> =>
    new Map(
      [...baselines.database.entries, ...baselines.provider.entries].map(
        (entry) => [entry.instanceKey, entry],
      ),
    );
  const before = byInstance(committed);
  const after = byInstance(updated);
  return {
    baselineAdditions: comparison.additions.map(
      (finding) => after.get(finding.instanceKey)!,
    ),
    baselineRemovals: comparison.removals.map(
      (finding) => before.get(finding.instanceKey)!,
    ),
    baselineRenames: comparison.renames.map((rename) => ({
      previous: before.get(rename.previousInstanceKey)!,
      entry: after.get(rename.currentInstanceKey)!,
    })),
  };
}

/**
 * Selects the staged review records of one v2 preview.
 * @param input Committed records, proposed change, and optional evidence path.
 * @returns The records to stage, and a request when the change needs a review.
 * @throws When the evidence file does not accept exactly this change at HEAD.
 */
async function stageBaselineChangeReview(input: {
  repoRoot: string;
  dependencies: ArchitectureReconciliationDependencies;
  committedReviews: unknown;
  change: BaselineChange;
  v2Artifacts: BaselineChangeReviewEvidence["v2Artifacts"];
  reviewEvidencePath?: string;
}): Promise<{
  reviews: unknown;
  reviewRequest?: BaselineChangeReviewRequest;
}> {
  const { change, v2Artifacts, reviewEvidencePath } = input;
  if (Object.values(change).every((records) => records.length === 0)) {
    return { reviews: input.committedReviews };
  }
  const head = input.dependencies.readHeadCommit(input.repoRoot);
  if (
    reviewEvidencePath === undefined ||
    !existsSync(resolve(input.repoRoot, reviewEvidencePath))
  ) {
    return {
      reviews: [],
      reviewRequest: {
        role: "baseline-change",
        maker: "",
        reviewer: "",
        result: "pending",
        reviewedCommit: head,
        v1ManifestSha256: V1_MANIFEST_SHA256,
        v2Artifacts,
        ...change,
      },
    };
  }
  // The file adapter returns decoded text, so it cannot show invalid bytes.
  const source = decodeReviewEvidence(
    readFileSync(resolve(input.repoRoot, reviewEvidencePath)),
  );
  const evidence = parseBaselineChangeReviewEvidence(source);
  if (evidence.reviewedCommit !== head) {
    throw new Error("Review evidence is invalid: it names another commit");
  }
  const reviewed = {
    v2Artifacts: evidence.v2Artifacts,
    baselineAdditions: evidence.baselineAdditions,
    baselineRemovals: evidence.baselineRemovals,
    baselineRenames: evidence.baselineRenames,
  };
  if (canonicalJson(reviewed) !== canonicalJson({ v2Artifacts, ...change })) {
    throw new Error("Review evidence is invalid: it names another change");
  }
  return {
    reviews: [
      {
        role: evidence.role,
        reviewer: evidence.reviewer,
        result: evidence.result,
        evidencePath: reviewEvidencePath,
        evidenceSha256: textSha256(source),
        v1ManifestSha256: evidence.v1ManifestSha256,
        v2Artifacts,
      },
    ],
  };
}

async function previewV2ArchitectureReconciliation(input: {
  repoRoot: string;
  dependencies: ArchitectureReconciliationDependencies;
  selection: ReturnType<typeof selectArchitecturePolicy>;
  newDebtMetadata?: NewDebtReviewMetadata;
  reviewEvidencePath?: string;
}): Promise<ArchitectureReconciliationPreview> {
  const manifestSource = await readRepositoryFile(
    input.repoRoot,
    "packages/architecture-enforcement/src/config/analyzer-reconciliation.v2.json",
    input.dependencies.fileOperations,
  );
  const manifest = JSON.parse(manifestSource) as Record<string, unknown> & {
    analyzerImplementationTreeSha256: string;
    implementationAndTestTreeSha256: string;
    analyzerInputSnapshotSha256: string;
    v2Artifacts: readonly { path: string; sha256: string }[];
  };
  const contents = await Promise.all(
    V2_RECONCILIATION_DESTINATION_PATHS.map((path) =>
      readRepositoryFile(
        input.repoRoot,
        path,
        input.dependencies.fileOperations,
      ),
    ),
  );
  const ownershipContents = contents[1]!;
  const config = architectureConfigSchema.parse(JSON.parse(ownershipContents));
  const databaseBaseline = architectureBaselineSchema.parse(
    JSON.parse(contents[2]!),
  );
  const providerBaseline = architectureBaselineSchema.parse(
    JSON.parse(contents[3]!),
  );
  const v1Anchor: ArchitectureBaselines = {
    database: architectureBaselineSchema.parse(
      JSON.parse(
        await readRepositoryFile(
          input.repoRoot,
          "packages/architecture-enforcement/src/config/baselines/database.v1.json",
          input.dependencies.fileOperations,
        ),
      ),
    ),
    provider: architectureBaselineSchema.parse(
      JSON.parse(
        await readRepositoryFile(
          input.repoRoot,
          "packages/architecture-enforcement/src/config/baselines/provider.v1.json",
          input.dependencies.fileOperations,
        ),
      ),
    ),
  };
  const report = await checkArchitectureRepository({
    repoRoot: input.repoRoot,
    policyVersion: "v2",
    skipInputSnapshotPin: true,
  });
  if (report.status === "analysis-error") {
    throw new Error(
      "Architecture reconciliation preview found analyzer errors",
    );
  }
  const updated = createUpdatedArchitectureBaselines({
    config,
    baselines: { database: databaseBaseline, provider: providerBaseline },
    findings: report.findings,
    ...(input.newDebtMetadata ? { newDebtMetadata: input.newDebtMetadata } : {}),
  });
  const delta = stagedDeltaAgainstV1(v1Anchor, updated);
  const serializedDatabase = serializeArchitectureBaseline(updated.database);
  const serializedProvider = serializeArchitectureBaseline(updated.provider);
  const v2Artifacts = manifest.v2Artifacts.map((reference) => {
    if (reference.path === V2_RECONCILIATION_DESTINATION_PATHS[2]) {
      return { ...reference, sha256: textSha256(serializedDatabase) };
    }
    if (reference.path === V2_RECONCILIATION_DESTINATION_PATHS[3]) {
      return { ...reference, sha256: textSha256(serializedProvider) };
    }
    return reference;
  });
  const review = await stageBaselineChangeReview({
    repoRoot: input.repoRoot,
    dependencies: input.dependencies,
    committedReviews: manifest.reviews,
    change: baselineChange(
      report.comparison!,
      { database: databaseBaseline, provider: providerBaseline },
      updated,
    ),
    v2Artifacts,
    ...(input.reviewEvidencePath !== undefined
      ? { reviewEvidencePath: input.reviewEvidencePath }
      : {}),
  });
  const newManifest: Record<string, unknown> = {
    ...manifest,
    reviews: review.reviews,
    baselineAdditions: delta.additions,
    baselineRemovals: delta.removals,
    baselineRenames: delta.renames,
    v2Artifacts,
  };
  const proposedSnapshot = await computeAnalyzerInputSnapshotWithOverlay(
    input.repoRoot,
    new Map([
      [V2_RECONCILIATION_DESTINATION_PATHS[1], ownershipContents],
      [V2_RECONCILIATION_DESTINATION_PATHS[2], serializedDatabase],
      [V2_RECONCILIATION_DESTINATION_PATHS[3], serializedProvider],
    ]),
  );
  newManifest.analyzerInputSnapshotSha256 = proposedSnapshot;
  newManifest.reviewSubjectSha256 = computeV2ManifestReviewSubjectSha256(
    newManifest,
  );
  const manifestContents = `${JSON.stringify(newManifest, null, 2)}\n`;
  const manifestHash = textSha256(manifestSource);
  const transactionPlan = await input.dependencies.previewTransaction({
    repoRoot: input.repoRoot,
    replacements: V2_RECONCILIATION_DESTINATION_PATHS.map((path, index) => ({
      id:
        index === 0
          ? "reconciliation-manifest"
          : index === 1
            ? "ownership-map"
            : index === 2
              ? "database-baseline"
              : "provider-baseline",
      repositoryPath: path,
      contents:
        index === 0
          ? manifestContents
          : index === 1
            ? ownershipContents
            : index === 2
              ? serializedDatabase
              : serializedProvider,
    })),
    fileOperations: input.dependencies.fileOperations,
  });
  const reconciliationPlanHash = computeReconciliationPlanHash({
    manifestHash,
    transactionPlanHash: transactionPlan.planHash,
    analyzerImplementationTreeHash: manifest.analyzerImplementationTreeSha256,
    reconciliationImplementationTreeHash:
      manifest.implementationAndTestTreeSha256,
    architectureInputSnapshotHash: proposedSnapshot,
  });
  const addedException = input.selection.config.exactExceptions.find(
    (exception) => exception.id === V2_TENANT_REGISTRY_EXCEPTION_ID,
  );
  const validation: AnalyzerReconciliationValidationSummary = {
    schemaVersion: 1,
    manifestSha256: manifestHash,
    sourceBaseSha: V1_MANIFEST_SHA256,
    analyzerCommitSha: "v2-candidate",
    databaseEntries: updated.database.entries.length,
    providerEntries: updated.provider.entries.length,
    productionAdditions: delta.additions.length,
    exactExceptionAdditions: addedException ? 1 : 0,
    coveredTestFindings: 0,
  };
  const summary = createSummary({
    reconciliationPlanHash,
    manifestHash,
    transactionPlan,
    analyzerImplementationTreeHash: manifest.analyzerImplementationTreeSha256,
    reconciliationImplementationTreeHash:
      manifest.implementationAndTestTreeSha256,
    architectureInputSnapshotHash: proposedSnapshot,
    validation,
    config: input.selection.config,
    exactExceptions: addedException ? [addedException] : [],
    stagedDelta: {
      removals: delta.removals.length,
      renames: delta.renames.length,
    },
  });
  return {
    schemaVersion: 1,
    reconciliationPlanHash,
    manifestHash,
    analyzerImplementationTreeHash: manifest.analyzerImplementationTreeSha256,
    reconciliationImplementationTreeHash:
      manifest.implementationAndTestTreeSha256,
    architectureInputSnapshotHash: manifest.analyzerInputSnapshotSha256,
    transactionPlan,
    summary,
    policyVersion: "v2",
    policyStatus: input.selection.status,
    ...(review.reviewRequest ? { reviewRequest: review.reviewRequest } : {}),
  };
}

/**
 * Builds and validates the complete three-file reconciliation without mutations.
 * @param options Absolute repository root and optional isolated dependencies.
 * @returns Exact transaction plan plus a secret-safe, portable review summary.
 */
export async function previewArchitectureReconciliation(
  options: PreviewArchitectureReconciliationOptions,
): Promise<ArchitectureReconciliationPreview> {
  const dependencies = resolveDependencies(options.dependencies);
  const { reviewEvidencePath } = options;
  if (
    reviewEvidencePath !== undefined &&
    !BASELINE_CHANGE_EVIDENCE_PATH_PATTERN.test(reviewEvidencePath)
  ) {
    throw new Error(
      `Review evidence path is not allowed: ${reviewEvidencePath}`,
    );
  }
  const policy = await validateCommittedPolicyForReconciliation(
    options.repoRoot,
    options.policyVersion,
  );
  if (policy.selection.policyVersion === "v2") {
    return previewV2ArchitectureReconciliation({
      repoRoot: options.repoRoot,
      dependencies,
      selection: policy.selection,
      ...(options.newDebtMetadata
        ? { newDebtMetadata: options.newDebtMetadata }
        : {}),
      ...(reviewEvidencePath !== undefined ? { reviewEvidencePath } : {}),
    });
  }
  const manifestSource = await readRepositoryFile(
    options.repoRoot,
    RECONCILIATION_MANIFEST_PATH,
    dependencies.fileOperations,
  );
  const manifest = dependencies.parseManifest(manifestSource);
  const manifestHash = dependencies.hashManifest(manifest);
  const currentConfigSource = await readRepositoryFile(
    options.repoRoot,
    ARCHITECTURE_OWNERSHIP_MAP_PATH,
    dependencies.fileOperations,
  );
  const currentConfig = architectureConfigSchema.parse(
    JSON.parse(currentConfigSource),
  );
  const historicalDatabaseBaselineSource = await readRepositoryFile(
    options.repoRoot,
    currentConfig.baselineFiles.database,
    dependencies.fileOperations,
  );
  const historicalProviderBaselineSource = await readRepositoryFile(
    options.repoRoot,
    currentConfig.baselineFiles.provider,
    dependencies.fileOperations,
  );
  const historicalBaselines = parseHistoricalBaselines(
    historicalDatabaseBaselineSource,
    historicalProviderBaselineSource,
  );
  const directReviewSource = await readRepositoryFile(
    options.repoRoot,
    RECONCILIATION_DIRECT_REVIEW_PATH,
    dependencies.fileOperations,
  );
  const denominatorDiffAuditSource = await readRepositoryFile(
    options.repoRoot,
    RECONCILIATION_DENOMINATOR_DIFF_AUDIT_PATH,
    dependencies.fileOperations,
  );
  const reviewEvidenceSources = Object.fromEntries(
    await Promise.all(
      Object.entries(RECONCILIATION_REVIEW_EVIDENCE_PATHS).map(
        async ([role, path]) => [
          role,
          await readRepositoryFile(
            options.repoRoot,
            path,
            dependencies.fileOperations,
          ),
        ],
      ),
    ),
  ) as ValidateAnalyzerReconciliationInput["reviewEvidenceSources"];
  const config = proposedConfig(currentConfig, manifest);
  const sourcePaths = [
    ...(await dependencies.selectSourcePaths(options.repoRoot)),
  ];
  const selectedInputPaths = await dependencies.listArchitectureInputPaths(
    options.repoRoot,
    sourcePaths,
  );
  const architectureInputPaths = [
    ...new Set([
      ...selectedInputPaths,
      RECONCILIATION_DIRECT_REVIEW_PATH,
      RECONCILIATION_DENOMINATOR_DIFF_AUDIT_PATH,
      ...Object.values(RECONCILIATION_REVIEW_EVIDENCE_PATHS),
    ]),
  ].sort(compareStableStrings);
  const architectureInputSnapshotHash = await computeArchitectureInputSnapshot(
    options.repoRoot,
    architectureInputPaths,
    dependencies.fileOperations,
  );
  const analyzerImplementationTreeHash =
    await dependencies.computeAnalyzerImplementationTreeHash(options.repoRoot);
  const reconciliationImplementationTreeHash =
    await dependencies.computeReconciliationImplementationTreeHash(
      options.repoRoot,
    );
  const workspaceTargets = await dependencies.loadWorkspaceTargets(
    options.repoRoot,
  );
  const analysis = await dependencies.analyzeSources({
    repoRoot: options.repoRoot,
    sourcePaths,
    config,
    workspaceTargets,
  });
  if (analysis.parseErrors.length > 0) {
    throw new Error(
      `Architecture reconciliation analyzer errors: ${analysis.parseErrors.length}`,
    );
  }
  if (canonicalJson(analysis.sourcePaths) !== canonicalJson(sourcePaths)) {
    throw new Error("Architecture reconciliation analyzer source set changed");
  }
  const analyzerImplementationTreeHashAfter =
    await dependencies.computeAnalyzerImplementationTreeHash(options.repoRoot);
  if (analyzerImplementationTreeHashAfter !== analyzerImplementationTreeHash) {
    throw new Error(
      "Analyzer implementation changed while reconciliation preview was built",
    );
  }
  const reconciliationImplementationTreeHashAfter =
    await dependencies.computeReconciliationImplementationTreeHash(
      options.repoRoot,
    );
  if (
    reconciliationImplementationTreeHashAfter !==
    reconciliationImplementationTreeHash
  ) {
    throw new Error(
      "Reconciliation implementation changed while preview was built",
    );
  }
  const architectureInputSnapshotHashAfter =
    await computeArchitectureInputSnapshot(
      options.repoRoot,
      architectureInputPaths,
      dependencies.fileOperations,
    );
  if (architectureInputSnapshotHashAfter !== architectureInputSnapshotHash) {
    throw new Error(
      "Tracked architecture inputs changed while reconciliation preview was built",
    );
  }
  assertExactFindingSet(analysis.findings, historicalBaselines, manifest);
  const baselines = createFinalBaselines(config, historicalBaselines, manifest);
  const validation = dependencies.validateReconciliation({
    manifest,
    config,
    baselines,
    analyzerImplementationTreeSha256: analyzerImplementationTreeHash,
    reconciliationImplementationTreeSha256:
      reconciliationImplementationTreeHash,
    directReviewSource,
    historicalDatabaseBaselineSource,
    historicalProviderBaselineSource,
    denominatorDiffAuditSource,
    reviewEvidenceSources,
  });
  if (validation.manifestSha256 !== manifestHash) {
    throw new Error(
      "Reconciliation validator returned a different manifest hash",
    );
  }
  const transactionPlan = await dependencies.previewTransaction({
    repoRoot: options.repoRoot,
    replacements: [
      {
        id: "ownership-map",
        repositoryPath: ARCHITECTURE_OWNERSHIP_MAP_PATH,
        contents: serializeArchitectureConfig(config),
      },
      {
        id: "database-baseline",
        repositoryPath: currentConfig.baselineFiles.database,
        contents: serializeArchitectureBaseline(baselines.database),
      },
      {
        id: "provider-baseline",
        repositoryPath: currentConfig.baselineFiles.provider,
        contents: serializeArchitectureBaseline(baselines.provider),
      },
    ],
    fileOperations: dependencies.fileOperations,
  });
  assertTransactionObservedCurrentBytes(
    transactionPlan,
    currentConfigSource,
    historicalDatabaseBaselineSource,
    historicalProviderBaselineSource,
  );
  const reconciliationPlanHash = computeReconciliationPlanHash({
    manifestHash,
    transactionPlanHash: transactionPlan.planHash,
    analyzerImplementationTreeHash,
    reconciliationImplementationTreeHash,
    architectureInputSnapshotHash,
  });
  const addedExceptions = manifest.exactExceptionAdditions.map(
    (addition) => addition.exception,
  );
  const summary = createSummary({
    reconciliationPlanHash,
    manifestHash,
    transactionPlan,
    analyzerImplementationTreeHash,
    reconciliationImplementationTreeHash,
    architectureInputSnapshotHash,
    validation,
    config,
    exactExceptions: addedExceptions,
    stagedDelta: { removals: 0, renames: 0 },
  });
  return {
    schemaVersion: 1,
    reconciliationPlanHash,
    manifestHash,
    analyzerImplementationTreeHash,
    reconciliationImplementationTreeHash,
    architectureInputSnapshotHash,
    transactionPlan,
    summary,
  };
}

/** Strictly parses one post-write reconciliation document. */
async function validateCommittedDocument(
  id: string,
  contents: string,
  repoRoot: string,
): Promise<void> {
  const parsed: unknown = JSON.parse(contents);
  if (id === "reconciliation-manifest") {
    const validation = await validateAnalyzerReconciliationManifestV2({
      repoRoot,
      manifest: parsed,
    });
    if (!validation.valid) {
      throw new Error(
        `Committed v2 manifest is invalid: ${validation.errors?.join("; ")}`,
      );
    }
    return;
  }
  if (id === "ownership-map") {
    architectureConfigSchema.parse(parsed);
    return;
  }
  if (id === "database-baseline" || id === "provider-baseline") {
    const baseline = architectureBaselineSchema.parse(parsed);
    const expectedDomain = id === "database-baseline" ? "database" : "provider";
    if (baseline.domain !== expectedDomain) {
      throw new Error(`Committed ${id} declares the wrong domain`);
    }
    return;
  }
  throw new Error(`Unknown reconciliation transaction document: ${id}`);
}

/**
 * Reads the staged v2 manifest from one preview transaction plan.
 *
 * The lookup keys on the manifest destination path as well as the canonical
 * replacement id, so a preview that renames the id cannot skip the gate.
 * @param preview Reconciliation preview whose plan stages the manifest bytes.
 * @returns The parsed staged manifest, or undefined when the plan stages none.
 */
function stagedManifestFromPreview(
  preview: ArchitectureReconciliationPreview,
): Record<string, unknown> | undefined {
  const manifestPath = V2_RECONCILIATION_DESTINATION_PATHS[0];
  const replacement = preview.transactionPlan.replacements.find(
    (entry) =>
      entry.id === "reconciliation-manifest" ||
      entry.repositoryPath === manifestPath,
  );
  if (!replacement) return undefined;
  const parsed = JSON.parse(replacement.contents) as unknown;
  return typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)
    ? (parsed as Record<string, unknown>)
    : undefined;
}

/**
 * Counts the staged baseline delta records of one staged v2 manifest.
 * @param manifest Parsed staged v2 manifest.
 * @returns The number of staged additions, removals, and renames.
 */
function stagedDeltaRecordCount(manifest: Record<string, unknown>): number {
  return ["baselineAdditions", "baselineRemovals", "baselineRenames"].reduce(
    (total, key) => {
      const records = manifest[key];
      return total + (Array.isArray(records) ? records.length : 0);
    },
    0,
  );
}

/**
 * Refuses a v2 write whose staged baseline delta holds no review record.
 * @param preview Reconciliation preview whose plan stages the manifest bytes.
 * @returns Nothing when the write holds review evidence or stages no delta.
 * @throws When a staged delta holds no review record and the status is candidate.
 */
function assertReviewedStagedDelta(
  preview: ArchitectureReconciliationPreview,
): void {
  const staged = stagedManifestFromPreview(preview);
  if (!staged) return;
  const acceptance = staged.acceptance as { status?: unknown } | undefined;
  if (acceptance?.status === "accepted") return;
  if (stagedDeltaRecordCount(staged) === 0) return;
  const reviews = staged.reviews;
  if (Array.isArray(reviews) && reviews.length > 0) return;
  throw new Error(
    "V2 reconciliation refuses a staged baseline delta without a review record",
  );
}

/**
 * Revalidates immutable wrapper inputs and applies the exact previewed transaction.
 * @param options Exact preview, explicit acknowledgement, wrapper hash, and dependencies.
 * @returns Secret-safe summary plus the generic transaction outcome.
 */
export async function applyArchitectureReconciliation(
  options: ApplyArchitectureReconciliationOptions,
): Promise<ArchitectureReconciliationApplyResult> {
  const dependencies = resolveDependencies(options.dependencies);
  if (
    options.expectedReconciliationPlanHash !==
      options.preview.reconciliationPlanHash ||
    options.preview.summary.reconciliationPlanHash !==
      options.preview.reconciliationPlanHash
  ) {
    throw new Error(
      "Acknowledged reconciliation plan hash does not match preview",
    );
  }
  if (!options.acknowledge) {
    const transactionOutcome = await dependencies.applyTransaction({
      plan: options.preview.transactionPlan,
      acknowledge: false,
      expectedPlanHash: options.preview.transactionPlan.planHash,
      fileOperations: dependencies.fileOperations,
    });
    return { summary: options.preview.summary, transactionOutcome };
  }

  if (options.preview.policyVersion !== "v2") {
    throw new Error(
      "Reconciliation writes require the exact accepted v2 policy",
    );
  }

  assertReviewedStagedDelta(options.preview);

  if (options.preview.policyVersion === "v2") {
    const guard = await applyArchitectureReconciliationForPolicy({
      policyVersion: "v2",
      repoRoot: options.preview.transactionPlan.repoRoot,
      destinationPaths: options.preview.transactionPlan.replacements.map(
        (replacement) => replacement.repositoryPath,
      ),
      dryRun: false,
    });
    if (!guard.allowed || !guard.applied) {
      throw new Error("V2 reconciliation write set is not exact");
    }
  }

  const repoRoot = options.preview.transactionPlan.repoRoot;
  const freshPreview = await previewArchitectureReconciliation({
    repoRoot,
    ...(options.preview.policyVersion
      ? { policyVersion: options.preview.policyVersion }
      : {}),
    ...(options.newDebtMetadata
      ? { newDebtMetadata: options.newDebtMetadata }
      : {}),
    ...(options.reviewEvidencePath !== undefined
      ? { reviewEvidencePath: options.reviewEvidencePath }
      : {}),
    dependencies,
  });
  if (canonicalJson(freshPreview) !== canonicalJson(options.preview)) {
    throw new Error(
      "Reconciliation preview or reviewed inputs changed before acknowledged apply",
    );
  }
  const transactionOptions: ApplyRepositoryFileTransactionOptions = {
    plan: freshPreview.transactionPlan,
    acknowledge: true,
    expectedPlanHash: freshPreview.transactionPlan.planHash,
    fileOperations: dependencies.fileOperations,
    validate: (replacement, contents) =>
      validateCommittedDocument(
        replacement.id,
        contents,
        freshPreview.transactionPlan.repoRoot,
      ),
  };
  const transactionOutcome =
    await dependencies.applyTransaction(transactionOptions);
  return { summary: freshPreview.summary, transactionOutcome };
}
