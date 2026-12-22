import React from 'react';
import { BUSINESS_DETAILS } from '../data/business';
import { Footer } from './Footer';
import { Navbar } from './Navbar';
import { SupportChatWidget } from './SupportChatWidget';

const LAST_UPDATED = '19 December 2026';
const privacyEmail = `mailto:${BUSINESS_DETAILS.email}?subject=Privacy%20or%20data%20request`;

const LegalPageLayout: React.FC<{
  eyebrow: string;
  title: string;
  description: React.ReactNode;
  children: React.ReactNode;
}> = ({ eyebrow, title, description, children }) => (
  <div className="min-h-screen flex flex-col bg-[#FAFAFA] text-[#0F1B24]">
    <Navbar />
    <main className="flex-1">
      <section className="border-b border-slate-200/80 bg-white">
        <div className="mx-auto max-w-[960px] px-6 py-12 lg:px-8 lg:py-16">
          <p className="mb-3 text-xs font-medium tracking-wide text-[#007A87]">{eyebrow}</p>
          <h1 className="font-display text-4xl font-bold tracking-tight text-[#0F1B24] lg:text-5xl">{title}</h1>
          <div className="mt-5 max-w-3xl text-base leading-relaxed text-slate-600">{description}</div>
        </div>
      </section>
      <article className="mx-auto max-w-[840px] space-y-8 px-6 py-10 leading-relaxed text-slate-600 lg:px-8 lg:py-14 [&_h2]:mb-2 [&_h2]:font-display [&_h2]:text-xl [&_h2]:font-bold [&_h2]:text-[#0F1B24] [&_h3]:mb-1 [&_h3]:font-semibold [&_h3]:text-[#0F1B24] [&_a]:font-medium [&_a]:text-[#007A87] [&_a]:underline [&_a]:underline-offset-2">
        {children}
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <h2>Contact Bakayise</h2>
          <p>
            Responsible party: {BUSINESS_DETAILS.legalOperator}, an individual trading as {BUSINESS_DETAILS.tradingName}.
            {` ${BUSINESS_DETAILS.address}.`}
          </p>
          <p className="mt-2">
            <a href={`mailto:${BUSINESS_DETAILS.email}`}>{BUSINESS_DETAILS.email}</a>
            {' · '}
            <a href={`tel:${BUSINESS_DETAILS.phone}`}>{BUSINESS_DETAILS.phoneDisplay}</a>
          </p>
        </section>
      </article>
    </main>
    <Footer />
    <SupportChatWidget />
  </div>
);

const Section: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <section>
    <h2>{title}</h2>
    {children}
  </section>
);

export const PrivacyPage: React.FC = () => (
  <LegalPageLayout
    eyebrow="Bakayise policies"
    title="Privacy policy"
    description={<>Last updated: {LAST_UPDATED}. This notice explains how bakayise.com and Bakayise Central handle personal information. We aim to process it lawfully, fairly, and transparently in line with South Africa’s Protection of Personal Information Act 4 of 2013 (POPIA).</>}
  >
    <div className="rounded-xl border border-[#B9DAD6] bg-[#F3FAF9] p-5">
      <p className="font-semibold text-[#0F1B24]">In short</p>
      <p className="mt-1">We use account and profile details to secure your Bakayise account and connect it to products you choose. We do not sell personal information or use it for advertising. You can ask to see, correct, or delete information we control.</p>
    </div>

    <Section title="1. Who is responsible and what this policy covers">
      <p>{BUSINESS_DETAILS.legalOperator}, an individual trading as {BUSINESS_DETAILS.tradingName}, is the responsible party for personal information processed through bakayise.com and the Bakayise Central account service. Bakayise is a trading name, not a registered company. Contact details are at the end of this policy.</p>
      <p className="mt-2">This policy covers the public Bakayise website, the Bakayise account and profile pages, and the sign-in and account-linking functions operated by Central. Each product may have a separate operator, data, and privacy notice. Read the notice on the product you use as well as this one.</p>
      <p className="mt-2"><strong>Konnector and Uncedo are under development.</strong> Access may be limited to testing. Their features, data flows, and availability may change. Do not submit real customer, sensitive, or other third-party personal information to an unreleased feature unless you have been expressly invited to a controlled test and are authorized to use that data. Product-specific notices will be provided as those services are prepared for general release.</p>
    </Section>

    <Section title="2. Personal information we handle">
      <p>Public portfolio pages can be browsed without an account. When you use an account or contact us, we may handle:</p>
      <ul className="mt-2 list-disc space-y-1 pl-6">
        <li><strong>Account and profile details:</strong> name, email address, phone number if you add one, profile photo if supplied by your sign-in provider, account identifier, sign-in provider, and whether your email has been verified.</li>
        <li><strong>Product connection details:</strong> the products you choose to connect, product account identifiers, connection status, and the minimum identity information needed to securely complete sign-in or account linking.</li>
        <li><strong>Security and handoff records:</strong> short-lived, single-use sign-in codes stored in protected form, request state, and security events used to prevent replay, unauthorized access, or account mix-ups. We do not receive your Google password, and Bakayise does not display or store your plain-text password.</li>
        <li><strong>Messages you send us:</strong> the email address, phone number, and information you include when contacting the business desk.</li>
        <li><strong>Technical information:</strong> service providers may process IP address, browser and device details, timestamps, and request or diagnostic data to deliver, secure, and troubleshoot the site.</li>
      </ul>
      <p className="mt-2">Your browser also stores the Firebase sign-in session and a small list of saved account-session identifiers so you can switch between accounts. The list does not contain your password. See our <a href="/cookies">Cookie and browser storage notice</a>.</p>
    </Section>

    <Section title="3. Why we use information and our lawful grounds">
      <p>We use information to create and secure an account; authenticate you; remember the account you selected; link a product account only when the required identity checks pass; provide profile and account functions you request; answer enquiries; protect the service; investigate misuse; and meet legal obligations.</p>
      <p className="mt-2">Under POPIA, the lawful ground depends on the activity. It may be that processing is needed to provide a service you request or take steps at your request, to meet a legal duty, to protect a legitimate interest such as account security, or because you have given consent where consent is required. If processing relies on consent, you may withdraw it; withdrawal does not make earlier lawful processing unlawful.</p>
      <p className="mt-2">The Bakayise website currently does not use advertising pixels or an analytics service. We do not sell personal information or share it with third parties for their own direct marketing.</p>
    </Section>

    <Section title="4. Account linking and product information">
      <p>When you ask Central to connect an existing product account, that product may send a signed identity token and verified account details to Central so the requested link can be checked. Central uses the verified identity and product account identifier to create or update the link. Product passwords and Google sign-in credentials are not transferred. A link does not merge product records, move data between products, or grant a product role.</p>
      <p className="mt-2">When you continue to a product, Central issues a time-limited sign-in handoff for that product. The receiving product authenticates you in its own system and applies its own access rules. Product profiles, messages, purchases, bookings, roles, and other service records remain subject to that product’s own notice and terms.</p>
    </Section>

    <Section title="5. Third-party platforms and Meta-related data">
      <p>We use Firebase and Google Cloud services for account authentication, secure functions, database records, and hosting. If you choose Google sign-in, Google authenticates you and returns the identity details needed for your account. Google Fonts may also cause your browser to request font files from Google. Those providers process information under their own privacy terms.</p>
      <p className="mt-2">Bakayise Central does not itself access Meta messages. If you take part in an authorized Konnector test or use a future Konnector connection, Konnector may process the Meta business, WhatsApp account and phone identifiers, business profile, authorization and permission status, templates, message content, delivery/read events, and webhook information needed to operate the connection you request. Such information is used to provide, secure, support, and measure that connection; it is not sold or used by Bakayise for advertising. Konnector remains under development and is not represented as Meta-approved or endorsed. Meta separately processes information under its own policies and platform terms.</p>
      <p className="mt-2">If you are specifically invited to use a Konnector billing test, Paystack handles card entry. Konnector may retain the Paystack authorization reference and limited card display details, such as brand and last four digits, to manage the billing method; Konnector does not store the full card number or CVV. Paystack’s own privacy notice applies to information it processes.</p>
      <p className="mt-2">We may disclose information to a service provider acting on our instructions, when you direct us to connect a product, when required by law, or when reasonably necessary to protect a person’s rights or the security of the service. We require service providers to protect information and use it only for the services they provide to us.</p>
    </Section>

    <Section title="6. Bakayise guided search, AI, and location">
      <p>The Bakayise homepage includes a guided search assistant and an automated support chat. If you use guided search, we process the questions and follow-up messages you submit, generated answers, and links to web sources. Search threads are stored under the signed-in Bakayise account so you can return to them. If you use support chat, the messages are sent to Google Cloud Vertex AI to generate a reply; Bakayise does not save the support conversation, but keeps a hashed network identifier and recent request times for abuse prevention and deletes inactive limits daily. Google processes prompts under its applicable terms and privacy notices. Do not include information you are not authorized to share.</p>
      <p className="mt-2">You may attach a PDF, plain text CV, or JPG, PNG, WebP, or GIF image to request job matching or help with a visual. The file is sent to the AI service for that request and the original file is not stored by Bakayise. The conversation may retain a note that an attachment was included, but not the raw file. Avoid including identity numbers, bank details, medical information, or other details that are not needed for the search. AI results can be incomplete or inaccurate; verify job postings, providers, prices, eligibility, and availability directly before relying on them.</p>
      <p className="mt-2">Location is optional. When you load the guided search, your browser may ask whether it can share an approximate location. If you allow it, we send the approximate location with a search to help find nearby options. We do not save those coordinates in search history. You can deny the request or search without sharing location.</p>
    </Section>

    <Section title="7. Payments and subscriptions">
      <p>The guided search offers a free plan and an optional Bakayise Plus subscription at R20 per month. The free plan currently allows two search threads per account and up to 20 messages sent by you in each thread. Plus allows unlimited search threads and messages while the subscription is active. Prices and limits are shown before purchase and may be updated with notice.</p>
      <p className="mt-2">Paystack processes card checkout and recurring payments. Bakayise does not receive or store your full card number or CVV. To support recurring billing, the server may keep a Paystack authorization reference and limited card display details such as brand and last four digits in protected account records. You can ask to cancel from the pricing area; cancellation takes effect at the end of the paid period. Failed renewals may pause Plus access until payment is resolved. Paystack’s privacy notice and terms also apply.</p>
    </Section>

    <Section title="8. International processing">
      <p>Our cloud and sign-in providers may store or process information in South Africa or another country, depending on their infrastructure and service configuration. Where personal information is transferred outside South Africa, we will use a transfer ground and safeguards required by POPIA, such as an adequate level of protection or an applicable agreement. You can contact us for more information about a transfer relevant to your account.</p>
    </Section>

    <Section title="9. How long we keep information">
      <p>We keep personal information only for as long as it is reasonably needed for the purpose for which it was collected, for account security and continuity, or to meet legal, accounting, dispute-resolution, or enforcement requirements. When it is no longer needed, we will delete it, de-identify it, or securely dispose of it where practicable.</p>
      <p className="mt-2">One-time handoff codes are short-lived and stored in protected form. Account-link records remain while needed to provide and secure the link. Some account or transaction records may need to be retained after a deletion request where the law permits or requires it. See <a href="/data-deletion">Privacy requests and data deletion</a> for how to make a request.</p>
    </Section>

    <Section title="10. Security">
      <p>We use access controls, server-side identity checks, restricted database permissions, secure transport, and other reasonable technical and organizational measures to protect information. Access is limited to people and service providers who need it for an authorized purpose. No website or storage system can be guaranteed completely secure, so please protect your email account and sign out of shared devices.</p>
    </Section>

    <Section title="11. Your rights under POPIA">
      <p>Subject to the conditions and exceptions in POPIA, you may ask whether we hold information about you, request access to it, ask us to correct or delete information that is inaccurate or no longer lawfully needed, object to certain processing, and withdraw consent where consent is the basis. You may also complain to the Information Regulator if you believe your information has been handled unlawfully.</p>
      <p className="mt-2">To exercise a right, use our <a href="/data-deletion">Privacy requests and data deletion</a> page or contact us using the details below. We may need to verify your identity before acting. We will explain if a legal exception or another person’s rights prevent us from fully meeting a request.</p>
      <p className="mt-2">You may contact the South African Information Regulator through <a href="https://inforegulator.org.za/" target="_blank" rel="noreferrer">inforegulator.org.za</a>.</p>
    </Section>

    <Section title="12. Children’s information">
      <p>Where a Bakayise product is intended for or used by children, the product must provide the relevant age, guardian, and consent information. Where POPIA requires authorization from a parent or competent person before processing a child’s personal information, we will require that authorization. A parent or guardian who has a concern about information held through Central may contact us.</p>
    </Section>

    <Section title="13. Updates to this policy">
      <p>We may update this policy when our services, technology, or legal duties change. The current version and its update date will be published on this page. If a change materially affects how we use information, we will provide further notice where required.</p>
    </Section>

    <Section title="Related notices">
      <p><a href="/cookies">Cookie and browser storage notice</a> · <a href="/data-deletion">Privacy requests and data deletion</a> · <a href="/terms">Terms of use</a></p>
    </Section>
  </LegalPageLayout>
);

export const TermsPage: React.FC = () => (
  <LegalPageLayout
    eyebrow="Bakayise policies"
    title="Terms of use"
    description={<>Last updated: {LAST_UPDATED}. These terms govern your use of bakayise.com and the Bakayise Central account service. Product-specific terms apply separately where a product makes them available.</>}
  >
    <Section title="1. Who operates this website">
      <p>Bakayise is a trading name used by {BUSINESS_DETAILS.legalOperator}, an individual based in South Africa. Bakayise is not currently a registered company. These terms apply to the parent portfolio website and Central account and sign-in functions, not every service operated under the Bakayise name.</p>
    </Section>

    <Section title="2. Acceptable use">
      <p>You may use the website for lawful personal or business purposes. You must not attempt to access an account, system, or data without authorization; interfere with the service; introduce malware; misrepresent your identity; scrape or copy the site at scale without permission; or use a product to send unlawful, deceptive, unsolicited, or harmful content.</p>
      <p className="mt-2">You are responsible for information you submit and must have the authority and any required permissions to provide it. Do not upload another person’s personal or confidential information unless you have a lawful reason and the rights needed to do so.</p>
    </Section>

    <Section title="3. Bakayise accounts">
      <p>Provide accurate account information, keep access to your email and sign-in provider secure, and tell us promptly if you suspect unauthorized access. You are responsible for activity carried out through an account you control, except where applicable law provides otherwise.</p>
      <p className="mt-2">Central account linking verifies identity and connects account identifiers; it does not merge product accounts, transfer product records, or grant roles or permissions. Each product decides who may use its services. You can request help with account information or deletion using our <a href="/data-deletion">Privacy requests and data deletion</a> page.</p>
    </Section>

    <Section title="4. Product status and availability">
      <p>The portfolio pages describe separate products. <strong>Konnector and Uncedo are under development.</strong> Access may be limited to invited testing; features, eligibility, pricing, availability, and data flows may change. Unless a separate written agreement says otherwise, they are provided for evaluation only, without a promise of production readiness, continuous availability, or support response times. Do not rely on an unreleased feature for critical operations or submit real customer or sensitive data unless you are specifically authorized to participate in a controlled test.</p>
      <p className="mt-2">Other products also have their own features, policies, and availability. Before using a product, review its current terms and privacy notice. If a product offers a paid service, its price, billing, cancellation, and refund terms will be presented separately before purchase.</p>
    </Section>

    <Section title="5. Guided search and AI results">
      <p>The Bakayise guided search can suggest services, jobs, opportunities, and information using AI and current web search. Answers and listings may be incomplete, out of date, or incorrect. Bakayise does not guarantee that an external job, service provider, price, vacancy, or opportunity is genuine, available, suitable, or safe. Check details directly with the source and make your own decision before applying, booking, paying, or sharing further information. The assistant does not apply for jobs or make bookings on your behalf and does not provide professional legal, medical, or financial advice.</p>
      <p className="mt-2">You are responsible for having the right to submit messages and attachments. Do not upload another person’s CV or confidential information without permission. A CV may be sent to Google Cloud Vertex AI for the requested matching answer; the original attachment is not retained by Bakayise. See our <a href="/privacy">Privacy policy</a> for details.</p>
    </Section>

    <Section title="6. Subscription, recurring payment, and cancellation">
      <p>Bakayise Plus is R20 per month and renews monthly through Paystack using the card authorization you approve at checkout. Paystack processes card details; Bakayise does not store your full card number or CVV. You may cancel at any time from the pricing area. Cancellation stops the next renewal and normally leaves Plus active until the current paid period ends. If a payment fails, Plus features may be paused until payment is resolved. The free plan has two search threads per account and up to 20 messages sent by you in each thread.</p>
      <p className="mt-2">No subscription is created until Paystack confirms the required payment. Refunds and payment disputes are handled in accordance with applicable law and Paystack’s payment process. Contact Bakayise if you believe a payment is incorrect.</p>
    </Section>

    <Section title="7. Third-party services and platform rules">
      <p>Authentication, hosting, payments, or integrations may rely on providers such as Google, Firebase, Meta, or Paystack. Their services are governed by their own terms and privacy notices. You must comply with the relevant provider and platform rules when you connect an account or use an integration.</p>
      <p className="mt-2">A link to a third-party service does not mean Bakayise controls, endorses, or guarantees that service. Meta does not sponsor, endorse, or administer Bakayise unless Meta expressly states otherwise. We do not claim Meta approval, certification, or partnership.</p>
    </Section>

    <Section title="8. Ownership and feedback">
      <p>Bakayise and its licensors retain rights in the website, its design, text, software, and branding, except for content owned by others. You may not copy or use these materials beyond what the law permits or what we authorize in writing. If you send product suggestions, you allow us to consider and use them without payment, provided this does not transfer your personal information or ownership of your separate work.</p>
    </Section>

    <Section title="9. Changes, suspension, and account closure">
      <p>We may update or suspend the website or Central functions for maintenance, security, legal compliance, or operational reasons. We may restrict access where there is a credible security risk, misuse, or legal requirement. We will act reasonably and provide notice where practicable. You may stop using the service and request account deletion as described in our <a href="/data-deletion">Privacy requests and data deletion</a> page.</p>
    </Section>

    <Section title="10. Disclaimers and limits">
      <p>We take reasonable care to keep the website information current, but product descriptions are general information and may change. To the extent permitted by law, the Bakayise website and Central functions are provided without a guarantee that they will always be uninterrupted, error-free, or suitable for a particular purpose.</p>
      <p className="mt-2">Nothing in these terms removes a right or remedy that cannot lawfully be excluded or limited, including rights under POPIA or the Consumer Protection Act where it applies. To the extent the law permits, Bakayise is not liable for indirect or consequential loss arising from use of this general information website. Product-specific terms will describe any applicable service obligations.</p>
    </Section>

    <Section title="11. Governing law and disputes">
      <p>These terms are governed by the laws of the Republic of South Africa. If you have a concern, please contact us first so we can try to resolve it. This does not prevent you from using a complaint process or remedy available under law.</p>
    </Section>

    <Section title="12. Changes to these terms">
      <p>We may revise these terms to reflect changes to the site, products, or law. The updated version and date will appear here. Continued use after the effective date means you accept the revised terms, to the extent permitted by law. If you do not agree, stop using the affected service.</p>
    </Section>

    <Section title="Related notices">
      <p><a href="/privacy">Privacy policy</a> · <a href="/cookies">Cookie and browser storage notice</a> · <a href="/data-deletion">Privacy requests and data deletion</a></p>
    </Section>
  </LegalPageLayout>
);

export const CookieNoticePage: React.FC = () => (
  <LegalPageLayout
    eyebrow="Bakayise policies"
    title="Cookie and browser storage notice"
    description={<>Last updated: {LAST_UPDATED}. This notice explains the small amount of browser storage used by the Bakayise website and account service.</>}
  >
    <Section title="Essential account storage">
      <p>The account service uses Firebase Authentication’s browser persistence to keep you signed in. It also uses browser storage to remember the account sessions you chose to keep on this device and which account is active. These items support sign-in, account switching, and returning to your chosen product. They do not contain your plain-text password.</p>
    </Section>
    <Section title="Third-party requests">
      <p>If you choose Google sign-in, Google may use its own cookies and similar technologies on its sign-in pages. The website loads some typefaces from Google Fonts, which may send technical request details such as your IP address to Google. Google’s policies apply to its own processing.</p>
      <p className="mt-2">The Bakayise website currently does not use advertising cookies, advertising pixels, or an analytics service.</p>
    </Section>
    <Section title="Your choices">
      <p>You can clear or block browser storage in your browser settings. If you do, account persistence, saved account switching, or sign-in may not work correctly. You can sign out of the account menu to end the active Bakayise session on this device.</p>
    </Section>
    <Section title="More information">
      <p>For the personal information associated with an account, read our <a href="/privacy">Privacy policy</a>. To ask for access, correction, or deletion, visit <a href="/data-deletion">Privacy requests and data deletion</a>.</p>
    </Section>
  </LegalPageLayout>
);

export const DataRightsPage: React.FC = () => (
  <LegalPageLayout
    eyebrow="POPIA and data requests"
    title="Privacy requests and data deletion"
    description={<>Last updated: {LAST_UPDATED}. You can use this page to request access to, correction of, or deletion of personal information handled by Bakayise Central and bakayise.com.</>}
  >
    <Section title="How to make a request">
      <p>Email <a href={privacyEmail}>{BUSINESS_DETAILS.email}</a> with the subject “Privacy or data deletion request.” Tell us the email address used for your Bakayise account, the product or workspace involved, what information or action you are asking about, and a safe way to contact you.</p>
      <p className="mt-2">Please do not email passwords, sign-in codes, access tokens, payment card numbers, or copies of identity documents unless we specifically request a secure verification method. We may ask you to verify that you control the account before responding or changing its information.</p>
    </Section>
    <Section title="What you can ask us to do">
      <p>Subject to POPIA and other applicable law, you may request access to personal information, correction of inaccurate details, deletion or destruction of information that is no longer lawfully needed, or object to certain processing. You may withdraw consent where processing depends on consent. We will review the request, act where required, and explain any lawful reason we cannot fully comply.</p>
    </Section>
    <Section title="What deletion covers">
      <p>Bakayise Central and each product use separate systems. A request to delete a Central account does not automatically delete a separate product account, messages, bookings, workspace records, or other data held by a product. Please identify each product you want us to contact or approach its privacy channel directly. <strong>Konnector and Uncedo are under development</strong>; any limited test data should be identified by the product, test workspace, and approximate date.</p>
      <p className="mt-2">If a request concerns a Konnector Meta or WhatsApp connection, identify the Konnector account and workspace and, if available, the business or phone number using only enough detail to locate it. Do not send Meta passwords, verification codes, or access tokens. We can remove or unlink information we control when the request is verified and lawful. Meta and other third-party providers may retain information under their own policies and legal duties; a Bakayise request does not delete those providers’ records or your business assets.</p>
      <p className="mt-2">We may retain limited records where required by law or reasonably needed to prevent fraud, protect security, resolve a dispute, or demonstrate that a request was handled. We will restrict such information to that purpose and keep it only as long as needed.</p>
    </Section>
    <Section title="Complaints">
      <p>If you are not satisfied with our response, you may lodge a complaint with the South African Information Regulator at <a href="https://inforegulator.org.za/" target="_blank" rel="noreferrer">inforegulator.org.za</a>. You may also contact us first at <a href={`mailto:${BUSINESS_DETAILS.email}`}>{BUSINESS_DETAILS.email}</a>.</p>
    </Section>
    <Section title="Related notices">
      <p><a href="/privacy">Privacy policy</a> · <a href="/cookies">Cookie and browser storage notice</a> · <a href="/terms">Terms of use</a></p>
    </Section>
  </LegalPageLayout>
);
