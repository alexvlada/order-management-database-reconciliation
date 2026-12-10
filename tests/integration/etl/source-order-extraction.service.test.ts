
import { describe, expect, it } from "vitest";

import { extractSourceOrders } from "../../../src/etl/source-order-extraction.service.js";
import { OrderStatus } from "../../../src/domain/order-status.js";

describe("Source Order Extraction Service", () => {
  it("should extract all active and archived orders with their items", async () => {
    const result = await extractSourceOrders();

    expect(result.length).toBeGreaterThan(0);

    // Every order must have an items array with at least one item.
    for (const order of result) {
      expect(Array.isArray(order.items)).toBe(true);
      expect(order.items.length).toBeGreaterThan(0);
    }

    // Active and archived orders must both be included.
    expect(
      result.some((order) => order.status === OrderStatus.NEW)
    ).toBe(true);

    expect(
      result.some((order) => order.status === OrderStatus.SHIPPED)
    ).toBe(true);

    // All returned order IDs must be unique.
    const orderIds = result.map((order) => order.orderId);

    expect(new Set(orderIds).size).toBe(orderIds.length);
  });
});
