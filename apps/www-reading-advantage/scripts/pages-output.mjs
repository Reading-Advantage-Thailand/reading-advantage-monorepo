import fs from "node:fs";
import path from "node:path";
import { build } from "esbuild";

// Outside the app folder, so that Wrangler reads only the Pages configuration.
const out = "../../.pages-www";
const site = path.join(out, "public");

// The build leaves a pointer to its Worker configuration, which blocks a Pages deploy.
fs.rmSync(".wrangler/deploy", { recursive: true, force: true });
fs.rmSync(out, { recursive: true, force: true });
fs.cpSync("dist/client", site, { recursive: true });
// One file: Wrangler does not load the build's module folder as a Pages `_worker.js` folder.
await build({
  entryPoints: ["dist/server/index.mjs"],
  outfile: path.join(site, "_worker.js"),
  bundle: true,
  minify: true,
  format: "esm",
  platform: "node",
  external: ["cloudflare:*"],
  logLevel: "error",
});

// These folders hold only files, so Pages serves them without a Function call.
const exclude = ["/_next/static/*", "/images/*", "/audio/*", "/media/*", "/marketing/*", "/experience/*"];
fs.writeFileSync(path.join(site, "_routes.json"), JSON.stringify({ version: 1, include: ["/*"], exclude }));

// The pages.dev addresses stay out of search results. The rules match only pages.dev hosts.
fs.appendFileSync(
  path.join(site, "_headers"),
  "\nhttps://:project.pages.dev/*\n  X-Robots-Tag: noindex\nhttps://:version.:project.pages.dev/*\n  X-Robots-Tag: noindex\n",
);

const { name, compatibility_date, compatibility_flags } = JSON.parse(fs.readFileSync("dist/server/wrangler.json"));
fs.writeFileSync(
  path.join(out, "wrangler.json"),
  JSON.stringify({ name, compatibility_date, compatibility_flags, pages_build_output_dir: "./public" }, null, 2),
);
