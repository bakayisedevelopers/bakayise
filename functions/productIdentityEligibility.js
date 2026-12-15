function productIdentityEmail(identity) {
  return String(identity?.email || identity?.bakayiseEmail || '').trim().toLowerCase();
}

function hasVerifiedProductEmail(identity, { allowBrokerCustomSession = false } = {}) {
  if (identity?.email_verified === true) return true;
  const provider = identity?.firebase?.sign_in_provider;
  return provider === 'google.com' || (allowBrokerCustomSession && provider === 'custom');
}

function productEmailMatchesCentral(identity, centralEmail) {
  const productEmail = productIdentityEmail(identity);
  const normalizedCentralEmail = String(centralEmail || '').trim().toLowerCase();
  return Boolean(productEmail && normalizedCentralEmail && productEmail === normalizedCentralEmail);
}

module.exports = { hasVerifiedProductEmail, productEmailMatchesCentral, productIdentityEmail };
