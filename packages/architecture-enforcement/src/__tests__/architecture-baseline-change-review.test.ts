import { createHash } from "node:crypto";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, describe, expect, it } from "vitest";
import { validateAnalyzerReconciliationManifestV2Sync } from "../v2-manifest-validation.js";
import { compareStableStrings } from "../stable-order.js";

/**
 * Red tests for the baseline-change review record (spec 3 and 5.1).
 *
 * The fixture copies the committed v1 and v2 family into a temporary root,
 * keeps `reviews` empty, and stages one synthetic entry with its evidence.
 * Each row of the new behavior fails at HEAD on its own assertion. Cases
 * named `guard` pass at HEAD and stop an over-broad rule.
 */

const repositoryRoot = fileURLToPath(new URL("../../../../", import.meta.url));
const V1_FILES = [
  "packages/architecture-enforcement/src/config/analyzer-reconciliation.v1.json",
  "packages/architecture-enforcement/src/config/ownership-map.v1.json",
  "packages/architecture-enforcement/src/config/baselines/database.v1.json",
  "packages/architecture-enforcement/src/config/baselines/provider.v1.json",
] as const;
const V2_MANIFEST =
  "packages/architecture-enforcement/src/config/analyzer-reconciliation.v2.json";
const V2_OWNERSHIP =
  "packages/architecture-enforcement/src/config/ownership-map.v2.json";
const V2_DATABASE =
  "packages/architecture-enforcement/src/config/baselines/database.v2.json";
const V2_PROVIDER =
  "packages/architecture-enforcement/src/config/baselines/provider.v2.json";
const REVIEW_PATH =
  "packages/architecture-enforcement/src/config/reviews/architecture_review_record_format_20261223.json";
const V1_MANIFEST_SHA256 =
  "4c95113cfff50d9e92f0770e1f18ef7d195dd50b5201f108e90990771ca46ec0";

const RECORD_INVALID = "Baseline change review record is invalid";
const BYTES_MISMATCH = "review evidence bytes do not match the manifest";
const NOT_ACCEPTED = "Review evidence is invalid: the review is not accepted";
const FORMAT_NOT_EXACT = "Review evidence is invalid: the format is not exact";
const MAKER_IS_REVIEWER = "Review evidence is invalid: the reviewer is the maker";
const RAW_BYTE_MARKER = "__RAW_BYTE__";

const temporaryRoots: string[] = [];

interface RecordFixture {
  root: string;
  entry: Record<string, unknown>;
  evidence: Record<string, unknown>;
  record: Record<string, unknown>;
}

interface ValidationResult {
  valid: boolean;
  errors?: readonly string[];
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

/** One synthetic database entry that no committed entry can collide with. */
function syntheticEntry(keyCharacter: string): Record<string, unknown> {
  return {
    schemaVersion: 1,
    ruleId: "DATABASE_BOUNDARY",
    domain: "database",
    sourcePath: `apps/review-fixture/${keyCharacter}.ts`,
    line: 1,
    column: 1,
    evidenceKind: "static-import",
    importSpecifier: "@reading-advantage/db",
    resolvedTarget: "packages/db/src/index.ts",
    semanticKey: keyCharacter.repeat(64),
    instanceKey: `e${keyCharacter.repeat(63)}`,
    owner: "monorepo-architecture",
    rationale: "Reviewed fixture entry for the baseline change record.",
  };
}

/** Reads and parses the manifest of one temporary root. */
async function readManifest(root: string): Promise<Record<string, unknown>> {
  return JSON.parse(await readFile(resolve(root, V2_MANIFEST), "utf8")) as Record<
    string,
    unknown
  >;
}

/** Writes canonical pretty manifest bytes with one trailing newline. */
async function writeManifest(
  root: string,
  manifest: Record<string, unknown>,
): Promise<void> {
  await writeFile(
    resolve(root, V2_MANIFEST),
    `${JSON.stringify(manifest, null, 2)}\n`,
    "utf8",
  );
}

/** Runs the synchronous v2 validator on the manifest bytes of one root. */
async function validate(root: string): Promise<ValidationResult> {
  const manifest = await readManifest(root);
  return validateAnalyzerReconciliationManifestV2Sync({ repoRoot: root, manifest });
}

/** Creates a family fixture with one staged entry, its evidence, and its record. */
async function createRecordFixture(): Promise<RecordFixture> {
  const root = await mkdtemp(join(tmpdir(), "architecture-review-record-"));
  temporaryRoots.push(root);
  for (const path of [
    ...V1_FILES,
    V2_MANIFEST,
    V2_OWNERSHIP,
    V2_DATABASE,
    V2_PROVIDER,
  ]) {
    const target = resolve(root, path);
    await mkdir(dirname(target), { recursive: true });
    await writeFile(target, await readFile(resolve(repositoryRoot, path), "utf8"));
  }
  const manifest = await readManifest(root);
  manifest.reviews = [];
  const entry = syntheticEntry("a");
  const databasePath = resolve(root, V2_DATABASE);
  const database = JSON.parse(await readFile(databasePath, "utf8")) as {
    entries: Record<string, unknown>[];
  };
  const databaseSource = `${JSON.stringify(
    {
      ...database,
      entries: [...database.entries, entry].sort((left, right) =>
        compareStableStrings(
          String(left.instanceKey),
          String(right.instanceKey),
        ),
      ),
    },
    null,
    2,
  )}\n`;
  await writeFile(databasePath, databaseSource, "utf8");
  manifest.v2Artifacts = (
    manifest.v2Artifacts as { path: string; sha256: string }[]
  ).map((reference) =>
    reference.path === V2_DATABASE
      ? { ...reference, sha256: sha256(databaseSource) }
      : reference,
  );
  manifest.baselineAdditions = [
    ...(manifest.baselineAdditions as unknown[]),
    entry,
  ];
  manifest.reviewSubjectSha256 = computeReviewSubject(manifest);
  const evidence: Record<string, unknown> = {
    role: "baseline-change",
    maker: "run-15700",
    reviewer: "run-15768",
    result: "accepted",
    reviewedCommit: "a".repeat(40),
    v1ManifestSha256: V1_MANIFEST_SHA256,
    v2Artifacts: manifest.v2Artifacts,
    baselineAdditions: [entry],
    baselineRemovals: [],
    baselineRenames: [],
  };
  const evidenceSource = `${JSON.stringify(evidence, null, 2)}\n`;
  await mkdir(dirname(resolve(root, REVIEW_PATH)), { recursive: true });
  await writeFile(resolve(root, REVIEW_PATH), evidenceSource, "utf8");
  const record: Record<string, unknown> = {
    role: "baseline-change",
    reviewer: "run-15768",
    result: "accepted",
    evidencePath: REVIEW_PATH,
    evidenceSha256: sha256(evidenceSource),
    v1ManifestSha256: V1_MANIFEST_SHA256,
    v2Artifacts: manifest.v2Artifacts,
  };
  manifest.reviews = [record];
  await writeManifest(root, manifest);
  return { root, entry, evidence, record };
}

/** Replaces the evidence bytes and keeps the record byte binding current. */
async function rewriteEvidence(
  fixture: RecordFixture,
  mutate: (evidence: Record<string, unknown>) => void,
): Promise<void> {
  const evidence = { ...fixture.evidence };
  mutate(evidence);
  const evidenceSource = `${JSON.stringify(evidence, null, 2)}\n`;
  await writeFile(resolve(fixture.root, REVIEW_PATH), evidenceSource, "utf8");
  const manifest = await readManifest(fixture.root);
  const record = (manifest.reviews as Record<string, unknown>[])[0]!;
  record.evidenceSha256 = sha256(evidenceSource);
  await writeManifest(fixture.root, manifest);
}

/** Replaces the evidence bytes and keeps the record byte binding current. */
async function rewriteEvidenceBytes(
  fixture: RecordFixture,
  bytes: Buffer,
): Promise<void> {
  await writeFile(resolve(fixture.root, REVIEW_PATH), bytes);
  const manifest = await readManifest(fixture.root);
  const record = (manifest.reviews as Record<string, unknown>[])[0]!;
  record.evidenceSha256 = createHash("sha256").update(bytes).digest("hex");
  await writeManifest(fixture.root, manifest);
}

/** Serializes evidence with one raw byte inside the first addition rationale. */
function evidenceSourceWithRawByte(evidence: Record<string, unknown>): Buffer {
  const copy = structuredClone(evidence) as Record<string, unknown>;
  const additions = copy.baselineAdditions as Record<string, unknown>[];
  additions[0]!.rationale = `Reviewed ${RAW_BYTE_MARKER} fixture entry.`;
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

/** Applies one mutation to the record and writes the manifest. */
async function patchRecord(
  fixture: RecordFixture,
  mutate: (record: Record<string, unknown>) => void,
): Promise<void> {
  const manifest = await readManifest(fixture.root);
  mutate((manifest.reviews as Record<string, unknown>[])[0]!);
  await writeManifest(fixture.root, manifest);
}

/** Loads the parse export at run time, so a missing export fails on one assertion. */
async function loadParse(): Promise<(source: string) => Record<string, unknown>> {
  const module = (await import("../v2-manifest-validation.js")) as Record<
    string,
    unknown
  >;
  const parse = module.parseBaselineChangeReviewEvidence;
  expect(
    parse,
    "parseBaselineChangeReviewEvidence must be exported",
  ).toBeTypeOf("function");
  return parse as (source: string) => Record<string, unknown>;
}

/** Requires one manifest to be refused with exactly one message. */
async function expectRefused(root: string, message: string): Promise<void> {
  const result = await validate(root);
  expect(
    result.valid,
    `the manifest must be refused: errors=${JSON.stringify(result.errors ?? [])}`,
  ).toBe(false);
  expect(
    result.errors ?? [],
    `the refusal must carry the exact message: errors=${JSON.stringify(result.errors ?? [])}`,
  ).toEqual([message]);
}

afterAll(async () => {
  await Promise.all(
    temporaryRoots
      .splice(0)
      .map((root) => rm(root, { recursive: true, force: true })),
  );
});

describe("baseline-change review record (spec 3 and 5.1)", () => {
  it("record_fixture_positive_control (guard, passes at HEAD)", async () => {
    const fixture = await createRecordFixture();
    const manifest = await readManifest(fixture.root);
    manifest.reviews = [];
    await writeManifest(fixture.root, manifest);
    const result = await validate(fixture.root);
    expect(
      result,
      "the fixture family with an empty reviews list must validate",
    ).toEqual({ valid: true });
  });

  it("ac1_one_baseline_change_record_is_valid", async () => {
    const fixture = await createRecordFixture();
    const result = await validate(fixture.root);
    expect(
      result,
      `a manifest with one baseline-change record must validate: errors=${JSON.stringify(result.errors ?? [])}`,
    ).toEqual({ valid: true });
  });

  it("ac1_pin_refresh_keeps_the_record_valid", async () => {
    const fixture = await createRecordFixture();
    const manifest = await readManifest(fixture.root);
    manifest.analyzerInputSnapshotSha256 = "1".repeat(64);
    manifest.analyzerImplementationTreeSha256 = "2".repeat(64);
    manifest.implementationAndTestTreeSha256 = "3".repeat(64);
    manifest.reportSha256s = ["4".repeat(64), "4".repeat(64)];
    manifest.reviewSubjectSha256 = computeReviewSubject(manifest);
    await writeManifest(fixture.root, manifest);
    const result = await validate(fixture.root);
    expect(
      result,
      `changed pins and review subject must keep the record valid: errors=${JSON.stringify(result.errors ?? [])}`,
    ).toEqual({ valid: true });
  });

  it("ac2_parse_export_returns_the_evidence", async () => {
    const fixture = await createRecordFixture();
    const parse = await loadParse();
    const parsed = parse(`${JSON.stringify(fixture.evidence)}\n`);
    expect(
      parsed.baselineAdditions,
      "the parsed evidence must carry the reviewed addition",
    ).toEqual([fixture.entry]);
    expect(parsed.role).toBe("baseline-change");
  });

  it("ac2_parse_refuses_the_not_accepted_result", async () => {
    const fixture = await createRecordFixture();
    const parse = await loadParse();
    let message = "";
    try {
      parse(JSON.stringify({ ...fixture.evidence, result: "pending" }));
    } catch (error) {
      message = error instanceof Error ? error.message : String(error);
    }
    expect(message, "a pending result must be refused").toBe(NOT_ACCEPTED);
  });

  it("ac2_parse_refuses_the_inexact_format", async () => {
    const fixture = await createRecordFixture();
    const parse = await loadParse();
    let message = "";
    try {
      parse(JSON.stringify({ ...fixture.evidence, extra: true }));
    } catch (error) {
      message = error instanceof Error ? error.message : String(error);
    }
    expect(message, "an extra field must be refused").toBe(FORMAT_NOT_EXACT);
    message = "";
    try {
      parse("not-json\n");
    } catch (error) {
      message = error instanceof Error ? error.message : String(error);
    }
    expect(message, "non-JSON bytes must be refused").toBe(FORMAT_NOT_EXACT);
  });

  it("ac2_parse_refuses_the_maker_as_reviewer", async () => {
    const fixture = await createRecordFixture();
    const parse = await loadParse();
    let message = "";
    try {
      parse(
        JSON.stringify({
          ...fixture.evidence,
          maker: fixture.evidence.reviewer,
        }),
      );
    } catch (error) {
      message = error instanceof Error ? error.message : String(error);
    }
    expect(message, "one id in both fields must be refused").toBe(
      MAKER_IS_REVIEWER,
    );
  });

  it.each([
    {
      label: "unknown_field",
      mutate: (record: Record<string, unknown>) => {
        record.extra = true;
      },
    },
    {
      label: "missing_field",
      mutate: (record: Record<string, unknown>) => {
        delete record.evidenceSha256;
      },
    },
    {
      label: "wrong_reviewer",
      mutate: (record: Record<string, unknown>) => {
        record.reviewer = "Bad Reviewer";
      },
    },
    {
      label: "path_outside_the_rule",
      mutate: (record: Record<string, unknown>) => {
        record.evidencePath = "docs/notes.json";
      },
    },
    {
      label: "artifacts_not_the_manifest_value",
      mutate: (record: Record<string, unknown>) => {
        record.v2Artifacts = [...(record.v2Artifacts as unknown[])].reverse();
      },
    },
  ])("ac2_record_$label", async ({ mutate }) => {
    const fixture = await createRecordFixture();
    await patchRecord(fixture, mutate);
    await expectRefused(fixture.root, RECORD_INVALID);
  });

  it.each([
    {
      label: "uppercase_name",
      path: "packages/architecture-enforcement/src/config/reviews/Architecture_Review.json",
    },
    {
      label: "dot_segment",
      path: "packages/architecture-enforcement/src/config/reviews/../reviews/architecture_review_record_format_20261223.json",
    },
    {
      label: "absolute_path",
      path: "/tmp/architecture_review_record_format_20261223.json",
    },
    {
      label: "track_folder",
      path: "measure/tracks/architecture_review_record_format_20261223/reviews/baseline-change.json",
    },
  ])("ac2_record_path_$label", async ({ path }) => {
    const fixture = await createRecordFixture();
    await patchRecord(fixture, (record) => {
      record.evidencePath = path;
    });
    await expectRefused(fixture.root, RECORD_INVALID);
  });

  it("ac2_missing_evidence_is_refused", async () => {
    const fixture = await createRecordFixture();
    await rm(resolve(fixture.root, REVIEW_PATH));
    await expectRefused(
      fixture.root,
      `Review evidence is missing: ${REVIEW_PATH}`,
    );
  });

  it("ac2_changed_evidence_bytes_are_refused", async () => {
    const fixture = await createRecordFixture();
    const source = await readFile(resolve(fixture.root, REVIEW_PATH), "utf8");
    await writeFile(resolve(fixture.root, REVIEW_PATH), `${source} `, "utf8");
    await expectRefused(fixture.root, BYTES_MISMATCH);
  });

  it.each([
    {
      label: "not_accepted",
      expected: NOT_ACCEPTED,
      mutate: (evidence: Record<string, unknown>) => {
        evidence.result = "pending";
      },
    },
    {
      label: "extra_field",
      expected: FORMAT_NOT_EXACT,
      mutate: (evidence: Record<string, unknown>) => {
        evidence.extra = true;
      },
    },
    {
      label: "maker_is_reviewer",
      expected: MAKER_IS_REVIEWER,
      mutate: (evidence: Record<string, unknown>) => {
        evidence.maker = evidence.reviewer;
      },
    },
    {
      label: "reviewer_differs_from_record",
      expected: RECORD_INVALID,
      mutate: (evidence: Record<string, unknown>) => {
        evidence.reviewer = "run-15999";
      },
    },
  ])(
    "ac2_evidence_$label",
    async ({ expected, mutate }) => {
      const fixture = await createRecordFixture();
      await rewriteEvidence(fixture, mutate);
      await expectRefused(fixture.root, expected);
    },
  );

  it.each([
    { label: "raw_byte", build: evidenceSourceWithRawByte },
    { label: "bom", build: evidenceSourceWithBom },
  ])(
    "ac2_evidence_inexact_utf8_$label",
    async ({ build }) => {
      const fixture = await createRecordFixture();
      await rewriteEvidenceBytes(fixture, build(fixture.evidence));
      await expectRefused(fixture.root, FORMAT_NOT_EXACT);
    },
  );

  it("ac2_row8_committed_manifest_refuses_missing_or_changed_evidence", async () => {
    const fixture = await createRecordFixture();
    const source = await readFile(resolve(fixture.root, REVIEW_PATH), "utf8");
    await rm(resolve(fixture.root, REVIEW_PATH));
    await expectRefused(
      fixture.root,
      `Review evidence is missing: ${REVIEW_PATH}`,
    );
    await writeFile(resolve(fixture.root, REVIEW_PATH), `${source} `, "utf8");
    await expectRefused(fixture.root, BYTES_MISMATCH);
  });

  it("ac2_two_records_are_refused (guard, passes at HEAD)", async () => {
    const fixture = await createRecordFixture();
    const manifest = await readManifest(fixture.root);
    manifest.reviews = [fixture.record, fixture.record];
    await writeManifest(fixture.root, manifest);
    const result = await validate(fixture.root);
    expect(
      result.valid,
      "two records must never pass as one ordered candidate prefix",
    ).toBe(false);
  });

  it("ac2_accepted_status_is_refused (guard, passes at HEAD)", async () => {
    const fixture = await createRecordFixture();
    const manifest = await readManifest(fixture.root);
    manifest.acceptance = {
      status: "accepted",
      defaultPolicy: "v2",
      ownerBinding: {
        ownerId: "run-15700",
        ownerReceiptPath:
          "measure/tracks/durable_job_worker_platform_20260713/owner-receipt.json",
        ownerReceiptSha256: "b".repeat(64),
        ownerReviewSubjectSha256: manifest.reviewSubjectSha256,
      },
    };
    await writeManifest(fixture.root, manifest);
    const result = await validate(fixture.root);
    expect(
      result.errors,
      "one baseline-change record must fail the four-review rule",
    ).toEqual(["Accepted manifests require all reviews and v2 default"]);
  });
});
