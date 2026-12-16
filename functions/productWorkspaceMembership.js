const KONNECTOR_PRODUCT_ID = 'bakayise-konnector';

function parseWorkspaceMemberIdentifier(value) {
  if (typeof value !== 'string') return null;
  const identifier = value.trim();
  if (!identifier || identifier.length > 254 || /[\u0000-\u001f\u007f]/.test(identifier)) return null;
  if (identifier.includes('@')) {
    const email = identifier.toLowerCase();
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? { kind: 'email', value: email } : null;
  }
  return /^[A-Za-z0-9_-]{1,128}$/.test(identifier)
    ? { kind: 'uid', value: identifier }
    : null;
}

function resolveKonnectorProductUid(centralUid, accountProductUid, linkedProductUids = []) {
  if (typeof centralUid !== 'string' || !/^[A-Za-z0-9_-]{1,128}$/.test(centralUid)) return null;
  const mappings = [accountProductUid, ...linkedProductUids].filter((uid) => uid !== undefined && uid !== null);
  if (mappings.some((uid) => typeof uid !== 'string' || !/^[A-Za-z0-9_-]{1,128}$/.test(uid))) return null;
  const candidates = mappings;
  const unique = [...new Set(candidates)];
  if (unique.length > 1) return null;
  return unique[0] || centralUid;
}

module.exports = { KONNECTOR_PRODUCT_ID, parseWorkspaceMemberIdentifier, resolveKonnectorProductUid };
