
import { describe, expect, it } from "vitest";

import { CurrencyCode } from "../../../src/domain/currency.js";
import { OrderStatus } from "../../../src/domain/order-status.js";
import { transformOrder } from "../../../src/etl/order-transformation.service.js";

import { createOrder } from "../../helpers/order-factory.js";

describe("transformOrder", () => {
  it("should transform a valid order and map its status", () => {
    const order = createOrder("0", [
      {
        orderItemId: "2001",
        orderId: "1001",
        productId: "101",
        quantity: 2,
        unitPrice: "100.00",
        taxRate: "20",
        currencyCode: CurrencyCode.EUR
      }
    ]);

    const result = transformOrder(order);

    expect(result).toMatchObject({
      sourceOrderId: "1001",
      sourceCustomerId: "501",
      orderStatus: "PENDING",
      discountPercent: "0",
      currency: "EUR",
      shippingAddress: "Belgrade, Serbia"
    });

    expect(result.orderTimestamp).toEqual(order.orderDate);
    expect(result.lines).toHaveLength(1);

    expect(result.lines[0]).toMatchObject({
      sourceOrderItemId: "2001",
      sourceProductId: "101",
      quantity: 2,
      unitPrice: "100.00",
      taxRate: "20",
      currency: "EUR"
    });
  });

  it("should map SHIPPED status to COMPLETED", () => {
    const order = createOrder("0", [
      {
        orderItemId: "2001",
        orderId: "1001",
        productId: "101",
        quantity: 1,
        unitPrice: "100.00",
        taxRate: "20",
        currencyCode: CurrencyCode.EUR
      }
    ]);

    order.status = OrderStatus.SHIPPED;

    const result = transformOrder(order);

    expect(result.orderStatus).toBe("COMPLETED");
  });

  it("should preserve calculated financial amounts in the target DTO", () => {
    const order = createOrder("10", [
      {
        orderItemId: "2001",
        orderId: "1001",
        productId: "101",
        quantity: 2,
        unitPrice: "100.00",
        taxRate: "20",
        currencyCode: CurrencyCode.EUR
      },
      {
        orderItemId: "2002",
        orderId: "1001",
        productId: "102",
        quantity: 1,
        unitPrice: "50.00",
        taxRate: "10",
        currencyCode: CurrencyCode.EUR
      }
    ]);

    const result = transformOrder(order);

    expect(result.grossAmount).toBe("250.00");
    expect(result.discountAmount).toBe("25.00");
    expect(result.taxableAmount).toBe("225.00");
    expect(result.taxAmount).toBe("40.50");
    expect(result.totalAmount).toBe("265.50");

    expect(result.lines).toHaveLength(2);

    expect(result.lines[0]).toMatchObject({
      sourceOrderItemId: "2001",
      grossAmount: "200.00",
      discountAmount: "20.00",
      taxableAmount: "180.00",
      taxAmount: "36.00",
      totalAmount: "216.00"
    });

    expect(result.lines[1]).toMatchObject({
      sourceOrderItemId: "2002",
      grossAmount: "50.00",
      discountAmount: "5.00",
      taxableAmount: "45.00",
      taxAmount: "4.50",
      totalAmount: "49.50"
    });
  });

  it("should reject an order without items", () => {
    const order = createOrder("0", []);

    expect(() => transformOrder(order)).toThrow(
      "items: Order must contain at least one item."
    );
  });

  it("should reject an order with an unsupported currency", () => {
    const order = createOrder("0", [
      {
        orderItemId: "2001",
        orderId: "1001",
        productId: "101",
        quantity: 1,
        unitPrice: "100.00",
        taxRate: "20",
        currencyCode: "GBP"
      }
    ]);

    order.currencyCode = "GBP";

    expect(() => transformOrder(order)).toThrow(
      "currencyCode: Unsupported order currency."
    );
    });
  });

  it("should map PROCESSING status to IN_PROGRESS", () => {
    const order = createOrder("0", [
      {
        orderItemId: "2001",
        orderId: "1001",
        productId: "101",
        quantity: 1,
        unitPrice: "100.00",
        taxRate: "20",
        currencyCode: CurrencyCode.EUR
      }
    ]);

    order.status = OrderStatus.PROCESSING;

    const result = transformOrder(order);

    expect(result.orderStatus).toBe("IN_PROGRESS");
  });

  it("should map CANCELLED status to CANCELLED", () => {
    const order = createOrder("0", [
      {
        orderItemId: "2001",
        orderId: "1001",
        productId: "101",
        quantity: 1,
        unitPrice: "100.00",
        taxRate: "20",
        currencyCode: CurrencyCode.EUR
      }
    ]);

    order.status = OrderStatus.CANCELLED;

    const result = transformOrder(order);

    expect(result.orderStatus).toBe("CANCELLED");
  });
