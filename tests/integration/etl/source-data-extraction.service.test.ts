
import { describe, expect, it } from "vitest";

import { extractSourceData } from "../../../src/etl/services/source-data-extraction.service.js";
import { OrderStatus } from "../../../src/domain/order-status.js";

describe("Source Data Extraction Service", () => {
  it("should extract all customers, products and orders", async () => {
    const result = await extractSourceData();

    expect(result.customers.length).toBeGreaterThan(0);
    expect(result.products.length).toBeGreaterThan(0);
    expect(result.orders.length).toBeGreaterThan(0);

    // All extracted orders must have an items array.
    for (const order of result.orders) {
      expect(Array.isArray(order.items)).toBe(true);
      expect(order.items.length).toBeGreaterThan(0);
    }

    // Extracted orders must include different lifecycle statuses.
    expect(
      result.orders.some((order) => order.status === OrderStatus.NEW)
    ).toBe(true);

    expect(
      result.orders.some((order) => order.status === OrderStatus.SHIPPED)
    ).toBe(true);

    // Customer IDs must be unique.
    const customerIds = result.customers.map(
      (customer) => customer.customerId
    );

    expect(new Set(customerIds).size).toBe(customerIds.length);

    // Product IDs must be unique.
    const productIds = result.products.map(
      (product) => product.productId
    );

    expect(new Set(productIds).size).toBe(productIds.length);

    // Order IDs must be unique.
    const orderIds = result.orders.map((order) => order.orderId);

    expect(new Set(orderIds).size).toBe(orderIds.length);
  });
});
