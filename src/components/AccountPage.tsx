import { useCallback, useEffect, useMemo, useRef, useState, type FC, type PropsWithChildren, type FormEvent } from 'react';
import { ArrowUpRight, CircleUserRound, KeyRound, Link2, LogOut, ShieldCheck } from 'lucide-react';
import { Footer } from './Footer';
import { Navbar } from './Navbar';
import { BAKAYISE_PRODUCTS } from '../data/products';
import type { BakayiseAccountIdentity, BakayiseAccountSummary } from '../lib/bakayiseAuth';

type AccountClient = Awaited<ReturnType<typeof import('../lib/bakayiseAuth').initializeBakayiseAccountClient>>;
type PageStatus = 'loading' | 'signed-out' | 'signed-in' | 'unavailable';
type FormMode = 'sign-in' | 'sign-up';

const PageFrame: FC<PropsWithChildren> = ({ children }) => (
  <div className="min-h-screen flex flex-col bg-[#FAFAFA] text-[#0F1B24]">
    <Navbar />
    <main className="flex-1">{children}</main>
    <Footer />
  </div>
);

const Control = ({ label, type = 'text', value, onChange, autoComplete, required = true }: {
  label: string;
  type?: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete?: string;
  required?: boolean;
}) => (
  <label className="block text-sm font-medium text-slate-700">
    {label}
    <input
      type={type}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      autoComplete={autoComplete}
      required={required}
      className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-3 text-sm text-[#0F1B24] shadow-sm focus:border-[#008B99] focus:outline-none focus:ring-2 focus:ring-[#008B99]/20"
    />
  </label>
);

const PrimaryButtonClass = 'inline-flex justify-center items-center gap-2 px-5 py-3 rounded-lg bg-[#0F1B24] text-white text-sm font-semibold hover:bg-[#084C61] disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#008B99] focus-visible:ring-offset-2';
const SecondaryButtonClass = 'inline-flex justify-center items-center gap-2 px-5 py-3 rounded-lg border border-slate-300 text-[#0F1B24] text-sm font-semibold hover:bg-slate-50 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#008B99] focus-visible:ring-offset-2';

function readLinkCode() {
  if (typeof window === 'undefined' || !window.location.hash) return '';
  return new URLSearchParams(window.location.hash.slice(1)).get('linkCode')?.trim() || '';
}

function readQuery(name: string) {
  if (typeof window === 'undefined') return '';
  return new URLSearchParams(window.location.search).get(name) || '';
}

export const AccountPage: FC = () => {
  const [status, setStatus] = useState<PageStatus>('loading');
  const [identity, setIdentity] = useState<BakayiseAccountIdentity | null>(null);
  const [summary, setSummary] = useState<BakayiseAccountSummary | null>(null);
  const [client, setClient] = useState<AccountClient | null>(null);
  const [errorMessage, setErrorMessage] = useState('');
  const [notice, setNotice] = useState('');
  const [pendingAction, setPendingAction] = useState('');
  const [mode, setMode] = useState<FormMode>('sign-in');
  const [name, setName] = useState('');
  const [profileName, setProfileName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [linkPassword, setLinkPassword] = useState('');
  const [linkCode, setLinkCode] = useState('');
  const [linkedProductId, setLinkedProductId] = useState('');
  const autoRedirected = useRef(false);

  const [requestedProductId] = useState(() => readQuery('product'));
  const requestedProduct = useMemo(
    () => BAKAYISE_PRODUCTS.find((product) => product.id === requestedProductId) || null,
    [requestedProductId],
  );
  const [returnState] = useState(() => readQuery('state'));
  const isRequestedProductEnabled = Boolean(requestedProduct && summary?.enabledProducts.includes(requestedProduct.id));

  useEffect(() => setLinkCode(readLinkCode()), []);
  useEffect(() => {
    if (identity) setProfileName(identity.displayName);
  }, [identity?.uid, identity?.displayName]);

  const refreshSummary = useCallback(async (accountClient: AccountClient) => {
    try {
      setSummary(await accountClient.getSummary());
    } catch (error) {
      const { getBakayiseAuthErrorMessage } = await import('../lib/bakayiseAuth');
      setErrorMessage(getBakayiseAuthErrorMessage(error));
    }
  }, []);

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
        if (nextIdentity) void refreshSummary(accountClient);
        else setSummary(null);
      }, (error) => {
        if (disposed) return;
        setErrorMessage(authModule.getBakayiseAuthErrorMessage(error));
        setStatus('signed-out');
      });
    }).catch(() => {
      if (disposed) return;
      setStatus('unavailable');
      setErrorMessage('Bakayise sign-in is not configured on this website yet.');
    });

    return () => {
      disposed = true;
      unsubscribe?.();
    };
  }, [refreshSummary]);

  useEffect(() => {
    if (!requestedProduct || !isRequestedProductEnabled || !identity || !client || autoRedirected.current) return;
    if (!/^[A-Za-z0-9_-]{16,200}$/.test(returnState)) {
      setErrorMessage('This product sent an invalid or expired sign-in request. Return to the product and try again.');
      return;
    }
    autoRedirected.current = true;
    setErrorMessage('');
    setPendingAction('product-sign-in');
    void client.beginProductSignIn(requestedProduct.id, returnState).catch(async (error) => {
      const { getBakayiseAuthErrorMessage } = await import('../lib/bakayiseAuth');
      setErrorMessage(getBakayiseAuthErrorMessage(error));
      setPendingAction('');
      autoRedirected.current = false;
    });
  }, [client, identity, isRequestedProductEnabled, requestedProduct, returnState]);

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
        setNotice('Account created. Check your inbox to verify your email before connecting to a product.');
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

  const enableRequestedProduct = async () => {
    if (!client || !requestedProduct) return;
    await runAction('enable-product', async () => {
      const next = await client.enableProduct(requestedProduct.id);
      setSummary(next);
      setNotice(`${requestedProduct.name} is enabled for your Bakayise account.`);
    });
  };

  const completeLink = async () => {
    if (!client || !linkCode) return;
    await runAction('complete-link', async () => {
      if (identity?.providers.includes('google.com')) await client.reauthenticate('google');
      else await client.reauthenticate('password', linkPassword);
      const result = await client.completeProductLink(linkCode);
      const product = BAKAYISE_PRODUCTS.find((item) => item.id === result.productId);
      setLinkedProductId(result.productId);
      setLinkCode('');
      window.history.replaceState(null, '', '/account');
      setNotice(`${product?.name || 'Product'} account linked. Its existing product records and roles remain in that product.`);
      await refreshSummary(client);
    });
  };

  const signOut = async () => {
    if (!client) return;
    await runAction('sign-out', async () => {
      await client.signOut();
      setIdentity(null);
      setSummary(null);
    });
  };

  const productLinks = useMemo(() => BAKAYISE_PRODUCTS.map((product) => ({
    product,
    url: `https://${product.website}`,
    enabled: summary?.enabledProducts.includes(product.id) || false,
  })), [summary]);

  return (
    <PageFrame>
      <section className="bg-white border-b border-slate-200/80">
        <div className="max-w-[1040px] mx-auto px-6 lg:px-8 py-14 lg:py-20">
          <p className="text-xs font-medium tracking-wide text-[#007A87] mb-3">Bakayise account</p>
          <h1 className="font-display text-4xl lg:text-5xl font-bold text-[#0F1B24] tracking-tight text-balance">
            One account for Bakayise products
          </h1>
          <p className="mt-5 max-w-3xl text-base lg:text-lg text-slate-600 leading-relaxed">
            Your Bakayise account manages your sign-in and the products you choose to connect. Each product still manages its own profile, roles, and service data.
          </p>
        </div>
      </section>

      <div className="max-w-[1040px] mx-auto w-full px-6 lg:px-8 py-10 lg:py-14 space-y-10">
        {requestedProduct && status === 'signed-in' && !isRequestedProductEnabled && (
          <section className="rounded-2xl border border-[#B7E3DF] bg-[#F0FAF9] p-6 sm:p-8">
            <h2 className="font-display text-xl font-bold text-[#0F1B24]">Continue to {requestedProduct.name}</h2>
            <p className="mt-2 text-sm text-slate-700 leading-relaxed">
              Enable this product on your Bakayise account to continue. This does not assign a product role or create accounts in your other products.
            </p>
            {!/^[A-Za-z0-9_-]{16,200}$/.test(returnState) && (
              <p className="mt-3 text-sm text-amber-800">The sign-in request is missing its security state. Return to {requestedProduct.name} and start again.</p>
            )}
            <button type="button" onClick={() => void enableRequestedProduct()} disabled={pendingAction !== '' || !/^[A-Za-z0-9_-]{16,200}$/.test(returnState)} className={`${PrimaryButtonClass} mt-5`}>
              {pendingAction === 'enable-product' ? 'Enabling…' : `Enable ${requestedProduct.name} and continue`}
            </button>
          </section>
        )}

        {linkCode && status === 'signed-in' && (
          <section className="rounded-2xl border border-[#B7E3DF] bg-[#F0FAF9] p-6 sm:p-8">
            <h2 className="font-display text-xl font-bold text-[#0F1B24]">Link the product account you just verified</h2>
            <p className="mt-2 text-sm text-slate-700 leading-relaxed">
              You are signed in to Bakayise as <strong>{identity?.email || identity?.displayName}</strong>. Confirm to connect the product account you proved you control. Email addresses alone are never used to merge accounts.
            </p>
            {identity?.providers.includes('google.com') ? (
              <button type="button" onClick={() => void completeLink()} disabled={pendingAction !== ''} className={`${PrimaryButtonClass} mt-5`}>
                {pendingAction === 'complete-link' ? 'Confirming…' : 'Confirm with Google and link account'}
              </button>
            ) : (
              <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-end">
                <div className="w-full max-w-sm"><Control label="Bakayise password" type="password" value={linkPassword} onChange={setLinkPassword} autoComplete="current-password" /></div>
                <button type="button" onClick={() => void completeLink()} disabled={pendingAction !== '' || !linkPassword} className={PrimaryButtonClass}>
                  {pendingAction === 'complete-link' ? 'Confirming…' : 'Confirm and link account'}
                </button>
              </div>
            )}
          </section>
        )}

        <section aria-labelledby="account-status-title" className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm">
          <div className="flex items-start gap-4">
            <div className="rounded-xl bg-[#E6F5F4] p-3 text-[#007A87]">
              {identity ? <CircleUserRound className="h-6 w-6" aria-hidden="true" /> : <ShieldCheck className="h-6 w-6" aria-hidden="true" />}
            </div>
            <div className="min-w-0 flex-1">
              <h2 id="account-status-title" className="font-display text-xl font-bold text-[#0F1B24]">
                {status === 'signed-in' ? 'Your Bakayise identity' : 'Sign in or create an account'}
              </h2>
              {status === 'loading' && <p className="mt-2 text-sm text-slate-600" role="status">Checking your Bakayise account…</p>}
              {status === 'unavailable' && <p className="mt-2 text-sm text-slate-600">Sign-in is not available yet. Please try again later.</p>}

              {status === 'signed-out' && (
                <div className="mt-5 max-w-xl">
                  <div className="inline-flex rounded-lg border border-slate-200 p-1" role="tablist" aria-label="Account action">
                    <button type="button" role="tab" aria-selected={mode === 'sign-in'} onClick={() => setMode('sign-in')} className={`rounded-md px-4 py-2 text-sm font-semibold ${mode === 'sign-in' ? 'bg-[#0F1B24] text-white' : 'text-slate-600 hover:bg-slate-50'}`}>Sign in</button>
                    <button type="button" role="tab" aria-selected={mode === 'sign-up'} onClick={() => setMode('sign-up')} className={`rounded-md px-4 py-2 text-sm font-semibold ${mode === 'sign-up' ? 'bg-[#0F1B24] text-white' : 'text-slate-600 hover:bg-slate-50'}`}>Create account</button>
                  </div>
                  <p className="mt-4 text-sm text-slate-600">Use email and password or continue with Google. Your password is managed by Firebase Authentication in the Bakayise project.</p>
                  <button type="button" onClick={() => void runAction('google', () => client!.signInWithGoogle())} disabled={!client || pendingAction !== ''} className={`${SecondaryButtonClass} mt-4 w-full`}>
                    <span aria-hidden="true" className="font-bold text-base">G</span>
                    {pendingAction === 'google' ? 'Opening Google…' : 'Continue with Google'}
                  </button>
                  <div className="my-5 flex items-center gap-3 text-xs text-slate-400"><span className="h-px flex-1 bg-slate-200" />or use email<span className="h-px flex-1 bg-slate-200" /></div>
                  <form onSubmit={(event) => void submitEmailForm(event)} className="space-y-4">
                    {mode === 'sign-up' && <Control label="Name" value={name} onChange={setName} autoComplete="name" />}
                    <Control label="Email address" type="email" value={email} onChange={setEmail} autoComplete="email" />
                    <Control label="Password" type="password" value={password} onChange={setPassword} autoComplete={mode === 'sign-up' ? 'new-password' : 'current-password'} />
                    <button type="submit" disabled={!client || pendingAction !== ''} className={`${PrimaryButtonClass} w-full`}>
                      {pendingAction === mode ? (mode === 'sign-up' ? 'Creating account…' : 'Signing in…') : (mode === 'sign-up' ? 'Create with email' : 'Sign in with email')}
                    </button>
                  </form>
                  {mode === 'sign-in' && <button type="button" onClick={() => void runAction('reset', async () => { await client!.sendPasswordReset(email); setNotice('If an account uses that email, Firebase has sent a password reset message.'); })} disabled={!client || !email.trim() || pendingAction !== ''} className="mt-4 text-sm font-medium text-[#007A87] underline underline-offset-2 disabled:opacity-50">Forgot your password?</button>}
                </div>
              )}

              {status === 'signed-in' && identity && (
                <>
                  <p className="mt-2 text-sm text-slate-600">{identity.displayName}{identity.email ? ` · ${identity.email}` : ''}</p>
                  {!identity.emailVerified && identity.email && (
                    <div className="mt-4 rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900">
                      Verify your email before connecting to a product. <button type="button" onClick={() => void runAction('verify-email', async () => { await client!.sendVerification(); setNotice('Verification email sent. Open the link, then refresh this page.'); })} disabled={pendingAction !== ''} className="font-semibold underline underline-offset-2">Send verification email</button>
                    </div>
                  )}
                  <div className="mt-5 flex flex-wrap gap-3">
                    <button type="button" onClick={() => void runAction('refresh', async () => { const refreshed = await client!.refresh(); if (refreshed) setIdentity(refreshed); await refreshSummary(client!); setNotice('Account status refreshed.'); })} className={SecondaryButtonClass}>Refresh account status</button>
                    <button type="button" onClick={() => void signOut()} disabled={pendingAction !== ''} className={PrimaryButtonClass}>
                      <LogOut className="h-4 w-4" aria-hidden="true" />{pendingAction === 'sign-out' ? 'Signing out…' : 'Sign out'}
                    </button>
                  </div>
                  <details className="mt-6 rounded-lg border border-slate-200 p-4">
                    <summary className="cursor-pointer text-sm font-semibold text-[#0F1B24]">Edit your shared profile</summary>
                    <p className="mt-3 text-sm text-slate-600">This name is saved on your Bakayise account. Connected products can use it as the default while keeping product-specific fields and roles in their own systems.</p>
                    <form onSubmit={(event) => { event.preventDefault(); void runAction('save-profile', async () => { const refreshed = await client!.updateDisplayName(profileName); if (refreshed) setIdentity(refreshed); await refreshSummary(client!); setNotice('Your Bakayise profile name was updated.'); }); }} className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
                      <div className="w-full max-w-sm"><Control label="Display name" value={profileName} onChange={setProfileName} autoComplete="name" /></div>
                      <button type="submit" disabled={!client || !profileName.trim() || pendingAction !== ''} className={SecondaryButtonClass}>{pendingAction === 'save-profile' ? 'Saving…' : 'Save name'}</button>
                    </form>
                  </details>
                  <details className="mt-6 rounded-lg border border-slate-200 p-4">
                    <summary className="cursor-pointer text-sm font-semibold text-[#0F1B24]">Manage sign-in methods</summary>
                    <p className="mt-3 text-sm text-slate-600">Connect another method to this Bakayise identity after confirming you can sign in with it. This keeps one Bakayise account when you use both email and Google.</p>
                    {!identity.providers.includes('google.com') && <button type="button" onClick={() => void runAction('link-google', () => client!.linkGoogle())} disabled={pendingAction !== ''} className={`${SecondaryButtonClass} mt-4`}><KeyRound className="h-4 w-4" aria-hidden="true" />Connect Google</button>}
                    {!identity.providers.includes('password') && (
                      <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
                        <Control label="Email address" type="email" value={email} onChange={setEmail} autoComplete="email" />
                        <Control label="New password" type="password" value={password} onChange={setPassword} autoComplete="new-password" />
                        <button type="button" onClick={() => void runAction('link-email', async () => { await client!.linkEmailPassword(email, password); setNotice('Email and password connected. Verify the email to use it for sign-in.'); })} disabled={!email.trim() || password.length < 6 || pendingAction !== ''} className={SecondaryButtonClass}>Connect email</button>
                      </div>
                    )}
                  </details>
                </>
              )}

              {errorMessage && <p className="mt-4 rounded-lg bg-rose-50 px-4 py-3 text-sm text-rose-800" role="alert">{errorMessage}</p>}
              {notice && <p className="mt-4 rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-900" role="status">{notice}</p>}
            </div>
          </div>
        </section>

        <section aria-labelledby="product-access-title">
          <div className="mb-5">
            <h2 id="product-access-title" className="font-display text-2xl font-bold text-[#0F1B24]">Products on your account</h2>
            <p className="mt-2 max-w-3xl text-sm text-slate-600 leading-relaxed">
              Enable only products you choose. That makes a product available to connect; the product itself still decides roles and permissions. Product accounts are created when you first use a product, not across the whole portfolio at once.
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {productLinks.map(({ product, url, enabled }) => (
              <article key={product.id} className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
                <p className="text-xs font-medium tracking-wide text-[#007A87]">{product.category}</p>
                <h3 className="mt-2 font-display text-lg font-bold text-[#0F1B24]">{product.name}</h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">{product.tagline}</p>
                <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-3 text-sm font-semibold">
                  {status === 'signed-in' && <span className={`text-xs font-semibold ${enabled ? 'text-emerald-700' : 'text-slate-500'}`}>{enabled ? 'Enabled' : 'Not enabled'}</span>}
                  <a className="inline-flex items-center gap-1 text-[#007A87] underline underline-offset-2" href={url}>Visit product <ArrowUpRight className="h-4 w-4" aria-hidden="true" /></a>
                  {status === 'signed-in' && !enabled && <button type="button" onClick={() => void runAction(product.id, async () => { const next = await client!.enableProduct(product.id); setSummary(next); setNotice(`${product.name} is enabled on your Bakayise account. Open the product to continue.`); })} disabled={pendingAction !== ''} className="text-slate-700 underline underline-offset-2 disabled:opacity-50">{pendingAction === product.id ? 'Enabling…' : 'Enable'}</button>}
                </div>
              </article>
            ))}
          </div>
        </section>

        <section aria-labelledby="link-account-title" className="rounded-xl border border-[#B7E3DF] bg-[#F0FAF9] p-6 sm:p-8">
          <div className="flex items-start gap-3">
            <Link2 className="h-5 w-5 mt-1 text-[#007A87]" aria-hidden="true" />
            <div>
              <h2 id="link-account-title" className="font-display text-xl font-bold text-[#0F1B24]">Connect an account you already use</h2>
              <p className="mt-3 text-sm text-slate-700 leading-relaxed">
                Start from the product and sign in to your existing account there. The product will securely confirm that you control it, then bring you here to connect it to this Bakayise account. Matching email addresses alone never connect or merge accounts.
              </p>
              <p className="mt-3 text-sm text-slate-700 leading-relaxed">
                Linking preserves the product account ID, roles, and records. If you have two separate accounts in one product, those records need a separate review and migration.
              </p>
              {linkedProductId && (() => {
                const linkedProduct = BAKAYISE_PRODUCTS.find((product) => product.id === linkedProductId);
                return linkedProduct ? <a href={`https://${linkedProduct.website}`} className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-[#007A87] underline underline-offset-2">Return to {linkedProduct.name}<ArrowUpRight className="h-4 w-4" aria-hidden="true" /></a> : null;
              })()}
              {status !== 'signed-in' && <p className="mt-4 text-sm font-medium text-slate-700">Sign in above before connecting a product account.</p>}
            </div>
          </div>
        </section>
      </div>
      <p className="sr-only" aria-live="polite">{pendingAction ? 'Request in progress' : ''}</p>
    </PageFrame>
  );
};
