# Known Issues and Gaps
Last updated: 2026-12-05 (QA audit, version 0.1.1). Remove an item only after it is fixed and tested.

1. **Not tested on a deployed site.** Netlify Forms delivery, the honeypot, the thanks redirect, the custom 404 and the security headers in `netlify.toml` have not been verified on a live Netlify deploy. Do this on the first demo deploy.
2. **Checker is a safety net, not an accessibility audit.** `scripts/check.mjs` uses patterns, not a full HTML parser. Before release also run manual keyboard and screen-reader checks and a browser audit tool.
3. **Booking, quote and payment features are documented patterns only** (docs/INTEGRATIONS.md). Nothing is implemented or tested.
4. **Analytics has a hook but no provider adapter.** Adding one needs a privacy-policy review.
5. **Limited components:** 4 pages, one layout, no services list, gallery, blog or image component yet.
6. **Browsers tested:** Chromium only (Firefox and WebKit are not installed in the test environment). Windows and Safari untested.
7. **Spam protection** is a honeypot only. No captcha. Server-side validation beyond Netlify's is not provided.
8. **Plain `.html` URLs** are used (no clean URLs).
9. **Licence undecided** (LICENSE is a placeholder).
10. **Sample "Services" block** on the home page is a marker (`data-placeholder`). Strict check blocks a build while it remains.
11. **Contact form label restore** after a failed or cancelled submit relies on the `pageshow` event; verified only in a desktop Chromium run.
12. **Site must be served from the domain root** (root-absolute URLs since 0.1.1).
13. **Node 22 support ends 2027-04-30.** Plan the move to Node 24 and confirm Netlify offers the chosen version (not verified).
14. **No third-party audit tools were run** (no axe, Lighthouse, WAVE): not available offline. No screen-reader test has been done. Automated results never prove accessibility.
15. **Performance numbers are local only** (page weight and request count). Real-network speed is untested.
16. **Simulated server:** the QA script imitates Netlify's headers and 404 page but not Netlify Forms. Form delivery, notifications and spam handling are untested.
17. **Deployment and handoff procedures are untested.** No deploy, domain, HTTPS or handoff has been performed. Provider plan terms, prices and role names are unverified.
18. **Monitor limits.** It checks from one place at one time, only reads pages, and has not been run against a real customer site, a real domain or the live RDAP service (tests use mocks and local servers). Domain expiry may be "could not be checked" for some registries. Not covered: form delivery, payments, backups, dependency advisories, browser compatibility.
19. **No alert delivery or scheduling.** Alerts are an exit code plus a report. Email or text notification and a scheduler are not set up.
20. **No restoration test performed.** Staging or preview deploys were not verified for any host.
21. **Duplicate submissions** are only discouraged client-side (button disabled). Payments are not implemented.
22. **Forms are tied to the current host's form service.** Moving to another host means building and testing a different form handler; this is not done. The fallback phone and email are the interim contact path.
23. **No export of form submissions is set up,** and submissions are not backed up anywhere independent.
24. **Recovery has only been drilled in a sandbox** (docs/RECOVERY-DRILLS.md): restoring from a release zip, serving from two different static servers, and editing without AI. Restoring a real customer site from GitHub, a real host or a real domain has never been done.
25. **No independent copy of the starter exists yet** beyond the release zips in the owner's possession; the GitHub repo does not exist yet.
