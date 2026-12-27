export type ProductVariant = {
  id: string;
  label: string;
  priceDelta: number;
  stock: number;
};

export type Product = {
  id: string;
  slug: string;
  sku: string;
  name: string;
  category: string;
  price: number;
  compareAtPrice: number | null;
  stock: number;
  shortDescription: string;
  description: string;
  material: string;
  dimensions: string;
  weightGrams: number;
  imageUrl: string;
  variants: ProductVariant[];
  highlights: string[];
  featured: boolean;
  isActive: boolean;
  deliveryDays: string;
  createdAt: string;
};

export type PageSection = {
  heading: string;
  body: string;
};

export type MenuItem = {
  id: string;
  slug: string;
  label: string;
  sortOrder: number;
  isVisible: boolean;
  isSystem: boolean;
  pageEyebrow: string;
  pageTitle: string;
  pageSubtitle: string;
  pageBody: PageSection[];
  filterCategory: string;
  updatedAt: string;
};

export type PolicyPage = {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  sortOrder: number;
  effectiveDate: string;
  sections: PageSection[];
  contactEmail: string;
  contactPhone: string;
  contactHours: string;
  updatedAt: string;
};

export type PaymentMethodType = 'cod' | 'upi' | 'bank' | 'card' | 'wallet';

export type PaymentMethod = {
  id: string;
  code: string;
  name: string;
  type: PaymentMethodType;
  description: string;
  instructions: string;
  upiId: string;
  accountHolder: string;
  bankName: string;
  accountNumber: string;
  ifscOrRouting: string;
  extraFee: number;
  minOrderAmount: number;
  isEnabled: boolean;
  sortOrder: number;
  updatedAt: string;
};

export type LiveLocationData = {
  lat: number;
  lng: number;
  address: string;
  city?: string;
  stateRegion?: string;
  postalCode?: string;
  country?: string;
  accuracyMeters?: number;
  capturedAt: string;
};

export type CustomerProfile = {
  id: string;
  email: string;
  fullName: string;
  phone: string;
  addressLine: string;
  city: string;
  stateRegion: string;
  postalCode: string;
  country: string;
  landmark: string;
  liveLat: number | null;
  liveLng: number | null;
  liveAddress: string;
  createdAt: string;
  updatedAt: string;
};

export type OrderItem = {
  productId: string;
  slug: string;
  sku: string;
  name: string;
  variantLabel: string;
  unitPrice: number;
  quantity: number;
  weightGrams: number;
  imageUrl: string;
};

export type OrderStatus = 'confirmed' | 'packed' | 'shipped' | 'delivered' | 'cancelled';
export type PaymentStatus = 'pending' | 'awaiting_verification' | 'paid' | 'refunded';

export type Order = {
  id: string;
  orderNumber: string;
  trackingNumber: string;
  customerId: string | null;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress: string;
  city: string;
  stateRegion: string;
  postalCode: string;
  country: string;
  landmark: string;
  liveLat: number | null;
  liveLng: number | null;
  liveAddress: string;
  paymentMethodId: string;
  paymentMethodName: string;
  paymentMethodCode: string;
  paymentReference: string;
  paymentStatus: PaymentStatus;
  orderStatus: OrderStatus;
  items: OrderItem[];
  subtotal: number;
  shippingFee: number;
  paymentFee: number;
  total: number;
  notes: string;
  createdAt: string;
  updatedAt: string;
};

export type StoreSettings = {
  storeName: string;
  senderName: string;
  senderAddress: string;
  senderCity: string;
  senderPostal: string;
  senderPhone: string;
  currencySymbol: string;
  freeShippingThreshold: number;
  standardShippingFee: number;
  supportEmail: string;
  supportPhone: string;
  heroTitle: string;
  heroSubtitle: string;
  announcementText: string;
};

export type BootstrapPayload = {
  products: Product[];
  menuItems: MenuItem[];
  policyPages: PolicyPage[];
  paymentMethods: PaymentMethod[];
  settings: StoreSettings;
  databaseMode: 'cloudflare-d1' | 'local-file';
};

export type AdminAuthStatus = {
  configured: boolean;
  requiresSetup: boolean;
  authenticated: boolean;
  databaseMode: 'cloudflare-d1' | 'local-file';
};

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

export function isSafeUrl(url: string): boolean {
  if (!url) return true;
  if (url.startsWith('/')) return !url.startsWith('//');
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function formatMoney(amount: number, symbol = '₹'): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return `${symbol}${safe.toLocaleString('en-IN', {
    minimumFractionDigits: safe % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}
