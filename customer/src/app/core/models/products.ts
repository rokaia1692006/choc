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
  /** Mixed boxes priced by selection: what one piece adds to the box price. */
  piecePrice?: number | null;
}

export interface MixedBox {
  totalPieces: number;
  minPerFlavour: number;
  flavours: productTypes[];
  /** When true the price depends on the chosen pieces (see mixedBoxPrice); product.price is the "From" price. */
  pricedBySelection?: boolean;
  basePrice?: number;
  roundTo?: number;
}

/**
 * Price of a mixed box from the chosen pieces, the same calculation the server charges (whole piastres, then rounded
 * up to roundTo). With fillWithCheapest, empty slots count at the cheapest available piece: the lowest the box can cost.
 */
export function mixedBoxPrice(
  product: Product,
  picks: ReadonlyArray<{ variant: productTypes; quantity: number }>,
  fillWithCheapest = false
): number {
  const box = product.mixedBox;
  if (!box?.pricedBySelection) return product.price;
  const cents = (value: number | null | undefined) => Math.round((value ?? 0) * 100);
  let total = cents(box.basePrice);
  let chosen = 0;
  for (const pick of picks) {
    total += cents(pick.variant.piecePrice) * pick.quantity;
    chosen += pick.quantity;
  }
  const empty = box.totalPieces - chosen;
  if (fillWithCheapest && empty > 0) {
    const prices = box.flavours.filter(flavour => flavour.available && flavour.piecePrice != null).map(flavour => cents(flavour.piecePrice));
    if (prices.length) total += Math.min(...prices) * empty;
  }
  const step = cents(box.roundTo);
  if (step > 0) total = Math.ceil(total / step) * step;
  return total / 100;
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
  /** Boxes/bars left to sell; null or missing = not tracked (made to order). */
  stockLeft?: number | null;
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

/** At or below this many left, the shop shows "Only N left". */
export const LOW_STOCK_THRESHOLD = 5;

export function isProductAvailableNow(product: Product, now = Date.now()): boolean {
  const startsAt = product.availability?.from ? Date.parse(product.availability.from) : null;
  const endsAt = product.availability?.until ? Date.parse(product.availability.until) : null;
  return product.inStock !== false
    && product.stockLeft !== 0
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
    return isArabic ? `خلص يوم ${formatDate(endsAt)}` : `Closed since ${formatDate(endsAt)}`;
  }
  if (startsAt !== null && Number.isFinite(startsAt) && startsAt > now) {
    return isArabic ? `هيبقى متاح من ${formatDate(startsAt)}` : `Available from ${formatDate(startsAt)}`;
  }
  if (product.stockLeft === 0) return isArabic ? 'خلصت الكمية' : 'Sold out';
  if (product.inStock === false) return isArabic ? 'مش متوفر دلوقتي' : 'Currently unavailable';
  if (product.stockLeft != null && product.stockLeft <= LOW_STOCK_THRESHOLD) {
    return isArabic ? `فاضل ${product.stockLeft} بس` : `Only ${product.stockLeft} left`;
  }
  return null;
}