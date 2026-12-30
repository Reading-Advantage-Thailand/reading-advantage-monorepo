/**
 * Checks the CSS of a built Next app for the two faults that left company apps without
 * padding and button colour. Run it in the app folder after `next build`.
 */
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const root = join(process.cwd(), ".next", "static");
const css = readdirSync(root, { recursive: true })
  .filter((file) => String(file).endsWith(".css"))
  .map((file) => readFileSync(join(root, String(file)), "utf8"))
  .join("\n");

const faults = [];

// The minifier can join selectors, so a rule body can start after a selector list.
const body = (utility) =>
  new RegExp(`\\.${utility}(?![\\w\\\\/-])[^{}]*\\{([^{}]*)`).exec(css)?.[1];

// Classes that the shared UI package uses. Tailwind writes them only when it scans the package.
const sharedRules = {
  "Card padding (space-y-1.5)": ".space-y-1\\.5",
  "Button icon size ([&_svg]:size-4)": ".\\[\\&_svg\\]\\:size-4",
};
for (const [name, selector] of Object.entries(sharedRules)) {
  if (!css.includes(selector)) faults.push(`no style rule for the shared ${name}`);
}
if (!body("bg-primary")) faults.push("no style rule for the shared Button colour (bg-primary)");

// A theme colour must be a colour. Channels such as `220 90% 35%` without hsl() are ignored.
const colour = /^(#|rgba?\(|hsla?\(|oklch\(|oklab\(|lab\(|lch\(|color\(|color-mix\(|transparent|currentcolor|white|black)/i;
const resolves = (value, depth = 0) => {
  if (colour.test(value)) return true;
  const name = /^var\((--[\w-]+)/.exec(value)?.[1];
  if (!name || depth > 4) return false;
  const values = [...css.matchAll(new RegExp(`[{;]${name}:([^;}]+)`, "g"))];
  return values.length > 0 && values.every((match) => resolves(match[1].trim(), depth + 1));
};
for (const utility of ["bg-primary", "text-primary-foreground", "bg-background"]) {
  const value = /^(?:background-)?color:([^;]+)/.exec(body(utility) ?? "")?.[1];
  if (value && !resolves(value.trim())) faults.push(`.${utility} is not a colour: ${value}`);
}

if (faults.length > 0) {
  console.error(`Built styles are broken:\n- ${faults.join("\n- ")}`);
  process.exit(1);
}
console.log("Built styles: the shared UI classes and theme colours are present.");
