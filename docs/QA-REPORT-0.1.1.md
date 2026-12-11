# QA Report: Starter 0.1.1 (demo build)

Date: 2026-12-05. Scope: the starter's demo build (example config, sample content). This is NOT a customer site and nothing here is approved for publication.
Environment: Node 22.23.5; Chromium 158 via Playwright 1.63.0 (Python); local server imitating Netlify headers and the 404 page.
Automated results prove only what they test. They do not prove accessibility, security or reliability.

## Passed
- **Unit tests: 20/20.** Validation rules, build output, HTML escaping, JSON-LD safety, sitemap, aria-current, root-absolute URLs, checker behaviour.
- **Build and quality check:** passed (0 errors, 1 expected warning for the sample-content marker). Strict mode correctly FAILS while the sample marker remains.
- **Browser QA audit: 126/126 after fixes** (`tests/browser/qa.py`, Chromium only):
  - All 4 pages load at 320, 390, 768, 1100 and 1440px with no horizontal scroll, a visible h1, and no console errors or CSP violations.
  - Every internal link returns 200; mailto and tel links are well-formed; home call to action and both nav links work with correct `aria-current`.
  - Keyboard: skip link first and working; every stop has a visible focus style; honeypot unreachable; order follows the page; form completed and submitted by keyboard alone.
  - Forms: empty, invalid and valid states; error summary plus per-field messages linked with `aria-describedby`; submit button restored after Back.
  - No JavaScript: navigation visible; native validation active.
  - Structure: lang, one h1, one main/nav/header/footer, no skipped heading levels, named links and buttons, unique ids, every control labelled.
  - Rendered text contrast at least 4.5:1 (3:1 for large text) on all pages.
  - SEO: unique titles and descriptions, canonical, Open Graph, noindex on thanks and 404, sitemap and robots correct, JSON-LD parses.
  - Performance (local numbers): every page under 100 KB and 8 requests; all requests same-origin, no third parties.
  - Security headers present (simulated from `netlify.toml`); CSP has no unsafe-inline.
  - Secret scan of the build output: nothing found.
- **Smoke test:** 12/12.

## Fixed issues
1. `netlify.toml` was documented but missing. Added (headers, build, Node version).
2. Node 20 reached end of life on 2026-04-30 (checked against the Node.js release schedule). Minimum is now Node 22.
3. The custom 404 page lost its styling and its links broke at nested URLs (relative paths). URLs are now root-absolute (BREAKING for sub-path hosting; see CHANGELOG).
4. The contact form had `novalidate` in the HTML, so visitors without JavaScript had no validation. JS now sets it.
5. Tap targets under 44px (nav 43px, brand 29px, footer link 20px, which is also below the 24px WCAG 2.2 AA minimum). All now 44px.
Two of the first-run QA "failures" were bugs in the test script itself (navigation timing, tabbing past the last element), not the site. They were corrected and the site retested.

## Remaining issues and risks
- Sample "Services" section still carries the `data-placeholder` marker (by design). A customer build must remove it; strict check enforces this.
- Root-hosting requirement (see CHANGELOG).
- Honeypot only for spam; no captcha.
- Node 22 support ends 2027-04-30; Netlify's offered versions not verified.
- Only 4 pages and one layout; no images, gallery, services list, booking, quote, payment or analytics provider.
- Licence is a placeholder.

## Tests that could not be completed
- Deployed-site tests: Netlify Forms delivery, notification email, honeypot, real response headers, custom 404 on the live platform, DNS/HTTPS.
- Firefox, Safari (WebKit), Windows, and real phones/tablets (only Chromium viewport emulation was run).
- Third-party audit tools (axe, Lighthouse, WAVE) and any screen-reader test: not available here. Accessibility is NOT certified.
- Real-network performance and Core Web Vitals.
- Dependency vulnerability scan: the starter has no dependencies, so there is nothing to scan; Playwright (test tool only) was not audited.
- Authentication, permissions, booking, quote, account and payment flows (test-mode success, failure, cancellation): not applicable, because these features do not exist yet.
- Content accuracy, prices, contact details, testimonials, image and font licences: no customer content exists. Fonts are the system stack and there are no images.
- Backup and recovery drill: the procedure is documented (tagged releases, copy kept outside GitHub) but has not been performed.

## Required approvals before any publication
- Customer: approved specification, final content and publication (three separate approvals).
- Owner: publish approval, the package scope, licence terms, legal review of customer-facing agreements.
- Not met for the starter demo: it is not published and should not be presented as a finished customer site.
