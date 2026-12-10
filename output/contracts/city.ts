import { LocalizedText } from "@contracts/Localized";

export interface City {
  id: string;
  name: LocalizedText;
  isActive: boolean;
  sortOrder: number;
  deliveryFee: number;
  latitude?: number | null;
  longitude?: number | null;
  serviceRadiusKm?: number;
  useFixedDeliveryFee?: boolean;
}
export interface CityWrite {
  name: { en: string; ar: string };
  isActive: boolean;
  sortOrder: number;
  deliveryFee: number;
  latitude?: number | null;
  longitude?: number | null;
  serviceRadiusKm?: number;
  useFixedDeliveryFee?: boolean;
}