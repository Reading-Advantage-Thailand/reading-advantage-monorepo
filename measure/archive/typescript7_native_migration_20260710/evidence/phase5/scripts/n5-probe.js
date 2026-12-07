// N5 replacement probe: oxc-parser against the parse needs of packages/activity-tutorial/src/checker.ts.
// Run from the repository root of the control tree: node <this file>. It prints labeled lines.
const path = require("path");
const root = process.cwd();
const oxc = require(path.join(root, "node_modules", "oxc-parser"));
console.log("OXC_PARSER_VERSION=" + require(path.join(root, "node_modules", "oxc-parser", "package.json")).version);

const samples = {
  objectShape: [
    'export const meta = { title: "x", level: 2, active: true, tags: ["a", `b`] } satisfies Meta;',
    'export const meta2 = ({ title: "y" }) as Meta;',
  ].join("\n"),
  functionContract: [
    "export function run(input, mode) {",
    "  const shorthand = 1;",
    "  return { input, mode, flag: mode === input, shorthand };",
    "}",
    "export const arrow = (a) => ({ a });",
    "export const fnExpr = function (b) { return { b }; };",
  ].join("\n"),
};
const seen = new Set();
function walk(node) {
  if (!node || typeof node !== "object") return;
  if (Array.isArray(node)) return node.forEach(walk);
  if (typeof node.type === "string") seen.add(node.type);
  if (node.type === "Property" && node.shorthand === true) seen.add("Property(shorthand)");
  for (const key of Object.keys(node)) if (key !== "parent") walk(node[key]);
}
let parsed = 0;
for (const [name, source] of Object.entries(samples)) {
  const result = oxc.parseSync(name + ".ts", source, { lang: "ts" });
  console.log("SAMPLE " + name + " errors=" + result.errors.length + " programType=" + result.program.type);
  if (result.errors.length === 0) parsed += 1;
  walk(result.program);
}
console.log("SAMPLES_PARSED_CLEAN=" + parsed + " of " + Object.keys(samples).length);
const wanted = [
  "Program", "ExportNamedDeclaration", "VariableDeclaration", "VariableDeclarator", "ObjectExpression", "Property",
  "ArrayExpression", "Literal", "TemplateLiteral", "TSSatisfiesExpression", "TSAsExpression", "ParenthesizedExpression",
  "ArrowFunctionExpression", "FunctionDeclaration", "FunctionExpression", "BlockStatement", "ReturnStatement",
  "BinaryExpression", "Identifier", "Property(shorthand)",
];
for (const type of wanted) console.log("NODE " + type + "=" + (seen.has(type) ? "observed" : "not-observed"));
// Parse errors: the checker rejects a source whose TypeScript parse reports diagnostics.
const bad = oxc.parseSync("bad.ts", "export const = ;", { lang: "ts" });
console.log("PARSE_ERROR_DETECTED=" + (bad.errors.length > 0));
console.log("PARSE_ERROR_FIELDS=" + (bad.errors.length > 0 ? Object.keys(bad.errors[0]).sort().join(",") : "none"));
process.exit(0);
