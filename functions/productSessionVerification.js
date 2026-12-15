/**
 * Verify the signature, audience, issuer and expiration of a product ID token.
 * Central runs in a different Firebase project, so revocation checks would
 * require it to read every product's Auth user records. Fresh tokens and the
 * broker's email/link checks provide the required proof without that privilege.
 */
async function verifyProductIdToken(productAuth, idToken) {
  return productAuth.verifyIdToken(idToken);
}

function safeAuthErrorCode(error) {
  const code = typeof error?.code === 'string' ? error.code : '';
  return /^auth\/[a-z0-9-]{1,80}$/.test(code) ? code : 'auth/unknown';
}

module.exports = { safeAuthErrorCode, verifyProductIdToken };
