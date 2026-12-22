import React, { useEffect, useRef, useState } from 'react';
import {
  Blocks,
  ChevronDown,
  LogOut,
  Settings2,
  UserRound,
  UserRoundPen,
} from 'lucide-react';
import type { BakayiseAccountIdentity } from '../lib/bakayiseAuth';
import { BAKAYISE_PRODUCTS } from '../data/products';

export const BAKAYISE_LOGO_SRC =
  '/assets/aistudio/file_00000000631082119af3d6cecc4952d5_64c60b6c.png';

export const Navbar: React.FC = () => {
  const [productLauncherOpen, setProductLauncherOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [accountsExpanded, setAccountsExpanded] = useState(false);
  const [activeAccount, setActiveAccount] = useState<BakayiseAccountIdentity | null>(null);
  const [activeSessionId, setActiveSessionId] = useState('primary');
  const [accountSessions, setAccountSessions] = useState<Array<{ sessionId: string; identity: BakayiseAccountIdentity }>>([]);
  const [accountPlan, setAccountPlan] = useState<{ plan: 'free' | 'plus'; status: string } | null>(null);
  const [accountPlanLoading, setAccountPlanLoading] = useState(false);
  const launcherRef = useRef<HTMLDivElement>(null);
  const accountMenuRef = useRef<HTMLDivElement>(null);

  const productLogos: Record<string, string> = {
    'bakayise-assistant': BAKAYISE_LOGO_SRC,
    'bakayise-examifying': '/assets/products/examifying.png',
    'bakayise-konnector': '/assets/products/konnector.svg',
    'bakayise-uncedo': '/assets/products/uncedo.jpg',
  };

  useEffect(() => {
    if (!productLauncherOpen && !accountMenuOpen) return undefined;
    const closeMenusOnOutsideClick = (event: PointerEvent) => {
      const target = event.target as Node;
      if (launcherRef.current && !launcherRef.current.contains(target)) setProductLauncherOpen(false);
      if (accountMenuRef.current && !accountMenuRef.current.contains(target)) setAccountMenuOpen(false);
    };
    const closeMenusOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setProductLauncherOpen(false);
        setAccountMenuOpen(false);
      }
    };
    document.addEventListener('pointerdown', closeMenusOnOutsideClick);
    document.addEventListener('keydown', closeMenusOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeMenusOnOutsideClick);
      document.removeEventListener('keydown', closeMenusOnEscape);
    };
  }, [accountMenuOpen, productLauncherOpen]);

  React.useEffect(() => {
    let disposed = false;
    let unsubscribe: (() => void) | undefined;
    void import('../lib/bakayiseAuth').then(async (authModule) => {
      const sessions = await authModule.listBakayiseAccountSessions();
      if (disposed) return;
      setAccountSessions(sessions);
      const savedSessionId = authModule.getActiveBakayiseAccountSessionId();
      const selected = sessions.find((session) => session.sessionId === savedSessionId) || sessions[0];
      if (!selected) return;
      authModule.setActiveBakayiseAccountSessionId(selected.sessionId);
      setActiveSessionId(selected.sessionId);
      setActiveAccount(selected.identity);
      const client = await authModule.initializeBakayiseAccountClient(selected.sessionId);
      if (disposed) return;
      unsubscribe = client.observe((identity) => {
        if (disposed) return;
        setActiveAccount(identity);
        if (!identity) setAccountSessions((current) => current.filter((session) => session.sessionId !== selected.sessionId));
      }, () => {});
    }).catch(() => {});
    return () => { disposed = true; unsubscribe?.(); };
  }, []);

  useEffect(() => {
    if (!accountMenuOpen || !activeAccount) return undefined;
    let cancelled = false;
    setAccountPlanLoading(true);
    void import('../lib/bakayiseAuth').then(async (authModule) => {
      const client = await authModule.initializeBakayiseAccountClient(activeSessionId);
      const result = await client.callFunction<{ subscription: { plan: 'free' | 'plus'; status: string } }>('getBakayiseAssistantDashboard');
      if (!cancelled) setAccountPlan(result.subscription);
    }).catch(() => {
      if (!cancelled) setAccountPlan(null);
    }).finally(() => {
      if (!cancelled) setAccountPlanLoading(false);
    });
    return () => { cancelled = true; };
  }, [accountMenuOpen, activeAccount?.uid, activeSessionId]);

  const selectAccountSession = (sessionId: string) => {
    void import('../lib/bakayiseAuth').then(async (authModule) => {
      const client = await authModule.initializeBakayiseAccountClient(sessionId);
      const identity = await client.waitForCurrentIdentity();
      if (!identity) {
        setAccountSessions((current) => current.filter((session) => session.sessionId !== sessionId));
        return;
      }
      authModule.setActiveBakayiseAccountSessionId(sessionId);
      setActiveSessionId(sessionId);
      setActiveAccount(identity);
      window.dispatchEvent(new CustomEvent('bakayise-account-changed', { detail: { sessionId } }));
      setAccountMenuOpen(false);
    }).catch(() => {});
  };

  const signOutActiveAccount = () => {
    void import('../lib/bakayiseAuth').then(async (authModule) => {
      const client = await authModule.initializeBakayiseAccountClient(activeSessionId);
      await client.signOut();
      authModule.forgetBakayiseAccountSession(activeSessionId);
      const sessions = await authModule.listBakayiseAccountSessions();
      setAccountSessions(sessions);
      const next = sessions[0];
      if (next) {
        authModule.setActiveBakayiseAccountSessionId(next.sessionId);
        setActiveSessionId(next.sessionId);
        setActiveAccount(next.identity);
        window.dispatchEvent(new CustomEvent('bakayise-account-changed', { detail: { sessionId: next.sessionId } }));
      } else {
        setActiveAccount(null);
        window.location.assign('/account');
      }
      setAccountMenuOpen(false);
    }).catch(() => {});
  };

  const navLinks = [
    { label: 'Pricing', href: '/#pricing' },
  ];

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-slate-200/80">
      <div className="max-w-[1200px] mx-auto px-3 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3 md:gap-8">
        {/* Zone 1: Clean single-line Brand Wordmark */}
        <a
          href="/"
          className="flex items-center gap-2.5 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#008B99] rounded-md px-1 -ml-1"
        >
          <img
            src={BAKAYISE_LOGO_SRC}
            alt="Bakayise emblem"
            referrerPolicy="no-referrer"
            className="h-8 w-8 object-contain shrink-0"
          />
          <span className="font-display text-xl font-bold tracking-tight text-[#0F1B24] whitespace-nowrap shrink-0">
            Bakayise
          </span>
        </a>

        {/* Bakayise Central navigation */}
        <nav
          aria-label="Primary navigation"
          className="flex items-center gap-3 text-xs font-semibold text-slate-600 sm:gap-6 sm:text-sm"
        >
          {navLinks.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="whitespace-nowrap shrink-0 hover:text-[#0F1B24] transition-colors duration-150 underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#008B99] rounded px-1 py-0.5"
            >
              {link.label}
            </a>
          ))}
        </nav>

        {/* Bakayise product launcher and account access */}
        <div className="relative flex items-center gap-2 sm:gap-3 shrink-0" ref={launcherRef}>
          <div>
            <button
              type="button"
              onClick={() => {
                setProductLauncherOpen((open) => !open);
                setAccountMenuOpen(false);
              }}
              aria-label="Open Bakayise products"
              aria-haspopup="menu"
              aria-expanded={productLauncherOpen}
              aria-controls="bakayise-product-launcher"
              className={`inline-flex h-10 w-10 items-center justify-center rounded-xl border transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#008B99] ${productLauncherOpen ? 'border-[#008B99]/40 bg-[#E8F5F3] text-[#00636c]' : 'border-slate-200 bg-white text-slate-700 hover:border-[#008B99]/30 hover:bg-[#F3FAF9] hover:text-[#00636c]'}`}
            >
              <Blocks className="h-5 w-5" aria-hidden="true" />
            </button>
            {productLauncherOpen && <div id="bakayise-product-launcher" className="absolute right-0 top-full z-50 mt-3 w-[min(25rem,calc(100vw-1.5rem))] overflow-hidden rounded-2xl border border-[#D6E8E6] bg-white p-3 shadow-[0_18px_55px_rgba(15,27,36,0.18)]" role="menu" aria-label="Bakayise products">
              <div className="flex items-center justify-between gap-3 px-2 pb-3">
                <div>
                  <p className="text-sm font-semibold text-[#0F1B24]">Bakayise products</p>
                  <p className="mt-0.5 text-[11px] text-slate-500">Choose a product to open</p>
                </div>
                <span className="rounded-full bg-[#E8F5F3] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-[#00636c]">Bakayise</span>
              </div>
              <div className="grid max-h-[min(62vh,28rem)] grid-cols-2 gap-1 overflow-y-auto rounded-xl bg-[#F7FAFA] p-2 sm:grid-cols-3">
                {BAKAYISE_PRODUCTS.map((product) => {
                  const productLogo = productLogos[product.id] || BAKAYISE_LOGO_SRC;
                  return <a
                    key={product.id}
                    href={`https://${product.website}`}
                    role="menuitem"
                    aria-label={`Open ${product.name}`}
                    className="group flex min-h-[124px] min-w-0 flex-col items-center justify-start rounded-xl px-2 py-3 text-center transition hover:bg-white hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#008B99]"
                  >
                    <span className={`mb-2 grid h-12 shrink-0 place-items-center overflow-hidden rounded-2xl bg-white p-1.5 shadow-sm transition-transform group-hover:-translate-y-0.5 ${product.id === 'bakayise-uncedo' ? 'w-16' : 'w-12'}`}>
                      <img src={productLogo} alt={`${product.name} logo`} className="h-full w-full object-contain" />
                    </span>
                    <span className="max-w-full truncate text-xs font-semibold text-[#0F1B24]">{product.name}</span>
                    <span className="mt-1 line-clamp-2 text-[10px] leading-4 text-slate-500">{product.tagline}</span>
                  </a>;
                })}
              </div>
              <a href="/products" className="mt-2 flex items-center justify-center rounded-xl px-3 py-2.5 text-xs font-semibold text-[#007A87] transition hover:bg-[#F3FAF9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#008B99]">Browse all products</a>
            </div>}
          </div>

          {activeAccount ? (
            <div className="relative" ref={accountMenuRef}>
              <button
                type="button"
                onClick={() => {
                  setAccountMenuOpen((open) => !open);
                  setProductLauncherOpen(false);
                }}
                aria-expanded={accountMenuOpen}
                aria-haspopup="menu"
                aria-controls="bakayise-account-menu"
                aria-label="Open Bakayise account menu"
                className="relative inline-flex h-11 w-11 items-center justify-center overflow-hidden rounded-full border-2 border-[#008B99] bg-[#E8F5F3] text-sm font-bold text-[#00636c] shadow-sm transition hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#008B99] focus-visible:ring-offset-2"
              >
                {activeAccount.photoURL ? <img src={activeAccount.photoURL} alt="" className="h-full w-full object-cover" /> : activeAccount.displayName.slice(0, 1).toUpperCase() || <UserRound className="h-4 w-4" />}
              </button>
              {accountMenuOpen && <div id="bakayise-account-menu" className="absolute right-0 top-full z-50 mt-3 max-h-[min(85vh,46rem)] w-[min(23rem,calc(100vw-2rem))] overflow-y-auto rounded-2xl border border-[#D6E8E6] bg-white p-3 shadow-[0_18px_55px_rgba(15,27,36,0.18)]" role="menu" aria-label="Bakayise account">
                <div className="rounded-xl bg-[#F3FAF9] p-4">
                  <div className="flex items-center gap-3">
                    <span className="grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-full border-2 border-[#008B99] bg-white text-lg font-bold text-[#00636c] shadow-sm">
                      {activeAccount.photoURL ? <img src={activeAccount.photoURL} alt="" className="h-full w-full object-cover" /> : activeAccount.displayName.slice(0, 1).toUpperCase()}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-base font-semibold text-[#0F1B24]">{activeAccount.displayName}</span>
                      <span className="mt-0.5 block truncate text-xs text-slate-600">{activeAccount.email}</span>
                      <span className="mt-1.5 inline-flex rounded-full border border-[#B9DAD6] bg-white px-2 py-0.5 text-[10px] font-semibold text-[#00636c]">{activeSessionId === 'primary' ? 'Primary account' : 'Bakayise account'}</span>
                    </span>
                    {accountSessions.length > 1 && <button type="button" onClick={() => setAccountsExpanded((expanded) => !expanded)} aria-label={accountsExpanded ? 'Collapse saved accounts' : 'Expand saved accounts'} aria-expanded={accountsExpanded} aria-controls="bakayise-saved-account-list" className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-[#D6E8E6] bg-white text-[#00636c] transition hover:bg-[#E8F5F3] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#008B99]">
                      <ChevronDown className={`h-4 w-4 transition-transform ${accountsExpanded ? 'rotate-180' : ''}`} />
                    </button>}
                  </div>
                  <a href="/account" role="menuitem" className="mt-4 flex w-full items-center justify-center rounded-full border border-[#B9DAD6] bg-white px-4 py-2.5 text-xs font-semibold text-[#00636c] transition hover:bg-[#E8F5F3] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#008B99]">Manage your Bakayise account</a>
                  <a href="/account/subscription" role="menuitem" className="mt-2 flex items-center justify-between rounded-xl border border-[#DCE9E7] bg-white px-3 py-2.5 transition hover:bg-[#F8FBFA]"><span><span className="block text-[10px] font-semibold uppercase tracking-wide text-slate-400">Subscription</span><span className="mt-0.5 block text-xs font-semibold text-[#284950]">{accountPlanLoading ? 'Loading your plan…' : accountPlan ? `${accountPlan.plan === 'plus' ? 'Bakayise Plus' : 'Free plan'}${accountPlan.status === 'past_due' ? ' · payment due' : ''}` : 'Manage your plan'}</span></span><span className="text-[10px] font-semibold text-[#08717C]">Manage</span></a>
                </div>

                {accountSessions.length > 1 && accountsExpanded && <div id="bakayise-saved-account-list" className="border-b border-slate-100 py-3">
                  <p className="px-2 pb-2 text-[10px] font-semibold uppercase tracking-wide text-slate-500">Switch account</p>
                  <div className="max-h-52 space-y-1 overflow-y-auto">
                    {accountSessions.map((session) => <button key={session.sessionId} type="button" role="menuitem" onClick={() => selectAccountSession(session.sessionId)} className={`flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition ${session.sessionId === activeSessionId ? 'bg-[#E8F5F3]' : 'hover:bg-slate-50'}`}>
                      <span className="grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-full border border-[#D6E8E6] bg-white text-xs font-bold text-[#00636c]">{session.identity.photoURL ? <img src={session.identity.photoURL} alt="" className="h-full w-full object-cover" /> : session.identity.displayName.slice(0, 1).toUpperCase()}</span>
                      <span className="min-w-0 flex-1"><span className="block truncate text-xs font-semibold text-slate-800">{session.identity.displayName}{session.sessionId === 'primary' ? ' · Primary' : ''}</span><span className="block truncate text-[11px] text-slate-500">{session.identity.email}</span></span>
                      {session.sessionId === activeSessionId && <span className="h-2 w-2 shrink-0 rounded-full bg-[#008B99]" aria-label="Current account" />}
                    </button>)}
                  </div>
                  <a href="/account" role="menuitem" className="mt-1 flex items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-semibold text-[#00636c] transition hover:bg-[#F3FAF9]"><UserRound className="h-4 w-4" />Add another account</a>
                </div>}

                <div className="space-y-1 py-2">
                  <a href="/account/profile" role="menuitem" className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-xs font-medium text-slate-700 transition hover:bg-[#F3FAF9]"><UserRoundPen className="h-4 w-4 text-[#007A87]" />Edit profile</a>
                  <a href="/account" role="menuitem" className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-xs font-medium text-slate-700 transition hover:bg-[#F3FAF9]"><Settings2 className="h-4 w-4 text-[#007A87]" />Account and sign-in settings</a>
                </div>

                <div className="border-t border-slate-100 py-2">
                  <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-wide text-slate-500">Bakayise Central</p>
                  {navLinks.map((link) => <a key={link.href} href={link.href} role="menuitem" className="block rounded-xl px-3 py-2.5 text-xs font-medium text-slate-700 transition hover:bg-[#F3FAF9]">{link.label}</a>)}
                </div>

                <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-2">
                  <div className="flex items-center gap-3 px-2 text-[10px] text-slate-500"><a href="/privacy" role="menuitem" className="hover:text-[#00636c]">Privacy</a><span aria-hidden="true">·</span><a href="/terms" role="menuitem" className="hover:text-[#00636c]">Terms</a></div>
                  <button type="button" onClick={signOutActiveAccount} role="menuitem" className="inline-flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-50"><LogOut className="h-3.5 w-3.5" />Sign out</button>
                </div>
              </div>}
            </div>
          ) : <a href="/account" aria-label="Open Bakayise account sign-in" className="inline-flex h-11 w-11 items-center justify-center rounded-full border-2 border-[#008B99] bg-[#E8F5F3] text-[#00636c] shadow-sm transition hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#008B99] focus-visible:ring-offset-2"><UserRound className="h-5 w-5" /></a>}
        </div>
      </div>
    </header>
  );
};
