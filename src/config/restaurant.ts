export interface SocialLink {
  label: string;
  url: string;
}

export interface RestaurantConfig {
  name: string;
  type: string;
  shortLocation: string;
  address: string;
  phoneDisplay: string;
  priceRange: string;
  googleRating: {
    score: string;
    reviewCount: number;
    sourceLabel: string;
  };
  /**
   * Replace null values below once Golden Crust confirms official URLs and assets.
   */
  orderOnlineUrl: string | null;
  officialMenuUrl: string | null;
  verifiedMapUrl: string | null;
  googleReviewsUrl: string | null;
  openingHours: string | null;
  aboutIntroduction: string | null;
  logoUrl: string | null;
  socialLinks: SocialLink[];
  placeholders: {
    orderOnlineUrl: string;
    officialMenuUrl: string;
    verifiedMapUrl: string;
    googleReviewsUrl: string;
    openingHours: string;
    aboutIntroduction: string;
    logoAndBrandColors: string;
    officialMenuPrices: string;
    originalPhotos: string;
    socialLinks: string;
  };
  illustrativeImages: {
    heroTable: string;
  };
  illustrativeVideos: {
    heroTable: string;
  };
}

export const RESTAURANT_CONFIG: RestaurantConfig = {
  name: 'Golden Crust',
  type: 'Restaurant',
  shortLocation: 'Mandi, Gurdaspur',
  address: 'GT Rd, near Bank of Baroda, Mandi, Gurdaspur, Punjab 143521, India',
  phoneDisplay: '+91 62392 92099',
  priceRange: '₹200–₹1,200 per person',
  googleRating: {
    score: '4.2',
    reviewCount: 630,
    sourceLabel: 'Information from the supplied Google listing',
  },
  // Replace null with the verified online ordering URL (e.g. "https://...")
  orderOnlineUrl: null,
  // Replace null with an official menu URL if hosted externally
  officialMenuUrl: null,
  // Replace null with the verified Google Maps listing URL for Golden Crust
  verifiedMapUrl: null,
  // Replace null with Golden Crust's Google review listing URL
  googleReviewsUrl: null,
  // Replace null with verified opening hours (e.g. "Daily: 11:00 AM – 11:00 PM")
  openingHours: null,
  // Replace null with the restaurant's approved introduction
  aboutIntroduction: null,
  // Replace null with path/URL to supplied logo file
  logoUrl: null,
  // Add { label: 'Instagram', url: 'https://...' } entries once supplied
  socialLinks: [],
  placeholders: {
    orderOnlineUrl: '[PLACEHOLDER — add the restaurant’s online ordering URL]',
    officialMenuUrl: '[PLACEHOLDER — official menu link]',
    verifiedMapUrl: '[PLACEHOLDER — verified map link for Golden Crust]',
    googleReviewsUrl: '[PLACEHOLDER — Golden Crust’s Google review listing]',
    openingHours: '[PLACEHOLDER — verified opening hours]',
    aboutIntroduction: '[PLACEHOLDER — restaurant introduction]',
    logoAndBrandColors: '[PLACEHOLDER — logo and brand colours]',
    officialMenuPrices: '[PLACEHOLDER — official menu with prices]',
    originalPhotos: '[PLACEHOLDER — original restaurant photos]',
    socialLinks: '[PLACEHOLDER — official social media links]',
  },
  illustrativeImages: {
    heroTable: '/src/assets/images/hero_restaurant_table_1797366026894.jpg',
  },
  illustrativeVideos: {
    heroTable: '/src/assets/videos/hero_restaurant_857151.mp4',
  },
};
