export interface CardCustomization {
  id: number;
  name: string;
  html: string;
  css: string;
  isActive: boolean;
}

export type CardCustomizationInput = Omit<CardCustomization, 'id'>;
