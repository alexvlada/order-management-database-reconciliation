
import { describe, expect, it } from "vitest";

import type { Product } from "../../../src/domain/product.js";
import { transformProduct } from "../../../src/etl/product-transformation.service.js";

describe("transformProduct", () => {
  const product: Product = {
    productId: "101",
    productName: "Wireless Mouse",
    description: "Ergonomic wireless optical mouse",
    currentPrice: "25.00",
    taxRate: "20.00",
    currencyCode: "EUR",
    isActive: true,
    createdAt: new Date("2026-01-15T10:00:00Z")
  };

  it("should map source product fields to target DTO", () => {
    const result = transformProduct(product);

    expect(result).toEqual({
      sourceProductId: "101",
      productName: "Wireless Mouse",
      description: "Ergonomic wireless optical mouse",
      currentPrice: "25.00",
      taxRate: "20.00",
      currency: "EUR",
      isActive: true
    });
  });

  it("should trim product name and description", () => {
    const productWithWhitespace: Product = {
      ...product,
      productName: "  Wireless Mouse  ",
      description: "  Ergonomic wireless optical mouse  "
    };

    const result = transformProduct(productWithWhitespace);

    expect(result.productName).toBe("Wireless Mouse");
    expect(result.description).toBe("Ergonomic wireless optical mouse");
  });

  it("should preserve null description", () => {
    const productWithoutDescription: Product = {
      ...product,
      description: null
    };

    const result = transformProduct(productWithoutDescription);

    expect(result.description).toBeNull();
  });

  it("should preserve price and tax rate as strings", () => {
    const result = transformProduct(product);

    expect(result.currentPrice).toBe("25.00");
    expect(result.taxRate).toBe("20.00");
    expect(typeof result.currentPrice).toBe("string");
    expect(typeof result.taxRate).toBe("string");
  });

  it("should not modify the source product", () => {
    const productWithWhitespace: Product = {
      ...product,
      productName: "  Wireless Mouse  ",
      description: "  Ergonomic wireless optical mouse  "
    };

    const original = { ...productWithWhitespace };

    transformProduct(productWithWhitespace);

    expect(productWithWhitespace).toEqual(original);
  });
});
