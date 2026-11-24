import React from 'react';
import { ArrowRight } from 'lucide-react';

interface HeroProps {
  featuredCount: number;
  categoryCount: number;
}

export const Hero: React.FC<HeroProps> = ({ featuredCount, categoryCount }) => {
  const structuralHighlights = [
    {
      figure: String(featuredCount).padStart(2, '0'),
      label: 'Featured Products',
      detail: 'Assistant, Examifying & Uncedo',
    },
    {
      figure: String(categoryCount).padStart(2, '0'),
      label: 'Product Categories',
      detail: 'Home, tutoring & marketplace',
    },
    {
      figure: '01',
      label: 'Parent Company',
      detail: 'Bakayise central registration',
    },
    {
      figure: '100%',
      label: 'Dedicated Websites',
      detail: 'Standalone product portals',
    },
  ];

  return (
    <section id="top" className="bg-white border-b border-slate-200/80">
      <div className="max-w-[1200px] mx-auto px-6 lg:px-8 pt-14 pb-12 lg:pt-20 lg:pb-16">
        <div className="max-w-3xl">
          <p className="text-xs font-medium tracking-wide text-[#007A87] mb-4">
            Bakayise · Registered Parent Company
          </p>

          <h1
            className="font-display font-bold text-[#0F1B24] tracking-tight text-balance leading-[1.08]"
            style={{ fontSize: 'clamp(2.25rem, 4vw, 3.65rem)' }}
          >
            One registered company. Independent products built for everyday life.
          </h1>

          <p className="mt-6 text-base lg:text-lg text-slate-600 leading-relaxed max-w-[62ch]">
            Bakayise is the registered parent company behind a growing portfolio of specialized
            products and digital services. Each product—including Assistant, Examifying, and
            Uncedo, amongst many—operates on its own dedicated website under one accountable
            umbrella.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-5">
            <a
              href="#products"
              className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-[#008B99] hover:bg-[#084C61] rounded-lg transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#008B99] focus-visible:ring-offset-2"
            >
              <span>Browse Products</span>
              <ArrowRight className="w-4 h-4" />
            </a>

            <a
              href="#structure"
              className="inline-flex items-center px-2 py-2 text-sm font-medium text-slate-700 hover:text-[#0F1B24] underline-offset-4 hover:underline transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#008B99] rounded"
            >
              How Bakayise Works
            </a>
          </div>
        </div>

        {/* Full-Width 4-Column Structural Strip */}
        <div className="mt-14 pt-8 border-t border-slate-200 grid grid-cols-2 lg:grid-cols-4 gap-6 lg:gap-8">
          {structuralHighlights.map((item) => (
            <div key={item.label} className="space-y-1">
              <div className="font-display text-2xl lg:text-3xl font-bold text-[#0F1B24] tabular-nums">
                {item.figure}
              </div>
              <div className="text-sm font-semibold text-[#0F1B24]">{item.label}</div>
              <div className="text-xs text-slate-500">{item.detail}</div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
