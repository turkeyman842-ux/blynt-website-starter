# Blynt Website Starter

Reusable, dependency-free starter for customer websites. Static HTML, CSS and plain JavaScript, built by a small Node script and hosted on Netlify.

**This repo never contains customer data or secrets.** Each customer gets a separate project (see docs/CUSTOMER-PROJECT-SETUP.md). Business documents (pricing, sales, strategy) live in the business-operations repo, not here.

Version: see `package.json` and `CHANGELOG.md`. Known gaps: `KNOWN-ISSUES.md`.

## Quick start (demo build)
Requires Node 22 or newer (Node 20 reached end of life on 2026-04-30). No `npm install` is needed: there are no dependencies.
```
node --test                 # unit tests (34)
node scripts/build.mjs      # builds dist/ from the example config (demo only)
node scripts/check.mjs      # quality checks on dist/
```
`npm run verify` runs all three. `node scripts/check.mjs --strict` also fails while sample-content markers (`data-placeholder`) remain; customer builds must pass strict.

## What is in the starter
The core is the build script, pages, form, SEO and the checks. `scripts/monitor.mjs`, `docs/MAINTENANCE.md` and `docs/RECOVERY*.md` are optional and only used once a maintenance agreement exists.

| Area | Where |
|------|-------|
| Responsive layout, header, mobile navigation, skip link | `src/partials/`, `src/css/`, `src/js/nav.js` |
| Accessible forms, error summary, validation | `src/contact.html`, `src/js/form-validation.js` |
| SEO metadata, canonical, sitemap, robots, structured data | `src/partials/head.html`, `scripts/build.mjs` |
| Analytics hook (off by default) | `src/js/analytics.js` |
| Security headers, deployment config | `netlify.toml` |
| Maintenance monitoring and procedures | `scripts/monitor.mjs`, `docs/MAINTENANCE.md` |
| Recovery procedures and drills | `docs/RECOVERY.md`, `docs/RECOVERY-DRILLS.md` |
| Tests, checks and QA audit | `tests/`, `scripts/check.mjs`, `tests/browser/qa.py`, `docs/QA-REPORT-0.1.1.md` |
| Integration patterns (booking, quote, payment, secrets) | `docs/INTEGRATIONS.md` (documented, not implemented) |

## Layout
```
config/site.config.example.json   per-customer settings template
src/                              pages (*.html), partials/, css/, js/, assets/
scripts/build.mjs, check.mjs      build and quality checks
tests/                            node:test unit tests, optional browser smoke test
docs/                             components, customer setup, integrations, deployment, testing, ownership transfer
```

## Rules
- No customer names, contact details, content or secrets in this repo. Use `config/site.config.json` only in a customer project.
- Keep it dependency-free unless a dependency clearly earns its maintenance cost; record any addition in `DEPENDENCIES.md`.
- Test every change against the demo (docs/TESTING.md) before any customer project reuses it. Record breaking changes in `CHANGELOG.md`.
