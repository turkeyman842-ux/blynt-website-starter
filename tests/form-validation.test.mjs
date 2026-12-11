import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateField, validateForm } from '../src/js/form-validation.js';

test('required fields reject empty and whitespace-only values', () => {
  assert.match(validateField('', { required: true, label: 'Name' }), /Name is required/);
  assert.match(validateField('   ', { required: true, label: 'Name' }), /required/);
  assert.equal(validateField('', { required: false, label: 'Phone' }), '');
});

test('email validation', () => {
  const r = { required: true, type: 'email', label: 'Email' };
  assert.equal(validateField('a@b.co', r), '');
  for (const bad of ['plain', 'a@b', '@b.co', 'a b@c.co', 'a@@b.co']) assert.match(validateField(bad, r), /valid email/, bad);
  assert.match(validateField('a'.repeat(250) + '@b.co', r), /valid email/);
});

test('phone validation accepts common formats and rejects bad ones', () => {
  const r = { type: 'tel', label: 'Phone' };
  for (const ok of ['+1 555 010 0199', '(555) 010-0199', '555.010.0199']) assert.equal(validateField(ok, r), '', ok);
  for (const bad of ['12345', 'abc-defg-hij', '1234567890123456']) assert.match(validateField(bad, r), /valid phone/, bad);
});

test('length rules', () => {
  assert.match(validateField('abc', { minLength: 10, label: 'Message' }), /at least 10/);
  assert.match(validateField('x'.repeat(11), { maxLength: 10, label: 'Message' }), /at most 10/);
  assert.equal(validateField('x'.repeat(10), { minLength: 10, maxLength: 10 }), '');
});

test('non-string input is treated as empty, not a crash', () => {
  assert.match(validateField(undefined, { required: true, label: 'Name' }), /required/);
  assert.equal(validateField(null, {}), '');
});

test('validateForm collects every error', () => {
  const schema = { name: { required: true, label: 'Name' }, email: { required: true, type: 'email', label: 'Email' } };
  const result = validateForm({ name: '', email: 'bad' }, schema);
  assert.equal(result.valid, false);
  assert.deepEqual(Object.keys(result.errors), ['name', 'email']);
  assert.equal(validateForm({ name: 'Al', email: 'al@x.co' }, schema).valid, true);
});
