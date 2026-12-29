// Renders every page once at build time, so that the Worker only reads files.
// It starts the built site locally, follows the sitemap and the page links, and
// stores the HTML and the page data of each address below public/_prerender.
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { headFaults, oneTitle } from "./pages-head-check.mjs";

const out = path.resolve("../../.pages-www");
const store = path.join(out, "public/_prerender");
const base = "http://127.0.0.1:8788";
const PAGE_PATH = /^\/(en|th|zh)(\/[a-z0-9-]+)*$/;
const LOCALES = ["en", "th", "zh"];
const PAGES = "src/app/[locale]";

/**
 * Lists the addresses that have a page file or a post file, so that a page without
 * a link does not become a 404.
 * @returns The addresses without the language part.
 */
function pageRoutes() {
  const pages = fs
    .readdirSync(PAGES, { recursive: true })
    .filter((file) => path.basename(file) === "page.tsx" && !file.includes("["))
    .map((file) => file.split("/").slice(0, -1).filter((part) => !part.startsWith("(")))
    .map((parts) => parts.map((part) => `/${part}`).join(""));
  const posts = ["en", "th"].flatMap((locale) =>
    fs
      .readdirSync(path.join(PAGES, "(marketing)/blog/posts", locale))
      .filter((file) => file.endsWith(".md"))
      .map((file) => `/blog/${file.slice(0, -3)}`),
  );
  return [...pages, ...new Set(posts)];
}

fs.rmSync(store, { recursive: true, force: true });
const server = spawn(path.resolve("../../node_modules/.bin/wrangler"), ["pages", "dev", "--port", "8788", "--ip", "127.0.0.1", "--binding", "SNAPSHOT=1"], {
  cwd: out,
  stdio: "ignore",
  detached: true,
});

const index = {};

/**
 * Stores one rendered response.
 * @param key The file name below the store.
 * @param response The rendered response.
 * @returns The body text.
 */
async function save(key, response) {
  const body = oneTitle(await response.text());
  if (body.includes("127.0.0.1")) throw new Error(`${key} holds the local address`);
  const headers = Object.fromEntries(
    [...response.headers].filter(([name]) => name === "content-type" || name.startsWith("x-vinext-")),
  );
  const preload = (response.headers.get("link") ?? "").split(/,\s*(?=<)/).filter((link) => link.includes("rel=preload"));
  if (preload.length) headers.link = preload.join(", ");
  index[key] = [response.status, headers];
  const file = path.join(store, key);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, body);
  return body;
}

try {
  for (let attempt = 0; ; attempt += 1) {
    if (await fetch(`${base}/robots.txt`).then((response) => response.ok, () => false)) break;
    if (attempt > 120) throw new Error("The local server did not start");
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  const sitemap = await (await fetch(`${base}/sitemap.xml`)).text();
  const queue = [...sitemap.matchAll(/<loc>[^<]*?\/\/[^/<]+([^<]*)<\/loc>/g)].map((match) => match[1]);
  for (const locale of LOCALES) {
    // The worker serves /{locale}/404 for each unknown address.
    for (const route of [...pageRoutes(), "/404"]) {
      if (!queue.includes(`/${locale}${route}`)) queue.push(`/${locale}${route}`);
    }
    // The contact page reads these two query values.
    queue.push(`/${locale}/contact?request=demo`, `/${locale}/contact?program=science`);
    queue.push(`/${locale}/contact?request=demo&program=science`);
  }
  const seen = new Set(queue);
  const failures = [];
  while (queue.length) {
    const address = queue.shift();
    const url = new URL(address, base);
    const variant = [url.searchParams.get("request") === "demo" && ".demo", url.searchParams.get("program") === "science" && ".science"]
      .filter(Boolean)
      .join("");
    const page = await fetch(url, { redirect: "manual" });
    if (page.status >= 500) failures.push(`${address} ${page.status}`);
    // Redirects stay with the server, which answers them without a render.
    if (page.status !== 200 && page.status !== 404) continue;
    const html = await save(`${url.pathname.slice(1)}${variant}.page`, page);
    failures.push(...headFaults(html).map((fault) => `${address}: ${fault}`));
    const data = await fetch(url, { headers: { RSC: "1", Accept: "text/x-component" } });
    if (data.status >= 500) failures.push(`${address} data ${data.status}`);
    await save(`${url.pathname.slice(1)}${variant}.data`, data);
    for (const [, href] of html.matchAll(/href="([^"#]+)"/g)) {
      const target = href.split("?")[0];
      if (PAGE_PATH.test(target) && !seen.has(target)) {
        seen.add(target);
        queue.push(target);
      }
    }
  }
  if (failures.length) throw new Error(`Pages failed: ${failures.join(", ")}`);
  for (const locale of LOCALES) {
    for (const kind of ["page", "data"]) {
      const [status] = index[`${locale}/404.${kind}`] ?? [];
      if (status !== 404) throw new Error(`${locale}/404.${kind} has status ${status}`);
    }
  }
  fs.writeFileSync(path.join(store, "index.json"), JSON.stringify(index));
  // Pages serves this file for a missing asset in the folders that skip the worker.
  fs.copyFileSync(path.join(store, "en/404.page"), path.join(out, "public/404.html"));
  // Both change only with a build, so the Worker serves them as files.
  fs.writeFileSync(path.join(out, "public/sitemap.xml"), sitemap);
  fs.writeFileSync(path.join(out, "public/robots.txt"), await (await fetch(`${base}/robots.txt`)).text());
  const statuses = Object.values(index).map(([status]) => status);
  console.log(`stored ${statuses.length} files, ${statuses.filter((status) => status === 404).length} with status 404`);
} finally {
  process.kill(-server.pid);
}
