export interface PageMetadata {
  title: string;
  description: string;
  path: string;
  robots?: string;
}

export const PAGE_METADATA: Record<string, PageMetadata> = {
  '/': {
    title: 'Bakayise | Independent Digital Products and Platforms',
    description:
      'Bakayise is a parent brand for independent digital products and platforms, operated by Jabu Msiza in South Africa.',
    path: '/',
  },
  '/about': {
    title: 'About Bakayise | Independent Product Portfolio',
    description:
      'Learn how Bakayise brings distinct digital products and platforms together under an independently operated parent brand.',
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
};

export const getPageMetadata = (pathname: string): PageMetadata =>
  PAGE_METADATA[pathname.replace(/\/$/, '') || '/'] ?? {
    title: 'Page not found | Bakayise',
    description: 'The requested page could not be found.',
    path: pathname,
  };
