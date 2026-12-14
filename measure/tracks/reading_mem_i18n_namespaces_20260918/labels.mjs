/**
 * Label check for the Phase 1 manual verification (track reading_mem_i18n_namespaces_20260918, agent portion).
 * Reads the scans and captures of this folder. For three routes and the locales th and vi it resolves each
 * exact translation path that a client site of the route reads, in the effective catalogue of the original
 * provider. It lists absent paths, empty values and raw keys. It renders nothing: a person still inspects the pages.
 */
import { readFileSync } from "node:fs";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
const T = process.argv[2] ?? dirname(fileURLToPath(import.meta.url));
const cases = [["reading", "student/dashboard"], ["primary", "student/home"], ["primary", "student/read"]];
const out = [];
for (const [app, route] of cases) {
  const scan = JSON.parse(readFileSync(`${T}/scan-${app}.json`, "utf8"));
  const cap = JSON.parse(readFileSync(`${T}/captured-${app}.json`, "utf8"));
  const sites = scan.sites.filter((s) => (s.clientRoutes ?? []).includes(`${route} (page)`) && s.paths.length);
  const paths = [...new Set(sites.flatMap((s) => s.paths))].sort();
  for (const locale of ["th", "vi"]) {
    const cat = cap.objects[cap.effective[locale]];
    const en = cap.objects[cap.effective.en];
    const get = (o, p) => p.split(".").reduce((x, k) => (x && typeof x === "object" ? x[k] : undefined), o);
    let ok = 0, missing = [], empty = [], raw = [], same = 0;
    for (const p of paths) {
      const v = get(cat, p);
      if (v === undefined) { missing.push(p); continue; }
      if (typeof v === "string") {
        if (v.trim() === "") empty.push(p);
        else if (v === p || v === p.split(".").pop()) raw.push(p);
        else { ok++; if (v === get(en, p)) same++; }
      } else ok++;
    }
    out.push({ app, route, locale, sites: sites.length, paths: paths.length, ok, missing: missing.length, empty: empty.length, raw: raw.length, sameAsEnglish: same, missingList: missing.slice(0, 10), rawList: raw.slice(0, 5) });
  }
}
console.log(JSON.stringify(out, null, 1));
