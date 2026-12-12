# Red tests — Home demo handoff

Track: `www_home_demo_handoff_20261212`. Phase 1, task 1.1.
Base: `9ea63b4ab5cc347b82ed763477ffdf21fb35c95f`.
Date: 2026-12-12.

## Test rows

| ID | Test | Rule | Why it fails today, or why it is a control | Spec criterion |
|---|---|---|---|---|
| H-1 | home impact CTA href is `/contact?request=demo` | Fix href | Fails: the link still points to `/contact` | A-1 |
| H-2 | home hero CTA href is `/contact?request=demo` | Fix href | Fails: the link still points to `/contact` | A-1 |
| H-3 | both `secondaryCta` links keep `/mastery-advantage` | Edge case | Control: passes today and must keep passing | A-1 |
| C-1 | 1 neither value: generic view | Rule (c) | Control: passes today; one `email.description`, three bare mailto links | A-6 |
| C-2 | 2 `request=demo`: purpose line, two `email.description`, subject on every mailto | Rule (b) | Fails: the page ignores the query, so the purpose line is absent and the mailto links have no subject | A-2, A-3, A-7 |
| C-3 | 3 `program=science` alone: program line, no subject | Rule (b) | Fails: the page ignores the query, so the program line is absent | A-8 |
| C-4 | 4 both values: purpose line and program line | Rule (b) | Fails: the page ignores the query, so both lines are absent | A-9 |
| C-5 | 5 unknown values (`DEMO`, empty, `math`, `<script>`): generic view, no raw value in the page text | Rule (a) | Control: passes today; the page already renders no query value | A-10 |
| C-6 | 6 repeated key (array): generic view | Rule (a) | Control: passes today; an array counts as absent | A-11 |
| C-7 | 7 encoding: overridden `hero.cta` label gives `mailto:support@reading-advantage.com?subject=Book%20a%2020-min%20demo` | Rule (a) | Fails: the mailto links carry no subject today | A-2 |

## Red command

`pnpm --filter www-reading-advantage exec vitest run '(home)/page.test' 'contact/page.test' phase-4 no-gse-in-customer-copy`

Result: exit code 1. Test files 2 failed, 7 passed. Tests 6 failed, 34 passed.
The 6 failures are H-1, H-2, C-2, C-3, C-4, C-7, each for the reason in the table.
The 5 existing phase-4 contact tests and the no-gse tests keep passing.
