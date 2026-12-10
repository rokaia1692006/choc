import type { ProductType } from '@contracts/product';

export interface productTypes {
  id: string;
  flavour: string;
  flavourAr?: string;
  label: string;
  labelAr?: string;
  type?: ProductType;
  priceModifier: number;
  crossSectionImage?: string;
  available: boolean;
}

export interface MixedBox {
  totalPieces: number;
  minPerFlavour: number;
  flavours: productTypes[];
}

export interface FixedBoxContent {
  id: number;
  name: string;
  nameAr?: string;
  image: string;
  type: ProductType;
  pieces: number;
}

export interface ProductAvailability {
  from: string | null;
  until: string | null;
}

export interface ProductCardCustomization {
  id: number;
  name: string;
  html: string;
  css: string;
  isActive: boolean;
}

export interface Product {
  id: number;
  type: ProductType;
  sellIndividually?: boolean;
  name: string;
  nameAr?: string;
  description: string;
  descriptionAr?: string;
  detailedDescription?: string;
  detailedDescriptionAr?: string;
  price: number;
  image: string;
  images?: string[];
  category?: string;
  categoryId?: number;
  categoryIds?: number[];
  featured?: boolean;
  badge?: string;
  badgeAr?: string;
  inStock?: boolean;
  availability?: ProductAvailability;
  variants?: productTypes[];
  mixedBox?: MixedBox | null;
  fixedContents?: FixedBoxContent[];
  cardCustomization?: ProductCardCustomization | null;
}

export interface Category {
  id: number;
  name: string;
  nameAr: string;
}

export function isProductAvailableNow(product: Product, now = Date.now()): boolean {
  const startsAt = product.availability?.from ? Date.parse(product.availability.from) : null;
  const endsAt = product.availability?.until ? Date.parse(product.availability.until) : null;
  return product.inStock !== false
    && (startsAt === null || !Number.isFinite(startsAt) || startsAt <= now)
    && (endsAt === null || !Number.isFinite(endsAt) || endsAt > now);
}

export function productAvailabilityMessage(product: Product, isArabic: boolean, now = Date.now()): string | null {
  const startsAt = product.availability?.from ? Date.parse(product.availability.from) : null;
  const endsAt = product.availability?.until ? Date.parse(product.availability.until) : null;
  const locale = isArabic ? 'ar-EG' : 'en-EG';
  const formatDate = (value: number) => new Intl.DateTimeFormat(locale, {
    day: 'numeric', month: 'short', year: 'numeric'
  }).format(value);

  if (endsAt !== null && Number.isFinite(endsAt) && endsAt <= now) {
    return isArabic ? `مغلق منذ ${formatDate(endsAt)}` : `Closed since ${formatDate(endsAt)}`;
  }
  if (startsAt !== null && Number.isFinite(startsAt) && startsAt > now) {
    return isArabic ? `متاح من ${formatDate(startsAt)}` : `Available from ${formatDate(startsAt)}`;
  }
  if (product.inStock === false) return isArabic ? 'غير متوفر حالياً' : 'Currently unavailable';
  return null;
}