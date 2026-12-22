import { getApps, initializeApp, type FirebaseOptions } from 'firebase/app';
import {
  browserLocalPersistence,
  createUserWithEmailAndPassword,
  getRedirectResult,
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  setPersistence,
  signInWithCustomToken,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updatePassword,
  updateProfile,
  type User,
} from 'firebase/auth';
import { getFunctions, httpsCallable } from 'firebase/functions';
import { doc, getDoc, getFirestore } from 'firebase/firestore';
import { resolveAccountAuthDomain } from './accountAuthDomain.js';

const firebaseConfig: FirebaseOptions = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID,
};

const ACCOUNT_APP_NAME = 'bakayise-account-hub';
const ACCOUNT_SESSION_PREFIX = 'bakayise-account-session-';
const ACCOUNT_SESSIONS_STORAGE_KEY = 'bakayise-account-sessions-v1';
const ACTIVE_ACCOUNT_SESSION_KEY = 'bakayise-active-account-session-v1';
const functionsRegion = import.meta.env.VITE_FIREBASE_FUNCTIONS_REGION?.trim() || 'us-central1';

function normalizeSessionId(sessionId: string | undefined): string {
  if (!sessionId || sessionId === 'primary') return 'primary';
  if (!/^[A-Za-z0-9_-]{12,80}$/.test(sessionId)) throw new Error('This Bakayise account session is invalid.');
  return sessionId;
}

function accountAppName(sessionId: string): string {
  return sessionId === 'primary' ? ACCOUNT_APP_NAME : `${ACCOUNT_SESSION_PREFIX}${sessionId}`;
}

function readRegisteredSessionIds(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const value = JSON.parse(window.localStorage.getItem(ACCOUNT_SESSIONS_STORAGE_KEY) || '[]');
    if (!Array.isArray(value)) return [];
    return [...new Set(value.filter((item): item is string => typeof item === 'string' && /^[A-Za-z0-9_-]{12,80}$/.test(item)))].slice(0, 20);
  } catch {
    return [];
  }
}

function writeRegisteredSessionIds(sessionIds: string[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(ACCOUNT_SESSIONS_STORAGE_KEY, JSON.stringify([...new Set(sessionIds)]));
  } catch {
    // Firebase Auth owns the credentials. This small index only helps the UI
    // find saved sessions and must not prevent sign-in when storage is blocked.
  }
}

export function getActiveBakayiseAccountSessionId(): string {
  if (typeof window === 'undefined') return 'primary';
  try { return normalizeSessionId(window.localStorage.getItem(ACTIVE_ACCOUNT_SESSION_KEY) || 'primary'); } catch { return 'primary'; }
}

export function setActiveBakayiseAccountSessionId(sessionId: string): void {
  const normalized = normalizeSessionId(sessionId);
  if (typeof window === 'undefined') return;
  try { window.localStorage.setItem(ACTIVE_ACCOUNT_SESSION_KEY, normalized); } catch { /* Auth remains functional if storage is restricted. */ }
}

function rememberSessionId(sessionId: string): void {
  setActiveBakayiseAccountSessionId(sessionId);
  if (sessionId === 'primary') return;
  const sessionIds = readRegisteredSessionIds();
  if (!sessionIds.includes(sessionId) && sessionIds.length >= 20) return;
  writeRegisteredSessionIds([...sessionIds, sessionId]);
}

export interface BakayiseAccountSession {
  sessionId: string;
  identity: BakayiseAccountIdentity;
}

export function createBakayiseAccountSessionId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return `${Date.now().toString(36)}_${Math.random().toString(36).slice(2)}_${Math.random().toString(36).slice(2)}`;
}

export function forgetBakayiseAccountSession(sessionId: string): void {
  const normalized = normalizeSessionId(sessionId);
  if (normalized === 'primary') return;
  writeRegisteredSessionIds(readRegisteredSessionIds().filter((candidate) => candidate !== normalized));
}

function getConfiguredApp(sessionId: string) {
  const required = [firebaseConfig.apiKey, firebaseConfig.authDomain, firebaseConfig.projectId, firebaseConfig.appId];
  if (required.some((value) => typeof value !== 'string' || !value.trim())) {
    throw new Error('Shared account access is not configured on this website yet.');
  }

  const accountConfig = {
    ...firebaseConfig,
    authDomain: resolveAccountAuthDomain(firebaseConfig.projectId || '', firebaseConfig.authDomain || ''),
  };
  const appName = accountAppName(sessionId);
  return getApps().find((candidate) => candidate.name === appName)
    ?? initializeApp(accountConfig, appName);
}

export interface BakayiseAccountIdentity {
  uid: string;
  displayName: string;
  email: string;
  emailVerified: boolean;
  photoURL: string | null;
  providers: string[];
}

function toIdentity(user: User | null): BakayiseAccountIdentity | null {
  if (!user) return null;
  return {
    uid: user.uid,
    displayName: user.displayName?.trim() || user.email?.trim() || 'Bakayise account',
    email: user.email?.trim() || '',
    emailVerified: user.emailVerified,
    photoURL: user.photoURL,
    providers: user.providerData.map((provider) => provider.providerId),
  };
}

export async function initializeBakayiseAccountClient(requestedSessionId?: string) {
  const sessionId = normalizeSessionId(requestedSessionId);
  const app = getConfiguredApp(sessionId);
  const auth = getAuth(app);
  await setPersistence(auth, browserLocalPersistence);
  const functions = getFunctions(app, functionsRegion);
  const beginProductSignIn = httpsCallable<{ productId: string; state: string; origin: string; intent: 'signin' | 'signup' }, { redirectUrl: string }>(functions, 'beginProductSignIn');
  const beginCredentialMigration = httpsCallable<{ productId: string; state: string; origin: string }, { redirectUrl: string }>(functions, 'beginBakayiseCredentialMigration');
  const exchangeCredentialMigration = httpsCallable<{ code: string; state: string }, { centralCustomToken: string; centralUid: string; email: string }>(functions, 'exchangeBakayiseCredentialMigration');
  const completeCredentialMigration = httpsCallable<{ code: string }, { callbackUrl: string }>(functions, 'completeBakayiseCredentialMigration');
  const updateAccountProfile = httpsCallable<{ displayName: string; phoneNumber: string }, { displayName: string; phoneNumber: string }>(functions, 'updateBakayiseAccountProfile');
  const getAccountDeletionStatus = httpsCallable<Record<string, never>, { status: 'none' | 'scheduled' | 'deleting'; requestedAt: string | null; scheduledAt: string | null }>(functions, 'getBakayiseAccountDeletionStatus');
  const requestAccountDeletion = httpsCallable<Record<string, never>, { status: 'scheduled'; requestedAt: string | null; scheduledAt: string | null }>(functions, 'requestBakayiseAccountDeletion');
  const cancelAccountDeletion = httpsCallable<Record<string, never>, { status: 'none'; cancelled: boolean }>(functions, 'cancelBakayiseAccountDeletion');

  return {
    sessionId,
    consumeRedirectResult: async () => {
      const redirectResult = await getRedirectResult(auth);
      await auth.authStateReady();
      return toIdentity(redirectResult?.user || auth.currentUser);
    },
    observe: (onNext: (identity: BakayiseAccountIdentity | null) => void, onError: (error: unknown) => void) =>
      onAuthStateChanged(auth, (user) => {
        const identity = toIdentity(user);
        if (identity) rememberSessionId(sessionId);
        onNext(identity);
      }, onError),
    signInWithEmail: async (email: string, password: string) => {
      const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
      if (credential.user) rememberSessionId(sessionId);
    },
    createWithEmail: async (displayName: string, email: string, password: string) => {
      const credential = await createUserWithEmailAndPassword(auth, email.trim(), password);
      const name = displayName.trim();
      if (name) await updateProfile(credential.user, { displayName: name });
      await sendEmailVerification(credential.user, { url: window.location.href });
      rememberSessionId(sessionId);
    },
    signInWithGoogle: async () => {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      const credential = await signInWithPopup(auth, provider);
      await credential.user.getIdToken(true);
      rememberSessionId(sessionId);
      return toIdentity(credential.user);
    },
    sendPasswordReset: async (email: string) => {
      await sendPasswordResetEmail(auth, email.trim());
    },
    sendVerificationEmail: async () => {
      const user = auth.currentUser;
      if (!user) throw new Error('Sign in to Bakayise before requesting an email verification link.');
      await sendEmailVerification(user);
    },
    refresh: async () => {
      const user = auth.currentUser;
      if (!user) return null;
      await user.reload();
      await user.getIdToken(true);
      return toIdentity(user);
    },
    updateDisplayName: async (displayName: string) => {
      const user = auth.currentUser;
      if (!user) throw new Error('Sign in to Bakayise before updating your profile.');
      const normalizedName = displayName.trim();
      if (!normalizedName || normalizedName.length > 100) throw new Error('Enter a name of 1 to 100 characters.');
      await updateProfile(user, { displayName: normalizedName });
      await user.getIdToken(true);
      return toIdentity(user);
    },
    signOut: async () => {
      await signOut(auth);
    },
    beginProductSignIn: async (productId: string, state: string, origin: string, intent: 'signin' | 'signup') => {
      const result = await beginProductSignIn({ productId, state, origin, intent });
      window.location.assign(result.data.redirectUrl);
    },
    exchangeCredentialMigration: async (code: string, state: string) => {
      const result = await exchangeCredentialMigration({ code, state });
      const credential = await signInWithCustomToken(auth, result.data.centralCustomToken);
      if (credential.user.uid !== result.data.centralUid) {
        await signOut(auth);
        throw new Error('The password migration link returned a different Bakayise account. Start again from Examifying.');
      }
      rememberSessionId(sessionId);
      return toIdentity(credential.user);
    },
    completeCredentialMigration: async (code: string, newPassword: string) => {
      const user = auth.currentUser;
      if (!user) throw new Error('Sign in to Bakayise before setting your password.');
      await updatePassword(user, newPassword);
      await user.getIdToken(true);
      const result = await completeCredentialMigration({ code });
      return result.data.callbackUrl;
    },
    waitForCurrentIdentity: async () => {
      await auth.authStateReady();
      return toIdentity(auth.currentUser);
    },
    getAccountProfile: async () => {
      const user = auth.currentUser;
      if (!user) throw new Error('Sign in to Bakayise before viewing your profile.');
      const snapshot = await getDoc(doc(getFirestore(app), 'accounts', user.uid));
      return snapshot.exists() ? snapshot.data() : null;
    },
    updateAccountProfile: async (displayName: string, phoneNumber: string) => {
      const user = auth.currentUser;
      if (!user) throw new Error('Sign in to Bakayise before updating your profile.');
      const result = await updateAccountProfile({ displayName, phoneNumber });
      await user.reload();
      await user.getIdToken(true);
      const updatedIdentity = toIdentity(user);
      if (!updatedIdentity) throw new Error('Bakayise could not refresh the updated account profile.');
      return { ...updatedIdentity, phoneNumber: result.data.phoneNumber };
    },
    getAccountDeletionStatus: async () => {
      const result = await getAccountDeletionStatus({});
      return result.data;
    },
    requestAccountDeletion: async () => {
      const result = await requestAccountDeletion({});
      return result.data;
    },
    cancelAccountDeletion: async () => {
      const result = await cancelAccountDeletion({});
      return result.data;
    },
    callFunction: async <TResponse = unknown>(name: string, data?: unknown): Promise<TResponse> => {
      if (!/^[A-Za-z][A-Za-z0-9]{2,100}$/.test(name)) throw new Error('That Bakayise action is unavailable.');
      const callable = httpsCallable<unknown, TResponse>(functions, name);
      const result = await callable(data);
      return result.data;
    },
  };
}

export async function callBakayisePublicFunction<TResponse = unknown>(name: string, data?: unknown): Promise<TResponse> {
  if (!/^[A-Za-z][A-Za-z0-9]{2,100}$/.test(name)) throw new Error('That Bakayise action is unavailable.');
  const app = getConfiguredApp(getActiveBakayiseAccountSessionId());
  const callable = httpsCallable<unknown, TResponse>(getFunctions(app, functionsRegion), name);
  const result = await callable(data);
  return result.data;
}

/**
 * Enumerate the accounts registered on this browser and verify each entry
 * against Firebase Auth's own persisted currentUser before showing it.
 * Stored session metadata never acts as authentication evidence.
 */
export async function listBakayiseAccountSessions(): Promise<BakayiseAccountSession[]> {
  const sessionIds = ['primary', ...readRegisteredSessionIds()];
  const sessions = await Promise.all(sessionIds.map(async (sessionId) => {
    try {
      const client = await initializeBakayiseAccountClient(sessionId);
      const identity = await client.waitForCurrentIdentity();
      return identity ? { sessionId, identity } : null;
    } catch {
      return null;
    }
  }));
  return sessions.filter((session): session is BakayiseAccountSession => Boolean(session));
}

const ERROR_MESSAGES: Record<string, string> = {
  'auth/invalid-credential': 'That email and password did not match. Check them and try again.',
  'auth/invalid-email': 'Enter a valid email address.',
  'auth/email-already-in-use': 'An account already uses this email. Sign in with its existing method.',
  'auth/weak-password': 'Choose a password with at least 6 characters.',
  'auth/account-exists-with-different-credential': 'This email already uses a different sign-in method. Sign in with that method instead.',
  'auth/credential-already-in-use': 'This sign-in method is already linked to another Bakayise account. Sign in to that account; do not create a second identity.',
  'auth/popup-blocked': 'Your browser blocked the Google sign-in window. Allow pop-ups for bakayise.com and try again.',
  'auth/popup-closed-by-user': 'The Google sign-in window closed before sign-in finished.',
  'auth/unauthorized-domain': 'This website is not yet listed as an authorized domain in Firebase Authentication.',
  'auth/operation-not-allowed': 'This sign-in method is not enabled yet. Enable Email/Password and Google in Firebase Authentication.',
  'auth/network-request-failed': 'We could not reach Firebase. Check your connection and try again.',
  'functions/failed-precondition': 'This product’s shared account connection is not configured yet. Please try again later.',
  'functions/not-found': 'We could not find that product or account-link request.',
  'functions/permission-denied': 'This request could not be verified. Sign in again or contact support.',
  'functions/already-exists': 'This product account is already linked to a different Bakayise identity. The accounts were not combined.',
};

export function getBakayiseAuthErrorMessage(error: unknown): string {
  if (error instanceof Error && !('code' in error)) return error.message;
  const code = typeof error === 'object' && error && 'code' in error
    ? String((error as { code?: unknown }).code || '')
    : '';
  const message = error instanceof Error ? error.message : '';
  if (message.toLowerCase().includes('password migration')) return message;
  if (message.includes('Sign in again to confirm your identity')) return 'For security, sign in to your Bakayise account again before requesting deletion.';
  if (message.includes('Central account deletion has started')) return 'Central account deletion has already started and can no longer be cancelled. Contact Bakayise if you need help.';
  if (code === 'functions/failed-precondition' && message.includes('not connected to an existing account for this product')) {
    return 'This shared account is not connected to an existing product account yet. Sign in to that product with your existing account once; it will connect automatically. If you are new to this product, choose its account creation option.';
  }
  return ERROR_MESSAGES[code] || 'We could not complete that request. Please try again or contact Bakayise support.';
}
