const test = require('node:test');
const assert = require('node:assert/strict');
const {
  hasVerifiedProductEmail,
  productEmailMatchesCentral,
  productIdentityEmail,
} = require('./productIdentityEligibility');

test('a verified Google product identity can link to the same Central email account', () => {
  const productIdentity = {
    email: 'Person@Example.com',
    email_verified: false,
    firebase: { sign_in_provider: 'google.com' },
  };

  assert.equal(hasVerifiedProductEmail(productIdentity), true);
  assert.equal(productEmailMatchesCentral(productIdentity, 'person@example.com'), true);
});

test('an email product identity can link to the same Central email account', () => {
  const productIdentity = {
    email: 'person@example.com',
    email_verified: true,
    firebase: { sign_in_provider: 'password' },
  };

  assert.equal(hasVerifiedProductEmail(productIdentity), true);
  assert.equal(productEmailMatchesCentral(productIdentity, 'PERSON@example.com'), true);
});

test('provider names do not have to match between projects, but email identity must match', () => {
  const centralMethod = 'password';
  const productIdentity = {
    email: 'person@example.com',
    email_verified: false,
    firebase: { sign_in_provider: 'google.com' },
  };

  assert.equal(centralMethod === productIdentity.firebase.sign_in_provider, false);
  assert.equal(hasVerifiedProductEmail(productIdentity), true);
  assert.equal(productEmailMatchesCentral(productIdentity, 'person@example.com'), true);
  assert.equal(productEmailMatchesCentral(productIdentity, 'someone-else@example.com'), false);
});

test('custom product sessions are not considered a verified Google/email identity by default', () => {
  const productIdentity = {
    email: 'person@example.com',
    email_verified: false,
    firebase: { sign_in_provider: 'custom' },
  };

  assert.equal(hasVerifiedProductEmail(productIdentity), false);
  assert.equal(hasVerifiedProductEmail(productIdentity, { allowBrokerCustomSession: true }), true);
  assert.equal(productIdentityEmail(productIdentity), 'person@example.com');
});
