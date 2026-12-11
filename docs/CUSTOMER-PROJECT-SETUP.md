# Customer Project Setup
One separate project (repo) per customer. The starter is the template, never the place for customer work.

1. Confirm the approved project specification exists (business-operations repo, onboarding docs).
2. Create a new private repo for the customer, named by business slug (no personal data in the name).
3. Copy the starter at a tagged release (not a moving branch). Write the starter version into a `STARTER_VERSION` file.
4. Create `config/site.config.json` from the example. In the customer repo, remove the `config/site.config.json` line from `.gitignore` so the config is committed there. No secrets in it, ever.
5. Replace sample content with customer-approved, verified content and licensed or original assets only. Remove every `data-placeholder` marker.
6. Set the build command to `node scripts/build.mjs && node scripts/check.mjs --strict`.
7. Run `node --test`, build, strict check, and the manual checklist in docs/TESTING.md.
8. Deploy per docs/DEPLOYMENT.md after the customer's content and publication approvals and the owner's publish approval.

## Taking starter updates
Read `CHANGELOG.md` between versions. Apply changes by hand, rerun everything, update `STARTER_VERSION`. Breaking changes list their migration steps.
