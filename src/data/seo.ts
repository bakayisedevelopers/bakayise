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
    description: 'Privacy information for the Bakayise corporate website.',
    path: '/privacy',
  },
  '/terms': {
    title: 'Terms of Service | Bakayise',
    description: 'Terms that apply to the Bakayise corporate website.',
    path: '/terms',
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
