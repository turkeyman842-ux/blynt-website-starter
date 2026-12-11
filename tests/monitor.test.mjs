import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import https from 'node:https';
import { execFileSync } from 'node:child_process';
import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { validateConfig, runChecks, overall, exitCode, renderReport, writeOutputs, rdapLookup, tlsCheck } from '../scripts/monitor.mjs';

const HEADERS = { 'content-security-policy': "default-src 'self'", 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer', 'x-frame-options': 'DENY' };
const FORM = '<form name="contact" data-netlify="true" netlify-honeypot="bot-field" action="/thanks.html"><input type="hidden" name="form-name" value="contact"></form>';
const GOOD = { '/': '<a href="/contact.html">c</a><link href="/css/a.css">', '/contact.html': FORM, '/thanks.html': 'thanks', '/css/a.css': 'a{}', '/sitemap.xml': '<urlset/>', '/robots.txt': 'x' };

function server(routes, { headers = HEADERS, delay = {} } = {}) {
  return new Promise((resolve) => {
    const s = http.createServer((req, res) => {
      const send = () => {
        const body = routes[req.url];
        if (typeof body === 'object' && body && body.redirect) { res.writeHead(301, { location: body.redirect }); return res.end(); }
        if (body === undefined) { res.writeHead(404, { ...headers, 'content-type': 'text/html' }); return res.end('nope'); }
        const status = (body && body.status) || 200;
        res.writeHead(status, { ...headers, 'content-type': 'text/html' }); res.end(typeof body === 'string' ? body : body.body || '');
      };
      delay[req.url] ? setTimeout(send, delay[req.url]) : send();
    });
    s.listen(0, '127.0.0.1', () => resolve({ s, url: 'http://127.0.0.1:' + s.address().port, close: () => s.close() }));
  });
}
const cfgFor = (url, extra = {}) => ({ customerId: 'C000', siteUrl: url, allowInsecureHttpForTests: true, pages: ['/', '/contact.html'], forms: [{ page: '/contact.html', name: 'contact' }], agreement: { status: 'active', reviewDate: '2999-01-01' }, thresholds: { timeoutMs: 2000 }, ...extra });
const noTls = async () => ({ error: 'not used in this test' });
const okRdap = async () => new Date(Date.now() + 400 * 86400000);
const find = (results, check, target) => results.find((r) => r.check === check && (target === undefined || r.target === target));

test('config: only active agreements with a current review date are monitored', () => {
  const good = { customerId: 'C1', siteUrl: 'https://a.example', pages: ['/'], agreement: { status: 'active', reviewDate: '2999-01-01' } };
  assert.deepEqual(validateConfig(good), []);
  assert.match(validateConfig({ ...good, agreement: { status: 'inactive', reviewDate: '2999-01-01' } }).join(), /not "active"/);
  assert.match(validateConfig({ ...good, agreement: { status: 'active', reviewDate: '2000-01-01' } }).join(), /has passed/);
  assert.match(validateConfig({ ...good, agreement: undefined }).join(), /not "active"/);
  assert.match(validateConfig({ ...good, siteUrl: 'http://a.example' }).join(), /https/);
  assert.match(validateConfig({ ...good, pages: [] }).join(), /pages/);
  assert.match(validateConfig({}).join(), /customerId/);
});

test('a healthy site passes every check', async () => {
  const srv = await server(GOOD);
  try {
    const r = await runChecks(cfgFor(srv.url, { httpUrl: srv.url }), { tlsCheck: noTls, rdap: okRdap });
    assert.equal(find(r, 'uptime', '/').status, 'ok');
    assert.equal(find(r, 'security headers').status, 'ok');
    assert.equal(find(r, 'links').status, 'ok');
    assert.equal(find(r, 'form').status, 'ok');
    assert.equal(find(r, 'domain expiry').status, 'unknown', 'no domain set means unknown, never ok');
  } finally { srv.close(); }
});

test('an unreachable site and a server error are critical', async () => {
  const srv = await server({ ...GOOD, '/contact.html': { status: 500, body: 'boom' } });
  const dead = await server(GOOD); const deadUrl = dead.url; dead.close();
  try {
    const r = await runChecks(cfgFor(srv.url), { tlsCheck: noTls, rdap: okRdap });
    assert.equal(find(r, 'uptime', '/contact.html').status, 'critical');
    assert.equal(find(r, 'form').status, 'critical', 'form is unavailable when its page errors');
    assert.equal(exitCode(r), 2);
    const r2 = await runChecks(cfgFor(deadUrl), { tlsCheck: noTls, rdap: okRdap });
    assert.equal(find(r2, 'uptime', '/').status, 'critical');
    assert.match(find(r2, 'uptime', '/').detail, /unreachable/);
  } finally { srv.close(); }
});

test('a slow page is a warning, not an outage', async () => {
  const srv = await server(GOOD, { delay: { '/': 150 } });
  try {
    const r = await runChecks(cfgFor(srv.url, { thresholds: { slowMs: 50, timeoutMs: 2000 } }), { tlsCheck: noTls, rdap: okRdap });
    assert.equal(find(r, 'speed', '/').status, 'warn');
  } finally { srv.close(); }
});

test('a page that never answers times out as critical', async () => {
  const srv = await server(GOOD, { delay: { '/': 600 } });
  try {
    const r = await runChecks(cfgFor(srv.url, { thresholds: { timeoutMs: 100 } }), { tlsCheck: noTls, rdap: okRdap });
    assert.equal(find(r, 'uptime', '/').status, 'critical');
    assert.match(find(r, 'uptime', '/').detail, /timed out/);
  } finally { srv.close(); }
});

test('broken links and missing security headers are reported', async () => {
  const srv = await server({ ...GOOD, '/': '<a href="/gone.html">x</a><img src="/missing.png" alt="">' }, { headers: { 'x-content-type-options': 'nosniff' } });
  try {
    const r = await runChecks(cfgFor(srv.url), { tlsCheck: noTls, rdap: okRdap });
    assert.equal(find(r, 'links', '/gone.html').status, 'warn');
    assert.equal(find(r, 'links', '/missing.png').status, 'warn');
    const h = find(r, 'security headers');
    assert.equal(h.status, 'warn'); assert.match(h.detail, /content-security-policy/);
  } finally { srv.close(); }
});

test('form problems are reported and the form is never submitted', async () => {
  let posts = 0;
  const srv = await server({ ...GOOD, '/contact.html': '<form name="contact" action="/nowhere.html"></form>' });
  srv.s.on('request', (req) => { if (req.method !== 'GET') posts++; });
  try {
    const r = await runChecks(cfgFor(srv.url), { tlsCheck: noTls, rdap: okRdap });
    const f = find(r, 'form');
    assert.equal(f.status, 'warn');
    assert.match(f.detail, /not registered/); assert.match(f.detail, /honeypot/); assert.match(f.detail, /form-name/); assert.match(f.detail, /confirmation page not reachable/);
    assert.equal(posts, 0);
    const r2 = await runChecks(cfgFor(srv.url, { forms: [{ page: '/contact.html', name: 'other' }] }), { tlsCheck: noTls, rdap: okRdap });
    assert.equal(find(r2, 'form').status, 'critical');
  } finally { srv.close(); }
});

test('http to https redirect is checked', async () => {
  const redirecting = await server({ '/': { redirect: 'https://example.com/' } });
  const plain = await server(GOOD);
  try {
    assert.equal(find(await runChecks(cfgFor(plain.url, { httpUrl: redirecting.url + '/' }), { tlsCheck: noTls, rdap: okRdap }), 'https redirect').status, 'ok');
    assert.equal(find(await runChecks(cfgFor(plain.url, { httpUrl: plain.url + '/' }), { tlsCheck: noTls, rdap: okRdap }), 'https redirect').status, 'warn');
  } finally { redirecting.close(); plain.close(); }
});

test('domain expiry thresholds and lookup failure', async () => {
  const srv = await server(GOOD);
  const cfg = cfgFor(srv.url, { domain: 'example.com' });
  try {
    const at = (days) => async () => new Date(Date.now() + days * 86400000 + 3600000);
    assert.equal(find(await runChecks(cfg, { tlsCheck: noTls, rdap: at(10) }), 'domain expiry').status, 'critical');
    assert.equal(find(await runChecks(cfg, { tlsCheck: noTls, rdap: at(30) }), 'domain expiry').status, 'warn');
    assert.equal(find(await runChecks(cfg, { tlsCheck: noTls, rdap: at(200) }), 'domain expiry').status, 'ok');
    const failed = find(await runChecks(cfg, { tlsCheck: noTls, rdap: async () => { throw new Error('RDAP answered 404'); } }), 'domain expiry');
    assert.equal(failed.status, 'unknown'); assert.match(failed.detail, /registrar/);
  } finally { srv.close(); }
});

test('rdapLookup reads the expiration event', async () => {
  const fake = async () => ({ ok: true, json: async () => ({ events: [{ eventAction: 'registration', eventDate: '2020-01-01T00:00:00Z' }, { eventAction: 'expiration', eventDate: '2031-05-06T00:00:00Z' }] }) });
  assert.equal((await rdapLookup('x.com', fake)).toISOString().slice(0, 10), '2031-05-06');
  await assert.rejects(() => rdapLookup('x.com', async () => ({ ok: true, json: async () => ({ events: [] }) })), /no expiration/);
  await assert.rejects(() => rdapLookup('x.com', async () => ({ ok: false, status: 503 })), /503/);
});

let haveOpenssl = true;
try { execFileSync('openssl', ['version'], { stdio: 'ignore' }); } catch { haveOpenssl = false; }

test('certificate expiry and trust are checked against a real TLS server', { skip: !haveOpenssl && 'openssl not available' }, async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'blynt-tls-'));
  const make = (name, days) => {
    execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', path.join(dir, name + '.key'), '-out', path.join(dir, name + '.crt'), '-days', String(days), '-subj', '/CN=localhost', '-addext', 'subjectAltName=DNS:localhost,IP:127.0.0.1'], { stdio: 'ignore' });
    return { key: path.join(dir, name + '.key'), cert: path.join(dir, name + '.crt') };
  };
  const listen = async (name, days) => {
    const f = make(name, days);
    const s = https.createServer({ key: await readFile(f.key), cert: await readFile(f.cert) }, (req, res) => res.end('ok'));
    await new Promise((r) => s.listen(0, '127.0.0.1', r));
    return { s, port: s.address().port, ca: await readFile(f.cert) };
  };
  const servers = [];
  try {
    const long = await listen('long', 365), mid = await listen('mid', 15), short = await listen('short', 3);
    servers.push(long.s, mid.s, short.s);
    const web = await server(GOOD);
    for (const [srv, want] of [[long, 'ok'], [mid, 'warn'], [short, 'critical']]) {
      const cfg = { ...cfgFor('https://localhost:' + srv.port, { allowInsecureHttpForTests: false, httpUrl: web.url + '/', pages: ['/'], forms: [] }) };
      const r = await runChecks(cfg, { ca: srv.ca, rdap: okRdap, fetch: async (u, o) => (String(u).startsWith('https://localhost') ? new Response('ok', { status: 200, headers: { 'content-type': 'text/html', ...HEADERS } }) : fetch(u, o)) });
      assert.equal(find(r, 'certificate').status, want, want + ': ' + find(r, 'certificate').detail);
    }
    web.close();
    const untrusted = await tlsCheck('localhost', long.port, {});
    assert.equal(untrusted.authorized, false);
    assert.equal((await tlsCheck('127.0.0.1', 1, { timeoutMs: 500 })).error !== undefined, true, 'a closed port is an error, not a pass');
  } finally { servers.forEach((s) => s.close()); await rm(dir, { recursive: true, force: true }); }
});

test('report is concise, honest about limits, and the log is appended', async () => {
  const results = [
    { check: 'uptime', target: '/', status: 'ok', detail: 'fine' },
    { check: 'links', target: '/gone.html', status: 'warn', detail: 'broken link or asset (status 404)' },
    { check: 'domain expiry', target: 'example.com', status: 'unknown', detail: 'could not check (RDAP answered 404). Check the registrar dashboard' },
  ];
  const cfg = { customerId: 'C000', siteUrl: 'https://example.com' };
  const report = renderReport(cfg, results, new Date('2026-12-06T10:00:00Z'));
  assert.match(report, /1 item\(s\) need attention/); assert.match(report, /\[WARN\] links/); assert.match(report, /Could not be checked/);
  assert.match(report, /do not guarantee uninterrupted service/);
  assert.ok(!/password|secret|token/i.test(report));
  assert.equal(overall(results), 'warn'); assert.equal(exitCode(results), 1); assert.equal(exitCode([results[0]]), 0);
  const dir = await mkdtemp(path.join(tmpdir(), 'blynt-out-'));
  try {
    await writeOutputs(dir, cfg, results, new Date('2026-12-06T10:00:00Z'));
    await writeOutputs(dir, cfg, results, new Date('2026-12-07T10:00:00Z'));
    const files = await readdir(dir);
    assert.equal(files.filter((f) => f.startsWith('results-')).length, 2);
    assert.equal((await readFile(path.join(dir, 'maintenance-log.jsonl'), 'utf8')).trim().split('\n').length, 2);
  } finally { await rm(dir, { recursive: true, force: true }); }
});
