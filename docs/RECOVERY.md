# Recovery Procedures (technical)

Business policy and the incident process are in the business-operations repo (03-TECHNICAL/INCIDENT-RESPONSE.md and BUSINESS-CONTINUITY.md). Do not make consequential changes without authorization. Do not delete anything while an incident is open. Never paste credentials into tickets, logs, chat or commits.

## 1. Rebuild a site from source (works with no hosting and no AI)
1. Get the customer repo at the last good tag (or the release zip kept outside GitHub).
2. `node --test`, `node scripts/build.mjs`, `node scripts/check.mjs --strict`. All must pass. Needs only Node 22 or newer.
3. The output is the `dist/` folder of plain static files.
Verified in the sandbox drill: docs/RECOVERY-DRILLS.md.

## 2. Roll back a bad deploy
Restore the previous deploy in the host's dashboard, or redeploy the previous tag. Then run the monitor (docs/MAINTENANCE.md) and test the important journeys. Record who authorized it. Do this first when unsure, and fix forward later.

## 3. Hosting provider unavailable or unacceptable
`dist/` is plain static HTML, CSS and JavaScript, so any static host can serve it. Steps: build; upload or connect the repo at the alternative host; set the same domain only after the alternative serves the site correctly on its own address; lower DNS cache time in advance where possible; switch DNS; run the monitor and the live tests.
**Not portable:** form handling. The contact form uses the current host's form service. On another host, forms need a different handler (another provider's form endpoint or a small serverless function); until one is set up and tested, the fallback phone and email on the contact page are the contact path. This replacement is NOT built or tested.
Meanwhile: the contact page's fallback block keeps a working way to reach the business; tell the customer plainly what is affected.

## 4. AI assistant unavailable
Nothing in the starter calls an AI service. Do the work by hand: edit `config/site.config.json` and the HTML under `src/`, run the tests and the strict check, review the diff yourself. Slower, same safety. Drill result in docs/RECOVERY-DRILLS.md.

## 5. Form submissions and customer data
Submissions are stored by the host's form service, not in the repo. Export them on a schedule the customer agrees (not set up) and keep the export private. Never delete submissions during an incident. Retention and deletion follow the customer agreement.

## 6. Suspected credential or data exposure
Treat as a security or privacy incident: preserve evidence first (copy logs; do not delete or "clean up"), then rotate or revoke the exposed credential at the provider (the customer's account owner does this), check the repo history for secrets, and escalate to professional advice before any notification decision. Notification deadlines can be short (for example 30 days from discovery under New York law; see the policy file).

## 7. After any recovery
Test the restored site and the journeys on the live domain, then record cause, resolution, cost and prevention in the incident record and update docs/KNOWN-ISSUES. Never call a backup usable until a restoration has been tested.
