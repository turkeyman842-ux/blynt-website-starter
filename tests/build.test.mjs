import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { build, loadConfig, escapeHtml } from '../scripts/build.mjs';

const base = JSON.parse(await readFile(new URL('../config/site.config.example.json', import.meta.url), 'utf8'));

async function withBuild(config, fn) {
  const out = await mkdtemp(path.join(tmpdir(), 'blynt-'));
  try { return await fn(await build({ config, outDir: out }), out); } finally { await rm(out, { recursive: true, force: true }); }
}

test('builds all pages with no unreplaced placeholders', async () => {
  await withBuild(base, async (_r, out) => {
    for (const f of ['index.html', 'contact.html', 'thanks.html', '404.html', 'sitemap.xml', 'robots.txt', 'css/base.css', 'js/nav.js']) {
      const text = await readFile(path.join(out, f), 'utf8');
      assert.ok(!text.includes('{{'), f + ' has an unreplaced placeholder');
    }
  });
});

test('sitemap lists indexable pages only', async () => {
  await withBuild(base, async (_r, out) => {
    const sitemap = await readFile(path.join(out, 'sitemap.xml'), 'utf8');
    assert.ok(sitemap.includes('<loc>https://example.com/</loc>'));
    assert.ok(sitemap.includes('contact.html'));
    assert.ok(!sitemap.includes('thanks.html'));
    assert.ok(!sitemap.includes('404.html'));
  });
});

test('structured data is valid JSON and only contains configured facts', async () => {
  await withBuild(base, async (_r, out) => {
    const html = await readFile(path.join(out, 'index.html'), 'utf8');
    const json = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
    assert.equal(json['@type'], 'LocalBusiness');
    assert.equal(json.name, base.siteName);
    assert.equal(json.telephone, undefined, 'empty phone must not be emitted');
  });
});

test('customer-supplied text is HTML-escaped', async () => {
  const evil = { ...base, siteName: 'Bob <script>alert(1)</script> & "Sons"', tagline: '<img src=x onerror=alert(1)>' };
  await withBuild(evil, async (_r, out) => {
    const html = await readFile(path.join(out, 'index.html'), 'utf8');
    assert.ok(!html.includes('<script>alert(1)</script>'));
    assert.ok(!html.includes('<img src=x'));
    assert.ok(html.includes('&lt;script&gt;'));
    const ld = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1];
    assert.ok(!ld.includes('<'), 'JSON-LD must not contain a raw <');
    assert.equal(JSON.parse(ld).name, evil.siteName);
  });
});

test('current page gets aria-current', async () => {
  await withBuild(base, async (_r, out) => {
    const contact = await readFile(path.join(out, 'contact.html'), 'utf8');
    assert.match(contact, /<a href="\/contact.html" aria-current="page">/);
    assert.doesNotMatch(contact, /<a href="\/index.html" aria-current/);
  });
});

test('invalid config fails with a clear message', () => {
  assert.throws(() => loadConfig({ ...base, siteName: '' }), /siteName is required/);
  assert.throws(() => loadConfig({ ...base, siteUrl: 'http://insecure.example' }), /https/);
  assert.equal(loadConfig({ ...base, siteUrl: 'https://example.com///' }).siteUrl, 'https://example.com');
});

test('escapeHtml covers the five dangerous characters', () => {
  assert.equal(escapeHtml(`<>&"'`), '&lt;&gt;&amp;&quot;&#39;');
});

test('every asset and page link is root-absolute so the 404 page works at any path', async () => {
  await withBuild(base, async (_r, out) => {
    for (const f of ['index.html', 'contact.html', 'thanks.html', '404.html']) {
      const html = await readFile(path.join(out, f), 'utf8');
      for (const m of html.matchAll(/\s(?:href|src|action)="([^"]+)"/g)) {
        const v = m[1];
        assert.ok(/^(\/|#|https?:|mailto:|tel:)/.test(v), f + ' has a relative URL: ' + v);
      }
    }
  });
});

test('contact form does not hard-code novalidate (no-JS visitors keep native validation)', async () => {
  await withBuild(base, async (_r, out) => {
    const html = await readFile(path.join(out, 'contact.html'), 'utf8');
    assert.ok(!/<form[^>]*novalidate/.test(html));
  });
});

test('service areas render as escaped list items for pages that use {{serviceAreasHtml}}', async () => {
  const { renderPage } = await import('../scripts/build.mjs');
  const cfg = loadConfig({ ...base, serviceAreas: ['North <b>Town</b>', 'South Town'] });
  const html = '<!--page\ntitle: T\ndescription: D\nrobots: index\n-->\n<ul>{{serviceAreasHtml}}</ul>';
  const out = renderPage({ html, file: 'x.html', cfg, partials: {}, year: 2026 }).html;
  assert.ok(out.includes('<li>North &lt;b&gt;Town&lt;/b&gt;</li>') && out.includes('<li>South Town</li>'));
  assert.ok(!out.includes('<b>'));
});
