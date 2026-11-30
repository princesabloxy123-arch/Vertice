export type UserRole = 'buyer' | 'seller' | 'admin';
export type AccountStatus = 'active' | 'suspended';
export type PaymentMethod = 'credit_card' | 'pix' | 'boleto';
export type PaymentStatus = 'pending' | 'paid' | 'failed';
export type DeliveryStatus =
  | 'awaiting_dispatch'
  | 'preparing'
  | 'dispatched'
  | 'in_transit'
  | 'delivered';
export type PricingType = 'fixed' | 'hourly' | 'package';
export type VideoLinkedType = 'storefront' | 'product' | 'service';

export const ID_PATTERN = /^[a-zA-Z0-9_-]+$/;
export const VALIDATION_LIMITS = {
  TITLE_MAX: 140,
  DESC_MAX: 2000,
  CATEGORY_MAX: 60,
  CITY_MAX: 100,
  URL_MAX: 400,
  ADDRESS_MAX: 300,
  MAX_IMAGES: 6,
  MAX_DELIVERABLES: 10,
} as const;

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  storeName?: string;
  city?: string;
  lat?: number;
  lng?: number;
  role: UserRole;
  accountStatus: AccountStatus;
  productQuota: number;
  serviceQuota: number;
  partnerStoreQuota: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Product {
  id: string;
  sellerId: string;
  sellerName: string;
  storeName: string;
  title: string;
  description: string;
  category: string;
  price: number;
  stock: number;
  images: string[];
  videoUrl?: string;
  originCity: string;
  originLat: number;
  originLng: number;
  active: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ServiceItem {
  id: string;
  sellerId: string;
  sellerName: string;
  storeName: string;
  title: string;
  description: string;
  category: string;
  pricingType: PricingType;
  price: number;
  deliveryDays: number;
  deliverables: string[];
  videoUrl?: string;
  active: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Order {
  id: string;
  buyerId: string;
  buyerName: string;
  buyerEmail: string;
  sellerId: string;
  storeName: string;
  itemType: 'product' | 'service';
  itemId: string;
  itemTitle: string;
  quantity: number;
  totalAmount: number;
  paymentMethod: PaymentMethod;
  paymentProvider: string;
  paymentStatus: PaymentStatus;
  paymentCode: string;
  deliveryStatus: DeliveryStatus;
  deliveryAddress: string;
  originCity: string;
  originLat: number;
  originLng: number;
  currentLat: number;
  currentLng: number;
  destinationLat: number;
  destinationLng: number;
  orderedAt?: unknown;
  paidAt?: string;
  dispatchedAt?: string;
  deliveredAt?: string;
  updatedAt?: unknown;
}

export interface PartnerStore {
  id: string;
  ownerId: string;
  name: string;
  tagline: string;
  category: string;
  storeUrl: string;
  featuredProductTitle?: string;
  featuredProductPrice?: number;
  city: string;
  lat: number;
  lng: number;
  active: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface VideoLink {
  id: string;
  ownerId: string;
  title: string;
  videoUrl: string;
  linkedType: VideoLinkedType;
  linkedId?: string;
  description?: string;
  active: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PaymentConfig {
  providerId: string;
  enabled: boolean;
  mode: 'sandbox' | 'production';
  enabledMethods: PaymentMethod[];
  publicKey?: string;
  webhookUrl?: string;
  updatedBy: string;
  updatedAt?: unknown;
}

export interface PaymentProviderDescriptor {
  id: string;
  name: string;
  region: string;
  supportedMethods: PaymentMethod[];
  envKeys: string[];
  configuredInEnv: boolean;
  settlementSummary: string;
  typicalFees: string;
  webhookSupport: boolean;
  docsUrl: string;
  description: string;
}

export interface CartItem {
  itemType: 'product' | 'service';
  id: string;
  title: string;
  price: number;
  quantity: number;
  sellerId: string;
  storeName: string;
  image?: string;
  originCity: string;
  originLat: number;
  originLng: number;
}

export type AppSection = 'vitrine' | 'servicos' | 'lojas' | 'rastreio' | 'assistente' | 'painel';
