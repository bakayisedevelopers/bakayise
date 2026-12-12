export type ProductCategory =
  | 'Home & Personal'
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
  'Home & Personal',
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
    id: 'bakayise-assistant',
    code: 'BKY-02',
    name: 'Assistant',
    category: 'Home & Personal',
    tagline:
      'Home assistant apps for budget tracking, meal planners, personal notes, and prayer lists.',
    description:
      'Assistant brings practical everyday household tools together under one dedicated platform—helping individuals and families manage budgets, plan weekly meals, organize notes, and maintain prayer lists.',
    website: 'assistant.bakayise.com',
    audience: 'Households & Individuals',
    features: [
      'Household budget & expense planning',
      'Weekly meal planners & grocery lists',
      'Personal notes & daily prayer lists',
    ],
    accentHex: '#008B99',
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
];
