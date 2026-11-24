import React from 'react';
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
              <div className="text-xs text-slate-500">
                Registered Parent Company · Assistant, Examifying, Uncedo & More
              </div>
            </div>
          </div>

          <nav aria-label="Footer navigation" className="flex flex-wrap items-center gap-6 text-sm text-slate-600">
            <a href="#products" className="hover:text-[#0F1B24] transition-colors">
              Products
            </a>
            <a href="#structure" className="hover:text-[#0F1B24] transition-colors">
              Structure
            </a>
            <a href="#overview" className="hover:text-[#0F1B24] transition-colors">
              Overview
            </a>
            <a href="#contact" className="hover:text-[#0F1B24] transition-colors">
              Contact
            </a>
          </nav>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs text-slate-500">
          <p>© 2026 Bakayise. All products registered under Bakayise.</p>
          <p>corporate@bakayise.com</p>
        </div>
      </div>
    </footer>
  );
};
