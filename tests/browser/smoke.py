"""Optional browser smoke test (not part of `npm test`; needs Python + Playwright with Chromium).
Run after `node scripts/build.mjs`:  python3 tests/browser/smoke.py
Covers mobile menu, keyboard behaviour, form validation UI and horizontal overflow.
The local server answers the form POST with the thanks page; it is a simulation. Real form delivery can only be tested on a deployed Netlify site (see docs/TESTING.md)."""
import functools, http.server, os, sys, threading
from playwright.sync_api import sync_playwright

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
DIST = os.path.join(ROOT, 'dist')
if not os.path.isdir(DIST):
    sys.exit('Run `node scripts/build.mjs` first.')

class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
    def do_POST(self):  # Simulation only: reads the form body and answers with the thanks page.
        self.rfile.read(int(self.headers.get('Content-Length', 0)))
        body = open(os.path.join(DIST, 'thanks.html'), 'rb').read()
        self.send_response(200); self.send_header('Content-Type', 'text/html; charset=utf-8'); self.send_header('Content-Length', str(len(body))); self.end_headers(); self.wfile.write(body)

srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=DIST))
base = 'http://127.0.0.1:%d' % srv.server_address[1]
threading.Thread(target=srv.serve_forever, daemon=True).start()

results = []
def ok(name, cond):
    results.append(bool(cond)); print(('PASS ' if cond else 'FAIL ') + name)

with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_page(viewport={'width': 390, 'height': 800})
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)

    pg.goto(base + '/index.html')
    ok('mobile: menu hidden once JS runs', not pg.locator('#site-nav').is_visible())
    pg.click('[data-nav-toggle]')
    ok('mobile: toggle opens menu and sets aria-expanded', pg.locator('#site-nav').is_visible() and pg.get_attribute('[data-nav-toggle]', 'aria-expanded') == 'true')
    pg.keyboard.press('Escape')
    ok('mobile: Escape closes menu and refocuses toggle', not pg.locator('#site-nav').is_visible() and pg.evaluate("document.activeElement.hasAttribute('data-nav-toggle')"))
    ok('mobile: no horizontal scroll at 390px', pg.evaluate('document.documentElement.scrollWidth <= window.innerWidth'))
    pg.set_viewport_size({'width': 1100, 'height': 800}); pg.reload()
    ok('desktop: nav visible, toggle hidden', pg.locator('#site-nav').is_visible() and not pg.locator('[data-nav-toggle]').is_visible())

    pg.goto(base + '/contact.html')
    pg.click('button[type=submit]')
    ok('empty submit is blocked', pg.url.endswith('contact.html'))
    ok('error summary lists 3 problems', pg.locator('[data-form-errors] li').count() == 3)
    ok('first invalid field is focused', pg.evaluate('document.activeElement.id') == 'name')
    ok('aria-invalid and visible error text', pg.get_attribute('#name', 'aria-invalid') == 'true' and 'required' in pg.inner_text('#name-error'))
    pg.fill('#name', 'Al'); pg.fill('#email', 'bad'); pg.fill('#message', 'short')
    pg.click('button[type=submit]')
    ok('bad email and short message are rejected', pg.url.endswith('contact.html') and 'valid email' in pg.inner_text('#email-error') and 'at least 10' in pg.inner_text('#message-error'))
    pg.fill('#email', 'al@example.com'); pg.fill('#message', 'This is a long enough message.')
    with pg.expect_navigation():
        pg.click('button[type=submit]')
    ok('valid form posts to thanks.html', pg.url.endswith('thanks.html'))
    ok('no unexpected console or page errors', not errs)
    if errs: print(errs)
    b.close()

srv.shutdown()
print('SUMMARY %d/%d' % (sum(results), len(results)))
sys.exit(0 if all(results) else 1)
