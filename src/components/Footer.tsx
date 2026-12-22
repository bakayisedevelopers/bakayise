import React from 'react';
import { BUSINESS_DETAILS } from '../data/business';
import { BAKAYISE_LOGO_SRC } from './Navbar';

export const Footer: React.FC = () => {
  return (
    <footer className="bg-white border-t border-slate-200 py-10">
      <div className="max-w-[1200px] mx-auto px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pb-8 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <img
              src={BAKAYISE_LOGO_SRC}
              alt="Bakayise emblem"
              referrerPolicy="no-referrer"
              className="w-7 h-7 object-contain shrink-0"
            />
            <div>
              <div className="font-display text-base font-bold text-[#0F1B24]">Bakayise</div>
              <div className="text-xs text-slate-500">Jabu Msiza trading as Bakayise · individually operated</div>
            </div>
          </div>

          <nav aria-label="Footer navigation" className="flex flex-wrap items-center gap-6 text-sm text-slate-600">
            <a href="/products" className="hover:text-[#0F1B24] transition-colors">
              Products
            </a>
            <a href="/account" className="hover:text-[#0F1B24] transition-colors">
              Bakayise account
            </a>
            <a href="/account/subscription" className="hover:text-[#0F1B24] transition-colors">
              Subscription
            </a>
            <a href="/#pricing" className="hover:text-[#0F1B24] transition-colors">
              Pricing
            </a>
            <a href="/about" className="hover:text-[#0F1B24] transition-colors">
              About Bakayise Central
            </a>
            <a href="/privacy" className="hover:text-[#0F1B24] transition-colors">
              Privacy
            </a>
            <a href="/terms" className="hover:text-[#0F1B24] transition-colors">
              Terms
            </a>
            <a href="/refunds" className="hover:text-[#0F1B24] transition-colors">
              Payments & refunds
            </a>
            <a href="/cookies" className="hover:text-[#0F1B24] transition-colors">
              Cookies
            </a>
            <a href="/data-deletion" className="hover:text-[#0F1B24] transition-colors">
              Data requests
            </a>
            <a href="/contact" className="hover:text-[#0F1B24] transition-colors">
              Contact
            </a>
          </nav>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs text-slate-500">
          <p>© 2026 Bakayise · Jabu Msiza, trading as Bakayise · Not a registered company</p>
          <p className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <span>South Africa</span>
            <a className="font-medium text-[#007A87] hover:underline" href={`tel:${BUSINESS_DETAILS.phone}`}>
              {BUSINESS_DETAILS.phoneDisplay}
            </a>
            <a className="font-medium text-[#007A87] hover:underline" href={`mailto:${BUSINESS_DETAILS.email}`}>
              {BUSINESS_DETAILS.email}
            </a>
          </p>
        </div>
      </div>
    </footer>
  );
};
