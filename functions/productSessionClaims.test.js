const test = require('node:test');
const assert = require('node:assert/strict');
const { buildProductSessionClaims } = require('./productSessionClaims');

test('verified Central identities receive verified product-session claims without product credentials', () => {
  const claims = buildProductSessionClaims({
    centralUid: 'central-user',
    email: 'test@bakayise.com',
    emailVerified: true,
    displayName: 'Test User',
    photoURL: '',
  });

  assert.equal(claims.email_verified, true);
  assert.equal(claims.bakayiseEmailVerified, true);
  assert.equal(claims.bakayiseUid, 'central-user');
  assert.equal(Object.hasOwn(claims, 'email'), false);
  assert.equal(Object.hasOwn(claims, 'password'), false);
});

test('an unverified Central identity cannot receive product-session claims', () => {
  assert.throws(() => buildProductSessionClaims({ centralUid: 'unverified', emailVerified: false }));
});
