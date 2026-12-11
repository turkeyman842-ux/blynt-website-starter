# Dependencies
Last updated: 2026-12-05

## Runtime (shipped to visitors)
None. No frameworks, no CDN scripts, no web fonts (system font stack), no third-party requests.

## Build and test
| Tool | Needed for | Notes |
|------|-----------|-------|
| Node 22 or newer | build, check, unit tests | Uses only built-in modules. Tested on Node 22. Node 20 reached end of life on 2026-04-30; Node 22 is supported until 2027-04-30, so plan a move to Node 24 well before then. |
| Python and Playwright with Chromium | optional browser smoke test (`tests/browser/smoke.py`) | Not part of `npm test`. Version not pinned or recorded yet. |

## Hosting and services
| Service | Role | Account owner |
|---------|------|---------------|
| Netlify | hosting, forms | Customer-owned account preferred |
| GitHub | source control | Customer project repo |

## Adding a dependency
Record: what it does, why it is needed, version, licence, cost, maintenance burden, and what happens if it disappears. Prefer none.
