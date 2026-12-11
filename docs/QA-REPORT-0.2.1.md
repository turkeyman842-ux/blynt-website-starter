# QA Report: Starter 0.2.1 (demo build)

Date: 2026-12-06. Scope: changes since 0.1.1 (maintenance monitor, fallback contact block, form click fix). Demo build only; not a customer site; nothing approved for publication.
Environment: Node 22.23.5; Chromium 158 via Playwright 1.63.0; local servers. Automated results do not prove accessibility, security or reliability.

## Passed
- Unit tests 33/33, including 12 monitor tests with real local TLS servers (valid, 15-day, 3-day and untrusted certificates), timeouts, 5xx errors, broken links, missing headers, form wiring and mocked RDAP answers.
- Build and quality check pass; a form page with no fallback contact method now fails the check (tested).
- Browser QA audit 128/128 and smoke test 12/12 (three consecutive runs), after the fix below.
- End-to-end monitor run against the built demo served locally: warned only about plain http not redirecting (expected locally) and "domain not set"; the same run against a stopped server exited with code 2 and critical findings; an inactive agreement config refused to run (exit 3).

## Fixed issues
1. Clicking Send right after fixing a field could be silently lost (layout shift on blur). Found by the smoke test, fixed by removing blur-time changes, locked in with a mouse-click regression check.
2. The smoke test's local server never read the form POST and could hang the browser (test harness issue, fixed).

## Remaining issues and risks / not completed
- The monitor has never run against a live customer site, a real domain, or the live RDAP service; alert delivery and scheduling are not set up; a restoration test and a staging or preview deploy have not been done.
- Everything listed in KNOWN-ISSUES.md items 1 to 21 still applies (no deployed-site tests, Chromium only, no third-party accessibility tools or screen-reader test, payments and booking not implemented).

## Required approvals before any publication
Unchanged: customer specification, content and publication approvals plus the owner's publish approval.
