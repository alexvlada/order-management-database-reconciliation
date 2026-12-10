
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type { Product } from "../../../src/domain/product.js";
import { transformProduct } from "../../../src/etl/product-transformation.service.js";
import { targetPool } from "../../../src/infrastructure/database/database-connections.js";
import { upsertProduct } from "../../../src/infrastructure/database/repositories/target-product.repository.js";
import { withTransaction } from "../../../src/infrastructure/database/transaction-manager.js";

describe("TargetProductRepository", () => {
  let sourceProductId: string;

  const product: Product = {
    productId: "",
    productName: "Test Product",
    description: "Initial product description",
    currentPrice: "1299.90",
    taxRate: "20.00",
    currencyCode: "EUR",
    isActive: true,
    createdAt: new Date(),
  };

  beforeAll(() => {
    sourceProductId = `8${Date.now()}`;
    product.productId = sourceProductId;
  });

  afterAll(async () => {
    await targetPool.query(
      "DELETE FROM product_catalog WHERE source_product_id = $1",
      [sourceProductId]
    );
  });

  it("should insert a new product", async () => {
    await withTransaction(targetPool, async (client) => {
      await upsertProduct(client, transformProduct(product));

      const result = await client.query(
        `
          SELECT product_id, source_product_id, product_name, description,
                 current_price, tax_rate, currency, is_active, imported_at
          FROM product_catalog
          WHERE source_product_id = $1
        `,
        [sourceProductId]
      );

      expect(result.rows).toHaveLength(1);

      const insertedProduct = result.rows[0];

      expect(insertedProduct.source_product_id).toBe(sourceProductId);
      expect(insertedProduct.product_name).toBe("Test Product");
      expect(insertedProduct.description).toBe("Initial product description");
      expect(insertedProduct.current_price).toBe("1299.90");
      expect(insertedProduct.tax_rate).toBe("20.00");
      expect(insertedProduct.currency).toBe("EUR");
      expect(insertedProduct.is_active).toBe(true);
      expect(insertedProduct.imported_at).toBeInstanceOf(Date);
      expect(insertedProduct.product_id).toBeDefined();
    });
  });

  it("should not create a duplicate product when upserted again", async () => {
    await withTransaction(targetPool, async (client) => {
      await upsertProduct(client, transformProduct(product));

      const result = await client.query(
        `
          SELECT COUNT(*)::INTEGER AS count
          FROM product_catalog
          WHERE source_product_id = $1
        `,
        [sourceProductId]
      );

      expect(result.rows[0].count).toBe(1);
    });
  });

  it("should update an existing product without changing its target ID", async () => {
    await withTransaction(targetPool, async (client) => {
      const originalResult = await client.query(
        `
          SELECT product_id
          FROM product_catalog
          WHERE source_product_id = $1
        `,
        [sourceProductId]
      );

      const originalProductId = originalResult.rows[0].product_id;

      const updatedProduct: Product = {
        ...product,
        productName: "Updated Test Product",
        description: null,
        currentPrice: "1499.50",
        taxRate: "10.00",
        currencyCode: "USD",
        isActive: false,
      };

      await upsertProduct(client, transformProduct(updatedProduct));

      const updatedResult = await client.query(
        `
          SELECT product_id, product_name, description, current_price,
                 tax_rate, currency, is_active
          FROM product_catalog
          WHERE source_product_id = $1
        `,
        [sourceProductId]
      );

      expect(updatedResult.rows).toHaveLength(1);

      const updatedRow = updatedResult.rows[0];

      expect(updatedRow.product_id).toBe(originalProductId);
      expect(updatedRow.product_name).toBe("Updated Test Product");
      expect(updatedRow.description).toBeNull();
      expect(updatedRow.current_price).toBe("1499.50");
      expect(updatedRow.tax_rate).toBe("10.00");
      expect(updatedRow.currency).toBe("USD");
      expect(updatedRow.is_active).toBe(false);
    });
  });
});
