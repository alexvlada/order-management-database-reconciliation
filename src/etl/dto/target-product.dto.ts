export interface TargetProductDto {
  sourceProductId: string;
  productName: string;
  description: string | null;
  currentPrice: string;
  taxRate: string;
  currency: string;
  isActive: boolean;
}