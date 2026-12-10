import type { Product } from "../domain/product.js";
import type { TargetProductDto } from "./dto/target-product.dto.js";

export function transformProduct(
  product: Product
): TargetProductDto {
  return {
    sourceProductId: product.productId,
    productName: product.productName.trim(),
    description: product.description?.trim() ?? null,
    currentPrice: product.currentPrice,
    taxRate: product.taxRate,
    currency: product.currencyCode,
    isActive: product.isActive
  };
}