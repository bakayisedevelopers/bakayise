export interface PageMetadata {
  title: string;
  description: string;
  path: string;
  robots?: string;
}

export const PAGE_METADATA: Record<string, PageMetadata> = {
  '/': {
    title: 'Bakayise | Find the solutions you need',
    description:
      'Search for services, jobs, opportunities, and practical information with guided help from Bakayise. We start with Bakayise services and search the web for more options.',
    path: '/',
  },
  '/about': {
    title: 'About Bakayise | Independent Product Portfolio',
    description:
      'Learn how Bakayise Central helps people find services, jobs, opportunities, and practical information.',
    path: '/about',
  },
  '/products': {
    title: 'Products | Bakayise Digital Portfolio',
    description:
      'Explore Konnector, Assistant, Examifying, and Uncedo, independent products presented in the Bakayise portfolio.',
    path: '/products',
  },
  '/products/konnector': {
    title: 'Konnector | Business Messaging and Integrations',
    description:
      'Learn about Konnector, a business messaging and integration platform in the Bakayise portfolio.',
    path: '/products/konnector',
  },
  '/contact': {
    title: 'Contact Bakayise | Business Enquiries',
    description:
      'Contact the Bakayise business desk for portfolio, product, and partnership enquiries.',
    path: '/contact',
  },
  '/privacy': {
    title: 'Privacy Policy | Bakayise',
    description: 'How Bakayise Central and the Bakayise website collect, use, protect, and retain personal information under POPIA.',
    path: '/privacy',
  },
  '/terms': {
    title: 'Terms of Use | Bakayise',
    description: 'Terms for using the Bakayise website and shared account service.',
    path: '/terms',
  },
  '/refunds': {
    title: 'Payments, Cancellation and Refunds | Bakayise',
    description: 'Read Bakayise Plus pricing, recurring payment, cancellation, and refund terms for guided search.',
    path: '/refunds',
  },
  '/cookies': {
    title: 'Cookie and Browser Storage Notice | Bakayise',
    description: 'How Bakayise uses essential browser storage for account sign-in and account switching.',
    path: '/cookies',
  },
  '/data-deletion': {
    title: 'Privacy Requests and Data Deletion | Bakayise',
    description: 'Instructions for requesting access, correction, or deletion of personal information held by Bakayise.',
    path: '/data-deletion',
  },
  '/account': {
    title: 'Bakayise Account | Sign in and manage product access',
    description: 'Sign in to your Bakayise identity and access the independent products in the Bakayise portfolio.',
    path: '/account',
    robots: 'noindex,nofollow',
  },
  '/chat': {
    title: 'Bakayise Chat | Guided help',
    description: 'Continue your Bakayise guided search conversation.',
    path: '/chat',
    robots: 'noindex,nofollow',
  },
  '/account/subscription': {
    title: 'Subscription and Billing | Bakayise',
    description: 'Manage your Bakayise search plan and review recent payments.',
    path: '/account/subscription',
    robots: 'noindex,nofollow',
  },
  '/account/subscription/checkout': {
    title: 'Bakayise Plus Checkout',
    description: 'Review Bakayise Plus pricing and continue to secure Paystack checkout.',
    path: '/account/subscription/checkout',
    robots: 'noindex,nofollow',
  },
};

export const getPageMetadata = (pathname: string): PageMetadata =>
  PAGE_METADATA[pathname.replace(/\/$/, '') || '/'] ?? {
    title: 'Page not found | Bakayise',
    description: 'The requested page could not be found.',
    path: pathname,
  };
