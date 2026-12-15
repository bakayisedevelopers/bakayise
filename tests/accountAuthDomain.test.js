import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveAccountAuthDomain } from '../src/lib/accountAuthDomain.js';

test('Central Google redirect uses the Firebase OAuth callback registered for its project', () => {
  assert.equal(resolveAccountAuthDomain('bakayise-company', 'bakayise-company.firebaseapp.com'), 'bakayise-company.firebaseapp.com');
});

test('a non-Central Firebase app keeps its configured auth domain', () => {
  assert.equal(resolveAccountAuthDomain('examifying', 'examifying.firebaseapp.com'), 'examifying.firebaseapp.com');
});
