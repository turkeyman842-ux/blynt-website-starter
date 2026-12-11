# Changelog
Record every change. Mark breaking changes with BREAKING and say how to migrate.

## 0.2.3 - 2026-12-08
- Added `{{serviceAreasHtml}}` (escaped list items from `serviceAreas` in the config) for pages that list service areas.
- Select fields now get the same styling as inputs.
- Tests no longer depend on the starter's own sample content or colours, so they pass unchanged inside customer projects and demos; the keyboard submit check now Tabs to the Send button wherever it is.
- Browser QA audit now discovers pages from the built sitemap and tests every navigation link and call to action, so it can audit customer sites and demos with different pages (131 checks on the starter).

## 0.2.2 - 2026-12-07
Documentation only: `docs/RECOVERY.md` (rebuild from source, rollback, alternative hosting, working without AI, form data, credential exposure) and `docs/RECOVERY-DRILLS.md` (first sandbox restoration drill). No code changes.

## 0.2.1 - 2026-12-06
- Fixed (found by the browser smoke test): clicking Send right after leaving a field that showed or hid an error message could lose the click, because the error appeared or disappeared on blur and shifted the layout between mouse-down and mouse-up. Errors are now shown on submit and cleared while typing; nothing changes on blur.
- Tests: 2 new browser regression checks (128 QA checks); smoke test server now answers the form POST.

## 0.2.0 - 2026-12-06
Maintenance support.
- Added `scripts/monitor.mjs`: read-only checks of uptime, speed, HTTPS redirect, certificate expiry, domain expiry (RDAP), security headers, broken links, SEO files and form wiring; refuses to run without an active agreement in its config; writes JSON, a concise customer report and a log line; exit codes for alerting. 12 tests including real TLS servers (valid, 15-day, 3-day and untrusted certificates), timeouts, 5xx, broken links, missing headers and RDAP failures.
- Added `config/maintenance.config.example.json` and `docs/MAINTENANCE.md`.
- Contact page now shows the business's phone and email as a fallback if the form or host fails; `check.mjs` fails a form page with no fallback contact method. If your config has neither phone nor email the build check now FAILS (BREAKING for such configs: add a phone or email).
- Tests: 33 unit tests.

## 0.1.2 - 2026-12-05
Documentation only: docs/DEPLOYMENT.md (pre-deploy gates, live-domain tests, rollback, costs register) and docs/OWNERSHIP-TRANSFER.md (handoff checklist, customer proof of operation, access removal, handoff report). No code changes.

## 0.1.1 - 2026-12-05
QA audit fixes (details in docs/QA-REPORT-0.1.1.md).
- BREAKING: all page, script, style and form URLs are now root-absolute (`/css/base.css`, `/contact.html`). The site must be served from the root of its domain (normal on Netlify). A site hosted under a sub-path needs the URLs changed. Migration: none for root-hosted sites; re-copy `src/partials/`, `src/*.html` and `scripts/check.mjs`.
- Fixed: custom 404 page lost its styling and links at nested URLs (relative paths).
- Fixed: contact form had `novalidate` hard-coded, so visitors without JavaScript had no validation at all. JS now sets it.
- Fixed: `netlify.toml` (headers and build settings) was documented but missing. Added.
- Fixed: Node 20 reached end of life on 2026-04-30. Minimum is now Node 22 (package.json, netlify.toml, docs).
- Fixed: tap targets below 44px (nav links 43px, brand 29px, footer links 20px).
- Added: `tests/browser/qa.py` (126 checks: 5 viewports, links, keyboard, forms, no-JS, contrast, SEO, page weight, third-party requests, headers) and 2 unit tests that lock in the fixes.

## 0.1.0 - 2026-12-05
Initial starter.
- Pages: home, contact, thanks, 404. Partials: head, header, footer.
- Build: includes, config placeholders (HTML-escaped), canonical URLs, sitemap, robots, LocalBusiness JSON-LD from configured facts only.
- Check script: lang, title, description, canonical, single h1, image alt, form labels, internal links, secrets patterns, colour contrast, strict placeholder gate.
- Forms: accessible validation with error summary; Netlify Forms and honeypot pattern.
- Analytics hook (no-op by default).
- Tests run: 18 unit tests and 12 browser smoke checks passed locally on 2026-12-05 (Node 22, Chromium). Not tested on a deployed site (see KNOWN-ISSUES.md).
