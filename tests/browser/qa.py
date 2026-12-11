"""Starter QA audit (browser). Needs Python + Playwright with Chromium. Run after `node scripts/build.mjs`:
    python3 tests/browser/qa.py
The local server imitates Netlify for two things only: the security headers from netlify.toml and the
custom 404 page. It does NOT imitate Netlify Forms, so form delivery is never tested here.
Automated checks are a safety net. They do not prove accessibility, security or reliability."""
import functools, http.server, json, os, re, sys, threading, tomllib, urllib.parse
from playwright.sync_api import sync_playwright

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
DIST = os.path.join(ROOT, 'dist')
if not os.path.isdir(DIST):
    sys.exit('Run `node scripts/build.mjs` first.')

HEADERS = {}
with open(os.path.join(ROOT, 'netlify.toml'), 'rb') as fh:
    for block in tomllib.load(fh).get('headers', []):
        if block.get('for') == '/*':
            HEADERS.update(block['values'])

class Handler(http.server.BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def _send(self, code, body, ctype):
        self.send_response(code)
        self.send_header('Content-Type', ctype); self.send_header('Content-Length', str(len(body)))
        for k, v in HEADERS.items(): self.send_header(k, v)
        self.end_headers(); self.wfile.write(body)
    def _serve(self):
        path = urllib.parse.urlparse(self.path).path
        if path == '/': path = '/index.html'
        full = os.path.normpath(os.path.join(DIST, path.lstrip('/')))
        if full.startswith(DIST) and os.path.isfile(full):
            ctype = {'.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.xml': 'application/xml', '.txt': 'text/plain'}.get(os.path.splitext(full)[1], 'application/octet-stream')
            return self._send(200, open(full, 'rb').read(), ctype)
        self._send(404, open(os.path.join(DIST, '404.html'), 'rb').read(), 'text/html; charset=utf-8')
    def do_GET(self): self._serve()
    def do_POST(self):  # Simulation only: real Netlify Forms handling is untested here.
        self.rfile.read(int(self.headers.get('Content-Length', 0)))
        full = os.path.join(DIST, 'thanks.html'); self._send(200, open(full, 'rb').read(), 'text/html; charset=utf-8')

srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), Handler)
BASE = 'http://127.0.0.1:%d' % srv.server_address[1]
threading.Thread(target=srv.serve_forever, daemon=True).start()

results = []
def ok(name, cond, detail=''):
    results.append((name, bool(cond), detail))
    print(('PASS ' if cond else 'FAIL ') + name + ((' :: ' + str(detail)) if detail and not cond else ''))

def discover_pages():
    import re
    xml = open(os.path.join(DIST, 'sitemap.xml'), encoding='utf-8').read()
    paths = []
    for loc in re.findall(r'<loc>([^<]+)</loc>', xml):
        p = urllib.parse.urlparse(loc).path or '/'
        paths.append('/index.html' if p == '/' else p)
    return sorted(set(paths)) + ['/thanks.html', '/404.html']
PAGES = discover_pages()
VIEWPORTS = {'phone-320': (320, 700), 'phone-390': (390, 800), 'tablet-768': (768, 1024), 'laptop-1100': (1100, 800), 'desktop-1440': (1440, 900)}

CONTRAST_JS = """() => {
  const lum = (r,g,b) => { const f = c => { c/=255; return c<=0.03928? c/12.92 : Math.pow((c+0.055)/1.055,2.4); }; return 0.2126*f(r)+0.7152*f(g)+0.0722*f(b); };
  const parse = s => { const m = s.match(/rgba?\\(([^)]+)\\)/); if(!m) return null; const p = m[1].split(',').map(x=>parseFloat(x)); return {r:p[0],g:p[1],b:p[2],a:p.length>3?p[3]:1}; };
  const bgOf = el => { while (el) { const c = parse(getComputedStyle(el).backgroundColor); if (c && c.a > 0.5) return c; el = el.parentElement; } return {r:255,g:255,b:255,a:1}; };
  const bad = [];
  for (const el of document.querySelectorAll('body *')) {
    if (!el.childNodes.length || ![...el.childNodes].some(n => n.nodeType===3 && n.textContent.trim())) continue;
    const cs = getComputedStyle(el); if (cs.visibility==='hidden' || cs.display==='none' || el.closest('[hidden]')) continue;
    if (el.closest('.visually-hidden') || el.matches('script,style')) continue;
    const fg = parse(cs.color), bg = bgOf(el); if (!fg) continue;
    const a = lum(fg.r,fg.g,fg.b), b = lum(bg.r,bg.g,bg.b); const ratio = (Math.max(a,b)+0.05)/(Math.min(a,b)+0.05);
    const px = parseFloat(cs.fontSize), bold = parseInt(cs.fontWeight) >= 700; const large = px >= 24 || (px >= 18.66 && bold);
    if (ratio < (large ? 3 : 4.5)) bad.push(el.tagName + ' ' + el.textContent.trim().slice(0,30) + ' ' + ratio.toFixed(2));
  }
  return bad;
}"""

with sync_playwright() as p:
    browser = p.chromium.launch()

    # ---- 1/2/8/12: every page at every viewport ----
    seen_hosts, page_bytes = set(), {}
    for vp, (w, h) in VIEWPORTS.items():
        ctx = browser.new_context(viewport={'width': w, 'height': h}); pg = ctx.new_page()
        errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.on('console', lambda m: errs.append(m.text) if m.type in ('error', 'warning') else None)
        for path in PAGES:
            sizes = []
            pg.on('response', lambda r, s=sizes: s.append(len(r.body())) if r.ok or r.status == 404 else None)
            pg.on('request', lambda r: seen_hosts.add(urllib.parse.urlparse(r.url).netloc))
            resp = pg.goto(BASE + path)
            ok('%s %s loads (%s)' % (vp, path, resp.status), resp.status == 200)
            ok('%s %s no horizontal scroll' % (vp, path), pg.evaluate('document.documentElement.scrollWidth <= window.innerWidth'), pg.evaluate('document.documentElement.scrollWidth'))
            ok('%s %s h1 visible' % (vp, path), pg.locator('h1').first.is_visible())
            if vp == 'laptop-1100':
                page_bytes[path] = (sum(sizes), len(sizes))
            pg.remove_listener('response', sizes.append) if False else None
        ok('%s no console errors/warnings (incl. CSP)' % vp, not errs, errs[:3])
        ctx.close()

    ctx = browser.new_context(viewport={'width': 1100, 'height': 800}); pg = ctx.new_page()

    # ---- 1: links and CTAs ----
    for path in ['/index.html', '/contact.html', '/thanks.html', '/404.html']:
        pg.goto(BASE + path)
        hrefs = pg.eval_on_selector_all('a[href]', 'els => els.map(e => e.getAttribute("href"))')
        for href in sorted(set(hrefs)):
            if href.startswith('#'):
                ok('%s anchor %s has a target' % (path, href), pg.locator(href).count() == 1); continue
            if href.startswith('mailto:') or href.startswith('tel:'):
                ok('%s %s well-formed' % (path, href), re.match(r'^(mailto:[^\s@]+@[^\s@]+\.[^\s@]+|tel:\+?\d{7,15})$', href) is not None); continue
            target = urllib.parse.urljoin(BASE + path, href)
            r = pg.request.get(target)
            ok('%s link %s -> %s' % (path, href, r.status), r.status == 200)
    pg.goto(BASE + '/index.html')
    ctas = pg.eval_on_selector_all('a.button', 'els => els.map(e => e.getAttribute("href"))')
    ok('home page has at least one call to action', len(ctas) >= 1, ctas)
    for href in sorted(set(ctas)):
        if href.startswith(('tel:', 'mailto:', 'http')): continue
        pg.goto(BASE + '/index.html')
        with pg.expect_navigation():
            pg.click('a.button[href="%s"]' % href)
        ok('call to action %s navigates to its page' % href, pg.url.endswith(href) and pg.locator('h1').count() == 1)
    pg.goto(BASE + '/index.html')
    nav_links = pg.eval_on_selector_all('nav a', 'els => els.map(e => e.getAttribute("href"))')
    ok('navigation has at least Home and Contact', '/index.html' in nav_links and '/contact.html' in nav_links, nav_links)
    for href in nav_links:
        pg.goto(BASE + '/index.html')
        with pg.expect_navigation():
            pg.click('nav a[href="%s"]' % href)
        ok('nav link %s navigates and sets aria-current' % href, pg.url.endswith(href) and pg.get_attribute('nav a[aria-current="page"]', 'href') == href)

    # ---- 1/10: custom 404 at a nested path keeps its styling ----
    r = pg.goto(BASE + '/no/such/page')
    ok('unknown nested URL returns 404 status', r.status == 404)
    ok('404 page is still styled (CSS loaded) at a nested path', pg.evaluate("getComputedStyle(document.querySelector('.button')).backgroundColor") != 'rgba(0, 0, 0, 0)' and pg.locator('.site-header').is_visible())
    href = pg.get_attribute('.brand', 'href')
    ok('404 page links work from a nested path (root-absolute and reachable)', href.startswith('/') and pg.request.get(urllib.parse.urljoin(BASE + '/no/such/page', href)).status == 200, href)

    # ---- 7: keyboard ----
    pg.goto(BASE + '/index.html'); pg.keyboard.press('Tab')
    ok('first Tab stop is the skip link', pg.evaluate('document.activeElement.classList.contains("skip-link")'))
    pg.keyboard.press('Enter')
    ok('skip link moves focus into main content', pg.evaluate('location.hash') == '#main')
    pg.goto(BASE + '/contact.html')
    stops, no_focus_style = [], []
    n_stops = pg.evaluate("[...document.querySelectorAll('a[href],button,input,textarea,select')].filter(e => e.tabIndex >= 0 && !e.closest('[hidden]') && getComputedStyle(e).display !== 'none' && e.type !== 'hidden').length")
    for _ in range(n_stops):
        pg.keyboard.press('Tab')
        info = pg.evaluate("""() => { const e = document.activeElement; const cs = getComputedStyle(e); return {tag: e.tagName, id: e.id || e.className, outline: parseFloat(cs.outlineWidth) > 0 && cs.outlineStyle !== 'none', shadow: cs.boxShadow !== 'none'}; }""")
        stops.append(info['id'] or info['tag'])
        if not (info['outline'] or info['shadow']): no_focus_style.append(info)
    ok('every keyboard stop has a visible focus style', not no_focus_style, no_focus_style[:2])
    ok('honeypot field is not reachable by keyboard', 'bot-field' not in stops, stops)
    ok('keyboard order follows the page (name, email, phone, message)', [s for s in stops if s in ('name', 'email', 'phone', 'message')][:4] == ['name', 'email', 'phone', 'message'], stops)

    # ---- 3/7: form states, keyboard-only submission ----
    pg.goto(BASE + '/contact.html')
    pg.click('button[type=submit]')
    ok('empty submit lists exactly 3 errors', pg.locator('[data-form-errors] li').count() == 3)
    ok('each error is linked to its field (aria-describedby points at the message)', all(pg.get_attribute('#%s' % f, 'aria-describedby') == '%s-error' % f for f in ['name', 'email', 'phone', 'message']))
    ok('error messages are not colour-only (text present)', all(len(pg.inner_text('#%s-error' % f)) > 5 for f in ['name', 'email', 'message']))
    pg.fill('#phone', 'abc'); pg.fill('#name', 'A'); pg.fill('#email', 'x@y'); pg.fill('#message', 'tiny')
    pg.click('button[type=submit]')
    ok('invalid values are explained', 'valid phone' in pg.inner_text('#phone-error') and 'at least 2' in pg.inner_text('#name-error') and 'valid email' in pg.inner_text('#email-error') and 'at least 10' in pg.inner_text('#message-error'))
    pg.fill('#name', 'Alex'); pg.fill('#email', 'alex@example.com'); pg.fill('#phone', ''); pg.fill('#message', 'Hello, I would like a quote please.')
    ok('errors clear while the visitor fixes the fields', pg.locator('#email-error').is_hidden() and pg.locator('#message-error').is_hidden() and pg.get_attribute('#email', 'aria-invalid') == 'false')
    pg.focus('#message')
    for _ in range(12):  # keyboard only: Tab from the last field to the Send button, then Enter
        pg.keyboard.press('Tab')
        if pg.evaluate("document.activeElement.type === 'submit'"): break
    ok('keyboard Tab reaches the Send button', pg.evaluate("document.activeElement.type === 'submit'"))
    pg.keyboard.press('Enter')
    pg.wait_for_url('**/thanks.html')
    ok('form submits by keyboard and shows the confirmation page (server simulated)', pg.locator('h1').inner_text() == 'Thank you')
    pg.go_back(); pg.wait_for_load_state()
    # Regression: a MOUSE click on Send must work right after leaving a field that showed an error (layout must not shift on blur)
    pg.goto(BASE + '/contact.html'); pg.click('button[type=submit]')
    pg.fill('#name', 'Alex'); pg.fill('#email', 'bad'); pg.fill('#message', 'Hello, I would like a quote please.')
    pg.focus('#email'); pg.fill('#email', 'alex@example.com')
    with pg.expect_navigation():
        pg.click('button[type=submit]')
    ok('mouse click on Send works straight after fixing an error (no layout shift swallows the click)', pg.url.endswith('/thanks.html'))
    pg.go_back(); pg.wait_for_load_state()
    ok('Back button re-enables the submit button with its original label', pg.locator('button[type=submit]').is_enabled() and pg.locator('button[type=submit]').inner_text() == 'Send message')

    # ---- no JavaScript: forms must still be protected by native validation ----
    nojs = browser.new_context(java_script_enabled=False, viewport={'width': 1100, 'height': 800}); npg = nojs.new_page()
    npg.goto(BASE + '/contact.html')
    ok('no-JS: navigation is visible without the menu button', npg.locator('#site-nav').is_visible() and not npg.locator('[data-nav-toggle]').is_visible())
    novalidate = npg.evaluate('document.querySelector("form").noValidate')
    ok('no-JS: form keeps native browser validation (required fields can not be skipped)', novalidate is False, 'form has novalidate in the HTML')
    nojs.close()

    # ---- 7: accessibility structure ----
    for path in PAGES:
        pg.goto(BASE + path)
        a = pg.evaluate("""() => ({
          lang: document.documentElement.lang, h1: document.querySelectorAll('h1').length,
          main: document.querySelectorAll('main').length, nav: document.querySelectorAll('nav').length,
          header: document.querySelectorAll('header').length, footer: document.querySelectorAll('footer').length,
          levels: [...document.querySelectorAll('h1,h2,h3,h4,h5,h6')].map(h => +h.tagName[1]),
          unnamed: [...document.querySelectorAll('a,button')].filter(e => !(e.textContent.trim() || e.getAttribute('aria-label'))).length,
          dupIds: (() => { const ids = [...document.querySelectorAll('[id]')].map(e => e.id); return ids.filter((x,i) => ids.indexOf(x) !== i); })(),
          unlabeled: [...document.querySelectorAll('input:not([type=hidden]),textarea,select')].filter(e => !e.labels || !e.labels.length).length })""")
        skips = any(b - c > 1 for b, c in zip(a['levels'][1:], a['levels']))
        ok('%s a11y structure (lang, 1 h1, 1 main/nav/header/footer, no skipped heading level, names, ids, labels)' % path,
           a['lang'] == 'en' and a['h1'] == 1 and a['main'] == 1 and a['nav'] == 1 and a['header'] == 1 and a['footer'] == 1 and not skips and a['unnamed'] == 0 and not a['dupIds'] and a['unlabeled'] == 0, a)
        bad = pg.evaluate(CONTRAST_JS)
        ok('%s rendered text contrast (4.5:1 / 3:1 large)' % path, not bad, bad[:3])

    # ---- 7: tap targets (24px is the WCAG 2.2 AA minimum; 44px is the project goal) ----
    small = {}
    for vp in ['phone-390']:
        c2 = browser.new_context(viewport={'width': 390, 'height': 800}); q = c2.new_page(); q.goto(BASE + '/contact.html')
        q.click('[data-nav-toggle]')
        for sel in ['[data-nav-toggle]', 'nav a', '.button', '.field input', '.field textarea', '.brand', '.site-footer a', '.fallback a']:
            for box in [q.locator(sel).nth(i).bounding_box() for i in range(q.locator(sel).count())]:
                if box and (box['height'] < 44 or box['width'] < 44): small.setdefault(sel, []).append((round(box['width']), round(box['height'])))
        c2.close()
    ok('tap targets are at least 24px (AA)', all(min(h for _, h in v) >= 24 for v in small.values()) if small else True, small)
    ok('tap targets meet the 44px goal', not small, small)

    # ---- 8: SEO ----
    titles, descs = [], []
    for path in PAGES:
        pg.goto(BASE + path)
        seo = pg.evaluate("""() => ({title: document.title, desc: (document.querySelector('meta[name=description]')||{}).content, canon: (document.querySelector('link[rel=canonical]')||{}).href, robots: (document.querySelector('meta[name=robots]')||{}).content, og: !!document.querySelector('meta[property="og:title"]')})""")
        titles.append(seo['title']); descs.append(seo['desc'])
        expect_noindex = path in ('/thanks.html', '/404.html')
        ok('%s SEO: title, description, canonical, OG, robots=%s' % (path, 'noindex' if expect_noindex else 'index'),
           seo['title'] and seo['desc'] and seo['canon'].startswith('https://') and seo['og'] and (('noindex' in seo['robots']) == expect_noindex), seo)
    ok('page titles are unique', len(set(titles)) == len(titles), titles)
    ok('meta descriptions are unique', len(set(descs)) == len(descs), descs)
    sm = pg.request.get(BASE + '/sitemap.xml').text(); rb = pg.request.get(BASE + '/robots.txt').text()
    ok('sitemap lists only indexable pages', 'thanks.html' not in sm and '404.html' not in sm and 'contact.html' in sm)
    ok('robots.txt points to the sitemap', 'Sitemap: https://' in rb)
    pg.goto(BASE + '/index.html')
    ld = json.loads(pg.eval_on_selector('script[type="application/ld+json"]', 'e => e.textContent'))
    ok('structured data parses and is a LocalBusiness', ld.get('@type') == 'LocalBusiness' and ld.get('name'))

    # ---- 9/6: performance and third-party exposure (local numbers, not representative of a live network) ----
    ok('all requests stay on the site origin (no third parties)', all(h.startswith('127.0.0.1') for h in seen_hosts), seen_hosts)
    for path, (size, count) in page_bytes.items():
        ok('%s weight %d bytes in %d requests (budget 100000 bytes, 8 requests)' % (path, size, count), size < 100000 and count <= 8)
    ok('security headers are sent (simulated from netlify.toml)', all(h in HEADERS for h in ['Content-Security-Policy', 'X-Content-Type-Options', 'Referrer-Policy', 'X-Frame-Options']))
    ok('CSP forbids inline script and third-party sources', "script-src 'self'" in HEADERS['Content-Security-Policy'] and "'unsafe-inline'" not in HEADERS['Content-Security-Policy'])

    browser.close()

srv.shutdown()
failed = [r for r in results if not r[1]]
print('\nSUMMARY: %d passed, %d failed' % (len(results) - len(failed), len(failed)))
for n, _, d in failed: print('  FAILED:', n, '|', d)
json.dump([{'name': n, 'passed': p, 'detail': str(d)} for n, p, d in results], open(os.path.join(ROOT, 'qa-results.json'), 'w'), indent=1)
sys.exit(1 if failed else 0)
