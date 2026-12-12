import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  ExternalLink,
  Globe,
  Mail,
  Phone,
  RefreshCw,
  Users,
  X,
} from 'lucide-react';
import { BakayiseProduct } from '../data/products';
import { BUSINESS_DETAILS } from '../data/business';

interface ProductDetailModalProps {
  product: BakayiseProduct | null;
  initialTab: 'profile' | 'website';
  onClose: () => void;
  onInquireProduct: (productId: string) => void;
}

export const ProductDetailModal: React.FC<ProductDetailModalProps> = ({
  product,
  initialTab,
  onClose,
  onInquireProduct,
}) => {
  const [activeTab, setActiveTab] = useState<'profile' | 'website'>(initialTab);
  const [iframeLoaded, setIframeLoaded] = useState(false);
  const [reloadNonce, setReloadNonce] = useState(0);

  useEffect(() => {
    setActiveTab(initialTab);
    setIframeLoaded(false);
    setReloadNonce(0);
  }, [product, initialTab]);

  useEffect(() => {
    if (!product) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [product, onClose]);

  if (!product) return null;

  const liveUrl = `https://${product.website}`;

  const handleReloadPreview = () => {
    setIframeLoaded(false);
    setReloadNonce((n) => n + 1);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-[#0F1B24]/55 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="product-modal-title"
      onClick={onClose}
    >
      <div
        className={`w-full ${
          activeTab === 'website' ? 'max-w-5xl' : 'max-w-3xl'
        } max-h-[92vh] overflow-y-auto bg-white rounded-xl border border-slate-200 shadow-xl transition-[max-width] duration-150`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Top Header */}
        <div className="sticky top-0 z-10 bg-white border-b border-slate-200 px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <span className="font-mono tabular-nums font-medium text-slate-700">
                {product.code}
              </span>
              <span aria-hidden="true">·</span>
              <span>{product.category}</span>
              <span aria-hidden="true">·</span>
              <span>Bakayise Product</span>
            </div>
            <h2
              id="product-modal-title"
              className="font-display text-xl font-bold text-[#0F1B24] mt-0.5"
            >
              {product.name}
            </h2>
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-3">
            <div className="inline-flex items-center bg-slate-100 p-1 rounded-lg border border-slate-200/70">
              <button
                type="button"
                onClick={() => setActiveTab('profile')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  activeTab === 'profile'
                    ? 'bg-white text-[#0F1B24] shadow-xs'
                    : 'text-slate-600 hover:text-[#0F1B24]'
                }`}
              >
                Product Overview
              </button>
              <button
                type="button"
                onClick={() => {
                  setIframeLoaded(false);
                  setActiveTab('website');
                }}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  activeTab === 'website'
                    ? 'bg-white text-[#0F1B24] shadow-xs'
                    : 'text-slate-600 hover:text-[#0F1B24]'
                }`}
              >
                Live Website
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close product details"
              className="w-9 h-9 inline-flex items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:text-[#0F1B24] hover:bg-slate-50 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Tab 1: Product Overview */}
        {activeTab === 'profile' ? (
          <div className="p-6 sm:p-8 space-y-8">
            <div>
              <h3 className="text-sm font-semibold text-slate-800 mb-2">About {product.name}</h3>
              <p className="text-base text-slate-600 leading-relaxed">{product.description}</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-6 border-t border-slate-200">
              <div>
                <h4 className="text-sm font-semibold text-slate-800 mb-3">
                  Key Capabilities & Services
                </h4>
                <ul className="space-y-2.5 text-sm text-slate-600">
                  {product.features.map((feature, index) => (
                    <li key={feature} className="flex items-start gap-2.5">
                      <span className="font-mono text-xs text-slate-400 tabular-nums mt-0.5">
                        0{index + 1}.
                      </span>
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="space-y-3 text-sm">
                <h4 className="text-sm font-semibold text-slate-800 mb-3">
                  Product Portal & Support
                </h4>
                <div className="flex items-center gap-2.5 text-slate-600">
                  <Globe className="w-4 h-4 text-slate-400 shrink-0" />
                  <button
                    type="button"
                    onClick={() => {
                      setIframeLoaded(false);
                      setActiveTab('website');
                    }}
                    className="text-[#007A87] hover:underline font-medium"
                  >
                    {liveUrl}
                  </button>
                </div>
                <div className="flex items-center gap-2.5 text-slate-600">
                  <Phone className="w-4 h-4 text-slate-400 shrink-0" />
                  <a className="text-[#007A87] hover:underline" href={`tel:${BUSINESS_DETAILS.phone}`}>
                    {BUSINESS_DETAILS.phoneDisplay}
                  </a>
                </div>
                <div className="flex items-center gap-2.5 text-slate-600">
                  <Mail className="w-4 h-4 text-slate-400 shrink-0" />
                  <a className="text-[#007A87] hover:underline" href={`mailto:${BUSINESS_DETAILS.email}`}>
                    {BUSINESS_DETAILS.email}
                  </a>
                </div>
                <div className="flex items-center gap-2.5 text-slate-600">
                  <Users className="w-4 h-4 text-slate-400 shrink-0" />
                  <span>{product.audience}</span>
                </div>
              </div>
            </div>

            <div className="pt-6 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <p className="text-xs text-slate-500">
                A distinct product in the Bakayise portfolio ({product.code}).
              </p>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setIframeLoaded(false);
                    setActiveTab('website');
                  }}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-sm font-medium text-[#0F1B24] bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  <Globe className="w-4 h-4" />
                  <span>Preview Live Site</span>
                </button>
                <button
                  type="button"
                  onClick={() => onInquireProduct(product.id)}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#008B99] hover:bg-[#084C61] rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  <span>Inquire About {product.name}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        ) : (
          /* Tab 2: Live External URL Viewer */
          <div className="p-4 sm:p-6 bg-slate-50">
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
              {/* Browser Address Bar */}
              <div className="px-4 py-2.5 bg-slate-100 border-b border-slate-200 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 min-w-0">
                  <Globe className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                  <span className="text-xs font-mono text-slate-700 truncate">{liveUrl}</span>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleReloadPreview}
                    aria-label={`Reload ${product.website}`}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap"
                  >
                    <RefreshCw className="w-3 h-3" />
                    <span>Reload</span>
                  </button>

                  <a
                    href={liveUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-white bg-[#008B99] hover:bg-[#084C61] rounded-md transition-colors whitespace-nowrap"
                  >
                    <span>Open Site</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>

              {/* Live Website Iframe Viewport */}
              <div className="relative w-full h-[65vh] min-h-[460px] bg-white">
                {!iframeLoaded && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-50 text-slate-600 p-6 text-center pointer-events-none">
                    <div className="text-sm font-medium text-[#0F1B24]">
                      Loading {liveUrl}...
                    </div>
                    <p className="mt-1 text-xs text-slate-500 max-w-sm">
                      Connecting directly to {product.name}&apos;s live website.
                    </p>
                  </div>
                )}

                <iframe
                  key={`${product.id}-${reloadNonce}`}
                  src={liveUrl}
                  title={`${product.name} live website (${product.website})`}
                  onLoad={() => setIframeLoaded(true)}
                  className="relative z-10 w-full h-full border-0 bg-white"
                  loading="eager"
                />
              </div>

              {/* Quiet Frame-Policy Helper Strip */}
              <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-500">
                <span>
                  Live preview of <span className="font-mono text-slate-700">{liveUrl}</span>. If
                  the site restricts embedding, use Open Site to view directly.
                </span>
                <button
                  type="button"
                  onClick={() => onInquireProduct(product.id)}
                  className="font-medium text-[#007A87] hover:text-[#084C61] hover:underline whitespace-nowrap shrink-0 self-start sm:self-auto"
                >
                  Contact {product.name} Team
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
