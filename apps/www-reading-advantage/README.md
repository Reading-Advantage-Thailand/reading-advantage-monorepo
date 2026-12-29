# Reading Advantage Platform

A static marketing experience for Reading Advantage and related programs (Math, Science, STEM, Storytime, Zhongwen, CodeCamp, Tutor). This is a purely static brochure website with no user authentication or accounts. The Next.js 15 app router implementation lives in this repository alongside legacy static assets.

## Quick Links
- Product brief: `docs/project-brief.md`
- Product requirements: `docs/prd.md`
- Specs index: `docs/specs/README.md`
- Sprint planning: `docs/sprint/S0.md`
- Migration issue: [#8](https://github.com/Reading-Advantage-Thailand/www-reading-advantage/issues/8)

## Getting Started
```bash
npm install
npm run dev   # starts Next.js 15 app router dev server
npm run build # production build
npm run lint  # lint checks
```

## Tech Highlights
- Next.js 15 + React 19 RC with app router
- Tailwind CSS + shadcn/ui component library
- Framer Motion animation primitives
- MDX blogging pipeline (in progress)

## Workflow
We follow a spec-driven git workflow. Before starting new work:
1. Draft/update specs under `docs/specs/` (`init-spec <capability>`).
2. Plan sprint work in `docs/sprint/` and run `seed-sprint` to generate issues.
3. Reference the relevant spec + issue in branches, commits, and PRs.

See `CLAUDE.md` and `AGENTS.md` for collaboration expectations. Legacy `todo.md` items will be transitioned into specs/issues during the migration.

## Publish a change to the public site
The public site is on Cloudflare Pages since 29 December 2026. A push does not update it. Each change needs this command, daily blog posts included:

```bash
pnpm --filter www-reading-advantage deploy:pages
```

1. Commit the change and push it to `master`.
2. On the release laptop, update a clean checkout to `origin/master`.
3. Run `pnpm install` if the lockfile changed.
4. Run the photo test (see the next section). The publish command does not run it.
5. Run the publish command.
6. Open the changed page on `https://www.reading-advantage.com`.

- The command publishes the files of the checkout, with its uncommitted changes. An old checkout removes newer posts from the public site.
- The laptop needs a `wrangler` login. To renew it, run `pnpm --filter www-reading-advantage exec wrangler whoami`.
- If the checkout has no `deploy:pages` script, stop and ask the PM.

## Google fallback
- The Google Cloud Run service is the fallback until 6 January 2027.
- A push does not deploy it. To deploy it, start the workflow `CD — www-reading-advantage` by hand on `master`.

## Photo test
- Run the photo test (`e2e/photos.spec.ts`) before each publish.
- The manual Google deploy runs it too. A failed test stops that deploy.
- Run the test here against a production build: `BASE_URL=http://localhost:<port> pnpm --filter www-reading-advantage exec playwright test e2e/photos.spec.ts`
- The test counts the hero file that a page names, also with an empty alt.
