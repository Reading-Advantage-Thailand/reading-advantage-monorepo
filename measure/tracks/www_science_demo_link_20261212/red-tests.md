# Red tests — Phase 1 Task 1.1: Route the Science demo action

Track: `www_science_demo_link_20261212`. Head: `6da7abb7df3194506b2caea9e480f97c500ab867`.
File: `apps/www-reading-advantage/src/app/[locale]/(marketing)/products/science-advantage/page.test.tsx`.
Mock: `src/test/setup.ts` renders the scoped key text (`pages.products.scienceAdvantage.<key>`) and plain anchors.

| # | Test | Rule | Why it fails today | Spec |
|---|---|---|---|---|
| 1.1 | hero demo link routes to the contact page with program=science | The anchor with text `pages.products.scienceAdvantage.hero.cta` has href exactly `/contact?program=science`. | Received `href="#waitlist"`. | A-1, A-2 |
| 1.2 | CTA replacement link routes to the contact page with program=science | The anchor with text `pages.products.scienceAdvantage.cta.buttons.requestDemo` has href exactly `/contact?program=science`. | No such element exists; the form block still stands where the replacement `Link` goes. | A-2, A-4 |
| 1.3 | page holds no form element and no email input | `document.querySelector('form')` is null and `document.querySelector('input[type=email]')` is null. | A `form` with an `input[type=email]` exists at page.tsx:399-411. | A-3 |
| 1.4 | edge: every hash link points to an id that exists in the document | Each `a[href^='#']` points to an id in the document. | Dangling link list is `['#waitlist']`; no element has that id. | A-1 |

Red command (repo root): `pnpm --filter www-reading-advantage exec vitest run science-advantage/page.test`.
Exit code: 1. Failing: 1.1, 1.2, 1.3, 1.4. Passing controls: the 4 pre-existing layout tests (image break, editorial layout, overlapping section, value cards).

Lint: `pnpm --filter www-reading-advantage exec eslint` on the test file. Exit code: 0.

## Red tests — Phase 1 Task 1.3: Closing link contrast (finding C-1)

Track: `www_science_demo_link_20261212`. Head: `81a12024a79d5989ccc95d547477be9b9ea3d9b2`.
File: `apps/www-reading-advantage/src/app/[locale]/(marketing)/products/science-advantage/page.test.tsx`.
Source: Review C finding C-1 (Major) and the UX browser review. The closing link keeps white 18 px bold text on a light rose gradient. Lowest measured contrast is 2.76:1. AA needs 4.5:1. The hero link already pairs a solid background with its label at 8.02:1.

A class assertion is the practical unit-test form of a contrast rule. The real check is the contrast measurement in the UX browser review.

| # | Test | Rule | Why it fails today | Spec |
|---|---|---|---|---|
| 1 | closing link uses a solid background class and no gradient class (A-6) | The anchor holds `bg-rose-800` or the hero solid class, and no `bg-gradient-*`, `from-*`, `via-*`, or `to-*` token sits on the anchor or its background wrapper. | The anchor holds `bg-gradient-to-r from-rose-400 to-rose-600` and neither solid class. | A-6 |
| 2 | closing link keeps the white label class on a non-gradient background (A-6) | The anchor holds `text-white` with no gradient token on the anchor or its background wrapper. | The anchor holds `text-white` but also `bg-gradient-to-r from-rose-400 to-rose-600`. | A-6 |
| 3 | edge: closing link hover state is also solid with no gradient class (A-6) | No `hover:bg-gradient-*`, `hover:from-*`, `hover:via-*`, or `hover:to-*` token sits on the anchor. | The anchor holds `hover:from-rose-600 hover:to-rose-600`. | A-6 |
| 4 | control: closing link href is still /contact?program=science (A-6) | The anchor href stays exactly `/contact?program=science`. | Passes today. Labelled control. | A-6 |

Red command (repo root): `pnpm --filter www-reading-advantage exec vitest run science-advantage/page.test`.
Exit code: 1. Failing: 1, 2, 3. Passing controls: test 4 plus the 8 pre-existing tests (4 layout, 4 from task 1.1).

Lint: `pnpm --filter www-reading-advantage exec eslint` on the test file. Exit code: 0.
