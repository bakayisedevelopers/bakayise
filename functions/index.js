const crypto = require('node:crypto');
const { applicationDefault, getApps, initializeApp } = require('firebase-admin/app');
const { getAuth } = require('firebase-admin/auth');
const { FieldValue, Timestamp, getFirestore } = require('firebase-admin/firestore');
const { HttpsError, onCall } = require('firebase-functions/v2/https');
const { setGlobalOptions } = require('firebase-functions/v2');
const { onSchedule } = require('firebase-functions/v2/scheduler');

setGlobalOptions({ region: 'us-central1', maxInstances: 10 });

const centralApp = getApps().find((app) => app.name === '[DEFAULT]') || initializeApp();
const db = getFirestore(centralApp);
const PRODUCT_INFO = Object.freeze({
  'bakayise-konnector': { origin: 'https://konnector.bakayise.com', callbackPath: '/auth/bakayise/callback' },
  'bakayise-assistant': { origin: 'https://assistant.bakayise.com', callbackPath: '/auth/bakayise/callback' },
  'bakayise-examifying': { origin: 'https://examifying.bakayise.com', callbackPath: '/auth/bakayise/callback' },
  'bakayise-uncedo': { origin: 'https://uncedo.bakayise.com', callbackPath: '/auth/bakayise/callback' },
});
const allowedOrigins = [
  'https://bakayise.com',
  'https://www.bakayise.com',
  ...Object.values(PRODUCT_INFO).map((product) => product.origin),
];
const CODE_LIFETIME_MS = 5 * 60 * 1000;
const RECENT_AUTH_SECONDS = 15 * 60;

function assertSignedIn(request, { requireVerifiedEmail = false, requireRecentAuth = false } = {}) {
  if (!request.auth) throw new HttpsError('unauthenticated', 'Sign in to your Bakayise account first.');
  if (requireVerifiedEmail && request.auth.token.email_verified !== true) {
    throw new HttpsError('failed-precondition', 'Verify your Bakayise email before continuing.');
  }
  if (requireRecentAuth) {
    const authTime = Number(request.auth.token.auth_time || 0);
    const nowSeconds = Math.floor(Date.now() / 1000);
    if (!authTime || nowSeconds - authTime > RECENT_AUTH_SECONDS || authTime > nowSeconds + 60) {
      throw new HttpsError('failed-precondition', 'Sign in again to confirm your identity, then retry.');
    }
  }
  return request.auth.uid;
}

function productIdFrom(data) {
  const productId = typeof data?.productId === 'string' ? data.productId : '';
  if (!Object.prototype.hasOwnProperty.call(PRODUCT_INFO, productId)) {
    throw new HttpsError('not-found', 'That Bakayise product is not available.');
  }
  return productId;
}

function hashCode(code) {
  return crypto.createHash('sha256').update(code).digest('hex');
}

function createOpaqueCode() {
  return crypto.randomBytes(32).toString('base64url');
}

async function getIntegration(productId) {
  const snapshot = await db.collection('productIntegrations').doc(productId).get();
  if (!snapshot.exists) throw new HttpsError('failed-precondition', 'This product sign-in connection is not configured yet.');
  const config = snapshot.data();
  const projectId = typeof config.firebaseProjectId === 'string' ? config.firebaseProjectId.trim() : '';
  const signer = typeof config.customTokenSignerServiceAccount === 'string' ? config.customTokenSignerServiceAccount.trim() : '';
  if (config.enabled !== true || !/^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(projectId)) {
    throw new HttpsError('failed-precondition', 'This product sign-in connection is not configured yet.');
  }
  if (!signer || !signer.endsWith(`@${projectId}.iam.gserviceaccount.com`)) {
    throw new HttpsError('failed-precondition', 'This product sign-in connection is not configured yet.');
  }
  return { ...config, projectId, signer };
}

function getProductApp(productId, integration) {
  const configHash = crypto.createHash('sha256').update(`${integration.projectId}:${integration.signer}`).digest('hex').slice(0, 12);
  const appName = `product-auth-${productId}-${configHash}`;
  const existing = getApps().find((app) => app.name === appName);
  if (existing) return existing;
  return initializeApp({
    credential: applicationDefault(),
    projectId: integration.projectId,
    serviceAccountId: integration.signer,
  }, appName);
}

function accountRef(uid) {
  return db.collection('accounts').doc(uid);
}

async function ensureAccount(uid, token = {}) {
  const ref = accountRef(uid);
  await db.runTransaction(async (transaction) => {
    const snapshot = await transaction.get(ref);
    const profile = {
      displayName: typeof token.name === 'string' ? token.name : '',
      email: typeof token.email === 'string' ? token.email : '',
      emailVerified: token.email_verified === true,
      photoURL: typeof token.picture === 'string' ? token.picture : '',
      updatedAt: FieldValue.serverTimestamp(),
    };
    if (snapshot.exists) transaction.update(ref, profile);
    else transaction.create(ref, {
      ...profile,
      enabledProducts: [],
      productUids: {},
      createdAt: FieldValue.serverTimestamp(),
    });
  });
  return ref;
}

exports.getAccountSummary = onCall({ cors: allowedOrigins }, async (request) => {
  const uid = assertSignedIn(request);
  const ref = await ensureAccount(uid, request.auth.token);
  const snapshot = await ref.get();
  const account = snapshot.data() || {};
  return {
    enabledProducts: Array.isArray(account.enabledProducts)
      ? account.enabledProducts.filter((id) => Object.prototype.hasOwnProperty.call(PRODUCT_INFO, id))
      : [],
    productUids: account.productUids && typeof account.productUids === 'object' ? account.productUids : {},
  };
});

exports.enableProduct = onCall({ cors: allowedOrigins }, async (request) => {
  const uid = assertSignedIn(request, { requireVerifiedEmail: true });
  const productId = productIdFrom(request.data);
  const ref = await ensureAccount(uid, request.auth.token);
  await ref.set({ enabledProducts: FieldValue.arrayUnion(productId), updatedAt: FieldValue.serverTimestamp() }, { merge: true });
  const snapshot = await ref.get();
  const account = snapshot.data() || {};
  return {
    enabledProducts: Array.isArray(account.enabledProducts) ? account.enabledProducts : [],
    productUids: account.productUids && typeof account.productUids === 'object' ? account.productUids : {},
  };
});

exports.beginProductSignIn = onCall({ cors: allowedOrigins }, async (request) => {
  const centralUid = assertSignedIn(request, { requireVerifiedEmail: true });
  const productId = productIdFrom(request.data);
  const state = typeof request.data?.state === 'string' ? request.data.state : '';
  if (!/^[A-Za-z0-9_-]{16,200}$/.test(state)) throw new HttpsError('invalid-argument', 'The sign-in state is invalid. Return to the product and try again.');

  const integration = await getIntegration(productId);
  const account = await accountRef(centralUid).get();
  const accountData = account.data() || {};
  if (!Array.isArray(accountData.enabledProducts) || !accountData.enabledProducts.includes(productId)) {
    throw new HttpsError('permission-denied', 'Enable this product on your Bakayise account first.');
  }

  const code = createOpaqueCode();
  const expiresAt = Timestamp.fromMillis(Date.now() + CODE_LIFETIME_MS);
  await db.collection('productSignInCodes').doc(hashCode(code)).create({
    centralUid,
    productId,
    productUid: typeof accountData.productUids?.[productId] === 'string' ? accountData.productUids[productId] : centralUid,
    state,
    expiresAt,
    consumed: false,
    createdAt: FieldValue.serverTimestamp(),
  });

  const product = PRODUCT_INFO[productId];
  const callback = new URL(product.callbackPath, product.origin);
  callback.searchParams.set('code', code);
  callback.searchParams.set('state', state);
  return { redirectUrl: callback.toString() };
});

exports.exchangeProductSignIn = onCall({ cors: allowedOrigins }, async (request) => {
  const productId = productIdFrom(request.data);
  const code = typeof request.data?.code === 'string' ? request.data.code : '';
  if (!/^[A-Za-z0-9_-]{40,64}$/.test(code)) throw new HttpsError('invalid-argument', 'The sign-in code is invalid or expired. Start again from the product.');
  const integration = await getIntegration(productId);
  const codeRef = db.collection('productSignInCodes').doc(hashCode(code));
  let identity;

  try {
    await db.runTransaction(async (transaction) => {
      const codeSnapshot = await transaction.get(codeRef);
      if (!codeSnapshot.exists) throw new HttpsError('permission-denied', 'The sign-in code is invalid or has already been used.');
      const data = codeSnapshot.data();
      if (data.productId !== productId || data.consumed === true || data.expiresAt.toMillis() <= Date.now()) {
        throw new HttpsError('permission-denied', 'The sign-in code is invalid or has already been used.');
      }
      const accountSnapshot = await transaction.get(accountRef(data.centralUid));
      const account = accountSnapshot.data() || {};
      if (!Array.isArray(account.enabledProducts) || !account.enabledProducts.includes(productId)) {
        throw new HttpsError('permission-denied', 'This product is no longer enabled on the Bakayise account.');
      }
      transaction.delete(codeRef);
      identity = {
        centralUid: data.centralUid,
        productUid: data.productUid,
        displayName: typeof account.displayName === 'string' ? account.displayName : '',
        email: typeof account.email === 'string' ? account.email : '',
      };
    });
  } catch (error) {
    if (error instanceof HttpsError) throw error;
    throw new HttpsError('internal', 'Could not complete product sign-in. Start again from the product.');
  }

  try {
    const productAuth = getAuth(getProductApp(productId, integration));
    const customToken = await productAuth.createCustomToken(identity.productUid, {
      bakayiseUid: identity.centralUid,
      bakayiseDisplayName: identity.displayName,
      bakayiseEmail: identity.email,
    });
    return { customToken };
  } catch (error) {
    console.error(`Could not mint custom sign-in token for ${productId}.`, error);
    throw new HttpsError('failed-precondition', 'This product’s Firebase token signing access is not configured yet. Start the sign-in again later.');
  }
});

exports.startProductLink = onCall({ cors: allowedOrigins }, async (request) => {
  const productId = productIdFrom(request.data);
  const legacyIdToken = typeof request.data?.legacyIdToken === 'string' ? request.data.legacyIdToken : '';
  if (!legacyIdToken || legacyIdToken.length > 10000) throw new HttpsError('invalid-argument', 'Sign in to your existing product account first.');
  const integration = await getIntegration(productId);
  let legacyIdentity;
  try {
    legacyIdentity = await getAuth(getProductApp(productId, integration)).verifyIdToken(legacyIdToken);
  } catch (_) {
    throw new HttpsError('permission-denied', 'The product account could not be verified. Sign in again and retry.');
  }
  const authTime = Number(legacyIdentity.auth_time || 0);
  if (!authTime || Math.floor(Date.now() / 1000) - authTime > RECENT_AUTH_SECONDS) {
    throw new HttpsError('failed-precondition', 'Sign in to your existing product account again, then retry linking.');
  }

  const code = createOpaqueCode();
  await db.collection('pendingProductLinks').doc(hashCode(code)).create({
    productId,
    legacyUid: legacyIdentity.uid,
    expiresAt: Timestamp.fromMillis(Date.now() + CODE_LIFETIME_MS),
    consumed: false,
    createdAt: FieldValue.serverTimestamp(),
  });
  return { linkCode: code };
});

exports.completeProductLink = onCall({ cors: allowedOrigins }, async (request) => {
  const centralUid = assertSignedIn(request, { requireVerifiedEmail: true, requireRecentAuth: true });
  const code = typeof request.data?.linkCode === 'string' ? request.data.linkCode : '';
  if (!/^[A-Za-z0-9_-]{40,64}$/.test(code)) throw new HttpsError('invalid-argument', 'The account-link request is invalid or expired. Start again from the product.');

  const challengeRef = db.collection('pendingProductLinks').doc(hashCode(code));
  let linkedProductId = '';
  try {
    await db.runTransaction(async (transaction) => {
      const challengeSnapshot = await transaction.get(challengeRef);
      if (!challengeSnapshot.exists) throw new HttpsError('permission-denied', 'The account-link request is invalid or has already been used.');
      const challenge = challengeSnapshot.data();
      linkedProductId = challenge.productId;
      if (challenge.consumed === true || challenge.expiresAt.toMillis() <= Date.now()) {
        throw new HttpsError('permission-denied', 'The account-link request is invalid or has already been used.');
      }

      const accountRefForUser = accountRef(centralUid);
      const accountLinkRef = db.collection('productAccountLinks').doc(`${challenge.productId}_${challenge.legacyUid}`);
      const [accountSnapshot, linkSnapshot] = await Promise.all([
        transaction.get(accountRefForUser),
        transaction.get(accountLinkRef),
      ]);
      if (linkSnapshot.exists && linkSnapshot.data().centralUid !== centralUid) {
        throw new HttpsError('already-exists', 'This product account is already linked to another Bakayise identity. Contact support; no data was changed.');
      }
      const account = accountSnapshot.data() || {};
      const currentUid = account.productUids?.[challenge.productId];
      if (currentUid && currentUid !== challenge.legacyUid) {
        throw new HttpsError('already-exists', 'A different account for this product is already linked. Contact support; no data was changed.');
      }
      transaction.set(accountRefForUser, {
        displayName: request.auth.token.name || '',
        email: request.auth.token.email || '',
        emailVerified: request.auth.token.email_verified === true,
        productUids: { ...(account.productUids || {}), [challenge.productId]: challenge.legacyUid },
        enabledProducts: FieldValue.arrayUnion(challenge.productId),
        updatedAt: FieldValue.serverTimestamp(),
        createdAt: account.createdAt || FieldValue.serverTimestamp(),
      }, { merge: true });
      transaction.set(accountLinkRef, {
        centralUid,
        productId: challenge.productId,
        productUid: challenge.legacyUid,
        createdAt: FieldValue.serverTimestamp(),
      }, { merge: true });
      transaction.delete(challengeRef);
    });
  } catch (error) {
    if (error instanceof HttpsError) throw error;
    console.error('Could not complete a product account link.', error);
    throw new HttpsError('internal', 'Could not link that account. No product data was moved. Contact support if this continues.');
  }

  return { productId: linkedProductId };
});

exports.cleanExpiredAccountCodes = onSchedule({ schedule: 'every 24 hours', timeZone: 'Etc/UTC' }, async () => {
  const cutoff = Timestamp.now();
  for (const collectionName of ['productSignInCodes', 'pendingProductLinks']) {
    let deleted = 0;
    while (true) {
      const expired = await db.collection(collectionName).where('expiresAt', '<=', cutoff).limit(400).get();
      if (expired.empty) break;
      const batch = db.batch();
      for (const document of expired.docs) batch.delete(document.ref);
      await batch.commit();
      deleted += expired.size;
      if (expired.size < 400) break;
    }
    if (deleted) console.info(`Removed ${deleted} expired account codes from ${collectionName}.`);
  }
});
