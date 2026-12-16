import { LocalizedText } from './Localized';
import { Customer } from './Customer';

export type OrderStatus = 'pending' | 'accepted' | 'preparing' | 'out_for_delivery' | 'done' | 'delivered' | 'cancelled';
export type PaymentMethod = 'card' | 'wallet' | 'cash_on_delivery';
export type PaymentStatus = 'unpaid' | 'pending' | 'paid' | 'failed' | 'refunded';

export interface BoxSelection {
  bonbonId: number;
  pieces: number;
}

export interface CartLineRequest {
  productId: number;
  quantity: number;
  selection: BoxSelection[];
}

export interface PlaceOrderRequest {
  customerName: string;
  phone: string;
  address: string;
  city: string;
  apartment: string;
  notes: string;
  deliveryDate: string;
  paymentMethod: PaymentMethod;
  lines: CartLineRequest[];
  latitude?: number | null;
  longitude?: number | null;
  // Guest checkout (not signed in): email and verificationToken are required. Without createAccount the token
  // comes from confirming a "checkout"-purpose email OTP; with createAccount it must be "registration"-purpose.
  email?: string | null;
  // Turns a guest order into a real account using the checkout details (password is then required).
  createAccount?: boolean;
  password?: string;
  verificationToken?: string;
}

export interface OrderLine {
  productId: number;
  name: LocalizedText;
  imageUrl: string;
  unitPrice: number;
  quantity: number;
  selection: { bonbonId: number; name: LocalizedText; pieces: number }[];
}

export interface Order {
  id: string;
  userId: string | null;
  customerName: string;
  phone: string;
  address: string;
  city: string;
  apartment: string;
  notes: string;
  deliveryLatitude: number | null;
  deliveryLongitude: number | null;
  lines: OrderLine[];
  subtotal: number;
  deliveryFee: number;
  tax: number;
  total: number;
  deliveryDate: string;
  status: OrderStatus;
  orderNumber: number;
  statusChanges: { previousStatus: OrderStatus | null; status: OrderStatus; actorName: string; actorRole: string; changedAt: string }[];
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  placedAt: string;
  cancelledAt: string | null;
}

export interface AdminOrder extends Order {
  paymobOrderId: string | null;
  paymobTransactionId: string | null;
  internalNotes: string;
}

export interface DeliveryOrder extends Omit<Order, 'paymentMethod' | 'paymentStatus' | 'subtotal' | 'deliveryFee' | 'tax' | 'total' | 'statusChanges' | 'cancelledAt' | 'lines'> {
  paymentMethod?: never;
  paymentStatus?: never;
  subtotal?: never;
  deliveryFee?: never;
  tax?: never;
  total?: never;
  statusChanges?: never;
  cancelledAt?: never;
  lines: DeliveryOrderLine[];
}

export interface DeliveryOrderLine {
  productId: number;
  name: LocalizedText;
  quantity: number;
  selection: { bonbonId: number; name: LocalizedText; pieces: number }[];
}

export interface PlaceOrderResponse {
  order: Order;
  paymentUrl: string | null;
  // Present only when this request created a new account (guest checkout + createAccount).
  account?: Customer | null;
}

export interface DeliveryAvailability {
  earliestDate: string;
  blockedDates: string[];
}

export interface PaymentMethods {
  cashOnDelivery: boolean;
  card: boolean;
}

export interface Paged<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}