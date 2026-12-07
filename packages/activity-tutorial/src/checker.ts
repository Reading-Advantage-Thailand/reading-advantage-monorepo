import { createHash } from "node:crypto";
import { execFile } from "node:child_process";
import { readFile, realpath } from "node:fs/promises";
import { resolve, sep } from "node:path";
import { promisify } from "node:util";
import { parseSync } from "oxc-parser";
import { tutorialCheckResultSchema, tutorialManifestSchema, type TutorialCheckResult, type TutorialManifest } from "./contracts.js";

/** Injected filesystem and command ports for deterministic tutorial checks. */
export type TutorialCheckerPorts = {
  /** @param filePath Allowlisted repository-relative path. @returns UTF-8 file content retained locally. */
  readAllowedFile(filePath: string): Promise<string>;
  /** @param profile Fixed host-owned command profile. @returns Local command output retained by the checker. */
  runAllowedCommand(profile: "git-status-porcelain"): Promise<string>;
  /** @returns Current ISO timestamp for deterministic result metadata. */
  now(): string;
};

function digest(value: string): string {
  return `sha256:${createHash("sha256").update(value).digest("hex")}`;
}

/** The ESTree node shape that `oxc-parser` returns. Only the fields that the checks read are named. */
type Node = { type: string; [key: string]: unknown };

/** Parses TypeScript source and returns the program body, or undefined when the parser reports a syntax error. */
function parseProgramBody(source: string): Node[] | undefined {
  const result = parseSync("tutorial.ts", source, { lang: "ts", sourceType: "module", preserveParens: true });
  if (result.errors.length > 0) return undefined;
  return (result.program as unknown as { body: Node[] }).body;
}

function unwrapExpression(expression: Node): Node {
  if (expression.type === "TSAsExpression" || expression.type === "TSSatisfiesExpression" || expression.type === "ParenthesizedExpression") return unwrapExpression(expression.expression as Node);
  return expression;
}

/** Reads the name of a plain property key. A computed key has no name. */
function propertyName(property: Node): string | undefined {
  if (property.computed === true) return undefined;
  const key = property.key as Node;
  if (key.type === "Identifier") return key.name as string;
  if (key.type === "Literal" && (typeof key.value === "string" || typeof key.value === "number")) return String(key.value);
  return undefined;
}

type TypescriptPropertyContract = Extract<TutorialManifest["steps"][number]["checks"][number], { kind: "typescript_object_shape" }>["propertyContracts"][number];
type TypescriptFunctionCheck = Extract<TutorialManifest["steps"][number]["checks"][number], { kind: "typescript_function_contract" }>;

function stringLiteralValue(expression: Node | null): string | undefined {
  if (!expression) return undefined;
  const value = unwrapExpression(expression);
  if (value.type === "Literal" && typeof value.value === "string") return value.value;
  if (value.type === "TemplateLiteral" && (value.expressions as Node[]).length === 0) {
    const cooked = ((value.quasis as Node[])[0]?.value as { cooked?: string | null } | undefined)?.cooked;
    return typeof cooked === "string" ? cooked : undefined;
  }
  return undefined;
}

function verifiesPropertyContract(expression: Node, contract: TypescriptPropertyContract): boolean {
  if (contract.kind === "string") {
    const value = stringLiteralValue(expression);
    if (!value?.trim()) return false;
    if (contract.format === "semver" && !/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(value)) return false;
    return !contract.allowedValues || contract.allowedValues.includes(value);
  }
  const value = unwrapExpression(expression);
  if (contract.kind === "number") {
    if (value.type !== "Literal" || typeof value.value !== "number") return false;
    const number = value.value;
    return Number.isFinite(number) && (!contract.integer || Number.isInteger(number)) && (contract.min === undefined || number >= contract.min);
  }
  if (contract.kind === "boolean") return value.type === "Literal" && typeof value.value === "boolean";
  const elements = value.elements as (Node | null)[] | undefined;
  if (value.type !== "ArrayExpression" || !elements || elements.length < contract.minItems) return false;
  return elements.every((element) => {
    const item = stringLiteralValue(element);
    return item !== undefined && item.trim().length > 0;
  });
}

/** Unwraps `export` and `export default` so that the checks see the declaration of an exported statement. */
function exportedDeclaration(statement: Node): Node | undefined {
  if (statement.type !== "ExportNamedDeclaration" && statement.type !== "ExportDefaultDeclaration") return undefined;
  return (statement.declaration as Node | null) ?? undefined;
}

function verifiesTypescriptObjectShape(source: string, exportName: string, contracts: TypescriptPropertyContract[]): boolean {
  const body = parseProgramBody(source);
  if (!body) return false;
  for (const statement of body) {
    const declaration = statement.type === "ExportNamedDeclaration" ? exportedDeclaration(statement) : undefined;
    if (!declaration || declaration.type !== "VariableDeclaration") continue;
    for (const declarator of declaration.declarations as Node[]) {
      const id = declarator.id as Node;
      if (id.type !== "Identifier" || id.name !== exportName || !declarator.init) continue;
      const initializer = unwrapExpression(declarator.init as Node);
      if (initializer.type !== "ObjectExpression") return false;
      const properties = new Map<string, Node>();
      for (const property of initializer.properties as Node[]) {
        if (property.type !== "Property" || property.kind !== "init" || property.method === true || property.shorthand === true) continue;
        const name = propertyName(property);
        if (name) properties.set(name, property.value as Node);
      }
      return contracts.every((contract) => {
        const value = properties.get(contract.property);
        return value !== undefined && verifiesPropertyContract(value, contract);
      });
    }
  }
  return false;
}

function returnedObject(body: Node): Node | undefined {
  if (body.type !== "BlockStatement") {
    const value = unwrapExpression(body);
    return value.type === "ObjectExpression" ? value : undefined;
  }
  const returned = (body.body as Node[]).find((statement) => statement.type === "ReturnStatement")?.argument as Node | null | undefined;
  if (!returned) return undefined;
  const value = unwrapExpression(returned);
  return value.type === "ObjectExpression" ? value : undefined;
}

/**
 * Reads the name of a function parameter. A default value (`a = 1`) and a rest marker (`...a`) keep the
 * name of the identifier under them, as the TypeScript parser did. A destructuring pattern has no name.
 */
function parameterName(parameter: Node): string {
  if (parameter.type === "Identifier") return parameter.name as string;
  if (parameter.type === "AssignmentPattern") return parameterName(parameter.left as Node);
  if (parameter.type === "RestElement") return parameterName(parameter.argument as Node);
  if (parameter.type === "TSParameterProperty") return parameterName(parameter.parameter as Node);
  return "";
}

function verifiesTypescriptFunctionContract(source: string, check: TypescriptFunctionCheck): boolean {
  const program = parseProgramBody(source);
  if (!program) return false;
  let parameters: Node[] | undefined;
  let body: Node | undefined;
  for (const statement of program) {
    const declaration = exportedDeclaration(statement);
    if (!declaration) continue;
    if (declaration.type === "FunctionDeclaration" && (declaration.id as Node | null)?.name === check.exportName && declaration.body) {
      parameters = declaration.params as Node[];
      body = declaration.body as Node;
    }
    if (statement.type === "ExportNamedDeclaration" && declaration.type === "VariableDeclaration") {
      const declarator = (declaration.declarations as Node[]).find((candidate) => (candidate.id as Node).type === "Identifier" && (candidate.id as Node).name === check.exportName);
      const initializer = declarator?.init ? unwrapExpression(declarator.init as Node) : undefined;
      if (initializer && (initializer.type === "ArrowFunctionExpression" || initializer.type === "FunctionExpression")) {
        parameters = initializer.params as Node[];
        body = initializer.body as Node;
      }
    }
  }
  if (!parameters || !body || parameters.length !== check.parameters.length) return false;
  const names = parameters.map(parameterName);
  if (!check.parameters.every((parameter, index) => names[index] === parameter)) return false;
  const returned = returnedObject(body);
  if (!returned) return false;
  const properties = new Map<string, Node>();
  for (const property of returned.properties as Node[]) {
    if (property.type !== "Property" || property.kind !== "init" || property.method === true) continue;
    const name = propertyName(property);
    if (!name) continue;
    properties.set(name, property.shorthand === true ? property.key as Node : unwrapExpression(property.value as Node));
  }
  return check.returnContracts.every((contract) => {
    const value = properties.get(contract.property);
    if (!value) return false;
    if (contract.kind === "parameter") return value.type === "Identifier" && value.name === contract.parameter;
    const left = value.left as Node | undefined;
    const right = value.right as Node | undefined;
    return value.type === "BinaryExpression" && value.operator === "===" && left?.type === "Identifier" && left.name === contract.leftParameter && right?.type === "Identifier" && right.name === contract.rightParameter;
  });
}

/**
 * Runs one authored tutorial step and emits only secret-free structured evidence.
 * @param manifestInput Untrusted repository manifest.
 * @param stepId Authored step to check.
 * @param ports Allowlisted filesystem, command, and clock adapters.
 * @returns Deterministic per-check pass state and evidence digests.
 */
export async function runTutorialStep(manifestInput: unknown, stepId: string, ports: TutorialCheckerPorts): Promise<TutorialCheckResult> {
  const manifest = tutorialManifestSchema.parse(manifestInput);
  const step = manifest.steps.find((candidate) => candidate.stepId === stepId);
  if (!step) throw new Error(`Tutorial step not found: ${stepId}`);
  const commandById = new Map(manifest.allowedCommands.map((command) => [command.commandId, command]));
  const checks = [];
  for (const check of step.checks) {
    const output = check.kind === "command" ? await ports.runAllowedCommand(commandById.get(check.commandId)!.profile) : await ports.readAllowedFile(check.filePath);
    const passed = check.kind === "file_contains"
      ? output.includes(check.expected)
      : check.kind === "typescript_object_shape"
        ? verifiesTypescriptObjectShape(output, check.exportName, check.propertyContracts)
        : check.kind === "typescript_function_contract"
          ? verifiesTypescriptFunctionContract(output, check)
        : check.expected === "clean" ? output.trim() === "" : output.split("\n").some((line) => line[0] !== " " && line[0] !== "?" && line.slice(3) === check.expected.slice("staged:".length));
    checks.push({ checkId: check.checkId, passed, evidenceDigest: digest(JSON.stringify({ checkId: check.checkId, passed })) });
  }
  const evidenceDigest = digest(JSON.stringify({ repositoryId: manifest.repositoryId, activityId: manifest.activityId, stepId, checks }));
  return tutorialCheckResultSchema.parse({
    schemaVersion: "activity-tutorial-result.v1", repositoryId: manifest.repositoryId,
    activityId: manifest.activityId, stepId, passed: checks.every(({ passed }) => passed),
    checkedAt: ports.now(), evidenceDigest, checks,
  });
}

/**
 * Creates Node.js checker ports restricted to manifest allowlists and repository root.
 * @param root Repository root directory.
 * @param manifest Validated tutorial manifest.
 * @param now Server-independent clock used in structured output.
 * @returns Safe local filesystem and `execFile` adapters.
 */
export function createNodeTutorialCheckerPorts(root: string, manifest: TutorialManifest, now: () => string = () => new Date().toISOString()): TutorialCheckerPorts {
  const allowedFiles = new Set(manifest.allowedFiles);
  const allowedCommands = new Set(manifest.allowedCommands.map(({ profile }) => profile));
  return {
    async readAllowedFile(filePath) {
      if (!allowedFiles.has(filePath)) throw new Error(`File is not allowlisted: ${filePath}`);
      const rootPath = await realpath(root);
      const target = await realpath(resolve(root, filePath));
      if (target !== rootPath && !target.startsWith(`${rootPath}${sep}`)) throw new Error(`File escapes repository root: ${filePath}`);
      return readFile(target, "utf8");
    },
    async runAllowedCommand(profile) {
      if (!allowedCommands.has(profile)) throw new Error(`Command profile is not allowlisted: ${profile}`);
      const result = await promisify(execFile)("git", ["-c", "core.hooksPath=/dev/null", "-c", "core.fsmonitor=false", "-c", "submodule.recurse=false", "status", "--porcelain=v1", "--untracked-files=all"], { cwd: root, timeout: 10_000, maxBuffer: 256 * 1024, windowsHide: true, env: { PATH: process.env.PATH ?? "" } });
      return result.stdout;
    },
    now,
  };
}
