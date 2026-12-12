# Red tests — Phase 1 Task 1.1: Point the Science links at the demo arrival

Track: `www_science_demo_intent_20261212`. Head: `caeab6a23d3afb5c6d3f75092f6a4683bb8811fe`.
Files (folder `apps/www-reading-advantage/src/app/[locale]/(marketing)/products/science-advantage/`): `page.test.tsx`, `page.adversarial.test.tsx`.
Mocks: `page.test.tsx` uses the plain anchor mock of `src/test/setup.ts` (the label text is the scoped key). `page.adversarial.test.tsx` uses the real locale `Link`, spied, and real catalogs in en, th, and zh.
New href: `/contact?request=demo&program=science`. Locale form: `/${locale}/contact?request=demo&program=science`.
The hero link is found in the hero section (the `h1` section). The closing link is found in `overlapping-section`. Both have the same label, so each search stays inside its own section.

## Tests

`page.test.tsx` (en, one test each):

| # | Test | Rule | Today | Spec |
|---|---|---|---|---|
| 1.1 | hero demo link routes to the contact page with request=demo and program=science | The anchor of `hero.cta` has the href exactly `/contact?request=demo&program=science`. | Fails. Received `/contact?program=science`. | A-1 |
| 1.2 | CTA replacement link routes to the contact page with request=demo and program=science | The anchor of `cta.buttons.requestDemo` has the same exact href. | Fails. Received `/contact?program=science`. | A-1 |
| 1.4 | control: each demo link keeps program=science as its only program value | Both anchors: path `/contact`, `getAll('program')` equals `['science']`. | Control. Passes today. | A-1 |
| 1.6 | each demo link carries request=demo and no key besides request and program | Both anchors: key set equals `['program','request']`, `getAll('request')` equals `['demo']`, `getAll('program')` equals `['science']`. | Fails. The key set is `['program']`. | A-1 |
| 1.5 | the page holds exactly two contact anchors and both carry the demo href | The list of `/contact` hrefs equals `[href, href]` (exact values). | Fails. The list holds the old href twice. | A-1, A-2 |
| 4 | closing link href is the demo intent URL (A-6) | The anchor of `cta.buttons.requestDemo` has the new href. It was a control for the old href. | Fails. Received `/contact?program=science`. | A-1 |

`page.adversarial.test.tsx` (each runs in en, th, and zh):

| # | Test | Rule | Today | Spec |
|---|---|---|---|---|
| a1 | routes both named actions to the exact localized Science demo URL | The hero link and the `overlapping-section` link each have the href exactly `/${locale}/contact?request=demo&program=science`. The two anchors are different elements. | Fails. Received `/${locale}/contact?program=science`. | A-1 |
| a2 | control: every contact anchor keeps program=science as its only program value | Exactly 2 anchors with path `/contact`. Each has `getAll('program')` equal to `['science']`. | Control. Passes today. | A-1 |
| a3 | gives every contact anchor request=demo and no key besides request and program | Exactly 2 contact anchors. Each has `getAll('request')` equal to `['demo']` and a key set equal to `['program','request']`. | Fails. `getAll('request')` is `[]`. | A-1 |
| a4 | passes the exact demo href to exactly two Link calls | The `Link` calls with an href that starts with `/contact` have the hrefs `[DEMO, DEMO]`. `onClick` and `onNavigate` are undefined. | Fails. The hrefs are the old value. | A-1 |
| a5 | shows the hero link and the closing link, each in its own section | Each link is found in its own section by role and name. Each passes `toBeVisible()` and has a computed font size other than `0px`. | Control. Passes today. | A-5 |

Passing controls today: 1.4, a2 (x3), a5 (x3), and the 4 layout tests, the 1.3 form test, and the 3 closing-link style tests (A-6) of `page.test.tsx`, and the 2 other tests (anchors named, waitlist messages) of `page.adversarial.test.tsx` (x3).

## Red command

Command (repo root, through the wrapper): `pnpm --filter www-reading-advantage exec vitest run science-advantage`.
Exit code: 1. Result: 14 failed, 21 passed (35 tests).
Failing: 1.1, 1.2, 1.5, 1.6, 4 (`page.test.tsx`) and a1, a3, a4 in en, th, and zh (9 tests).
Lint (`eslint` on the two test files): exit 0. Type check (`tsc --noEmit`): exit 0.

## Mutations

Each mutation is a temporary edit of `page.tsx` on top of the Green state (both hrefs already the new value). The Green state alone gives exit 0 with 35 of 35 passing. After each run, `git checkout -- page.tsx` restored the file. Each run exits 1. Every mutation fails at least one test, so none survives. "ids" lists the failing tests; a1, a3, a4 each fail in en, th, and zh unless the cell says otherwise.

| # | Mutation | Resulting href | Failing ids |
|---|---|---|---|
| m1 | hero link reverts to the old value | hero `/contact?program=science` | 1.1, 1.5, 1.6, a1, a3, a4 |
| m2 | closing link reverts to the old value | closing `/contact?program=science` | 1.2, 1.5, 1.6, 4, a1, a3, a4 |
| m3 | `program` dropped | `/contact?request=demo` | 1.1, 1.2, 1.4, 1.5, 1.6, 4, a1, a2, a3, a4 |
| m4 | `request` dropped | `/contact?program=science` | 1.1, 1.2, 1.5, 1.6, 4, a1, a3, a4 |
| m5 | order swapped | `/contact?program=science&request=demo` | 1.1, 1.2, 1.5, 4, a1, a4 |
| m6 | `request=Demo` | `/contact?request=Demo&program=science` | 1.1, 1.2, 1.5, 1.6, 4, a1, a3, a4 |
| m7 | extra key `utm` | `/contact?request=demo&program=science&utm=x` | 1.1, 1.2, 1.5, 1.6, 4, a1, a3, a4 |
| m8 | hard-coded `/en` prefix | `/en/contact?request=demo&program=science` | 1.1, 1.2, 1.4, 1.5, 1.6, 4, a1, a4 |
| x1 | hero target is `/contact` only | hero `/contact` | 1.1, 1.4, 1.5, 1.6, a1, a2, a3, a4 |
| x2 | closing target is `/contact?request=demo` | closing `/contact?request=demo` | 1.2, 1.4, 1.5, 1.6, 4, a1, a2, a3, a4 |
| x3 | third link added with the same href | a third anchor with the new href | 1.5, a2, a3, a4 (en, th, zh; a1 passes) |
| x4 | plus in the query | `/contact?request=demo+program=science` | 1.1, 1.2, 1.4, 1.5, 1.6, 4, a1, a2, a3, a4 |
| x5 | semicolon in the query | `/contact?request=demo;program=science` | 1.1, 1.2, 1.4, 1.5, 1.6, 4, a1, a2, a3, a4 |
| x6 | duplicate `program` key | `/contact?request=demo&program=science&program=x` | 1.1, 1.2, 1.4, 1.5, 1.6, 4, a1, a2, a4 |
| x7 | hash added | `/contact?request=demo&program=science#top` | 1.1, 1.2, 1.5, 4, a1, a4 |
| x8 | hero link `style={{display:"none"}}` | new href, link hidden | a5 (en, th, zh), a1, and the "keeps anchors named" test |
| x9 | closing link `style={{fontSize:0}}` | new href, font size 0 | a5 (en, th, zh) |
| x10 | closing label text replaced by `hero.cta` | new href, wrong label | 1.2, 1.1, 1.4, 1.6, 4, and the 3 closing-link style tests |
| x11 | hero order swapped, closing correct | hero `/contact?program=science&request=demo` | 1.1, 1.5, a1, a4 |

## Handoff for Green

Change only the two href strings of `page.tsx` (lines 89 and 400) from `/contact?program=science` to `/contact?request=demo&program=science`. No other change.
