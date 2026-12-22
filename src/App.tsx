import { useEffect, useState } from 'react';
import { AccountPage } from './components/AccountPage';
import { Footer } from './components/Footer';
import { AboutPage, ContactPage, KonnectorPageView, PortfolioPage, PortfolioProducts } from './components/CompanyPages';
import { CookieNoticePage, DataRightsPage, PrivacyPage, RefundPolicyPage, TermsPage } from './components/LegalPages';
import { Navbar } from './components/Navbar';
import { ProductDetailModal } from './components/ProductDetailModal';
import { ProductDirectory } from './components/ProductDirectory';
import { AssistantExperience } from './components/AssistantExperience';
import { SupportChatWidget } from './components/SupportChatWidget';
import { BAKAYISE_PRODUCTS, BakayiseProduct } from './data/products';
import { getPageMetadata } from './data/seo';

interface AppProps {
  routePath?: string;
}

export default function App({ routePath }: AppProps) {
  const [requestedPath, setRequestedPath] = useState(() => routePath ?? window.location.pathname);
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

  useEffect(() => {
    if (routePath) return undefined;
    const syncPath = () => setRequestedPath(window.location.pathname);
    window.addEventListener('popstate', syncPath);
    return () => window.removeEventListener('popstate', syncPath);
  }, [routePath]);

  if (path === '/chat') return <div className="flex h-dvh flex-col overflow-hidden bg-[#F5F9F8] text-[#0F1B24]"><Navbar /><main className="min-h-0 flex-1"><AssistantExperience mode="chat" /></main></div>;
  if (path === '/account/subscription') return <div className="min-h-screen bg-[#FAFAFA] text-[#0F1B24]"><Navbar /><main><AssistantExperience mode="subscription" /></main><Footer /><SupportChatWidget /></div>;
  if (path === '/account/subscription/checkout') return <div className="min-h-screen bg-[#FAFAFA] text-[#0F1B24]"><Navbar /><main><AssistantExperience mode="checkout" /></main><Footer /><SupportChatWidget /></div>;
  if (path === '/account' || path === '/account/profile') return <><AccountPage /><SupportChatWidget /></>;
  if (path === '/about') return <AboutPage />;
  if (path === '/contact') return <ContactPage />;
  if (path === '/products/konnector') return <KonnectorPageView />;
  if (path === '/products') return <PortfolioPage><PortfolioProducts /></PortfolioPage>;
  if (path === '/privacy') return <PrivacyPage />;
  if (path === '/terms') return <TermsPage />;
  if (path === '/refunds') return <RefundPolicyPage />;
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
        <AssistantExperience mode="landing" />
        <ProductDirectory products={BAKAYISE_PRODUCTS} onSelectProduct={handleSelectProduct} />
      </main>
      <Footer />
      <SupportChatWidget />
      <ProductDetailModal product={selectedProduct} initialTab={modalInitialTab} onClose={() => setSelectedProduct(null)} onInquireProduct={handleInquireProduct} />
    </div>
  );
}
