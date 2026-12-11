# Components
Each component works without JavaScript unless stated.

| Component | Files | Notes |
|-----------|-------|-------|
| Page shell | `src/*.html`, `src/partials/*.html` | Each page starts with a `<!--page ... -->` block (title, description, robots). Includes: `<!--include:head-->`, `header`, `footer`. |
| Skip link and landmarks | `header.html`, `<main id="main">` | Keep one `<main>` and one `<h1>` per page (the check enforces one h1). |
| Navigation | `header.html`, `nav.js`, `components.css` | Add a page by adding a link and `{{aria:page.html}}`. With JS the menu collapses on small screens; Escape closes it. |
| Call to action | `.button` class | Real links or buttons, 44px minimum height. |
| Contact form | `contact.html`, `form-validation.js` | Visible labels, error summary, per-field errors with `aria-invalid`, honeypot, Netlify Forms. Add fields by copying a `.field` block; keep `id`, `name`, `<label for>` and `-error` paragraph. |
| SEO | `head.html`, `build.mjs` | Title, description, canonical, robots, Open Graph, sitemap, robots.txt, LocalBusiness JSON-LD (only configured facts). |
| Design tokens | `base.css` | Change colours only with contrast kept at 4.5:1 or better; the check fails otherwise. |
| Analytics hook | `analytics.js` | `window.blyntTrack(name, props)` is a no-op until an approved adapter is added. |

## Adding a page
1. Copy `src/thanks.html`, edit the `<!--page-->` block and content.
2. Add a nav link in `header.html` if it belongs in the menu.
3. Build, run the checks and the demo checklist in docs/TESTING.md.
