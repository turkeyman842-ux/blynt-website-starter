# Website Maintenance (technical procedures)

Applies ONLY to sites under an ACTIVE maintenance agreement. Tiers, prices, response times and cancellation terms come from the signed agreement and the business policy (not in this repo). Do not expand beyond the contract, make unapproved production changes, or delete customer data. Never promise uninterrupted service.

## Scope guard
`scripts/monitor.mjs` refuses to run unless the config says the agreement is `active` and its `reviewDate` has not passed. This is only a reminder: the source of truth is the Subscriptions sheet of the private tracker. A site not shown as covered there is not maintained.

## Monitoring
Copy `config/maintenance.config.example.json` into the customer's project, fill it in (agreement status and review date, pages, forms, domain), then:
```
node scripts/monitor.mjs --config maintenance.config.json --out maintenance-output
```
Exit code: 0 all fine, 1 warnings or items that could not be checked, 2 critical, 3 not run (no active agreement or bad config). Each run writes a JSON result, a short customer-ready report and a line in `maintenance-log.jsonl`.
| Checks | Notes |
|--------|-------|
| Uptime, errors, speed of listed pages | Warns when slower than the limit; critical when unreachable or 4xx/5xx |
| HTTPS redirect, certificate trust and expiry | Warn at 21 days, critical at 7 (configurable) |
| Domain expiry | Public RDAP lookup; some registries do not answer, then "could not be checked": use the registrar dashboard |
| Security headers, sitemap, robots | Compared with `netlify.toml` expectations |
| Broken internal links and assets | Pages listed in the config only |
| Forms present and wired up | Does NOT submit anything |

Not covered by the script (do them by hand and log them): form delivery (monthly test submission, with the customer told in advance), booking and payment flows (TEST mode only until authorized), dependency and security notices, backups, browser compatibility, real-network performance.
**Alerts:** a non-zero exit code plus the report. No email or text delivery is set up or tested. Choosing and approving a notification method and a scheduler is an open decision.

## Before any update
1. Confirm the work is inside the contract; if not, quote it first.
2. Back up: tag the repo state, keep a copy of the config, note the host's current deploy as the rollback target.
3. Check compatibility: read the changelog of whatever is changing; check the Node version (Node 22 support ends 2027-04-30).
4. Test off production: use the host's deploy preview or branch deploy if available (not verified for any host here), otherwise build and test locally (`node --test`, build, strict check, `tests/browser/qa.py`).
5. Get the owner's approval (and the customer's where the contract needs it). Then deploy, run the monitor, and test the changed journey on the live site.
6. Roll back immediately if anything fails; record what happened.

## Backups and restoration
Source of truth is the customer's repo plus tagged releases and a copy outside GitHub. The host keeps earlier deploys for rollback (check the plan's limits). A restoration test (rebuild the tagged version on a scratch site and confirm it works) should be done each quarter. **No restoration test has been performed yet.**

## Provider outages and error handling
- Do not hide an outage. The styled 404 page and the fallback contact block (phone or email) on the contact page give visitors a safe way to reach the business when the form or host is unavailable. The build check fails if a form page has no fallback contact method.
- Notify the customer as the agreement says; record the incident and the provider's status message. Blynt cannot fix a provider outage and does not promise failover.

## Duplicate submissions and payments
Forms: the submit button is disabled after a valid submit (client side only; visitors without JavaScript can still double-submit). Payments are NOT implemented. When added: use the provider's hosted checkout, rely on its idempotency or duplicate protection, never retry a payment automatically, and verify every payment in the provider dashboard.

## Incidents
Detect (monitor or customer) → acknowledge within the agreed response time → triage → inform the customer → fix through the change process above → verify live → record in the tracker (Incidents sheet) and log the hours (TimeLog) → short review of the cause and any prevention.
Escalation order (to be completed by the owner): owner; hosting or domain provider support; the customer's named contact. Contact details are kept in the private tracker, not here.

## Logs and reports
Keep the monitor output and a change log (date, what, why, who approved, test result, rollback used) in the customer's private records. Send the customer a concise monthly report: the monitor report, what was changed, incidents, and anything that needs their decision.

## Profitability triggers
Record every hour and cost in the tracker. Recommend a price or scope change (before accepting more work) when the effective hourly rate stays below target, support share is high, out-of-scope requests keep arriving, or incidents are driven by something the plan does not cover. Do not quietly absorb the cost.
