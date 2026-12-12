// Compose the final result JSON and log from ux/scripts/results.json. No browser, no server.
const fs = require('node:fs');
const root = 'measure/runs/www_science_demo_intent_20261212', dir = root + '/ux';
const r = JSON.parse(fs.readFileSync(dir + '/scripts/results.json', 'utf8'));
const HEAD = '9d4a70b1977ef33ac155a93ad690477da80f0ca4', BASE = 'caeab6a23d3afb5c6d3f75092f6a4683bb8811fe';
const phase = 'Phase 1: Point the Science links at the demo arrival';
const blockers = r.blockers.filter(Boolean);
const pass = blockers.length === 0 && r.screenshots.length === 12;
const sizes = r.screenshots.map((f) => fs.statSync(f).size);
const nonblocking = [
  'N-1 [Observation, by design]: The Science links read "Request Demo" and "ขอสาธิต". The arrival purpose line reads "Book a 20-min demo" and "จองสาธิต 20 นาที". The words differ and the meaning matches. The spec fixes this wording (sections 1 and 5). No action for this card.',
  'N-2 [Observation, by design]: All three arrival email links carry only the demo label as subject. The subject does not name Science Advantage. Spec section 1 states this gap. The closeout lists it as a fact for the PM.',
  'N-3 [Observation]: Both Science links use the browser default focus ring (outline auto, 1px, offset 1px). The ring was visible in all eight focus checks. The ring is rgb(16, 16, 16) on desktop and rgb(229, 151, 0) in phone emulation. The orange ring measures 2.40:1 against the white card and 3.34:1 against the rose link (computed). No author-styled ring exists. No change is needed for this card.'
];
const evidence = [
  `The starting HEAD matched ${HEAD}. run.sh asserted it before the server started. HEAD was the same after the run. The head_is_current field is true.`,
  'git diff --stat 751e4e9d4 HEAD -- apps lists one file: products/science-advantage/page.adversarial2.test.tsx (65 insertions). No production file under apps/ changed since 751e4e9d4.',
  'git diff caeab6a23d3afb5c6d3f75092f6a4683bb8811fe..HEAD -- products/science-advantage/page.tsx changes only line 89 and line 400. Each line changes only the href, from /contact?program=science to /contact?request=demo&program=science.',
  'git status --short -- apps was identical before and after the run (8 entries that existed before). The run did not modify apps/www-reading-advantage/next-env.d.ts.',
  `Local Chromium ${r.chromium}, Playwright ${r.playwright}. Phone contexts used isMobile and hasTouch. All contexts used DPR 1. The check blocked every request outside http://localhost:3013 and every non-GET request. It aborted ${r.aborted.length} requests.`,
  'heavy-run.sh gave a slot at once. The dev server (next dev -p 3013, Next.js 16.4.1) was ready after 10 s on the first start. No upgrade nudge appeared. dev.log holds only HTTP 200 lines and no error or warning.',
  'No form was submitted. No mailto link was clicked. The check read the three mailto hrefs from the DOM only.',
  ...r.evidence,
  `Summary A-1: both links on both pages carry the exact href /{locale}/contact?request=demo&program=science (en and th, both widths). The query holds the keys request and program once each and no other key. The hero link sits in the section that holds the h1. The closing link sits in the overlapping-section.`,
  'Summary visibility (closes Review A Minor A-1): hero link 238.6×68 px (en) and 166×68 px (th); closing link 222.6×60 px (en) and 150×60 px (th). All four are 44 px high or more at 390 px. Each box lies fully inside the viewport and the document. Computed opacity is 1. Font size is 18 px. The hit test reaches the link. Contrast is 8.02:1 for hero (rgb(159, 18, 57) on white) and 8.02:1 for closing (white on rgb(159, 18, 57)). The pixel check gave the same 8.02:1.',
  'Summary A-5: after each of the eight clicks (hero and closing, both locales, both widths) the browser landed on /{locale}/contact?request=demo&program=science. The document reload returned HTTP 200. The click opened no page and no dialog. The arrival showed the intro line, then the purpose line, the program line and the next-step line, in DOM and visual order. Computed opacity was 1 and each line lay inside the first viewport. The lowest sampled contrast was 6.49:1 (intro) and 6.68:1 (the three required lines). No raw query text appeared.',
  'Summary mailto: the three arrival email links in each of the four configurations read mailto:support@reading-advantage.com?subject=Book%20a%2020-min%20demo (en) and mailto:support@reading-advantage.com?subject=%E0%B8%88%E0%B8%AD%E0%B8%87%E0%B8%AA%E0%B8%B2%E0%B8%98%E0%B8%B4%E0%B8%95%2020%20%E0%B8%99%E0%B8%B2%E0%B8%97%E0%B8%B5 (th, the label "จองสาธิต 20 นาที"). The three hrefs are identical in each configuration.',
  'Summary document: no horizontal overflow (client, scroll and body widths equal the viewport width) on all eight page loads. Each page has one h1. The Science page has no form, no form field and no email input.',
  `Screenshots: ${r.screenshots.length} WebP files; the largest is ${Math.max(...sizes)} bytes (limit 400000).`,
  'This run covers A-1 (the rendered href) and A-5 (the UX check). It did not repeat A-2, A-3 or A-4. It did not run vitest, lint or tsc.'
].filter(Boolean);
const wb = { screenshots: r.screenshots.filter(Boolean), accessibility_snapshots: r.snapshots.filter(Boolean), interactions: r.interactions.filter(Boolean) };
const files = [
  `${root}/ux-browser-9d4a70b.json`, `${root}/ux-browser-9d4a70b.log`,
  ...r.screenshots, `${dir}/dev.log`,
  `${dir}/scripts/run.sh`, `${dir}/scripts/check.cjs`, `${dir}/scripts/finish.cjs`, `${dir}/scripts/results.json`,
  `${dir}/scripts/apps-status-before.txt`, `${dir}/scripts/apps-status-after.txt`, `${dir}/scripts/apps-diff-751e4e9d4.txt`
];
const summary = pass
  ? `Pass. No Blocker. All eight Science links (hero and closing, en and th, 390 px and 1440 px) are visible, at least 44 px high, 8.02:1 contrast, keyboard focusable, and reach /{locale}/contact?request=demo&program=science with HTTP 200. The arrival shows the purpose, program and next-step lines in order, and the three mailto subjects match. Result: ${root}/ux-browser-9d4a70b.json; ${root}/ux-browser-9d4a70b.log.`
  : `Fail. ${blockers.length} blocker(s). First: ${blockers[0]}`;
const j = {
  schema_version: 1,
  role: 'measure-ux-browser-review',
  track_id: 'www_science_demo_intent_20261212',
  track: 'www_science_demo_intent_20261212',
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
    `git diff ${BASE}..HEAD -- apps/www-reading-advantage/src/app/[locale]/(marketing)/products/science-advantage/page.tsx`,
    'git diff --stat 751e4e9d4 HEAD -- apps',
    "/home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c '/bin/bash /home/daniebo/Desktop/reading-advantage-monorepo/measure/runs/www_science_demo_intent_20261212/ux/scripts/run.sh'",
    'node measure/runs/www_science_demo_intent_20261212/ux/scripts/finish.cjs',
    'pgrep -af "next dev -p 3013"; git rev-parse HEAD'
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
fs.writeFileSync(`${root}/ux-browser-9d4a70b.json`, JSON.stringify(j, null, 2) + '\n');
const log = `MEASURE_AGENT_RESULT
run_id: 10545
role: measure-ux-browser-review
status: ${pass ? 'pass' : 'fail'}
track: www_science_demo_intent_20261212
phase: ${phase}
commits: none
tests_run: One heavy-run.sh command ran a local next dev server on port 3013 and a Playwright check. ${pass ? 'It passed' : 'It failed'} for en and th at 390×844 and 1440×900: ${r.blockers.length} blockers, 8 clicks, 12 mailto reads of 3 links each (36 hrefs). The server stopped; pgrep matched only the checking shell.
files: ${root}/ux-browser-9d4a70b.json; ${root}/ux-browser-9d4a70b.log; ${dir}/ (12 WebP files, dev.log, scripts/)
plan_updates: none
known_failures: ${pass ? 'No Blocker. Three observations: N-1 label wording differs by design, N-2 the subject omits the program by design, N-3 the focus ring is the browser default.' : blockers.join(' | ')}
handoff: ${pass ? 'Orchestrator: proceed to phase acceptance.' : 'Route the blockers to Green.'}
END_MEASURE_AGENT_RESULT
`;
fs.writeFileSync(`${root}/ux-browser-9d4a70b.log`, log);
console.log(pass ? 'PASS' : 'FAIL', 'evidence', evidence.length, 'shots', wb.screenshots.length, 'snapshots', wb.accessibility_snapshots.length, 'interactions', wb.interactions.length);
