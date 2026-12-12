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
