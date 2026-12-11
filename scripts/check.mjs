// Dependency-free quality checks on a built site (dist/). Regex based, so it is a safety net
// for the starter's own templates, NOT a replacement for manual accessibility and browser testing.
// Usage: node scripts/check.mjs [--dir dist] [--strict]
import { readFile, readdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// Colour pairs that must keep at least WCAG AA contrast (4.5:1 for text).
const CONTRAST_PAIRS = [
  ['--color-text', '--color-bg'], ['--color-text', '--color-bg-alt'],
  ['--color-muted', '--color-bg'], ['--color-muted', '--color-bg-alt'],
  ['--color-primary', '--color-bg'], ['--color-primary', '--color-bg-alt'],
  ['--color-primary-text', '--color-primary'], ['--color-error', '--color-bg'],
];

const SECRET_PATTERNS = [
  /sk_live_[0-9a-zA-Z]{10,}/, /AKIA[0-9A-Z]{16}/, /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
  /(api[_-]?key|secret|token|password)\s*[:=]\s*['"][A-Za-z0-9_\-]{16,}['"]/i,
];

export function luminance(hex) {
  const n = hex.replace('#', '');
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(n.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

async function listFiles(dir, ext) {
  const out = [];
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...(await listFiles(p, ext)));
    else if (!ext || p.endsWith(ext)) out.push(p);
  }
  return out;
}

export async function checkDir(dir, { strict = false } = {}) {
  const errors = [];
  const warnings = [];
  const err = (f, m) => errors.push(path.relative(dir, f) + ': ' + m);
  const warn = (f, m) => warnings.push(path.relative(dir, f) + ': ' + m);

  for (const file of await listFiles(dir, '.html')) {
    const html = await readFile(file, 'utf8');
    if (!/<html[^>]*\slang="[a-z]{2}/i.test(html)) err(file, 'missing <html lang>');
    const title = (html.match(/<title>([\s\S]*?)<\/title>/i) || [])[1];
    if (!title || !title.trim()) err(file, 'missing or empty <title>');
    const desc = (html.match(/<meta name="description" content="([^"]*)"/i) || [])[1];
    if (!desc) err(file, 'missing meta description');
    else if (desc.length < 30 || desc.length > 170) warn(file, 'meta description length ' + desc.length + ' (aim for about 50 to 160)');
    if (!/<link rel="canonical" href="https:\/\//i.test(html)) err(file, 'missing canonical link');
    const h1 = (html.match(/<h1[\s>]/gi) || []).length;
    if (h1 !== 1) err(file, 'expected exactly one <h1>, found ' + h1);
    for (const img of html.match(/<img\b[^>]*>/gi) || []) if (!/\salt=/.test(img)) err(file, 'image without alt: ' + img.slice(0, 60));
    if (html.includes('{{')) err(file, 'unreplaced {{placeholder}}');

    for (const tag of html.match(/<(input|textarea|select)\b[^>]*>/gi) || []) {
      if (/type="(hidden|submit)"/i.test(tag)) continue;
      const id = (tag.match(/\sid="([^"]+)"/) || [])[1];
      const labelled = /\saria-label="[^"]+"/.test(tag) || (id && new RegExp('<label[^>]*for="' + id + '"').test(html));
      if (!labelled) err(file, 'form control without a label: ' + tag.slice(0, 60));
    }
    if (/<form\b/i.test(html) && !/netlify-honeypot=/.test(html)) warn(file, 'form has no honeypot');
    if (/<form\b/i.test(html) && !/class="fallback"[\s\S]*?(mailto:|tel:)/.test(html)) err(file, 'form page has no fallback contact method (set a phone or email in the site config)');

    for (const m of html.matchAll(/\s(?:href|src)="([^"]+)"/g)) {
      const link = m[1];
      if (/^(https?:|mailto:|tel:|#|data:)/i.test(link)) continue;
      const clean = link.split('#')[0].split('?')[0];
      const target = clean.startsWith('/') ? path.join(dir, clean) : path.join(path.dirname(file), clean);
      if (!existsSync(target)) err(file, 'broken internal link: ' + link);
    }
    const placeholders = (html.match(/data-placeholder/g) || []).length;
    if (placeholders) (strict ? err : warn)(file, placeholders + ' sample-content marker(s) (data-placeholder) still present');
  }

  for (const file of await listFiles(dir)) {
    if (!/\.(html|css|js|json|txt|xml)$/.test(file)) continue;
    const text = await readFile(file, 'utf8');
    for (const re of SECRET_PATTERNS) if (re.test(text)) err(file, 'possible secret matched ' + re);
  }

  const cssFile = path.join(dir, 'css', 'base.css');
  if (existsSync(cssFile)) {
    const css = await readFile(cssFile, 'utf8');
    const tokens = Object.fromEntries([...css.matchAll(/(--color-[\w-]+):\s*(#[0-9a-fA-F]{6})/g)].map((m) => [m[1], m[2]]));
    for (const [fg, bg] of CONTRAST_PAIRS) {
      if (!tokens[fg] || !tokens[bg]) { warn(cssFile, 'token missing for contrast pair ' + fg + '/' + bg); continue; }
      const ratio = contrast(tokens[fg], tokens[bg]);
      if (ratio < 4.5) err(cssFile, 'contrast ' + ratio.toFixed(2) + ':1 for ' + fg + ' on ' + bg + ' is below 4.5:1');
    }
  }
  for (const f of ['sitemap.xml', 'robots.txt']) if (!existsSync(path.join(dir, f))) err(path.join(dir, f), 'missing');
  return { errors, warnings };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const argv = process.argv.slice(2);
  const i = argv.indexOf('--dir');
  const dir = path.resolve(i >= 0 ? argv[i + 1] : path.join(ROOT, 'dist'));
  if (!existsSync(dir)) { console.error('No build output at ' + dir + '. Run the build first.'); process.exit(1); }
  const { errors, warnings } = await checkDir(dir, { strict: argv.includes('--strict') });
  warnings.forEach((w) => console.warn('WARN  ' + w));
  errors.forEach((e) => console.error('ERROR ' + e));
  console.log(errors.length ? 'FAILED: ' + errors.length + ' error(s), ' + warnings.length + ' warning(s)' : 'PASSED: 0 errors, ' + warnings.length + ' warning(s)');
  process.exit(errors.length ? 1 : 0);
}
