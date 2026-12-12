// Compose the final result JSON and log from ux/scripts/results.json. No browser, no server.
const fs = require('node:fs');
const root = 'measure/runs/www_managed_service_link_20261212', dir = root + '/ux';
const r = JSON.parse(fs.readFileSync(dir + '/scripts/results.json', 'utf8'));
const HEAD = '36ac0158d4f97de08bfb8cea132b6b0923cfb380', BASE = 'fa82e204ebfb460d09914eb82bbda1233b831ca2';
const phase = 'Phase 1: Repair the Managed Service article link';
const tagRe = /^(en|th) 1440×900 link \/(en|th)\/blog\/tag\/[^:]+: HTTP 404\.$/;
// The raw check marks every own-origin link with HTTP 400 or more as a blocker. The ten tag-chip links are
// adjudicated as finding U-1 (out of scope, pre-existing). Every other raw blocker stays a blocker.
const tagRaw = r.blockers.filter((b) => tagRe.test(b));
const blockers = r.blockers.filter((b) => !tagRe.test(b));
const rows = r.table.filter((t) => t.articleStatus !== undefined);
const complete = rows.length === 4 && rows.every((t) => t.articleStatus === 200 && t.landingStatus === 200 && t.ctaHref && t.landingH1 && t.ctaInViewport === true);
const pass = blockers.length === 0 && r.screenshots.length === 8 && complete && tagRaw.length === 10;
const sizes = r.screenshots.map((f) => fs.statSync(f).size);
const nonblocking = [
  'U-1 [Major, pre-existing, outside this card]: The five tag chips under the article title link to pages that return HTTP 404 in en and th: /{locale}/blog/tag/ep programs, thai education, english program, managed services, edtech (10 links, 10 HTTP 404). The route /blog/tag/[tag] does not exist under apps/www-reading-advantage/src/app and never existed in git history. Source: src/components/blog/blog-tags.tsx:14, shared by every post and unchanged since the phase base. It is outside the three files of spec section 4. Spec section 3 sends such a link to a plan note for the orchestrator. Do not fix it in this card.',
  'U-2 [Minor, pre-existing]: The article page renders three visible h1 elements with the same text (HeroSection, BlogHeader at src/components/blog/blog-header.tsx:23, and the Markdown "# " line in the prose). All four combinations show 3. The landing page has one h1. Every post shares this structure. No change in this card.',
  'U-3 [Minor, expected by spec section 5]: The CTA reads "Managed Service" twice (description and button). The prose, the "On this page" list and the tag chip still read "Managed Services" (en 4 mentions at 390 px and 5 at 1440 px; th 5 and 6). Spec section 5 states the CTA name change is expected and is not a copy rewrite. No action. A copy owner can align the terms later.',
  'U-4 [Minor, by design]: The bold path /services/managed-service is plain bold text, not a link (spec section 1: Green adds no Markdown link). A reader cannot click it. The ProductCTA box below it is the clickable link. No action.',
  'U-5 [Minor, pre-existing copy]: The CTA description reads "Explore how Managed Service can help your child." (th: "สำรวจว่า Managed Service สามารถช่วยเหลือลูกของคุณได้อย่างไร"). The article closes with a call to schools. The text comes from the shared locale string components.blog.productCta. Spec section 3 allows no new Thai string. No change in this card.',
  'U-6 [Minor, fact for the orchestrator]: The destination page shows an "IN PLANNING" badge (th "อยู่ระหว่างการวางแผน") and the subtitle "Planned Service" (th "บริการที่วางแผนไว้"). The CTA reads "Learn more about Managed Service". The spec chose this page. No action in this card.',
  'U-7 [Minor, observation]: At 390 px the CTA link wraps to two lines ("Learn more about Managed / Service") with the arrow at the right edge. The box is 308×48 px. At 1440 px the link is one line, 311.6×24 px (en) and 313.2×24 px (th), which meets the WCAG 2.2 AA 24 px minimum. Keyboard focus shows the browser default ring (outline auto, 1px, offset 1px; rgb(229, 151, 0) in phone emulation, rgb(16, 16, 16) on desktop). Link text contrast is 6.68:1 at 390 px and 6.75:1 at 1440 px.',
  'U-8 [Minor, dev-run observation]: The dev console shows 0 errors in all four combinations. It shows warnings only: Next.js image aspect-ratio warnings for /images/small-group.png and /images/teacher-assisting-students.png on the Managed Service page (1440 px runs), and a Largest Contentful Paint hint for the article cover image. The code of those pages is outside this card. The blog index control shows no error. In th at 390 px it shows the same kind of LCP hint for another cover image.'
];
const perLocale = (loc) => r.linkChecks.filter((s) => s.includes(` ${loc === 'en' ? '/en' : '/th'}`) && s.startsWith(loc)).join('; ');
const evidence = [
  `The starting HEAD matched ${HEAD}. run.sh asserted it before the server started. HEAD was the same after the run. The head_is_current field is true.`,
  'git diff --stat fa82e204e HEAD -- apps lists five files: the two Markdown posts (4 lines each file), the Thai segments JSON (2 lines) and the two test files internal-links.test.ts and internal-links.adversarial.test.ts. git diff --stat 1cb6e8c00 HEAD for the three content files is empty: the production content is unchanged since Green commit 1cb6e8c00.',
  'git status --short -- apps and git diff --numstat -- apps were identical before and after the run. The dirty files of other streams (three next-env.d.ts files, apps/www-reading-advantage/AGENTS.md and four untracked paths) did not change. The run did not stage them.',
  `Local Chromium ${r.chromium}, Playwright ${r.playwright}. Phone contexts used isMobile and hasTouch. All contexts used DPR 1. The check blocked every request outside http://localhost:3014 and every non-GET request. It aborted ${r.aborted.length} requests.`,
  'First attempt: next dev printed an upgrade reminder and exited in the middle of the run (net::ERR_CONNECTION_REFUSED after the first article). The reminder asked the agent to run a Next.js upgrade and to ask the user about it. This role did not act on it: no upgrade ran and no file changed. The check script was corrected (the link has a 300 ms colour transition that made a first contrast reading wrong; the Tab start point was reset to the top of the document). The whole run was repeated with a fresh server. The results below are from the second run only.',
  'Second run: heavy-run.sh ran the command. The dev server (next dev -p 3014, Next.js 16.4.1, Turbopack) was ready after 9 s on the first start and stayed up. The dev log is /tmp/opencode/www-link-ux-dev.log (not in the repo): 49 GET lines, 39 with HTTP 200 and 10 with HTTP 404 (the ten tag-link fetches of the link check), no error line.',
  'No form was submitted. The check clicked only the CTA link.',
  ...r.evidence,
  `Own-origin link sweep (every unique a[href] inside main on the article page at 1440 px, 40 at most, Node fetch without redirects): ${r.linkChecks.length} links. en: ${perLocale('en')}. th: ${perLocale('th')}. Ten tag links returned HTTP 404 (finding U-1). Every other link returned HTTP 200, including the CTA target and the contact page.`,
  'Summary check 1 (article text): in en and th, at 390 px and 1440 px, the article loads with HTTP 200. The rendered text holds 0 occurrences of /products/managed-services, and the page HTML holds 0. The body holds exactly one bold span that starts with "/": <strong> (font weight 600) with the text /services/managed-service, not inside a link.',
  'Summary check 2 (CTA box): the ProductCTA box shows once. The link href attribute reads exactly /en/services/managed-service in en and /th/services/managed-service in th. The label reads "Managed Service" in the description and in the button text. The word "Managed Services" does not appear in the box. en: "Explore how Managed Service can help your child." and "Learn more about Managed Service". th: "สำรวจว่า Managed Service สามารถช่วยเหลือลูกของคุณได้อย่างไร" and "เรียนรู้เพิ่มเติมเกี่ยวกับ Managed Service".',
  'Summary check 3 (click): after the tap (390 px) or the click (1440 px) the browser landed on /{locale}/services/managed-service. The click fetched the page with HTTP 200. A document reload returned HTTP 200 in all four combinations. The visible h1 reads "Managed Service" (en) and "บริการจัดการแบบครบวงจร" (th). The click opened no page and no dialog. The console shows 0 errors. The only own-origin network failure is one RSC request that the navigation cancelled (net::ERR_ABORTED; 3 of 4 combinations). No own-origin response of 400 or more occurred except the ten tag links of the link sweep.',
  'Summary check 4 (layout): no horizontal scroll. Article page: scrollWidth equals clientWidth (390/390 and 1440/1440). Landing page: the same. The CTA box lies fully inside the viewport (box 358×198 px at 390 px, left and right margin 16 px; 928×150 px at 1440 px). The link lies fully inside the box. The hit-test grid reaches the link in 15 of 15 points and the box in 9 of 9. No fixed or sticky element overlaps the box. The gap to the neighbouring blocks is 32 px.',
  `Screenshots: ${r.screenshots.length} WebP files (4 CTA in view, 4 landing at the top); the largest is ${Math.max(...sizes)} bytes (limit 400000). The Next.js dev indicator is hidden in the pictures only.`,
  'This run covers criterion A-5 (the UX check). It did not repeat A-1 to A-4 or A-6. It did not run vitest, lint or tsc; the role gate runs them.'
].filter(Boolean);
const wb = { screenshots: r.screenshots.filter(Boolean), accessibility_snapshots: r.snapshots.filter(Boolean), interactions: r.interactions.filter(Boolean) };
const files = [
  `${root}/ux-browser-36ac015.json`, `${root}/ux-browser-36ac015.log`,
  ...r.screenshots,
  `${dir}/scripts/run.sh`, `${dir}/scripts/check.cjs`, `${dir}/scripts/finish.cjs`, `${dir}/scripts/results.json`,
  `${dir}/scripts/apps-status-before.txt`, `${dir}/scripts/apps-status-after.txt`,
  `${dir}/scripts/apps-numstat-before.txt`, `${dir}/scripts/apps-numstat-after.txt`, `${dir}/scripts/apps-diff-phase-base.txt`
];
const summary = pass
  ? `Pass. No Blocker. In en and th at 390 px and 1440 px the article loads with HTTP 200, shows the bold path /services/managed-service and no /products/managed-services, and the CTA link has the exact href /{locale}/services/managed-service with the label "Managed Service". The tap or click lands on that page with HTTP 200 and its h1. No horizontal scroll, no console error. One Major finding outside this card: the five tag chips return HTTP 404 (U-1). Result: ${root}/ux-browser-36ac015.json; ${root}/ux-browser-36ac015.log.`
  : `Fail. ${blockers.length} blocker(s). First: ${blockers[0] || 'incomplete result table or screenshots'}`;
const j = {
  schema_version: 1,
  role: 'measure-ux-browser-review',
  track_id: 'www_managed_service_link_20261212',
  track: 'www_managed_service_link_20261212',
  phase,
  route: 'claude-agent/sonnet#xhigh',
  baseline_sha: BASE, phase_base_sha: BASE, role_base_sha: HEAD, audited_head_sha: HEAD, head_is_current: true,
  status: pass ? 'pass' : 'fail',
  verdict: pass ? 'pass' : 'fail',
  summary,
  blocking_findings: blockers,
  nonblocking_findings: nonblocking,
  evidence,
  commands: [
    'git rev-parse HEAD',
    'git diff --stat fa82e204ebfb460d09914eb82bbda1233b831ca2 HEAD -- apps',
    'git diff --stat 1cb6e8c00 HEAD -- the three content files',
    "/home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c '/bin/bash /home/daniebo/Desktop/reading-advantage-monorepo/measure/runs/www_managed_service_link_20261212/ux/scripts/run.sh'",
    'node measure/runs/www_managed_service_link_20261212/ux/scripts/finish.cjs',
    'pgrep -af "next dev|next-server"; ss -H -ltn "sport = :3014"; git rev-parse HEAD'
  ],
  changed_files: files,
  test_strategy_violations: [], live_contract_violations: [], prod_wiring_violations: [], route_parity_violations: [],
  retry_recommendation: 'none',
  confidence: 'high',
  ux_applicability: 'applicable',
  webbridge_status: 'healthy',
  webbridge_evidence: wb,
  head_at_browser_finish: HEAD,
  head_at_report_validation: HEAD
};
for (const [k, v] of Object.entries(j)) if (Array.isArray(v) && v.some((s) => typeof s !== 'string' || !s)) throw new Error('Bad list: ' + k);
for (const [k, v] of Object.entries(wb)) if (v.some((s) => typeof s !== 'string' || !s)) throw new Error('Bad list: ' + k);
fs.writeFileSync(`${root}/ux-browser-36ac015.json`, JSON.stringify(j, null, 2) + '\n');
const log = `MEASURE_AGENT_RESULT
run_id: 10628
role: measure-ux-browser-review
status: ${pass ? 'pass' : 'fail'}
track: www_managed_service_link_20261212
phase: ${phase}
commits: one chore(measure) commit of these files; the SHA is in the final message
tests_run: One heavy-run.sh command ran a local next dev server on port 3014 and a Playwright check. It covered en and th at 390×844 and 1440×900 (4 combinations): ${blockers.length} blockers, 4 CTA clicks or taps, 0 console errors, 24 own-origin link fetches (10 tag links returned HTTP 404). The server stopped; pgrep matched no next dev process. A first attempt died when next dev exited after an upgrade reminder; it was repeated once.
files: ${root}/ux-browser-36ac015.json; ${root}/ux-browser-36ac015.log; ${dir}/ (8 WebP files, scripts/)
plan_updates: none
known_failures: ${pass ? 'No Blocker. U-1 Major, outside this card: the five tag chips under the title link to /{locale}/blog/tag/<tag>, which returns HTTP 404 (blog-tags.tsx:14, no route). U-2 to U-8 are Minor observations.' : blockers.join(' | ')}
handoff: ${pass ? 'Orchestrator: proceed to phase acceptance. Add a plan note for U-1 (tag chip 404 in src/components/blog/blog-tags.tsx:14), outside this card.' : 'Route the blockers to Green.'}
END_MEASURE_AGENT_RESULT
`;
fs.writeFileSync(`${root}/ux-browser-36ac015.log`, log);
console.log(pass ? 'PASS' : 'FAIL', 'blockers', blockers.length, 'evidence', evidence.length, 'shots', wb.screenshots.length, 'snapshots', wb.accessibility_snapshots.length, 'interactions', wb.interactions.length, 'tagRaw', tagRaw.length, 'rows', rows.length);
