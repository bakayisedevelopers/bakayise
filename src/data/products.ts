export type ProductCategory =
  | 'Budgeting & Finance'
  | 'Education & Tutoring'
  | 'Services Marketplace'
  | 'Business Messaging & Integrations';

export interface BakayiseProduct {
  id: string;
  code: string;
  name: string;
  category: ProductCategory;
  tagline: string;
  description: string;
  website: string;
  audience: string;
  features: string[];
  accentHex: string;
}

export const PRODUCT_CATEGORIES: ('All' | ProductCategory)[] = [
  'All',
  'Budgeting & Finance',
  'Education & Tutoring',
  'Services Marketplace',
  'Business Messaging & Integrations',
];

export const BAKAYISE_PRODUCTS: BakayiseProduct[] = [
  {
    id: 'bakayise-konnector',
    code: 'BKY-01',
    name: 'Konnector',
    category: 'Business Messaging & Integrations',
    tagline: 'Integration infrastructure for business messaging, social platforms, applications, and AI systems.',
    description:
      'Konnector describes its platform as a way to connect messaging platforms, social media, business applications, and AI systems through a unified integration service. Available integrations and capabilities depend on the relevant third-party APIs, permissions, and platform policies.',
    website: 'konnector.bakayise.com',
    audience: 'Businesses and developers',
    features: [
      'Connect messaging platforms and social services',
      'Integrate business applications and AI systems',
      'Build workflows around available third-party APIs',
    ],
    accentHex: '#0F766E',
  },
  {
    id: 'bakayise-examifying',
    code: 'BKY-03',
    name: 'Examifying',
    category: 'Education & Tutoring',
    tagline:
      'Dedicated tutoring platform supporting learners with academic guidance and exam preparation.',
    description:
      'Examifying connects students with structured tutoring support, focused subject lessons, and exam readiness tools designed to build lasting confidence across key academic subjects.',
    website: 'examifying.bakayise.com',
    audience: 'Students & Learners',
    features: [
      'Structured tutoring & guided study sessions',
      'Exam preparation & practice workflows',
      'Subject-focused academic progress tracking',
    ],
    accentHex: '#027688',
  },
  {
    id: 'bakayise-uncedo',
    code: 'BKY-04',
    name: 'Uncedo',
    category: 'Services Marketplace',
    tagline:
      'A marketplace for household and personal services including dishwashing, laundry, beauty, barber, and hairstyles.',
    description:
      'Uncedo connects customers directly with trusted local service providers for everyday household chores and personal grooming—making it simple to book dishwashing, laundry, beauty, barbering, and hairstyling services.',
    website: 'uncedo.bakayise.com',
    audience: 'Homeowners & Local Providers',
    features: [
      'Household chores: dishwashing & laundry services',
      'Grooming & care: barber & beauty appointments',
      'Hairstyles & on-demand local service booking',
    ],
    accentHex: '#D97706',
  },
  {
    id: 'bakayise-ndarama',
    code: 'BKY-05',
    name: 'Ndarama',
    category: 'Budgeting & Finance',
    tagline: 'A money management app for household and business budgeting.',
    description:
      'Ndarama helps households and businesses plan budgets, track income and spending, manage accounts, and work toward their financial goals.',
    website: 'ndarama.bakayise.com',
    audience: 'Households & businesses',
    features: [
      'Plan household and business budgets',
      'Track income, expenses, accounts, and funds',
      'Monitor financial goals and debt progress',
    ],
    accentHex: '#C9A13B',
  },
];
