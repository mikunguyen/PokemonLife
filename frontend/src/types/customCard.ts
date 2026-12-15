import type { Product } from './product';

export interface CustomCardTemplateOption {
  id: string;
  name: string;
  defaultType: string;
  defaultBackground: string;
  defaultBorderStyle: string;
  defaultTextColor: string;
  accentHex: string;
  subtitle: string;
}

export interface CustomPrintSizeOption {
  id: string;
  label: string;
  surcharge: number;
}

export interface CustomPrintFinishOption {
  id: string;
  label: string;
  surcharge: number;
  description: string;
}

export interface CustomCardDesign {
  id: number;
  userId: number;
  ownerUsername?: string | null;
  cardName: string;
  creatureName?: string | null;
  templateId: string;
  cardType?: string | null;
  hp?: number | null;
  attack?: number | null;
  defense?: number | null;
  rarity?: string | null;
  abilityName?: string | null;
  abilityDescription?: string | null;
  flavorText?: string | null;
  cardNumber?: string | null;
  cardBackground?: string | null;
  borderStyle?: string | null;
  textColor?: string | null;
  uploadedImageUrl?: string | null;
  imageCropX: number;
  imageCropY: number;
  imageZoom: number;
  status: 'Active' | 'Reported' | 'Disabled' | string;
  reportCount: number;
  adminNote?: string | null;
  reviewedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CustomCardUpsertPayload {
  cardName: string;
  creatureName?: string | null;
  templateId: string;
  cardType?: string | null;
  hp?: number | null;
  attack?: number | null;
  defense?: number | null;
  rarity?: string | null;
  abilityName?: string | null;
  abilityDescription?: string | null;
  flavorText?: string | null;
  cardNumber?: string | null;
  cardBackground?: string | null;
  borderStyle?: string | null;
  textColor?: string | null;
  uploadedImageUrl?: string | null;
  imageCropX?: number;
  imageCropY?: number;
  imageZoom?: number;
}

export interface CustomCardDesignSnapshot {
  customCardId: number;
  cardName: string;
  creatureName?: string | null;
  templateId: string;
  cardType?: string | null;
  hp?: number | null;
  attack?: number | null;
  defense?: number | null;
  rarity?: string | null;
  abilityName?: string | null;
  abilityDescription?: string | null;
  flavorText?: string | null;
  cardNumber?: string | null;
  cardBackground?: string | null;
  borderStyle?: string | null;
  textColor?: string | null;
  uploadedImageUrl?: string | null;
  imageCropX: number;
  imageCropY: number;
  imageZoom: number;
  printSize: string;
  printFinish: string;
  capturedAtUtc: string;
}

export interface CustomCardOptionsResponse {
  templates: CustomCardTemplateOption[];
  printSizes: CustomPrintSizeOption[];
  printFinishes: CustomPrintFinishOption[];
  customPrintedProduct: Product | null;
}

export interface AdminCustomCardReportItem {
  id: number;
  reportCode: string;
  reporterUserId: number;
  reporterUsername?: string | null;
  reason: string;
  details?: string | null;
  status: string;
  resolutionNote?: string | null;
  createdAt: string;
}

export interface AdminCustomCardItem {
  card: CustomCardDesign;
  reports: AdminCustomCardReportItem[];
}
