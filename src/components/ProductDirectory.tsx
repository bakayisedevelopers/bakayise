import React, { useMemo, useState } from 'react';
import { ArrowUpRight, Globe, LayoutGrid, List, Search, X } from 'lucide-react';
import { BakayiseProduct, PRODUCT_CATEGORIES, ProductCategory } from '../data/products';

interface ProductDirectoryProps {
  products: BakayiseProduct[];
  onSelectProduct: (product: BakayiseProduct, initialTab: 'profile' | 'website') => void;
}

export const ProductDirectory: React.FC<ProductDirectoryProps> = ({
  products,
  onSelectProduct,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<'All' | ProductCategory>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((product) => {
      const matchesCategory =
        selectedCategory === 'All' || product.category === selectedCategory;
      if (!matchesCategory) return false;
      if (!q) return true;
      return (
        product.name.toLowerCase().includes(q) ||
        product.category.toLowerCase().includes(q) ||
        product.tagline.toLowerCase().includes(q) ||
        product.website.toLowerCase().includes(q) ||
        product.features.some((f) => f.toLowerCase().includes(q))
      );
    });
  }, [products, selectedCategory, searchQuery]);

  const resetFilters = () => {
    setSelectedCategory('All');
    setSearchQuery('');
  };

  return (
    <section id="products" className="py-16 lg:py-20 bg-[#FAFAFA] border-b border-slate-200/80">
      <div className="max-w-[1200px] mx-auto px-6 lg:px-8">
        {/* Section Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
          <div className="max-w-2xl">
            <p className="text-xs font-medium text-[#007A87] mb-2">
              Product Portfolio · Registered Under Bakayise
            </p>
            <h2 className="font-display text-3xl lg:text-4xl font-bold text-[#0F1B24] tracking-tight text-balance">
              Products Under Bakayise
            </h2>
            <p className="mt-3 text-base text-slate-600 leading-relaxed">
              Browse featured consumer platforms and apps built under Bakayise—these are three
              amongst many services operating on dedicated websites.
            </p>
          </div>

          <div className="text-sm text-slate-500 font-mono tabular-nums whitespace-nowrap shrink-0">
            Showing {String(filteredProducts.length).padStart(2, '0')} of{' '}
            {String(products.length).padStart(2, '0')} featured products
          </div>
        </div>

        {/* Interactive Filter Bar & Search */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-8 border-b border-slate-200">
          {/* Category Segmented Controls */}
          <div
            role="tablist"
            aria-label="Filter products by category"
            className="flex flex-wrap items-center gap-1.5 bg-slate-100 p-1 rounded-lg border border-slate-200/70"
          >
            {PRODUCT_CATEGORIES.map((category) => {
              const isActive = selectedCategory === category;
              return (
                <button
                  key={category}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setSelectedCategory(category)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#008B99] ${
                    isActive
                      ? 'bg-white text-[#0F1B24] shadow-xs'
                      : 'text-slate-600 hover:text-[#0F1B24]'
                  }`}
                >
                  {category === 'All' ? 'All Products' : category}
                </button>
              );
            })}
          </div>

          {/* Search + View Toggle */}
          <div className="flex items-center gap-3 shrink-0">
            <div className="relative flex-1 sm:w-64">
              <Search
                aria-hidden="true"
                className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search product or feature..."
                aria-label="Search products or features"
                className="w-full pl-9 pr-8 py-2 text-sm bg-white border border-slate-200 rounded-lg text-[#0F1B24] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#008B99] focus:border-transparent"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 p-0.5"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div
              className="inline-flex items-center bg-slate-100 p-1 rounded-lg border border-slate-200/70 shrink-0"
              role="group"
              aria-label="Directory layout view"
            >
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                aria-pressed={viewMode === 'grid'}
                aria-label="Grid view"
                className={`p-1.5 rounded-md transition-colors ${
                  viewMode === 'grid'
                    ? 'bg-white text-[#0F1B24] shadow-xs'
                    : 'text-slate-500 hover:text-[#0F1B24]'
                }`}
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                aria-pressed={viewMode === 'list'}
                aria-label="List view"
                className={`p-1.5 rounded-md transition-colors ${
                  viewMode === 'list'
                    ? 'bg-white text-[#0F1B24] shadow-xs'
                    : 'text-slate-500 hover:text-[#0F1B24]'
                }`}
              >
                <List className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Empty State */}
        {filteredProducts.length === 0 ? (
          <div className="mt-10 bg-white border border-slate-200 rounded-xl p-12 text-center">
            <h3 className="font-display text-lg font-semibold text-[#0F1B24]">
              No matching products found
            </h3>
            <p className="mt-2 text-sm text-slate-600 max-w-md mx-auto">
              No Bakayise products matched your current category filter or search keywords.
            </p>
            <button
              type="button"
              onClick={resetFilters}
              className="mt-5 px-4 py-2 text-sm font-medium text-white bg-[#0F1B24] hover:bg-[#084C61] rounded-lg transition-colors"
            >
              Reset Filters
            </button>
          </div>
        ) : viewMode === 'grid' ? (
          /* Card Grid View */
          <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-6">
            {filteredProducts.map((product) => (
              <article
                key={product.id}
                className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between transition-colors duration-150 hover:border-slate-300"
              >
                <div>
                  {/* Quiet Unboxed Metadata */}
                  <div className="flex items-center gap-2 text-xs text-slate-500 mb-3">
                    <span className="font-mono tabular-nums font-medium text-slate-700">
                      {product.code}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{product.category}</span>
                  </div>

                  {/* Title & Tagline */}
                  <h3 className="font-display text-2xl font-bold text-[#0F1B24] tracking-tight">
                    {product.name}
                  </h3>
                  <p className="mt-2 text-sm text-slate-600 leading-relaxed">{product.tagline}</p>

                  {/* Key Capabilities */}
                  <div className="mt-5 pt-4 border-t border-slate-100">
                    <div className="text-xs font-semibold text-slate-700 mb-2">What It Offers</div>
                    <ul className="space-y-1.5 text-sm text-slate-600">
                      {product.features.map((feature) => (
                        <li key={feature} className="leading-snug">
                          {feature}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                {/* Card Footer Actions */}
                <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => onSelectProduct(product, 'website')}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#007A87] hover:text-[#084C61] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#008B99] rounded py-1"
                  >
                    <Globe className="w-3.5 h-3.5" />
                    <span>{product.website}</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => onSelectProduct(product, 'profile')}
                    className="px-3.5 py-1.5 text-xs font-semibold text-[#0F1B24] bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#008B99]"
                  >
                    View Product
                  </button>
                </div>
              </article>
            ))}
          </div>
        ) : (
          /* Structured Product List View */
          <div className="mt-8 bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                    <th className="py-3.5 px-5 whitespace-nowrap">Code</th>
                    <th className="py-3.5 px-5 whitespace-nowrap">Product Name</th>
                    <th className="py-3.5 px-5 whitespace-nowrap">Category</th>
                    <th className="py-3.5 px-5 whitespace-nowrap">Product Website</th>
                    <th className="py-3.5 px-5 text-right whitespace-nowrap">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filteredProducts.map((product) => (
                    <tr key={product.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-4 px-5 font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                        {product.code}
                      </td>
                      <td className="py-4 px-5">
                        <div className="font-display font-semibold text-[#0F1B24]">
                          {product.name}
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5 max-w-md">
                          {product.tagline}
                        </div>
                      </td>
                      <td className="py-4 px-5 text-slate-600 whitespace-nowrap">
                        {product.category}
                      </td>
                      <td className="py-4 px-5 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onSelectProduct(product, 'website')}
                          className="inline-flex items-center gap-1 text-xs font-medium text-[#007A87] hover:text-[#084C61] hover:underline"
                        >
                          <span>{product.website}</span>
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        </button>
                      </td>
                      <td className="py-4 px-5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onSelectProduct(product, 'profile')}
                          className="px-3.5 py-1.5 text-xs font-semibold text-[#0F1B24] bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
                        >
                          View Product
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        <div className="mt-8 pt-6 border-t border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-500">
          <span>
            Assistant, Examifying, and Uncedo are three featured products amongst many in the
            Bakayise portfolio.
          </span>
          <a
            href="#contact"
            className="font-medium text-[#007A87] hover:text-[#084C61] hover:underline whitespace-nowrap shrink-0"
          >
            Inquire about other Bakayise products
          </a>
        </div>
      </div>
    </section>
  );
};
