# Deployment (Netlify)

Nothing is published without: the customer's three approvals (specification, final content, publication) AND the owner's explicit publish approval. Any paid change (domain purchase, plan upgrade, paid add-on) needs the customer's approval before money is spent. Provider terms, plan limits and prices are NOT verified here: check them on the provider's site and record the date.

## Account ownership (decide in the project specification, before building)
Preferred: the customer creates and owns the hosting, domain, GitHub, payment and booking accounts from day one. Blynt works as an invited member with the least access needed, and the access is recorded. If Blynt must hold something temporarily, record what, why, and the transfer date.

## Before deploying
1. **Production build from a clean clone:** `node --test`, `node scripts/build.mjs && node scripts/check.mjs --strict` all pass; the QA report for this version exists (docs/TESTING.md).
2. **Environment variables:** compare the host's settings with `.env.example`. Every variable has an owner, a purpose and a place it is set. The basic site needs none.
3. **Secrets:** scan the repo AND its history (for example `git log -p | grep -iE "secret|token|key|password"`), and the build output (`check.mjs` does the output). Anything found is revoked and replaced, never just deleted.
4. **Permissions:** list everyone with access to repo, hosting, DNS and domain registrar. Remove anyone not needed.
5. **Backups:** tag the release; keep a copy of the repo and the config outside GitHub; note where.
6. **Rollback ready:** record how to restore the previous deploy, and save the current DNS records before changing them.
7. **Domain and hosting ownership confirmed** in writing; costs and renewal dates entered in the register below.

## Deploy
1. Netlify site in the customer's account. Connect the customer repo. Build command: `node scripts/build.mjs && node scripts/check.mjs --strict`. Publish directory: `dist`. Node 22 (set in `netlify.toml`; confirm Netlify still offers it).
2. Forms: Netlify detects the form from the built HTML. Set the notification to the customer's own address.
3. Domain: customer-owned, DNS pointed per the provider's instructions; enable HTTPS.

## After deploying: test the LIVE domain
- HTTPS works with a valid certificate; `http://` redirects to `https://`; `www` and the bare domain both behave as decided.
- Every page returns 200; a made-up URL shows the styled 404 page; `sitemap.xml` and `robots.txt` load; canonical links match the live domain.
- Navigation and every call to action on phone and desktop.
- Contact form: submit a real test, confirm it arrives at the customer's address, confirm the thank-you page, try the error states, confirm the honeypot field does not appear.
- Response headers (for example `curl -I https://the-domain/`): the headers in `netlify.toml` are present.
- Any integration (booking, quote, payment in TEST mode until authorized): run each important journey end to end.
- Record the results in the project's QA report and fix anything that fails before announcing the site.

## Rollback
Restore the previous deploy in the host's dashboard, or redeploy the previous tag. If DNS was changed, restore the saved records. Record what happened and why.

## Costs and renewals register (keep per project, in the project's repo or the customer's records)
| Item | Provider | Account owner | Cost | Billing cycle | Renewal date | Who pays | How to cancel |
|------|----------|---------------|------|---------------|--------------|----------|---------------|
| Domain | | customer | | | | | |
| Hosting | | customer | | | | | |
| Forms/notifications | | customer | | | | | |
| Other third parties | | | | | | | |
Mark each cost Verified (with date and source) or Unverified.
