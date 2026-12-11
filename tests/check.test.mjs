import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, writeFile, mkdtemp, rm, mkdir, cp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { build } from '../scripts/build.mjs';
import { checkDir, contrast } from '../scripts/check.mjs';

const base = JSON.parse(await readFile(new URL('../config/site.config.example.json', import.meta.url), 'utf8'));

async function builtSite() {
  const out = await mkdtemp(path.join(tmpdir(), 'blynt-check-'));
  await build({ config: base, outDir: out });
  return out;
}

test('a clean build passes the checks, and sample-content markers only warn', async () => {
  const out = await builtSite();
  try {
    assert.deepEqual((await checkDir(out)).errors, []);
    const p = path.join(out, 'index.html');
    await writeFile(p, (await readFile(p, 'utf8')).replace('<main id="main">', '<main id="main" data-placeholder>'));
    const { errors, warnings } = await checkDir(out);
    assert.deepEqual(errors, []);
    assert.ok(warnings.some((w) => w.includes('data-placeholder')));
  } finally { await rm(out, { recursive: true, force: true }); }
});

test('strict mode fails while sample content remains', async () => {
  const out = await builtSite();
  try {
    const p = path.join(out, 'index.html');
    await writeFile(p, (await readFile(p, 'utf8')).replace('<main id="main">', '<main id="main" data-placeholder>'));
    const { errors } = await checkDir(out, { strict: true });
    assert.ok(errors.some((e) => e.includes('data-placeholder')));
  } finally { await rm(out, { recursive: true, force: true }); }
});

test('checker catches broken links, missing alt, missing labels and secrets', async () => {
  const out = await builtSite();
  try {
    const bad = (await readFile(path.join(out, 'thanks.html'), 'utf8')).replace('</main>',
      '<a href="nope.html">x</a><img src="css/base.css"><input id="zz" name="zz"><p>api_key = "abcdefghijklmnopqrstuvwx"</p></main>');
    await writeFile(path.join(out, 'thanks.html'), bad);
    const { errors } = await checkDir(out);
    const joined = errors.join('\n');
    assert.match(joined, /broken internal link: nope.html/);
    assert.match(joined, /image without alt/);
    assert.match(joined, /form control without a label/);
    assert.match(joined, /possible secret/);
  } finally { await rm(out, { recursive: true, force: true }); }
});

test('checker flags low contrast tokens', async () => {
  const out = await builtSite();
  try {
    const p = path.join(out, 'css', 'base.css');
    await writeFile(p, (await readFile(p, 'utf8')).replace(/--color-muted:\s*#[0-9a-fA-F]{6}/, '--color-muted: #aaaaaa'));
    const { errors } = await checkDir(out);
    assert.ok(errors.some((e) => e.includes('contrast')));
  } finally { await rm(out, { recursive: true, force: true }); }
});

test('contrast maths: black on white is 21:1', () => {
  assert.ok(Math.abs(contrast('#000000', '#ffffff') - 21) < 0.01);
});

test('a form page without a fallback contact method fails the check', async () => {
  const out = await mkdtemp(path.join(tmpdir(), 'blynt-fb-'));
  try {
    await build({ config: { ...base, phone: '', email: '' }, outDir: out });
    const { errors } = await checkDir(out);
    assert.ok(errors.some((e) => e.includes('fallback contact method')), errors.join('\n'));
  } finally { await rm(out, { recursive: true, force: true }); }
});
