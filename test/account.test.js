import test from 'node:test';
import assert from 'node:assert/strict';
import { googleError, submitAccount, validationError } from '../src/account.js';

const credentials = { email: 'alex@example.test', password: 'fixture' };

test('only registration requires a name and a new password of at least eight characters', () => {
  assert.equal(validationError(credentials), undefined);
  assert.equal(validationError({ ...credentials, name: ' ' }).field, 'name');
  assert.equal(validationError({ ...credentials, email: 'wrong' }).field, 'email');
  assert.equal(validationError({ ...credentials, name: 'Alex' }).field, 'password');
  assert.equal(validationError({ ...credentials, name: 'Alex', password: '12345678' }), undefined);
});

test('empty verification tokens cannot result in a request', async () => {
  await assert.rejects(submitAccount(credentials, '', () => assert.fail('unexpected POST')), /Verification required/);
});

test('server errors do not navigate, even with an ok flag on an HTTP error', async () => {
  const error = await submitAccount(credentials, 'test', async () =>
    Response.json({ ok: true, message: 'Account locked.' }, { status: 403 }));
  assert.deepEqual(error, { message: 'Account locked.' });
});

test('unrecognised Google callback values are not reflected into the page', () => {
  assert.match(googleError('bad-state'), /expired/);
  assert.equal(googleError('constructor'), googleError('unknown'));
});
