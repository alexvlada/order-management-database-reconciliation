
export interface Product {
  productId: string;
  productName: string;
  description: string | null;
  currentPrice: string;
  taxRate: string;
  currencyCode: string;
  isActive: boolean;
  createdAt: Date;
}
