import { getApps, initializeApp, type FirebaseOptions } from 'firebase/app';
import {
  browserLocalPersistence,
  createUserWithEmailAndPassword,
  EmailAuthProvider,
  getRedirectResult,
  getAuth,
  GoogleAuthProvider,
  linkWithCredential,
  linkWithPopup,
  linkWithRedirect,
  onAuthStateChanged,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
  sendEmailVerification,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { getFunctions, httpsCallable } from 'firebase/functions';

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
const functionsRegion = import.meta.env.VITE_FIREBASE_FUNCTIONS_REGION?.trim() || 'us-central1';

function getConfiguredApp() {
  const required = [firebaseConfig.apiKey, firebaseConfig.authDomain, firebaseConfig.projectId, firebaseConfig.appId];
  if (required.some((value) => typeof value !== 'string' || !value.trim())) {
    throw new Error('Bakayise account sign-in is not configured on this website yet.');
  }

  return getApps().find((candidate) => candidate.name === ACCOUNT_APP_NAME)
    ?? initializeApp(firebaseConfig, ACCOUNT_APP_NAME);
}

function preferGoogleRedirect() {
  return typeof navigator !== 'undefined' && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
}

export interface BakayiseAccountIdentity {
  uid: string;
  displayName: string;
  email: string;
  emailVerified: boolean;
  photoURL: string | null;
  providers: string[];
}

export interface BakayiseAccountSummary {
  enabledProducts: string[];
  productUids: Record<string, string>;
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

export async function initializeBakayiseAccountClient() {
  const app = getConfiguredApp();
  const auth = getAuth(app);
  await setPersistence(auth, browserLocalPersistence);
  const functions = getFunctions(app, functionsRegion);
  const getSummary = httpsCallable<Record<string, never>, BakayiseAccountSummary>(functions, 'getAccountSummary');
  const enable = httpsCallable<{ productId: string }, BakayiseAccountSummary>(functions, 'enableProduct');
  const beginProductSignIn = httpsCallable<{ productId: string; state: string }, { redirectUrl: string }>(functions, 'beginProductSignIn');
  const completeProductLink = httpsCallable<{ linkCode: string }, { productId: string }>(functions, 'completeProductLink');

  return {
    consumeRedirectResult: async () => {
      await getRedirectResult(auth);
    },
    observe: (onNext: (identity: BakayiseAccountIdentity | null) => void, onError: (error: unknown) => void) =>
      onAuthStateChanged(auth, (user) => onNext(toIdentity(user)), onError),
    signInWithEmail: async (email: string, password: string) => {
      await signInWithEmailAndPassword(auth, email.trim(), password);
    },
    createWithEmail: async (displayName: string, email: string, password: string) => {
      const credential = await createUserWithEmailAndPassword(auth, email.trim(), password);
      const name = displayName.trim();
      if (name) await updateProfile(credential.user, { displayName: name });
      await sendEmailVerification(credential.user);
    },
    signInWithGoogle: async () => {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      if (preferGoogleRedirect()) await signInWithRedirect(auth, provider);
      else await signInWithPopup(auth, provider);
    },
    linkGoogle: async () => {
      const user = auth.currentUser;
      if (!user) throw new Error('Sign in before linking another sign-in method.');
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      if (preferGoogleRedirect()) await linkWithRedirect(user, provider);
      else await linkWithPopup(user, provider);
    },
    linkEmailPassword: async (email: string, password: string) => {
      const user = auth.currentUser;
      if (!user) throw new Error('Sign in before linking another sign-in method.');
      const credential = EmailAuthProvider.credential(email.trim(), password);
      const result = await linkWithCredential(user, credential);
      await sendEmailVerification(result.user);
    },
    reauthenticate: async (method: 'google' | 'password', password = '') => {
      const user = auth.currentUser;
      if (!user) throw new Error('Sign in to Bakayise before confirming your identity.');
      if (method === 'google') {
        await reauthenticateWithPopup(user, new GoogleAuthProvider());
        return;
      }
      if (!user.email || !password) throw new Error('Enter your Bakayise password to confirm this account link.');
      await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, password));
    },
    sendVerification: async () => {
      if (!auth.currentUser) throw new Error('Sign in before requesting email verification.');
      await sendEmailVerification(auth.currentUser);
    },
    sendPasswordReset: async (email: string) => {
      await sendPasswordResetEmail(auth, email.trim());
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
    getSummary: async () => (await getSummary({})).data,
    enableProduct: async (productId: string) => (await enable({ productId })).data,
    beginProductSignIn: async (productId: string, state: string) => {
      const result = await beginProductSignIn({ productId, state });
      window.location.assign(result.data.redirectUrl);
    },
    completeProductLink: async (linkCode: string) => (await completeProductLink({ linkCode })).data,
  };
}

const ERROR_MESSAGES: Record<string, string> = {
  'auth/invalid-credential': 'That email and password did not match. Check them and try again.',
  'auth/invalid-email': 'Enter a valid email address.',
  'auth/email-already-in-use': 'An account already uses this email. Sign in with its existing method, then connect another method from your account page.',
  'auth/weak-password': 'Choose a password with at least 6 characters.',
  'auth/account-exists-with-different-credential': 'This email already has another sign-in method. Sign in with that method first, then connect Google from your account page.',
  'auth/credential-already-in-use': 'This sign-in method is already linked to another Bakayise account. Sign in to that account; do not create a second identity.',
  'auth/popup-blocked': 'Your browser blocked the Google sign-in window. Allow pop-ups for bakayise.com and try again.',
  'auth/popup-closed-by-user': 'The Google sign-in window closed before sign-in finished.',
  'auth/unauthorized-domain': 'This website is not yet listed as an authorized domain in Firebase Authentication.',
  'auth/operation-not-allowed': 'This sign-in method is not enabled yet. Enable Email/Password and Google in Firebase Authentication.',
  'auth/network-request-failed': 'We could not reach Firebase. Check your connection and try again.',
  'functions/failed-precondition': 'This product’s Bakayise sign-in connection is not configured yet. Please try again later.',
  'functions/not-found': 'We could not find that product or account-link request.',
  'functions/permission-denied': 'This request could not be verified. Sign in again or contact support.',
  'functions/already-exists': 'This product account is already linked to a different Bakayise identity. The accounts were not combined.',
};

export function getBakayiseAuthErrorMessage(error: unknown): string {
  if (error instanceof Error && !('code' in error)) return error.message;
  const code = typeof error === 'object' && error && 'code' in error
    ? String((error as { code?: unknown }).code || '')
    : '';
  return ERROR_MESSAGES[code] || 'We could not complete that request. Please try again or contact Bakayise support.';
}
