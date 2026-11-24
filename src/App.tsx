/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from 'react';
import { Footer } from './components/Footer';
import { GroupStructure } from './components/GroupStructure';
import { Hero } from './components/Hero';
import { InquirySection } from './components/InquirySection';
import { Navbar } from './components/Navbar';
import { OverviewSection } from './components/OverviewSection';
import { ProductDetailModal } from './components/ProductDetailModal';
import { ProductDirectory } from './components/ProductDirectory';
import { BAKAYISE_PRODUCTS, BakayiseProduct, PRODUCT_CATEGORIES } from './data/products';

export default function App() {
  const [selectedProduct, setSelectedProduct] = useState<BakayiseProduct | null>(null);
  const [modalInitialTab, setModalInitialTab] = useState<'profile' | 'website'>('profile');
  const [preselectedInquiryProductId, setPreselectedInquiryProductId] = useState<string>('');

  const handleSelectProduct = (
    product: BakayiseProduct,
    initialTab: 'profile' | 'website' = 'profile',
  ) => {
    setSelectedProduct(product);
    setModalInitialTab(initialTab);
  };

  const handleInquireProduct = (productId: string) => {
    setSelectedProduct(null);
    setPreselectedInquiryProductId(productId);
    const contactEl = document.getElementById('contact');
    if (contactEl) {
      contactEl.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FAFAFA] text-[#0F1B24]">
      <Navbar />

      <main className="flex-1">
        <Hero
          featuredCount={BAKAYISE_PRODUCTS.length}
          categoryCount={PRODUCT_CATEGORIES.length - 1}
        />

        <ProductDirectory
          products={BAKAYISE_PRODUCTS}
          onSelectProduct={handleSelectProduct}
        />

        <GroupStructure
          products={BAKAYISE_PRODUCTS}
          onSelectProduct={handleSelectProduct}
        />

        <OverviewSection />

        <InquirySection
          products={BAKAYISE_PRODUCTS}
          preselectedProductId={preselectedInquiryProductId}
        />
      </main>

      <Footer />

      <ProductDetailModal
        product={selectedProduct}
        initialTab={modalInitialTab}
        onClose={() => setSelectedProduct(null)}
        onInquireProduct={handleInquireProduct}
      />
    </div>
  );
}
