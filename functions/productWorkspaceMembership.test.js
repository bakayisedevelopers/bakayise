const test = require('node:test');
const assert = require('node:assert/strict');
const {
  KONNECTOR_PRODUCT_ID,
  parseWorkspaceMemberIdentifier,
  resolveKonnectorProductUid,
} = require('./productWorkspaceMembership');

test('Central workspace member identifiers are normalized and constrained', () => {
  assert.deepEqual(parseWorkspaceMemberIdentifier(' Person@Example.com '), {
    kind: 'email',
    value: 'person@example.com',
  });
  assert.deepEqual(parseWorkspaceMemberIdentifier('central_uid-123'), {
    kind: 'uid',
    value: 'central_uid-123',
  });
  assert.equal(parseWorkspaceMemberIdentifier('invalid email'), null);
  assert.equal(parseWorkspaceMemberIdentifier('uid/with/path'), null);
  assert.equal(parseWorkspaceMemberIdentifier(''), null);
});

test('A linked Konnector UID is preferred; an unmapped Central user uses the broker default UID', () => {
  assert.equal(resolveKonnectorProductUid('central123', 'legacy-product-uid', []), 'legacy-product-uid');
  assert.equal(resolveKonnectorProductUid('central123', undefined, ['legacy-product-uid']), 'legacy-product-uid');
  assert.equal(resolveKonnectorProductUid('central123', undefined, []), 'central123');
  assert.equal(KONNECTOR_PRODUCT_ID, 'bakayise-konnector');
});

test('Conflicting Konnector mappings are rejected instead of choosing an identity', () => {
  assert.equal(resolveKonnectorProductUid('central123', 'legacy-a', ['legacy-b']), null);
  assert.equal(resolveKonnectorProductUid('central123', undefined, ['legacy-a', 'legacy-b']), null);
  assert.equal(resolveKonnectorProductUid('central123', 'uid/with/path', []), null);
  assert.equal(resolveKonnectorProductUid('../invalid', undefined, []), null);
});
