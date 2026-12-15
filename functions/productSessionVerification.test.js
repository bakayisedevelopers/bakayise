const test = require('node:test');
const assert = require('node:assert/strict');
const { safeAuthErrorCode, verifyProductIdToken } = require('./productSessionVerification');

test('product token verification validates the token without cross-project revocation lookup', async () => {
  const identity = { uid: 'product-user', aud: 'examifying' };
  const calls = [];
  const result = await verifyProductIdToken({
    verifyIdToken: async (...args) => {
      calls.push(args);
      return identity;
    },
  }, 'signed-product-id-token');

  assert.equal(result, identity);
  assert.deepEqual(calls, [['signed-product-id-token']]);
});

test('token verification error diagnostics include only a sanitized Firebase auth code', () => {
  assert.equal(safeAuthErrorCode({ code: 'auth/invalid-id-token', message: 'contains private details' }), 'auth/invalid-id-token');
  assert.equal(safeAuthErrorCode({ code: 'anything else', message: 'contains private details' }), 'auth/unknown');
  assert.equal(safeAuthErrorCode(null), 'auth/unknown');
});
