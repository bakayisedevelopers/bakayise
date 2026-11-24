import React from 'react';
import { ArrowUpRight } from 'lucide-react';
import { BakayiseProduct } from '../data/products';
import { BAKAYISE_LOGO_SRC } from './Navbar';

interface GroupStructureProps {
  products: BakayiseProduct[];
  onSelectProduct: (product: BakayiseProduct, initialTab: 'profile' | 'website') => void;
}

export const GroupStructure: React.FC<GroupStructureProps> = ({
  products,
  onSelectProduct,
}) => {
  const pillars = [
    {
      number: '01.',
      title: 'Central Corporate Registration',
      description:
        'Bakayise holds the primary registration, compliance standing, and governance framework behind every product and platform in the portfolio.',
    },
    {
      number: '02.',
      title: 'Dedicated Product Websites',
      description:
        'Each product operates on its own purpose-built web address—such as assistant.bakayise.com, examifying.bakayise.com, and uncedo.bakayise.com.',
    },
    {
      number: '03.',
      title: 'Focused Everyday Utility',
      description:
        'Users interact directly with the exact tool or service marketplace they need—from home organization and tutoring to household and grooming bookings.',
    },
  ];

  return (
    <section id="structure" className="py-16 lg:py-20 bg-white border-b border-slate-200/80">
      <div className="max-w-[1200px] mx-auto px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          {/* Left: Editorial Explanation */}
          <div className="lg:col-span-5 space-y-8">
            <div>
              <p className="text-xs font-medium text-[#007A87] mb-2">
                Portfolio Architecture · Umbrella Model
              </p>
              <h2 className="font-display text-3xl lg:text-4xl font-bold text-[#0F1B24] tracking-tight text-balance">
                Separate products united under one registered name
              </h2>
              <p className="mt-4 text-base text-slate-600 leading-relaxed">
                Instead of combining unrelated tools into a cluttered portal, Bakayise organizes
                each product as a focused destination under one corporate umbrella.
              </p>
            </div>

            <div className="divide-y divide-slate-200 border-t border-b border-slate-200">
              {pillars.map((pillar) => (
                <div key={pillar.number} className="py-5">
                  <h3 className="font-display text-base font-bold text-[#0F1B24]">
                    <span className="font-mono text-xs text-[#007A87] mr-2 tabular-nums">
                      {pillar.number}
                    </span>
                    {pillar.title}
                  </h3>
                  <p className="mt-2 text-sm text-slate-600 leading-relaxed">{pillar.description}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Right: Interactive Product Umbrella Map */}
          <div className="lg:col-span-7">
            <div className="rounded-xl border border-slate-200 bg-[#F7F9FA] p-6 sm:p-8">
              <div className="flex items-center justify-between text-xs text-slate-500 mb-6">
                <span className="font-medium text-[#0F1B24]">Bakayise Umbrella Map</span>
                <span>Select any product to inspect</span>
              </div>

              {/* Parent Holding Node */}
              <div className="flex flex-col items-center">
                <div className="w-full max-w-sm bg-white border border-slate-300 rounded-xl px-5 py-4 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <img
                      src={BAKAYISE_LOGO_SRC}
                      alt="Bakayise parent mark"
                      referrerPolicy="no-referrer"
                      className="w-9 h-9 object-contain shrink-0"
                    />
                    <div>
                      <div className="font-display text-base font-bold text-[#0F1B24]">
                        Bakayise
                      </div>
                      <div className="text-xs text-slate-500">
                        Registered Parent Company
                      </div>
                    </div>
                  </div>
                  <span className="font-mono text-xs text-[#007A87] font-medium whitespace-nowrap">
                    BKY-HQ
                  </span>
                </div>

                {/* Structural Connector Lines */}
                <div aria-hidden="true" className="w-px h-6 bg-slate-300" />
                <div aria-hidden="true" className="w-4/5 h-px bg-slate-300 hidden sm:block" />
              </div>

              {/* Product Nodes */}
              <div className="mt-4 sm:mt-6 grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                {products.map((product) => (
                  <button
                    key={product.id}
                    type="button"
                    onClick={() => onSelectProduct(product, 'profile')}
                    className="group text-left bg-white border border-slate-200 hover:border-[#008B99] rounded-lg p-4 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#008B99]"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                      <span className="font-mono tabular-nums text-slate-700">{product.code}</span>
                      <ArrowUpRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-[#008B99] transition-colors" />
                    </div>
                    <div className="mt-1 font-display text-sm font-bold text-[#0F1B24] group-hover:text-[#084C61]">
                      {product.name}
                    </div>
                    <div className="mt-0.5 text-xs text-slate-500 truncate">{product.website}</div>
                  </button>
                ))}
              </div>

              <div className="mt-4 text-center text-xs text-slate-500">
                Three featured products amongst many operating under Bakayise.
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
