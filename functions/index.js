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
  'bakayise-konnector': {
    projectId: 'bakayise-konnector',
    origin: 'https://konnector.bakayise.com',
    callbackPath: '/auth/bakayise/callback',
    callbackOrigins: [
      'https://konnector.bakayise.com',
      'https://admin.konnector.bakayise.com',
      'https://bakayise-konnector.web.app',
      'https://bakayise-konnector.firebaseapp.com',
      'https://bakayise-konnector-admin.web.app',
      'https://bakayise-konnector-admin.firebaseapp.com',
    ],
  },
  'bakayise-assistant': { origin: 'https://assistant.bakayise.com', callbackPath: '/auth/bakayise/callback' },
  'bakayise-examifying': {
    projectId: 'examifying',
    origin: 'https://examifying.bakayise.com',
    callbackPath: '/auth/bakayise/callback',
    callbackOrigins: [
      'https://examifying.bakayise.com',
      'https://tutors.examifying.bakayise.com',
      'https://teachers.examifying.bakayise.com',
      'https://parents.examifying.bakayise.com',
      'https://admin.examifying.bakayise.com',
      'https://examifying.web.app',
      'https://examifying.firebaseapp.com',
      'https://examifying-tutors.web.app',
      'https://examifying-tutors.firebaseapp.com',
      'https://examifying-parents.web.app',
      'https://examifying-parents.firebaseapp.com',
      'https://examifying-admin.web.app',
      'https://examifying-admin.firebaseapp.com',
      'https://examifying-teachers.web.app',
      'https://examifying-teachers.firebaseapp.com',
    ],
  },
  'bakayise-uncedo': {
    projectId: 'bakayise-uncedo-latest',
    origin: 'https://uncedo.bakayise.com',
    callbackPath: '/auth/bakayise/callback',
    callbackOrigins: [
      'https://uncedo.bakayise.com',
      'https://bakayise-uncedo-latest.web.app',
      'https://bakayise-uncedo-latest.firebaseapp.com',
    ],
  },
  'bakayise-uncedo-helpers': {
    projectId: 'bakayise-uncedo-latest',
    origin: 'https://bakayise-uncedo-latest-helpers.web.app',
    callbackPath: '/auth/bakayise/callback',
    callbackOrigins: [
      'https://helpers.bakayise.com',
      'https://bakayise-uncedo-latest-helpers.web.app',
      'https://bakayise-uncedo-latest-helpers.firebaseapp.com',
    ],
  },
  'bakayise-uncedo-admin': {
    projectId: 'bakayise-uncedo-latest',
    origin: 'https://bakayise-uncedo-latest-admin.web.app',
    callbackPath: '/auth/bakayise/callback',
    callbackOrigins: [
      'https://admin.uncedo.bakayise.com',
      'https://bakayise-uncedo-latest-admin.web.app',
      'https://bakayise-uncedo-latest-admin.firebaseapp.com',
    ],
  },
});
const allowedOrigins = [
  'https://bakayise.com',
  'https://www.bakayise.com',
  ...Object.values(PRODUCT_INFO).flatMap((product) => [product.origin, ...(product.callbackOrigins || [])]),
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
  const expectedProjectId = PRODUCT_INFO[productId].projectId;
  if (config.enabled !== true || !/^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(projectId)
    || (expectedProjectId && expectedProjectId !== projectId)) {
    throw new HttpsError('failed-precondition', 'This product sign-in connection is not configured yet.');
  }
  if (!signer || !signer.endsWith(`@${projectId}.iam.gserviceaccount.com`)) {
    throw new HttpsError('failed-precondition', 'This product sign-in connection is not configured yet.');
  }
  return { ...config, projectId, signer };
}

function getProductVerificationApp(productId) {
  const projectId = PRODUCT_INFO[productId].projectId;
  if (!projectId) throw new HttpsError('failed-precondition', 'This product project has not been confirmed for automatic account connection yet.');
  const appName = `product-verify-${productId}`;
  const existing = getApps().find((app) => app.name === appName);
  if (existing) return existing;
  return initializeApp({ credential: applicationDefault(), projectId }, appName);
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

function productAccountEmailRef(email) {
  const normalizedEmail = String(email || '').trim().toLowerCase();
  const emailKey = crypto.createHash('sha256').update(normalizedEmail).digest('hex');
  return db.collection('pendingProductAccounts').doc(emailKey);
}

async function savePendingProductIdentity(productId, productIdentity) {
  const pendingRef = productAccountEmailRef(productIdentity.email);
  await db.runTransaction(async (transaction) => {
    const snapshot = await transaction.get(pendingRef);
    const pending = snapshot.data() || {};
    const previous = pending.productAccounts?.[productId];
    if (previous?.uid && previous.uid !== productIdentity.uid) {
      throw new HttpsError('already-exists', 'A different account for this product is already waiting to be connected. No records were changed.');
    }
    transaction.set(pendingRef, {
      productAccounts: {
        ...(pending.productAccounts || {}),
        [productId]: {
          uid: productIdentity.uid,
          email: String(productIdentity.email || '').trim().toLowerCase(),
          emailVerified: true,
          displayName: typeof productIdentity.name === 'string' ? productIdentity.name : '',
          photoURL: typeof productIdentity.picture === 'string' ? productIdentity.picture : '',
          updatedAt: FieldValue.serverTimestamp(),
        },
      },
      updatedAt: FieldValue.serverTimestamp(),
      ...(snapshot.exists ? {} : { createdAt: FieldValue.serverTimestamp() }),
    }, { merge: true });
  });
  return pendingRef;
}

async function connectProductIdentityToCentralAccount(productId, productIdentity, centralUser, pendingRef = null) {
  const centralUid = centralUser.uid;
  const email = String(centralUser.email || productIdentity.email || '').trim().toLowerCase();
  const accountDocument = accountRef(centralUid);
  const productAccountRef = db.collection('productAccountLinks').doc(`${productId}_${productIdentity.uid}`);

  await db.runTransaction(async (transaction) => {
    const reads = [
      transaction.get(accountDocument),
      transaction.get(productAccountRef),
    ];
    if (pendingRef) reads.push(transaction.get(pendingRef));
    const [accountSnapshot, linkSnapshot, pendingSnapshot] = await Promise.all(reads);
    const account = accountSnapshot.data() || {};
    const linkedProductUid = account.productUids?.[productId];
    const pendingProduct = pendingSnapshot?.data()?.productAccounts?.[productId];
    if (pendingProduct?.uid && pendingProduct.uid !== productIdentity.uid) {
      throw new HttpsError('already-exists', 'A different account for this product is already waiting to be connected. No records were changed.');
    }
    if (linkSnapshot.exists && linkSnapshot.data().centralUid !== centralUid) {
      throw new HttpsError('already-exists', 'This product account is already connected to a different shared account. No records were changed.');
    }
    if (linkedProductUid && linkedProductUid !== productIdentity.uid) {
      throw new HttpsError('already-exists', 'A different account for this product is already connected to this shared account. No records were changed.');
    }

    transaction.set(accountDocument, {
      displayName: account.displayName || centralUser.displayName || productIdentity.name || '',
      email,
      emailVerified: true,
      photoURL: account.photoURL || centralUser.photoURL || productIdentity.picture || '',
      productUids: { ...(account.productUids || {}), [productId]: productIdentity.uid },
      enabledProducts: FieldValue.arrayUnion(productId),
      updatedAt: FieldValue.serverTimestamp(),
      ...(accountSnapshot.exists ? {} : { createdAt: FieldValue.serverTimestamp() }),
    }, { merge: true });
    transaction.set(productAccountRef, {
      centralUid,
      productId,
      productUid: productIdentity.uid,
      updatedAt: FieldValue.serverTimestamp(),
      ...(linkSnapshot.exists ? {} : { createdAt: FieldValue.serverTimestamp() }),
    }, { merge: true });
    if (pendingProduct?.uid === productIdentity.uid) {
      transaction.update(pendingRef, {
        [`productAccounts.${productId}`]: FieldValue.delete(),
        updatedAt: FieldValue.serverTimestamp(),
      });
    }
  });

  return { centralUid, productUid: productIdentity.uid };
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

exports.connectAuthenticatedProductSession = onCall({ cors: allowedOrigins }, async (request) => {
  const productId = productIdFrom(request.data);
  await getIntegration(productId);
  const productIdToken = typeof request.data?.productIdToken === 'string' ? request.data.productIdToken : '';
  if (!productIdToken || productIdToken.length > 10000) {
    throw new HttpsError('invalid-argument', 'A product session token is required.');
  }

  let productIdentity;
  try {
    productIdentity = await getAuth(getProductVerificationApp(productId)).verifyIdToken(productIdToken, true);
  } catch (_) {
    throw new HttpsError('permission-denied', 'The active product session could not be verified.');
  }
  if (productIdentity.email_verified !== true || !String(productIdentity.email || '').trim()) {
    return { connected: false, reason: 'verified-email-required' };
  }

  const email = String(productIdentity.email || '').trim().toLowerCase();
  let centralUser;
  try {
    try {
      centralUser = await getAuth(centralApp).getUserByEmail(email);
    } catch (error) {
      if (error?.code !== 'auth/user-not-found') throw error;
      await savePendingProductIdentity(productId, productIdentity);
      return { connected: true, pendingCentralAccount: true, productId };
    }
    if (centralUser.disabled) throw new HttpsError('permission-denied', 'The shared account is disabled. Contact support for help.');
    if (!centralUser.emailVerified) centralUser = await getAuth(centralApp).updateUser(centralUser.uid, { emailVerified: true });
    await connectProductIdentityToCentralAccount(productId, productIdentity, centralUser, productAccountEmailRef(email));
  } catch (error) {
    if (error instanceof HttpsError) throw error;
    console.error(`Could not connect an authenticated ${productId} session.`, error);
    throw new HttpsError('internal', 'The account connection could not be completed yet. The product session is unchanged.');
  }

  return { connected: true, productId };
});

exports.beginProductSignIn = onCall({ cors: allowedOrigins }, async (request) => {
  const centralUid = assertSignedIn(request, { requireVerifiedEmail: true });
  const productId = productIdFrom(request.data);
  const state = typeof request.data?.state === 'string' ? request.data.state : '';
  const requestedOrigin = typeof request.data?.origin === 'string' ? request.data.origin : '';
  const requestedIntent = request.data?.intent === 'signup' ? 'signup' : 'signin';
  if (!/^[A-Za-z0-9_-]{16,200}$/.test(state)) throw new HttpsError('invalid-argument', 'The sign-in state is invalid. Return to the product and try again.');

  const product = PRODUCT_INFO[productId];
  const callbackOrigin = requestedOrigin || product.origin;
  if (!(product.callbackOrigins || [product.origin]).includes(callbackOrigin)) {
    throw new HttpsError('permission-denied', 'This product callback origin is not registered with Bakayise. Return to the product and try again.');
  }

  const integration = await getIntegration(productId);
  const accountRefForUser = await ensureAccount(centralUid, request.auth.token);
  await accountRefForUser.set({ enabledProducts: FieldValue.arrayUnion(productId), updatedAt: FieldValue.serverTimestamp() }, { merge: true });
  let account = await accountRefForUser.get();
  let accountData = account.data() || {};
  if (!accountData.productUids?.[productId]) {
    const email = String(request.auth.token.email || '').trim().toLowerCase();
    if (email) {
      const pendingRef = productAccountEmailRef(email);
      const pendingSnapshot = await pendingRef.get();
      const pendingProduct = pendingSnapshot.data()?.productAccounts?.[productId];
      if (pendingProduct?.uid && pendingProduct.emailVerified === true) {
        const centralUser = await getAuth(centralApp).getUser(centralUid);
        await connectProductIdentityToCentralAccount(productId, {
          uid: pendingProduct.uid,
          email: pendingProduct.email,
          email_verified: true,
          name: pendingProduct.displayName || '',
          picture: pendingProduct.photoURL || '',
        }, centralUser, pendingRef);
        account = await accountRefForUser.get();
        accountData = account.data() || {};
      }
    }
  }

  const code = createOpaqueCode();
  const expiresAt = Timestamp.fromMillis(Date.now() + CODE_LIFETIME_MS);
  await db.collection('productSignInCodes').doc(hashCode(code)).create({
    centralUid,
    productId,
    productUid: typeof accountData.productUids?.[productId] === 'string' ? accountData.productUids[productId] : centralUid,
    intent: requestedIntent,
    state,
    callbackOrigin,
    expiresAt,
    consumed: false,
    createdAt: FieldValue.serverTimestamp(),
  });

  const callback = new URL(product.callbackPath, callbackOrigin);
  callback.searchParams.set('code', code);
  callback.searchParams.set('state', state);
  return { redirectUrl: callback.toString() };
});

exports.linkAuthenticatedProductAccount = onCall({ cors: allowedOrigins }, async (request) => {
  const centralUid = assertSignedIn(request, { requireRecentAuth: true });
  const productId = productIdFrom(request.data);
  const productIdToken = typeof request.data?.productIdToken === 'string' ? request.data.productIdToken : '';
  if (!productIdToken || productIdToken.length > 10000) {
    throw new HttpsError('invalid-argument', 'Sign in to the product first, then retry the account connection.');
  }

  let productIdentity;
  try {
    productIdentity = await getAuth(getProductVerificationApp(productId)).verifyIdToken(productIdToken);
  } catch (_) {
    throw new HttpsError('permission-denied', 'The product sign-in could not be verified. Sign in to that product again.');
  }

  const nowSeconds = Math.floor(Date.now() / 1000);
  const productAuthTime = Number(productIdentity.auth_time || 0);
  if (!productAuthTime || nowSeconds - productAuthTime > RECENT_AUTH_SECONDS || productAuthTime > nowSeconds + 60) {
    throw new HttpsError('failed-precondition', 'Sign in to the product again to finish connecting accounts.');
  }

  const centralEmail = String(request.auth.token.email || '').trim().toLowerCase();
  const productEmail = String(productIdentity.email || '').trim().toLowerCase();
  if (!centralEmail || !productEmail || centralEmail !== productEmail) {
    throw new HttpsError('failed-precondition', 'The product and Bakayise sign-ins must use the same email address. No accounts were merged.');
  }

  const accountRefForUser = await ensureAccount(centralUid, request.auth.token);
  const productAccountRef = db.collection('productAccountLinks').doc(`${productId}_${productIdentity.uid}`);
  try {
    await db.runTransaction(async (transaction) => {
      const [accountSnapshot, linkSnapshot] = await Promise.all([
        transaction.get(accountRefForUser),
        transaction.get(productAccountRef),
      ]);
      const account = accountSnapshot.data() || {};
      const link = linkSnapshot.data() || {};
      if (linkSnapshot.exists && link.centralUid !== centralUid) {
        throw new HttpsError('already-exists', 'This product account is already connected to another Bakayise account. No data was changed.');
      }
      const existingProductUid = account.productUids?.[productId];
      if (existingProductUid && existingProductUid !== productIdentity.uid) {
        throw new HttpsError('already-exists', 'A different account for this product is already connected to this Bakayise account. No data was changed.');
      }

      transaction.set(accountRefForUser, {
        displayName: request.auth.token.name || account.displayName || '',
        email: centralEmail,
        emailVerified: request.auth.token.email_verified === true,
        photoURL: request.auth.token.picture || account.photoURL || '',
        productUids: { ...(account.productUids || {}), [productId]: productIdentity.uid },
        enabledProducts: FieldValue.arrayUnion(productId),
        updatedAt: FieldValue.serverTimestamp(),
        createdAt: account.createdAt || FieldValue.serverTimestamp(),
      }, { merge: true });
      transaction.set(productAccountRef, {
        centralUid,
        productId,
        productUid: productIdentity.uid,
        updatedAt: FieldValue.serverTimestamp(),
        ...(linkSnapshot.exists ? {} : { createdAt: FieldValue.serverTimestamp() }),
      }, { merge: true });
    });
  } catch (error) {
    if (error instanceof HttpsError) throw error;
    console.error(`Could not connect the ${productId} account to Bakayise.`, error);
    throw new HttpsError('internal', 'The account connection could not be saved. Your product account is still available; please retry later.');
  }

  return { connected: true, productId, productUid: productIdentity.uid };
});

exports.exchangeProductSignIn = onCall({ cors: allowedOrigins }, async (request) => {
  const productId = productIdFrom(request.data);
  const code = typeof request.data?.code === 'string' ? request.data.code : '';
  if (!/^[A-Za-z0-9_-]{40,64}$/.test(code)) throw new HttpsError('invalid-argument', 'The sign-in code is invalid or expired. Start again from the product.');
  const integration = await getIntegration(productId);
  const codeRef = db.collection('productSignInCodes').doc(hashCode(code));
  const codeSnapshot = await codeRef.get();
  if (!codeSnapshot.exists) throw new HttpsError('permission-denied', 'The sign-in code is invalid or has already been used.');
  const pendingCode = codeSnapshot.data();
  if (pendingCode.productId !== productId || pendingCode.consumed === true || pendingCode.expiresAt.toMillis() <= Date.now()) {
    throw new HttpsError('permission-denied', 'The sign-in code is invalid or has already been used.');
  }

  const requestOrigin = typeof request.rawRequest?.headers?.origin === 'string' ? request.rawRequest.headers.origin : '';
  if (requestOrigin && requestOrigin !== pendingCode.callbackOrigin) {
    throw new HttpsError('permission-denied', 'This sign-in code was issued for a different product website. Start again from the product.');
  }

  const existingProductIdToken = typeof request.data?.existingProductIdToken === 'string' ? request.data.existingProductIdToken : '';
  let freshlyVerifiedProductUid = '';
  if (existingProductIdToken) {
    let existingProductIdentity;
    try {
      existingProductIdentity = await getAuth(getProductVerificationApp(productId)).verifyIdToken(existingProductIdToken, true);
    } catch (_) {
      throw new HttpsError('permission-denied', 'The existing product session could not be verified. Sign in to the product again.');
    }
    const accountSnapshot = await accountRef(pendingCode.centralUid).get();
    const centralEmail = String(accountSnapshot.data()?.email || '').trim().toLowerCase();
    const productEmail = String(existingProductIdentity.email || '').trim().toLowerCase();
    if (!centralEmail || !productEmail || centralEmail !== productEmail) {
      throw new HttpsError('failed-precondition', 'The product and Bakayise sign-ins must use the same email address. No accounts were merged.');
    }
    freshlyVerifiedProductUid = existingProductIdentity.uid;
  }

  let identity;

  try {
    await db.runTransaction(async (transaction) => {
      const codeSnapshot = await transaction.get(codeRef);
      if (!codeSnapshot.exists) throw new HttpsError('permission-denied', 'The sign-in code is invalid or has already been used.');
      const data = codeSnapshot.data();
      if (data.productId !== productId || data.consumed === true || data.expiresAt.toMillis() <= Date.now()) {
        throw new HttpsError('permission-denied', 'The sign-in code is invalid or has already been used.');
      }
      const centralAccountRef = accountRef(data.centralUid);
      const productUid = freshlyVerifiedProductUid || data.productUid;
      const productLinkRef = db.collection('productAccountLinks').doc(`${productId}_${productUid}`);
      const [accountSnapshot, productLinkSnapshot] = await Promise.all([
        transaction.get(centralAccountRef),
        transaction.get(productLinkRef),
      ]);
      const account = accountSnapshot.data() || {};
      if (!freshlyVerifiedProductUid && data.intent !== 'signup' && !account.productUids?.[productId]) {
        throw new HttpsError('failed-precondition', 'This Bakayise account is not connected to an existing account for this product. Sign in to the product with its current method to connect it automatically, or choose product sign-up if you are new.');
      }
      if (!Array.isArray(account.enabledProducts) || !account.enabledProducts.includes(productId)) {
        throw new HttpsError('permission-denied', 'This product is no longer enabled on the Bakayise account.');
      }
      const mappedProductUid = account.productUids?.[productId];
      if (mappedProductUid && mappedProductUid !== productUid) {
        throw new HttpsError('already-exists', 'A different account for this product is already connected to this Bakayise identity. No data was changed.');
      }
      if (productLinkSnapshot.exists && productLinkSnapshot.data().centralUid !== data.centralUid) {
        throw new HttpsError('already-exists', 'This product account is already connected to a different Bakayise identity. No data was changed.');
      }
      transaction.delete(codeRef);
      transaction.set(centralAccountRef, {
        productUids: { ...(account.productUids || {}), [productId]: productUid },
        enabledProducts: FieldValue.arrayUnion(productId),
        updatedAt: FieldValue.serverTimestamp(),
      }, { merge: true });
      transaction.set(productLinkRef, {
        centralUid: data.centralUid,
        productId,
        productUid,
        updatedAt: FieldValue.serverTimestamp(),
        ...(productLinkSnapshot.exists ? {} : { createdAt: FieldValue.serverTimestamp() }),
      }, { merge: true });
      identity = {
        centralUid: data.centralUid,
        productUid,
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
