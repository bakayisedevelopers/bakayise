import React from 'react';
import { ArrowUpRight, Mail, MapPin, Phone } from 'lucide-react';
import { BUSINESS_DETAILS } from '../data/business';
import { BAKAYISE_PRODUCTS } from '../data/products';
import { Footer } from './Footer';
import { Navbar } from './Navbar';
import { SupportChatWidget } from './SupportChatWidget';

const PageFrame: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="min-h-screen flex flex-col bg-[#FAFAFA] text-[#0F1B24]">
    <Navbar />
    <main className="flex-1">{children}</main>
    <Footer />
    <SupportChatWidget />
  </div>
);

const PageIntro: React.FC<{ eyebrow: string; title: string; children: React.ReactNode }> = ({
  eyebrow,
  title,
  children,
}) => (
  <section className="bg-white border-b border-slate-200/80">
    <div className="max-w-[960px] mx-auto px-6 lg:px-8 py-14 lg:py-20">
      <p className="text-xs font-medium tracking-wide text-[#007A87] mb-3">{eyebrow}</p>
      <h1 className="font-display text-4xl lg:text-5xl font-bold text-[#0F1B24] tracking-tight text-balance">
        {title}
      </h1>
      <div className="mt-5 max-w-3xl text-base lg:text-lg text-slate-600 leading-relaxed">{children}</div>
    </div>
  </section>
);

export const AboutPage: React.FC = () => (
  <PageFrame>
    <PageIntro eyebrow="About Bakayise Central" title="A guided way to find the help you need">
      Bakayise Central began with a practical question: what if finding help started with one clear conversation? We are building a place where people can describe a problem and get guided toward useful services, jobs, opportunities, and information.
    </PageIntro>
    <section className="max-w-[960px] mx-auto px-6 lg:px-8 py-12 lg:py-16 space-y-8 text-slate-600 leading-relaxed">
      <div>
        <h2 className="font-display text-2xl font-bold text-[#0F1B24]">Start with the problem</h2>
        <p className="mt-3">Tell Bakayise what you need in everyday language. Central can suggest relevant Bakayise services first, then look beyond them for local providers, job openings, opportunities, and practical information. If an important detail is missing, it can ask a follow-up question to make the search more useful.</p>
      </div>
      <div>
        <h2 className="font-display text-2xl font-bold text-[#0F1B24]">A more helpful starting point</h2>
        <p className="mt-3">Our aim is to make it easier to move from a question to a sensible next step. Search results can change and need checking with the original provider or source. Bakayise Central is being developed to guide that process, while individual Bakayise products continue to serve their own specific needs.</p>
      </div>
      <div>
        <h2 className="font-display text-2xl font-bold text-[#0F1B24]">Who operates Bakayise</h2>
        <p className="mt-3">Bakayise is a trading name operated by Jabu Msiza, an individual based in South Africa. Bakayise is not currently registered as a company.</p>
      </div>
      <p>We are building Bakayise Central around clear guidance, useful choices, and practical next steps. If we cannot provide a solution ourselves, we aim to help you find a relevant one elsewhere.</p>
    </section>
  </PageFrame>
);

export const ContactPage: React.FC = () => {
  const contactItems = [
    { icon: Mail, label: 'Business email', value: BUSINESS_DETAILS.email, href: BUSINESS_DETAILS.email ? `mailto:${BUSINESS_DETAILS.email}` : '' },
    { icon: Phone, label: 'Business and product enquiries', value: BUSINESS_DETAILS.phoneDisplay, href: BUSINESS_DETAILS.phone ? `tel:${BUSINESS_DETAILS.phone}` : '' },
    { icon: MapPin, label: 'Business address', value: BUSINESS_DETAILS.address, href: '' },
  ];

  return (
    <PageFrame>
      <PageIntro eyebrow="Contact" title="Contact the Bakayise business desk">
        This page lists official channels for business, product, and partnership enquiries.
      </PageIntro>
      <section className="max-w-[960px] mx-auto px-6 lg:px-8 py-12 lg:py-16">
        <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-5">
          <div className="text-sm text-slate-600">
            Operated by {BUSINESS_DETAILS.legalOperator} trading as {BUSINESS_DETAILS.tradingName}.
          </div>
          {contactItems.filter((item) => item.value).map(({ icon: Icon, label, value, href }) => (
            <div key={label} className="flex items-start gap-3 border-t border-slate-100 pt-5">
              <Icon className="w-5 h-5 text-[#007A87] shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <h2 className="font-semibold text-[#0F1B24]">{label}</h2>
                {href ? <a className="text-sm text-[#007A87] underline underline-offset-2" href={href}>{value}</a> : <p className="text-sm text-slate-600">{value}</p>}
              </div>
            </div>
          ))}
          {!BUSINESS_DETAILS.email && !BUSINESS_DETAILS.phone && !BUSINESS_DETAILS.address && (
            <p className="border-t border-slate-100 pt-5 text-sm text-slate-500">Business contact details are being confirmed and will be added here.</p>
          )}
        </div>
      </section>
    </PageFrame>
  );
};

export const KonnectorPageView: React.FC = () => (
  <PageFrame>
    <PageIntro eyebrow="Bakayise product portfolio" title="Konnector">
      A business messaging and integration platform for connecting messaging services, social platforms, business applications, and AI systems.
    </PageIntro>
    <section className="max-w-[960px] mx-auto px-6 lg:px-8 py-12 lg:py-16 space-y-8 text-slate-600 leading-relaxed">
      <div>
        <h2 className="font-display text-2xl font-bold text-[#0F1B24]">Business messaging and integrations</h2>
        <p className="mt-3">Konnector describes its service as unified infrastructure for connecting messaging platforms, social media, business applications, and AI systems. Available services and capabilities depend on the integrations, third-party APIs, access permissions, and platform policies in effect.</p>
      </div>
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <h2 className="font-display text-xl font-bold text-[#0F1B24]">Platform status</h2>
        <p className="mt-2">Konnector is a Bakayise product. Bakayise does not claim Meta approval, certification, endorsement, or partnership for Konnector.</p>
        <a className="mt-5 inline-flex items-center gap-2 font-semibold text-[#007A87]" href="https://konnector.bakayise.com" target="_blank" rel="noreferrer">Visit Konnector <ArrowUpRight className="w-4 h-4" aria-hidden="true" /></a>
      </div>
      <a className="text-sm text-[#007A87] underline underline-offset-2" href="/products#products">Browse all products</a>
    </section>
  </PageFrame>
);

export const PortfolioPage: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <PageFrame>
    <PageIntro eyebrow="Product portfolio" title="Independent products and platforms">
      Bakayise brings together a portfolio of distinct digital products. Each has its own website and product experience.
    </PageIntro>
    {children}
  </PageFrame>
);

export const ProductLink: React.FC<{ name: string; website: string }> = ({ name, website }) => (
  <a href={`https://${website}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-sm text-[#007A87] underline underline-offset-2">Visit {name}<ArrowUpRight className="w-4 h-4" aria-hidden="true" /></a>
);

export const PortfolioProducts: React.FC = () => (
  <section className="max-w-[960px] mx-auto px-6 lg:px-8 py-12 lg:py-16 grid gap-4 sm:grid-cols-2">
    {BAKAYISE_PRODUCTS.map((product) => <article key={product.id} className="bg-white border border-slate-200 rounded-xl p-6"><h2 className="font-display text-xl font-bold text-[#0F1B24]">{product.name}</h2><p className="mt-2 text-sm text-slate-600 leading-relaxed">{product.description}</p><div className="mt-4"><ProductLink name={product.name} website={product.website} /></div></article>)}
  </section>
);
