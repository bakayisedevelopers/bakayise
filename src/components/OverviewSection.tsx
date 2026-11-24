import React from 'react';

export const OverviewSection: React.FC = () => {
  return (
    <section id="overview" className="py-16 lg:py-20 bg-[#0F1B24] text-white border-b border-slate-800">
      <div className="max-w-[1200px] mx-auto px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          <div className="lg:col-span-5">
            <p className="text-xs font-medium text-[#5EEAD4] tracking-wide mb-2">
              Why Bakayise · Shared Accountability
            </p>
            <h2 className="font-display text-3xl lg:text-4xl font-bold text-white tracking-tight text-balance">
              Focused digital products backed by one registered business
            </h2>
            <p className="mt-4 text-sm sm:text-base text-slate-300 leading-relaxed tracking-[0.01em]">
              Every product under Bakayise is built to solve a clear everyday need—with its own
              website, simple user experience, and accountable parent governance.
            </p>
          </div>

          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div className="sm:col-span-2 rounded-xl border border-slate-700/80 bg-[#152430] p-6">
              <div className="font-mono text-xs text-[#FBBF24] mb-2">
                01. Distinct Product Websites
              </div>
              <h3 className="font-display text-lg font-semibold text-white">
                Each product runs on its own dedicated platform
              </h3>
              <p className="mt-2 text-sm text-slate-300 leading-relaxed">
                Whether managing household budgets and prayer lists on Assistant, preparing for
                exams with Examifying, or booking home and grooming services on Uncedo, users go
                straight to the product built for that purpose.
              </p>
            </div>

            <div className="rounded-xl border border-slate-700/80 bg-[#152430] p-6">
              <div className="font-mono text-xs text-[#5EEAD4] mb-2">
                02. Unified Registration
              </div>
              <h3 className="font-display text-base font-semibold text-white">
                Registered Parent Standing
              </h3>
              <p className="mt-2 text-sm text-slate-300 leading-relaxed">
                All products operate under the Bakayise corporate registration and shared quality
                standards.
              </p>
            </div>

            <div className="rounded-xl border border-slate-700/80 bg-[#152430] p-6">
              <div className="font-mono text-xs text-[#5EEAD4] mb-2">
                03. Growing Ecosystem
              </div>
              <h3 className="font-display text-base font-semibold text-white">
                Three Amongst Many
              </h3>
              <p className="mt-2 text-sm text-slate-300 leading-relaxed">
                Assistant, Examifying, and Uncedo represent our featured offerings within a broader
                suite of products under Bakayise.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
