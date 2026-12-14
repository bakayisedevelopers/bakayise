import { useEffect, useRef, useState, type FC, type FormEvent } from 'react';
import type { BakayiseAccountIdentity } from '../lib/bakayiseAuth';

type AccountClient = Awaited<ReturnType<typeof import('../lib/bakayiseAuth').initializeBakayiseAccountClient>>;
type PageStatus = 'loading' | 'signed-out' | 'signed-in' | 'unavailable';
type FormMode = 'sign-in' | 'sign-up' | 'reset';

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
  const [errorMessage, setErrorMessage] = useState('');
  const [notice, setNotice] = useState('');
  const [pendingAction, setPendingAction] = useState('');
  const [mode, setMode] = useState<FormMode>('sign-in');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const autoRedirected = useRef(false);
  const requestedProductId = readQuery('product');
  const returnState = readQuery('state');
  const returnOrigin = readQuery('origin');
  const requestedIntent = readQuery('intent') === 'signup' ? 'signup' : 'signin';

  useEffect(() => {
    let disposed = false;
    let unsubscribe: (() => void) | undefined;

    void import('../lib/bakayiseAuth').then(async (authModule) => {
      const accountClient = await authModule.initializeBakayiseAccountClient();
      if (disposed) return;
      setClient(accountClient);
      try {
        await accountClient.consumeRedirectResult();
      } catch (error) {
        if (!disposed) setErrorMessage(authModule.getBakayiseAuthErrorMessage(error));
      }
      if (disposed) return;
      unsubscribe = accountClient.observe((nextIdentity) => {
        if (disposed) return;
        setIdentity(nextIdentity);
        setStatus(nextIdentity ? 'signed-in' : 'signed-out');
      }, (error) => {
        if (disposed) return;
        setErrorMessage(authModule.getBakayiseAuthErrorMessage(error));
        setStatus('signed-out');
      });
    }).catch(() => {
      if (disposed) return;
      setStatus('unavailable');
      setErrorMessage('Shared account access is not configured on this website yet.');
    });

    return () => {
      disposed = true;
      unsubscribe?.();
    };
  }, []);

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
    void client.beginProductSignIn(requestedProductId, returnState, returnOrigin, requestedIntent).catch(async (error) => {
      const { getBakayiseAuthErrorMessage } = await import('../lib/bakayiseAuth');
      setErrorMessage(getBakayiseAuthErrorMessage(error));
      setPendingAction('');
      autoRedirected.current = false;
    });
  }, [client, identity, requestedIntent, requestedProductId, returnOrigin, returnState, status]);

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

  const submitEmailForm = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!client) return;
    setErrorMessage('');
    setNotice('');
    setPendingAction(mode);
    try {
      if (mode === 'sign-up') {
        await client.createWithEmail(name, email, password);
        setNotice('Account created. Check your inbox to verify your email address.');
      } else if (mode === 'reset') {
        await client.sendPasswordReset(email);
        setNotice('Password reset instructions have been sent if an account exists for that email.');
      } else {
        await client.signInWithEmail(email, password);
      }
    } catch (error) {
      const { getBakayiseAuthErrorMessage } = await import('../lib/bakayiseAuth');
      setErrorMessage(getBakayiseAuthErrorMessage(error));
    } finally {
      setPendingAction('');
    }
  };

  const beginGoogleSignIn = () => runAction('google', () => client!.signInWithGoogle());
  const signOut = () => runAction('sign-out', async () => {
    await client?.signOut();
    setIdentity(null);
    setMode('sign-in');
  });

  const title = mode === 'sign-in' ? 'Sign in to Bakayise' : mode === 'sign-up' ? 'Create your Bakayise account' : 'Reset your password';

  return (
    <main className="min-h-screen bg-[#FAFAFA] px-5 py-10 text-[#0F1B24] sm:grid sm:place-items-center">
      <section aria-labelledby="account-title" className="mx-auto w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="mb-7 text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#007A87]">Bakayise account</p>
          <h1 id="account-title" className="mt-2 font-display text-2xl font-bold tracking-tight">{title}</h1>
          {mode !== 'reset' && <p className="mt-3 text-sm leading-6 text-slate-600">This is the shared account used across Bakayise products. Existing signed-in product accounts connect automatically. Use password reset to set a shared password if you have not chosen one yet.</p>}
          {status === 'loading' && <p role="status" className="mt-2 text-sm text-slate-600">Checking your sign-in…</p>}
          {status === 'unavailable' && <p className="mt-2 text-sm text-slate-600">Sign-in is temporarily unavailable.</p>}
        </div>

        {status === 'signed-in' ? (
          <div className="space-y-5">
            <p className="text-center text-sm text-slate-700">Signed in as <strong className="break-all">{identity?.email || identity?.displayName}</strong></p>
            {pendingAction === 'product-sign-in' && <p role="status" className="text-center text-sm text-slate-600">Continuing to your product…</p>}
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
            <button type="button" onClick={() => void signOut()} disabled={pendingAction !== ''} className={secondaryButtonClass}>
              {pendingAction === 'sign-out' ? 'Signing out…' : 'Sign out'}
            </button>
          </div>
        ) : (
          <>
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
