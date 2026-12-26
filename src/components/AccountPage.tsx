import { useEffect, useRef, useState, type FC, type FormEvent } from 'react';
import { Check, LoaderCircle, UserRound } from 'lucide-react';
import type { BakayiseAccountIdentity } from '../lib/bakayiseAuth';

type AccountClient = Awaited<ReturnType<typeof import('../lib/bakayiseAuth').initializeBakayiseAccountClient>>;
type PageStatus = 'loading' | 'signed-out' | 'signed-in' | 'choose-account' | 'unavailable';
type FormMode = 'sign-in' | 'sign-up' | 'reset';
type CredentialMigration = { code: string; state: string; uid: string; createdAt: number };
type AccountDeletionStatus = { status: 'none' | 'scheduled' | 'deleting'; requestedAt: string | null; scheduledAt: string | null };

const PRODUCT_LABELS: Record<string, string> = {
  'bakayise-assistant': 'Bakayise Assistant',
  'bakayise-budget': 'Ndarama',
  'bakayise-examifying': 'Examifying',
  'bakayise-konnector': 'Konnector',
  'bakayise-uncedo': 'Uncedo',
  'bakayise-uncedo-admin': 'Uncedo',
  'bakayise-uncedo-helpers': 'Uncedo',
};

const CREDENTIAL_MIGRATION_SESSION_KEY = 'bakayise-credential-migration';
const ACCOUNT_RETURN_ORIGINS = new Set([
  'https://bakayise.com',
  'https://www.bakayise.com',
  'https://ndarama.bakayise.com',
  'https://bakayise-ndarama.web.app',
  'https://bakayise-ndarama.firebaseapp.com',
  'https://konnector.bakayise.com',
  'https://admin.konnector.bakayise.com',
  'https://bakayise-konnector.web.app',
  'https://bakayise-konnector.firebaseapp.com',
  'https://bakayise-konnector-admin.web.app',
  'https://bakayise-konnector-admin.firebaseapp.com',
]);

function readSafeAccountReturnUrl(raw: string): string {
  if (!raw || raw.length > 2048) return '';
  try {
    const url = new URL(raw);
    if (url.protocol !== 'https:' || !ACCOUNT_RETURN_ORIGINS.has(url.origin) || url.username || url.password) return '';
    if (url.pathname.startsWith('/auth/bakayise/')) return '';
    return url.toString();
  } catch {
    return '';
  }
}

const fieldClass = 'mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-3 text-sm text-[#0F1B24] shadow-sm focus:border-[#008B99] focus:outline-none focus:ring-2 focus:ring-[#008B99]/20';
const primaryButtonClass = 'inline-flex w-full justify-center items-center gap-2 rounded-lg bg-[#0F1B24] px-5 py-3 text-sm font-semibold text-white hover:bg-[#084C61] disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#008B99] focus-visible:ring-offset-2';
const secondaryButtonClass = 'inline-flex w-full justify-center items-center gap-2 rounded-lg border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-[#0F1B24] hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#008B99] focus-visible:ring-offset-2';

function readQuery(name: string) {
  if (typeof window === 'undefined') return '';
  return new URLSearchParams(window.location.search).get(name) || '';
}

export const AccountPage: FC = () => {
  const [status, setStatus] = useState<PageStatus>('loading');
  const [identity, setIdentity] = useState<BakayiseAccountIdentity | null>(null);
  const [client, setClient] = useState<AccountClient | null>(null);
  const [accountSessions, setAccountSessions] = useState<Array<{ sessionId: string; identity: BakayiseAccountIdentity }>>([]);
  const [showAccountChooser, setShowAccountChooser] = useState(false);
  const [addingAccount, setAddingAccount] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [notice, setNotice] = useState('');
  const [pendingAction, setPendingAction] = useState('');
  const [mode, setMode] = useState<FormMode>(() => readQuery('intent') === 'signup' ? 'sign-up' : 'sign-in');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passwordConfirmation, setPasswordConfirmation] = useState('');
  const [credentialMigration, setCredentialMigration] = useState<CredentialMigration | null>(null);
  const [profileName, setProfileName] = useState('');
  const [profilePhone, setProfilePhone] = useState('');
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileSaving, setProfileSaving] = useState(false);
  const [accountDeletion, setAccountDeletion] = useState<AccountDeletionStatus>({ status: 'none', requestedAt: null, scheduledAt: null });
  const [accountDeletionLoading, setAccountDeletionLoading] = useState(false);
  const [confirmAccountDeletion, setConfirmAccountDeletion] = useState(false);
  const autoRedirected = useRef(false);
  const requestedProductId = readQuery('product');
  const editProfileIntent = readQuery('edit') === 'profile' || (typeof window !== 'undefined' && window.location.pathname === '/account/profile');
  const returnState = readQuery('state');
  const returnOrigin = readQuery('origin');
  const accountReturnUrl = readSafeAccountReturnUrl(readQuery('returnTo'));
  const migrationFlow = readQuery('migration') === '1';
  const forceAccountChooser = readQuery('switchAccount') === '1' || readQuery('chooseAccount') === '1';
  const activeIntent = mode === 'sign-up' ? 'signup' : 'signin';
  const requestedProductName = PRODUCT_LABELS[requestedProductId] || '';

  useEffect(() => {
    if (status !== 'signed-in' || !identity || !client || requestedProductId) return;
    let disposed = false;
    setProfileLoading(true);
    void client.getAccountProfile().then((profile) => {
      if (disposed) return;
      const data = profile || {};
      setProfileName(typeof data.displayName === 'string' && data.displayName.trim() ? data.displayName : identity.displayName || '');
      setProfilePhone(typeof data.phoneNumber === 'string' ? data.phoneNumber : '');
    }).catch(() => {
      if (!disposed) setProfileName(identity.displayName || '');
    }).finally(() => {
      if (!disposed) setProfileLoading(false);
    });
    return () => { disposed = true; };
  }, [client, identity, requestedProductId, status]);

  useEffect(() => {
    if (status !== 'signed-in' || !identity || !client || requestedProductId) return;
    let disposed = false;
    setAccountDeletionLoading(true);
    void client.getAccountDeletionStatus().then((deletion) => {
      if (!disposed) setAccountDeletion(deletion);
    }).catch(() => {
      if (!disposed) setErrorMessage('We could not load your Central account deletion status. Please refresh this page.');
    }).finally(() => {
      if (!disposed) setAccountDeletionLoading(false);
    });
    return () => { disposed = true; };
  }, [client, identity, requestedProductId, status]);

  useEffect(() => {
    let disposed = false;

    void import('../lib/bakayiseAuth').then(async (authModule) => {
      const primaryClient = await authModule.initializeBakayiseAccountClient('primary');
      if (disposed) return;
      let accountClient = primaryClient;
      let knownSessions = await authModule.listBakayiseAccountSessions();
      if (disposed) return;
      try {
        const redirectIdentity = await primaryClient.consumeRedirectResult();
        if (redirectIdentity) {
          knownSessions = await authModule.listBakayiseAccountSessions();
        }
      } catch (error) {
        if (!disposed) setErrorMessage(authModule.getBakayiseAuthErrorMessage(error));
      }
      const migrationCode = readQuery('migrationCode');
      const migrationState = readQuery('state');
      // Product sign-in handoffs also use the `state` query parameter. Only
      // consume it as a password-migration callback when the unique migration
      // code is present; otherwise keep the product handoff URL intact so the
      // verification email can return to the correct product.
      if (migrationCode) {
        window.history.replaceState(window.history.state, '', `${window.location.pathname}${window.location.hash}`);
        if (!migrationCode || !migrationState) {
          sessionStorage.removeItem(CREDENTIAL_MIGRATION_SESSION_KEY);
          if (!disposed) setErrorMessage(`This password setup link is incomplete. Return to ${requestedProductName || 'your product'} and start again.`);
        } else {
          try {
            // A legacy account migration must never replace another Central
            // session already saved in this browser. Complete it in its own
            // Firebase Auth persistence slot.
            const migrationSessionId = authModule.createBakayiseAccountSessionId();
            accountClient = await authModule.initializeBakayiseAccountClient(migrationSessionId);
            const migratedIdentity = await accountClient.exchangeCredentialMigration(migrationCode, migrationState);
            if (!migratedIdentity) throw new Error(`The account identity could not be verified. Start again from ${requestedProductName || 'your product'}.`);
            const pendingMigration = { code: migrationCode, state: migrationState, uid: migratedIdentity.uid, createdAt: Date.now() };
            sessionStorage.setItem(CREDENTIAL_MIGRATION_SESSION_KEY, JSON.stringify(pendingMigration));
            knownSessions = await authModule.listBakayiseAccountSessions();
            if (!disposed) setCredentialMigration(pendingMigration);
          } catch (error) {
            sessionStorage.removeItem(CREDENTIAL_MIGRATION_SESSION_KEY);
            if (!disposed) setErrorMessage(authModule.getBakayiseAuthErrorMessage(error));
          }
        }
      } else {
        try {
          const storedMigration = JSON.parse(sessionStorage.getItem(CREDENTIAL_MIGRATION_SESSION_KEY) || 'null') as CredentialMigration | null;
          const age = Date.now() - Number(storedMigration?.createdAt || 0);
          const migrationSession = storedMigration && knownSessions.find((session) => session.identity.uid === storedMigration.uid);
          if (storedMigration && migrationSession && Number.isFinite(age) && age >= 0 && age <= 15 * 60 * 1000) {
            accountClient = await authModule.initializeBakayiseAccountClient(migrationSession.sessionId);
            if (!disposed) setCredentialMigration(storedMigration);
          } else if (storedMigration) {
            sessionStorage.removeItem(CREDENTIAL_MIGRATION_SESSION_KEY);
          }
        } catch {
          sessionStorage.removeItem(CREDENTIAL_MIGRATION_SESSION_KEY);
        }
      }
      if (disposed) return;
      setAccountSessions(knownSessions);
      const forceMigrationAccount = Boolean(migrationCode || sessionStorage.getItem(CREDENTIAL_MIGRATION_SESSION_KEY));
      const showChooser = !forceMigrationAccount && knownSessions.length > 0
        && (forceAccountChooser || knownSessions.length > 1 || (readQuery('intent') === 'signup' && Boolean(requestedProductId)));
      if (showChooser) {
        setShowAccountChooser(true);
        setIdentity(null);
        setStatus('choose-account');
      } else if (knownSessions.length === 1 && !forceMigrationAccount) {
        accountClient = await authModule.initializeBakayiseAccountClient(knownSessions[0].sessionId);
        authModule.setActiveBakayiseAccountSessionId(knownSessions[0].sessionId);
        setShowAccountChooser(false);
      } else if (!knownSessions.length && !forceMigrationAccount) {
        accountClient = primaryClient;
      }
      setClient(showChooser ? null : accountClient);
      if (accountClient.sessionId !== 'primary' && !forceMigrationAccount) setAddingAccount(true);
    }).catch(() => {
      if (disposed) return;
      setStatus('unavailable');
      setErrorMessage('Shared account access is not configured on this website yet.');
    });

    return () => {
      disposed = true;
    };
  }, []);

  useEffect(() => {
    if (!client) return;
    let disposed = false;
    const unsubscribe = client.observe((nextIdentity) => {
      if (disposed) return;
      setIdentity(nextIdentity);
      if (nextIdentity) {
        setStatus('signed-in');
        setShowAccountChooser(false);
        setAddingAccount(false);
        void import('../lib/bakayiseAuth').then(({ listBakayiseAccountSessions }) => listBakayiseAccountSessions())
          .then((sessions) => { if (!disposed) setAccountSessions(sessions); }).catch(() => {});
        if (requestedProductId && !nextIdentity.emailVerified) {
          void client.refresh().then((refreshedIdentity) => {
            if (disposed || !refreshedIdentity) return;
            setIdentity(refreshedIdentity);
            setStatus('signed-in');
          }).catch(() => {});
        }
      } else if (!showAccountChooser) {
        setStatus('signed-out');
      }
    }, async (error) => {
      if (disposed) return;
      const { getBakayiseAuthErrorMessage } = await import('../lib/bakayiseAuth');
      setErrorMessage(getBakayiseAuthErrorMessage(error));
      setStatus('signed-out');
    });
    return () => { disposed = true; unsubscribe(); };
  }, [client, requestedProductId, showAccountChooser]);

  useEffect(() => {
    if (status !== 'signed-in' || !identity || !client || !requestedProductId || autoRedirected.current) return;
    if (!/^[A-Za-z0-9_-]{16,200}$/.test(returnState)) {
      setErrorMessage('This product sent an invalid or expired sign-in request. Return to the product and try again.');
      return;
    }
    if (!identity.emailVerified) {
      setErrorMessage('Verify your Bakayise email address, then return to the product to continue.');
      return;
    }
    autoRedirected.current = true;
    setErrorMessage('');
    setPendingAction('product-sign-in');
    void client.beginProductSignIn(requestedProductId, returnState, returnOrigin, activeIntent).catch(async (error) => {
      const { getBakayiseAuthErrorMessage } = await import('../lib/bakayiseAuth');
      setErrorMessage(getBakayiseAuthErrorMessage(error));
      setPendingAction('');
      autoRedirected.current = false;
    });
  }, [activeIntent, client, identity, requestedProductId, returnOrigin, returnState, status]);

  const runAction = async (action: string, callback: () => Promise<unknown>) => {
    setErrorMessage('');
    setNotice('');
    setPendingAction(action);
    try {
      await callback();
    } catch (error) {
      const { getBakayiseAuthErrorMessage } = await import('../lib/bakayiseAuth');
      setErrorMessage(getBakayiseAuthErrorMessage(error));
    } finally {
      setPendingAction('');
    }
  };

  const selectAccount = (sessionId: string) => runAction('select-account', async () => {
    const authModule = await import('../lib/bakayiseAuth');
    const selectedClient = await authModule.initializeBakayiseAccountClient(sessionId);
    const selectedIdentity = await selectedClient.waitForCurrentIdentity();
    if (!selectedIdentity) throw new Error('That Bakayise account is no longer signed in on this device.');
    authModule.setActiveBakayiseAccountSessionId(sessionId);
    setClient(selectedClient);
    setIdentity(selectedIdentity);
    setShowAccountChooser(false);
    setAddingAccount(false);
    setStatus('signed-in');
    if (accountReturnUrl) window.setTimeout(() => window.location.assign(accountReturnUrl), 500);
  });

  const addAccount = (nextMode: 'sign-in' | 'sign-up') => runAction('add-account', async () => {
    const authModule = await import('../lib/bakayiseAuth');
    const sessionId = authModule.createBakayiseAccountSessionId();
    const newClient = await authModule.initializeBakayiseAccountClient(sessionId);
    setIdentity(null);
    setClient(newClient);
    setShowAccountChooser(false);
    setAddingAccount(true);
    setMode(nextMode);
    setStatus('signed-out');
    setErrorMessage('');
    setNotice('');
  });

  const returnToAccountChooser = () => {
    setErrorMessage('');
    setNotice('');
    setIdentity(null);
    setClient(null);
    setAddingAccount(false);
    setShowAccountChooser(true);
    setStatus('choose-account');
  };

  const submitEmailForm = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!client) return;
    setErrorMessage('');
    setNotice('');
    setPendingAction(mode);
    try {
      if (mode === 'sign-up') {
        await client.createWithEmail(name, email, password);
        setNotice(accountReturnUrl ? 'Your account is ready. Returning to Bakayise…' : 'Account created. Check your inbox to verify your email address.');
        if (accountReturnUrl) window.setTimeout(() => window.location.assign(accountReturnUrl), 700);
      } else if (mode === 'reset') {
        await client.sendPasswordReset(email);
        setNotice('Password reset instructions have been sent if an account exists for that email.');
      } else {
        await client.signInWithEmail(email, password);
        if (accountReturnUrl) {
          setNotice('Signed in. Returning to Bakayise…');
          window.setTimeout(() => window.location.assign(accountReturnUrl), 500);
        }
      }
    } catch (error) {
      const { getBakayiseAuthErrorMessage } = await import('../lib/bakayiseAuth');
      setErrorMessage(getBakayiseAuthErrorMessage(error));
    } finally {
      setPendingAction('');
    }
  };

  const submitCredentialMigration = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!client || !credentialMigration) return;
    setErrorMessage('');
    setNotice('');
    if (password.length < 8) {
      setErrorMessage('Choose a password with at least 8 characters.');
      return;
    }
    if (password !== passwordConfirmation) {
      setErrorMessage('The passwords do not match.');
      return;
    }
    setPendingAction('credential-migration');
    try {
      const callbackUrl = await client.completeCredentialMigration(credentialMigration.code, password);
      sessionStorage.removeItem(CREDENTIAL_MIGRATION_SESSION_KEY);
      setNotice(`Your Bakayise password is set. Returning you to ${requestedProductName || 'your product'}…`);
      window.setTimeout(() => window.location.assign(callbackUrl), 700);
    } catch (error) {
      const { getBakayiseAuthErrorMessage } = await import('../lib/bakayiseAuth');
      setErrorMessage(getBakayiseAuthErrorMessage(error));
    } finally {
      setPendingAction('');
    }
  };

  const submitProfile = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!client) return;
    setErrorMessage('');
    setNotice('');
    setProfileSaving(true);
    try {
      const updated = await client.updateAccountProfile(profileName, profilePhone);
      if (updated) setIdentity(updated);
      setNotice(accountReturnUrl
        ? 'Your Bakayise profile has been updated. Returning to Konnector…'
        : 'Your Bakayise profile has been updated. Connected products will use these details.');
      if (accountReturnUrl) window.setTimeout(() => window.location.assign(accountReturnUrl), 700);
    } catch (error) {
      const { getBakayiseAuthErrorMessage } = await import('../lib/bakayiseAuth');
      setErrorMessage(getBakayiseAuthErrorMessage(error));
    } finally {
      setProfileSaving(false);
    }
  };

  const beginGoogleSignIn = () => runAction('google', async () => {
    const googleIdentity = await client!.signInWithGoogle();
    // The popup returns the verified identity to this page on both mobile and
    // desktop, avoiding the cross-domain redirect result handoff on mobile.
    if (googleIdentity) {
      setIdentity(googleIdentity);
      setStatus('signed-in');
      if (accountReturnUrl) {
        setNotice('Signed in. Returning to Bakayise…');
        window.setTimeout(() => window.location.assign(accountReturnUrl), 500);
      }
    }
  });
  const signOut = () => runAction('sign-out', async () => {
    const activeClient = client;
    if (!activeClient) return;
    await activeClient.signOut();
    const authModule = await import('../lib/bakayiseAuth');
    authModule.forgetBakayiseAccountSession(activeClient.sessionId);
    const remainingSessions = await authModule.listBakayiseAccountSessions();
    setAccountSessions(remainingSessions);
    setIdentity(null);
    setMode('sign-in');
    setAddingAccount(false);
    if (remainingSessions.length) {
      setClient(null);
      setShowAccountChooser(true);
      setStatus('choose-account');
    } else {
      setShowAccountChooser(false);
      setStatus('signed-out');
    }
  });

  const requestCentralAccountDeletion = () => runAction('account-deletion', async () => {
    if (!client) return;
    const deletion = await client.requestAccountDeletion();
    setAccountDeletion(deletion);
    setConfirmAccountDeletion(false);
    const scheduledLabel = deletion.scheduledAt
      ? new Date(deletion.scheduledAt).toLocaleString('en-ZA', { dateStyle: 'long', timeStyle: 'short' })
      : 'in 30 days';
    setNotice(`Bakayise Central data is scheduled for deletion on ${scheduledLabel}. You can cancel this request before deletion begins.`);
  });

  const cancelCentralAccountDeletion = () => runAction('cancel-account-deletion', async () => {
    if (!client) return;
    const result = await client.cancelAccountDeletion();
    setAccountDeletion({ status: result.status, requestedAt: null, scheduledAt: null });
    setNotice(result.cancelled
      ? 'Your Bakayise Central deletion request was cancelled. If your Plus plan has already ended, you can subscribe again from the subscription page.'
      : 'There is no pending Bakayise Central deletion request to cancel.');
  });

  const title = credentialMigration ? 'Set your Bakayise password'
    : status === 'choose-account' ? 'Choose a Bakayise account'
    : status === 'signed-in' && !requestedProductId ? (editProfileIntent ? 'Edit your Bakayise profile' : 'Your Bakayise profile')
    : mode === 'sign-in'
      ? migrationFlow && requestedProductName ? `Connect your ${requestedProductName} account`
        : requestedProductName ? `Sign in to ${requestedProductName} with your Bakayise account` : 'Sign in to your Bakayise account'
      : mode === 'sign-up'
        ? migrationFlow && requestedProductName ? `Create a Bakayise account to keep your ${requestedProductName} profile`
          : requestedProductName ? `Create a Bakayise account to use ${requestedProductName}` : 'Create your Bakayise account'
        : 'Reset your password';

  return (
    <main className="min-h-screen bg-[#FAFAFA] px-5 py-10 text-[#0F1B24] sm:grid sm:place-items-center">
      <section aria-labelledby="account-title" className="mx-auto w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="mb-7 text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#007A87]">Bakayise account</p>
          <h1 id="account-title" className="mt-2 font-display text-2xl font-bold tracking-tight">{title}</h1>
          {status === 'choose-account'
            ? <p className="mt-3 text-sm leading-6 text-slate-600">Choose an account already signed in on this device, or add another account. Each account stays separate.</p>
            : status === 'signed-in' && !requestedProductId
            ? <p className="mt-3 text-sm leading-6 text-slate-600">Your name and phone number are shared with connected Bakayise products. Your sign-in email stays managed by your authentication provider.</p>
            : credentialMigration
            ? <p className="mt-3 text-sm leading-6 text-slate-600">Finish connecting your existing {requestedProductName || 'product'} account to your Bakayise account.</p>
            : mode !== 'reset' && (migrationFlow
              ? <p className="mt-3 text-sm leading-6 text-slate-600">Your {requestedProductName || 'product'} account already exists. Sign in to Bakayise if you already have an account, or create one and verify its email. We’ll return here to connect your existing profile, access, and records.</p>
              : <p className="mt-3 text-sm leading-6 text-slate-600">This is the shared account used across Bakayise products. Existing signed-in product accounts connect automatically. Use password reset to set a shared password if you have not chosen one yet.</p>)}
          {status === 'loading' && <p role="status" className="mt-2 text-sm text-slate-600">Checking your sign-in…</p>}
          {status === 'unavailable' && <p className="mt-2 text-sm text-slate-600">Sign-in is temporarily unavailable.</p>}
        </div>

        {credentialMigration ? (
          <form onSubmit={(event) => void submitCredentialMigration(event)} className="space-y-5">
            <p className="text-center text-sm leading-6 text-slate-700">
              Your previous {requestedProductName || 'product'} sign-in is connected. Set a Bakayise password once so you can use the same account across Bakayise products.
            </p>
            <p className="text-center text-sm text-slate-700">Account: <strong className="break-all">{identity?.email || 'Verified Bakayise account'}</strong></p>
            <label className="block text-sm font-medium text-slate-700">New Bakayise password
              <input className={fieldClass} type="password" autoComplete="new-password" minLength={8} value={password} onChange={(event) => setPassword(event.target.value)} required />
            </label>
            <label className="block text-sm font-medium text-slate-700">Confirm new password
              <input className={fieldClass} type="password" autoComplete="new-password" minLength={8} value={passwordConfirmation} onChange={(event) => setPasswordConfirmation(event.target.value)} required />
            </label>
            <button type="submit" disabled={!client || pendingAction !== ''} className={primaryButtonClass}>
              {pendingAction === 'credential-migration' ? 'Saving password…' : 'Set Bakayise password'}
            </button>
            <p className="text-center text-xs leading-5 text-slate-500">Your existing {requestedProductName || 'product'} profile and access stay in place. This step does not delete your previous product sign-in.</p>
          </form>
        ) : status === 'choose-account' ? (
          <div className="space-y-3">
            {accountSessions.map((session) => (
              <button key={session.sessionId} type="button" onClick={() => void selectAccount(session.sessionId)} disabled={pendingAction !== ''} className={`${secondaryButtonClass} justify-start text-left`}>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{session.identity.displayName || session.identity.email}</span>
                  <span className="mt-0.5 block truncate text-xs font-normal text-slate-500">{session.identity.email || 'Bakayise account'}{session.identity.emailVerified ? ' · verified' : ' · verification needed'}</span>
                </span>
                {pendingAction === 'select-account' ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <span aria-hidden="true">›</span>}
              </button>
            ))}
            <div className="border-t border-slate-200 pt-4">
              <p className="mb-3 text-center text-xs text-slate-500">Add another account to this device</p>
              <div className="space-y-3">
                <button type="button" onClick={() => void addAccount(readQuery('intent') === 'signup' ? 'sign-up' : 'sign-in')} disabled={pendingAction !== ''} className={primaryButtonClass}>
                  {readQuery('intent') === 'signup' ? 'Create another account' : 'Sign in to another account'}
                </button>
                {readQuery('intent') !== 'signup' && <button type="button" onClick={() => void addAccount('sign-up')} disabled={pendingAction !== ''} className={secondaryButtonClass}>Create another account</button>}
              </div>
            </div>
          </div>
        ) : status === 'signed-in' ? (
          <div className="space-y-5">
            <p className="text-center text-sm text-slate-700">Signed in as <strong className="break-all">{identity?.email || identity?.displayName}</strong></p>
            {pendingAction === 'product-sign-in' && <p role="status" className="text-center text-sm text-slate-600">Continuing to your product…</p>}
            {!requestedProductId && <form onSubmit={(event) => void submitProfile(event)} className="space-y-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div className="flex items-center gap-2"><UserRound className="h-4 w-4 text-[#007A87]" /><h2 className="text-sm font-semibold text-[#0F1B24]">Edit your profile</h2></div>
              {profileLoading ? <p role="status" className="flex items-center gap-2 text-xs text-slate-500"><LoaderCircle className="h-4 w-4 animate-spin" />Loading profile…</p> : <>
                <label className="block text-sm font-medium text-slate-700">Full name
                  <input className={fieldClass} type="text" autoComplete="name" minLength={1} maxLength={100} value={profileName} onChange={(event) => setProfileName(event.target.value)} required />
                </label>
                <label className="block text-sm font-medium text-slate-700">Phone number
                  <input className={fieldClass} type="tel" autoComplete="tel" maxLength={40} value={profilePhone} onChange={(event) => setProfilePhone(event.target.value)} placeholder="Optional" />
                </label>
                <div className="rounded-lg bg-white px-3.5 py-3 text-sm text-slate-600"><span className="block text-xs font-medium text-slate-500">Email address</span>{identity?.email || 'Not available'}</div>
                <button type="submit" disabled={!client || profileSaving || profileLoading} className={primaryButtonClass}>
                  {profileSaving ? <><LoaderCircle className="h-4 w-4 animate-spin" />Saving…</> : <><Check className="h-4 w-4" />Save profile</>}
                </button>
              </>}
            </form>}
            {!identity?.emailVerified && <>
              <p className="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900" role="status">Verify your email address before continuing to a product.</p>
              <button type="button" onClick={() => void runAction('resend-verification', async () => {
                await client?.sendVerificationEmail();
                setNotice('A new verification link has been sent to your email address.');
              })} disabled={pendingAction !== ''} className={secondaryButtonClass}>
                {pendingAction === 'resend-verification' ? 'Sending…' : 'Resend verification email'}
              </button>
              <button type="button" onClick={() => void runAction('refresh-verification', async () => {
                const refreshedIdentity = await client?.refresh();
                if (refreshedIdentity) {
                  setIdentity(refreshedIdentity);
                  setNotice(refreshedIdentity.emailVerified ? 'Your email is verified.' : 'Verification is not confirmed yet. Open the email link, then check again.');
                }
              })} disabled={pendingAction !== ''} className={secondaryButtonClass}>
                {pendingAction === 'refresh-verification' ? 'Checking…' : 'I verified my email'}
              </button>
            </>}
            {!requestedProductId && !credentialMigration && <div className="space-y-3">
              <button type="button" onClick={() => void addAccount('sign-in')} disabled={pendingAction !== ''} className={secondaryButtonClass}>Add another account</button>
              {accountSessions.length > 1 && <button type="button" onClick={returnToAccountChooser} disabled={pendingAction !== ''} className={secondaryButtonClass}>Switch account</button>}
            </div>}
            {!requestedProductId && !credentialMigration && <section className="space-y-3 rounded-xl border border-rose-200 bg-rose-50/70 p-4 text-left">
              <div>
                <h2 className="text-sm font-semibold text-rose-950">Bakayise Central account data</h2>
                <p className="mt-1.5 text-xs leading-5 text-rose-900/85">A deletion request removes your Central profile, saved searches and messages, Central billing records, and Central account links after 30 days. It does not delete your sign-in identity or account data stored by other products. Removing Central links may mean you need to reconnect a product later. An active Plus plan is set to stop renewing.</p>
              </div>
              {accountDeletionLoading ? <p role="status" className="flex items-center gap-2 text-xs text-slate-600"><LoaderCircle className="h-4 w-4 animate-spin" />Checking deletion status…</p>
                : accountDeletion.status === 'scheduled' ? <div className="space-y-2">
                  <p className="text-xs font-medium text-rose-950">Deletion scheduled for {accountDeletion.scheduledAt ? new Date(accountDeletion.scheduledAt).toLocaleString('en-ZA', { dateStyle: 'long', timeStyle: 'short' }) : 'in 30 days'}.</p>
                  <button type="button" onClick={() => void cancelCentralAccountDeletion()} disabled={pendingAction !== ''} className={secondaryButtonClass}>
                    {pendingAction === 'cancel-account-deletion' ? 'Cancelling…' : 'Cancel deletion request'}
                  </button>
                </div> : accountDeletion.status === 'deleting' ? <p role="status" className="text-xs font-medium text-rose-950">Central account deletion is in progress. It can no longer be cancelled; contact Bakayise if you need help.</p>
                  : confirmAccountDeletion ? <div className="space-y-2 rounded-lg border border-rose-200 bg-white p-3">
                    <p className="text-xs leading-5 text-slate-700">Confirm the 30-day deletion request. You can cancel it from this page before deletion starts.</p>
                    <button type="button" onClick={() => void requestCentralAccountDeletion()} disabled={pendingAction !== ''} className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-rose-700 px-4 py-3 text-sm font-semibold text-white hover:bg-rose-800 disabled:cursor-not-allowed disabled:opacity-60">
                      {pendingAction === 'account-deletion' ? <><LoaderCircle className="h-4 w-4 animate-spin" />Scheduling deletion…</> : 'Confirm Central data deletion'}
                    </button>
                    <button type="button" onClick={() => setConfirmAccountDeletion(false)} disabled={pendingAction !== ''} className={secondaryButtonClass}>Keep my Central account</button>
                  </div> : <button type="button" onClick={() => setConfirmAccountDeletion(true)} disabled={pendingAction !== ''} className="inline-flex w-full items-center justify-center rounded-lg border border-rose-300 bg-white px-4 py-3 text-sm font-semibold text-rose-800 hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-60">Request Central data deletion</button>}
            </section>}
            <button type="button" onClick={() => void signOut()} disabled={pendingAction !== ''} className={secondaryButtonClass}>
              {pendingAction === 'sign-out' ? 'Signing out…' : 'Sign out of this account'}
            </button>
          </div>
        ) : (
          <>
            {addingAccount && accountSessions.length > 0 && <button type="button" onClick={returnToAccountChooser} disabled={pendingAction !== ''} className="mb-4 w-full text-center text-sm font-medium text-[#007A87] underline underline-offset-2">Back to saved accounts</button>}
            {mode !== 'reset' && (
              <>
                <button type="button" onClick={() => void beginGoogleSignIn()} disabled={!client || pendingAction !== '' || status === 'loading'} className={secondaryButtonClass}>
                  <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                    <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z" />
                    <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z" />
                    <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z" />
                    <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z" />
                  </svg>
                  {pendingAction === 'google' ? 'Connecting…' : 'Continue with Google'}
                </button>
                <div className="my-5 flex items-center gap-3" aria-hidden="true">
                  <span className="h-px flex-1 bg-slate-200" /><span className="text-xs text-slate-500">or with email</span><span className="h-px flex-1 bg-slate-200" />
                </div>
              </>
            )}

            <form onSubmit={(event) => void submitEmailForm(event)} className="space-y-4">
              {mode === 'sign-up' && <label className="block text-sm font-medium text-slate-700">Full name<input className={fieldClass} type="text" autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} required /></label>}
              <label className="block text-sm font-medium text-slate-700">Email address<input className={fieldClass} type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required /></label>
              {mode !== 'reset' && <label className="block text-sm font-medium text-slate-700">Password<input className={fieldClass} type="password" autoComplete={mode === 'sign-up' ? 'new-password' : 'current-password'} minLength={6} value={password} onChange={(event) => setPassword(event.target.value)} required /></label>}
              {mode === 'sign-in' && <div className="text-right"><button type="button" onClick={() => { setMode('reset'); setErrorMessage(''); setNotice(''); }} className="text-sm font-medium text-[#007A87] underline underline-offset-2">Forgot password?</button></div>}
              <button type="submit" disabled={!client || pendingAction !== '' || status === 'loading'} className={primaryButtonClass}>
                {pendingAction ? 'Please wait…' : mode === 'sign-in' ? 'Sign in' : mode === 'sign-up' ? 'Create account' : 'Send reset link'}
              </button>
            </form>

            {mode !== 'reset' && <p className="mt-5 text-center text-sm text-slate-600">
              {mode === 'sign-in' ? 'New to Bakayise?' : 'Already have an account?'}{' '}
              <button type="button" onClick={() => { setMode(mode === 'sign-in' ? 'sign-up' : 'sign-in'); setErrorMessage(''); setNotice(''); }} className="font-semibold text-[#007A87] underline underline-offset-2">
                {mode === 'sign-in' ? 'Create an account' : 'Sign in'}
              </button>
            </p>}
            {mode === 'reset' && <p className="mt-5 text-center text-sm"><button type="button" onClick={() => { setMode('sign-in'); setErrorMessage(''); setNotice(''); }} className="font-semibold text-[#007A87] underline underline-offset-2">Back to sign in</button></p>}
          </>
        )}

        {errorMessage && <p className="mt-5 rounded-lg bg-rose-50 px-4 py-3 text-sm text-rose-800" role="alert">{errorMessage}</p>}
        {notice && <p className="mt-5 rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-900" role="status">{notice}</p>}
      </section>
    </main>
  );
};
