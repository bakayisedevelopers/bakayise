import { useEffect, useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { AccountPage } from './components/AccountPage';
import { Footer } from './components/Footer';
import { AboutPage, ContactPage, KonnectorPageView, PortfolioPage, PortfolioProducts } from './components/CompanyPages';
import { CookieNoticePage, DataRightsPage, PrivacyPage, TermsPage } from './components/LegalPages';
import { GroupStructure } from './components/GroupStructure';
import { Hero } from './components/Hero';
import { Navbar } from './components/Navbar';
import { OverviewSection } from './components/OverviewSection';
import { ProductDetailModal } from './components/ProductDetailModal';
import { ProductDirectory } from './components/ProductDirectory';
import { BAKAYISE_PRODUCTS, BakayiseProduct, PRODUCT_CATEGORIES } from './data/products';
import { getPageMetadata } from './data/seo';

interface AppProps {
  routePath?: string;
}

const KonnectorHighlight = () => (
  <section className="bg-[#0F1B24] text-white py-12 lg:py-14">
    <div className="max-w-[1200px] mx-auto px-6 lg:px-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
      <div className="max-w-2xl">
        <p className="text-xs font-medium tracking-wide text-[#5EEAD4] mb-2">Featured product</p>
        <h2 className="font-display text-2xl lg:text-3xl font-bold">Konnector</h2>
        <p className="mt-2 text-sm sm:text-base text-slate-300 leading-relaxed">
          Business messaging and integration infrastructure connecting messaging services,
          social platforms, business applications, and AI systems.
        </p>
      </div>
      <a href="/products/konnector" className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-white text-[#0F1B24] text-sm font-semibold hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5EEAD4]">
        About Konnector <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
      </a>
    </div>
  </section>
);

const ContactPrompt = () => (
  <section id="contact" className="bg-[#FAFAFA] py-12 lg:py-16 border-t border-slate-200">
    <div className="max-w-[1200px] mx-auto px-6 lg:px-8 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
      <div>
        <h2 className="font-display text-2xl font-bold text-[#0F1B24]">Business enquiries</h2>
        <p className="mt-2 text-sm text-slate-600">Contact Bakayise about the portfolio, products, or partnerships.</p>
      </div>
      <a href="/contact" className="inline-flex items-center justify-center px-5 py-3 rounded-lg bg-[#0F1B24] text-white text-sm font-semibold hover:bg-[#084C61]">Contact Bakayise</a>
    </div>
  </section>
);

export default function App({ routePath }: AppProps) {
  const requestedPath = routePath ?? window.location.pathname;
  const path = requestedPath.replace(/\/+$/, '') || '/';
  const metadata = getPageMetadata(path);
  const [selectedProduct, setSelectedProduct] = useState<BakayiseProduct | null>(null);
  const [modalInitialTab, setModalInitialTab] = useState<'profile' | 'website'>('profile');

  useEffect(() => {
    document.title = metadata.title;
    const description = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    description?.setAttribute('content', metadata.description);
    const canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    canonical?.setAttribute('href', `https://bakayise.com${metadata.path}`);
    const robots = document.querySelector<HTMLMetaElement>('meta[name="robots"]');
    robots?.setAttribute('content', metadata.robots || 'index,follow');
  }, [metadata.description, metadata.path, metadata.title]);

  if (path === '/account' || path === '/account/profile') return <AccountPage />;
  if (path === '/about') return <AboutPage />;
  if (path === '/contact') return <ContactPage />;
  if (path === '/products/konnector') return <KonnectorPageView />;
  if (path === '/products') return <PortfolioPage><PortfolioProducts /></PortfolioPage>;
  if (path === '/privacy') return <PrivacyPage />;
  if (path === '/terms') return <TermsPage />;
  if (path === '/cookies') return <CookieNoticePage />;
  if (path === '/data-deletion') return <DataRightsPage />;

  const handleSelectProduct = (product: BakayiseProduct, initialTab: 'profile' | 'website' = 'profile') => {
    setSelectedProduct(product);
    setModalInitialTab(initialTab);
  };

  const handleInquireProduct = () => {
    window.location.assign('/contact');
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FAFAFA] text-[#0F1B24]">
      <Navbar />
      <main className="flex-1">
        <Hero featuredCount={BAKAYISE_PRODUCTS.length} categoryCount={PRODUCT_CATEGORIES.length - 1} />
        <ProductDirectory products={BAKAYISE_PRODUCTS} onSelectProduct={handleSelectProduct} />
        <KonnectorHighlight />
        <GroupStructure products={BAKAYISE_PRODUCTS} />
        <OverviewSection />
        <ContactPrompt />
      </main>
      <Footer />
      <ProductDetailModal product={selectedProduct} initialTab={modalInitialTab} onClose={() => setSelectedProduct(null)} onInquireProduct={handleInquireProduct} />
    </div>
  );
}
