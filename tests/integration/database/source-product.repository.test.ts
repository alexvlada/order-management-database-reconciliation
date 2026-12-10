
import { randomUUID } from "node:crypto";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { sourcePool } from "../../../src/infrastructure/database/database-connections.js";
import { findAllProducts } from "../../../src/infrastructure/database/repositories/source-product.repository.js";
import { withTransaction } from "../../../src/infrastructure/database/transaction-manager.js";

let firstProductId: string | undefined;
let secondProductId: string | undefined;

describe("Source Product Repository", () => {
  beforeAll(async () => {
    const suffix = randomUUID();

    const firstProductResult = await sourcePool.query(
      `
        INSERT INTO products (
          product_name,
          description,
          current_price,
          tax_rate,
          currency_code,
          is_active
        )
        VALUES ($1, $2, $3, $4, $5, $6)
        RETURNING product_id
      `,
      [
        `Repository Test Product 1 ${suffix}`,
        "First integration test product",
        "25.37",
        "20.00",
        "EUR",
        true,
      ]
    );

    const firstProductRow = firstProductResult.rows[0];

    if (!firstProductRow) {
      throw new Error("Failed to create first test product");
    }

    firstProductId = String(firstProductRow.product_id);

    const secondProductResult = await sourcePool.query(
      `
        INSERT INTO products (
          product_name,
          description,
          current_price,
          tax_rate,
          currency_code,
          is_active
        )
        VALUES ($1, $2, $3, $4, $5, $6)
        RETURNING product_id
      `,
      [
        `Repository Test Product 2 ${suffix}`,
        null,
        "125.99",
        "10.00",
        "USD",
        false,
      ]
    );

    const secondProductRow = secondProductResult.rows[0];

    if (!secondProductRow) {
      throw new Error("Failed to create second test product");
    }

    secondProductId = String(secondProductRow.product_id);
  });

  afterAll(async () => {
    const client = await sourcePool.connect();

    try {
      await client.query("BEGIN");

      if (firstProductId) {
        await client.query(
          "DELETE FROM products WHERE product_id = $1",
          [firstProductId]
        );
      }

      if (secondProductId) {
        await client.query(
          "DELETE FROM products WHERE product_id = $1",
          [secondProductId]
        );
      }

      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  });

  it("should return all products and map their fields correctly", async () => {
    if (!firstProductId || !secondProductId) {
      throw new Error("Test products were not initialized");
    }

    const result = await withTransaction(
      sourcePool,
      (client) => findAllProducts(client),
      {
        isolationLevel: "REPEATABLE READ",
        readOnly: true,
      }
    );

    const firstProduct = result.find(
      (product) => product.productId === firstProductId
    );

    const secondProduct = result.find(
      (product) => product.productId === secondProductId
    );

    expect(firstProduct).toBeDefined();
    expect(firstProduct).toMatchObject({
      productId: firstProductId,
      productName: expect.stringContaining("Repository Test Product 1"),
      description: "First integration test product",
      currentPrice: "25.37",
      taxRate: "20.00",
      currencyCode: "EUR",
      isActive: true,
    });
    expect(firstProduct?.createdAt).toBeInstanceOf(Date);

    expect(secondProduct).toBeDefined();
    expect(secondProduct).toMatchObject({
      productId: secondProductId,
      productName: expect.stringContaining("Repository Test Product 2"),
      description: null,
      currentPrice: "125.99",
      taxRate: "10.00",
      currencyCode: "USD",
      isActive: false,
    });
    expect(secondProduct?.createdAt).toBeInstanceOf(Date);
  });

  it("should return products ordered by product ID", async () => {
    if (!firstProductId || !secondProductId) {
      throw new Error("Test products were not initialized");
    }

    const result = await withTransaction(
      sourcePool,
      (client) => findAllProducts(client),
      {
        isolationLevel: "REPEATABLE READ",
        readOnly: true,
      }
    );

    const firstIndex = result.findIndex(
      (product) => product.productId === firstProductId
    );

    const secondIndex = result.findIndex(
      (product) => product.productId === secondProductId
    );

    expect(firstIndex).toBeGreaterThanOrEqual(0);
    expect(secondIndex).toBeGreaterThan(firstIndex);
  });
});
