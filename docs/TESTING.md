# Testing and Release
## Commands
```
node --test                       # unit tests: validation, build, checker
node scripts/build.mjs && node scripts/check.mjs     # demo build and checks
python3 tests/browser/smoke.py    # optional: needs Playwright + Chromium (quick)
python3 tests/browser/qa.py       # optional: full QA audit, 131 checks on the starter (more on a site with more pages), writes qa-results.json
```
## Representative demo checklist (before ANY starter change is reused)
1. All commands above pass on the demo build.
2. Keyboard only: tab through every page; focus is always visible; the menu and the form work; no keyboard trap.
3. Zoom to 200% and a 320px width: nothing is cut off, no sideways scroll.
4. Submit the form empty, with bad values, and with good values.
5. Screen reader spot-check of the form errors and navigation.
6. Page weight and load time spot-check (system fonts, one CSS file, deferred scripts; keep images sized and compressed).
7. After a deploy: forms, 404, headers (KNOWN-ISSUES item 1).
Record results and any failure in `CHANGELOG.md` or `KNOWN-ISSUES.md`. Do not claim a feature works until this is done.

## Release and backups
- Bump the version in `package.json`, update `CHANGELOG.md` (mark BREAKING changes with migration steps), tag the release.
- Keep a copy of each tagged release outside GitHub (for example a zip in the owner's own storage) so the starter survives loss of the repo.

## Release QA audit (before ANY delivery or publication)
Cover all ten areas. Save the results as `docs/QA-REPORT-<version>.md` (use docs/QA-REPORT-0.1.1.md as the pattern: passed, fixed, remaining issues and risks, not completed, approvals).
1. Every page, link, navigation element and call to action. 2. Phone, tablet, desktop layouts. 3. Forms, validation, notifications, error states. 4. Booking, quote, account and payment flows (only if present). 5. Payment success, failure, cancellation in TEST MODE. 6. Authentication, permissions, data handling, secret exposure. 7. Accessibility: keyboard, labels, contrast, screen reader. 8. SEO metadata, indexing settings, broken links, content accuracy. 9. Performance, browsers, dependency security. 10. Backup, recovery, deployment readiness.
Customer projects also verify every price, service, contact detail, image, testimonial and claim against the approved specification, and check image and font licences. Fix issues, rerun the affected tests, never claim perfect accessibility, security or reliability from automated tests, and do not publish until the required approvals and critical tests are complete.
