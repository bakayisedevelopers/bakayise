function buildProductSessionClaims(identity) {
  if (identity?.emailVerified !== true) {
    throw new Error('Only a verified Bakayise identity can receive a product session.');
  }

  const email = String(identity.email || '').trim();
  return {
    email_verified: true,
    bakayiseEmailVerified: true,
    bakayiseUid: identity.centralUid,
    bakayiseDisplayName: identity.displayName || '',
    bakayiseEmail: email,
    bakayiseEmailLowercase: email.toLowerCase(),
    bakayisePhotoURL: identity.photoURL || '',
  };
}

module.exports = { buildProductSessionClaims };
