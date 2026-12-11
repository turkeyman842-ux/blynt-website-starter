// Dependency-free static build: includes partials, fills placeholders from the site config,
// generates sitemap.xml and robots.txt, copies assets to dist/.
// Usage: node scripts/build.mjs [--config path] [--out dir]
import { readFile, writeFile, mkdir, rm, cp, readdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const DEFAULTS = {
  siteName: '', tagline: '', description: '', siteUrl: '',
  phone: '', email: '', address: '', hours: '', serviceAreas: [], social: [],
};
const RAW_KEYS = new Set(['jsonLdScript', 'contactHtml', 'serviceAreasHtml']);

export function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

export function loadConfig(raw) {
  const cfg = { ...DEFAULTS, ...raw };
  if (!cfg.siteName || typeof cfg.siteName !== 'string') throw new Error('Config error: siteName is required.');
  if (!/^https:\/\/[^\s/]+/.test(cfg.siteUrl || '')) throw new Error('Config error: siteUrl must start with https://');
  cfg.siteUrl = cfg.siteUrl.replace(/\/+$/, '');
  return cfg;
}

export function buildJsonLd(cfg) {
  // Only facts present in the config are emitted. Nothing is invented.
  const data = { '@context': 'https://schema.org', '@type': 'LocalBusiness', name: cfg.siteName, url: cfg.siteUrl };
  if (cfg.description) data.description = cfg.description;
  if (cfg.phone) data.telephone = cfg.phone;
  if (cfg.email) data.email = cfg.email;
  if (cfg.address) data.address = cfg.address;
  if (cfg.hours) data.openingHours = cfg.hours;
  if (Array.isArray(cfg.serviceAreas) && cfg.serviceAreas.length) data.areaServed = cfg.serviceAreas;
  if (Array.isArray(cfg.social) && cfg.social.length) data.sameAs = cfg.social;
  return JSON.stringify(data).replace(/</g, '\\u003c');
}

function contactHtml(cfg) {
  const lines = [];
  if (cfg.phone) lines.push('<a href="tel:' + escapeHtml(cfg.phone.replace(/[^\d+]/g, '')) + '">' + escapeHtml(cfg.phone) + '</a>');
  if (cfg.email) lines.push('<a href="mailto:' + escapeHtml(cfg.email) + '">' + escapeHtml(cfg.email) + '</a>');
  if (cfg.address) lines.push(escapeHtml(cfg.address));
  if (cfg.hours) lines.push('Hours: ' + escapeHtml(cfg.hours));
  return lines.map((l) => '<p>' + l + '</p>').join('\n    ');
}

function parseFrontMatter(html) {
  const m = html.match(/^<!--page\r?\n([\s\S]*?)-->\s*/);
  if (!m) throw new Error('Page is missing its <!--page ... --> block.');
  const meta = {};
  for (const line of m[1].split(/\r?\n/)) {
    const i = line.indexOf(':');
    if (i > 0) meta[line.slice(0, i).trim()] = line.slice(i + 1).trim();
  }
  for (const key of ['title', 'description', 'robots']) {
    if (!meta[key]) throw new Error('Page front matter is missing "' + key + '".');
  }
  return { meta, body: html.slice(m[0].length) };
}

export function renderPage({ html, file, cfg, partials, year }) {
  const { meta, body } = parseFrontMatter(html);
  const vars = {
    ...Object.fromEntries(Object.entries(cfg).filter(([, v]) => typeof v === 'string')),
    year: String(year),
    contactHtml: contactHtml(cfg),
    serviceAreasHtml: (Array.isArray(cfg.serviceAreas) ? cfg.serviceAreas : []).map((a) => '<li>' + escapeHtml(a) + '</li>').join('\n'),
    jsonLdScript: '<script type="application/ld+json">' + buildJsonLd(cfg) + '</script>',
  };
  const resolve = (text) => text.replace(/\{\{(\w+)\}\}/g, (all, key) => (key in vars ? vars[key] : all));
  const title = resolve(meta.title);
  vars.pageTitle = title === cfg.siteName ? title : title + ' | ' + cfg.siteName;
  vars.pageDescription = resolve(meta.description);
  vars.robots = meta.robots;
  vars.canonicalUrl = cfg.siteUrl + '/' + (file === 'index.html' ? '' : file);

  let out = body.replace(/<!--include:(\w+)-->/g, (all, name) => {
    if (!(name in partials)) throw new Error('Unknown include "' + name + '" in ' + file);
    return partials[name];
  });
  out = out.replace(/\{\{aria:([\w.\-]+)\}\}/g, (all, target) => (target === file ? ' aria-current="page"' : ''));
  out = out.replace(/\{\{(\w+)\}\}/g, (all, key) => {
    if (!(key in vars)) throw new Error('Unknown placeholder {{' + key + '}} in ' + file);
    return RAW_KEYS.has(key) ? vars[key] : escapeHtml(vars[key]);
  });
  return { html: out, noindex: /noindex/i.test(meta.robots) };
}

export async function build({ srcDir = path.join(ROOT, 'src'), outDir = path.join(ROOT, 'dist'), config } = {}) {
  const cfg = loadConfig(config);
  const partials = {};
  const partialDir = path.join(srcDir, 'partials');
  for (const f of await readdir(partialDir)) partials[path.basename(f, '.html')] = (await readFile(path.join(partialDir, f), 'utf8')).trimEnd();

  await rm(outDir, { recursive: true, force: true });
  await mkdir(outDir, { recursive: true });

  const year = new Date().getFullYear();
  const indexable = [];
  for (const f of await readdir(srcDir)) {
    if (!f.endsWith('.html')) continue;
    const { html, noindex } = renderPage({ html: await readFile(path.join(srcDir, f), 'utf8'), file: f, cfg, partials, year });
    await writeFile(path.join(outDir, f), html);
    if (!noindex) indexable.push(f);
  }

  for (const dir of ['css', 'js', 'assets']) {
    if (existsSync(path.join(srcDir, dir))) await cp(path.join(srcDir, dir), path.join(outDir, dir), { recursive: true });
  }

  const urls = indexable.map((f) => '  <url><loc>' + escapeHtml(cfg.siteUrl + '/' + (f === 'index.html' ? '' : f)) + '</loc></url>');
  await writeFile(path.join(outDir, 'sitemap.xml'), '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + urls.join('\n') + '\n</urlset>\n');
  const robots = (await readFile(path.join(srcDir, 'robots.txt'), 'utf8')).replace(/\{\{siteUrl\}\}/g, cfg.siteUrl);
  await writeFile(path.join(outDir, 'robots.txt'), robots);
  return { outDir, pages: indexable.length, cfg };
}

// ---- CLI ----
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const argv = process.argv.slice(2);
  const arg = (name) => { const i = argv.indexOf(name); return i >= 0 ? argv[i + 1] : undefined; };
  const explicit = arg('--config') || process.env.SITE_CONFIG;
  const customerPath = path.join(ROOT, 'config', 'site.config.json');
  const examplePath = path.join(ROOT, 'config', 'site.config.example.json');
  const configPath = explicit ? path.resolve(explicit) : existsSync(customerPath) ? customerPath : examplePath;
  if (configPath === examplePath) console.warn('WARNING: using the EXAMPLE config. This build is a demo only, not for a customer.');
  try {
    const config = JSON.parse(await readFile(configPath, 'utf8'));
    const result = await build({ config, outDir: arg('--out') ? path.resolve(arg('--out')) : undefined });
    console.log('Built ' + result.pages + ' indexable page(s) to ' + path.relative(ROOT, result.outDir) + ' using ' + path.relative(ROOT, configPath));
  } catch (err) {
    console.error('Build failed: ' + err.message);
    process.exit(1);
  }
}
