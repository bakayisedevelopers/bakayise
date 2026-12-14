import React from 'react';
import { ArrowUpRight, Mail, MapPin, Phone } from 'lucide-react';
import { BUSINESS_DETAILS } from '../data/business';
import { BAKAYISE_PRODUCTS } from '../data/products';
import { Footer } from './Footer';
import { Navbar } from './Navbar';

const PageFrame: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="min-h-screen flex flex-col bg-[#FAFAFA] text-[#0F1B24]">
    <Navbar />
    <main className="flex-1">{children}</main>
    <Footer />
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
    <PageIntro eyebrow="About Bakayise" title="A parent brand for independent digital products">
      Bakayise is an independently operated digital product and platform business. It is the
      parent brand used to bring distinct products together while each product serves its own
      audience and purpose.
    </PageIntro>
    <section className="max-w-[960px] mx-auto px-6 lg:px-8 py-12 lg:py-16 space-y-8 text-slate-600 leading-relaxed">
      <div>
        <h2 className="font-display text-2xl font-bold text-[#0F1B24]">How the portfolio works</h2>
        <p className="mt-3">Each product has its own name, website, features, and user experience. Bakayise provides a shared parent brand and a public portfolio, while product information and services are presented on each product’s own site.</p>
      </div>
      <div>
        <h2 className="font-display text-2xl font-bold text-[#0F1B24]">Who operates Bakayise</h2>
        <p className="mt-3">Bakayise is a trading name and parent brand operated by Jabu Msiza, an individual based in South Africa. Bakayise is not currently registered as a company.</p>
      </div>
      <p>For details about a specific product, follow its website link in the portfolio.</p>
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

const LegalPage: React.FC<{ title: string; updated: string; children: React.ReactNode }> = ({ title, updated, children }) => (
  <PageFrame>
    <PageIntro eyebrow="Bakayise policies" title={title}>Last updated: {updated}</PageIntro>
    <article className="max-w-[840px] mx-auto px-6 lg:px-8 py-12 lg:py-16 space-y-7 text-slate-600 leading-relaxed [&_h2]:font-display [&_h2]:text-xl [&_h2]:font-bold [&_h2]:text-[#0F1B24] [&_h2]:mb-2">
      {children}
      <p>Bakayise is a trading name operated by {BUSINESS_DETAILS.legalOperator} in South Africa. It is not a registered company. For business enquiries, contact the operator using the email address or phone number on the Contact page.</p>
    </article>
  </PageFrame>
);

export const PrivacyPage: React.FC = () => (
  <LegalPage title="Privacy policy" updated="13 December 2026">
    <section><h2>Information handled through this website</h2><p>The public portfolio pages do not require an account or ask visitors to submit personal information. If you create or use a Bakayise shared account, Firebase Authentication processes your email address and password when you choose email/password, or basic identity details returned by Google when you choose Google. It also creates a Firebase user identifier and maintains the sign-in session. The site does not display or store your password. Google and Firebase process information under their own service terms and privacy information. Website hosting may process technical request details such as IP address, browser details, and requested pages to deliver and protect the site.</p></section>
    <section><h2>Bakayise account and product access</h2><p>The Bakayise Firebase project stores shared account details such as your Firebase user identifier, display name, email address, email verification status, enabled products, and connected product account identifiers. Short-lived account handoff codes are stored as hashes and expire after a few minutes. When an existing product account has a verified email address, the product sends a refreshed Firebase ID token to Bakayise so the account can be connected automatically to a shared account with the same verified email. Product passwords and Google credentials are not sent to Bakayise. If no shared account exists yet, a private pending connection is held until a shared account with that verified email is created. Conflicting product account connections are not merged automatically.</p><p>When you continue to a connected product, that product receives a Firebase sign-in for its own project. The product retains its own profile, roles, permissions, and service data under its own privacy policy. A shared account does not automatically create profiles in every product or grant product-specific roles.</p></section>
    <section><h2>Website technologies</h2><p>The website does not currently use an analytics service or advertising pixels. The account page uses browser storage required by Firebase Authentication to maintain the sign-in session. The site loads typefaces from Google Fonts, which may cause your browser to connect to Google’s servers. Google’s own privacy information governs data collected through that request.</p></section>
    <section><h2>Contacting the operator</h2><p>You may contact Jabu Msiza by email or telephone using the details on the Contact page. Information you choose to provide by email or during a call is used to respond to your enquiry and related follow-up. The website itself does not collect contact form or call information.</p></section>
    <section><h2>Product websites</h2><p>Each product runs its own website and may have separate data practices and policies. Review the privacy information on the relevant product website before using its services.</p></section>
  </LegalPage>
);

export const TermsPage: React.FC = () => (
  <LegalPage title="Terms of service" updated="13 December 2026">
    <section><h2>Using this website</h2><p>This website provides general information about Bakayise and its product portfolio. You may browse the content for lawful purposes. Do not misuse the website, interfere with its operation, or attempt to access it without authorization.</p></section>
    <section><h2>Bakayise account</h2><p>The Bakayise account page supports email/password and Google authentication. Use an account you control and keep its credentials secure. For migration, a product may automatically connect an existing account after it verifies that account’s Firebase ID token and verified email address. When no shared account exists yet, the verified product identity can be held privately until a shared account is created for that email. A conflicting account identifier is not merged automatically. Product account identifiers remain intact and product records are not moved.</p><p>Using a shared account does not create profiles in every product, grant a product-specific role, or guarantee eligibility. Each product applies its own access, role, and service terms. Notify the operator if you believe your account has been used without permission.</p></section>
    <section><h2>Product services</h2><p>Each listed product is an independent digital service with its own features, availability, and terms. Information on this website is a portfolio overview. Product-specific terms apply when you use an individual product.</p></section>
    <section><h2>Third-party services</h2><p>Product integrations may depend on third-party services, APIs, permissions, and policies. Their availability and terms are controlled by those providers. No approval, certification, or partnership is represented unless expressly stated and verifiable.</p></section>
    <section><h2>Website information</h2><p>We aim to keep portfolio information current. Product features and availability may change. To report an error or raise a business enquiry, use the contact details on the Contact page.</p></section>
    <section><h2>Applicable terms</h2><p>These terms apply to the Bakayise parent website. They do not replace the separate terms of any listed product.</p></section>
  </LegalPage>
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
