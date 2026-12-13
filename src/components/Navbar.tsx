import React, { useState } from 'react';
import { Menu, X } from 'lucide-react';

export const BAKAYISE_LOGO_SRC =
  '/assets/aistudio/file_00000000631082119af3d6cecc4952d5_64c60b6c.png';

export const Navbar: React.FC = () => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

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
          <a
            href="/account"
            className="hidden sm:inline-flex items-center justify-center px-4 py-2 text-sm font-medium text-white bg-[#0F1B24] hover:bg-[#084C61] rounded-lg transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#008B99] focus-visible:ring-offset-2"
          >
            Bakayise account
          </a>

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
