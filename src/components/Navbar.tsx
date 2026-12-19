import React, { useState } from 'react';
import { ChevronDown, LogOut, Menu, UserRound, X } from 'lucide-react';
import type { BakayiseAccountIdentity } from '../lib/bakayiseAuth';

export const BAKAYISE_LOGO_SRC =
  '/assets/aistudio/file_00000000631082119af3d6cecc4952d5_64c60b6c.png';

export const Navbar: React.FC = () => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [activeAccount, setActiveAccount] = useState<BakayiseAccountIdentity | null>(null);
  const [activeSessionId, setActiveSessionId] = useState('primary');
  const [accountSessions, setAccountSessions] = useState<Array<{ sessionId: string; identity: BakayiseAccountIdentity }>>([]);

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
      } else {
        setActiveAccount(null);
        window.location.assign('/account');
      }
      setAccountMenuOpen(false);
    }).catch(() => {});
  };

  const navLinks = [
    { label: 'Products', href: '/products' },
    { label: 'About', href: '/about' },
    { label: 'Konnector', href: '/products/konnector' },
    { label: 'Contact', href: '/contact' },
  ];

  const handleLinkClick = () => {
    setMobileMenuOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-slate-200/80">
      <div className="max-w-[1200px] mx-auto px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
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

        {/* Zone 2: 4 concise single-line nav links */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600"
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

        {/* Account access and the existing partner inquiry action */}
        <div className="flex items-center gap-3 shrink-0">
          {activeAccount ? (
            <div className="relative">
              <button type="button" onClick={() => setAccountMenuOpen((open) => !open)} aria-expanded={accountMenuOpen} aria-label="Open Bakayise account menu" className="inline-flex h-10 w-10 items-center justify-center overflow-hidden rounded-full border-2 border-[#008B99]/30 bg-[#e6f5f3] text-sm font-bold text-[#00636c] transition hover:border-[#008B99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#008B99]">
                {activeAccount.photoURL ? <img src={activeAccount.photoURL} alt="" className="h-full w-full object-cover" /> : activeAccount.displayName.slice(0, 1).toUpperCase() || <UserRound className="h-4 w-4" />}
              </button>
              <button type="button" onClick={() => setAccountMenuOpen((open) => !open)} className="ml-1 hidden items-center gap-1 text-xs font-semibold text-slate-600 hover:text-slate-900 sm:inline-flex" aria-label="Toggle account menu"><ChevronDown className="h-4 w-4" /></button>
              {accountMenuOpen && <div className="absolute right-0 top-full z-50 mt-3 w-80 max-w-[calc(100vw-2rem)] rounded-2xl border border-slate-200 bg-white p-3 shadow-xl" role="menu">
                <div className="border-b border-slate-100 px-3 pb-3"><p className="truncate text-sm font-semibold text-slate-900">{activeAccount.displayName}</p><p className="truncate text-xs text-slate-500">{activeAccount.email}</p><p className="mt-1 text-[10px] font-semibold uppercase tracking-wide text-[#007A87]">Bakayise account</p></div>
                {accountSessions.length > 1 && <div className="space-y-1 py-2">{accountSessions.map((session) => <button key={session.sessionId} type="button" role="menuitem" onClick={() => selectAccountSession(session.sessionId)} className={`flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left hover:bg-slate-50 ${session.sessionId === activeSessionId ? 'bg-slate-50' : ''}`}>
                  <span className="grid h-8 w-8 shrink-0 place-items-center overflow-hidden rounded-full bg-[#e6f5f3] text-xs font-bold text-[#00636c]">{session.identity.photoURL ? <img src={session.identity.photoURL} alt="" className="h-full w-full object-cover" /> : session.identity.displayName.slice(0, 1).toUpperCase()}</span><span className="min-w-0"><span className="block truncate text-xs font-semibold text-slate-800">{session.identity.displayName}{session.sessionId === 'primary' ? ' · Primary' : ''}</span><span className="block truncate text-[11px] text-slate-500">{session.identity.email}</span></span>
                </button>)}</div>}
                <div className="space-y-1 border-t border-slate-100 pt-2"><a href="/account" role="menuitem" className="block rounded-xl px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">Manage account and add another</a><button type="button" onClick={signOutActiveAccount} role="menuitem" className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-semibold text-rose-700 hover:bg-rose-50"><LogOut className="h-3.5 w-3.5" />Sign out of this account</button></div>
              </div>}
            </div>
          ) : <a href="/account" className="hidden sm:inline-flex items-center justify-center px-4 py-2 text-sm font-medium text-white bg-[#0F1B24] hover:bg-[#084C61] rounded-lg transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#008B99] focus-visible:ring-offset-2">Bakayise account</a>}

          <a
            href="/contact"
            className="hidden lg:inline-flex items-center justify-center px-4 py-2 text-sm font-medium text-[#0F1B24] border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#008B99] focus-visible:ring-offset-2"
          >
            Partner inquiry
          </a>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-expanded={mobileMenuOpen}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#008B99]"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-slate-200 bg-white px-6 py-4 space-y-3">
          <nav aria-label="Mobile navigation" className="flex flex-col space-y-2">
            {navLinks.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={handleLinkClick}
                className="py-2 text-sm font-medium text-slate-700 hover:text-[#0F1B24] border-b border-slate-100 last:border-b-0"
              >
                {link.label}
              </a>
            ))}
          </nav>
          <a
            href="/account"
            onClick={handleLinkClick}
            className="block w-full text-center px-4 py-2.5 text-sm font-medium text-white bg-[#0F1B24] hover:bg-[#084C61] rounded-lg transition-colors"
          >
            Bakayise account
          </a>
          <a
            href="/contact"
            onClick={handleLinkClick}
            className="block w-full text-center px-4 py-2.5 text-sm font-medium text-[#0F1B24] border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors"
          >
            Partner inquiry
          </a>
        </div>
      )}
    </header>
  );
};
