# Integration Patterns
Status: DOCUMENTED ONLY. None of these is implemented or tested in the starter. Quote them separately per customer.

## Rules for every integration
- Secrets (API keys, webhook secrets) live only in the hosting provider's environment settings, never in the repo, config, front-end code or logs. Browser code must never contain a secret.
- The customer owns the third-party account where possible. Record cost, owner and cancellation steps in the project specification.
- Minimize data collected. Update the privacy policy before going live.
- Third-party scripts and frames need a matching change to the Content Security Policy in `netlify.toml`. Prefer a plain link out over an embed.
- Validate and escape all input on the server for any custom backend. Never trust client-side checks.

## Booking
Simplest safe pattern: a clear link or button to the customer's own scheduling provider. Embeds only when required and approved.

## Quote requests
Extend the contact form with the fields the quote needs (service, area, preferred contact time). Same validation, labels and honeypot. Do not ask for more than the quote needs.

## Payments
Use a hosted checkout or payment link from a reputable provider, in the customer's own account. The site never touches card data. Anything that needs a server step (webhooks, order records) is custom backend work and is priced separately; secrets go in environment settings.
