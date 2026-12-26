const crypto = require('node:crypto');
const { applicationDefault, getApps, initializeApp } = require('firebase-admin/app');
const { getAuth } = require('firebase-admin/auth');
const { buildProductSessionClaims } = require('./productSessionClaims');
const { KONNECTOR_PRODUCT_ID, parseWorkspaceMemberIdentifier, resolveKonnectorProductUid } = require('./productWorkspaceMembership');
const { safeAuthErrorCode, verifyProductIdToken } = require('./productSessionVerification');
const { hasVerifiedProductEmail, productEmailMatchesCentral } = require('./productIdentityEligibility');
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
  'bakayise-budget': {
    projectId: 'bakayise-ndarama',
    origin: 'https://ndarama.bakayise.com',
    callbackPath: '/auth/bakayise/callback',
    callbackOrigins: [
      'https://ndarama.bakayise.com',
      'https://bakayise-ndarama.web.app',
      'https://bakayise-ndarama.firebaseapp.com',
    ],
  },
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
const CREDENTIAL_MIGRATION_CODE_LIFETIME_MS = 15 * 60 * 1000;
const CREDENTIAL_MIGRATION_PRODUCT_IDS = new Set(['bakayise-examifying', 'bakayise-konnector']);
const RECENT_AUTH_SECONDS = 15 * 60;
const ACCOUNT_DELETION_GRACE_PERIOD_MS = 30 * 24 * 60 * 60 * 1000;
const ACCOUNT_DELETION_COLLECTION = 'bakayiseAccountDeletionRequests';
const KONNECTOR_WORKSPACE_ADMIN_EMAILS = new Set([
  'developer.obie@gmail.com',
  'bakayise.developers@gmail.com',
]);

function productLabel(productId) {
  if (productId === 'bakayise-konnector') return 'Konnector';
  if (productId === 'bakayise-examifying') return 'Examifying';
  if (productId === 'bakayise-budget') return 'Ndarama';
  return 'Bakayise product';
}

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

async function createProductHandoffTokens(productId, integration, identity) {
  const productClaims = buildProductSessionClaims(identity);
  const centralCustomToken = await getAuth(centralApp).createCustomToken(identity.centralUid);
  const productAuth = getAuth(getProductApp(productId, integration));
  const customToken = await productAuth.createCustomToken(identity.productUid, productClaims);
  return { centralCustomToken, customToken, centralUid: identity.centralUid, productUid: identity.productUid };
}

function accountRef(uid) {
  return db.collection('accounts').doc(uid);
}

function accountDeletionRequestRef(uid) {
  return db.collection(ACCOUNT_DELETION_COLLECTION).doc(uid);
}

async function assertCentralAccountNotDeleting(uid) {
  const deletion = (await accountDeletionRequestRef(uid).get()).data() || {};
  if (deletion.status === 'deleting') {
    throw new HttpsError('failed-precondition', 'Central account deletion has started and Central access is closing.');
  }
}

function timestampToIso(value) {
  if (!value || typeof value.toMillis !== 'function') return null;
  const millis = value.toMillis();
  return Number.isFinite(millis) ? new Date(millis).toISOString() : null;
}

function supersededProductAccountLinkRef(productId, productUid) {
  return db.collection('supersededProductAccountLinks').doc(`${productId}_${productUid}`);
}

function credentialMigrationCodeRef(code) {
  return db.collection('credentialMigrationCodes').doc(hashCode(code));
}

async function markCredentialMigrationRequired(uid, productId, userRecord) {
  if (!CREDENTIAL_MIGRATION_PRODUCT_IDS.has(productId)) return false;
  const ref = accountRef(uid);
  const snapshot = await ref.get();
  const account = snapshot.data() || {};
  if (account.credentialMigrationStatus === 'complete') return false;
  if (account.credentialMigrationStatus === 'password-required') return true;

  const hasPassword = Boolean(userRecord.passwordHash)
    || (userRecord.providerData || []).some((provider) => provider.providerId === 'password');
  if (hasPassword) return false;

  await ref.set({
    credentialMigrationStatus: 'password-required',
    credentialMigrationSourceProductId: productId,
    credentialMigrationStartedAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  }, { merge: true });
  return true;
}

function productAccountEmailRef(email) {
  const normalizedEmail = String(email || '').trim().toLowerCase();
  const emailKey = crypto.createHash('sha256').update(normalizedEmail).digest('hex');
  return db.collection('pendingProductAccounts').doc(emailKey);
}

async function getOrCreateCentralUserFromProductIdentity(productIdentity, email, migrationPassword = '') {
  const centralAuth = getAuth(centralApp);
  try {
    return { user: await centralAuth.getUserByEmail(email), created: false };
  } catch (error) {
    if (error?.code !== 'auth/user-not-found') throw error;
  }

  const userRecord = {
    uid: productIdentity.uid,
    email,
    emailVerified: true,
    ...(migrationPassword ? { password: migrationPassword } : {}),
    ...(typeof productIdentity.name === 'string' && productIdentity.name.trim()
      ? { displayName: productIdentity.name.trim() }
      : {}),
    ...(typeof productIdentity.picture === 'string' && productIdentity.picture
      ? { photoURL: productIdentity.picture }
      : {}),
  };
  try {
    return { user: await centralAuth.createUser(userRecord), created: Boolean(migrationPassword), userCreated: true };
  } catch (error) {
    if (error?.code === 'auth/email-already-exists') {
      return { user: await centralAuth.getUserByEmail(email), created: false, userCreated: false };
    }
    if (error?.code === 'auth/uid-already-exists') {
      const existingUid = await centralAuth.getUser(productIdentity.uid).catch(() => null);
      if (existingUid?.email?.trim().toLowerCase() === email) return { user: existingUid, created: false, userCreated: false };
      throw new HttpsError('already-exists', 'This account needs administrator review before it can be connected.');
    }
    throw error;
  }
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
      displayName: centralUser.displayName || account.displayName || productIdentity.name || '',
      email,
      emailVerified: true,
      photoURL: centralUser.photoURL || account.photoURL || productIdentity.picture || '',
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
    const deletionSnapshot = await transaction.get(accountDeletionRequestRef(uid));
    if (deletionSnapshot.data()?.status === 'deleting') {
      throw new HttpsError('failed-precondition', 'Central account deletion has started and Central access is closing.');
    }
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

exports.getBakayiseAccountDeletionStatus = onCall({ cors: allowedOrigins }, async (request) => {
  const uid = assertSignedIn(request);
  const snapshot = await accountDeletionRequestRef(uid).get();
  const deletion = snapshot.data() || {};
  if (deletion.status !== 'scheduled' && deletion.status !== 'deleting') {
    return { status: 'none', requestedAt: null, scheduledAt: null };
  }
  return {
    status: deletion.status,
    requestedAt: timestampToIso(deletion.requestedAt),
    scheduledAt: timestampToIso(deletion.scheduledAt),
  };
});

exports.requestBakayiseAccountDeletion = onCall({ cors: allowedOrigins }, async (request) => {
  const uid = assertSignedIn(request, { requireRecentAuth: true });
  const deletionRef = accountDeletionRequestRef(uid);
  const billingRef = accountRef(uid).collection('assistantBilling').doc('current');
  let result;

  await db.runTransaction(async (transaction) => {
    const [deletionSnapshot, billingSnapshot] = await Promise.all([
      transaction.get(deletionRef),
      transaction.get(billingRef),
    ]);
    const existing = deletionSnapshot.data() || {};
    if (existing.status === 'deleting') {
      throw new HttpsError('failed-precondition', 'Central account deletion has started and can no longer be cancelled.');
    }
    if (existing.status === 'scheduled') {
      result = {
        status: 'scheduled',
        requestedAt: timestampToIso(existing.requestedAt),
        scheduledAt: timestampToIso(existing.scheduledAt),
      };
      return;
    }

    const now = Timestamp.now();
    const scheduledAt = Timestamp.fromMillis(now.toMillis() + ACCOUNT_DELETION_GRACE_PERIOD_MS);
    transaction.set(deletionRef, {
      uid,
      status: 'scheduled',
      requestedAt: now,
      scheduledAt,
      updatedAt: now,
    });
    const billing = billingSnapshot.data() || {};
    if (billingSnapshot.exists && billing.status === 'active' && billing.cancelAtPeriodEnd !== true) {
      transaction.set(billingRef, { cancelAtPeriodEnd: true, updatedAt: now }, { merge: true });
    }
    result = {
      status: 'scheduled',
      requestedAt: now.toDate().toISOString(),
      scheduledAt: scheduledAt.toDate().toISOString(),
    };
  });

  return result;
});

exports.cancelBakayiseAccountDeletion = onCall({ cors: allowedOrigins }, async (request) => {
  const uid = assertSignedIn(request);
  const deletionRef = accountDeletionRequestRef(uid);
  const billingRef = accountRef(uid).collection('assistantBilling').doc('current');
  let cancelled = false;

  await db.runTransaction(async (transaction) => {
    const [deletionSnapshot, billingSnapshot] = await Promise.all([
      transaction.get(deletionRef),
      transaction.get(billingRef),
    ]);
    if (!deletionSnapshot.exists) return;
    const deletion = deletionSnapshot.data() || {};
    if (deletion.status === 'deleting') {
      throw new HttpsError('failed-precondition', 'Central account deletion has started and can no longer be cancelled.');
    }
    if (deletion.status !== 'scheduled') return;

    transaction.delete(deletionRef);
    const billing = billingSnapshot.data() || {};
    if (billingSnapshot.exists && billing.status === 'active' && billing.cancelAtPeriodEnd === true
      && typeof billing.authorizationCode === 'string' && billing.authorizationCode) {
      transaction.set(billingRef, { cancelAtPeriodEnd: false, updatedAt: Timestamp.now() }, { merge: true });
    }
    cancelled = true;
  });

  return { status: 'none', cancelled };
});

exports.updateBakayiseAccountProfile = onCall({ cors: allowedOrigins }, async (request) => {
  const uid = assertSignedIn(request);
  await assertCentralAccountNotDeleting(uid);
  const displayName = typeof request.data?.displayName === 'string' ? request.data.displayName.trim() : '';
  const phoneNumber = typeof request.data?.phoneNumber === 'string' ? request.data.phoneNumber.trim() : '';
  if (!displayName || displayName.length > 100) {
    throw new HttpsError('invalid-argument', 'Enter a name between 1 and 100 characters.');
  }
  if (phoneNumber.length > 40 || (phoneNumber && !/^[+0-9().\-\s]+$/.test(phoneNumber))) {
    throw new HttpsError('invalid-argument', 'Enter a valid phone number with up to 40 characters.');
  }

  const auth = getAuth(centralApp);
  const user = await auth.getUser(uid);
  await auth.updateUser(uid, { displayName });
  const ref = await ensureAccount(uid, request.auth.token);
  await ref.set({
    displayName,
    phoneNumber,
    email: user.email || '',
    emailVerified: user.emailVerified === true,
    photoURL: user.photoURL || '',
    updatedAt: FieldValue.serverTimestamp(),
  }, { merge: true });
  return { displayName, phoneNumber };
});

exports.beginBakayiseCredentialMigration = onCall({ cors: allowedOrigins }, async (request) => {
  const uid = assertSignedIn(request, { requireVerifiedEmail: true });
  const productId = productIdFrom(request.data);
  if (!CREDENTIAL_MIGRATION_PRODUCT_IDS.has(productId)) {
    throw new HttpsError('permission-denied', 'Password migration is not enabled for this product.');
  }

  const state = typeof request.data?.state === 'string' ? request.data.state : '';
  const origin = typeof request.data?.origin === 'string' ? request.data.origin : '';
  const product = PRODUCT_INFO[productId];
  if (!/^[A-Za-z0-9_-]{32,96}$/.test(state)) {
    throw new HttpsError('invalid-argument', `The password migration request is invalid. Start again from ${productLabel(productId)}.`);
  }
  if (!(product.callbackOrigins || []).includes(origin)) {
    throw new HttpsError('permission-denied', `This ${productLabel(productId)} website is not registered for password migration.`);
  }

  const accountSnapshot = await accountRef(uid).get();
  if (accountSnapshot.data()?.credentialMigrationStatus !== 'password-required') {
    throw new HttpsError('failed-precondition', 'This Bakayise account does not need password migration.');
  }

  const code = createOpaqueCode();
  await credentialMigrationCodeRef(code).create({
    centralUid: uid,
    productId,
    callbackOrigin: origin,
    state,
    expiresAt: Timestamp.fromMillis(Date.now() + CREDENTIAL_MIGRATION_CODE_LIFETIME_MS),
    consumed: false,
    completed: false,
    createdAt: FieldValue.serverTimestamp(),
  });
  const redirectUrl = new URL('/account', 'https://bakayise.com');
  redirectUrl.searchParams.set('product', productId);
  redirectUrl.searchParams.set('migrationCode', code);
  redirectUrl.searchParams.set('state', state);
  return { redirectUrl: redirectUrl.toString() };
});

exports.exchangeBakayiseCredentialMigration = onCall({ cors: allowedOrigins }, async (request) => {
  const code = typeof request.data?.code === 'string' ? request.data.code : '';
  const state = typeof request.data?.state === 'string' ? request.data.state : '';
  if (!/^[A-Za-z0-9_-]{40,64}$/.test(code) || !/^[A-Za-z0-9_-]{32,96}$/.test(state)) {
    throw new HttpsError('invalid-argument', 'The password migration link is invalid or expired. Start again from your product.');
  }

  const requestOrigin = typeof request.rawRequest?.headers?.origin === 'string' ? request.rawRequest.headers.origin : '';
  if (requestOrigin && !['https://bakayise.com', 'https://www.bakayise.com'].includes(requestOrigin)) {
    throw new HttpsError('permission-denied', 'This password migration link can only be opened on Bakayise.');
  }

  const codeRef = credentialMigrationCodeRef(code);
  let migration;
  await db.runTransaction(async (transaction) => {
    const codeSnapshot = await transaction.get(codeRef);
    if (!codeSnapshot.exists) throw new HttpsError('permission-denied', 'The password migration link is invalid or already used.');
    const codeData = codeSnapshot.data();
    if (!CREDENTIAL_MIGRATION_PRODUCT_IDS.has(codeData.productId)
      || codeData.state !== state
      || codeData.consumed === true
      || codeData.expiresAt.toMillis() <= Date.now()) {
      throw new HttpsError('permission-denied', `The password migration link is invalid or expired. Start again from ${productLabel(codeData.productId)}.`);
    }
    const accountSnapshot = await transaction.get(accountRef(codeData.centralUid));
    if (accountSnapshot.data()?.credentialMigrationStatus !== 'password-required') {
      throw new HttpsError('failed-precondition', 'This Bakayise account does not need password migration.');
    }
    migration = codeData;
    transaction.update(codeRef, { consumed: true, exchangedAt: FieldValue.serverTimestamp() });
  });

  const centralUser = await getAuth(centralApp).getUser(migration.centralUid);
  if (centralUser.disabled || !centralUser.emailVerified) {
    throw new HttpsError('permission-denied', 'This Bakayise account cannot complete password migration.');
  }
  const centralCustomToken = await getAuth(centralApp).createCustomToken(migration.centralUid);
  return {
    centralCustomToken,
    centralUid: migration.centralUid,
    email: centralUser.email || '',
  };
});

exports.completeBakayiseCredentialMigration = onCall({ cors: allowedOrigins }, async (request) => {
  const uid = assertSignedIn(request, { requireVerifiedEmail: true });
  const code = typeof request.data?.code === 'string' ? request.data.code : '';
  if (!/^[A-Za-z0-9_-]{40,64}$/.test(code)) {
    throw new HttpsError('invalid-argument', 'The password migration session is invalid. Start again from your product.');
  }

  const centralUser = await getAuth(centralApp).getUser(uid);
  const hasPassword = Boolean(centralUser.passwordHash)
    || (centralUser.providerData || []).some((provider) => provider.providerId === 'password');
  if (!hasPassword) {
    throw new HttpsError('failed-precondition', 'Set a Bakayise password before completing this migration.');
  }

  const codeRef = credentialMigrationCodeRef(code);
  let migration;
  await db.runTransaction(async (transaction) => {
    const codeSnapshot = await transaction.get(codeRef);
    if (!codeSnapshot.exists) throw new HttpsError('permission-denied', 'The password migration session is invalid or expired.');
    const codeData = codeSnapshot.data();
    if (codeData.centralUid !== uid || !CREDENTIAL_MIGRATION_PRODUCT_IDS.has(codeData.productId)
      || codeData.consumed !== true || codeData.completed === true
      || codeData.expiresAt.toMillis() <= Date.now()) {
      throw new HttpsError('permission-denied', 'The password migration session is invalid or expired.');
    }
    const accountDocument = accountRef(uid);
    const accountSnapshot = await transaction.get(accountDocument);
    if (accountSnapshot.data()?.credentialMigrationStatus !== 'password-required') {
      throw new HttpsError('failed-precondition', 'This Bakayise account does not need password migration.');
    }
    migration = codeData;
    transaction.update(accountDocument, {
      credentialMigrationStatus: 'complete',
      credentialMigrationCompletedAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
    transaction.update(codeRef, { completed: true, completedAt: FieldValue.serverTimestamp() });
  });

  const callback = new URL('/auth/bakayise/migration-callback', migration.callbackOrigin);
  callback.searchParams.set('state', migration.state);
  return { callbackUrl: callback.toString() };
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
  const integration = await getIntegration(productId);
  const productIdToken = typeof request.data?.productIdToken === 'string' ? request.data.productIdToken : '';
  const hasMigrationPassword = Object.prototype.hasOwnProperty.call(request.data || {}, 'migrationPassword');
  const migrationPassword = typeof request.data?.migrationPassword === 'string' ? request.data.migrationPassword : '';
  if (hasMigrationPassword && (productId !== 'bakayise-examifying'
    || migrationPassword.length < 6 || migrationPassword.length > 4096)) {
    throw new HttpsError('invalid-argument', 'The existing product sign-in could not be migrated with these credentials.');
  }
  if (!productIdToken || productIdToken.length > 10000) {
    throw new HttpsError('invalid-argument', 'A product session token is required.');
  }

  let productIdentity;
  try {
    productIdentity = await verifyProductIdToken(getAuth(getProductVerificationApp(productId)), productIdToken);
  } catch (error) {
    console.warn('Product account-connection token verification failed.', {
      productId,
      code: safeAuthErrorCode(error),
    });
    throw new HttpsError('permission-denied', 'The active product session could not be verified.');
  }
  const email = String(productIdentity.email || '').trim().toLowerCase();
  console.info('Received authenticated product account-connection request.', {
    productId,
    signInProvider: productIdentity.firebase?.sign_in_provider || 'unknown',
    emailVerified: productIdentity.email_verified === true,
    hasBakayiseUidClaim: typeof productIdentity.bakayiseUid === 'string' && Boolean(productIdentity.bakayiseUid),
  });
  if (migrationPassword && productIdentity.email_verified !== true) {
    console.info('Product account connection requires email verification before password migration.', { productId });
    throw new HttpsError('failed-precondition', `Verify the existing ${productLabel(productId)} email before migrating its password.`);
  }
  let centralUser;
  let centralUserCreatedWithPassword = false;
  let passwordMigrationCompleted = false;
  try {
    // Firebase Auth marks Google identities as verified even when an older
    // product record's emailVerified flag was stale. Trust this only when the
    // verified product ID token names Google's sign-in provider.
    const productEmailVerified = hasVerifiedProductEmail(productIdentity);
    const productLinkRef = db.collection('productAccountLinks').doc(`${productId}_${productIdentity.uid}`);
    const productLinkSnapshot = await productLinkRef.get();
    const linkedCentralUid = productLinkSnapshot.data()?.centralUid;
    const brokerClaimMatchesLink = productLinkSnapshot.exists
      && typeof linkedCentralUid === 'string'
      && linkedCentralUid === productIdentity.bakayiseUid;
    if ((!productEmailVerified || !email) && !brokerClaimMatchesLink) {
      console.info('Product account connection skipped until its email is verified.', { productId, reason: 'verified-email-required' });
      return { connected: false, reason: 'verified-email-required' };
    }

    if (productLinkSnapshot.exists) {
      if (typeof linkedCentralUid !== 'string' || !linkedCentralUid) {
        throw new HttpsError('failed-precondition', 'This product account link needs administrator review.');
      }
      if (productIdentity.bakayiseUid && productIdentity.bakayiseUid !== linkedCentralUid) {
        throw new HttpsError('permission-denied', 'This product session does not match its registered Bakayise account.');
      }
      centralUser = await getAuth(centralApp).getUser(linkedCentralUid);
    } else {
      if (!productEmailVerified || !email) {
        console.info('Product account connection skipped until its email is verified.', { productId, reason: 'verified-email-required' });
        return { connected: false, reason: 'verified-email-required' };
      }
      const centralAccount = await getOrCreateCentralUserFromProductIdentity(
        productIdentity,
        email,
        productId === 'bakayise-examifying' ? migrationPassword : '',
      );
      centralUser = centralAccount.user;
      centralUserCreatedWithPassword = centralAccount.created;
      if (centralAccount.userCreated) await markCredentialMigrationRequired(centralUser.uid, productId, centralUser);
    }
    if (centralUser.disabled) throw new HttpsError('permission-denied', 'The shared account is disabled. Contact support for help.');
    if (!centralUser.emailVerified) centralUser = await getAuth(centralApp).updateUser(centralUser.uid, { emailVerified: true });
    const linked = await connectProductIdentityToCentralAccount(productId, productIdentity, centralUser, productAccountEmailRef(email));
    // Central accounts now keep the sign-in method chosen by the user during
    // Central account setup. Never infer or copy a legacy product password.
    if (productId === 'bakayise-examifying' && migrationPassword) {
      const migrationRef = accountRef(centralUser.uid);
      const migrationSnapshot = await migrationRef.get();
      const migrationAccount = migrationSnapshot.data() || {};
      const centralHasPassword = Boolean(centralUser.passwordHash)
        || (centralUser.providerData || []).some((provider) => provider.providerId === 'password');
      const maySetInitialPassword = centralUserCreatedWithPassword
        || (!centralHasPassword && migrationAccount.credentialMigrationStatus === 'password-required');
      if (maySetInitialPassword && !centralUserCreatedWithPassword) {
        centralUser = await getAuth(centralApp).updateUser(centralUser.uid, {
          password: migrationPassword,
          emailVerified: true,
        });
      }
      if (maySetInitialPassword) {
        await migrationRef.set({
          credentialMigrationStatus: 'complete',
          credentialMigrationSourceProductId: productId,
          credentialMigrationCompletedAt: FieldValue.serverTimestamp(),
          updatedAt: FieldValue.serverTimestamp(),
        }, { merge: true });
        passwordMigrationCompleted = true;
      }
    }
    console.info('Verified product session connected to Bakayise.', {
      productId,
      centralUserCreatedWithPassword,
      passwordMigrationCompleted,
    });
    const accountSnapshot = await accountRef(centralUser.uid).get();
    const account = accountSnapshot.data() || {};
    const tokens = await createProductHandoffTokens(productId, integration, {
      centralUid: centralUser.uid,
      productUid: linked.productUid || productIdentity.uid,
      displayName: account.displayName || centralUser.displayName || productIdentity.name || '',
      email: account.email || centralUser.email || email,
      photoURL: account.photoURL || centralUser.photoURL || productIdentity.picture || '',
      emailVerified: centralUser.emailVerified === true,
    });
    return { connected: true, productId, ...tokens };
  } catch (error) {
    if (error instanceof HttpsError) {
      console.warn('Could not connect a verified product session to Bakayise.', { productId, code: error.code });
      throw error;
    }
    console.error(`Could not connect an authenticated ${productId} session.`, error);
    throw new HttpsError('internal', 'The account connection could not be completed yet. The product session is unchanged.');
  }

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
    const linkedProductAccounts = await db.collection('productAccountLinks')
      .where('centralUid', '==', centralUid)
      .get();
    const linksForProduct = linkedProductAccounts.docs.filter((snapshot) => snapshot.data()?.productId === productId);
    if (linksForProduct.length > 1) {
      throw new HttpsError('failed-precondition', 'More than one account link exists for this product. Contact support before continuing.');
    }
    if (linksForProduct.length === 1) {
      const linkedProductUid = linksForProduct[0].data()?.productUid;
      if (typeof linkedProductUid !== 'string' || !linkedProductUid) {
        throw new HttpsError('failed-precondition', 'The existing product account link needs administrator review.');
      }
      accountData = {
        ...accountData,
        productUids: { ...(accountData.productUids || {}), [productId]: linkedProductUid },
      };
      await accountRefForUser.set({
        productUids: accountData.productUids,
        updatedAt: FieldValue.serverTimestamp(),
      }, { merge: true });
    }
  }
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
    emailVerified: request.auth.token.email_verified === true,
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

exports.resolveKonnectorWorkspaceMember = onCall({ cors: allowedOrigins }, async (request) => {
  const actorUid = assertSignedIn(request, { requireVerifiedEmail: true });
  const actorEmail = String(request.auth.token.email || '').trim().toLowerCase();
  if (!KONNECTOR_WORKSPACE_ADMIN_EMAILS.has(actorEmail)) {
    throw new HttpsError('permission-denied', 'Only an authorized Konnector platform administrator can resolve workspace members.');
  }

  const identifier = parseWorkspaceMemberIdentifier(request.data?.identifier);
  if (!identifier) throw new HttpsError('invalid-argument', 'Enter a valid Central account email or Firebase UID.');
  await getIntegration(KONNECTOR_PRODUCT_ID);

  let target;
  try {
    target = identifier.kind === 'email'
      ? await getAuth(centralApp).getUserByEmail(identifier.value)
      : await getAuth(centralApp).getUser(identifier.value);
  } catch (error) {
    if (error?.code === 'auth/user-not-found') {
      throw new HttpsError('not-found', 'No Bakayise Central account matches that email or UID.');
    }
    console.error('Central workspace member lookup failed.', { actorUid, errorCode: safeAuthErrorCode(error) });
    throw new HttpsError('unavailable', 'Bakayise Central could not verify that account. Try again.');
  }
  if (target.disabled || target.emailVerified !== true || !target.email) {
    throw new HttpsError('failed-precondition', 'The Bakayise Central account must be enabled and have a verified email before it can be added.');
  }

  const accountSnapshot = await accountRef(target.uid).get();
  const linkedAccounts = await db.collection('productAccountLinks')
    .where('centralUid', '==', target.uid)
    .get();
  const linkedProductUids = linkedAccounts.docs
    .filter((document) => document.data()?.productId === KONNECTOR_PRODUCT_ID)
    .map((document) => document.data()?.productUid);
  const account = accountSnapshot.data() || {};
  const productUid = resolveKonnectorProductUid(
    target.uid,
    account.productUids?.[KONNECTOR_PRODUCT_ID],
    linkedProductUids,
  );
  if (!productUid) {
    throw new HttpsError('failed-precondition', 'This Central account has conflicting Konnector identity links. No workspace access was changed.');
  }

  const productLinkRef = db.collection('productAccountLinks').doc(`${KONNECTOR_PRODUCT_ID}_${productUid}`);
  const productLinkSnapshot = await productLinkRef.get();
  if (productLinkSnapshot.exists && productLinkSnapshot.data()?.centralUid !== target.uid) {
    throw new HttpsError('already-exists', 'This Konnector identity is linked to a different Bakayise Central account. No workspace access was changed.');
  }

  await db.runTransaction(async (transaction) => {
    const [currentAccountSnapshot, currentLinkSnapshot] = await Promise.all([
      transaction.get(accountRef(target.uid)),
      transaction.get(productLinkRef),
    ]);
    const currentAccount = currentAccountSnapshot.data() || {};
    const currentProductUid = currentAccount.productUids?.[KONNECTOR_PRODUCT_ID];
    if (currentProductUid && currentProductUid !== productUid) {
      throw new HttpsError('failed-precondition', 'This Central account has a different Konnector identity mapping. No workspace access was changed.');
    }
    if (currentLinkSnapshot.exists && currentLinkSnapshot.data()?.centralUid !== target.uid) {
      throw new HttpsError('already-exists', 'This Konnector identity is linked to a different Bakayise Central account. No workspace access was changed.');
    }

    const timestamp = FieldValue.serverTimestamp();
    transaction.set(accountRef(target.uid), {
      displayName: target.displayName || currentAccount.displayName || '',
      email: target.email.trim().toLowerCase(),
      emailVerified: true,
      photoURL: target.photoURL || currentAccount.photoURL || '',
      productUids: { ...(currentAccount.productUids || {}), [KONNECTOR_PRODUCT_ID]: productUid },
      enabledProducts: FieldValue.arrayUnion(KONNECTOR_PRODUCT_ID),
      updatedAt: timestamp,
      ...(currentAccountSnapshot.exists ? {} : { createdAt: timestamp }),
    }, { merge: true });
    transaction.set(productLinkRef, {
      centralUid: target.uid,
      productId: KONNECTOR_PRODUCT_ID,
      productUid,
      state: 'active',
      updatedAt: timestamp,
      ...(currentLinkSnapshot.exists ? {} : { createdAt: timestamp }),
    }, { merge: true });
  });

  return {
    centralUid: target.uid,
    productUid,
    email: target.email.trim().toLowerCase(),
    displayName: String(target.displayName || target.email).slice(0, 120),
    emailVerified: true,
    identitySource: 'bakayise-central',
  };
});

exports.linkAuthenticatedProductAccount = onCall({ cors: allowedOrigins }, async (request) => {
  const centralUid = assertSignedIn(request, { requireVerifiedEmail: true });
  const productId = productIdFrom(request.data);
  const integration = await getIntegration(productId);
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

  const isBrokerCreatedSameUid = productIdentity.uid === centralUid
    && productIdentity.bakayiseUid === centralUid
    && productIdentity.firebase?.sign_in_provider === 'custom';
  const allowLegacyAccountRemap = request.data?.allowLegacyAccountRemap === true
    && productIdentity.uid !== centralUid
    && !isBrokerCreatedSameUid;
  const claimedPreviousCentralUid = typeof productIdentity.bakayiseUid === 'string'
    && productIdentity.bakayiseUid !== centralUid ? productIdentity.bakayiseUid : '';
  if (claimedPreviousCentralUid && !allowLegacyAccountRemap) {
    throw new HttpsError('already-exists', `This ${productLabel(productId)} profile is connected to a different Bakayise account. No data was changed. Contact support to review the existing link.`);
  }
  if (!isBrokerCreatedSameUid) {
    const nowSeconds = Math.floor(Date.now() / 1000);
    const productAuthTime = Number(productIdentity.auth_time || 0);
    const centralAuthTime = Number(request.auth.token.auth_time || 0);
    if (!productAuthTime || nowSeconds - productAuthTime > RECENT_AUTH_SECONDS || productAuthTime > nowSeconds + 60
      || !centralAuthTime || nowSeconds - centralAuthTime > RECENT_AUTH_SECONDS || centralAuthTime > nowSeconds + 60) {
      throw new HttpsError('failed-precondition', 'Sign in to the product and Bakayise again to finish connecting accounts.');
    }
  }

  const productEmailVerified = hasVerifiedProductEmail(productIdentity, { allowBrokerCustomSession: isBrokerCreatedSameUid });
  if (!productEmailVerified) {
    throw new HttpsError('failed-precondition', `Verify the email on your existing ${productLabel(productId)} account before connecting it to Bakayise.`);
  }

  const centralEmail = String(request.auth.token.email || '').trim().toLowerCase();
  if (!productEmailMatchesCentral(productIdentity, centralEmail)) {
    throw new HttpsError('failed-precondition', 'The product and Bakayise sign-ins must use the same email address. No accounts were merged.');
  }

  const accountRefForUser = await ensureAccount(centralUid, request.auth.token);
  const productAccountRef = db.collection('productAccountLinks').doc(`${productId}_${productIdentity.uid}`);
  let verifiedPreviousCentralUid = '';
  const existingLinkSnapshot = await productAccountRef.get();
  const existingLinkedCentralUid = existingLinkSnapshot.data()?.centralUid;
  const previousCentralUid = existingLinkSnapshot.exists && existingLinkedCentralUid !== centralUid
    ? String(existingLinkedCentralUid || '')
    : claimedPreviousCentralUid;
  if (previousCentralUid) {
    if (!allowLegacyAccountRemap || !previousCentralUid
      || (claimedPreviousCentralUid && claimedPreviousCentralUid !== previousCentralUid)) {
      throw new HttpsError('already-exists', `This ${productLabel(productId)} profile is already connected to a different Bakayise account. No data was changed. Contact support to review the existing link.`);
    }
    let previousCentralUser;
    try {
      previousCentralUser = await getAuth(centralApp).getUser(previousCentralUid);
    } catch (_) {
      throw new HttpsError('already-exists', `This ${productLabel(productId)} profile has an account link that needs administrator review. No data was changed.`);
    }
    const previousEmail = String(previousCentralUser.email || '').trim().toLowerCase();
    if (previousCentralUser.disabled || previousCentralUser.emailVerified !== true || previousEmail !== centralEmail) {
      throw new HttpsError('already-exists', `This ${productLabel(productId)} profile is already connected to a different Bakayise account. No data was changed. Contact support to review the existing link.`);
    }
    verifiedPreviousCentralUid = previousCentralUser.uid;
  }

  let supersededProductUid = '';
  try {
    await db.runTransaction(async (transaction) => {
      supersededProductUid = '';
      const accountSnapshot = await transaction.get(accountRefForUser);
      const linkSnapshot = await transaction.get(productAccountRef);
      const previousCentralAccountRef = verifiedPreviousCentralUid
        ? accountRef(verifiedPreviousCentralUid) : null;
      const previousCentralAccountSnapshot = previousCentralAccountRef
        ? await transaction.get(previousCentralAccountRef) : null;
      const account = accountSnapshot.data() || {};
      const link = linkSnapshot.data() || {};
      if (linkSnapshot.exists && link.centralUid !== centralUid) {
        if (!allowLegacyAccountRemap || link.centralUid !== verifiedPreviousCentralUid) {
          throw new HttpsError('already-exists', `This ${productLabel(productId)} profile is already connected to a different Bakayise account. No data was changed. Contact support to review the existing link.`);
        }
      }
      const existingProductUid = account.productUids?.[productId];
      if (existingProductUid && existingProductUid !== productIdentity.uid) {
        const previousLinkRef = db.collection('productAccountLinks').doc(`${productId}_${existingProductUid}`);
        const previousLinkSnapshot = await transaction.get(previousLinkRef);
        const previousLink = previousLinkSnapshot.data() || {};
        const previousLinkIsSameVerifiedAccount = previousLinkSnapshot.exists
          && (previousLink.centralUid === centralUid || previousLink.centralUid === verifiedPreviousCentralUid);
        if (!allowLegacyAccountRemap || (previousLinkSnapshot.exists && !previousLinkIsSameVerifiedAccount)) {
          throw new HttpsError('already-exists', `This Bakayise account is already connected to a different ${productLabel(productId)} profile. The signed-in product profile was not changed. Contact support to review the existing link.`);
        }
        supersededProductUid = existingProductUid;
        transaction.set(supersededProductAccountLinkRef(productId, existingProductUid), {
          productId,
          centralUid,
          supersededProductUid: existingProductUid,
          replacementProductUid: productIdentity.uid,
          reason: 'verified-existing-product-account-link',
          supersededAt: FieldValue.serverTimestamp(),
        }, { merge: true });
        if (previousLinkSnapshot.exists) transaction.delete(previousLinkRef);
      }

      if (verifiedPreviousCentralUid && previousCentralAccountRef) {
        const previousAccount = previousCentralAccountSnapshot?.data() || {};
        if ([productIdentity.uid, supersededProductUid].includes(previousAccount.productUids?.[productId])) {
          transaction.update(previousCentralAccountRef, {
            [`productUids.${productId}`]: FieldValue.delete(),
            updatedAt: FieldValue.serverTimestamp(),
          });
        }
        transaction.set(supersededProductAccountLinkRef(productId, productIdentity.uid), {
          productId,
          previousCentralUid: verifiedPreviousCentralUid,
          replacementCentralUid: centralUid,
          productUid: productIdentity.uid,
          reason: 'verified-same-email-central-account-recovery',
          supersededAt: FieldValue.serverTimestamp(),
        }, { merge: true });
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
        state: 'active',
        updatedAt: FieldValue.serverTimestamp(),
        ...(linkSnapshot.exists ? {} : { createdAt: FieldValue.serverTimestamp() }),
      }, { merge: true });
    });
  } catch (error) {
    if (error instanceof HttpsError) throw error;
    console.error(`Could not connect the ${productId} account to Bakayise.`, error);
    throw new HttpsError('internal', 'The account connection could not be saved. Your product account is still available; please retry later.');
  }

  if (supersededProductUid) {
    console.info('Replaced a stale same-account product mapping after fresh product authentication.', { productId });
  }
  console.info('Verified existing product account linked to Bakayise.', { productId });
  const centralAccountSnapshot = await accountRefForUser.get();
  const centralAccount = centralAccountSnapshot.data() || {};
  const tokens = await createProductHandoffTokens(productId, integration, {
    centralUid,
    productUid: productIdentity.uid,
    displayName: centralAccount.displayName || request.auth.token.name || productIdentity.name || '',
    email: centralAccount.email || centralEmail,
    photoURL: centralAccount.photoURL || request.auth.token.picture || productIdentity.picture || '',
      emailVerified: request.auth.token.email_verified === true,
  });
  return { connected: true, productId, productUid: productIdentity.uid, ...tokens };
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
  let freshlyVerifiedProductIdentity = null;
  if (existingProductIdToken) {
    let existingProductIdentity;
    try {
      existingProductIdentity = await verifyProductIdToken(getAuth(getProductVerificationApp(productId)), existingProductIdToken);
    } catch (error) {
      console.warn('Existing product sign-in token verification failed.', {
        productId,
        code: safeAuthErrorCode(error),
      });
      throw new HttpsError('permission-denied', 'The existing product session could not be verified. Sign in to the product again.');
    }
    freshlyVerifiedProductIdentity = existingProductIdentity;
    const productLinkSnapshot = await db.collection('productAccountLinks')
      .doc(`${productId}_${existingProductIdentity.uid}`).get();
    const accountSnapshot = await accountRef(pendingCode.centralUid).get();
    const centralEmail = String(accountSnapshot.data()?.email || '').trim().toLowerCase();
    const isAlreadyMappedToThisIdentity = productLinkSnapshot.exists
      && productLinkSnapshot.data()?.centralUid === pendingCode.centralUid;
    const productEmailVerified = hasVerifiedProductEmail(existingProductIdentity);
    if (!isAlreadyMappedToThisIdentity && !productEmailVerified) {
      throw new HttpsError('failed-precondition', `Verify the email on your existing ${productLabel(productId)} account before connecting it to Bakayise.`);
    }
    if (!isAlreadyMappedToThisIdentity && !productEmailMatchesCentral(existingProductIdentity, centralEmail)) {
      throw new HttpsError('failed-precondition', `The ${productLabel(productId)} and Bakayise sign-ins must use the same email address. No accounts were merged.`);
    }
    const isProvisionalProductSession = pendingCode.intent === 'signup'
      && existingProductIdentity.uid === pendingCode.centralUid
      && existingProductIdentity.bakayiseUid === pendingCode.centralUid
      && existingProductIdentity.firebase?.sign_in_provider === 'custom';
    freshlyVerifiedProductUid = isProvisionalProductSession ? '' : existingProductIdentity.uid;
  }

  let signInResolution;
  try {
    signInResolution = await db.runTransaction(async (transaction) => {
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
      if (!Array.isArray(account.enabledProducts) || !account.enabledProducts.includes(productId)) {
        throw new HttpsError('permission-denied', 'This product is no longer enabled on the Bakayise account.');
      }
      if (!freshlyVerifiedProductUid && data.intent !== 'signup' && !account.productUids?.[productId]) {
        // Keep this a link flow. Signing in to Bakayise alone is not enough to
        // choose an existing product UID, so return a central session and let
        // the product ask the user to prove their existing account once.
        transaction.delete(codeRef);
        return {
          linkRequired: true,
          identity: {
            centralUid: data.centralUid,
            displayName: typeof account.displayName === 'string' ? account.displayName : '',
            email: typeof account.email === 'string' ? account.email : '',
            photoURL: typeof account.photoURL === 'string' ? account.photoURL : '',
            emailVerified: data.emailVerified === true,
          },
        };
      }
      if (!freshlyVerifiedProductUid && data.intent === 'signup' && !account.productUids?.[productId]) {
        // Mint a temporary product session for profile setup without linking
        // its UID yet. Examifying checks for an existing profile by verified
        // Central email before creating one, then commits this mapping after
        // setup succeeds. A legacy UID is mapped only with its own token.
        transaction.delete(codeRef);
        return {
          provisioningRequired: true,
          identity: {
            centralUid: data.centralUid,
            productUid: data.centralUid,
            displayName: typeof account.displayName === 'string' ? account.displayName : '',
            email: typeof account.email === 'string' ? account.email : '',
            photoURL: typeof account.photoURL === 'string' ? account.photoURL : '',
            emailVerified: data.emailVerified === true,
          },
        };
      }
      const mappedProductUid = account.productUids?.[productId];
      if (mappedProductUid && mappedProductUid !== productUid) {
        const previousProductLinkRef = db.collection('productAccountLinks').doc(`${productId}_${mappedProductUid}`);
        const previousProductLinkSnapshot = await transaction.get(previousProductLinkRef);
        const previousProductLink = previousProductLinkSnapshot.data() || {};
        const canRemapVerifiedLegacyAccount = data.intent !== 'signup'
          && freshlyVerifiedProductUid === productUid
          && (!previousProductLinkSnapshot.exists || previousProductLink.centralUid === data.centralUid);
        if (!canRemapVerifiedLegacyAccount) {
          throw new HttpsError('already-exists', 'This Bakayise account is already connected to a different Examifying profile. The signed-in Examifying profile was not changed. Contact support to review the existing link.');
        }
        transaction.set(supersededProductAccountLinkRef(productId, mappedProductUid), {
          productId,
          centralUid: data.centralUid,
          supersededProductUid: mappedProductUid,
          replacementProductUid: productUid,
          reason: 'verified-existing-product-account-link',
          supersededAt: FieldValue.serverTimestamp(),
        }, { merge: true });
        if (previousProductLinkSnapshot.exists) transaction.delete(previousProductLinkRef);
      }
      if (productLinkSnapshot.exists && productLinkSnapshot.data().centralUid !== data.centralUid) {
        throw new HttpsError('already-exists', `This ${productLabel(productId)} profile is already connected to a different Bakayise account. No data was changed. Contact support to review the existing link.`);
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
        state: 'active',
        updatedAt: FieldValue.serverTimestamp(),
        ...(productLinkSnapshot.exists ? {} : { createdAt: FieldValue.serverTimestamp() }),
      }, { merge: true });
      return {
        linkRequired: false,
        identity: {
          centralUid: data.centralUid,
          productUid,
          displayName: typeof account.displayName === 'string' ? account.displayName : '',
          email: typeof account.email === 'string' ? account.email : '',
          photoURL: typeof account.photoURL === 'string' ? account.photoURL : '',
          emailVerified: data.emailVerified === true,
        },
      };
    });
  } catch (error) {
    if (error instanceof HttpsError) throw error;
    throw new HttpsError('internal', 'Could not complete product sign-in. Start again from the product.');
  }

  const { linkRequired, provisioningRequired, identity } = signInResolution || {};
  if (linkRequired) {
    console.info('Product sign-in needs existing-account confirmation before linking.', { productId });
    return {
      linkRequired: true,
      productId,
      centralUid: identity.centralUid,
      centralCustomToken: await getAuth(centralApp).createCustomToken(identity.centralUid),
    };
  }

  try {
    return {
      ...(await createProductHandoffTokens(productId, integration, identity)),
      ...(provisioningRequired ? { provisioningRequired: true } : {}),
    };
  } catch (error) {
    console.error(`Could not mint custom sign-in token for ${productId}.`, error);
    throw new HttpsError('failed-precondition', 'This product’s Firebase token signing access is not configured yet. Start the sign-in again later.');
  }
});

async function deleteDocumentsForCentralUid(collectionName, uid) {
  const collectionRef = db.collection(collectionName);
  while (true) {
    const snapshot = await collectionRef.where('centralUid', '==', uid).limit(400).get();
    if (snapshot.empty) return;
    const batch = db.batch();
    for (const document of snapshot.docs) batch.delete(document.ref);
    await batch.commit();
    if (snapshot.size < 400) return;
  }
}

async function deleteCentralAccountFirestoreRecords(uid) {
  const userDocument = accountRef(uid);
  const accountSnapshot = await userDocument.get();
  let email = String(accountSnapshot.data()?.email || '').trim().toLowerCase();
  if (!email) {
    try {
      const user = await getAuth(centralApp).getUser(uid);
      email = String(user.email || '').trim().toLowerCase();
    } catch (error) {
      if (error?.code !== 'auth/user-not-found') throw error;
    }
  }

  for (const collectionName of [
    'productAccountLinks',
    'supersededProductAccountLinks',
    'productSignInCodes',
    'credentialMigrationCodes',
  ]) {
    await deleteDocumentsForCentralUid(collectionName, uid);
  }
  if (email) {
    const pendingProductAccountRef = productAccountEmailRef(email);
    const pendingProductAccount = await pendingProductAccountRef.get();
    if (pendingProductAccount.exists) await pendingProductAccountRef.delete();
  }

  // The Firebase Authentication identity is intentionally preserved so it can
  // continue to sign in to separate product accounts. Only Central Firestore
  // data, account links, and Central-owned pending sign-in records are removed.
  await db.recursiveDelete(userDocument);
}

exports.deleteDueBakayiseCentralAccounts = onSchedule({
  schedule: '0 0 * * *',
  timeZone: 'Africa/Johannesburg',
  region: 'us-central1',
  maxInstances: 1,
  timeoutSeconds: 540,
  memory: '512MiB',
}, async () => {
  const cutoff = Timestamp.now();
  let cursor = null;
  let deletedCount = 0;
  let failedCount = 0;

  while (true) {
    let query = db.collection(ACCOUNT_DELETION_COLLECTION)
      .where('scheduledAt', '<=', cutoff)
      .orderBy('scheduledAt')
      .limit(100);
    if (cursor) query = query.startAfter(cursor);
    const page = await query.get();
    if (page.empty) break;
    cursor = page.docs[page.docs.length - 1];

    for (const requestSnapshot of page.docs) {
      const requestRef = requestSnapshot.ref;
      try {
        const uid = await db.runTransaction(async (transaction) => {
          const currentSnapshot = await transaction.get(requestRef);
          if (!currentSnapshot.exists) return '';
          const current = currentSnapshot.data() || {};
          if (current.status !== 'scheduled' && current.status !== 'deleting') return '';
          if (!current.scheduledAt || current.scheduledAt.toMillis() > Date.now()) return '';
          if (current.status === 'scheduled') {
            transaction.update(requestRef, {
              status: 'deleting',
              deletionStartedAt: Timestamp.now(),
              updatedAt: Timestamp.now(),
            });
          }
          return typeof current.uid === 'string' && current.uid ? current.uid : requestRef.id;
        });
        if (!uid) continue;
        await deleteCentralAccountFirestoreRecords(uid);
        await requestRef.delete();
        deletedCount += 1;
      } catch (error) {
        failedCount += 1;
        console.error('A scheduled Bakayise Central account deletion failed and will be retried.', {
          code: typeof error?.code === 'string' ? error.code : 'unknown',
        });
      }
    }

    if (page.size < 100) break;
  }

  if (deletedCount || failedCount) {
    console.info('Completed the daily Bakayise Central account deletion check.', { deletedCount, failedCount });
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

Object.assign(exports, require('./assistantSearch'));
