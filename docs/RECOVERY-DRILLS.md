# Recovery Drills

A backup is not usable until a restoration has been tested. Record every drill here: date, what was restored from what, what passed, and what was NOT proven. Never write that a backup is usable beyond what a drill showed.

## Drill 1: starter release zip, sandbox (2026-12-07)
**What was restored:** the 0.2.2 release zip (43 files, sha256 `ee334e6e7613b66602098c0fe864e4b570b4074ce518bd6a07c54ab421af75a7`) extracted into an empty folder, as if the working copy and GitHub were gone.
**Results (all in a Linux sandbox with Node 22 and Chromium; total 12 seconds):**
- Zip integrity check passed; 33 of 33 unit tests passed; build and quality check passed.
- Browser QA audit 128 of 128 and smoke test 12 of 12 passed.
- Portable deployment: the same `dist/` was served by two different static servers (Python and Node) and the site monitor ran against both with no critical findings (warnings only, expected on plain local servers: no HTTPS redirect, no security headers).
- No-AI path: the tagline was changed by hand in the config, the site rebuilt, the new text appeared and the checks passed. No AI assistant was involved.
**NOT proven:** restoring a real customer site; restoring from GitHub, a real host or a real domain; anything about HTTPS or DNS cut-over; recovering form submissions; restoring on Windows or macOS; that the zip is stored independently (it is only in the owner's downloads today); how long a real recovery takes.
**Outstanding risks from this drill:** no independent copy of the starter exists yet; the form handler is provider-specific (KNOWN-ISSUES item 22).
**Next drill due:** after the first real deploy, and then quarterly (interval is an owner decision).
