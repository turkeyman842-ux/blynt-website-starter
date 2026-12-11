// Dependency-free website monitor for sites under an ACTIVE maintenance agreement.
// Usage: node scripts/monitor.mjs --config path/to/maintenance.config.json [--out dir]
// Exit codes: 0 all ok, 1 warnings or items that could not be checked, 2 critical, 3 config problem or no active agreement.
// Automated checks from one place at one moment. They never guarantee uninterrupted service.
// The monitor only READS public pages. It never submits forms, never changes anything, and holds no secrets.
import { readFile, writeFile, mkdir, appendFile } from 'node:fs/promises';
import tls from 'node:tls';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const DEFAULTS = { slowMs: 3000, timeoutMs: 10000, certWarnDays: 21, certCriticalDays: 7, domainWarnDays: 45, domainCriticalDays: 14 };
const SECURITY_HEADERS = ['content-security-policy', 'x-content-type-options', 'referrer-policy', 'x-frame-options'];
const RANK = { ok: 0, unknown: 1, warn: 2, critical: 3 };
const DAY = 86400000;

export function validateConfig(cfg, now = new Date()) {
  const problems = [];
  if (!cfg.customerId) problems.push('customerId is required');
  if (!cfg.allowInsecureHttpForTests && !/^https:\/\/[^\s/]+/.test(cfg.siteUrl || '')) problems.push('siteUrl must start with https://');
  const a = cfg.agreement || {};
  if (a.status !== 'active') problems.push('maintenance agreement status is not "active": do not monitor or change this site');
  if (!a.reviewDate || Number.isNaN(Date.parse(a.reviewDate))) problems.push('agreement.reviewDate (end or renewal date) is required');
  else if (new Date(a.reviewDate) < now) problems.push('agreement.reviewDate has passed: confirm in the tracker that the agreement is still active, then update the date');
  if (!Array.isArray(cfg.pages) || !cfg.pages.length) problems.push('pages must list at least one path');
  return problems;
}

export async function timedFetch(url, { timeoutMs = DEFAULTS.timeoutMs, redirect = 'follow' } = {}, fetchImpl = fetch) {
  const started = Date.now();
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const res = await fetchImpl(url, { redirect, signal: ctl.signal, headers: { 'user-agent': 'blynt-monitor/1.0' } });
    const text = (res.headers.get('content-type') || '').includes('text') || (res.headers.get('content-type') || '').includes('xml') ? await res.text() : '';
    return { ok: true, status: res.status, ms: Date.now() - started, headers: res.headers, text };
  } catch (err) {
    return { ok: false, error: err.name === 'AbortError' ? 'timed out after ' + timeoutMs + ' ms' : (err.cause && err.cause.code) || err.message, ms: Date.now() - started };
  } finally { clearTimeout(timer); }
}

export function tlsCheck(host, port = 443, { timeoutMs = DEFAULTS.timeoutMs, ca } = {}) {
  return new Promise((resolve) => {
    const socket = tls.connect({ host, port, servername: host, ca, rejectUnauthorized: false, timeout: timeoutMs }, () => {
      const cert = socket.getPeerCertificate();
      const result = { authorized: socket.authorized, authError: socket.authorizationError ? String(socket.authorizationError) : '', validTo: cert && cert.valid_to ? new Date(cert.valid_to) : null };
      socket.end(); resolve(result);
    });
    socket.on('error', (e) => resolve({ error: e.message }));
    socket.on('timeout', () => { socket.destroy(); resolve({ error: 'timed out' }); });
  });
}

export async function rdapLookup(domain, fetchImpl = fetch) {
  const res = await fetchImpl('https://rdap.org/domain/' + encodeURIComponent(domain), { headers: { accept: 'application/rdap+json' } });
  if (!res.ok) throw new Error('RDAP answered ' + res.status);
  const data = await res.json();
  const ev = (data.events || []).find((e) => e.eventAction === 'expiration');
  if (!ev) throw new Error('no expiration date in the RDAP answer');
  return new Date(ev.eventDate);
}

const add = (results, check, target, status, detail) => results.push({ check, target, status, detail });
const daysLeft = (date, now) => Math.floor((date - now) / DAY);

function internalLinks(html, pageUrl, origin) {
  const found = new Set();
  for (const m of html.matchAll(/\s(?:href|src)="([^"]+)"/g)) {
    const raw = m[1];
    if (/^(mailto:|tel:|#|data:|javascript:)/i.test(raw)) continue;
    try { const u = new URL(raw, pageUrl); if (u.origin === origin) { u.hash = ''; found.add(u.href); } } catch { /* ignore malformed */ }
  }
  return [...found];
}

export async function runChecks(cfg, deps = {}) {
  const now = deps.now || new Date();
  const th = { ...DEFAULTS, ...(cfg.thresholds || {}) };
  const doFetch = deps.fetch || fetch;
  const doTls = deps.tlsCheck || tlsCheck;
  const doRdap = deps.rdap || ((d) => rdapLookup(d, doFetch));
  const results = [];
  const base = new URL(cfg.siteUrl);
  const origin = base.origin;
  const pages = {};

  // Uptime, speed, errors for every listed page
  for (const p of cfg.pages) {
    const url = new URL(p, origin).href;
    const r = await timedFetch(url, { timeoutMs: th.timeoutMs }, doFetch);
    pages[p] = r;
    if (!r.ok) add(results, 'uptime', p, 'critical', 'page unreachable: ' + r.error);
    else if (r.status >= 500) add(results, 'uptime', p, 'critical', 'server error ' + r.status);
    else if (r.status >= 400) add(results, 'uptime', p, 'critical', 'page returned ' + r.status);
    else if (r.ms > th.slowMs) add(results, 'speed', p, 'warn', 'slow response: ' + r.ms + ' ms (limit ' + th.slowMs + ' ms)');
    else add(results, 'uptime', p, 'ok', 'responded ' + r.status + ' in ' + r.ms + ' ms');
  }

  // Security headers on the first page
  const first = pages[cfg.pages[0]];
  if (first && first.ok) {
    const missing = SECURITY_HEADERS.filter((h) => !first.headers.get(h));
    add(results, 'security headers', cfg.pages[0], missing.length ? 'warn' : 'ok', missing.length ? 'missing: ' + missing.join(', ') : 'all expected headers present');
  }

  // HTTPS redirect
  const httpUrl = cfg.httpUrl || cfg.siteUrl.replace(/^https:/, 'http:');
  const h = await timedFetch(httpUrl, { timeoutMs: th.timeoutMs, redirect: 'manual' }, doFetch);
  if (!h.ok) add(results, 'https redirect', httpUrl, 'warn', 'plain http not reachable: ' + h.error);
  else if ([301, 302, 307, 308].includes(h.status) && (h.headers.get('location') || '').startsWith('https://')) add(results, 'https redirect', httpUrl, 'ok', 'redirects to https');
  else add(results, 'https redirect', httpUrl, 'warn', 'plain http does not redirect to https (status ' + h.status + ')');

  // Certificate
  if (base.protocol === 'https:') {
    const c = await doTls(base.hostname, Number(base.port) || 443, { timeoutMs: th.timeoutMs, ca: deps.ca });
    if (c.error) add(results, 'certificate', base.hostname, 'critical', 'could not check the certificate: ' + c.error);
    else if (!c.authorized) add(results, 'certificate', base.hostname, 'critical', 'certificate not trusted: ' + (c.authError || 'unknown reason'));
    else if (!c.validTo) add(results, 'certificate', base.hostname, 'unknown', 'no expiry date found');
    else {
      const d = daysLeft(c.validTo, now);
      add(results, 'certificate', base.hostname, d <= th.certCriticalDays ? 'critical' : d <= th.certWarnDays ? 'warn' : 'ok', 'expires in ' + d + ' days (' + c.validTo.toISOString().slice(0, 10) + ')');
    }
  }

  // Domain expiry (public RDAP lookup; not every registry supports it)
  if (cfg.domain) {
    try {
      const exp = await doRdap(cfg.domain);
      const d = daysLeft(exp, now);
      add(results, 'domain expiry', cfg.domain, d <= th.domainCriticalDays ? 'critical' : d <= th.domainWarnDays ? 'warn' : 'ok', 'expires in ' + d + ' days (' + exp.toISOString().slice(0, 10) + ')');
    } catch (e) {
      add(results, 'domain expiry', cfg.domain, 'unknown', 'could not check (' + e.message + '). Check the registrar dashboard');
    }
  } else add(results, 'domain expiry', '-', 'unknown', 'no domain set in the config');

  // Internal links and assets found on the listed pages
  const toCheck = new Set();
  for (const p of cfg.pages) if (pages[p] && pages[p].ok && pages[p].text) internalLinks(pages[p].text, new URL(p, origin).href, origin).forEach((l) => toCheck.add(l));
  for (const u of [...toCheck].slice(0, 150)) {
    const r = await timedFetch(u, { timeoutMs: th.timeoutMs }, doFetch);
    const label = u.replace(origin, '');
    if (!r.ok) add(results, 'links', label, 'warn', 'unreachable: ' + r.error);
    else if (r.status >= 400) add(results, 'links', label, 'warn', 'broken link or asset (status ' + r.status + ')');
  }
  if (!results.some((x) => x.check === 'links')) add(results, 'links', cfg.pages.join(', '), 'ok', toCheck.size + ' internal links and assets all responded');

  // Sitemap and robots
  for (const f of ['/sitemap.xml', '/robots.txt']) {
    const r = await timedFetch(new URL(f, origin).href, { timeoutMs: th.timeoutMs }, doFetch);
    add(results, 'seo files', f, r.ok && r.status === 200 ? 'ok' : 'warn', r.ok ? 'status ' + r.status : 'unreachable: ' + r.error);
  }

  // Forms: present, wired up, and action reachable (never submitted)
  for (const f of cfg.forms || []) {
    const pg = pages[f.page];
    if (!pg || !pg.ok) { add(results, 'form', f.page, 'critical', 'page not available, so the form is unavailable'); continue; }
    const tag = (pg.text.match(new RegExp('<form[^>]*name="' + f.name + '"[^>]*>', 'i')) || [])[0];
    if (!tag) { add(results, 'form', f.page, 'critical', 'form "' + f.name + '" not found on the page'); continue; }
    const problems = [];
    if (!/data-netlify="true"/.test(tag)) problems.push('not registered for form handling');
    if (!/netlify-honeypot=/.test(tag)) problems.push('no spam honeypot');
    if (!new RegExp('name="form-name"[^>]*value="' + f.name + '"').test(pg.text) && !new RegExp('value="' + f.name + '"[^>]*name="form-name"').test(pg.text)) problems.push('missing hidden form-name field');
    const action = (tag.match(/action="([^"]+)"/) || [])[1];
    if (action) { const r = await timedFetch(new URL(action, new URL(f.page, origin)).href, { timeoutMs: th.timeoutMs }, doFetch); if (!r.ok || r.status >= 400) problems.push('confirmation page not reachable'); }
    add(results, 'form', f.page + ' (' + f.name + ')', problems.length ? 'warn' : 'ok', problems.length ? problems.join('; ') : 'present and wired up. Delivery needs a manual test (see docs/MAINTENANCE.md)');
  }
  return results;
}

export function overall(results) { return results.reduce((w, r) => (RANK[r.status] > RANK[w] ? r.status : w), 'ok'); }
export function exitCode(results) { const o = overall(results); return o === 'critical' ? 2 : o === 'ok' ? 0 : 1; }

export function renderReport(cfg, results, now = new Date()) {
  const bad = results.filter((r) => r.status === 'critical' || r.status === 'warn');
  const unknown = results.filter((r) => r.status === 'unknown');
  const ok = results.filter((r) => r.status === 'ok');
  const lines = ['# Website check report', '', 'Customer: ' + cfg.customerId + '  |  Site: ' + cfg.siteUrl + '  |  Checked: ' + now.toISOString().slice(0, 16).replace('T', ' ') + ' UTC', ''];
  lines.push(bad.length ? '**' + bad.length + ' item(s) need attention.**' : '**No problems found by the automated checks.**', '');
  if (bad.length) { lines.push('## Needs attention'); for (const r of bad) lines.push('- [' + r.status.toUpperCase() + '] ' + r.check + ' ' + r.target + ': ' + r.detail); lines.push(''); }
  if (unknown.length) { lines.push('## Could not be checked'); for (const r of unknown) lines.push('- ' + r.check + ' ' + r.target + ': ' + r.detail); lines.push(''); }
  lines.push('## Checked and fine', ok.length ? ok.map((r) => r.check + ' (' + r.target + ')').join(', ') : 'nothing', '');
  lines.push('_Automated checks run from one location at one moment. They do not guarantee uninterrupted service, and some things (such as form delivery and payments) need separate manual tests._');
  return lines.join('\n') + '\n';
}

export async function writeOutputs(outDir, cfg, results, now = new Date()) {
  await mkdir(outDir, { recursive: true });
  const stamp = now.toISOString().replace(/[:.]/g, '-');
  await writeFile(path.join(outDir, 'results-' + stamp + '.json'), JSON.stringify({ customerId: cfg.customerId, checkedAt: now.toISOString(), overall: overall(results), results }, null, 2));
  await writeFile(path.join(outDir, 'report-' + stamp + '.md'), renderReport(cfg, results, now));
  const counts = results.reduce((c, r) => ({ ...c, [r.status]: (c[r.status] || 0) + 1 }), {});
  await appendFile(path.join(outDir, 'maintenance-log.jsonl'), JSON.stringify({ at: now.toISOString(), customerId: cfg.customerId, overall: overall(results), counts }) + '\n');
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const argv = process.argv.slice(2);
  const arg = (n) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : undefined; };
  if (!arg('--config')) { console.error('Usage: node scripts/monitor.mjs --config path/to/maintenance.config.json [--out dir]'); process.exit(3); }
  const cfg = JSON.parse(await readFile(path.resolve(arg('--config')), 'utf8'));
  const problems = validateConfig(cfg);
  if (problems.length) { problems.forEach((p) => console.error('NOT RUN: ' + p)); process.exit(3); }
  const results = await runChecks(cfg);
  const out = path.resolve(arg('--out') || 'maintenance-output');
  await writeOutputs(out, cfg, results);
  results.filter((r) => r.status !== 'ok').forEach((r) => console.log(r.status.toUpperCase().padEnd(10) + r.check + ' ' + r.target + ': ' + r.detail));
  console.log('Overall: ' + overall(results).toUpperCase() + '. Output in ' + out);
  process.exit(exitCode(results));
}
