# Ownership Transfer and Handoff

Goal: the customer can run, change, move and restore their website without Blynt. Customer-owned accounts from the start make this a confirmation, not a rescue.

## Handoff checklist (record Done, date, and how it was verified)
| Item | What the customer receives | Verified how |
|------|---------------------------|--------------|
| Source code and repository | Repo owned by or transferred to the customer; customer is administrator | Customer logs in and clones it |
| Domain and DNS | Registrar and DNS accounts in the customer's name; login recovery set to the customer | Customer logs in and views the records |
| Hosting | Site in the customer's account, customer is owner/administrator | Customer logs in and sees deploys |
| Administrator and CMS access | The starter has no CMS. If one was added, list it and its admin account here | Customer logs in |
| Payment, booking and integration accounts | Customer-owned accounts; keys rotated by the customer | Customer logs in; test transaction in test mode |
| Documentation | README, setup, deployment, QA report, specification, known issues, environment variables (names only) | Customer confirms they can find each |
| Backups and recovery | Tagged release plus a copy, with restore steps | Customer restores a previous deploy |
| Subscriptions and renewals | The register in docs/DEPLOYMENT.md, with owners and dates | Customer confirms they understand each renewal |

## The customer proves they can operate it (without Blynt doing it for them)
1. Make a small text change in the repo and deploy it.
2. Restore the previous deploy.
3. Find the form notifications and the invoices and renewal dates.
4. Reach every account listed above.
Record the date and the customer's written confirmation.

## Removing Blynt's access
Only after the customer's written confirmation of a successful handoff, and only as the owner authorizes. Remove Blynt from the repo, hosting, DNS, registrar and every integration; the customer rotates any secret Blynt ever held; record each removal with its date. Never remove access the customer still needs Blynt to have for agreed support.

## Handoff report (send to the owner first, then the customer)
1. Transferred and verified. 2. Transferred, not yet verified. 3. NOT transferred (and why). 4. Costs and renewals. 5. Open issues and limitations. 6. Approvals received and still needed.
Do not claim anything was transferred or works until it was checked.

## Limits (no unsupported promises)
Domain, hosting and integration providers have their own terms, transfer rules and timing; Blynt does not control them. Do not promise outcomes the providers or the signed customer agreement do not support. The licence terms for this starter's code are undecided (see LICENSE).
